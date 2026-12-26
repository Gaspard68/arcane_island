<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Realtime;
use App\Support\TradeUndo;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Liste 10 : pendant 30 secondes, un échange peut revenir en arrière si les deux joueurs sont d'accord. */
class TradeUndoController extends Controller
{
    public const SECONDS = 30;

    public const ANSWER = 25; // l'autre a encore un peu de temps pour répondre

    public function store(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $ok = $request->validate(['ok' => ['required', 'boolean']])['ok'];

        [$t, $state] = DB::transaction(function () use ($me, $id, $ok) {
            $t = DB::table('mp_trades')->where('id', $id)->lockForUpdate()->first();
            abort_unless($t && in_array((int) $me->id, [(int) $t->a_id, (int) $t->b_id], true), 404, 'Cet échange n’existe pas.');
            abort_unless($t->status === 'done', 409, 'Cet échange est déjà annulé.');
            [$mine, $his] = (int) $t->a_id === (int) $me->id ? ['a_undo', 'b_undo'] : ['b_undo', 'a_undo'];
            $age = Carbon::parse($t->updated_at)->diffInSeconds(now());
            abort_if($age > self::SECONDS + ($t->$his ? self::ANSWER : 0), 409, 'Trop tard : les 30 secondes sont passées.');
            if (! $ok) {
                DB::table('mp_trades')->where('id', $id)->update(['a_undo' => false, 'b_undo' => false]);

                return [$t, 'non'];
            }
            if (! $t->$his) {
                DB::table('mp_trades')->where('id', $id)->update([$mine => true]);

                return [$t, 'demande'];
            }
            TradeUndo::run($t, 'Arcane Island');

            return [$t, 'fait'];
        });
        $other = (int) $t->a_id === (int) $me->id ? (int) $t->b_id : (int) $t->a_id;
        if ($state === 'fait') {
            TradeUndo::tell($t, $me, 'Échange annulé : chacun retrouve ses affaires.');
        }
        Realtime::player($other, 'poke', ['what' => 'echange_retour', 'id' => $id, 'pseudo' => $me->pseudo, 'state' => $state]);

        return response()->json(['state' => $state, 'with' => User::find($other)?->pseudo]);
    }
}
