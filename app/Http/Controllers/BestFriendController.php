<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Meilleurs amis : chaque joueur choisit UN de ses amis. Quand les deux se choisissent l'un l'autre,
 * ils sont meilleurs amis (bonus d'XP ensemble dans le jeu, téléportation vers l'autre).
 */
class BestFriendController extends Controller
{
    /** L'amitié acceptée entre deux joueurs (ou null). */
    private function friendship(int $a, int $b): ?object
    {
        return DB::table('friendships')->where('status', 'accepted')
            ->where(fn ($q) => $q->where(fn ($q2) => $q2->where('user_id', $a)->where('friend_id', $b))->orWhere(fn ($q2) => $q2->where('user_id', $b)->where('friend_id', $a)))
            ->first();
    }

    private function view(int $me): array
    {
        $now = MultiplayerController::nowMs();
        $mine = DB::table('best_friends')->where('user_id', $me)->first();
        $best = null;
        if ($mine && ($f = $this->friendship($me, (int) $mine->friend_id))) {
            $u = DB::table('users')->where('id', $mine->friend_id)->first(['id', 'pseudo', 'mp_session_id']);
            $p = DB::table('mp_presence')->where('user_id', $u->id)->first();
            $on = $p && $p->seen_at > $now - 60_000;
            $meSession = DB::table('users')->where('id', $me)->value('mp_session_id');
            $best = [
                'user' => (int) $u->id, 'pseudo' => $u->pseudo, 'friendship' => (int) $f->id,
                'mutual' => DB::table('best_friends')->where('user_id', $u->id)->where('friend_id', $me)->exists(),
                'online' => $on, 'world' => $on ? $p->world : null,
                'same_session' => $u->mp_session_id && (int) $u->mp_session_id === (int) $meSession,
                'session' => $u->mp_session_id ? DB::table('mp_sessions')->where('id', $u->mp_session_id)->value('name') : null,
            ];
        }
        $chosenBy = DB::table('best_friends')->join('users', 'users.id', '=', 'best_friends.user_id')->where('best_friends.friend_id', $me)
            ->orderBy('users.pseudo')->get(['users.id', 'users.pseudo'])
            ->filter(fn ($u) => $this->friendship($me, (int) $u->id))
            ->map(fn ($u) => ['user' => (int) $u->id, 'pseudo' => $u->pseudo])->values()->all();

        return ['best' => $best, 'chosen_by' => $chosenBy];
    }

    public function show(Request $request): JsonResponse
    {
        return response()->json($this->view((int) $request->user()->id));
    }

    /** Choisir son meilleur ami parmi ses amis (user = null pour ne plus en avoir). */
    public function choose(Request $request): JsonResponse
    {
        $data = $request->validate(['user' => ['present', 'nullable', 'integer']]);
        $me = $request->user();
        if ($data['user'] === null) {
            DB::table('best_friends')->where('user_id', $me->id)->delete();

            return response()->json($this->view((int) $me->id));
        }
        $other = (int) $data['user'];
        if ($other === (int) $me->id || ! $this->friendship((int) $me->id, $other)) {
            return response()->json(['message' => 'Ce joueur n’est pas dans tes amis'], 422);
        }
        $prev = DB::table('best_friends')->where('user_id', $me->id)->value('friend_id');
        DB::table('best_friends')->updateOrInsert(['user_id' => $me->id], ['friend_id' => $other, 'updated_at' => now(), 'created_at' => now()]);
        $view = $this->view((int) $me->id);
        if ($view['best']['mutual'] && (int) $prev !== $other) {
            NewsController::add($me, 'meilleursamis', '💞 '.$me->pseudo.' et '.$view['best']['pseudo'].' sont maintenant meilleurs amis !');
        }

        return response()->json($view);
    }
}
