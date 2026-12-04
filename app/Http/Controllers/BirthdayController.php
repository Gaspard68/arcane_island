<?php

namespace App\Http\Controllers;

use App\Support\Wallet;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Anniversaire du compte (brouillon 62) : chaque année, à la date de création du compte (heure de Paris),
 * un gâteau et un cadeau. On a 7 jours pour le récupérer, une fois par an (table account_birthdays).
 * Un compte créé un 29 février fête son anniversaire le 28 février les autres années.
 */
class BirthdayController extends Controller
{
    public const WINDOW_DAYS = 7;

    /** Le cadeau : 1 000 $ par année de compte (10 000 $ au plus), plus 50 $ par niveau. */
    public static function gold(int $years, int $level): int
    {
        return min(10, $years) * 1000 + max(1, min(400, $level)) * 50;
    }

    /** L'anniversaire (début de journée, Paris) de l'année donnée. */
    private static function dateIn(Carbon $born, int $year): Carbon
    {
        $m = (int) $born->month;
        $d = (int) $born->day;
        if ($m === 2 && $d === 29 && ! Carbon::create($year, 1, 1)->isLeapYear()) {
            $d = 28;
        }

        return Carbon::create($year, $m, $d, 0, 0, 0, 'Europe/Paris');
    }

    private function view(Request $request): array
    {
        $me = $request->user();
        $born = Carbon::parse($me->created_at)->setTimezone('Europe/Paris');
        $today = now('Europe/Paris')->startOfDay();
        // l'anniversaire de cette année, ou celui de l'an dernier s'il y a moins de 7 jours (fêté autour du 1er janvier)
        $cur = null;
        foreach ([$today->year, $today->year - 1] as $y) {
            $d = self::dateIn($born, $y);
            if ($y > $born->year && $d->lte($today) && $d->diffInDays($today) < self::WINDOW_DAYS) {
                $cur = $d;
                break;
            }
        }
        $next = self::dateIn($born, $today->year);
        if ($next->lte($today) || $today->year <= $born->year) {
            $next = self::dateIn($born, max($today->year, $born->year) + 1);
        }
        $years = $cur ? $cur->year - $born->year : 0;
        $level = (int) (json_decode((string) DB::table('game_saves')->where('user_id', $me->id)->value('data'), true)['level'] ?? 1);

        return [
            'created_at' => $born->getTimestamp() * 1000,
            'birthday' => $cur !== null,
            'years' => $years,
            'claimed' => $cur !== null && DB::table('account_birthdays')->where('user_id', $me->id)->where('year', $cur->year)->exists(),
            'gold' => $cur ? self::gold($years, $level) : 0,
            'next_at' => $next->getTimestamp() * 1000,
            'next_years' => $next->year - $born->year,
            'cur_year' => $cur?->year,
        ];
    }

    public function show(Request $request): JsonResponse
    {
        return response()->json($this->view($request));
    }

    /** Souffler les bougies : une fois par an, pendant les 7 jours de l'anniversaire. */
    public function claim(Request $request): JsonResponse
    {
        $v = $this->view($request);
        if (! $v['birthday']) {
            return response()->json(['message' => 'Ce n’est pas encore l’anniversaire de ton compte'] + $v, 409);
        }
        $new = DB::table('account_birthdays')->insertOrIgnore(['user_id' => $request->user()->id, 'year' => $v['cur_year'], 'years' => $v['years'], 'created_at' => now(), 'updated_at' => now()]);
        if (! $new) {
            return response()->json(['message' => 'Tu as déjà soufflé tes bougies cette année'] + $v, 409);
        }
        Wallet::credit((int) $request->user()->id, (float) $v['gold']);
        if ($v['years'] >= 1) {
            NewsController::add($request->user(), 'anniversaire', '🎂 Le compte de '.$request->user()->pseudo.' fête ses '.$v['years'].' an'.($v['years'] > 1 ? 's' : '').' !');
        }

        return response()->json(['ok' => true] + $this->view($request));
    }
}
