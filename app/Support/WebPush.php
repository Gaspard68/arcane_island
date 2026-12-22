<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/**
 * 2.221 : vraies notifications sur le téléphone ou l'ordinateur (écran verrouillé compris), même quand le jeu est fermé.
 * Norme « Web Push » : on envoie un message VIDE (donc rien à chiffrer) signé avec notre clé VAPID ;
 * le service worker du jeu (public/sw.js) demande alors au serveur la notification à afficher (/api/push/derniere).
 * La paire de clés VAPID est créée une seule fois, puis gardée dans la base (table app_keys).
 */
class WebPush
{
    /** Erreurs du dernier envoi (code HTTP du service de notifications, ou « réseau »), pour l'admin. */
    public static array $errors = [];

    /** Clé publique (format attendu par le navigateur : base64url du point non compressé, 65 octets). */
    public static function publicKey(): string
    {
        return self::keys()['public'];
    }

    /** L'adresse est bien celle d'un service de notifications (Google, Mozilla, Apple, Microsoft) : le serveur n'appelle jamais une autre adresse donnée par un joueur. */
    public static function trusted(string $endpoint): bool
    {
        $p = parse_url($endpoint);

        return ($p['scheme'] ?? '') === 'https' && ! isset($p['port']) && ! isset($p['user'])
            && preg_match('/^([a-z0-9-]+\.)*(googleapis\.com|google\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/D', strtolower($p['host'] ?? '')) === 1;
    }

    /** Envoie un signal à tous les appareils abonnés du joueur. Retourne le nombre d'envois réussis. */
    public static function send(User $u): int
    {
        $ok = 0;
        self::$errors = [];
        foreach (DB::table('push_subscriptions')->where('user_id', $u->id)->get() as $s) {
            if (! self::trusted($s->endpoint)) {
                DB::table('push_subscriptions')->where('id', $s->id)->delete();

                continue;
            }
            try {
                $r = Http::timeout(5)->withoutRedirecting()->withHeaders([
                    'TTL' => '86400', 'Urgency' => 'high',
                    'Authorization' => 'vapid t='.self::jwt($s->endpoint).', k='.self::publicKey(),
                ])->withBody('', 'application/octet-stream')->post($s->endpoint);
                if (! $r->successful()) {
                    self::$errors[] = $r->status();
                }
                if (in_array($r->status(), [404, 410], true)) {
                    DB::table('push_subscriptions')->where('id', $s->id)->delete(); // l'appareil s'est désabonné
                } elseif ($r->successful()) {
                    $ok++;
                }
            } catch (\Throwable $e) {
                self::$errors[] = 'réseau';
                report($e);
            }
        }

        return $ok;
    }

    /** Jeton VAPID (JWT signé ES256) pour le service de notifications de cet appareil. */
    public static function jwt(string $endpoint): string
    {
        $p = parse_url($endpoint);
        $b = fn (string $s) => rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
        $head = $b(json_encode(['typ' => 'JWT', 'alg' => 'ES256']));
        $body = $b(json_encode(['aud' => ($p['scheme'] ?? 'https').'://'.($p['host'] ?? ''), 'exp' => time() + 12 * 3600, 'sub' => self::subject()]));
        openssl_sign($head.'.'.$body, $der, openssl_pkey_get_private(self::keys()['private']), OPENSSL_ALGO_SHA256);

        return $head.'.'.$body.'.'.$b(self::derToRaw($der));
    }

    /** Contact demandé par Google et Apple : obligatoirement une adresse https (ou mailto). */
    public static function subject(): string
    {
        $url = (string) config('app.url');

        return str_starts_with($url, 'https://') && ! str_contains($url, 'localhost') ? $url : 'https://arcaneisland.tfs.im';
    }

    /** Signature DER (ASN.1) → 64 octets R‖S, comme le veut ES256. */
    public static function derToRaw(string $der): string
    {
        $o = 3;
        $rl = ord($der[$o]);
        $r = substr($der, $o + 1, $rl);
        $o += 1 + $rl + 1;
        $sl = ord($der[$o]);
        $s = substr($der, $o + 1, $sl);
        $fix = fn (string $x) => str_pad(ltrim($x, "\0"), 32, "\0", STR_PAD_LEFT);

        return $fix($r).$fix($s);
    }

    /** @return array{public: string, private: string} */
    private static function keys(): array
    {
        static $cache = null;
        if ($cache) {
            return $cache;
        }
        $row = DB::table('app_keys')->where('name', 'vapid')->first();
        if (! $row) {
            $k = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
            openssl_pkey_export($k, $pem);
            $d = openssl_pkey_get_details($k)['ec'];
            $pub = rtrim(strtr(base64_encode("\x04".str_pad($d['x'], 32, "\0", STR_PAD_LEFT).str_pad($d['y'], 32, "\0", STR_PAD_LEFT)), '+/', '-_'), '=');
            DB::table('app_keys')->insertOrIgnore(['name' => 'vapid', 'value' => json_encode(['public' => $pub, 'private' => $pem]), 'created_at' => now(), 'updated_at' => now()]);
            $row = DB::table('app_keys')->where('name', 'vapid')->first();
        }

        return $cache = json_decode($row->value, true);
    }
}
