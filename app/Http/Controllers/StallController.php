<?php

namespace App\Http\Controllers;

use App\Support\Perms;
use App\Support\Wallet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Stand de vente perso : chaque joueur pose jusqu'à 6 objets à prix fixe (mêmes objets que l'hôtel des ventes).
 * Les autres achètent même si le vendeur n'est pas connecté : l'acheteur reçoit l'objet par courrier,
 * le vendeur reçoit l'argent par courrier. Le serveur retire l'objet de la partie quand il est posé.
 */
class StallController extends Controller
{
    public const MAX = 6;

    public const SENDER = 'Stand de vente';

    private static function toGame(object $s, int $me): array
    {
        return ['id' => (int) $s->id, 'seller' => $s->seller_pseudo, 'mine' => (int) $s->seller_id === $me, 'kind' => $s->kind, 'key' => $s->key,
            'qty' => (int) $s->qty, 'label' => $s->label, 'price' => (int) $s->price, 'sold' => $s->sold_at !== null, 'buyer' => $s->buyer_pseudo];
    }

    public function index(Request $request): JsonResponse
    {
        $me = (int) $request->user()->id;
        $q = trim((string) $request->query('q', ''));
        $open = DB::table('stalls')->whereNull('sold_at')->whereNull('closed_at')->where('seller_id', '!=', $me)
            ->when($q !== '', fn ($x) => $x->where(fn ($y) => $y->where('label', 'like', '%'.$q.'%')->orWhere('seller_pseudo', 'like', '%'.$q.'%')))
            ->orderByDesc('id')->limit(120)->get();
        $mine = DB::table('stalls')->where('seller_id', $me)->whereNull('closed_at')
            ->where(fn ($x) => $x->whereNull('sold_at')->orWhere('sold_at', '>', now()->subDays(3)))->orderByDesc('id')->limit(20)->get();

        return response()->json([
            'stalls' => $open->map(fn ($s) => self::toGame($s, $me))->values(),
            'mine' => $mine->map(fn ($s) => self::toGame($s, $me))->values(),
            'max' => self::MAX,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        if ($stop = Perms::deny($request->user(), 'vendre')) {
            return $stop;
        }
        $data = $request->validate(['price' => ['required', 'integer', 'min:1', 'max:'.MailController::MAX_GOLD]] + MailController::itemRules(''));
        $me = $request->user();
        if ($stop = Perms::denyItems($me, 'vendre', [$data])) {
            return $stop;
        }
        if (DB::table('stalls')->where('seller_id', $me->id)->whereNull('sold_at')->whereNull('closed_at')->count() >= self::MAX) {
            return response()->json(['message' => 'Ton stand est plein ('.self::MAX.' objets au maximum)'], 409);
        }
        $it = MailController::cleanItem($data);
        [$id, $led] = DB::transaction(fn () => [DB::table('stalls')->insertGetId([
            'seller_id' => $me->id, 'seller_pseudo' => $me->pseudo, 'kind' => $it['kind'], 'key' => $it['key'], 'qty' => $it['qty'], 'label' => $it['label'],
            'price' => $data['price'], 'created_at' => now(), 'updated_at' => now(),
        ]), Wallet::pay($me, items: [$it])]);

        MarketAlertController::listed($me, $it['kind'], $it['key'], $it['qty'], (int) $data['price']);

        return response()->json(['ok' => true, 'id' => $id, 'led' => $led] + $this->index($request)->getData(true), 201);
    }

    /** Acheter : l'objet arrive par courrier (le serveur retire le prix de la partie du joueur). */
    public function buy(Request $request, int $id): JsonResponse
    {
        if ($stop = Perms::deny($request->user(), 'acheter')) {
            return $stop;
        }
        $me = $request->user();
        $seen = DB::table('stalls')->where('id', $id)->first();
        if ($seen && ($stop = Perms::denyItems($me, 'acheter', [(array) $seen]))) {
            return $stop;
        }
        $res = DB::transaction(function () use ($id, $me) {
            $s = DB::table('stalls')->where('id', $id)->lockForUpdate()->first();
            if (! $s || $s->sold_at !== null || $s->closed_at !== null) {
                return [404, 'Cet objet n’est plus en vente', null];
            }
            if ((int) $s->seller_id === (int) $me->id) {
                return [403, 'Tu ne peux pas acheter ton propre objet', null];
            }
            $led = Wallet::pay($me, (int) $s->price);
            DB::table('stalls')->where('id', $id)->update(['sold_at' => now(), 'buyer_id' => $me->id, 'buyer_pseudo' => $me->pseudo, 'updated_at' => now()]);
            // le nom écrit par le vendeur ne va jamais dans un courrier du jeu : il pourrait y glisser un faux message
            $item = ['kind' => $s->kind, 'key' => $s->key, 'qty' => (int) $s->qty, 'label' => $s->label];
            MailController::deliver((int) $me->id, null, self::SENDER, "Voici ton achat au stand de {$s->seller_pseudo} !", 0, [$item]);
            MailController::deliver((int) $s->seller_id, null, self::SENDER, "{$me->pseudo} a acheté {$s->label} ×{$s->qty} à ton stand !", (int) $s->price);

            return [200, null, (int) $s->price, $led];
        });
        if ($res[0] !== 200) {
            return response()->json(['message' => $res[1]], $res[0]);
        }

        return response()->json(['ok' => true, 'paid' => $res[2], 'led' => $res[3]] + $this->index($request)->getData(true));
    }

    /** Retirer un objet de son stand : il revient par courrier. */
    public function cancel(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $s = DB::table('stalls')->where('id', $id)->where('seller_id', $me->id)->first();
        $done = $s ? DB::table('stalls')->where('id', $id)->whereNull('sold_at')->whereNull('closed_at')->update(['closed_at' => now(), 'updated_at' => now()]) : 0;
        if (! $done) {
            return response()->json(['message' => 'Cet objet n’est plus sur ton stand'], 404);
        }
        MailController::deliver((int) $me->id, null, self::SENDER, "Tu as retiré {$s->label} ×{$s->qty} de ton stand : le voici.", 0,
            [['kind' => $s->kind, 'key' => $s->key, 'qty' => (int) $s->qty, 'label' => $s->label]]);

        return response()->json(['ok' => true] + $this->index($request)->getData(true));
    }
}
