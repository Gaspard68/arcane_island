<?php

namespace App\Http\Controllers;

use App\Models\MarketListing;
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
    private const KINDS = ['weapon', 'ore', 'res', 'potion', 'mount'];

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
        $data = $request->validate([
            'kind' => ['required', 'string', 'in:'.implode(',', self::KINDS)],
            'key' => ['required', 'string', 'regex:/^[a-z0-9_]{1,40}$/'],
            'level' => ['nullable', 'integer', 'min:1', 'max:50'],
            'qty' => ['required', 'integer', 'min:1', 'max:100000'],
            'gold' => ['required', 'integer', 'min:0', 'max:'.self::MAX_PRICE],
            'power' => ['required', 'integer', 'min:0', 'max:'.self::MAX_PRICE],
        ], ['kind.in' => 'Objet impossible à vendre']);

        $me = $request->user();
        $s = app(MultiplayerController::class)->sessionOf($me);
        if (! self::isPresent((int) $me->id, (int) $s->id)) {
            return response()->json(['message' => 'Ton stand n’existe que sur l’île du Commerce.'], 422);
        }
        // le serveur vérifie que le vendeur a bien l'objet dans sa dernière sauvegarde (le jeu l'enlève de sa partie juste avant)
        $level = $data['kind'] === 'weapon' ? ($data['level'] ?? 1) : 1;
        $qty = $data['qty'];
        if (Wallet::itemCount((int) $me->id, $data['kind'], $data['key'], $level) < $qty) {
            return response()->json(['message' => 'Tu n’as pas cet objet (ou pas autant) dans ta partie enregistrée. Attends quelques secondes et réessaie.'], 422);
        }
        if (MarketListing::where('seller_id', $me->id)->where('status', 'active')->count() >= self::MAX_ACTIVE) {
            return response()->json(['message' => 'Tu as déjà '.self::MAX_ACTIVE.' objets en vente : retires-en un d’abord.'], 422);
        }

        $listing = new MarketListing([
            'kind' => $data['kind'],
            'item_key' => $data['key'],
            'level' => $level,
            'qty' => $qty,
            'price_gold' => $data['gold'],
            'price_power' => $data['power'],
        ]);
        $listing->session_id = $s->id;
        $listing->seller()->associate($me)->save();
        Realtime::pokeSession((int) $s->id, 'market');

        return response()->json(['listing' => $listing->load('seller')->toGame()], 201);
    }

    public function buy(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $s = app(MultiplayerController::class)->sessionOf($me);

        return DB::transaction(function () use ($me, $id, $s) {
            $listing = MarketListing::whereKey($id)->lockForUpdate()->first();
            if (! $listing || $listing->status !== 'active' || (int) $listing->session_id !== (int) $s->id || ! self::isPresent((int) $listing->seller_id, (int) $s->id)) {
                return response()->json(['message' => 'Cet objet n’est plus en vente.'], 409);
            }
            if ((int) $listing->seller_id === (int) $me->id) {
                return response()->json(['message' => 'Tu ne peux pas acheter ton propre objet.'], 422);
            }
            // l'acheteur paie pour de vrai : le prix est retiré de sa sauvegarde côté serveur
            if (! Wallet::spend((int) $me->id, (float) $listing->price_gold, (float) $listing->price_power)) {
                return response()->json(['message' => Wallet::SHORT, 'wallet' => true], 409);
            }
            $listing->fill(['status' => 'sold', 'buyer_id' => $me->id, 'sold_at' => now()])->save();
            Realtime::pokeSession((int) $s->id, 'market');
            Realtime::poke((int) $listing->seller_id, 'sold');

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
            Wallet::credit((int) $me->id, (float) $sold->sum('price_gold'), (float) $sold->sum('price_power'));

            return response()->json([
                'sold' => $sold->map->toGame(),
                'gold' => $sold->sum('price_gold'),
                'power' => $sold->sum('price_power'),
            ]);
        });
    }
}
