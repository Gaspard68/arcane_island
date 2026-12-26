<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Carte des endroits difficiles : là où les joueurs perdent ou restent bloqués, pour les rois.
 * On ne garde jamais qui c'était : seulement l'île, un carré de 4 mètres, la semaine et le monstre.
 */
class HardSpotController extends Controller
{
    public const CELL = 4;

    public const PER_HOUR = 30; // par joueur : personne ne peut fausser la carte

    public const KEEP_WEEKS = 8;

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'l' => ['required', 'array', 'max:10'],
            'l.*.w' => ['required', 'string', 'regex:/^[a-z0-9_]{1,60}$/D'],
            'l.*.k' => ['required', 'in:mort,bloque'],
            'l.*.x' => ['required', 'numeric', 'between:-1000,1000'],
            'l.*.z' => ['required', 'numeric', 'between:-1000,1000'],
            'l.*.by' => ['nullable', 'string', 'regex:/^[a-zA-Z0-9_]{1,40}$/D'],
        ]);
        $key = 'endroits.'.$request->user()->id;
        Cache::add($key, 0, 3600);
        foreach ($data['l'] as $s) {
            if (Cache::increment($key) > self::PER_HOUR) {
                break;
            }
            $row = ['week' => now()->startOfWeek()->toDateString(), 'world' => $s['w'], 'kind' => $s['k'], 'x' => self::cell($s['x']), 'z' => self::cell($s['z']), 'by' => $s['by'] ?? ''];
            DB::table('hard_spots')->insertOrIgnore($row);
            DB::table('hard_spots')->where($row)->increment('n');
        }

        return response()->json(['ok' => true]);
    }

    /** Pour les rois : les îles, de la plus difficile à la plus facile, avec les points à dessiner. */
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->isOwner(), 403, 'Réservé aux rois.');
        $weeks = $request->integer('semaines', 1) > 1 ? 4 : 1;
        $rows = DB::table('hard_spots')->where('week', '>=', now()->startOfWeek()->subWeeks($weeks - 1)->toDateString())->get();
        $worlds = $rows->groupBy('world')->map(fn ($l, $w) => [
            'world' => $w, 'deaths' => (int) $l->where('kind', 'mort')->sum('n'), 'stuck' => (int) $l->where('kind', 'bloque')->sum('n'),
            'by' => $l->where('by', '!=', '')->groupBy('by')->map(fn ($m) => (int) $m->sum('n'))->sortDesc()->take(5),
            'spots' => $l->groupBy(fn ($s) => $s->kind.'|'.$s->x.'|'.$s->z)->map(fn ($m) => ['k' => $m[0]->kind, 'x' => (int) $m[0]->x, 'z' => (int) $m[0]->z, 'n' => (int) $m->sum('n')])->sortByDesc('n')->take(150)->values(),
        ])->sortByDesc(fn ($w) => $w['deaths'] + $w['stuck'])->values();

        return response()->json(['worlds' => $worlds, 'weeks' => $weeks]);
    }

    /** Le ménage (planificateur). */
    public static function tidy(): void
    {
        DB::table('hard_spots')->where('week', '<', now()->startOfWeek()->subWeeks(self::KEEP_WEEKS)->toDateString())->delete();
    }

    private static function cell(float $v): int
    {
        return (int) round($v / self::CELL) * self::CELL;
    }
}
