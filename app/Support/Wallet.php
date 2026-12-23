<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;

/**
 * La caisse du serveur : tout ce qu'un joueur donne, vend, mise ou paie est retiré ICI de sa partie enregistrée,
 * dans la même transaction que la vente ou l'envoi. S'il ne l'a pas, rien ne se passe.
 *
 * Chaque paiement a un numéro (game_saves.led). Le jeu le range dans sa partie (S._led) et l'envoie avec chaque sauvegarde :
 * une partie qui n'a pas le bon numéro date d'avant le paiement (autre onglet, autre appareil, vieille copie), et le serveur
 * la refuse. On ne peut donc plus garder l'objet ou l'argent en revenant en arrière.
 */
class Wallet
{
    public const HEADER = 'X-Led';

    /**
     * Fait payer le joueur qui a envoyé la requête. À appeler dans une transaction.
     *
     * @param  array<int, array<string, mixed>>  $items  kind, key, qty, et level (ou « clé*niveau » pour les animaux du courrier)
     * @return int le numéro du paiement
     */
    public static function pay(User $u, int|float $gold = 0, int|float $power = 0, array $items = []): int
    {
        $led = request()->header(self::HEADER);
        if ($led === null) {
            self::stop('Le jeu a été mis à jour : recharge la page, puis réessaie.', 426);
        }
        if ((int) $led !== (int) DB::table('game_saves')->where('user_id', $u->id)->lockForUpdate()->value('led')) {
            self::stop('Ta partie a avancé sur un autre appareil ou un autre onglet : réessaie.', 409, ['stale' => true]);
        }

        return self::take((int) $u->id, $gold, $power, $items);
    }

    /** Retire de la partie enregistrée d'un joueur. $other : c'est l'autre joueur d'un échange (le message n'est pas pour lui). */
    public static function take(int $userId, int|float $gold = 0, int|float $power = 0, array $items = [], bool $other = false, string $missing = 'L’autre joueur n’a plus tout ce qu’il propose.'): int
    {
        $no = fn (string $message) => self::stop($other ? $missing : $message);
        $row = DB::table('game_saves')->where('user_id', $userId)->lockForUpdate()->first();
        $s = $row ? json_decode($row->data) : null;
        if (! is_object($s)) {
            $no('Ta partie n’est pas encore enregistrée en ligne : réessaie dans quelques secondes.');
        }
        foreach (['gold' => [$gold, 'Tu n’as pas assez d’argent.'], 'power' => [$power, 'Tu n’as pas assez de force.']] as $k => [$n, $message]) {
            if ($n > 0) {
                $has = is_numeric($s->$k ?? null) && is_finite((float) $s->$k) ? $s->$k + 0 : 0;
                if ($has < $n) {
                    $no($message);
                }
                $s->$k = $k === 'gold' ? round($has - $n, 2) : $has - $n;
            }
        }
        foreach ($items as $it) {
            if (! SaveItems::take($s, (string) $it['kind'], (string) $it['key'], (int) ($it['level'] ?? 1), (int) $it['qty'])) {
                $no('Tu n’as plus cet objet en assez grand nombre.');
            }
        }
        $led = (int) $row->led + 1;
        $s->_led = $led;
        $json = json_encode($s, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
        if ($json === false) { // un nombre infini dans la partie : on ne l'écrase jamais avec du vide
            $no('Ta partie contient un nombre impossible : ce paiement est annulé.');
        }
        DB::table('game_saves')->where('id', $row->id)->update(['data' => $json, 'led' => $led, 'updated_at' => now()]);

        return $led;
    }

    /** Arrête tout : la transaction en cours est annulée et le joueur reçoit le message. */
    private static function stop(string $message, int $status = 409, array $more = []): never
    {
        throw new HttpResponseException(response()->json(['message' => $message, 'unpaid' => true] + $more, $status));
    }
}
