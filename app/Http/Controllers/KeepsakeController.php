<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AdminLog;
use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Des souvenirs entre amis : les bracelets d'amitié (chacun tresse sa moitié), les histoires qui font peur des soirées pyjama,
 * et la photo de classe de chaque saison (tous les joueurs qui veulent y être).
 */
class KeepsakeController extends Controller
{
    public const BRACELETS = 12;

    public const STORIES = 5;    // histoires par joueur

    public const CLASS_MAX = 200;

    /* ---------- bracelets ---------- */

    private static function colors(Request $request): array
    {
        return array_map('intval', $request->validate(['colors' => ['required', 'array', 'size:4'], 'colors.*' => ['required', 'integer', 'between:0,15']])['colors']);
    }

    private static function braceletList(int $me): JsonResponse
    {
        return response()->json(['bracelets' => DB::table('bracelets as b')->join('users as f', 'f.id', '=', 'b.from_id')->join('users as t', 't.id', '=', 'b.to_id')
            ->where(fn ($q) => $q->where('b.from_id', $me)->orWhere('b.to_id', $me))->orderByDesc('b.id')->get(['b.*', 'f.pseudo as fp', 't.pseudo as tp'])
            ->map(fn ($b) => ['id' => (int) $b->id, 'with' => (int) $b->from_id === $me ? $b->tp : $b->fp, 'with_id' => (int) ((int) $b->from_id === $me ? $b->to_id : $b->from_id),
                'done' => $b->to_colors !== null, 'todo' => $b->to_colors === null && (int) $b->to_id === $me, 'colors' => array_merge(json_decode($b->from_colors, true), json_decode($b->to_colors ?? '[]', true))])]);
    }

    public function bracelets(Request $request): JsonResponse
    {
        return self::braceletList((int) $request->user()->id);
    }

    public function storeBracelet(Request $request): JsonResponse
    {
        $colors = self::colors($request);
        $me = (int) $request->user()->id;
        $to = (int) (User::where('pseudo', trim($request->validate(['to' => ['required', 'string', 'max:40']])['to']))->value('id') ?? 0);
        if (! $to || $to === $me) {
            return response()->json(['message' => $to ? 'Choisis un ami, pas toi-même' : 'Aucun joueur ne s’appelle comme ça'], $to ? 422 : 404);
        }
        $both = fn ($q) => $q->where(['from_id' => $me, 'to_id' => $to])->orWhere(fn ($r) => $r->where(['from_id' => $to, 'to_id' => $me]));
        if (DB::table('bracelets')->where($both)->exists()) {
            return response()->json(['message' => 'Vous avez déjà un bracelet ensemble'], 409);
        }
        if (DB::table('bracelets')->where(fn ($q) => $q->where('from_id', $me)->orWhere('to_id', $me))->count() >= self::BRACELETS) {
            return response()->json(['message' => self::BRACELETS.' bracelets au plus'], 409);
        }
        DB::table('bracelets')->insert(['from_id' => $me, 'to_id' => $to, 'from_colors' => json_encode($colors), 'created_at' => now(), 'updated_at' => now()]);
        Realtime::poke($to, 'bracelet');

        return self::braceletList($me);
    }

    /** L'ami tresse sa moitié : le bracelet est fini. */
    public function finishBracelet(Request $request, int $id): JsonResponse
    {
        $colors = self::colors($request);
        $me = (int) $request->user()->id;
        $b = DB::table('bracelets')->where('id', $id)->where('to_id', $me)->whereNull('to_colors')->first() ?? abort(404, 'Ce bracelet n’existe plus.');
        DB::table('bracelets')->where('id', $id)->update(['to_colors' => json_encode($colors), 'updated_at' => now()]);
        Realtime::poke((int) $b->from_id, 'bracelet');

        return self::braceletList($me);
    }

    public function deleteBracelet(Request $request, int $id): JsonResponse
    {
        $me = (int) $request->user()->id;
        DB::table('bracelets')->where('id', $id)->where(fn ($q) => $q->where('from_id', $me)->orWhere('to_id', $me))->delete();

        return self::braceletList($me);
    }

    /* ---------- histoires qui font peur ---------- */

    private static function storyList(User $me): JsonResponse
    {
        return response()->json(['stories' => DB::table('stories')->orderByDesc('id')->limit(60)->get()
            ->map(fn ($s) => ['id' => (int) $s->id, 'by' => $s->pseudo, 'title' => $s->title, 'text' => $s->text, 'mine' => (int) $s->user_id === (int) $me->id])]);
    }

    public function stories(Request $request): JsonResponse
    {
        return self::storyList($request->user());
    }

    public function storeStory(Request $request): JsonResponse
    {
        $data = $request->validate(['title' => ['required', 'string', 'min:2', 'max:40'], 'text' => ['required', 'string', 'min:30', 'max:1200']]);
        $me = $request->user();
        if (DB::table('stories')->where('user_id', $me->id)->count() >= self::STORIES) {
            return response()->json(['message' => 'Tu as déjà '.self::STORIES.' histoires : efface-en une'], 409);
        }
        if ($stop = ChatFilterController::check($me, $data['title'].' '.$data['text'], 'lettre')) {
            return $stop;
        }
        DB::table('stories')->insert(['user_id' => $me->id, 'pseudo' => $me->pseudo, 'title' => GuestbookController::clean($data['title']), 'text' => GuestbookController::clean($data['text']), 'created_at' => now(), 'updated_at' => now()]);

        return self::storyList($me);
    }

    /** Effacer son histoire (ou celle d'un autre, pour un admin). */
    public function deleteStory(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $s = DB::table('stories')->find($id);
        abort_unless($s && ((int) $s->user_id === (int) $me->id || $me->isAdmin()), 404, 'Cette histoire n’existe plus.');
        DB::table('stories')->where('id', $id)->delete();
        if ((int) $s->user_id !== (int) $me->id) {
            AdminLog::add($me, 'histoire_effacee', $s->pseudo, ['titre' => $s->title]);
        }

        return self::storyList($me);
    }

    /* ---------- photo de classe ---------- */

    private static function classView(int $me, ?int $season = null): JsonResponse
    {
        $now = (int) now('Europe/Paris')->format('Ym');
        $q = DB::table('class_photos')->where('season', $season ?? $now);

        return response()->json(['now' => $now, 'season' => $season ?? $now, 'in' => DB::table('class_photos')->where('season', $now)->where('user_id', $me)->exists(),
            'seasons' => DB::table('class_photos')->where('season', '<', $now)->distinct()->orderByDesc('season')->limit(24)->pluck('season')->map(fn ($s) => (int) $s),
            'people' => $q->orderBy('id')->limit(self::CLASS_MAX)->get()->map(fn ($p) => ['pseudo' => $p->pseudo, 'mine' => (int) $p->user_id === $me, 'look' => json_decode($p->look, true)])]);
    }

    public function classPhoto(Request $request): JsonResponse
    {
        $data = $request->validate(['season' => ['nullable', 'integer', 'between:202601,299912']]);

        return self::classView((int) $request->user()->id, isset($data['season']) ? (int) $data['season'] : null);
    }

    /** Venir sur la photo de la saison en cours (ou changer sa tenue et sa pose). */
    public function joinClass(Request $request): JsonResponse
    {
        $line = ['nullable', 'string', 'max:400', 'not_regex:/[<>"\'&\s]/'];
        $look = $request->validate(['look' => ['required', 'array:o,ar,lk,pk,ss'], 'look.o' => ['required', 'string', 'max:60', 'regex:/^[a-z0-9_]+$/Di'],
            'look.ar' => $line, 'look.lk' => $line, 'look.pk' => $line, 'look.ss' => ['nullable', 'integer', 'between:0,20']])['look'];
        $me = $request->user();
        DB::table('class_photos')->updateOrInsert(['season' => (int) now('Europe/Paris')->format('Ym'), 'user_id' => $me->id],
            ['pseudo' => $me->pseudo, 'look' => json_encode($look), 'created_at' => now(), 'updated_at' => now()]);

        return self::classView((int) $me->id);
    }

    public function leaveClass(Request $request): JsonResponse
    {
        DB::table('class_photos')->where('season', (int) now('Europe/Paris')->format('Ym'))->where('user_id', $request->user()->id)->delete();

        return self::classView((int) $request->user()->id);
    }
}
