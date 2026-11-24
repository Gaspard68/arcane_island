<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MarketTest extends TestCase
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

    private function at(string $token, string $world): void
    {
        $this->as($token)->postJson('/api/mp/sync', ['world' => $world, 'state' => ['x' => 0, 'z' => 0]])->assertOk();
    }

    public function test_un_stand_est_visible_par_la_session_tant_que_le_vendeur_est_sur_l_ile(): void
    {
        $vendeur = $this->player('Vendeur');
        $acheteur = $this->player('Acheteur');
        $code = $this->as($vendeur)->postJson('/api/mp/hello')->json('session.code');
        $this->as($acheteur)->postJson('/api/mp/join', ['code' => $code])->assertOk();

        // pas de stand hors de l'île du Commerce
        $this->at($vendeur, 'plaines');
        $this->as($vendeur)->postJson('/api/market', ['kind' => 'weapon', 'key' => 'katana', 'level' => 3, 'qty' => 1, 'gold' => 500, 'power' => 20])->assertStatus(422);

        $this->at($vendeur, 'commerce');
        $id = $this->as($vendeur)->postJson('/api/market', ['kind' => 'weapon', 'key' => 'katana', 'level' => 3, 'qty' => 1, 'gold' => 500, 'power' => 20])
            ->assertCreated()->json('listing.id');

        $this->at($acheteur, 'commerce');
        $this->as($acheteur)->getJson('/api/market')->assertJsonPath('listings.0.key', 'katana')->assertJsonPath('listings.0.gold', 500);
        $this->as($vendeur)->postJson("/api/market/{$id}/buy")->assertStatus(422);
        $this->as($acheteur)->postJson("/api/market/{$id}/buy")->assertOk()->assertJsonPath('listing.buyer', 'Acheteur');
        $this->as($acheteur)->postJson("/api/market/{$id}/buy")->assertStatus(409);
        $this->as($vendeur)->postJson('/api/market/claim')->assertJsonPath('gold', 500)->assertJsonPath('power', 20);
        $this->as($vendeur)->postJson('/api/market/claim')->assertJsonPath('gold', 0);
    }

    public function test_vendre_et_acheter_un_animal_au_marche(): void
    {
        $vendeur = $this->player('Vendeur');
        $acheteur = $this->player('Acheteur');
        $code = $this->as($vendeur)->postJson('/api/mp/hello')->json('session.code');
        $this->as($acheteur)->postJson('/api/mp/join', ['code' => $code])->assertOk();
        $this->at($vendeur, 'commerce');
        $id = $this->as($vendeur)->postJson('/api/market', ['kind' => 'mount', 'key' => 'loup', 'qty' => 1, 'gold' => 2000, 'power' => 0])->assertCreated()->json('listing.id');
        $this->at($acheteur, 'commerce');
        $this->as($acheteur)->getJson('/api/market')->assertJsonPath('listings.0.kind', 'mount')->assertJsonPath('listings.0.key', 'loup');
        $this->as($acheteur)->postJson("/api/market/{$id}/buy")->assertOk()->assertJsonPath('listing.kind', 'mount');
        $this->as($vendeur)->postJson('/api/market/claim')->assertJsonPath('gold', 2000);
    }

    public function test_le_stand_disparait_si_le_vendeur_change_d_ile_ou_de_session(): void
    {
        $vendeur = $this->player('Vendeur');
        $autre = $this->player('Autre');
        $code = $this->as($vendeur)->postJson('/api/mp/hello')->json('session.code');
        $this->as($autre)->postJson('/api/mp/join', ['code' => $code]);
        $this->at($vendeur, 'commerce');
        $this->as($vendeur)->postJson('/api/market', ['kind' => 'ore', 'key' => 'mithril', 'qty' => 10, 'gold' => 100, 'power' => 0])->assertCreated();
        $this->at($autre, 'commerce');
        $this->as($autre)->getJson('/api/market')->assertJsonCount(1, 'listings');

        // le vendeur part sur une autre île : son stand n'est plus visible, puis il le ferme et récupère ses objets
        $this->at($vendeur, 'plaines');
        $this->as($autre)->getJson('/api/market')->assertJsonCount(0, 'listings');
        $this->as($vendeur)->postJson('/api/market/close')->assertJsonPath('returned.0.key', 'mithril')->assertJsonPath('returned.0.qty', 10);
        $this->as($vendeur)->postJson('/api/market/close')->assertJsonCount(0, 'returned');

        // changer de session ferme aussi le stand
        $this->at($vendeur, 'commerce');
        $this->as($vendeur)->postJson('/api/market', ['kind' => 'potion', 'key' => 'potion', 'qty' => 3, 'gold' => 10, 'power' => 0])->assertCreated();
        $this->as($vendeur)->postJson('/api/mp/sessions')->assertOk()->assertJsonPath('market_returned.0.qty', 3);
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/market')->assertStatus(401);
    }
}
