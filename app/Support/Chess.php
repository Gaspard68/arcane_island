<?php

namespace App\Support;

/**
 * Les règles des échecs, côté serveur : les mêmes que dans le jeu (z150-plateau.js), pour refuser un coup impossible
 * et décider soi-même du mat ou de l'égalité. P pion, T tour, C cavalier, F fou, D dame, R roi ; majuscule = blancs.
 */
class Chess
{
    private const START = 'TCFDRFCTPPPPPPPP................................pppppppptcfdrfct';

    private const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

    private const LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    private const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];

    private const ROOKS = [0 => 'Q', 7 => 'K', 56 => 'q', 63 => 'k', 4 => 'KQ', 60 => 'kq'];

    private string $b = self::START;

    private bool $white = true;

    private string $castle = 'KQkq';

    private int $ep = -1;

    private int $half = 0;

    /** @param list<string> $moves les coups déjà joués, comme « e2e4 » ou « e7e8d » */
    public static function replay(array $moves): self
    {
        $g = new self;
        foreach ($moves as $m) {
            $g = $g->after($m);
        }

        return $g;
    }

    public function legal(string $move): bool
    {
        return in_array($move, $this->moves(), true);
    }

    /** « mat » : le joueur au trait a perdu ; « pat » : égalité (plus de coup possible, ou 50 coups chacun sans prise ni pion) ; null : ça continue. */
    public function over(): ?string
    {
        if (! $this->moves()) {
            return $this->attacked($this->king($this->white), ! $this->white) ? 'mat' : 'pat';
        }

        return $this->half >= 100 ? 'pat' : null;
    }

    public function after(string $move): self
    {
        [$f, $t] = [self::square($move[0].$move[1]), self::square($move[2].$move[3])];
        $n = clone $this;
        $piece = $this->b[$f];
        $kind = strtoupper($piece);
        $n->white = ! $this->white;
        $n->ep = $kind === 'P' && abs($t - $f) === 16 ? intdiv($t + $f, 2) : -1;
        $n->half = $this->b[$t] !== '.' || $kind === 'P' ? 0 : $this->half + 1;
        if ($kind === 'P' && $t === $this->ep) {
            $n->b[$t + ($this->white ? -8 : 8)] = '.';
        }
        $n->b[$f] = '.';
        $n->b[$t] = isset($move[4]) ? ($this->white ? strtoupper($move[4]) : $move[4]) : $piece;
        if ($kind === 'R' && abs($t - $f) === 2) {
            $rook = $t > $f ? $f + 3 : $f - 4;
            $n->b[intdiv($t + $f, 2)] = $n->b[$rook];
            $n->b[$rook] = '.';
        }
        $n->castle = str_replace(str_split((self::ROOKS[$f] ?? '').(self::ROOKS[$t] ?? '').'-'), '', $this->castle);

        return $n;
    }

    /** @return list<string> tous les coups permis du joueur au trait */
    private function moves(): array
    {
        $out = [];
        for ($f = 0; $f < 64; $f++) {
            if ($this->owner($f) !== $this->white) {
                continue;
            }
            foreach (strtoupper($this->b[$f]) === 'P' ? $this->pawn($f) : $this->piece($f) as $t) {
                $move = self::name($f).self::name($t);
                $promo = strtoupper($this->b[$f]) === 'P' && in_array($t >> 3, [0, 7], true);
                $n = $this->after($move);
                if (! $n->attacked($n->king($this->white), ! $this->white)) {
                    array_push($out, ...($promo ? [$move.'d', $move.'t', $move.'f', $move.'c'] : [$move]));
                }
            }
        }

        return $out;
    }

    /** @return list<int> */
    private function pawn(int $f): array
    {
        $dir = $this->white ? 8 : -8;
        $out = [];
        if ($this->b[$f + $dir] === '.') {
            $out[] = $f + $dir;
            if ($f >> 3 === ($this->white ? 1 : 6) && $this->b[$f + 2 * $dir] === '.') {
                $out[] = $f + 2 * $dir;
            }
        }
        foreach ([-1, 1] as $side) {
            $t = self::step($f + $dir, $side, 0);
            if ($t !== null && ($this->owner($t) === ! $this->white || $t === $this->ep)) {
                $out[] = $t;
            }
        }

        return $out;
    }

    /** @return list<int> */
    private function piece(int $f): array
    {
        $kind = strtoupper($this->b[$f]);
        $dirs = match ($kind) {
            'C' => self::KNIGHT,
            'F' => self::DIAG,
            'T' => self::LINE,
            default => [...self::DIAG, ...self::LINE],
        };
        $out = [];
        foreach ($dirs as [$dx, $dy]) {
            for ($t = self::step($f, $dx, $dy); $t !== null && $this->owner($t) !== $this->white; $t = self::step($t, $dx, $dy)) {
                $out[] = $t;
                if ($this->b[$t] !== '.' || $kind === 'C' || $kind === 'R') {
                    break;
                }
            }
        }

        return $kind === 'R' ? [...$out, ...$this->castling($f)] : $out;
    }

    /** @return list<int> le roque, petit et grand : cases libres, et le roi ne part pas et ne passe pas sur une case attaquée */
    private function castling(int $f): array
    {
        $out = [];
        foreach (['K' => [1, 2], 'Q' => [-1, -2, -3]] as $side => $free) {
            $right = $this->white ? $side : strtolower($side);
            if (str_contains($this->castle, $right) && ! array_filter($free, fn (int $i) => $this->b[$f + $i] !== '.')
                && ! $this->attacked($f, ! $this->white) && ! $this->attacked($f + $free[0], ! $this->white)) {
                $out[] = $f + $free[1];
            }
        }

        return $out;
    }

    private function attacked(int $sq, bool $byWhite): bool
    {
        $is = fn (?int $t, string $kinds): bool => $t !== null && $this->owner($t) === $byWhite && str_contains($kinds, strtoupper($this->b[$t]));
        foreach ([-1, 1] as $dx) {
            if ($is(self::step($sq, $dx, $byWhite ? -1 : 1), 'P')) {
                return true;
            }
        }
        foreach (self::KNIGHT as [$dx, $dy]) {
            if ($is(self::step($sq, $dx, $dy), 'C')) {
                return true;
            }
        }
        foreach (['FD' => self::DIAG, 'TD' => self::LINE] as $kinds => $dirs) {
            foreach ($dirs as [$dx, $dy]) {
                $t = self::step($sq, $dx, $dy);
                if ($is($t, 'R')) {
                    return true;
                }
                while ($t !== null && $this->b[$t] === '.') {
                    $t = self::step($t, $dx, $dy);
                }
                if ($is($t, $kinds)) {
                    return true;
                }
            }
        }

        return false;
    }

    private function king(bool $white): int
    {
        return (int) strpos($this->b, $white ? 'R' : 'r');
    }

    /** true : blancs, false : noirs, null : case vide */
    private function owner(int $sq): ?bool
    {
        return $this->b[$sq] === '.' ? null : ctype_upper($this->b[$sq]);
    }

    private static function step(int $sq, int $dx, int $dy): ?int
    {
        [$x, $y] = [($sq & 7) + $dx, ($sq >> 3) + $dy];

        return $x < 0 || $x > 7 || $y < 0 || $y > 7 ? null : $y * 8 + $x;
    }

    private static function square(string $name): int
    {
        return (ord($name[0]) - 97) + ((int) $name[1] - 1) * 8;
    }

    private static function name(int $sq): string
    {
        return chr(97 + ($sq & 7)).(($sq >> 3) + 1);
    }
}
