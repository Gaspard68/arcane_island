<?php

namespace App\Http\Controllers;

use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * La maison en colocation : une grande maison partagée entre amis (six au plus). Chacun a sa chambre, que lui seul décore ;
 * le salon est décoré par tout le monde. On habite dans une seule colocation à la fois.
 */
class SharedHomeController extends Controller
{
    public const MAX = 6;

    public const ITEMS = 60; // objets par pièce

    private static function membership(int $uid): ?object
    {
        return DB::table('shared_home_members')->where('user_id', $uid)->whereNotNull('room')->first();
    }

    private static function view(int $uid): JsonResponse
    {
        $m = self::membership($uid);
        $h = $m ? DB::table('shared_homes')->find($m->home_id) : null;
        $people = $h ? DB::table('shared_home_members as m')->join('users as u', 'u.id', '=', 'm.user_id')->where('m.home_id', $h->id)->orderBy('m.room')->get(['m.*', 'u.pseudo']) : collect();

        return response()->json([
            'home' => $h ? ['id' => (int) $h->id, 'name' => $h->name, 'mine' => (int) $h->owner_id === $uid, 'room' => (int) $m->room, 'living' => json_decode($h->living, true),
                'members' => $people->whereNotNull('room')->map(fn ($p) => ['id' => (int) $p->user_id, 'pseudo' => $p->pseudo, 'room' => (int) $p->room, 'owner' => (int) $p->user_id === (int) $h->owner_id, 'decor' => json_decode($p->decor ?? '[]', true)])->values(),
                'pending' => $people->whereNull('room')->pluck('pseudo')->values()] : null,
            'invites' => DB::table('shared_home_members as m')->join('shared_homes as h', 'h.id', '=', 'm.home_id')->join('users as u', 'u.id', '=', 'h.owner_id')
                ->where('m.user_id', $uid)->whereNull('m.room')->orderBy('m.id')->get(['h.id', 'h.name', 'u.pseudo'])->map(fn ($i) => ['id' => (int) $i->id, 'name' => $i->name, 'by' => $i->pseudo]),
            'max' => self::MAX,
        ]);
    }

    private static function tell(int $home, int $except = 0): void
    {
        Realtime::poke(DB::table('shared_home_members')->where('home_id', $home)->where('user_id', '!=', $except)->pluck('user_id')->map(fn ($i) => (int) $i)->all(), 'coloc');
    }

    private static function no(string $message, int $code): JsonResponse
    {
        return response()->json(['message' => $message], $code);
    }

    public function show(Request $request): JsonResponse
    {
        return self::view((int) $request->user()->id);
    }

    public function store(Request $request): JsonResponse
    {
        $name = $request->validate(['name' => ['required', 'string', 'min:2', 'max:32']])['name'];
        $me = $request->user();
        if (self::membership((int) $me->id)) {
            return self::no('Tu habites déjà dans une colocation', 409);
        }
        if ($stop = ChatFilterController::check($me, $name, 'lettre')) {
            return $stop;
        }
        $id = DB::table('shared_homes')->insertGetId(['owner_id' => $me->id, 'name' => GuestbookController::clean($name), 'living' => '[]', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('shared_home_members')->insert(['home_id' => $id, 'user_id' => $me->id, 'room' => 0, 'created_at' => now(), 'updated_at' => now()]);

        return self::view((int) $me->id);
    }

    /** Inviter un ami (tous les colocataires peuvent le faire). */
    public function invite(Request $request): JsonResponse
    {
        $to = (int) $request->validate(['user' => ['required', 'integer']])['user'];
        $uid = (int) $request->user()->id;
        $m = self::membership($uid);
        if (! $m) {
            return self::no('Crée d’abord une colocation', 404);
        }
        if (! DB::table('friendships')->where('status', 'accepted')->whereIn('user_id', [$uid, $to])->whereIn('friend_id', [$uid, $to])->exists()) {
            return self::no('Tu ne peux inviter que tes amis', 403);
        }
        if (DB::table('shared_home_members')->where('home_id', $m->home_id)->count() >= self::MAX) {
            return self::no('La maison est complète ('.self::MAX.' chambres)', 409);
        }
        DB::table('shared_home_members')->insertOrIgnore(['home_id' => $m->home_id, 'user_id' => $to, 'created_at' => now(), 'updated_at' => now()]);
        self::tell((int) $m->home_id, $uid);

        return self::view($uid);
    }

    /** Répondre à une invitation : oui, on reçoit la première chambre libre. */
    public function answer(Request $request): JsonResponse
    {
        $data = $request->validate(['id' => ['required', 'integer'], 'ok' => ['required', 'boolean']]);
        $uid = (int) $request->user()->id;
        $row = DB::table('shared_home_members')->where('home_id', $data['id'])->where('user_id', $uid)->whereNull('room');
        if (! (clone $row)->exists()) {
            return self::no('Cette invitation n’existe plus', 404);
        }
        if (! $data['ok']) {
            $row->delete();
        } elseif (self::membership($uid)) {
            return self::no('Quitte d’abord ta colocation', 409);
        } else {
            DB::transaction(function () use ($data, $row) {
                DB::table('shared_homes')->where('id', $data['id'])->lockForUpdate()->first();
                $used = DB::table('shared_home_members')->where('home_id', $data['id'])->whereNotNull('room')->pluck('room')->all();
                $row->update(['room' => min(array_diff(range(0, self::MAX - 1), $used)), 'updated_at' => now()]);
            });
        }
        self::tell((int) $data['id'], $uid);

        return self::view($uid);
    }

    /** Partir, ou (pour celui qui a créé la maison) faire partir quelqu'un ou annuler son invitation. Le dernier qui part ferme la maison. */
    public function leave(Request $request): JsonResponse
    {
        $uid = (int) $request->user()->id;
        $who = (int) ($request->validate(['user' => ['nullable', 'integer']])['user'] ?? $uid);
        $m = self::membership($uid);
        if (! $m) {
            return self::no('Tu n’as pas de colocation', 404);
        }
        $owner = (int) DB::table('shared_homes')->where('id', $m->home_id)->value('owner_id');
        if ($who !== $uid && $owner !== $uid) {
            return self::no('Seule la personne qui a créé la maison peut faire ça', 403);
        }
        self::tell((int) $m->home_id, $uid);
        self::drop((int) $m->home_id, $who);

        return self::view($uid);
    }

    /** Un habitant s'en va : la maison reste aux autres (elle passe au plus ancien si c'était la sienne), ou disparaît s'il n'y a plus personne. */
    private static function drop(int $home, int $who): void
    {
        DB::transaction(function () use ($home, $who) {
            DB::table('shared_home_members')->where('home_id', $home)->where('user_id', $who)->delete();
            $next = DB::table('shared_home_members')->where('home_id', $home)->whereNotNull('room')->orderBy('id')->value('user_id');
            if (! $next) {
                DB::table('shared_homes')->where('id', $home)->delete();
            } else {
                DB::table('shared_homes')->where('id', $home)->where('owner_id', $who)->update(['owner_id' => $next]);
            }
        });
    }

    /** Le compte est supprimé : ses colocataires gardent la maison. */
    public static function removeUser(int $uid): void
    {
        if ($m = self::membership($uid)) {
            self::tell((int) $m->home_id, $uid);
            self::drop((int) $m->home_id, $uid);
        }
    }

    /** Les objets d'une pièce : le salon (à tous) ou ma chambre. */
    public function decor(Request $request): JsonResponse
    {
        $data = $request->validate([
            'where' => ['required', 'in:salon,chambre'],
            'items' => ['present', 'array', 'max:'.self::ITEMS],
            'items.*.k' => ['required', 'string', 'regex:/^[a-z0-9_]{1,16}$/D'],
            'items.*.x' => ['required', 'numeric', 'between:-40,40'],
            'items.*.z' => ['required', 'numeric', 'between:-40,40'],
            'items.*.r' => ['required', 'numeric', 'between:-10,10'],
            'items.*.c' => ['required', 'integer', 'between:0,15'],
        ]);
        $uid = (int) $request->user()->id;
        $m = self::membership($uid);
        if (! $m) {
            return self::no('Tu n’as pas de colocation', 404);
        }
        $json = json_encode(array_values(array_map(fn ($i) => ['k' => $i['k'], 'x' => round($i['x'], 1), 'z' => round($i['z'], 1), 'r' => round($i['r'], 2), 'c' => (int) $i['c']], $data['items'])));
        $data['where'] === 'salon' ? DB::table('shared_homes')->where('id', $m->home_id)->update(['living' => $json, 'updated_at' => now()])
            : DB::table('shared_home_members')->where('id', $m->id)->update(['decor' => $json, 'updated_at' => now()]);
        self::tell((int) $m->home_id, $uid);

        return self::view($uid);
    }
}
