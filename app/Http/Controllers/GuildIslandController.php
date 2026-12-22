<?php

namespace App\Http\Controllers;

use App\Support\Wallet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Île de guilde : chaque guilde a son île. Les membres y posent des décorations (payées avec leur argent)
 * sur une grille d'emplacements. Le plan est gardé ici et le même pour tous les membres.
 */
class GuildIslandController extends Controller
{
    public const SLOTS = 24;

    /** Décorations et leur prix ($). */
    public const CATALOG = [
        'fleurs' => 1000, 'rocher' => 1500, 'arbre' => 2000, 'banc' => 2500, 'lanterne' => 3000, 'feu' => 4000,
        'drapeau' => 5000, 'fontaine' => 15000, 'arche' => 20000, 'statue' => 25000, 'cristal' => 30000, 'tour' => 40000,
    ];

    private function member(Request $request): ?object
    {
        return DB::table('guild_members')->where('user_id', $request->user()->id)->first();
    }

    /** Le plan de l'île (créé vide au premier passage), toujours vérifié. */
    private function layout(int $guildId): array
    {
        DB::table('guild_islands')->insertOrIgnore(['guild_id' => $guildId, 'layout' => '{}', 'created_at' => now(), 'updated_at' => now()]);
        $raw = json_decode((string) DB::table('guild_islands')->where('guild_id', $guildId)->value('layout'), true);
        $out = [];
        foreach (is_array($raw) ? $raw : [] as $slot => $v) {
            if (is_numeric($slot) && (int) $slot >= 0 && (int) $slot < self::SLOTS && is_array($v) && isset(self::CATALOG[$v['d'] ?? ''])) {
                $out[(string) (int) $slot] = ['d' => $v['d'], 'by' => mb_substr((string) ($v['by'] ?? ''), 0, 32)];
            }
        }

        return $out;
    }

    private function store(int $guildId, array $layout): void
    {
        DB::table('guild_islands')->where('guild_id', $guildId)->update(['layout' => json_encode((object) $layout), 'updated_at' => now()]);
    }

    private function view(object $m): array
    {
        $g = DB::table('guilds')->where('id', $m->guild_id)->first();
        $layout = $this->layout((int) $m->guild_id);

        return ['island' => ['guild' => ['name' => $g->name, 'tag' => $g->tag, 'color' => $g->color], 'chef' => (int) $g->owner_id === (int) $m->user_id,
            'slots' => self::SLOTS, 'layout' => (object) $layout], 'catalog' => self::CATALOG];
    }

    public function show(Request $request): JsonResponse
    {
        $m = $this->member($request);

        return response()->json($m ? $this->view($m) : ['island' => null, 'catalog' => self::CATALOG]);
    }

    /** Poser une décoration sur un emplacement libre : le serveur retire son prix de la partie du joueur. */
    public function place(Request $request): JsonResponse
    {
        $data = $request->validate(['slot' => ['required', 'integer', 'min:0', 'max:'.(self::SLOTS - 1)], 'deco' => ['required', 'string', 'in:'.implode(',', array_keys(self::CATALOG))]]);
        $m = $this->member($request);
        if (! $m) {
            return response()->json(['message' => 'Tu n’es dans aucune guilde'], 404);
        }
        $led = DB::transaction(function () use ($m, $data, $request) {
            DB::table('guild_islands')->insertOrIgnore(['guild_id' => $m->guild_id, 'layout' => '{}', 'created_at' => now(), 'updated_at' => now()]);
            DB::table('guild_islands')->where('guild_id', $m->guild_id)->lockForUpdate()->first();
            $layout = $this->layout((int) $m->guild_id);
            if (isset($layout[(string) $data['slot']])) {
                return false;
            }
            $layout[(string) $data['slot']] = ['d' => $data['deco'], 'by' => $request->user()->pseudo];
            $this->store((int) $m->guild_id, $layout);

            return Wallet::pay($request->user(), self::CATALOG[$data['deco']]);
        });
        if (! $led) {
            return response()->json(['message' => 'Cet emplacement est déjà pris'] + $this->view($m), 409);
        }

        return response()->json(['price' => self::CATALOG[$data['deco']], 'led' => $led] + $this->view($m));
    }

    /** Enlever une décoration : celui qui l'a posée ou le chef (sans remboursement). */
    public function remove(Request $request): JsonResponse
    {
        $data = $request->validate(['slot' => ['required', 'integer', 'min:0', 'max:'.(self::SLOTS - 1)]]);
        $m = $this->member($request);
        if (! $m) {
            return response()->json(['message' => 'Tu n’es dans aucune guilde'], 404);
        }
        $layout = $this->layout((int) $m->guild_id);
        $v = $layout[(string) $data['slot']] ?? null;
        $chef = (int) DB::table('guilds')->where('id', $m->guild_id)->value('owner_id') === (int) $m->user_id;
        if (! $v || ($v['by'] !== $request->user()->pseudo && ! $chef)) {
            return response()->json(['message' => 'Tu ne peux pas enlever cette décoration'] + $this->view($m), 403);
        }
        unset($layout[(string) $data['slot']]);
        $this->store((int) $m->guild_id, $layout);

        return response()->json($this->view($m));
    }
}
