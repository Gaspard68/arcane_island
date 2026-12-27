<?php

namespace Tests\Feature;

use App\Http\Controllers\IslandWorkController;
use App\Http\Controllers\MailController;
use App\Models\User;
use App\Support\GameEvents;
use App\Support\SaveItems;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Liste 11 : phrases des jeux à plusieurs, île qui grandit, concours de la semaine */
class Liste11Test extends TestCase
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

    public function test_les_phrases_des_jeux_passent_par_le_serveur(): void
    {
        $a = $this->player('Ana');
        $b = $this->player('Bob');
        $bob = (int) User::where('pseudo', 'Bob')->value('id');
        $msg = ['game' => 'histoire', 'text' => "  Il  était\nune fois ", 'n' => 2, 'to' => [$bob]];
        $this->postJson('/api/mp/texte', $msg)->assertStatus(401);
        $this->as($a)->postJson('/api/mp/texte', $msg)->assertOk()->assertExactJson(['text' => 'Il était une fois', 'sent' => 0]); // pas dans une session
        foreach ([$a, $b] as $t) {
            $this->as($t)->postJson('/api/mp/hello')->assertOk();
            $this->as($t)->postJson('/api/mp/sync', ['world' => 'plaines', 'state' => ['x' => 1, 'z' => 1]])->assertOk();
        }
        $s = DB::table('mp_presence')->where('user_id', $bob)->value('session_id');
        DB::table('mp_presence')->update(['session_id' => $s]);
        $this->as($a)->postJson('/api/mp/texte', $msg)->assertOk()->assertJsonPath('sent', 1);
        $this->as($a)->postJson('/api/mp/texte', ['text' => "\u{2003}\u{2003}"] + $msg)->assertStatus(422);
        $this->as($a)->post('/api/mp/texte', ['text' => "\xff\xfe"] + $msg, ['Accept' => 'application/json'])->assertStatus(422)->assertJsonPath('message', 'Écris quelque chose d’abord.'); // texte mal encodé
        $this->as($a)->postJson('/api/mp/texte', ['game' => 'autre'] + $msg)->assertStatus(422);
        DB::table('banned_words')->insert(['word' => 'zut', 'seconds' => 60, 'active' => true, 'created_by' => 'Test', 'created_at' => now(), 'updated_at' => now()]);
        $this->as($a)->postJson('/api/mp/texte', ['text' => 'zut alors'] + $msg)->assertStatus(403);
        User::where('id', $bob)->update(['blocked' => json_encode(['tchat'])]);
        $this->as($b)->postJson('/api/mp/texte', $msg)->assertStatus(403);
    }

    public function test_l_ile_grandit_avec_les_dons_de_tout_le_serveur(): void
    {
        $this->travelTo(Carbon::parse('2027-01-05 10:00', 'Europe/Paris'));
        $a = $this->player('Ana');
        $this->as($a)->getJson('/api/ile')->assertOk()->assertJsonPath('open', false)->assertJsonPath('done', 0);
        $this->as($a)->postJson('/api/ile', ['wood' => 10, 'stone' => 10])->assertStatus(409);
        GameEvents::islandWorks();
        $this->as($a)->postJson('/api/ile', ['wood' => 150, 'stone' => 20])->assertOk()->assertJsonPath('took', ['wood' => 150, 'stone' => 20])->assertJsonPath('wood', 150)->assertJsonPath('top.0.pseudo', 'Ana');
        $this->as($a)->postJson('/api/ile', ['wood' => 150, 'stone' => 0])->assertOk()->assertJsonPath('took.wood', 50)->assertJsonPath('mine', [200, 20]); // au plus 200 chacun
        $this->as($a)->postJson('/api/ile', ['wood' => 9999, 'stone' => 0])->assertStatus(422);
        GameEvents::islandWorks(); // les habitants aident
        $this->assertSame(204, (int) DB::table('island_works')->value('wood'));
        DB::table('island_works')->update(['wood' => 599, 'stone' => 399]);
        $b = $this->player('Bob');
        $this->as($b)->postJson('/api/ile', ['wood' => 50, 'stone' => 50])->assertOk()->assertJsonPath('took', ['wood' => 1, 'stone' => 1])->assertJsonPath('done', 1)->assertJsonPath('open', false);
        GameEvents::islandWorks(); // la même semaine : pas de nouveau chantier
        $this->assertSame(1, DB::table('island_works')->count());
        $this->travelTo(Carbon::parse('2027-01-11 10:00', 'Europe/Paris'));
        GameEvents::islandWorks();
        $this->as($b)->getJson('/api/ile')->assertJsonPath('part', 2)->assertJsonPath('done', 1)->assertJsonPath('open', true)->assertJsonPath('mine', [0, 0]);
        DB::table('island_works')->where('part', 2)->update(['part' => count(IslandWorkController::PARTS), 'done_at' => now()]);
        $this->travelTo(Carbon::parse('2027-01-18 10:00', 'Europe/Paris'));
        GameEvents::islandWorks(); // tout est construit
        $this->as($b)->getJson('/api/ile')->assertJsonPath('done', 10)->assertJsonPath('open', false);
    }

    public function test_la_citrouille_la_plus_lourde_gagne_le_dimanche(): void
    {
        $this->travelTo(Carbon::parse('2027-01-05 10:00', 'Europe/Paris')); // mardi
        [$a, $b] = [$this->player('Ana'), $this->player('Bob')];
        $this->as($a)->postJson('/api/concours/citrouille', ['kg' => 100])->assertOk()->assertJsonPath('mine.score', 100)->assertJsonPath('rank', 1);
        $this->as($a)->postJson('/api/concours/citrouille', ['kg' => 60])->assertOk()->assertJsonPath('mine.score', 100); // on garde le mieux
        $this->as($b)->postJson('/api/concours/citrouille', ['kg' => 5000])->assertOk()->assertJsonPath('mine.score', 140); // deux jours : 140 kg au plus
        $this->as($a)->getJson('/api/concours/citrouille')->assertJsonPath('rank', 2)->assertJsonPath('list.0.pseudo', 'Bob')->assertJsonPath('winner', null);
        $this->as($a)->getJson('/api/concours/autre')->assertStatus(404);
        $this->travelTo(Carbon::parse('2027-01-10 18:00', 'Europe/Paris'));
        GameEvents::weekContests();
        GameEvents::weekContests(); // une seule fois
        $this->assertSame(1, DB::table('player_notifications')->where('title', 'Tu as gagné le concours !')->count());
        $this->as($b)->postJson('/api/concours/citrouille', ['kg' => 200])->assertStatus(409);
        $this->as($b)->getJson('/api/concours/citrouille')->assertJsonPath('closed', true)->assertJsonPath('winner.pseudo', 'Bob')->assertJsonPath('wins', [202701]);
        $this->travelTo(now()->addWeeks(9));
        GameEvents::weekContests();
        $this->assertDatabaseCount('week_entries', 0);
    }

    public function test_on_vote_pour_le_plus_beau_bonhomme_de_neige(): void
    {
        $this->travelTo(Carbon::parse('2027-01-05 10:00', 'Europe/Paris'));
        [$a, $b, $c] = [$this->player('Ana'), $this->player('Bob'), $this->player('Cleo')];
        $look = [3, 2, 1, 4, 0, 5, 6, 7, 1, 0];
        $this->as($a)->postJson('/api/concours/bonhomme', ['look' => [1, 2]])->assertStatus(422);
        $ia = $this->as($a)->postJson('/api/concours/bonhomme', ['look' => $look])->assertOk()->assertJsonPath('mine.look', $look)->json('mine.id');
        $ib = $this->as($b)->postJson('/api/concours/bonhomme', ['look' => $look])->assertOk()->json('mine.id');
        $this->as($a)->postJson("/api/concours/bonhomme/$ia/vote")->assertStatus(422);
        $this->as($a)->postJson('/api/concours/bonhomme/999/vote')->assertStatus(404);
        $this->as($c)->postJson("/api/concours/bonhomme/$ia/vote")->assertOk()->assertJsonPath('vote', $ia)->assertJsonPath('list.0.pseudo', 'Ana');
        $this->as($c)->postJson("/api/concours/bonhomme/$ib/vote")->assertOk()->assertJsonPath('vote', $ib)->assertJsonPath('list.0.pseudo', 'Bob')->assertJsonPath('list.1.score', 0); // on change d'avis
        $this->travelTo(Carbon::parse('2027-01-10 18:30', 'Europe/Paris'));
        GameEvents::weekContests();
        $this->as($c)->postJson("/api/concours/bonhomme/$ia/vote")->assertStatus(409);
        $this->as($c)->postJson('/api/concours/bonhomme', ['look' => $look])->assertStatus(409);
        $this->as($c)->getJson('/api/concours/bonhomme')->assertJsonPath('winner.pseudo', 'Bob');
    }

    public function test_un_bouquet_par_la_poste(): void
    {
        $s = json_decode('{"k2":{"fleuriste":{"b":{"cgjlm_0":2}}}}');
        $this->assertTrue(SaveItems::take($s, 'bouquet', 'cgjlm_0', 1, 1));
        $this->assertFalse(SaveItems::take($s, 'bouquet', 'cgjlm_0', 1, 2));
        $this->assertSame(1, $s->k2->fleuriste->b->cgjlm_0);
        $this->assertContains('bouquet', MailController::KINDS);
        $this->assertArrayHasKey('bouquet', MailController::SOUNDS);
    }
}
