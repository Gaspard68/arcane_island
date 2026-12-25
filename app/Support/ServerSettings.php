<?php

namespace App\Support;

use App\Http\Controllers\MultiplayerController;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/** Réglages du serveur changés par les admins pendant le jeu : maintenance, tchat au ralenti, îles fermées, bonus, règles des îles. */
class ServerSettings
{
    public const KEYS = ['maintenance', 'slow', 'closed', 'bonus', 'rules', 'gone', 'models'];

    /** @return array<string, mixed> */
    public static function get(string $key): array
    {
        return json_decode((string) DB::table('server_settings')->where('key', $key)->value('value'), true) ?: [];
    }

    /** @return array<string, array<mixed>> tous les réglages, sans ce qui est déjà fini */
    public static function all(): array
    {
        $rows = DB::table('server_settings')->pluck('value', 'key');
        $now = MultiplayerController::nowMs();
        $out = [];
        foreach (self::KEYS as $k) {
            $out[$k] = json_decode((string) ($rows[$k] ?? ''), true) ?: [];
        }
        foreach (['closed', 'bonus'] as $k) {
            $out[$k] = array_filter($out[$k], fn ($v) => $v['until'] === 0 || $v['until'] > $now); // 0 : jusqu'à ce qu'un admin l'arrête
        }

        return $out;
    }

    public static function set(string $key, array $value): void
    {
        DB::table('server_settings')->updateOrInsert(['key' => $key], ['value' => json_encode($value, JSON_UNESCAPED_UNICODE), 'updated_at' => now()]);
        self::tell();
    }

    /** Prévient tout de suite tous les joueurs connectés que quelque chose a changé. */
    public static function tell(): void
    {
        $ids = self::online()->pluck('user_id')->all();
        foreach (array_chunk($ids, 90) as $some) {
            Realtime::poke($some, 'serveur');
        }
    }

    public static function online()
    {
        return DB::table('mp_presence')->where('seen_at', '>', MultiplayerController::nowMs() - 30_000)->orderBy('user_id')->get(['user_id', 'pseudo', 'session_id', 'world', 'state']);
    }

    /** Le message de maintenance si ce joueur ne doit pas entrer en ce moment, sinon null. */
    public static function shut(?User $u): ?string
    {
        $m = self::get('maintenance');

        return $m && $m['at'] <= MultiplayerController::nowMs() && ! $u?->isAdmin() ? $m['message'] : null;
    }
}
