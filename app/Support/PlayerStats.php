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

        return ['accounts' => $acc, 'guests' => $guests, 'total' => $total];
    }
}
