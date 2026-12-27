<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Liste 11 : l'île qui grandit. Tout le serveur apporte du bois et de la pierre ; chaque semaine, l'île gagne un morceau.
 * Les habitants aident un peu chaque heure : à la fin de la semaine, le chantier est toujours fini, plus tôt si les joueurs donnent.
 */
class IslandWorkController extends Controller
{
    public const PARTS = ['plage', 'foret', 'pont', 'phare', 'marche', 'moulin', 'jardin', 'port', 'fontaine', 'chateau'];

    public const WOOD = 600;

    public const STONE = 400;

    public const EACH = 200; // au plus par joueur, par chantier et par matière

    public const HOURS = 160; // les habitants finissent seuls en un peu moins d'une semaine

    public function show(Request $request): JsonResponse
    {
        return response()->json(self::view((int) $request->user()->id));
    }

    /** Le jeu ne retire au joueur que ce que le serveur a vraiment pris. */
    public function give(Request $request): JsonResponse
    {
        $data = $request->validate(['wood' => ['required', 'integer', 'between:0,'.self::EACH], 'stone' => ['required', 'integer', 'between:0,'.self::EACH]]);
        $me = (int) $request->user()->id;
        $took = DB::transaction(function () use ($data, $me) {
            $w = DB::table('island_works')->whereNull('done_at')->orderBy('part')->lockForUpdate()->first();
            if (! $w) {
                return null;
            }
            DB::table('island_givers')->insertOrIgnore(['user_id' => $me, 'part' => $w->part, 'created_at' => now(), 'updated_at' => now()]);
            $g = DB::table('island_givers')->where('part', $w->part)->where('user_id', $me)->lockForUpdate()->first();
            $wood = max(0, min($data['wood'], self::WOOD - $w->wood, self::EACH - $g->wood));
            $stone = max(0, min($data['stone'], self::STONE - $w->stone, self::EACH - $g->stone));
            DB::table('island_givers')->where('id', $g->id)->update(['wood' => $g->wood + $wood, 'stone' => $g->stone + $stone, 'updated_at' => now()]);
            self::add($w, $wood, $stone);

            return ['wood' => $wood, 'stone' => $stone];
        });
        if (! $took) {
            return response()->json(['message' => 'Le chantier est fini pour cette semaine. Le prochain ouvre lundi.'], 409);
        }

        return response()->json(['took' => $took] + self::view($me));
    }

    /** Chaque heure : les habitants aident, et le lundi un nouveau chantier ouvre. */
    public static function hourly(): void
    {
        $w = DB::table('island_works')->orderByDesc('part')->first();
        if (! $w || ($w->done_at && $w->week !== GuildController::week() && $w->part < count(self::PARTS))) {
            DB::table('island_works')->insertOrIgnore(['part' => $w ? $w->part + 1 : 1, 'week' => GuildController::week(), 'created_at' => now(), 'updated_at' => now()]);

            return;
        }
        if (! $w->done_at) {
            DB::transaction(fn () => self::add(DB::table('island_works')->where('id', $w->id)->lockForUpdate()->first(), (int) ceil(self::WOOD / self::HOURS), (int) ceil(self::STONE / self::HOURS)));
        }
    }

    private static function add(object $w, int $wood, int $stone): void
    {
        $wood = min(self::WOOD, $w->wood + $wood);
        $stone = min(self::STONE, $w->stone + $stone);
        DB::table('island_works')->where('id', $w->id)->update(['wood' => $wood, 'stone' => $stone, 'updated_at' => now(), 'done_at' => $wood >= self::WOOD && $stone >= self::STONE ? now() : null]);
    }

    private static function view(int $me): array
    {
        $w = DB::table('island_works')->orderByDesc('part')->first();
        $part = $w->part ?? 1;
        $mine = DB::table('island_givers')->where('part', $part)->where('user_id', $me)->first();

        return ['done' => $part - ($w && $w->done_at ? 0 : 1), 'part' => $part, 'wood' => (int) ($w->wood ?? 0), 'stone' => (int) ($w->stone ?? 0), 'open' => $w && ! $w->done_at,
            'goal' => [self::WOOD, self::STONE], 'each' => self::EACH, 'mine' => [(int) ($mine->wood ?? 0), (int) ($mine->stone ?? 0)],
            'top' => DB::table('island_givers')->join('users', 'users.id', '=', 'island_givers.user_id')->where('part', $part)->orderByRaw('island_givers.wood + island_givers.stone desc')->orderBy('island_givers.id')->limit(8)
                ->get(['users.pseudo', 'island_givers.wood', 'island_givers.stone'])];
    }
}
