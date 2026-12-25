<?php

namespace App\Support;

use App\Http\Controllers\MultiplayerController;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Liste 7 : le bilan de la semaine pour les rois (une seule page), écrit par le planificateur le dimanche à 20 h. */
class WeekReport
{
    public const KEEP = 26; // une demi-année

    /** Toutes les minutes : une minute de plus pour l'île de chaque joueur connecté. */
    public static function sampleIslands(): void
    {
        $day = now('Europe/Paris')->toDateString();
        $on = DB::table('mp_presence')->where('seen_at', '>', MultiplayerController::nowMs() - 30_000)->get(['user_id', 'world'])->unique('user_id');
        foreach ($on->countBy('world') as $world => $n) {
            DB::table('island_minutes')->upsert([['day' => $day, 'world' => $world, 'minutes' => $n]], ['day', 'world'], ['minutes' => DB::raw('island_minutes.minutes + '.(int) $n)]);
        }
        DB::table('island_minutes')->where('day', '<', now('Europe/Paris')->subDays(60)->toDateString())->delete();
    }

    /** Le lundi (heure de Paris) de la semaine de cette date. */
    public static function monday(?Carbon $at = null): Carbon
    {
        return Carbon::parse(($at ?? now())->copy()->setTimezone('Europe/Paris')->startOfWeek(Carbon::MONDAY));
    }

    /** @return array<string, mixed> les chiffres d'une semaine, du lundi à maintenant (ou au dimanche soir) */
    public static function numbers(Carbon $monday): array
    {
        $a = $monday->copy()->utc();
        $b = $monday->copy()->addWeek()->utc();
        $days = [$monday->toDateString(), $monday->copy()->addDays(6)->toDateString()];
        $in = fn (string $table, string $col) => DB::table($table)->where($col, '>=', $a)->where($col, '<', $b);
        $peak = DB::table('online_peaks')->whereBetween('day', $days)->orderByDesc('total')->first();

        return [
            'players' => $in('users', 'last_seen_at')->count(),
            'guests' => $in('guests', 'last_seen_at')->count(),
            'accounts' => $in('users', 'created_at')->count(),
            'peak' => (int) ($peak->total ?? 0),
            'peak_day' => $peak->day ?? null,
            'errors' => $in('client_errors', 'updated_at')->count(),
            'errors_new' => $in('client_errors', 'created_at')->count(),
            'worst' => $in('client_errors', 'updated_at')->orderByDesc('count')->limit(3)->get(['message', 'count'])->map(fn ($e) => ['message' => mb_substr($e->message, 0, 120), 'count' => (int) $e->count])->all(),
            'reports' => $in('player_reports', 'created_at')->count(),
            'reports_open' => DB::table('player_reports')->where('status', 'open')->count(),
            'islands' => DB::table('island_minutes')->whereBetween('day', $days)->groupBy('world')->selectRaw('world, SUM(minutes) as m')->orderByDesc('m')->orderBy('world')->limit(8)->get()
                ->map(fn ($i) => ['world' => $i->world, 'minutes' => (int) $i->m])->all(),
        ];
    }

    /** Écrire le bilan de la semaine en cours (refait s'il existe déjà). */
    public static function write(): void
    {
        $m = self::monday();
        DB::table('weekly_reports')->updateOrInsert(['week' => $m->toDateString()], ['data' => json_encode(self::numbers($m), JSON_UNESCAPED_UNICODE), 'created_at' => now()]);
        $old = DB::table('weekly_reports')->orderByDesc('week')->skip(self::KEEP)->take(100)->pluck('id');
        DB::table('weekly_reports')->whereIn('id', $old)->delete();
    }

    /** @return array<int, array<string, mixed>> les derniers bilans, le plus récent d'abord */
    public static function last(int $n = 8): array
    {
        return DB::table('weekly_reports')->orderByDesc('week')->limit($n)->get()->map(fn ($r) => ['week' => $r->week, 'at' => Carbon::parse($r->created_at)->getTimestampMs()] + json_decode($r->data, true))->all();
    }
}
