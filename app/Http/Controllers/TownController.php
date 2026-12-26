<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Liste 10 : le village des îles. Tous les joueurs votent une fois par mois (heure de Paris) entre trois constructions.
 * Le premier du mois suivant, celle qui a le plus de voix est construite pour tout le monde. Les autres restent au vote.
 */
class TownController extends Controller
{
    public const WORKS = ['pont', 'parc', 'fontaine', 'kiosque', 'horloge', 'roses', 'marche', 'statue', 'moulin', 'petanque', 'verger', 'phare'];

    private static function month(): string
    {
        return now('Europe/Paris')->format('Y-m');
    }

    /** Les trois constructions au vote : les premières de la liste qui ne sont pas encore construites. */
    private static function options(): array
    {
        return array_slice(array_values(array_diff(self::WORKS, DB::table('town_works')->pluck('kind')->all())), 0, 3);
    }

    private function state(Request $request): JsonResponse
    {
        $month = self::month();
        $votes = DB::table('town_votes')->where('month', $month)->groupBy('choice')->selectRaw('choice, count(*) as n')->pluck('n', 'choice');

        return response()->json([
            'month' => $month, 'ends_ms' => now('Europe/Paris')->startOfMonth()->addMonth()->getTimestampMs(),
            'options' => array_map(fn ($k) => ['k' => $k, 'n' => (int) ($votes[$k] ?? 0)], self::options()),
            'mine' => DB::table('town_votes')->where('user_id', $request->user()->id)->where('month', $month)->value('choice'),
            'built' => DB::table('town_works')->orderBy('id')->get(['kind as k', 'month', 'votes as n']),
        ]);
    }

    public function show(Request $request): JsonResponse
    {
        return $this->state($request);
    }

    public function vote(Request $request): JsonResponse
    {
        $choice = $request->validate(['choice' => ['required', 'string', 'max:12']])['choice'];
        if (! in_array($choice, self::options(), true)) {
            return response()->json(['message' => 'Cette construction n’est pas au vote ce mois-ci'], 422);
        }
        if (! DB::table('town_votes')->insertOrIgnore(['user_id' => $request->user()->id, 'month' => self::month(), 'choice' => $choice, 'created_at' => now(), 'updated_at' => now()])) {
            return response()->json(['message' => 'Tu as déjà voté ce mois-ci'], 409);
        }

        return $this->state($request);
    }

    /** Les mois finis : la construction qui a le plus de voix est bâtie (à égalité, la première de la liste). */
    public static function settle(): void
    {
        $late = DB::table('town_votes')->where('month', '<', self::month())->whereNotIn('month', DB::table('town_works')->select('month'))->distinct()->orderBy('month')->pluck('month');
        foreach ($late as $month) {
            $votes = DB::table('town_votes')->where('month', $month)->groupBy('choice')->selectRaw('choice, count(*) as n')->pluck('n', 'choice');
            $best = collect(self::options())->filter(fn ($k) => isset($votes[$k]))->sortByDesc(fn ($k) => (int) $votes[$k])->first();
            if ($best) {
                DB::table('town_works')->insertOrIgnore(['kind' => $best, 'month' => $month, 'votes' => (int) $votes[$best], 'created_at' => now(), 'updated_at' => now()]);
            }
        }
    }
}
