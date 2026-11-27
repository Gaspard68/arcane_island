<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Fantômes des records (brouillon 69) : le trajet d'une course de montures (un point toutes les 200 ms).
 * Chaque joueur garde son meilleur fantôme par course ; on peut courir contre le fantôme du meilleur joueur, ou contre le sien.
 * Le serveur vérifie que le trajet a la bonne durée (nombre de points × 200 ms ≈ temps) et des points raisonnables.
 */
class RaceGhostController extends Controller
{
    public const COURSES = ['sol', 'ciel', 'bateau'];

    public const STEP_MS = 200;

    public const MIN_MS = 5_000;

    public const MAX_MS = 300_000;

    public const MAX_POINTS = 1501;

    private static function out(?object $g): ?array
    {
        return $g ? ['pseudo' => $g->pseudo, 'ms' => (int) $g->ms, 'mount' => $g->mount, 'step' => self::STEP_MS, 'path' => json_decode($g->path, true), 'at' => strtotime($g->updated_at) * 1000] : null;
    }

    /** Le fantôme du meilleur joueur (who=best) ou le mien (who=mine) pour une course, et mon temps. */
    public function show(Request $request): JsonResponse
    {
        $data = $request->validate(['course' => ['required', 'in:'.implode(',', self::COURSES)], 'who' => ['nullable', 'in:best,mine']]);
        $me = (int) $request->user()->id;
        $q = DB::table('race_ghosts')->where('course', $data['course']);
        $g = ($data['who'] ?? 'best') === 'mine' ? (clone $q)->where('user_id', $me)->first() : (clone $q)->orderBy('ms')->orderBy('id')->first();
        $mine = (clone $q)->where('user_id', $me)->value('ms');

        return response()->json(['course' => $data['course'], 'ghost' => self::out($g), 'mine_ms' => $mine === null ? null : (int) $mine,
            'rank' => $mine === null ? null : (clone $q)->where('ms', '<', $mine)->count() + 1]);
    }

    /** Enregistrer mon trajet : gardé seulement s'il bat mon ancien fantôme. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'course' => ['required', 'in:'.implode(',', self::COURSES)],
            'ms' => ['required', 'integer', 'min:'.self::MIN_MS, 'max:'.self::MAX_MS],
            'mount' => ['nullable', 'string', 'max:40'],
            'path' => ['required', 'array', 'min:10', 'max:'.self::MAX_POINTS],
            'path.*' => ['required', 'array', 'size:3'],
            'path.*.*' => ['required', 'numeric', 'between:-1000,1000'],
        ]);
        $n = count($data['path']);
        $expect = intdiv($data['ms'], self::STEP_MS) + 1;
        if (abs($n - $expect) > max(5, (int) ($expect * 0.1))) {
            return response()->json(['message' => 'Ce trajet ne correspond pas au temps de la course'], 422);
        }
        $me = $request->user();
        $old = DB::table('race_ghosts')->where('user_id', $me->id)->where('course', $data['course'])->first();
        if ($old && (int) $old->ms <= $data['ms']) {
            return response()->json(['ok' => false, 'kept' => (int) $old->ms, 'message' => 'Ton ancien fantôme est plus rapide : on le garde']);
        }
        $path = array_map(fn ($p) => [round((float) $p[0], 1), round((float) $p[1], 1), round((float) $p[2], 1)], $data['path']);
        DB::table('race_ghosts')->updateOrInsert(['user_id' => $me->id, 'course' => $data['course']], [
            'pseudo' => $me->pseudo, 'ms' => $data['ms'], 'mount' => isset($data['mount']) ? NewsController::name((string) $data['mount']) : ($old->mount ?? ''),
            'path' => json_encode($path), 'updated_at' => now(), 'created_at' => $old->created_at ?? now(),
        ]);

        return response()->json(['ok' => true, 'kept' => $data['ms'], 'rank' => DB::table('race_ghosts')->where('course', $data['course'])->where('ms', '<', $data['ms'])->count() + 1]);
    }
}
