<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Invasion de l'Île du Commerce : toutes les 2 heures, aux heures impaires de Paris (1 h, 3 h, 5 h…), pendant 15 minutes
 * (jamais aux heures paires : ce sont les boss géants de session). Tous les joueurs défendent ensemble :
 * chacun envoie les monstres qu'il a battus (au plus 3 par envoi, un envoi par seconde) et le serveur garde le % repoussé.
 * À 100 % avant la fin, chaque défenseur récupère sa récompense.
 */
class InvasionController extends Controller
{
    public const EVERY_MS = 7_200_000;

    public const SHIFT_MS = 3_600_000;  // décalage d'une heure : heures impaires

    public const WINDOW_MS = 900_000;   // 15 minutes

    public const GOAL = 120;            // monstres à battre (tous ensemble) pour repousser l'invasion

    public const MAX_PER = 3;           // au plus 3 monstres par envoi

    public const GAP_MS = 1000;         // au plus un envoi par seconde

    public const CLAIM_MS = 3_600_000;  // la récompense se récupère jusqu'à 1 h après la fin

    public const GOLD = 15000;

    public const POTIONS = 3;

    /** [créneau, position dans le créneau (ms)] */
    public static function slot(int $now): array
    {
        $t = $now + MultiplayerController::parisOffsetMs($now) - self::SHIFT_MS;

        return [intdiv($t, self::EVERY_MS), $t % self::EVERY_MS];
    }

    private function current(int $now): ?object
    {
        [$slot, $pos] = self::slot($now);
        if ($pos < self::WINDOW_MS) {
            $start = $now - $pos;
            $made = DB::table('invasions')->insertOrIgnore(['key' => 'n'.$slot, 'starts_ms' => $start, 'ends_ms' => $start + self::WINDOW_MS, 'created_at' => now(), 'updated_at' => now()]);
            if ($made) {
                DB::table('invasions')->where('ends_ms', '<', $now - 86_400_000)->delete();
            }
        }

        return DB::table('invasions')->where('starts_ms', '<=', $now)->where('ends_ms', '>', $now)->orderByDesc('id')->first();
    }

    private function recent(int $now): ?object
    {
        return DB::table('invasions')->where('starts_ms', '<=', $now)->where('ends_ms', '>', $now - self::CLAIM_MS)->orderByDesc('id')->first();
    }

    private function view(?object $inv, int $me, int $now): array
    {
        [$slot, $pos] = self::slot($now);
        $next = $now - $pos + ($pos < self::WINDOW_MS ? 0 : self::EVERY_MS);
        $out = ['invasion' => null, 'next_ms' => $next, 'now_ms' => $now, 'reward' => ['gold' => self::GOLD, 'potions' => self::POTIONS]];
        if (! $inv) {
            return $out;
        }
        $mine = DB::table('invasion_fighters')->where('invasion_id', $inv->id)->where('user_id', $me)->first();
        $out['invasion'] = [
            'id' => (int) $inv->id, 'pct' => round(min(100, (int) $inv->kills / self::GOAL * 100), 2), 'status' => $inv->status,
            'active' => (int) $inv->ends_ms > $now, 'starts_ms' => (int) $inv->starts_ms, 'ends_ms' => (int) $inv->ends_ms,
            'fighters' => DB::table('invasion_fighters')->where('invasion_id', $inv->id)->count(),
            'mine' => (int) ($mine->kills ?? 0), 'claimed' => (bool) ($mine->claimed ?? false),
            'claimable' => $inv->status === 'won' && $mine && ! $mine->claimed,
        ];

        return $out;
    }

    public function show(Request $request): JsonResponse
    {
        $now = MultiplayerController::nowMs();
        $inv = $this->current($now) ?? $this->recent($now);

        return response()->json($this->view($inv, (int) $request->user()->id, $now));
    }

    /** Monstres de l'invasion battus depuis le dernier envoi. */
    public function kill(Request $request): JsonResponse
    {
        $data = $request->validate(['n' => ['required', 'integer', 'min:1', 'max:50']]);
        $me = $request->user();
        $now = MultiplayerController::nowMs();
        $inv = $this->current($now);
        if (! $inv) {
            return response()->json(['message' => 'Pas d’invasion en ce moment'] + $this->view($this->recent($now), (int) $me->id, $now), 409);
        }
        $err = DB::transaction(function () use ($inv, $me, $data, $now) {
            $r = DB::table('invasions')->where('id', $inv->id)->lockForUpdate()->first();
            if ($r->status !== 'on') {
                return [409, 'L’invasion est déjà repoussée'];
            }
            $row = DB::table('invasion_fighters')->where('invasion_id', $r->id)->where('user_id', $me->id)->first();
            if ($row && $now - (int) $row->last_ms < self::GAP_MS) {
                return [429, 'Trop d’envois à la fois'];
            }
            $n = min(self::MAX_PER, (int) $data['n']);
            $kills = (int) $r->kills + $n;
            DB::table('invasions')->where('id', $r->id)->update(['kills' => $kills, 'status' => $kills >= self::GOAL ? 'won' : 'on', 'updated_at' => now()]);
            DB::table('invasion_fighters')->updateOrInsert(['invasion_id' => $r->id, 'user_id' => $me->id], [
                'pseudo' => $me->pseudo, 'kills' => ($row ? (int) $row->kills : 0) + $n, 'last_ms' => $now, 'updated_at' => now(), 'created_at' => $row->created_at ?? now(),
            ]);

            return null;
        });
        $view = $this->view(DB::table('invasions')->find($inv->id), (int) $me->id, $now);

        return $err ? response()->json(['message' => $err[1]] + $view, $err[0]) : response()->json($view);
    }

    /** Récompense de l'invasion repoussée (une fois, si on a battu au moins un monstre). */
    public function claim(Request $request): JsonResponse
    {
        $me = $request->user();
        $now = MultiplayerController::nowMs();
        $inv = $this->recent($now);
        $ok = $inv && $inv->status === 'won' && DB::table('invasion_fighters')->where('invasion_id', $inv->id)->where('user_id', $me->id)
            ->where('claimed', false)->update(['claimed' => true, 'updated_at' => now()]);
        if (! $ok) {
            return response()->json(['message' => 'Pas de récompense à récupérer'], 409);
        }

        return response()->json(['gold' => self::GOLD, 'potions' => self::POTIONS] + $this->view($inv, (int) $me->id, $now));
    }

    /** Admins : lancer une invasion tout de suite, ou la gagner (win). */
    public function admin(Request $request): JsonResponse
    {
        $data = $request->validate(['win' => ['nullable', 'boolean']]);
        $me = $request->user();
        abort_unless($me->isAdmin(), 403, 'Commande réservée aux admins du jeu.');
        $now = MultiplayerController::nowMs();
        $inv = $this->current($now);
        if (! empty($data['win'])) {
            if (! $inv) {
                return response()->json(['message' => 'Pas d’invasion en ce moment'], 404);
            }
            DB::table('invasions')->where('id', $inv->id)->update(['kills' => max(self::GOAL, (int) $inv->kills), 'status' => 'won', 'updated_at' => now()]);
            DB::table('invasion_fighters')->insertOrIgnore(['invasion_id' => $inv->id, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'kills' => 1, 'created_at' => now(), 'updated_at' => now()]);
        } elseif ($inv) {
            return response()->json(['message' => 'Une invasion est déjà en cours'], 409);
        } else {
            DB::table('invasions')->insert(['key' => 'a'.$now, 'starts_ms' => $now, 'ends_ms' => $now + self::WINDOW_MS, 'created_at' => now(), 'updated_at' => now()]);
        }

        return response()->json($this->view($this->current($now), (int) $me->id, $now));
    }
}
