<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Liste 10 : le dessin du t-shirt (16 × 16 cases, 16 couleurs). Un dessin par joueur ; les autres le demandent ici,
 * donc un dessin retiré par un admin disparaît chez tout le monde. Son auteur ne peut plus en poser pendant un jour.
 */
class ShirtController extends Controller
{
    public const GAP_S = 20;

    public const BLOCK_H = 24;

    public const PAGE = 40;

    private static function pack(?object $s): array
    {
        return ['px' => $s->px ?? null, 'version' => (int) ($s->version ?? 0),
            'blocked_until' => $s && $s->blocked_until && $s->blocked_until > now() ? strtotime($s->blocked_until) * 1000 : null];
    }

    public function show(Request $request, int $user): JsonResponse
    {
        return response()->json(self::pack(DB::table('shirts')->where('user_id', $user ?: $request->user()->id)->first()));
    }

    /** Pour les admins : les derniers dessins posés. */
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->isAdmin(), 403);

        return response()->json(['shirts' => DB::table('shirts')->whereNotNull('px')->join('users', 'users.id', '=', 'shirts.user_id')->orderByDesc('shirts.updated_at')->limit(self::PAGE)
            ->get(['shirts.user_id', 'shirts.px', 'users.pseudo'])]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['px' => ['required', 'string', 'regex:/^[0-9a-f]{256}$/D']]);
        $me = $request->user();
        $s = DB::table('shirts')->where('user_id', $me->id)->first();
        if (self::pack($s)['blocked_until']) {
            return response()->json(['message' => 'Un admin a retiré ton dessin. Tu pourras en poser un autre demain.'], 403);
        }
        if ($s && $s->px && $s->updated_at > now()->subSeconds(self::GAP_S)) {
            return response()->json(['message' => 'Attends un peu avant de changer encore ton dessin'], 429);
        }
        DB::table('shirts')->updateOrInsert(['user_id' => $me->id], ['px' => $data['px'], 'version' => ($s->version ?? 0) + 1, 'blocked_until' => null, 'updated_at' => now()]);

        return response()->json(self::pack(DB::table('shirts')->where('user_id', $me->id)->first()));
    }

    /** Retirer un dessin : le sien (0), ou celui d'un joueur pour un admin. */
    public function destroy(Request $request, int $user): JsonResponse
    {
        $me = $request->user();
        $id = $user ?: (int) $me->id;
        $other = $id !== (int) $me->id;
        if ($other && (! $me->isAdmin() || ! User::whereKey($id)->exists())) {
            return response()->json(['message' => 'Dessin introuvable'], 404);
        }
        DB::table('shirts')->where('user_id', $id)->update(['px' => null, 'updated_at' => now()] + ($other ? ['blocked_until' => now()->addHours(self::BLOCK_H)] : []));
        if ($other) {
            Realtime::player($id, 'poke', ['what' => 'tshirt']);
        }

        return response()->json(['ok' => true]);
    }
}
