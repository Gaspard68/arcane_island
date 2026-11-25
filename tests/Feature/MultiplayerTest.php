<?php

namespace Tests\Feature;

use App\Http\Controllers\MultiplayerController;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class MultiplayerTest extends TestCase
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

    private function sync(string $token, string $world, array $state = [], int $since = 0)
    {
        return $this->as($token)->postJson('/api/mp/sync', ['world' => $world, 'state' => $state + ['x' => 1, 'z' => 2, 'rot' => 0, 'hp' => 100, 'max' => 100], 'chat_since' => $since])->assertOk();
    }

    public function test_session_code_rejoindre_voir_les_autres_et_discuter(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $s = $this->as($a)->postJson('/api/mp/hello')->assertOk()->json('session');
        $this->assertSame('Session de Alice', $s['name']);
        $this->assertTrue($s['public']); // 2.43 : publique tout de suite
        $this->as($a)->postJson('/api/mp/session/visibility', ['public' => false])->assertOk()->assertJsonPath('session.public', false); // Alice la rend privée
        $this->assertSame(6, strlen($s['code']));

        // une session privée ne se rejoint qu'avec son code
        $this->as($b)->postJson('/api/mp/join', ['id' => $s['id']])->assertStatus(404);
        $this->as($b)->postJson('/api/mp/join', ['code' => 'ZZZZZZ'])->assertStatus(404);
        $this->as($b)->postJson('/api/mp/join', ['code' => strtolower($s['code'])])->assertOk()->assertJsonPath('session.id', $s['id']);

        $this->sync($a, 'plaines', ['o' => 'base']);
        $this->sync($b, 'plaines')->assertJsonPath('players.0.pseudo', 'Alice')->assertJsonPath('players.0.world', 'plaines')->assertJsonPath('players.0.o', 'base');

        $this->as($a)->postJson('/api/mp/chat', ['text' => 'Salut <b>Bob</b> !'])->assertCreated();
        $this->sync($b, 'plaines')->assertJsonPath('chat.0.pseudo', 'Alice')->assertJsonPath('chat.0.text', 'Salut <b>Bob</b> !');

        // le code change toutes les 15 minutes ; l'ancien reste valable 15 min de plus, puis il est refusé
        $this->as($b)->postJson('/api/mp/sessions')->assertOk(); // Bob part dans sa propre session
        $this->travel(16)->minutes();
        $newCode = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->assertNotSame($s['code'], $newCode);
        $this->as($b)->postJson('/api/mp/join', ['code' => ' '.strtolower($s['code']).' '])->assertOk()->assertJsonPath('session.id', $s['id']);
        $this->as($b)->postJson('/api/mp/sessions')->assertOk();
        $this->travel(16)->minutes();
        $this->as($a)->postJson('/api/mp/hello');
        $this->as($b)->postJson('/api/mp/join', ['code' => $s['code']])->assertStatus(404);
        $this->travel(-32)->minutes();

        // privée : elle n'apparaît pas dans la liste ; rendue publique, tout le monde la voit et la rejoint d'un bouton
        $c = $this->player('Chloe');
        $this->sync($a, 'plaines');
        $this->as($c)->getJson('/api/mp/sessions')->assertJsonMissing(['id' => $s['id'], 'mine' => false]);
        $this->as($c)->postJson('/api/mp/session/visibility', ['public' => true])->assertOk(); // sa propre session
        $codeA = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $codeA])->assertOk();
        $this->as($b)->postJson('/api/mp/session/visibility', ['public' => true])->assertStatus(403); // Bob est dans la session d'Alice : il ne l'a pas créée
        $this->as($a)->postJson('/api/mp/session/visibility', ['public' => true])->assertOk()->assertJsonPath('session.public', true);
        $this->sync($a, 'plaines');
        $this->as($c)->getJson('/api/mp/sessions')->assertJsonFragment(['id' => $s['id'], 'name' => 'Session de Alice', 'owner' => 'Alice']);
        $this->as($c)->postJson('/api/mp/join', ['id' => $s['id']])->assertOk()->assertJsonPath('session.id', $s['id']);
    }

    public function test_table_d_echange_de_la_base(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $s = $this->as($a)->postJson('/api/mp/hello')->json('session');
        $this->as($b)->postJson('/api/mp/join', ['code' => $s['code']])->assertOk();
        $aliceId = DB::table('users')->where('pseudo', 'Alice')->value('id');
        // Bob est invité dans la Base d'Alice : même monde « base@id », assis à la table 100
        $this->sync($a, 'base@'.$aliceId, ['table' => 100]);
        $r = $this->sync($b, 'base@'.$aliceId, ['table' => 100]);
        $this->assertNotNull($r->json('trade'));
        $this->assertSame('Alice', $r->json('trade.partner'));
        // dans deux Bases différentes : pas d'échange
        $c = $this->player('Chloe');
        $this->as($c)->postJson('/api/mp/join', ['code' => $s['code']])->assertOk();
        $this->assertNull($this->sync($c, 'base@999', ['table' => 100])->json('trade'));
    }

    public function test_acheter_a_la_table_sans_rien_vendre(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $s = $this->as($a)->postJson('/api/mp/hello')->json('session');
        $this->as($b)->postJson('/api/mp/join', ['code' => $s['code']])->assertOk();
        $aliceId = DB::table('users')->where('pseudo', 'Alice')->value('id');
        $this->sync($a, 'base@'.$aliceId, ['table' => 100]);
        $id = $this->sync($b, 'base@'.$aliceId, ['table' => 100])->json('trade.id');
        // Alice vend une épée contre 500 $ ; Bob paie seulement, sans rien vendre
        $this->as($a)->postJson("/api/mp/trade/$id", ['gold' => 0, 'power' => 0, 'items' => [['kind' => 'weapon', 'key' => 'epee', 'level' => 1, 'qty' => 1]]])->assertOk();
        $this->as($b)->postJson("/api/mp/trade/$id", ['gold' => 500, 'power' => 0, 'items' => []])->assertOk();
        $this->as($a)->postJson("/api/mp/trade/$id/ok", ['ok' => true])->assertOk();
        $this->as($b)->postJson("/api/mp/trade/$id/ok", ['ok' => true])->assertJsonPath('trade.status', 'done')->assertJsonPath('trade.theirs.items.0.key', 'epee');
        // et Bob peut aussi accepter un cadeau sans rien proposer du tout
        $this->as($a)->postJson("/api/mp/trade/$id/applied")->assertOk();
        $this->as($b)->postJson("/api/mp/trade/$id/applied")->assertOk();
        $this->sync($a, 'base@'.$aliceId, ['table' => 100]);
        $id2 = $this->sync($b, 'base@'.$aliceId, ['table' => 100])->json('trade.id');
        $this->assertNotSame($id, $id2);
        $this->as($a)->postJson("/api/mp/trade/$id2", ['gold' => 100, 'power' => 0])->assertOk();
        $this->as($a)->postJson("/api/mp/trade/$id2/ok", ['ok' => true])->assertOk();
        $this->as($b)->postJson("/api/mp/trade/$id2/ok", ['ok' => true])->assertJsonPath('trade.status', 'done');
    }

    public function test_achat_a_prix_fixe_en_un_clic(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $s = $this->as($a)->postJson('/api/mp/hello')->json('session');
        $this->as($b)->postJson('/api/mp/join', ['code' => $s['code']])->assertOk();
        $aliceId = DB::table('users')->where('pseudo', 'Alice')->value('id');
        $this->sync($a, 'base@'.$aliceId, ['table' => 100]);
        $id = $this->sync($b, 'base@'.$aliceId, ['table' => 100])->json('trade.id');
        // Alice met une épée en vente à 300 $
        $this->as($a)->postJson("/api/mp/trade/$id", ['gold' => 0, 'power' => 0, 'ask_gold' => 300, 'items' => [['kind' => 'weapon', 'key' => 'epee', 'level' => 1, 'qty' => 1], ['kind' => 'mount', 'key' => 'loup', 'qty' => 1]]])->assertOk();
        // payer moins que le prix ne conclut rien
        $this->as($b)->postJson("/api/mp/trade/$id", ['gold' => 200, 'power' => 0])->assertOk();
        $this->as($b)->postJson("/api/mp/trade/$id/ok", ['ok' => true])->assertJsonPath('trade.status', 'open');
        // payer le prix et accepter : achat conclu sans qu'Alice reclique
        $this->as($b)->postJson("/api/mp/trade/$id", ['gold' => 300, 'power' => 0])->assertOk()->assertJsonPath('trade.theirs.ask_gold', 300);
        $this->as($b)->postJson("/api/mp/trade/$id/ok", ['ok' => true])->assertJsonPath('trade.status', 'done')->assertJsonPath('trade.theirs.items.0.key', 'epee')->assertJsonPath('trade.theirs.items.1.kind', 'mount');
    }

    public function test_etat_trop_gros_garde_la_tenue(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $s = $this->as($a)->postJson('/api/mp/hello')->json('session');
        $this->as($b)->postJson('/api/mp/join', ['code' => $s['code']])->assertOk();
        $fx = array_fill(0, 60, ['k' => 'atk', 'st' => 'slashR', 'w' => 'epee', 'i' => 1, 'x' => 1.5, 'z' => 2.5, 'r' => 0.3, 'pad' => str_repeat('a', 200)]);
        $this->sync($a, 'plaines', ['o' => 'paille', 'ss' => 2, 'ar' => 'casque:rubis:1', 'w' => 'epee', 'fx' => $fx]);
        $this->sync($b, 'plaines')->assertJsonPath('players.0.o', 'paille')->assertJsonPath('players.0.ss', 2)->assertJsonPath('players.0.ar', 'casque:rubis:1')->assertJsonMissingPath('players.0.fx');
    }

        public function test_25_joueurs_maximum_par_session(): void
    {
        $owner = $this->player('Chef');
        $s = $this->as($owner)->postJson('/api/mp/hello')->json('session');
        $now = MultiplayerController::nowMs();
        for ($i = 0; $i < 25; $i++) {
            $uid = DB::table('users')->insertGetId(['pseudo' => 'J'.$i, 'name' => 'J'.$i, 'password' => 'x', 'created_at' => now(), 'updated_at' => now()]);
            DB::table('mp_presence')->insert(['session_id' => $s['id'], 'user_id' => $uid, 'pseudo' => 'J'.$i, 'world' => 'plaines', 'state' => '{}', 'seen_at' => $now]);
        }
        $this->as($this->player('Retard'))->postJson('/api/mp/join', ['code' => $s['code']])->assertStatus(422)->assertJsonPath('message', 'Session pleine (25 joueurs maximum).');
    }

    public function test_arene_le_gagnant_remporte_les_mises(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code]);

        $this->sync($a, 'plaines');
        $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 100, 'power' => 0]])->assertStatus(422); // pas sur l'île
        $this->sync($a, 'arene');
        $this->sync($b, 'arene');
        $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 0, 'power' => 0]])->assertStatus(422); // mise vide
        $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 100, 'power' => 5]])->assertCreated();
        $this->as($b)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 50, 'power' => 0, 'item' => ['kind' => 'weapon', 'key' => 'katana', 'level' => 2, 'qty' => 1]]])->assertCreated();

        $r = $this->sync($a, 'arene')->json('arena.round');
        $this->assertSame('fighting', $r['status']);
        $this->assertSame(150, $r['pot']['gold']);
        DB::table('arena_rounds')->update(['starts_at' => 0]); // compte à rebours terminé

        $bobId = DB::table('users')->where('pseudo', 'Bob')->value('id');
        $this->as($a)->postJson('/api/mp/arena/hit', ['to' => $bobId, 'dmg' => 40])->assertOk();
        $this->sync($b, 'arene')->assertJsonPath('events.0.type', 'hit')->assertJsonPath('events.0.payload.dmg', 40);

        $this->as($b)->postJson('/api/mp/arena/dead')->assertOk();
        $this->sync($a, 'arene')->assertJsonPath('arena.round.status', 'done')->assertJsonPath('arena.round.winner', 'Alice')->assertJsonPath('arena.payout', true);
        $this->as($a)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 150)->assertJsonPath('power', 5)->assertJsonPath('items.0.key', 'katana')->assertJsonPath('won', 1);
        $this->as($a)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 0);
        $this->as($b)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 0)->assertJsonPath('items', []);
    }

    public function test_arene_miser_un_animal(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code]);
        $this->sync($a, 'arene');
        $this->sync($b, 'arene');
        // Alice mise seulement un animal (la quantité est ramenée à 1), Bob mise de l'argent
        $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 0, 'power' => 0, 'item' => ['kind' => 'mount', 'key' => 'loup', 'qty' => 5]]])->assertCreated();
        $this->as($b)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 80, 'power' => 0, 'item' => ['kind' => 'mount', 'key' => 'dragon', 'qty' => 1]]])->assertCreated();
        $this->sync($a, 'arene')->assertJsonPath('arena.round.pot.mounts', 2)->assertJsonPath('arena.round.pot.items', 0);
        DB::table('arena_rounds')->update(['starts_at' => 0]);
        $this->as($a)->postJson('/api/mp/arena/dead')->assertOk();
        $this->sync($b, 'arene')->assertJsonPath('arena.round.winner', 'Bob');
        $c = $this->as($b)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 80)->json('items');
        $this->assertEqualsCanonicalizing(['loup', 'dragon'], array_column($c, 'key'));
        $this->assertSame([1, 1], array_column($c, 'qty'));
    }

    public function test_arene_deconnexion_chacun_recupere_sa_mise(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code]);
        $this->sync($a, 'arene');
        $this->sync($b, 'arene');
        $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 100, 'power' => 0]]);
        $this->as($b)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 70, 'power' => 3]]);
        $this->sync($a, 'arene')->assertJsonPath('arena.round.status', 'fighting');

        // Bob ne donne plus de nouvelles depuis 20 s
        DB::table('mp_presence')->where('pseudo', 'Bob')->update(['seen_at' => MultiplayerController::nowMs() - 20_000]);
        $this->sync($a, 'arene')->assertJsonPath('arena.round.status', 'cancelled');
        $this->as($a)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 100)->assertJsonPath('refunded', 1);
        $this->as($b)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 70)->assertJsonPath('power', 3);
    }

    public function test_table_d_echange_en_tete_a_tete(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code]);

        $this->sync($a, 'commerce', ['table' => 3])->assertJsonPath('trade', null);
        $t = $this->sync($b, 'commerce', ['table' => 3])->json('trade');
        $this->assertSame('Alice', $t['partner']);

        $this->as($a)->postJson("/api/mp/trade/{$t['id']}", ['gold' => 0, 'power' => 0, 'items' => [['kind' => 'weapon', 'key' => 'katana', 'level' => 2, 'qty' => 1]], 'note' => 'Je veux 300 $'])->assertOk();
        $this->as($b)->postJson("/api/mp/trade/{$t['id']}", ['gold' => 300, 'power' => 0, 'items' => []])->assertOk();
        $this->as($a)->postJson("/api/mp/trade/{$t['id']}/ok", ['ok' => true])->assertJsonPath('trade.status', 'open');
        $this->as($b)->postJson("/api/mp/trade/{$t['id']}/ok", ['ok' => true])->assertJsonPath('trade.status', 'done')
            ->assertJsonPath('trade.theirs.items.0.key', 'katana')->assertJsonPath('trade.mine.gold', 300);

        // l'échange terminé est renvoyé jusqu'à ce que chacun l'applique
        $this->sync($a, 'commerce', ['table' => 3])->assertJsonPath('trade.status', 'done')->assertJsonPath('trade.theirs.gold', 300);
        $this->as($a)->postJson("/api/mp/trade/{$t['id']}/applied")->assertOk();
        $this->as($b)->postJson("/api/mp/trade/{$t['id']}/applied")->assertOk();
        // toujours assis ensemble : un nouvel échange s'ouvre
        $this->assertNotSame($t['id'], $this->sync($a, 'commerce', ['table' => 3])->assertJsonPath('trade.status', 'open')->json('trade.id'));

        // se lever de la table annule un échange en cours
        $this->sync($a, 'commerce', ['table' => 5]);
        $t2 = $this->sync($b, 'commerce', ['table' => 5])->json('trade');
        $this->sync($a, 'commerce', []);
        $this->assertSame('cancelled', DB::table('mp_trades')->where('id', $t2['id'])->value('status'));
    }

    public function test_la_synchronisation_n_epuise_pas_la_limite_de_sauvegarde(): void
    {
        $a = $this->player('Alice');
        for ($i = 0; $i < 130; $i++) {
            $this->as($a)->postJson('/api/mp/sync', ['world' => 'plaines', 'state' => ['x' => $i]])->assertOk();
        }
        $this->as($a)->putJson('/api/save', ['save' => ['level' => 2], 'saved_at' => 5])->assertOk();
        $this->as($a)->postJson('/api/mp/chat', ['text' => 'toujours là'])->assertCreated();
    }

    public function test_les_sessions_vides_sont_supprimees(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $sa = $this->as($a)->postJson('/api/mp/hello')->json('session.id');
        $sb = $this->as($b)->postJson('/api/mp/hello')->json('session.id');
        $this->sync($a, 'plaines');
        $this->sync($b, 'commerce');
        $this->as($b)->postJson('/api/market', ['kind' => 'ore', 'key' => 'fer', 'qty' => 3, 'gold' => 5, 'power' => 0])->assertCreated();

        // 6 minutes plus tard, Alice est toujours là, Bob est parti en laissant un objet en vente
        $this->travel(6)->minutes();
        $this->sync($a, 'plaines');
        $this->assertSame(0, app(\App\Http\Controllers\MultiplayerController::class)->pruneEmptySessions());
        $this->assertDatabaseHas('mp_sessions', ['id' => $sa]);
        $this->assertDatabaseHas('mp_sessions', ['id' => $sb]); // gardée : l'objet de Bob y est encore

        // une fois l'objet rendu, la session vide de Bob est supprimée ; Bob en reçoit une nouvelle en revenant
        $this->as($b)->postJson('/api/market/close')->assertJsonPath('returned.0.key', 'fer');
        $this->assertSame(1, app(\App\Http\Controllers\MultiplayerController::class)->pruneEmptySessions());
        $this->assertDatabaseMissing('mp_sessions', ['id' => $sb]);
        $this->assertNotSame($sb, $this->as($b)->postJson('/api/mp/hello')->json('session.id'));

        // les sessions vides n'apparaissent pas dans la liste
        $this->travel(61)->minutes();
        $this->sync($a, 'plaines');
        $ids = collect($this->as($a)->getJson('/api/mp/sessions')->json('sessions'))->pluck('id');
        $this->assertTrue($ids->contains($sa));
        $this->assertCount(1, $ids);
    }

    public function test_seul_un_admin_peut_etre_invisible(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $s = $this->as($g)->postJson('/api/mp/hello')->json('session');
        $this->as($bob)->postJson('/api/mp/join', ['code' => $s['code']])->assertOk();
        $this->sync($g, 'plaines', ['iv' => 1]);
        $this->sync($bob, 'plaines', ['iv' => 1])->assertJsonPath('players.0.pseudo', 'Gaspard')->assertJsonPath('players.0.iv', 1);
        $this->sync($g, 'plaines')->assertJsonPath('players.0.pseudo', 'Bob')->assertJsonMissingPath('players.0.iv'); // Bob n'est pas admin : ignoré
    }

    public function test_un_roi_rejoint_une_session_privee(): void
    {
        $g = $this->player('Gaspard');
        $alice = $this->player('Alice');
        $bob = $this->player('Bob');
        $roi = $this->player('Roi');
        $s = $this->as($alice)->postJson('/api/mp/hello')->json('session');
        $this->as($alice)->postJson('/api/mp/session/visibility', ['public' => false])->assertOk();
        $this->sync($alice, 'plaines');
        $this->as($bob)->getJson('/api/mp/sessions')->assertJsonMissing(['id' => $s['id'], 'mine' => false]);
        $this->as($bob)->postJson('/api/mp/join', ['id' => $s['id']])->assertStatus(404); // joueur normal : non
        $this->as($g)->postJson('/api/admin/user/Roi/king', ['king' => true])->assertOk();
        $this->as($roi)->getJson('/api/mp/sessions')->assertJsonFragment(['id' => $s['id'], 'private' => true]);
        $this->as($roi)->postJson('/api/mp/join', ['id' => $s['id']])->assertOk()->assertJsonPath('session.id', $s['id']);
    }
}
