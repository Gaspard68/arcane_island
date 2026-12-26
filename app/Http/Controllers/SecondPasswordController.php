<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AdminLog;
use App\Support\FindPlayer;
use App\Support\Passwords;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;

/** Liste 10 : un compte d'admin ou de roi peut avoir deux mots de passe, demandés l'un après l'autre à la connexion. */
class SecondPasswordController extends Controller
{
    public const TRIES = 5; // essais faux avant une pause

    public const PAUSE_MIN = 15;

    /** À la connexion, après le premier mot de passe : null si tout est bon, sinon la réponse qui demande le deuxième. */
    public static function ask(User $u, Request $request): ?JsonResponse
    {
        if (! $u->password2 || ! $u->isAdmin()) {
            return null;
        }
        $key = 'mdp2|'.$u->id;
        if ((int) Cache::get($key, 0) >= self::TRIES) {
            return response()->json(['message' => 'Trop d’essais : recommence dans '.self::PAUSE_MIN.' minutes.'], 429);
        }
        $given = $request->input('password2');
        if (! is_string($given) || $given === '') {
            return response()->json(['message' => 'Tape ton deuxième mot de passe.', 'deux' => true], 403);
        }
        if (mb_strlen($given) > 100 || ! Hash::check($given, $u->password2)) {
            Cache::add($key, 0, now()->addMinutes(self::PAUSE_MIN));
            Cache::increment($key);

            return response()->json(['message' => 'Deuxième mot de passe incorrect.', 'deux' => true, 'faux' => true], 403);
        }
        Cache::forget($key);

        return null;
    }

    public function show(Request $request): JsonResponse
    {
        return response()->json(['on' => (bool) $request->user()->password2]);
    }

    /** Choisir son deuxième mot de passe (ou le changer). */
    public function store(Request $request): JsonResponse
    {
        $me = ServerController::admin($request);
        $d = $request->validate(['password' => ['required', 'string', 'max:100'], 'password2' => [...Passwords::rules(), 'different:password']], [
            'password2.min' => 'Deuxième mot de passe : 6 caractères minimum', 'password2.different' => 'Choisis deux mots de passe différents.',
        ]);
        self::password($me, $d['password']);
        abort_if(Passwords::easy($d['password2'], $me->pseudo), 422, 'Ton mot de passe ne peut pas être ton pseudo.');
        $me->forceFill(['password2' => Hash::make($d['password2'])])->save();
        AdminLog::add($me, 'mdp2_mis');

        return response()->json(['on' => true]);
    }

    /** L'enlever ; un roi peut aussi l'enlever à un admin qui l'a oublié. */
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
        AdminLog::add($me, 'mdp2_enleve', $who->pseudo);

        return response()->json(['on' => (bool) $me->fresh()->password2]);
    }

    public static function off(User $u): void
    {
        $u->forceFill(['password2' => null])->save();
        Cache::forget('mdp2|'.$u->id);
    }

    private static function password(User $me, string $password): void
    {
        abort_if($me->playedByAdmin(), 403, 'Seul le joueur lui-même peut changer ses mots de passe.');
        abort_unless(Hash::check($password, $me->password), 422, 'Mot de passe incorrect.');
    }
}
