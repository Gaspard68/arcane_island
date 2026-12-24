<?php

namespace App\Support;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Qui gagne beaucoup plus vite que les autres ? On compare la première et la dernière sauvegarde des dernières 24 heures
 * de chaque joueur au joueur « du milieu » (la médiane).
 */
class Gains
{
    /** @return array{0: list<array<string, mixed>>, 1: float, 2: float} les joueurs, l'argent par heure et les niveaux par heure du joueur du milieu */
    public static function lastDay(): array
    {
        $rows = DB::table('save_snapshots')->where('created_at', '>=', now()->subDay())->orderBy('id')->get(['user_id', 'level', 'gold', 'created_at']);
        $by = [];
        foreach ($rows as $r) {
            $by[$r->user_id][] = $r;
        }
        $list = [];
        foreach ($by as $uid => $snaps) {
            $a = $snaps[0];
            $b = $snaps[count($snaps) - 1];
            $hours = Carbon::parse($a->created_at)->diffInSeconds(Carbon::parse($b->created_at)) / 3600;
            if ($hours < 0.9) {
                continue;
            }
            $list[] = ['user_id' => (int) $uid, 'hours' => round($hours, 1), 'gold' => max(0, $b->gold - $a->gold), 'levels' => max(0, $b->level - $a->level),
                'gold_h' => round(max(0, $b->gold - $a->gold) / $hours), 'levels_h' => round(max(0, $b->level - $a->level) / $hours, 2), 'level' => (int) $b->level];
        }
        $mg = max(1.0, self::median(array_column($list, 'gold_h')));
        $ml = max(0.05, self::median(array_column($list, 'levels_h')));
        foreach ($list as &$p) {
            $p['x_gold'] = round($p['gold_h'] / $mg, 1);
            $p['x_levels'] = round($p['levels_h'] / $ml, 1);
            $p['suspect'] = ($p['x_gold'] >= 10 && $p['gold_h'] >= 100_000) || ($p['x_levels'] >= 10 && $p['levels_h'] >= 2);
        }
        unset($p);

        return [$list, $mg, $ml];
    }

    private static function median(array $v): float
    {
        sort($v);

        return $v ? (float) $v[intdiv(count($v), 2)] : 0.0;
    }
}
