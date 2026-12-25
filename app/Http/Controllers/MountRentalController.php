<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Perms;
use App\Support\Realtime;
use App\Support\Wallet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Louer sa monture : le propriétaire propose une de ses montures, un joueur la paie et la monte pendant une heure, puis elle revient toute seule.
 * La monture ne quitte jamais la partie du propriétaire (il ne peut pas la monter pendant ce temps) : rien ne peut donc être perdu ou en double.
 */
class MountRentalController extends Controller
{
    public const HOUR = 60; // minutes

    public const MAX = 3; // montures proposées à la fois

    private function view(User $me): array
    {
        return ['rentals' => DB::table('mount_rentals as r')->join('users as o', 'o.id', '=', 'r.owner_id')->leftJoin('users as l', 'l.id', '=', 'r.renter_id')
            ->where(fn ($q) => $q->whereNull('r.ends_at')->orWhere(fn ($q) => $q->where('r.ends_at', '>', now())->where(fn ($q) => $q->where('r.owner_id', $me->id)->orWhere('r.renter_id', $me->id))))
            ->orderByDesc('r.id')->limit(60)->get(['r.*', 'o.pseudo as owner', 'l.pseudo as renter'])
            ->map(fn ($r) => ['id' => (int) $r->id, 'owner' => $r->owner, 'mine' => (int) $r->owner_id === (int) $me->id, 'renting' => (int) $r->renter_id === (int) $me->id,
                'renter' => $r->renter, 'uid' => $r->uid, 'name' => $r->name, 'mount' => json_decode($r->mount, true), 'price' => (int) $r->price,
                'ends_at' => $r->ends_at ? Carbon::parse($r->ends_at)->getTimestampMs() : null])];
    }

    public function index(Request $request): JsonResponse
    {
        return response()->json($this->view($request->user()));
    }

    /** La monture dans la partie enregistrée de son propriétaire, ou null s'il ne l'a pas (ou plus). */
    private static function mountOf(int $owner, string $uid): ?array
    {
        $save = json_decode((string) DB::table('game_saves')->where('user_id', $owner)->value('data'), true);

        return collect($save['boxes'] ?? [])->flatten(1)->first(fn ($m) => is_array($m) && (string) ($m['uid'] ?? '') === $uid);
    }

    /** Proposer une monture : le serveur la prend dans la partie enregistrée (on ne peut proposer que ce qu'on a). */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['uid' => ['required', 'string', 'max:40'], 'name' => ['required', 'string', 'max:60'], 'price' => ['required', 'integer', 'min:1', 'max:1000000000']]);
        $me = $request->user();
        if ($stop = Perms::deny($me, 'donner')) {
            return $stop;
        }
        if ($stop = ChatFilterController::check($me, $data['name'], 'mot')) {
            return $stop;
        }
        $mount = self::mountOf((int) $me->id, $data['uid']);
        if (! $mount) {
            return response()->json(['message' => 'Cette monture n’est pas dans ta partie enregistrée : réessaie dans quelques secondes.'], 409);
        }
        $mine = DB::table('mount_rentals')->where('owner_id', $me->id)->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', now()))->get();
        if ($mine->contains('uid', $data['uid']) || $mine->count() >= self::MAX) {
            return response()->json(['message' => 'Cette monture est déjà proposée, ou tu en proposes déjà '.self::MAX.'.'], 409);
        }
        DB::table('mount_rentals')->insert(['owner_id' => $me->id, 'uid' => $data['uid'], 'name' => GuestbookController::clean($data['name']),
            'mount' => json_encode(array_filter($mount, 'is_scalar')), 'price' => $data['price'], 'created_at' => now(), 'updated_at' => now()]);

        return response()->json($this->view($me), 201);
    }

    public function rent(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        if ($stop = Perms::deny($me, 'acheter')) {
            return $stop;
        }

        return DB::transaction(function () use ($me, $id) {
            $r = DB::table('mount_rentals')->where('id', $id)->whereNull('ends_at')->lockForUpdate()->first();
            if (! $r || (int) $r->owner_id === (int) $me->id) {
                return response()->json(['message' => 'Cette monture n’est plus à louer.'], 409);
            }
            if (DB::table('mount_rentals')->where('renter_id', $me->id)->where('ends_at', '>', now())->exists()) {
                return response()->json(['message' => 'Tu loues déjà une monture : attends qu’elle rentre chez elle.'], 409);
            }
            if (! self::mountOf((int) $r->owner_id, $r->uid)) { // vendue ou donnée depuis
                DB::table('mount_rentals')->where('id', $id)->delete();

                return response()->json(['message' => 'Cette monture n’est plus à louer.'], 409);
            }
            $led = Wallet::pay($me, (int) $r->price);
            DB::table('mount_rentals')->where('id', $id)->update(['renter_id' => $me->id, 'ends_at' => now()->addMinutes(self::HOUR), 'updated_at' => now()]);
            DB::table('admin_gifts')->insert(['user_id' => $r->owner_id, 'gold' => $r->price, 'power' => 0, 'take' => false, 'from_pseudo' => $me->pseudo,
                'note' => 'Location de '.$r->name, 'created_at' => now(), 'updated_at' => now()]);
            Realtime::player((int) $r->owner_id, 'poke', ['what' => 'gift']);
            Realtime::player((int) $r->owner_id, 'poke', ['what' => 'location']);

            return response()->json(['led' => $led, 'paid' => (int) $r->price] + $this->view($me));
        }, 5); // réessaie si deux joueurs écrivent au même instant
    }

    /** Retirer sa proposition (tant que personne ne l'a louée). */
    public function destroy(Request $request, int $id): JsonResponse
    {
        DB::table('mount_rentals')->where('id', $id)->where('owner_id', $request->user()->id)->whereNull('ends_at')->delete();

        return response()->json($this->view($request->user()));
    }
}
