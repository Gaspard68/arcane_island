<?php

namespace App\Http\Controllers;

use App\Models\MarketListing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Marché entre joueurs (île du Commerce) : chacun met ses objets en vente au prix qu'il veut
 * (argent et/ou force), les autres les achètent, et le vendeur récupère ses gains.
 * Les objets eux-mêmes vivent dans la sauvegarde du jeu : le serveur garantit qu'une annonce
 * n'est vendue qu'une seule fois et que le vendeur n'est payé qu'une fois.
 */
class MarketController extends Controller
{
    private const KINDS = ['weapon', 'ore', 'res', 'potion'];

    private const MAX_ACTIVE = 20;

    private const MAX_PRICE = 1_000_000_000_000;

    public function index(Request $request): JsonResponse
    {
        $me = $request->user();
        $active = MarketListing::with('seller')->where('status', 'active')->latest('id')->limit(200)->get();
        $mine = MarketListing::with(['seller', 'buyer'])->where('seller_id', $me->id)
            ->where(fn ($q) => $q->where('status', 'active')->orWhere(fn ($q2) => $q2->where('status', 'sold')->where('claimed', false)))
            ->latest('id')->get();

        return response()->json([
            'listings' => $active->where('seller_id', '!=', $me->id)->values()->map->toGame(),
            'mine' => $mine->map->toGame(),
            'max_active' => self::MAX_ACTIVE,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'kind' => ['required', 'string', 'in:'.implode(',', self::KINDS)],
            'key' => ['required', 'string', 'regex:/^[a-z0-9_]{1,40}$/'],
            'level' => ['nullable', 'integer', 'min:1', 'max:50'],
            'qty' => ['required', 'integer', 'min:1', 'max:100000'],
            'gold' => ['required', 'integer', 'min:0', 'max:'.self::MAX_PRICE],
            'power' => ['required', 'integer', 'min:0', 'max:'.self::MAX_PRICE],
        ], ['kind.in' => 'Objet impossible à vendre']);

        $me = $request->user();
        if (MarketListing::where('seller_id', $me->id)->where('status', 'active')->count() >= self::MAX_ACTIVE) {
            return response()->json(['message' => 'Tu as déjà '.self::MAX_ACTIVE.' objets en vente : retires-en un d’abord.'], 422);
        }

        $listing = new MarketListing([
            'kind' => $data['kind'],
            'item_key' => $data['key'],
            'level' => $data['kind'] === 'weapon' ? ($data['level'] ?? 1) : 1,
            'qty' => $data['qty'],
            'price_gold' => $data['gold'],
            'price_power' => $data['power'],
        ]);
        $listing->seller()->associate($me)->save();

        return response()->json(['listing' => $listing->load('seller')->toGame()], 201);
    }

    public function buy(Request $request, int $id): JsonResponse
    {
        $me = $request->user();

        return DB::transaction(function () use ($me, $id) {
            $listing = MarketListing::whereKey($id)->lockForUpdate()->first();
            if (! $listing || $listing->status !== 'active') {
                return response()->json(['message' => 'Cet objet n’est plus en vente.'], 409);
            }
            if ($listing->seller_id === $me->id) {
                return response()->json(['message' => 'Tu ne peux pas acheter ton propre objet.'], 422);
            }
            $listing->fill(['status' => 'sold', 'buyer_id' => $me->id, 'sold_at' => now()])->save();

            return response()->json(['listing' => $listing->load(['seller', 'buyer'])->toGame()]);
        });
    }

    public function cancel(Request $request, int $id): JsonResponse
    {
        $me = $request->user();

        return DB::transaction(function () use ($me, $id) {
            $listing = MarketListing::whereKey($id)->where('seller_id', $me->id)->lockForUpdate()->first();
            if (! $listing || $listing->status !== 'active') {
                return response()->json(['message' => 'Cet objet n’est plus en vente (il a peut-être été acheté).'], 409);
            }
            $listing->fill(['status' => 'cancelled'])->save();

            return response()->json(['listing' => $listing->load('seller')->toGame()]);
        });
    }

    /** Le vendeur récupère l'argent et la force de ses objets vendus (une seule fois). */
    public function claim(Request $request): JsonResponse
    {
        $me = $request->user();

        return DB::transaction(function () use ($me) {
            $sold = MarketListing::with(['seller', 'buyer'])->where('seller_id', $me->id)
                ->where('status', 'sold')->where('claimed', false)->lockForUpdate()->get();
            MarketListing::whereIn('id', $sold->pluck('id'))->update(['claimed' => true]);

            return response()->json([
                'sold' => $sold->map->toGame(),
                'gold' => $sold->sum('price_gold'),
                'power' => $sold->sum('price_power'),
            ]);
        });
    }
}
