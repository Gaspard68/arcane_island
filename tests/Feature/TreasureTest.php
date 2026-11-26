<?php

namespace Tests\Feature;

use App\Http\Controllers\MultiplayerController;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class TreasureTest extends TestCase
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

    public function test_le_tresor_est_le_meme_pour_toute_la_session_et_le_premier_l_a(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code])->assertOk();
        $this->as($a)->postJson('/api/mp/sync', ['world' => 'plaines'])->assertJsonPath('treasures', []);

        $this->as($a)->postJson('/api/mp/treasure', ['world' => 'Plaines!', 'n' => 0])->assertStatus(422);
        $this->as($a)->postJson('/api/mp/treasure', ['world' => 'plaines', 'n' => 0])->assertOk()->assertJsonPath('treasures.plaines.n', 1)->assertJsonPath('treasures.plaines.by', 'Alice');
        // Bob creusait au même endroit : trop tard
        $this->as($b)->postJson('/api/mp/treasure', ['world' => 'plaines', 'n' => 0])->assertStatus(409)->assertJsonPath('message', 'Alice a trouvé ce trésor avant toi !');
        $this->as($b)->postJson('/api/mp/sync', ['world' => 'plaines'])->assertJsonPath('treasures.plaines.n', 1);
        // Chloé est dans une autre session : son trésor à elle est toujours là
        $this->as($c)->postJson('/api/mp/treasure', ['world' => 'plaines', 'n' => 0])->assertOk();
        // un coffre qu'un admin a fait apparaître a sa propre clé
        $this->as($b)->postJson('/api/mp/treasure', ['world' => 'plaines#123', 'n' => 0])->assertOk()->assertJsonPath('treasures.plaines#123.by', 'Bob');

        // 15 minutes plus tard, un nouveau trésor (le numéro 1, caché ailleurs) ; l'ancien numéro ne marche plus
        $this->travel(MultiplayerController::TREASURE_MS / 1000 + 1)->seconds();
        $this->as($b)->postJson('/api/mp/treasure', ['world' => 'plaines', 'n' => 0])->assertStatus(409);
        $this->as($b)->postJson('/api/mp/treasure', ['world' => 'plaines', 'n' => 1])->assertOk()->assertJsonPath('treasures.plaines.n', 2);
    }

    public function test_tresor_deja_trouve_sans_nom(): void
    {
        $a = $this->player('Alice');
        $sid = $this->as($a)->postJson('/api/mp/hello')->json('session.id');
        DB::table('mp_treasures')->insert(['session_id' => $sid, 'world' => 'desert', 'n' => 1, 'until' => MultiplayerController::nowMs() + 60_000]);
        $this->as($a)->postJson('/api/mp/treasure', ['world' => 'desert', 'n' => 1])->assertStatus(409)->assertJsonPath('message', 'Ce trésor a déjà été trouvé.');
    }
}
