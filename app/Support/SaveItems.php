<?php

namespace App\Support;

use stdClass;

/**
 * Retire des objets d'une partie enregistrée, comme le fait le jeu (mkTake dans index.html, KINDS dans mods/social.js).
 * Si un type d'objet change de place dans la sauvegarde, il faut le changer ici aussi.
 */
class SaveItems
{
    /** Retire $n objets ; false (et rien n'est retiré) s'il n'y en a pas assez. */
    public static function take(stdClass $s, string $kind, string $key, int $level, int $n): bool
    {
        // courrier, enchères et stands : les animaux ont leur niveau dans la clé (« loup_dore*4 »)
        if (in_array($kind, ['mount', 'pet'], true) && str_contains($key, '*')) {
            [$key, $lv] = explode('*', $key, 2);
            $level = max(1, (int) $lv);
        }

        return match ($kind) {
            'weapon' => self::weapon($s, $key, $level, $n),
            'ore' => self::count($s, 'ores', $key, $n),
            'res' => self::count($s, 'res', $key, $n),
            'potion', 'mpotion' => self::count($s, 'inv', $kind, $n),
            'verre', 'maquette' => self::crafted($s, $kind === 'verre' ? 'v' : 'm', $key, $n),
            'choco' => self::count(self::map(self::map($s, 'k2'), 'choco'), 'b', $key, $n, true), // liste 10 : boîtes de chocolats
            'bouquet' => self::count(self::map(self::map($s, 'k2'), 'fleuriste'), 'b', $key, $n, true), // liste 11 : bouquets
            'fish' => self::count($s, 'fish', preg_replace('/_dore$/', '*', $key), $n, true),
            'egg' => self::eggs($s, $key, $n),
            'mount' => self::mounts($s, $key, $level, $n),
            'pet' => self::pets($s, $key, $level, $n),
            default => false,
        };
    }

    /** Un dictionnaire de la partie (PHP lit « [] » comme une liste : on en refait un objet). */
    private static function map(stdClass $o, string $k): stdClass
    {
        if (! (($o->$k ?? null) instanceof stdClass)) {
            $o->$k = (object) (array) ($o->$k ?? []);
        }

        return $o->$k;
    }

    private static function rows(stdClass $o, string $k): array
    {
        return array_values(array_filter((array) ($o->$k ?? []), fn ($x) => $x instanceof stdClass));
    }

    private static function count(stdClass $s, string $where, string $key, int $n, bool $drop = false): bool
    {
        $m = self::map($s, $where);
        if ((float) ($m->$key ?? 0) < $n) {
            return false;
        }
        $m->$key -= $n;
        if ($drop && $m->$key <= 0) {
            unset($m->$key);
        }

        return true;
    }

    /** Liste 9 : verres soufflés et maquettes de maison (S.k2.art241.v et .m). */
    private static function crafted(stdClass $s, string $where, string $key, int $n): bool
    {
        return self::count(self::map(self::map($s, 'k2'), 'art241'), $where, $key, $n, true);
    }

    private static function weapon(stdClass $s, string $key, int $level, int $n): bool
    {
        $list = array_values((array) ($s->weapons ?? []));
        $at = array_search($key, $list, true);
        if ($at === false) {
            return false;
        }
        $all = self::map($s, 'wstock');
        $st = self::map($all, $key);
        $left = (int) ($st->$level ?? 0) - $n;
        if ($left < 0) {
            return false;
        }
        $st->$level = $left;
        if ($left === 0) {
            unset($st->$level);
        }
        if (! array_filter((array) $st, fn ($x) => $x > 0)) {
            $held = $list[(int) ($s->slot ?? 0)] ?? null; // l'arme en main le reste
            array_splice($list, $at, 1);
            unset($all->$key, self::map($s, 'enchants')->$key);
            $s->weapons = $list;
            $s->slot = (int) array_search($held, $list, true);
        }

        return true;
    }

    private static function eggs(stdClass $s, string $key, int $n): bool
    {
        $keep = [];
        $left = $n;
        foreach (self::rows($s, 'eggs') as $e) {
            if ($left > 0 && ($e->u ?? '').(empty($e->gold) ? '' : '_dore') === $key) {
                $left--;
            } else {
                $keep[] = $e;
            }
        }
        if ($left > 0) {
            return false;
        }
        $s->eggs = $keep;

        return true;
    }

    /** La clé d'une monture, comme mountKey dans le jeu : espèce, doré, nocturne, ombre, pouvoirs, apparence (40 caractères au plus). */
    public static function mountKey(stdClass $m): string
    {
        $pw = (string) ($m->pw ?? '');
        $b = ($m->type ?? '').(empty($m->gold) ? '' : '_dore').(empty($m->nuit) ? '' : '_nuit').(empty($m->om) ? '' : '_ombre')
            .(preg_match('/^[d012][d01][d12][d0123]$/D', $pw) && $pw !== 'dddd' ? '_pw'.$pw : '');
        $look = fn (string $l) => preg_match('/^[0-9a-z][0-9a-z][0-9a-j](?:h[123])?(?:w[0-3])?(?:k[0-3])?(?:[0-9a-f][1-9a-z]){0,16}$/D', $l) && $l !== '000';
        $lk = $look((string) ($m->lk ?? '')) ? (string) $m->lk : '';
        foreach ([$lk, substr($lk, 0, 3)] as $l) {
            $k = $b.($look($l) ? '_lk'.$l : '');
            if (strlen($k) <= 40) {
                return $k;
            }
        }

        return $b;
    }

    private static function mounts(stdClass $s, string $key, int $level, int $n): bool
    {
        $levels = self::map($s, 'monturesNiv');
        $found = [];
        foreach ((array) ($s->boxes ?? []) as $b => $box) {
            foreach ((array) $box as $i => $m) {
                if ($m instanceof stdClass && self::mountKey($m) === $key && max(1, (int) ($levels->{$m->uid ?? ''}->niv ?? 1)) === $level) {
                    $found[] = [$b, $i, $m->uid ?? null];
                }
            }
        }
        if (count($found) < $n) {
            return false;
        }
        $sel = $s->selMount ?? null;
        usort($found, fn ($x, $y) => ($x[2] === $sel) <=> ($y[2] === $sel)); // de préférence un animal qu'on ne monte pas
        foreach (array_slice($found, 0, $n) as [$b, $i, $uid]) {
            unset($s->boxes[$b][$i]);
            foreach (['selle', 'armure'] as $slot) { // sa selle et son armure restent chez le joueur
                if ($gear = $levels->{$uid ?? ''}->$slot ?? '') {
                    $eq = self::map($s, 'montEquip');
                    $eq->$gear = ($eq->$gear ?? 0) + 1;
                }
            }
            unset($levels->{$uid ?? ''});
            if ($uid === $sel) {
                $s->selMount = null;
            }
        }
        $s->boxes = array_map(fn ($box) => array_values((array) $box), $s->boxes);
        $s->selMount ??= array_merge(...$s->boxes)[0]->uid ?? null;

        return true;
    }

    private static function pets(stdClass $s, string $key, int $level, int $n): bool
    {
        $pets = self::rows($s, 'pets');
        $on = (array) ($s->petsOn ?? []);
        $found = array_filter($pets, fn ($p) => (($p->u ?? null) ?: 'origine').(empty($p->gold) ? '' : '_dore') === $key && max(1, min(50, (int) ($p->lvl ?? 1))) === $level);
        if (count($found) < $n) {
            return false;
        }
        uasort($found, fn ($x, $y) => in_array($x->uid ?? null, $on, true) <=> in_array($y->uid ?? null, $on, true)); // d'abord ceux qui ne le suivent pas
        $gone = array_slice($found, 0, $n, true);
        $s->pets = array_values(array_diff_key($pets, $gone));
        $s->petsOn = array_values(array_diff($on, array_map(fn ($p) => $p->uid ?? null, $gone)));

        return true;
    }
}
