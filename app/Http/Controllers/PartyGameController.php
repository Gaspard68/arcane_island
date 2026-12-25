<?php

namespace App\Http\Controllers;

use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Jeux de groupe entre joueurs d'une même session multijoueur, dans le même monde (2 joueurs au moins) :
 * - chat perché (chat) : le chat touche un joueur à 2 m, il devient le chat ; au bout de 3 min, celui qui a été chat le moins longtemps gagne ;
 * - cache-cache (cache) : 30 s pour se cacher, puis le chercheur trouve les joueurs à 4 m ; 3 min de recherche ;
 * - roi de la colline (roi) : celui qui reste le plus longtemps dans le cercle en 2 min gagne.
 * - tir à la corde (corde) : deux équipes tirent en rythme ; la corde passe la ligne, ou la meilleure équipe au bout de 90 s gagne ;
 * - qui est l'imposteur ? (imposteur, 3 joueurs au moins) : tout le monde répare le bateau, un joueur tiré au sort sabote en secret ; on vote.
 * Les positions sont celles que le jeu envoie à la synchro multijoueur (mp_presence, state x et z) : le serveur vérifie les distances.
 */
class PartyGameController extends Controller
{
    public const TYPES = ['chat' => 180, 'cache' => 180, 'roi' => 120, 'corde' => 90, 'imposteur' => 300]; // durée de jeu (s)

    public const HIDE_SEC = 30;        // cache-cache : temps pour se cacher

    public const TAG_M = 2.0;          // chat perché : distance pour toucher

    public const FIND_M = 4.0;         // cache-cache : distance pour trouver

    public const SLACK_M = 1.0;        // marge (les positions ont un peu de retard)

    public const ZONE_R = 4.0;         // roi de la colline : rayon du cercle

    public const TAG_BACK_MS = 2000;   // le nouveau chat ne peut pas toucher tout de suite

    public const POS_MS = 5000;        // position vue il y a moins de 5 s

    public const LOBBY_SEC = 600;      // une partie pas commencée disparaît au bout de 10 min

    public const SHOW_SEC = 20;        // le résultat reste visible 20 s

    public const ROPE = 25;            // tir à la corde : avance (en tirs par joueur) pour gagner d'un coup

    public const PULLS_SEC = 3;        // au plus 3 tirs comptés par seconde et par joueur

    public const TASKS = 4;            // imposteur : réparations par joueur honnête

    public const SPOTS = 6;            // les endroits à réparer, en cercle autour du bateau

    public const SPOT_R = 9.0;

    public const SPOT_M = 4.0;         // distance pour réparer

    public const TASK_MS = 4000;       // une réparation prend au moins 4 s

    public const SABOTAGE_MS = 20000;  // un sabotage toutes les 20 s

    public const VOTE_SEC = 30;

    public const MAX_PLAYERS = 12;

    public const PRIZE = 5000;         // le gagnant gagne 5 000 $ (donnés par le jeu)

    private static function players(int $gameId)
    {
        return DB::table('party_players')->where('game_id', $gameId)->orderBy('id')->get();
    }

    /**
     * Le résultat de la partie, sans rien écrire : [gagnants, scores de fin (id de la ligne du joueur => score)].
     * Le temps compte jusqu'à la fin prévue de la partie au plus (pareil qu'elle soit finie par un joueur ou par le planificateur).
     *
     * @return array{0: list<string>, 1: array<int, float>}
     */
    private static function outcome(object $g, Collection $ps): array
    {
        $winners = [];
        $scores = [];
        if ($g->status === 'on' && $ps->count() >= 1) {
            $now = min(MultiplayerController::nowMs(), Carbon::parse($g->ends_at)->getTimestampMs());
            if ($g->type === 'corde') {
                $gap = self::rope($ps);
                $winners = abs($gap) < 0.001 ? [] : $ps->where('role', $gap > 0 ? 'rouge' : 'bleu')->pluck('pseudo')->all();
            } elseif ($g->type === 'imposteur') {
                $d = json_decode($g->data, true);
                $crew = $d['done'] >= $d['need'] || in_array((int) $g->it_id, $d['out'], true) || ! $ps->contains('user_id', $g->it_id);
                $winners = $ps->filter(fn ($p) => ((int) $p->user_id !== (int) $g->it_id) === $crew)->pluck('pseudo')->all();
            } elseif ($g->type === 'chat') {
                $it = $ps->firstWhere('user_id', $g->it_id);
                if ($it) {
                    $it->score = $scores[$it->id] = (float) $it->score + max(0, $now - (int) $g->it_ms) / 1000;
                }
                $min = $ps->min('score');
                $winners = $ps->filter(fn ($p) => (float) $p->score <= (float) $min + 0.001)->pluck('pseudo')->all();
            } elseif ($g->type === 'cache') {
                $left = $ps->where('role', 'cache');
                $left->each(function ($p) use (&$scores) {
                    $scores[$p->id] = (float) self::TYPES['cache'];
                });
                $winners = ($left->isEmpty() ? $ps->where('role', 'chercheur') : $left)->pluck('pseudo')->values()->all();
            } else {
                $max = (float) $ps->max('score');
                $winners = $max > 0 ? $ps->filter(fn ($p) => (float) $p->score >= $max - 0.001)->pluck('pseudo')->values()->all() : [];
            }
        }

        return [array_values($winners), $scores];
    }

    /** Tir à la corde : avance des rouges (moyenne par joueur, pour que des équipes inégales restent justes). */
    private static function rope(Collection $ps): float
    {
        return (float) $ps->where('role', 'rouge')->avg('score') - (float) $ps->where('role', 'bleu')->avg('score');
    }

    /** Les endroits à réparer autour du bateau (imposteur). */
    private static function spots(object $g): array
    {
        return array_map(fn ($i) => ['x' => round((float) $g->zone_x + cos($i * 2 * M_PI / self::SPOTS) * self::SPOT_R, 2),
            'z' => round((float) $g->zone_z + sin($i * 2 * M_PI / self::SPOTS) * self::SPOT_R, 2)], range(0, self::SPOTS - 1));
    }

    /** Fin de partie : on calcule les gagnants. */
    private static function finish(object $g): void
    {
        [$winners, $scores] = self::outcome($g, self::players((int) $g->id));
        foreach ($scores as $id => $score) {
            DB::table('party_players')->where('id', $id)->update(['score' => $score]);
        }
        DB::table('party_games')->where('id', $g->id)->update(['status' => 'done', 'winners' => json_encode($winners), 'ended_at' => now(), 'updated_at' => now()]);
    }

    /**
     * La partie telle qu'elle est vraiment à cette heure-ci, sans rien écrire : une partie dont le temps est fini est terminée (avec ses gagnants),
     * une partie jamais commencée depuis 10 min est annulée (le planificateur l'écrit en base dans les 5 secondes ; d'ici là, elle est montrée finie à l'instant).
     */
    private static function effective(object $g): object
    {
        if ($g->status === 'on' && Carbon::parse($g->ends_at)->lt(now())) {
            [$winners, $scores] = self::outcome($g, self::players((int) $g->id));
            $g->status = 'done';
            $g->winners = json_encode($winners);
            $g->ended_at = now();
            $g->scores = $scores;
        } elseif ($g->status === 'lobby' && Carbon::parse($g->created_at)->addSeconds(self::LOBBY_SEC)->lt(now())) {
            $g->status = 'done';
            $g->winners = '[]';
            $g->ended_at = now();
        }

        return $g;
    }

    /** Termine les parties trop longues et les invitations trop vieilles (planificateur, toutes les 5 s : App\Support\GameEvents::fights). */
    public static function tidy(): void
    {
        DB::table('party_games')->where('status', 'on')->where('type', 'imposteur')->get()->each(fn ($g) => self::voteEnd($g));
        DB::table('party_games')->where('status', 'on')->where('ends_at', '<', now())->get()->each(fn ($g) => self::finish($g));
        DB::table('party_games')->where('status', 'lobby')->where('created_at', '<', now()->subSeconds(self::LOBBY_SEC))->update(['status' => 'done', 'winners' => '[]', 'ended_at' => now()]);
        DB::table('party_games')->where('status', 'done')->where('ended_at', '<', now()->subDay())->delete();
    }

    /** Ma dernière partie : en cours, ou finie depuis moins de 20 s ($recent). On ne peut être que dans une partie à la fois. */
    private static function current(int $me, bool $recent = false): ?object
    {
        $g = DB::table('party_games')->join('party_players', 'party_players.game_id', '=', 'party_games.id')
            ->where('party_players.user_id', $me)->select('party_games.*')->orderByDesc('party_games.id')->first();
        $g = $g ? self::effective($g) : null;
        if (! $g || in_array($g->status, ['lobby', 'on'], true)) {
            return $g;
        }

        return $recent && Carbon::parse($g->ended_at)->gt(now()->subSeconds(self::SHOW_SEC)) ? $g : null;
    }

    private static function presence(int $userId): ?object
    {
        $p = DB::table('mp_presence')->where('user_id', $userId)->where('seen_at', '>', MultiplayerController::nowMs() - self::POS_MS)->first();
        $s = $p ? json_decode($p->state, true) : null;

        return is_array($s) && isset($s['x'], $s['z']) ? (object) ['world' => $p->world, 'session_id' => (int) $p->session_id, 'x' => (float) $s['x'], 'z' => (float) $s['z']] : null;
    }

    private static function view(?object $g, int $me): array
    {
        if (! $g) {
            return ['game' => null];
        }
        $now = MultiplayerController::nowMs();
        $ps = self::players((int) $g->id)->map(function ($p) use ($g, $now) {
            $score = (float) ($g->scores[$p->id] ?? $p->score); // scores de fin pas encore écrits par le planificateur
            if ($g->status === 'on' && $g->type === 'chat' && (int) $p->user_id === (int) $g->it_id) {
                $score += max(0, $now - (int) $g->it_ms) / 1000;
            }

            return ['id' => (int) $p->user_id, 'pseudo' => $p->pseudo, 'role' => $p->role, 'score' => round($score, 1)];
        });
        $mine = $ps->firstWhere('id', $me);
        $spy = $g->type === 'imposteur' && $g->status === 'on';
        if ($spy) { // le rôle des autres reste secret jusqu'à la fin
            $ps = $ps->map(fn ($p) => $p['id'] === $me ? $p : ['role' => 'joueur', 'score' => 0] + $p);
        }
        $d = json_decode($g->data ?? '[]', true);
        $winners = json_decode($g->winners ?? '[]', true) ?: [];
        $started = $g->started_at ? Carbon::parse($g->started_at)->getTimestampMs() : null;

        return ['game' => [
            'id' => (int) $g->id, 'type' => $g->type, 'status' => $g->status, 'world' => $g->world,
            'host' => (int) $g->host_id === $me, 'it_id' => $g->it_id && ! $spy ? (int) $g->it_id : null,
            'started_at' => $started, 'ends_at' => $g->ends_at ? Carbon::parse($g->ends_at)->getTimestampMs() : null,
            'hide_until' => $g->type === 'cache' && $started ? $started + self::HIDE_SEC * 1000 : null,
            'zone' => in_array($g->type, ['roi', 'corde'], true) ? ['x' => (float) $g->zone_x, 'z' => (float) $g->zone_z, 'r' => self::ZONE_R] : null,
            'rope' => $g->type === 'corde' ? round(max(-1, min(1, self::rope(self::players((int) $g->id)) / self::ROPE)), 3) : null,
            'boat' => $d ? ['x' => (float) $g->zone_x, 'z' => (float) $g->zone_z, 'spots' => self::spots($g), 'done' => $d['done'], 'need' => $d['need'], 'out' => $d['out'],
                'called' => in_array($me, $d['called'], true), 'sabotage_at' => (int) $g->it_id === $me ? $d['sab'] + self::SABOTAGE_MS : null, 'last' => $d['last'],
                'vote' => $d['vote'] ? ['until' => $d['vote']['until'], 'by' => $d['vote']['by'], 'voted' => isset($d['vote']['votes'][$me]), 'count' => count($d['vote']['votes'])] : null] : null,
            'players' => $ps->values()->all(), 'role' => $mine['role'] ?? null, 'score' => $mine['score'] ?? 0,
            'winners' => $winners, 'won' => $mine && in_array($mine['pseudo'], $winners, true), 'prize' => self::PRIZE,
        ]];
    }

    private static function notify(object $g, string $what, int $from): void
    {
        $ids = DB::table('mp_presence')->where('session_id', $g->session_id)->where('world', $g->world)->where('user_id', '!=', $from)
            ->where('seen_at', '>', MultiplayerController::nowMs() - MultiplayerController::ONLINE_MS)->pluck('user_id');
        foreach ($ids as $to) {
            $payload = ['game' => (int) $g->id, 'type' => $g->type, 'what' => $what];
            $id = DB::table('mp_events')->insertGetId(['session_id' => $g->session_id, 'to_user_id' => $to, 'from_user_id' => $from, 'type' => 'party', 'payload' => json_encode($payload), 'created_at' => now(), 'updated_at' => now()]);
            Realtime::player((int) $to, 'event', ['id' => $id, 'type' => 'party', 'from' => $from, 'payload' => $payload]);
        }
    }

    /** Ma partie (lue chaque seconde pendant une partie) et les parties ouvertes de mon monde. */
    public function show(Request $request): JsonResponse
    {
        $me = $request->user();
        $s = app(MultiplayerController::class)->sessionOf($me);
        $pos = self::presence((int) $me->id);
        $open = $pos ? DB::table('party_games')->where('session_id', $s->id)->where('world', $pos->world)->where('status', 'lobby')
            ->where('created_at', '>=', now()->subSeconds(self::LOBBY_SEC))->orderBy('id')->get()
            ->map(fn ($g) => ['id' => (int) $g->id, 'type' => $g->type, 'host' => DB::table('users')->where('id', $g->host_id)->value('pseudo'), 'players' => self::players((int) $g->id)->count()])->values()->all() : [];

        return response()->json(self::view(self::current((int) $me->id, true), (int) $me->id) + ['open' => $open]);
    }

    /** Créer une partie dans le monde où je suis (les autres joueurs de ce monde sont invités). */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['type' => ['required', 'in:'.implode(',', array_keys(self::TYPES))]]);
        $me = $request->user();
        $s = app(MultiplayerController::class)->sessionOf($me);
        $pos = self::presence((int) $me->id);
        if (! $pos || $pos->session_id !== (int) $s->id) {
            return response()->json(['message' => 'Joue en multijoueur pour lancer un jeu de groupe'], 409);
        }
        if (self::current((int) $me->id)) {
            return response()->json(['message' => 'Tu es déjà dans un jeu de groupe'], 409);
        }
        $id = DB::table('party_games')->insertGetId(['session_id' => $s->id, 'world' => $pos->world, 'type' => $data['type'], 'host_id' => $me->id,
            'zone_x' => round($pos->x, 2), 'zone_z' => round($pos->z, 2), 'winners' => '[]', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('party_players')->insert(['game_id' => $id, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'created_at' => now(), 'updated_at' => now()]);
        $g = DB::table('party_games')->find($id);
        self::notify($g, 'invite', (int) $me->id);

        return response()->json(self::view($g, (int) $me->id), 201);
    }

    public function join(Request $request): JsonResponse
    {
        $data = $request->validate(['id' => ['required', 'integer']]);
        $me = $request->user();
        $s = app(MultiplayerController::class)->sessionOf($me);
        $g = DB::table('party_games')->where('id', $data['id'])->where('session_id', $s->id)->where('status', 'lobby')
            ->where('created_at', '>=', now()->subSeconds(self::LOBBY_SEC))->first();
        if (! $g) {
            return response()->json(['message' => 'Cette partie n’existe plus ou a déjà commencé'], 404);
        }
        if (self::current((int) $me->id)) {
            return response()->json(['message' => 'Tu es déjà dans un jeu de groupe'], 409);
        }
        if (self::players((int) $g->id)->count() >= self::MAX_PLAYERS) {
            return response()->json(['message' => 'La partie est pleine ('.self::MAX_PLAYERS.' joueurs)'], 409);
        }
        DB::table('party_players')->insert(['game_id' => $g->id, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(self::view($g, (int) $me->id));
    }

    /** L'hôte lance la partie (2 joueurs au moins) : le chat ou le chercheur est tiré au sort. */
    public function start(Request $request): JsonResponse
    {
        $me = (int) $request->user()->id;
        $g = self::current($me);
        if (! $g || $g->status !== 'lobby' || (int) $g->host_id !== $me) {
            return response()->json(['message' => 'Seul celui qui a créé la partie peut la lancer'], 403);
        }
        $ps = self::players((int) $g->id);
        if ($ps->count() < 2) {
            return response()->json(['message' => 'Il faut au moins 2 joueurs'], 409);
        }
        if ($g->type === 'imposteur' && $ps->count() < 3) {
            return response()->json(['message' => 'Il faut au moins 3 joueurs pour chercher l’imposteur'], 409);
        }
        $it = $ps->random();
        $up = ['status' => 'on', 'started_at' => now(), 'ends_at' => now()->addSeconds(self::TYPES[$g->type] + ($g->type === 'cache' ? self::HIDE_SEC : 0)), 'updated_at' => now()];
        if ($g->type === 'corde') {
            foreach ($ps->shuffle()->values() as $i => $p) {
                DB::table('party_players')->where('id', $p->id)->update(['role' => $i % 2 ? 'bleu' : 'rouge']);
            }
        } elseif ($g->type === 'imposteur') {
            $up += ['it_id' => $it->user_id, 'data' => json_encode(['done' => 0, 'need' => ($ps->count() - 1) * self::TASKS, 'out' => [], 'called' => [], 'sab' => MultiplayerController::nowMs(), 'vote' => null, 'last' => null])];
            DB::table('party_players')->where('id', $it->id)->update(['role' => 'imposteur']);
        } elseif ($g->type !== 'roi') {
            $up += ['it_id' => $it->user_id, 'it_ms' => MultiplayerController::nowMs()];
            DB::table('party_players')->where('game_id', $g->id)->update(['role' => $g->type === 'chat' ? 'joueur' : 'cache']);
            DB::table('party_players')->where('id', $it->id)->update(['role' => $g->type === 'chat' ? 'chat' : 'chercheur']);
        }
        DB::table('party_games')->where('id', $g->id)->update($up);
        $g = DB::table('party_games')->find($g->id);
        self::notify($g, 'start', $me);

        return response()->json(self::view($g, $me));
    }

    /** Le chat touche un joueur (ou le chercheur trouve un joueur caché) : le serveur compare les deux positions. */
    public function tag(Request $request): JsonResponse
    {
        $data = $request->validate(['target' => ['required', 'integer']]);
        $me = (int) $request->user()->id;
        $now = MultiplayerController::nowMs();
        $g = self::current($me);
        if (! $g || $g->status !== 'on' || ! in_array($g->type, ['chat', 'cache'], true) || (int) $g->it_id !== $me) {
            return response()->json(['message' => 'Tu ne peux toucher personne maintenant'], 409);
        }
        $chat = $g->type === 'chat';
        $wait = $chat ? (int) $g->it_ms + self::TAG_BACK_MS : Carbon::parse($g->started_at)->getTimestampMs() + self::HIDE_SEC * 1000;
        $t = DB::table('party_players')->where('game_id', $g->id)->where('user_id', $data['target'])->where('role', $chat ? 'joueur' : 'cache')->first();
        $a = self::presence($me);
        $b = self::presence((int) $data['target']);
        if ($now < $wait || ! $t || ! $a || ! $b || $a->world !== $b->world || $a->world !== $g->world
            || hypot($a->x - $b->x, $a->z - $b->z) > ($chat ? self::TAG_M : self::FIND_M) + self::SLACK_M) {
            return response()->json(['message' => 'Trop loin !'] + self::view($g, $me), 422);
        }
        if ($chat) {
            DB::table('party_players')->where('game_id', $g->id)->where('user_id', $me)->update(['role' => 'joueur', 'score' => DB::raw('score + '.(max(0, $now - (int) $g->it_ms) / 1000))]);
            DB::table('party_players')->where('id', $t->id)->update(['role' => 'chat']);
            DB::table('party_games')->where('id', $g->id)->update(['it_id' => $t->user_id, 'it_ms' => $now]);
        } else {
            DB::table('party_players')->where('id', $t->id)->update(['role' => 'trouve', 'score' => round(($now - $wait) / 1000, 1)]);
            DB::table('party_players')->where('game_id', $g->id)->where('user_id', $me)->increment('score');
        }
        $g = DB::table('party_games')->find($g->id);
        if (! $chat && ! DB::table('party_players')->where('game_id', $g->id)->where('role', 'cache')->exists()) {
            self::finish($g);
            $g = DB::table('party_games')->find($g->id);
        }
        self::notify($g, 'tag', $me);

        return response()->json(self::view($g, $me));
    }

    /** Roi de la colline : secondes passées dans le cercle depuis le dernier envoi (vérifiées avec la position). */
    public function zone(Request $request): JsonResponse
    {
        $data = $request->validate(['seconds' => ['required', 'numeric', 'min:0', 'max:5']]);
        $me = (int) $request->user()->id;
        $now = MultiplayerController::nowMs();
        $g = self::current($me);
        if (! $g || $g->status !== 'on' || $g->type !== 'roi') {
            return response()->json(['message' => 'Pas de roi de la colline en cours'], 409);
        }
        $p = DB::table('party_players')->where('game_id', $g->id)->where('user_id', $me)->first();
        $pos = self::presence($me);
        $since = max((int) $p->last_ms, Carbon::parse($g->started_at)->getTimestampMs());
        $sec = min((float) $data['seconds'], max(0, $now - $since) / 1000 + 0.5);
        if (! $pos || $pos->world !== $g->world || hypot($pos->x - (float) $g->zone_x, $pos->z - (float) $g->zone_z) > self::ZONE_R + self::SLACK_M) {
            $sec = 0;
        }
        DB::table('party_players')->where('id', $p->id)->update(['score' => (float) $p->score + $sec, 'last_ms' => $now]);

        return response()->json(self::view($g, $me));
    }

    /** Quitter la partie. S'il reste moins de 2 joueurs (ou si le chercheur s'en va), la partie s'arrête. */
    public function leave(Request $request): JsonResponse
    {
        $me = (int) $request->user()->id;
        $g = self::current($me);
        if (! $g) {
            return response()->json(['game' => null]);
        }
        DB::table('party_players')->where('game_id', $g->id)->where('user_id', $me)->delete();
        $ps = self::players((int) $g->id);
        if ($ps->isEmpty()) {
            DB::table('party_games')->where('id', $g->id)->delete();
        } elseif ($g->status === 'lobby') {
            if ((int) $g->host_id === $me) {
                DB::table('party_games')->where('id', $g->id)->update(['host_id' => $ps->first()->user_id]);
            }
        } elseif ($ps->count() < ($g->type === 'imposteur' ? 3 : 2) || ((int) $g->it_id === $me && $g->type !== 'chat')
            || ($g->type === 'corde' && $ps->unique('role')->count() < 2)) {
            self::finish($g);
        } elseif ((int) $g->it_id === $me) {
            $next = $ps->first();
            DB::table('party_players')->where('id', $next->id)->update(['role' => 'chat']);
            DB::table('party_games')->where('id', $g->id)->update(['it_id' => $next->user_id, 'it_ms' => MultiplayerController::nowMs()]);
        }

        return response()->json(['game' => null]);
    }

    /** Tir à la corde : les tirs en rythme depuis le dernier envoi. */
    public function pull(Request $request): JsonResponse
    {
        $data = $request->validate(['pulls' => ['required', 'integer', 'between:0,20']]);
        $me = (int) $request->user()->id;
        $now = MultiplayerController::nowMs();
        $g = self::current($me);
        if (! $g || $g->status !== 'on' || $g->type !== 'corde') {
            return response()->json(['message' => 'Pas de tir à la corde en cours'], 409);
        }
        DB::transaction(function () use ($g, $me, $now, $data) {
            $p = DB::table('party_players')->where('game_id', $g->id)->where('user_id', $me)->lockForUpdate()->first();
            $from = max((int) $p->last_ms, Carbon::parse($g->started_at)->getTimestampMs());
            $n = max(0, min($data['pulls'], intdiv(($now - $from) * self::PULLS_SEC, 1000)));
            // le temps pas encore utilisé sert au prochain envoi (une seconde au plus) : envoyer plus souvent ne fait pas tirer plus vite
            DB::table('party_players')->where('id', $p->id)->update(['score' => (float) $p->score + $n, 'last_ms' => max($from + (int) ceil($n * 1000 / self::PULLS_SEC), $now - 1000)]);
        });
        if (abs(self::rope(self::players((int) $g->id))) >= self::ROPE) {
            self::finish($g);
            self::notify($g, 'fin', $me);
        }

        return response()->json(self::view(DB::table('party_games')->find($g->id), $me));
    }

    /** Imposteur : réparer, saboter en secret, demander un vote, voter. */
    public function crew(Request $request): JsonResponse
    {
        $data = $request->validate(['do' => ['required', 'in:repare,sabote,appel,vote'], 'spot' => ['nullable', 'integer', 'between:0,'.(self::SPOTS - 1)], 'target' => ['nullable', 'integer']]);
        $me = (int) $request->user()->id;

        return DB::transaction(function () use ($data, $me) {
            $now = MultiplayerController::nowMs();
            $g = self::current($me);
            $g = $g && $g->type === 'imposteur' && $g->status === 'on' ? DB::table('party_games')->where('id', $g->id)->lockForUpdate()->first() : null;
            $no = fn (string $m) => response()->json(['message' => $m] + self::view($g, $me), 409);
            $d = $g ? json_decode($g->data, true) : null;
            if (! $g || in_array($me, $d['out'], true)) {
                return $no('Tu ne peux rien faire maintenant');
            }
            $spy = (int) $g->it_id === $me;
            if ($d['vote'] && $data['do'] !== 'vote') {
                return $no('Un vote est en cours');
            }
            if ($data['do'] === 'repare') { // l'imposteur peut faire semblant : ça ne répare rien
                $p = DB::table('party_players')->where('game_id', $g->id)->where('user_id', $me)->first();
                $spot = self::spots($g)[$data['spot'] ?? 0];
                $pos = self::presence($me);
                if (! $pos || $pos->world !== $g->world || hypot($pos->x - $spot['x'], $pos->z - $spot['z']) > self::SPOT_M + self::SLACK_M || $now - (int) $p->last_ms < self::TASK_MS) {
                    return $no('Approche-toi de la pièce à réparer');
                }
                DB::table('party_players')->where('id', $p->id)->update(['last_ms' => $now, 'score' => (float) $p->score + 1]);
                $d['done'] += $spy ? 0 : 1;
            } elseif ($data['do'] === 'sabote') {
                if (! $spy || $now < $d['sab'] + self::SABOTAGE_MS || $d['done'] < 1) {
                    return $no('Tu ne peux pas saboter maintenant');
                }
                $d['sab'] = $now;
                $d['done'] = max(0, $d['done'] - 2);
                $d['last'] = ['what' => 'sabotage', 'at' => $now];
            } elseif ($data['do'] === 'appel') {
                if (in_array($me, $d['called'], true)) {
                    return $no('Tu as déjà demandé un vote');
                }
                $d['called'][] = $me;
                $d['vote'] = ['until' => $now + self::VOTE_SEC * 1000, 'by' => DB::table('users')->where('id', $me)->value('pseudo'), 'votes' => []];
            } else {
                $ids = self::players((int) $g->id)->pluck('user_id')->map(fn ($i) => (int) $i)->diff($d['out']);
                $target = (int) ($data['target'] ?? 0); // 0 : personne
                if (! $d['vote'] || isset($d['vote']['votes'][$me]) || ($target && ! $ids->contains($target))) {
                    return $no('Ce vote ne compte pas');
                }
                $d['vote']['votes'][$me] = $target;
            }
            DB::table('party_games')->where('id', $g->id)->update(['data' => json_encode($d)]);
            $g->data = json_encode($d);
            if ($d['done'] >= $d['need']) {
                self::finish($g);
            }
            self::voteEnd($g);
            $data['do'] === 'repare' || self::notify($g, $data['do'], $me);

            return response()->json(self::view(DB::table('party_games')->find($g->id), $me));
        }, 5); // réessaie si deux joueurs écrivent au même instant
    }

    /** Fin du vote (tout le monde a voté, ou les 30 s sont passées) : celui qui a le plus de voix sort ; égalité ou « personne » : rien. */
    private static function voteEnd(object $g): void
    {
        $d = json_decode($g->data, true);
        $ps = self::players((int) $g->id);
        $alive = $ps->pluck('user_id')->map(fn ($i) => (int) $i)->diff($d['out']);
        if (! $d['vote'] || (count($d['vote']['votes']) < $alive->count() && MultiplayerController::nowMs() < $d['vote']['until'])) {
            return;
        }
        $n = array_count_values($d['vote']['votes']);
        arsort($n);
        $top = array_keys($n, reset($n), true);
        $out = count($top) === 1 && $top[0] ? (int) $top[0] : null;
        $d['vote'] = null;
        $d['last'] = ['what' => 'vote', 'at' => MultiplayerController::nowMs(), 'out' => $out ? $ps->firstWhere('user_id', $out)->pseudo ?? null : null, 'spy' => $out === (int) $g->it_id];
        if ($out) {
            $d['out'][] = $out;
        }
        $g->data = json_encode($d);
        DB::table('party_games')->where('id', $g->id)->update(['data' => $g->data]);
        if ($out === (int) $g->it_id || ($out && $alive->count() - 1 <= 2)) { // démasqué, ou plus qu'un seul joueur honnête
            self::finish($g);
        }
    }
}
