<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GameAccountTest extends TestCase
{
    use RefreshDatabase;

    public function test_un_joueur_cree_un_compte_et_retrouve_sa_partie_sur_un_autre_appareil(): void
    {
        $reg = $this->postJson('/api/register', ['pseudo' => 'Greggy', 'password' => 'secret1'])
            ->assertCreated()->assertJsonPath('pseudo', 'Greggy');
        $token = $reg->json('token');

        $this->withToken($token)->putJson('/api/save', ['save' => ['level' => 12, 'gold' => 500], 'saved_at' => 1000])
            ->assertOk();

        // « autre appareil » : nouvelle connexion avec le pseudo et le mot de passe
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/login', ['pseudo' => 'Greggy', 'password' => 'secret1'])
            ->assertOk()
            ->assertJsonPath('save.level', 12)
            ->assertJsonPath('save.gold', 500)
            ->assertJsonPath('saved_at', 1000);
    }

    public function test_mauvais_mot_de_passe_et_pseudo_deja_pris(): void
    {
        $this->postJson('/api/register', ['pseudo' => 'Luffy', 'password' => 'gomugomu'])->assertCreated();
        $this->postJson('/api/login', ['pseudo' => 'Luffy', 'password' => 'faux'])->assertStatus(422);
        $this->postJson('/api/register', ['pseudo' => 'Luffy', 'password' => 'autre1'])
            ->assertStatus(422)->assertJsonValidationErrors('pseudo');
    }

    public function test_une_sauvegarde_plus_ancienne_ne_remplace_pas_une_plus_recente(): void
    {
        $token = $this->postJson('/api/register', ['pseudo' => 'Zoro', 'password' => 'santoryu'])->json('token');
        $this->withToken($token)->putJson('/api/save', ['save' => ['gold' => 900], 'saved_at' => 2000])->assertOk();
        $this->withToken($token)->putJson('/api/save', ['save' => ['gold' => 100], 'saved_at' => 1500])
            ->assertStatus(409)->assertJsonPath('save.gold', 900);
        $this->withToken($token)->getJson('/api/me')->assertJsonPath('save.gold', 900);
    }

    public function test_inscription_avec_une_partie_existante_et_acces_protege(): void
    {
        $this->getJson('/api/me')->assertUnauthorized();
        $token = $this->postJson('/api/register', ['pseudo' => 'Nami', 'password' => 'mikan1', 'save' => ['gold' => 42], 'saved_at' => 7])
            ->assertCreated()->json('token');
        $this->withToken($token)->getJson('/api/me')->assertOk()->assertJsonPath('save.gold', 42);
        $this->withToken($token)->postJson('/api/logout')->assertOk();
    }

    public function test_les_objets_vides_restent_des_objets_et_les_tenues_ne_se_perdent_pas(): void
    {
        $token = $this->postJson('/api/register', ['pseudo' => 'Robin', 'password' => 'fleurs1'])->json('token');

        // première sauvegarde : un nouveau joueur n'a encore aucune tenue (objet vide)
        $this->withToken($token)->putJson('/api/save', ['save' => ['outfits' => new \stdClass, 'chest' => new \stdClass, 'gold' => 10], 'saved_at' => 1])->assertOk();
        $raw = $this->withToken($token)->getJson('/api/me')->getContent();
        $this->assertStringContainsString('"outfits":{}', $raw);
        $this->assertStringContainsString('"chest":{}', $raw);

        // puis il achète une tenue : elle doit être retrouvée après rechargement
        $this->withToken($token)->putJson('/api/save', ['save' => ['outfits' => ['cowboy' => true], 'gold' => 0], 'saved_at' => 2])->assertOk();
        $this->withToken($token)->getJson('/api/me')->assertJsonPath('save.outfits.cowboy', true);
    }
}
