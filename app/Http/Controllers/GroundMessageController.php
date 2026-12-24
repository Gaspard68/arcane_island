<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Messages au sol (brouillon 61) : un joueur pose un petit mot (80 lettres au plus) à un endroit d'un monde.
 * Les autres joueurs voient un panneau à cet endroit. Gros mots cachés (GuestbookController::clean), 3 mots par 24 h,
 * les mots disparaissent après 7 jours (App\Support\GameEvents::cleanup) et un mot signalé par 3 joueurs est caché.
 */
class GroundMessageController extends Controller
{
    public const MAX = 80;

    public const PER_DAY = 3;

    public const DAYS = 7;

    public const SHOW = 30;

    public const REPORTS = 3;

    private function list(Request $request, string $world): array
    {
        $me = $request->user();
        $admin = $me->isAdmin();
        $rows = DB::table('ground_messages')->where('world', $world)->where('reports', '<', self::REPORTS)
            ->where('created_at', '>', now()->subDays(self::DAYS))->orderByDesc('id')->limit(self::SHOW)->get();

        return ['world' => $world, 'messages' => $rows->map(fn ($m) => [
            'id' => (int) $m->id, 'pseudo' => $m->pseudo, 'text' => $m->text, 'x' => (float) $m->x, 'z' => (float) $m->z,
            'at' => strtotime($m->created_at) * 1000, 'mine' => (int) $m->user_id === (int) $me->id,
            'can_delete' => (int) $m->user_id === (int) $me->id || $admin,
        ])->values()->all()];
    }

    /** Les mots d'un monde. */
    public function index(Request $request): JsonResponse
    {
        $data = $request->validate(['world' => ['required', 'string', 'max:40']]);

        return response()->json($this->list($request, $data['world']));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'world' => ['required', 'string', 'max:40'],
            'x' => ['required', 'numeric', 'between:-500,500'],
            'z' => ['required', 'numeric', 'between:-500,500'],
            'text' => ['required', 'string', 'max:'.self::MAX],
        ]);
        $me = $request->user();
        if ($stop = ChatFilterController::check($me, $data['text'], 'mot')) {
            return $stop;
        }
        $text = GuestbookController::clean($data['text']);
        if (mb_strlen($text) < 2) {
            return response()->json(['message' => 'Ton mot est trop court'], 422);
        }
        if (DB::table('ground_messages')->where('user_id', $me->id)->where('created_at', '>', now()->subDay())->count() >= self::PER_DAY) {
            return response()->json(['message' => 'Tu as déjà posé 3 mots aujourd’hui : reviens demain'], 429);
        }
        DB::table('ground_messages')->insert([
            'user_id' => $me->id, 'pseudo' => $me->pseudo, 'world' => $data['world'], 'x' => round((float) $data['x'], 1), 'z' => round((float) $data['z'], 1),
            'text' => $text, 'reports' => 0, 'created_at' => now(), 'updated_at' => now(),
        ]);

        return response()->json(['ok' => true] + $this->list($request, $data['world']), 201);
    }

    /** Effacer : celui qui l'a écrit, ou un admin. */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $m = DB::table('ground_messages')->where('id', $id)->first();
        if (! $m || ((int) $m->user_id !== (int) $me->id && ! $me->isAdmin())) {
            return response()->json(['message' => 'Mot introuvable'], 404);
        }
        DB::table('ground_messages')->where('id', $id)->delete();

        return response()->json($this->list($request, $m->world));
    }

    /** Signaler un mot (une fois par joueur) : à 3 signalements, il est caché. */
    public function report(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $m = DB::table('ground_messages')->where('id', $id)->first();
        if (! $m) {
            return response()->json(['message' => 'Mot introuvable'], 404);
        }
        if ((int) $m->user_id === (int) $me->id) {
            return response()->json(['message' => 'C’est ton propre mot : tu peux l’effacer'], 422);
        }
        $new = DB::table('ground_message_reports')->insertOrIgnore(['message_id' => $id, 'user_id' => $me->id, 'created_at' => now(), 'updated_at' => now()]);
        if ($new) {
            DB::table('ground_messages')->where('id', $id)->update(['reports' => DB::table('ground_message_reports')->where('message_id', $id)->count()]);
        }

        return response()->json($this->list($request, $m->world));
    }
}
