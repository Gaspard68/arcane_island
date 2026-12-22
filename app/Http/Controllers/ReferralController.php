<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Parrainage : chaque compte a un code. Un nouveau compte (moins de 3 jours) peut taper le code d'un autre joueur, une seule fois.
 * Quand le filleul atteint le niveau 10 (le jeu l'envoie), les deux reçoivent une récompense par courrier, une seule fois par paire.
 */
class ReferralController extends Controller
{
    public const DAYS = 3;

    public const LEVEL = 10;

    public const GODSON_GOLD = 20_000;

    public const GODFATHER_GOLD = 50_000;

    public const SENDER = 'Parrainage';

    /** Le code du joueur (créé la première fois qu'on le demande). */
    public static function codeOf(User $u): string
    {
        if ($u->ref_code) {
            return $u->ref_code;
        }
        do {
            $code = strtoupper(Str::random(6));
            $code = strtr($code, ['0' => 'X', 'O' => 'Y', '1' => 'Z', 'I' => 'W', 'L' => 'K']);
        } while (DB::table('users')->where('ref_code', $code)->exists());
        DB::table('users')->where('id', $u->id)->update(['ref_code' => $code]);
        $u->ref_code = $code;

        return $code;
    }

    public function show(Request $request): JsonResponse
    {
        $me = $request->user();
        $mine = DB::table('referrals')->join('users', 'users.id', '=', 'referrals.godfather_id')->where('godson_id', $me->id)
            ->first(['users.pseudo', 'referrals.rewarded_at']);
        $sons = DB::table('referrals')->join('users', 'users.id', '=', 'referrals.godson_id')->where('godfather_id', $me->id)
            ->orderByDesc('referrals.id')->limit(50)->get(['users.pseudo', 'referrals.rewarded_at'])
            ->map(fn ($r) => ['pseudo' => $r->pseudo, 'rewarded' => $r->rewarded_at !== null])->values();

        return response()->json([
            'code' => self::codeOf($me),
            'godfather' => $mine ? ['pseudo' => $mine->pseudo, 'rewarded' => $mine->rewarded_at !== null] : null,
            'can_enter' => ! $mine && $me->created_at && $me->created_at->greaterThan(now()->subDays(self::DAYS)),
            'godsons' => $sons,
            'level' => self::LEVEL, 'godson_gold' => self::GODSON_GOLD, 'godfather_gold' => self::GODFATHER_GOLD,
        ]);
    }

    /** Taper le code de son parrain. */
    public function enter(Request $request): JsonResponse
    {
        $data = $request->validate(['code' => ['required', 'string', 'max:12']]);
        $me = $request->user();
        if (DB::table('referrals')->where('godson_id', $me->id)->exists()) {
            return response()->json(['message' => 'Tu as déjà un parrain'], 409);
        }
        if (! $me->created_at || $me->created_at->lessThanOrEqualTo(now()->subDays(self::DAYS))) {
            return response()->json(['message' => 'Le code de parrainage se tape dans les '.self::DAYS.' premiers jours du compte'], 403);
        }
        $god = User::where('ref_code', strtoupper(trim($data['code'])))->first();
        if (! $god) {
            return response()->json(['message' => 'Ce code n’existe pas'], 404);
        }
        if ((int) $god->id === (int) $me->id) {
            return response()->json(['message' => 'Tu ne peux pas être ton propre parrain'], 422);
        }
        if (DB::table('referrals')->where('godfather_id', $me->id)->where('godson_id', $god->id)->exists()) {
            return response()->json(['message' => 'Ce joueur est déjà ton filleul'], 422);
        }
        DB::table('referrals')->insert(['godfather_id' => $god->id, 'godson_id' => $me->id, 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(['ok' => true, 'godfather' => $god->pseudo] + $this->show($request)->getData(true), 201);
    }

    /** Le jeu prévient que le joueur a monté de niveau : au niveau 10, le filleul et le parrain sont récompensés (une seule fois). */
    public function level(Request $request): JsonResponse
    {
        $request->validate(['level' => ['required', 'integer', 'min:1', 'max:400']]);
        $me = $request->user();
        // le niveau vient de la partie enregistrée, pas de ce que le jeu annonce
        $save = json_decode((string) DB::table('game_saves')->where('user_id', $me->id)->value('data'), true);
        $level = (int) ($save['level'] ?? 1);
        $rewarded = false;
        if ($level >= self::LEVEL) {
            $r = DB::table('referrals')->where('godson_id', $me->id)->whereNull('rewarded_at')->first();
            if ($r && DB::table('referrals')->where('id', $r->id)->whereNull('rewarded_at')->update(['rewarded_at' => now(), 'updated_at' => now()])) {
                $god = (string) DB::table('users')->where('id', $r->godfather_id)->value('pseudo');
                MailController::deliver((int) $me->id, null, self::SENDER, "Bravo, niveau 10 ! Voici ton cadeau de filleul de {$god}.", self::GODSON_GOLD);
                MailController::deliver((int) $r->godfather_id, null, self::SENDER, "Ton filleul {$me->pseudo} a atteint le niveau 10 : merci de l’avoir invité !", self::GODFATHER_GOLD);
                $rewarded = true;
            }
        }

        return response()->json(['rewarded' => $rewarded]);
    }
}
