<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\EmailCodes;
use App\Support\Passwords;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/** Email du compte (confirmé par un code) et mot de passe oublié. */
class EmailController extends Controller
{
    public const RULES = ['email:rfc', 'max:120'];

    public const MESSAGES = ['email.email' => 'Adresse email invalide', 'email.max' => 'Adresse email trop longue'];

    /** Relier (ou changer) son email : un code est envoyé à la nouvelle adresse. */
    public function send(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'string', ...self::RULES]], ['email.required' => 'Entre ton adresse email'] + self::MESSAGES);
        $user = $request->user();
        if ($user->playedByAdmin()) {
            return $this->notYours();
        }
        $email = EmailCodes::normalize($data['email']);
        if ($user->email_verified_at && $user->email === $email) {
            return response()->json(['message' => 'C’est déjà ton email.'], 422);
        }
        if (EmailCodes::takenByOther($email, $user->id)) {
            return response()->json(['message' => 'Cette adresse est déjà reliée à un autre compte.'], 422);
        }
        if ($wait = EmailCodes::wait($user, 'verify')) {
            return response()->json(['message' => 'Attends '.$wait.' s avant de redemander un code.'], 429);
        }
        if ($error = EmailCodes::send($user, 'verify', $email)) {
            return response()->json(['message' => $error], 503);
        }

        return response()->json(['ok' => true, 'pending' => $email]);
    }

    /** Un roi connecté à la place du joueur relierait son propre email, puis changerait le mot de passe : le joueur perdrait son compte. */
    private function notYours(): JsonResponse
    {
        return response()->json(['message' => 'Seul le joueur lui-même peut relier un email à son compte.'], 403);
    }

    /** Taper le code reçu : l'email est relié au compte. */
    public function verify(Request $request): JsonResponse
    {
        $data = $request->validate(['code' => ['required', 'string', 'max:12']], ['code.required' => 'Entre le code reçu par email']);
        $user = $request->user();
        if ($user->playedByAdmin()) {
            return $this->notYours();
        }
        $email = EmailCodes::check($user, 'verify', $data['code']);
        if (is_array($email)) {
            return response()->json($email, 422);
        }
        if (EmailCodes::takenByOther($email, $user->id)) {
            return response()->json(['message' => 'Cette adresse est déjà reliée à un autre compte.'], 422);
        }
        // une vieille adresse jamais confirmée (anciens comptes de test) ne doit pas bloquer
        User::where('email', $email)->where('id', '!=', $user->id)->whereNull('email_verified_at')->update(['email' => null]);
        $user->forceFill(['email' => $email, 'email_verified_at' => now()])->save();

        return response()->json(['ok' => true, 'email' => $email]);
    }

    /** Enlever son email (il faut son mot de passe). */
    public function remove(Request $request): JsonResponse
    {
        $data = $request->validate(['password' => ['required', 'string', 'max:100']], ['password.required' => 'Entre ton mot de passe']);
        $user = $request->user();
        if (! Hash::check($data['password'], $user->password)) {
            return response()->json(['message' => 'Mot de passe incorrect.'], 422);
        }
        $user->forceFill(['email' => null, 'email_verified_at' => null])->save();
        DB::table('email_codes')->where('user_id', $user->id)->delete();

        return response()->json(['ok' => true]);
    }

    /** Mot de passe oublié : un code est envoyé à l'email confirmé du compte (pseudo ou email). */
    public function forgot(Request $request): JsonResponse
    {
        $data = $request->validate(['login' => ['required', 'string', 'max:120']], ['login.required' => 'Entre ton pseudo ou ton email']);
        $byEmail = str_contains($data['login'], '@');
        $user = $this->findUser($data['login']);
        if (! $user) {
            // par email, on ne dit pas si l'adresse existe
            return $byEmail
                ? response()->json(['ok' => true, 'sent_to' => null])
                : response()->json(['message' => 'Aucun compte avec ce pseudo.'], 404);
        }
        if (! $user->email || ! $user->email_verified_at) {
            return response()->json(['message' => 'Ce compte n’a pas d’email confirmé : demande de l’aide à un admin.'], 422);
        }
        if ($wait = EmailCodes::wait($user, 'reset')) {
            return response()->json(['message' => 'Un code vient déjà de partir : attends '.$wait.' s avant d’en redemander un.'], 429);
        }
        if ($error = EmailCodes::send($user, 'reset', $user->email)) {
            return response()->json(['message' => $error], 503);
        }

        return response()->json(['ok' => true, 'sent_to' => EmailCodes::mask($user->email)]);
    }

    /** Mot de passe oublié : le code reçu + le nouveau mot de passe. Les appareils connectés sont déconnectés. */
    public function reset(Request $request): JsonResponse
    {
        $data = $request->validate([
            'login' => ['required', 'string', 'max:120'],
            'code' => ['required', 'string', 'max:12'],
            'password' => Passwords::rules(),
        ], [
            'code.required' => 'Entre le code reçu par email',
            'password.required' => 'Entre un nouveau mot de passe',
            'password.min' => 'Nouveau mot de passe : 6 caractères minimum',
        ]);
        if (Passwords::easy($data['password'], $data['login'])) {
            return response()->json(['message' => 'Ton mot de passe ne peut pas être ton pseudo.'], 422);
        }
        $user = $this->findUser($data['login']);
        $email = $user ? EmailCodes::check($user, 'reset', $data['code']) : ['message' => 'Ce code n’est plus valable : demande un nouveau code.'];
        if (is_array($email)) {
            return response()->json($email, 422);
        }
        $user->password = $data['password'];
        $user->save();
        $user->tokens()->delete();

        return response()->json(['ok' => true, 'pseudo' => $user->pseudo]);
    }

    private function findUser(string $login): ?User
    {
        $login = trim($login);
        if (str_contains($login, '@')) {
            return User::where('email', EmailCodes::normalize($login))->whereNotNull('email_verified_at')->whereNull('trashed_at')->first();
        }

        return User::where('pseudo', $login)->whereNull('trashed_at')->first() ?? User::whereRaw('LOWER(pseudo) = ?', [mb_strtolower($login)])->whereNull('trashed_at')->first();
    }
}
