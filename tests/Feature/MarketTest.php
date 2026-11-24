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

    public function test_un_joueur_vend_un_objet_et_un_autre_l_achete(): void
    {
        $vendeur = $this->player('Vendeur');
        $acheteur = $this->player('Acheteur');

        $id = $this->withToken($vendeur)->postJson('/api/market', ['kind' => 'weapon', 'key' => 'katana', 'level' => 3, 'qty' => 1, 'gold' => 500, 'power' => 20])
            ->assertCreated()->assertJsonPath('listing.seller', 'Vendeur')->json('listing.id');
        $this->app['auth']->forgetGuards();

        // l'acheteur voit l'annonce, le vendeur ne la voit pas dans « à acheter » mais dans « mes ventes »
        $this->withToken($acheteur)->getJson('/api/market')->assertOk()
            ->assertJsonPath('listings.0.key', 'katana')->assertJsonPath('listings.0.level', 3)->assertJsonPath('listings.0.gold', 500);
        $this->app['auth']->forgetGuards();
        $this->withToken($vendeur)->getJson('/api/market')->assertJsonCount(0, 'listings')->assertJsonPath('mine.0.id', $id);
        $this->app['auth']->forgetGuards();

        $this->withToken($vendeur)->postJson("/api/market/{$id}/buy")->assertStatus(422);
        $this->app['auth']->forgetGuards();
        $this->withToken($acheteur)->postJson("/api/market/{$id}/buy")->assertOk()->assertJsonPath('listing.buyer', 'Acheteur');
        $this->app['auth']->forgetGuards();
        // un objet ne se vend qu'une fois
        $this->withToken($acheteur)->postJson("/api/market/{$id}/buy")->assertStatus(409);
        $this->app['auth']->forgetGuards();

        // le vendeur récupère ses gains une seule fois
        $this->withToken($vendeur)->postJson('/api/market/claim')->assertOk()->assertJsonPath('gold', 500)->assertJsonPath('power', 20);
        $this->app['auth']->forgetGuards();
        $this->withToken($vendeur)->postJson('/api/market/claim')->assertOk()->assertJsonPath('gold', 0)->assertJsonCount(0, 'sold');
    }

    public function test_retirer_un_objet_et_limites(): void
    {
        $vendeur = $this->player('Vendeur');
        $id = $this->withToken($vendeur)->postJson('/api/market', ['kind' => 'ore', 'key' => 'mithril', 'qty' => 10, 'gold' => 100, 'power' => 0])->json('listing.id');
        $this->withToken($vendeur)->postJson("/api/market/{$id}/cancel")->assertOk()->assertJsonPath('listing.status', 'cancelled');
        $this->withToken($vendeur)->postJson("/api/market/{$id}/cancel")->assertStatus(409);
        $this->withToken($vendeur)->postJson('/api/market', ['kind' => 'monture', 'key' => 'x', 'qty' => 1, 'gold' => 1, 'power' => 0])->assertStatus(422);
        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->getJson('/api/market')->assertStatus(401);
    }
}
