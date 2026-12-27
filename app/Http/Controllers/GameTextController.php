<?php

namespace App\Http\Controllers;

use App\Support\Perms;
use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Les phrases écrites dans un jeu à plusieurs (histoire à plusieurs mains, téléphone dessiné, le mot tabou…).
 * Elles passent par le serveur pour deux raisons : les mots interdits du tchat sont vérifiés, et personne ne peut écrire au nom d'un autre.
 * Rien n'est gardé : la phrase part aux joueurs choisis de la même session, puis elle est oubliée.
 */
class GameTextController extends Controller
{
    public const GAMES = ['histoire', 'teldessin', 'tabou', 'bouquet'];

    public const MAX = 140;

    public const PLAYERS = 12;

    public function store(Request $request): JsonResponse
    {
        $me = $request->user();
        if ($stop = Perms::deny($me, 'tchat')) {
            return $stop;
        }
        $data = $request->validate([
            'game' => ['required', 'string', 'in:'.implode(',', self::GAMES)],
            'text' => ['required', 'string', 'max:'.self::MAX],
            'n' => ['required', 'integer', 'between:0,999'],
            'to' => ['present', 'array', 'max:'.self::PLAYERS],
            'to.*' => ['integer', 'distinct'],
        ]);
        $text = trim((string) preg_replace('/\s+/u', ' ', $data['text'])); // un texte mal encodé devient vide
        if ($text === '') {
            return response()->json(['message' => 'Écris quelque chose d’abord.'], 422);
        }
        if ($stop = ChatFilterController::check($me, $text, 'mot')) {
            return $stop;
        }
        $session = DB::table('mp_presence')->where('user_id', $me->id)->value('session_id');
        $to = $session ? DB::table('mp_presence')->where('session_id', $session)->whereIn('user_id', $data['to'])->where('user_id', '!=', $me->id)->pluck('user_id')->all() : [];
        if ($to) {
            Realtime::player($to, 'poke', ['what' => 'texte', 'game' => $data['game'], 'n' => (int) $data['n'], 'uid' => (int) $me->id, 'pseudo' => $me->pseudo, 'text' => $text]);
        }

        return response()->json(['text' => $text, 'sent' => count($to)]);
    }
}
