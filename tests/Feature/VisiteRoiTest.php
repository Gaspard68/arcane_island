<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** 2.255 : un roi sur le compte d'un joueur — copie de secours avant, et mode « regarder seulement ». */
class VisiteRoiTest extends TestCase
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

    public function test_copie_de_secours_avant_la_visite_d_un_roi(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($bob)->putJson('/api/save', ['save' => ['level' => 12, 'gold' => 500], 'saved_at' => 10])->assertOk();
        DB::table('save_snapshots')->delete();

        $tok = $this->as($g)->postJson('/api/admin/user/Bob/login')->assertOk()->assertJsonPath('view', false)->json('token');
        $snap = DB::table('save_snapshots')->first();
        $this->assertSame('avant la visite de Gaspard', $snap->note);
        $this->assertSame(12, (int) $snap->level);

        // le roi joue : la copie de l'heure dit que c'était lui
        DB::table('save_snapshots')->delete();
        $this->as($tok)->getJson('/api/me')->assertJsonPath('view_only', false);
        $this->as($tok)->putJson('/api/save', ['save' => ['level' => 13, 'gold' => 600], 'saved_at' => 20])->assertOk();
        $this->assertSame('pendant la visite de Gaspard', DB::table('save_snapshots')->value('note'));

        // le joueur lui-même : pas de note
        DB::table('save_snapshots')->delete();
        $this->as($bob)->putJson('/api/save', ['save' => ['level' => 14, 'gold' => 700], 'saved_at' => 30])->assertOk();
        $this->assertNull(DB::table('save_snapshots')->value('note'));
    }

    public function test_pas_de_copie_pour_un_compte_sans_partie(): void
    {
        $g = $this->player('Gaspard');
        $this->player('Bob');
        $this->as($g)->postJson('/api/admin/user/Bob/login')->assertOk();
        $this->assertSame(0, DB::table('save_snapshots')->count());
    }

    public function test_regarder_seulement_ne_change_rien(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($bob)->putJson('/api/save', ['save' => ['level' => 12, 'gold' => 500], 'saved_at' => 10])->assertOk();
        DB::table('save_snapshots')->delete();

        $tok = $this->as($g)->postJson('/api/admin/user/Bob/login', ['view' => true])->assertOk()->assertJsonPath('view', true)->json('token');
        $this->assertSame(0, DB::table('save_snapshots')->count()); // rien ne peut changer : pas besoin de copie

        $this->as($tok)->getJson('/api/me')->assertOk()->assertJsonPath('pseudo', 'Bob')->assertJsonPath('view_only', true)->assertJsonPath('save.level', 12);
        $this->as($tok)->putJson('/api/save', ['save' => ['level' => 1, 'gold' => 0], 'saved_at' => 99])->assertStatus(403)->assertJsonPath('view_only', true);
        $this->as($bob)->getJson('/api/me')->assertJsonPath('save.level', 12)->assertJsonPath('view_only', false);

        $this->as($tok)->postJson('/api/logout')->assertOk(); // revenir sur son compte reste possible
        $this->as($tok)->getJson('/api/me')->assertStatus(401);
    }
}
