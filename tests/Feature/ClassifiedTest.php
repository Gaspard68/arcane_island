<?php

namespace Tests\Feature;

use App\Support\GameEvents;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Brouillon 67 : petites annonces. */
class ClassifiedTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo, ?int $level = null): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        if ($level !== null) {
            $this->as($token)->putJson('/api/save', ['save' => ['level' => $level], 'saved_at' => 10])->assertOk();
        }
        $this->app['auth']->forgetGuards();

        return $token;
    }

    private function as(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($token);
    }

    public function test_poser_remplacer_lire(): void
    {
        $a = $this->player('Alice', 42);
        $b = $this->player('Bob');
        $this->as($a)->postJson('/api/annonces', ['kind' => 'autre', 'text' => 'Bonjour'])->assertStatus(422);
        $this->as($a)->postJson('/api/annonces', ['kind' => 'ami', 'text' => 'ok'])->assertStatus(422);
        $this->as($a)->postJson('/api/annonces', ['kind' => 'ami', 'text' => 'Je cherche des amis, pas de con'])->assertStatus(201)
            ->assertJsonPath('ads.0.text', 'Je cherche des amis, pas de ***')->assertJsonPath('ads.0.level', 42)->assertJsonPath('ads.0.mine', true);
        $this->as($a)->postJson('/api/annonces', ['kind' => 'ami', 'text' => 'Nouvelle annonce pour des amis'])->assertStatus(201)->assertJsonCount(1, 'ads');
        $this->as($a)->postJson('/api/annonces', ['kind' => 'guilde', 'text' => 'Ma guilde recrute !'])->assertStatus(201);
        $this->as($a)->postJson('/api/annonces', ['kind' => 'echange', 'text' => 'Échange 4 rubis'])->assertStatus(429);
        $this->as($b)->getJson('/api/annonces')->assertOk()->assertJsonCount(2, 'ads');
        $this->as($b)->getJson('/api/annonces?kind=guilde')->assertOk()->assertJsonCount(1, 'ads')->assertJsonPath('ads.0.can_delete', false);
        $id = (int) DB::table('classifieds')->where('kind', 'guilde')->value('id');
        $this->assertSame(3, DB::table('classifieds')->count()); // l'annonce remplacée est gardée (effacée) pour compter
        $this->as($b)->postJson("/api/annonces/{$id}/delete")->assertStatus(404);
        $this->as($a)->postJson("/api/annonces/{$id}/report")->assertStatus(422);
        $this->as($b)->postJson("/api/annonces/{$id}/report")->assertOk();
        $this->as($b)->postJson('/api/annonces/999/report')->assertStatus(404);
        DB::table('classifieds')->where('id', $id)->update(['reports' => 3]);
        $this->as($b)->getJson('/api/annonces?kind=guilde')->assertJsonCount(0, 'ads');
        $this->as($a)->postJson("/api/annonces/{$id}/delete?kind=guilde")->assertOk()->assertJsonCount(0, 'ads');
        // admin
        $g = $this->player('Gardien');
        DB::table('users')->where('pseudo', 'Gardien')->update(['is_admin' => true]);
        $aid = (int) DB::table('classifieds')->whereNull('removed_at')->value('id');
        $this->as($g)->postJson("/api/annonces/{$aid}/delete")->assertOk()->assertJsonCount(0, 'ads');
    }

    public function test_expire_apres_trois_jours(): void
    {
        $a = $this->player('Alice');
        $this->as($a)->postJson('/api/annonces', ['kind' => 'echange', 'text' => 'Qui veut mes potions ?'])->assertStatus(201);
        Carbon::setTestNow(now()->addDays(4));
        $this->as($a)->getJson('/api/annonces')->assertOk()->assertJsonCount(0, 'ads');
        GameEvents::cleanup();
        $this->assertSame(0, DB::table('classifieds')->count());
    }
}
