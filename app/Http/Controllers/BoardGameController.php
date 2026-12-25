<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Chess;
use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Jeux à deux, chacun son tour, même sans être connectés en même temps :
 * - échecs (echecs) : le serveur garde la liste des coups et le tour, refuse un coup impossible et décide du mat ou de l'égalité (App\Support\Chess) :
 *   personne ne peut s'inventer une victoire, ni transformer une défaite en égalité ;
 * - bataille navale (naval) : le serveur garde les bateaux cachés et dit seulement « touché », « coulé » ou « dans l'eau » ;
 * - pierre, feuille, ciseaux (pfc) : le geste de l'autre reste caché tant que les deux n'ont pas joué. Premier à 2 manches.
 */
class BoardGameController extends Controller
{
    public const TYPES = ['echecs', 'naval', 'pfc'];

    public const FLEET = [5, 4, 3, 3, 2];

    public const SIZE = 10;

    public const BEATS = ['pierre' => 'ciseaux', 'feuille' => 'pierre', 'ciseaux' => 'feuille'];

    public const MAX = 10; // parties en cours par joueur

    public const DAYS = 14; // une partie abandonnée disparaît

    private static function mine(int $me)
    {
        return DB::table('board_games')->where(fn ($q) => $q->where('a_id', $me)->orWhere('b_id', $me));
    }

    private static function side(object $g, int $me): string
    {
        return (int) $g->a_id === $me ? 'a' : 'b';
    }

    private static function view(object $g, int $me): array
    {
        $s = self::side($g, $me);
        $o = $s === 'a' ? 'b' : 'a';
        $st = json_decode($g->state, true);
        $names = User::whereIn('id', [$g->a_id, $g->b_id])->pluck('pseudo', 'id');
        $done = $g->status === 'done';
        $state = match ($g->type) {
            'echecs' => ['moves' => $st['moves'] ?? [], 'end' => $st['end'] ?? null],
            'naval' => [
                'ready' => isset($st[$s]), 'other_ready' => isset($st[$o]), 'ships' => $st[$s] ?? [],
                'got' => $st['shots_'.$o] ?? [], // les tirs de l'autre sur mes bateaux
                'shots' => array_map(fn ($c) => [$c, self::shipAt($st[$o] ?? [], $c) !== null], $st['shots_'.$s] ?? []),
                'sunk' => array_values(array_filter($st[$o] ?? [], fn ($ship) => $done || ! array_diff($ship, $st['shots_'.$s] ?? []))),
            ],
            default => ['picked' => isset($st['pick_'.$s]), 'other_picked' => isset($st['pick_'.$o]),
                'rounds' => array_map(fn ($r) => ['me' => $r[$s], 'other' => $r[$o]], $st['rounds'] ?? [])],
        };

        return ['id' => (int) $g->id, 'type' => $g->type, 'status' => $g->status, 'first' => $s === 'a', 'other' => $names[$g->{$o.'_id'}] ?? '?',
            'other_id' => (int) $g->{$o.'_id'}, 'my_turn' => $g->status === 'on' && ($g->turn_id === null || (int) $g->turn_id === $me),
            'won' => $done ? ($g->winner_id === null ? null : (int) $g->winner_id === $me) : null, 'at' => strtotime($g->updated_at) * 1000, 'state' => $state];
    }

    private static function shipAt(array $ships, int $cell): ?int
    {
        foreach ($ships as $i => $ship) {
            if (in_array($cell, $ship, true)) {
                return $i;
            }
        }

        return null;
    }

    private static function reply(int $id, int $me, bool $poke = true, int $status = 200): JsonResponse
    {
        $g = DB::table('board_games')->find($id);
        if ($poke) {
            Realtime::player((int) $g->{(self::side($g, $me) === 'a' ? 'b' : 'a').'_id'}, 'poke', ['what' => 'plateau', 'id' => $id, 'type' => $g->type]);
        }

        return response()->json(['game' => self::view($g, $me)], $status);
    }

    public function index(Request $request): JsonResponse
    {
        $me = (int) $request->user()->id;

        return response()->json(['games' => self::mine($me)->where(fn ($q) => $q->where('status', '!=', 'done')->orWhere('updated_at', '>', now()->subDays(2)))
            ->orderByDesc('updated_at')->limit(40)->get()->map(fn ($g) => self::view($g, $me))]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $me = (int) $request->user()->id;
        self::mine($me)->where('id', $id)->firstOrFail();

        return self::reply($id, $me, false);
    }

    /** Inviter un joueur. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['type' => ['required', 'in:'.implode(',', self::TYPES)], 'pseudo' => ['required', 'string', 'max:40']]);
        $me = $request->user();
        $o = User::where('pseudo', trim($data['pseudo']))->first();
        if (! $o || (int) $o->id === (int) $me->id) {
            return response()->json(['message' => 'Choisis un autre joueur : ce pseudo n’existe pas ou c’est le tien.'], 404);
        }
        $live = self::mine((int) $me->id)->where('status', '!=', 'done')->get();
        if ($live->count() >= self::MAX || $live->contains(fn ($g) => $g->type === $data['type'] && in_array((int) $o->id, [(int) $g->a_id, (int) $g->b_id], true))) {
            return response()->json(['message' => 'Tu as déjà une partie avec ce joueur, ou trop de parties en cours.'], 409);
        }
        $id = DB::table('board_games')->insertGetId(['type' => $data['type'], 'a_id' => $me->id, 'b_id' => $o->id, 'state' => '{}', 'created_at' => now(), 'updated_at' => now()]);

        return self::reply($id, (int) $me->id, true, 201);
    }

    /** Accepter l'invitation. */
    public function accept(Request $request, int $id): JsonResponse
    {
        $me = (int) $request->user()->id;
        $g = DB::table('board_games')->where('id', $id)->where('b_id', $me)->where('status', 'invite')->first() ?? abort(404, 'Cette invitation n’existe plus.');
        DB::table('board_games')->where('id', $id)->where('status', 'invite')->update(['status' => 'on', 'turn_id' => $g->type === 'echecs' ? $g->a_id : null, 'updated_at' => now()]);

        return self::reply($id, $me);
    }

    /** Refuser, annuler, ou abandonner une partie commencée (l'autre gagne). */
    public function leave(Request $request, int $id): JsonResponse
    {
        $me = (int) $request->user()->id;

        return DB::transaction(function () use ($me, $id) { // sur la même ligne que play() : on ne peut pas abandonner pendant que l'autre joue son dernier coup
            $g = self::mine($me)->where('id', $id)->where('status', '!=', 'done')->lockForUpdate()->first() ?? abort(404, 'Cette partie est finie.');
            $o = self::side($g, $me) === 'a' ? $g->b_id : $g->a_id;
            if ($g->status === 'invite') {
                DB::table('board_games')->where('id', $id)->delete();
                Realtime::player((int) $o, 'poke', ['what' => 'plateau', 'id' => $id, 'type' => $g->type]);

                return response()->json(['game' => null]);
            }
            self::end($id, (int) $o);

            return self::reply($id, $me);
        }, 5);
    }

    private static function end(int $id, ?int $winner): void
    {
        DB::table('board_games')->where('id', $id)->update(['status' => 'done', 'winner_id' => $winner, 'turn_id' => null, 'updated_at' => now()]);
    }

    /** Jouer : un coup d'échecs, ses bateaux ou un tir, un geste. */
    public function play(Request $request, int $id): JsonResponse
    {
        $me = (int) $request->user()->id;

        return DB::transaction(function () use ($request, $me, $id) {
            $g = self::mine($me)->where('id', $id)->where('status', 'on')->lockForUpdate()->first() ?? abort(404, 'Cette partie est finie.');
            abort_unless($g->turn_id === null || (int) $g->turn_id === $me, 409, 'Ce n’est pas ton tour.');
            $s = self::side($g, $me);
            $st = json_decode($g->state, true);
            [$st, $turn, $end] = match ($g->type) {
                'echecs' => $this->chess($request, $st, $s),
                'naval' => $this->naval($request, $st, $s),
                default => $this->hands($request, $st, $s),
            };
            $ids = ['a' => (int) $g->a_id, 'b' => (int) $g->b_id];
            DB::table('board_games')->where('id', $id)->update(['state' => json_encode($st), 'turn_id' => $ids[$turn] ?? null, 'updated_at' => now()]);
            if ($end !== null) {
                self::end($id, $ids[$end] ?? null);
            }

            return self::reply($id, $me);
        }, 5); // réessaie si deux joueurs écrivent au même instant
    }

    /** @return array{0: array, 1: string, 2: ?string} état, à qui de jouer, gagnant (« nul » : égalité ; null : la partie continue) */
    private function chess(Request $request, array $st, string $s): array
    {
        $data = $request->validate(['move' => ['required_without:end', 'regex:/^[a-h][1-8][a-h][1-8][dtfc]?$/D'], 'end' => ['nullable', 'in:mat,pat']]);
        $o = $s === 'a' ? 'b' : 'a';
        $board = Chess::replay($st['moves'] ?? []);
        if (isset($data['end'])) { // les parties commencées avant que le serveur connaisse les règles : le joueur au trait annonce la fin
            abort_if($data['end'] === 'pat' && $board->over() !== 'pat', 409, 'La partie n’est pas finie : tu peux encore jouer.');

            return [['end' => $data['end']] + $st, $o, $data['end'] === 'mat' ? $o : 'nul'];
        }
        abort_unless($board->legal($data['move']), 422, 'Ce coup n’est pas permis.');
        $st['moves'][] = $data['move'];
        $end = $board->after($data['move'])->over();
        if ($end === null) {
            return [$st, $o, count($st['moves']) >= 600 ? 'nul' : null];
        }

        return [['end' => $end] + $st, $o, $end === 'mat' ? $s : 'nul'];
    }

    private function naval(Request $request, array $st, string $s): array
    {
        $o = $s === 'a' ? 'b' : 'a';
        if (! isset($st[$s])) {
            $data = $request->validate(['ships' => ['required', 'array', 'size:'.count(self::FLEET)], 'ships.*' => ['array'], 'ships.*.*' => ['integer', 'between:0,99']]);
            abort_unless(self::fleetOk($data['ships']), 422, 'Tes bateaux sont mal placés.');
            $st[$s] = $data['ships'];

            return [$st, isset($st[$o]) ? 'a' : $o, null];
        }
        $cell = (int) $request->validate(['cell' => ['required', 'integer', 'between:0,99']])['cell'];
        abort_if(in_array($cell, $st['shots_'.$s] ?? [], true), 409, 'Tu as déjà tiré ici.');
        $st['shots_'.$s][] = $cell;

        return [$st, $o, array_diff(array_merge(...$st[$o]), $st['shots_'.$s]) ? null : $s];
    }

    /** Les cinq bateaux, droits, dans la grille, sans se toucher dessus. */
    private static function fleetOk(array $ships): bool
    {
        $sizes = array_map('count', $ships);
        rsort($sizes);
        $all = array_merge(...$ships);
        if ($sizes !== self::FLEET || count(array_unique($all)) !== count($all)) {
            return false;
        }
        foreach ($ships as $ship) {
            sort($ship);
            $step = $ship[1] - $ship[0];
            $flat = $step === 1 && intdiv($ship[0], self::SIZE) === intdiv(end($ship), self::SIZE);
            if (! ($flat || $step === self::SIZE) || $ship !== range($ship[0], $ship[0] + $step * (count($ship) - 1), $step)) {
                return false;
            }
        }

        return true;
    }

    private function hands(Request $request, array $st, string $s): array
    {
        $pick = $request->validate(['pick' => ['required', 'in:'.implode(',', array_keys(self::BEATS))]])['pick'];
        abort_if(isset($st['pick_'.$s]), 409, 'Tu as déjà choisi : attends l’autre joueur.');
        $st['pick_'.$s] = $pick;
        if (! isset($st['pick_a'], $st['pick_b'])) {
            return [$st, '', null];
        }
        $st['rounds'][] = ['a' => $st['pick_a'], 'b' => $st['pick_b']];
        unset($st['pick_a'], $st['pick_b']);
        foreach (['a' => 'b', 'b' => 'a'] as $me => $o) {
            if (count(array_filter($st['rounds'], fn ($r) => self::BEATS[$r[$me]] === $r[$o])) >= 2) {
                return [$st, '', $me];
            }
        }

        return [$st, '', null];
    }

    /** Les vieilles parties oubliées (ménage). */
    public static function tidy(): void
    {
        DB::table('board_games')->where('updated_at', '<', now()->subDays(self::DAYS))->delete();
        DB::table('board_games')->where('type', 'pfc')->where('status', '!=', 'done')->where('updated_at', '<', now()->subMinutes(30))->delete();
    }
}
