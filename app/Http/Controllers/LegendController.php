<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\SaveRead;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Statues des légendes : les 5 meilleurs joueurs (niveau, puis force, puis XP), comme le classement des panneaux
 * (sans les rois, Gaspard, les bannis ni les joueurs cachés), avec les couleurs de leur personnage pour leur statue à Havrebrume.
 */
class LegendController extends Controller
{
    public const TOP = 5;

    public const LOOK = ['skin', 'hair', 'eyes', 'shirt', 'pants'];

    public function index(): JsonResponse
    {
        $data = Cache::remember('legends.v1', 60, function () {
            $hidden = User::query()->where('is_king', true)->orWhere('pseudo', config('services.game.owner'))
                ->orWhere(fn ($q) => $q->whereNotNull('banned_until')->where('banned_until', '>', now()))->orWhereNotNull('board_hidden_at')->orWhereNotNull('trashed_at')->pluck('id')->all();
            $part = LeaderboardController::partlyHidden(); // 2.179 : comptes qu'un admin a cachés des statues
            $rows = [];
            DB::table('game_saves')->join('users', 'users.id', '=', 'game_saves.user_id')
                ->whereNotIn('users.id', $hidden ?: [0])->select('users.id', 'users.pseudo', 'game_saves.data')
                ->orderBy('game_saves.id')->chunk(200, function ($chunk) use (&$rows, $part) {
                    foreach ($chunk as $r) {
                        $s = json_decode($r->data, true);
                        if (! is_array($s) || in_array('legends', $part[$r->id] ?? [], true)) {
                            continue;
                        }
                        $look = [];
                        foreach (self::LOOK as $k) {
                            if (is_int($s['look'][$k] ?? null) && $s['look'][$k] >= 0 && $s['look'][$k] <= 0xFFFFFF) {
                                $look[$k] = $s['look'][$k];
                            }
                        }
                        $rows[] = ['pseudo' => $r->pseudo, 'level' => (int) ($s['level'] ?? 1), 'power' => SaveRead::num($s['power'] ?? 0), 'xp' => SaveRead::num($s['xp'] ?? 0), 'look' => (object) $look];
                    }
                });
            usort($rows, fn ($a, $b) => [$b['level'], $b['power'], $b['xp']] <=> [$a['level'], $a['power'], $a['xp']]);

            return ['legends' => array_slice($rows, 0, self::TOP)];
        });

        return response()->json($data)->header('Cache-Control', 'no-store');
    }
}
