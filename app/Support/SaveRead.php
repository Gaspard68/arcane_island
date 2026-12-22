<?php

namespace App\Support;

/**
 * Lire un nombre ou un texte dans une partie enregistrée. La partie vient du jeu du joueur, donc on ne peut pas s'y fier :
 * un nombre infini (« 1e999 ») ou une liste à la place d'un texte ferait planter les classements et les tableaux de tout le monde.
 */
class SaveRead
{
    public const MAX = 1e30;

    /** Un nombre normal, entre 0 et MAX ; 0 si ce n'en est pas un. */
    public static function num(mixed $v): float
    {
        $n = is_numeric($v) ? (float) $v : 0.0;

        return is_finite($n) ? max(0.0, min(self::MAX, $n)) : 0.0;
    }

    /** Un texte court ; vide si ce n'en est pas un. */
    public static function text(mixed $v, int $max = 60): string
    {
        return is_string($v) || is_int($v) ? mb_substr((string) $v, 0, $max) : '';
    }
}
