<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\SaveRead;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** 2.51 : classements affichés sur les panneaux de l'Île de départ (force, argent, niveau, record de la Tour des épreuves et records des courses, régate et concours de pêche de la semaine) — sans les rois ni Gaspard,
 *  ni les joueurs cachés (board_hidden_at) tant que leur partie n'a pas été réinitialisée.
 *  2.179 : un admin peut aussi cacher un compte de certains panneaux seulement (board_hide, depuis le tableau des comptes). */
class LeaderboardController extends Controller
{
    public const TOP = 6;

    /** les panneaux de classement (et les statues des légendes) où un admin peut afficher ou cacher un compte */
    public const BOARDS = ['power', 'gold', 'level', 'tower', 'race_sol', 'race_ciel', 'race_bateau', 'fish_week', 'legends'];

    /** id du compte => panneaux où il est caché (seulement les comptes cachés de certains panneaux) */
    public static function partlyHidden(): array
    {
        return User::query()->whereNotNull('board_hide')->get(['id', 'board_hide'])->mapWithKeys(fn (User $u) => [$u->id => $u->board_hide ?? []])->all();
    }

    public function index(): JsonResponse
    {
        $data = Cache::remember('leaderboard.v1', 30, function () {
            $hidden = User::query()->where('is_king', true)->orWhere('pseudo', config('services.game.owner'))
                ->orWhere(fn ($q) => $q->whereNotNull('banned_until')->where('banned_until', '>', now()))->orWhereNotNull('board_hidden_at')->orWhereNotNull('trashed_at')->pluck('id')->all();
            $part = self::partlyHidden();
            $rows = [];
            DB::table('game_saves')->join('users', 'users.id', '=', 'game_saves.user_id')
                ->whereNotIn('users.id', $hidden ?: [0])->select('users.id', 'users.pseudo', 'game_saves.data')
                ->orderBy('game_saves.id')->chunk(200, function ($chunk) use (&$rows) {
                    foreach ($chunk as $r) {
                        $s = json_decode($r->data, true);
                        if (! is_array($s)) {
                            continue;
                        }
                        $rows[] = ['id' => (int) $r->id, 'pseudo' => $r->pseudo, 'power' => SaveRead::num($s['power'] ?? 0), 'gold' => SaveRead::num($s['gold'] ?? 0), 'level' => (int) ($s['level'] ?? 1),
                            'tower' => is_array($s['tower'] ?? null) ? (int) ($s['tower']['best'] ?? 0) : 0,
                            'race' => is_array($s['race'] ?? null) ? $s['race'] : [],
                            'fish' => is_array($s['fishWeek'] ?? null) ? $s['fishWeek'] : []];
                    }
                });
            $on = fn (string $board) => collect($rows)->reject(fn ($r) => in_array($board, $part[$r['id']] ?? [], true)); // sans ceux qu'un admin a cachés de ce panneau
            $top = fn (string $k) => $on($k)->sortByDesc($k)->take(self::TOP)->map(fn ($r) => ['pseudo' => $r['pseudo'], 'value' => $r[$k]])->values()->all();

            // 2.154 : record de la Tour des épreuves (seulement les joueurs qui ont réussi au moins un étage)
            $tower = $on('tower')->where('tower', '>', 0)->sortByDesc('tower')->take(self::TOP)->map(fn ($r) => ['pseudo' => $r['pseudo'], 'value' => $r['tower']])->values()->all();

            // 2.157 : records des courses de montures (le temps le plus court gagne), avec la monture utilisée
            $race = fn (string $k) => $on('race_'.$k)->map(fn ($r) => ['pseudo' => $r['pseudo'], 'value' => (int) ($r['race'][$k]['best'] ?? 0), 'mount' => SaveRead::text($r['race'][$k]['mount'] ?? '')])
                ->where('value', '>', 0)->sortBy('value')->take(self::TOP)->values()->all();

            // concours de pêche de la semaine : le plus gros poisson de la semaine ISO en cours (les autres semaines ne comptent pas)
            $week = (int) now()->format('oW');
            $fish = $on('fish_week')->filter(fn ($r) => (int) ($r['fish']['week'] ?? 0) === $week)
                ->map(fn ($r) => ['pseudo' => $r['pseudo'], 'value' => round(SaveRead::num($r['fish']['kg'] ?? 0), 2), 'fish' => SaveRead::text($r['fish']['fish'] ?? '')])
                ->where('value', '>', 0)->sortByDesc('value')->take(self::TOP)->values()->all();

            return ['power' => $top('power'), 'gold' => $top('gold'), 'level' => $top('level'), 'tower' => $tower, 'race_sol' => $race('sol'), 'race_ciel' => $race('ciel'),
                'race_bateau' => $race('bateau'), 'fish_week' => $fish, 'fish_week_id' => $week];
        });

        return response()->json($data)->header('Cache-Control', 'no-store');
    }
}
