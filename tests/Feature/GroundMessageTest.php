<?php

namespace Tests\Feature;

use App\Support\GameEvents;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Brouillon 61 : messages au sol. */
class GroundMessageTest extends TestCase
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

    public function test_poser_lire_effacer_signaler(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($a)->getJson('/api/motsol')->assertStatus(422);
        $this->as($a)->postJson('/api/motsol', ['world' => 'ile_depart', 'x' => 3, 'z' => 4, 'text' => 'Salut espèce de con !'])->assertStatus(201)
            ->assertJsonPath('messages.0.text', 'Salut espèce de *** !')->assertJsonPath('messages.0.mine', true)->assertJsonPath('messages.0.x', 3);
        $this->as($a)->postJson('/api/motsol', ['world' => 'ile_depart', 'x' => 3, 'z' => 4, 'text' => ' a '])->assertStatus(422);
        $this->as($a)->postJson('/api/motsol', ['world' => 'ile_depart', 'x' => 999, 'z' => 4, 'text' => 'loin'])->assertStatus(422);
        $this->as($b)->getJson('/api/motsol?world=ile_depart')->assertOk()->assertJsonCount(1, 'messages')
            ->assertJsonPath('messages.0.mine', false)->assertJsonPath('messages.0.can_delete', false);
        $this->as($b)->getJson('/api/motsol?world=autre')->assertOk()->assertJsonCount(0, 'messages');
        $id = (int) DB::table('ground_messages')->value('id');
        // Bob ne peut pas effacer le mot d'Alice, mais peut le signaler (une seule fois)
        $this->as($b)->postJson("/api/motsol/{$id}/delete")->assertStatus(404);
        $this->as($a)->postJson("/api/motsol/{$id}/report")->assertStatus(422);
        $this->as($b)->postJson("/api/motsol/{$id}/report")->assertOk();
        $this->as($b)->postJson("/api/motsol/{$id}/report")->assertOk();
        $this->assertSame(1, (int) DB::table('ground_messages')->value('reports'));
        $this->as($b)->postJson('/api/motsol/999/report')->assertStatus(404);
        // trois signalements : caché
        DB::table('ground_messages')->update(['reports' => 3]);
        $this->as($b)->getJson('/api/motsol?world=ile_depart')->assertOk()->assertJsonCount(0, 'messages');
        DB::table('ground_messages')->update(['reports' => 0]);
        // un admin efface n'importe quel mot
        $g = $this->player('Gardien');
        DB::table('users')->where('pseudo', 'Gardien')->update(['is_admin' => true]);
        $this->as($g)->getJson('/api/motsol?world=ile_depart')->assertJsonPath('messages.0.can_delete', true);
        $this->as($g)->postJson("/api/motsol/{$id}/delete")->assertOk()->assertJsonCount(0, 'messages');
    }

    public function test_trois_par_jour_et_sept_jours(): void
    {
        $a = $this->player('Alice');
        foreach ([1, 2, 3] as $i) {
            $this->as($a)->postJson('/api/motsol', ['world' => 'ile_depart', 'x' => $i, 'z' => 0, 'text' => "Mot $i"])->assertStatus(201);
        }
        $this->as($a)->postJson('/api/motsol', ['world' => 'ile_depart', 'x' => 0, 'z' => 0, 'text' => 'Encore'])->assertStatus(429);
        Carbon::setTestNow(now()->addDays(8));
        $this->as($a)->getJson('/api/motsol?world=ile_depart')->assertOk()->assertJsonCount(0, 'messages');
        $this->as($a)->postJson('/api/motsol', ['world' => 'ile_depart', 'x' => 0, 'z' => 0, 'text' => 'Je reviens'])->assertStatus(201);
        GameEvents::cleanup();
        $this->assertSame(1, DB::table('ground_messages')->count());
    }
}
