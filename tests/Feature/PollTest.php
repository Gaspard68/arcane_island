<?php

namespace Tests\Feature;

use App\Http\Controllers\PollController;
use App\Support\GameEvents;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Brouillon 63 : sondage du jour. */
class PollTest extends TestCase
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

    public function test_un_vote_par_jour_et_pourcentages(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-20 23:30:00', 'Europe/Paris'));
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $q = PollController::QUESTIONS[PollController::index('2026-12-20')];
        $this->as($a)->getJson('/api/sondage')->assertOk()->assertJsonPath('day', '2026-12-20')->assertJsonPath('question', $q[0])
            ->assertJsonPath('mine', null)->assertJsonPath('pct', null);
        $this->as($a)->postJson('/api/sondage', ['choice' => 9])->assertStatus(422);
        $this->as($a)->postJson('/api/sondage', ['choice' => 0])->assertOk()->assertJsonPath('mine', 0)->assertJsonPath('pct.0', 100);
        $this->as($a)->postJson('/api/sondage', ['choice' => 1])->assertStatus(409)->assertJsonPath('mine', 0);
        $this->as($b)->postJson('/api/sondage', ['choice' => 1])->assertOk()->assertJsonPath('pct.0', 50)->assertJsonPath('pct.1', 50);
        $this->as($c)->postJson('/api/sondage', ['choice' => 1])->assertOk()->assertJsonPath('pct.0', 33)->assertJsonPath('pct.1', 67)->assertJsonPath('total', 3);
        // minuit à Paris : nouvelle question, on revote
        Carbon::setTestNow(Carbon::parse('2026-12-21 00:10:00', 'Europe/Paris'));
        $this->as($a)->getJson('/api/sondage')->assertOk()->assertJsonPath('day', '2026-12-21')->assertJsonPath('mine', null)->assertJsonPath('total', 0);
        $this->assertNotSame(PollController::index('2026-12-20'), PollController::index('2026-12-21'));
        $this->as($a)->postJson('/api/sondage', ['choice' => 0])->assertOk();
        // le ménage garde 30 jours
        Carbon::setTestNow(now()->addDays(31));
        GameEvents::cleanup();
        $this->assertSame(0, DB::table('poll_votes')->count());
    }
}
