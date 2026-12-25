<?php

namespace App\Support;

use App\Models\User;

/**
 * Liste 6 : dans les fenêtres des admins et des rois, une partie du pseudo suffit.
 * D'abord le pseudo exact (majuscules comprises, puis sans), puis le seul pseudo qui commence par le texte,
 * puis le seul qui le contient. S'il y en a plusieurs, le message les cite pour choisir.
 */
class FindPlayer
{
    public static function admin(string $pseudo): User
    {
        $q = trim($pseudo);
        $u = User::where('pseudo', $q)->first() ?? User::whereRaw('LOWER(pseudo) = ?', [mb_strtolower($q)])->first();
        if ($u) {
            return $u;
        }
        abort_if(mb_strlen($q) < 2, 404, 'Aucun joueur avec le pseudo « '.$q.' ».');
        $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], mb_strtolower($q)).'%';
        $all = User::whereRaw("LOWER(pseudo) LIKE ? ESCAPE '\\'", [$like])->orderBy('pseudo')->limit(30)->get();
        $starts = $all->filter(fn (User $x) => str_starts_with(mb_strtolower($x->pseudo), mb_strtolower($q)))->values();
        if ($starts->count() === 1) {
            return $starts->first();
        }
        if ($all->count() === 1) {
            return $all->first();
        }
        abort_if($all->isEmpty(), 404, 'Aucun joueur avec le pseudo « '.$q.' ».');
        $names = ($starts->count() > 1 ? $starts : $all)->take(8)->pluck('pseudo')->implode(', ');
        abort(404, 'Plusieurs joueurs correspondent à « '.$q.' » : '.$names.'. Écris un peu plus du pseudo.');
    }
}
