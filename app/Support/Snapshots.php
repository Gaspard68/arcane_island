<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * 2.214 : les sauvegardes d'avant d'un joueur, pour qu'un roi puisse remettre sa partie comme elle était.
 * Une copie au plus toutes les heures : toutes celles des 2 derniers jours, puis une par jour jusqu'à 30 jours.
 */
class Snapshots
{
    public const EVERY_SECONDS = 3600;

    public const KEEP_ALL_HOURS = 48;

    public const KEEP_DAYS = 30;

    /** Appelé à chaque sauvegarde du joueur : garde une copie si la dernière a plus d'une heure. */
    public static function maybe(User $u, string $raw, int $savedAt, ?string $note = null): void
    {
        $last = DB::table('save_snapshots')->where('user_id', $u->id)->max('created_at');
        if ($last && now()->diffInSeconds($last, true) < self::EVERY_SECONDS) {
            return;
        }
        self::store($u, $raw, $savedAt, $note);
    }

    public static function store(User $u, string $raw, int $savedAt, ?string $note = null): void
    {
        $s = json_decode($raw, true);
        if (! is_array($s) || isset($s['_reset'])) {
            return; // une partie remise à zéro n'est pas une sauvegarde à garder
        }
        DB::table('save_snapshots')->insert([
            'user_id' => $u->id, 'data' => $raw, 'saved_at' => $savedAt,
            'level' => max(1, (int) min(1_000_000, SaveRead::num($s['level'] ?? 1))), 'gold' => SaveRead::num($s['gold'] ?? 0),
            'note' => $note, 'created_at' => now(),
        ]);
        self::prune($u);
    }

    /** Après 2 jours, on ne garde que la première copie de chaque jour ; après 30 jours, plus rien. */
    public static function prune(User $u): void
    {
        DB::table('save_snapshots')->where('user_id', $u->id)->where('created_at', '<', now()->subDays(self::KEEP_DAYS))->delete();
        $old = DB::table('save_snapshots')->where('user_id', $u->id)->where('created_at', '<', now()->subHours(self::KEEP_ALL_HOURS))->orderBy('created_at')->get(['id', 'created_at']);
        $seen = [];
        $drop = [];
        foreach ($old as $r) {
            $day = substr((string) $r->created_at, 0, 10);
            if (isset($seen[$day])) {
                $drop[] = $r->id;
            } else {
                $seen[$day] = true;
            }
        }
        if ($drop) {
            DB::table('save_snapshots')->whereIn('id', $drop)->delete();
        }
    }
}
