<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Cartes postales : une photo du jeu, un mot au dos, envoyées à un joueur. Il garde les 20 dernières et peut les afficher chez lui. */
class PostcardController extends Controller
{
    public const KEEP = 20;

    public const PER_SENDER = 5; // au-delà, dans un album plein, un joueur remplace ses propres cartes

    public const GAP_S = 30;

    private function list(User $me): JsonResponse
    {
        return response()->json(['cards' => DB::table('postcards')->where('to_id', $me->id)->orderByDesc('id')->limit(self::KEEP)->get()
            ->map(fn ($c) => ['id' => (int) $c->id, 'from' => $c->from_pseudo, 'text' => $c->text, 'image' => $c->image, 'at' => strtotime($c->created_at) * 1000])]);
    }

    public function index(Request $request): JsonResponse
    {
        return $this->list($request->user());
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'to' => ['required', 'string', 'max:40'],
            'text' => ['required', 'string', 'max:160'],
            'image' => ['required', 'string', 'max:'.(int) ceil(PhotoController::MAX_BYTES * 4 / 3 + 40), 'regex:/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+\/]++={0,2}$/D'],
        ]);
        $me = $request->user();
        $to = User::where('pseudo', trim($data['to']))->whereNull('trashed_at')->first();
        if (! $to) {
            return response()->json(['message' => 'Aucun joueur ne s’appelle comme ça'], 404);
        }
        if ((int) $to->id === (int) $me->id) {
            return response()->json(['message' => 'Choisis un ami, pas toi-même'], 422);
        }
        if ($stop = ChatFilterController::check($me, $data['text'], 'lettre')) {
            return $stop;
        }
        if (DB::table('postcards')->where('from_id', $me->id)->where('created_at', '>', now()->subSeconds(self::GAP_S))->exists()) {
            return response()->json(['message' => 'Attends un peu avant d’envoyer une autre carte'], 429);
        }
        DB::table('postcards')->insert(['to_id' => $to->id, 'from_id' => $me->id, 'from_pseudo' => $me->pseudo, 'text' => GuestbookController::clean($data['text']),
            'image' => $data['image'], 'created_at' => now(), 'updated_at' => now()]);
        // album plein : celui qui en envoie beaucoup remplace d'abord ses propres cartes, pas celles des autres
        $all = DB::table('postcards')->where('to_id', $to->id)->orderByDesc('id')->get(['id', 'from_id']);
        if ($all->count() > self::KEEP) {
            $mine = $all->where('from_id', $me->id);
            DB::table('postcards')->where('id', ($mine->count() > self::PER_SENDER ? $mine : $all)->last()->id)->delete();
        }
        Realtime::player((int) $to->id, 'poke', ['what' => 'carte']);

        return response()->json(['ok' => true, 'to' => $to->pseudo], 201);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        DB::table('postcards')->where('id', $id)->where('to_id', $request->user()->id)->delete();

        return $this->list($request->user());
    }
}
