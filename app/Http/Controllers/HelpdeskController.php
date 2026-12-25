<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AdminLog;
use App\Support\FindPlayer;
use App\Support\Realtime;
use App\Support\ServerSettings;
use App\Support\Wallet;
use App\Support\WebPush;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/** Aider et surveiller les joueurs : cadeau à tous, historique, échange annulé, comptes liés, questions, pardons, joueurs surveillés, aide-admins, tableau de bord. */
class HelpdeskController extends Controller
{
    private const DEVICES = 30; // appareils gardés par joueur, les plus récents

    /* ------------------------------------------------------------ cadeaux */

    /** Un cadeau pour tous les comptes (et les invités venus depuis 30 jours), même pas connectés. */
    public function giveAll(Request $request): JsonResponse
    {
        $me = ServerController::admin($request);
        $online = $request->validate(['online' => ['nullable', 'boolean']])['online'] ?? false;
        [$g, $items] = AdminController::giftData($request);
        if ($g['gold'] + $g['power'] <= 0 && ! $items) {
            return response()->json(['message' => 'Choisis au moins une chose à donner.'], 422);
        }
        $batch = Str::random(16);
        $row = ['gold' => $g['gold'], 'power' => $g['power'], 'items' => $items ? json_encode($items) : null, 'take' => false, 'from_pseudo' => $me->pseudo, 'note' => trim((string) ($g['note'] ?? '')) ?: null, 'batch' => $batch, 'created_at' => now(), 'updated_at' => now()];
        $here = ServerSettings::online()->pluck('user_id');
        $users = $online ? $here : DB::table('users')->orderBy('id')->pluck('id');
        $guests = DB::table('guests')->where('last_seen_at', '>', $online ? now()->subSeconds(150) : now()->subDays(30))->orderBy('id')->pluck('id');
        DB::transaction(function () use ($users, $guests, $row) {
            $users->chunk(200)->each(fn ($ids) => DB::table('admin_gifts')->insert($ids->map(fn ($id) => $row + ['user_id' => $id])->values()->all()));
            $guests->chunk(200)->each(fn ($ids) => DB::table('guest_gifts')->insert($ids->map(fn ($id) => $row + ['guest_id' => $id])->values()->all()));
        });
        $here->chunk(90)->each(fn ($ids) => Realtime::player($ids->values()->all(), 'poke', ['what' => 'gift']));
        AdminLog::add($me, 'cadeau_a_tous', null, ['joueurs' => $users->count(), 'invites' => $guests->count(), 'argent' => $g['gold'], 'force' => $g['power'], 'objets' => $items]);

        return response()->json(['ok' => true, 'batch' => $batch, 'players' => $users->count(), 'guests' => $guests->count()], 201);
    }

    /** Annuler un cadeau à tous : ceux qui ne l'ont pas encore reçu ne l'auront pas. */
    public function undoAll(Request $request, string $batch): JsonResponse
    {
        $me = ServerController::admin($request);
        $n = DB::table('admin_gifts')->where('batch', $batch)->whereNull('claimed_at')->delete() + DB::table('guest_gifts')->where('batch', $batch)->whereNull('claimed_at')->delete();
        AdminLog::add($me, 'cadeau_a_tous_annule', null, ['annules' => $n]);

        return response()->json(['ok' => true, 'n' => $n]);
    }

    /** Annuler un cadeau que j'ai fait il y a moins d'une heure : pas encore reçu, il disparaît ; déjà reçu, il est repris. */
    public function undoGift(Request $request, int $id): JsonResponse
    {
        $me = ServerController::admin($request);

        return DB::transaction(function () use ($me, $id) {
            $g = DB::table('admin_gifts')->where('id', $id)->where('from_pseudo', $me->pseudo)->where('take', false)->where('created_at', '>', now()->subHour())->lockForUpdate()->first();
            abort_unless($g && $g->batch !== 'annule', 404, 'Ce cadeau est trop vieux ou déjà annulé.');
            $taken = $g->claimed_at !== null;
            if ($taken) {
                DB::table('admin_gifts')->insert(['user_id' => $g->user_id, 'gold' => $g->gold, 'power' => $g->power, 'items' => $g->items, 'take' => true, 'from_pseudo' => $me->pseudo, 'note' => 'Cadeau annulé', 'created_at' => now(), 'updated_at' => now()]);
                DB::table('admin_gifts')->where('id', $id)->update(['batch' => 'annule']);
                Realtime::player((int) $g->user_id, 'poke', ['what' => 'gift']);
            } else {
                DB::table('admin_gifts')->where('id', $id)->delete();
            }
            AdminLog::add($me, 'cadeau_annule', User::find($g->user_id)->pseudo, ['argent' => $g->gold, 'force' => $g->power]);

            return response()->json(['ok' => true, 'taken' => $taken]);
        });
    }

    /** Annuler le dernier avertissement que j'ai donné à ce joueur. */
    public function undoWarn(Request $request, int $id): JsonResponse
    {
        $me = ServerController::mod($request);
        $n = DB::table('player_warnings')->where('id', $id)->where('by', $me->pseudo)->delete();
        abort_unless($n, 404, 'Cet avertissement n’est plus là.');
        AdminLog::add($me, 'avertissement_annule');

        return response()->json(['ok' => true]);
    }

    /* ------------------------------------------------------------ historique et échanges */

    /** Tout ce que le serveur sait des gains, achats, ventes et échanges d'un joueur, du plus récent au plus ancien. */
    public function history(Request $request, string $pseudo): JsonResponse
    {
        ServerController::admin($request);
        $u = self::find($pseudo);
        $id = (int) $u->id;
        $names = User::pluck('pseudo', 'id');
        $dec = fn ($v) => $v ? json_decode($v, true) : [];
        $out = collect();
        foreach (DB::table('mp_trades')->whereIn('status', ['done', 'undone'])->where(fn ($q) => $q->where('a_id', $id)->orWhere('b_id', $id))->orderByDesc('id')->limit(60)->get() as $t) {
            [$me, $other] = (int) $t->a_id === $id ? ['a', 'b'] : ['b', 'a'];
            $out->push(['k' => 'echange', 'id' => (int) $t->id, 'who' => $names[$t->{$other.'_id'}] ?? '?', 'gave' => $dec($t->{$me.'_offer'}), 'got' => $dec($t->{$other.'_offer'}), 'undone' => $t->status === 'undone', 'at' => $t->updated_at]);
        }
        foreach (DB::table('market_listings')->where('status', 'sold')->where(fn ($q) => $q->where('seller_id', $id)->orWhere('buyer_id', $id))->orderByDesc('sold_at')->limit(60)->get() as $m) {
            $sold = (int) $m->seller_id === $id;
            $out->push(['k' => $sold ? 'vente' : 'achat', 'who' => $names[$sold ? $m->buyer_id : $m->seller_id] ?? '?', 'item' => ['kind' => $m->kind, 'key' => $m->item_key, 'level' => (int) $m->level, 'qty' => (int) $m->qty], 'gold' => (float) $m->price_gold, 'power' => (int) $m->price_power, 'at' => $m->sold_at]);
        }
        foreach (DB::table('auctions')->whereNotNull('settled_at')->where('bid', '>', 0)->where(fn ($q) => $q->where('seller_id', $id)->orWhere('bidder_id', $id))->orderByDesc('settled_at')->limit(40)->get() as $a) {
            $sold = (int) $a->seller_id === $id;
            $out->push(['k' => $sold ? 'vente' : 'achat', 'who' => $sold ? $a->bidder_pseudo : $a->seller_pseudo, 'item' => ['kind' => $a->kind, 'key' => $a->key, 'qty' => (int) $a->qty, 'label' => $a->label], 'gold' => (float) $a->bid, 'power' => 0, 'at' => $a->settled_at]);
        }
        foreach (DB::table('admin_gifts')->where('user_id', $id)->orderByDesc('id')->limit(60)->get() as $g) {
            $out->push(['k' => $g->take ? 'retrait' : 'cadeau', 'who' => $g->from_pseudo, 'gold' => (float) $g->gold, 'power' => (int) $g->power, 'items' => $dec($g->items), 'note' => $g->note, 'waiting' => $g->claimed_at === null, 'at' => $g->created_at]);
        }
        foreach (DB::table('mails')->where(fn ($q) => $q->where('user_id', $id)->orWhere('from_user_id', $id))->where(fn ($q) => $q->where('gold', '>', 0)->orWhereNotNull('items'))->orderByDesc('id')->limit(60)->get() as $m) {
            $sent = (int) $m->from_user_id === $id;
            $out->push(['k' => $sent ? 'envoi' : 'courrier', 'who' => $sent ? ($names[$m->user_id] ?? '?') : $m->from_pseudo, 'gold' => (float) $m->gold, 'power' => 0, 'items' => $dec($m->items), 'at' => $m->created_at]);
        }
        $prev = null;
        foreach (DB::table('save_snapshots')->where('user_id', $id)->orderBy('id')->get(['level', 'gold', 'created_at']) as $s) { // l'argent gagné ou dépensé en jouant, entre deux sauvegardes
            if ($prev && ((float) $s->gold !== (float) $prev->gold || $s->level !== $prev->level)) {
                $out->push(['k' => 'jeu', 'who' => '', 'gold' => round($s->gold - $prev->gold, 2), 'power' => 0, 'levels' => $s->level - $prev->level, 'at' => $s->created_at]);
            }
            $prev = $s;
        }

        return response()->json(['pseudo' => $u->pseudo, 'history' => $out->sortByDesc('at')->values()->take(200)]);
    }

    /** Annuler un échange : chacun rend ce qu'il a reçu, s'il l'a encore, et retrouve ce qu'il avait donné. */
    public function undoTrade(Request $request, int $id): JsonResponse
    {
        $me = ServerController::admin($request);
        $t = DB::transaction(function () use ($id, $me) {
            $t = DB::table('mp_trades')->where('id', $id)->lockForUpdate()->first();
            abort_unless($t && $t->status === 'done', 404, 'Cet échange n’existe pas ou a déjà été annulé.');
            if (! $t->a_applied || ! $t->b_applied) {
                abort(409, 'Un des deux joueurs n’a pas encore reçu ses objets : réessaie quand il aura joué.');
            }
            $offer = fn (string $k) => (json_decode((string) $t->{$k.'_offer'}, true) ?: []) + ['gold' => 0, 'power' => 0, 'items' => []];
            foreach (['a' => 'b', 'b' => 'a'] as $k => $other) {
                $got = $offer($other);
                Wallet::take((int) $t->{$k.'_id'}, $got['gold'], $got['power'], $got['items'], true, 'Impossible : un des deux joueurs n’a plus tout ce qu’il a reçu.');
                $gave = $offer($k);
                if ($gave['gold'] || $gave['power'] || $gave['items']) {
                    DB::table('admin_gifts')->insert(['user_id' => $t->{$k.'_id'}, 'gold' => $gave['gold'], 'power' => $gave['power'], 'items' => $gave['items'] ? json_encode($gave['items']) : null, 'take' => false, 'from_pseudo' => $me->pseudo, 'note' => 'Échange annulé', 'created_at' => now(), 'updated_at' => now()]);
                }
            }
            DB::table('mp_trades')->where('id', $id)->update(['status' => 'undone', 'updated_at' => now()]);

            return $t;
        });
        foreach ([$t->a_id, $t->b_id] as $uid) {
            ServerController::order((int) $t->session_id, (int) $uid, $me, ['k' => 'resync', 'text' => 'Un admin a annulé ton échange.']);
        }
        AdminLog::add($me, 'echange_annule', User::find($t->a_id)->pseudo, ['avec' => User::find($t->b_id)->pseudo, 'numero' => $id]);

        return response()->json(['ok' => true]);
    }

    /* ------------------------------------------------------------ comptes liés */

    /** Le jeu dit sur quel appareil il est (un numéro au hasard, rien d'autre). Pas quand un admin joue à la place du joueur. */
    public function device(Request $request): JsonResponse
    {
        $d = $request->validate(['id' => ['required', 'string', 'regex:/^[a-zA-Z0-9-]{16,64}$/']]);
        $me = $request->user();
        if (! $me->playedByAdmin()) {
            DB::table('player_devices')->updateOrInsert(['user_id' => $me->id, 'device' => hash('sha256', $d['id'])], ['updated_at' => now()]);
            $old = DB::table('player_devices')->where('user_id', $me->id)->orderByDesc('updated_at')->orderByDesc('id')->skip(self::DEVICES)->take(100)->pluck('id');
            DB::table('player_devices')->whereIn('id', $old)->delete();
        }

        return response()->json(['ok' => true]);
    }

    /** Les appareils où plusieurs comptes ont joué. */
    public function doubles(Request $request): JsonResponse
    {
        ServerController::admin($request);
        $many = DB::table('player_devices')->groupBy('device')->havingRaw('COUNT(*) > 1')->pluck('device');
        $users = User::whereIn('id', DB::table('player_devices')->whereIn('device', $many)->pluck('user_id'))->get()->keyBy('id');
        $groups = DB::table('player_devices')->whereIn('device', $many)->orderByDesc('updated_at')->get()->groupBy('device')->map(fn ($g) => [
            'last' => $g->first()->updated_at,
            'accounts' => $g->map(fn ($r) => ['pseudo' => $users[$r->user_id]->pseudo, 'banned' => $users[$r->user_id]->isBanned(), 'admin' => $users[$r->user_id]->isAdmin(), 'at' => $r->updated_at])->values(),
        ])->sortByDesc(fn ($g) => $g['accounts']->contains('banned', true))->values()->take(100);

        return response()->json(['groups' => $groups]);
    }

    /* ------------------------------------------------------------ questions aux admins */

    public function myQuestions(Request $request): JsonResponse
    {
        return response()->json(['questions' => DB::table('admin_questions')->where('user_id', $request->user()->id)->orderByDesc('id')->limit(20)->get(['id', 'text', 'status', 'reply', 'handled_by', 'created_at'])]);
    }

    public function ask(Request $request): JsonResponse
    {
        $me = $request->user();
        $text = trim($request->validate(['text' => ['required', 'string', 'min:3', 'max:500']])['text']);
        if (DB::table('admin_questions')->where('user_id', $me->id)->where('status', '!=', 'done')->count() >= 3) {
            return response()->json(['message' => 'Tu as déjà 3 questions en attente : attends une réponse.'], 422);
        }
        if ($stop = ChatFilterController::check($me, $text, 'question')) {
            return $stop;
        }
        DB::table('admin_questions')->insert(['user_id' => $me->id, 'text' => $text, 'created_at' => now(), 'updated_at' => now()]);

        return $this->myQuestions($request)->setStatusCode(201);
    }

    public function questions(Request $request): JsonResponse
    {
        ServerController::mod($request);
        $rows = DB::table('admin_questions as q')->join('users as u', 'u.id', '=', 'q.user_id')->orderByRaw("CASE q.status WHEN 'new' THEN 0 WHEN 'open' THEN 1 ELSE 2 END")->orderByDesc('q.id')->limit(100)
            ->get(['q.id', 'u.pseudo', 'q.text', 'q.status', 'q.reply', 'q.handled_by', 'q.created_at']);

        return response()->json(['questions' => $rows]);
    }

    public function answer(Request $request, int $id): JsonResponse
    {
        $me = ServerController::mod($request);
        $d = $request->validate(['status' => ['required', 'in:new,open,done'], 'reply' => ['nullable', 'string', 'max:500']]);
        $q = DB::table('admin_questions')->find($id) ?? abort(404, 'Question introuvable.');
        $reply = trim((string) ($d['reply'] ?? ''));
        DB::table('admin_questions')->where('id', $id)->update(['status' => $d['status'], 'handled_by' => $me->pseudo, 'updated_at' => now()] + ($reply !== '' ? ['reply' => $reply] : []));
        if ($reply !== '') {
            self::notify(User::find($q->user_id), $me, '💬', 'Réponse à ta question', $reply);
        }

        return $this->questions($request);
    }

    /* ------------------------------------------------------------ demandes de pardon */

    /** Un joueur banni ne peut pas se connecter : il prouve que c'est lui avec son mot de passe. Une seule demande par ban. */
    public function appeal(Request $request): JsonResponse
    {
        $d = $request->validate(['pseudo' => ['required', 'string', 'max:32'], 'password' => ['required', 'string', 'max:100'], 'text' => ['required', 'string', 'min:5', 'max:500']]);
        $u = User::where('pseudo', $d['pseudo'])->first();
        if (! $u || ! Hash::check($d['password'], $u->password)) {
            return response()->json(['message' => 'Pseudo ou mot de passe incorrect'], 422);
        }
        if (! $u->isBanned()) {
            return response()->json(['message' => 'Tu n’es pas banni : tu peux te connecter.'], 422);
        }
        if (DB::table('ban_appeals')->where('user_id', $u->id)->where('banned_until', $u->banned_until)->exists()) {
            return response()->json(['message' => 'Tu as déjà envoyé ta demande : un admin la lira.'], 409);
        }
        DB::table('ban_appeals')->insert(['user_id' => $u->id, 'banned_until' => $u->banned_until, 'text' => trim($d['text']), 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(['ok' => true], 201);
    }

    public function appeals(Request $request): JsonResponse
    {
        ServerController::admin($request);
        $users = User::whereIn('id', DB::table('ban_appeals')->pluck('user_id'))->get()->keyBy('id');

        return response()->json(['appeals' => DB::table('ban_appeals')->orderByRaw("CASE status WHEN 'new' THEN 0 ELSE 1 END")->orderByDesc('id')->limit(60)->get()->map(function ($a) use ($users) {
            $u = $users[$a->user_id];

            return ['id' => (int) $a->id, 'pseudo' => $u->pseudo, 'text' => $a->text, 'status' => $a->status, 'by' => $a->handled_by, 'at' => $a->created_at, 'banned' => $u->isBanned(), 'reason' => $u->ban_reason, 'banned_by' => $u->banned_by];
        })]);
    }

    public function judge(Request $request, int $id): JsonResponse
    {
        $me = ServerController::admin($request);
        $ok = $request->validate(['ok' => ['required', 'boolean']])['ok'];
        $a = DB::table('ban_appeals')->where('id', $id)->where('status', 'new')->first() ?? abort(404, 'Cette demande a déjà une réponse.');
        DB::table('ban_appeals')->where('id', $id)->update(['status' => $ok ? 'yes' : 'no', 'handled_by' => $me->pseudo, 'updated_at' => now()]);
        $u = User::find($a->user_id);
        if ($ok) {
            $u->forceFill(['banned_until' => null, 'ban_reason' => null, 'banned_by' => null])->save();
        }
        AdminLog::add($me, $ok ? 'pardon_accepte' : 'pardon_refuse', $u->pseudo);

        return $this->appeals($request);
    }

    /* ------------------------------------------------------------ joueurs à surveiller */

    public function watched(Request $request): JsonResponse
    {
        $me = ServerController::admin($request);

        return response()->json(['players' => DB::table('player_watches as w')->join('users as u', 'u.id', '=', 'w.user_id')->where('w.admin_id', $me->id)->orderBy('u.pseudo')->get(['u.pseudo', 'u.last_seen_at'])]);
    }

    public function watch(Request $request, string $pseudo): JsonResponse
    {
        $me = ServerController::admin($request);
        $on = $request->validate(['on' => ['required', 'boolean']])['on'];
        $u = self::find($pseudo);
        abort_if((int) $u->id === (int) $me->id, 422, 'C’est toi !');
        $on ? DB::table('player_watches')->insertOrIgnore(['admin_id' => $me->id, 'user_id' => $u->id, 'created_at' => now(), 'updated_at' => now()])
            : DB::table('player_watches')->where('admin_id', $me->id)->where('user_id', $u->id)->delete();

        return $this->watched($request);
    }

    /** Ce joueur vient d'arriver (pas vu depuis 10 minutes) : ceux qui le surveillent sont prévenus. */
    public static function arrived(User $u): void
    {
        foreach (DB::table('player_watches')->where('user_id', $u->id)->pluck('admin_id') as $id) {
            $admin = User::find($id);
            if ($admin->isAdmin()) { // il a pu perdre ses droits depuis
                self::notify($admin, null, '👀', $u->pseudo.' vient d’arriver', 'Tu surveilles ce joueur (/surveiller).');
            }
        }
    }

    /* ------------------------------------------------------------ aide-admins et tableau de bord */

    /** Les admins et les rois nomment ou retirent un aide-admin. */
    public function moderator(Request $request, string $pseudo): JsonResponse
    {
        $me = ServerController::admin($request);
        $on = $request->validate(['on' => ['required', 'boolean']])['on'];
        $u = self::find($pseudo);
        abort_if($u->isAdmin(), 422, $u->pseudo.' est déjà admin.');
        $u->forceFill(['is_mod' => $on])->save();
        AdminLog::add($me, $on ? 'aide_admin' : 'aide_admin_retire', $u->pseudo);
        self::notify($u, $me, '🛡️', $on ? 'Tu es aide-admin !' : 'Tu n’es plus aide-admin', $on ? 'Tu peux avertir les joueurs, effacer des messages du tchat et répondre aux questions. Tape /moderateur.' : 'Merci pour ton aide.');
        Realtime::poke((int) $u->id, 'serveur');

        return response()->json(['ok' => true, 'pseudo' => $u->pseudo, 'mod' => $on]);
    }

    public function moderators(Request $request): JsonResponse
    {
        ServerController::admin($request);

        return response()->json(['players' => User::where('is_mod', true)->orderBy('pseudo')->pluck('pseudo')]);
    }

    /** Tout ce qui attend un admin, en un coup d'œil. */
    public function dashboard(Request $request): JsonResponse
    {
        ServerController::admin($request);
        $wait = fn (string $t, string $s) => DB::table($t)->where('status', $s)->count();

        return response()->json([
            'online' => ServerSettings::online()->map(fn ($p) => ['pseudo' => $p->pseudo, 'world' => $p->world])->values(),
            'guests' => DB::table('guests')->where('last_seen_at', '>', now()->subSeconds(150))->count(),
            'reports' => $wait('player_reports', 'open'), 'questions' => $wait('admin_questions', 'new'), 'appeals' => $wait('ban_appeals', 'new'), 'creations' => $wait('creations', 'wait'),
            'new_today' => User::where('created_at', '>', now()->subDay())->count(), 'accounts' => User::count(),
        ]);
    }

    /* ------------------------------------------------------------ outils */

    /** Une notification dans le jeu, et sur son téléphone s'il l'a permis. */
    private static function notify(User $u, ?User $by, string $emoji, string $title, string $text): void
    {
        $row = ['emoji' => $emoji, 'title' => $title, 'text' => $text, 'color' => null, 'by' => $by->pseudo ?? 'Arcane Island'];
        $id = DB::table('player_notifications')->insertGetId($row + ['user_id' => $u->id, 'created_at' => now(), 'updated_at' => now()]);
        ServerController::order((int) app(MultiplayerController::class)->sessionOf($u)->id, (int) $u->id, $by ?? $u, ['k' => 'notif', 'id' => $id] + $row);
        app()->terminating(fn () => WebPush::send($u)); // après la réponse : le jeu n'attend pas le service de notifications
    }

    private static function find(string $pseudo): User
    {
        return FindPlayer::admin($pseudo);
    }
}
