<?php

namespace App\Http\Controllers;

use App\Support\Perms;
use App\Support\Wallet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Hôtel des ventes : un joueur met un objet aux enchères (1 h, 6 h ou 24 h), les autres enchérissent
 * (au moins 5 % de plus que l'offre actuelle). Celui qui est dépassé est remboursé par courrier.
 * À la fin, le gagnant reçoit l'objet par courrier et le vendeur l'argent ; sans offre, l'objet revient au vendeur.
 * Les enchères terminées sont réglées par le planificateur, chaque minute (App\Support\GameEvents::auctions).
 */
class AuctionController extends Controller
{
    public const HOURS = [1, 6, 24];

    public const MAX_ACTIVE = 10;

    public const SENDER = 'Hôtel des ventes';

    /** Offre minimale pour une enchère : le prix de départ, puis l'offre actuelle + 5 %. */
    public static function minBid(object $a): int
    {
        return $a->bid > 0 ? (int) max($a->bid + 1, ceil($a->bid * 1.05)) : (int) $a->start_price;
    }

    /** Règle toutes les enchères terminées (chacune une seule fois). */
    public static function settle(): void
    {
        $ended = DB::table('auctions')->whereNull('settled_at')->where('ends_at', '<=', now())->limit(100)->get();
        foreach ($ended as $a) {
            DB::transaction(function () use ($a) {
                // une seule requête la règle (si une autre l'a déjà fait, il n'y a plus rien à faire)
                $mine = DB::table('auctions')->where('id', $a->id)->whereNull('settled_at')->update(['settled_at' => now()]);
                $item = ['kind' => $a->kind, 'key' => $a->key, 'qty' => (int) $a->qty, 'label' => $a->label];
                if ($mine && $a->bidder_id) {
                    MailController::deliver((int) $a->bidder_id, null, self::SENDER, "Bravo, tu as gagné l'enchère de {$a->seller_pseudo} !", 0, [$item]);
                    MailController::deliver((int) $a->seller_id, null, self::SENDER, "Ta vente de {$a->label} ×{$a->qty} est finie : {$a->bidder_pseudo} l'a achetée.", (int) $a->bid);
                } elseif ($mine) {
                    MailController::deliver((int) $a->seller_id, null, self::SENDER, "Personne n'a enchéri sur {$a->label} ×{$a->qty} : on te le rend.", 0, [$item]);
                }
            });
        }
    }

    private static function toGame(object $a, int $me): array
    {
        return ['id' => (int) $a->id, 'seller' => $a->seller_pseudo, 'mine' => (int) $a->seller_id === $me, 'kind' => $a->kind, 'key' => $a->key, 'qty' => (int) $a->qty,
            'label' => $a->label, 'start' => (int) $a->start_price, 'bid' => (int) $a->bid, 'bidder' => $a->bidder_pseudo, 'leading' => (int) $a->bidder_id === $me,
            'bids' => (int) $a->bids, 'min' => self::minBid($a), 'ends_at' => strtotime($a->ends_at) * 1000, 'done' => $a->settled_at !== null || strtotime($a->ends_at) <= now()->getTimestamp()]; // finie, même si pas encore réglée
    }

    public function index(Request $request): JsonResponse
    {
        $me = (int) $request->user()->id;
        $q = trim((string) $request->query('q', ''));
        $list = DB::table('auctions')->whereNull('settled_at')->where('ends_at', '>', now())
            ->when($q !== '', fn ($x) => $x->where(fn ($y) => $y->where('label', 'like', '%'.$q.'%')->orWhere('key', 'like', '%'.$q.'%')->orWhere('seller_pseudo', 'like', '%'.$q.'%')))
            ->orderBy('ends_at')->limit(60)->get();
        $mine = DB::table('auctions')->where('seller_id', $me)->orderByDesc('id')->limit(20)->get();
        $bidIds = DB::table('auction_bids')->where('user_id', $me)->distinct()->pluck('auction_id');
        $bids = DB::table('auctions')->whereIn('id', $bidIds)->orderByDesc('id')->limit(20)->get();

        return response()->json([
            'auctions' => $list->map(fn ($a) => self::toGame($a, $me))->values(),
            'mine' => $mine->map(fn ($a) => self::toGame($a, $me))->values(),
            'bids' => $bids->map(fn ($a) => self::toGame($a, $me))->values(),
            'now' => MultiplayerController::nowMs(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        if ($stop = Perms::deny($request->user(), 'vendre')) {
            return $stop;
        }
        $data = $request->validate([
            'price' => ['required', 'integer', 'min:1', 'max:'.MailController::MAX_GOLD],
            'hours' => ['required', 'integer', 'in:'.implode(',', self::HOURS)],
        ] + MailController::itemRules(''));
        $me = $request->user();
        if ($stop = Perms::denyItems($me, 'vendre', [$data])) {
            return $stop;
        }
        if (DB::table('auctions')->where('seller_id', $me->id)->whereNull('settled_at')->where('ends_at', '>', now())->count() >= self::MAX_ACTIVE) {
            return response()->json(['message' => 'Tu as déjà '.self::MAX_ACTIVE.' objets aux enchères'], 409);
        }
        $it = MailController::cleanItem($data);
        [$id, $led] = DB::transaction(fn () => [DB::table('auctions')->insertGetId([
            'seller_id' => $me->id, 'seller_pseudo' => $me->pseudo, 'kind' => $it['kind'], 'key' => $it['key'], 'qty' => $it['qty'], 'label' => $it['label'],
            'start_price' => $data['price'], 'ends_at' => now()->addHours($data['hours']), 'created_at' => now(), 'updated_at' => now(),
        ]), Wallet::pay($me, items: [$it])]);

        return response()->json(['ok' => true, 'id' => $id, 'led' => $led] + $this->index($request)->getData(true), 201);
    }

    public function bid(Request $request, int $id): JsonResponse
    {
        if ($stop = Perms::deny($request->user(), 'acheter')) {
            return $stop;
        }
        $data = $request->validate(['amount' => ['required', 'integer', 'min:1', 'max:'.MailController::MAX_GOLD]]);
        $me = $request->user();
        $seen = DB::table('auctions')->where('id', $id)->first();
        if ($seen && ($stop = Perms::denyItems($me, 'acheter', [(array) $seen]))) {
            return $stop;
        }
        $res = DB::transaction(function () use ($id, $me, $data) {
            $a = DB::table('auctions')->where('id', $id)->lockForUpdate()->first();
            if (! $a || $a->settled_at !== null || now()->greaterThanOrEqualTo($a->ends_at)) {
                return [404, 'Cette enchère est finie'];
            }
            if ((int) $a->seller_id === (int) $me->id) {
                return [403, 'Tu ne peux pas enchérir sur ton propre objet'];
            }
            if ((int) $a->bidder_id === (int) $me->id) {
                return [409, 'Tu as déjà la meilleure offre'];
            }
            $min = self::minBid($a);
            if ($data['amount'] < $min) {
                return [422, 'Il faut proposer au moins '.number_format($min, 0, ',', ' ').' $'];
            }
            $led = Wallet::pay($me, $data['amount']);
            DB::table('auctions')->where('id', $id)->update(['bid' => $data['amount'], 'bidder_id' => $me->id, 'bidder_pseudo' => $me->pseudo, 'bids' => $a->bids + 1, 'updated_at' => now()]);
            DB::table('auction_bids')->insert(['auction_id' => $id, 'user_id' => $me->id, 'amount' => $data['amount'], 'created_at' => now(), 'updated_at' => now()]);
            if ($a->bidder_id) {
                MailController::deliver((int) $a->bidder_id, null, self::SENDER, "Quelqu'un a proposé plus que toi à l'enchère de {$a->seller_pseudo} : on te rend ton argent.", (int) $a->bid);
            }

            return [200, $led];
        });
        if ($res[0] !== 200) {
            return response()->json(['message' => $res[1]], $res[0]);
        }

        return response()->json(['ok' => true, 'paid' => $data['amount'], 'led' => $res[1]] + $this->index($request)->getData(true));
    }
}
