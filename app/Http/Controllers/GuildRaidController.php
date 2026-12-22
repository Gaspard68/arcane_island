<?php

namespace App\Http\Controllers;

use App\Support\WeekClaims;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Raid de guilde : chaque semaine (ISO), chaque guilde a son boss géant (un des 4 géants, chacun son tour).
 * Sa vie (en %) est commune à tous les membres. Chacun envoie ce qu'il lui a enlevé (en % de la vie de son boss à lui),
 * au plus 2 % par envoi et un envoi toutes les 300 ms. À 0 %, chaque membre qui a enlevé au moins 1 % récupère sa récompense.
 */
class GuildRaidController extends Controller
{
    public const BOSSES = ['Hydre des glaces', 'Golem du volcan', 'Kraken des abysses', 'Dragon d’ombre'];

    public const HIT_MAX = 2.0;      // au plus 2 % par envoi

    public const HIT_GAP_MS = 300;   // au plus un envoi toutes les 300 ms

    public const MIN_PCT = 1.0;      // il faut avoir enlevé au moins 1 % pour la récompense

    public const GOLD = 50000;

    public const POTIONS = 3;

    public const EGG_CHANCE = 30;    // % de chance d'un œuf doré

    private function member(Request $request): ?object
    {
        return DB::table('guild_members')->where('user_id', $request->user()->id)->first();
    }

    /**
     * Le raid de la semaine de cette guilde : créé d'avance par le planificateur pour toutes les guildes (App\Support\GameEvents::guildRaids)
     * et à la création de la guilde. Sans lui, pas de raid.
     */
    private function raid(int $guildId): ?object
    {
        return DB::table('guild_raids')->where('guild_id', $guildId)->where('week', GuildController::week())->first();
    }

    private function view(object $raid, int $me): array
    {
        $hits = DB::table('guild_raid_hits')->where('raid_id', $raid->id)->orderByDesc('pct')->get();
        $mine = $hits->firstWhere('user_id', $me);
        $pct = $mine ? (float) $mine->pct : 0.0;
        $won = $raid->status === 'won';
        $taken = (bool) ($mine->claimed ?? false) || WeekClaims::taken($me, 'raid', (int) $raid->week);

        return ['raid' => [
            'week' => (int) $raid->week, 'boss' => (int) $raid->boss, 'name' => self::BOSSES[(int) $raid->boss],
            'hp' => round((float) $raid->hp, 3), 'status' => $raid->status,
            'ends_at' => now()->startOfWeek()->addWeek()->getTimestampMs(),
            'top' => $hits->take(10)->map(fn ($h) => ['pseudo' => $h->pseudo, 'pct' => round((float) $h->pct, 2)])->values()->all(),
            'fighters' => $hits->count(), 'mine' => round($pct, 3),
            'claimed' => $taken,
            'claimable' => $won && $pct >= self::MIN_PCT && ! $taken,
            'reward' => ['gold' => self::GOLD, 'potions' => self::POTIONS, 'egg_chance' => self::EGG_CHANCE, 'min' => self::MIN_PCT],
        ]];
    }

    public function show(Request $request): JsonResponse
    {
        $m = $this->member($request);
        $raid = $m ? $this->raid((int) $m->guild_id) : null;

        return response()->json($raid ? $this->view($raid, (int) $m->user_id) : ['raid' => null]);
    }

    /** Ce que le membre a enlevé au boss depuis son dernier envoi (en %). */
    public function hit(Request $request): JsonResponse
    {
        $data = $request->validate(['pct' => ['required', 'numeric', 'min:0.001', 'max:100']]);
        $m = $this->member($request);
        if (! $m) {
            return response()->json(['message' => 'Tu n’es dans aucune guilde'], 404);
        }
        $me = $request->user();
        $raid = $this->raid((int) $m->guild_id);
        if (! $raid) {
            return response()->json(['message' => 'Pas de raid en ce moment', 'raid' => null], 409);
        }
        $now = MultiplayerController::nowMs();
        $res = DB::transaction(function () use ($raid, $me, $data, $now) {
            $r = DB::table('guild_raids')->where('id', $raid->id)->lockForUpdate()->first();
            if ($r->status !== 'on') {
                return [409, 'Le boss de la semaine est déjà vaincu'];
            }
            $row = DB::table('guild_raid_hits')->where('raid_id', $r->id)->where('user_id', $me->id)->first();
            if ($row && $now - (int) $row->hit_ms < self::HIT_GAP_MS) {
                return [429, 'Trop de coups à la fois'];
            }
            $done = min(self::HIT_MAX, (float) $data['pct'], (float) $r->hp);
            $hp = max(0.0, (float) $r->hp - $done);
            DB::table('guild_raids')->where('id', $r->id)->update(['hp' => $hp, 'status' => $hp <= 0 ? 'won' : 'on', 'updated_at' => now()]);
            DB::table('guild_raid_hits')->updateOrInsert(['raid_id' => $r->id, 'user_id' => $me->id], [
                'pseudo' => $me->pseudo, 'pct' => ($row ? (float) $row->pct : 0) + $done, 'hit_ms' => $now, 'updated_at' => now(), 'created_at' => $row->created_at ?? now(),
            ]);

            return null;
        });
        if ($res) {
            return response()->json(['message' => $res[1]] + $this->view(DB::table('guild_raids')->find($raid->id), (int) $me->id), $res[0]);
        }

        return response()->json($this->view(DB::table('guild_raids')->find($raid->id), (int) $me->id));
    }

    /** Récompense du raid vaincu (une fois, si on a enlevé au moins 1 %). */
    public function claim(Request $request): JsonResponse
    {
        $m = $this->member($request);
        if (! $m) {
            return response()->json(['message' => 'Tu n’es dans aucune guilde'], 404);
        }
        $raid = $this->raid((int) $m->guild_id);
        // une récompense par semaine et par joueur : changer de guilde (ou en refaire une) n'en donne pas une deuxième
        $ok = $raid && $raid->status === 'won' && ! WeekClaims::taken((int) $m->user_id, 'raid', (int) $raid->week)
            && DB::table('guild_raid_hits')->where('raid_id', $raid->id)->where('user_id', $m->user_id)
                ->where('claimed', false)->where('pct', '>=', self::MIN_PCT)->update(['claimed' => true, 'updated_at' => now()])
            && WeekClaims::take((int) $m->user_id, 'raid', (int) $raid->week);
        if (! $ok) {
            return response()->json(['message' => 'Pas de récompense à récupérer'], 409);
        }

        return response()->json(['gold' => self::GOLD, 'potions' => self::POTIONS, 'egg' => random_int(1, 100) <= self::EGG_CHANCE] + $this->view(DB::table('guild_raids')->find($raid->id), (int) $m->user_id));
    }
}
