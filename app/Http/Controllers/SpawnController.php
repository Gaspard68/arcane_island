<?php

namespace App\Http\Controllers;

use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Ce qu'un admin fait apparaître (monstres, tornade, éclair…) est envoyé aux joueurs de sa session multijoueur :
 * chacun le voit apparaître dans le même monde, au même endroit. Les autres sessions ne sont pas touchées. Les apparitions de plus d'une minute ne sont plus envoyées.
 */
class SpawnController extends Controller
{
    public const FRESH_MS = 60_000;

    public function store(Request $request): JsonResponse
    {
        $me = $request->user();
        abort_unless($me->isAdmin(), 403, 'Seuls les admins peuvent faire apparaître des choses.');
        $data = $request->validate([
            'world' => ['required', 'string', 'max:60', 'regex:/^[a-z0-9_]+$/'],
            'what' => ['required', 'string', 'max:60', 'regex:/^([a-z]+:)?[a-z0-9_]+$/'], // « m:loup », « pnj:forge », « ore:fer », « tornade »…
            'n' => ['required', 'integer', 'min:1', 'max:20'],
            'x' => ['required', 'numeric', 'between:-2000,2000'],
            'z' => ['required', 'numeric', 'between:-2000,2000'],
            'seed' => ['required', 'integer', 'min:0', 'max:2000000000'],
        ]);
        $now = MultiplayerController::nowMs();
        DB::table('world_spawns')->where('at', '<', $now - 10 * self::FRESH_MS)->delete(); // ménage : plus de 10 minutes
        $sid = (int) app(MultiplayerController::class)->sessionOf($me)->id;
        $id = DB::table('world_spawns')->insertGetId($data + ['session_id' => $sid, 'at' => $now, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'created_at' => now(), 'updated_at' => now()]);

        Realtime::pokeSession($sid, 'spawn');

        return response()->json(['id' => $id, 'at' => $now], 201);
    }

    /** les apparitions récentes après le numéro « after » ; sans « after », seulement le dernier numéro (pour démarrer) */
    public function index(Request $request): JsonResponse
    {
        $after = (int) $request->query('after', -1);
        $last = (int) DB::table('world_spawns')->max('id');
        if ($after < 0) {
            return response()->json(['last' => $last, 'spawns' => []])->header('Cache-Control', 'no-store');
        }
        $sid = (int) $request->user('sanctum')?->mp_session_id; // seulement ce qui apparaît dans sa session (rien pour un invité)
        $spawns = DB::table('world_spawns')->where('session_id', $sid)->where('id', '>', $after)->where('at', '>=', MultiplayerController::nowMs() - self::FRESH_MS)
            ->orderBy('id')->limit(50)->get(['id', 'world', 'what', 'n', 'x', 'z', 'seed', 'at', 'pseudo']);

        return response()->json(['last' => $last, 'spawns' => $spawns])->header('Cache-Control', 'no-store');
    }
}
