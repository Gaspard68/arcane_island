<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\GameEvents;
use App\Support\Perms;
use App\Support\Wallet;
use App\Support\WeekClaims;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * 2.165 : les guildes. Chaque joueur (avec un compte) peut créer une guilde ou en rejoindre une ouverte.
 * Objectif de la semaine : les membres battent des monstres ensemble ; s'il est atteint, chacun récupère une prime.
 */
class GuildController extends Controller
{
    public const MAX_MEMBERS = 30;

    public const PRIZE = 20000; // prime de chaque membre quand l'objectif de la semaine est atteint

    /** Semaine ISO (0 = cette semaine, 1 = la suivante). */
    public static function week(int $ahead = 0): int
    {
        return (int) now()->addWeeks($ahead)->format('oW');
    }

    /** Objectif de la semaine : 800 monstres par membre (entre 2 000 et 10 000). */
    public static function goal(int $members): int
    {
        return max(2000, min(10000, 800 * $members));
    }

    public static function level(int $xp): int
    {
        return 1 + (int) floor(sqrt($xp / 500));
    }

    private function mine(User $me): ?object
    {
        $m = DB::table('guild_members')->where('user_id', $me->id)->first();

        return $m ? (object) ['member' => $m, 'guild' => DB::table('guilds')->where('id', $m->guild_id)->first()] : null;
    }

    /** Prime de la semaine déjà prise (même dans une autre guilde, ou avant de quitter celle-ci et de revenir). */
    private function claimed(object $member): bool
    {
        return (int) $member->claimed_week === self::week() || WeekClaims::taken((int) $member->user_id, 'guilde', self::week());
    }

    /**
     * La guilde vue cette semaine : le planificateur remet les compteurs à zéro quand la semaine change (App\Support\GameEvents::guildWeeks) ;
     * en attendant (moins d'une minute), on la montre déjà à zéro, sans rien écrire.
     */
    private function fresh(object $g): object
    {
        $w = self::week();

        return (int) $g->week === $w ? $g : (object) array_merge((array) $g, ['week' => $w, 'week_kills' => 0]);
    }

    private function summary(object $g, int $members): array
    {
        return ['id' => (int) $g->id, 'name' => $g->name, 'tag' => $g->tag, 'color' => $g->color, 'open' => (bool) $g->open,
            'level' => self::level((int) $g->xp), 'xp' => (int) $g->xp, 'members' => $members, 'week_kills' => (int) $g->week_kills, 'goal' => self::goal($members)];
    }

    /** Ma guilde : membres, tchat, objectif de la semaine, prime à récupérer. */
    public function show(Request $request): JsonResponse
    {
        $me = $request->user();
        $x = $this->mine($me);
        if (! $x) {
            return response()->json(['guild' => null]);
        }
        $g = $this->fresh($x->guild);
        $w = self::week();
        $members = DB::table('guild_members')->join('users', 'users.id', '=', 'guild_members.user_id')->where('guild_id', $g->id)
            ->orderBy('guild_members.id')->get(['users.id', 'users.pseudo', 'guild_members.week', 'guild_members.week_kills']);
        $sum = $this->summary($g, $members->count());
        $done = $sum['week_kills'] >= $sum['goal'];

        return response()->json([
            'guild' => $sum + ['bank' => (int) $g->bank, 'owner' => (int) $g->owner_id === (int) $me->id, 'done' => $done,
                'claimable' => $done && ! $this->claimed($x->member), 'prize' => self::PRIZE],
            'members' => $members->map(fn ($m) => ['pseudo' => $m->pseudo, 'chef' => (int) $m->id === (int) $g->owner_id, 'week_kills' => (int) $m->week === $w ? (int) $m->week_kills : 0])->values(),
            'messages' => DB::table('guild_messages')->where('guild_id', $g->id)->orderByDesc('id')->limit(30)->get(['pseudo', 'text', 'created_at'])->reverse()->values(),
        ]);
    }

    /** Les guildes (les plus fortes d'abord), pour en choisir une à rejoindre. */
    public function index(): JsonResponse
    {
        $counts = DB::table('guild_members')->select('guild_id', DB::raw('count(*) as n'))->groupBy('guild_id')->pluck('n', 'guild_id');
        $list = DB::table('guilds')->orderByDesc('xp')->limit(50)->get()
            ->map(fn ($g) => $this->summary($this->fresh($g), (int) ($counts[$g->id] ?? 0)))->values();

        return response()->json(['guilds' => $list]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:3', 'max:24', 'regex:/^[\pL\pN][\pL\pN \'’-]*$/u', 'unique:guilds,name'],
            'tag' => ['required', 'string', 'min:2', 'max:5', 'regex:/^[A-Z0-9]+$/', 'unique:guilds,tag'],
            'color' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
        ]);
        $me = $request->user();
        if ($this->mine($me)) {
            return response()->json(['message' => 'Tu es déjà dans une guilde : quitte-la d’abord'], 409);
        }
        if ($stop = ChatFilterController::check($me, $data['name'].' '.$data['tag'], 'mot')) {
            return $stop;
        }
        $id = DB::table('guilds')->insertGetId(['name' => trim($data['name']), 'tag' => $data['tag'], 'color' => $data['color'] ?? '#7b6cff', 'owner_id' => $me->id, 'week' => self::week(), 'created_at' => now(), 'updated_at' => now()]);
        DB::table('guild_members')->insert(['guild_id' => $id, 'user_id' => $me->id, 'week' => self::week(), 'created_at' => now(), 'updated_at' => now()]);
        GameEvents::guildRaids(); // son raid de la semaine (et de la suivante) tout de suite, sans attendre le planificateur

        return $this->show($request)->setStatusCode(201);
    }

    public function join(Request $request): JsonResponse
    {
        $data = $request->validate(['tag' => ['required', 'string', 'max:5']]);
        $me = $request->user();
        if ($this->mine($me)) {
            return response()->json(['message' => 'Tu es déjà dans une guilde : quitte-la d’abord'], 409);
        }
        $g = DB::table('guilds')->where('tag', strtoupper($data['tag']))->first();
        if (! $g) {
            return response()->json(['message' => 'Guilde introuvable'], 404);
        }
        if (! $g->open) {
            return response()->json(['message' => 'Cette guilde est fermée'], 403);
        }
        if (DB::table('guild_members')->where('guild_id', $g->id)->count() >= self::MAX_MEMBERS) {
            return response()->json(['message' => 'Cette guilde est pleine ('.self::MAX_MEMBERS.' membres)'], 409);
        }
        DB::table('guild_members')->insert(['guild_id' => $g->id, 'user_id' => $me->id, 'week' => self::week(), 'created_at' => now(), 'updated_at' => now()]);

        return $this->show($request);
    }

    /** Quitter la guilde : si c'était le chef, le plus ancien membre le devient ; si personne ne reste, la guilde disparaît. */
    public function leave(Request $request): JsonResponse
    {
        if (! self::removeMember((int) $request->user()->id)) {
            return response()->json(['message' => 'Tu n’es dans aucune guilde'], 404);
        }

        return response()->json(['guild' => null]);
    }

    /** Un joueur sort de sa guilde (il part, ou son compte est supprimé). false s'il n'en avait pas. */
    public static function removeMember(int $uid): bool
    {
        return DB::transaction(function () use ($uid) {
            $m = DB::table('guild_members')->where('user_id', $uid)->first();
            if (! $m) {
                return false;
            }
            DB::table('guild_members')->where('id', $m->id)->delete();
            $next = DB::table('guild_members')->where('guild_id', $m->guild_id)->orderBy('id')->first();
            $next
                ? DB::table('guilds')->where('id', $m->guild_id)->where('owner_id', $uid)->update(['owner_id' => $next->user_id])
                : DB::table('guilds')->where('id', $m->guild_id)->delete();

            return true;
        });
    }

    /** Le chef : ouvrir ou fermer la guilde, renvoyer un membre. */
    public function manage(Request $request): JsonResponse
    {
        $data = $request->validate(['open' => ['nullable', 'boolean'], 'kick' => ['nullable', 'string', 'max:32']]);
        $me = $request->user();
        $x = $this->mine($me);
        if (! $x || (int) $x->guild->owner_id !== (int) $me->id) {
            return response()->json(['message' => 'Réservé au chef de la guilde'], 403);
        }
        if (array_key_exists('open', $data) && $data['open'] !== null) {
            DB::table('guilds')->where('id', $x->guild->id)->update(['open' => $data['open']]);
        }
        if (! empty($data['kick'])) {
            $u = User::where('pseudo', $data['kick'])->first();
            if (! $u || (int) $u->id === (int) $me->id || ! DB::table('guild_members')->where('guild_id', $x->guild->id)->where('user_id', $u->id)->delete()) {
                return response()->json(['message' => 'Membre introuvable'], 404);
            }
        }

        return $this->show($request);
    }

    public function chat(Request $request): JsonResponse
    {
        $raw = $request->input('text');
        if (! (is_string($raw) && str_starts_with(ltrim($raw), '/')) && ($stop = Perms::deny($request->user(), 'tchat'))) {
            return $stop;
        }
        $data = $request->validate(['text' => ['required', 'string', 'max:200']]);
        $me = $request->user();
        $x = $this->mine($me);
        $text = trim(preg_replace('/\s+/u', ' ', $data['text']));
        if (! $x || $text === '') {
            return response()->json(['message' => $x ? 'Message vide' : 'Tu n’es dans aucune guilde'], $x ? 422 : 404);
        }
        if ($stop = ChatFilterController::check($me, $text)) {
            return $stop; // 2.192 : mot interdit
        }
        DB::table('guild_messages')->insert(['guild_id' => $x->guild->id, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'text' => $text, 'created_at' => now(), 'updated_at' => now()]);

        return $this->show($request)->setStatusCode(201);
    }

    /** Les monstres battus par le joueur depuis son dernier envoi (comptent pour l'objectif de la semaine et le niveau de la guilde). */
    public function kills(Request $request): JsonResponse
    {
        $data = $request->validate(['n' => ['required', 'integer', 'min:1', 'max:500']]);
        $me = $request->user();
        $x = $this->mine($me);
        if (! $x) {
            return response()->json(['guild' => null]);
        }
        $g = $x->guild;
        $w = self::week();
        $n = (int) $data['n'];
        // si le planificateur n'a pas encore remis la semaine à zéro, ce sont les premiers monstres de la nouvelle semaine
        DB::table('guilds')->where('id', $g->id)->update(['week_kills' => DB::raw('case when week = '.$w.' then week_kills + '.$n.' else '.$n.' end'), 'week' => $w, 'xp' => DB::raw('xp + '.$n)]);
        $mk = (int) $x->member->week === $w ? (int) $x->member->week_kills : 0;
        DB::table('guild_members')->where('id', $x->member->id)->update(['week' => $w, 'week_kills' => $mk + (int) $data['n']]);

        return $this->show($request);
    }

    /** Récupérer la prime de la semaine (objectif atteint, une fois par membre et par semaine). */
    public function claim(Request $request): JsonResponse
    {
        $me = $request->user();
        $x = $this->mine($me);
        if (! $x) {
            return response()->json(['message' => 'Tu n’es dans aucune guilde'], 404);
        }
        $g = $this->fresh($x->guild);
        $n = DB::table('guild_members')->where('guild_id', $g->id)->count();
        $w = self::week();
        if ((int) $g->week_kills < self::goal($n) || $this->claimed($x->member) || ! WeekClaims::take((int) $me->id, 'guilde', $w)) {
            return response()->json(['message' => 'Pas de prime à récupérer pour l’instant'], 409);
        }
        DB::table('guild_members')->where('id', $x->member->id)->update(['claimed_week' => $w]);

        return response()->json(['gold' => self::PRIZE]);
    }

    /** Coffre commun : chacun peut y déposer de l'argent ; seul le chef peut en retirer. */
    public function bank(Request $request): JsonResponse
    {
        if (((int) $request->input('deposit', 0) > 0) && ($stop = Perms::deny($request->user(), 'donner'))) {
            return $stop;
        }
        $data = $request->validate(['deposit' => ['nullable', 'integer', 'min:1', 'max:1000000000'], 'withdraw' => ['nullable', 'integer', 'min:1', 'max:1000000000']]);
        $me = $request->user();
        $x = $this->mine($me);
        if (! $x) {
            return response()->json(['message' => 'Tu n’es dans aucune guilde'], 404);
        }
        if (! empty($data['deposit'])) {
            $led = DB::transaction(function () use ($me, $x, $data) {
                DB::table('guilds')->where('id', $x->guild->id)->increment('bank', $data['deposit']);

                return Wallet::pay($me, (int) $data['deposit']);
            });

            return response()->json(['deposited' => (int) $data['deposit'], 'led' => $led] + $this->show($request)->getData(true));
        }
        $n = (int) ($data['withdraw'] ?? 0);
        // « bank >= n » dans la même requête : deux retraits en même temps ne sortent pas deux fois le même argent
        if ((int) $x->guild->owner_id !== (int) $me->id || $n < 1 || ! DB::table('guilds')->where('id', $x->guild->id)->where('bank', '>=', $n)->decrement('bank', $n)) {
            return response()->json(['message' => 'Retrait impossible (réservé au chef, dans la limite du coffre)'], 403);
        }

        return response()->json(['withdrawn' => $n] + $this->show($request)->getData(true));
    }
}
