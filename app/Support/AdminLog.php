<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * 2.191 : journal des actions des admins (donner, retirer, bannir, réinitialiser…), lu seulement par les rois.
 * On garde les 2 000 dernières lignes.
 */
class AdminLog
{
    public const KEEP = 2000;

    public static function add(User $actor, string $action, ?string $target = null, array $details = []): void
    {
        $json = $details ? json_encode($details, JSON_UNESCAPED_UNICODE) : null;
        if ($json !== null && mb_strlen($json) > 1000) {
            $json = mb_substr($json, 0, 1000).'…';
        }
        DB::table('admin_logs')->insert([
            'actor_id' => $actor->id,
            'actor' => $actor->pseudo,
            'action' => mb_substr($action, 0, 40),
            'target' => $target !== null ? mb_substr($target, 0, 40) : null,
            'details' => $json,
            'created_at' => now(),
        ]);
        $old = DB::table('admin_logs')->orderByDesc('id')->skip(self::KEEP)->value('id');
        if ($old) {
            DB::table('admin_logs')->where('id', '<=', $old)->delete();
        }
    }
}
