<?php

namespace App\Support;

use App\Models\GameSave;
use Illuminate\Support\Facades\DB;

/**
 * Le porte-monnaie d'un joueur, vu par le serveur : l'argent et la force de sa dernière sauvegarde.
 *
 * Tout ce qui fait passer de l'argent ou de la force d'un joueur à un autre (marché, stands, enchères, courrier,
 * banque de guilde, échanges, mises de l'arène) doit d'abord le retirer ici ({@see spend()}) : sinon un joueur
 * pourrait « payer » avec de l'argent qu'il n'a pas, et l'autre le recevrait pour de vrai.
 * Ce que le joueur reçoit du serveur passe par {@see credit()} (le garde-fou de la sauvegarde l'accepte alors).
 */
final class Wallet
{
    public const SHORT = 'Pas assez d’argent ou de force (selon ta dernière sauvegarde). Si tu viens d’en gagner, attends quelques secondes et réessaie.';

    /** Argent et force de la dernière sauvegarde. */
    public static function balance(int $userId): array
    {
        $v = SaveGuard::values(json_decode((string) GameSave::where('user_id', $userId)->value('data')));

        return ['gold' => $v['gold'], 'power' => $v['power']];
    }

    /**
     * Retire argent et/ou force de la sauvegarde du joueur, s'il les a. Renvoie false sinon (rien n'est retiré).
     * Le jeu retire la même chose de sa partie de son côté : les deux restent d'accord.
     */
    public static function spend(int $userId, float $gold, float $power = 0): bool
    {
        $gold = max(0.0, $gold);
        $power = max(0.0, $power);
        if ($gold <= 0 && $power <= 0) {
            return true;
        }

        return DB::transaction(function () use ($userId, $gold, $power) {
            $row = GameSave::where('user_id', $userId)->lockForUpdate()->first();
            $save = $row ? json_decode((string) $row->data) : null;
            if (! is_object($save)) {
                return false;
            }
            $have = SaveGuard::values($save);
            if ($gold > $have['gold'] + 1e-6 || $power > $have['power'] + 1e-6) {
                return false;
            }
            if ($gold > 0) {
                $g = round($have['gold'] - $gold, 2);
                $save->gold = floor($g) === $g && abs($g) < 9e15 ? (int) $g : $g;
            }
            if ($power > 0) {
                $p = $have['power'] - $power;
                $save->power = floor($p) === $p && abs($p) < 9e15 ? (int) $p : $p;
            }
            $row->forceFill(['data' => json_encode($save, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION)])->save();

            return true;
        });
    }

    /**
     * Combien la dernière sauvegarde contient de cet objet (mêmes règles que mkHave() dans le jeu).
     * Sert à refuser de vendre un objet que le joueur n'a jamais eu.
     */
    public static function itemCount(int $userId, string $kind, string $key, int $level = 1): int
    {
        $s = json_decode((string) GameSave::where('user_id', $userId)->value('data'), true);
        if (! is_array($s)) {
            return 0;
        }
        $n = match ($kind) {
            'weapon' => in_array($key, (array) ($s['weapons'] ?? []), true) ? ($s['wstock'][$key][(string) $level] ?? $s['wstock'][$key][$level] ?? 0) : 0,
            'ore' => $s['ores'][$key] ?? 0,
            'res' => $s['res'][$key] ?? 0,
            'potion' => $s['inv']['potion'] ?? 0,
            'mount' => collect((array) ($s['boxes'] ?? []))->flatten(1)->filter(fn ($m) => is_array($m) && ($m['type'] ?? null) === $key)->count(),
            default => 0,
        };

        return is_numeric($n) ? max(0, (int) $n) : 0;
    }

    /** Le serveur donne de l'argent / de la force / des niveaux : le jeu les ajoute, la sauvegarde suivante est acceptée. */
    public static function credit(int $userId, float $gold = 0, float $power = 0, float $levels = 0): void
    {
        SaveGuard::credit($userId, $gold, $power, $levels);
    }
}
