<?php

namespace App\Http\Controllers;

use App\Support\Perms;
use App\Support\SaveRead;
use App\Support\Wallet;
use App\Support\WeekClaims;
use Carbon\Carbon;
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
    public const MAX = 50;

    /** 2.240 : 6 terrains de plus, entre les maisons des PNJ (numéros 50 à 55). */
    public const NEAR_NPC = 6;

    /**
     * Les terrains, du plus près au plus loin du centre : d'abord à côté des PNJ, puis le tour de l'île.
     * L'île du village est ainsi juste assez grande pour ses habitants.
     *
     * @return list<int>
     */
    private static function plots(): array
    {
        return [...range(self::MAX, self::MAX + self::NEAR_NPC - 1), ...range(0, self::MAX - 1)];
    }

    /** Rapproche les maisons les plus loin des places libres plus près du centre : l'île rétrécit quand il y a moins d'habitants. */
    public static function tighten(int $vid): void
    {
        $rank = array_flip(self::plots());
        $houses = DB::table('village_members')->where('village_id', $vid)->lockForUpdate()->get(['id', 'slot'])->sortBy(fn ($m) => $rank[(int) $m->slot])->values();
        $places = array_slice(self::plots(), 0, $houses->count());
        $free = array_values(array_diff($places, $houses->map(fn ($m) => (int) $m->slot)->all()));
        foreach ($houses->reject(fn ($m) => in_array((int) $m->slot, $places, true))->values() as $i => $m) {
            DB::table('village_members')->where('id', $m->id)->update(['slot' => $free[$i], 'want_slot' => null, 'updated_at' => now()]);
        }
    }

    public const STALLS = 5;

    public const KINDS = ['weapon', 'ore', 'res', 'potion', 'mount', 'pet'];

    public const EMBLEMS = ['🏘️', '🦁', '🐉', '🦅', '🐺', '🌲', '⚓', '⚔️', '🛡️', '👑', '⭐', '🌙', '🔥', '❄️', '🌸', '🍀'];

    public const WEEK_GOLD = 20000;

    /** Niveau du village selon son expérience (monstres battus et ventes des habitants), au plus 30. */
    public static function level(int $xp): int
    {
        return min(30, 1 + (int) floor(sqrt($xp / 200)));
    }

    private static function week(): int
    {
        return (int) now()->format('oW');
    }

    /** Le chef (fondateur ou successeur) et ses adjoints dirigent le village. */
    private function lead(object $m): bool
    {
        return (bool) $m->adjoint || (int) DB::table('villages')->where('id', $m->village_id)->value('owner_id') === (int) $m->user_id;
    }

    private function messages(int $vid, bool $book): array
    {
        return DB::table('village_messages')->join('users', 'users.id', '=', 'village_messages.user_id')->where('village_id', $vid)->where('book', $book)
            ->orderByDesc('village_messages.id')->limit(30)->get(['village_messages.id', 'users.pseudo', 'village_messages.text', 'village_messages.created_at'])
            ->reverse()->map(fn ($r) => ['id' => (int) $r->id, 'pseudo' => $r->pseudo, 'text' => $r->text, 'at' => Carbon::parse($r->created_at)->getTimestampMs()])->values()->all();
    }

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
            return ['village' => null, 'invites' => $invites, 'max' => self::MAX, 'allowed' => $this->allowed($uid), 'earned' => 0];
        }
        $v = DB::table('villages')->where('id', $m->village_id)->first();
        $ratings = DB::table('village_ratings')->where('village_id', $v->id)->get();
        $members = DB::table('village_members')->join('users', 'users.id', '=', 'village_members.user_id')
            ->where('village_id', $v->id)->orderBy('village_members.id')->get(['users.id', 'users.pseudo', 'village_members.slot', 'village_members.house', 'village_members.adjoint'])
            ->map(function ($r) use ($ratings, $uid) {
                $got = $ratings->where('target_id', $r->id);
                $mine = $ratings->first(fn ($x) => (int) $x->rater_id === $uid && (int) $x->target_id === (int) $r->id);
                $house = json_decode((string) $r->house, true);

                return ['id' => (int) $r->id, 'pseudo' => $r->pseudo, 'slot' => (int) $r->slot, 'house' => is_array($house) ? (object) $house : (object) [], 'adjoint' => (bool) $r->adjoint,
                    'stars' => $got->count() ? round($got->avg('stars'), 1) : null, 'votes' => $got->count(), 'mine' => $mine ? (int) $mine->stars : null];
            })->all();
        $pending = DB::table('village_invites')->join('users', 'users.id', '=', 'village_invites.user_id')
            ->where('village_id', $v->id)->orderBy('village_invites.id')->pluck('users.pseudo')->all();

        $passes = DB::table('village_passes')->join('users', 'users.id', '=', 'village_passes.user_id')->where('village_id', $v->id)
            ->where(fn ($q) => $q->where('permanent', true)->orWhere('expires_at', '>', now()))->orderBy('users.pseudo')
            ->get(['users.pseudo', 'village_passes.permanent', 'village_passes.expires_at'])
            ->map(fn ($p) => ['pseudo' => $p->pseudo, 'permanent' => (bool) $p->permanent, 'until' => $p->permanent ? null : Carbon::parse($p->expires_at)->getTimestampMs()])->all();

        $bank = json_decode((string) $v->bank, true) ?: ['gold' => 0, 'items' => []];
        $wk = (int) $v->week === self::week() ? (int) $v->week_kills : 0;
        $week = ['kills' => $wk, 'target' => max(500, 150 * count($members)), 'gold' => self::WEEK_GOLD, 'claimed' => (int) $m->claimed_week === self::week() || WeekClaims::taken($uid, 'village', self::week())];

        $chef = (int) $v->owner_id === $uid;
        $moves = $chef ? DB::table('village_members')->join('users', 'users.id', '=', 'village_members.user_id')->where('village_id', $v->id)->whereNotNull('want_slot')
            ->orderBy('village_members.updated_at')->get(['users.id', 'users.pseudo', 'village_members.slot', 'village_members.want_slot'])
            ->map(fn ($r) => ['id' => (int) $r->id, 'pseudo' => $r->pseudo, 'from' => (int) $r->slot, 'to' => (int) $r->want_slot])->all() : [];

        return ['village' => $this->payload($v) + ['owner' => (int) $v->owner_id, 'members' => $members, 'pending' => $pending, 'passes' => $passes, 'moves' => $moves,
            'want' => $m->want_slot === null ? null : (int) $m->want_slot,
            'lead' => $this->lead($m), 'requests' => $this->lead($m) ? DB::table('village_requests')->join('users', 'users.id', '=', 'village_requests.user_id')
                ->where('village_id', $v->id)->orderBy('village_requests.id')->get(['users.id', 'users.pseudo'])->map(fn ($r) => ['id' => (int) $r->id, 'pseudo' => $r->pseudo])->all() : [],
            'bank' => $bank, 'xp' => (int) $v->xp, 'week' => $week, 'chat' => $this->messages((int) $v->id, false)],
            'invites' => $invites, 'max' => self::MAX, 'allowed' => $this->allowed($uid), 'earned' => (int) $m->earned];
    }

    private function fail(string $msg, int $code, int $uid): JsonResponse
    {
        return response()->json(['message' => $msg] + $this->view($uid), $code);
    }

    public function show(Request $request): JsonResponse
    {
        try {
            return response()->json($this->view((int) $request->user()->id));
        } catch (\Throwable $e) {
            // 2.231.2 : le jeu affiche la cause aux admins (base de données pas à jour…) au lieu d'un simple « Server Error »
            report($e);

            $why = $request->user()->isAdmin() ? mb_substr(class_basename($e).' : '.$e->getMessage(), 0, 200) : 'Le village ne répond pas : réessaie plus tard.'; // la cause exacte parle de la base de données : pour les admins seulement

            return response()->json(['message' => $why], 500);
        }
    }

    /** Fonder un village : on en devient le premier membre. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['name' => ['required', 'string', 'min:2', 'max:32']]);
        $uid = (int) $request->user()->id;
        if ($this->membership($uid)) {
            return $this->fail('Tu es déjà dans un village : quitte-le d’abord', 409, $uid);
        }
        if ($stop = ChatFilterController::check($request->user(), $data['name'], 'mot')) {
            return $stop;
        }
        DB::transaction(function () use ($data, $uid) {
            $id = DB::table('villages')->insertGetId(['name' => trim(strip_tags($data['name'])) ?: 'Village', 'owner_id' => $uid, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('village_members')->insert(['village_id' => $id, 'user_id' => $uid, 'slot' => self::plots()[0], 'created_at' => now(), 'updated_at' => now()]);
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
        if (! $this->lead($m)) {
            return $this->fail('Seuls le chef et ses adjoints peuvent faire ça', 403, $uid);
        }
        if ($to === $uid || ! $this->areFriends($uid, $to)) {
            return $this->fail('Tu ne peux inviter que tes amis', 403, $uid);
        }
        if ($this->membership($to)) {
            return $this->fail('Ce joueur est déjà dans un village', 409, $uid);
        }
        if (DB::table('village_members')->where('village_id', $m->village_id)->count() >= self::MAX) {
            return $this->fail('Le village est complet (50 maisons)', 409, $uid);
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
        $ok = $this->addMember($vid, $uid);
        if (! $ok) {
            return $this->fail('Le village est complet (50 maisons)', 409, $uid);
        }

        return response()->json($this->view($uid));
    }

    /** Un nouvel habitant prend la place libre la plus près du centre du village ; ses autres invitations et demandes sont effacées. */
    private function addMember(int $vid, int $uid): bool
    {
        return DB::transaction(function () use ($vid, $uid) {
            DB::table('villages')->where('id', $vid)->lockForUpdate()->first();
            $used = DB::table('village_members')->where('village_id', $vid)->pluck('slot')->map(fn ($s) => (int) $s)->all();
            $free = array_values(array_diff(self::plots(), $used));
            if (count($used) >= self::MAX) {
                return false;
            }
            DB::table('village_members')->insert(['village_id' => $vid, 'user_id' => $uid, 'slot' => $free[0], 'created_at' => now(), 'updated_at' => now()]);
            DB::table('village_invites')->where('user_id', $uid)->delete();
            DB::table('village_requests')->where('user_id', $uid)->delete();

            return true;
        });
    }

    /** La liste des villages, pour demander à en rejoindre un. */
    public function index(Request $request): JsonResponse
    {
        $uid = (int) $request->user()->id;
        $mine = DB::table('village_requests')->where('user_id', $uid)->pluck('village_id')->map(fn ($i) => (int) $i)->all();
        $counts = DB::table('village_members')->selectRaw('village_id, count(*) as n')->groupBy('village_id')->pluck('n', 'village_id');
        $list = DB::table('villages')->join('users', 'users.id', '=', 'villages.owner_id')->orderBy('villages.name')->limit(200)
            ->get(['villages.id', 'villages.name', 'villages.emblem', 'villages.xp', 'users.pseudo as chef'])
            ->map(fn ($v) => ['id' => (int) $v->id, 'name' => $v->name, 'emblem' => $v->emblem ?: '🏘️', 'level' => self::level((int) $v->xp), 'chef' => $v->chef,
                'members' => (int) ($counts[$v->id] ?? 0), 'asked' => in_array((int) $v->id, $mine, true)])
            ->sortByDesc('members')->values()->all();

        return response()->json(['villages' => $list, 'max' => self::MAX]);
    }

    /** Demander à rejoindre un village : le chef et ses adjoints reçoivent la demande. */
    public function ask(Request $request): JsonResponse
    {
        $data = $request->validate(['village' => ['required', 'integer']]);
        $uid = (int) $request->user()->id;
        if ($this->membership($uid)) {
            return $this->fail('Tu es déjà dans un village : quitte-le d’abord', 409, $uid);
        }
        if (! DB::table('villages')->where('id', $data['village'])->exists()) {
            return $this->fail('Ce village n’existe plus', 404, $uid);
        }
        DB::table('village_requests')->insertOrIgnore(['village_id' => $data['village'], 'user_id' => $uid, 'created_at' => now(), 'updated_at' => now()]);

        return response()->json($this->view($uid));
    }

    /** Le chef ou un adjoint accepte ou refuse une demande. */
    public function answer(Request $request): JsonResponse
    {
        $data = $request->validate(['user' => ['required', 'integer'], 'ok' => ['required', 'boolean']]);
        $uid = (int) $request->user()->id;
        $m = $this->membership($uid);
        if (! $m || ! $this->lead($m)) {
            return $this->fail('Seuls le chef et ses adjoints peuvent faire ça', 403, $uid);
        }
        $q = DB::table('village_requests')->where('village_id', $m->village_id)->where('user_id', (int) $data['user']);
        if (! $q->exists()) {
            return $this->fail('Cette demande n’existe plus', 404, $uid);
        }
        if (! $data['ok']) {
            $q->delete();

            return response()->json($this->view($uid));
        }
        if ($this->membership((int) $data['user'])) {
            $q->delete();

            return $this->fail('Ce joueur est déjà dans un village', 409, $uid);
        }
        if (! $this->addMember((int) $m->village_id, (int) $data['user'])) {
            return $this->fail('Le village est complet (50 maisons)', 409, $uid);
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
        [$items, $gold] = $this->remove($m);

        return response()->json(['items' => $items, 'gold' => $gold] + $this->view($uid));
    }

    /**
     * Un habitant part (ou est renvoyé) : son stand ferme, ses notes partent ; le chef parti est remplacé.
     *
     * @return array{0: array, 1: int} ses objets invendus et l'argent de ses ventes (une seule fois, même si deux demandes arrivent ensemble)
     */
    private function remove(object $m): array
    {
        return DB::transaction(function () use ($m) {
            $vid = (int) $m->village_id;
            $uid = (int) $m->user_id;
            $st = DB::table('village_stalls')->where('village_id', $vid)->where('user_id', $uid)->lockForUpdate()->first();
            $gold = (int) DB::table('village_members')->where('id', $m->id)->lockForUpdate()->value('earned');
            if (! DB::table('village_members')->where('id', $m->id)->delete()) {
                return [[], 0];
            }
            DB::table('village_stalls')->where('village_id', $vid)->where('user_id', $uid)->delete();
            DB::table('village_ratings')->where('village_id', $vid)->where(fn ($q) => $q->where('rater_id', $uid)->orWhere('target_id', $uid))->delete();
            $next = DB::table('village_members')->where('village_id', $vid)->orderByDesc('adjoint')->orderBy('id')->first();
            if (! $next) {
                DB::table('villages')->where('id', $vid)->delete();
            } elseif ((int) DB::table('villages')->where('id', $vid)->value('owner_id') === $uid) {
                DB::table('villages')->where('id', $vid)->update(['owner_id' => $next->user_id, 'updated_at' => now()]);
            }

            self::tighten($vid);

            return [$st ? json_decode($st->items, true) : [], $gold];
        });
    }

    /** Son compte est supprimé : le village reste aux autres habitants. */
    public static function removeUser(int $uid): void
    {
        $me = new self;
        if ($m = $me->membership($uid)) {
            $me->remove($m);
        }
    }

    /** Le chef ou un adjoint renvoie un habitant (jamais le chef). */
    public function kick(Request $request): JsonResponse
    {
        $data = $request->validate(['user' => ['required', 'integer']]);
        $uid = (int) $request->user()->id;
        $m = $this->membership($uid);
        $t = $this->membership((int) $data['user']);
        if (! $m || ! $t || (int) $t->village_id !== (int) $m->village_id) {
            return $this->fail('Ce joueur n’est pas dans ton village', 404, $uid);
        }
        $owner = (int) DB::table('villages')->where('id', $m->village_id)->value('owner_id');
        if (! $this->lead($m) || (int) $t->user_id === $owner || (int) $t->user_id === $uid || ($t->adjoint && $owner !== $uid)) {
            return $this->fail('Tu ne peux pas renvoyer cet habitant', 403, $uid);
        }
        [$items, $gold] = $this->remove($t);
        if ($items || $gold) {
            $this->bankAdd((int) $m->village_id, $gold, $items); // ses objets invendus et ses gains vont au coffre commun
        }

        return response()->json($this->view($uid));
    }

    /** Le chef nomme ou retire un adjoint. */
    public function role(Request $request): JsonResponse
    {
        $data = $request->validate(['user' => ['required', 'integer'], 'adjoint' => ['required', 'boolean']]);
        $uid = (int) $request->user()->id;
        $m = $this->membership($uid);
        if (! $m || (int) DB::table('villages')->where('id', $m->village_id)->value('owner_id') !== $uid) {
            return $this->fail('Seul le chef du village peut nommer des adjoints', 403, $uid);
        }
        $n = DB::table('village_members')->where('village_id', $m->village_id)->where('user_id', (int) $data['user'])->where('user_id', '!=', $uid)->update(['adjoint' => $data['adjoint']]);
        if (! $n) {
            return $this->fail('Ce joueur n’est pas dans ton village', 404, $uid);
        }

        return response()->json($this->view($uid));
    }

    /** Déplacer sa maison sur un terrain libre : le chef le fait tout de suite, les autres habitants le demandent au chef. */
    public function move(Request $request): JsonResponse
    {
        $data = $request->validate(['slot' => ['required', 'integer', 'min:0', 'max:'.(self::MAX + self::NEAR_NPC - 1)]]); // 2.240 : + les terrains à côté des maisons des PNJ
        $uid = (int) $request->user()->id;
        $m = $this->membership($uid);
        if (! $m) {
            return $this->fail('Tu n’es dans aucun village', 404, $uid);
        }
        $slot = (int) $data['slot'];
        if (DB::table('village_members')->where('village_id', $m->village_id)->where('slot', $slot)->exists()) {
            return $this->fail('Ce terrain est déjà pris', 409, $uid);
        }
        $chef = (int) DB::table('villages')->where('id', $m->village_id)->value('owner_id') === $uid;
        DB::table('village_members')->where('id', $m->id)->update($chef ? ['slot' => $slot, 'want_slot' => null, 'updated_at' => now()] : ['want_slot' => $slot, 'updated_at' => now()]);

        return response()->json(['moved' => $chef] + $this->view($uid));
    }

    /** Annuler sa demande de déménagement. */
    public function moveCancel(Request $request): JsonResponse
    {
        $uid = (int) $request->user()->id;
        DB::table('village_members')->where('user_id', $uid)->update(['want_slot' => null]);

        return response()->json($this->view($uid));
    }

    /** Le chef accepte ou refuse qu'un habitant déplace sa maison. */
    public function moveAnswer(Request $request): JsonResponse
    {
        $data = $request->validate(['user' => ['required', 'integer'], 'ok' => ['required', 'boolean']]);
        $uid = (int) $request->user()->id;
        $m = $this->membership($uid);
        if (! $m || (int) DB::table('villages')->where('id', $m->village_id)->value('owner_id') !== $uid) {
            return $this->fail('Seul le chef du village peut accepter un déménagement', 403, $uid);
        }
        $o = DB::table('village_members')->where('village_id', $m->village_id)->where('user_id', (int) $data['user'])->whereNotNull('want_slot')->first();
        if (! $o) {
            return $this->fail('Cette demande n’existe plus', 404, $uid);
        }
        $q = DB::table('village_members')->where('id', $o->id);
        if (! $data['ok']) {
            $q->update(['want_slot' => null]);

            return response()->json($this->view($uid));
        }
        if (DB::table('village_members')->where('village_id', $m->village_id)->where('slot', $o->want_slot)->exists()) {
            $q->update(['want_slot' => null]);

            return $this->fail('Ce terrain est déjà pris', 409, $uid);
        }
        $q->update(['slot' => $o->want_slot, 'want_slot' => null, 'updated_at' => now()]);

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

    /** Nom, id et stands du marché : ce que voient aussi les visiteurs autorisés. */
    private function payload(object $v): array
    {
        $stalls = DB::table('village_stalls')->join('users', 'users.id', '=', 'village_stalls.user_id')->where('village_id', $v->id)->orderBy('slot')
            ->get(['village_stalls.slot', 'users.pseudo', 'village_stalls.items'])
            ->map(fn ($r) => ['slot' => (int) $r->slot, 'pseudo' => $r->pseudo, 'items' => json_decode($r->items, true)])->all();

        return ['id' => (int) $v->id, 'name' => $v->name, 'stalls' => $stalls, 'level' => self::level((int) $v->xp), 'emblem' => $v->emblem ?: '🏘️', 'color' => $v->color ?: '#7b6cff',
            'book' => $this->messages((int) $v->id, true)];
    }

    /** Villages où ce joueur peut aller sans en être habitant (autorisation pour une visite ou permanente). */
    private function allowed(int $uid): array
    {
        return DB::table('village_passes')->join('villages', 'villages.id', '=', 'village_passes.village_id')->where('village_passes.user_id', $uid)
            ->where(fn ($q) => $q->where('permanent', true)->orWhere('expires_at', '>', now()))->orderBy('villages.name')
            ->get(['villages.id', 'villages.name', 'village_passes.permanent'])->map(fn ($r) => ['id' => (int) $r->id, 'name' => $r->name, 'permanent' => (bool) $r->permanent])->all();
    }

    private function canSee(int $uid, int $vid): bool
    {
        return DB::table('village_members')->where('village_id', $vid)->where('user_id', $uid)->exists()
            || DB::table('village_passes')->where('village_id', $vid)->where('user_id', $uid)->where(fn ($q) => $q->where('permanent', true)->orWhere('expires_at', '>', now()))->exists();
    }

    /** Un habitant autorise un joueur à venir sur l'île : pour une visite (24 heures) ou pour toujours. */
    public function pass(Request $request): JsonResponse
    {
        $data = $request->validate(['pseudo' => ['required', 'string', 'max:32'], 'permanent' => ['required', 'boolean']]);
        $uid = (int) $request->user()->id;
        $m = $this->membership($uid);
        if (! $m) {
            return $this->fail('Tu n’es dans aucun village', 404, $uid);
        }
        if (! $this->lead($m)) {
            return $this->fail('Seuls le chef et ses adjoints peuvent faire ça', 403, $uid);
        }
        $to = DB::table('users')->whereRaw('lower(pseudo) = ?', [mb_strtolower(trim($data['pseudo']))])->value('id');
        if (! $to) {
            return $this->fail('Joueur introuvable', 404, $uid);
        }
        if (DB::table('village_members')->where('village_id', $m->village_id)->where('user_id', $to)->exists()) {
            return $this->fail('Ce joueur habite déjà le village', 409, $uid);
        }
        DB::table('village_passes')->updateOrInsert(['village_id' => $m->village_id, 'user_id' => $to],
            ['by_id' => $uid, 'permanent' => $data['permanent'], 'expires_at' => $data['permanent'] ? null : now()->addDay(), 'updated_at' => now(), 'created_at' => now()]);

        return response()->json($this->view($uid));
    }

    public function unpass(Request $request): JsonResponse
    {
        $data = $request->validate(['pseudo' => ['required', 'string', 'max:32']]);
        $uid = (int) $request->user()->id;
        $m = $this->membership($uid);
        if (! $m) {
            return $this->fail('Tu n’es dans aucun village', 404, $uid);
        }
        if (! $this->lead($m)) {
            return $this->fail('Seuls le chef et ses adjoints peuvent faire ça', 403, $uid);
        }
        $to = DB::table('users')->whereRaw('lower(pseudo) = ?', [mb_strtolower(trim($data['pseudo']))])->value('id');
        DB::table('village_passes')->where('village_id', $m->village_id)->where('user_id', (int) $to)->delete();

        return response()->json($this->view($uid));
    }

    /** L'île d'un village, pour un habitant ou un visiteur autorisé : maisons, stands du marché. */
    public function guest(Request $request, int $id): JsonResponse
    {
        $uid = (int) $request->user()->id;
        $v = DB::table('villages')->where('id', $id)->first();
        if (! $v || ! $this->canSee($uid, $id)) {
            return response()->json(['message' => 'Il te faut l’autorisation d’un habitant pour aller sur l’île de ce village'], 403);
        }
        $members = DB::table('village_members')->join('users', 'users.id', '=', 'village_members.user_id')->where('village_id', $id)->orderBy('village_members.id')
            ->get(['users.id', 'users.pseudo', 'village_members.slot', 'village_members.house'])
            ->map(fn ($r) => ['id' => (int) $r->id, 'pseudo' => $r->pseudo, 'slot' => (int) $r->slot, 'house' => (object) (json_decode((string) $r->house, true) ?: [])])->all();

        return response()->json(['village' => $this->payload($v) + ['owner' => (int) $v->owner_id, 'members' => $members]]);
    }

    /** Les tableaux des meilleurs joueurs du village (niveau, force, argent), comme ceux de l'Île de départ. */
    public function board(Request $request, int $id): JsonResponse
    {
        $uid = (int) $request->user()->id;
        if (! $this->canSee($uid, $id)) {
            return response()->json(['message' => 'Il te faut l’autorisation d’un habitant pour aller sur l’île de ce village'], 403);
        }
        $rows = DB::table('village_members')->join('users', 'users.id', '=', 'village_members.user_id')->leftJoin('game_saves', 'game_saves.user_id', '=', 'users.id')
            ->where('village_id', $id)->get(['users.pseudo', 'game_saves.data'])
            ->map(function ($r) {
                $s = json_decode((string) $r->data, true) ?: [];

                return ['pseudo' => $r->pseudo, 'level' => (int) ($s['level'] ?? 1), 'power' => SaveRead::num($s['power'] ?? 0), 'gold' => SaveRead::num($s['gold'] ?? 0)];
            });
        $top = fn (string $k) => $rows->sortByDesc($k)->take(5)->map(fn ($r) => ['pseudo' => $r['pseudo'], 'value' => $r[$k]])->values()->all();

        return response()->json(['level' => $top('level'), 'power' => $top('power'), 'gold' => $top('gold')]);
    }

    /** Un habitant confie ses objets au marchand d'un des 5 stands : ils restent en vente jusqu'à ce qu'il les reprenne ou que tout soit vendu. */
    public function stallOpen(Request $request): JsonResponse
    {
        $data = $request->validate([
            'slot' => ['required', 'integer', 'min:0', 'max:'.(self::STALLS - 1)],
            'items' => ['required', 'array', 'min:1', 'max:6'],
            'items.*.kind' => ['required', 'string', 'in:'.implode(',', self::KINDS)],
            'items.*.key' => ['required', 'string', 'regex:/^[a-z0-9_]{1,64}$/'],
            'items.*.level' => ['required', 'integer', 'min:1', 'max:9999'],
            'items.*.qty' => ['required', 'integer', 'min:1', 'max:9999'],
            'items.*.price' => ['required', 'integer', 'min:1', 'max:1000000000'],
        ]);
        if ($stop = Perms::deny($request->user(), 'vendre') ?? Perms::denyItems($request->user(), 'vendre', $data['items'])) {
            return $stop;
        }
        $uid = (int) $request->user()->id;
        $m = $this->membership($uid);
        if (! $m) {
            return $this->fail('Tu n’es dans aucun village', 404, $uid);
        }
        if (DB::table('village_stalls')->where('village_id', $m->village_id)->where('user_id', $uid)->exists()) {
            return $this->fail('Tu as déjà un stand au marché', 409, $uid);
        }
        $items = array_map(fn ($i) => ['kind' => $i['kind'], 'key' => $i['key'], 'level' => (int) $i['level'], 'qty' => (int) $i['qty'], 'price' => (int) $i['price']], $data['items']);
        $led = DB::transaction(fn () => DB::table('village_stalls')->insertOrIgnore(['village_id' => $m->village_id, 'slot' => $data['slot'], 'user_id' => $uid, 'items' => json_encode($items), 'created_at' => now(), 'updated_at' => now()])
            ? Wallet::pay($request->user(), items: $items) : 0);
        if (! $led) {
            return $this->fail('Ce stand est déjà pris', 409, $uid);
        }

        return response()->json(['led' => $led] + $this->view($uid), 201);
    }

    /** Reprendre ses objets invendus (le stand se libère). */
    public function stallClose(Request $request): JsonResponse
    {
        $uid = (int) $request->user()->id;
        $items = DB::transaction(function () use ($uid) {
            $st = DB::table('village_stalls')->where('user_id', $uid)->lockForUpdate()->first(); // verrou : rien ne se vend pendant qu'il ferme

            return $st && DB::table('village_stalls')->where('id', $st->id)->delete() ? json_decode($st->items, true) : null;
        });
        if ($items === null) {
            return $this->fail('Tu n’as pas de stand au marché', 404, $uid);
        }

        return response()->json(['items' => $items] + $this->view($uid));
    }

    /** Acheter à un stand : le prix va à l'habitant qui vend (il le récupère quand il veut). */
    public function stallBuy(Request $request): JsonResponse
    {
        if ($stop = Perms::deny($request->user(), 'acheter')) {
            return $stop;
        }
        $data = $request->validate(['village' => ['required', 'integer'], 'slot' => ['required', 'integer'], 'idx' => ['required', 'integer', 'min:0'], 'qty' => ['required', 'integer', 'min:1', 'max:9999']]);
        $uid = (int) $request->user()->id;
        if (! $this->canSee($uid, (int) $data['village'])) {
            return response()->json(['message' => 'Il te faut l’autorisation d’un habitant pour aller sur l’île de ce village'], 403);
        }
        $res = DB::transaction(function () use ($request, $data, $uid) {
            $st = DB::table('village_stalls')->where('village_id', $data['village'])->where('slot', $data['slot'])->lockForUpdate()->first();
            $items = $st ? json_decode($st->items, true) : [];
            $it = $items[$data['idx']] ?? null;
            if (! $it || $it['qty'] < $data['qty']) {
                return 'Cet objet n’est plus en vente';
            }
            if ((int) $st->user_id === $uid) {
                return 'Tu ne peux pas acheter à ton propre stand';
            }
            if ($stop = Perms::denyItems($request->user(), 'acheter', [$it])) {
                return $stop;
            }
            $cost = $it['price'] * $data['qty'];
            $led = Wallet::pay($request->user(), $cost);
            $items[$data['idx']]['qty'] -= $data['qty'];
            $items = array_values(array_filter($items, fn ($i) => $i['qty'] > 0));
            if ($items) {
                DB::table('village_stalls')->where('id', $st->id)->update(['items' => json_encode($items), 'updated_at' => now()]);
            } else {
                DB::table('village_stalls')->where('id', $st->id)->delete(); // tout est vendu : le stand se libère
            }
            DB::table('village_members')->where('user_id', $st->user_id)->increment('earned', $cost);

            return ['item' => ['kind' => $it['kind'], 'key' => $it['key'], 'level' => $it['level'], 'qty' => $data['qty']], 'cost' => $cost, 'led' => $led];
        });
        if ($res instanceof JsonResponse) {
            return $res;
        }
        if (is_string($res)) {
            return response()->json(['message' => $res], 409);
        }

        return response()->json($res);
    }

    /** Récupérer l'argent des ventes du marché. */
    public function collect(Request $request): JsonResponse
    {
        $uid = (int) $request->user()->id;
        $gold = DB::transaction(function () use ($uid) {
            $gold = (int) DB::table('village_members')->where('user_id', $uid)->lockForUpdate()->value('earned');
            DB::table('village_members')->where('user_id', $uid)->decrement('earned', $gold);

            return $gold;
        });

        return response()->json(['gold' => $gold] + $this->view($uid));
    }

    /** Ajouter de l'argent et des objets au coffre commun (les mêmes objets s'empilent). */
    private function bankAdd(int $vid, int $gold, array $items): array
    {
        return DB::transaction(function () use ($vid, $gold, $items) {
            $v = DB::table('villages')->where('id', $vid)->lockForUpdate()->first();
            $bank = json_decode((string) $v->bank, true) ?: ['gold' => 0, 'items' => []];
            $bank['gold'] += $gold;
            foreach ($items as $it) {
                $k = array_search([$it['kind'], $it['key'], (int) $it['level']], array_map(fn ($b) => [$b['kind'], $b['key'], (int) $b['level']], $bank['items']), true);
                if ($k === false) {
                    $bank['items'][] = ['kind' => $it['kind'], 'key' => $it['key'], 'level' => (int) $it['level'], 'qty' => (int) $it['qty']];
                } else {
                    $bank['items'][$k]['qty'] += (int) $it['qty'];
                }
            }
            DB::table('villages')->where('id', $vid)->update(['bank' => json_encode($bank)]);

            return $bank;
        });
    }

    /** Coffre commun : chaque habitant dépose de l'argent et des objets. */
    public function deposit(Request $request): JsonResponse
    {
        $data = $request->validate([
            'gold' => ['required', 'integer', 'min:0', 'max:1000000000'],
            'items' => ['present', 'array', 'max:6'],
            'items.*.kind' => ['required', 'string', 'in:'.implode(',', self::KINDS)],
            'items.*.key' => ['required', 'string', 'regex:/^[a-z0-9_]{1,64}$/'],
            'items.*.level' => ['required', 'integer', 'min:1', 'max:9999'],
            'items.*.qty' => ['required', 'integer', 'min:1', 'max:9999'],
        ]);
        if (($data['gold'] > 0 || $data['items']) && ($stop = Perms::deny($request->user(), 'donner') ?? Perms::denyItems($request->user(), 'donner', $data['items']))) {
            return $stop;
        }
        $uid = (int) $request->user()->id;
        $m = $this->membership($uid);
        if (! $m) {
            return $this->fail('Tu n’es dans aucun village', 404, $uid);
        }
        $led = DB::transaction(function () use ($request, $m, $data) {
            $this->bankAdd((int) $m->village_id, (int) $data['gold'], $data['items']);

            return Wallet::pay($request->user(), (int) $data['gold'], items: $data['items']);
        });

        return response()->json(['led' => $led] + $this->view($uid));
    }

    /** Le chef et ses adjoints retirent de l'argent ou un objet du coffre commun. */
    public function withdraw(Request $request): JsonResponse
    {
        $data = $request->validate(['gold' => ['required', 'integer', 'min:0'], 'idx' => ['nullable', 'integer', 'min:0'], 'qty' => ['required', 'integer', 'min:0', 'max:9999']]);
        $uid = (int) $request->user()->id;
        $m = $this->membership($uid);
        if (! $m || ! $this->lead($m)) {
            return $this->fail('Seuls le chef et ses adjoints peuvent faire ça', 403, $uid);
        }
        $res = DB::transaction(function () use ($m, $data) {
            $v = DB::table('villages')->where('id', $m->village_id)->lockForUpdate()->first();
            $bank = json_decode((string) $v->bank, true) ?: ['gold' => 0, 'items' => []];
            $it = $data['idx'] !== null ? ($bank['items'][$data['idx']] ?? null) : null;
            if ($data['gold'] > $bank['gold'] || ($data['idx'] !== null && (! $it || $it['qty'] < $data['qty']))) {
                return null;
            }
            $bank['gold'] -= $data['gold'];
            $out = [];
            if ($it && $data['qty'] > 0) {
                $out[] = ['kind' => $it['kind'], 'key' => $it['key'], 'level' => $it['level'], 'qty' => $data['qty']];
                $bank['items'][$data['idx']]['qty'] -= $data['qty'];
                $bank['items'] = array_values(array_filter($bank['items'], fn ($b) => $b['qty'] > 0));
            }
            DB::table('villages')->where('id', $v->id)->update(['bank' => json_encode($bank)]);

            return ['gold' => $data['gold'], 'items' => $out];
        });
        if (! $res) {
            return $this->fail('Il n’y a pas assez dans le coffre', 409, $uid);
        }

        return response()->json($res + $this->view($uid));
    }

    /** Le jeu compte les monstres battus et l'argent des ventes des habitants : niveau du village et défi de la semaine. */
    public function xp(Request $request): JsonResponse
    {
        $data = $request->validate(['kills' => ['required', 'integer', 'min:0', 'max:500'], 'sold' => ['required', 'integer', 'min:0', 'max:10000000']]);
        $uid = (int) $request->user()->id;
        $m = $this->membership($uid);
        if (! $m) {
            return $this->fail('Tu n’es dans aucun village', 404, $uid);
        }
        DB::transaction(function () use ($m, $data) {
            $v = DB::table('villages')->where('id', $m->village_id)->lockForUpdate()->first(); // verrou : deux habitants en même temps comptent tous les deux
            $week = self::week();
            DB::table('villages')->where('id', $v->id)->update([
                'xp' => (int) $v->xp + $data['kills'] * 2 + intdiv($data['sold'], 1000),
                'week' => $week, 'week_kills' => ((int) $v->week === $week ? (int) $v->week_kills : 0) + $data['kills'],
            ]);
        });

        return response()->json($this->view($uid));
    }

    /** Défi de la semaine réussi : chaque habitant récupère sa récompense une fois par semaine. */
    public function claim(Request $request): JsonResponse
    {
        $uid = (int) $request->user()->id;
        $m = $this->membership($uid);
        if (! $m) {
            return $this->fail('Tu n’es dans aucun village', 404, $uid);
        }
        $week = $this->view($uid)['village']['week'];
        if ($week['claimed'] || $week['kills'] < $week['target'] || ! WeekClaims::take($uid, 'village', self::week())) {
            return $this->fail('Le défi de la semaine n’est pas encore réussi', 409, $uid);
        }
        DB::table('village_members')->where('id', $m->id)->update(['claimed_week' => self::week()]);

        return response()->json(['gold' => self::WEEK_GOLD] + $this->view($uid));
    }

    /** Le chef et ses adjoints choisissent le blason (symbole et couleur) du village. */
    public function emblem(Request $request): JsonResponse
    {
        $data = $request->validate(['emblem' => ['required', 'string', 'in:'.implode(',', self::EMBLEMS)], 'color' => ['required', 'string', 'regex:/^#[0-9a-fA-F]{6}$/']]);
        $uid = (int) $request->user()->id;
        $m = $this->membership($uid);
        if (! $m || ! $this->lead($m)) {
            return $this->fail('Seuls le chef et ses adjoints peuvent faire ça', 403, $uid);
        }
        DB::table('villages')->where('id', $m->village_id)->update(['emblem' => $data['emblem'], 'color' => $data['color']]);

        return response()->json($this->view($uid));
    }

    /** Tchat du village (habitants) et livre d'or (visiteurs autorisés). */
    public function chat(Request $request): JsonResponse
    {
        $data = $request->validate(['text' => ['required', 'string', 'min:1', 'max:300'], 'village' => ['nullable', 'integer']]);
        $uid = (int) $request->user()->id;
        $m = $this->membership($uid);
        $vid = (int) ($data['village'] ?? 0);
        $book = $vid && (! $m || (int) $m->village_id !== $vid);
        if ($book ? ! $this->canSee($uid, $vid) : ! $m) {
            return $this->fail($book ? 'Il te faut l’autorisation d’un habitant pour aller sur l’île de ce village' : 'Tu n’es dans aucun village', 403, $uid);
        }
        if ($stop = Perms::deny($request->user(), 'tchat') ?? ChatFilterController::check($request->user(), $data['text'], 'village')) {
            return $stop;
        }
        DB::table('village_messages')->insert(['village_id' => $book ? $vid : $m->village_id, 'user_id' => $uid, 'book' => $book, 'text' => trim(strip_tags($data['text'])) ?: '…', 'created_at' => now(), 'updated_at' => now()]);

        return response()->json($this->view($uid) + ['book' => $book ? $this->messages($vid, true) : null]);
    }
}
