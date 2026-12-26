<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Liste 10 : le métier de reporter. Chaque jour (heure de Paris), le journal donne le même sujet à tout le monde.
 * Un joueur publie un article par jour : une photo, un titre et deux lignes. Il peut l'effacer, un admin aussi.
 */
class ArticleController extends Controller
{
    public const SUBJECTS = 12; // le jeu connaît le texte de chaque sujet

    public const KEEP_DAYS = 14;

    public const PAGE = 6;

    private static function today(): Carbon
    {
        return now('Europe/Paris');
    }

    /** Le numéro du sujet du jour, dans un ordre qui ne se répète pas avant douze jours. */
    public static function subject(): int
    {
        return intdiv(strtotime(self::today()->toDateString().' UTC'), 86400) * 5 % self::SUBJECTS;
    }

    private function list(Request $request): array
    {
        $me = $request->user();
        $page = max(1, (int) $request->query('page', 1));
        $total = DB::table('articles')->count();
        $day = self::today()->toDateString();

        return [
            'subject' => self::subject(), 'day' => $day, 'page' => $page, 'pages' => max(1, (int) ceil($total / self::PAGE)),
            'done' => DB::table('articles')->where('user_id', $me->id)->whereDate('day', $day)->exists(),
            'articles' => DB::table('articles')->orderByDesc('id')->offset(($page - 1) * self::PAGE)->limit(self::PAGE)->get()->map(fn ($a) => [
                'id' => (int) $a->id, 'pseudo' => $a->pseudo, 'day' => substr($a->day, 0, 10), 'subject' => (int) $a->subject, 'title' => $a->title, 'text' => $a->text, 'photo' => $a->photo,
                'can_delete' => (int) $a->user_id === (int) $me->id || $me->isAdmin(),
            ])->all(),
        ];
    }

    public function index(Request $request): JsonResponse
    {
        return response()->json($this->list($request));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['title' => ['required', 'string', 'max:50'], 'text' => ['required', 'string', 'max:200'], 'photo' => PhotoController::rules()]);
        if (! PhotoController::isJpeg($data['photo'])) {
            return response()->json(['message' => 'Cette image n’est pas une petite photo JPEG'], 422);
        }
        $me = $request->user();
        if ($stop = ChatFilterController::check($me, $data['title'].' '.$data['text'], 'mot')) {
            return $stop;
        }
        $new = DB::table('articles')->insertOrIgnore(['user_id' => $me->id, 'pseudo' => $me->pseudo, 'day' => self::today()->toDateString(), 'subject' => self::subject(),
            'title' => GuestbookController::clean($data['title']), 'text' => GuestbookController::clean($data['text']), 'photo' => $data['photo'], 'created_at' => now(), 'updated_at' => now()]);
        if (! $new) {
            return response()->json(['message' => 'Ton article du jour est déjà dans le journal'], 409);
        }

        return response()->json($this->list($request), 201);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $a = DB::table('articles')->find($id);
        if (! $a || ((int) $a->user_id !== (int) $me->id && ! $me->isAdmin())) {
            return response()->json(['message' => 'Article introuvable'], 404);
        }
        DB::table('articles')->where('id', $id)->delete();

        return response()->json($this->list($request));
    }
}
