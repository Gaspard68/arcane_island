<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Liste 11 : les concours de la semaine. La citrouille la plus lourde (score = kilos) et le plus beau bonhomme de neige (score = votes).
 * Le gagnant est choisi le dimanche à 18 h (heure de Paris) par le planificateur ; un nouveau concours commence le lundi.
 */
class WeekContestController extends Controller
{
    public const KINDS = ['citrouille', 'bonhomme'];

    public const KG_DAY = 70; // une citrouille ne peut pas grossir plus vite que ça

    public const KEEP_WEEKS = 8;

    public function show(Request $request, string $kind): JsonResponse
    {
        return response()->json(self::view($kind, (int) $request->user()->id));
    }

    public function pumpkin(Request $request): JsonResponse
    {
        $data = $request->validate(['kg' => ['required', 'integer', 'min:1']]);
        if ($stop = self::closed()) {
            return $stop;
        }
        $kg = min($data['kg'], self::KG_DAY * (int) self::paris()->format('N'));
        $me = (int) $request->user()->id;
        $key = ['kind' => 'citrouille', 'week' => self::week(), 'user_id' => $me];
        DB::table('week_entries')->insertOrIgnore($key + ['created_at' => now(), 'updated_at' => now()]);
        DB::table('week_entries')->where($key)->where('score', '<', $kg)->update(['score' => $kg, 'updated_at' => now()]);

        return response()->json(self::view('citrouille', $me));
    }

    /** Un bonhomme est une suite de petits nombres (tailles, chapeau, nez, écharpe…) : aucun texte libre. */
    public function snowman(Request $request): JsonResponse
    {
        $data = $request->validate(['look' => ['required', 'array', 'size:10'], 'look.*' => ['required', 'integer', 'between:0,20']]);
        if ($stop = self::closed()) {
            return $stop;
        }
        $me = (int) $request->user()->id;
        $key = ['kind' => 'bonhomme', 'week' => self::week(), 'user_id' => $me];
        DB::table('week_entries')->insertOrIgnore($key + ['created_at' => now(), 'updated_at' => now()]);
        DB::table('week_entries')->where($key)->update(['data' => implode(',', $data['look']), 'updated_at' => now()]);

        return response()->json(self::view('bonhomme', $me));
    }

    /** Une voix par joueur et par semaine ; on peut changer d'avis, mais pas voter pour soi. */
    public function vote(Request $request, int $id): JsonResponse
    {
        if ($stop = self::closed()) {
            return $stop;
        }
        $me = (int) $request->user()->id;
        $e = DB::table('week_entries')->where('id', $id)->where('kind', 'bonhomme')->where('week', self::week())->first();
        if (! $e) {
            return response()->json(['message' => 'Ce bonhomme n’est plus là.'], 404);
        }
        if ((int) $e->user_id === $me) {
            return response()->json(['message' => 'Tu ne peux pas voter pour le tien.'], 422);
        }
        DB::transaction(function () use ($id, $me) {
            DB::table('week_votes')->updateOrInsert(['user_id' => $me, 'week' => self::week()], ['entry_id' => $id, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('week_entries')->where('kind', 'bonhomme')->where('week', self::week())->update(['score' => DB::raw('(select count(*) from week_votes where week_votes.entry_id = week_entries.id)')]);
        });

        return response()->json(self::view('bonhomme', $me));
    }

    /** Dimanche 18 h : le premier gagne, et il est prévenu à sa prochaine visite. */
    public static function settle(): void
    {
        foreach (self::KINDS as $kind) {
            $q = DB::table('week_entries')->where('kind', $kind)->where('week', self::week());
            if ((clone $q)->where('won', true)->exists()) {
                continue;
            }
            $e = $q->where('score', '>', 0)->orderByDesc('score')->orderBy('updated_at')->orderBy('id')->first();
            if (! $e) {
                continue;
            }
            DB::table('week_entries')->where('id', $e->id)->update(['won' => true]);
            [$emoji, $text] = $kind === 'citrouille' ? ['🎃', "Ta citrouille de {$e->score} kg est la plus lourde de la semaine. Ouvre /citrouille pour prendre ton ruban."] : ['⛄', 'Ton bonhomme de neige est le préféré de la semaine. Ouvre /bonshommes pour prendre ton ruban.'];
            DB::table('player_notifications')->insert(['user_id' => $e->user_id, 'emoji' => $emoji, 'title' => 'Tu as gagné le concours !', 'text' => $text, 'color' => '#ffc933', 'by' => 'Le jeu', 'created_at' => now(), 'updated_at' => now()]);
        }
        DB::table('week_entries')->where('created_at', '<', now()->subWeeks(self::KEEP_WEEKS))->delete();
    }

    private static function paris(): Carbon
    {
        return now()->timezone('Europe/Paris');
    }

    private static function week(): int
    {
        return (int) self::paris()->format('oW');
    }

    private static function closed(): ?JsonResponse
    {
        $p = self::paris();

        return $p->isSunday() && $p->hour >= 18 ? response()->json(['message' => 'Le concours de la semaine est fini. Le prochain commence lundi !'], 409) : null;
    }

    private static function view(string $kind, int $me): array
    {
        $q = fn () => DB::table('week_entries')->join('users', 'users.id', '=', 'week_entries.user_id')->where('kind', $kind);
        $row = fn ($e) => $e ? ['id' => (int) $e->id, 'pseudo' => $e->pseudo, 'score' => (int) $e->score, 'look' => $e->data === null ? null : array_map('intval', explode(',', $e->data)), 'mine' => (int) $e->user_id === $me] : null;
        $cols = ['week_entries.id', 'week_entries.user_id', 'users.pseudo', 'score', 'data', 'week'];
        $mine = $q()->where('week', self::week())->where('user_id', $me)->first($cols);
        $last = $q()->where('won', true)->orderByDesc('week')->first($cols);

        return ['week' => self::week(), 'closed' => (bool) self::closed(), 'mine' => $row($mine), 'rank' => $mine ? $q()->where('week', self::week())->where('score', '>', $mine->score)->count() + 1 : null,
            'list' => $q()->where('week', self::week())->orderByDesc('score')->orderBy('week_entries.id')->limit($kind === 'bonhomme' ? 40 : 10)->get($cols)->map($row),
            'winner' => $last ? $row($last) + ['week' => (int) $last->week] : null,
            'vote' => (int) DB::table('week_votes')->where('user_id', $me)->where('week', self::week())->value('entry_id') ?: null,
            'wins' => $q()->where('won', true)->where('user_id', $me)->orderByDesc('week')->limit(self::KEEP_WEEKS)->pluck('week')->map(fn ($w) => (int) $w)];
    }
}
