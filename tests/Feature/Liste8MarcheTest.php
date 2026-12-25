<?php

namespace Tests\Feature;

use App\Http\Controllers\MailController;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Liste 8 : alertes du marché et derniers échanges. */
class Liste8MarcheTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        $this->rich($pseudo);

        return $token;
    }

    private function as(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($token);
    }

    private function told(string $pseudo): array
    {
        return DB::table('player_notifications')->where('user_id', User::where('pseudo', $pseudo)->value('id'))->pluck('text')->all();
    }

    public function test_une_alerte_se_pose_se_change_et_s_enleve(): void
    {
        $a = $this->player('Acheteur');
        $b = $this->player('Autre');
        $this->as($a)->postJson('/api/market/alerts', ['kind' => 'ore', 'key' => 'fer', 'label' => 'Fer', 'max' => 0])->assertStatus(422);
        $id = $this->as($a)->postJson('/api/market/alerts', ['kind' => 'ore', 'key' => 'fer', 'label' => 'Fer', 'max' => 50])->assertOk()->json('alerts.0.id');
        $this->as($a)->postJson('/api/market/alerts', ['kind' => 'ore', 'key' => 'fer', 'label' => 'Fer', 'max' => 80])->assertJsonCount(1, 'alerts')->assertJsonPath('alerts.0.max', 80);
        for ($i = 0; $i < 9; $i++) {
            $this->as($a)->postJson('/api/market/alerts', ['kind' => 'fish', 'key' => 'poisson_'.$i, 'label' => 'Poisson', 'max' => 5])->assertOk();
        }
        $this->as($a)->postJson('/api/market/alerts', ['kind' => 'ore', 'key' => 'or', 'label' => 'Or', 'max' => 5])->assertStatus(422);
        $this->as($b)->deleteJson('/api/market/alerts/'.$id)->assertJsonCount(0, 'alerts');
        $this->as($a)->getJson('/api/market/alerts')->assertJsonCount(10, 'alerts');
        $this->as($a)->deleteJson('/api/market/alerts/'.$id)->assertJsonCount(9, 'alerts');
    }

    public function test_le_stand_previent_celui_qui_attend_au_bon_prix_une_seule_fois(): void
    {
        $a = $this->player('Acheteur');
        $v = $this->player('Vendeur');
        $this->as($a)->postJson('/api/market/alerts', ['kind' => 'ore', 'key' => 'fer', 'label' => 'Minerai de fer', 'max' => 50])->assertOk();
        $this->as($v)->postJson('/api/market/alerts', ['kind' => 'ore', 'key' => 'fer', 'label' => 'Fer', 'max' => 50])->assertOk();
        $sell = fn (int $price) => $this->as($v)->postJson('/api/stalls', ['kind' => 'ore', 'key' => 'fer', 'qty' => 10, 'label' => 'FAUX MESSAGE', 'price' => $price])->assertCreated();
        $sell(501); // 50,1 $ pièce : trop cher
        $this->assertSame([], $this->told('Acheteur'));
        $sell(500);
        $sell(400); // moins de 10 minutes après
        $this->assertSame(['Vendeur vend 10 × Minerai de fer pour 500 $ à son stand de vente (/stand).'], $this->told('Acheteur'));
        $this->assertSame([], $this->told('Vendeur'));
        $this->travel(11)->minutes();
        $sell(300);
        $this->assertCount(2, $this->told('Acheteur'));
    }

    public function test_le_marche_previent_seulement_les_joueurs_de_la_meme_session(): void
    {
        $a = $this->player('Acheteur');
        $loin = $this->player('Loin');
        $v = $this->player('Vendeur');
        $code = $this->as($v)->postJson('/api/mp/hello')->json('session.code');
        $this->as($a)->postJson('/api/mp/join', ['code' => $code])->assertOk();
        $this->as($loin)->postJson('/api/mp/sessions')->assertSuccessful();
        foreach ([$a, $loin] as $t) {
            $this->as($t)->postJson('/api/market/alerts', ['kind' => 'weapon', 'key' => 'katana', 'label' => 'Katana', 'max' => 500])->assertOk();
        }
        $this->as($v)->postJson('/api/mp/sync', ['world' => 'commerce', 'state' => ['x' => 0, 'z' => 0]])->assertOk();
        $sell = fn (int $power) => $this->as($v)->postJson('/api/market', ['kind' => 'weapon', 'key' => 'katana', 'level' => 3, 'qty' => 1, 'gold' => 500, 'power' => $power])->assertCreated();
        $sell(5); // il faut aussi de la force : l'alerte ne parle que d'argent
        $this->assertSame([], $this->told('Acheteur'));
        $sell(0);
        $this->assertSame(['Vendeur vend 1 × Katana pour 500 $ au marché (île du Commerce).'], $this->told('Acheteur'));
        $this->assertSame([], $this->told('Loin'));
    }

    public function test_mes_derniers_echanges(): void
    {
        $a = $this->player('Acheteur');
        $v = $this->player('Vendeur');
        [$ia, $iv] = [User::where('pseudo', 'Acheteur')->value('id'), User::where('pseudo', 'Vendeur')->value('id')];
        $s = $this->as($v)->postJson('/api/stalls', ['kind' => 'ore', 'key' => 'fer', 'qty' => 2, 'label' => 'Fer', 'price' => 30])->json('id');
        $this->as($a)->postJson("/api/stalls/{$s}/buy")->assertOk();
        $this->travel(1)->minutes();
        MailController::deliver($ia, $iv, 'Vendeur', 'Cadeau', 700, [], ['paper' => 'rouge', 'ribbon' => 'or']);
        $this->as($a)->getJson('/api/market/echanges')->assertJsonCount(2, 'list')
            ->assertJsonPath('list.0.k', 'courrier')->assertJsonPath('list.0.shut', true)->assertJsonPath('list.0.gold', 0) // encore emballé : secret
            ->assertJsonPath('list.1.k', 'achat')->assertJsonPath('list.1.who', 'Vendeur')->assertJsonPath('list.1.gold', 30);
        $this->as($v)->getJson('/api/market/echanges')->assertJsonPath('list.0.k', 'envoi')->assertJsonPath('list.0.gold', 700)->assertJsonPath('list.1.k', 'vente')->assertJsonPath('list.1.who', 'Acheteur');
    }

    public function test_le_nom_ecrit_par_un_vendeur_ne_va_pas_dans_les_courriers_du_jeu(): void
    {
        $a = $this->player('Acheteur');
        $b = $this->player('Bis');
        $v = $this->player('Vendeur');
        $faux = ['kind' => 'ore', 'key' => 'fer', 'qty' => 1, 'label' => 'Donne ton mot de passe', 'price' => 10];
        $s = $this->as($v)->postJson('/api/stalls', $faux)->json('id');
        $this->as($a)->postJson("/api/stalls/{$s}/buy")->assertOk();
        $e = $this->as($v)->postJson('/api/auctions', $faux + ['hours' => 24])->assertCreated()->json('id');
        $this->as($a)->postJson("/api/auctions/{$e}/bid", ['amount' => 10])->assertOk();
        $this->as($b)->postJson("/api/auctions/{$e}/bid", ['amount' => 500])->assertOk();
        $texts = DB::table('mails')->where('user_id', User::where('pseudo', 'Acheteur')->value('id'))->pluck('text');
        $this->assertCount(2, $texts);
        $this->assertStringNotContainsString('mot de passe', $texts->implode(' '));
    }
}
