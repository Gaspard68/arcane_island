<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Villages entre amis : une grande île qui sert de base à plusieurs joueurs. Chaque membre y a sa maison (copie de la
 * maison de sa partie, envoyée par le jeu), les autres peuvent la visiter et lui donner une note (1 à 5 étoiles) au
 * tableau du port. On invite seulement ses amis, et chacun peut quitter le village quand il veut.
 */
class VillageController extends Controller
{
    public const MAX = 8;

    private function membership(int $uid): ?object
    {
        return DB::table('village_members')->where('user_id', $uid)->first();
    }

    private function areFriends(int $a, int $b): bool
    {
        return DB::table('friendships')->where('status', 'accepted')
            ->where(fn ($q) => $q->where(fn ($q) => $q->where('user_id', $a)->where('friend_id', $b))->orWhere(fn ($q) => $q->where('user_id', $b)->where('friend_id', $a)))
            ->exists();
    }

    /** Tout ce que le jeu affiche : mon village (membres, maisons, notes) et les invitations reçues. */
    private function view(int $uid): array
    {
        $invites = DB::table('village_invites')->join('villages', 'villages.id', '=', 'village_invites.village_id')
            ->join('users', 'users.id', '=', 'village_invites.by_id')->where('village_invites.user_id', $uid)
            ->orderBy('village_invites.id')->get(['villages.id', 'villages.name', 'users.pseudo as by'])
            ->map(fn ($i) => ['id' => (int) $i->id, 'name' => $i->name, 'by' => $i->by])->all();
        $m = $this->membership($uid);
        if (! $m) {
            return ['village' => null, 'invites' => $invites, 'max' => self::MAX];
        }
        $v = DB::table('villages')->where('id', $m->village_id)->first();
        $ratings = DB::table('village_ratings')->where('village_id', $v->id)->get();
        $members = DB::table('village_members')->join('users', 'users.id', '=', 'village_members.user_id')
            ->where('village_id', $v->id)->orderBy('slot')->get(['users.id', 'users.pseudo', 'village_members.slot', 'village_members.house'])
            ->map(function ($r) use ($ratings, $uid) {
                $got = $ratings->where('target_id', $r->id);
                $mine = $ratings->first(fn ($x) => (int) $x->rater_id === $uid && (int) $x->target_id === (int) $r->id);
                $house = json_decode((string) $r->house, true);

                return ['id' => (int) $r->id, 'pseudo' => $r->pseudo, 'slot' => (int) $r->slot, 'house' => is_array($house) ? (object) $house : (object) [],
                    'stars' => $got->count() ? round($got->avg('stars'), 1) : null, 'votes' => $got->count(), 'mine' => $mine ? (int) $mine->stars : null];
            })->all();
        $pending = DB::table('village_invites')->join('users', 'users.id', '=', 'village_invites.user_id')
            ->where('village_id', $v->id)->orderBy('village_invites.id')->pluck('users.pseudo')->all();

        return ['village' => ['id' => (int) $v->id, 'name' => $v->name, 'owner' => (int) $v->owner_id, 'members' => $members, 'pending' => $pending],
            'invites' => $invites, 'max' => self::MAX];
    }

    private function fail(string $msg, int $code, int $uid): JsonResponse
    {
        return response()->json(['message' => $msg] + $this->view($uid), $code);
    }

    public function show(Request $request): JsonResponse
    {
        return response()->json($this->view((int) $request->user()->id));
    }

    /** Fonder un village : on en devient le premier membre. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['name' => ['required', 'string', 'min:2', 'max:32']]);
        $uid = (int) $request->user()->id;
        if ($this->membership($uid)) {
            return $this->fail('Tu es déjà dans un village : quitte-le d’abord', 409, $uid);
        }
        DB::transaction(function () use ($data, $uid) {
            $id = DB::table('villages')->insertGetId(['name' => trim(strip_tags($data['name'])) ?: 'Village', 'owner_id' => $uid, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('village_members')->insert(['village_id' => $id, 'user_id' => $uid, 'slot' => 0, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('village_invites')->where('user_id', $uid)->delete();
        });

        return response()->json($this->view($uid), 201);
    }

    /** Inviter un de ses amis dans son village. */
    public function invite(Request $request): JsonResponse
    {
        $data = $request->validate(['user' => ['required', 'integer']]);
        $uid = (int) $request->user()->id;
        $to = (int) $data['user'];
        $m = $this->membership($uid);
        if (! $m) {
            return $this->fail('Tu n’es dans aucun village', 404, $uid);
        }
        if ($to === $uid || ! $this->areFriends($uid, $to)) {
            return $this->fail('Tu ne peux inviter que tes amis', 403, $uid);
        }
        if ($this->membership($to)) {
            return $this->fail('Ce joueur est déjà dans un village', 409, $uid);
        }
        if (DB::table('village_members')->where('village_id', $m->village_id)->count() >= self::MAX) {
            return $this->fail('Le village est complet (8 maisons)', 409, $uid);
        }
        DB::table('village_invites')->insertOrIgnore(['village_id' => $m->village_id, 'user_id' => $to, 'by_id' => $uid, 'created_at' => now(), 'updated_at' => now()]);

        return response()->json($this->view($uid));
    }

    /** Accepter une invitation : on prend la première place libre du village. */
    public function accept(Request $request): JsonResponse
    {
        $data = $request->validate(['village' => ['required', 'integer']]);
        $uid = (int) $request->user()->id;
        $vid = (int) $data['village'];
        if (! DB::table('village_invites')->where('village_id', $vid)->where('user_id', $uid)->exists()) {
            return $this->fail('Cette invitation n’existe plus', 404, $uid);
        }
        if ($this->membership($uid)) {
            return $this->fail('Tu es déjà dans un village : quitte-le d’abord', 409, $uid);
        }
        $ok = DB::transaction(function () use ($vid, $uid) {
            DB::table('villages')->where('id', $vid)->lockForUpdate()->first();
            $used = DB::table('village_members')->where('village_id', $vid)->pluck('slot')->map(fn ($s) => (int) $s)->all();
            $free = array_values(array_diff(range(0, self::MAX - 1), $used));
            if (! $free) {
                return false;
            }
            DB::table('village_members')->insert(['village_id' => $vid, 'user_id' => $uid, 'slot' => $free[0], 'created_at' => now(), 'updated_at' => now()]);
            DB::table('village_invites')->where('user_id', $uid)->delete();

            return true;
        });
        if (! $ok) {
            return $this->fail('Le village est complet (8 maisons)', 409, $uid);
        }

        return response()->json($this->view($uid));
    }

    public function decline(Request $request): JsonResponse
    {
        $data = $request->validate(['village' => ['required', 'integer']]);
        $uid = (int) $request->user()->id;
        DB::table('village_invites')->where('village_id', (int) $data['village'])->where('user_id', $uid)->delete();

        return response()->json($this->view($uid));
    }

    /** Quitter le village à tout moment : ses notes partent avec lui ; le dernier qui part ferme le village. */
    public function leave(Request $request): JsonResponse
    {
        $uid = (int) $request->user()->id;
        $m = $this->membership($uid);
        if (! $m) {
            return $this->fail('Tu n’es dans aucun village', 404, $uid);
        }
        DB::transaction(function () use ($m, $uid) {
            $vid = (int) $m->village_id;
            DB::table('village_members')->where('id', $m->id)->delete();
            DB::table('village_ratings')->where('village_id', $vid)->where(fn ($q) => $q->where('rater_id', $uid)->orWhere('target_id', $uid))->delete();
            $next = DB::table('village_members')->where('village_id', $vid)->orderBy('id')->first();
            if (! $next) {
                DB::table('villages')->where('id', $vid)->delete();
            } elseif ((int) DB::table('villages')->where('id', $vid)->value('owner_id') === $uid) {
                DB::table('villages')->where('id', $vid)->update(['owner_id' => $next->user_id, 'updated_at' => now()]);
            }
        });

        return response()->json($this->view($uid));
    }

    /** Le jeu envoie la maison de la partie du joueur, pour que les autres membres la voient. */
    public function house(Request $request): JsonResponse
    {
        $data = $request->validate(['house' => ['present', 'array']]);
        $uid = (int) $request->user()->id;
        $json = json_encode($data['house']);
        if (strlen((string) $json) > 40000) {
            return $this->fail('Maison trop grande', 422, $uid);
        }
        $n = DB::table('village_members')->where('user_id', $uid)->update(['house' => $json, 'updated_at' => now()]);
        if (! $n) {
            return $this->fail('Tu n’es dans aucun village', 404, $uid);
        }

        return response()->json($this->view($uid));
    }

    /** Noter la maison d'un autre membre (1 à 5 étoiles) au tableau du port : on peut changer sa note. */
    public function rate(Request $request): JsonResponse
    {
        $data = $request->validate(['user' => ['required', 'integer'], 'stars' => ['required', 'integer', 'min:1', 'max:5']]);
        $uid = (int) $request->user()->id;
        $to = (int) $data['user'];
        $m = $this->membership($uid);
        $t = $this->membership($to);
        if (! $m || ! $t || (int) $t->village_id !== (int) $m->village_id) {
            return $this->fail('Ce joueur n’est pas dans ton village', 404, $uid);
        }
        if ($to === $uid) {
            return $this->fail('Tu ne peux pas noter ta propre maison', 403, $uid);
        }
        DB::table('village_ratings')->updateOrInsert(['village_id' => $m->village_id, 'rater_id' => $uid, 'target_id' => $to], ['stars' => (int) $data['stars'], 'updated_at' => now(), 'created_at' => now()]);

        return response()->json($this->view($uid));
    }
}
