<?php

namespace Tests\Feature;

use App\Http\Controllers\SpawnController;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SpawnTest extends TestCase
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

    private function spawn(array $over = []): array
    {
        return array_merge(['world' => 'plaines', 'what' => 'm:loup', 'n' => 3, 'x' => 4.5, 'z' => -2, 'seed' => 1234], $over);
    }

    public function test_un_admin_fait_apparaitre_et_tous_les_joueurs_le_recoivent(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->getJson('/api/spawns')->assertOk()->assertJsonPath('last', 0)->assertJsonPath('spawns', []);
        $this->as($bob)->postJson('/api/spawns', $this->spawn())->assertStatus(403);
        $this->as($g)->postJson('/api/spawns', $this->spawn(['what' => 'Loup!']))->assertStatus(422);
        $this->as($g)->postJson('/api/spawns', $this->spawn(['n' => 50]))->assertStatus(422);

        $id = $this->as($g)->postJson('/api/spawns', $this->spawn())->assertCreated()->json('id');
        $this->as($g)->postJson('/api/spawns', $this->spawn(['what' => 'tornade', 'n' => 1]))->assertCreated();
        $this->flushHeaders()->getJson('/api/spawns')->assertJsonPath('last', $id + 1)->assertJsonCount(0, 'spawns'); // au démarrage : juste le dernier numéro
        $this->getJson('/api/spawns?after=0')->assertJsonCount(2, 'spawns')->assertJsonPath('spawns.0.what', 'm:loup')->assertJsonPath('spawns.0.pseudo', 'Gaspard')->assertJsonPath('spawns.1.what', 'tornade');
        $this->getJson('/api/spawns?after='.$id)->assertJsonCount(1, 'spawns');

        // au bout d'une minute, elles ne sont plus envoyées ; au bout de 10 minutes, elles sont effacées
        $this->travel(SpawnController::FRESH_MS / 1000 + 1)->seconds();
        $this->getJson('/api/spawns?after=0')->assertJsonCount(0, 'spawns');
        $this->travel(10)->minutes();
        $this->as($g)->postJson('/api/spawns', $this->spawn(['world' => 'desert']))->assertCreated();
        $this->assertDatabaseCount('world_spawns', 1);
    }
}
