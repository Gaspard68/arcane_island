<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** 2.203 : « Vu » reste connu même quand toutes les connexions du joueur ont été effacées (kick, ban, déconnexion…). */
class DerniereVenueTest extends TestCase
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

    public function test_la_derniere_venue_reste_apres_la_fin_des_connexions(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($bob)->postJson('/api/mp/hello')->assertOk();
        $u = User::where('pseudo', 'Bob')->first();
        $this->assertNotNull($u->last_seen_at);
        $u->tokens()->delete(); // kick, ban, déconnexion, mot de passe changé…
        $row = collect($this->as($g)->getJson('/api/admin/users')->assertOk()->json('users'))->firstWhere('pseudo', 'Bob');
        $this->assertNotNull($row['last_seen']);
        $this->as($g)->getJson('/api/admin/user/Bob')->assertOk()->assertJsonPath('user.last_seen', $u->last_seen_at->toIso8601String());

        // un joueur jamais revenu : rien
        User::where('pseudo', 'Bob')->update(['last_seen_at' => null]);
        $this->assertNull(collect($this->as($g)->getJson('/api/admin/users')->json('users'))->firstWhere('pseudo', 'Bob')['last_seen']);

        // un admin qui joue à sa place ne compte pas
        $admin = User::where('pseudo', 'Bob')->first()->createToken('admin:Gaspard')->plainTextToken;
        $this->as($admin)->postJson('/api/mp/hello')->assertOk();
        $this->assertNull(User::where('pseudo', 'Bob')->first()->last_seen_at);

        // au plus une écriture par minute
        $this->as($g)->postJson('/api/mp/hello')->assertOk();
        $t = User::where('pseudo', 'Gaspard')->first()->last_seen_at;
        DB::table('users')->where('pseudo', 'Gaspard')->update(['last_seen_at' => now()->subSeconds(30)]);
        $this->as($g)->postJson('/api/mp/hello')->assertOk();
        $this->assertTrue(User::where('pseudo', 'Gaspard')->first()->last_seen_at->lessThan($t));
    }
}
