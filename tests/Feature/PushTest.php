<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\WebPush;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** 2.221 : vraies notifications sur le téléphone (Web Push, message vide signé VAPID). */
class PushTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        $this->app['auth']->forgetGuards();

        return $token;
    }

    private function as(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($token);
    }

    /** R‖S (64 octets) → DER, pour vérifier la signature avec openssl. */
    private function rawToDer(string $raw): string
    {
        $int = function (string $x) {
            $x = ltrim($x, "\0");
            if ($x === '' || ord($x[0]) > 0x7F) {
                $x = "\0".$x;
            }

            return "\x02".chr(strlen($x)).$x;
        };
        $seq = $int(substr($raw, 0, 32)).$int(substr($raw, 32));

        return "\x30".chr(strlen($seq)).$seq;
    }

    public function test_cle_jeton_et_signature(): void
    {
        $key = $this->getJson('/api/push/cle')->assertOk()->json('key');
        $this->assertSame(65, strlen(base64_decode(strtr($key, '-_', '+/'))));
        $this->assertSame($key, WebPush::publicKey());

        $jwt = WebPush::jwt('https://fcm.googleapis.com/fcm/send/abc');
        [$h, $b, $sig] = explode('.', $jwt);
        $claims = json_decode(base64_decode(strtr($b, '-_', '+/')), true);
        $this->assertSame('https://fcm.googleapis.com', $claims['aud']);
        $this->assertGreaterThan(time(), $claims['exp']);
        $this->assertStringStartsWith('https://', $claims['sub']);
        config(['app.url' => 'https://exemple.fr']);
        $this->assertSame('https://exemple.fr', WebPush::subject());
        config(['app.url' => 'http://localhost']);
        $this->assertSame('https://arcaneisland.tfs.im', WebPush::subject());
        $raw = base64_decode(strtr($sig, '-_', '+/'));
        $this->assertSame(64, strlen($raw));

        // la signature est bonne : on la vérifie avec la clé publique
        $pt = base64_decode(strtr($key, '-_', '+/'));
        $spki = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200').$pt;
        $pem = "-----BEGIN PUBLIC KEY-----\n".chunk_split(base64_encode($spki), 64, "\n").'-----END PUBLIC KEY-----';
        $this->assertSame(1, openssl_verify($h.'.'.$b, $this->rawToDer($raw), $pem, OPENSSL_ALGO_SHA256));

        // R ou S plus courts que 32 octets (zéros devant)
        $der = "\x30\x08\x02\x02\x00\x05\x02\x02\x01\x02";
        $this->assertSame(str_repeat("\0", 31)."\x05".str_repeat("\0", 30)."\x01\x02", WebPush::derToRaw($der));
    }

    public function test_abonnement_et_envoi(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $bid = (int) User::where('pseudo', 'Bob')->value('id');

        $this->postJson('/api/push/abonner', ['endpoint' => 'https://fcm.googleapis.com/fcm/send/x'])->assertStatus(401);
        $this->as($bob)->postJson('/api/push/abonner', ['endpoint' => 'http://pas-https.example/x'])->assertStatus(422);
        foreach (['https://fcm.googleapis.com/fcm/send/ok', 'https://updates.push.services.mozilla.com/wpush/v2/parti', 'https://web.push.apple.com/erreur', 'https://web.push.apple.com/coupe'] as $e) {
            $this->as($bob)->postJson('/api/push/abonner', ['endpoint' => $e])->assertOk();
        }
        $this->as($bob)->postJson('/api/push/abonner', ['endpoint' => 'https://fcm.googleapis.com/fcm/send/ok'])->assertOk(); // déjà abonné
        $this->assertSame(4, DB::table('push_subscriptions')->where('user_id', $bid)->count());

        Http::fake(function (HttpRequest $r) {
            if (str_contains($r->url(), 'coupe')) {
                throw new ConnectionException('pas de réseau');
            }

            return Http::response('', str_contains($r->url(), 'parti') ? 410 : (str_contains($r->url(), 'erreur') ? 500 : 201));
        });

        $this->as($g)->postJson('/api/admin/user/Bob/notification', ['text' => 'Viens jouer !', 'title' => 'Événement', 'emoji' => '🎉'])
            ->assertStatus(201)->assertJsonPath('pushed', 1)->assertJsonPath('push_errors', [410, 500, 'réseau']);
        Http::assertSent(fn (HttpRequest $r) => str_contains($r->url(), '/fcm/send/ok') && str_starts_with($r->header('Authorization')[0], 'vapid t=') && $r->header('TTL')[0] === '86400' && $r->body() === '');
        $this->assertSame(3, DB::table('push_subscriptions')->where('user_id', $bid)->count()); // l'appareil parti est oublié

        // le service worker demande quoi afficher
        $this->postJson('/api/push/derniere', ['endpoint' => 'https://fcm.googleapis.com/fcm/send/ok'])->assertOk()
            ->assertJsonPath('notification.title', '🎉 Événement')->assertJsonPath('notification.body', 'Viens jouer !');
        $this->postJson('/api/push/derniere', ['endpoint' => 'https://inconnu.example/x'])->assertOk()->assertJsonPath('notification', null);
        $this->postJson('/api/push/derniere', [])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/user/Bob/notification', ['text' => 'Sans titre'])->assertStatus(201);
        $this->flushHeaders()->postJson('/api/push/derniere', ['endpoint' => 'https://fcm.googleapis.com/fcm/send/ok'])->assertJsonPath('notification.title', 'Arcane Island');

        $this->as($bob)->postJson('/api/push/desabonner', ['endpoint' => 'https://fcm.googleapis.com/fcm/send/ok'])->assertOk();
        $this->assertSame(2, DB::table('push_subscriptions')->where('user_id', $bid)->count());
        $this->as($bob)->postJson('/api/push/desabonner', [])->assertStatus(422);
        $this->as($g)->getJson('/api/admin/user/Bob')->assertOk()->assertJsonPath('user.push_devices', 2);
    }
}
