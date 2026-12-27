<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AccountTrash;
use App\Support\AdminLog;
use App\Support\FindPlayer;
use App\Support\Perms;
use App\Support\Realtime;
use App\Support\SaveRead;
use App\Support\Snapshots;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Commandes d'administration du jeu (/user_Pseudo, /admin_Pseudo, /ban_Pseudo, /unban_Pseudo ; « Pseudo » = le pseudo du joueur visé).
 * Réservées aux admins : c'est le serveur qui vérifie, pas le jeu.
 */
class AdminController extends Controller
{
    /** 2.191 : actions qu'on n'écrit pas dans le journal (trop fréquentes, ou faites par un simple joueur) */
    private const NOT_LOGGED = ['claimGifts', 'remote', 'guestRemote', 'guestLive', 'guestWatch'];

    /** 2.191 : chaque action réussie d'un admin (POST) est écrite dans le journal lu par les rois. */
    public function callAction($method, $parameters)
    {
        $res = $this->{$method}(...array_values($parameters)); // le contrôleur de base de Laravel n'a pas de callAction
        $req = request();
        $me = $req->user();
        if ($me && $req->isMethod('post') && ! in_array($method, self::NOT_LOGGED, true) && $res instanceof JsonResponse && $res->getStatusCode() < 300) {
            $target = $req->route('pseudo') ?? ($req->route('n') !== null ? 'Invité #'.$req->route('n') : null);
            AdminLog::add($me, $method, $target, $req->except(['save', 'password', 'token']));
        }

        return $res;
    }

    /** 2.203 : « Vu » : la plus récente entre ses connexions ouvertes et la date gardée sur son compte (qui reste après un kick ou un ban). */
    private static function lastSeen(mixed $fromTokens, User $u): ?string
    {
        $dates = array_filter([$fromTokens ? Carbon::parse($fromTokens) : null, $u->last_seen_at]);

        return $dates ? max($dates)->toIso8601String() : null;
    }

    /** Tableau de tous les comptes (admins seulement) : pseudo, niveau, argent, force, en ligne, admin, banni… */
    public function index(Request $request): JsonResponse
    {
        $this->mustBeAdmin($request);
        $now = MultiplayerController::nowMs();
        $online = DB::table('mp_presence')->where('seen_at', '>', $now - 30_000)->pluck('world', 'user_id');
        $seen = DB::table('personal_access_tokens')->where('tokenable_type', User::class)->where('name', 'not like', 'admin:%')->groupBy('tokenable_id')->selectRaw('tokenable_id, MAX(last_used_at) as seen')->pluck('seen', 'tokenable_id');
        $saves = DB::table('game_saves')->select('user_id', 'data', 'saved_at')->get()->keyBy('user_id');
        $rows = User::query()->orderBy('id')->limit(2000)->get()->map(function (User $u) use ($online, $seen, $saves) {
            $sv = $saves->get($u->id);
            $s = $sv ? json_decode($sv->data, true) : null;

            return [
                'id' => $u->id,
                'pseudo' => $u->pseudo,
                'created_at' => $u->created_at?->toIso8601String(),
                'last_seen' => self::lastSeen($seen->get($u->id), $u),
                'online' => $online->has($u->id),
                'world' => $online->get($u->id),
                'admin' => $u->isAdmin(),
                'mod' => (bool) $u->is_mod,
                'king' => (bool) $u->is_king,
                'root' => $u->isRoot(),
                'trashed' => (bool) $u->trashed_at, // liste 9 : compte supprimé, encore dans la corbeille
                'banned' => $u->isBanned(),
                'banned_until' => $u->isBanned() ? ($u->banned_until->year >= 9000 ? 'definitif' : $u->banned_until->toIso8601String()) : null,
                'level' => (int) ($s['level'] ?? 0),
                'gold' => SaveRead::num($s['gold'] ?? 0),
                'power' => SaveRead::num($s['power'] ?? 0),
                'vip' => (bool) ($s['vip'] ?? false),
                'boards_hidden' => $u->hiddenBoards(), // 2.179 : panneaux de classement où il n'apparaît pas
            ];
        });

        return response()->json(['users' => $rows, 'total' => User::count()]);
    }

    /** 2.179 : choisir sur quels panneaux de classement (et statues des légendes) un compte apparaît — admins du tableau des comptes */
    public function setBoards(Request $request, string $pseudo): JsonResponse
    {
        $this->mustBeAdmin($request);
        $data = $request->validate(['hidden' => ['present', 'array'], 'hidden.*' => ['string', 'in:'.implode(',', LeaderboardController::BOARDS)]]);
        $u = $this->find($pseudo);
        if ($u->isOwner()) {
            return response()->json(['message' => 'Le propriétaire et les rois ne sont jamais dans les classements.'], 422);
        }
        $hidden = array_values(array_intersect(LeaderboardController::BOARDS, $data['hidden']));
        $u->forceFill(['board_hide' => $hidden ?: null, 'board_hidden_at' => null])->save(); // le choix de l'admin remplace « caché jusqu'à la réinitialisation »
        Cache::forget('leaderboard.v1');
        Cache::forget('legends.v1');

        return response()->json(['ok' => true, 'pseudo' => $u->pseudo, 'boards_hidden' => $u->hiddenBoards()]);
    }

    /** /user : toutes les infos d'un compte (le mot de passe est chiffré, il ne peut pas être affiché). */
    public function show(Request $request, string $pseudo): JsonResponse
    {
        $this->mustBeAdmin($request);
        $u = $this->find($pseudo);
        $save = $u->gameSave()->first();
        $s = $save ? json_decode($save->data, true) : null;
        $presence = DB::table('mp_presence')->where('user_id', $u->id)->orderByDesc('seen_at')->first();
        $online = $presence && MultiplayerController::nowMs() - (int) $presence->seen_at < 30_000;
        $mounts = is_array($s['boxes'] ?? null) ? array_sum(array_map(fn ($b) => is_array($b) ? count($b) : 0, $s['boxes'])) : 0;

        return response()->json(['user' => [
            'id' => $u->id,
            'pseudo' => $u->pseudo,
            'created_at' => $u->created_at?->toIso8601String(),
            'last_seen' => self::lastSeen($u->tokens()->where('name', 'not like', 'admin:%')->max('last_used_at'), $u),
            'devices' => $u->tokens()->count(),
            'admin' => $u->isAdmin(),
            'trashed' => $u->trashed_at ? ['at' => $u->trashed_at->toIso8601String(), 'by' => $u->trashed_by, 'reason' => $u->trashed_by ? $u->delete_reason : null, 'ends' => AccountTrash::ends($u)->toIso8601String()] : null, // liste 9
            'admin_config' => $u->isAdmin() && ! $u->is_admin,
            'banned' => $u->isBanned(),
            'banned_until' => $u->isBanned() ? ($u->banned_until->year >= 9000 ? 'definitif' : $u->banned_until->toIso8601String()) : null,
            'ban_reason' => $u->isBanned() ? $u->ban_reason : null,
            'banned_by' => $u->isBanned() ? $u->banned_by : null,
            'online' => $online,
            'world' => $online ? $presence->world : null,
            'blocked' => Perms::blocked($u), // 2.196 : ce qu'un admin lui a interdit
            'blocked_items' => (object) Perms::blockedItems($u), // 2.197 : objets interdits par action
            'login_notice' => $u->login_notice, // 2.204 : message qui bloque sa prochaine connexion
            'login_notice_by' => $u->login_notice_by,
            'friends' => DB::table('friendships')->where(fn ($q) => $q->where('user_id', $u->id)->orWhere('friend_id', $u->id))->where('status', 'accepted')->count(),
            'save' => $s === null ? null : [
                'level' => $s['level'] ?? null,
                'xp' => $s['xp'] ?? null,
                'gold' => $s['gold'] ?? null,
                'power' => $s['power'] ?? null,
                'world' => $s['world'] ?? null,
                'vip' => (bool) ($s['vip'] ?? false),
                'weapons' => is_array($s['weapons'] ?? null) ? count($s['weapons']) : 0,
                'chest' => is_array($s['chest'] ?? null) ? count($s['chest']) : 0,
                'mounts' => $mounts,
                'sanct' => is_array($s['sanct'] ?? null) ? count($s['sanct']) : 0,
                'outfits' => is_array($s['outfits'] ?? null) ? count($s['outfits']) : 0,
                'boss_kills' => $s['bossKills'] ?? 0,
                'saved_at' => $save->saved_at,
                'data' => $s, // 2.183 : toute la partie, pour la fiche Infos des admins (banque, compagnons, montures, objets…)
            ],
        ] + AdminPlusController::extra($u)]); // 2.214 : tchat, notes, avertissements, gel
    }

    /** 2.196 : autoriser ou interdire à un joueur de vendre, acheter, donner, miser, échanger ou écrire dans le tchat. */
    public function setPerms(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        $data = $request->validate(['key' => ['required', 'string', 'in:'.implode(',', array_keys(Perms::LIST))], 'allowed' => ['required', 'boolean']]);
        $u = $this->find($pseudo);
        if ($u->isAdmin()) {
            return response()->json(['message' => 'On ne peut pas retirer de droits à un admin.'], 422);
        }
        $list = array_values(array_diff(Perms::blocked($u), [$data['key']]));
        if (! $data['allowed']) {
            $list[] = $data['key'];
        }
        $u->forceFill(['blocked' => $list ?: null])->save();

        return response()->json(['ok' => true, 'pseudo' => $u->pseudo, 'blocked' => Perms::blocked($u)]);
    }

    /** 2.197 : autoriser ou interdire un objet précis (ou tout un type, « kind:* ») pour une action. */
    public function setItemPerms(Request $request, string $pseudo): JsonResponse
    {
        $this->mustBeAdmin($request);
        $data = $request->validate([
            'act' => ['required', 'string', 'in:'.implode(',', array_keys(Perms::ITEM_ACTIONS))],
            'item' => ['required', 'string', 'regex:/^[a-z]{1,12}:([a-z0-9_-]{1,40}|\*)$/'],
            'allowed' => ['required', 'boolean'],
        ]);
        $u = $this->find($pseudo);
        if ($u->isAdmin()) {
            return response()->json(['message' => 'On ne peut pas retirer de droits à un admin.'], 422);
        }
        $all = Perms::blockedItems($u);
        $list = array_values(array_diff($all[$data['act']] ?? [], [$data['item']]));
        if (! $data['allowed']) {
            $list[] = $data['item'];
        }
        $all[$data['act']] = $list;
        $all = array_filter($all);
        $u->forceFill(['blocked_items' => $all ?: null])->save();

        return response()->json(['ok' => true, 'pseudo' => $u->pseudo, 'blocked_items' => Perms::blockedItems($u)]);
    }

    /** 2.204 : message qui bloque la prochaine tentative de connexion du joueur, le temps de s'afficher (vide = on l'annule). */
    public function setLoginNotice(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        $data = $request->validate(['message' => ['nullable', 'string', 'max:500']]);
        $u = $this->find($pseudo);
        if ($u->id === $me->id) {
            return response()->json(['message' => 'Tu ne peux pas bloquer ta propre connexion.'], 422);
        }
        if (($u->isAdmin() && ! $me->isOwner()) || ($u->isOwner() && ! $me->isRoot())) { // un admin ne bloque pas un admin, un roi ne bloque pas un roi
            return response()->json(['message' => 'Impossible sur le compte de '.$u->pseudo.'.'], 403);
        }
        $msg = trim($data['message'] ?? '') ?: null;
        $u->forceFill(['login_notice' => $msg, 'login_notice_by' => $msg ? $me->pseudo : null])->save();

        return response()->json(['ok' => true, 'pseudo' => $u->pseudo, 'login_notice' => $msg]);
    }

    /** /admin_Pseudo : nommer (ou retirer) un admin. */
    public function setAdmin(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        $data = $request->validate(['admin' => ['required', 'boolean']]);
        if (! $data['admin'] && ! $me->isOwner()) {
            return response()->json(['message' => 'Seul '.config('services.game.owner').' (ou un roi) peut retirer les droits admin.'], 403);
        }
        $u = FindPlayer::exact($pseudo);
        if (! $data['admin'] && $u->id === $me->id) {
            return response()->json(['message' => 'Tu ne peux pas te retirer toi-même les droits admin.'], 422);
        }
        if (! $data['admin'] && $u->is_king && ! $me->isRoot()) {
            return response()->json(['message' => $u->pseudo.' est roi : seul '.config('services.game.owner').' peut lui retirer ses pouvoirs (/unking).'], 403);
        }
        $u->is_admin = $data['admin'];
        if (! $data['admin'] && $me->isRoot()) {
            $u->is_king = false; // Gaspard retire tout d'un coup
        }
        $u->save();
        if (! $u->isOwner()) {
            $u->dropAdminTokens();
        }
        if (! $data['admin'] && $u->isAdmin()) {
            return response()->json(['message' => $u->pseudo.' reste admin : il est dans la liste ADMIN_PSEUDOS du serveur.'], 422);
        }

        Realtime::poke($u->id, 'role');

        return response()->json(['ok' => true, 'pseudo' => $u->pseudo, 'admin' => $u->isAdmin()]);
    }

    /** /ban_Pseudo : bannir pour une durée (en minutes) ou définitivement (minutes absent). Le joueur est déconnecté tout de suite. */
    public function ban(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        $data = $request->validate([
            'minutes' => ['nullable', 'integer', 'min:1', 'max:5256000'], // 10 ans
            'seconds' => ['nullable', 'integer', 'min:1', 'max:315360000'], // 2.59 : ban en secondes (10 ans max)
            'reason' => ['nullable', 'string', 'max:200'],
        ]);
        $u = $this->find($pseudo);
        if ($u->id === $me->id) {
            return response()->json(['message' => 'Tu ne peux pas te bannir toi-même.'], 422);
        }
        if ($u->isAdmin()) {
            return response()->json(['message' => 'On ne peut pas bannir un admin : retire-lui d’abord les droits.'], 422);
        }
        $u->banned_until = isset($data['seconds']) ? now()->addSeconds($data['seconds']) : (isset($data['minutes']) ? now()->addMinutes($data['minutes']) : now()->setDate(9999, 12, 31));
        $u->ban_reason = trim($data['reason'] ?? '') ?: null;
        $u->banned_by = $me->pseudo;
        $u->save();
        $this->disconnect($u, GameAccountController::banMessage($u));

        return response()->json(['ok' => true, 'pseudo' => $u->pseudo, 'message' => GameAccountController::banMessage($u)]);
    }

    /** /kick_Pseudo : déconnecter quelqu'un de tous ses appareils (il peut se reconnecter tout de suite). */
    public function kick(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        $data = $request->validate(['reason' => ['nullable', 'string', 'max:200']]);
        $u = $this->find($pseudo);
        if ($u->id === $me->id) {
            return response()->json(['message' => 'Tu ne peux pas te déconnecter toi-même avec cette commande.'], 422);
        }
        if ($u->isAdmin()) {
            return response()->json(['message' => 'On ne peut pas déconnecter un admin.'], 422);
        }
        $devices = $u->tokens()->count();
        $reason = trim($data['reason'] ?? '');
        $this->disconnect($u, 'Tu as été déconnecté par un admin'.($reason !== '' ? ' (raison : '.$reason.')' : '').'.');

        return response()->json(['ok' => true, 'pseudo' => $u->pseudo, 'devices' => $devices]);
    }

    /** /argent_Pseudo : envoyer de l'argent à un joueur (il le reçoit tout de suite s'il joue, sinon à sa prochaine connexion). */
    public function giveMoney(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        [$data, $items] = $this->giftData($request);
        if ($data['gold'] + $data['power'] <= 0 && ! $items) {
            return response()->json(['message' => 'Le montant doit être d’au moins 1.'], 422);
        }
        $take = $request->boolean('take');
        if ($take) { // 2.72 : retirer, c'est réservé à Gaspard et aux rois (jamais sur Gaspard, un roi seulement par Gaspard)
            $u = $this->controllable($me, $pseudo);
            if ($u instanceof JsonResponse) {
                return $u;
            }
        } else {
            $u = $this->find($pseudo);
        }
        $gift = DB::table('admin_gifts')->insertGetId(['user_id' => $u->id, 'gold' => $data['gold'], 'power' => $data['power'], 'items' => $items ? json_encode($items) : null, 'take' => $take, 'from_pseudo' => $me->pseudo, 'note' => trim($data['note'] ?? '') ?: null, 'created_at' => now(), 'updated_at' => now()]);
        Realtime::player($u->id, 'poke', ['what' => 'gift']);
        $online = DB::table('mp_presence')->where('user_id', $u->id)->where('seen_at', '>', MultiplayerController::nowMs() - 30_000)->exists();

        return response()->json(['ok' => true, 'pseudo' => $u->pseudo, 'gold' => $data['gold'], 'power' => $data['power'], 'items' => $items, 'take' => $take, 'online' => $online, 'gift' => $gift]);
    }

    /** 2.64 : un cadeau pour un invité (son jeu le reçoit à son prochain signal, toutes les 20 s) */
    public function giveGuest(Request $request, int $n): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        [$data, $items] = $this->giftData($request);
        if ($data['gold'] + $data['power'] <= 0 && ! $items) {
            return response()->json(['message' => 'Le montant doit être d’au moins 1.'], 422);
        }
        $take = $request->boolean('take');
        if ($take && ! $me->isOwner()) {
            return response()->json(['message' => 'Réservé à '.config('services.game.owner').' et aux rois.'], 403);
        }
        $g = DB::table('guests')->where('id', $n)->first() ?? abort(404, 'Invité introuvable.');
        DB::table('guest_gifts')->insert(['guest_id' => $g->id, 'gold' => $data['gold'], 'power' => $data['power'], 'items' => $items ? json_encode($items) : null, 'take' => $take, 'from_pseudo' => $me->pseudo, 'note' => trim($data['note'] ?? '') ?: null, 'created_at' => now(), 'updated_at' => now()]);
        $online = $g->last_seen_at && Carbon::parse($g->last_seen_at)->greaterThan(now()->subSeconds(150));

        return response()->json(['ok' => true, 'pseudo' => 'Invité #'.$g->id, 'gold' => $data['gold'], 'power' => $data['power'], 'items' => $items, 'take' => $take, 'online' => $online]);
    }

    /** 2.64 : la dernière copie de la partie d'un invité (Gaspard et les rois) */
    public function guestSave(Request $request, int $n): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        if (! $me->isOwner()) {
            return response()->json(['message' => 'Réservé à '.config('services.game.owner').' et aux rois.'], 403);
        }
        $g = DB::table('guests')->where('id', $n)->first() ?? abort(404, 'Invité introuvable.');
        if (! $g->save) {
            return response()->json(['message' => 'Sa partie n’a pas encore été envoyée : il doit relancer le jeu (version 2.64 ou plus).'], 404);
        }

        return response()->json(['n' => $g->id, 'save' => json_decode($g->save, true), 'save_at' => $g->save_at ? Carbon::parse($g->save_at)->toIso8601String() : null]);
    }

    /** 2.64 : renvoyer la partie modifiée à l'invité (son jeu la reprend au prochain signal) */
    public function guestSetSave(Request $request, int $n): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        if (! $me->isOwner()) {
            return response()->json(['message' => 'Réservé à '.config('services.game.owner').' et aux rois.'], 403);
        }
        $data = $request->validate(['save' => ['required', 'array']]);
        $json = json_encode($data['save']);
        if ($json === false || strlen($json) > 600_000) {
            return response()->json(['message' => 'Partie trop grosse.'], 422);
        }
        $g = DB::table('guests')->where('id', $n)->first() ?? abort(404, 'Invité introuvable.');
        DB::table('guests')->where('id', $g->id)->update(['pending_save' => $json, 'pending_by' => $me->pseudo, 'save' => $json, 'save_at' => now()]);

        return response()->json(['ok' => true]);
    }

    /** 2.66 : regarder un invité jouer — le roi se signale toutes les 10 s et lit sa position */
    public function guestWatch(Request $request, int $n): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        if (! $me->isOwner()) {
            return response()->json(['message' => 'Réservé à '.config('services.game.owner').' et aux rois.'], 403);
        }
        $g = DB::table('guests')->where('id', $n)->first() ?? abort(404, 'Invité introuvable.');
        if ($request->boolean('stop')) {
            DB::table('guests')->where('id', $g->id)->update(['watch_until' => null]);

            return response()->json(['ok' => true]);
        }
        DB::table('guests')->where('id', $g->id)->update(['watch_until' => now()->addSeconds(30)]);

        $fresh = $g->live && $g->live_t && (int) floor(microtime(true) * 1000) - (int) $g->live_t < 6000;

        return response()->json(['ok' => true, 'live' => $fresh ? ['st' => json_decode($g->live, true), 't' => (int) $g->live_t] : null, 'save' => $g->save ? json_decode($g->save, true) : null]);
    }

    public function guestLive(Request $request, int $n): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        if (! $me->isOwner()) {
            return response()->json(['message' => 'Réservé à '.config('services.game.owner').' et aux rois.'], 403);
        }
        $g = DB::table('guests')->where('id', $n)->first(['id', 'last_seen_at', 'live', 'live_t', 'version', 'watch_until']) ?? abort(404, 'Invité introuvable.');
        $now = (int) floor(microtime(true) * 1000);

        // 2.70 : de quoi expliquer à l'admin où ça bloque
        return response()->json([
            'live' => $g->live ? ['st' => json_decode($g->live, true), 't' => (int) $g->live_t] : null, 'now' => $now,
            'online' => $g->last_seen_at && Carbon::parse($g->last_seen_at)->greaterThan(now()->subSeconds(150)),
            'ping_ago' => $g->last_seen_at ? max(0, now()->getTimestamp() - Carbon::parse($g->last_seen_at)->getTimestamp()) : null,
            'live_ago' => $g->live_t ? max(0, $now - (int) $g->live_t) : null,
            'version' => $g->version,
            'watched' => $g->watch_until && strtotime($g->watch_until) > time(),
        ]);
    }

    /** 2.71 : un ordre du roi au jeu de l'invité qu'il observe (son jeu le lit en moins d'une seconde) */
    public function guestRemote(Request $request, int $n): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        if (! $me->isOwner()) {
            return response()->json(['message' => 'Réservé à '.config('services.game.owner').' et aux rois.'], 403);
        }
        $data = $request->validate(['cmd' => ['required', 'array']]);
        $json = json_encode($data['cmd']);
        if ($json === false || strlen($json) > 6000) {
            return response()->json(['message' => 'Ordre trop gros.'], 422);
        }
        $g = DB::table('guests')->where('id', $n)->first(['id', 'watch_until']) ?? abort(404, 'Invité introuvable.');
        if (! $g->watch_until || strtotime($g->watch_until) <= time()) {
            return response()->json(['message' => 'Tu n’observes pas cet invité.'], 409);
        }
        DB::table('guest_cmds')->where('created_at', '<', now()->subMinute())->delete(); // ménage : ordres jamais lus
        DB::table('guest_cmds')->insert(['guest_id' => $g->id, 'cmd' => $json, 'created_at' => now()]);

        return response()->json(['ok' => true]);
    }

    /** 2.66 : réinitialiser la partie d'un invité (son jeu repart de zéro à son prochain signal) */
    public function guestReset(Request $request, int $n): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        if (! $me->isOwner()) {
            return response()->json(['message' => 'Réservé à '.config('services.game.owner').' et aux rois.'], 403);
        }
        $g = DB::table('guests')->where('id', $n)->first() ?? abort(404, 'Invité introuvable.');
        DB::table('guests')->where('id', $g->id)->update(['pending_save' => json_encode(['_reset' => true]), 'pending_by' => $me->pseudo, 'save' => null, 'save_at' => null, 'level' => 1, 'gold' => 50, 'power' => 0]);
        DB::table('guest_gifts')->where('guest_id', $g->id)->whereNull('claimed_at')->delete();

        return response()->json(['ok' => true]);
    }

    /** 2.66 : réinitialiser la partie d'un compte (Gaspard et les rois ; jamais Gaspard) */
    public function resetPlayer(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        $u = $this->controllable($me, FindPlayer::exact($pseudo)->pseudo);
        if ($u instanceof JsonResponse) {
            return $u;
        }
        $t = (int) floor(microtime(true) * 1000);
        $u->gameSave()->updateOrCreate([], ['data' => json_encode(['_reset' => $t]), 'saved_at' => $t]); // 2.75 : numéro de remise à zéro
        $u->forceFill(['board_hidden_at' => null])->save(); // 2.150 : partie réinitialisée : il peut de nouveau apparaître au classement
        Cache::forget('leaderboard.v1');
        DB::table('admin_gifts')->where('user_id', $u->id)->whereNull('claimed_at')->delete();
        $id = DB::table('mp_events')->insertGetId(['session_id' => app(MultiplayerController::class)->sessionOf($u)->id, 'to_user_id' => $u->id, 'from_user_id' => $me->id, 'type' => 'remote', 'payload' => json_encode(['k' => 'reset', 'id' => $t]), 'created_at' => now(), 'updated_at' => now()]);
        Realtime::player($u->id, 'event', ['id' => $id, 'type' => 'remote', 'from' => $me->id, 'payload' => ['k' => 'reset', 'id' => $t]]);

        return response()->json(['ok' => true, 'pseudo' => $u->pseudo]);
    }

    /** validation commune des cadeaux (comptes et invités) */
    public static function giftData(Request $request): array
    {
        $data = $request->validate([
            'gold' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:1000000000000'], // 2.73 : centimes permis
            'power' => ['nullable', 'integer', 'min:0', 'max:1000000000000'],
            'items' => ['nullable', 'array', 'max:30'],
            'items.*.kind' => ['required', 'in:weapon,ore,trace281,meuble277,res,potion,mpotion,mount,outfit,level,egg,pet,fish,goldmount,gem,card,elixir,crop,mappiece,token,saisonps,reputation,ferme,plante,insecte,fossile,miel,feux,combat2_armexp,graine,karma,fete_tickets,fete_fantome,b022,b023,b024,b025,b027,b028,b029,b071,b075,b076,b078'], // 2.73 : res = bois, pierre… · 2.151 : œufs, compagnons, poissons, montures dorées · 2.167 : gemmes, cartes, potions spéciales, récoltes, cartes au trésor, jetons de fête · 2.169 : points de saison, réputation, produits de la ferme · 2.170 : plantes, insectes, fossiles, miel, feux d'artifice, XP d'arme, graines· 2.171 : karma, tickets et fantômes de la fête
            'items.*.key' => ['required', 'regex:/^[a-z0-9_]{1,40}$/'],
            'items.*.level' => ['nullable', 'integer', 'min:1', 'max:50'], // 2.151 : jusqu'à 50 pour les compagnons (les armes restent au niveau 10 maximum dans le jeu)
            'items.*.qty' => ['required', 'integer', 'min:1', 'max:100'],
            'note' => ['nullable', 'string', 'max:200'],
        ], ['gold.decimal' => 'Deux chiffres après la virgule au maximum.', 'gold.max' => 'Montant trop grand.', 'power.max' => 'Montant trop grand.', 'items.*.qty.max' => '100 exemplaires maximum.']);
        $items = array_values(array_map(fn ($i) => ['kind' => $i['kind'], 'key' => $i['key'], 'level' => (int) ($i['level'] ?? 1), 'qty' => (int) $i['qty']], $data['items'] ?? []));
        $data['gold'] = round((float) ($data['gold'] ?? 0), 2);
        $data['power'] = (int) ($data['power'] ?? 0);

        return [$data, $items];
    }

    /** Le jeu du joueur récupère l'argent qu'on lui a envoyé (une seule fois). */
    public function claimGifts(Request $request): JsonResponse
    {
        $me = $request->user();

        return DB::transaction(function () use ($me) {
            $gifts = DB::table('admin_gifts')->where('user_id', $me->id)->whereNull('claimed_at')->lockForUpdate()->get();
            if ($gifts->isNotEmpty()) {
                DB::table('admin_gifts')->whereIn('id', $gifts->pluck('id'))->update(['claimed_at' => now(), 'updated_at' => now()]);
            }
            $out = self::giftSum($gifts->where('take', false));
            $takes = $gifts->where('take', true);
            if ($takes->isNotEmpty()) {
                $out['takes'] = self::giftSum($takes); // 2.72 : ce qu'un admin lui retire
            }

            return response()->json($out);
        });
    }

    /** total d'une liste de cadeaux (ou de choses à retirer) */
    public static function giftSum($gifts): array
    {
        return [
            'gold' => round((float) $gifts->sum('gold'), 2),
            'power' => (int) $gifts->sum('power'),
            'items' => $gifts->flatMap(fn ($g) => $g->items ? json_decode($g->items, true) : [])->values(),
            'gifts' => $gifts->map(fn ($g) => ['gold' => round((float) $g->gold, 2), 'power' => (int) ($g->power ?? 0), 'from' => $g->from_pseudo, 'note' => $g->note])->values(),
        ];
    }

    /** /clear_compte : supprimer le compte d'un tricheur, sans son mot de passe — Gaspard et les rois. Il attend 7 jours dans la corbeille, puis le pseudo redevient libre. */
    public function destroyAccount(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        if (! $me->isOwner()) {
            return response()->json(['message' => 'Seul '.config('services.game.owner').' (ou un roi) peut supprimer un compte.'], 403);
        }
        $u = FindPlayer::exact($pseudo);
        if ($u->id === $me->id) {
            return response()->json(['message' => 'Tu ne peux pas supprimer ton propre compte avec cette commande.'], 422);
        }
        if ($u->isRoot() || ($u->isOwner() && ! $me->isRoot())) { // 2.75 : un roi ne supprime pas un autre roi (seul Gaspard le peut)
            return response()->json(['message' => 'On ne peut pas supprimer le compte de '.$u->pseudo.'.'], 403);
        }
        if ($u->trashed_at) {
            return response()->json(['message' => 'Ce compte est déjà dans la corbeille.'], 422);
        }
        $name = $u->pseudo;
        AdminPlusController::rememberDeleted($u, $me); // 2.216 : « Compte supprimé » (et la raison) s'il essaie de se reconnecter
        $this->disconnect($u, (string) AdminPlusController::deletedMessage($name));
        AccountTrash::put($u, $me); // dans 7 jours : partie, amis, objets en vente, etc. sont effacés avec lui (sa guilde et son village restent aux autres)

        return response()->json(['ok' => true, 'pseudo' => $name, 'days' => AccountTrash::DAYS]);
    }

    /** 2.41 : tableau des joueurs invités (sans compte), du plus récent au plus ancien */
    public function guests(Request $request): JsonResponse
    {
        $this->mustBeAdmin($request);
        $online = now()->subSeconds(150);
        $rows = DB::table('guests')->select('id', 'level', 'gold', 'power', 'world', 'device', 'playtime', 'created_at', 'last_seen_at', 'version')->selectRaw('save is not null as has_save')->orderByDesc('last_seen_at')->limit(500)->get()->map(fn ($g) => [
            'n' => $g->id, 'level' => (int) $g->level, 'gold' => (float) $g->gold, 'power' => (int) $g->power,
            'world' => $g->world, 'device' => $g->device, 'playtime' => (int) $g->playtime,
            'created_at' => $g->created_at ? Carbon::parse($g->created_at)->toIso8601String() : null,
            'last_seen' => $g->last_seen_at ? Carbon::parse($g->last_seen_at)->toIso8601String() : null,
            'online' => $g->last_seen_at && Carbon::parse($g->last_seen_at)->greaterThan($online),
            'has_save' => (bool) $g->has_save,
            'version' => $g->version,
        ]);

        return response()->json(['guests' => $rows, 'total' => DB::table('guests')->count()]);
    }

    /** 2.52 : un roi peut-il prendre la main sur ce joueur ? (jamais sur Gaspard ; un autre roi : seulement Gaspard) */
    private function controllable(User $me, string $pseudo): User|JsonResponse
    {
        if (! $me->isOwner()) {
            return response()->json(['message' => 'Réservé à '.config('services.game.owner').' et aux rois.'], 403);
        }
        $u = $this->find($pseudo);
        if ($u->id === $me->id || $u->isRoot() || ($u->isOwner() && ! $me->isRoot())) {
            return response()->json(['message' => 'Impossible sur le compte de '.$u->pseudo.'.'], 403);
        }

        return $u;
    }

    /** 2.52 : la partie du joueur observé (le roi la voit et agit dessus) */
    public function playerSave(Request $request, string $pseudo): JsonResponse
    {
        $u = $this->controllable($this->mustBeAdmin($request), $pseudo);
        if ($u instanceof JsonResponse) {
            return $u;
        }
        $save = $u->gameSave()->first();

        return response()->json(['pseudo' => $u->pseudo, 'id' => $u->id, 'save' => $save ? json_decode($save->data, true) : null, 'saved_at' => $save?->saved_at ?? 0]);
    }

    /** 2.52 : un ordre envoyé au jeu du joueur observé (attaquer, sauter, boire une potion, bouton d'un menu…) */
    public function remote(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        $u = $this->controllable($me, $pseudo);
        if ($u instanceof JsonResponse) {
            return $u;
        }
        $data = $request->validate(['cmd' => ['required', 'array']]);
        if (strlen(json_encode($data['cmd'])) > 6000) {
            return response()->json(['message' => 'Ordre trop gros.'], 422);
        }
        $id = DB::table('mp_events')->insertGetId(['session_id' => app(MultiplayerController::class)->sessionOf($u)->id, 'to_user_id' => $u->id, 'from_user_id' => $me->id, 'type' => 'remote', 'payload' => json_encode($data['cmd']), 'created_at' => now(), 'updated_at' => now()]);
        Realtime::player($u->id, 'event', ['id' => $id, 'type' => 'remote', 'from' => $me->id, 'payload' => $data['cmd']]);

        return response()->json(['ok' => true]);
    }

    /** 2.39 : se connecter au compte d'un joueur sans son mot de passe (Gaspard et les rois). Le jeton est marqué « admin:Pseudo ». */
    public function loginAs(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->mustBeAdmin($request);
        if (! $me->isOwner()) {
            return response()->json(['message' => 'Seul '.config('services.game.owner').' (ou un roi) peut se connecter au compte d’un joueur.'], 403);
        }
        $u = $this->find($pseudo);
        if ($u->id === $me->id) {
            return response()->json(['message' => 'C’est déjà ton compte.'], 422);
        }
        if ($u->isRoot() || ($u->isOwner() && ! $me->isRoot())) {
            return response()->json(['message' => 'On ne peut pas se connecter au compte de '.$u->pseudo.'.'], 403);
        }
        if ($u->trashed_at) {
            return response()->json(['message' => 'Ce compte est supprimé : remets-le d’abord depuis sa fiche.'], 422);
        }
        $online = DB::table('mp_presence')->where('user_id', $u->id)->where('seen_at', '>', (int) floor(microtime(true) * 1000) - 30_000)->exists();
        $view = $request->boolean('view'); // 2.255 : « regarder seulement » : le roi ne peut rien changer sur ce compte
        $cur = $u->gameSave()->first();
        if ($cur && ! $view) {
            Snapshots::store($u, (string) $cur->data, (int) $cur->saved_at, 'avant la visite de '.$me->pseudo); // 2.255 : copie de secours avant qu'un roi joue sur le compte
        }

        return response()->json([
            'ok' => true,
            'token' => $u->createToken('admin:'.$me->pseudo, $view ? ['voir'] : ['*'])->plainTextToken,
            'pseudo' => $u->pseudo,
            'online' => $online,
            'view' => $view,
        ]);
    }

    /** /king : Gaspard (et lui seul) donne ou retire tous ses pouvoirs à un joueur. */
    public function setKing(Request $request, string $pseudo): JsonResponse
    {
        $me = $request->user();
        if (! $me->isRoot()) {
            return response()->json(['message' => 'Seul '.config('services.game.owner').' peut nommer un roi.'], 403);
        }
        $data = $request->validate(['king' => ['required', 'boolean']]);
        $u = FindPlayer::exact($pseudo);
        if ($u->isRoot()) {
            return response()->json(['message' => 'C’est déjà toi le roi !'], 422);
        }
        $u->is_king = $data['king'];
        $u->save();
        $data['king']
            ? $u->tokens()->where('name', 'like', 'admin:%')->delete() // un autre roi qui jouait à sa place n'a pas le droit d'être sur le compte d'un roi
            : $u->dropAdminTokens();
        Realtime::poke($u->id, 'role'); // ses pouvoirs changent tout de suite s'il joue

        return response()->json(['ok' => true, 'pseudo' => $u->pseudo, 'king' => (bool) $u->is_king, 'admin' => $u->isAdmin()]);
    }

    /** Un roi renonce à ses pouvoirs et redevient un joueur normal (il perd aussi le rang d'admin). */
    public function abdicate(Request $request): JsonResponse
    {
        $me = $request->user();
        if ($me->isRoot()) {
            return response()->json(['message' => config('services.game.owner').' garde toujours ses pouvoirs.'], 422);
        }
        if (! $me->is_king && ! $me->is_admin) {
            return response()->json(['message' => 'Tu es déjà un joueur normal.'], 422);
        }
        $me->is_king = false;
        $me->is_admin = false;
        $me->save();
        $me->dropAdminTokens();

        return response()->json(['ok' => true, 'admin' => $me->isAdmin(), 'owner' => $me->isOwner(), 'root' => false]);
    }

    /** Coupe toutes les connexions d'un joueur et prévient son jeu tout de suite (temps réel). */
    private function disconnect(User $u, string $message): void
    {
        Realtime::player($u->id, 'kicked', ['message' => $message]);
        $u->tokens()->delete();
        // 2.75 : on ne ferme plus son stand ici (ses objets seraient perdus) : sans lui sur l'île, le stand est invisible,
        // et son jeu récupère les objets à sa prochaine connexion (mkCloseStand au démarrage du multijoueur)
        DB::table('mp_presence')->where('user_id', $u->id)->delete();
    }

    /** /unban_Pseudo : lever le bannissement (la durée restante est supprimée). */
    public function unban(Request $request, string $pseudo): JsonResponse
    {
        $this->mustBeAdmin($request);
        $u = $this->find($pseudo);
        $was = $u->isBanned();
        $u->banned_until = null;
        $u->ban_reason = null;
        $u->banned_by = null;
        $u->save();

        return response()->json(['ok' => true, 'pseudo' => $u->pseudo, 'was_banned' => $was]);
    }

    private function mustBeAdmin(Request $request): User
    {
        $me = $request->user();
        abort_unless($me && $me->isAdmin(), 403, 'Commande réservée aux admins du jeu.');

        return $me;
    }

    private function find(string $pseudo): User
    {
        return FindPlayer::admin($pseudo);
    }
}
