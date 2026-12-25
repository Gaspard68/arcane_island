<?php

namespace App\Support;

use Closure;

/** Les règles d'un nouveau mot de passe. Les comptes déjà créés gardent le leur (le jeu leur conseille d'en changer). */
class Passwords
{
    public const MIN = 6;

    /** Les premiers que tout le monde essaie. */
    private const EASY = ['123456', '1234567', '12345678', '123456789', '1234567890', '654321', '123123', '123321', '112233', 'azerty', 'azertyuiop', 'qwerty', 'qwertyuiop', 'motdepasse', 'password', 'abcdef', 'abc123', 'azerty123', 'arcane', 'arcaneisland', 'soleil', 'doudou', 'loulou', 'iloveyou'];

    public static function rules(int $min = self::MIN): array
    {
        return ['required', 'string', 'min:'.$min, 'max:100', function (string $attribute, mixed $value, Closure $fail) use ($min) {
            if ($min === self::MIN && is_string($value) && self::easy($value)) {
                $fail('Ce mot de passe est trop facile à deviner : choisis-en un autre.');
            }
        }];
    }

    /** Trop facile : tout le monde l'essaie, une seule lettre répétée, ou le pseudo lui-même. */
    public static function easy(string $password, ?string $pseudo = null): bool
    {
        $p = mb_strtolower(trim($password));

        return in_array($p, self::EASY, true) || count(array_unique(mb_str_split($p))) < 2 || ($pseudo !== null && $p === mb_strtolower($pseudo));
    }

    /** Un compte d'avant dont le mot de passe ne serait plus accepté. */
    public static function weak(string $password, string $pseudo): bool
    {
        return mb_strlen($password) < self::MIN || self::easy($password, $pseudo);
    }
}
