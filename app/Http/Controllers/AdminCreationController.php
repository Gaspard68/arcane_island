<?php

namespace App\Http\Controllers;

use App\Support\AdminLog;
use App\Support\ServerSettings;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

/** Ce que les admins créent de zéro : univers, armes, monstres, personnages et minerais. Secret tant qu'on ne le montre pas. */
class AdminCreationController extends Controller
{
    public const KINDS = ['univers', 'arme', 'monstre', 'pnj', 'minerai'];

    /** Ce qui peut rester dans le sac d'un joueur : on ne l'enlève jamais vraiment après l'avoir montré. */
    public const BAG = ['arme', 'minerai', 'monstre']; // un monstre peut être une monture ou un compagnon

    public const MAX = 80; // de chaque sorte

    public const WEAPON_TYPES = ['melee', 'bow', 'staff', 'boomerang', 'bomb'];

    public const EFFECTS = ['burn', 'pierce', 'root', 'pull', 'wave'];

    public const SPECIALS = ['shock', 'charge', 'breath', 'volley', 'bolt', 'pull', 'heal'];

    public const SHAPES = ['blob', 'quad', 'mush', 'tree', 'beetle', 'scorpion', 'humanoid', 'dragon', 'dino', 'bird', 'fish', 'octo', 'worm', 'ghost', 'frog', 'jelly', 'ray', 'twister', 'spiky', 'cube'];

    public const SKINS = ['fur', 'scales', 'chitin', 'rock', 'metal', 'skin', 'bark', 'cloth', 'feather', 'bone', 'gel', 'crystal', 'ghost', 'wet'];

    public const PARTS = ['cornes', 'licorne', 'ailes', 'couronne', 'pics', 'aura', 'chapeau', 'antennes'];

    /** Lu par tous les joueurs (invités compris) : ce qui est montré, et aussi ce qui est secret pour un admin. */
    public function index(Request $request): JsonResponse
    {
        $admin = (bool) $request->user('sanctum')?->isAdmin();
        $rows = DB::table('admin_creations')->when(! $admin, fn (Builder $q) => $q->where(fn (Builder $w) => $w->where('public', true)->orWhere(fn (Builder $b) => $b->where('seen', true)->whereIn('kind', self::BAG))))->orderBy('id')->get();

        return response()->json(['list' => $rows->map(fn ($c) => [
            'id' => (int) $c->id, 'kind' => $c->kind, 'name' => $c->name, 'data' => json_decode($c->data, true), 'public' => (bool) $c->public, 'gone' => (bool) $c->gone, 'by' => $c->by_pseudo,
        ])])->header('Cache-Control', 'no-store');
    }

    /** Change dès que quelque chose est créé, changé, montré ou effacé. */
    public static function signature(): string
    {
        $s = DB::table('admin_creations')->selectRaw('COUNT(*) as n, SUM(rev) as r, MAX(id) as m')->first();

        return $s->n.'-'.$s->r.'-'.$s->m;
    }

    /** Créer, ou changer la création qui a ce numéro. */
    public function store(Request $request, ?int $id = null): JsonResponse
    {
        $me = ServerController::admin($request);
        $kind = $request->validate(['kind' => ['required', 'in:'.implode(',', self::KINDS)]])['kind'];
        $d = $request->validate(['name' => ['required', 'string', 'max:'.($kind === 'univers' ? 40 : 30), 'not_regex:/[<>"&]/'], 'data.univ' => ['nullable', 'integer', 'min:1']] + self::rules($kind));
        $row = ['name' => trim($d['name']), 'data' => json_encode($d['data'], JSON_UNESCAPED_UNICODE), 'updated_at' => now()];
        if ($id !== null) {
            $old = self::find($id);
            abort_unless($old->kind === $kind, 422, 'Cette création est d’une autre sorte.');
            DB::table('admin_creations')->where('id', $id)->update($row + ['rev' => $old->rev + 1]);
        } elseif (DB::table('admin_creations')->where('kind', $kind)->where('gone', false)->count() >= self::MAX) {
            return response()->json(['message' => 'Il y en a déjà '.self::MAX.' : effaces-en avant.'], 422);
        } else {
            $id = DB::table('admin_creations')->insertGetId($row + ['kind' => $kind, 'by_pseudo' => $me->pseudo, 'created_at' => now()]);
        }
        AdminLog::add($me, 'creation_reglee', $row['name'], ['sorte' => $kind]);

        return $this->changed($request, $id);
    }

    /** Montrer à tout le monde, ou cacher. Pour un univers : aussi ses îles et tout ce qu'il contient. */
    public function publish(Request $request, int $id): JsonResponse
    {
        $me = ServerController::admin($request);
        $on = (bool) $request->validate(['public' => ['required', 'boolean']])['public'];
        $c = self::find($id);
        DB::transaction(function () use ($c, $id, $on) {
            $all = DB::table('admin_creations')->where('gone', false)->where(fn (Builder $q) => $q->where('id', $id)->when($c->kind === 'univers', fn (Builder $u) => $u->orWhere('data->univ', $id)));
            $all->update(['public' => $on, 'rev' => DB::raw('rev + 1'), 'updated_at' => now()] + ($on ? ['seen' => true] : []));
            if ($c->kind === 'univers') {
                DB::table('admin_islands')->where('data->univ', $id)->update(['public' => $on, 'updated_at' => now()]);
            }
        });
        AdminLog::add($me, $on ? 'creation_montree' : 'creation_cachee', $c->name, ['sorte' => $c->kind]);

        return $this->changed($request, $id);
    }

    /** Effacer. Une arme, un minerai ou un monstre (monture, compagnon) déjà montré reste chez les joueurs qui en ont. */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $me = ServerController::admin($request);
        $c = self::find($id);
        DB::transaction(function () use ($c, $id) {
            if ($c->kind === 'monstre') {
                DB::table('world_things')->whereIn('kind', ['monstre', 'spawner'])->where('data->base', 'crea_m'.$id)->delete();
            }
            if ($c->kind === 'minerai') {
                DB::table('world_things')->where('kind', 'minerai')->where('data->ore', 'crea_o'.$id)->delete();
            }
            if ($c->seen && in_array($c->kind, self::BAG, true)) {
                DB::table('admin_creations')->where('id', $id)->update(['gone' => true, 'public' => false, 'rev' => $c->rev + 1, 'updated_at' => now()]);
            } else {
                DB::table('admin_creations')->where('id', $id)->delete();
            }
        });
        AdminLog::add($me, 'creation_effacee', $c->name, ['sorte' => $c->kind]);

        return $this->changed($request, $id);
    }

    private static function find(int $id): object
    {
        return DB::table('admin_creations')->where('gone', false)->find($id) ?? abort(404, 'Cette création n’existe plus.');
    }

    /** Ce qu'on peut régler sur chaque sorte de création. */
    private static function rules(string $kind): array
    {
        $color = ['required', 'integer', 'between:0,16777215'];
        $text = fn (int $max) => ['nullable', 'string', 'max:'.$max];
        $like = ['nullable', 'string', 'regex:/^[a-z0-9_]{1,40}$/']; // la vraie arme, créature ou île du jeu dont elle prend le modèle
        $data = fn (string $keys) => ['required', 'array:univ,'.$keys];

        return match ($kind) {
            'univers' => ['data' => $data('icon,color,text,home,style'), 'data.icon' => ['required', 'string', 'max:8', 'not_regex:/[<>"&\w]/'], 'data.color' => $color, 'data.text' => $text(200), 'data.home' => ['nullable', 'integer', 'min:1'], 'data.style' => $like],
            'arme' => ['data' => $data('type,model,like,color,color2,scale,dmg,range,cd,mana,effect,glow,price,special,spname,desc'),
                'data.type' => ['required', 'in:'.implode(',', self::WEAPON_TYPES)], 'data.model' => ['required', 'regex:/^[a-z]{2,16}$/'], 'data.like' => $like,
                'data.color' => $color, 'data.color2' => ['nullable', 'integer', 'between:0,16777215'], 'data.scale' => ['required', 'numeric', 'between:0.5,2.5'],
                'data.dmg' => ['required', 'integer', 'between:1,100000'], 'data.range' => ['required', 'numeric', 'between:1.5,30'], 'data.cd' => ['required', 'numeric', 'between:0.15,3'],
                'data.mana' => ['nullable', 'integer', 'between:0,500'], 'data.effect' => ['nullable', 'in:'.implode(',', self::EFFECTS)], 'data.glow' => ['nullable', 'boolean'],
                'data.price' => ['required', 'integer', 'between:0,100000000'], 'data.special' => ['nullable', 'in:'.implode(',', self::SPECIALS)], 'data.spname' => $text(30), 'data.desc' => $text(120)],
            'monstre' => ['data' => $data('shape,like,skin,color,color2,size,hp,dmg,speed,parts,gold,item,special,spname,desc'),
                'data.shape' => ['required', 'in:'.implode(',', self::SHAPES)], 'data.like' => $like, 'data.skin' => ['nullable', 'in:'.implode(',', self::SKINS)],
                'data.color' => $color, 'data.color2' => $color, 'data.size' => ['required', 'numeric', 'between:0.4,6'],
                'data.hp' => ['required', 'integer', 'between:1,1000000'], 'data.dmg' => ['required', 'integer', 'between:0,10000'], 'data.speed' => ['required', 'numeric', 'between:0,10'],
                'data.parts' => ['nullable', 'array', 'max:8'], 'data.parts.*' => ['distinct', 'in:'.implode(',', self::PARTS)], 'data.boss' => ['nullable', 'boolean'],
                'data.special' => ['nullable', 'in:'.implode(',', self::SPECIALS)], 'data.spname' => $text(30), 'data.desc' => $text(120)]
                + Arr::only(ServerController::thingRules(), ['data.gold', 'data.item', 'data.item.kind', 'data.item.key', 'data.item.qty', 'data.item.pct']),
            'pnj' => ['data' => $data('size,look,lines,fns,when')] + Arr::only(ServerController::thingRules(), ['data.size', 'data.look', 'data.look.*', 'data.lines', 'data.lines.*', 'data.fns', 'data.fns.*', 'data.fns.*.k', 'data.fns.*.v', 'data.when']),
            'minerai' => ['data' => $data('color,price'), 'data.color' => $color, 'data.price' => ['required', 'integer', 'between:1,100000']],
        };
    }

    private function changed(Request $request, int $id): JsonResponse
    {
        ServerSettings::tell();

        return response()->json(['id' => $id] + $this->index($request)->getData(true));
    }
}
