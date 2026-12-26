<?php

namespace Tests\Feature;

use App\Events\MpPush;
use App\Support\Realtime;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class RealtimeTest extends TestCase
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

    private function useReverb(): void
    {
        config([
            'broadcasting.default' => 'reverb',
            'broadcasting.connections.reverb.key' => 'cle-test',
            'broadcasting.connections.reverb.secret' => 'secret-test',
            'broadcasting.connections.reverb.app_id' => '1',
            'broadcasting.connections.reverb.options.host' => '127.0.0.1',
            'broadcasting.connections.reverb.options.port' => 1, // aucun serveur : les envois échouent sans casser le jeu
            'broadcasting.connections.reverb.options.scheme' => 'http',
            'services.realtime' => ['host' => 'jeu.exemple.fr', 'port' => 443, 'scheme' => 'https'],
        ]);
        app('Illuminate\Broadcasting\BroadcastManager')->purge('reverb');
        require base_path('routes/channels.php'); // les canaux s'enregistrent sur le diffuseur actif
    }

    public function test_configuration_websocket_donnee_au_jeu(): void
    {
        $this->getJson('/api/realtime')->assertOk()->assertJsonPath('enabled', false);
        $this->useReverb();
        $this->getJson('/api/realtime')->assertJsonPath('enabled', true)->assertJsonPath('key', 'cle-test')
            ->assertJsonPath('host', 'jeu.exemple.fr')->assertJsonPath('port', 443)->assertJsonPath('scheme', 'https');
    }

    public function test_canaux_reserves_aux_joueurs_de_la_session(): void
    {
        $this->useReverb();
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $sa = $this->as($a)->postJson('/api/mp/hello')->json('session.id');
        $sb = $this->as($b)->postJson('/api/mp/hello')->json('session.id');
        $aliceId = DB::table('users')->where('pseudo', 'Alice')->value('id');
        $auth = fn ($token, $channel) => $this->as($token)->postJson('/api/broadcasting/auth', ['socket_id' => '123.456', 'channel_name' => $channel]);

        $auth($a, "private-session.$sa")->assertOk()->assertJsonStructure(['auth']);
        $auth($b, "private-session.$sa")->assertForbidden();
        $auth($a, "private-player.$aliceId")->assertOk();
        $auth($b, "private-player.$aliceId")->assertForbidden();
        $auth($a, "presence-mp.$sa.plaines")->assertOk()->assertJsonPath('channel_data', json_encode(['user_id' => (string) $aliceId, 'user_info' => ['id' => $aliceId, 'pseudo' => 'Alice']]));
        $auth($a, "presence-mp.$sa.base@$aliceId")->assertOk();
        DB::table('users')->where('id', $aliceId)->update(['is_admin' => true]); // un admin est signalé aux autres : lui seul peut être invisible
        $auth($a, "presence-mp.$sa.plaines")->assertOk()->assertJsonPath('channel_data', json_encode(['user_id' => (string) $aliceId, 'user_info' => ['id' => $aliceId, 'pseudo' => 'Alice', 'a' => 1]]));
        DB::table('users')->where('id', $aliceId)->update(['is_admin' => false]);
        $auth($b, "presence-mp.$sa.plaines")->assertForbidden();
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/broadcasting/auth', ['socket_id' => '1.1', 'channel_name' => "private-session.$sa"])->assertUnauthorized();

        // Reverb injoignable : le chat et les coups fonctionnent quand même (le jeu les reçoit par la synchro)
        $this->as($b)->postJson('/api/mp/join', ['id' => $sa]); // privée : refusé, on passe par le code
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code])->assertOk();
        $this->as($b)->postJson('/api/mp/chat', ['text' => 'coucou'])->assertCreated();
        $this->as($a)->postJson('/api/mp/sync', ['world' => 'plaines'])->assertJsonPath('chat.0.text', 'coucou');
        $this->assertNotSame($sa, $sb);
    }

    /** pendant une requête, l'envoi attend la fin de la réponse ; en console (commande, file d'attente), il part tout de suite */
    public function test_envoi_immediat_hors_requete_web(): void
    {
        config(['broadcasting.default' => 'reverb']);
        Event::fake([MpPush::class]);
        Realtime::player(7, 'poke', ['what' => 'friends']);
        Event::assertNotDispatched(MpPush::class); // envoyé seulement après la réponse

        $env = $this->app['env'];
        $this->app['env'] = 'production'; // console, mais pas les tests
        try {
            Realtime::player(7, 'poke', ['what' => 'gift']);
        } finally {
            $this->app['env'] = $env;
        }
        Event::assertDispatchedTimes(MpPush::class, 1);
        Event::assertDispatched(MpPush::class, fn (MpPush $e) => $e->channels === ['player.7'] && $e->name === 'poke' && $e->data === ['what' => 'gift']);
    }
}
