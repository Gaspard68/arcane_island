<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\GameEvents;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Commandes admin de décembre 2026 : réglages du serveur, choses posées, animations en direct, aide aux joueurs. */
class CommandesAdminTest extends TestCase
{
    use RefreshDatabase;

    private array $t = [];

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['Gaspard', 'Bob', 'Lea', 'Modo'] as $p) {
            $this->t[$p] = $this->postJson('/api/register', ['pseudo' => $p, 'password' => 'secret1'])->json('token');
            $this->app['auth']->forgetGuards();
        }
        User::where('pseudo', 'Modo')->update(['is_mod' => true]);
    }

    private function as(string $pseudo): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($this->t[$pseudo]);
    }

    private function guest(): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders();
    }

    private function id(string $pseudo): int
    {
        return (int) User::where('pseudo', $pseudo)->value('id');
    }

    /** Tous dans la même session, au même endroit. */
    private function together(string $world = 'ile_depart', float $x = 0): void
    {
        $code = $this->as('Gaspard')->postJson('/api/mp/hello')->assertOk()->json('session.code');
        foreach (['Bob', 'Lea', 'Modo'] as $p) {
            $this->as($p)->postJson('/api/mp/join', ['code' => $code])->assertSuccessful();
        }
        foreach (['Gaspard', 'Bob', 'Lea', 'Modo'] as $p) {
            $this->at($p, $world, $x);
        }
    }

    private function at(string $pseudo, string $world, float $x = 0): void
    {
        $this->as($pseudo)->postJson('/api/mp/sync', ['world' => $world, 'state' => ['x' => $x, 'z' => 0]])->assertOk();
    }

    public function test_maintenance(): void
    {
        $this->as('Bob')->postJson('/api/admin/serveur/maintenance', ['on' => true])->assertForbidden();
        $this->as('Gaspard')->postJson('/api/admin/serveur/maintenance', ['on' => true, 'minutes' => 5, 'message' => 'Mise à jour'])->assertOk();
        $this->guest()->getJson('/api/serveur')->assertOk()->assertJsonPath('maintenance.message', 'Mise à jour')->assertJsonPath('mod', false);
        $this->as('Bob')->getJson('/api/me')->assertOk(); // pas encore commencée
        $this->travel(6)->minutes();
        $this->as('Bob')->getJson('/api/me')->assertStatus(503)->assertJsonPath('maintenance', true)->assertJsonPath('message', 'Mise à jour');
        $this->as('Bob')->putJson('/api/save', ['save' => ['level' => 2], 'saved_at' => 5])->assertOk(); // rien n'est perdu
        $this->as('Gaspard')->getJson('/api/me')->assertOk();
        $this->as('Gaspard')->postJson('/api/admin/serveur/maintenance', ['on' => false])->assertOk();
        $this->as('Bob')->getJson('/api/me')->assertOk();
    }

    public function test_tchat_au_ralenti_et_messages_effaces(): void
    {
        $this->together();
        $this->as('Gaspard')->postJson('/api/admin/serveur/tchat', ['seconds' => 10])->assertOk();
        $a = $this->as('Bob')->postJson('/api/mp/chat', ['text' => 'salut'])->assertCreated()->json('id');
        $this->as('Bob')->postJson('/api/mp/chat', ['text' => 'encore'])->assertStatus(429)->assertJsonStructure(['message', 'slow']);
        $this->as('Modo')->postJson('/api/mp/chat', ['text' => 'a'])->assertCreated();
        $this->as('Modo')->postJson('/api/mp/chat', ['text' => 'b'])->assertCreated();
        $this->travel(11)->seconds();
        $this->as('Bob')->postJson('/api/mp/chat', ['text' => 'encore'])->assertCreated();
        $this->as('Gaspard')->postJson('/api/admin/serveur/tchat', ['seconds' => 0])->assertOk();

        $this->as('Bob')->getJson('/api/admin/tchat')->assertForbidden();
        $this->as('Modo')->getJson('/api/admin/tchat')->assertOk()->assertJsonCount(4, 'messages');
        $this->as('Modo')->postJson('/api/admin/tchat/effacer/'.$a)->assertOk()->assertJsonPath('ids', [$a]);
        $this->as('Modo')->postJson('/api/admin/tchat/effacer/'.$a)->assertNotFound();
        $this->as('Bob')->getJson('/api/serveur')->assertJsonPath('gone', [$a]);
        $this->as('Gaspard')->postJson('/api/admin/tchat/effacer')->assertOk()->assertJsonCount(3, 'ids');
        $this->as('Gaspard')->postJson('/api/admin/tchat/effacer')->assertNotFound();
        $this->assertCount(4, $this->as('Bob')->getJson('/api/serveur')->json('gone'));
    }

    public function test_iles_bonus_et_regles(): void
    {
        $g = fn () => $this->as('Gaspard');
        $g()->postJson('/api/admin/serveur/ile', ['world' => 'ile_depart', 'closed' => true])->assertStatus(422);
        $g()->postJson('/api/admin/serveur/ile', ['world' => 'volcan', 'closed' => true, 'reason' => 'Travaux', 'minutes' => 10])->assertOk();
        $g()->postJson('/api/admin/serveur/ile', ['world' => 'foret', 'closed' => true])->assertOk();
        $g()->postJson('/api/admin/serveur/bonus', ['k' => 'or', 'mult' => 9])->assertStatus(422);
        $g()->postJson('/api/admin/serveur/bonus', ['k' => 'or', 'mult' => 2, 'minutes' => 10])->assertOk();
        $g()->postJson('/api/admin/serveur/bonus', ['k' => 'xp', 'mult' => 3])->assertOk();
        $g()->postJson('/api/admin/serveur/bonus', ['k' => 'xp', 'mult' => 1])->assertOk();
        $g()->postJson('/api/admin/serveur/regles', ['world' => 'foret', 'grav' => 0.5, 'speed' => 1, 'night' => true, 'giant' => 2])->assertOk();
        $r = $this->guest()->getJson('/api/serveur')->assertOk()->assertJsonPath('closed.volcan.reason', 'Travaux')->assertJsonPath('closed.foret.until', 0)->assertJsonPath('rules.foret.night', true)->json();
        $this->assertEquals(['or'], array_keys($r['bonus']));
        $this->travel(11)->minutes();
        $r = $this->guest()->getJson('/api/serveur')->json();
        $this->assertSame([[], ['foret']], [array_keys($r['bonus']), array_keys($r['closed'])]);
        $g()->postJson('/api/admin/serveur/ile', ['world' => 'foret', 'closed' => false])->assertOk();
        $g()->postJson('/api/admin/serveur/regles', ['world' => 'foret', 'grav' => 1, 'speed' => 1, 'night' => false, 'giant' => 1])->assertOk();
        $r = $this->guest()->getJson('/api/serveur')->json();
        $this->assertSame([[], []], [$r['closed'], $r['rules']]);
    }

    public function test_choses_posees(): void
    {
        $npc = ['world' => 'foret', 'kind' => 'pnj', 'x' => 3, 'z' => 4, 'rot' => 1, 'data' => ['name' => 'Zoé', 'look' => ['shirt' => 255], 'lines' => ['Salut !'], 'fns' => [['k' => 'jeu', 'v' => '/echecs'], ['k' => 'geler', 'v' => '5']]]];
        $this->as('Modo')->postJson('/api/admin/choses', $npc)->assertForbidden();
        $before = $this->guest()->getJson('/api/serveur')->json('things');
        $id = $this->as('Gaspard')->postJson('/api/admin/choses', $npc)->assertCreated()->json('id');
        $this->assertNotSame($before, $this->guest()->getJson('/api/serveur')->json('things'));
        $this->as('Gaspard')->postJson('/api/admin/choses', array_replace_recursive($npc, ['data' => ['fns' => [['k' => 'pirater']]]]))->assertStatus(422);
        $this->as('Gaspard')->postJson('/api/admin/choses', ['kind' => 'decor'] + $npc)->assertStatus(422); // quel décor ?
        $this->guest()->getJson('/api/monde/foret/choses')->assertOk()->assertJsonCount(1, 'things')->assertJsonPath('things.0.data.fns.0.v', '/echecs');
        $id2 = $this->as('Gaspard')->postJson('/api/admin/choses/'.$id, ['x' => 9] + $npc)->assertCreated()->json('id');
        $this->as('Gaspard')->postJson('/api/admin/choses/'.$id, $npc)->assertNotFound();
        $this->guest()->getJson('/api/monde/foret/choses')->assertJsonCount(1, 'things')->assertJsonPath('things.0.id', $id2);
        $this->as('Gaspard')->postJson('/api/admin/choses/'.$id2.'/enlever')->assertOk();
        $this->as('Gaspard')->postJson('/api/admin/choses/'.$id2.'/enlever')->assertNotFound();
        DB::table('world_things')->insert(array_fill(0, 150, ['world' => 'foret', 'kind' => 'decor', 'x' => 0, 'z' => 0, 'data' => '{}', 'by_pseudo' => 'Gaspard']));
        $this->as('Gaspard')->postJson('/api/admin/choses', $npc)->assertStatus(422);
    }

    public function test_rassembler_et_faire_parler(): void
    {
        $this->together();
        $this->at('Lea', 'foret');
        $this->as('Gaspard')->postJson('/api/admin/rassembler', ['world' => 'ile_depart', 'x' => 1, 'z' => 2, 'text' => 'Venez'])->assertOk()->assertJsonPath('players', 3);
        $this->as('Gaspard')->postJson('/api/admin/fairedire', ['world' => 'ile_depart', 'x' => 1, 'z' => 2, 'name' => 'Loup', 'text' => 'Ouaf'])->assertOk()->assertJsonPath('players', 2);
        $this->assertSame(1, DB::table('mp_events')->where('to_user_id', $this->id('Lea'))->count());
        $this->assertSame(2, DB::table('mp_events')->where('to_user_id', $this->id('Bob'))->count());
    }

    public function test_quiz_en_direct(): void
    {
        $this->together();
        $quiz = ['type' => 'quiz', 'question' => '2 + 2 ?', 'answers' => ['3', '4', '5', '6'], 'good' => 1, 'winners' => 1, 'seconds' => 20, 'gold' => 500];
        $this->as('Bob')->postJson('/api/admin/direct', $quiz)->assertForbidden();
        $id = $this->as('Gaspard')->postJson('/api/admin/direct', $quiz)->assertCreated()->json('id');
        $this->as('Gaspard')->postJson('/api/admin/direct', $quiz)->assertStatus(409);
        $this->as('Bob')->postJson("/api/direct/$id/jouer", ['v' => 1])->assertStatus(410); // pas encore commencé
        $this->travel(4)->seconds();
        $show = $this->as('Bob')->getJson('/api/serveur')->json('shows.0');
        $this->assertArrayNotHasKey('good', $show['data']);
        $this->as('Gaspard')->postJson("/api/direct/$id/jouer", ['v' => 1])->assertForbidden();
        $this->as('Bob')->postJson("/api/direct/$id/jouer", ['v' => 1])->assertOk();
        $this->as('Bob')->postJson("/api/direct/$id/jouer", ['v' => 2])->assertStatus(409);
        $this->travel(1)->seconds();
        $this->as('Lea')->postJson("/api/direct/$id/jouer", ['v' => 1])->assertOk();
        $this->travel(20)->seconds();
        GameEvents::fights();
        $this->as('Lea')->getJson('/api/serveur')->assertJsonPath('shows.0.result.won', ['Bob'])->assertJsonPath('shows.0.data.good', 1)->assertJsonPath('shows.0.on', false);
        $this->assertSame([$this->id('Bob')], DB::table('admin_gifts')->pluck('user_id')->all());
        $this->as('Gaspard')->postJson("/api/admin/direct/$id/stop")->assertNotFound();
        $id = $this->as('Gaspard')->postJson('/api/admin/direct', $quiz)->assertCreated()->json('id');
        $this->as('Gaspard')->postJson("/api/admin/direct/$id/stop")->assertOk();
        $this->as('Bob')->getJson('/api/serveur')->assertJsonCount(1, 'shows'); // arrêté : plus montré (l'ancien l'est encore un peu)
    }

    public function test_tresor_cache(): void
    {
        $this->together();
        $id = $this->as('Gaspard')->postJson('/api/admin/direct', ['type' => 'tresor', 'hint' => 'Près de l’eau', 'world' => 'foret', 'x' => 30, 'z' => 0, 'items' => [['kind' => 'ore', 'key' => 'or', 'qty' => 5]]])->assertCreated()->json('id');
        $this->travel(4)->seconds();
        $this->assertArrayNotHasKey('world', $this->as('Bob')->getJson('/api/serveur')->json('shows.0.data'));
        $this->as('Bob')->postJson("/api/direct/$id/jouer", ['v' => 1])->assertStatus(422);
        $this->at('Bob', 'foret');
        $this->as('Bob')->getJson('/api/serveur')->assertJsonPath('shows.0.data.x', 30);
        $this->as('Bob')->postJson("/api/direct/$id/jouer", ['v' => 1])->assertStatus(422); // trop loin
        $this->at('Bob', 'foret', 28);
        $this->as('Bob')->postJson("/api/direct/$id/jouer", ['v' => 1])->assertOk()->assertJsonPath('won', true);
        $this->as('Lea')->postJson("/api/direct/$id/jouer", ['v' => 1])->assertStatus(410);
        $this->as('Lea')->getJson('/api/serveur')->assertJsonPath('shows.0.result.won', ['Bob']);
        $this->as('Bob')->postJson('/api/gifts/claim')->assertOk()->assertJsonPath('items.0.key', 'or');
    }

    public function test_devenir_boss(): void
    {
        $this->together('foret');
        $id = $this->as('Gaspard')->postJson('/api/admin/direct', ['type' => 'boss', 'name' => 'Roi Glouton', 'world' => 'foret', 'hp' => 20, 'gold' => 100])->assertCreated()->json('id');
        $this->travel(4)->seconds();
        $hit = fn (string $p) => $this->as($p)->postJson("/api/direct/$id/jouer", ['v' => 9]);
        $hit('Bob')->assertOk()->assertJsonPath('left', 15);
        $hit('Bob')->assertOk()->assertJsonPath('left', 15); // trop vite
        $hit('Lea')->assertOk()->assertJsonPath('left', 10);
        $this->travel(1)->seconds();
        $hit('Bob')->assertJsonPath('left', 5);
        $hit('Lea')->assertJsonPath('left', 0);
        $this->as('Bob')->getJson('/api/serveur')->assertJsonPath('shows.0.result.beaten', true);
        $this->assertSame(2, DB::table('admin_gifts')->where('gold', 100)->count());

        $id = $this->as('Gaspard')->postJson('/api/admin/direct', ['type' => 'boss', 'world' => 'foret'])->assertCreated()->json('id'); // pas battu à temps
        $this->travel(700)->seconds();
        GameEvents::fights();
        $this->assertFalse(json_decode(DB::table('live_shows')->where('id', $id)->value('result'), true)['beaten']);
        GameEvents::cleanup((int) (microtime(true) * 1000) + 90_000_000);
        $this->assertSame(0, DB::table('live_shows')->count());
    }

    public function test_tirage_et_compte_a_rebours(): void
    {
        $this->as('Gaspard')->postJson('/api/admin/direct', ['type' => 'tirage'])->assertStatus(422); // personne
        $this->together();
        $id = $this->as('Gaspard')->postJson('/api/admin/direct', ['type' => 'tirage', 'winners' => 2, 'power' => 10])->assertCreated()->json('id');
        $d = $this->as('Bob')->getJson('/api/serveur')->json('shows.0.data');
        $this->assertCount(3, $d['names']);
        $this->assertCount(2, $d['won']);
        $this->travel(4)->seconds();
        $this->as('Bob')->postJson("/api/direct/$id/jouer", ['v' => 1])->assertStatus(422);
        $this->travel(8)->seconds();
        GameEvents::fights();
        $this->assertSame(2, DB::table('admin_gifts')->where('power', 10)->count());

        $this->as('Gaspard')->postJson('/api/admin/direct', ['type' => 'rebours', 'endings' => ['cadeau']])->assertStatus(422);
        $this->as('Gaspard')->postJson('/api/admin/direct', ['type' => 'rebours', 'endings' => ['feux', 'cadeau'], 'seconds' => 5, 'gold' => 7])->assertCreated();
        $this->as('Bob')->getJson('/api/serveur')->assertJsonPath('shows.1.data.endings', ['feux', 'cadeau']);
        $this->guest()->getJson('/api/serveur')->assertJsonCount(1, 'shows'); // seulement la session de l'admin
        $this->travel(9)->seconds();
        GameEvents::fights();
        $this->assertSame(4, DB::table('admin_gifts')->where('gold', 7)->count());
    }

    public function test_cadeau_a_tous(): void
    {
        $this->together();
        DB::table('guests')->insert(['key' => 'k', 'last_seen_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        $this->as('Gaspard')->postJson('/api/admin/cadeautous', [])->assertStatus(422);
        $r = $this->as('Gaspard')->postJson('/api/admin/cadeautous', ['gold' => 50, 'note' => 'Joyeux Noël', 'items' => [['kind' => 'potion', 'key' => 'potion', 'qty' => 2]]])->assertCreated()->assertJsonPath('players', 4)->assertJsonPath('guests', 1);
        $this->as('Bob')->postJson('/api/gifts/claim')->assertJsonPath('gold', 50);
        $this->as('Gaspard')->postJson('/api/admin/cadeautous/'.$r->json('batch').'/annuler')->assertOk()->assertJsonPath('n', 4);
        $this->as('Gaspard')->postJson('/api/admin/cadeautous', ['gold' => 1, 'online' => true])->assertCreated()->assertJsonPath('players', 4);
    }

    public function test_annuler_ses_actions(): void
    {
        $give = fn () => $this->as('Gaspard')->postJson('/api/admin/user/Bob/money', ['gold' => 90])->assertOk()->json('gift');
        $a = $give();
        $this->as('Gaspard')->postJson("/api/admin/cadeau/$a/annuler")->assertOk()->assertJsonPath('taken', false);
        $this->as('Gaspard')->postJson("/api/admin/cadeau/$a/annuler")->assertNotFound();
        $b = $give();
        $this->as('Bob')->postJson('/api/gifts/claim')->assertJsonPath('gold', 90);
        $this->as('Gaspard')->postJson("/api/admin/cadeau/$b/annuler")->assertOk()->assertJsonPath('taken', true);
        $this->as('Gaspard')->postJson("/api/admin/cadeau/$b/annuler")->assertNotFound();
        $this->as('Bob')->postJson('/api/gifts/claim')->assertJsonPath('takes.gold', 90);

        $w = $this->as('Modo')->postJson('/api/admin/user/Bob/warn', ['reason' => 'Du calme'])->assertCreated()->json('id');
        $this->as('Gaspard')->postJson("/api/admin/avertissement/$w/annuler")->assertNotFound(); // pas le sien
        $this->as('Modo')->postJson("/api/admin/avertissement/$w/annuler")->assertOk();
        $this->as('Modo')->postJson('/api/admin/user/Bob/ban', [])->assertForbidden(); // un aide-admin ne bannit pas
        $this->as('Modo')->postJson('/api/admin/user/Bob/money', ['gold' => 5])->assertForbidden();
    }

    public function test_historique_et_echange_annule(): void
    {
        $this->rich('Bob', ['gold' => 1000]);
        $this->rich('Lea', ['gold' => 1000]);
        $this->together();
        [$bob, $lea] = [$this->id('Bob'), $this->id('Lea')];
        $sid = DB::table('mp_presence')->where('user_id', $bob)->value('session_id');
        $trade = fn (array $more = []) => DB::table('mp_trades')->insertGetId($more + ['session_id' => $sid, 'table_no' => 1, 'a_id' => $bob, 'b_id' => $lea, 'a_offer' => json_encode(['gold' => 100, 'power' => 0, 'items' => []]),
            'b_offer' => json_encode(['gold' => 0, 'power' => 0, 'items' => [['kind' => 'ore', 'key' => 'or', 'qty' => 3]]]), 'status' => 'done', 'a_applied' => true, 'b_applied' => true, 'created_at' => now(), 'updated_at' => now()]);
        $id = $trade();
        DB::table('market_listings')->insert(['seller_id' => $lea, 'buyer_id' => $bob, 'kind' => 'ore', 'item_key' => 'fer', 'price_gold' => 5, 'status' => 'sold', 'sold_at' => now(), 'created_at' => now()]);
        DB::table('auctions')->insert(['seller_id' => $bob, 'seller_pseudo' => 'Bob', 'bidder_id' => $lea, 'bidder_pseudo' => 'Lea', 'kind' => 'ore', 'key' => 'or', 'qty' => 1, 'label' => 'Or', 'start_price' => 1, 'bid' => 9, 'ends_at' => now(), 'settled_at' => now(), 'created_at' => now()]);
        DB::table('mails')->insert([['user_id' => $bob, 'from_user_id' => $lea, 'from_pseudo' => 'Lea', 'gold' => 4, 'created_at' => now()], ['user_id' => $lea, 'from_user_id' => $bob, 'from_pseudo' => 'Bob', 'gold' => 6, 'created_at' => now()]]);
        DB::table('admin_gifts')->insert(['user_id' => $bob, 'gold' => 3, 'from_pseudo' => 'Gaspard', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('save_snapshots')->where('user_id', $bob)->delete();
        foreach ([10, 60] as $gold) {
            DB::table('save_snapshots')->insert(['user_id' => $bob, 'data' => '{}', 'saved_at' => 1, 'level' => 2, 'gold' => $gold, 'created_at' => now()]);
        }
        $this->as('Bob')->getJson('/api/admin/user/Bob/historique')->assertForbidden();
        $this->as('Gaspard')->getJson('/api/admin/user/Personne/historique')->assertNotFound();
        $kinds = collect($this->as('Gaspard')->getJson('/api/admin/user/bob/historique')->assertOk()->json('history'))->pluck('k')->sort()->values()->all();
        $this->assertSame(['achat', 'cadeau', 'courrier', 'echange', 'envoi', 'jeu', 'vente'], $kinds);

        $this->as('Gaspard')->postJson('/api/admin/echange/'.$trade(['a_applied' => false]).'/annuler')->assertStatus(409);
        $this->as('Gaspard')->postJson("/api/admin/echange/$id/annuler")->assertOk();
        $this->assertSame([997, 900], [$this->saved('Bob')['ores']['or'], (int) $this->saved('Lea')['gold']]);
        $this->assertSame(2, DB::table('admin_gifts')->where('note', 'Échange annulé')->count());
        $this->as('Gaspard')->postJson("/api/admin/echange/$id/annuler")->assertNotFound();
        $gone = $trade(['a_offer' => json_encode(['gold' => 1_000_000, 'power' => 0, 'items' => []])]);
        $this->as('Gaspard')->postJson("/api/admin/echange/$gone/annuler")->assertStatus(409)->assertJsonPath('message', 'Impossible : un des deux joueurs n’a plus tout ce qu’il a reçu.');
        $this->assertSame(997, $this->saved('Bob')['ores']['or']); // rien n'a bougé
    }

    public function test_comptes_lies(): void
    {
        $this->as('Bob')->postJson('/api/appareil', ['id' => 'court'])->assertStatus(422);
        foreach (['Bob', 'Lea', 'Bob'] as $p) {
            $this->as($p)->postJson('/api/appareil', ['id' => 'abcdefgh-12345678'])->assertOk();
        }
        $this->as('Modo')->postJson('/api/appareil', ['id' => 'un-autre-appareil-1'])->assertOk();
        $this->t['Faux'] = $this->as('Gaspard')->postJson('/api/admin/user/Modo/login')->json('token');
        $this->as('Faux')->postJson('/api/appareil', ['id' => 'abcdefgh-12345678'])->assertOk(); // un roi joue à sa place : ne compte pas
        $this->as('Gaspard')->getJson('/api/admin/doubles')->assertOk()->assertJsonCount(1, 'groups')->assertJsonCount(2, 'groups.0.accounts');
    }

    public function test_questions(): void
    {
        DB::table('banned_words')->insert(['word' => 'zut', 'seconds' => 60, 'active' => true, 'created_by' => 'Gaspard', 'created_at' => now(), 'updated_at' => now()]);
        foreach (['Une ?', 'Deux ?', 'Trois ?'] as $q) {
            $this->as('Bob')->postJson('/api/questions', ['text' => $q])->assertCreated();
        }
        $this->as('Bob')->postJson('/api/questions', ['text' => 'Quatre ?'])->assertStatus(422);
        $this->as('Bob')->getJson('/api/admin/questions')->assertForbidden();
        $id = $this->as('Modo')->getJson('/api/admin/questions')->assertOk()->assertJsonCount(3, 'questions')->json('questions.0.id');
        $this->as('Modo')->postJson('/api/admin/questions/9999', ['status' => 'done'])->assertNotFound();
        $this->as('Modo')->postJson("/api/admin/questions/$id", ['status' => 'open'])->assertOk();
        $this->as('Modo')->postJson("/api/admin/questions/$id", ['status' => 'done', 'reply' => 'Oui !'])->assertOk();
        $this->as('Bob')->getJson('/api/questions')->assertJsonPath('questions.0.reply', 'Oui !');
        $this->as('Bob')->getJson('/api/statut')->assertJsonPath('notifications.0.text', 'Oui !');
        $this->as('Lea')->postJson('/api/questions', ['text' => 'zut alors'])->assertForbidden();
    }

    public function test_demandes_de_pardon(): void
    {
        $ask = fn (string $p, string $pw = 'secret1') => $this->guest()->postJson('/api/pardon', ['pseudo' => $p, 'password' => $pw, 'text' => 'Je suis désolé']);
        $ban = fn (string $p) => $this->as('Gaspard')->postJson("/api/admin/user/$p/ban", ['minutes' => 60, 'reason' => 'Triche'])->assertOk();
        $ask('Bob')->assertStatus(422);
        $ban('Bob');
        $ban('Lea');
        $ask('Bob', 'faux')->assertStatus(422);
        $ask('Bob')->assertCreated();
        $ask('Bob')->assertStatus(409);
        $ask('Lea')->assertCreated();
        $list = $this->as('Gaspard')->getJson('/api/admin/pardons')->assertOk()->assertJsonCount(2, 'appeals')->assertJsonPath('appeals.0.reason', 'Triche')->json('appeals');
        $ids = array_column($list, 'id', 'pseudo');
        $this->as('Gaspard')->postJson('/api/admin/pardons/'.$ids['Bob'], ['ok' => true])->assertOk();
        $this->as('Gaspard')->postJson('/api/admin/pardons/'.$ids['Bob'], ['ok' => false])->assertNotFound();
        $this->as('Gaspard')->postJson('/api/admin/pardons/'.$ids['Lea'], ['ok' => false])->assertOk();
        $this->assertSame([false, true], [User::find($this->id('Bob'))->isBanned(), User::find($this->id('Lea'))->isBanned()]);
    }

    public function test_joueurs_a_surveiller(): void
    {
        $this->as('Gaspard')->postJson('/api/admin/user/Gaspard/surveiller', ['on' => true])->assertStatus(422);
        $this->as('Gaspard')->postJson('/api/admin/user/Bob/surveiller', ['on' => true])->assertOk()->assertJsonPath('players.0.pseudo', 'Bob');
        DB::table('player_watches')->insert(['admin_id' => $this->id('Lea'), 'user_id' => $this->id('Bob')]); // n'est plus admin
        $this->as('Bob')->getJson('/api/me')->assertOk();
        $this->as('Bob')->getJson('/api/me')->assertOk(); // déjà là : pas deux fois
        $this->travel(2)->minutes();
        $this->as('Bob')->getJson('/api/me')->assertOk();
        $this->assertSame([$this->id('Gaspard')], DB::table('player_notifications')->pluck('user_id')->all());
        $this->as('Gaspard')->postJson('/api/admin/user/Bob/surveiller', ['on' => false])->assertOk()->assertJsonCount(0, 'players');
    }

    public function test_aide_admin_et_tableau_de_bord(): void
    {
        $this->together();
        $this->as('Modo')->postJson('/api/admin/user/Bob/moderateur', ['on' => true])->assertForbidden();
        $this->as('Gaspard')->postJson('/api/admin/user/Gaspard/moderateur', ['on' => true])->assertStatus(422);
        $this->as('Gaspard')->postJson('/api/admin/user/Bob/moderateur', ['on' => true])->assertOk()->assertJsonPath('mod', true);
        $this->as('Bob')->getJson('/api/serveur')->assertJsonPath('mod', true);
        $this->as('Gaspard')->getJson('/api/admin/moderateurs')->assertJsonPath('players', ['Bob', 'Modo']);
        $this->as('Gaspard')->postJson('/api/admin/user/Bob/moderateur', ['on' => false])->assertOk();
        $this->as('Bob')->getJson('/api/admin/tchat')->assertForbidden();
        $this->as('Bob')->getJson('/api/admin/tableau')->assertForbidden();
        $this->as('Gaspard')->getJson('/api/admin/tableau')->assertOk()->assertJsonCount(4, 'online')->assertJsonPath('accounts', 4)->assertJsonPath('questions', 0);
    }
}
