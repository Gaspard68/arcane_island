<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Liste 10 : dire merci après un combat gagné ensemble. Cinq mercis par jour, un seul par jour au même joueur ; les plus remerciés ont une médaille. */
class ThanksController extends Controller
{
    public const PER_DAY = 5;

    private function view(int $me): array
    {
        $today = DB::table('thanks')->where('from_id', $me)->where('day', now('Europe/Paris')->toDateString())->pluck('to_id')->map(fn ($i) => (int) $i);

        return ['count' => DB::table('thanks')->where('to_id', $me)->count(), 'left' => max(0, self::PER_DAY - $today->count()), 'today' => $today->all(),
            'top' => DB::table('thanks')->join('users', 'users.id', '=', 'thanks.to_id')->where('thanks.created_at', '>', now()->subDays(7))->groupBy('thanks.to_id', 'users.pseudo')
                ->selectRaw('users.pseudo, count(*) as n')->orderByDesc('n')->orderBy('users.pseudo')->limit(10)->get()];
    }

    public function index(Request $request): JsonResponse
    {
        return response()->json($this->view((int) $request->user()->id));
    }

    public function store(Request $request, int $user): JsonResponse
    {
        $me = $request->user();
        $to = User::find($user);
        if (! $to || (int) $to->id === (int) $me->id || ! $me->mp_session_id || (int) $to->mp_session_id !== (int) $me->mp_session_id) {
            return response()->json(['message' => 'Ce joueur n’est plus là'], 422);
        }
        if ($this->view((int) $me->id)['left'] < 1) {
            return response()->json(['message' => 'Tu as déjà dit cinq mercis aujourd’hui'], 429);
        }
        if (! DB::table('thanks')->insertOrIgnore(['from_id' => $me->id, 'to_id' => $user, 'day' => now('Europe/Paris')->toDateString(), 'created_at' => now()])) {
            return response()->json(['message' => 'Tu as déjà remercié ce joueur aujourd’hui'], 409);
        }
        Realtime::player($user, 'poke', ['what' => 'merci', 'pseudo' => $me->pseudo, 'count' => DB::table('thanks')->where('to_id', $user)->count()]);

        return response()->json($this->view((int) $me->id));
    }
}
