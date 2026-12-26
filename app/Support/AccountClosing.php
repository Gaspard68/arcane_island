<?php

namespace App\Support;

use App\Http\Controllers\AuctionController;
use App\Http\Controllers\GroupGiftController;
use App\Http\Controllers\GuildController;
use App\Http\Controllers\MailController;
use App\Http\Controllers\MarketController;
use App\Http\Controllers\SharedHomeController;
use App\Http\Controllers\TreasureMapController;
use App\Http\Controllers\VillageController;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Supprimer un compte sans rien faire perdre aux autres : la base efface tout ce qui appartient au compte, donc on met d'abord
 * à l'abri ce qui est aussi aux autres joueurs (sa guilde, son village, sa colocation, les enchères déjà payées, les prêts, les coffres partagés).
 */
class AccountClosing
{
    public const SENDER = 'Compte supprimé';

    public static function close(User $u): void
    {
        AuctionController::settle(); // les enchères finies vont d'abord à leur gagnant
        DB::transaction(function () use ($u) {
            $id = (int) $u->id;
            GuildController::removeMember($id);
            VillageController::removeUser($id);
            MarketController::closeStandOf($id);
            SharedHomeController::removeUser($id);
            GroupGiftController::removeUser($id);
            TreasureMapController::removeUser($id);
            self::auctions($u);
            self::loans($u);
            self::chests($u);
            $u->dropAdminTokens();
            $u->tokens()->delete();
            $u->delete();
        });
    }

    /** Ses ventes en cours s'arrêtent : l'argent des meilleures offres est rendu. */
    private static function auctions(User $u): void
    {
        foreach (DB::table('auctions')->where('seller_id', $u->id)->whereNull('settled_at')->whereNotNull('bidder_id')->lockForUpdate()->get() as $a) {
            MailController::deliver((int) $a->bidder_id, null, AuctionController::SENDER, 'Le vendeur de ton enchère est parti : on te rend ton argent.', (int) $a->bid);
        }
    }

    /** L'argent des prêts qui attendait l'autre joueur lui arrive par courrier. */
    private static function loans(User $u): void
    {
        foreach (DB::table('loans')->where('borrower_id', $u->id)->where('lender_pending', '>', 0)->lockForUpdate()->get() as $l) {
            MailController::deliver((int) $l->lender_id, null, self::SENDER, "{$u->pseudo} t'avait rendu cet argent (prêt).", (int) $l->lender_pending);
        }
        foreach (DB::table('loans')->where('lender_id', $u->id)->whereIn('status', ['active', 'done'])->where('borrower_claimed', false)->lockForUpdate()->get() as $l) {
            MailController::deliver((int) $l->borrower_id, null, self::SENDER, "{$u->pseudo} t'avait prêté cet argent.", (int) $l->amount);
        }
    }

    /** Ce qui reste dans un coffre partagé va à l'ami. */
    private static function chests(User $u): void
    {
        $rows = DB::table('shared_chests')->where(fn ($q) => $q->where('a_id', $u->id)->orWhere('b_id', $u->id))->lockForUpdate()->get();
        foreach ($rows as $c) {
            $to = (int) $c->a_id === (int) $u->id ? (int) $c->b_id : (int) $c->a_id;
            $gift = [];
            foreach ((array) json_decode($c->items, true) as $it) {
                if (in_array($it['kind'], ['mount', 'pet'], true)) { // par courrier : la clé d'un animal contient son niveau
                    MailController::deliver($to, null, self::SENDER, "Reste de ton coffre partagé avec {$u->pseudo}.", 0,
                        [['kind' => $it['kind'], 'key' => $it['key'].'*'.$it['level'], 'qty' => (int) $it['qty'], 'label' => $it['label'] ?: $it['key']]]);
                } else {
                    $gift[] = ['kind' => $it['kind'], 'key' => $it['key'], 'level' => (int) $it['level'], 'qty' => (int) $it['qty']];
                }
            }
            if ($gift) {
                DB::table('admin_gifts')->insert(['user_id' => $to, 'gold' => 0, 'power' => 0, 'items' => json_encode($gift), 'take' => false, 'from_pseudo' => self::SENDER,
                    'note' => "Reste de ton coffre partagé avec {$u->pseudo}", 'created_at' => now(), 'updated_at' => now()]);
            }
        }
    }
}
