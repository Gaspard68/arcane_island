<?php

namespace App\Support;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Les amitiés acceptées, dans les deux sens. */
class Friends
{
    /** Les amitiés de ce joueur : identifiant de l'ami => ligne de l'amitié. */
    public static function of(int $me): Collection
    {
        return DB::table('friendships')->where('status', 'accepted')->where(fn ($q) => $q->where('user_id', $me)->orWhere('friend_id', $me))->get()
            ->keyBy(fn ($f) => (int) $f->user_id === $me ? (int) $f->friend_id : (int) $f->user_id);
    }
}
