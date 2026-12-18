<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** 2.179 : un admin choisit, dans le tableau des comptes, sur quels panneaux de classement un compte apparaît */
class BoardHideTest extends TestCase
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

    private function fullSave(int $level): array
    {
        return ['level' => $level, 'power' => $level * 10, 'gold' => $level * 100, 'xp' => 5, 'tower' => ['best' => $level],
            'race' => ['sol' => ['best' => 1000 + $level, 'mount' => 'loup'], 'ciel' => ['best' => 2000 + $level, 'mount' => 'pegase'], 'bateau' => ['best' => 3000 + $level, 'mount' => 'radeau']],
            'fishWeek' => ['week' => (int) now()->format('oW'), 'kg' => $level / 10, 'fish' => 'truite']];
    }

    public function test_un_admin_cache_un_compte_de_certains_panneaux_seulement(): void
    {
        $g = $this->player('Gaspard');
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($a)->putJson('/api/save', ['save' => $this->fullSave(30), 'saved_at' => 1])->assertOk();
        $this->as($b)->putJson('/api/save', ['save' => $this->fullSave(20), 'saved_at' => 1])->assertOk();

        // au début, Alice est partout et le tableau des comptes le montre
        $this->flushHeaders()->getJson('/api/leaderboard')->assertJsonPath('power.0.pseudo', 'Alice')->assertJsonPath('race_bateau.1.pseudo', 'Alice');
        $this->flushHeaders()->getJson('/api/legends')->assertJsonPath('legends.0.pseudo', 'Alice');
        $rows = collect($this->as($g)->getJson('/api/admin/users')->assertOk()->json('users'))->keyBy('pseudo');
        $this->assertSame([], $rows['Alice']['boards_hidden']);

        // cachée des plus forts, de la régate, de la pêche et des statues (le cache est vidé tout de suite)
        $this->as($g)->postJson('/api/admin/user/alice/boards', ['hidden' => ['fish_week', 'power', 'race_bateau', 'legends', 'power']])->assertOk()
            ->assertJsonPath('pseudo', 'Alice')->assertJsonPath('boards_hidden', ['power', 'race_bateau', 'fish_week', 'legends']);
        $lb = $this->flushHeaders()->getJson('/api/leaderboard')->assertOk();
        $this->assertSame(['Bob'], array_column($lb->json('power'), 'pseudo'));
        $this->assertSame(['Bob'], array_column($lb->json('race_bateau'), 'pseudo'));
        $this->assertSame(['Bob'], array_column($lb->json('fish_week'), 'pseudo'));
        $this->assertSame(['Alice', 'Bob'], array_column($lb->json('gold'), 'pseudo'));
        $this->assertSame(['Alice', 'Bob'], array_column($lb->json('level'), 'pseudo'));
        $this->assertSame(['Alice', 'Bob'], array_column($lb->json('tower'), 'pseudo'));
        $this->assertSame(['Bob', 'Alice'], array_column($lb->json('race_sol'), 'pseudo'));
        $this->assertSame(['Bob', 'Alice'], array_column($lb->json('race_ciel'), 'pseudo'));
        $this->assertArrayNotHasKey('id', $lb->json('gold.0'));
        $this->assertSame(['Bob'], array_column($this->flushHeaders()->getJson('/api/legends')->json('legends'), 'pseudo'));
        $rows = collect($this->as($g)->getJson('/api/admin/users')->json('users'))->keyBy('pseudo');
        $this->assertSame(['power', 'race_bateau', 'fish_week', 'legends'], $rows['Alice']['boards_hidden']);

        // de nouveau affichée partout : rien n'est gardé
        $this->as($g)->postJson('/api/admin/user/Alice/boards', ['hidden' => []])->assertOk()->assertJsonPath('boards_hidden', []);
        $this->assertNull(DB::table('users')->where('pseudo', 'Alice')->value('board_hide'));
        $this->assertSame(['Alice', 'Bob'], array_column($this->flushHeaders()->getJson('/api/leaderboard')->json('power'), 'pseudo'));
    }

    public function test_un_compte_cache_jusqu_a_sa_reinitialisation_est_montre_cache_partout(): void
    {
        $g = $this->player('Gaspard');
        $m = $this->player('Maelys');
        $this->as($m)->putJson('/api/save', ['save' => $this->fullSave(10), 'saved_at' => 1])->assertOk();
        DB::table('users')->where('pseudo', 'Maelys')->update(['board_hidden_at' => 1000]);
        $rows = collect($this->as($g)->getJson('/api/admin/users')->json('users'))->keyBy('pseudo');
        $this->assertCount(9, $rows['Maelys']['boards_hidden']);

        // l'admin choisit : le choix remplace « caché jusqu'à la réinitialisation »
        $this->as($g)->postJson('/api/admin/user/Maelys/boards', ['hidden' => ['gold']])->assertOk()->assertJsonPath('boards_hidden', ['gold']);
        $this->assertNull(DB::table('users')->where('pseudo', 'Maelys')->value('board_hidden_at'));
        $lb = $this->flushHeaders()->getJson('/api/leaderboard');
        $this->assertSame([], $lb->json('gold'));
        $this->assertSame(['Maelys'], array_column($lb->json('level'), 'pseudo'));
    }

    public function test_seuls_les_admins_et_jamais_pour_le_proprietaire_ou_un_roi(): void
    {
        $g = $this->player('Gaspard');
        $a = $this->player('Alice');
        $this->player('Rex');
        DB::table('users')->where('pseudo', 'Rex')->update(['is_king' => true]);

        $this->as($a)->postJson('/api/admin/user/Alice/boards', ['hidden' => ['gold']])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Gaspard/boards', ['hidden' => []])->assertStatus(422)
            ->assertJsonPath('message', 'Le propriétaire et les rois ne sont jamais dans les classements.');
        $this->as($g)->postJson('/api/admin/user/Rex/boards', ['hidden' => []])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/user/Alice/boards', ['hidden' => ['nimporte']])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/user/Alice/boards', [])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/user/Personne/boards', ['hidden' => []])->assertStatus(404);
    }
}
