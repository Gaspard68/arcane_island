<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AdminLog;
use App\Support\Perms;
use App\Support\Realtime;
use App\Support\SaveRead;
use App\Support\ServerSettings;
use App\Support\Wallet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Multijoueur d'Arcane Island (synchronisation par requêtes régulières, sans serveur de websockets) :
 * - sessions de 25 joueurs maximum, avec un code de partage qui change toutes les 15 min,
 *   privées puis publiques au bout d'1 h réelle ;
 * - présence (qui est où, position, vie…) pour voir les autres joueurs dans les mondes ;
 * - chat de session, invitations dans sa base ;
 * - arène : combats entre joueurs avec mises (si quelqu'un se déconnecte, chacun récupère sa mise) ;
 * - tables de l'île du Commerce : échange en tête-à-tête entre deux joueurs.
 * La partie de chaque joueur reste dans sa sauvegarde : changer de session ne fait rien perdre.
 */
class MultiplayerController extends Controller
{
    public const MAX_PLAYERS = 25;

    public const ONLINE_MS = 10_000;          // vu il y a moins de 10 s = en ligne

    public const ARENA_DROP_MS = 12_000;      // combattant muet depuis 12 s = déconnecté

    private const CODE_TTL_MIN = 15;

    private const PUBLIC_AFTER_MIN = 60;

    private const COUNTDOWN_MS = 5_000;

    public const EMPTY_AFTER_MS = 300_000;    // session sans personne depuis 5 min = supprimée

    /** Îles arènes : chacune a ses propres combats. */
    public const ARENAS = ['arene', 'arene_marbre', 'arene_cristal'];

    private const COMMERCE = 'commerce';

    private const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    /* ------------------------------------------------------------ sessions */

    public static function nowMs(): int
    {
        return (int) now()->getTimestampMs();
    }

    private function newCode(): string
    {
        do {
            $code = '';
            for ($i = 0; $i < 6; $i++) {
                $code .= self::CODE_CHARS[random_int(0, strlen(self::CODE_CHARS) - 1)];
            }
        } while (DB::table('mp_sessions')->where('code', $code)->exists());

        return $code;
    }

    private function createSession(User $owner, ?string $name = null): object
    {
        $id = DB::table('mp_sessions')->insertGetId([
            'name' => Str::limit(trim($name ?: 'Session de '.$owner->pseudo), 38, ''),
            'code' => $this->newCode(),
            'code_expires_at' => now()->addMinutes(self::CODE_TTL_MIN),
            'owner_id' => $owner->id,
            'public_at' => now(), // 2.43 : publique tout de suite (le créateur peut la rendre privée)
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return DB::table('mp_sessions')->find($id);
    }

    /** Session actuelle du joueur (créée s'il n'en a pas), avec un code à jour. */
    public function sessionOf(User $user): object
    {
        $s = $user->mp_session_id ? DB::table('mp_sessions')->find($user->mp_session_id) : null;
        if (! $s) {
            $s = $this->createSession($user);
            $user->forceFill(['mp_session_id' => $s->id])->save();
        }

        return now()->greaterThan($s->code_expires_at) ? $this->refreshCode($s) : $s;
    }

    /** Nouveau code toutes les 15 min ; l'ancien reste valable 15 min de plus (un ami vient peut-être de le recevoir). */
    private function refreshCode(object $s): object
    {
        $stillFresh = now()->lessThan(Carbon::parse($s->code_expires_at)->addMinutes(self::CODE_TTL_MIN));
        DB::table('mp_sessions')->where('id', $s->id)->update(['prev_code' => $stillFresh ? $s->code : null, 'code' => $this->newCode(), 'code_expires_at' => now()->addMinutes(self::CODE_TTL_MIN)]);

        return DB::table('mp_sessions')->find($s->id);
    }

    /**
     * Supprime les sessions où il n'y a plus personne depuis 5 min. On garde celles qui contiennent encore
     * quelque chose à un joueur (objet en vente, mise ou gain d'arène pas récupéré, échange pas appliqué).
     */
    public function pruneEmptySessions(): int
    {
        $cut = self::nowMs() - self::EMPTY_AFTER_MS;
        $busy = DB::table('mp_presence')->where('seen_at', '>', $cut)->distinct()->pluck('session_id');
        $ids = DB::table('mp_sessions')->where('created_at', '<', now()->subMinutes(5))->whereNotIn('id', $busy)->limit(200)->pluck('id');
        $n = 0;
        foreach ($ids as $id) {
            $keep = DB::table('market_listings')->where('session_id', $id)->where('status', 'active')->exists()
                || DB::table('arena_rounds')->where('session_id', $id)->whereIn('status', ['waiting', 'fighting'])->exists()
                || DB::table('arena_entries')->join('arena_rounds', 'arena_rounds.id', '=', 'arena_entries.round_id')->where('arena_rounds.session_id', $id)
                    ->whereIn('arena_entries.result', ['refund', 'win'])->where('arena_entries.claimed', false)->exists()
                || DB::table('mp_trades')->where('session_id', $id)->where('status', 'done')->where(fn ($q) => $q->where('a_applied', false)->orWhere('b_applied', false))->exists();
            if (! $keep) {
                DB::table('mp_sessions')->where('id', $id)->delete(); // les joueurs rattachés en recevront une nouvelle à leur retour
                $n++;
            }
        }

        return $n;
    }

    private function onlineCount(int $sessionId, ?int $exceptUser = null): int
    {
        return DB::table('mp_presence')->where('session_id', $sessionId)->where('seen_at', '>', self::nowMs() - 60_000)
            ->when($exceptUser, fn ($q) => $q->where('user_id', '!=', $exceptUser))->count();
    }

    private function sessionInfo(object $s, User $me): array
    {
        $publicIn = max(0, now()->diffInSeconds($s->public_at, false));

        return [
            'id' => $s->id,
            'name' => $s->name,
            'code' => $s->code,
            'code_left' => (int) max(0, now()->diffInSeconds($s->code_expires_at, false)),
            'public' => $publicIn <= 0,
            'public_in' => (int) $publicIn,
            'owner' => $s->owner_id ? DB::table('users')->where('id', $s->owner_id)->value('pseudo') : null,
            'is_owner' => (int) $s->owner_id === (int) $me->id,
            'online' => $this->onlineCount($s->id),
            'max' => ! empty($s->village_id) ? self::VILLAGE_MAX : self::MAX_PLAYERS,
            'village' => ! empty($s->village_id),
        ];
    }

    public function hello(Request $request): JsonResponse
    {
        $me = $request->user();

        return response()->json(['me' => (int) $me->id, 'session' => $this->sessionInfo($this->sessionOf($me), $me)]);
    }

    public function sessions(Request $request): JsonResponse
    {
        $me = $request->user();
        $mine = $this->sessionOf($me);
        $king = $me->isOwner(); // 2.44 : Gaspard et les rois voient aussi les sessions privées
        $rows = DB::table('mp_sessions')->when(! $king, fn ($q) => $q->where('public_at', '<=', now()))->orderByDesc('id')->limit(200)->get();
        // 2.75 : nombre de joueurs et pseudo du créateur en 2 requêtes pour toute la liste (au lieu de 2 par session)
        $counts = DB::table('mp_presence')->whereIn('session_id', $rows->pluck('id'))->where('seen_at', '>', self::nowMs() - 60_000)
            ->selectRaw('session_id, count(*) as n')->groupBy('session_id')->pluck('n', 'session_id');
        $owners = DB::table('users')->whereIn('id', $rows->pluck('owner_id')->filter()->unique())->pluck('pseudo', 'id');
        $list = $rows
            ->map(fn ($s) => ['id' => $s->id, 'name' => $s->name, 'online' => (int) ($counts[$s->id] ?? 0), 'max' => self::MAX_PLAYERS, 'mine' => (int) $s->id === (int) $mine->id, 'owner' => $s->owner_id ? ($owners[$s->owner_id] ?? null) : null, 'private' => now()->lessThan($s->public_at)])
            ->filter(fn ($x) => $x['online'] > 0 || $x['mine']) // pas de session vide dans la liste
            ->sortByDesc('online')->values()->take(30);

        return response()->json(['sessions' => $list, 'current' => $this->sessionInfo($mine, $me)]);
    }

    public function create(Request $request): JsonResponse
    {
        $data = $request->validate(['name' => ['nullable', 'string', 'max:38']]);
        $me = $request->user();
        if ($stop = ChatFilterController::check($me, (string) ($data['name'] ?? ''), 'mot')) {
            return $stop;
        }
        $returned = $this->leaveSession($me);
        $s = $this->createSession($me, $data['name'] ?? null);
        $me->forceFill(['mp_session_id' => $s->id])->save();

        return response()->json(['session' => $this->sessionInfo($s, $me), 'market_returned' => $returned]);
    }

    /** 2.43 : le créateur rend sa session publique (tout le monde la voit et la rejoint) ou privée (avec le code seulement) */
    public function visibility(Request $request): JsonResponse
    {
        $data = $request->validate(['public' => ['required', 'boolean']]);
        $me = $request->user();
        $s = $this->sessionOf($me);
        if ((int) $s->owner_id !== (int) $me->id) {
            return response()->json(['message' => 'Seul le créateur de la session peut la rendre publique ou privée.'], 403);
        }
        DB::table('mp_sessions')->where('id', $s->id)->update(['public_at' => $data['public'] ? now() : now()->addYears(10), 'updated_at' => now()]);

        return response()->json(['session' => $this->sessionInfo(DB::table('mp_sessions')->find($s->id), $me)]);
    }

    public function join(Request $request): JsonResponse
    {
        $data = $request->validate(['code' => ['nullable', 'string', 'max:12'], 'id' => ['nullable', 'integer']]);
        $me = $request->user();
        if (! empty($data['code'])) {
            // code tapé : majuscules, sans espaces ni tirets
            $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $data['code']));
            $s = DB::table('mp_sessions')->where('code', $code)->first();
            if ($s && now()->greaterThan($s->code_expires_at)) {
                $s = $this->refreshCode($s); // personne n'était là pour changer le code : on le fait maintenant
                $s = $s->code === $code || $s->prev_code === $code ? $s : null;
            }
            $s = $s ?: DB::table('mp_sessions')->where('prev_code', $code)->where('code_expires_at', '>', now())->first();
            if (! $s) {
                return response()->json(['message' => 'Code inconnu ou expiré : demande le code affiché en ce moment dans le panneau Multijoueur de ton ami (il change toutes les 15 minutes), ou ajoute-le en ami pour rejoindre sa session d’un bouton.'], 404);
            }
        } else {
            $s = DB::table('mp_sessions')->where('id', $data['id'] ?? 0)->when(! $me->isOwner(), fn ($q) => $q->where('public_at', '<=', now()))->first(); // les rois entrent aussi dans les sessions privées
            if (! $s) {
                return response()->json(['message' => 'Cette session n’est pas publique : demande son code.'], 404);
            }
        }

        return $this->joinSession($me, $s);
    }

    private function joinSession(User $me, object $s): JsonResponse
    {
        if ((int) $s->id === (int) $me->mp_session_id) {
            return response()->json(['session' => $this->sessionInfo($this->sessionOf($me), $me), 'market_returned' => []]);
        }
        $max = ! empty($s->village_id) ? self::VILLAGE_MAX : self::MAX_PLAYERS; // 2.240 : la session d'un village garde 50 places
        if ($this->onlineCount($s->id, $me->id) >= $max) {
            return response()->json(['message' => 'Session pleine ('.$max.' joueurs maximum).'], 422);
        }
        $returned = $this->leaveSession($me);
        $me->forceFill(['mp_session_id' => $s->id])->save();

        return response()->json(['session' => $this->sessionInfo($this->sessionOf($me), $me), 'market_returned' => $returned]);
    }

    /* ------------------------------------------------------------ village */

    public const VILLAGE_MAX = 50;

    /** 2.231 : la session du village : ses habitants (et les visiteurs autorisés) s'y retrouvent dès qu'ils arrivent, 50 joueurs au plus. */
    public function villageJoin(Request $request): JsonResponse
    {
        $data = $request->validate(['village' => ['required', 'integer']]);
        $me = $request->user();
        $vid = (int) $data['village'];
        $v = DB::table('villages')->where('id', $vid)->first();
        $ok = $v && (DB::table('village_members')->where('village_id', $vid)->where('user_id', $me->id)->exists()
            || DB::table('village_passes')->where('village_id', $vid)->where('user_id', $me->id)->where(fn ($q) => $q->where('permanent', true)->orWhere('expires_at', '>', now()))->exists());
        if (! $ok) {
            return response()->json(['message' => 'Il te faut l’autorisation d’un habitant pour aller sur l’île de ce village'], 403);
        }
        $s = DB::table('mp_sessions')->where('village_id', $vid)->first();
        if (! $s) {
            $s = $this->createSession($me, '🏘️ '.$v->name);
            DB::table('mp_sessions')->where('id', $s->id)->update(['village_id' => $vid, 'public_at' => now()->addYears(10)]); // privée : on y entre par le village
            $s = DB::table('mp_sessions')->find($s->id);
        }
        if ((int) $s->id === (int) $me->mp_session_id) {
            return response()->json(['session' => ['max' => self::VILLAGE_MAX] + $this->sessionInfo($this->sessionOf($me), $me), 'market_returned' => []]);
        }
        if ($this->onlineCount($s->id, $me->id) >= self::VILLAGE_MAX) {
            return response()->json(['message' => 'Le village est plein (50 joueurs en même temps).'], 422);
        }
        $cur = $me->mp_session_id ? DB::table('mp_sessions')->find($me->mp_session_id) : null;
        if ($cur && ! $cur->village_id) {
            $me->forceFill(['village_prev_session' => $cur->id]); // pour la retrouver en partant
        }
        $returned = $this->leaveSession($me);
        $me->forceFill(['mp_session_id' => $s->id])->save();

        return response()->json(['session' => ['max' => self::VILLAGE_MAX] + $this->sessionInfo($this->sessionOf($me), $me), 'market_returned' => $returned]);
    }

    /** En quittant l'île du village, on retrouve la session où l'on était avant (ou une nouvelle si elle n'existe plus). */
    public function villageBack(Request $request): JsonResponse
    {
        $me = $request->user();
        $cur = $me->mp_session_id ? DB::table('mp_sessions')->find($me->mp_session_id) : null;
        if (! $cur || ! $cur->village_id) {
            return response()->json(['session' => $this->sessionInfo($this->sessionOf($me), $me), 'market_returned' => []]);
        }
        $prev = $me->village_prev_session ? DB::table('mp_sessions')->find($me->village_prev_session) : null;
        $returned = $this->leaveSession($me);
        $me->forceFill(['village_prev_session' => null, 'mp_session_id' => $prev ? $prev->id : null])->save();

        return response()->json(['session' => $this->sessionInfo($this->sessionOf($me), $me), 'market_returned' => $returned]);
    }

    /* ------------------------------------------------------------ amis */

    /** 2.209 : statut choisi par le joueur (en ligne, occupé, ne pas déranger), envoyé avec sa position. */
    private static function statusOf(object $p): string
    {
        $st = json_decode((string) $p->state, true)['st'] ?? 'on';

        return in_array($st, ['on', 'busy', 'dnd'], true) ? $st : 'on';
    }

    /** 2.242 : ce que les rivalités entre amis comparent (niveau, force, série de jours) */
    private static function friendStats(?string $raw): array
    {
        $sv = json_decode((string) $raw, true);
        $sv = is_array($sv) ? $sv : [];

        return ['lvl' => max(1, (int) SaveRead::num($sv['level'] ?? 1)), 'pow' => (int) SaveRead::num($sv['power'] ?? 0), 'streak' => (int) SaveRead::num($sv['att136']['st']['n'] ?? 0)];
    }

    public function friends(Request $request): JsonResponse
    {
        $me = $request->user();
        $now = self::nowMs();
        $rows = DB::table('friendships')->where('user_id', $me->id)->orWhere('friend_id', $me->id)->get();
        $ids = $rows->map(fn ($f) => (int) $f->user_id === (int) $me->id ? (int) $f->friend_id : (int) $f->user_id)->unique()->values();
        $users = DB::table('users')->whereIn('id', $ids)->get(['id', 'pseudo', 'mp_session_id'])->keyBy('id');
        $pres = DB::table('mp_presence')->whereIn('user_id', $ids)->get()->keyBy('user_id');
        $saves = DB::table('game_saves')->whereIn('user_id', $ids)->pluck('data', 'user_id'); // 2.242 : niveau, force et série de jours (rivalités entre amis)
        $friends = [];
        $incoming = [];
        $outgoing = [];
        foreach ($rows as $f) {
            $otherId = (int) $f->user_id === (int) $me->id ? (int) $f->friend_id : (int) $f->user_id;
            $u = $users[$otherId] ?? null;
            if (! $u) {
                continue;
            }
            $p = $pres[$otherId] ?? null;
            $row = ['id' => $f->id, 'user' => $otherId, 'pseudo' => $u->pseudo, 'since' => $f->created_at ? Carbon::parse($f->created_at)->getTimestampMs() : null,
                'online' => $p && $p->seen_at > $now - 60_000];
            if ($f->status === 'accepted') {
                $on = $p && $p->seen_at > $now - 60_000;
                $friends[] = $row + ['online' => $on, 'world' => $on ? $p->world : null, 'status' => $on ? self::statusOf($p) : null, 'same_session' => $u->mp_session_id && (int) $u->mp_session_id === (int) $me->mp_session_id,
                    'session' => $u->mp_session_id ? DB::table('mp_sessions')->where('id', $u->mp_session_id)->value('name') : null, 'stats' => self::friendStats($saves[$otherId] ?? null)];
            } elseif ((int) $f->friend_id === (int) $me->id) {
                $incoming[] = $row;
            } else {
                $outgoing[] = $row;
            }
        }
        usort($friends, fn ($a, $b) => [$b['online'], $a['pseudo']] <=> [$a['online'], $b['pseudo']]);

        return response()->json(compact('friends', 'incoming', 'outgoing'));
    }

    /** Pseudo simplifié pour comparer : minuscules, sans accents, espaces, tirets ni soulignés. */
    private function pseudoKey(string $p): string
    {
        return preg_replace('/[^a-z0-9]/', '', strtolower(Str::ascii(trim($p))));
    }

    public function friendRequest(Request $request): JsonResponse
    {
        $data = $request->validate(['pseudo' => ['required_without:user', 'nullable', 'string', 'max:32'], 'user' => ['nullable', 'integer']]);
        $me = $request->user();
        $other = null;
        if (! empty($data['user'])) {
            $other = User::find($data['user']);
        } else {
            $typed = (string) ($data['pseudo'] ?? '');
            $other = User::whereRaw('LOWER(pseudo) = ?', [mb_strtolower(trim($typed))])->first();
            if (! $other) { // pseudo tapé avec un espace, un accent ou une majuscule de différence
                $key = $this->pseudoKey($typed);
                $similar = [];
                User::query()->select(['id', 'pseudo'])->orderBy('id')->chunk(500, function ($users) use ($key, $me, &$other, &$similar) {
                    foreach ($users as $u) {
                        if ((int) $u->id === (int) $me->id) {
                            continue;
                        }
                        $k = $this->pseudoKey($u->pseudo);
                        if ($k === $key) {
                            $other = $u;

                            return false;
                        }
                        $d = levenshtein($k, $key);
                        if ($key !== '' && (str_contains($k, $key) || str_contains($key, $k) || $d <= max(1, intdiv(strlen($key), 4)))) {
                            $similar[$u->pseudo] = $d;
                        }
                    }
                });
                if (! $other) {
                    asort($similar);
                    $suggest = array_slice(array_keys($similar), 0, 5);

                    return response()->json([
                        'message' => $suggest
                            ? 'Aucun joueur « '.trim($typed).' ». Tu voulais dire : '.implode(', ', $suggest).' ?'
                            : 'Aucun compte en ligne « '.trim($typed).' ». Vérifie le pseudo exact (Compte, en haut) : un joueur « invité » doit d’abord créer un compte.',
                        'suggest' => $suggest,
                    ], 404);
                }
            }
        }
        if (! $other) {
            return response()->json(['message' => 'Ce joueur n’existe plus.'], 404);
        }
        if ((int) $other->id === (int) $me->id) {
            return response()->json(['message' => 'Tu ne peux pas t’ajouter toi-même.'], 422);
        }
        $mine = DB::table('friendships')->where('user_id', $me->id)->where('friend_id', $other->id)->first();
        $theirs = DB::table('friendships')->where('user_id', $other->id)->where('friend_id', $me->id)->first();
        if (($mine && $mine->status === 'accepted') || ($theirs && $theirs->status === 'accepted')) {
            return response()->json(['message' => $other->pseudo.' est déjà ton ami.'], 422);
        }
        if ($theirs) { // il m'avait déjà demandé : on devient amis
            DB::table('friendships')->where('id', $theirs->id)->update(['status' => 'accepted', 'updated_at' => now()]);
            Realtime::poke((int) $other->id, 'friends');

            return response()->json(['message' => 'Vous êtes maintenant amis !', 'status' => 'accepted']);
        }
        if ($mine) {
            return response()->json(['message' => 'Demande déjà envoyée à '.$other->pseudo.'.'], 422);
        }
        DB::table('friendships')->insert(['user_id' => $me->id, 'friend_id' => $other->id, 'status' => 'pending', 'created_at' => now(), 'updated_at' => now()]);
        Realtime::poke((int) $other->id, 'friends');

        return response()->json(['message' => 'Demande d’ami envoyée à '.$other->pseudo.'.', 'status' => 'pending'], 201);
    }

    public function friendAccept(Request $request, int $id): JsonResponse
    {
        $n = DB::table('friendships')->where('id', $id)->where('friend_id', $request->user()->id)->where('status', 'pending')->update(['status' => 'accepted', 'updated_at' => now()]);
        if ($n) {
            Realtime::poke((int) DB::table('friendships')->where('id', $id)->value('user_id'), 'friends');
        }

        return $n ? response()->json(['ok' => true]) : response()->json(['message' => 'Demande introuvable.'], 404);
    }

    public function friendRemove(Request $request, int $id): JsonResponse
    {
        $me = $request->user()->id;
        DB::table('friendships')->where('id', $id)->where(fn ($q) => $q->where('user_id', $me)->orWhere('friend_id', $me))->delete();

        return response()->json(['ok' => true]);
    }

    /** Rejoindre la session d'un ami (même si elle est privée). */
    public function friendJoin(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $f = DB::table('friendships')->where('id', $id)->where('status', 'accepted')->where(fn ($q) => $q->where('user_id', $me->id)->orWhere('friend_id', $me->id))->first();
        if (! $f) {
            return response()->json(['message' => 'Ce joueur n’est pas ton ami.'], 404);
        }
        $friend = User::find((int) $f->user_id === (int) $me->id ? $f->friend_id : $f->user_id);
        $s = $friend && $friend->mp_session_id ? DB::table('mp_sessions')->find($friend->mp_session_id) : null;
        if (! $s) {
            return response()->json(['message' => 'Ton ami n’a pas encore de session.'], 404);
        }

        return $this->joinSession($me, $s);
    }

    /** Admins : rejoindre la session de n'importe quel joueur (depuis le tableau des comptes), sans être son ami. */
    public function adminJoin(Request $request, string $pseudo): JsonResponse
    {
        $me = $request->user();
        abort_unless($me->isAdmin(), 403, 'Commande réservée aux admins du jeu.');
        $u = User::where('pseudo', $pseudo)->first() ?? User::whereRaw('LOWER(pseudo) = ?', [mb_strtolower($pseudo)])->first();
        abort_unless($u, 404, 'Aucun joueur avec le pseudo « '.$pseudo.' ».');
        if ($u->id !== $me->id) {
            AdminLog::add($me, 'rejoindre', $u->pseudo); // 2.191 : journal des actions admin
        }
        if ($u->id === $me->id) {
            return response()->json(['message' => 'C’est toi !'], 422);
        }
        $s = $u->mp_session_id ? DB::table('mp_sessions')->find($u->mp_session_id) : null;
        if (! $s) {
            return response()->json(['message' => $u->pseudo.' n’a pas encore de session (il ne s’est pas connecté au multijoueur).'], 404);
        }
        $res = $this->joinSession($me, $s);
        $data = $res->getData(true);
        if ($res->getStatusCode() === 200) {
            $data['target'] = (int) $u->id;
            $data['target_pseudo'] = $u->pseudo;

            return response()->json($data);
        }

        return $res;
    }

    /** Admins : se téléporter sur un joueur en ligne (on rejoint sa session si besoin) ; renvoie son monde, sa position et, s'il est chez lui, sa maison. */
    public function adminTp(Request $request, string $pseudo): JsonResponse
    {
        $me = $request->user();
        abort_unless($me->isAdmin(), 403, 'Commande réservée aux admins du jeu.');
        $u = User::where('pseudo', $pseudo)->first() ?? User::whereRaw('LOWER(pseudo) = ?', [mb_strtolower($pseudo)])->first();
        abort_unless($u, 404, 'Aucun joueur avec le pseudo « '.$pseudo.' ».');
        if ($u->id !== $me->id) {
            AdminLog::add($me, 'teleporter', $u->pseudo); // 2.191 : journal des actions admin
        }
        if ($u->id === $me->id) {
            return response()->json(['message' => 'C’est toi !'], 422);
        }
        $p = DB::table('mp_presence')->where('user_id', $u->id)->where('seen_at', '>', self::nowMs() - 30_000)->first();
        if (! $p) {
            return response()->json(['message' => $u->pseudo.' n’est pas en ligne en ce moment.'], 404);
        }
        $out = ['switched' => false];
        if ((int) $p->session_id !== (int) $me->mp_session_id) {
            $s = DB::table('mp_sessions')->find($p->session_id);
            $res = $this->joinSession($me, $s);
            if ($res->getStatusCode() !== 200) {
                return $res;
            }
            $out = $res->getData(true) + ['switched' => true];
        }
        $st = json_decode($p->state, true) ?: [];
        [$world, $owner] = array_pad(explode('@', $p->world, 2), 2, null);
        $house = null;
        if ($owner) {
            $raw = DB::table('game_saves')->where('user_id', (int) $owner)->value('data');
            $house = $raw ? (json_decode($raw)->house ?? null) : null;
        }

        return response()->json($out + [
            'target' => (int) $u->id, 'target_pseudo' => $u->pseudo, 'world' => $world, 'x' => (float) ($st['x'] ?? 0), 'z' => (float) ($st['z'] ?? 0),
            'owner' => $owner ? (int) $owner : null, 'owner_pseudo' => $owner ? DB::table('users')->where('id', (int) $owner)->value('pseudo') : null, 'house' => $house,
        ]);
    }

    /** Quitter sa session : stand fermé (objets rendus), échanges annulés, combat abandonné ou mise rendue. */
    private function leaveSession(User $me): array
    {
        $returned = MarketController::closeStandOf($me->id);
        DB::table('mp_trades')->where('status', 'open')->where(fn ($q) => $q->where('a_id', $me->id)->orWhere('b_id', $me->id))->update(['status' => 'cancelled', 'updated_at' => now()]);
        $this->arenaLeave($me);
        DB::table('mp_presence')->where('user_id', $me->id)->delete();
        WeatherController::clearFor($me); // la météo qu'il avait choisie (admin) reste dans l'ancienne session : elle s'arrête

        return $returned;
    }

    /* ------------------------------------------------------------ synchronisation */

    public function sync(Request $request): JsonResponse
    {
        $data = $request->validate([
            'world' => ['required', 'string', 'max:60', 'not_regex:/[<>"\'&\s]/'], // montré aux amis et aux admins
            'state' => ['nullable', 'array'],
            'chat_since' => ['nullable', 'integer', 'min:0'],
            'boss_hit' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ]);
        $me = $request->user();
        $s = $this->sessionOf($me);
        $now = self::nowMs();
        $state = $data['state'] ?? [];
        if (! $me->isAdmin()) {
            unset($state['iv'], $state['sp']); // invisibilité (/invisible) et « j'observe un joueur » : réservés aux admins
        }
        $encoded = json_encode($state);
        if (strlen($encoded) > 8000) {
            // trop gros : on enlève d'abord les effets d'attaque, mais on garde toujours l'apparence (tenue, transformation, armure, arme)
            unset($state['fx'], $state['wd']);
            $encoded = json_encode($state);
            if (strlen($encoded) > 8000) {
                $state = array_intersect_key($state, array_flip(['x', 'z', 'rot', 'hp', 'max', 'o', 'w', 'ss', 'pk', 'em', 'el', 'ar', 'jy', 'lvl', 'm', 'a', 'as', 'table', 'stand', 'iv', 'sp', 'lk', 'vw', 'vp', 'ty', 'pn', 'mn', 'ti', 'gt', 'c2p', 'c2e', 'fh', 'vb', 'dw', 'da']));
                $encoded = json_encode($state);
            }
        }

        DB::table('mp_presence')->updateOrInsert(['user_id' => $me->id], [
            'session_id' => $s->id, 'pseudo' => $me->pseudo, 'world' => $data['world'], 'state' => $encoded, 'seen_at' => $now,
        ]);

        // le ménage des vieilles données est fait par le planificateur (App\Support\GameEvents::cleanup)

        $players = DB::table('mp_presence')->where('session_id', $s->id)->where('user_id', '!=', $me->id)
            ->where('seen_at', '>', $now - self::ONLINE_MS)->get()
            ->map(fn ($p) => ['id' => (int) $p->user_id, 'pseudo' => $p->pseudo, 'world' => $p->world, 'age' => $now - $p->seen_at] + (json_decode($p->state, true) ?: []));

        $since = (int) ($data['chat_since'] ?? 0);
        $chatQ = DB::table('mp_messages')->where('session_id', $s->id)->orderByDesc('id');
        $chat = ($since > 0 ? $chatQ->where('id', '>', $since)->limit(50) : $chatQ->limit(15))->get()->reverse()->values()
            ->map(fn ($m) => ['id' => $m->id, 'pseudo' => $m->pseudo, 'text' => $m->text, 'mine' => (int) $m->user_id === (int) $me->id]);

        $events = DB::table('mp_events')->where('to_user_id', $me->id)->orderBy('id')->limit(100)->get();
        if ($events->isNotEmpty()) {
            DB::table('mp_events')->whereIn('id', $events->pluck('id'))->delete();
        }

        return response()->json([
            'now' => $now,
            'me' => (int) $me->id,
            'session' => $this->sessionInfo($s, $me),
            'players' => $players,
            'chat' => $chat,
            'events' => $events->map(fn ($e) => ['id' => (int) $e->id, 'type' => $e->type, 'from' => $e->from_user_id ? (int) $e->from_user_id : null, 'payload' => $e->payload ? json_decode($e->payload, true) : null]),
            'trade' => $this->tradeTick($me, $s, $data['world'], $state),
            'arena' => $this->arenaTick($me, $s),
            'friend_requests' => DB::table('friendships')->where('friend_id', $me->id)->where('status', 'pending')->count(),
            'gift' => DB::table('admin_gifts')->where('user_id', $me->id)->whereNull('claimed_at')->exists(), // argent envoyé par un admin
            'weather' => WeatherController::forSession((int) $s->id), // météo choisie par un admin de la session (sinon la météo commune)
            'treasures' => $this->treasuresOf((int) $s->id),
            'boss' => $this->bossTick($me, (int) $s->id, $now, (float) ($data['boss_hit'] ?? 0)),
        ]);
    }

    /* ------------------------------------------------------------ boss géant de session (2.157) */

    public const BOSS_EVERY_MS = 7_200_000; // un boss toutes les 2 heures, toujours aux mêmes heures (0 h, 2 h, 4 h… heure de Paris)

    public const BOSS_WINDOW_MS = 600_000;  // il reste 10 minutes

    public const BOSS_HIT_MAX = 3.0;        // au plus 3 % de sa vie par synchro et par joueur

    /**
     * Le boss géant de la session : il apparaît toutes les 2 heures (heures paires de Paris), tous les joueurs de la session tapent
     * sur le même (vie commune en %). Chacun envoie ce qu'il lui a enlevé avec sa synchro.
     *
     * @return array<string, mixed>|null
     */
    /** Décalage de l'heure de Paris (heure d'hiver ou d'été) en ms, pour que le boss arrive toujours aux mêmes heures. */
    public static function parisOffsetMs(int $ms): int
    {
        return \Carbon\Carbon::createFromTimestampMs($ms)->setTimezone('Europe/Paris')->getOffset() * 1000;
    }

    /** [créneau de 2 heures (heure de Paris), le boss est-il là en ce moment ?, décalage de Paris (ms)] */
    public static function bossSlot(int $now): array
    {
        $off = self::parisOffsetMs($now);

        return [intdiv($now + $off, self::BOSS_EVERY_MS), ($now + $off) % self::BOSS_EVERY_MS < self::BOSS_WINDOW_MS, $off];
    }

    /**
     * Le boss est créé par le planificateur (App\Support\GameEvents::sessionBosses, toutes les 10 s) : ici on ne fait que le lire
     * et lui envoyer les coups. Après ses 10 minutes, il est montré reparti tout de suite (le planificateur l'écrit en base).
     */
    private function bossTick(User $me, int $sessionId, int $now, float $hit): ?array
    {
        [$slot, $active, $off] = self::bossSlot($now);
        $boss = DB::table('session_bosses')->where('session_id', $sessionId)->where('slot', $slot)->first();
        if (! $boss) {
            return null;
        }
        if ($boss->status === 'on' && ! $active) {
            $boss->status = 'gone';
        }
        $hit = min(self::BOSS_HIT_MAX, $hit);
        if ($hit > 0 && $boss->status === 'on') {
            $boss = DB::transaction(function () use ($boss, $hit, $me) {
                $b = DB::table('session_bosses')->where('id', $boss->id)->lockForUpdate()->first();
                if ($b->status !== 'on') {
                    return $b;
                }
                $done = min($hit, (float) $b->hp);
                $hp = max(0.0, (float) $b->hp - $done);
                DB::table('session_bosses')->where('id', $b->id)->update(['hp' => $hp, 'status' => $hp <= 0 ? 'won' : 'on', 'updated_at' => now()]);
                $row = DB::table('session_boss_hits')->where('boss_id', $b->id)->where('user_id', $me->id)->first();
                if ($row) {
                    DB::table('session_boss_hits')->where('id', $row->id)->update(['pct' => (float) $row->pct + $done, 'updated_at' => now()]);
                } else {
                    DB::table('session_boss_hits')->insert(['boss_id' => $b->id, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'pct' => $done, 'created_at' => now(), 'updated_at' => now()]);
                }

                return DB::table('session_bosses')->where('id', $b->id)->first();
            });
        }
        $hits = DB::table('session_boss_hits')->where('boss_id', $boss->id)->orderByDesc('pct')->get();
        $rank = $hits->search(fn ($h) => (int) $h->user_id === (int) $me->id);

        return [
            'slot' => $slot, 'hp' => round((float) $boss->hp, 3), 'status' => $boss->status,
            'ends' => $slot * self::BOSS_EVERY_MS + self::BOSS_WINDOW_MS - $off,
            'top' => $hits->take(5)->map(fn ($h) => ['pseudo' => $h->pseudo, 'pct' => round((float) $h->pct, 2)])->values()->all(),
            'mine' => $rank === false ? 0 : round((float) $hits[$rank]->pct, 3),
            'rank' => $rank === false ? null : $rank + 1,
            'fighters' => $hits->count(),
        ];
    }

    /* ------------------------------------------------------------ trésors cachés (les mêmes pour toute la session) */

    public const TREASURE_MS = 900_000; // un trésor trouvé revient 15 min plus tard, caché ailleurs

    /** @return array<string, array{n: int, until: int, by: string|null}> les trésors déjà trouvés de la session, par monde */
    private function treasuresOf(int $sessionId): array
    {
        return DB::table('mp_treasures')->where('session_id', $sessionId)->get()
            ->mapWithKeys(fn ($t) => [$t->world => ['n' => (int) $t->n, 'until' => (int) $t->until, 'by' => $t->pseudo]])->all();
    }

    /** Un joueur déterre le trésor d'un monde : le premier l'a, il disparaît pour toute la session. */
    public function treasure(Request $request): JsonResponse
    {
        $data = $request->validate(['world' => ['required', 'string', 'max:60', 'regex:/^[a-z0-9_]+(#[0-9]+)?$/'], 'n' => ['required', 'integer', 'min:0']]);
        $me = $request->user();
        $s = $this->sessionOf($me);
        $now = self::nowMs();
        $won = DB::transaction(function () use ($s, $data, $me, $now) {
            $t = DB::table('mp_treasures')->where('session_id', $s->id)->where('world', $data['world'])->lockForUpdate()->first();
            if ($t && ((int) $t->until > $now || (int) $t->n !== (int) $data['n'])) {
                return false; // déjà trouvé par quelqu'un (ou ce n'est plus ce trésor-là)
            }
            DB::table('mp_treasures')->updateOrInsert(['session_id' => $s->id, 'world' => $data['world']], [
                'n' => (int) $data['n'] + 1, 'until' => $now + self::TREASURE_MS, 'pseudo' => $me->pseudo, 'created_at' => now(), 'updated_at' => now(),
            ]);

            return true;
        });
        $all = $this->treasuresOf((int) $s->id);
        if (! $won) {
            $by = $all[$data['world']]['by'] ?? null;

            return response()->json(['message' => $by ? $by.' a trouvé ce trésor avant toi !' : 'Ce trésor a déjà été trouvé.', 'treasures' => $all], 409);
        }
        Realtime::session((int) $s->id, 'treasure', ['world' => $data['world'], 'by' => $me->pseudo] + $all[$data['world']]);

        return response()->json(['ok' => true, 'treasures' => $all]);
    }

    public function chat(Request $request): JsonResponse
    {
        $raw = $request->input('text');
        if (! (is_string($raw) && str_starts_with(ltrim($raw), '/')) && ($stop = Perms::deny($request->user(), 'tchat'))) {
            return $stop;
        }
        $data = $request->validate(['text' => ['required', 'string', 'max:200']]);
        $me = $request->user();
        $s = $this->sessionOf($me);
        $text = trim(preg_replace('/\s+/u', ' ', $data['text']));
        if ($text === '') {
            return response()->json(['message' => 'Message vide'], 422);
        }
        $slow = (int) (ServerSettings::get('slow')['seconds'] ?? 0); // tchat au ralenti (les admins et aide-admins ne sont pas ralentis)
        if ($slow && ! $me->isMod()) {
            $last = DB::table('mp_messages')->where('user_id', $me->id)->max('created_at');
            $wait = $last ? $slow - (int) \Carbon\Carbon::parse($last)->diffInSeconds(now(), true) : 0;
            if ($wait > 0) {
                return response()->json(['message' => '🐢 Tchat au ralenti : attends encore '.$wait.' s.', 'slow' => $wait], 429);
            }
        }
        if ($stop = ChatFilterController::check($me, $text)) {
            return $stop; // 2.192 : mot interdit : le message n'est pas affiché, l'auteur est banni
        }
        $id = DB::table('mp_messages')->insertGetId(['session_id' => $s->id, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'text' => $text, 'created_at' => now(), 'updated_at' => now()]);
        Realtime::session((int) $s->id, 'chat', ['id' => $id, 'pseudo' => $me->pseudo, 'text' => $text, 'uid' => (int) $me->id]);

        return response()->json(['id' => $id], 201);
    }

    /** Inviter un joueur de sa session dans sa base (on envoie l'apparence de sa maison). */
    public function invite(Request $request): JsonResponse
    {
        $data = $request->validate(['to' => ['required', 'integer'], 'house' => ['nullable', 'array']]);
        $me = $request->user();
        $s = $this->sessionOf($me);
        $to = DB::table('mp_presence')->where('user_id', $data['to'])->where('session_id', $s->id)->where('seen_at', '>', self::nowMs() - self::ONLINE_MS)->first();
        if (! $to) {
            return response()->json(['message' => 'Ce joueur n’est plus en ligne dans ta session.'], 404);
        }
        $house = json_encode($data['house'] ?? []);
        if (strlen($house) > 60_000) {
            $house = '{}';
        }
        // 2.239 : un habitant d'un village invite chez lui : on va sur l'île du village
        $vil = DB::table('village_members')->where('user_id', $me->id)->value('village_id');
        $this->event($s->id, $to->user_id, $me->id, 'invite', ['host' => $me->id, 'pseudo' => $me->pseudo, 'house' => json_decode($house, true), 'village' => $vil ? (int) $vil : null]);

        return response()->json(['ok' => true]);
    }

    private function event(int $sessionId, int $to, ?int $from, string $type, array $payload = []): void
    {
        $id = DB::table('mp_events')->insertGetId(['session_id' => $sessionId, 'to_user_id' => $to, 'from_user_id' => $from, 'type' => $type, 'payload' => json_encode($payload), 'created_at' => now(), 'updated_at' => now()]);
        // tout de suite par WebSocket ; la synchronisation HTTP le redonne aussi (le jeu ignore les doublons)
        Realtime::player($to, 'event', ['id' => $id, 'type' => $type, 'from' => $from, 'payload' => $payload]);
    }

    /* ------------------------------------------------------------ arène */

    private static function isArena(?string $world): bool
    {
        return in_array($world, self::ARENAS, true);
    }

    private function currentRound(int $sessionId, string $world): ?object
    {
        return DB::table('arena_rounds')->where('session_id', $sessionId)->where('world', $world)->whereIn('status', ['waiting', 'fighting'])->orderByDesc('id')->first();
    }

    /** Le combat (en attente ou en cours) où ce joueur est inscrit, quelle que soit l'arène. */
    private function myRound(int $sessionId, int $userId): ?object
    {
        return DB::table('arena_rounds')->where('session_id', $sessionId)->whereIn('status', ['waiting', 'fighting'])
            ->whereIn('id', DB::table('arena_entries')->where('user_id', $userId)->whereNull('result')->select('round_id'))
            ->orderByDesc('id')->first();
    }

    private function presenceOf(int $userId): ?object
    {
        return DB::table('mp_presence')->where('user_id', $userId)->first();
    }

    /** Fin du combat s'il ne reste qu'un combattant (il gagne toutes les mises). */
    private function checkWinner(object $round): void
    {
        $alive = DB::table('arena_entries')->where('round_id', $round->id)->where('alive', true)->get();
        if (($round->mode ?? 'ffa') === 'duo') {
            // 2.206 : 2 contre 2 : c'est fini quand il ne reste qu'une équipe debout ; toute l'équipe gagne (même un équipier tombé)
            $teams = $alive->pluck('team')->unique();
            if ($teams->count() > 1) {
                return;
            }
            if ($teams->count() === 0) {
                $this->cancelRound($round);

                return;
            }
            $tw = (int) $teams->first();
            DB::table('arena_rounds')->where('id', $round->id)->update(['status' => 'done', 'winner_id' => $alive->first()->user_id, 'updated_at' => now()]);
            DB::table('arena_entries')->where('round_id', $round->id)->whereNull('result')->update(['result' => DB::raw('CASE WHEN team = '.$tw." THEN 'win' ELSE 'lose' END")]);

            return;
        }
        if ($alive->count() > 1) {
            return;
        }
        if ($alive->count() === 1) {
            $w = $alive->first();
            DB::table('arena_rounds')->where('id', $round->id)->update(['status' => 'done', 'winner_id' => $w->user_id, 'updated_at' => now()]);
            // 2.75 : seulement les inscrits encore en jeu (une mise déjà rendue reste rendue)
            DB::table('arena_entries')->where('round_id', $round->id)->whereNull('result')->update(['result' => DB::raw('CASE WHEN user_id = '.(int) $w->user_id." THEN 'win' ELSE 'lose' END")]);
        } else {
            $this->cancelRound($round);
        }
    }

    private function cancelRound(object $round): void
    {
        DB::table('arena_rounds')->where('id', $round->id)->update(['status' => 'cancelled', 'updated_at' => now()]);
        DB::table('arena_entries')->where('round_id', $round->id)->whereNull('result')->update(['result' => 'refund']);
    }

    private function arenaTick(User $me, object $s): array
    {
        $now = self::nowMs();
        foreach (DB::table('arena_rounds')->where('session_id', $s->id)->whereIn('status', ['waiting', 'fighting'])->get() as $round) {
            $before = $round->status;
            DB::transaction(function () use (&$round, $now) {
                $round = DB::table('arena_rounds')->lockForUpdate()->find($round->id);
                $entries = DB::table('arena_entries')->where('round_id', $round->id)->whereNull('result')->get();
                foreach ($entries as $e) {
                    $p = $this->presenceOf($e->user_id);
                    $gone = ! $p || $p->seen_at < $now - self::ARENA_DROP_MS;
                    $away = $p && ! $gone && $p->world !== $round->world;
                    if ($round->status === 'fighting' && $e->alive && $gone) {
                        if ($now < (int) $round->starts_at) {
                            // déconnecté pendant le compte à rebours : combat annulé, chacun garde ses objets
                            $this->cancelRound($round);

                            return;
                        }
                        // 2.75 : déconnecté en plein combat = abandon (on ne peut plus annuler un combat perdu en fermant le jeu)
                        DB::table('arena_entries')->where('id', $e->id)->update(['alive' => false]);

                        continue;
                    }
                    if ($round->status === 'waiting' && ($gone || $away)) {
                        DB::table('arena_entries')->where('id', $e->id)->update(['alive' => false, 'result' => 'refund']);
                    } elseif ($round->status === 'fighting' && $e->alive && $away) {
                        DB::table('arena_entries')->where('id', $e->id)->update(['alive' => false]); // parti en plein combat : abandon
                    }
                }
                if ($round->status === 'fighting') {
                    $this->checkWinner($round);
                } elseif ($round->status === 'waiting' && DB::table('arena_entries')->where('round_id', $round->id)->whereNull('result')->count() >= (($round->mode ?? 'ffa') === 'duo' ? 4 : 2)) {
                    DB::table('arena_rounds')->where('id', $round->id)->update(['status' => 'fighting', 'starts_at' => $now + self::COUNTDOWN_MS, 'updated_at' => now()]);
                }
            });
            if (DB::table('arena_rounds')->where('id', $round->id)->value('status') !== $before) {
                Realtime::pokeSession((int) $s->id, 'arena');
            }
        }
        // on montre le combat de l'arène où l'on est (ou celui où l'on est inscrit)
        $here = $this->presenceOf($me->id);
        $world = $here && self::isArena($here->world) ? $here->world : ($this->myRound($s->id, $me->id)->world ?? self::ARENAS[0]);
        $show = $this->currentRound($s->id, $world) ?: DB::table('arena_rounds')->where('session_id', $s->id)->where('world', $world)->where('updated_at', '>', now()->subSeconds(15))->orderByDesc('id')->first();
        $out = ['round' => null, 'payout' => DB::table('arena_entries')->where('user_id', $me->id)->whereIn('result', ['refund', 'win'])->where('claimed', false)->exists()];
        if ($show) {
            $entries = DB::table('arena_entries')->where('round_id', $show->id)->get();
            $pot = ['gold' => 0, 'power' => 0, 'items' => 0, 'mounts' => 0];
            foreach ($entries as $e) {
                if ($e->result === 'refund') {
                    continue; // 2.75 : une mise rendue n'est plus dans le pot
                }
                $st = json_decode($e->stake, true) ?: [];
                $pot['gold'] += (int) ($st['gold'] ?? 0);
                $pot['power'] += (int) ($st['power'] ?? 0);
                $pot['items'] += isset($st['item']) && ($st['item']['kind'] ?? '') !== 'mount' ? 1 : 0;
                $pot['mounts'] = ($pot['mounts'] ?? 0) + (($st['item']['kind'] ?? '') === 'mount' ? 1 : 0);
            }
            $mine = $entries->first(fn ($e) => (int) $e->user_id === (int) $me->id);
            $out['round'] = [
                'id' => $show->id,
                'status' => $show->status,
                'starts_in' => $show->starts_at ? max(0, $show->starts_at - $now) : null,
                'winner' => $show->winner_id ? DB::table('users')->where('id', $show->winner_id)->value('pseudo') : null,
                'mode' => $show->mode ?? 'ffa',
                'fighters' => $entries->filter(fn ($e) => $e->result !== 'refund' || $show->status === 'cancelled')->map(fn ($e) => ['id' => (int) $e->user_id, 'pseudo' => $e->pseudo, 'alive' => (bool) $e->alive, 'team' => $e->team === null ? null : (int) $e->team])->values(),
                'pot' => $pot,
                'me' => $mine ? ['entered' => $mine->result !== 'refund' || $show->status === 'cancelled', 'alive' => (bool) $mine->alive] : null,
            ];
        }

        return $out;
    }

    public function arenaEnter(Request $request): JsonResponse
    {
        if (((int) $request->input('stake.gold', 0) > 0 || (int) $request->input('stake.power', 0) > 0 || ! empty($request->input('stake.item'))) && ($stop = Perms::deny($request->user(), 'miser'))) {
            return $stop;
        }
        $data = $request->validate([
            'stake' => ['required', 'array'],
            'stake.gold' => ['required', 'integer', 'min:0', 'max:1000000000000'],
            'stake.power' => ['required', 'integer', 'min:0', 'max:1000000000000'],
            'stake.item' => ['nullable', 'array'],
            'stake.item.kind' => ['required_with:stake.item', 'in:weapon,ore,res,potion,mount,pet'],
            'stake.item.key' => ['required_with:stake.item', 'regex:/^[a-z0-9_]{1,40}$/'],
            'stake.item.level' => ['nullable', 'integer', 'min:1', 'max:50'],
            'stake.item.qty' => ['required_with:stake.item', 'integer', 'min:1', 'max:100000'],
            'duo' => ['nullable', 'boolean'], // 2.206 : arène 2 contre 2
        ]);
        $me = $request->user();
        if (! empty($data['stake']['item']) && ($stop = Perms::denyItems($me, 'miser', [$data['stake']['item']]))) {
            return $stop;
        }
        $s = $this->sessionOf($me);
        $p = $this->presenceOf($me->id);
        if (! $p || ! self::isArena($p->world) || (int) $p->session_id !== (int) $s->id) {
            return response()->json(['message' => 'Il faut être sur l’île Arène.'], 422);
        }
        $stake = $data['stake'];
        if (! empty($stake['item']) && in_array($stake['item']['kind'], ['mount', 'pet'], true)) {
            $stake['item']['qty'] = 1; // un animal à la fois (2.203 : il garde son niveau)
        }
        if (($stake['gold'] ?? 0) + ($stake['power'] ?? 0) <= 0 && empty($stake['item'])) {
            return response()->json(['message' => 'Mise quelque chose pour entrer (argent, force ou un objet).'], 422);
        }

        $world = $p->world;
        $duo = (bool) ($data['duo'] ?? false);

        return DB::transaction(function () use ($me, $s, $stake, $world, $duo) {
            DB::table('mp_sessions')->where('id', $s->id)->lockForUpdate()->first(); // 2.75 : une seule manche créée à la fois
            if ($this->myRound($s->id, $me->id)) {
                return response()->json(['message' => 'Tu es déjà inscrit à ce combat.'], 409);
            }
            $round = $this->currentRound($s->id, $world);
            if ($round && $round->status === 'fighting') {
                return response()->json(['message' => 'Un combat est en cours : attends la fin pour entrer.'], 409);
            }
            if (! $round) {
                $id = DB::table('arena_rounds')->insertGetId(['session_id' => $s->id, 'world' => $world, 'status' => 'waiting', 'mode' => $duo ? 'duo' : 'ffa', 'created_at' => now(), 'updated_at' => now()]);
                $round = DB::table('arena_rounds')->find($id);
            }
            $team = null;
            if (($round->mode ?? 'ffa') === 'duo') {
                // 2.206 : 2 contre 2 : les inscrits vont dans l'équipe qui a le moins de joueurs (4 au plus)
                $in = DB::table('arena_entries')->where('round_id', $round->id)->whereNull('result')->pluck('team');
                if ($in->count() >= 4) {
                    return response()->json(['message' => 'Ce combat 2 contre 2 est déjà complet.'], 409);
                }
                $team = $in->filter(fn ($x) => (int) $x === 0)->count() <= $in->filter(fn ($x) => (int) $x === 1)->count() ? 0 : 1;
            }
            $led = Wallet::pay($me, $stake['gold'], $stake['power'], empty($stake['item']) ? [] : [$stake['item']]);
            DB::table('arena_entries')->insert(['round_id' => $round->id, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'stake' => json_encode($stake), 'alive' => true, 'team' => $team, 'created_at' => now(), 'updated_at' => now()]);
            Realtime::pokeSession((int) $s->id, 'arena');

            return response()->json(['ok' => true, 'round' => $round->id, 'led' => $led], 201);
        });
    }

    public function arenaHit(Request $request): JsonResponse
    {
        $data = $request->validate(['to' => ['required', 'integer'], 'dmg' => ['required', 'integer', 'min:1', 'max:1000000000']]);
        $me = $request->user();
        $s = $this->sessionOf($me);
        $round = $this->myRound($s->id, $me->id);
        if (! $round || $round->status !== 'fighting' || self::nowMs() < $round->starts_at) {
            return response()->json(['message' => 'Pas de combat en cours'], 409);
        }
        $both = DB::table('arena_entries')->where('round_id', $round->id)->whereIn('user_id', [$me->id, $data['to']])->where('alive', true)->whereNull('result')->get();
        if ($both->count() !== 2) {
            return response()->json(['message' => 'Ce joueur ne combat pas'], 409);
        }
        if (($round->mode ?? 'ffa') === 'duo' && $both->pluck('team')->unique()->count() === 1) {
            return response()->json(['message' => 'C’est ton équipier !'], 409); // 2.206 : pas de coups entre équipiers
        }
        $this->event($s->id, $data['to'], $me->id, 'hit', ['dmg' => $data['dmg'], 'by' => $me->pseudo]);

        return response()->json(['ok' => true]);
    }

    public function arenaDead(Request $request): JsonResponse
    {
        $me = $request->user();
        $s = $this->sessionOf($me);
        DB::transaction(function () use ($me, $s) {
            $round = $this->myRound($s->id, $me->id);
            if (! $round || $round->status !== 'fighting') {
                return;
            }
            DB::table('arena_entries')->where('round_id', $round->id)->where('user_id', $me->id)->update(['alive' => false]);
            $this->checkWinner($round);
        });
        Realtime::pokeSession((int) $s->id, 'arena');

        return response()->json(['ok' => true]);
    }

    private function arenaLeave(User $me): void
    {
        $s = $me->mp_session_id ? DB::table('mp_sessions')->find($me->mp_session_id) : null;
        if (! $s) {
            return;
        }
        DB::transaction(function () use ($me, $s) {
            $round = $this->myRound($s->id, $me->id);
            if (! $round) {
                return;
            }
            $q = DB::table('arena_entries')->where('round_id', $round->id)->where('user_id', $me->id)->whereNull('result');
            if ($round->status === 'waiting') {
                $q->update(['alive' => false, 'result' => 'refund']);
            } else {
                $q->update(['alive' => false]);
                $this->checkWinner($round);
            }
        });
    }

    public function arenaLeaveRoute(Request $request): JsonResponse
    {
        $this->arenaLeave($request->user());
        if ($request->user()->mp_session_id) {
            Realtime::pokeSession((int) $request->user()->mp_session_id, 'arena');
        }

        return response()->json(['ok' => true]);
    }

    /** Gains de l'arène : mise rendue (combat annulé ou quitté avant le début) ou toutes les mises (victoire). */
    /** 2.191 : historique de mes 30 derniers combats d'arène terminés : adversaires, gagné ou perdu, mise et gain. */
    public function arenaHistory(Request $request): JsonResponse
    {
        $me = $request->user();
        $mine = DB::table('arena_entries')->join('arena_rounds', 'arena_rounds.id', '=', 'arena_entries.round_id')
            ->where('arena_entries.user_id', $me->id)->whereIn('arena_rounds.status', ['done', 'cancelled'])
            ->orderByDesc('arena_entries.id')->limit(30)
            ->get(['arena_entries.round_id', 'arena_entries.result', 'arena_entries.stake', 'arena_rounds.status', 'arena_rounds.winner_id', 'arena_rounds.updated_at']);
        $ids = $mine->pluck('round_id')->all();
        $all = $ids ? DB::table('arena_entries')->whereIn('round_id', $ids)->get(['round_id', 'user_id', 'pseudo', 'stake', 'result'])->groupBy('round_id') : collect();
        $sum = function ($rows) {
            $pot = ['gold' => 0, 'power' => 0, 'items' => 0];
            foreach ($rows as $e) {
                if ($e->result === 'refund') {
                    continue;
                }
                $st = json_decode($e->stake, true) ?: [];
                $pot['gold'] += (int) ($st['gold'] ?? 0);
                $pot['power'] += (int) ($st['power'] ?? 0);
                $pot['items'] += isset($st['item']) ? 1 : 0;
            }

            return $pot;
        };
        $out = $mine->map(function ($m) use ($all, $sum, $me) {
            $rows = $all->get($m->round_id, collect());
            $st = json_decode($m->stake, true) ?: [];

            return [
                'id' => (int) $m->round_id,
                'at' => $m->updated_at,
                'result' => $m->status === 'cancelled' || $m->result === 'refund' ? 'refund' : ($m->result ?: 'lose'),
                'winner' => $m->winner_id ? ($rows->firstWhere('user_id', $m->winner_id)->pseudo ?? null) : null,
                'opponents' => $rows->where('user_id', '!=', $me->id)->pluck('pseudo')->values(),
                'stake' => ['gold' => (int) ($st['gold'] ?? 0), 'power' => (int) ($st['power'] ?? 0), 'item' => $st['item'] ?? null],
                'pot' => $sum($rows),
            ];
        });

        return response()->json(['fights' => $out]);
    }

    public function arenaClaim(Request $request): JsonResponse
    {
        $me = $request->user();

        return DB::transaction(function () use ($me) {
            $mine = DB::table('arena_entries')->where('user_id', $me->id)->whereNotNull('result')->where('claimed', false)->lockForUpdate()->get();
            $gold = 0;
            $power = 0;
            $items = [];
            $won = 0;
            $refunded = 0;
            foreach ($mine as $e) {
                if ($e->result === 'refund') {
                    $refunded++;
                    $st = json_decode($e->stake, true) ?: [];
                    $gold += (int) ($st['gold'] ?? 0);
                    $power += (int) ($st['power'] ?? 0);
                    if (! empty($st['item'])) {
                        $items[] = $st['item'];
                    }
                } elseif ($e->result === 'win') {
                    $won++;
                    // 2.206 : en 2 contre 2, les gagnants se partagent les mises (argent et force à parts égales, objets chacun son tour)
                    $winners = DB::table('arena_entries')->where('round_id', $e->round_id)->where('result', 'win')->orderBy('id')->pluck('id')->all();
                    $n = max(1, count($winners));
                    $k = (int) array_search($e->id, $winners, true);
                    $tg = 0;
                    $tp = 0;
                    $i = 0;
                    foreach (DB::table('arena_entries')->where('round_id', $e->round_id)->where(fn ($q) => $q->whereNull('result')->orWhere('result', '!=', 'refund'))->orderBy('id')->get() as $o) { // 2.75 : sans les mises déjà rendues
                        $st = json_decode($o->stake, true) ?: [];
                        $tg += (int) ($st['gold'] ?? 0);
                        $tp += (int) ($st['power'] ?? 0);
                        if (! empty($st['item'])) {
                            if ($i % $n === $k) {
                                $items[] = $st['item'];
                            }
                            $i++;
                        }
                    }
                    $gold += intdiv($tg, $n) + ($k === 0 ? $tg % $n : 0);
                    $power += intdiv($tp, $n) + ($k === 0 ? $tp % $n : 0);
                }
            }
            DB::table('arena_entries')->whereIn('id', $mine->pluck('id'))->update(['claimed' => true]);

            return response()->json(compact('gold', 'power', 'items', 'won', 'refunded'));
        });
    }

    /* ------------------------------------------------------------ tables d'échange (île du Commerce) */

    private function tradeView(object $t, User $me): array
    {
        $side = (int) $t->a_id === (int) $me->id ? 'a' : 'b';
        $other = $side === 'a' ? 'b' : 'a';
        $dec = fn ($v) => $v ? json_decode($v, true) : ['gold' => 0, 'power' => 0, 'items' => [], 'note' => '', 'ask_gold' => 0, 'ask_power' => 0];

        return [
            'id' => $t->id,
            'table' => $t->table_no,
            'status' => $t->status,
            'partner' => DB::table('users')->where('id', $t->{$other.'_id'})->value('pseudo'),
            'mine' => $dec($t->{$side.'_offer'}),
            'theirs' => $dec($t->{$other.'_offer'}),
            'my_ok' => (bool) $t->{$side.'_ok'},
            'their_ok' => (bool) $t->{$other.'_ok'},
            'applied' => (bool) $t->{$side.'_applied'},
            'led' => (int) ($t->{$side.'_led'} ?? 0), // numéro de mon paiement quand l'échange est conclu
            'rev' => crc32(($t->a_offer ?? '').'|'.($t->b_offer ?? '')), // 2.75 : version des deux offres (accepter une offre qui vient de changer est refusé)
        ];
    }

    private function tradeTick(User $me, object $s, string $world, array $state): ?array
    {
        $now = self::nowMs();
        // tables d'échange : île du Commerce, et la table de la Base (entre le propriétaire et ses invités : même monde « base@id »)
        $tradeWorld = $world === self::COMMERCE || str_starts_with($world, 'base@');
        $table = ($tradeWorld && isset($state['table']) && is_numeric($state['table'])) ? (int) $state['table'] : null;
        // échange terminé pas encore appliqué chez moi : on le renvoie jusqu'à confirmation
        $done = DB::table('mp_trades')->where('status', 'done')->where(fn ($q) => $q->where(fn ($q2) => $q2->where('a_id', $me->id)->where('a_applied', false))->orWhere(fn ($q2) => $q2->where('b_id', $me->id)->where('b_applied', false)))->first();
        if ($done) {
            return $this->tradeView($done, $me);
        }
        $open = DB::table('mp_trades')->where('status', 'open')->where(fn ($q) => $q->where('a_id', $me->id)->orWhere('b_id', $me->id))->first();
        if ($open) {
            $otherId = (int) $open->a_id === (int) $me->id ? $open->b_id : $open->a_id;
            $op = $this->presenceOf($otherId);
            $ost = $op ? (json_decode($op->state, true) ?: []) : [];
            $otherHere = $op && $op->seen_at > $now - self::ONLINE_MS && $op->world === $world && (int) ($ost['table'] ?? -1) === (int) $open->table_no;
            if ($table !== (int) $open->table_no || ! $otherHere) {
                DB::table('mp_trades')->where('id', $open->id)->update(['status' => 'cancelled', 'updated_at' => now()]);
                Realtime::poke([(int) $open->a_id, (int) $open->b_id], 'trade');
                $open = null;
            }
        }
        if (! $open && $table !== null) {
            $partner = DB::table('mp_presence')->where('session_id', $s->id)->where('world', $world)->where('user_id', '!=', $me->id)
                ->where('seen_at', '>', $now - self::ONLINE_MS)->get()
                ->first(function ($p) use ($table) {
                    $st = json_decode($p->state, true) ?: [];

                    return (int) ($st['table'] ?? -1) === $table && ! DB::table('mp_trades')->where('status', 'open')->where(fn ($q) => $q->where('a_id', $p->user_id)->orWhere('b_id', $p->user_id))->exists();
                });
            if ($partner) {
                $a = min($me->id, $partner->user_id);
                $b = max($me->id, $partner->user_id);
                $id = DB::table('mp_trades')->insertGetId(['session_id' => $s->id, 'table_no' => $table, 'a_id' => $a, 'b_id' => $b, 'created_at' => now(), 'updated_at' => now()]);
                $open = DB::table('mp_trades')->find($id);
                Realtime::poke([(int) $a, (int) $b], 'trade');
            }
        }

        return $open ? $this->tradeView($open, $me) : null;
    }

    public function tradeOffer(Request $request, int $id): JsonResponse
    {
        if ($stop = Perms::deny($request->user(), 'echanger')) {
            return $stop;
        }
        $data = $request->validate([
            'gold' => ['required', 'integer', 'min:0', 'max:1000000000000'],
            'power' => ['required', 'integer', 'min:0', 'max:1000000000000'],
            'items' => ['nullable', 'array', 'max:12'],
            'items.*.kind' => ['required', 'in:weapon,ore,res,potion,mount,pet'],
            'items.*.key' => ['required', 'regex:/^[a-z0-9_]{1,40}$/'],
            'items.*.level' => ['nullable', 'integer', 'min:1', 'max:50'],
            'items.*.qty' => ['required', 'integer', 'min:1', 'max:100000'],
            'note' => ['nullable', 'string', 'max:200'],
            'ask_gold' => ['nullable', 'integer', 'min:0', 'max:1000000000000'],
            'ask_power' => ['nullable', 'integer', 'min:0', 'max:1000000000000'],
        ]);
        $me = $request->user();
        if ($stop = Perms::denyItems($me, 'echanger', $data['items'] ?? [])) {
            return $stop;
        }

        if ($stop = ChatFilterController::check($me, (string) ($data['note'] ?? ''), 'mot')) {
            return $stop;
        }

        // 2.75 : verrou, et seulement si l'échange est encore ouvert (sinon on changerait un échange déjà conclu)
        return DB::transaction(function () use ($me, $id, $data) {
            $t = DB::table('mp_trades')->where('id', $id)->lockForUpdate()->first();
            if (! $t || $t->status !== 'open' || ! in_array((int) $me->id, [(int) $t->a_id, (int) $t->b_id], true)) {
                return response()->json(['message' => 'Cet échange est terminé.'], 409);
            }
            $side = (int) $t->a_id === (int) $me->id ? 'a' : 'b';
            $offer = ['gold' => $data['gold'], 'power' => $data['power'], 'items' => array_values($data['items'] ?? []), 'note' => trim($data['note'] ?? ''), 'ask_gold' => (int) ($data['ask_gold'] ?? 0), 'ask_power' => (int) ($data['ask_power'] ?? 0)];
            DB::table('mp_trades')->where('id', $id)->where('status', 'open')->update([$side.'_offer' => json_encode($offer), 'a_ok' => false, 'b_ok' => false, 'updated_at' => now()]);
            Realtime::poke([(int) $t->a_id, (int) $t->b_id], 'trade');

            return response()->json(['trade' => $this->tradeView(DB::table('mp_trades')->find($id), $me)]);
        });
    }

    public function tradeOk(Request $request, int $id): JsonResponse
    {
        if ($stop = Perms::deny($request->user(), 'echanger')) {
            return $stop;
        }
        $data = $request->validate(['ok' => ['required', 'boolean'], 'rev' => ['nullable', 'integer']]);
        $me = $request->user();

        return DB::transaction(function () use ($me, $id, $data) {
            $t = DB::table('mp_trades')->where('id', $id)->lockForUpdate()->first();
            if (! $t || $t->status !== 'open' || ! in_array((int) $me->id, [(int) $t->a_id, (int) $t->b_id], true)) {
                return response()->json(['message' => 'Cet échange est terminé.'], 409);
            }
            if ($data['ok'] && isset($data['rev']) && (int) $data['rev'] !== crc32(($t->a_offer ?? '').'|'.($t->b_offer ?? ''))) {
                return response()->json(['message' => 'L’offre vient de changer : regarde-la à nouveau avant d’accepter.', 'trade' => $this->tradeView($t, $me)], 409); // 2.75
            }
            $side = (int) $t->a_id === (int) $me->id ? 'a' : 'b';
            DB::table('mp_trades')->where('id', $id)->update([$side.'_ok' => $data['ok'], 'updated_at' => now()]);
            $t = DB::table('mp_trades')->find($id);
            // vente à prix fixe : le vendeur a fixé son prix, l'acheteur qui le paie et accepte conclut l'achat tout seul
            foreach (['a' => 'b', 'b' => 'a'] as $seller => $buyer) {
                $so = $t->{$seller.'_offer'} ? json_decode($t->{$seller.'_offer'}, true) : null;
                $bo = $t->{$buyer.'_offer'} ? json_decode($t->{$buyer.'_offer'}, true) : null;
                $ask = $so ? (int) ($so['ask_gold'] ?? 0) + (int) ($so['ask_power'] ?? 0) : 0;
                if ($ask > 0 && $t->{$buyer.'_ok'} && ! $t->{$seller.'_ok'} && $bo
                    && (int) ($bo['gold'] ?? 0) >= (int) ($so['ask_gold'] ?? 0) && (int) ($bo['power'] ?? 0) >= (int) ($so['ask_power'] ?? 0)) {
                    DB::table('mp_trades')->where('id', $id)->update([$seller.'_ok' => true, 'updated_at' => now()]);
                    $t = DB::table('mp_trades')->find($id);
                }
            }
            if ($t->a_ok && $t->b_ok) {
                // chacun donne vraiment ce qu'il a promis : s'il manque quelque chose à l'un des deux, l'échange ne se fait pas
                $led = [];
                foreach (['a', 'b'] as $k) {
                    $uid = (int) $t->{$k.'_id'};
                    $o = json_decode((string) $t->{$k.'_offer'}, true) ?: [];
                    $give = [$o['gold'] ?? 0, $o['power'] ?? 0, $o['items'] ?? []];
                    $led[$k.'_led'] = $uid === (int) $me->id ? Wallet::pay($me, ...$give)
                        : Wallet::take($uid, ...$give, other: true);
                }
                DB::table('mp_trades')->where('id', $id)->update($led + ['status' => 'done', 'updated_at' => now()]);
                $t = DB::table('mp_trades')->find($id);
            }
            Realtime::poke([(int) $t->a_id, (int) $t->b_id], 'trade');

            return response()->json(['trade' => $this->tradeView($t, $me)]);
        });
    }

    public function tradeApplied(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $t = DB::table('mp_trades')->find($id);
        if ($t && $t->status === 'done' && in_array((int) $me->id, [(int) $t->a_id, (int) $t->b_id], true)) { // 2.75 : seulement un échange conclu
            DB::table('mp_trades')->where('id', $id)->update([((int) $t->a_id === (int) $me->id ? 'a' : 'b').'_applied' => true]);
        }

        return response()->json(['ok' => true]);
    }
}
