<?php

namespace Tests\Feature;

use App\Http\Controllers\PostcardController;
use App\Support\GameEvents;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Les failles et les bugs trouvés pendant la chasse du 25 décembre : chacun a son test, pour qu'il ne revienne pas. */
class Failles2Test extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo, ?array $save = null): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->assertCreated()->json('token');
        if ($save) {
            $this->rich($pseudo, $save);
        }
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

    public function test_la_colocation_reste_aux_autres_quand_son_createur_supprime_son_compte(): void
    {
        [$g, $a, $b] = [$this->player('Gaspard'), $this->player('Alice'), $this->player('Bob')];
        $home = $this->as($a)->postJson('/api/coloc', ['name' => 'Chez nous'])->assertOk()->json('home.id');
        DB::table('shared_home_members')->insert(['home_id' => $home, 'user_id' => $this->id('Bob'), 'room' => 1, 'created_at' => now(), 'updated_at' => now()]);
        $this->as($g)->postJson('/api/admin/user/Alice/delete')->assertOk();
        $this->emptyTrash();
        $this->as($b)->getJson('/api/coloc')->assertOk()->assertJsonPath('home.id', $home)->assertJsonPath('home.mine', true)->assertJsonCount(1, 'home.members');
        $this->as($g)->postJson('/api/admin/user/Bob/delete')->assertOk();
        $this->emptyTrash();
        $this->assertSame(0, DB::table('shared_homes')->count()); // plus personne
    }

    public function test_renvoyer_un_habitant_ne_fait_pas_monter_la_moyenne_du_village(): void
    {
        $this->travelTo('2027-01-06 08:00:00');
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->player('Carla');
        foreach ([['Bois', 'Alice', 'Bob'], ['Lac', 'Carla']] as $v) {
            $id = DB::table('villages')->insertGetId(['name' => $v[0], 'owner_id' => $this->id($v[1]), 'created_at' => now(), 'updated_at' => now()]);
            foreach (array_slice($v, 1) as $i => $p) {
                DB::table('village_members')->insert(['village_id' => $id, 'user_id' => $this->id($p), 'slot' => $i, 'created_at' => now(), 'updated_at' => now()]);
            }
        }
        GameEvents::villageWars();
        $this->as($b)->postJson('/api/village/epreuves', ['trial' => 'chasse', 'n' => 40])->assertOk()->assertJsonPath('war.us.score', 20);
        DB::table('village_members')->where('user_id', $this->id('Bob'))->delete();
        $this->as($a)->getJson('/api/village/epreuves')->assertOk()->assertJsonPath('war.us.score', 20);
    }

    public function test_tirer_plus_souvent_a_la_corde_ne_fait_pas_tirer_plus_vite(): void
    {
        $this->travelTo('2026-12-25 12:00:00'); // l'heure de départ est gardée à la seconde près
        $tok = [];
        foreach (['Alice', 'Bob'] as $p) {
            $tok[$p] = $this->player($p);
            $this->sync($tok[$p]);
        }
        DB::table('users')->update(['mp_session_id' => DB::table('users')->where('pseudo', 'Alice')->value('mp_session_id')]);
        array_map(fn (string $t) => $this->sync($t), $tok);
        $id = $this->as($tok['Alice'])->postJson('/api/party', ['type' => 'corde'])->assertCreated()->json('game.id');
        $this->as($tok['Bob'])->postJson('/api/party/join', ['id' => $id])->assertOk();
        $this->as($tok['Alice'])->postJson('/api/party/start')->assertOk();
        $score = fn (): float => (float) DB::table('party_players')->where('user_id', $this->id('Alice'))->value('score');
        $before = $score();
        for ($i = 0; $i < 20; $i++) { // 20 envois en 2 secondes
            $this->travel(100)->milliseconds();
            $this->as($tok['Alice'])->postJson('/api/party/pull', ['pulls' => 20])->assertOk();
        }
        $this->assertEqualsWithDelta(6, $score() - $before, 1); // 3 par seconde
        $before = $score();
        foreach ([950, 1050, 980] as $ms) { // un joueur honnête : tout compte, même si l'envoi arrive un peu tôt
            $this->travel($ms)->milliseconds();
            $this->as($tok['Alice'])->postJson('/api/party/pull', ['pulls' => 2])->assertOk();
        }
        $this->assertSame(6.0, $score() - $before);
    }

    private function sync(string $token): void
    {
        $this->as($token)->postJson('/api/mp/sync', ['world' => 'hub_origine', 'state' => ['x' => 0, 'z' => 0, 'hp' => 100, 'max' => 100]])->assertOk();
    }

    public function test_aux_echecs_le_serveur_connait_les_regles(): void
    {
        [$a, $b] = [$this->player('Alice'), $this->player('Bob')];
        $id = $this->as($a)->postJson('/api/boards', ['type' => 'echecs', 'pseudo' => 'Bob'])->assertCreated()->json('game.id');
        $this->as($b)->postJson("/api/boards/$id/accept")->assertOk();
        $play = fn (string $who, array $d) => $this->as($who)->postJson("/api/boards/$id/play", $d);
        $play($a, ['move' => 'd1h8'])->assertStatus(422); // la dame ne saute pas
        $play($a, ['move' => 'f2f3'])->assertOk();
        $play($b, ['end' => 'pat'])->assertStatus(409); // pas d'égalité inventée
        $play($b, ['move' => 'e7e5'])->assertOk();
        $play($a, ['move' => 'g2g4'])->assertOk()->assertJsonPath('game.status', 'on');
        $play($b, ['move' => 'd8h4'])->assertOk()->assertJsonPath('game.status', 'done')->assertJsonPath('game.won', true)->assertJsonPath('game.state.end', 'mat');
        $this->as($a)->postJson("/api/boards/$id/leave")->assertStatus(404);
    }

    public function test_bataille_navale_une_case_ecrite_en_texte_compte_comme_les_autres(): void
    {
        [$a, $b] = [$this->player('Alice'), $this->player('Bob')];
        $id = $this->as($a)->postJson('/api/boards', ['type' => 'naval', 'pseudo' => 'Bob'])->assertCreated()->json('game.id');
        $this->as($b)->postJson("/api/boards/$id/accept")->assertOk();
        $fleet = [[0, 1, 2, 3, 4], [10, 11, 12, 13], [20, 21, 22], [30, 31, 32], [49, 59]];
        $this->as($a)->postJson("/api/boards/$id/play", ['ships' => $fleet])->assertOk();
        $this->as($b)->postJson("/api/boards/$id/play", ['ships' => $fleet])->assertOk();
        $this->as($a)->postJson("/api/boards/$id/play", ['cell' => '49'])->assertOk()->assertJsonPath('game.state.shots.0', [49, true]);
        $this->as($b)->postJson("/api/boards/$id/play", ['cell' => 99])->assertOk();
        $this->as($a)->postJson("/api/boards/$id/play", ['cell' => 49])->assertStatus(409);
    }

    public function test_un_joueur_ne_peut_pas_en_bloquer_un_autre_a_la_connexion(): void
    {
        $login = fn (string $ip, string $password) => $this->withServerVariables(['REMOTE_ADDR' => $ip])->postJson('/api/login', ['pseudo' => 'Alice', 'password' => $password]);
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.1'])->player('Alice');
        foreach (range(1, 30) as $i) { // un méchant se trompe exprès, encore et encore
            $this->travel(7)->seconds();
            $login('10.0.0.9', 'faux'.$i);
        }
        $this->travel(7)->seconds();
        $login('10.0.0.9', 'secret1')->assertStatus(429);
        $login('10.0.0.1', 'secret1')->assertOk(); // chez elle, Alice se connecte toujours
        $this->postJson('/api/login', ['pseudo' => ['Alice'], 'password' => 'secret1'])->assertStatus(422);
    }

    public function test_une_faute_de_frappe_ne_supprime_pas_un_autre_joueur(): void
    {
        $g = $this->player('Gaspard');
        $this->player('Alice');
        foreach ([['delete', []], ['reset', []], ['king', ['king' => true]], ['admin', ['admin' => true]]] as [$do, $data]) {
            $r = $this->as($g)->postJson("/api/admin/user/Ali/$do", $data)->assertStatus(422);
            $this->assertStringContainsString('« Alice »', $r->json('message'));
        }
        $this->as($g)->getJson('/api/admin/user/Ali')->assertOk(); // regarder sa fiche : une partie du pseudo suffit toujours
        $this->as($g)->postJson('/api/admin/user/alice/delete')->assertOk(); // les majuscules ne comptent pas
    }

    public function test_louer_une_monture_que_son_proprietaire_n_a_plus(): void
    {
        $a = $this->player('Alice', ['boxes' => [[['uid' => 'm1', 'type' => 'loup']]]]);
        $b = $this->player('Bob', ['gold' => 500]);
        $id = $this->as($a)->postJson('/api/rentals', ['uid' => 'm1', 'name' => 'Loup', 'price' => 200])->assertCreated()->json('rentals.0.id');
        DB::table('users')->where('pseudo', 'Bob')->update(['blocked' => json_encode(['acheter'])]);
        $this->as($b)->postJson("/api/rentals/$id/rent")->assertStatus(403);
        DB::table('users')->where('pseudo', 'Bob')->update(['blocked' => null]);
        $this->rich('Alice', ['boxes' => [[]]]); // vendue
        $this->as($b)->withHeader('X-Led', '0')->postJson("/api/rentals/$id/rent")->assertStatus(409);
        $this->as($b)->getJson('/api/rentals')->assertOk()->assertJsonPath('rentals', []);
        $this->assertSame(0, DB::table('admin_gifts')->count());
    }

    public function test_un_joueur_ne_peut_pas_vider_l_album_de_cartes_d_un_autre(): void
    {
        [$a] = [$this->player('Alice'), $this->player('Bob'), $this->player('Chloe')];
        $row = ['to_id' => $this->id('Bob'), 'from_id' => $this->id('Chloe'), 'from_pseudo' => 'Chloe', 'text' => 'Bisous', 'image' => 'x', 'created_at' => now(), 'updated_at' => now()];
        DB::table('postcards')->insert(array_fill(0, 15, $row));
        foreach (range(1, 12) as $i) {
            $this->travel(1)->minutes();
            $this->as($a)->postJson('/api/postcards', ['to' => 'Bob', 'text' => "Carte $i", 'image' => 'data:image/jpeg;base64,/9j/AAAA'])->assertCreated();
        }
        $this->assertSame(PostcardController::KEEP, DB::table('postcards')->count());
        $this->assertSame(PostcardController::PER_SENDER, DB::table('postcards')->where('from_pseudo', 'Alice')->count());
        $this->assertSame('Carte 12', DB::table('postcards')->orderByDesc('id')->value('text'));
    }

    public function test_les_appareils_gardes_sont_limites(): void
    {
        $a = $this->player('Alice');
        foreach (range(10, 42) as $i) {
            $this->travel(1)->minutes();
            $this->as($a)->postJson('/api/appareil', ['id' => "appareil-numero-$i"])->assertOk();
        }
        $this->assertSame(30, DB::table('player_devices')->count());
        $this->assertTrue(DB::table('player_devices')->where('device', hash('sha256', 'appareil-numero-42'))->exists());
    }
}
