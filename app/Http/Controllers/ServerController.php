<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AdminLog;
use App\Support\Realtime;
use App\Support\ServerSettings;
use App\Support\WeekReport;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

/** L'état du serveur lu par tous les jeux, les réglages des admins, et les choses qu'ils posent dans les mondes. */
class ServerController extends Controller
{
    public const MAX_PER_WORLD = 150;

    public const MAX_PER_ISLAND = 400; // sur une île créée par un admin

    public const THINGS = ['decor', 'pnj', 'monstre', 'spawner', 'arbre', 'rocher', 'minerai', 'coffre', 'portail'];

    public const MAX_BATCH = 100;

    /** Ce qu'un personnage ou un monstre créé par un admin peut faire (le jeu les applique). */
    public const FUNCTIONS = ['parler', 'jeu', 'geler', 'soigner', 'blesser', 'cadeau', 'voyage', 'effet', 'vitesse', 'suivre', 'pousser', 'vendre', 'quete'];

    /** Les types d'un monstre posé (sans type : normal). Il peut en avoir plusieurs. */
    public const VARIANTS = ['dore', 'nocturne', 'ombre', 'paisible', 'malin', 'rapide', 'explosif', 'regen', 'invisible', 'blinde'];

    /** Lu par tous les joueurs (invités compris) toutes les 15 secondes, et tout de suite quand un admin change quelque chose. */
    public function show(Request $request): JsonResponse
    {
        $me = $request->user('sanctum');
        $s = ServerSettings::all();
        $last = DB::table('world_things')->selectRaw('COUNT(*) as n, MAX(id) as id')->first();

        return response()->json([
            'now' => MultiplayerController::nowMs(),
            'maintenance' => $s['maintenance'] ?: null,
            'slow' => (int) ($s['slow']['seconds'] ?? 0),
            'closed' => (object) $s['closed'],
            'bonus' => (object) $s['bonus'],
            'rules' => (object) $s['rules'],
            'models' => (bool) ($s['models']['on'] ?? false), // les nouveaux modèles 3D sont montrés à tous (sinon : aux rois seulement)
            'gone' => array_column($s['gone'], 'id'),
            'islands' => DB::table('admin_islands')->selectRaw('COUNT(*) as n, SUM(public) as p, MAX(updated_at) as t')->get()->map(fn ($i) => $i->n.'-'.$i->p.'-'.$i->t)->first(),
            'creations' => AdminCreationController::signature(),
            'things' => $last->n.'-'.$last->id, // change quand une chose est posée ou enlevée
            'shows' => LiveShowController::visible($me),
            'mod' => (bool) $me?->isMod(),
        ])->header('Cache-Control', 'no-store');
    }

    public function maintenance(Request $request): JsonResponse
    {
        $me = self::admin($request);
        $d = $request->validate(['on' => ['required', 'boolean'], 'message' => ['nullable', 'string', 'max:300'], 'minutes' => ['nullable', 'integer', 'min:0', 'max:1440']]);

        return $this->change($me, 'maintenance', $d['on'] ? [
            'at' => MultiplayerController::nowMs() + 60_000 * (int) ($d['minutes'] ?? 0),
            'message' => trim((string) ($d['message'] ?? '')) ?: 'Le jeu est fermé un petit moment pour une mise à jour.', 'by' => $me->pseudo,
        ] : []);
    }

    public function slow(Request $request): JsonResponse
    {
        $me = self::admin($request);
        $d = $request->validate(['seconds' => ['required', 'integer', 'min:0', 'max:300']]);

        return $this->change($me, 'slow', $d['seconds'] ? ['seconds' => (int) $d['seconds']] : []);
    }

    /** Fermer une île (minutes : 0 = jusqu'à ce qu'on la rouvre) ou l'ouvrir. */
    public function island(Request $request): JsonResponse
    {
        $me = self::admin($request);
        $d = $request->validate(['world' => self::WORLD, 'closed' => ['required', 'boolean'], 'reason' => ['nullable', 'string', 'max:200'], 'minutes' => ['nullable', 'integer', 'min:0', 'max:43200']]);
        if ($d['closed'] && $d['world'] === 'ile_depart') {
            return response()->json(['message' => 'L’Île de départ reste toujours ouverte : c’est là que les joueurs reviennent.'], 422);
        }
        $all = ServerSettings::all()['closed'];
        unset($all[$d['world']]);
        if ($d['closed']) {
            $all[$d['world']] = ['reason' => trim((string) ($d['reason'] ?? '')), 'until' => self::until($d['minutes'] ?? 0), 'by' => $me->pseudo];
        }

        return $this->change($me, 'closed', $all, $d['world']);
    }

    /** Bonus pour tout le monde : or, xp ou butin. mult = 1 : arrêter. */
    public function bonus(Request $request): JsonResponse
    {
        $me = self::admin($request);
        $d = $request->validate(['k' => ['required', 'in:or,xp,butin'], 'mult' => ['required', 'numeric', 'min:1', 'max:5'], 'minutes' => ['nullable', 'integer', 'min:1', 'max:10080']]);
        $all = ServerSettings::all()['bonus'];
        unset($all[$d['k']]);
        if ($d['mult'] > 1) {
            $all[$d['k']] = ['mult' => (float) $d['mult'], 'until' => self::until($d['minutes'] ?? 60), 'by' => $me->pseudo];
        }

        return $this->change($me, 'bonus', $all, $d['k']);
    }

    public function rules(Request $request): JsonResponse
    {
        $me = self::admin($request);
        $d = $request->validate(['world' => self::WORLD, 'grav' => ['required', 'numeric', 'min:0.2', 'max:3'], 'speed' => ['required', 'numeric', 'min:0.3', 'max:3'],
            'night' => ['required', 'boolean'], 'giant' => ['required', 'numeric', 'min:0.4', 'max:4']]);
        $all = ServerSettings::all()['rules'];
        unset($all[$d['world']]);
        $r = ['grav' => (float) $d['grav'], 'speed' => (float) $d['speed'], 'night' => (bool) $d['night'], 'giant' => (float) $d['giant']];
        if ($r !== ['grav' => 1.0, 'speed' => 1.0, 'night' => false, 'giant' => 1.0]) {
            $all[$d['world']] = $r;
        }

        return $this->change($me, 'rules', $all, $d['world']);
    }

    /** Liste 7 : montrer les nouveaux modèles 3D à tous les joueurs, ou seulement aux rois. */
    public function models(Request $request): JsonResponse
    {
        $me = self::king($request);
        $d = $request->validate(['on' => ['required', 'boolean']]);

        return $this->change($me, 'models', $d['on'] ? ['on' => true, 'by' => $me->pseudo] : []);
    }

    /** Liste 7 : les bilans du dimanche, et la semaine en cours. */
    public function reports(Request $request): JsonResponse
    {
        self::king($request);
        $m = WeekReport::monday();

        return response()->json(['now' => ['week' => $m->toDateString()] + WeekReport::numbers($m), 'reports' => WeekReport::last()]);
    }

    /* ------------------------------------------------------------ choses posées dans les mondes */

    public function things(Request $request, string $world): JsonResponse
    {
        $hidden = AdminIslandController::secret($world) && ! $request->user('sanctum')?->isAdmin();

        return response()->json(['things' => $hidden ? [] : DB::table('world_things')->where('world', $world)->orderBy('id')->get()->map(fn ($t) => [
            'id' => (int) $t->id, 'kind' => $t->kind, 'x' => (float) $t->x, 'z' => (float) $t->z, 'rot' => (float) $t->rot, 'data' => json_decode($t->data, true), 'by' => $t->by_pseudo,
        ])])->header('Cache-Control', 'no-store');
    }

    /** Ce qu'on peut poser, et ce qu'on peut régler dessus. */
    public static function thingRules(): array
    {
        return [
            'kind' => ['required', 'in:'.implode(',', self::THINGS)],
            'x' => ['required', 'numeric', 'between:-2000,2000'], 'z' => ['required', 'numeric', 'between:-2000,2000'], 'rot' => ['nullable', 'numeric', 'between:-10,10'],
            'data' => ['required', 'array:type,name,size,text,look,lines,fns,when,base,variant,variants,color,color2,hp,dmg,speed,calm,gold,item,count,radius,delay,level,wood,ore,to,every,give,hits'],
            'data.type' => ['required_if:kind,decor', 'string', 'max:20', 'regex:/^[a-z0-9_]+$/'],
            'data.name' => ['nullable', 'string', 'max:30'], 'data.text' => ['nullable', 'string', 'max:120'],
            'data.size' => ['nullable', 'numeric', 'between:0.3,6'],
            'data.look' => ['nullable', 'array:skin,shirt,pants,hair,hat'], 'data.look.*' => ['nullable', 'integer', 'between:0,16777215'],
            'data.lines' => ['nullable', 'array', 'max:8'], 'data.lines.*' => ['string', 'max:160'],
            'data.fns' => ['nullable', 'array', 'max:6'], 'data.fns.*' => ['array:k,v'],
            'data.fns.*.k' => ['required', 'in:'.implode(',', self::FUNCTIONS)], 'data.fns.*.v' => ['nullable', 'string', 'max:60', 'regex:/^[\pL\pN_\/ :.-]*$/u'],
            'data.when' => ['nullable', 'in:parler,toucher,approche,mort'],
            'data.base' => ['required_if:kind,monstre,spawner', 'string', 'max:60', 'regex:/^[a-z0-9_]+$/'],
            'data.variant' => ['nullable', 'in:'.implode(',', self::VARIANTS)], // un seul type : les monstres posés avant les mélanges
            'data.variants' => ['nullable', 'array', 'max:6'], 'data.variants.*' => ['distinct', 'in:'.implode(',', self::VARIANTS)],
            'data.color' => ['nullable', 'integer', 'between:0,16777215'], 'data.color2' => ['nullable', 'integer', 'between:0,16777215'],
            'data.hp' => ['nullable', 'integer', 'between:1,1000000000'], 'data.dmg' => ['nullable', 'integer', 'between:0,1000000'],
            'data.speed' => ['nullable', 'numeric', 'between:0,4'], 'data.calm' => ['nullable', 'boolean'],
            'data.gold' => ['nullable', 'integer', 'between:0,10000000'],
            'data.item' => ['nullable', 'array:kind,key,qty,pct'], 'data.item.kind' => ['required_with:data.item', 'in:ore,res,potion,mpotion,weapon,egg'],
            'data.item.key' => ['required_with:data.item', 'regex:/^[a-z0-9_]{1,40}$/'], 'data.item.qty' => ['required_with:data.item', 'integer', 'between:1,20'], 'data.item.pct' => ['required_with:data.item', 'integer', 'between:1,100'],
            // un point d'apparition : combien de monstres, à quelle distance, de quel niveau, et leur retour (en secondes, 0 = jamais ; aussi pour les arbres, rochers, minerais et coffres)
            'data.count' => ['required_if:kind,spawner', 'integer', 'between:1,30'], 'data.radius' => ['nullable', 'numeric', 'between:1,60'],
            'data.delay' => ['nullable', 'integer', 'between:0,604800'], 'data.level' => ['nullable', 'integer', 'between:1,100000'],
            'data.give' => ['nullable', 'integer', 'between:1,1000'], 'data.hits' => ['nullable', 'integer', 'between:1,100'], // ce que donne un arbre, un rocher ou un minerai, et en combien de coups
            'data.wood' => ['nullable', 'string', 'max:30', 'regex:/^[a-z0-9_]+$/'],
            'data.ore' => ['required_if:kind,minerai', 'string', 'max:30', 'regex:/^[a-z0-9_]+$/'],
            'data.to' => ['required_if:kind,portail', 'string', 'max:60', 'regex:/^[a-z0-9_]+$/'],
            'data.every' => ['nullable', 'in:jour,heure,une'],
        ];
    }

    private static function room(string $world, int $more): void
    {
        $max = str_starts_with($world, AdminIslandController::PREFIX) ? self::MAX_PER_ISLAND : self::MAX_PER_WORLD;
        abort_if(DB::table('world_things')->where('world', $world)->count() + $more > $max, 422, 'Il y a trop de choses posées sur cette île ('.$max.' au plus) : enlèves-en avant.');
    }

    private static function row(string $world, array $d, string $by): array
    {
        foreach (['name', 'text'] as $k) {
            $d['data'][$k] = trim((string) ($d['data'][$k] ?? ''));
        }

        return ['world' => $world, 'kind' => $d['kind'], 'x' => $d['x'], 'z' => $d['z'], 'rot' => $d['rot'] ?? 0, 'data' => json_encode($d['data'], JSON_UNESCAPED_UNICODE), 'by_pseudo' => $by, 'created_at' => now(), 'updated_at' => now()];
    }

    /** Poser une chose, ou changer celle qui a ce numéro. */
    public function put(Request $request, ?int $id = null): JsonResponse
    {
        $me = self::admin($request);
        $d = $request->validate(['world' => self::WORLD] + self::thingRules());
        if ($id !== null) { // un nouveau numéro : tous les jeux voient que quelque chose a changé
            abort_unless(DB::table('world_things')->where('id', $id)->delete(), 404, 'Cette chose a déjà été enlevée.');
        } else {
            self::room($d['world'], 1);
        }
        $new = DB::table('world_things')->insertGetId(self::row($d['world'], $d, $me->pseudo));
        AdminLog::add($me, 'poser_'.$d['kind'], ($d['data']['name'] ?? '') ?: ($d['data']['type'] ?? $d['data']['base'] ?? null), ['monde' => $d['world']]);
        ServerSettings::tell();

        return response()->json(['id' => $new], 201);
    }

    /** Coller une construction : plusieurs choses d'un coup. */
    public function paste(Request $request): JsonResponse
    {
        $me = self::admin($request);
        $d = $request->validate(['world' => self::WORLD, 'things' => ['required', 'array', 'min:1', 'max:'.self::MAX_BATCH], 'things.*' => ['array:kind,x,z,rot,data']]);
        $rows = array_map(fn ($t) => self::row($d['world'], Validator::make($t, self::thingRules())->validate(), $me->pseudo), array_values($request->input('things')));
        self::room($d['world'], count($rows));
        $ids = DB::transaction(fn () => array_map(fn ($r) => DB::table('world_things')->insertGetId($r), $rows));
        AdminLog::add($me, 'coller', count($rows).' choses', ['monde' => $d['world']]);
        ServerSettings::tell();

        return response()->json(['ids' => $ids], 201);
    }

    /** Enlever plusieurs choses d'un coup. */
    public function dropMany(Request $request): JsonResponse
    {
        $me = self::admin($request);
        $d = $request->validate(['ids' => ['required', 'array', 'min:1', 'max:'.self::MAX_PER_ISLAND], 'ids.*' => ['integer']]);
        $n = DB::table('world_things')->whereIn('id', $d['ids'])->delete();
        AdminLog::add($me, 'enlever_lot', $n.' choses');
        ServerSettings::tell();

        return response()->json(['removed' => $n]);
    }

    public function drop(Request $request, int $id): JsonResponse
    {
        $me = self::admin($request);
        $t = DB::table('world_things')->find($id) ?? abort(404, 'Cette chose a déjà été enlevée.');
        DB::table('world_things')->where('id', $id)->delete();
        AdminLog::add($me, 'enlever_'.$t->kind, null, ['monde' => $t->world]);
        ServerSettings::tell();

        return response()->json(['ok' => true]);
    }

    /* ------------------------------------------------------------ tchat */

    /** Les derniers messages de ma session (pour choisir celui à effacer). */
    public function messages(Request $request): JsonResponse
    {
        $me = self::mod($request);
        $sid = (int) app(MultiplayerController::class)->sessionOf($me)->id;

        return response()->json(['messages' => DB::table('mp_messages')->where('session_id', $sid)->orderByDesc('id')->limit(40)->get(['id', 'pseudo', 'text', 'created_at'])]);
    }

    /** Effacer un message chez tout le monde ; sans numéro : tout le tchat de ma session. */
    public function erase(Request $request, ?int $id = null): JsonResponse
    {
        $me = self::mod($request);
        $sid = (int) app(MultiplayerController::class)->sessionOf($me)->id;
        $rows = DB::table('mp_messages')->where('session_id', $sid)->when($id !== null, fn ($q) => $q->where('id', $id))->orderByDesc('id')->limit(200)->get(['id', 'pseudo', 'text']);
        if ($rows->isEmpty()) {
            return response()->json(['message' => $id === null ? 'Le tchat est déjà vide.' : 'Ce message n’est plus là.'], 404);
        }
        DB::table('mp_messages')->whereIn('id', $rows->pluck('id'))->delete();
        $now = MultiplayerController::nowMs();
        $gone = array_filter(ServerSettings::get('gone'), fn ($g) => $g['at'] > $now - 600_000); // les jeux le lisent dans les secondes qui suivent
        ServerSettings::set('gone', array_slice(array_merge($rows->map(fn ($m) => ['id' => (int) $m->id, 'at' => $now])->all(), $gone), 0, 400));
        AdminLog::add($me, 'tchat_efface', $id === null ? null : $rows[0]->pseudo, $id === null ? ['messages' => $rows->count()] : ['texte' => $rows[0]->text]);

        return response()->json(['ok' => true, 'ids' => $rows->pluck('id')]);
    }

    /* ------------------------------------------------------------ ordres à tous les joueurs de la session */

    /** Rassembler : chaque joueur de la session reçoit l'invitation (il accepte ou refuse). */
    public function gather(Request $request): JsonResponse
    {
        $me = self::admin($request);
        $d = $request->validate(['world' => self::WORLD, 'x' => ['required', 'numeric', 'between:-2000,2000'], 'z' => ['required', 'numeric', 'between:-2000,2000'], 'text' => ['nullable', 'string', 'max:120']]);
        $n = self::toSession($me, ['k' => 'gather', 'by' => $me->pseudo, 'world' => $d['world'], 'x' => (float) $d['x'], 'z' => (float) $d['z'], 'text' => trim((string) ($d['text'] ?? ''))]);
        AdminLog::add($me, 'rassembler', null, ['monde' => $d['world'], 'joueurs' => $n]);

        return response()->json(['ok' => true, 'players' => $n]);
    }

    /** Faire parler un personnage ou un monstre : les joueurs de la session qui sont sur la même île voient sa bulle. */
    public function speak(Request $request): JsonResponse
    {
        $me = self::admin($request);
        $d = $request->validate(['world' => self::WORLD, 'x' => ['required', 'numeric', 'between:-2000,2000'], 'z' => ['required', 'numeric', 'between:-2000,2000'], 'name' => ['nullable', 'string', 'max:40'], 'text' => ['required', 'string', 'max:160']]);
        $n = self::toSession($me, ['k' => 'speak', 'world' => $d['world'], 'x' => (float) $d['x'], 'z' => (float) $d['z'], 'name' => (string) ($d['name'] ?? ''), 'text' => trim($d['text'])], $d['world']);

        return response()->json(['ok' => true, 'players' => $n]);
    }

    private static function toSession(User $me, array $payload, ?string $world = null): int
    {
        $sid = (int) app(MultiplayerController::class)->sessionOf($me)->id;
        $to = ServerSettings::online()->where('session_id', $sid)->where('user_id', '!=', $me->id);
        if ($world !== null) {
            $to = $to->where('world', $world);
        }
        foreach ($to as $p) {
            self::order($sid, (int) $p->user_id, $me, $payload);
        }

        return $to->count();
    }

    /** Un ordre pour le jeu d'un joueur : tout de suite s'il joue, sinon il attend au plus une heure. */
    public static function order(int $sid, int $to, User $me, array $payload): void
    {
        $id = DB::table('mp_events')->insertGetId(['session_id' => $sid, 'to_user_id' => $to, 'from_user_id' => $me->id, 'type' => 'remote', 'payload' => json_encode($payload), 'created_at' => now(), 'updated_at' => now()]);
        Realtime::player($to, 'event', ['id' => $id, 'type' => 'remote', 'from' => $me->id, 'payload' => $payload]);
    }

    /* ------------------------------------------------------------ outils */

    public const WORLD = ['required', 'string', 'max:60', 'regex:/^[a-z0-9_]+$/'];

    private static function until(int|string $minutes): int
    {
        return (int) $minutes ? MultiplayerController::nowMs() + 60_000 * (int) $minutes : 0;
    }

    private function change(User $me, string $key, array $value, ?string $target = null): JsonResponse
    {
        ServerSettings::set($key, $value);
        AdminLog::add($me, 'reglage_'.$key, $target, $value);

        return response()->json(['ok' => true, 'value' => $value]);
    }

    public static function admin(Request $request): User
    {
        $me = $request->user();
        abort_unless($me->isAdmin(), 403, 'Commande réservée aux admins du jeu.');

        return $me;
    }

    public static function king(Request $request): User
    {
        $me = $request->user();
        abort_unless($me->isOwner(), 403, 'Réservé aux rois.');

        return $me;
    }

    public static function mod(Request $request): User
    {
        $me = $request->user();
        abort_unless($me->isMod(), 403, 'Commande réservée aux admins et aux aide-admins.');

        return $me;
    }
}
