<?php

namespace Tests\Feature;

use App\Http\Controllers\ClientErrorController;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** 2.261 : les erreurs du jeu chez les joueurs arrivent au serveur, et les rois les voient. */
class ErreursJoueursTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        $this->app['auth']->forgetGuards();

        return $token;
    }

    private function as(?string $token): static
    {
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();

        return $token ? $this->withToken($token) : $this;
    }

    public function test_une_erreur_est_gardee_une_fois_avec_un_compteur(): void
    {
        $this->as(null)->postJson('/api/erreurs', ['message' => ''])->assertStatus(422);
        $this->as(null)->postJson('/api/erreurs', ['message' => ' Cannot read properties of undefined ', 'source' => 'https://arcaneisland.tfs.im/jeu/abc.js?v=2', 'line' => 12, 'stack' => 'at x', 'version' => '2.261.0'])->assertOk();
        $a = $this->player('Alice');
        $this->as($a)->postJson('/api/erreurs', ['message' => 'Cannot read properties of undefined', 'source' => 'http://localhost/jeu/abc.js', 'line' => 12])->assertOk();
        $this->as(null)->postJson('/api/erreurs', ['message' => 'Autre chose'])->assertOk();

        $this->assertSame(2, DB::table('client_errors')->count());
        $e = DB::table('client_errors')->where('line', 12)->first();
        $this->assertSame('/jeu/abc.js', $e->source);
        $this->assertSame('Cannot read properties of undefined', $e->message);
        $this->assertSame(2, (int) $e->count);
        $this->assertSame('Alice', $e->pseudo);
        $this->assertNull(DB::table('client_errors')->where('message', 'Autre chose')->value('source'));
    }

    public function test_les_rois_lisent_et_effacent_les_erreurs(): void
    {
        $a = $this->player('Alice');
        $k = $this->player('Roi');
        DB::table('users')->where('pseudo', 'Roi')->update(['is_king' => true]);
        $this->as($a)->postJson('/api/erreurs', ['message' => 'Erreur A', 'source' => '/jeu/a.js', 'line' => 3])->assertOk();
        $this->as($a)->postJson('/api/erreurs', ['message' => 'Erreur A', 'source' => '/jeu/a.js', 'line' => 3])->assertOk();
        $this->travel(1)->minutes();
        $this->as(null)->postJson('/api/erreurs', ['message' => 'Erreur B'])->assertOk();

        $this->as($a)->getJson('/api/admin/erreurs')->assertStatus(403);
        $this->as($a)->postJson('/api/admin/erreurs/effacer')->assertStatus(403);
        $r = $this->as($k)->getJson('/api/admin/erreurs')->assertOk()->assertJsonPath('total', 3)
            ->assertJsonPath('errors.0.message', 'Erreur B')->assertJsonPath('errors.0.line', null)->assertJsonPath('errors.0.pseudo', null)
            ->assertJsonPath('errors.1.message', 'Erreur A')->assertJsonPath('errors.1.count', 2)->assertJsonPath('errors.1.line', 3)->assertJsonPath('errors.1.pseudo', 'Alice');
        $this->assertGreaterThan($r->json('errors.1.first'), $r->json('errors.0.last'));

        $this->as($k)->postJson('/api/admin/erreurs/effacer', ['id' => $r->json('errors.1.id')])->assertOk()->assertJsonPath('deleted', 1);
        $this->as($k)->getJson('/api/admin/erreurs')->assertJsonCount(1, 'errors');
        $this->as($k)->postJson('/api/admin/erreurs/effacer')->assertOk()->assertJsonPath('deleted', 1);
        $this->assertSame(0, DB::table('client_errors')->count());
        $this->assertSame('erreurs_effacees', DB::table('admin_logs')->latest('id')->value('action'));
    }

    public function test_les_plus_vieilles_erreurs_partent(): void
    {
        $rows = [];
        for ($i = 0; $i < ClientErrorController::KEEP; $i++) {
            $rows[] = ['hash' => sha1('e'.$i), 'message' => 'E'.$i, 'count' => 1, 'created_at' => now()->subDays(2), 'updated_at' => now()->subDays(2)->addSeconds($i)];
        }
        DB::table('client_errors')->insert($rows);
        $this->as(null)->postJson('/api/erreurs', ['message' => 'Toute neuve'])->assertOk();
        $this->assertSame(ClientErrorController::KEEP, DB::table('client_errors')->count());
        $this->assertFalse(DB::table('client_errors')->where('message', 'E0')->exists());
        $this->assertTrue(DB::table('client_errors')->where('message', 'Toute neuve')->exists());
    }
}
