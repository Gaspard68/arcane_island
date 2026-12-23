<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** 2.245 : on ne peut pas deviner le mot de passe d'un compte en changeant d'appareil à chaque essai. */
class SecurityTest extends TestCase
{
    use RefreshDatabase;

    public function test_trente_essais_de_connexion_par_heure_au_plus_pour_un_meme_pseudo(): void
    {
        $this->postJson('/api/register', ['pseudo' => 'Victime', 'password' => 'secret1'])->assertCreated();
        for ($i = 1; $i <= 29; $i++) {
            $this->flushHeaders()->withServerVariables(['REMOTE_ADDR' => '10.0.0.'.$i])
                ->postJson('/api/login', ['pseudo' => 'victime', 'password' => 'mauvais'])->assertStatus(422);
        }
        $this->flushHeaders()->withServerVariables(['REMOTE_ADDR' => '10.0.1.1'])
            ->postJson('/api/login', ['pseudo' => 'Victime', 'password' => 'secret1'])->assertStatus(429);
        // un autre pseudo n'est pas gêné
        $this->flushHeaders()->withServerVariables(['REMOTE_ADDR' => '10.0.1.2'])
            ->postJson('/api/login', ['pseudo' => 'Autre', 'password' => 'mauvais'])->assertStatus(422);
    }
}
