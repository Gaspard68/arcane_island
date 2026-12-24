<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Petites annonces (brouillon 67) : un tableau pour chercher un ami, une guilde ou un échange.
 * Une annonce par sorte et par joueur (la nouvelle remplace l'ancienne), 3 annonces par 24 h, 100 lettres au plus,
 * gros mots cachés, elles expirent après 3 jours (App\Support\GameEvents::cleanup) ; 3 signalements la cachent.
 */
class ClassifiedController extends Controller
{
    public const KINDS = ['ami', 'guilde', 'echange'];

    public const MAX = 100;

    public const PER_DAY = 3;

    public const DAYS = 3;

    public const SHOW = 40;

    public const REPORTS = 3;

    private function list(Request $request, ?string $kind): array
    {
        $me = $request->user();
        $admin = $me->isAdmin();
        $q = DB::table('classifieds')->whereNull('removed_at')->where('reports', '<', self::REPORTS)->where('created_at', '>', now()->subDays(self::DAYS));
        if ($kind) {
            $q->where('kind', $kind);
        }

        return ['kind' => $kind, 'ads' => $q->orderByDesc('id')->limit(self::SHOW)->get()->map(fn ($a) => [
            'id' => (int) $a->id, 'kind' => $a->kind, 'pseudo' => $a->pseudo, 'level' => (int) $a->level, 'text' => $a->text,
            'at' => strtotime($a->created_at) * 1000, 'ends_at' => strtotime($a->created_at) * 1000 + self::DAYS * 86_400_000,
            'mine' => (int) $a->user_id === (int) $me->id, 'can_delete' => (int) $a->user_id === (int) $me->id || $admin,
        ])->values()->all()];
    }

    private function kind(Request $request): ?string
    {
        $k = (string) $request->query('kind', '');

        return in_array($k, self::KINDS, true) ? $k : null;
    }

    public function index(Request $request): JsonResponse
    {
        return response()->json($this->list($request, $this->kind($request)));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['kind' => ['required', 'in:'.implode(',', self::KINDS)], 'text' => ['required', 'string', 'max:'.self::MAX]]);
        $me = $request->user();
        if ($stop = ChatFilterController::check($me, $data['text'], 'mot')) {
            return $stop;
        }
        $text = GuestbookController::clean($data['text']);
        if (mb_strlen($text) < 3) {
            return response()->json(['message' => 'Ton annonce est trop courte'], 422);
        }
        if (DB::table('classifieds')->where('user_id', $me->id)->where('created_at', '>', now()->subDay())->count() >= self::PER_DAY) {
            return response()->json(['message' => 'Tu as déjà posé 3 annonces aujourd’hui : reviens demain'], 429);
        }
        $save = json_decode((string) DB::table('game_saves')->where('user_id', $me->id)->value('data'), true);
        // la nouvelle remplace l'ancienne (gardée, effacée, pour compter les 3 annonces par jour)
        DB::table('classifieds')->where('user_id', $me->id)->where('kind', $data['kind'])->whereNull('removed_at')->update(['removed_at' => now()]);
        DB::table('classifieds')->insert([
            'user_id' => $me->id, 'pseudo' => $me->pseudo, 'kind' => $data['kind'], 'text' => $text,
            'level' => max(1, min(400, (int) (is_array($save) ? ($save['level'] ?? 1) : 1))), 'reports' => 0, 'created_at' => now(), 'updated_at' => now(),
        ]);

        return response()->json(['ok' => true] + $this->list($request, $data['kind']), 201);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $a = DB::table('classifieds')->where('id', $id)->whereNull('removed_at')->first();
        if (! $a || ((int) $a->user_id !== (int) $me->id && ! $me->isAdmin())) {
            return response()->json(['message' => 'Annonce introuvable'], 404);
        }
        DB::table('classifieds')->where('id', $id)->update(['removed_at' => now()]); // gardée jusqu'au ménage : effacer ne redonne pas d'annonce du jour

        return response()->json($this->list($request, $this->kind($request)));
    }

    public function report(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $a = DB::table('classifieds')->where('id', $id)->first();
        if (! $a) {
            return response()->json(['message' => 'Annonce introuvable'], 404);
        }
        if ((int) $a->user_id === (int) $me->id) {
            return response()->json(['message' => 'C’est ta propre annonce : tu peux l’effacer'], 422);
        }
        if (DB::table('classified_reports')->insertOrIgnore(['classified_id' => $id, 'user_id' => $me->id, 'created_at' => now(), 'updated_at' => now()])) {
            DB::table('classifieds')->where('id', $id)->update(['reports' => DB::table('classified_reports')->where('classified_id', $id)->count()]);
        }

        return response()->json($this->list($request, $this->kind($request)));
    }
}
