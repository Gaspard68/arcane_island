<?php

namespace App\Support;

use App\Models\GameSave;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Garde-fou de la sauvegarde : le jeu envoie toute sa partie, mais le serveur ne le croit plus sur parole
 * pour ce qui a de la valeur (argent, force, niveau).
 *
 * Chaque joueur a, pour chacun de ces champs, un « budget de gain » :
 * - il se remplit avec le temps réel (une partie fixe par minute + un pourcentage de ce qu'il a déjà),
 *   jusqu'à un plafond (config game.guard.burst_min minutes de jeu) ;
 * - ce que le serveur donne lui-même (ventes du marché, cadeaux des admins, récompenses, courrier…)
 *   s'y ajoute sans plafond ({@see credit()}).
 * Une sauvegarde qui gagne plus que son budget est corrigée (le gain en trop est retiré) et notée dans save_flags.
 * Une baisse (dépense, mort…) est toujours acceptée.
 */
final class SaveGuard
{
    public const FIELDS = ['gold', 'power', 'level'];

    /** Valeurs d'une partie neuve (defaultSave() du jeu). */
    private const START = ['gold' => 50.0, 'power' => 0.0, 'level' => 1.0];

    public static function enabled(): bool
    {
        return (bool) config('services.game.guard.enabled', true);
    }

    /** Ce que la partie enregistrée contient pour ces champs. */
    public static function values(mixed $save): array
    {
        $out = [];
        foreach (self::FIELDS as $f) {
            $v = is_object($save) ? ($save->{$f} ?? null) : (is_array($save) ? ($save[$f] ?? null) : null);
            $out[$f] = is_numeric($v) && is_finite((float) $v) ? (float) $v : self::START[$f];
        }

        return $out;
    }

    /** Gain par minute autorisé pour un champ, selon ce que le joueur a déjà. */
    private static function rate(string $f, float $base): float
    {
        $c = config('services.game.guard.'.$f, []);

        return max(0.0, (float) ($c['per_min'] ?? 0) + (float) ($c['pct_per_min'] ?? 0) / 100 * max(0.0, $base));
    }

    /** État du garde-fou (budgets et crédits), rempli avec le temps écoulé depuis la dernière fois. */
    private static function state(?string $raw, array $base, int $nowMs): array
    {
        $st = $raw ? json_decode($raw, true) : null;
        $burst = (float) config('services.game.guard.burst_min', 30);
        if (! is_array($st) || ! isset($st['t'])) {
            // première fois : budget plein
            $st = ['t' => $nowMs, 'b' => [], 'c' => []];
            foreach (self::FIELDS as $f) {
                $st['b'][$f] = self::rate($f, $base[$f]) * $burst;
            }
        }
        $dtMin = max(0, $nowMs - (int) $st['t']) / 60_000;
        foreach (self::FIELDS as $f) {
            $r = self::rate($f, $base[$f]);
            $st['b'][$f] = min($r * $burst, (float) ($st['b'][$f] ?? 0) + $r * $dtMin);
            $st['c'][$f] = (float) ($st['c'][$f] ?? 0);
        }
        $st['t'] = $nowMs;

        return $st;
    }

    /**
     * Vérifie une sauvegarde envoyée par le jeu (objet JSON décodé, modifié sur place si besoin).
     * À appeler dans une transaction, la ligne game_saves verrouillée.
     *
     * @return array{0: string|null, 1: list<array{field: string, before: float, sent: float, kept: float}>} [nouvel état du garde-fou, corrections]
     */
    public static function check(int $userId, ?GameSave $current, object $incoming): array
    {
        if (! self::enabled()) {
            return [$current?->guard, []];
        }
        $now = (int) floor(microtime(true) * 1000);
        $before = self::values($current ? json_decode((string) $current->data) : null);
        $sent = self::values($incoming);
        $st = self::state($current?->guard, $before, $now);
        if (! $current) {
            // partie importée à l'inscription (invité qui crée son compte, ancien compte de l'appareil) : plafond à part
            foreach (self::FIELDS as $f) {
                $st['b'][$f] = max($st['b'][$f], (float) config('services.game.guard.new_account.'.$f, 0));
            }
        }
        $flags = [];
        foreach (self::FIELDS as $f) {
            $raw = $incoming->{$f} ?? null;
            if (! is_numeric($raw) || ! is_finite((float) $raw) || (float) $raw < 0) {
                // valeur absurde (texte, infini, négatif) : on garde celle du serveur
                if (property_exists($incoming, $f)) {
                    $incoming->{$f} = self::num($f, $before[$f]);
                    $flags[] = ['field' => $f, 'before' => $before[$f], 'sent' => is_numeric($raw) && is_finite((float) $raw) ? (float) $raw : -1.0, 'kept' => $before[$f]];
                }

                continue;
            }
            $gain = $sent[$f] - $before[$f];
            if ($gain <= 0) {
                continue;
            }
            $useC = min($gain, $st['c'][$f]);
            $st['c'][$f] -= $useC;
            $rest = $gain - $useC;
            $useB = min($rest, $st['b'][$f]);
            $st['b'][$f] -= $useB;
            if ($rest - $useB > 1e-6) {
                $kept = $before[$f] + $useC + $useB;
                $kept = $f === 'level' ? floor($kept) : ($f === 'gold' ? floor($kept * 100) / 100 : floor($kept));
                $incoming->{$f} = self::num($f, $kept);
                $flags[] = ['field' => $f, 'before' => $before[$f], 'sent' => $sent[$f], 'kept' => $kept];
            }
        }
        if ($flags) {
            $at = now();
            DB::table('save_flags')->insert(array_map(fn ($x) => $x + ['user_id' => $userId, 'created_at' => $at, 'updated_at' => $at], $flags));
            Log::warning('Sauvegarde corrigée : gain impossible', ['user_id' => $userId, 'flags' => $flags]);
        }

        return [json_encode($st), $flags];
    }

    /**
     * Le serveur donne lui-même quelque chose au joueur (son jeu l'ajoute à sa partie) : le gain est autorisé en plus du budget.
     */
    public static function credit(int $userId, float $gold = 0, float $power = 0, float $levels = 0): void
    {
        if ($gold <= 0 && $power <= 0 && $levels <= 0) {
            return;
        }
        DB::transaction(function () use ($userId, $gold, $power, $levels) {
            $row = GameSave::where('user_id', $userId)->lockForUpdate()->first();
            if (! $row) {
                return; // pas encore de partie : sa première sauvegarde a de toute façon le plafond d'une partie neuve
            }
            $st = self::state($row->guard, self::values(json_decode((string) $row->data)), (int) floor(microtime(true) * 1000));
            $st['c']['gold'] += max(0, $gold);
            $st['c']['power'] += max(0, $power);
            $st['c']['level'] += max(0, $levels);
            $row->forceFill(['guard' => json_encode($st)])->save();
        });
    }

    /** Un nombre comme le jeu l'écrit (entier si possible). */
    private static function num(string $f, float $v): int|float
    {
        return floor($v) === $v && abs($v) < 9e15 ? (int) $v : $v;
    }
}
