<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AdminLog;
use App\Support\FindPlayer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;

/** Liste 10 : un admin ou un roi peut protéger son compte par deux codes, demandés l'un après l'autre après le mot de passe. */
class SecretCodeController extends Controller
{
    public const TRIES = 5; // codes faux avant une pause

    public const PAUSE_MIN = 15;

    /** À la connexion : null si tout est bon, sinon la réponse qui demande le code suivant. */
    public static function ask(User $u, Request $request): ?JsonResponse
    {
        if (! $u->code1 || ! $u->code2 || ! $u->isAdmin()) {
            return null;
        }
        $key = 'codes|'.$u->id;
        if ((int) Cache::get($key, 0) >= self::TRIES) {
            return response()->json(['message' => 'Trop de codes faux : réessaie dans '.self::PAUSE_MIN.' minutes.'], 429);
        }
        foreach (['code1' => 1, 'code2' => 2] as $f => $n) {
            $code = $request->input($f);
            if (! is_string($code) || $code === '') {
                return response()->json(['message' => $n === 1 ? 'Tape ton premier code secret.' : 'Tape ton deuxième code secret.', 'codes' => $n], 403);
            }
            if (mb_strlen($code) > 20 || ! Hash::check($code, $u->$f)) {
                Cache::add($key, 0, now()->addMinutes(self::PAUSE_MIN));
                Cache::increment($key);

                return response()->json(['message' => 'Code faux.', 'codes' => $n, 'faux' => true], 403);
            }
        }
        Cache::forget($key);

        return null;
    }

    public function show(Request $request): JsonResponse
    {
        return response()->json(['on' => (bool) $request->user()->code1]);
    }

    /** Choisir ses deux codes (ou les changer). */
    public function store(Request $request): JsonResponse
    {
        $me = ServerController::admin($request);
        $rule = ['required', 'string', 'regex:/^[a-zA-Z0-9]{4,12}$/'];
        $d = $request->validate(['password' => ['required', 'string', 'max:100'], 'code1' => $rule, 'code2' => [...$rule, 'different:code1']], [
            'code1.regex' => 'Un code : 4 à 12 lettres ou chiffres.', 'code2.regex' => 'Un code : 4 à 12 lettres ou chiffres.', 'code2.different' => 'Choisis deux codes différents.',
        ]);
        self::password($me, $d['password']);
        $me->forceFill(['code1' => Hash::make($d['code1']), 'code2' => Hash::make($d['code2'])])->save();
        AdminLog::add($me, 'codes_mis');

        return response()->json(['on' => true]);
    }

    /** Enlever ses codes ; un roi peut aussi les enlever à un admin qui les a oubliés. */
    public function destroy(Request $request): JsonResponse
    {
        $me = ServerController::admin($request);
        $d = $request->validate(['password' => ['required', 'string', 'max:100'], 'pseudo' => ['nullable', 'string', 'max:32']]);
        self::password($me, $d['password']);
        $who = $me;
        if (! empty($d['pseudo']) && $d['pseudo'] !== $me->pseudo) {
            ServerController::king($request);
            $who = FindPlayer::exact($d['pseudo']);
            abort_if($who->isRoot() || ($who->isOwner() && ! $me->isRoot()), 403, 'Seul Gaspard peut le faire pour un roi.');
        }
        self::off($who);
        AdminLog::add($me, 'codes_enleves', $who->pseudo);

        return response()->json(['on' => (bool) $me->fresh()->code1]);
    }

    public static function off(User $u): void
    {
        $u->forceFill(['code1' => null, 'code2' => null])->save();
        Cache::forget('codes|'.$u->id);
    }

    private static function password(User $me, string $password): void
    {
        abort_if($me->playedByAdmin(), 403, 'Seul le joueur lui-même peut changer ses codes.');
        abort_unless(Hash::check($password, $me->password), 422, 'Mot de passe incorrect.');
    }
}
