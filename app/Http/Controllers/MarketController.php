<?php

namespace App\Http\Controllers;

use App\Models\MarketListing;
use App\Support\Perms;
use App\Support\Realtime;
use App\Support\Wallet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Stands de l'île du Commerce : chacun expose ses objets au prix qu'il veut (argent et/ou force),
 * les joueurs de la même session les achètent, et le vendeur récupère ses gains.
 * Un stand n'existe que tant que son vendeur est sur l'île dans cette session : s'il change d'île
 * ou de session, le stand disparaît et les objets invendus lui reviennent.
 * Les objets eux-mêmes vivent dans la sauvegarde du jeu : le serveur garantit qu'une annonce
 * n'est vendue qu'une seule fois et que le vendeur n'est payé qu'une fois.
 */
class MarketController extends Controller
{
    private const KINDS = ['weapon', 'ore', 'res', 'potion', 'mount', 'pet']; // 2.203 : compagnons aussi

    private const MAX_ACTIVE = 20;

    private const MAX_PRICE = 1_000_000_000_000;

    /** Vendeurs présents en ce moment sur l'île du Commerce dans cette session. */
    private static function presentSellers(int $sessionId): array
    {
        return DB::table('mp_presence')->where('session_id', $sessionId)->where('world', 'commerce')
            ->where('seen_at', '>', MultiplayerController::nowMs() - 15_000)->pluck('user_id')->all();
    }

    private static function isPresent(int $userId, int $sessionId): bool
    {
        return in_array($userId, array_map('intval', self::presentSellers($sessionId)), true);
    }

    /** Ferme le stand d'un joueur : ses annonces actives sont retirées et ses objets lui sont rendus. */
    public static function closeStandOf(int $userId): array
    {
        return DB::transaction(function () use ($userId) {
            $act = MarketListing::with('seller')->where('seller_id', $userId)->where('status', 'active')->lockForUpdate()->get();
            MarketListing::whereIn('id', $act->pluck('id'))->update(['status' => 'cancelled', 'returned' => true]);
            $act->pluck('session_id')->filter()->unique()->each(fn ($sid) => Realtime::pokeSession((int) $sid, 'market'));

            return $act->map->toGame()->all();
        });
    }

    public function close(Request $request): JsonResponse
    {
        return response()->json(['returned' => self::closeStandOf($request->user()->id)]);
    }

    public function index(Request $request): JsonResponse
    {
        $me = $request->user();
        $s = app(MultiplayerController::class)->sessionOf($me);
        $present = self::presentSellers((int) $s->id);
        $active = MarketListing::with('seller')->where('status', 'active')->where('session_id', $s->id)->whereIn('seller_id', $present)->latest('id')->limit(200)->get();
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
        if ($stop = Perms::deny($request->user(), 'vendre')) {
            return $stop;
        }
        $data = $request->validate([
            'kind' => ['required', 'string', 'in:'.implode(',', self::KINDS)],
            'key' => ['required', 'string', 'regex:/^[a-z0-9_]{1,40}$/'],
            'level' => ['nullable', 'integer', 'min:1', 'max:50'],
            'qty' => ['required', 'integer', 'min:1', 'max:100000'],
            'gold' => ['required', 'integer', 'min:0', 'max:'.self::MAX_PRICE],
            'power' => ['required', 'integer', 'min:0', 'max:'.self::MAX_PRICE],
        ], ['kind.in' => 'Objet impossible à vendre']);
        if ($stop = Perms::denyItems($request->user(), 'vendre', [$data])) {
            return $stop;
        }

        $me = $request->user();
        $s = app(MultiplayerController::class)->sessionOf($me);
        if (! self::isPresent((int) $me->id, (int) $s->id)) {
            return response()->json(['message' => 'Ton stand n’existe que sur l’île du Commerce.'], 422);
        }
        if (MarketListing::where('seller_id', $me->id)->where('status', 'active')->count() >= self::MAX_ACTIVE) {
            return response()->json(['message' => 'Tu as déjà '.self::MAX_ACTIVE.' objets en vente : retires-en un d’abord.'], 422);
        }

        $listing = new MarketListing([
            'kind' => $data['kind'],
            'item_key' => $data['key'],
            'level' => in_array($data['kind'], ['weapon', 'mount', 'pet'], true) ? ($data['level'] ?? 1) : 1, // 2.203 : montures et compagnons gardent leur niveau
            'qty' => $data['qty'],
            'price_gold' => $data['gold'],
            'price_power' => $data['power'],
        ]);
        $listing->session_id = $s->id;
        // l'objet quitte sa partie en même temps qu'il arrive sur le stand
        $led = DB::transaction(function () use ($me, $listing, $data) {
            $listing->seller()->associate($me)->save();

            return Wallet::pay($me, items: [['level' => $listing->level] + $data]);
        });
        Realtime::pokeSession((int) $s->id, 'market');
        if ($data['power'] === 0) { // une alerte ne connaît que le prix en argent
            MarketAlertController::listed($me, $data['kind'], $data['key'], (int) $data['qty'], (int) $data['gold'], (int) $s->id);
        }

        return response()->json(['listing' => $listing->load('seller')->toGame(), 'led' => $led], 201);
    }

    public function buy(Request $request, int $id): JsonResponse
    {
        if ($stop = Perms::deny($request->user(), 'acheter')) {
            return $stop;
        }
        $me = $request->user();
        $seen = MarketListing::find($id);
        if ($seen && ($stop = Perms::denyItems($me, 'acheter', [['kind' => $seen->kind, 'key' => $seen->item_key]]))) {
            return $stop;
        }
        $s = app(MultiplayerController::class)->sessionOf($me);

        return DB::transaction(function () use ($me, $id, $s) {
            $listing = MarketListing::whereKey($id)->lockForUpdate()->first();
            if (! $listing || $listing->status !== 'active' || (int) $listing->session_id !== (int) $s->id || ! self::isPresent((int) $listing->seller_id, (int) $s->id)) {
                return response()->json(['message' => 'Cet objet n’est plus en vente.'], 409);
            }
            if ((int) $listing->seller_id === (int) $me->id) {
                return response()->json(['message' => 'Tu ne peux pas acheter ton propre objet.'], 422);
            }
            $led = Wallet::pay($me, $listing->price_gold, $listing->price_power);
            $listing->fill(['status' => 'sold', 'buyer_id' => $me->id, 'sold_at' => now()])->save();
            Realtime::pokeSession((int) $s->id, 'market');
            Realtime::poke((int) $listing->seller_id, 'sold');

            return response()->json(['listing' => $listing->load(['seller', 'buyer'])->toGame(), 'led' => $led]);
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
            $listing->fill(['status' => 'cancelled', 'returned' => true])->save();
            if ($listing->session_id) {
                Realtime::pokeSession((int) $listing->session_id, 'market');
            }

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
