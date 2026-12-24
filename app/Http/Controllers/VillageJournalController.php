<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Le journal du village : chaque dimanche à 9 h (heure de Paris), la semaine racontée. Il est écrit à la première lecture, puis gardé. */
class VillageJournalController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $v = DB::table('villages')->join('village_members', 'villages.id', '=', 'village_members.village_id')->where('user_id', $request->user()->id)
            ->first(['villages.id', 'villages.name', 'villages.week', 'villages.week_kills']);
        if (! $v) {
            return response()->json(['message' => 'Tu n’es dans aucun village'], 404);
        }
        $out = now('Europe/Paris')->startOfWeek(Carbon::MONDAY)->addDays(6)->setTime(9, 0);
        if ($out->isFuture()) {
            $out->subWeek();
        }
        $week = (int) $out->format('oW');
        $key = ['village_id' => $v->id, 'week' => $week];
        if (! DB::table('village_journals')->where($key)->exists()) {
            $d = self::write($v, $week, $out->copy()->subWeek()->utc(), $out->copy()->utc());
            DB::table('village_journals')->insertOrIgnore($key + ['data' => json_encode($d, JSON_UNESCAPED_UNICODE), 'created_at' => now(), 'updated_at' => now()]);
        }
        $d = json_decode(DB::table('village_journals')->where($key)->value('data'), true);
        $photo = $d['photo'] ? DB::table('photos')->where('id', $d['photo'])->first(['pseudo', 'caption', 'data']) : null;

        return response()->json(['village' => $v->name, 'week' => $week, 'out_ms' => $out->getTimestampMs(), 'next_ms' => $out->copy()->addWeek()->getTimestampMs(), 'photo' => $photo] + $d);
    }

    /** Ce qui s'est passé dans le village entre deux dimanches. */
    private static function write(object $v, int $week, Carbon $from, Carbon $to): array
    {
        $who = DB::table('village_members')->join('users', 'users.id', '=', 'village_members.user_id')->where('village_id', $v->id)->pluck('users.pseudo', 'users.id');
        $ids = $who->keys()->all();
        $in = fn (string $table, string $col = 'created_at') => DB::table($table)->where($table.'.'.$col, '>=', $from)->where($table.'.'.$col, '<', $to);
        $wins = $in('duels', 'ended_at')->where('status', 'done')->whereIn('winner_id', $ids)->selectRaw('winner_id, count(*) as n')->groupBy('winner_id')->orderByDesc('n')->first();
        $falls = $in('nemeses', 'updated_at')->whereIn('user_id', $ids)->selectRaw('user_id, sum(level) as n')->groupBy('user_id')->orderByDesc('n')->first();
        $bingo = $in('bingos', 'draw_at')->where('done', true)->value('winners');

        return [
            'kills' => (int) $v->week === $week ? (int) $v->week_kills : 0,
            'arrivals' => $in('village_members')->where('village_id', $v->id)->pluck('user_id')->map(fn ($i) => $who[$i])->all(),
            'mayor' => $in('village_elections', 'updated_at')->where('village_id', $v->id)->where('village_elections.status', 'maire')->join('users', 'users.id', '=', 'mayor_id')->value('users.pseudo'),
            'records' => $in('game_scores', 'updated_at')->whereIn('user_id', $ids)->orderByDesc('updated_at')->limit(6)->get(['pseudo', 'game', 'score'])->all(),
            'duels' => $wins ? ['pseudo' => $who[$wins->winner_id], 'n' => (int) $wins->n] : null,
            'falls' => $falls ? ['pseudo' => $who[$falls->user_id], 'n' => (int) $falls->n] : null,
            'bingo' => json_decode((string) $bingo),
            'photo' => $in('photos')->whereIn('user_id', $ids)->orderByDesc('votes')->orderByDesc('id')->value('id'),
            'war' => $in('village_wars', 'ends_at')->join('villages', 'villages.id', '=', 'winner_id')->where(fn ($q) => $q->where('a_id', $v->id)->orWhere('b_id', $v->id))->value('villages.name'),
        ];
    }
}
