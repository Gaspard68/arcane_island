<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class LeaderboardExtraTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        $this->app['auth']->forgetGuards();

        return $token;
    }

    private function save(string $token, array $save): void
    {
        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($token)->putJson('/api/save', ['save' => $save, 'saved_at' => 10])->assertOk();
    }

    public function test_regate_et_concours_de_peche_de_la_semaine(): void
    {
        Carbon::setTestNow('2026-11-26 12:00:00');
        $week = (int) now()->format('oW');
        $this->assertSame(202648, $week);
        $this->save($this->player('Alice'), ['level' => 5, 'race' => ['bateau' => ['best' => 80000, 'mount' => 'Bateau']], 'fishWeek' => ['week' => $week, 'kg' => 12.345, 'fish' => 'Thon']]);
        $this->save($this->player('Bob'), ['level' => 6, 'race' => ['bateau' => ['best' => 70000]], 'fishWeek' => ['week' => $week, 'kg' => 30, 'fish' => 'Requin']]);
        $this->save($this->player('Chloe'), ['level' => 7, 'fishWeek' => ['week' => $week - 1, 'kg' => 99, 'fish' => 'Baleine']]);
        $this->save($this->player('Dan'), ['level' => 8, 'fishWeek' => ['week' => $week, 'kg' => 0]]);
        Cache::forget('leaderboard.v1');
        $this->flushHeaders()->getJson('/api/leaderboard')->assertOk()
            ->assertJsonCount(2, 'race_bateau')->assertJsonPath('race_bateau.0.pseudo', 'Bob')->assertJsonPath('race_bateau.0.mount', '')
            ->assertJsonPath('race_bateau.1.value', 80000)->assertJsonPath('race_bateau.1.mount', 'Bateau')
            ->assertJsonCount(2, 'fish_week')->assertJsonPath('fish_week.0.pseudo', 'Bob')->assertJsonPath('fish_week.0.fish', 'Requin')
            ->assertJsonPath('fish_week.1.value', 12.35)->assertJsonPath('fish_week_id', $week);
        Carbon::setTestNow();
    }
}
