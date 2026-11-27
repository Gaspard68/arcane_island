<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Duels amicaux entre deux joueurs connectés de la même session. On ne perd rien : le gagnant gagne juste une victoire.
 * Le serveur garde la vie des deux joueurs (en %, 100 au départ). Chaque coup envoyé enlève au plus 25 % à l'adversaire,
 * et pas plus de 4 coups par seconde. Le premier à 0 % perd. Au bout de 3 minutes, celui qui a le plus de vie gagne.
 */
class DuelController extends Controller
{
    public const MAX_HIT = 25.0;       // au plus 25 % de la vie de l'adversaire par coup

    public const HIT_GAP_MS = 250;     // au plus 4 coups par seconde

    public const ASK_SEC = 60;         // une invitation sans réponse disparaît au bout d'une minute

    public const FIGHT_SEC = 180;      // un duel dure 3 minutes au plus

    public const SHOW_SEC = 20;        // le résultat reste visible 20 s

    private static function push(object $d, int $to, int $from): void
    {
        $payload = ['duel' => (int) $d->id, 'status' => $d->status, 'by' => (int) $d->a_id === $from ? $d->a_pseudo : $d->b_pseudo];
        $id = DB::table('mp_events')->insertGetId(['session_id' => $d->session_id, 'to_user_id' => $to, 'from_user_id' => $from, 'type' => 'duel', 'payload' => json_encode($payload), 'created_at' => now(), 'updated_at' => now()]);
        Realtime::player($to, 'event', ['id' => $id, 'type' => 'duel', 'from' => $from, 'payload' => $payload]);
    }

    /** Termine les invitations trop vieilles et les duels trop longs (planificateur, toutes les 5 s : App\Support\GameEvents::fights). */
    public static function tidy(): void
    {
        DB::table('duels')->where('status', 'pending')->where('created_at', '<', now()->subSeconds(self::ASK_SEC))->update(['status' => 'expired', 'ended_at' => now()]);
        DB::table('duels')->where('status', 'fighting')->where('started_at', '<', now()->subSeconds(self::FIGHT_SEC))->get()->each(function ($d) {
            $winner = $d->a_hp === $d->b_hp ? null : ($d->a_hp > $d->b_hp ? $d->a_id : $d->b_id);
            DB::table('duels')->where('id', $d->id)->update(['status' => 'done', 'winner_id' => $winner, 'ended_at' => now()]);
        });
    }

    /**
     * Le duel tel qu'il est vraiment à cette heure-ci, sans rien écrire : une invitation trop vieille est expirée, un duel trop long est fini
     * (le planificateur l'écrit en base dans les 5 secondes ; d'ici là, il est montré fini à l'instant).
     */
    private static function effective(object $d): object
    {
        if ($d->status === 'pending' && Carbon::parse($d->created_at)->addSeconds(self::ASK_SEC)->lt(now())) {
            $d->status = 'expired';
            $d->ended_at = now();
        } elseif ($d->status === 'fighting' && Carbon::parse($d->started_at)->addSeconds(self::FIGHT_SEC)->lt(now())) {
            $d->status = 'done';
            $d->winner_id = $d->a_hp === $d->b_hp ? null : ($d->a_hp > $d->b_hp ? $d->a_id : $d->b_id);
            $d->ended_at = now();
        }

        return $d;
    }

    /** Mon dernier duel : en cours, ou fini depuis moins de 20 s ($recent). On ne peut être que dans un duel à la fois. */
    private static function current(int $me, bool $recent = false): ?object
    {
        $d = DB::table('duels')->where(fn ($x) => $x->where('a_id', $me)->orWhere('b_id', $me))->orderByDesc('id')->first();
        $d = $d ? self::effective($d) : null;
        if (! $d || in_array($d->status, ['pending', 'fighting'], true)) {
            return $d;
        }

        return $recent && Carbon::parse($d->ended_at)->gt(now()->subSeconds(self::SHOW_SEC)) ? $d : null;
    }

    /** Le duel vu par un des deux joueurs. */
    private static function view(?object $d, int $me): array
    {
        if (! $d) {
            return ['duel' => null];
        }
        $a = (int) $d->a_id === $me;

        return ['duel' => [
            'id' => (int) $d->id, 'status' => $d->status, 'challenger' => $a,
            'foe' => $a ? $d->b_pseudo : $d->a_pseudo, 'foe_id' => (int) ($a ? $d->b_id : $d->a_id),
            'me_hp' => round((float) ($a ? $d->a_hp : $d->b_hp), 1), 'foe_hp' => round((float) ($a ? $d->b_hp : $d->a_hp), 1),
            'winner' => $d->winner_id === null ? null : ((int) $d->winner_id === $me ? 'me' : 'foe'),
            'ends_at' => $d->started_at ? Carbon::parse($d->started_at)->addSeconds(self::FIGHT_SEC)->getTimestampMs() : null,
        ]];
    }

    public function show(Request $request): JsonResponse
    {
        $me = (int) $request->user()->id;

        return response()->json(self::view(self::current($me, true), $me));
    }

    /** Défier un joueur connecté de ma session. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['to' => ['required', 'integer']]);
        $me = $request->user();
        $s = app(MultiplayerController::class)->sessionOf($me);
        $on = DB::table('mp_presence')->where('user_id', $data['to'])->where('session_id', $s->id)->where('seen_at', '>', MultiplayerController::nowMs() - MultiplayerController::ONLINE_MS)->exists();
        if (! $on || (int) $data['to'] === (int) $me->id) {
            return response()->json(['message' => 'Ce joueur n’est pas en ligne dans ta session'], 404);
        }
        if (self::current((int) $me->id) || self::current((int) $data['to'])) {
            return response()->json(['message' => 'Un de vous deux est déjà en duel'], 409);
        }
        $foe = User::findOrFail($data['to']);
        $id = DB::table('duels')->insertGetId(['session_id' => $s->id, 'a_id' => $me->id, 'b_id' => $foe->id, 'a_pseudo' => $me->pseudo, 'b_pseudo' => $foe->pseudo, 'created_at' => now(), 'updated_at' => now()]);
        $d = DB::table('duels')->find($id);
        self::push($d, (int) $foe->id, (int) $me->id);

        return response()->json(self::view($d, (int) $me->id), 201);
    }

    /** Accepter ou refuser un défi. */
    public function answer(Request $request): JsonResponse
    {
        $data = $request->validate(['accept' => ['required', 'boolean']]);
        $me = (int) $request->user()->id;
        $d = self::current($me);
        if (! $d || $d->status !== 'pending' || (int) $d->b_id !== $me) {
            return response()->json(['message' => 'Aucun défi en attente'], 404);
        }
        DB::table('duels')->where('id', $d->id)->update($data['accept'] ? ['status' => 'fighting', 'started_at' => now()] : ['status' => 'refused', 'ended_at' => now()]);
        $d = DB::table('duels')->find($d->id);
        self::push($d, (int) $d->a_id, $me);

        return response()->json(self::view($d, $me));
    }

    /** Un coup sur l'adversaire (en % de sa vie). */
    public function hit(Request $request): JsonResponse
    {
        $data = $request->validate(['pct' => ['required', 'numeric', 'min:0.1', 'max:100']]);
        $me = (int) $request->user()->id;
        $now = MultiplayerController::nowMs();
        $res = DB::transaction(function () use ($me, $data, $now) {
            $d = self::current($me);
            if (! $d || $d->status !== 'fighting') {
                return [409, 'Pas de duel en cours'];
            }
            $a = (int) $d->a_id === $me;
            $me_ = $a ? 'a' : 'b';
            $foe = $a ? 'b' : 'a';
            if ($now - (int) $d->{$me_.'_hit_ms'} < self::HIT_GAP_MS) {
                return [429, 'Trop de coups à la fois'];
            }
            $hp = max(0.0, (float) $d->{$foe.'_hp'} - min(self::MAX_HIT, (float) $data['pct']));
            $up = [$foe.'_hp' => $hp, $me_.'_hit_ms' => $now, 'updated_at' => now()];
            if ($hp <= 0) {
                $up += ['status' => 'done', 'winner_id' => $me, 'ended_at' => now()];
            }
            DB::table('duels')->where('id', $d->id)->update($up);

            return DB::table('duels')->find($d->id);
        });
        if (is_array($res)) {
            return response()->json(['message' => $res[1]], $res[0]);
        }
        self::push($res, (int) ((int) $res->a_id === $me ? $res->b_id : $res->a_id), $me);

        return response()->json(self::view($res, $me));
    }

    /** Abandonner (l'autre gagne) ou annuler son défi. */
    public function leave(Request $request): JsonResponse
    {
        $me = (int) $request->user()->id;
        $d = self::current($me);
        if (! $d) {
            return response()->json(['duel' => null]);
        }
        $foe = (int) $d->a_id === $me ? (int) $d->b_id : (int) $d->a_id;
        $up = $d->status === 'fighting' ? ['status' => 'done', 'winner_id' => $foe] : ['status' => (int) $d->a_id === $me ? 'expired' : 'refused'];
        DB::table('duels')->where('id', $d->id)->update($up + ['ended_at' => now()]);
        $d = DB::table('duels')->find($d->id);
        self::push($d, $foe, $me);

        return response()->json(self::view($d, $me));
    }
}
