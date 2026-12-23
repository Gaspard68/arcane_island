<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AdminLog;
use App\Support\Perms;
use App\Support\Realtime;
use App\Support\Wallet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Ce que les joueurs créent pour les autres :
 * - un parcours (plateformes, pièges, arrivée) : en ligne tout de suite, noté par ceux qui l'ont fini ;
 * - des montagnes russes (rails) : pareil, noté par ceux qui ont fait un tour ;
 * - une quête (personnage, texte, but, récompense) : le créateur paie toutes les récompenses d'avance (Wallet) et un admin la valide.
 *   Refusée ou effacée : l'argent qui reste est rendu.
 */
class CreationController extends Controller
{
    public const MAX = 5; // créations par joueur et par sorte

    public const PARTS = ['plat', 'mobile', 'pic', 'ressort', 'fin'];

    public const RAILS = ['droit', 'monte', 'descend', 'gauche', 'droite', 'boucle', 'vrille', 'turbo'];

    public const QUEST_WAIT_S = 20; // on ne finit pas une quête en moins de 20 s

    private static function view(object $c, int $me, ?object $mark = null, bool $full = false): array
    {
        return ['id' => (int) $c->id, 'kind' => $c->kind, 'name' => $c->name, 'by' => $c->pseudo, 'mine' => (int) $c->user_id === $me, 'status' => $c->status,
            'reward' => (int) $c->reward, 'places' => (int) $c->places, 'plays' => (int) $c->plays, 'votes' => (int) $c->votes,
            'stars' => $c->votes ? round($c->stars / $c->votes, 1) : null,
            'my_stars' => $mark?->stars, 'my_ms' => $mark?->best_ms, 'started' => (bool) $mark, 'done' => (bool) $mark?->done_at,
        ] + ($full || $c->kind === 'quete' ? ['data' => json_decode($c->data, true)] : []);
    }

    private static function mark(int $id, int $me): ?object
    {
        return DB::table('creation_marks')->where('creation_id', $id)->where('user_id', $me)->first();
    }

    /** Une création que ce joueur a le droit de voir. */
    private static function find(int $id, User $me): object
    {
        $c = DB::table('creations')->find($id);
        abort_unless($c && ($c->status === 'on' || (int) $c->user_id === (int) $me->id || $me->isAdmin()), 404, 'Cette création n’existe plus.');

        return $c;
    }

    public function index(Request $request): JsonResponse
    {
        $data = $request->validate(['kind' => ['required', 'in:parcours,quete,rails']]);
        $me = $request->user();
        $rows = DB::table('creations')->where('kind', $data['kind'])->where(fn ($q) => $q->where('status', 'on')->orWhere('user_id', $me->id))
            ->orderByRaw('case when votes > 0 then stars * 1.0 / votes else 3 end desc')->orderByDesc('id')->limit(60)->get();
        $marks = DB::table('creation_marks')->where('user_id', $me->id)->whereIn('creation_id', $rows->pluck('id'))->get()->keyBy('creation_id');

        return response()->json(['list' => $rows->map(fn ($c) => self::view($c, (int) $me->id, $marks->get($c->id)))]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $c = self::find($id, $me);

        return response()->json(['creation' => self::view($c, (int) $me->id, self::mark($id, (int) $me->id), true),
            'top' => DB::table('creation_marks')->where('creation_id', $id)->whereNotNull('best_ms')->orderBy('best_ms')->limit(5)->get(['pseudo', 'best_ms'])]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['kind' => ['required', 'in:parcours,quete,rails'], 'name' => ['required', 'string', 'max:40']]);
        $me = $request->user();
        if (DB::table('creations')->where('user_id', $me->id)->where('kind', $data['kind'])->whereIn('status', ['on', 'wait'])->count() >= self::MAX) {
            return response()->json(['message' => 'Tu as déjà '.self::MAX.' créations de cette sorte : efface-en une.'], 409);
        }

        return match ($data['kind']) {
            'parcours' => $this->storeCourse($request, $me, $data['name']),
            'rails' => $this->storeRails($request, $me, $data['name']),
            default => $this->storeQuest($request, $me, $data['name']),
        };
    }

    private function insert(User $me, string $kind, string $name, array $data, array $more = []): array
    {
        $id = DB::table('creations')->insertGetId(['kind' => $kind, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'name' => GuestbookController::clean($name),
            'data' => json_encode($data, JSON_UNESCAPED_UNICODE), 'created_at' => now(), 'updated_at' => now()] + $more);

        return ['creation' => self::view(DB::table('creations')->find($id), (int) $me->id, null, true)];
    }

    private function storeCourse(Request $request, User $me, string $name): JsonResponse
    {
        $data = $request->validate([
            'parts' => ['required', 'array', 'min:2', 'max:60'],
            'parts.*.t' => ['required', 'in:'.implode(',', self::PARTS)],
            'parts.*.x' => ['required', 'numeric', 'between:-60,60'],
            'parts.*.y' => ['required', 'numeric', 'between:0,40'],
            'parts.*.z' => ['required', 'numeric', 'between:-60,60'],
        ]);
        if (collect($data['parts'])->where('t', 'fin')->count() !== 1) {
            return response()->json(['message' => 'Il faut une arrivée, et une seule.'], 422);
        }
        if ($stop = ChatFilterController::check($me, $name, 'lettre')) {
            return $stop;
        }
        $parts = array_map(fn ($p) => ['t' => $p['t'], 'x' => round($p['x'], 1), 'y' => round($p['y'], 1), 'z' => round($p['z'], 1)], $data['parts']);

        return response()->json($this->insert($me, 'parcours', $name, ['parts' => array_values($parts)]), 201);
    }

    /** Montagnes russes : la suite des morceaux de rail (le jeu en fait un circuit). */
    private function storeRails(Request $request, User $me, string $name): JsonResponse
    {
        $data = $request->validate([
            'parts' => ['required', 'array', 'min:6', 'max:80'],
            'parts.*' => ['required', 'in:'.implode(',', self::RAILS)],
            'color' => ['required', 'integer', 'between:0,15'],
        ]);
        if ($stop = ChatFilterController::check($me, $name, 'lettre')) {
            return $stop;
        }

        return response()->json($this->insert($me, 'rails', $name, ['parts' => array_values($data['parts']), 'color' => (int) $data['color']]), 201);
    }

    private function storeQuest(Request $request, User $me, string $name): JsonResponse
    {
        $data = $request->validate([
            'npc' => ['required', 'string', 'max:24'],
            'look' => ['required', 'integer', 'between:0,5'],
            'text' => ['required', 'string', 'max:240'],
            'thanks' => ['required', 'string', 'max:160'],
            'goal' => ['required', 'in:kill,ore,fish,visit'],
            'key' => ['required', 'regex:/^[a-z0-9_*]{1,40}$/D'],
            'n' => ['required', 'integer', 'between:1,200'],
            'reward' => ['required', 'integer', 'between:1,100000000'],
            'places' => ['required', 'integer', 'between:1,50'],
        ]);
        if ($stop = Perms::deny($me, 'donner') ?? ChatFilterController::check($me, implode(' ', [$name, $data['npc'], $data['text'], $data['thanks']]), 'lettre')) {
            return $stop;
        }
        $quest = ['npc' => GuestbookController::clean($data['npc']), 'look' => $data['look'], 'text' => GuestbookController::clean($data['text']),
            'thanks' => GuestbookController::clean($data['thanks']), 'goal' => $data['goal'], 'key' => $data['key'], 'n' => $data['n']];

        return DB::transaction(function () use ($me, $name, $data, $quest) {
            $led = Wallet::pay($me, $data['reward'] * $data['places']);

            return response()->json(['led' => $led, 'paid' => $data['reward'] * $data['places']]
                + $this->insert($me, 'quete', $name, $quest, ['status' => 'wait', 'reward' => $data['reward'], 'places' => $data['places']]), 201);
        }, 5); // réessaie si deux joueurs écrivent au même instant
    }

    /** Commencer une quête (ou un parcours) : l'heure de départ est gardée. */
    public function start(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $c = self::find($id, $me);
        DB::table('creation_marks')->insertOrIgnore(['creation_id' => $id, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(['creation' => self::view($c, (int) $me->id, self::mark($id, (int) $me->id), true)]);
    }

    /** Fini ! Parcours : on garde le meilleur temps. Quête : la récompense sort de la caisse, une fois par joueur. */
    public function finish(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['ms' => ['nullable', 'integer', 'between:1000,3600000']]);
        $me = $request->user();

        return DB::transaction(function () use ($me, $id, $data) {
            DB::table('creations')->where('id', $id)->lockForUpdate()->first();
            $c = self::find($id, $me);
            $m = self::mark($id, (int) $me->id);
            if (! $m || $c->status !== 'on') {
                return response()->json(['message' => 'Commence d’abord.'], 409);
            }
            if ($c->kind !== 'quete') {
                $ms = $data['ms'] ?? 3600000;
                if ($ms > now()->diffInMilliseconds(Carbon::parse($m->created_at), true) + 2000) {
                    return response()->json(['message' => 'Ce temps n’est pas possible.'], 422);
                }
                DB::table('creation_marks')->where('id', $m->id)->update(['best_ms' => min($ms, $m->best_ms ?? $ms), 'done_at' => $m->done_at ?? now(), 'updated_at' => now()]);
            } else {
                if ((int) $c->user_id === (int) $me->id || $m->done_at || $c->places < 1 || Carbon::parse($m->created_at)->gt(now()->subSeconds(self::QUEST_WAIT_S))) {
                    return response()->json(['message' => 'Tu ne peux pas prendre cette récompense.'], 409);
                }
                DB::table('creation_marks')->where('id', $m->id)->update(['done_at' => now(), 'updated_at' => now()]);
                DB::table('creations')->where('id', $id)->update(['places' => $c->places - 1, 'status' => $c->places > 1 ? 'on' : 'done']);
                self::give((int) $me->id, (int) $c->reward, $c->pseudo, 'Quête « '.$c->name.' »');
            }
            if (! $m->done_at) {
                DB::table('creations')->where('id', $id)->increment('plays');
            }

            return response()->json(['creation' => self::view(DB::table('creations')->find($id), (int) $me->id, self::mark($id, (int) $me->id))]);
        }, 5); // réessaie si deux joueurs écrivent au même instant
    }

    private static function give(int $userId, int $gold, string $from, string $note): void
    {
        DB::table('admin_gifts')->insert(['user_id' => $userId, 'gold' => $gold, 'power' => 0, 'take' => false, 'from_pseudo' => $from, 'note' => mb_substr($note, 0, 200), 'created_at' => now(), 'updated_at' => now()]);
        Realtime::player($userId, 'poke', ['what' => 'gift']);
    }

    /** Une note de 1 à 5 étoiles, par ceux qui l'ont fini (jamais le créateur). */
    public function rate(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['stars' => ['required', 'integer', 'between:1,5']]);
        $me = $request->user();

        return DB::transaction(function () use ($me, $id, $data) {
            $c = DB::table('creations')->where('id', $id)->lockForUpdate()->first();
            $m = self::mark($id, (int) $me->id);
            if (! $c || ! $m?->done_at || (int) $c->user_id === (int) $me->id) {
                return response()->json(['message' => 'Finis-le d’abord pour donner une note.'], 409);
            }
            DB::table('creation_marks')->where('id', $m->id)->update(['stars' => $data['stars'], 'updated_at' => now()]);
            DB::table('creations')->where('id', $id)->update(['stars' => $c->stars + $data['stars'] - (int) $m->stars, 'votes' => $c->votes + ($m->stars ? 0 : 1)]);

            return response()->json(['creation' => self::view(DB::table('creations')->find($id), (int) $me->id, self::mark($id, (int) $me->id))]);
        }, 5); // réessaie si deux joueurs écrivent au même instant
    }

    /** Effacer (le créateur ou un admin) : les récompenses pas encore gagnées sont rendues au créateur. */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $me = $request->user();

        return DB::transaction(function () use ($me, $id) {
            $c = DB::table('creations')->where('id', $id)->lockForUpdate()->first();
            abort_unless($c && ((int) $c->user_id === (int) $me->id || $me->isAdmin()), 404, 'Cette création n’existe plus.');
            self::refund($c);
            DB::table('creations')->where('id', $id)->delete();
            if ((int) $c->user_id !== (int) $me->id) {
                AdminLog::add($me, 'creation_effacee', $c->pseudo, ['nom' => $c->name]);
            }

            return response()->json(['ok' => true]);
        }, 5); // réessaie si deux joueurs écrivent au même instant
    }

    private static function refund(object $c): void
    {
        if ($c->reward * $c->places > 0) {
            self::give((int) $c->user_id, $c->reward * $c->places, 'Le jeu', 'Remboursement de ta quête « '.$c->name.' »');
        }
    }

    /** Les quêtes qui attendent un admin. */
    public function waiting(Request $request): JsonResponse
    {
        abort_unless($request->user()->isAdmin(), 403, 'Réservé aux admins.');

        return response()->json(['list' => DB::table('creations')->where('status', 'wait')->orderBy('id')->limit(50)->get()->map(fn ($c) => self::view($c, (int) $request->user()->id))]);
    }

    public function review(Request $request, int $id): JsonResponse
    {
        abort_unless($request->user()->isAdmin(), 403, 'Réservé aux admins.');
        $data = $request->validate(['ok' => ['required', 'boolean']]);

        return DB::transaction(function () use ($request, $id, $data) {
            $c = DB::table('creations')->where('id', $id)->where('status', 'wait')->lockForUpdate()->first() ?? abort(404, 'Cette quête n’attend plus.');
            if (! $data['ok']) {
                self::refund($c);
            }
            DB::table('creations')->where('id', $id)->update($data['ok'] ? ['status' => 'on'] : ['status' => 'refused', 'places' => 0]);
            AdminLog::add($request->user(), $data['ok'] ? 'quete_validee' : 'quete_refusee', $c->pseudo, ['nom' => $c->name]);
            Realtime::player((int) $c->user_id, 'poke', ['what' => 'creation']);

            return $this->waiting($request);
        }, 5); // réessaie si deux joueurs écrivent au même instant
    }
}
