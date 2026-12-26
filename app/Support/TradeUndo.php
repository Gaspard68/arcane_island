<?php

namespace App\Support;

use App\Http\Controllers\ServerController;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/** Annuler un échange : chacun rend ce qu'il a reçu, s'il l'a encore, et retrouve ce qu'il avait donné. */
class TradeUndo
{
    /** À appeler dans une transaction, avec un échange verrouillé. */
    public static function run(object $t, string $from): void
    {
        abort_unless($t->status === 'done', 404, 'Cet échange n’existe pas ou a déjà été annulé.');
        if (! $t->a_applied || ! $t->b_applied) {
            abort(409, 'Un des deux joueurs n’a pas encore reçu ses objets : réessaie quand il aura joué.');
        }
        $offer = fn (string $k) => (json_decode((string) $t->{$k.'_offer'}, true) ?: []) + ['gold' => 0, 'power' => 0, 'items' => []];
        foreach (['a' => 'b', 'b' => 'a'] as $k => $other) {
            $got = $offer($other);
            Wallet::take((int) $t->{$k.'_id'}, $got['gold'], $got['power'], $got['items'], true, 'Impossible : un des deux joueurs n’a plus tout ce qu’il a reçu.');
            $gave = $offer($k);
            if ($gave['gold'] || $gave['power'] || $gave['items']) {
                DB::table('admin_gifts')->insert(['user_id' => $t->{$k.'_id'}, 'gold' => $gave['gold'], 'power' => $gave['power'], 'items' => $gave['items'] ? json_encode($gave['items']) : null, 'take' => false, 'from_pseudo' => $from, 'note' => 'Échange annulé', 'created_at' => now(), 'updated_at' => now()]);
            }
        }
        DB::table('mp_trades')->where('id', $t->id)->update(['status' => 'undone', 'updated_at' => now()]);
    }

    /** Dit aux deux jeux de reprendre la partie du serveur. */
    public static function tell(object $t, User $by, string $text): void
    {
        foreach ([$t->a_id, $t->b_id] as $uid) {
            ServerController::order((int) $t->session_id, (int) $uid, $by, ['k' => 'resync', 'text' => $text]);
        }
    }
}
