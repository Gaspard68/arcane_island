<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Exchanges;
use App\Support\Perms;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Alertes du marché (« préviens-moi quand cet objet est en vente à ce prix ou moins ») et derniers échanges du joueur. */
class MarketAlertController extends Controller
{
    public const MAX = 10; // alertes par joueur

    public const QUIET_MINUTES = 10; // pas deux messages pour la même alerte en moins de temps

    public function index(Request $request): JsonResponse
    {
        return response()->json([
            'alerts' => DB::table('market_alerts')->where('user_id', $request->user()->id)->orderBy('id')->get(['id', 'item', 'label', 'max_gold'])
                ->map(fn ($a) => ['id' => (int) $a->id, 'item' => $a->item, 'label' => $a->label, 'max' => (int) $a->max_gold]),
            'max' => self::MAX,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'kind' => ['required', 'string', 'in:weapon,'.implode(',', array_unique(['res', ...MailController::KINDS]))],
            'key' => ['required', 'string', 'regex:/^[a-z0-9_]{1,40}$/D'],
            'label' => ['required', 'string', 'max:60'],
            'max' => ['required', 'integer', 'min:1', 'max:'.MailController::MAX_GOLD],
        ], ['max.*' => 'Prix invalide']);
        $mine = ['user_id' => $request->user()->id, 'item' => Perms::itemId($data['kind'], $data['key'])];
        $known = DB::table('market_alerts')->where($mine)->exists();
        if (! $known && DB::table('market_alerts')->where('user_id', $mine['user_id'])->count() >= self::MAX) {
            return response()->json(['message' => 'Tu as déjà '.self::MAX.' alertes : enlèves-en une d’abord.'], 422);
        }
        DB::table('market_alerts')->updateOrInsert($mine, ['label' => $data['label'], 'max_gold' => $data['max'], 'told_at' => null, 'updated_at' => now()] + ($known ? [] : ['created_at' => now()]));

        return $this->index($request);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        DB::table('market_alerts')->where('id', $id)->where('user_id', $request->user()->id)->delete();

        return $this->index($request);
    }

    /** Mes derniers échanges. */
    public function exchanges(Request $request): JsonResponse
    {
        return response()->json(['list' => Exchanges::forPlayer($request->user())]);
    }

    /**
     * Un objet vient d'être mis en vente : prévient ceux qui l'attendent à ce prix.
     * Au marché, seuls les joueurs de la même session peuvent l'acheter ; un stand de vente est ouvert à tous.
     */
    public static function listed(User $seller, string $kind, string $key, int $qty, int $gold, ?int $session = null): void
    {
        $rows = DB::table('market_alerts as a')->join('users as u', 'u.id', '=', 'a.user_id')
            ->where('a.item', Perms::itemId($kind, $key))->where('a.user_id', '!=', $seller->id)->where('a.max_gold', '>=', (int) ceil($gold / $qty))
            ->where(fn ($q) => $q->whereNull('a.told_at')->orWhere('a.told_at', '<', now()->subMinutes(self::QUIET_MINUTES)))
            ->when($session, fn ($q) => $q->where('u.mp_session_id', $session))
            ->limit(50)->get(['a.id', 'a.user_id', 'a.label']);
        DB::table('market_alerts')->whereIn('id', $rows->pluck('id'))->update(['told_at' => now()]);
        $where = $session ? 'au marché (île du Commerce)' : 'à son stand de vente (/stand)';
        $users = User::findMany($rows->pluck('user_id'))->keyBy('id');
        foreach ($rows as $a) { // le nom vient de celui qui attend, pas du vendeur : il ne peut pas y glisser un faux message
            HelpdeskController::notify($users[$a->user_id], null, '🔔', 'Alerte du marché', "{$seller->pseudo} vend {$qty} × {$a->label} pour ".number_format($gold, 0, ',', ' ')." $ {$where}.");
        }
    }
}
