<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Concours de la semaine (semaine ISO) : la plus belle maison et le plus beau compagnon.
 * Chaque joueur a 1 vote par semaine et par concours (jamais pour lui-même).
 * Les 3 premiers de la semaine dernière récupèrent une fois leur prix : 25 000, 15 000 et 10 000 $.
 */
class ContestController extends Controller
{
    public const CATEGORIES = ['maison', 'compagnon'];

    public const PRIZES = [1 => 25000, 2 => 15000, 3 => 10000];

    public static function week(int $ago = 0): int
    {
        return (int) now()->subWeeks($ago)->format('oW');
    }

    /** Classement d'un concours pour une semaine : [user_id, pseudo, votes], le plus de votes d'abord (à égalité : le premier inscrit). */
    public static function ranking(int $week, string $category, int $limit = 10): array
    {
        return DB::table('contest_votes')->join('users', 'users.id', '=', 'contest_votes.target_id')
            ->where('contest_votes.week', $week)->where('contest_votes.category', $category)
            ->groupBy('contest_votes.target_id', 'users.pseudo')
            ->orderByDesc('votes')->orderBy('contest_votes.target_id')->limit($limit)
            ->get(['contest_votes.target_id', 'users.pseudo', DB::raw('count(*) as votes')])
            ->map(fn ($r) => ['id' => (int) $r->target_id, 'pseudo' => $r->pseudo, 'votes' => (int) $r->votes])->all();
    }

    public function show(Request $request): JsonResponse
    {
        $me = (int) $request->user()->id;
        $w = self::week();
        $votes = DB::table('contest_votes')->where('week', $w)->where('category', 'compagnon')
            ->select('target_id', DB::raw('count(*) as n'))->groupBy('target_id')->pluck('n', 'target_id');
        $pets = DB::table('contest_entries')->join('users', 'users.id', '=', 'contest_entries.user_id')->where('contest_entries.week', $w)
            ->get(['contest_entries.user_id', 'users.pseudo', 'contest_entries.pet'])
            ->map(fn ($e) => ['id' => (int) $e->user_id, 'pseudo' => $e->pseudo, 'mine' => (int) $e->user_id === $me, 'pet' => json_decode($e->pet, true), 'votes' => (int) ($votes[$e->user_id] ?? 0)])
            ->sortByDesc('votes')->values();
        $myVotes = DB::table('contest_votes')->join('users', 'users.id', '=', 'contest_votes.target_id')->where('contest_votes.week', $w)->where('contest_votes.voter_id', $me)
            ->pluck('users.pseudo', 'category');

        return response()->json([
            'week' => $w,
            'houses' => self::ranking($w, 'maison'),
            'pets' => $pets,
            'my_votes' => ['maison' => $myVotes['maison'] ?? null, 'compagnon' => $myVotes['compagnon'] ?? null],
            'entered' => $pets->contains('mine', true),
            'last_week' => ['maison' => self::ranking(self::week(1), 'maison', 3), 'compagnon' => self::ranking(self::week(1), 'compagnon', 3)],
            'prizes' => $this->prizes($me),
        ]);
    }

    /** Les prix de la semaine dernière que je peux encore récupérer. */
    private function prizes(int $me): array
    {
        $lw = self::week(1);
        $out = [];
        foreach (self::CATEGORIES as $c) {
            $rank = array_search($me, array_column(self::ranking($lw, $c, 3), 'id'), true);
            if ($rank !== false && ! DB::table('contest_claims')->where('week', $lw)->where('category', $c)->where('user_id', $me)->exists()) {
                $out[] = ['category' => $c, 'rank' => $rank + 1, 'prize' => self::PRIZES[$rank + 1]];
            }
        }

        return $out;
    }

    public function vote(Request $request): JsonResponse
    {
        $data = $request->validate(['category' => ['required', 'in:'.implode(',', self::CATEGORIES)], 'target' => ['required', 'string', 'max:40']]);
        $me = $request->user();
        $w = self::week();
        $t = User::where('pseudo', $data['target'])->first();
        if (! $t) {
            return response()->json(['message' => 'Joueur introuvable'], 404);
        }
        if ((int) $t->id === (int) $me->id) {
            return response()->json(['message' => 'Tu ne peux pas voter pour toi'], 422);
        }
        if ($data['category'] === 'compagnon' && ! DB::table('contest_entries')->where('week', $w)->where('user_id', $t->id)->exists()) {
            return response()->json(['message' => 'Ce joueur n’a pas présenté de compagnon cette semaine'], 404);
        }
        $done = DB::table('contest_votes')->insertOrIgnore(['week' => $w, 'category' => $data['category'], 'voter_id' => $me->id, 'target_id' => $t->id, 'created_at' => now(), 'updated_at' => now()]);
        if (! $done) {
            return response()->json(['message' => 'Tu as déjà voté cette semaine pour ce concours'], 409);
        }

        return $this->show($request);
    }

    /** Présenter mon compagnon au concours de la semaine (on peut le changer ; les votes restent). */
    public function enter(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:24'],
            'u' => ['required', 'string', 'regex:/^[a-z0-9_]{1,30}$/'],
            'species' => ['nullable', 'string', 'max:40'],
            'gold' => ['nullable', 'boolean'],
            'lvl' => ['required', 'integer', 'min:1', 'max:1000'],
        ]);
        if ($stop = ChatFilterController::check($request->user(), $data['name'], 'mot')) {
            return $stop;
        }
        $pet = ['name' => GuestbookController::clean($data['name']), 'u' => $data['u'], 'species' => $data['species'] ?? '', 'gold' => (bool) ($data['gold'] ?? false), 'lvl' => $data['lvl']];
        DB::table('contest_entries')->updateOrInsert(['week' => self::week(), 'user_id' => $request->user()->id], ['pet' => json_encode($pet), 'created_at' => now(), 'updated_at' => now()]);

        return $this->show($request);
    }

    public function claim(Request $request): JsonResponse
    {
        $data = $request->validate(['category' => ['required', 'in:'.implode(',', self::CATEGORIES)]]);
        $me = (int) $request->user()->id;
        $p = collect($this->prizes($me))->firstWhere('category', $data['category']);
        if (! $p) {
            return response()->json(['message' => 'Pas de prix à récupérer pour ce concours'], 404);
        }
        $done = DB::table('contest_claims')->insertOrIgnore(['week' => self::week(1), 'category' => $p['category'], 'user_id' => $me, 'rank' => $p['rank'], 'prize' => $p['prize'], 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(['gold' => $done ? $p['prize'] : 0, 'rank' => $p['rank']] + $this->show($request)->getData(true));
    }
}
