<?php

namespace Tests\Feature;

// use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    /**
     * A basic test example.
     */
    public function test_the_application_returns_a_successful_response(): void
    {
        $response = $this->get('/');

        $response->assertStatus(200);
    }

    public function test_la_version_du_jeu_a_un_nom_et_correspond_a_la_derniere_ligne_de_l_historique(): void
    {
        $html = file_get_contents(resource_path('game/index.html'));
        preg_match_all("/\\['(\\d+\\.\\d+(?:\\.\\d+)?)', '/", $html, $all);
        $this->get('/version')->assertOk()
            ->assertJsonPath('version', md5($html))
            ->assertJsonPath('name', end($all[1]));
    }

    public function test_l_ecran_partage_a_deux_cadres_et_le_jeu_refuse_les_cadres_d_autres_sites(): void
    {
        $this->get('/duo')->assertOk()->assertHeader('X-Frame-Options', 'SAMEORIGIN');
        $html = file_get_contents(resource_path('game/duo.html'));
        $this->assertStringContainsString('name="arcane-slot1"', $html);
        $this->assertStringContainsString('name="arcane-slot2"', $html);
        $this->get('/')->assertOk()
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('Content-Security-Policy', "frame-ancestors 'self'");
    }
}
