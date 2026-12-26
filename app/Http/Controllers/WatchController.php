<?php

namespace App\Http\Controllers;

use App\Support\Friends;
use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Liste 10 : regarder un ami jouer. Le serveur ne fait que porter la demande et la réponse (entre amis seulement) ;
 * c'est le jeu de l'ami qui accepte, et qui envoie ses monstres tant qu'on le regarde.
 */
class WatchController extends Controller
{
    private function friend(Request $request, int $user): void
    {
        abort_unless(Friends::of((int) $request->user()->id)->has($user), 404, 'Ce joueur n’est pas ton ami.');
    }

    public function ask(Request $request, int $user): JsonResponse
    {
        $this->friend($request, $user);
        if (! DB::table('mp_presence')->where('user_id', $user)->where('seen_at', '>', MultiplayerController::nowMs() - 60_000)->exists()) {
            return response()->json(['message' => 'Ton ami ne joue pas en ce moment'], 422);
        }
        Realtime::player($user, 'poke', ['what' => 'regarde', 'id' => (int) $request->user()->id, 'pseudo' => $request->user()->pseudo]);

        return response()->json(['ok' => true]);
    }

    public function answer(Request $request, int $user): JsonResponse
    {
        $data = $request->validate(['ok' => ['required', 'boolean']]);
        $this->friend($request, $user);
        Realtime::player($user, 'poke', ['what' => 'regarde_ok', 'id' => (int) $request->user()->id, 'pseudo' => $request->user()->pseudo, 'ok' => (bool) $data['ok']]);

        return response()->json(['ok' => true]);
    }
}
