<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Wallet;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Tournoi de la semaine : inscriptions du lundi au vendredi (heure de Paris). Le samedi, le planificateur tire un tableau
 * à élimination directe ; chaque match se joue avec le niveau des joueurs (connu du serveur) et un hasard fixe.
 * Les résultats se dévoilent tour par tour pendant le week-end (samedi 10 h, puis toutes les 6 heures).
 * Le champion gagne 50 000 $ et un titre, le finaliste 20 000 $.
 */
class TournamentController extends Controller
{
    public const MAX_PLAYERS = 128;

    public const REVEAL_EVERY_H = 6;

    public const GOLD_WIN = 50000;

    public const GOLD_FINAL = 20000;

    private static function paris(): Carbon
    {
        return now()->setTimezone('Europe/Paris');
    }

    /** Semaine ISO à Paris (0 = cette semaine, 1 = la suivante). */
    public static function week(int $ahead = 0): int
    {
        return (int) self::paris()->addWeeks($ahead)->format('oW');
    }

    /** Le tournoi de la semaine (créé d'avance par le planificateur : App\Support\GameEvents::tournaments ; sans lui, pas de tournoi). */
    private function tournament(): ?object
    {
        return DB::table('tournaments')->where('week', self::week())->first();
    }

    private static function players(object $t)
    {
        return DB::table('tournament_players')->where('tournament_id', $t->id)->orderBy('id')->get();
    }

    /**
     * Le samedi (ou tout de suite si un admin l'a lancé) : tirage du tableau, tous les matchs joués d'avance.
     * Appelé chaque minute par le planificateur (App\Support\GameEvents::tournaments) et par la commande admin.
     */
    public static function draw(object $t): object
    {
        $ps = self::players($t);
        $weekend = self::paris()->dayOfWeekIso >= 6;
        if ($t->bracket !== null || ! ($weekend || $t->forced) || $ps->count() < ($t->forced ? 1 : 2)) {
            return $t;
        }
        $list = $ps->map(fn ($p) => ['id' => (int) $p->user_id, 'pseudo' => $p->pseudo, 'level' => (int) $p->level])
            ->sortBy(fn ($p) => crc32($t->week.':'.$p['id']))->values()->all();
        $size = 2;
        while ($size < count($list)) {
            $size *= 2;
        }
        $pairs = [];
        for ($i = 0; $i < $size / 2; $i++) {
            $pairs[] = [$i, isset($list[$i + $size / 2]) ? $i + $size / 2 : null];
        }
        $rounds = [];
        while (true) {
            $round = [];
            $next = [];
            foreach ($pairs as $k => [$a, $b]) {
                if ($b === null) {
                    $w = 0;
                } else {
                    $la = $list[$a]['level'];
                    $chance = $la / ($la + $list[$b]['level']);
                    $w = (crc32($t->week.':'.count($rounds).':'.$k) % 10000) / 10000 < $chance ? 0 : 1;
                }
                $round[] = [$a, $b, $w];
                $next[] = $w ? $b : $a;
            }
            $rounds[] = $round;
            if (count($next) === 1) {
                break;
            }
            $pairs = array_chunk($next, 2);
        }
        $bracket = json_encode(['players' => $list, 'rounds' => $rounds]);
        DB::table('tournaments')->where('id', $t->id)->update(['bracket' => $bracket, 'updated_at' => now()]);
        $t->bracket = $bracket;

        return $t;
    }

    /** Samedi 10 h (heure de Paris) de la semaine du tournoi. */
    private static function firstReveal(): Carbon
    {
        $p = self::paris();

        return $p->copy()->subDays($p->dayOfWeekIso - 1)->startOfDay()->addDays(5)->setTime(10, 0);
    }

    private function view(object $t, int $me): array
    {
        $ps = self::players($t);
        $mine = $ps->firstWhere('user_id', $me);
        $p = self::paris();
        $out = ['tournament' => ['week' => (int) $t->week, 'open' => $t->bracket === null && $p->dayOfWeekIso <= 5,
            'count' => $ps->count(), 'registered' => (bool) $mine, 'names' => $ps->pluck('pseudo')->take(40)->values()->all(),
            'bracket' => null, 'reward' => ['win' => self::GOLD_WIN, 'final' => self::GOLD_FINAL]]];
        if ($t->bracket === null) {
            return $out;
        }
        $b = json_decode($t->bracket, true);
        $n = count($b['rounds']);
        $first = self::firstReveal();
        $shown = $t->forced ? $n : 0;
        while ($shown < $n && $p->gte($first->copy()->addHours($shown * self::REVEAL_EVERY_H))) {
            $shown++;
        }
        $who = fn ($i) => $i === null ? null : $b['players'][$i];
        $rounds = [];
        foreach ($b['rounds'] as $r => $matches) {
            $rounds[] = array_map(fn ($m) => [
                'a' => $r <= $shown ? $who($m[0]) : null, 'b' => $r <= $shown ? $who($m[1]) : null, 'bye' => $m[1] === null,
                'w' => $r < $shown ? $m[2] : null,
            ], $matches);
        }
        $done = $shown >= $n;
        $final = $b['rounds'][$n - 1][0];
        $champ = $done ? $who($final[$final[2] ? 1 : 0]) : null;
        $finalist = $done ? $who($final[$final[2] ? 0 : 1]) : null;
        $place = $champ && $champ['id'] === $me ? 'champion' : ($finalist && $finalist['id'] === $me ? 'finaliste' : null);
        $out['tournament']['bracket'] = ['rounds' => $rounds, 'shown' => $shown, 'total' => $n, 'done' => $done,
            'next_ms' => $done ? null : $first->copy()->addHours($shown * self::REVEAL_EVERY_H)->getTimestampMs(),
            'champion' => $champ ? $champ['pseudo'] : null, 'place' => $place, 'claimable' => $place !== null && ! $mine->claimed];

        return $out;
    }

    public function show(Request $request): JsonResponse
    {
        $t = $this->tournament();

        return response()->json($t ? $this->view($t, (int) $request->user()->id) : ['tournament' => null]);
    }

    private function entry(object $t, User $me): array
    {
        $save = json_decode((string) DB::table('game_saves')->where('user_id', $me->id)->value('data'), true);
        $level = max(1, min(400, (int) (is_array($save) ? ($save['level'] ?? 1) : 1)));

        return ['tournament_id' => $t->id, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'level' => $level, 'created_at' => now(), 'updated_at' => now()];
    }

    /** S'inscrire (du lundi au vendredi) : le niveau vient de la sauvegarde en ligne. */
    public function join(Request $request): JsonResponse
    {
        $me = $request->user();
        $t = $this->tournament();
        if (! $t) {
            return response()->json(['message' => 'Pas de tournoi en ce moment', 'tournament' => null], 409);
        }
        $ps = self::players($t);
        $msg = match (true) {
            $t->bracket !== null || self::paris()->dayOfWeekIso > 5 => 'Les inscriptions sont fermées (du lundi au vendredi)',
            $ps->contains('user_id', $me->id) => 'Tu es déjà inscrit',
            $ps->count() >= self::MAX_PLAYERS => 'Le tournoi est complet',
            default => null,
        };
        if ($msg) {
            return response()->json(['message' => $msg] + $this->view($t, (int) $me->id), 409);
        }
        DB::table('tournament_players')->insert($this->entry($t, $me));

        return response()->json($this->view($t, (int) $me->id));
    }

    /** Le champion et le finaliste récupèrent leur prix (une fois). */
    public function claim(Request $request): JsonResponse
    {
        $me = $request->user();
        $t = $this->tournament();
        $v = $t ? $this->view($t, (int) $me->id) : ['tournament' => null];
        $b = $v['tournament']['bracket'] ?? null;
        // marqué récupéré en une seule écriture : deux demandes en même temps ne donnent qu'un prix
        if (! $b || ! $b['claimable'] || ! DB::table('tournament_players')->where('tournament_id', $t->id)->where('user_id', $me->id)->where('claimed', false)->update(['claimed' => true, 'updated_at' => now()])) {
            return response()->json(['message' => 'Pas de prix à récupérer'] + $v, 409);
        }
        $win = $b['place'] === 'champion';

        Wallet::credit((int) $me->id, (float) ($win ? self::GOLD_WIN : self::GOLD_FINAL));

        return response()->json(['gold' => $win ? self::GOLD_WIN : self::GOLD_FINAL, 'title' => $win] + $this->view($t, (int) $me->id));
    }

    /** Admins : tirer le tableau tout de suite et montrer tous les tours (pour tester). */
    public function admin(Request $request): JsonResponse
    {
        $me = $request->user();
        abort_unless($me->isAdmin(), 403, 'Commande réservée aux admins du jeu.');
        DB::table('tournaments')->insertOrIgnore(['week' => self::week(), 'created_at' => now(), 'updated_at' => now()]);
        $t = $this->tournament();
        DB::table('tournaments')->where('id', $t->id)->update(['forced' => true, 'bracket' => null, 'updated_at' => now()]);
        DB::table('tournament_players')->insertOrIgnore($this->entry($t, $me));

        return response()->json($this->view(self::draw(DB::table('tournaments')->find($t->id)), (int) $me->id));
    }
}
