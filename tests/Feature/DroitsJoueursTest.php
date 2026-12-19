<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** 2.196 : un admin peut retirer (ou rendre) à un joueur le droit de vendre, acheter, donner, miser, échanger ou écrire dans le tchat. */
class DroitsJoueursTest extends TestCase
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

    public function test_un_admin_change_les_droits(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->player('Modo');
        User::where('pseudo', 'Modo')->update(['is_admin' => true]);
        $this->as($bob)->postJson('/api/admin/user/Gaspard/perms', ['key' => 'vendre', 'allowed' => false])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Modo/perms', ['key' => 'vendre', 'allowed' => false])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/user/Bob/perms', ['key' => 'voler', 'allowed' => false])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/user/Bob/perms', ['key' => 'vendre', 'allowed' => false])->assertOk()->assertJsonPath('blocked', ['vendre']);
        $this->as($g)->postJson('/api/admin/user/Bob/perms', ['key' => 'vendre', 'allowed' => false])->assertOk()->assertJsonPath('blocked', ['vendre']); // pas en double
        $this->as($g)->postJson('/api/admin/user/Bob/perms', ['key' => 'tchat', 'allowed' => false])->assertOk()->assertJsonPath('blocked', ['vendre', 'tchat']);
        $this->as($g)->getJson('/api/admin/user/Bob')->assertOk()->assertJsonPath('user.blocked', ['vendre', 'tchat']);
        $this->as($g)->postJson('/api/admin/user/Bob/perms', ['key' => 'vendre', 'allowed' => true])->assertOk()->assertJsonPath('blocked', ['tchat']);
        $this->as($g)->postJson('/api/admin/user/Bob/perms', ['key' => 'tchat', 'allowed' => true])->assertOk()->assertJsonPath('blocked', []);
        $this->assertNull(User::where('pseudo', 'Bob')->first()->blocked);
    }

    public function test_chaque_droit_retire_est_bloque_par_le_serveur(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        User::where('pseudo', 'Bob')->update(['blocked' => json_encode(['vendre', 'acheter', 'donner', 'miser', 'echanger', 'tchat'])]);
        $this->as($bob)->postJson('/api/mp/hello')->assertOk();
        $no = fn ($res, $key) => $res->assertStatus(403)->assertJsonPath('blocked', $key);
        $no($this->as($bob)->postJson('/api/market', []), 'vendre');
        $no($this->as($bob)->postJson('/api/stalls', []), 'vendre');
        $no($this->as($bob)->postJson('/api/auctions', []), 'vendre');
        $no($this->as($bob)->postJson('/api/market/1/buy'), 'acheter');
        $no($this->as($bob)->postJson('/api/stalls/1/buy'), 'acheter');
        $no($this->as($bob)->postJson('/api/auctions/1/bid', ['amount' => 5]), 'acheter');
        $no($this->as($bob)->postJson('/api/mail', ['to' => 'Gaspard', 'gold' => 10]), 'donner');
        $no($this->as($bob)->postJson('/api/mail', ['to' => 'Gaspard', 'items' => [['kind' => 'ore', 'key' => 'fer', 'qty' => 1]]]), 'donner');
        $this->as($bob)->postJson('/api/mail', ['to' => 'Gaspard', 'text' => 'Salut'])->assertStatus(201); // une lettre sans cadeau : permis
        $no($this->as($bob)->postJson('/api/guild/bank', ['deposit' => 10]), 'donner');
        $no($this->as($bob)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 5, 'power' => 0]]), 'miser');
        $no($this->as($bob)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 0, 'power' => 3]]), 'miser');
        $no($this->as($bob)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 0, 'power' => 0, 'item' => ['kind' => 'ore']]]), 'miser');
        $no($this->as($bob)->postJson('/api/mp/trade/1', ['gold' => 0, 'power' => 0]), 'echanger');
        $no($this->as($bob)->postJson('/api/mp/trade/1/ok', ['ok' => true]), 'echanger');
        $no($this->as($bob)->postJson('/api/mp/chat', ['text' => 'coucou']), 'tchat');
        $no($this->as($bob)->postJson('/api/guild/chat', ['text' => 'coucou']), 'tchat');
        $this->as($bob)->postJson('/api/guild/chat', ['text' => '/aide'])->assertStatus(404); // une commande n'est pas bloquée (et sans guilde : refusée comme d'habitude)
        $this->as($g)->postJson('/api/mp/hello')->assertOk();
        $this->as($g)->postJson('/api/mp/chat', ['text' => 'coucou'])->assertSuccessful(); // les autres joueurs ne sont pas touchés
    }
}
