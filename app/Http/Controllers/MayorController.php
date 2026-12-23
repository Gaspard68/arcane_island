<?php

namespace App\Http\Controllers;

use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Le maire du village, élu chaque mois par les habitants. Le premier vote du mois ouvre l'élection, qui dure trois jours.
 * Le maire ne remplace pas le chef : il devient un de ses adjoints, choisit la couleur du drapeau et lance la fête du village (une par semaine).
 */
class MayorController extends Controller
{
    public const VOTE_DAYS = 3;

    public const FETES = ['lanternes', 'musique', 'fleurs', 'neige', 'confettis'];

    public const FETE_HOURS = 24;

    public const FETE_GAP_DAYS = 7;

    private static function month(): int
    {
        return (int) now('Europe/Paris')->format('Ym');
    }

    private static function member(int $uid): ?object
    {
        return DB::table('village_members')->join('villages', 'villages.id', '=', 'village_members.village_id')->where('user_id', $uid)
            ->first(['village_members.village_id', 'villages.owner_id', 'villages.color']);
    }

    /** Le maire en fonction (s'il habite encore là). */
    private static function mayor(int $vid): ?object
    {
        return DB::table('village_elections as e')->join('village_members as m', fn ($j) => $j->on('m.user_id', '=', 'e.mayor_id')->on('m.village_id', '=', 'e.village_id'))
            ->join('users as u', 'u.id', '=', 'e.mayor_id')->where('e.village_id', $vid)->where('e.status', 'maire')->first(['e.*', 'u.pseudo']);
    }

    private static function view(int $uid): array
    {
        $m = self::member($uid);
        if (! $m) {
            return ['mairie' => null];
        }
        $vid = (int) $m->village_id;
        $e = DB::table('village_elections')->where('village_id', $vid)->where('month', self::month())->first();
        $votes = $e ? DB::table('village_votes')->where('election_id', $e->id)->get() : collect();
        $mayor = self::mayor($vid);
        $end = $mayor?->fete_at ? Carbon::parse($mayor->fete_at)->addHours(self::FETE_HOURS) : null;

        return ['mairie' => [
            'village' => $vid, 'color' => $m->color, 'month' => self::month(),
            'state' => $e ? ($e->status === 'vote' ? 'vote' : 'fini') : 'attente',
            'closes_at' => $e?->status === 'vote' ? Carbon::parse($e->closes_at)->getTimestampMs() : null,
            'my_vote' => (int) ($votes->firstWhere('user_id', $uid)->for_id ?? 0) ?: null,
            'candidates' => DB::table('village_members')->join('users', 'users.id', '=', 'village_members.user_id')->where('village_id', $vid)->where('users.id', '!=', $m->owner_id)
                ->orderBy('slot')->get(['users.id', 'users.pseudo'])->map(fn ($u) => ['id' => (int) $u->id, 'pseudo' => $u->pseudo, 'votes' => $votes->where('for_id', $u->id)->count()]),
            'mayor' => $mayor ? ['id' => (int) $mayor->mayor_id, 'pseudo' => $mayor->pseudo, 'mine' => (int) $mayor->mayor_id === $uid, 'month' => (int) $mayor->month] : null,
            'fete' => $end?->isFuture() ? ['kind' => $mayor->fete, 'until' => $end->getTimestampMs()] : null,
            'next_fete_at' => $mayor?->fete_at ? Carbon::parse($mayor->fete_at)->addDays(self::FETE_GAP_DAYS)->getTimestampMs() : null,
        ]];
    }

    private static function tell(int $vid): void
    {
        Realtime::poke(DB::table('village_members')->where('village_id', $vid)->pluck('user_id')->map(fn ($i) => (int) $i)->all(), 'mairie');
    }

    public function show(Request $request): JsonResponse
    {
        return response()->json(self::view((int) $request->user()->id));
    }

    /** Voter (on peut changer d'avis tant que l'élection est ouverte). Le chef vote aussi, mais il ne peut pas être élu. */
    public function vote(Request $request): JsonResponse
    {
        $for = (int) $request->validate(['user' => ['required', 'integer']])['user'];
        $uid = (int) $request->user()->id;
        $m = self::member($uid);
        if (! $m) {
            return response()->json(['message' => 'Tu n’es dans aucun village'], 404);
        }
        if ($for === (int) $m->owner_id || ! DB::table('village_members')->where('village_id', $m->village_id)->where('user_id', $for)->exists()) {
            return response()->json(['message' => 'Choisis un habitant du village (le chef est déjà chef)'], 422);
        }
        $key = ['village_id' => $m->village_id, 'month' => self::month()];
        DB::table('village_elections')->insertOrIgnore($key + ['closes_at' => now()->addDays(self::VOTE_DAYS), 'created_at' => now(), 'updated_at' => now()]);
        $e = DB::table('village_elections')->where($key)->first();
        if ($e->status !== 'vote' || Carbon::parse($e->closes_at)->isPast()) {
            return response()->json(['message' => 'L’élection de ce mois est finie'], 409);
        }
        DB::table('village_votes')->updateOrInsert(['election_id' => $e->id, 'user_id' => $uid], ['for_id' => $for, 'created_at' => now(), 'updated_at' => now()]);
        self::tell((int) $m->village_id);

        return response()->json(self::view($uid));
    }

    /** Le maire choisit la couleur du drapeau, ou lance la fête du village. */
    public function decide(Request $request): JsonResponse
    {
        $data = $request->validate(['color' => ['required_without:fete', 'string', 'regex:/^#[0-9a-fA-F]{6}$/D'], 'fete' => ['nullable', 'in:'.implode(',', self::FETES)]]);
        $uid = (int) $request->user()->id;
        $m = self::member($uid);
        $e = $m ? self::mayor((int) $m->village_id) : null;
        if (! $e || (int) $e->mayor_id !== $uid) {
            return response()->json(['message' => 'Seul le maire peut faire ça'], 403);
        }
        if (isset($data['color'])) {
            DB::table('villages')->where('id', $m->village_id)->update(['color' => $data['color']]);
        }
        if (isset($data['fete'])) {
            if ($e->fete_at && Carbon::parse($e->fete_at)->addDays(self::FETE_GAP_DAYS)->isFuture()) {
                return response()->json(['message' => 'Une fête par semaine : attends un peu'], 409);
            }
            DB::table('village_elections')->where('id', $e->id)->update(['fete' => $data['fete'], 'fete_at' => now()]);
        }
        self::tell((int) $m->village_id);

        return response()->json(self::view($uid));
    }

    /** Les élections finies : le plus de voix gagne (à égalité, le plus ancien habitant). Le nouveau maire devient adjoint, l'ancien rend sa place. */
    public static function settle(): void
    {
        foreach (DB::table('village_elections')->where('status', 'vote')->where('closes_at', '<=', now())->get() as $e) {
            DB::transaction(function () use ($e) {
                $owner = (int) DB::table('villages')->where('id', $e->village_id)->value('owner_id');
                $win = DB::table('village_votes as v')->join('village_members as m', 'm.user_id', '=', 'v.for_id')->where('v.election_id', $e->id)->where('m.village_id', $e->village_id)->where('m.user_id', '!=', $owner)
                    ->groupBy('m.id', 'm.user_id')->orderByRaw('count(*) desc')->orderBy('m.id')->first(['m.id', 'm.user_id']);
                foreach (DB::table('village_elections')->where('village_id', $e->village_id)->where('status', 'maire')->get() as $old) {
                    DB::table('village_elections')->where('id', $old->id)->update(['status' => 'fini']);
                    DB::table('village_members')->where('village_id', $e->village_id)->where('user_id', $old->mayor_id)->update(['adjoint' => $old->was_adjoint]);
                }
                if (! $win) {
                    DB::table('village_elections')->where('id', $e->id)->update(['status' => 'fini']);

                    return;
                }
                $was = (bool) DB::table('village_members')->where('id', $win->id)->value('adjoint');
                DB::table('village_elections')->where('id', $e->id)->update(['status' => 'maire', 'mayor_id' => $win->user_id, 'was_adjoint' => $was, 'updated_at' => now()]);
                DB::table('village_members')->where('id', $win->id)->update(['adjoint' => true]);
            });
            self::tell((int) $e->village_id);
        }
    }
}
