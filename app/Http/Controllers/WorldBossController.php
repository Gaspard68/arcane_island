<?php

namespace App\Http\Controllers;

use App\Support\GameEvents;
use App\Support\Wallet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Boss de la semaine : un boss géant par semaine (ISO) avec UNE barre de vie pour tous les joueurs du serveur.
 * Chaque joueur envoie ses dégâts en points (une barre de vie de son boss à lui = 10 000 points, quel que soit son niveau),
 * au plus 2 000 points par envoi, un envoi toutes les 2 s et 40 000 points par jour. Quand la vie tombe à 0,
 * chaque joueur qui a fait au moins 500 points récupère une récompense (plus grosse pour les meilleurs).
 */
class WorldBossController extends Controller
{
    public const BOSSES = ['Titan des tempêtes', 'Léviathan de lave', 'Reine des ombres', 'Colosse de cristal'];

    public const MAX_HP = 300_000;

    public const HIT_MAX = 2000;      // au plus 2 000 points par envoi

    public const HIT_GAP_MS = 2000;   // au plus un envoi toutes les 2 s

    public const DAY_MAX = 40_000;    // au plus 40 000 points par jour et par joueur

    public const MIN_DMG = 500;       // il faut au moins 500 points pour la récompense

    public const POTIONS = 5;

    /** Or selon le rang : 1er, 2e–3e, 4e–10e, les autres (plus 300 $ par niveau). */
    public static function gold(int $rank, int $level): int
    {
        $base = $rank === 1 ? 300_000 : ($rank <= 3 ? 200_000 : ($rank <= 10 ? 120_000 : 60_000));

        return $base + 300 * max(1, min(400, $level));
    }

    private static function day(): string
    {
        return now()->setTimezone('Europe/Paris')->format('Y-m-d');
    }

    /** Le boss de la semaine (créé d'avance par le planificateur : App\Support\GameEvents::worldBoss ; sans lui, pas de boss). */
    private function boss(): ?object
    {
        return DB::table('world_bosses')->where('week', GuildController::week())->first();
    }

    private function view(object $boss, int $me): array
    {
        $hits = DB::table('world_boss_hits')->where('boss_id', $boss->id)->orderByDesc('dmg')->orderBy('id')->get();
        $idx = $hits->search(fn ($h) => (int) $h->user_id === $me);
        $mine = $idx === false ? null : $hits[$idx];
        $dmg = $mine ? (int) $mine->dmg : 0;
        $today = $mine && $mine->day === self::day() ? (int) $mine->day_dmg : 0;
        $won = $boss->status === 'won';

        return ['boss' => [
            'week' => (int) $boss->week, 'boss' => (int) $boss->boss, 'name' => self::BOSSES[(int) $boss->boss],
            'hp' => (int) $boss->hp, 'max_hp' => (int) $boss->max_hp, 'status' => $boss->status,
            'ends_at' => now()->startOfWeek()->addWeek()->getTimestampMs(),
            'top' => $hits->take(10)->map(fn ($h) => ['pseudo' => $h->pseudo, 'dmg' => (int) $h->dmg])->values()->all(),
            'fighters' => $hits->count(), 'mine' => $dmg, 'rank' => $idx === false ? 0 : $idx + 1,
            'today' => $today, 'day_max' => self::DAY_MAX, 'hit_max' => self::HIT_MAX,
            'claimed' => (bool) ($mine->claimed ?? false),
            'claimable' => $won && $dmg >= self::MIN_DMG && ! ($mine->claimed ?? false),
            'reward' => ['min' => self::MIN_DMG, 'potions' => self::POTIONS, 'gold' => [self::gold(1, 1), self::gold(2, 1), self::gold(4, 1), self::gold(11, 1)], 'per_level' => 300],
        ]];
    }

    public function show(Request $request): JsonResponse
    {
        $boss = $this->boss();

        return response()->json($boss ? $this->view($boss, (int) $request->user()->id) : ['boss' => null]);
    }

    /** Les dégâts faits depuis le dernier envoi (en points). */
    public function hit(Request $request): JsonResponse
    {
        $data = $request->validate(['dmg' => ['required', 'integer', 'min:1', 'max:1000000']]);
        $me = $request->user();
        $boss = $this->boss();
        if (! $boss) {
            return response()->json(['message' => 'Pas de boss de la semaine en ce moment', 'boss' => null], 409);
        }
        $now = MultiplayerController::nowMs();
        $day = self::day();
        $res = DB::transaction(function () use ($boss, $me, $data, $now, $day) {
            $b = DB::table('world_bosses')->where('id', $boss->id)->lockForUpdate()->first();
            if ($b->status !== 'on') {
                return [409, 'Le boss de la semaine est déjà vaincu'];
            }
            $row = DB::table('world_boss_hits')->where('boss_id', $b->id)->where('user_id', $me->id)->first();
            if ($row && $now - (int) $row->hit_ms < self::HIT_GAP_MS) {
                return [429, 'Trop de coups à la fois'];
            }
            $today = $row && $row->day === $day ? (int) $row->day_dmg : 0;
            if ($today >= self::DAY_MAX) {
                return [429, 'Tu as déjà fait le maximum de dégâts pour aujourd’hui : reviens demain !'];
            }
            $done = min(self::HIT_MAX, (int) $data['dmg'], self::DAY_MAX - $today, (int) $b->hp);
            $hp = (int) $b->hp - $done;
            DB::table('world_bosses')->where('id', $b->id)->update(['hp' => $hp, 'status' => $hp <= 0 ? 'won' : 'on', 'updated_at' => now()]);
            DB::table('world_boss_hits')->updateOrInsert(['boss_id' => $b->id, 'user_id' => $me->id], [
                'pseudo' => $me->pseudo, 'dmg' => ($row ? (int) $row->dmg : 0) + $done, 'day' => $day, 'day_dmg' => $today + $done,
                'hit_ms' => $now, 'updated_at' => now(), 'created_at' => $row->created_at ?? now(),
            ]);
            if ($hp <= 0) {
                NewsController::add($me, 'bossmonde', '🐉 '.self::BOSSES[(int) $b->boss].' est vaincu par tout le serveur ! Coup final : '.$me->pseudo.'.');
            }

            return null;
        });
        $view = $this->view(DB::table('world_bosses')->find($boss->id), (int) $me->id);

        return $res ? response()->json(['message' => $res[1]] + $view, $res[0]) : response()->json($view);
    }

    /** Récompense du boss vaincu (une fois, si on a fait au moins 500 points). */
    public function claim(Request $request): JsonResponse
    {
        $me = $request->user();
        $boss = $this->boss();
        $ok = $boss && $boss->status === 'won' && DB::table('world_boss_hits')->where('boss_id', $boss->id)->where('user_id', $me->id)
            ->where('claimed', false)->where('dmg', '>=', self::MIN_DMG)->update(['claimed' => true, 'updated_at' => now()]);
        if (! $ok) {
            return response()->json(['message' => 'Pas de récompense à récupérer'], 409);
        }
        $view = $this->view($boss, (int) $me->id);
        $rank = $view['boss']['rank'];
        $save = json_decode((string) DB::table('game_saves')->where('user_id', $me->id)->value('data'), true);
        $level = (int) (is_array($save) ? ($save['level'] ?? 1) : 1);

        Wallet::credit((int) $me->id, (float) self::gold($rank, $level));

        return response()->json(['gold' => self::gold($rank, $level), 'potions' => self::POTIONS, 'egg' => $rank <= 3, 'rank' => $rank] + $view);
    }

    /** Admins : enlever un % de vie au boss (pct), le vaincre (pct = 100) ou le remettre à neuf (reset). */
    public function admin(Request $request): JsonResponse
    {
        $data = $request->validate(['pct' => ['nullable', 'numeric', 'min:0', 'max:100'], 'reset' => ['nullable', 'boolean']]);
        $me = $request->user();
        abort_unless($me->isAdmin(), 403, 'Commande réservée aux admins du jeu.');
        GameEvents::worldBoss(); // l'admin n'attend pas le planificateur
        $boss = $this->boss();
        if (! empty($data['reset'])) {
            DB::table('world_boss_hits')->where('boss_id', $boss->id)->delete();
            DB::table('world_bosses')->where('id', $boss->id)->update(['hp' => $boss->max_hp, 'status' => 'on', 'updated_at' => now()]);
        } else {
            $hp = max(0, (int) $boss->hp - (int) round($boss->max_hp * (float) ($data['pct'] ?? 100) / 100));
            DB::table('world_bosses')->where('id', $boss->id)->update(['hp' => $hp, 'status' => $hp <= 0 ? 'won' : 'on', 'updated_at' => now()]);
            DB::table('world_boss_hits')->insertOrIgnore(['boss_id' => $boss->id, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'dmg' => self::MIN_DMG, 'day' => self::day(), 'day_dmg' => 0, 'created_at' => now(), 'updated_at' => now()]);
        }

        return response()->json($this->view(DB::table('world_bosses')->find($boss->id), (int) $me->id));
    }
}
