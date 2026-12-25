<?php

namespace App\Http\Controllers;

use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Village contre village : une fois par mois, du premier mercredi au dimanche (5 jours), une épreuve par jour.
 * Le village qui a le plus de points par habitant gagne une statue sur sa place.
 */
class VillageWarController extends Controller
{
    public const TRIALS = ['chasse', 'recolte', 'jeux', 'peche', 'tout'];

    public const DAYS = 5;

    public const MAX_DAY = 200; // points par joueur et par jour

    public const GOLD = 1000;

    private static function month(): int
    {
        return (int) now('Europe/Paris')->format('Ym');
    }

    private static function firstWednesday(Carbon $day): Carbon
    {
        return $day->copy()->firstOfMonth(Carbon::WEDNESDAY);
    }

    /** Le village d'un joueur et ses dernières épreuves. */
    private static function mine(int $uid): array
    {
        $vid = (int) DB::table('village_members')->where('user_id', $uid)->value('village_id');

        return [$vid, $vid ? DB::table('village_wars')->where(fn ($q) => $q->where('a_id', $vid)->orWhere('b_id', $vid))->orderByDesc('id')->first() : null];
    }

    /** Le numéro du jour d'épreuve (0 à 4), ou null quand c'est fini. */
    private static function day(object $w): ?int
    {
        if ($w->done || Carbon::parse($w->ends_at)->isPast()) {
            return null;
        }

        return min(self::DAYS - 1, (int) Carbon::parse($w->starts_at)->tz('Europe/Paris')->startOfDay()->diffInDays(now('Europe/Paris')->startOfDay()));
    }

    /** Les points par habitant, pour qu'un petit village ait sa chance. Celui qui a marqué des points puis est parti compte encore : renvoyer du monde ne fait pas monter la moyenne. */
    private static function score(object $w, int $vid): float
    {
        $here = DB::table('village_members')->where('village_id', $vid)->pluck('user_id');
        $n = max(1, DB::table('village_war_points')->where('war_id', $w->id)->where('village_id', $vid)->pluck('user_id')->merge($here)->unique()->count());

        return round(DB::table('village_war_points')->where('war_id', $w->id)->where('village_id', $vid)->sum('points') / $n, 1);
    }

    private static function side(object $w, int $vid): array
    {
        return ['id' => $vid, 'name' => DB::table('villages')->where('id', $vid)->value('name'), 'score' => self::score($w, $vid),
            'best' => DB::table('village_war_points as p')->join('users', 'users.id', '=', 'p.user_id')->where('war_id', $w->id)->where('village_id', $vid)
                ->selectRaw('users.pseudo, sum(points) as points')->groupBy('users.pseudo')->orderByDesc('points')->orderBy('users.pseudo')->limit(5)->get()
                ->map(fn ($r) => ['pseudo' => $r->pseudo, 'points' => (int) $r->points])];
    }

    public function show(Request $request): JsonResponse
    {
        $me = (int) $request->user()->id;
        [$vid, $w] = self::mine($me);
        $next = self::firstWednesday(now('Europe/Paris'));
        if ($next->isPast()) {
            $next = self::firstWednesday(now('Europe/Paris')->startOfMonth()->addMonth());
        }
        $day = $w ? self::day($w) : null;

        return response()->json([
            'village' => $vid ?: null, 'next_ms' => $next->getTimestampMs(), 'max' => self::MAX_DAY,
            'statue' => $w && $w->done && (int) $w->winner_id === $vid ? (int) $w->month : null, // jusqu'aux prochaines épreuves
            'war' => $w ? [
                'id' => (int) $w->id, 'done' => (bool) $w->done, 'ends_ms' => Carbon::parse($w->ends_at)->getTimestampMs(), 'day' => $day, 'trial' => $day === null ? null : self::TRIALS[$day],
                'winner' => $w->winner_id ? (int) $w->winner_id : null, 'us' => self::side($w, $vid), 'them' => self::side($w, (int) ((int) $w->a_id === $vid ? $w->b_id : $w->a_id)),
                'mine' => (int) DB::table('village_war_points')->where('war_id', $w->id)->where('user_id', $me)->where('day', $day)->value('points'),
            ] : null,
        ]);
    }

    /** Les points gagnés par le joueur dans l'épreuve du jour (envoyés par petits paquets). */
    public function add(Request $request): JsonResponse
    {
        $d = $request->validate(['trial' => ['required', 'in:'.implode(',', self::TRIALS)], 'n' => ['required', 'integer', 'between:1,60']]);
        $me = (int) $request->user()->id;
        [$vid, $w] = self::mine($me);
        $day = $w ? self::day($w) : null;
        if ($day === null || self::TRIALS[$day] !== $d['trial']) {
            return response()->json(['message' => 'Cette épreuve n’est pas en cours.'], 409);
        }
        $key = ['war_id' => $w->id, 'user_id' => $me, 'day' => $day];
        DB::transaction(function () use ($key, $vid, $d) {
            DB::table('village_war_points')->insertOrIgnore($key + ['village_id' => $vid, 'created_at' => now(), 'updated_at' => now()]);
            $had = (int) DB::table('village_war_points')->where($key)->lockForUpdate()->value('points');
            DB::table('village_war_points')->where($key)->update(['points' => min(self::MAX_DAY, $had + $d['n']), 'updated_at' => now()]);
        });

        return $this->show($request);
    }

    /** Un admin lance les épreuves tout de suite (si celles du mois n'ont pas encore eu lieu). */
    public function start(Request $request): JsonResponse
    {
        abort_unless($request->user()->isAdmin(), 403, 'Commande réservée aux admins du jeu.');
        if (DB::table('village_wars')->where('month', self::month())->orWhere('done', false)->exists()) {
            return response()->json(['message' => 'Les épreuves de ce mois ont déjà eu lieu ou sont en cours.'], 409);
        }
        if (! self::pair(now('Europe/Paris'))) {
            return response()->json(['message' => 'Il faut au moins deux villages.'], 422);
        }

        return $this->show($request);
    }

    /** Met les villages deux par deux, ceux de taille proche ensemble (s'il en reste un tout seul, il attend le mois prochain). */
    private static function pair(Carbon $from): int
    {
        $ids = DB::table('village_members')->groupBy('village_id')->orderByRaw('count(*) desc')->orderBy('village_id')->pluck('village_id')->map(fn ($i) => (int) $i);
        $pairs = $ids->chunk(2)->filter(fn ($c) => $c->count() === 2);
        foreach ($pairs as $c) {
            [$a, $b] = $c->values()->all();
            DB::table('village_wars')->insert(['month' => self::month(), 'a_id' => $a, 'b_id' => $b, 'starts_at' => $from->copy()->utc(), 'ends_at' => $from->copy()->startOfDay()->addDays(self::DAYS)->utc(), 'created_at' => now(), 'updated_at' => now()]);
            self::tell([$a, $b], '⚔️ Les épreuves entre villages commencent ! Tape /epreuves pour voir celle du jour.');
        }

        return $pairs->count();
    }

    private static function tell(array $villages, string $text, int $gold = 0): void
    {
        $ids = DB::table('village_members')->whereIn('village_id', $villages)->pluck('user_id')->map(fn ($i) => (int) $i)->all();
        foreach ($ids as $id) {
            MailController::deliver($id, null, 'Village contre village', $text, $gold);
        }
        Realtime::poke($ids, 'epreuves');
    }

    /** Chaque minute (planificateur) : lance les épreuves le premier mercredi du mois, et désigne le gagnant à la fin. */
    public static function settle(): void
    {
        $wed = self::firstWednesday(now('Europe/Paris'));
        if (now()->gte($wed) && now()->lt($wed->copy()->addDay()) && ! DB::table('village_wars')->where('month', self::month())->exists()) {
            self::pair($wed);
        }
        foreach (DB::table('village_wars')->where('done', false)->where('ends_at', '<=', now())->get() as $w) {
            [$a, $b] = [(int) $w->a_id, (int) $w->b_id];
            $gap = self::score($w, $a) <=> self::score($w, $b);
            DB::table('village_wars')->where('id', $w->id)->update(['done' => true, 'winner_id' => [-1 => $b, 0 => null, 1 => $a][$gap], 'updated_at' => now()]);
            if ($gap === 0) {
                self::tell([$a, $b], '🤝 Égalité entre les deux villages ! Voici une petite récompense.', intdiv(self::GOLD, 2));
            } else {
                self::tell([$gap > 0 ? $a : $b], '🏆 Ton village a gagné ! Une statue est posée sur la place jusqu’aux prochaines épreuves.', self::GOLD);
                self::tell([$gap > 0 ? $b : $a], '👏 L’autre village a gagné cette fois. Revanche le mois prochain !', intdiv(self::GOLD, 4));
            }
        }
    }
}
