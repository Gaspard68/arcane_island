<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Livre d'or : les visiteurs de la maison d'un joueur y laissent un petit mot (120 lettres au plus).
 * Un mot par maison toutes les 10 minutes, 20 par heure au plus ; les gros mots sont cachés. Le propriétaire lit et efface.
 */
class GuestbookController extends Controller
{
    public const MAX = 120;

    public const PER_HOUR = 20;

    public const SAME_OWNER_MIN = 10;

    /** Petits mots interdits (cachés par des étoiles). */
    public const BAD = ['merde', 'putain', 'connard', 'connasse', 'salope', 'encule', 'enculé', 'batard', 'bâtard', 'pute', 'fdp', 'ntm', 'nique', 'fuck', 'shit', 'bitch', 'idiot', 'debile', 'débile', 'abruti', 'con'];

    public static function clean(string $t): string
    {
        $t = trim(preg_replace('/\s+/u', ' ', $t));
        foreach (self::BAD as $w) {
            $free = $w === 'nique' ? '(?<!pique[- ])' : ''; // « un pique-nique » n'est pas un gros mot
            $t = preg_replace('/(?<![\p{L}])'.$free.preg_quote($w, '/').'(?![\p{L}])/iu', str_repeat('*', mb_strlen($w)), $t);
        }

        return $t;
    }

    private function list(User $owner, int $me): JsonResponse
    {
        $rows = DB::table('guestbook')->where('owner_id', $owner->id)->orderByDesc('id')->limit(50)->get();

        return response()->json([
            'owner' => $owner->pseudo,
            'mine' => (int) $owner->id === $me,
            'messages' => $rows->map(fn ($m) => ['id' => (int) $m->id, 'from' => $m->author_pseudo, 'text' => $m->text, 'at' => strtotime($m->created_at) * 1000,
                'can_delete' => (int) $owner->id === $me || (int) $m->author_id === $me])->values(),
        ]);
    }

    /** Le livre d'or d'un joueur (le sien si aucun pseudo). */
    public function show(Request $request): JsonResponse
    {
        $me = $request->user();
        $p = trim((string) $request->query('pseudo', ''));
        $owner = $p === '' ? $me : User::where('pseudo', $p)->first();
        if (! $owner) {
            return response()->json(['message' => 'Aucun joueur ne s’appelle comme ça'], 404);
        }

        return $this->list($owner, (int) $me->id);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['pseudo' => ['required', 'string', 'max:40'], 'text' => ['required', 'string', 'max:'.self::MAX]]);
        $me = $request->user();
        $owner = User::where('pseudo', trim($data['pseudo']))->first();
        if (! $owner) {
            return response()->json(['message' => 'Aucun joueur ne s’appelle comme ça'], 404);
        }
        if ((int) $owner->id === (int) $me->id) {
            return response()->json(['message' => 'C’est ton propre livre d’or : ce sont tes visiteurs qui écrivent dedans'], 422);
        }
        if ($stop = ChatFilterController::check($me, $data['text'], 'mot')) {
            return $stop;
        }
        $text = self::clean($data['text']); // jamais vide : « required » refuse un texte d'espaces
        $mine = DB::table('guestbook')->where('author_id', $me->id);
        if ((clone $mine)->where('created_at', '>', now()->subHour())->count() >= self::PER_HOUR
            || (clone $mine)->where('owner_id', $owner->id)->where('created_at', '>', now()->subMinutes(self::SAME_OWNER_MIN))->exists()) {
            return response()->json(['message' => 'Tu as déjà écrit il y a peu : attends quelques minutes'], 429);
        }
        DB::table('guestbook')->insert(['owner_id' => $owner->id, 'author_id' => $me->id, 'author_pseudo' => $me->pseudo, 'text' => $text, 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(['ok' => true] + $this->list($owner, (int) $me->id)->getData(true), 201);
    }

    /** Effacer un mot : le propriétaire du livre ou celui qui l'a écrit. */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $me = (int) $request->user()->id;
        $m = DB::table('guestbook')->where('id', $id)->where(fn ($q) => $q->where('owner_id', $me)->orWhere('author_id', $me))->first();
        if (! $m) {
            return response()->json(['message' => 'Mot introuvable'], 404);
        }
        DB::table('guestbook')->where('id', $id)->delete();

        return $this->list(User::find($m->owner_id), $me);
    }
}
