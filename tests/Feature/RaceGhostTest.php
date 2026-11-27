<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Brouillon 69 : fantômes des records des courses. */
class RaceGhostTest extends TestCase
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

    private function path(int $ms): array
    {
        return array_map(fn ($i) => [$i * 0.5, 2.2, -$i * 0.25], range(0, intdiv($ms, 200)));
    }

    public function test_fantomes(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($a)->getJson('/api/fantome?course=sol')->assertOk()->assertJsonPath('ghost', null)->assertJsonPath('mine_ms', null);
        $this->as($a)->getJson('/api/fantome?course=lune')->assertStatus(422);
        // trajet qui ne colle pas au temps
        $this->as($a)->postJson('/api/fantome', ['course' => 'sol', 'ms' => 60000, 'path' => $this->path(20000)])->assertStatus(422);
        $this->as($a)->postJson('/api/fantome', ['course' => 'sol', 'ms' => 60000, 'mount' => 'Licorne <b>', 'path' => $this->path(60000)])->assertOk()
            ->assertJsonPath('ok', true)->assertJsonPath('rank', 1);
        $this->as($a)->postJson('/api/fantome', ['course' => 'sol', 'ms' => 61000, 'path' => $this->path(61000)])->assertOk()->assertJsonPath('ok', false)->assertJsonPath('kept', 60000);
        $this->as($b)->postJson('/api/fantome', ['course' => 'sol', 'ms' => 50000, 'path' => $this->path(50000)])->assertOk()->assertJsonPath('rank', 1);
        $this->as($a)->getJson('/api/fantome?course=sol')->assertOk()->assertJsonPath('ghost.pseudo', 'Bob')->assertJsonPath('ghost.ms', 50000)
            ->assertJsonPath('ghost.step', 200)->assertJsonPath('mine_ms', 60000)->assertJsonPath('rank', 2)->assertJsonCount(251, 'ghost.path');
        $this->as($a)->getJson('/api/fantome?course=sol&who=mine')->assertOk()->assertJsonPath('ghost.pseudo', 'Alice')->assertJsonPath('ghost.mount', 'Licorne b');
        $this->as($a)->postJson('/api/fantome', ['course' => 'sol', 'ms' => 40000, 'path' => $this->path(40000)])->assertOk()->assertJsonPath('rank', 1);
        $this->as($b)->getJson('/api/fantome?course=sol')->assertJsonPath('ghost.pseudo', 'Alice')->assertJsonPath('ghost.mount', 'Licorne b');
    }
}
