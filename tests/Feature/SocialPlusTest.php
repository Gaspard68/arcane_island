<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** 2.209 : signaler un joueur, prix moyens du marché, prêts avec intérêts de retard, coffre partagé, statut des amis. */
class SocialPlusTest extends TestCase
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

    private function id(string $pseudo): int
    {
        return (int) DB::table('users')->where('pseudo', $pseudo)->value('id');
    }

    private function friends(string $a, string $b): void
    {
        $this->as($a)->postJson('/api/mp/hello');
        $this->as($b)->postJson('/api/mp/hello');
        $this->as($a)->postJson('/api/mp/friends', ['pseudo' => 'Bob'])->assertCreated();
        $req = $this->as($b)->getJson('/api/mp/friends')->json('incoming.0.id');
        $this->as($b)->postJson("/api/mp/friends/{$req}/accept")->assertOk();
    }

    public function test_signaler_un_joueur_et_les_admins_le_traitent(): void
    {
        $g = $this->player('Gaspard');
        $a = $this->player('Alice');
        $this->player('Bob');
        $this->as($a)->postJson('/api/report', ['pseudo' => 'Alice', 'reason' => 'spam'])->assertStatus(422);
        $this->as($a)->postJson('/api/report', ['pseudo' => 'Personne', 'reason' => 'spam'])->assertStatus(404);
        $this->as($a)->postJson('/api/report', ['pseudo' => 'bob', 'reason' => 'pasbien'])->assertStatus(422);
        $this->as($a)->postJson('/api/report', ['pseudo' => 'bob', 'reason' => 'insultes', 'details' => ' Il m’insulte '])->assertCreated()->assertJsonPath('updated', false);
        $this->as($a)->postJson('/api/report', ['pseudo' => 'Bob', 'reason' => 'triche', 'details' => ''])->assertOk()->assertJsonPath('updated', true);

        $this->as($a)->getJson('/api/admin/reports')->assertStatus(403);
        $r = $this->as($g)->getJson('/api/admin/reports')->assertOk()->assertJsonPath('open', 1)
            ->assertJsonPath('reports.0.target', 'Bob')->assertJsonPath('reports.0.reporter', 'Alice')->assertJsonPath('reports.0.reason', 'triche')
            ->assertJsonPath('reports.0.details', null)->json('reports.0');
        $this->as($a)->postJson("/api/admin/reports/{$r['id']}/close")->assertStatus(403);
        $this->as($g)->postJson('/api/admin/reports/999/close')->assertStatus(404);
        $this->as($g)->postJson("/api/admin/reports/{$r['id']}/close")->assertOk();
        $this->as($g)->getJson('/api/admin/reports')->assertJsonPath('open', 0)->assertJsonPath('reports.0.status', 'closed')->assertJsonPath('reports.0.handled_by', 'Gaspard');
        $this->assertSame('signalement_traite', DB::table('admin_logs')->value('action'));

        // 10 signalements au plus par jour
        for ($i = 0; $i <= 9; $i++) { // (créés directement : l'inscription est limitée à 10 par minute)
            DB::table('users')->insert(['name' => 'Cible'.$i, 'email' => 'c'.$i.'@x.test', 'pseudo' => 'Cible'.$i, 'password' => 'x', 'created_at' => now(), 'updated_at' => now()]);
        }
        for ($i = 0; $i < 9; $i++) {
            $this->as($a)->postJson('/api/report', ['pseudo' => 'Cible'.$i, 'reason' => 'autre'])->assertCreated();
        }
        $this->as($a)->postJson('/api/report', ['pseudo' => 'Cible9', 'reason' => 'autre'])->assertStatus(429);
    }

    public function test_signalement_avec_le_tchat_et_mes_signalements(): void
    {
        $g = $this->player('Gaspard');
        DB::table('users')->where('pseudo', 'Gaspard')->update(['is_admin' => true]);
        $a = $this->player('Alice');
        $c = $this->player('Chloe');
        $b = $this->player('Bob');
        foreach (['t’es nul', 'je triche', 'encore'] as $text) {
            $this->as($b)->postJson('/api/mp/chat', ['text' => $text])->assertCreated();
        }
        $this->as($a)->postJson('/api/report', ['pseudo' => 'Bob', 'reason' => 'insultes', 'chat' => array_fill(0, 16, 'x')])->assertStatus(422);
        $this->as($a)->postJson('/api/report', ['pseudo' => 'Bob', 'reason' => 'insultes', 'chat' => [' Bob : t’es nul ', '', 'Bob : inventé', 'Bob : je triche']])->assertCreated(); // « inventé » : Bob ne l'a jamais écrit
        $this->as($c)->postJson('/api/report', ['pseudo' => 'Bob', 'reason' => 'triche'])->assertCreated();
        $this->as($a)->getJson('/api/report/mine')->assertOk()->assertJsonPath('reports.0.target', 'Bob')->assertJsonPath('reports.0.status', 'open')->assertJsonPath('reports.0.done_at', null);

        $r = $this->as($g)->getJson('/api/admin/reports')->assertOk()->assertJsonPath('open', 2)->json('reports');
        $alice = collect($r)->firstWhere('reporter', 'Alice');
        $this->assertSame(['Bob : t’es nul', 'Bob : je triche'], $alice['chat']);
        $this->assertSame(2, $alice['against']);
        $this->assertSame([], collect($r)->firstWhere('reporter', 'Chloe')['chat']);

        // mis à jour : le nouveau tchat remplace l'ancien
        $this->as($a)->postJson('/api/report', ['pseudo' => 'Bob', 'reason' => 'insultes', 'chat' => ['Bob : encore']])->assertOk()->assertJsonPath('updated', true);
        $this->assertSame(['Bob : encore'], collect($this->as($g)->getJson('/api/admin/reports')->json('reports'))->firstWhere('reporter', 'Alice')['chat']);

        $this->as($g)->postJson("/api/admin/reports/{$alice['id']}/close")->assertOk();
        $this->as($a)->getJson('/api/report/mine')->assertJsonPath('reports.0.status', 'closed');
        $this->assertIsInt($this->as($a)->getJson('/api/report/mine')->json('reports.0.done_at'));
        $this->assertSame(1, collect($this->as($g)->getJson('/api/admin/reports')->json('reports'))->firstWhere('reporter', 'Chloe')['against']);
        $this->as($this->player('Zoe'))->getJson('/api/report/mine')->assertOk()->assertJsonCount(0, 'reports');
    }

    public function test_prix_moyens_du_marche(): void
    {
        $a = $this->player('Alice');
        $alice = $this->id('Alice');
        DB::table('market_listings')->insert([
            ['seller_id' => $alice, 'kind' => 'ore', 'item_key' => 'fer', 'qty' => 10, 'price_gold' => 100, 'status' => 'sold', 'sold_at' => now()->subDay(), 'created_at' => now(), 'updated_at' => now()],
            ['seller_id' => $alice, 'kind' => 'ore', 'item_key' => 'fer', 'qty' => 10, 'price_gold' => 300, 'status' => 'sold', 'sold_at' => now()->subDays(40), 'created_at' => now(), 'updated_at' => now()],
            ['seller_id' => $alice, 'kind' => 'ore', 'item_key' => 'or', 'qty' => 1, 'price_gold' => 999, 'status' => 'active', 'sold_at' => null, 'created_at' => now(), 'updated_at' => now()],
        ]);
        DB::table('stalls')->insert([
            ['seller_id' => $alice, 'seller_pseudo' => 'Alice', 'kind' => 'ore', 'key' => 'fer', 'qty' => 10, 'label' => 'Fer', 'price' => 200, 'sold_at' => now(), 'created_at' => now(), 'updated_at' => now()],
            ['seller_id' => $alice, 'seller_pseudo' => 'Alice', 'kind' => 'res', 'key' => 'bois', 'qty' => 4, 'label' => 'Bois', 'price' => 10, 'sold_at' => null, 'created_at' => now(), 'updated_at' => now()],
        ]);
        $r = $this->as($a)->getJson('/api/market/prices')->assertOk()->assertJsonCount(1, 'prices')
            ->assertJsonPath('prices.0.key', 'fer')->assertJsonPath('prices.0.n', 2);
        $this->assertEquals(15, $r->json('prices.0.avg'));
    }

    public function test_pret_avec_interets_de_retard(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($b)->postJson('/api/loans', ['pseudo' => 'Bob', 'amount' => 10, 'days' => 2])->assertStatus(422);
        $id = $this->as($b)->postJson('/api/loans', ['pseudo' => 'alice', 'amount' => 1000])->assertCreated()->json('id'); // 2.224 : sans nombre de jours
        $due = now()->addDays(2)->startOfSecond()->getTimestampMs();
        $this->as($a)->getJson('/api/loans')->assertJsonPath('loans.0.role', 'lender')->assertJsonPath('loans.0.other', 'Bob')->assertJsonPath('loans.0.status', 'asked');
        $this->as($b)->postJson("/api/loans/{$id}/take")->assertStatus(409);
        $this->as($b)->postJson("/api/loans/{$id}/answer", ['accept' => true, 'due' => $due])->assertStatus(404); // ce n'est pas lui qui prête

        // un admin a retiré le droit de donner : impossible de prêter
        DB::table('users')->where('pseudo', 'Alice')->update(['blocked' => json_encode(['donner'])]);
        $this->as($a)->postJson("/api/loans/{$id}/answer", ['accept' => true, 'due' => $due])->assertStatus(403);
        DB::table('users')->where('pseudo', 'Alice')->update(['blocked' => null]);

        // le prêteur choisit la date limite : obligatoire, entre 1 heure et 60 jours
        $this->as($a)->postJson("/api/loans/{$id}/answer", ['accept' => true])->assertStatus(422);
        $this->as($a)->postJson("/api/loans/{$id}/answer", ['accept' => true, 'due' => now()->addMinutes(10)->getTimestampMs()])->assertStatus(422);
        $this->as($a)->postJson("/api/loans/{$id}/answer", ['accept' => true, 'due' => now()->addDays(61)->getTimestampMs()])->assertStatus(422);
        $this->as($a)->postJson("/api/loans/{$id}/answer", ['accept' => true, 'due' => $due])->assertOk()->assertJsonPath('pay', 1000);
        $this->as($a)->getJson('/api/loans')->assertJsonPath('loans.0.days', 2)->assertJsonPath('loans.0.due_at', $due);
        $this->as($a)->postJson("/api/loans/{$id}/answer", ['accept' => false])->assertStatus(409);
        $this->as($b)->getJson('/api/loans')->assertJsonPath('loans.0.to_take', 1000)->assertJsonPath('loans.0.interest_due', 0)->assertJsonPath('loans.0.per_day', 5);
        $this->as($b)->postJson("/api/loans/{$id}/take")->assertOk()->assertJsonPath('gold', 1000);
        $this->as($b)->postJson("/api/loans/{$id}/take")->assertStatus(409);

        $this->as($b)->postJson("/api/loans/{$id}/repay", ['amount' => 400])->assertOk()->assertJsonPath('paid', 400)->assertJsonPath('done', false);
        $this->as($b)->postJson("/api/loans/{$id}/interest", ['amount' => 50])->assertOk()->assertJsonPath('paid', 0); // pas encore en retard

        // 2 jours et 1 heure plus tard : la date limite est passée depuis 1 h → 1 jour d'intérêts (0,5 % de 1000 = 5 $)
        $this->travel(49)->hours();
        $this->as($b)->getJson('/api/loans')->assertJsonPath('loans.0.interest_due', 5)->assertJsonPath('loans.0.owed', 600);
        $this->travel(24)->hours();
        $this->as($b)->getJson('/api/loans')->assertJsonPath('loans.0.interest_due', 10);
        $this->as($b)->postJson("/api/loans/{$id}/interest", ['amount' => 7])->assertOk()->assertJsonPath('paid', 7);
        $this->as($b)->postJson("/api/loans/{$id}/repay", ['amount' => 5000])->assertOk()->assertJsonPath('paid', 600)->assertJsonPath('done', true);
        $this->as($b)->postJson("/api/loans/{$id}/repay", ['amount' => 1])->assertStatus(409);
        // remboursé : les intérêts s'arrêtent
        $this->travel(72)->hours();
        $this->as($b)->getJson('/api/loans')->assertJsonPath('loans.0.interest_total', 10)->assertJsonPath('loans.0.interest_due', 3);
        $this->as($b)->postJson("/api/loans/{$id}/interest", ['amount' => 100])->assertOk()->assertJsonPath('paid', 3);

        $this->as($a)->getJson('/api/loans')->assertJsonPath('loans.0.pending', 1010);
        $this->as($a)->postJson('/api/loans/claim')->assertOk()->assertJsonPath('gold', 1010);
        $this->as($a)->postJson('/api/loans/claim')->assertOk()->assertJsonPath('gold', 0);
    }

    public function test_pret_refuse_annule_et_demandes_limitees(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $ids = [];
        for ($i = 0; $i < 5; $i++) {
            $ids[] = $this->as($b)->postJson('/api/loans', ['pseudo' => 'Alice', 'amount' => 100, 'days' => 1])->assertCreated()->json('id');
        }
        $this->as($b)->postJson('/api/loans', ['pseudo' => 'Alice', 'amount' => 100, 'days' => 1])->assertStatus(429);
        $this->as($a)->postJson("/api/loans/{$ids[0]}/answer", ['accept' => false])->assertOk()->assertJsonPath('status', 'refused');
        $this->as($b)->postJson("/api/loans/{$ids[1]}/cancel")->assertOk();
        $this->as($b)->postJson("/api/loans/{$ids[1]}/cancel")->assertStatus(409);
        $this->as($a)->postJson("/api/loans/{$ids[2]}/cancel")->assertStatus(404);
        $this->as($b)->getJson('/api/loans')->assertJsonPath('loans.4.status', 'refused')->assertJsonPath('loans.4.to_take', 0);
    }

    public function test_coffre_partage_entre_amis(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->player('Zed');
        $this->as($a)->getJson('/api/coffre/Bob')->assertStatus(403); // pas encore amis
        $this->as($a)->getJson('/api/coffre/Zed')->assertStatus(403);
        $this->friends($a, $b);
        $this->as($a)->getJson('/api/coffre/Bob')->assertOk()->assertJsonPath('items', [])->assertJsonPath('slots', 40);

        $this->as($a)->postJson('/api/coffre/Bob/put', ['kind' => 'ore', 'key' => 'fer', 'qty' => 5, 'label' => 'Fer'])->assertOk()->assertJsonPath('items.0.qty', 5)->assertJsonPath('items.0.by', 'Alice');
        $this->as($b)->postJson('/api/coffre/Alice/put', ['kind' => 'ore', 'key' => 'fer', 'qty' => 3])->assertOk()->assertJsonPath('items.0.qty', 8)->assertJsonPath('items.0.by', 'Bob');
        $this->as($b)->postJson('/api/coffre/Alice/put', ['kind' => 'lune', 'key' => 'fer', 'qty' => 3])->assertStatus(422);
        $this->as($b)->getJson('/api/coffre/Alice')->assertJsonCount(1, 'items');

        $this->as($b)->postJson('/api/coffre/Alice/take', ['kind' => 'ore', 'key' => 'fer', 'qty' => 6])->assertOk()->assertJsonPath('taken', 6)->assertJsonPath('items.0.qty', 2);
        $this->as($a)->postJson('/api/coffre/Bob/take', ['kind' => 'ore', 'key' => 'fer', 'qty' => 9])->assertOk()->assertJsonPath('taken', 2)->assertJsonPath('items', []);
        $this->as($a)->postJson('/api/coffre/Bob/take', ['kind' => 'ore', 'key' => 'fer', 'qty' => 1])->assertStatus(409);

        // objets interdits par un admin, ou droit de donner retiré
        DB::table('users')->where('pseudo', 'Alice')->update(['blocked_items' => json_encode(['donner' => ['ore:or']])]);
        $this->as($a)->postJson('/api/coffre/Bob/put', ['kind' => 'ore', 'key' => 'or', 'qty' => 1])->assertStatus(403);
        DB::table('users')->where('pseudo', 'Alice')->update(['blocked_items' => null, 'blocked' => json_encode(['donner'])]);
        $this->as($a)->postJson('/api/coffre/Bob/put', ['kind' => 'ore', 'key' => 'fer', 'qty' => 1])->assertStatus(403);
        DB::table('users')->where('pseudo', 'Alice')->update(['blocked' => null]);

        // 40 cases au plus
        for ($i = 0; $i < 40; $i++) {
            $this->as($a)->postJson('/api/coffre/Bob/put', ['kind' => 'weapon', 'key' => 'epee', 'level' => $i + 1, 'qty' => 1])->assertOk();
        }
        $this->as($a)->postJson('/api/coffre/Bob/put', ['kind' => 'weapon', 'key' => 'epee', 'level' => 41, 'qty' => 1])->assertStatus(409);
    }

    public function test_statut_des_amis(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($a)->postJson('/api/mp/hello');
        $this->as($b)->postJson('/api/mp/hello');
        $this->friends($a, $b);
        $this->as($b)->postJson('/api/mp/sync', ['world' => 'plaines', 'state' => ['x' => 1, 'z' => 2, 'st' => 'dnd']])->assertOk();
        $this->as($a)->getJson('/api/mp/friends')->assertJsonPath('friends.0.status', 'dnd');
        $this->as($b)->postJson('/api/mp/sync', ['world' => 'plaines', 'state' => ['x' => 1, 'z' => 2, 'st' => 'pirate']])->assertOk();
        $this->as($a)->getJson('/api/mp/friends')->assertJsonPath('friends.0.status', 'on');
    }
}
