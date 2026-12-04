<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\EmailCodes;
use App\Support\SaveGuard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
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
            'email' => ['nullable', 'string', ...EmailController::RULES], // facultatif : pour retrouver son mot de passe
        ], [
            'pseudo.regex' => 'Pseudo : 3 à 16 lettres ou chiffres',
            'pseudo.unique' => 'Ce pseudo est déjà pris',
            'password.min' => 'Mot de passe : 4 caractères minimum',
        ] + EmailController::MESSAGES);
        $email = isset($data['email']) ? EmailCodes::normalize($data['email']) : null;
        if ($email && EmailCodes::takenByOther($email, null)) {
            return response()->json(['message' => 'Cet email est déjà relié à un autre compte.', 'errors' => ['email' => ['Cet email est déjà relié à un autre compte.']]], 422);
        }

        $user = User::create([
            'pseudo' => $data['pseudo'],
            'name' => $data['pseudo'],
            'password' => $data['password'],
        ]);

        if (! empty($data['save'])) {
            // partie apportée à l'inscription (invité, ancien compte de l'appareil) : vérifiée comme une sauvegarde
            $save = json_decode($this->rawSave($request));
            [$guard] = SaveGuard::check((int) $user->id, null, $save);
            $user->gameSave()->make()->forceFill([
                'data' => json_encode($save, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION), 'saved_at' => $data['saved_at'] ?? 0, 'guard' => $guard,
            ])->save();
        }
        // l'email est relié quand le joueur tape le code reçu (onglet Compte)
        $mailError = $email ? EmailCodes::send($user, 'verify', $email) : null;
        $res = $this->session($user, 201);
        if ($mailError) {
            $res->setData($res->getData(true) + ['email_error' => $mailError]);
        }

        return $res;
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
        if ($user->isBanned()) {
            return response()->json(['message' => self::banMessage($user), 'banned' => true], 403);
        }

        return $this->session($user);
    }

    /** 2.75 : date de la dernière sauvegarde du serveur (un onglet qui revient vérifie qu'il n'est pas en retard) */
    public function stamp(Request $request): JsonResponse
    {
        return response()->json(['saved_at' => (int) ($request->user()->gameSave()->value('saved_at') ?? 0)]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();
        $save = $user->gameSave()->first();

        return response()->json([
            'pseudo' => $user->pseudo,
            'admin' => $user->isAdmin(),
            'owner' => $user->isOwner(),
            'root' => $user->isRoot(),
            'save' => $this->decode($save?->data),
            'saved_at' => $save?->saved_at ?? 0,
        ] + self::emailInfo($user));
    }

    /** L'email confirmé du compte, et celui qui attend son code. */
    public static function emailInfo(User $user): array
    {
        $pending = DB::table('email_codes')->where('user_id', $user->id)->where('purpose', 'verify')->where('expires_at', '>', now())->value('email');

        return ['email' => $user->email_verified_at ? $user->email : null, 'email_pending' => $pending];
    }

    /** Message affiché à un joueur banni qui essaie de se connecter. */
    public static function banMessage(User $user): string
    {
        $until = $user->banned_until->year >= 9000 ? 'définitivement' : 'jusqu’au '.$user->banned_until->timezone('Europe/Paris')->format($user->banned_until->diffInSeconds(now(), true) < 3600 ? 'd/m/Y à H:i:s' : 'd/m/Y à H:i');

        return 'Ton compte est banni '.$until.($user->ban_reason ? ' (raison : '.$user->ban_reason.')' : '').'.';
    }

    public function save(Request $request): JsonResponse
    {
        $data = $request->validate([
            'save' => ['required', 'array'],
            'saved_at' => ['required', 'integer', 'min:0'],
            'force' => ['nullable', 'boolean'], // ignoré : voir plus bas
        ]);
        $raw = $this->rawSave($request);

        $user = $request->user();
        // 2.75 : une date dans le futur (horloge de l'appareil en avance) bloquerait les autres appareils : on la ramène à maintenant
        $nowMs = (int) floor(microtime(true) * 1000);
        $data['saved_at'] = min((int) $data['saved_at'], $nowMs + 60_000);

        return DB::transaction(function () use ($user, $data, $raw) {
            $current = $user->gameSave()->lockForUpdate()->first(); // toujours relire en base, et une seule sauvegarde à la fois
            // 2.75 : partie réinitialisée par un admin : seul un jeu qui a repris CETTE remise à zéro peut la remplacer
            if ($current) {
                $cur = json_decode((string) $current->data, true);
                if (is_array($cur) && isset($cur['_reset']) && (string) ($data['save']['_resetId'] ?? '') !== (string) $cur['_reset']) {
                    return response()->json(['message' => 'Ta partie a été réinitialisée par un admin', 'save' => $this->decode($current->data), 'saved_at' => $current->saved_at], 409);
                }
            }

            // Une sauvegarde plus récente existe déjà (envoyée depuis un autre appareil) : on la renvoie.
            // Sécurité : « force » ne permet plus de remettre une vieille partie par-dessus la plus récente
            // (sinon : mettre un objet en vente, puis recharger la partie d'avant pour le récupérer en double).
            if ($current && $current->saved_at > $data['saved_at']) {
                return response()->json([
                    'message' => 'Une sauvegarde plus récente existe',
                    'save' => $this->decode($current->data),
                    'saved_at' => $current->saved_at,
                ], 409);
            }

            // le serveur ne croit plus le jeu sur parole pour l'argent, la force et le niveau
            $save = json_decode($raw);
            [$guard, $flags] = SaveGuard::check((int) $user->id, $current, $save);
            if ($flags) {
                $raw = json_encode($save, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
            }
            $row = $current ?? $user->gameSave()->make();
            $row->forceFill(['data' => $raw, 'saved_at' => $data['saved_at'], 'guard' => $guard])->save();
            // 2.150 : un joueur caché du classement y revient quand il réinitialise lui-même sa partie
            if ($user->board_hidden_at && (int) ($data['save']['_resetSelf'] ?? 0) > (int) $user->board_hidden_at) {
                $user->forceFill(['board_hidden_at' => null])->save();
                Cache::forget('leaderboard.v1');
            }
            if ($flags) {
                // le jeu recharge la partie corrigée (sinon il renverrait sans fin les valeurs refusées)
                return response()->json([
                    'message' => 'Ta partie a été corrigée par le serveur : un gain était impossible.',
                    'corrected' => array_column($flags, 'field'),
                    'save' => $this->decode($raw),
                    'saved_at' => $data['saved_at'],
                ], 409);
            }

            return response()->json(['ok' => true, 'saved_at' => $data['saved_at']]);
        });
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();
        WeatherController::clearFor($request->user()); // la météo choisie par cet admin s'arrête

        return response()->json(['ok' => true]);
    }

    private function session(User $user, int $status = 200): JsonResponse
    {
        $save = $user->gameSave()->first();

        return response()->json([
            'token' => $user->createToken('jeu')->plainTextToken,
            'pseudo' => $user->pseudo,
            'admin' => $user->isAdmin(),
            'owner' => $user->isOwner(),
            'root' => $user->isRoot(),
            'save' => $this->decode($save?->data),
            'saved_at' => $save?->saved_at ?? 0,
        ] + self::emailInfo($user), $status);
    }

    /**
     * La sauvegarde telle que le jeu l'a envoyée, en JSON brut.
     * On ne passe pas par les tableaux PHP : un objet vide « {} » (par exemple les tenues
     * d'un nouveau joueur) deviendrait une liste « [] », et le jeu perdrait ensuite ce qu'il y ajoute.
     */
    private function rawSave(Request $request): string
    {
        $body = json_decode($request->getContent());
        $raw = json_encode($body->save ?? null, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
        abort_if($raw === false || $raw === 'null', 422, 'Sauvegarde invalide');
        abort_if(strlen($raw) > self::MAX_SAVE_BYTES, 413, 'Sauvegarde trop volumineuse');

        return $raw;
    }

    /**
     * Relit une sauvegarde en gardant les objets vides « {} » comme objets.
     */
    private function decode(?string $raw): mixed
    {
        return $raw === null ? null : json_decode($raw);
    }

    /** Changer son pseudo (il faut son mot de passe). Les amis, la partie et tout le reste suivent : ils sont liés au compte, pas au pseudo. */
    public function changePseudo(Request $request): JsonResponse
    {
        $data = $request->validate([
            'pseudo' => ['required', 'string', 'regex:'.self::PSEUDO],
            'password' => ['required', 'string', 'max:100'],
        ], [
            'pseudo.required' => 'Entre ton nouveau pseudo',
            'pseudo.regex' => 'Pseudo : 3 à 16 lettres ou chiffres',
            'password.required' => 'Entre ton mot de passe',
        ]);
        $user = $request->user();
        if (! Hash::check($data['password'], $user->password)) {
            return response()->json(['message' => 'Mot de passe incorrect.'], 422);
        }
        $new = $data['pseudo'];
        if ($new === $user->pseudo) {
            return response()->json(['message' => 'C’est déjà ton pseudo.'], 422);
        }
        // les admins d'office (Gaspard…) perdraient leurs droits : leur pseudo ne change pas, et personne ne peut le prendre
        $reserved = array_map('mb_strtolower', config('services.game.admins', []));
        if (in_array($user->pseudo, config('services.game.admins', []), true)) {
            return response()->json(['message' => 'Ce compte est admin d’office : son pseudo ne peut pas changer.'], 422);
        }
        if (in_array(mb_strtolower($new), $reserved, true)) {
            return response()->json(['message' => 'Ce pseudo est réservé.'], 422);
        }
        // pas deux pseudos qui ne diffèrent que par les majuscules (sauf le sien, pour changer juste la casse)
        $taken = User::whereRaw('LOWER(pseudo) = ?', [mb_strtolower($new)])->where('id', '!=', $user->id)->exists();
        if ($taken) {
            return response()->json(['message' => 'Ce pseudo est déjà pris'], 422);
        }
        $old = $user->pseudo;
        $user->pseudo = $new;
        $user->name = $new;
        $user->save();
        DB::table('mp_presence')->where('user_id', $user->id)->update(['pseudo' => $new]);

        return response()->json(['ok' => true, 'pseudo' => $new, 'old' => $old]);
    }

    /** Changer son mot de passe (il faut l'actuel). */
    public function changePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current' => ['required', 'string', 'max:100'],
            'password' => ['required', 'string', 'min:4', 'max:100'],
        ], [
            'current.required' => 'Entre ton mot de passe actuel',
            'password.required' => 'Entre un nouveau mot de passe',
            'password.min' => 'Nouveau mot de passe : 4 caractères minimum',
        ]);
        $user = $request->user();
        if (! Hash::check($data['current'], $user->password)) {
            return response()->json(['message' => 'Mot de passe actuel incorrect.'], 422);
        }
        $user->password = $data['password'];
        $user->save();
        // les autres appareils devront se reconnecter avec le nouveau mot de passe ; celui-ci reste connecté
        $user->tokens()->where('id', '!=', $user->currentAccessToken()->id)->delete();

        return response()->json(['ok' => true]);
    }

    /** Supprimer définitivement son compte (et sa partie), après avoir confirmé son mot de passe. */
    public function destroy(Request $request): JsonResponse
    {
        $data = $request->validate(['password' => ['required', 'string']]);
        $user = $request->user();
        if (! Hash::check($data['password'], $user->password)) {
            return response()->json(['message' => 'Mot de passe incorrect.'], 422);
        }
        MarketController::closeStandOf($user->id);
        $user->tokens()->delete();
        $user->delete();

        return response()->json(['ok' => true]);
    }
}
