<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/** Primes de la semaine : une seule fois par joueur et par semaine, même s'il quitte sa guilde (ou son village) et revient. */
class WeekClaims
{
    public static function taken(int $user, string $kind, int $week): bool
    {
        return DB::table('week_claims')->where('user_id', $user)->where('kind', $kind)->where('week', $week)->exists();
    }

    /** true si la prime est pour lui (et elle est notée comme prise), false s'il l'a déjà eue. */
    public static function take(int $user, string $kind, int $week): bool
    {
        return DB::table('week_claims')->insertOrIgnore(['user_id' => $user, 'kind' => $kind, 'week' => $week, 'created_at' => now(), 'updated_at' => now()]) > 0;
    }
}
