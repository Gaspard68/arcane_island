<?php

namespace App\Http\Controllers;

use App\Support\AdminLog;
use App\Support\ServerSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Les îles créées par les admins : préparées en secret (seuls les admins les voient), puis montrées à tout le monde d'un coup. */
class AdminIslandController extends Controller
{
    public const PREFIX = 'ile_a';

    public const MAX = 80;

    public const KINDS = ['normal', 'nuit', 'lave', 'espace', 'eau', 'ciel'];

    /** Une île que les joueurs ne doivent pas encore voir. */
    public static function secret(string $world): bool
    {
        return preg_match('/^'.self::PREFIX.'(\d+)$/', $world, $m) && ! DB::table('admin_islands')->where('id', $m[1])->where('public', true)->exists();
    }

    /** Lu par tous les joueurs (invités compris) : les îles montrées, et aussi les brouillons pour un admin. */
    public function index(Request $request): JsonResponse
    {
        $admin = (bool) $request->user('sanctum')?->isAdmin();

        return response()->json(['list' => DB::table('admin_islands')->when(! $admin, fn ($q) => $q->where('public', true))->orderBy('id')->get()->map(fn ($i) => [
            'id' => (int) $i->id, 'world' => self::PREFIX.$i->id, 'name' => $i->name, 'universe' => $i->universe, 'data' => json_decode($i->data, true), 'public' => (bool) $i->public, 'by' => $i->by_pseudo,
        ])])->header('Cache-Control', 'no-store');
    }

    /** Créer une île, ou changer celle qui a ce numéro. */
    public function store(Request $request, ?int $id = null): JsonResponse
    {
        $me = ServerController::admin($request);
        $color = ['required', 'integer', 'between:0,16777215'];
        $d = $request->validate([
            'name' => ['required', 'string', 'max:40', 'not_regex:/[<>"&]/'], 'universe' => ['required', 'string', 'max:40', 'not_regex:/[<>"&]/'], // montrés dans la carte et les portails
            'data' => ['required', 'array:kind,ground,sand,sea,sky,size,lmin,lmax,deco,relief,music,welcome,univ,mer,like,vie'],
            'data.kind' => ['required', 'in:'.implode(',', self::KINDS)],
            'data.ground' => $color, 'data.sand' => $color, 'data.sea' => $color, 'data.sky' => $color,
            'data.size' => ['required', 'integer', 'between:18,80'],
            'data.lmin' => ['required', 'integer', 'between:1,100000'], 'data.lmax' => ['required', 'integer', 'between:1,100000', 'gte:data.lmin'],
            'data.deco' => ['nullable', 'string', 'max:30', 'regex:/^[a-z0-9_]*$/'], 'data.relief' => ['nullable', 'boolean'],
            'data.music' => ['nullable', 'string', 'max:20', 'regex:/^[a-zA-Z0-9_]*$/'], 'data.welcome' => ['nullable', 'string', 'max:120'],
            'data.univ' => ['nullable', 'integer', 'min:1'], // l'univers créé auquel elle appartient
            'data.like' => ['nullable', 'string', 'regex:/^[a-z0-9_]{1,40}$/'], 'data.vie' => ['nullable', 'boolean'], // le monde du jeu qu'elle copie, avec ou sans ses monstres
            'data.mer' => ['nullable', 'array:x,z'], 'data.mer.x' => ['required_with:data.mer', 'integer', 'between:-2500,2500'], 'data.mer.z' => ['required_with:data.mer', 'integer', 'between:-2500,2500'], // sa place dans la Grande Mer
        ]);
        $row = ['name' => trim($d['name']), 'universe' => trim($d['universe']), 'data' => json_encode($d['data'], JSON_UNESCAPED_UNICODE), 'updated_at' => now()];
        if ($id !== null) {
            abort_unless(DB::table('admin_islands')->where('id', $id)->exists(), 404, 'Cette île n’existe plus.');
            DB::table('admin_islands')->where('id', $id)->update($row);
        } elseif (DB::table('admin_islands')->count() >= self::MAX) {
            return response()->json(['message' => 'Il y a déjà '.self::MAX.' îles créées : effaces-en une avant.'], 422);
        } else {
            $id = DB::table('admin_islands')->insertGetId($row + ['by_pseudo' => $me->pseudo, 'created_at' => now()]);
        }
        AdminLog::add($me, 'ile_reglee', $row['name'], ['monde' => self::PREFIX.$id]);

        return $this->changed($request, $id);
    }

    /** Montrer l'île à tout le monde, ou la cacher de nouveau. */
    public function publish(Request $request, int $id): JsonResponse
    {
        $me = ServerController::admin($request);
        $d = $request->validate(['public' => ['required', 'boolean']]);
        $i = DB::table('admin_islands')->find($id) ?? abort(404, 'Cette île n’existe plus.');
        DB::table('admin_islands')->where('id', $id)->update(['public' => $d['public'], 'updated_at' => now()]);
        AdminLog::add($me, $d['public'] ? 'ile_montree' : 'ile_cachee', $i->name, ['monde' => self::PREFIX.$id]);

        return $this->changed($request, $id);
    }

    /** Effacer l'île et tout ce qui est posé dessus. */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $me = ServerController::admin($request);
        $i = DB::table('admin_islands')->find($id) ?? abort(404, 'Cette île n’existe plus.');
        DB::table('world_things')->where('world', self::PREFIX.$id)->delete();
        DB::table('admin_islands')->where('id', $id)->delete();
        AdminLog::add($me, 'ile_effacee', $i->name, ['monde' => self::PREFIX.$id]);

        return $this->changed($request, $id);
    }

    private function changed(Request $request, int $id): JsonResponse
    {
        ServerSettings::tell();

        return response()->json(['id' => $id] + $this->index($request)->getData(true));
    }
}
