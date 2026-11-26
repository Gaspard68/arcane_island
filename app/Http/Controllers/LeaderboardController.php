<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** 2.51 : classements affichés sur les panneaux de l'Île de départ (force, argent, niveau, record de la Tour des épreuves et records des courses, régate et concours de pêche de la semaine) — sans les rois ni Gaspard,
 *  ni les joueurs cachés (board_hidden_at) tant que leur partie n'a pas été réinitialisée. */
class LeaderboardController extends Controller
{
    public const TOP = 6;

    public function index(): JsonResponse
    {
        $data = Cache::remember('leaderboard.v1', 30, function () {
            $hidden = User::query()->where('is_king', true)->orWhere('pseudo', config('services.game.owner'))
                ->orWhere(fn ($q) => $q->whereNotNull('banned_until')->where('banned_until', '>', now()))->orWhereNotNull('board_hidden_at')->pluck('id')->all();
            $rows = [];
            DB::table('game_saves')->join('users', 'users.id', '=', 'game_saves.user_id')
                ->whereNotIn('users.id', $hidden ?: [0])->select('users.pseudo', 'game_saves.data')
                ->orderBy('game_saves.id')->chunk(200, function ($chunk) use (&$rows) {
                    foreach ($chunk as $r) {
                        $s = json_decode($r->data, true);
                        if (! is_array($s)) {
                            continue;
                        }
                        $rows[] = ['pseudo' => $r->pseudo, 'power' => (float) ($s['power'] ?? 0), 'gold' => (float) ($s['gold'] ?? 0), 'level' => (int) ($s['level'] ?? 1),
                            'tower' => is_array($s['tower'] ?? null) ? (int) ($s['tower']['best'] ?? 0) : 0,
                            'race' => is_array($s['race'] ?? null) ? $s['race'] : [],
                            'fish' => is_array($s['fishWeek'] ?? null) ? $s['fishWeek'] : []];
                    }
                });
            $top = fn (string $k) => collect($rows)->sortByDesc($k)->take(self::TOP)->map(fn ($r) => ['pseudo' => $r['pseudo'], 'value' => $r[$k]])->values()->all();

            // 2.154 : record de la Tour des épreuves (seulement les joueurs qui ont réussi au moins un étage)
            $tower = collect($rows)->where('tower', '>', 0)->sortByDesc('tower')->take(self::TOP)->map(fn ($r) => ['pseudo' => $r['pseudo'], 'value' => $r['tower']])->values()->all();

            // 2.157 : records des courses de montures (le temps le plus court gagne), avec la monture utilisée
            $race = fn (string $k) => collect($rows)->map(fn ($r) => ['pseudo' => $r['pseudo'], 'value' => (int) ($r['race'][$k]['best'] ?? 0), 'mount' => (string) ($r['race'][$k]['mount'] ?? '')])
                ->where('value', '>', 0)->sortBy('value')->take(self::TOP)->values()->all();

            // concours de pêche de la semaine : le plus gros poisson de la semaine ISO en cours (les autres semaines ne comptent pas)
            $week = (int) now()->format('oW');
            $fish = collect($rows)->filter(fn ($r) => (int) ($r['fish']['week'] ?? 0) === $week)
                ->map(fn ($r) => ['pseudo' => $r['pseudo'], 'value' => round((float) ($r['fish']['kg'] ?? 0), 2), 'fish' => (string) ($r['fish']['fish'] ?? '')])
                ->where('value', '>', 0)->sortByDesc('value')->take(self::TOP)->values()->all();

            return ['power' => $top('power'), 'gold' => $top('gold'), 'level' => $top('level'), 'tower' => $tower, 'race_sol' => $race('sol'), 'race_ciel' => $race('ciel'),
                'race_bateau' => $race('bateau'), 'fish_week' => $fish, 'fish_week_id' => $week];
        });

        return response()->json($data)->header('Cache-Control', 'no-store');
    }
}
