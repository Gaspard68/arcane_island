<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Liste 10 : une animation réussie (quiz, trésor, boss, tirage, compte à rebours) gardée en modèle, à relancer en un clic. */
class ShowTemplateController extends Controller
{
    public const MAX = 40;

    public function index(Request $request): JsonResponse
    {
        ServerController::admin($request);

        return $this->list($request);
    }

    public function store(Request $request): JsonResponse
    {
        $me = ServerController::admin($request);
        $d = $request->validate(['name' => ['required', 'string', 'min:2', 'max:40'], 'body' => ['required', 'array', 'max:20'], 'body.type' => ['required', 'in:quiz,tresor,boss,tirage,rebours']]);
        $json = json_encode($request->input('body'), JSON_UNESCAPED_UNICODE);
        abort_if(strlen((string) $json) > 8000, 422, 'Cette animation est trop grande pour être gardée.');
        abort_if(DB::table('show_templates')->count() >= self::MAX, 422, 'Il y a déjà '.self::MAX.' modèles : efface-en un d’abord.');
        DB::table('show_templates')->insert(['user_id' => $me->id, 'pseudo' => $me->pseudo, 'name' => trim($d['name']), 'type' => $d['body']['type'], 'body' => $json, 'created_at' => now(), 'updated_at' => now()]);

        return $this->list($request);
    }

    /** Relancer : les règles sont vérifiées comme pour une animation neuve. */
    public function launch(Request $request, int $id, LiveShowController $shows): JsonResponse
    {
        ServerController::admin($request);
        $t = DB::table('show_templates')->find($id);
        abort_unless($t, 404, 'Ce modèle n’existe plus.');
        $request->replace(json_decode($t->body, true));
        $r = $shows->store($request);
        if ($r->getStatusCode() === 201) {
            DB::table('show_templates')->where('id', $id)->increment('used');
        }

        return $r;
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $me = ServerController::admin($request);
        $t = DB::table('show_templates')->find($id);
        abort_unless($t, 404, 'Ce modèle n’existe plus.');
        abort_unless((int) $t->user_id === (int) $me->id || $me->isOwner(), 403, 'Seuls son auteur et les rois peuvent l’effacer.');
        DB::table('show_templates')->where('id', $id)->delete();

        return $this->list($request);
    }

    private function list(Request $request): JsonResponse
    {
        $me = $request->user();

        return response()->json(['templates' => DB::table('show_templates')->orderByDesc('used')->orderByDesc('id')->get()->map(fn ($t) => [
            'id' => (int) $t->id, 'name' => $t->name, 'type' => $t->type, 'by' => $t->pseudo, 'used' => (int) $t->used, 'body' => json_decode($t->body, true),
            'mine' => (int) $t->user_id === (int) $me->id || $me->isOwner(),
        ])]);
    }
}
