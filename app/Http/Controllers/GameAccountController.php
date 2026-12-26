<?php

namespace App\Http\Controllers;

use App\Models\GameSave;
use App\Models\User;
use App\Providers\AppServiceProvider;
use App\Support\AccountTrash;
use App\Support\Devices;
use App\Support\EmailCodes;
use App\Support\Passwords;
use App\Support\Pseudos;
use App\Support\SaveGuard;
use App\Support\Snapshots;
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
            'password' => Passwords::rules($request->boolean('legacy') ? 4 : Passwords::MIN), // un ancien compte de l'appareil passe en ligne avec son mot de passe
            'save' => ['nullable', 'array'],
            'saved_at' => ['nullable', 'integer', 'min:0'],
            'email' => ['nullable', 'string', ...EmailController::RULES], // facultatif : pour retrouver son mot de passe
        ], [
            'pseudo.regex' => 'Pseudo : 3 à 16 lettres ou chiffres',
            'pseudo.unique' => 'Ce pseudo est déjà pris',
            'password.min' => 'Mot de passe : 6 caractères minimum',
        ] + EmailController::MESSAGES);
        if (Pseudos::closed($data['pseudo'])) {
            return response()->json(['message' => 'Ce pseudo est réservé.', 'errors' => ['pseudo' => ['Ce pseudo est réservé.']]], 422);
        }
        if (User::whereRaw('LOWER(pseudo) = ?', [mb_strtolower($data['pseudo'])])->exists()) { // pas deux pseudos qui ne diffèrent que par les majuscules
            return response()->json(['message' => 'Ce pseudo est déjà pris', 'errors' => ['pseudo' => ['Ce pseudo est déjà pris']]], 422);
        }
        if (Passwords::easy($data['password'], $data['pseudo']) && ! $request->boolean('legacy')) {
            return response()->json(['message' => 'Ton mot de passe ne peut pas être ton pseudo.'], 422);
        }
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
            $user->gameSave()->create(['data' => $this->rawSave($request), 'saved_at' => $data['saved_at'] ?? 0]);
            SaveGuard::look($user, null, $data['save']);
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

        if (! $user && ($moved = AdminPlusController::renamedMessage($data['pseudo'], $data['password']))) {
            return response()->json($moved, 403); // 2.222 : pseudo changé par un admin
        }
        if ($user && ($no = AccountTrash::refuse($user, Hash::check($data['password'], $user->password)))) {
            return response()->json($no, 403); // liste 9 : compte dans la corbeille
        }
        if (! $user && ($gone = AdminPlusController::deletedMessage($data['pseudo']))) {
            return response()->json(['message' => $gone, 'deleted' => true], 403); // 2.216 : compte supprimé par un admin
        }
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            return response()->json(['message' => 'Pseudo ou mot de passe incorrect', 'known' => (bool) $user], 422);
        }
        if ($user->isBanned()) {
            return response()->json(['message' => self::banMessage($user), 'banned' => true], 403);
        }
        if ($codes = SecretCodeController::ask($user, $request)) {
            return $codes; // liste 10 : les deux codes secrets d'un admin, l'un après l'autre
        }
        if ($notice = self::takeNotice($user)) {
            return response()->json(['message' => $notice, 'notice' => true], 403);
        }

        return $this->session($user, weak: Passwords::weak($data['password'], $user->pseudo));
    }

    /** 2.75 : date de la dernière sauvegarde du serveur (un onglet qui revient vérifie qu'il n'est pas en retard) */
    public function stamp(Request $request): JsonResponse
    {
        return response()->json(['saved_at' => (int) ($request->user()->gameSave()->value('saved_at') ?? 0)]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();
        // 2.204 : connexion automatique (jeu rouvert) : le message d'un admin la bloque aussi une fois
        if (! $user->playedByAdmin() && ($notice = self::takeNotice($user))) {
            return response()->json(['message' => $notice, 'notice' => true], 403);
        }
        Devices::remember($user, $request->userAgent());
        $save = $user->gameSave()->first();

        return response()->json([
            'pseudo' => $user->pseudo,
            'admin' => $user->isAdmin(),
            'owner' => $user->isOwner(),
            'root' => $user->isRoot(),
            'save' => $this->decode($save),
            'saved_at' => $save?->saved_at ?? 0,
            'view_only' => $user->viewOnly(),
        ] + self::emailInfo($user));
    }

    /** L'email confirmé du compte, et celui qui attend son code. */
    public static function emailInfo(User $user): array
    {
        $pending = DB::table('email_codes')->where('user_id', $user->id)->where('purpose', 'verify')->where('expires_at', '>', now())->value('email');

        return ['email' => $user->email_verified_at ? $user->email : null, 'email_pending' => $pending];
    }

    /** 2.204 : le message d'un admin bloque UNE tentative de connexion, puis s'efface. */
    public static function takeNotice(User $user): ?string
    {
        $msg = $user->login_notice;
        if (! $msg) {
            return null;
        }
        $user->forceFill(['login_notice' => null, 'login_notice_by' => null])->save();

        return $msg;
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
            'force' => ['nullable', 'boolean'],
        ]);
        $raw = $this->rawSave($request);

        $user = $request->user();
        $current = $user->gameSave()->first(); // toujours relire en base
        // 2.75 : une date dans le futur (horloge de l'appareil en avance) bloquerait les autres appareils : on la ramène à maintenant
        $nowMs = (int) floor(microtime(true) * 1000);
        $data['saved_at'] = min((int) $data['saved_at'], $nowMs + 60_000);
        // 2.75 : partie réinitialisée par un admin : seul un jeu qui a repris CETTE remise à zéro peut la remplacer (même « forcé »)
        if ($current) {
            $cur = json_decode((string) $current->data, true);
            $mark = is_array($cur) ? ($cur['_reset'] ?? $cur['_restore'] ?? null) : null; // 2.214 : aussi une partie remise à une sauvegarde d'avant
            if ($mark !== null && (string) ($data['save']['_resetId'] ?? '') !== (string) $mark) {
                return response()->json(['message' => 'Ta partie a été réinitialisée par un admin', 'save' => $this->decode($current), 'saved_at' => $current->saved_at], 409);
            }
        }
        // une partie d'avant le dernier paiement (autre onglet, autre appareil, vieille copie) rendrait ce qui a été vendu ou donné : jamais acceptée, même « forcée »
        $led = (int) ($data['save']['_led'] ?? 0);
        if ($current && (int) $current->led !== $led) {
            return $this->tooOld($current);
        }

        // Une sauvegarde plus récente existe déjà (envoyée depuis un autre appareil) : on la renvoie.
        if ($current && $current->saved_at > $data['saved_at'] && empty($data['force'])) {
            return $this->tooOld($current);
        }

        if (! $current) {
            $user->gameSave()->create(['data' => $raw, 'saved_at' => $data['saved_at']]);
        } elseif (! $user->gameSave()->where('led', $led)->update(['data' => $raw, 'saved_at' => $data['saved_at']]) && (int) $user->gameSave()->value('led') !== $led) {
            return $this->tooOld($user->gameSave()->first()); // un paiement est passé pendant l'envoi (MySQL compte 0 aussi quand rien n'a changé)
        }
        // 2.214 : une copie par heure (sauvegardes d'avant) ; 2.255 : on note quand c'est un roi qui joue sur le compte
        Snapshots::maybe($user, $raw, (int) $data['saved_at'], $user->playedByAdmin() ? 'pendant la visite de '.substr((string) $user->currentAccessToken()->name, 6) : null);
        SaveGuard::look($user, $current, $data['save']);
        // 2.150 : un joueur caché du classement y revient quand il réinitialise lui-même sa partie
        if ($user->board_hidden_at && (int) ($data['save']['_resetSelf'] ?? 0) > (int) $user->board_hidden_at) {
            $user->forceFill(['board_hidden_at' => null])->save();
            Cache::forget('leaderboard.v1');
        }

        return response()->json(['ok' => true, 'saved_at' => $data['saved_at']]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();
        WeatherController::clearFor($request->user()); // la météo choisie par cet admin s'arrête

        return response()->json(['ok' => true]);
    }

    public function session(User $user, int $status = 200, bool $weak = false): JsonResponse
    {
        Cache::put(AppServiceProvider::knownPlace($user->pseudo, (string) request()->ip()), true, now()->addDays(90)); // ici, personne ne peut lui bloquer la connexion
        $save = $user->gameSave()->first();

        return response()->json([
            'token' => $user->createToken(Devices::name(request()->userAgent()))->plainTextToken,
            'pseudo' => $user->pseudo,
            'admin' => $user->isAdmin(),
            'owner' => $user->isOwner(),
            'root' => $user->isRoot(),
            'save' => $this->decode($save),
            'saved_at' => $save?->saved_at ?? 0,
            'weak' => $weak, // son mot de passe est trop court ou trop facile : le jeu lui conseille d'en changer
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
     * Relit une sauvegarde en gardant les objets vides « {} » comme objets, avec le numéro du dernier paiement (App\Support\Wallet).
     */
    private function decode(?GameSave $save): mixed
    {
        $s = $save ? json_decode((string) $save->data) : null;
        if (is_object($s) && ($save->led > 0 || isset($s->_led))) {
            $s->_led = (int) $save->led;
        }

        return $s;
    }

    private function tooOld(GameSave $current): JsonResponse
    {
        return response()->json([
            'message' => 'Une sauvegarde plus récente existe',
            'save' => $this->decode($current),
            'saved_at' => $current->saved_at,
        ], 409);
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
        if (Pseudos::fixed($user)) {
            return response()->json(['message' => 'Ce compte est admin d’office : son pseudo ne peut pas changer.'], 422);
        }
        if (Pseudos::reserved($new)) {
            return response()->json(['message' => 'Ce pseudo est réservé.'], 422);
        }
        // pas deux pseudos qui ne diffèrent que par les majuscules (sauf le sien, pour changer juste la casse)
        $taken = User::whereRaw('LOWER(pseudo) = ?', [mb_strtolower($new)])->where('id', '!=', $user->id)->exists();
        if ($taken) {
            return response()->json(['message' => 'Ce pseudo est déjà pris'], 422);
        }
        $old = $user->pseudo;
        $user->dropAdminTokens();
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
            'password' => Passwords::rules(),
        ], [
            'current.required' => 'Entre ton mot de passe actuel',
            'password.required' => 'Entre un nouveau mot de passe',
            'password.min' => 'Nouveau mot de passe : 6 caractères minimum',
        ]);
        $user = $request->user();
        if (! Hash::check($data['current'], $user->password)) {
            return response()->json(['message' => 'Mot de passe actuel incorrect.'], 422);
        }
        if (Passwords::easy($data['password'], $user->pseudo)) {
            return response()->json(['message' => 'Ton mot de passe ne peut pas être ton pseudo.'], 422);
        }
        $user->password = $data['password'];
        $user->save();
        // les autres appareils devront se reconnecter avec le nouveau mot de passe ; celui-ci reste connecté
        $user->tokens()->where('id', '!=', $user->currentAccessToken()->id)->delete();

        return response()->json(['ok' => true]);
    }

    /** Supprimer son compte (et sa partie), après avoir confirmé son mot de passe : il attend 7 jours dans la corbeille, au cas où le joueur change d'avis. */
    public function destroy(Request $request): JsonResponse
    {
        $data = $request->validate(['password' => ['required', 'string']]);
        $user = $request->user();
        if (! Hash::check($data['password'], $user->password)) {
            return response()->json(['message' => 'Mot de passe incorrect.'], 422);
        }
        if ($user->isRoot()) {
            return response()->json(['message' => 'Le compte du propriétaire du jeu ne peut pas être supprimé.'], 422);
        }
        AccountTrash::put($user);

        return response()->json(['ok' => true, 'days' => AccountTrash::DAYS]);
    }
}
