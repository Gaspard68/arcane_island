<?php

namespace App\Http\Controllers;

use App\Support\AdminLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** La boîte à idées : les joueurs proposent et votent, les admins voient les plus aimées et répondent. */
class SuggestionController extends Controller
{
    public const PER_DAY = 3;

    /** Réponse d'un admin => ce que dit la lettre envoyée au joueur. */
    public const ANSWERS = ['nouvelle' => null, 'retenue' => '💡 Ton idée est retenue : ', 'faite' => '🎉 Ton idée est dans le jeu : ', 'refusee' => '💡 Ton idée ne sera pas faite cette fois : '];

    public function index(Request $request): JsonResponse
    {
        $me = (int) $request->user()->id;
        $mine = DB::table('suggestion_votes')->where('user_id', $me)->pluck('suggestion_id')->flip();
        $q = DB::table('suggestions')->select('suggestions.*')->selectSub(DB::table('suggestion_votes')->selectRaw('count(*)')->whereColumn('suggestion_id', 'suggestions.id'), 'votes');
        if ($request->query('tri') !== 'new') { // les plus aimées d'abord, celles déjà jugées à la fin
            $q->orderByRaw("case when status in ('faite', 'refusee') then 1 else 0 end")->orderByDesc('votes');
        }

        return response()->json(['list' => $q->orderByDesc('id')->limit(60)->get()->map(fn ($s) => [
            'id' => (int) $s->id, 'pseudo' => $s->pseudo, 'text' => $s->text, 'status' => $s->status, 'votes' => (int) $s->votes, 'mine' => (int) $s->user_id === $me, 'voted' => isset($mine[$s->id]),
        ])]);
    }

    public function store(Request $request): JsonResponse
    {
        $d = $request->validate(['text' => ['required', 'string', 'min:5', 'max:200']]);
        $me = $request->user();
        if (DB::table('suggestions')->where('user_id', $me->id)->where('created_at', '>', now()->subDay())->count() >= self::PER_DAY) {
            return response()->json(['message' => 'Trois idées par jour : garde les autres pour demain !'], 429);
        }
        if ($stop = ChatFilterController::check($me, $d['text'], 'mot')) {
            return $stop;
        }
        DB::table('suggestions')->insert(['user_id' => $me->id, 'pseudo' => $me->pseudo, 'text' => GuestbookController::clean($d['text']), 'created_at' => now(), 'updated_at' => now()]);

        return $this->index($request);
    }

    /** Voter, ou retirer son vote. On ne vote pas pour sa propre idée. */
    public function vote(Request $request, int $id): JsonResponse
    {
        $me = (int) $request->user()->id;
        $s = DB::table('suggestions')->find($id) ?? abort(404, 'Cette idée n’existe plus.');
        if ((int) $s->user_id === $me) {
            return response()->json(['message' => 'C’est ton idée : ce sont les autres qui votent.'], 422);
        }
        if (! DB::table('suggestion_votes')->where('suggestion_id', $id)->where('user_id', $me)->delete()) {
            DB::table('suggestion_votes')->insertOrIgnore(['suggestion_id' => $id, 'user_id' => $me, 'created_at' => now(), 'updated_at' => now()]);
        }

        return $this->index($request);
    }

    /** Effacer son idée (ou n'importe laquelle pour un admin). */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $s = DB::table('suggestions')->find($id) ?? abort(404, 'Cette idée n’existe plus.');
        abort_unless((int) $s->user_id === (int) $request->user()->id || $request->user()->isAdmin(), 403, 'Ce n’est pas ton idée.');
        DB::table('suggestions')->where('id', $id)->delete();

        return $this->index($request);
    }

    /** Un admin répond à une idée : le joueur reçoit une lettre. */
    public function answer(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        abort_unless($me->isAdmin(), 403, 'Commande réservée aux admins du jeu.');
        $d = $request->validate(['status' => ['required', 'in:'.implode(',', array_keys(self::ANSWERS))]]);
        $s = DB::table('suggestions')->find($id) ?? abort(404, 'Cette idée n’existe plus.');
        DB::table('suggestions')->where('id', $id)->update(['status' => $d['status'], 'updated_at' => now()]);
        AdminLog::add($me, 'idee_'.$d['status'], $s->pseudo, ['idee' => $s->text]);
        if (self::ANSWERS[$d['status']] && $s->status !== $d['status']) {
            MailController::deliver((int) $s->user_id, null, 'La boîte à idées', self::ANSWERS[$d['status']].'« '.mb_strimwidth($s->text, 0, 140, '…').' »');
        }

        return $this->index($request);
    }
}
