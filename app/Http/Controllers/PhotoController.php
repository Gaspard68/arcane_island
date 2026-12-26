<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Galerie de photos : les joueurs partagent les photos du mode photo (petites images JPEG, 80 Ko au plus).
 * 3 photos partagées par joueur (la plus vieille est remplacée), une photo par minute.
 * Les autres votent (un vote par photo, jamais pour les siennes). Tri : votes de la semaine, ou les plus récentes.
 * Le joueur efface ses photos ; un admin peut effacer n'importe laquelle.
 */
class PhotoController extends Controller
{
    public const MAX_BYTES = 80 * 1024;

    public const PER_PLAYER = 3;

    public const PAGE = 12;

    public const GAP_S = 60;

    /** Règles d'une petite photo envoyée par le jeu (data:image/jpeg;base64,…). */
    public static function rules(): array
    {
        return ['required', 'string', 'max:'.(int) ceil(self::MAX_BYTES * 4 / 3 + 40), 'regex:/^data:image\/jpeg;base64,[A-Za-z0-9+\/]++={0,2}$/'];
    }

    public static function isJpeg(string $data): bool
    {
        $raw = base64_decode(substr($data, strlen('data:image/jpeg;base64,')), true);

        return $raw !== false && strlen($raw) <= self::MAX_BYTES && str_starts_with($raw, "\xFF\xD8\xFF");
    }

    private function list(Request $request): array
    {
        $me = (int) $request->user()->id;
        $tri = in_array($request->query('tri'), ['top', 'new', 'mine'], true) ? $request->query('tri') : 'top';
        $page = max(1, (int) $request->query('page', 1));
        $week = now()->subDays(7);
        $q = DB::table('photos')->select('photos.*')
            ->selectSub(DB::table('photo_votes')->selectRaw('count(*)')->whereColumn('photo_votes.photo_id', 'photos.id')->where('photo_votes.created_at', '>', $week), 'week_votes');
        if ($tri === 'mine') {
            $q->where('user_id', $me)->orderByDesc('id');
        } elseif ($tri === 'new') {
            $q->orderByDesc('id');
        } else {
            $q->orderByDesc('week_votes')->orderByDesc('votes')->orderByDesc('id');
        }
        $total = (clone $q)->count();
        $rows = $q->offset(($page - 1) * self::PAGE)->limit(self::PAGE)->get();
        $voted = DB::table('photo_votes')->where('user_id', $me)->whereIn('photo_id', $rows->pluck('id'))->pluck('photo_id')->map(fn ($i) => (int) $i)->all();
        $admin = $request->user()->isAdmin();

        return [
            'tri' => $tri, 'page' => $page, 'pages' => max(1, (int) ceil($total / self::PAGE)), 'max' => self::PER_PLAYER,
            'photos' => $rows->map(fn ($p) => [
                'id' => (int) $p->id, 'pseudo' => $p->pseudo, 'caption' => $p->caption, 'data' => $p->data,
                'votes' => (int) $p->votes, 'week_votes' => (int) $p->week_votes, 'at' => strtotime($p->created_at) * 1000,
                'mine' => (int) $p->user_id === $me, 'voted' => in_array((int) $p->id, $voted, true),
                'can_delete' => (int) $p->user_id === $me || $admin,
            ])->values()->all(),
        ];
    }

    public function index(Request $request): JsonResponse
    {
        return response()->json($this->list($request));
    }

    /** Partager une photo (data:image/jpeg;base64,…). */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'data' => self::rules(),
            'caption' => ['nullable', 'string', 'max:60'],
        ]);
        if (! self::isJpeg($data['data'])) {
            return response()->json(['message' => 'Cette image n’est pas une petite photo JPEG'], 422);
        }
        $me = $request->user();
        if (DB::table('photos')->where('user_id', $me->id)->where('created_at', '>', now()->subSeconds(self::GAP_S))->exists()) {
            return response()->json(['message' => 'Attends une minute avant de partager une autre photo'], 429);
        }
        if ($stop = ChatFilterController::check($me, (string) ($data['caption'] ?? ''), 'mot')) {
            return $stop;
        }
        DB::transaction(function () use ($me, $data) {
            DB::table('photos')->insert(['user_id' => $me->id, 'pseudo' => $me->pseudo, 'caption' => GuestbookController::clean((string) ($data['caption'] ?? '')),
                'data' => $data['data'], 'created_at' => now(), 'updated_at' => now()]);
            $keep = DB::table('photos')->where('user_id', $me->id)->orderByDesc('id')->limit(self::PER_PLAYER)->pluck('id');
            DB::table('photos')->where('user_id', $me->id)->whereNotIn('id', $keep)->delete();
        });

        return response()->json(['ok' => true] + $this->list($request), 201);
    }

    public function vote(Request $request, int $id): JsonResponse
    {
        $me = (int) $request->user()->id;
        $p = DB::table('photos')->find($id);
        if (! $p) {
            return response()->json(['message' => 'Photo introuvable'], 404);
        }
        if ((int) $p->user_id === $me) {
            return response()->json(['message' => 'Tu ne peux pas voter pour ta propre photo'], 422);
        }
        if (! DB::table('photo_votes')->insertOrIgnore(['photo_id' => $id, 'user_id' => $me, 'created_at' => now(), 'updated_at' => now()])) {
            return response()->json(['message' => 'Tu as déjà voté pour cette photo'], 409);
        }
        DB::table('photos')->where('id', $id)->increment('votes');

        return response()->json($this->list($request));
    }

    /** Effacer une photo : la sienne, ou n'importe laquelle pour un admin. */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $p = DB::table('photos')->find($id);
        if (! $p || ((int) $p->user_id !== (int) $me->id && ! $me->isAdmin())) {
            return response()->json(['message' => 'Photo introuvable'], 404);
        }
        DB::table('photos')->where('id', $id)->delete();

        return response()->json($this->list($request));
    }
}
