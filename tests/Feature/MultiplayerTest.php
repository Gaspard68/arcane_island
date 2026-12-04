<?php

namespace Tests\Feature;

use App\Http\Controllers\MultiplayerController;
use App\Models\User;
use App\Support\GameEvents;
use Carbon\Carbon;
use Illuminate\Foundation\Http\Middleware\TrimStrings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class MultiplayerTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        $this->fund($pseudo); // le serveur vérifie l'argent et les objets avant un achat, une mise, un envoi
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

    /** 2.75 : on n'accepte pas une offre qui vient de changer ; on ne change pas un échange conclu ; « appliqué » seulement s'il est conclu (30 échanges) */
    public function test_table_offre_changee_et_echange_conclu_30_fois(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $s = $this->as($a)->postJson('/api/mp/hello')->json('session');
        $this->as($b)->postJson('/api/mp/join', ['code' => $s['code']])->assertOk();
        $aliceId = DB::table('users')->where('pseudo', 'Alice')->value('id');
        for ($i = 0; $i < 30; $i++) {
            $this->sync($a, 'base@'.$aliceId, ['table' => 100]);
            $id = $this->sync($b, 'base@'.$aliceId, ['table' => 100])->json('trade.id');
            $this->assertNotNull($id, "échange $i");
            $this->as($b)->postJson("/api/mp/trade/$id/applied")->assertOk();
            $this->assertFalse((bool) DB::table('mp_trades')->where('id', $id)->value('b_applied'), "échange $i : marqué appliqué alors qu'il est ouvert");
            $v1 = $this->as($a)->postJson("/api/mp/trade/$id", ['gold' => 0, 'power' => 0, 'items' => [['kind' => 'weapon', 'key' => 'epee', 'level' => 1, 'qty' => 1]], 'ask_gold' => 100 + $i])->assertOk()->json('trade.rev');
            $this->as($b)->postJson("/api/mp/trade/$id", ['gold' => 100 + $i, 'power' => 0, 'items' => []])->assertOk();
            $rev = $this->as($b)->postJson("/api/mp/trade/$id", ['gold' => 100 + $i, 'power' => 0, 'items' => []])->json('trade.rev');
            // Alice retire l'épée juste avant que Bob accepte : l'accord de Bob (sur l'ancienne offre) est refusé
            $this->as($a)->postJson("/api/mp/trade/$id", ['gold' => 0, 'power' => 0, 'items' => [], 'ask_gold' => 100 + $i])->assertOk();
            $this->as($b)->postJson("/api/mp/trade/$id/ok", ['ok' => true, 'rev' => $rev])->assertStatus(409);
            $this->assertSame('open', DB::table('mp_trades')->where('id', $id)->value('status'));
            // Alice remet l'épée ; Bob accepte la bonne version → vente conclue
            $rev2 = $this->as($a)->postJson("/api/mp/trade/$id", ['gold' => 0, 'power' => 0, 'items' => [['kind' => 'weapon', 'key' => 'epee', 'level' => 1, 'qty' => 1]], 'ask_gold' => 100 + $i])->json('trade.rev');
            $this->as($b)->postJson("/api/mp/trade/$id/ok", ['ok' => true, 'rev' => $rev2])->assertOk()->assertJsonPath('trade.status', 'done');
            // une fois conclu, plus personne ne change son offre
            $this->as($a)->postJson("/api/mp/trade/$id", ['gold' => 0, 'power' => 0, 'items' => []])->assertStatus(409);
            $this->as($a)->postJson("/api/mp/trade/$id/applied")->assertOk();
            $this->as($b)->postJson("/api/mp/trade/$id/applied")->assertOk();
            $this->assertSame(1, DB::table('mp_trades')->where('id', $id)->where('a_applied', true)->where('b_applied', true)->count());
            $this->sync($a, 'base@'.$aliceId, ['table' => null]); // ils se lèvent
            $this->sync($b, 'base@'.$aliceId, ['table' => null]);
        }
    }

    /** 2.75 : la liste des sessions (comptée en une fois) donne le bon nombre de joueurs et le bon créateur pour 30 sessions */
    public function test_liste_des_sessions_30_sessions(): void
    {
        $toks = [];
        for ($i = 0; $i < 30; $i++) {
            $u = User::forceCreate(['name' => "J$i", 'email' => "j$i@test.local", 'pseudo' => "Joueur$i", 'password' => bcrypt('secret1')]);
            $toks[$i] = $u->createToken('jeu')->plainTextToken;
            $this->as($toks[$i])->postJson('/api/mp/hello')->assertOk();
            $this->sync($toks[$i], 'plaines');
        }
        // 2 joueurs de plus rejoignent la session de Joueur0
        $code = $this->as($toks[0])->postJson('/api/mp/hello')->json('session.code');
        $this->as($toks[1])->postJson('/api/mp/join', ['code' => $code])->assertOk();
        $this->sync($toks[1], 'plaines');
        $this->as($toks[2])->postJson('/api/mp/join', ['code' => $code])->assertOk();
        $this->sync($toks[2], 'plaines');
        $list = collect($this->as($toks[5])->getJson('/api/mp/sessions')->assertOk()->json('sessions'));
        $s0 = $list->firstWhere('owner', 'Joueur0');
        $this->assertSame(3, $s0['online']);
        foreach (range(3, 29) as $i) {
            $row = $list->firstWhere('owner', "Joueur$i");
            if ($row) {
                $this->assertSame(1, $row['online'], "session de Joueur$i");
            }
        }
        $this->assertGreaterThanOrEqual(min(30, 28), $list->count());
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

    /** 2.133 : chaque île arène a ses propres combats ; on ne peut être inscrit qu'à un combat à la fois */
    public function test_arenes_separees(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code]);
        $this->as($c)->postJson('/api/mp/join', ['code' => $code]);

        $this->sync($a, 'arene_marbre');
        $this->sync($b, 'arene_cristal');
        $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 10, 'power' => 0]])->assertCreated();
        $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 10, 'power' => 0]])->assertStatus(409); // déjà inscrit
        $this->as($b)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 20, 'power' => 0]])->assertCreated();
        // deux arènes différentes : deux combats en attente, pas un combat à deux
        $this->assertSame(2, DB::table('arena_rounds')->where('status', 'waiting')->count());
        $this->sync($a, 'arene_marbre')->assertJsonPath('arena.round.status', 'waiting')->assertJsonPath('arena.round.pot.gold', 10);
        $this->sync($b, 'arene_cristal')->assertJsonPath('arena.round.pot.gold', 20);
        // ailleurs, on voit le combat où l'on est inscrit ; sinon celui de l'arène d'origine
        $this->sync($c, 'plaines')->assertJsonPath('arena.round', null);
        $this->sync($c, 'arene_marbre');
        $this->as($c)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 5, 'power' => 0]])->assertCreated();
        $r = $this->sync($c, 'arene_marbre')->json('arena.round');
        $this->assertSame('fighting', $r['status']);
        $this->assertSame(15, $r['pot']['gold']);
        $this->sync($b, 'arene_cristal')->assertJsonPath('arena.round.status', 'waiting');
        DB::table('arena_rounds')->update(['starts_at' => 0]);
        $cId = DB::table('users')->where('pseudo', 'Chloe')->value('id');
        $bId = DB::table('users')->where('pseudo', 'Bob')->value('id');
        $this->as($a)->postJson('/api/mp/arena/hit', ['to' => $bId, 'dmg' => 5])->assertStatus(409); // Bob est dans l'autre arène
        $this->as($a)->postJson('/api/mp/arena/hit', ['to' => $cId, 'dmg' => 5])->assertOk();
        $this->sync($a, 'plaines'); // Alice part : abandon, Chloé gagne
        $this->sync($c, 'arene_marbre')->assertJsonPath('arena.round.status', 'done')->assertJsonPath('arena.round.winner', 'Chloe');
        $this->sync($a, 'plaines')->assertJsonPath('arena.round', null);
        // Bob part de son arène avant le début : mise rendue
        $this->sync($b, 'plaines');
        $this->assertSame('refund', DB::table('arena_entries')->where('user_id', $bId)->value('result'));
    }

    /** 2.75 : une mise déjà rendue ne doit jamais être payée une 2e fois au gagnant (30 manches au hasard) */
    public function test_arene_mise_rendue_jamais_repayee_30_fois(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code]);
        $ids = ['a' => DB::table('users')->where('pseudo', 'Alice')->value('id'), 'b' => DB::table('users')->where('pseudo', 'Bob')->value('id')];
        mt_srand(42);
        for ($i = 0; $i < 30; $i++) {
            [$g1, $g2, $gb] = [mt_rand(1, 5000), mt_rand(1, 5000), mt_rand(1, 5000)];
            $this->sync($a, 'arene');
            $this->sync($b, 'arene');
            $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => $g1, 'power' => 0]])->assertCreated();
            $this->sync($a, 'plaines'); // il quitte l'île avant le combat
            $this->sync($b, 'arene');   // le serveur rend sa mise
            $this->as($a)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', $g1)->assertJsonPath('refunded', 1);
            $this->sync($a, 'arene');
            $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => $g2, 'power' => 0]])->assertCreated();
            $this->as($b)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => $gb, 'power' => 0]])->assertCreated();
            $this->sync($a, 'arene')->assertJsonPath('arena.round.pot.gold', $g2 + $gb); // le pot ne compte pas la mise rendue
            DB::table('arena_rounds')->update(['starts_at' => 0]);
            [$win, $lose] = $i % 2 ? [$a, $b] : [$b, $a];
            $this->as($lose)->postJson('/api/mp/arena/dead')->assertOk();
            $this->as($win)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', $g2 + $gb)->assertJsonPath('won', 1);
            $this->as($lose)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 0);
            $this->assertSame(0, DB::table('arena_entries')->where('result', 'lose')->where('stake', json_encode(['gold' => $g1, 'power' => 0]))->count(), "manche $i : la mise rendue est devenue perdue");
        }
    }

    /** 2.75 : se déconnecter en plein combat = abandon ; pendant le compte à rebours = combat annulé (30 fois) */
    public function test_arene_deconnexion_pendant_le_combat_30_fois(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code]);
        $bobId = DB::table('users')->where('pseudo', 'Bob')->value('id');
        for ($i = 0; $i < 30; $i++) {
            $this->sync($a, 'arene');
            $this->sync($b, 'arene');
            $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 100, 'power' => 0]])->assertCreated();
            $this->as($b)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 70, 'power' => 0]])->assertCreated();
            $this->sync($a, 'arene');
            $countdown = $i % 3 === 0;
            DB::table('arena_rounds')->where('status', 'fighting')->update(['starts_at' => $countdown ? MultiplayerController::nowMs() + 60_000 : 0]);
            DB::table('mp_presence')->where('user_id', $bobId)->update(['seen_at' => 0]); // Bob ferme le jeu
            $this->sync($a, 'arene');
            if ($countdown) {
                $this->assertSame('cancelled', DB::table('arena_rounds')->orderByDesc('id')->value('status'), "manche $i");
                $this->as($a)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 100)->assertJsonPath('refunded', 1);
                $this->as($b)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 70);
            } else {
                $this->assertSame('done', DB::table('arena_rounds')->orderByDesc('id')->value('status'), "manche $i");
                $this->as($a)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 170)->assertJsonPath('won', 1);
                $this->as($b)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 0);
            }
        }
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
        $this->assertSame(0, app(MultiplayerController::class)->pruneEmptySessions());
        $this->assertDatabaseHas('mp_sessions', ['id' => $sa]);
        $this->assertDatabaseHas('mp_sessions', ['id' => $sb]); // gardée : l'objet de Bob y est encore

        // une fois l'objet rendu, la session vide de Bob est supprimée ; Bob en reçoit une nouvelle en revenant
        $this->as($b)->postJson('/api/market/close')->assertJsonPath('returned.0.key', 'fer');
        $this->assertSame(1, app(MultiplayerController::class)->pruneEmptySessions());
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

    public function test_code_expire_sans_personne_pour_le_changer(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $s = $this->as($a)->postJson('/api/mp/hello')->json('session');
        // 20 min sans qu'Alice se manifeste : le code a expiré mais il reste valable 15 min de plus
        $this->travel(20)->minutes();
        $this->as($b)->postJson('/api/mp/join', ['code' => $s['code']])->assertOk()->assertJsonPath('session.id', $s['id']);
        $this->assertSame($s['code'], DB::table('mp_sessions')->where('id', $s['id'])->value('prev_code'));
        // plus de 30 min : refusé
        $c = $this->player('Chloe');
        $s2 = $this->as($c)->postJson('/api/mp/hello')->json('session');
        $this->travel(31)->minutes();
        $this->as($a)->postJson('/api/mp/join', ['code' => $s2['code']])->assertStatus(404);
        $this->assertNull(DB::table('mp_sessions')->where('id', $s2['id'])->value('prev_code'));
        $this->assertNotSame($s2['code'], DB::table('mp_sessions')->where('id', $s2['id'])->value('code'));
    }

    public function test_admin_rejoindre_ou_se_teleporter_soi_meme_ou_session_pleine(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($g)->postJson('/api/admin/user/Gaspard/join')->assertStatus(422)->assertJsonPath('message', 'C’est toi !');
        $this->as($g)->postJson('/api/admin/user/Gaspard/tp')->assertStatus(422)->assertJsonPath('message', 'C’est toi !');
        $s = $this->as($bob)->postJson('/api/mp/hello')->json('session');
        $this->sync($bob, 'plaines');
        $now = MultiplayerController::nowMs();
        for ($i = 0; $i < 24; $i++) { // avec Bob : 25 joueurs
            $uid = DB::table('users')->insertGetId(['pseudo' => 'J'.$i, 'name' => 'J'.$i, 'password' => 'x', 'created_at' => now(), 'updated_at' => now()]);
            DB::table('mp_presence')->insert(['session_id' => $s['id'], 'user_id' => $uid, 'pseudo' => 'J'.$i, 'world' => 'plaines', 'state' => '{}', 'seen_at' => $now]);
        }
        $this->as($g)->postJson('/api/mp/hello');
        $this->as($g)->postJson('/api/admin/user/Bob/join')->assertStatus(422)->assertJsonPath('message', 'Session pleine (25 joueurs maximum).')->assertJsonMissingPath('target');
        $this->as($g)->postJson('/api/admin/user/Bob/tp')->assertStatus(422)->assertJsonPath('message', 'Session pleine (25 joueurs maximum).');
        $this->assertNotSame($s['id'], DB::table('users')->where('pseudo', 'Gaspard')->value('mp_session_id'));
    }

    public function test_etat_encore_trop_gros_sans_les_effets(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $s = $this->as($a)->postJson('/api/mp/hello')->json('session');
        $this->as($b)->postJson('/api/mp/join', ['code' => $s['code']])->assertOk();
        // une clé inconnue énorme : on ne garde que la position et l'apparence
        $this->sync($a, 'plaines', ['o' => 'paille', 'fx' => [1, 2], 'pad' => str_repeat('a', 9000)]);
        $this->sync($b, 'plaines')->assertJsonPath('players.0.o', 'paille')->assertJsonPath('players.0.x', 1)->assertJsonMissingPath('players.0.pad')->assertJsonMissingPath('players.0.fx');
    }

    /** un message fait seulement d'espaces est refusé, même sans le nettoyage automatique des requêtes (TrimStrings) */
    public function test_message_vide_refuse(): void
    {
        $a = $this->player('Alice');
        $this->as($a)->postJson('/api/mp/chat', ['text' => "\u{3000}\u{00A0}"])->assertStatus(422)->assertJsonValidationErrors('text'); // espaces enlevés : champ vide
        $this->withoutMiddleware(TrimStrings::class);
        $this->as($a)->postJson('/api/mp/chat', ['text' => "\u{3000}\u{00A0}"])->assertStatus(422)->assertJsonPath('message', 'Message vide');
        $this->assertSame(0, DB::table('mp_messages')->count());
    }

    public function test_inviter_un_joueur_dans_sa_base(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $s = $this->as($a)->postJson('/api/mp/hello')->json('session');
        $this->as($b)->postJson('/api/mp/join', ['code' => $s['code']])->assertOk();
        $bobId = DB::table('users')->where('pseudo', 'Bob')->value('id');
        $aliceId = DB::table('users')->where('pseudo', 'Alice')->value('id');
        $this->as($a)->postJson('/api/mp/invite', ['to' => $bobId])->assertStatus(404); // Bob pas encore en ligne
        $this->sync($b, 'plaines');
        $this->as($a)->postJson('/api/mp/invite', ['to' => $bobId, 'house' => ['toit' => 'rouge']])->assertOk()->assertJsonPath('ok', true);
        $this->sync($b, 'plaines')->assertJsonPath('events.0.type', 'invite')->assertJsonPath('events.0.from', $aliceId)
            ->assertJsonPath('events.0.payload.pseudo', 'Alice')->assertJsonPath('events.0.payload.host', $aliceId)->assertJsonPath('events.0.payload.house.toit', 'rouge');
        // maison trop grosse : invitation envoyée sans elle
        $this->as($a)->postJson('/api/mp/invite', ['to' => $bobId, 'house' => ['pad' => str_repeat('a', 60_001)]])->assertOk();
        $this->sync($b, 'plaines')->assertJsonPath('events.0.type', 'invite')->assertJsonPath('events.0.payload.house', []);
    }

    public function test_arene_cas_refuses(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code]);
        $this->as($c)->postJson('/api/mp/join', ['code' => $code]);
        $bobId = DB::table('users')->where('pseudo', 'Bob')->value('id');
        $chloeId = DB::table('users')->where('pseudo', 'Chloe')->value('id');
        $this->as($a)->postJson('/api/mp/arena/hit', ['to' => $bobId, 'dmg' => 5])->assertStatus(409)->assertJsonPath('message', 'Pas de combat en cours');
        $this->as($a)->postJson('/api/mp/arena/dead')->assertOk(); // pas de combat : rien ne change
        $this->assertSame(0, DB::table('arena_entries')->count());
        $this->sync($a, 'arene');
        $this->sync($b, 'arene');
        $this->sync($c, 'arene');
        $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 10, 'power' => 0]])->assertCreated();
        $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 10, 'power' => 0]])->assertStatus(409)->assertJsonPath('message', 'Tu es déjà inscrit à ce combat.');
        $this->as($b)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 10, 'power' => 0]])->assertCreated();
        $this->sync($a, 'arene')->assertJsonPath('arena.round.status', 'fighting');
        $this->as($c)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 10, 'power' => 0]])->assertStatus(409)->assertJsonPath('message', 'Un combat est en cours : attends la fin pour entrer.');
        DB::table('arena_rounds')->update(['starts_at' => 0]);
        $this->as($a)->postJson('/api/mp/arena/hit', ['to' => $chloeId, 'dmg' => 5])->assertStatus(409)->assertJsonPath('message', 'Ce joueur ne combat pas');
        $this->assertSame(2, DB::table('arena_entries')->count());
    }

    public function test_arene_quitter_avant_et_pendant_le_combat(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code]);
        $this->as($a)->postJson('/api/mp/arena/leave')->assertOk(); // pas de combat : rien à faire
        $this->sync($a, 'arene');
        $this->sync($b, 'arene');
        // avant le combat : la mise (avec son objet) est rendue
        $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 30, 'power' => 2, 'item' => ['kind' => 'ore', 'key' => 'fer', 'qty' => 4]]])->assertCreated();
        $this->as($a)->postJson('/api/mp/arena/leave')->assertOk()->assertJsonPath('ok', true);
        $this->as($a)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 30)->assertJsonPath('power', 2)->assertJsonPath('items.0.key', 'fer')->assertJsonPath('items.0.qty', 4)->assertJsonPath('refunded', 1);
        // pendant le combat : quitter = abandon, l'autre gagne
        $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 40, 'power' => 0]])->assertCreated();
        $this->as($b)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 60, 'power' => 0]])->assertCreated();
        $this->sync($a, 'arene')->assertJsonPath('arena.round.status', 'fighting');
        $this->as($a)->postJson('/api/mp/arena/leave')->assertOk();
        $this->sync($b, 'arene')->assertJsonPath('arena.round.status', 'done')->assertJsonPath('arena.round.winner', 'Bob');
        $this->as($b)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 100)->assertJsonPath('won', 1);
        $this->as($a)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 0);
    }

    public function test_arene_les_deux_combattants_partent_en_plein_combat(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code]);
        $this->sync($a, 'arene');
        $this->sync($b, 'arene');
        $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 40, 'power' => 0]])->assertCreated();
        $this->as($b)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 60, 'power' => 0]])->assertCreated();
        $this->sync($a, 'arene')->assertJsonPath('arena.round.status', 'fighting');
        DB::table('arena_rounds')->update(['starts_at' => 0]);
        // les deux sont partis sur une autre île (toujours connectés) : personne ne gagne, chacun récupère sa mise
        DB::table('mp_presence')->update(['world' => 'plaines', 'seen_at' => MultiplayerController::nowMs()]);
        $this->sync($a, 'plaines');
        $this->assertSame('cancelled', DB::table('arena_rounds')->value('status'));
        $this->assertSame(0, DB::table('arena_entries')->where('alive', true)->count());
        $this->as($a)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 40)->assertJsonPath('refunded', 1);
        $this->as($b)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 60)->assertJsonPath('refunded', 1);
    }

    public function test_accepter_un_echange_termine_ou_d_un_autre_est_refuse(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code]);
        $this->sync($a, 'commerce', ['table' => 2]);
        $t = $this->sync($b, 'commerce', ['table' => 2])->json('trade');
        $this->as($c)->postJson("/api/mp/trade/{$t['id']}/ok", ['ok' => true])->assertStatus(409)->assertJsonPath('message', 'Cet échange est terminé.'); // pas à elle
        $this->as($a)->postJson('/api/mp/trade/99999/ok', ['ok' => true])->assertStatus(409);
        $this->sync($a, 'commerce', []); // Alice se lève : échange annulé
        $this->as($b)->postJson("/api/mp/trade/{$t['id']}/ok", ['ok' => true])->assertStatus(409)->assertJsonPath('message', 'Cet échange est terminé.');
        $this->assertSame('cancelled', DB::table('mp_trades')->where('id', $t['id'])->value('status'));
        $this->assertFalse((bool) DB::table('mp_trades')->where('id', $t['id'])->value('b_ok'));
    }

    /** le ménage du planificateur (toutes les 5 minutes) efface les présences, messages et événements trop vieux */
    public function test_le_nettoyage_automatique_efface_les_vieilles_donnees(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code]);
        $this->sync($a, 'plaines');
        $this->sync($b, 'plaines');
        $this->as($a)->postJson('/api/mp/chat', ['text' => 'bonjour'])->assertCreated();
        $bobId = DB::table('users')->where('pseudo', 'Bob')->value('id');
        DB::table('mp_presence')->where('user_id', $bobId)->update(['seen_at' => 0]); // Bob est parti depuis longtemps

        GameEvents::cleanup();
        $this->assertDatabaseMissing('mp_presence', ['user_id' => $bobId]);
        $this->assertSame(1, DB::table('mp_messages')->count());
        $this->travel(25)->hours();
        GameEvents::cleanup();
        $this->assertSame(0, DB::table('mp_messages')->count());
    }

    public function test_boss_geant_de_session(): void
    {
        $this->travelTo(Carbon::create(2027, 1, 10, 13, 50, 0, 'Europe/Paris')); // 13 h 50 à Paris : pas de boss
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $s = $this->as($a)->postJson('/api/mp/hello')->json('session');
        $this->as($b)->postJson('/api/mp/join', ['code' => $s['code']])->assertOk();
        $this->sync($a, 'hub_origine')->assertJsonPath('boss', null);

        GameEvents::sessionBosses();
        $this->assertSame(0, DB::table('session_bosses')->count());

        $this->travel(15)->minutes(); // 14 h 05 : le boss de 14 h est là
        $this->sync($a, 'hub_origine')->assertJsonPath('boss', null); // pas encore : c'est le planificateur qui le fait apparaître (toutes les 10 s)
        GameEvents::sessionBosses();
        GameEvents::sessionBosses(); // une seule fois par session
        $this->assertSame(1, DB::table('session_bosses')->count());
        $this->sync($a, 'hub_origine')->assertJsonPath('boss.hp', 100)->assertJsonPath('boss.status', 'on')->assertJsonPath('boss.mine', 0)->assertJsonPath('boss.rank', null);
        $this->as($a)->postJson('/api/mp/sync', ['world' => 'hub_origine', 'boss_hit' => 101])->assertStatus(422);
        // au plus 3 % par synchro
        $this->as($a)->postJson('/api/mp/sync', ['world' => 'hub_origine', 'boss_hit' => 50])->assertOk()->assertJsonPath('boss.hp', 97)->assertJsonPath('boss.mine', 3)->assertJsonPath('boss.rank', 1);
        // et au plus 1,5 % par seconde (les synchros arrivent plusieurs fois par seconde)
        $this->as($a)->postJson('/api/mp/sync', ['world' => 'hub_origine', 'boss_hit' => 2])->assertJsonPath('boss.hp', 97)->assertJsonPath('boss.mine', 3);
        $this->travel(2)->seconds();
        $this->as($a)->postJson('/api/mp/sync', ['world' => 'hub_origine', 'boss_hit' => 2])->assertJsonPath('boss.hp', 95)->assertJsonPath('boss.mine', 5);
        $this->as($b)->postJson('/api/mp/sync', ['world' => 'hub_origine', 'boss_hit' => 1.5])->assertJsonPath('boss.hp', 93.5)->assertJsonPath('boss.rank', 2)
            ->assertJsonPath('boss.top.0.pseudo', 'Alice')->assertJsonPath('boss.top.1.pseudo', 'Bob')->assertJsonPath('boss.fighters', 2);
        DB::table('session_bosses')->update(['hp' => 1]);
        $this->travel(2)->seconds();
        $this->as($b)->postJson('/api/mp/sync', ['world' => 'hub_origine', 'boss_hit' => 3])->assertJsonPath('boss.hp', 0)->assertJsonPath('boss.status', 'won')->assertJsonPath('boss.mine', 2.5);
        $this->as($a)->postJson('/api/mp/sync', ['world' => 'hub_origine', 'boss_hit' => 3])->assertJsonPath('boss.status', 'won')->assertJsonPath('boss.mine', 5); // déjà vaincu : plus de coups

        // un coup qui arrive alors que le boss vient d'être vaincu par quelqu'un d'autre ne compte pas
        $this->travel(1)->hours(); // 15 h 05 : pas de nouveau boss aux heures impaires (on voit encore celui de 14 h, vaincu)
        $this->sync($a, 'hub_origine')->assertJsonPath('boss.status', 'won')->assertJsonPath('boss.ends', Carbon::create(2027, 1, 10, 14, 10, 0, 'Europe/Paris')->getTimestampMs());
        $this->travel(1)->hours(); // 16 h 05 : le suivant
        $this->sync($a, 'hub_origine');
        GameEvents::sessionBosses();
        $this->sync($a, 'hub_origine')->assertJsonPath('boss.status', 'on')->assertJsonPath('boss.ends', Carbon::create(2027, 1, 10, 16, 10, 0, 'Europe/Paris')->getTimestampMs());
        DB::table('session_bosses')->where('status', 'on')->update(['status' => 'won']);
        $this->as($a)->postJson('/api/mp/sync', ['world' => 'hub_origine', 'boss_hit' => 1])->assertJsonPath('boss.status', 'won')->assertJsonPath('boss.mine', 0);

        // 2 heures plus tard, personne ne le bat en 10 minutes : il repart
        $this->travel(2)->hours();
        $this->sync($a, 'hub_origine');
        GameEvents::sessionBosses();
        $this->sync($a, 'hub_origine')->assertJsonPath('boss.status', 'on');
        $this->travel(11)->minutes();
        $this->as($b)->postJson('/api/mp/sync', ['world' => 'hub_origine', 'boss_hit' => 2])->assertJsonPath('boss.status', 'gone')->assertJsonPath('boss.hp', 100);
        $this->assertSame(1, DB::table('session_bosses')->where('status', 'on')->count()); // montré reparti tout de suite, écrit par le planificateur
        GameEvents::sessionBosses();
        $this->assertSame(0, DB::table('session_bosses')->where('status', 'on')->count());
        $this->sync($a, 'hub_origine')->assertJsonPath('boss.status', 'gone');
    }

    public function test_un_coup_arrive_apres_la_victoire(): void
    {
        $this->travelTo(Carbon::create(2027, 7, 10, 20, 1, 0, 'Europe/Paris')); // 20 h 01 en heure d'été
        $a = $this->player('Alice');
        $this->as($a)->postJson('/api/mp/hello')->assertOk();
        $this->sync($a, 'hub_origine');
        GameEvents::sessionBosses();
        $this->sync($a, 'hub_origine')->assertJsonPath('boss.status', 'on');
        // le boss est vaincu entre la lecture et le verrou (un autre joueur l'a fini juste avant)
        $done = false;
        DB::listen(function ($q) use (&$done) {
            if (! $done && str_contains($q->sql, 'from "session_bosses" where "session_id" = ?')) {
                $done = true;
                DB::table('session_bosses')->update(['status' => 'won']);
            }
        });
        $this->as($a)->postJson('/api/mp/sync', ['world' => 'hub_origine', 'boss_hit' => 1])->assertJsonPath('boss.mine', 0);
    }
}
