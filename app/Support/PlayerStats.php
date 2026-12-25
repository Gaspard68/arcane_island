<?php

namespace App\Support;

use App\Http\Controllers\MultiplayerController;
use Illuminate\Support\Facades\DB;

/**
 * 2.192 : statistiques des joueurs pour les admins (bouton « Stats » du tableau des comptes).
 * Toutes les minutes, le planificateur note le nombre de joueurs connectés en même temps : on garde le record de chaque jour.
 */
class PlayerStats
{
    public static function onlineAccounts(): int
    {
        return DB::table('mp_presence')->where('seen_at', '>', MultiplayerController::nowMs() - 30_000)->distinct()->count('user_id');
    }

    public static function onlineGuests(): int
    {
        return DB::table('guests')->where('last_seen_at', '>', now()->subSeconds(150))->count();
    }

    /** Noter les joueurs connectés maintenant : le record du jour monte si besoin. */
    public static function sample(): array
    {
        $acc = self::onlineAccounts();
        $guests = self::onlineGuests();
        $total = $acc + $guests;
        $day = now('Europe/Paris')->toDateString();
        $row = DB::table('online_peaks')->where('day', $day)->first();
        if (! $row) {
            DB::table('online_peaks')->insert(['day' => $day, 'accounts' => $acc, 'guests' => $guests, 'total' => $total, 'accounts_at' => now(), 'total_at' => now()]);
        } else {
            $up = [];
            if ($acc > $row->accounts) {
                $up += ['accounts' => $acc, 'accounts_at' => now()];
            }
            if ($guests > $row->guests) {
                $up['guests'] = $guests;
            }
            if ($total > $row->total) {
                $up += ['total' => $total, 'total_at' => now()];
            }
            if ($up) {
                DB::table('online_peaks')->where('id', $row->id)->update($up);
            }
        }

        self::hour($acc, $guests, $total);

        return ['accounts' => $acc, 'guests' => $guests, 'total' => $total];
    }

    /** Liste 6 : le plus de joueurs connectés en même temps pendant chaque heure (gardé 30 jours). */
    private static function hour(int $acc, int $guests, int $total): void
    {
        $h = now('Europe/Paris')->format('Y-m-d H');
        $row = DB::table('online_hours')->where('hour', $h)->first();
        if (! $row) {
            DB::table('online_hours')->insert(['hour' => $h, 'accounts' => $acc, 'guests' => $guests, 'total' => $total]);
            DB::table('online_hours')->where('hour', '<', now('Europe/Paris')->subDays(30)->format('Y-m-d H'))->delete();

            return;
        }
        $up = array_filter(['accounts' => max($acc, $row->accounts), 'guests' => max($guests, $row->guests), 'total' => max($total, $row->total)], fn ($v, $k) => $v > $row->{$k}, ARRAY_FILTER_USE_BOTH);
        if ($up) {
            DB::table('online_hours')->where('id', $row->id)->update($up);
        }
    }

    /** Liste 6 : les 7 derniers jours, heure par heure (168 heures, les plus anciennes d'abord ; 0 quand personne n'était là). */
    public static function hours(int $days = 7): array
    {
        $end = now('Europe/Paris')->startOfHour();
        $start = $end->copy()->subHours($days * 24 - 1);
        $rows = DB::table('online_hours')->where('hour', '>=', $start->format('Y-m-d H'))->get()->keyBy('hour');
        $out = [];
        for ($t = $start->copy(); $t <= $end; $t->addHour()) {
            $r = $rows->get($t->format('Y-m-d H'));
            $out[] = ['hour' => $t->format('Y-m-d H'), 'accounts' => (int) ($r->accounts ?? 0), 'guests' => (int) ($r->guests ?? 0), 'total' => (int) ($r->total ?? 0)];
        }

        return $out;
    }
}
