<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Http\JsonResponse;

/** Ce qu'un joueur a le droit de faire avec les autres joueurs (un admin peut le lui retirer depuis la fiche Infos). */
class Perms
{
    /** clé => [nom, message quand c'est interdit] */
    public const LIST = [
        'vendre' => ['Vendre (marché, stand, enchères)', 'vendre'],
        'acheter' => ['Acheter (marché, stand, enchères)', 'acheter'],
        'donner' => ['Donner (argent et objets par courrier, banque de guilde)', 'donner de l’argent ou des objets'],
        'miser' => ['Miser dans les combats d’arène', 'miser dans les combats'],
        'echanger' => ['Échanger avec un joueur', 'échanger avec les autres joueurs'],
        'tchat' => ['Écrire dans le tchat', 'écrire dans le tchat'],
    ];

    /** @return list<string> */
    public static function blocked(User $u): array
    {
        return array_values(array_intersect(array_keys(self::LIST), $u->blocked ?? []));
    }

    /** null si c'est permis, sinon la réponse 403 à renvoyer. */
    public static function deny(?User $u, string $key): ?JsonResponse
    {
        if (! $u || ! in_array($key, self::blocked($u), true)) {
            return null;
        }

        return response()->json(['message' => '🔒 Un admin t’a retiré le droit de '.self::LIST[$key][1].'.', 'blocked' => $key], 403);
    }
}
