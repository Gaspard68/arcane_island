<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** La ligue des duels : une saison par mois. Le classement est relu dans les duels finis, rien d'autre n'est gardé. */
class LeagueController extends Controller
{
    public const WIN = 25;

    public const LOSS = 15;

    public const SAME_FOE = 3; // au plus 3 duels par jour comptent contre le même joueur

    /** Les joueurs d'un mois avec leurs points, du meilleur au moins bon. */
    public static function standings(Carbon $day): Collection
    {
        $from = $day->copy()->startOfMonth();
        $rows = $seen = [];
        $duels = DB::table('duels')->where('status', 'done')->whereNotNull('winner_id')->where('ended_at', '>=', $from->copy()->utc())
            ->where('ended_at', '<', $from->copy()->addMonth()->utc())->orderBy('ended_at')->orderBy('id')->get();
        foreach ($duels as $d) {
            $key = min($d->a_id, $d->b_id).'-'.max($d->a_id, $d->b_id).'-'.substr($d->ended_at, 0, 10);
            $seen[$key] = ($seen[$key] ?? 0) + 1;
            if ($seen[$key] > self::SAME_FOE) {
                continue;
            }
            foreach (['a', 'b'] as $k) {
                $id = (int) $d->{$k.'_id'};
                $won = (int) $d->winner_id === $id;
                $r = $rows[$id] ?? ['id' => $id, 'points' => 0, 'wins' => 0, 'losses' => 0];
                $r['pseudo'] = $d->{$k.'_pseudo'};
                $r['points'] = max(0, $r['points'] + ($won ? self::WIN : -self::LOSS));
                $r[$won ? 'wins' : 'losses']++;
                $rows[$id] = $r;
            }
        }

        return collect($rows)->sortBy([['points', 'desc'], ['wins', 'desc'], ['id', 'asc']])->values();
    }

    public function show(Request $request): JsonResponse
    {
        $me = (int) $request->user()->id;
        $p = now('Europe/Paris');
        $now = self::standings($p);
        $place = $now->search(fn ($r) => $r['id'] === $me);

        return response()->json([
            'season' => (int) $p->format('Ym'), 'ends_ms' => $p->copy()->startOfMonth()->addMonth()->getTimestampMs(), 'top' => $now->take(20),
            'me' => $place === false ? ['points' => 0, 'wins' => 0, 'losses' => 0, 'place' => null] : $now[$place] + ['place' => $place + 1],
            'last' => self::standings($p->copy()->startOfMonth()->subMonth())->firstWhere('id', $me),
        ]);
    }
}
