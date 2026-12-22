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

    /** 2.197 : actions où un admin peut interdire des objets précis => verbe pour le message. */
    public const ITEM_ACTIONS = ['vendre' => 'vendre', 'acheter' => 'acheter', 'donner' => 'donner', 'miser' => 'miser', 'echanger' => 'échanger'];

    /** Clé d'objet sans la variante dorée ni le détail après « * » (ex. fish:saumon*3 → fish:saumon). */
    public static function itemId(string $kind, string $key): string
    {
        // un animal : même ordre que SaveItems::mountKey (doré, nocturne, ombre, pouvoirs, apparence)
        $variant = $kind === 'mount' ? '/(_dore)?(_nuit)?(_ombre)?(_pw[d0-3]{4})?(_lk[0-9a-z]{3,35})?$/' : '/(_dore)?(_nuit)?$/';

        return $kind.':'.preg_replace($variant, '', explode('*', $key)[0]);
    }

    /** @return array<string, list<string>> */
    public static function blockedItems(User $u): array
    {
        $out = [];
        foreach ((array) ($u->blocked_items ?? []) as $act => $list) {
            if (isset(self::ITEM_ACTIONS[$act]) && is_array($list) && $list) {
                $out[$act] = array_values(array_unique(array_filter($list, 'is_string')));
            }
        }

        return $out;
    }

    /**
     * null si tous ces objets sont permis pour cette action, sinon la réponse 403.
     *
     * @param  iterable<array{kind?: mixed, key?: mixed, label?: mixed}>  $items
     */
    public static function denyItems(?User $u, string $act, iterable $items): ?JsonResponse
    {
        $list = $u ? (self::blockedItems($u)[$act] ?? []) : [];
        if (! $list) {
            return null;
        }
        foreach ($items as $it) {
            $kind = (string) ($it['kind'] ?? '');
            $key = (string) ($it['key'] ?? '');
            if (in_array($kind.':*', $list, true) || in_array(self::itemId($kind, $key), $list, true)) {
                $label = trim((string) ($it['label'] ?? '')) ?: $key;

                return response()->json(['message' => '🔒 Un admin t’a interdit de '.self::ITEM_ACTIONS[$act].' cet objet : '.$label.'.', 'blocked' => $act, 'item' => $kind.':'.$key], 403);
            }
        }

        return null;
    }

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
