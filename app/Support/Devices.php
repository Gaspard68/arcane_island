<?php

namespace App\Support;

use App\Models\User;

/** Le nom d'un appareil connecté, rangé avec sa connexion : « jeu:Windows · Chrome ». */
class Devices
{
    private const SYSTEMS = ['iPhone' => 'iPhone', 'iPad' => 'iPad', 'Android' => 'Android', 'Windows' => 'Windows', 'CrOS' => 'Chromebook', 'Macintosh' => 'Mac', 'Linux' => 'Linux'];

    private const BROWSERS = ['Edg' => 'Edge', 'OPR/' => 'Opera', 'SamsungBrowser' => 'Samsung', 'Firefox' => 'Firefox', 'FxiOS' => 'Firefox', 'CriOS' => 'Chrome', 'Chrome' => 'Chrome', 'Safari' => 'Safari'];

    public static function name(?string $agent): string
    {
        $find = function (array $list) use ($agent): ?string {
            foreach ($list as $word => $name) {
                if (str_contains((string) $agent, $word)) {
                    return $name;
                }
            }

            return null;
        };
        $parts = array_filter([$find(self::SYSTEMS), $find(self::BROWSERS)]);

        return $parts ? 'jeu:'.implode(' · ', $parts) : 'jeu';
    }

    public static function label(string $token): string
    {
        return substr($token, 0, 4) === 'jeu:' ? substr($token, 4) : 'Appareil';
    }

    /** Une connexion d'avant n'a pas de nom : on le note quand le jeu se rouvre. */
    public static function remember(User $u, ?string $agent): void
    {
        $t = $u->currentAccessToken();
        if (($t->name ?? null) === 'jeu' && ($name = self::name($agent)) !== 'jeu') {
            $t->forceFill(['name' => $name])->save();
        }
    }
}
