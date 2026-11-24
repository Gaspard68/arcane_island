<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

/**
 * Comptes joueurs d'Arcane Island : inscription, connexion et sauvegarde de partie,
 * pour retrouver sa progression depuis n'importe quel appareil.
 */
class GameAccountController extends Controller
{
    private const PSEUDO = '/^[\pL\pN_-]{3,16}$/u';

    private const MAX_SAVE_BYTES = 2_000_000;

    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'pseudo' => ['required', 'string', 'regex:'.self::PSEUDO, 'unique:users,pseudo'],
            'password' => ['required', 'string', 'min:4', 'max:100'],
            'save' => ['nullable', 'array'],
            'saved_at' => ['nullable', 'integer', 'min:0'],
        ], [
            'pseudo.regex' => 'Pseudo : 3 à 16 lettres ou chiffres',
            'pseudo.unique' => 'Ce pseudo est déjà pris',
            'password.min' => 'Mot de passe : 4 caractères minimum',
        ]);

        $user = User::create([
            'pseudo' => $data['pseudo'],
            'name' => $data['pseudo'],
            'password' => $data['password'],
        ]);

        if (! empty($data['save'])) {
            $this->tooBig($data['save']);
            $user->gameSave()->create(['data' => $data['save'], 'saved_at' => $data['saved_at'] ?? 0]);
        }

        return $this->session($user, 201);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'pseudo' => ['required', 'string', 'max:32'],
            'password' => ['required', 'string', 'max:100'],
        ]);

        $user = User::where('pseudo', $data['pseudo'])->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            return response()->json(['message' => 'Pseudo ou mot de passe incorrect', 'known' => (bool) $user], 422);
        }

        return $this->session($user);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();
        $save = $user->gameSave()->first();

        return response()->json([
            'pseudo' => $user->pseudo,
            'save' => $save?->data,
            'saved_at' => $save?->saved_at ?? 0,
        ]);
    }

    public function save(Request $request): JsonResponse
    {
        $data = $request->validate([
            'save' => ['required', 'array'],
            'saved_at' => ['required', 'integer', 'min:0'],
            'force' => ['nullable', 'boolean'],
        ]);
        $this->tooBig($data['save']);

        $user = $request->user();
        $current = $user->gameSave()->first(); // toujours relire en base

        // Une sauvegarde plus récente existe déjà (envoyée depuis un autre appareil) : on la renvoie.
        if ($current && $current->saved_at > $data['saved_at'] && empty($data['force'])) {
            return response()->json([
                'message' => 'Une sauvegarde plus récente existe',
                'save' => $current->data,
                'saved_at' => $current->saved_at,
            ], 409);
        }

        $user->gameSave()->updateOrCreate([], ['data' => $data['save'], 'saved_at' => $data['saved_at']]);

        return response()->json(['ok' => true, 'saved_at' => $data['saved_at']]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['ok' => true]);
    }

    private function session(User $user, int $status = 200): JsonResponse
    {
        $save = $user->gameSave()->first();

        return response()->json([
            'token' => $user->createToken('jeu')->plainTextToken,
            'pseudo' => $user->pseudo,
            'save' => $save?->data,
            'saved_at' => $save?->saved_at ?? 0,
        ], $status);
    }

    private function tooBig(array $save): void
    {
        abort_if(strlen(json_encode($save)) > self::MAX_SAVE_BYTES, 413, 'Sauvegarde trop volumineuse');
    }
}
