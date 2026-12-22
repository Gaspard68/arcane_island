<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class MarketTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        $this->rich($pseudo);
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

    /** 2.75 : un joueur expulsé ne perd pas les objets de son stand : invisibles pendant son absence, rendus à sa reconnexion (30 fois) */
    public function test_expulse_retrouve_les_objets_de_son_stand_30_fois(): void
    {
        $g = $this->player('Gaspard');
        $vendeur = $this->player('Vendeur');
        $acheteur = $this->player('Acheteur');
        $code = $this->as($vendeur)->postJson('/api/mp/hello')->json('session.code');
        $this->as($acheteur)->postJson('/api/mp/join', ['code' => $code])->assertOk();
        for ($i = 0; $i < 30; $i++) {
            $this->at($vendeur, 'commerce');
            $this->at($acheteur, 'commerce');
            $qty = 1 + $i;
            $this->as($vendeur)->postJson('/api/market', ['kind' => 'ore', 'key' => 'fer', 'qty' => $qty, 'gold' => 10, 'power' => 0])->assertCreated();
            $this->as($g)->postJson('/api/admin/user/Vendeur/kick')->assertOk();
            $this->assertCount(0, $this->as($acheteur)->getJson('/api/market')->json('listings'), "essai $i : stand encore visible");
            $vendeur = User::where('pseudo', 'Vendeur')->first()->createToken('jeu')->plainTextToken; // il se reconnecte (la connexion est limitée en nombre)
            $this->app['auth']->forgetGuards();
            $back = $this->as($vendeur)->postJson('/api/market/close')->assertOk()->json('returned');
            $this->assertCount(1, $back, "essai $i : objets perdus");
            $this->assertSame($qty, $back[0]['qty']);
            $this->as($vendeur)->postJson('/api/mp/join', ['code' => $code]);
        }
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

    /** 2.203 : montures et compagnons gardent leur niveau (et doré, nocturne) */
    public function test_vendre_un_compagnon_et_une_monture_avec_leur_niveau(): void
    {
        $vendeur = $this->player('Vendeur');
        $acheteur = $this->player('Acheteur');
        $code = $this->as($vendeur)->postJson('/api/mp/hello')->json('session.code');
        $this->as($acheteur)->postJson('/api/mp/join', ['code' => $code])->assertOk();
        $this->at($vendeur, 'commerce');
        $pet = $this->as($vendeur)->postJson('/api/market', ['kind' => 'pet', 'key' => 'origine_dore', 'level' => 43, 'qty' => 1, 'gold' => 9000, 'power' => 0])->assertCreated()->json('listing.id');
        $this->as($vendeur)->postJson('/api/market', ['kind' => 'mount', 'key' => 'loup_dore_nuit', 'level' => 12, 'qty' => 1, 'gold' => 5000, 'power' => 0])->assertCreated();
        $this->at($acheteur, 'commerce');
        $this->as($acheteur)->postJson("/api/market/{$pet}/buy")->assertOk()->assertJsonPath('listing.kind', 'pet')->assertJsonPath('listing.level', 43)->assertJsonPath('listing.key', 'origine_dore');
        $this->as($acheteur)->getJson('/api/market')->assertJsonPath('listings.0.key', 'loup_dore_nuit')->assertJsonPath('listings.0.level', 12);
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

    public function test_20_objets_en_vente_au_maximum(): void
    {
        $vendeur = $this->player('Vendeur');
        $this->as($vendeur)->postJson('/api/mp/hello');
        $this->at($vendeur, 'commerce');
        for ($i = 0; $i < 20; $i++) {
            $this->as($vendeur)->postJson('/api/market', ['kind' => 'ore', 'key' => 'fer', 'qty' => 1 + $i, 'gold' => 5, 'power' => 0])->assertCreated();
        }
        $this->as($vendeur)->postJson('/api/market', ['kind' => 'ore', 'key' => 'or', 'qty' => 1, 'gold' => 5, 'power' => 0])
            ->assertStatus(422)->assertJsonPath('message', 'Tu as déjà 20 objets en vente : retires-en un d’abord.');
        $this->assertSame(20, DB::table('market_listings')->where('status', 'active')->count());
        // en retirer un libère une place
        $id = DB::table('market_listings')->value('id');
        $this->as($vendeur)->postJson("/api/market/{$id}/cancel")->assertOk();
        $this->as($vendeur)->postJson('/api/market', ['kind' => 'ore', 'key' => 'or', 'qty' => 1, 'gold' => 5, 'power' => 0])->assertCreated();
    }

    public function test_retirer_un_objet_de_son_stand(): void
    {
        $vendeur = $this->player('Vendeur');
        $acheteur = $this->player('Acheteur');
        $code = $this->as($vendeur)->postJson('/api/mp/hello')->json('session.code');
        $this->as($acheteur)->postJson('/api/mp/join', ['code' => $code])->assertOk();
        $this->at($vendeur, 'commerce');
        $this->at($acheteur, 'commerce');
        $id = $this->as($vendeur)->postJson('/api/market', ['kind' => 'potion', 'key' => 'potion', 'qty' => 3, 'gold' => 10, 'power' => 0])->assertCreated()->json('listing.id');
        $vendu = $this->as($vendeur)->postJson('/api/market', ['kind' => 'ore', 'key' => 'fer', 'qty' => 1, 'gold' => 10, 'power' => 0])->assertCreated()->json('listing.id');
        $this->as($acheteur)->postJson("/api/market/{$id}/cancel")->assertStatus(409); // pas son objet
        $this->as($vendeur)->postJson("/api/market/{$id}/cancel")->assertOk()->assertJsonPath('listing.id', $id)->assertJsonPath('listing.key', 'potion')->assertJsonPath('listing.qty', 3);
        $this->assertDatabaseHas('market_listings', ['id' => $id, 'status' => 'cancelled', 'returned' => true]);
        $this->as($vendeur)->postJson("/api/market/{$id}/cancel")->assertStatus(409); // déjà retiré
        $this->as($acheteur)->getJson('/api/market')->assertJsonCount(1, 'listings')->assertJsonPath('listings.0.key', 'fer');
        // un objet déjà acheté ne peut plus être retiré
        $this->as($acheteur)->postJson("/api/market/{$vendu}/buy")->assertOk();
        $this->as($vendeur)->postJson("/api/market/{$vendu}/cancel")->assertStatus(409)->assertJsonPath('message', 'Cet objet n’est plus en vente (il a peut-être été acheté).');
        $this->as($vendeur)->postJson('/api/market/99999/cancel')->assertStatus(409);
    }
}
