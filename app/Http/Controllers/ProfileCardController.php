<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Profil public (brouillon 68) : la carte de visite d'un joueur, lue dans sa partie enregistrée.
 * Seulement des choses « publiques » : niveau, titre, guilde, badges épinglés (brouillon 70, 3 au plus),
 * record de la tour, nombre de familiers et de montures, date d'arrivée, en ligne ou pas. Jamais l'argent ni l'email.
 */
class ProfileCardController extends Controller
{
    public const PINS = 3;

    public function show(Request $request): JsonResponse
    {
        $data = $request->validate(['pseudo' => ['required', 'string', 'max:40']]);
        $u = User::where('pseudo', trim($data['pseudo']))->first();
        if (! $u) {
            return response()->json(['message' => 'Aucun joueur ne s’appelle comme ça'], 404);
        }
        $s = json_decode((string) DB::table('game_saves')->where('user_id', $u->id)->value('data'), true);
        $s = is_array($s) ? $s : [];
        $guild = DB::table('guild_members')->join('guilds', 'guilds.id', '=', 'guild_members.guild_id')->where('guild_members.user_id', $u->id)->first(['guilds.name', 'guilds.tag']);
        $pins = collect(is_array($s['b070']['pins'] ?? null) ? $s['b070']['pins'] : [])
            ->filter(fn ($p) => is_string($p) && preg_match('/^[a-z0-9_]{1,24}$/', $p))->unique()->take(self::PINS)->values()->all();
        $mounts = 0;
        foreach (is_array($s['boxes'] ?? null) ? $s['boxes'] : [] as $box) {
            $mounts += is_array($box) ? count($box) : 0;
        }
        $p = DB::table('mp_presence')->where('user_id', $u->id)->first();
        $online = $p && $p->seen_at > MultiplayerController::nowMs() - 60_000;
        $title = is_string($s['title'] ?? null) ? mb_substr(NewsController::name($s['title']), 0, 48) : '';

        return response()->json(['card' => [
            'pseudo' => $u->pseudo,
            'me' => (int) $u->id === (int) $request->user()->id,
            'level' => max(1, min(400, (int) ($s['level'] ?? 1))),
            'title' => $title,
            'guild' => $guild ? ['name' => $guild->name, 'tag' => $guild->tag] : null,
            'badges' => $pins,
            'tower' => (int) ($s['tower']['best'] ?? 0),
            'pets' => is_array($s['pets'] ?? null) ? count($s['pets']) : 0,
            'mounts' => $mounts,
            'since' => strtotime((string) $u->created_at) * 1000,
            'online' => $online,
            'world' => $online ? $p->world : null,
            'admin' => $u->isAdmin(),
        ]]);
    }
}
