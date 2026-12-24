<?php

namespace App\Http\Controllers;

use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** 2.263 : la course du jour — chaque jour, le plus de monstres battus en 3 minutes, et le classement de tous les joueurs. */
class DailyRunController extends Controller
{
    /** Durée d'une course, en secondes (le jeu compte 180 s ; un peu de marge pour le réseau). */
    public const SECONDS = 180;

    public const MIN_SECONDS = 170;

    /** Après 10 minutes, la course est oubliée (onglet fermé, coupure…). */
    public const MAX_SECONDS = 600;

    public const RUNS_PER_DAY = 20;

    /** Plus de 4 monstres par seconde pendant 3 minutes, ce n'est pas possible. */
    public const MAX_SCORE = 720;

    private function day(): string
    {
        return now()->toDateString();
    }

    private function board(int $userId): array
    {
        $day = $this->day();
        $top = DB::table('daily_runs')->where('day', $day)->where('best', '>', 0)->orderByDesc('best')->orderBy('updated_at')->limit(10)->get(['pseudo', 'best']);
        $me = DB::table('daily_runs')->where('day', $day)->where('user_id', $userId)->first();
        $best = (int) ($me->best ?? 0);

        return [
            'day' => $day,
            'top' => $top->map(fn ($r) => ['pseudo' => $r->pseudo, 'best' => (int) $r->best])->all(),
            'me' => ['best' => $best, 'runs' => (int) ($me->runs ?? 0), 'rank' => $best ? DB::table('daily_runs')->where('day', $day)->where('best', '>', $best)->count() + 1 : null],
            'players' => DB::table('daily_runs')->where('day', $day)->where('best', '>', 0)->count(),
            'runs_left' => self::RUNS_PER_DAY - (int) ($me->runs ?? 0),
        ];
    }

    public function show(Request $request): JsonResponse
    {
        return response()->json($this->board((int) $request->user()->id));
    }

    public function start(Request $request): JsonResponse
    {
        $me = $request->user();
        $day = $this->day();
        $row = DB::table('daily_runs')->where('day', $day)->where('user_id', $me->id)->first();
        if ($row && $row->runs >= self::RUNS_PER_DAY) {
            return response()->json(['message' => 'Tu as déjà fait '.self::RUNS_PER_DAY.' courses aujourd’hui. Reviens demain !'], 429);
        }
        if ($row) {
            DB::table('daily_runs')->where('id', $row->id)->update(['runs' => $row->runs + 1, 'started_at' => now(), 'pseudo' => $me->pseudo, 'updated_at' => $row->updated_at]);
        } else {
            DB::table('daily_runs')->insert(['day' => $day, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'runs' => 1, 'started_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        }

        return response()->json(['ok' => true, 'seconds' => self::SECONDS]);
    }

    public function finish(Request $request): JsonResponse
    {
        $data = $request->validate(['score' => ['required', 'integer', 'min:0', 'max:'.self::MAX_SCORE]]);
        $me = $request->user();
        $row = DB::table('daily_runs')->where('day', $this->day())->where('user_id', $me->id)->first();
        if (! $row || ! $row->started_at) {
            return response()->json(['message' => 'Aucune course en cours : commence-en une.'], 409);
        }
        $elapsed = now()->getTimestamp() - Carbon::parse($row->started_at)->getTimestamp();
        if ($elapsed > self::MAX_SECONDS) {
            DB::table('daily_runs')->where('id', $row->id)->update(['started_at' => null]);

            return response()->json(['message' => 'Cette course a duré trop longtemps : elle ne compte pas.'], 409);
        }
        if ($elapsed < self::MIN_SECONDS) {
            return response()->json(['message' => 'La course n’est pas encore finie.'], 422);
        }
        $record = $data['score'] > (int) $row->best;
        DB::table('daily_runs')->where('id', $row->id)->update(['started_at' => null] + ($record ? ['best' => $data['score'], 'updated_at' => now()] : []));

        return response()->json(['record' => $record] + $this->board((int) $me->id));
    }
}
