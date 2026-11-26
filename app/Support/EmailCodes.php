<?php

namespace App\Support;

use App\Mail\GameCode;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Codes à 6 chiffres envoyés par email : « verify » (confirmer son adresse) et « reset » (mot de passe oublié).
 * Le code n'est jamais gardé en clair ; il marche 15 minutes et 5 essais.
 */
class EmailCodes
{
    public const MINUTES = 15;

    public const MAX_TRIES = 5;

    public static function normalize(string $email): string
    {
        return mb_strtolower(trim($email));
    }

    /** « gaspard@exemple.fr » → « ga•••@ex•••.fr » (pour dire où le code est parti sans tout montrer) */
    public static function mask(string $email): string
    {
        [$local, $domain] = array_pad(explode('@', $email, 2), 2, '');
        $dot = strpos($domain, '.');
        $name = $dot === false ? $domain : substr($domain, 0, $dot);
        $tld = $dot === false ? '' : substr($domain, $dot);

        return mb_substr($local, 0, 2).'•••@'.mb_substr($name, 0, 2).'•••'.$tld;
    }

    /** Un autre compte a-t-il déjà confirmé cette adresse ? */
    public static function takenByOther(string $email, ?int $userId): bool
    {
        return User::where('email', $email)->whereNotNull('email_verified_at')
            ->when($userId, fn ($q) => $q->where('id', '!=', $userId))->exists();
    }

    /** Secondes à attendre avant de pouvoir redemander un code (0 = tout de suite). */
    public static function wait(User $user, string $purpose): int
    {
        $last = DB::table('email_codes')->where('user_id', $user->id)->where('purpose', $purpose)->value('created_at');

        return $last ? max(0, 60 - (int) now()->diffInSeconds($last, true)) : 0;
    }

    /** Crée un code et l'envoie. Renvoie null si l'email est parti, sinon le message d'erreur. */
    public static function send(User $user, string $purpose, string $email): ?string
    {
        $code = str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);
        DB::table('email_codes')->updateOrInsert(['user_id' => $user->id, 'purpose' => $purpose], [
            'email' => $email, 'code_hash' => self::hash($code), 'attempts' => 0,
            'expires_at' => now()->addMinutes(self::MINUTES), 'created_at' => now(), 'updated_at' => now(),
        ]);
        try {
            Mail::to($email)->send(new GameCode($user->pseudo, $code, $purpose, $email));
        } catch (Throwable $e) {
            Log::warning('Email non envoyé : '.$e->getMessage());
            DB::table('email_codes')->where('user_id', $user->id)->where('purpose', $purpose)->delete();

            return 'L’email n’a pas pu partir. Réessaie dans quelques minutes.';
        }

        return null;
    }

    /**
     * Vérifie un code. Renvoie l'adresse email du code si c'est bon (et l'efface),
     * sinon un tableau ['message' => …] à montrer au joueur.
     */
    public static function check(User $user, string $purpose, string $code): string|array
    {
        $row = DB::table('email_codes')->where('user_id', $user->id)->where('purpose', $purpose)->first();
        if (! $row || now()->greaterThan($row->expires_at)) {
            return ['message' => 'Ce code n’est plus valable : demande un nouveau code.'];
        }
        if (! hash_equals($row->code_hash, self::hash(trim($code)))) {
            $left = self::MAX_TRIES - $row->attempts - 1;
            if ($left <= 0) {
                DB::table('email_codes')->where('id', $row->id)->delete();

                return ['message' => 'Trop d’essais : demande un nouveau code.'];
            }
            DB::table('email_codes')->where('id', $row->id)->increment('attempts');

            return ['message' => 'Code incorrect. Il te reste '.$left.' essai'.($left > 1 ? 's' : '').'.'];
        }
        DB::table('email_codes')->where('id', $row->id)->delete();

        return $row->email;
    }

    private static function hash(string $code): string
    {
        return hash_hmac('sha256', $code, (string) config('app.key'));
    }
}
