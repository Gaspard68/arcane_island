<?php

namespace App\Http\Controllers;

use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Les monstres qui ont battu un joueur : ils gagnent un nom, un niveau et une prime.
 * Seuls ses amis, les habitants de son village et les membres de sa guilde peuvent le venger.
 */
class NemesisController extends Controller
{
    public const NAMES = ['Grondar', 'Croquetout', 'Morgul', 'Balafre', 'Tornak', 'Griffenoire', 'Ragnok', 'Mâchefer', 'Zarkos', 'Brisefer', 'Ombrak', 'Durcroc'];

    public const PER_PLAYER = 3; // monstres encore debout par joueur battu

    public const DAYS = 7;

    public const PER_DAY = 5; // vengeances payées par jour

    private static function bounty(int $level): int
    {
        return 300 + 200 * min(20, $level);
    }

    private static function alive(): Builder
    {
        return DB::table('nemeses')->whereNull('slain_at')->where('nemeses.updated_at', '>', now()->subDays(self::DAYS));
    }

    /** Les joueurs que je peux venger : [numéro => ami, village ou guilde]. */
    private static function mine(int $me): array
    {
        $out = [];
        foreach (['guilde' => ['guild_members', 'guild_id'], 'village' => ['village_members', 'village_id']] as $why => [$table, $col]) {
            $of = DB::table($table)->where('user_id', $me)->value($col);
            foreach ($of ? DB::table($table)->where($col, $of)->pluck('user_id') : [] as $id) {
                $out[(int) $id] = $why;
            }
        }
        foreach (DB::table('friendships')->where('status', 'accepted')->where(fn ($q) => $q->where('user_id', $me)->orWhere('friend_id', $me))->get() as $f) {
            $out[(int) ((int) $f->user_id === $me ? $f->friend_id : $f->user_id)] = 'ami';
        }
        unset($out[$me]);

        return $out;
    }

    public function index(Request $request): JsonResponse
    {
        $me = (int) $request->user()->id;
        $who = self::mine($me);
        $rows = self::alive()->join('users', 'users.id', '=', 'nemeses.user_id')->whereIn('nemeses.user_id', [$me, ...array_keys($who)])
            ->orderByDesc('level')->orderByDesc('nemeses.id')->limit(60)->get(['nemeses.*', 'users.pseudo']);

        return response()->json(['list' => $rows->map(fn ($n) => [
            'id' => (int) $n->id, 'monster' => $n->monster, 'world' => $n->world, 'name' => $n->name, 'level' => (int) $n->level, 'bounty' => self::bounty((int) $n->level),
            'victim' => $n->pseudo, 'why' => $who[(int) $n->user_id] ?? null, 'until' => Carbon::parse($n->updated_at)->addDays(self::DAYS)->getTimestampMs(),
        ])]);
    }

    /** Un monstre vient de me battre : il monte d'un niveau, ou il devient célèbre. */
    public function store(Request $request): JsonResponse
    {
        $d = $request->validate(['monster' => ['required', 'string', 'regex:/^[a-zA-Z0-9_]{1,60}$/'], 'world' => ['required', 'string', 'regex:/^[a-z0-9_]{1,60}$/']]);
        $me = (int) $request->user()->id;
        $old = self::alive()->where('user_id', $me)->where('monster', $d['monster'])->first();
        if ($old && Carbon::parse($old->updated_at)->gt(now()->subSeconds(20))) {
            return response()->json(['message' => 'Déjà compté'], 409);
        }
        if ($old) {
            DB::table('nemeses')->where('id', $old->id)->update(['level' => min(99, $old->level + 1), 'world' => $d['world'], 'updated_at' => now()]);
        } else {
            $keep = self::alive()->where('user_id', $me)->orderByDesc('updated_at')->orderByDesc('id')->limit(self::PER_PLAYER - 1)->pluck('id');
            DB::table('nemeses')->where('user_id', $me)->whereNull('slain_at')->whereNotIn('id', $keep)->delete();
            DB::table('nemeses')->insert($d + ['user_id' => $me, 'name' => self::NAMES[array_rand(self::NAMES)], 'created_at' => now(), 'updated_at' => now()]);
        }

        return $this->index($request);
    }

    /** Je l'ai battu : la prime est pour moi (par courrier), et le joueur vengé reçoit une lettre. */
    public function slay(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $n = self::alive()->join('users', 'users.id', '=', 'nemeses.user_id')->where('nemeses.id', $id)->first(['nemeses.*', 'users.pseudo']);
        if ($n && ! isset(self::mine((int) $me->id)[(int) $n->user_id])) {
            return response()->json(['message' => 'Tu peux venger seulement tes amis, les habitants de ton village et ta guilde.'], 403);
        }
        // un joueur à la fois : sinon deux demandes au même instant passeraient toutes les deux sous la limite du jour
        $paid = DB::transaction(function () use ($me, $n, $id) {
            DB::table('users')->where('id', $me->id)->lockForUpdate()->value('id');
            $under = DB::table('nemeses')->where('slain_by', $me->id)->where('slain_at', '>', now()->subDay())->count() < self::PER_DAY;

            return $n && DB::table('nemeses')->where('id', $id)->whereNull('slain_at')->update(['slain_by' => $me->id, 'slain_at' => now()]) ? $under : null;
        }, 5);
        if ($paid === null) {
            return response()->json(['message' => 'Quelqu’un l’a déjà battu.'], 404);
        }
        $gold = $paid ? self::bounty((int) $n->level) : 0;
        if ($gold) {
            MailController::deliver((int) $me->id, null, 'Les chasseurs de primes', "⚔️ Tu as vengé {$n->pseudo} en battant {$n->name}. Voici la prime !", $gold);
        }
        MailController::deliver((int) $n->user_id, null, 'Les chasseurs de primes', "⚔️ {$me->pseudo} t’a vengé : {$n->name} est battu !");

        return response()->json(['gold' => $gold, 'victim' => $n->pseudo] + $this->index($request)->getData(true));
    }
}
