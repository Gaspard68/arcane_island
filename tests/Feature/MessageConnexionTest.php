<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** 2.204 : un admin écrit un message qui bloque UNE tentative de connexion du joueur, le temps de s'afficher. */
class MessageConnexionTest extends TestCase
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

    public function test_le_message_bloque_une_seule_connexion(): void
    {
        $g = $this->player('Gaspard');
        $this->player('Bob');
        $this->as($g)->postJson('/api/admin/user/Bob/notice', ['message' => '  Lis les règles avant de revenir !  '])
            ->assertOk()->assertJsonPath('login_notice', 'Lis les règles avant de revenir !');
        $this->as($g)->getJson('/api/admin/user/Bob')->assertOk()
            ->assertJsonPath('user.login_notice', 'Lis les règles avant de revenir !')->assertJsonPath('user.login_notice_by', 'Gaspard');

        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/login', ['pseudo' => 'Bob', 'password' => 'secret1'])
            ->assertStatus(403)->assertJsonPath('notice', true)->assertJsonPath('message', 'Lis les règles avant de revenir !');
        $this->postJson('/api/login', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertOk()->assertJsonStructure(['token']);
        $this->assertNull(User::where('pseudo', 'Bob')->value('login_notice'));
    }

    public function test_le_message_bloque_aussi_la_connexion_automatique(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($g)->postJson('/api/admin/user/Bob/notice', ['message' => 'Bonjour Bob'])->assertOk();
        // le roi qui ouvre le compte de Bob ne prend pas le message
        $adm = $this->as($g)->postJson('/api/admin/user/Bob/login')->assertOk()->json('token');
        $this->as($adm)->getJson('/api/me')->assertOk();
        $this->as($bob)->getJson('/api/me')->assertStatus(403)->assertJsonPath('notice', true)->assertJsonPath('message', 'Bonjour Bob');
        $this->as($bob)->getJson('/api/me')->assertOk();
    }

    public function test_annuler_et_limites(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($g)->postJson('/api/admin/user/Bob/notice', ['message' => 'Salut'])->assertOk();
        $this->as($g)->postJson('/api/admin/user/Bob/notice', ['message' => ''])->assertOk()->assertJsonPath('login_notice', null);
        $this->assertNull(User::where('pseudo', 'Bob')->value('login_notice_by'));
        $this->as($g)->postJson('/api/admin/user/Gaspard/notice', ['message' => 'Moi'])->assertStatus(422);
        $this->as($bob)->postJson('/api/admin/user/Gaspard/notice', ['message' => 'Haha'])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Bob/notice', ['message' => str_repeat('a', 501)])->assertStatus(422);
    }
}
