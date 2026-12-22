<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Str;

/** Les pseudos qui donnent des pouvoirs (Gaspard et les admins d'office) : personne d'autre ne peut les prendre, ni un pseudo qui leur ressemble. */
class Pseudos
{
    /** « Gаspard » (lettre russe), « gaspard », « Gaspard_ » : tous donnent « gaspard ». */
    private static function plain(string $pseudo): string
    {
        return preg_replace('/[^a-z0-9]+/', '', strtolower(Str::ascii($pseudo)));
    }

    /** @return list<string> */
    private static function list(): array
    {
        return array_values(array_unique([config('services.game.owner'), ...config('services.game.admins', [])]));
    }

    public static function reserved(string $pseudo): bool
    {
        return in_array(self::plain($pseudo), array_map(self::plain(...), self::list()), true);
    }

    /** Le compte a ses pouvoirs grâce à son pseudo : il ne peut ni en changer, ni être libéré. */
    public static function fixed(User $u): bool
    {
        return in_array($u->pseudo, self::list(), true);
    }

    /** À l'inscription : réservé dès que Gaspard a son compte (avant, c'est la mise en place du jeu). */
    public static function closed(string $pseudo): bool
    {
        return self::reserved($pseudo) && User::where('pseudo', config('services.game.owner'))->exists();
    }
}
