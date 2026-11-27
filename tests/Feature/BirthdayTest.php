<?php

namespace Tests\Feature;

use App\Http\Controllers\BirthdayController;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Brouillon 62 : anniversaire du compte. */
class BirthdayTest extends TestCase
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

    public function test_un_cadeau_par_an(): void
    {
        Carbon::setTestNow(Carbon::parse('2025-03-10 12:00:00', 'Europe/Paris'));
        $a = $this->player('Alice');
        $this->as($a)->getJson('/api/anniversaire')->assertOk()->assertJsonPath('birthday', false)->assertJsonPath('next_years', 1);
        $this->as($a)->postJson('/api/anniversaire/claim')->assertStatus(409);
        Carbon::setTestNow(Carbon::parse('2026-03-12 09:00:00', 'Europe/Paris')); // 2 jours après : encore bon
        $this->as($a)->getJson('/api/anniversaire')->assertOk()->assertJsonPath('birthday', true)->assertJsonPath('years', 1)
            ->assertJsonPath('claimed', false)->assertJsonPath('gold', BirthdayController::gold(1, 1));
        $this->as($a)->postJson('/api/anniversaire/claim')->assertOk()->assertJsonPath('claimed', true);
        $this->as($a)->postJson('/api/anniversaire/claim')->assertStatus(409);
        $this->assertSame(1, DB::table('server_news')->where('type', 'anniversaire')->count());
        Carbon::setTestNow(Carbon::parse('2026-03-20 09:00:00', 'Europe/Paris')); // trop tard
        $this->as($a)->getJson('/api/anniversaire')->assertOk()->assertJsonPath('birthday', false)->assertJsonPath('next_years', 2);
        Carbon::setTestNow(Carbon::parse('2027-03-10 00:30:00', 'Europe/Paris'));
        $this->as($a)->postJson('/api/anniversaire/claim')->assertOk()->assertJsonPath('years', 2);
    }

    public function test_29_fevrier_et_fin_d_annee(): void
    {
        Carbon::setTestNow(Carbon::parse('2024-02-29 10:00:00', 'Europe/Paris'));
        $a = $this->player('Alice');
        Carbon::setTestNow(Carbon::parse('2025-02-28 10:00:00', 'Europe/Paris'));
        $this->as($a)->getJson('/api/anniversaire')->assertJsonPath('birthday', true)->assertJsonPath('years', 1);
        Carbon::setTestNow(Carbon::parse('2024-12-30 10:00:00', 'Europe/Paris'));
        $b = $this->player('Bob');
        Carbon::setTestNow(Carbon::parse('2026-01-02 10:00:00', 'Europe/Paris')); // l'anniversaire du 30 décembre 2025, 3 jours après
        $this->as($b)->getJson('/api/anniversaire')->assertJsonPath('birthday', true)->assertJsonPath('years', 1);
        $this->assertSame(10 * 1000 + 400 * 50, BirthdayController::gold(15, 900));
    }
}
