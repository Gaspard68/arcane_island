<?php

namespace Tests\Feature;

use App\Http\Controllers\AdminIslandController;
use App\Http\Controllers\BingoController;
use App\Support\GameEvents;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Idées de la liste 4. */
class Idees34Test extends TestCase
{
    use RefreshDatabase;

    /** @var array<string, string> */
    private array $tokens = [];

    private function players(string ...$names): void
    {
        foreach ($names as $n) {
            $this->tokens[$n] = $this->postJson('/api/register', ['pseudo' => $n, 'password' => 'secret1'])->json('token');
            $this->rich($n);
        }
    }

    private function as(string $n): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($this->tokens[$n]);
    }

    private function id(string $n): int
    {
        return (int) DB::table('users')->where('pseudo', $n)->value('id');
    }

    private function gold(string $n): float
    {
        return json_decode(DB::table('game_saves')->where('user_id', $this->id($n))->value('data'))->gold;
    }

    public function test_bingo_ticket_cagnotte_et_tirage(): void
    {
        Carbon::setTestNow('2026-12-23 10:00:00');
        $this->players('Alice', 'Bob');
        $before = $this->gold('Alice');
        $this->as('Alice')->getJson('/api/bingo')->assertOk()->assertJsonPath('pot', 100)->assertJsonPath('cells', null)->assertJsonPath('drawn', [])
            ->assertJsonPath('draw_ms', Carbon::parse('2026-12-27 17:00:00')->getTimestampMs());
        $this->as('Alice')->postJson('/api/bingo')->assertOk()->assertJsonPath('pot', 109)->assertJsonCount(25, 'cells');
        $this->assertSame(10.0, round($before - $this->gold('Alice'), 2));
        $this->as('Alice')->postJson('/api/bingo')->assertStatus(409);
        $this->assertSame(10.0, round($before - $this->gold('Alice'), 2));
        $this->as('Bob')->postJson('/api/bingo')->assertOk()->assertJsonPath('pot', 118)->assertJsonPath('count', 2);
        // Alice remplit sa première rangée au 5e numéro, Bob plus tard
        DB::table('bingos')->update(['balls' => json_encode(range(1, 60))]);
        DB::table('bingo_tickets')->where('user_id', $this->id('Alice'))->update(['cells' => json_encode(range(1, 25))]);
        DB::table('bingo_tickets')->where('user_id', $this->id('Bob'))->update(['cells' => json_encode(range(30, 54))]);

        Carbon::setTestNow('2026-12-27 17:00:13');
        GameEvents::bingo();
        $this->as('Bob')->postJson('/api/bingo')->assertStatus(409);
        $this->as('Bob')->getJson('/api/bingo')->assertJsonPath('drawn', [1, 2, 3])->assertJsonPath('done', false)->assertJsonPath('open', false);
        Carbon::setTestNow('2026-12-27 17:00:25');
        GameEvents::bingo();
        GameEvents::bingo();
        $this->as('Bob')->getJson('/api/bingo')->assertJsonPath('done', true)->assertJsonPath('winners', ['Alice'])->assertJsonPath('last.pot', 118);
        $this->assertSame([118], DB::table('mails')->where('user_id', $this->id('Alice'))->pluck('gold')->map(fn ($g) => (int) $g)->all());
        $this->assertSame(0, DB::table('mails')->where('user_id', $this->id('Bob'))->count());
        Carbon::setTestNow('2026-12-27 17:11:00');
        $this->as('Bob')->getJson('/api/bingo')->assertJsonPath('count', 0)->assertJsonPath('open', true)->assertJsonPath('last.winners', ['Alice']);
        $this->assertSame(5, BingoController::lineAt(range(1, 25), range(1, 60)));
    }

    public function test_bingo_lance_par_un_admin_et_bingo_sans_joueur(): void
    {
        Carbon::setTestNow('2026-12-23 10:00:00');
        $this->players('Chef', 'Bob');
        DB::table('users')->where('pseudo', 'Chef')->update(['is_admin' => true]);
        $this->as('Bob')->postJson('/api/admin/bingo')->assertForbidden();
        $this->as('Chef')->postJson('/api/admin/bingo')->assertOk()->assertJsonPath('draw_ms', now()->addMinute()->getTimestampMs());
        Carbon::setTestNow('2026-12-23 10:01:10');
        $this->as('Chef')->postJson('/api/admin/bingo')->assertStatus(409);
        GameEvents::bingo();
        $this->assertSame(1, DB::table('bingos')->where('done', true)->whereNull('winners')->count());
        $this->assertSame(0, DB::table('mails')->count());
    }

    private function duel(string $a, string $b, string $win, string $at): void
    {
        DB::table('duels')->insert(['session_id' => 1, 'a_id' => $this->id($a), 'b_id' => $this->id($b), 'a_pseudo' => $a, 'b_pseudo' => $b, 'status' => 'done', 'winner_id' => $this->id($win), 'ended_at' => $at, 'created_at' => $at, 'updated_at' => $at]);
    }

    private function village(string $name, string ...$people): int
    {
        $id = DB::table('villages')->insertGetId(['name' => $name, 'owner_id' => $this->id($people[0]), 'created_at' => now(), 'updated_at' => now()]);
        foreach ($people as $i => $p) {
            DB::table('village_members')->insert(['village_id' => $id, 'user_id' => $this->id($p), 'slot' => $i, 'created_at' => now(), 'updated_at' => now()]);
        }

        return $id;
    }

    public function test_ligue_des_duels(): void
    {
        Carbon::setTestNow('2026-12-23 10:00:00');
        $this->players('Alice', 'Bob', 'Carla');
        $this->as('Alice')->getJson('/api/ligue')->assertOk()->assertJsonPath('me.place', null)->assertJsonPath('top', [])->assertJsonPath('last', null)->assertJsonPath('season', 202612);
        foreach (range(1, 5) as $i) { // seuls trois duels par jour comptent contre le même joueur
            $this->duel('Alice', 'Bob', 'Alice', "2026-12-22 1$i:00:00");
        }
        $this->duel('Bob', 'Carla', 'Carla', '2026-12-23 09:00:00');
        $this->duel('Bob', 'Alice', 'Bob', '2026-11-12 09:00:00');
        $this->as('Alice')->getJson('/api/ligue')->assertJsonPath('me.points', 75)->assertJsonPath('me.place', 1)->assertJsonPath('top.1.pseudo', 'Carla')->assertJsonPath('top.2.points', 0)->assertJsonPath('last.losses', 1);
    }

    public function test_monstres_a_venger(): void
    {
        Carbon::setTestNow('2026-12-23 10:00:00');
        $this->players('Alice', 'Bob', 'Carla', 'Dan', 'Eve');
        DB::table('friendships')->insert(['user_id' => $this->id('Alice'), 'friend_id' => $this->id('Bob'), 'status' => 'accepted', 'created_at' => now(), 'updated_at' => now()]);
        $this->village('Bois', 'Alice', 'Carla');
        $this->as('Alice')->postJson('/api/guild', ['name' => 'Les Loups', 'tag' => 'LOU'])->assertSuccessful();
        DB::table('guild_members')->insert(['guild_id' => DB::table('guilds')->value('id'), 'user_id' => $this->id('Dan'), 'created_at' => now(), 'updated_at' => now()]);
        $die = fn (string $m) => $this->as('Alice')->postJson('/api/vengeance', ['monster' => $m, 'world' => 'foret']);
        $die('loup')->assertOk()->assertJsonPath('list.0.level', 1)->assertJsonPath('list.0.why', null);
        $die('loup')->assertStatus(409);
        Carbon::setTestNow('2026-12-23 10:01:00');
        $die('loup')->assertJsonPath('list.0.level', 2)->assertJsonPath('list.0.bounty', 700);
        foreach (['Bob' => 'ami', 'Carla' => 'village', 'Dan' => 'guilde'] as $who => $why) {
            $this->as($who)->getJson('/api/vengeance')->assertJsonPath('list.0.why', $why)->assertJsonPath('list.0.victim', 'Alice');
        }
        $id = DB::table('nemeses')->value('id');
        $this->as('Eve')->getJson('/api/vengeance')->assertJsonPath('list', []);
        $this->as('Eve')->postJson("/api/vengeance/$id")->assertForbidden();
        $this->as('Alice')->postJson("/api/vengeance/$id")->assertForbidden();
        $this->as('Bob')->postJson("/api/vengeance/$id")->assertOk()->assertJsonPath('gold', 700)->assertJsonPath('victim', 'Alice');
        $this->as('Bob')->postJson("/api/vengeance/$id")->assertNotFound();
        $this->assertSame([700], DB::table('mails')->where('user_id', $this->id('Bob'))->pluck('gold')->map(fn ($v) => (int) $v)->all());
        $this->assertSame(1, DB::table('mails')->where('user_id', $this->id('Alice'))->count());
        foreach (range(1, 4) as $i) { // cinq primes par jour au plus
            DB::table('nemeses')->insert(['user_id' => $this->id('Eve'), 'monster' => 'x', 'world' => 'x', 'name' => 'X', 'slain_by' => $this->id('Bob'), 'slain_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        }
        foreach (['ours', 'slime', 'crabe', 'renard'] as $m) {
            $die($m)->assertOk();
        }
        $left = DB::table('nemeses')->where('user_id', $this->id('Alice'))->whereNull('slain_at')->pluck('id');
        $this->assertCount(3, $left);
        $this->as('Bob')->postJson("/api/vengeance/$left[0]")->assertOk()->assertJsonPath('gold', 0);
    }

    public function test_radio_de_l_ile(): void
    {
        Carbon::setTestNow('2026-12-23 10:00:00');
        $this->players('Alice', 'Bob', 'Carla');
        $this->as('Bob')->postJson('/api/mp/sync', ['world' => 'base', 'x' => 0, 'z' => 0, 'rot' => 0]);
        $this->as('Alice')->getJson('/api/radio')->assertOk()->assertJsonPath('list', []);
        $this->as('Alice')->postJson('/api/radio', ['style' => 'pirate', 'to' => 'Personne'])->assertNotFound();
        $t = now()->getTimestampMs();
        $this->as('Alice')->postJson('/api/radio', ['style' => 'pirate', 'to' => 'Bob', 'message' => 'Joyeux Noël !'])->assertOk()->assertJsonPath('list.0.to', 'Bob')->assertJsonCount(1, 'list');
        $this->as('Alice')->postJson('/api/radio', ['style' => 'pirate'])->assertStatus(409);
        $two = $this->as('Bob')->postJson('/api/radio', ['style' => 'boss'])->assertOk()->json('list');
        $this->assertSame($two[0]['ends'], $two[1]['starts']);
        $first = $two[0]['id'];
        $this->as('Bob')->postJson("/api/radio/$first/enlever")->assertForbidden();
        $left = $this->as('Alice')->postJson("/api/radio/$first/enlever")->assertOk()->assertJsonCount(1, 'list')->json('list.0');
        $this->assertLessThan($two[1]['starts'], $left['starts']);
        $this->as('Alice')->postJson("/api/radio/$first/enlever")->assertNotFound();
        foreach (range(1, 9) as $i) {
            DB::table('radio_plays')->insert(['user_id' => $this->id('Bob'), 'pseudo' => 'Bob', 'style' => 'boss', 'starts_ms' => 1, 'ends_ms' => $left['ends']]);
        }
        $this->as('Carla')->postJson('/api/radio', ['style' => 'boss'])->assertStatus(409);
    }

    public function test_journal_du_village(): void
    {
        Carbon::setTestNow('2026-12-23 10:00:00');
        $this->players('Alice', 'Bob');
        $this->as('Alice')->getJson('/api/village/journal')->assertNotFound();
        $this->village('Bois', 'Alice', 'Bob');
        $this->duel('Alice', 'Bob', 'Alice', '2026-12-22 10:00:00');
        DB::table('nemeses')->insert(['user_id' => $this->id('Bob'), 'monster' => 'loup', 'world' => 'x', 'name' => 'X', 'level' => 3, 'created_at' => now(), 'updated_at' => now()]);
        DB::table('photos')->insert(['user_id' => $this->id('Bob'), 'pseudo' => 'Bob', 'caption' => 'La plage', 'data' => 'data:image/jpeg;base64,AA', 'votes' => 2, 'created_at' => now(), 'updated_at' => now()]);
        DB::table('bingos')->insert(['week' => 202651, 'draw_at' => '2026-12-22 17:00:00', 'balls' => '[]', 'winners' => '["Bob"]', 'done' => true]);
        $this->as('Alice')->getJson('/api/village/journal')->assertOk()->assertJsonPath('week', 202651)->assertJsonPath('photo', null)->assertJsonPath('duels', null)->assertJsonPath('falls', null);
        Carbon::setTestNow('2026-12-27 09:00:00');
        foreach (range(1, 2) as $i) {
            $this->as('Alice')->getJson('/api/village/journal')->assertOk()->assertJsonPath('week', 202652)->assertJsonPath('village', 'Bois')->assertJsonPath('duels.pseudo', 'Alice')->assertJsonPath('duels.n', 1)
                ->assertJsonPath('falls.pseudo', 'Bob')->assertJsonPath('falls.n', 3)->assertJsonPath('photo.caption', 'La plage')->assertJsonPath('arrivals', ['Alice', 'Bob'])->assertJsonPath('bingo', ['Bob']);
        }
    }

    public function test_village_contre_village(): void
    {
        Carbon::setTestNow('2027-01-05 12:00:00');
        $this->players('Alice', 'Bob', 'Carla', 'Dan');
        $this->as('Alice')->getJson('/api/village/epreuves')->assertOk()->assertJsonPath('village', null)->assertJsonPath('war', null)->assertJsonPath('next_ms', Carbon::parse('2027-01-05 23:00:00')->getTimestampMs());
        $a = $this->village('Bois', 'Alice', 'Bob');
        $b = $this->village('Lac', 'Carla');
        GameEvents::villageWars();
        $this->assertSame(0, DB::table('village_wars')->count());
        Carbon::setTestNow('2027-01-06 08:00:00'); // le premier mercredi du mois
        GameEvents::villageWars();
        GameEvents::villageWars();
        $this->assertSame(1, DB::table('village_wars')->count());
        $go = fn (string $who, string $trial, int $n) => $this->as($who)->postJson('/api/village/epreuves', ['trial' => $trial, 'n' => $n]);
        $go('Alice', 'chasse', 40)->assertOk()->assertJsonPath('war.mine', 40)->assertJsonPath('war.us.score', 20)->assertJsonPath('war.trial', 'chasse');
        $go('Alice', 'peche', 4)->assertStatus(409);
        $go('Dan', 'chasse', 4)->assertStatus(409);
        foreach (range(1, 4) as $i) {
            $go('Bob', 'chasse', 60)->assertOk();
        }
        $this->as('Bob')->getJson('/api/village/epreuves')->assertJsonPath('war.mine', 200)->assertJsonPath('war.us.score', 120)->assertJsonPath('war.us.best.0.pseudo', 'Bob');
        Carbon::setTestNow('2027-01-07 08:00:00');
        $go('Carla', 'recolte', 60)->assertOk()->assertJsonPath('war.them.score', 120)->assertJsonPath('war.day', 1);
        Carbon::setTestNow('2027-01-11 08:00:00');
        $go('Carla', 'tout', 60)->assertStatus(409);
        GameEvents::villageWars();
        $this->as('Alice')->getJson('/api/village/epreuves')->assertJsonPath('war.done', true)->assertJsonPath('war.winner', $a)->assertJsonPath('statue', 202701)->assertJsonPath('next_ms', Carbon::parse('2027-02-02 23:00:00')->getTimestampMs());
        $this->as('Carla')->getJson('/api/village/epreuves')->assertJsonPath('statue', null);
        $this->assertSame(1000, (int) DB::table('mails')->where('user_id', $this->id('Bob'))->max('gold'));
        $this->assertSame(250, (int) DB::table('mails')->where('user_id', $this->id('Carla'))->max('gold'));

        // un admin peut les lancer lui-même, une fois par mois ; sans aucun point, c'est une égalité
        DB::table('users')->where('pseudo', 'Dan')->update(['is_admin' => true]);
        $this->as('Bob')->postJson('/api/admin/epreuves')->assertForbidden();
        $this->as('Dan')->postJson('/api/admin/epreuves')->assertStatus(409);
        Carbon::setTestNow('2027-02-01 08:00:00');
        $this->as('Dan')->postJson('/api/admin/epreuves')->assertOk();
        Carbon::setTestNow('2027-02-06 08:00:00');
        GameEvents::villageWars();
        $this->as('Alice')->getJson('/api/village/epreuves')->assertJsonPath('war.done', true)->assertJsonPath('war.winner', null);
        DB::table('villages')->where('id', $b)->delete();
        Carbon::setTestNow('2027-03-01 08:00:00');
        $this->as('Dan')->postJson('/api/admin/epreuves')->assertStatus(422);
    }

    public function test_boite_a_idees(): void
    {
        $this->players('Alice', 'Bob', 'Chef');
        DB::table('users')->where('pseudo', 'Chef')->update(['is_admin' => true]);
        foreach (['Un train volant', 'Des pingouins', 'Un volcan'] as $t) {
            $this->as('Alice')->postJson('/api/idees', ['text' => $t])->assertOk();
        }
        $this->as('Alice')->postJson('/api/idees', ['text' => 'Encore une'])->assertStatus(429);
        $id = DB::table('suggestions')->where('text', 'Des pingouins')->value('id');
        $this->as('Alice')->postJson("/api/idees/$id/vote")->assertStatus(422);
        $this->as('Bob')->postJson("/api/idees/$id/vote")->assertOk()->assertJsonPath('list.0.text', 'Des pingouins')->assertJsonPath('list.0.votes', 1)->assertJsonPath('list.0.voted', true);
        $this->as('Bob')->getJson('/api/idees?tri=new')->assertJsonPath('list.0.text', 'Un volcan');
        $this->as('Bob')->postJson("/api/idees/$id/vote")->assertOk()->assertJsonPath('list.1.votes', 0);
        $this->as('Bob')->postJson("/api/admin/idees/$id", ['status' => 'faite'])->assertForbidden();
        $this->as('Chef')->postJson("/api/admin/idees/$id", ['status' => 'faite'])->assertOk()->assertJsonPath('list.2.status', 'faite');
        $this->assertSame(1, DB::table('mails')->where('user_id', $this->id('Alice'))->count());
        $this->as('Bob')->postJson("/api/idees/$id/effacer")->assertForbidden();
        $this->as('Alice')->postJson("/api/idees/$id/effacer")->assertOk()->assertJsonCount(2, 'list');
        $this->as('Chef')->postJson("/api/admin/idees/$id", ['status' => 'faite'])->assertNotFound();
    }

    public function test_ile_brouillon(): void
    {
        $this->players('Alice', 'Chef');
        DB::table('users')->where('pseudo', 'Chef')->update(['is_admin' => true]);
        $isle = ['name' => ' Bora ', 'universe' => 'Univers du Miel', 'data' => ['kind' => 'normal', 'ground' => 1, 'sand' => 2, 'sea' => 3, 'sky' => 4, 'size' => 40, 'lmin' => 5, 'lmax' => 9, 'deco' => 'foret', 'relief' => true, 'music' => 'pirate']];
        $this->as('Alice')->postJson('/api/admin/iles', $isle)->assertForbidden();
        $this->as('Chef')->postJson('/api/admin/iles', array_replace_recursive($isle, ['data' => ['lmax' => 2]]))->assertStatus(422);
        $id = $this->as('Chef')->postJson('/api/admin/iles', $isle)->assertOk()->assertJsonPath('list.0.name', 'Bora')->assertJsonPath('list.0.public', false)->json('id');
        $w = "ile_a$id";
        $spawner = ['world' => $w, 'kind' => 'spawner', 'x' => 1, 'z' => 2, 'data' => ['base' => 'loup', 'count' => 4, 'radius' => 6, 'delay' => 20, 'level' => 30, 'variants' => ['dore', 'paisible']]];
        $this->as('Chef')->postJson('/api/admin/choses', $spawner)->assertCreated();
        $this->as('Chef')->postJson('/api/admin/choses', ['kind' => 'minerai'] + $spawner)->assertStatus(422); // quel minerai ?
        $this->as('Chef')->postJson('/api/admin/choses', array_replace_recursive($spawner, ['data' => ['variants' => ['dore', 'inconnu']]]))->assertStatus(422);
        $this->as('Chef')->postJson('/api/admin/choses', array_replace_recursive($spawner, ['data' => ['variants' => ['dore', 'dore']]]))->assertStatus(422);
        // tout se règle : le retour de 1 seconde à 7 jours (0 = jamais), ce que donne un arbre et en combien de coups
        $arbre = ['world' => $w, 'kind' => 'arbre', 'x' => 3, 'z' => 2];
        foreach ([['delay' => 604801], ['delay' => -1], ['give' => 0], ['give' => 1001], ['hits' => 0], ['hits' => 101]] as $trop) {
            $this->as('Chef')->postJson('/api/admin/choses', $arbre + ['data' => $trop])->assertStatus(422);
        }
        foreach ([['delay' => 0], ['delay' => 1, 'give' => 50, 'hits' => 2], ['delay' => 604800]] as $bon) {
            $n = $this->as('Chef')->postJson('/api/admin/choses', $arbre + ['data' => $bon])->assertCreated()->json('id');
            $this->as('Chef')->postJson("/api/admin/choses/$n/enlever")->assertOk();
        }
        // en secret : seul un admin voit l'île et ce qu'il y a dessus
        $this->as('Alice')->getJson('/api/iles')->assertOk()->assertJsonCount(0, 'list');
        $this->as('Alice')->getJson("/api/monde/$w/choses")->assertOk()->assertJsonCount(0, 'things');
        $this->as('Chef')->getJson("/api/monde/$w/choses")->assertJsonCount(1, 'things')->assertJsonPath('things.0.data.level', 30)->assertJsonPath('things.0.data.variants', ['dore', 'paisible']);
        $sig = $this->as('Alice')->getJson('/api/serveur')->json('islands');
        $this->as('Alice')->postJson("/api/admin/iles/$id/publier", ['public' => true])->assertForbidden();
        $this->as('Chef')->postJson("/api/admin/iles/$id/publier", ['public' => true])->assertOk()->assertJsonPath('list.0.public', true);
        $this->assertNotSame($sig, $this->as('Alice')->getJson('/api/serveur')->json('islands'));
        $this->as('Alice')->getJson('/api/iles')->assertJsonPath('list.0.world', $w)->assertJsonPath('list.0.universe', 'Univers du Miel');
        $this->as('Alice')->getJson("/api/monde/$w/choses")->assertJsonCount(1, 'things');
        $this->as('Chef')->postJson("/api/admin/iles/$id", ['name' => 'Miel'] + $isle)->assertOk()->assertJsonPath('list.0.name', 'Miel');
        $this->as('Chef')->postJson("/api/admin/iles/$id/publier", ['public' => false])->assertOk()->assertJsonPath('list.0.public', false);
        $this->as('Alice')->postJson("/api/admin/iles/$id/effacer")->assertForbidden();
        $this->as('Chef')->postJson("/api/admin/iles/$id/effacer")->assertOk()->assertJsonCount(0, 'list');
        $this->assertSame(0, DB::table('world_things')->where('world', $w)->count());
        foreach (['', '/publier', '/effacer'] as $u) {
            $this->as('Chef')->postJson("/api/admin/iles/$id$u", $isle + ['public' => true])->assertNotFound();
        }
        DB::table('admin_islands')->insert(array_fill(0, AdminIslandController::MAX, ['name' => 'x', 'universe' => 'x', 'data' => '{}', 'by_pseudo' => 'Chef']));
        $this->as('Chef')->postJson('/api/admin/iles', $isle)->assertStatus(422);
    }

    public function test_copier_une_construction(): void
    {
        $this->players('Alice', 'Chef');
        DB::table('users')->where('pseudo', 'Chef')->update(['is_admin' => true]);
        $things = [
            ['kind' => 'decor', 'x' => 1, 'z' => 1, 'rot' => 0, 'data' => ['type' => 'banc', 'size' => 1]],
            ['kind' => 'pnj', 'x' => 2, 'z' => 1, 'rot' => 1, 'data' => ['name' => 'Zoé', 'lines' => ['Salut'], 'fns' => [['k' => 'parler']]]],
            ['kind' => 'arbre', 'x' => 3, 'z' => 1, 'rot' => 1, 'data' => ['type' => 'pin', 'wood' => 'bois_givre']],
        ];
        $this->as('Alice')->postJson('/api/admin/choses/lot', ['world' => 'foret', 'things' => $things])->assertForbidden();
        $ids = $this->as('Chef')->postJson('/api/admin/choses/lot', ['world' => 'foret', 'things' => $things])->assertCreated()->assertJsonCount(3, 'ids')->json('ids');
        $this->as('Alice')->getJson('/api/monde/foret/choses')->assertJsonPath('things.1.data.fns.0.k', 'parler')->assertJsonPath('things.2.data.wood', 'bois_givre');
        $bad = $things;
        $bad[2]['data']['wood'] = '<b>';
        $this->as('Chef')->postJson('/api/admin/choses/lot', ['world' => 'foret', 'things' => $bad])->assertStatus(422);
        $this->assertSame(3, DB::table('world_things')->count());
        $this->as('Alice')->postJson('/api/admin/choses/enlever', ['ids' => $ids])->assertForbidden();
        $this->as('Chef')->postJson('/api/admin/choses/enlever', ['ids' => $ids])->assertOk()->assertJsonPath('removed', 3);
        DB::table('world_things')->insert(array_fill(0, 148, ['world' => 'foret', 'kind' => 'decor', 'x' => 0, 'z' => 0, 'data' => '{}', 'by_pseudo' => 'Chef']));
        $this->as('Chef')->postJson('/api/admin/choses/lot', ['world' => 'foret', 'things' => $things])->assertStatus(422);
    }
}
