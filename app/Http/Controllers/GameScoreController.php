<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Les records des petits jeux de Noël 2026 : le meilleur score de chaque joueur, et les dix premiers. */
class GameScoreController extends Controller
{
    /** jeu => [plus petit score possible, plus grand score possible, le plus petit gagne (un temps), change chaque semaine] */
    public const GAMES = [
        'wagonnet' => [20_000, 600_000, true, false], // millisecondes, la course dans la mine
        'slalom' => [8_000, 600_000, true, false],    // millisecondes, le slalom à monture
        'flipper' => [1, 5_000_000, false, false],
        'flechettes' => [1, 180, false, false],     // points en trois fléchettes
        'slime' => [1, 2_000, false, false],        // décimètres
        'cerfvolant' => [1, 500, false, false],     // mètres
        'sac' => [5_000, 300_000, true, false],     // millisecondes
        'bouee' => [15_000, 600_000, true, false],
        'ninja' => [8_000, 900_000, true, true],
        'ricochet' => [1, 80, false, false],        // rebonds
        'dominos' => [1, 500, false, false],        // dominos tombés en une fois
        'ski' => [1, 200, false, false],            // mètres
        'des' => [1, 300, false, false],            // points en une partie
        'casse' => [1, 2_000_000, false, false],    // casse-briques
        'serpent' => [1, 324, false, false],        // pommes
        'blocs' => [1, 5_000_000, false, false],    // blocs qui tombent
        'mines' => [3_000, 3_600_000, true, false], // millisecondes, champ moyen
        'duelmonstres' => [1, 500, false, false],   // bonnes réponses de suite
        'jetski' => [15_000, 900_000, true, false], // millisecondes
        'crepes' => [1, 3400, false, true], // les crêpes : centimètres en dix lancers
        'billes' => [1, 5_000_000, false, false],   // billes en couleur : points en une partie
        'differences' => [1, 180, false, false],    // sept différences : secondes qui restent
    ];

    public const TOP = 10;

    private static function board(string $game, int $me): JsonResponse
    {
        [, , $low, $weekly] = self::GAMES[$game];
        $q = DB::table('game_scores')->where('game', $game)->where('period', $weekly ? GuildController::week() : 0);
        $mine = (clone $q)->where('user_id', $me)->value('score');

        return response()->json(['game' => $game, 'low' => $low, 'weekly' => $weekly, 'mine' => $mine === null ? null : (int) $mine,
            'rank' => $mine === null ? null : (clone $q)->where('score', $low ? '<' : '>', $mine)->count() + 1,
            'top' => (clone $q)->orderBy('score', $low ? 'asc' : 'desc')->orderBy('id')->limit(self::TOP)->get()
                ->map(fn ($s) => ['pseudo' => $s->pseudo, 'score' => (int) $s->score, 'mine' => (int) $s->user_id === $me])]);
    }

    public function show(Request $request, string $game): JsonResponse
    {
        return self::board($game, (int) $request->user()->id);
    }

    /** On garde le meilleur score du joueur. */
    public function store(Request $request, string $game): JsonResponse
    {
        [$min, $max, $low, $weekly] = self::GAMES[$game];
        $score = (int) $request->validate(['score' => ['required', 'integer', "between:$min,$max"]])['score'];
        $me = $request->user();
        $key = ['user_id' => $me->id, 'game' => $game, 'period' => $weekly ? GuildController::week() : 0];
        $new = DB::table('game_scores')->insertOrIgnore($key + ['pseudo' => $me->pseudo, 'score' => $score, 'created_at' => now(), 'updated_at' => now()]);
        $best = $new ?: DB::table('game_scores')->where($key)->where('score', $low ? '>' : '<', $score)->update(['score' => $score, 'pseudo' => $me->pseudo, 'updated_at' => now()]);

        return response()->json(['best' => (bool) $best] + self::board($game, (int) $me->id)->getData(true));
    }
}
