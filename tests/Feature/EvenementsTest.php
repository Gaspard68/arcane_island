<?php

namespace Tests\Feature;

use App\Http\Controllers\InvasionController;
use App\Models\User;
use App\Support\GameEvents;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Module événements : invasion de l'Île du Commerce, île de guilde, tournoi de la semaine. */
class EvenementsTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo, ?int $level = null): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        if ($level !== null) {
            $this->as($token)->putJson('/api/save', ['save' => ['level' => $level], 'saved_at' => 10])->assertOk();
        }
        $this->app['auth']->forgetGuards();

        return $token;
    }

    private function as(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($token);
    }

    private function at(string $paris): void
    {
        $this->travelTo(Carbon::parse($paris, 'Europe/Paris'));
        // ce que le planificateur fait chaque minute : invasions créées d'avance, tournoi de la semaine (et tirage le samedi)
        GameEvents::invasions();
        GameEvents::tournaments();
    }

    public function test_invasion_de_l_ile_du_commerce(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        // 14 h : heure paire, pas d'invasion (c'est le boss géant)
        $this->at('2026-12-01 14:05:00');
        $next = Carbon::parse('2026-12-01 15:00:00', 'Europe/Paris')->getTimestampMs();
        $this->as($a)->getJson('/api/invasion')->assertOk()->assertJsonPath('invasion', null)->assertJsonPath('next_ms', $next)->assertJsonPath('reward.gold', 15000);
        $this->as($a)->postJson('/api/invasion/kill', ['n' => 1])->assertStatus(409);
        $this->as($a)->postJson('/api/invasion/claim')->assertStatus(409);
        // 15 h 05 : l'invasion est là
        $this->at('2026-12-01 15:05:00');
        $start = Carbon::parse('2026-12-01 15:00:00', 'Europe/Paris')->getTimestampMs();
        $this->as($a)->getJson('/api/invasion')->assertOk()->assertJsonPath('invasion.status', 'on')->assertJsonPath('invasion.active', true)
            ->assertJsonPath('invasion.starts_ms', $start)->assertJsonPath('invasion.ends_ms', $start + 900000)->assertJsonPath('next_ms', $start)->assertJsonPath('invasion.mine', 0);
        $this->as($a)->postJson('/api/invasion/kill', ['n' => 0])->assertStatus(422);
        $this->as($a)->postJson('/api/invasion/kill', ['n' => 10])->assertOk()->assertJsonPath('invasion.mine', 3)->assertJsonPath('invasion.pct', 2.5); // au plus 3
        $this->as($a)->postJson('/api/invasion/kill', ['n' => 1])->assertStatus(429);
        $this->as($b)->postJson('/api/invasion/kill', ['n' => 2])->assertOk()->assertJsonPath('invasion.fighters', 2);
        $this->as($a)->postJson('/api/invasion/claim')->assertStatus(409); // pas encore repoussée
        DB::table('invasions')->update(['kills' => InvasionController::GOAL - 1]);
        $this->travel(2)->seconds();
        $this->as($a)->postJson('/api/invasion/kill', ['n' => 3])->assertOk()->assertJsonPath('invasion.status', 'won')->assertJsonPath('invasion.pct', 100)->assertJsonPath('invasion.claimable', true);
        $this->as($b)->postJson('/api/invasion/kill', ['n' => 1])->assertStatus(409);
        $this->as($a)->postJson('/api/invasion/claim')->assertOk()->assertJsonPath('gold', 15000)->assertJsonPath('potions', 3)->assertJsonPath('invasion.claimed', true);
        $this->as($a)->postJson('/api/invasion/claim')->assertStatus(409);
        $this->as($c)->postJson('/api/invasion/claim')->assertStatus(409); // n'a pas défendu
        // après la fin : encore visible et récupérable pendant 1 heure
        $this->at('2026-12-01 15:30:00');
        $this->as($b)->getJson('/api/invasion')->assertOk()->assertJsonPath('invasion.active', false)->assertJsonPath('invasion.claimable', true);
        $this->as($b)->postJson('/api/invasion/claim')->assertOk();
        // deux jours plus tard : les vieilles invasions sont effacées
        $this->at('2026-12-03 17:01:00');
        GameEvents::cleanup();
        $this->as($a)->getJson('/api/invasion')->assertOk()->assertJsonPath('invasion.status', 'on');
        $this->assertSame(['n'.InvasionController::slot(now()->getTimestampMs())[0], 'n'.(InvasionController::slot(now()->getTimestampMs())[0] + 1)],
            DB::table('invasions')->orderBy('id')->pluck('key')->all()); // celle de 17 h et celle de 19 h, préparée d'avance
    }

    public function test_invasion_lancee_par_un_admin(): void
    {
        $a = $this->player('Alice');
        $g = $this->player('Gardien');
        DB::table('users')->where('pseudo', 'Gardien')->update(['is_admin' => true]);
        $this->at('2026-12-01 12:30:00');
        $this->as($a)->postJson('/api/invasion/admin')->assertStatus(403);
        $this->as($g)->postJson('/api/invasion/admin', ['win' => true])->assertStatus(404);
        $this->as($g)->postJson('/api/invasion/admin')->assertOk()->assertJsonPath('invasion.status', 'on')->assertJsonPath('invasion.active', true);
        $this->as($g)->postJson('/api/invasion/admin')->assertStatus(409);
        $this->as($g)->postJson('/api/invasion/admin', ['win' => true])->assertOk()->assertJsonPath('invasion.status', 'won')->assertJsonPath('invasion.claimable', true);
        $this->as($g)->postJson('/api/invasion/claim')->assertOk()->assertJsonPath('gold', 15000);
    }

    public function test_ile_de_guilde(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($a)->getJson('/api/ileguilde')->assertOk()->assertJsonPath('island', null)->assertJsonPath('catalog.tour', 40000);
        $this->as($a)->postJson('/api/ileguilde/place', ['slot' => 1, 'deco' => 'arbre'])->assertStatus(404);
        $this->as($a)->postJson('/api/ileguilde/remove', ['slot' => 1])->assertStatus(404);
        $this->as($a)->postJson('/api/guild', ['name' => 'Les Loups', 'tag' => 'LOUP'])->assertCreated();
        $this->as($b)->postJson('/api/guild/join', ['tag' => 'LOUP'])->assertOk();
        $this->rich('Alice', ['gold' => 15000]);
        $this->rich('Bob', ['gold' => 5000]);
        $this->as($b)->getJson('/api/ileguilde')->assertOk()->assertJsonPath('island.guild.tag', 'LOUP')->assertJsonPath('island.chef', false)
            ->assertJsonPath('island.slots', 24)->assertJsonPath('island.layout', []);
        $this->as($a)->postJson('/api/ileguilde/place', ['slot' => 1, 'deco' => 'licorne'])->assertStatus(422);
        $this->as($a)->postJson('/api/ileguilde/place', ['slot' => 24, 'deco' => 'arbre'])->assertStatus(422);
        $this->as($a)->postJson('/api/ileguilde/place', ['slot' => 1, 'deco' => 'fontaine'])->assertOk()->assertJsonPath('price', 15000)->assertJsonPath('led', 1)
            ->assertJsonPath('island.layout.1.d', 'fontaine')->assertJsonPath('island.layout.1.by', 'Alice')->assertJsonPath('island.chef', true);
        $this->as($b)->postJson('/api/ileguilde/place', ['slot' => 1, 'deco' => 'arbre'])->assertStatus(409);
        $this->as($b)->postJson('/api/ileguilde/place', ['slot' => 2, 'deco' => 'arbre'])->assertOk();
        $this->as($b)->postJson('/api/ileguilde/place', ['slot' => 3, 'deco' => 'banc'])->assertOk();
        $this->assertEquals([0, 500], [$this->saved('Alice')['gold'], $this->saved('Bob')['gold']]); // payé dans la partie enregistrée
        $this->as($b)->postJson('/api/ileguilde/place', ['slot' => 4, 'deco' => 'fleurs'])->assertStatus(409)->assertJsonPath('unpaid', true); // plus assez d'argent
        $this->as($b)->getJson('/api/ileguilde')->assertJsonMissingPath('island.layout.4');
        $this->as($b)->postJson('/api/ileguilde/remove', ['slot' => 1])->assertStatus(403); // pas à lui
        $this->as($b)->postJson('/api/ileguilde/remove', ['slot' => 9])->assertStatus(403); // vide
        $this->as($b)->postJson('/api/ileguilde/remove', ['slot' => 2])->assertOk()->assertJsonMissingPath('island.layout.2');
        $this->as($a)->postJson('/api/ileguilde/remove', ['slot' => 3])->assertOk()->assertJsonMissingPath('island.layout.3'); // le chef
        // un plan abîmé est nettoyé
        DB::table('guild_islands')->update(['layout' => json_encode(['x' => ['d' => 'arbre'], '99' => ['d' => 'arbre'], '4' => ['d' => 'licorne'], '5' => 'arbre', '6' => ['d' => 'rocher']])]);
        $this->as($a)->getJson('/api/ileguilde')->assertOk()->assertJsonPath('island.layout', ['6' => ['d' => 'rocher', 'by' => '']]);
        DB::table('guild_islands')->update(['layout' => '"abc"']);
        $this->as($a)->getJson('/api/ileguilde')->assertOk()->assertJsonPath('island.layout', []);
    }

    public function test_tournoi_de_la_semaine(): void
    {
        $a = $this->player('Alice', 300);
        $b = $this->player('Bob', 5);
        $c = $this->player('Chloe');
        $d = $this->player('David', 50);
        $this->at('2026-11-30 12:00:00'); // lundi
        $this->as($a)->getJson('/api/tournoi')->assertOk()->assertJsonPath('tournament.open', true)->assertJsonPath('tournament.bracket', null)->assertJsonPath('tournament.registered', false);
        $this->as($a)->postJson('/api/tournoi/join')->assertOk()->assertJsonPath('tournament.registered', true)->assertJsonPath('tournament.count', 1);
        $this->as($a)->postJson('/api/tournoi/join')->assertStatus(409);
        $this->as($b)->postJson('/api/tournoi/join')->assertOk();
        $this->as($c)->postJson('/api/tournoi/join')->assertOk()->assertJsonPath('tournament.names', ['Alice', 'Bob', 'Chloe']);
        $this->assertSame([300, 5, 1], DB::table('tournament_players')->orderBy('id')->pluck('level')->all());
        $this->as($a)->postJson('/api/tournoi/claim')->assertStatus(409);
        // samedi 9 h : tableau tiré, rien de dévoilé
        $this->at('2026-12-05 09:00:00');
        $this->as($d)->postJson('/api/tournoi/join')->assertStatus(409);
        $first = Carbon::parse('2026-12-05 10:00:00', 'Europe/Paris')->getTimestampMs();
        $r = $this->as($a)->getJson('/api/tournoi')->assertOk()->assertJsonPath('tournament.open', false)->assertJsonPath('tournament.bracket.shown', 0)
            ->assertJsonPath('tournament.bracket.total', 2)->assertJsonPath('tournament.bracket.next_ms', $first)->assertJsonPath('tournament.bracket.rounds.0.0.w', null)
            ->assertJsonPath('tournament.bracket.rounds.1.0.a', null)->assertJsonPath('tournament.bracket.champion', null);
        $this->assertCount(2, $r->json('tournament.bracket.rounds.0'));
        $this->assertSame(1, collect($r->json('tournament.bracket.rounds.0'))->where('bye', true)->count());
        // samedi 10 h : le premier tour est joué
        $this->at('2026-12-05 10:00:00');
        $this->as($a)->getJson('/api/tournoi')->assertJsonPath('tournament.bracket.shown', 1)->assertJsonPath('tournament.bracket.rounds.1.1', null);
        // dimanche : la finale est connue
        $this->at('2026-12-06 12:00:00');
        $r = $this->as($a)->getJson('/api/tournoi')->assertJsonPath('tournament.bracket.done', true)->assertJsonPath('tournament.bracket.next_ms', null);
        $final = $r->json('tournament.bracket.rounds.1.0');
        $champ = $final['w'] ? $final['b']['pseudo'] : $final['a']['pseudo'];
        $second = $final['w'] ? $final['a']['pseudo'] : $final['b']['pseudo'];
        $this->assertSame($champ, $r->json('tournament.bracket.champion'));
        $tok = ['Alice' => $a, 'Bob' => $b, 'Chloe' => $c];
        $this->as($tok[$champ])->postJson('/api/tournoi/claim')->assertOk()->assertJsonPath('gold', 50000)->assertJsonPath('title', true)->assertJsonPath('tournament.bracket.place', 'champion');
        $this->as($tok[$champ])->postJson('/api/tournoi/claim')->assertStatus(409);
        $this->as($tok[$second])->postJson('/api/tournoi/claim')->assertOk()->assertJsonPath('gold', 20000)->assertJsonPath('title', false);
        $third = array_values(array_diff(['Alice', 'Bob', 'Chloe'], [$champ, $second]))[0];
        $this->as($tok[$third])->postJson('/api/tournoi/claim')->assertStatus(409);
        $this->as($d)->postJson('/api/tournoi/claim')->assertStatus(409);
        // semaine suivante, un seul inscrit : pas de tournoi le samedi
        $this->at('2026-12-07 12:00:00');
        $this->as($d)->postJson('/api/tournoi/join')->assertOk();
        $this->at('2026-12-12 12:00:00');
        $this->as($d)->getJson('/api/tournoi')->assertOk()->assertJsonPath('tournament.bracket', null)->assertJsonPath('tournament.open', false);
    }

    public function test_tournoi_complet_et_admin(): void
    {
        $a = $this->player('Alice');
        $g = $this->player('Gardien', 40);
        DB::table('users')->where('pseudo', 'Gardien')->update(['is_admin' => true]);
        $this->at('2026-11-30 12:00:00');
        $this->as($a)->postJson('/api/tournoi/admin')->assertStatus(403);
        // l'admin seul : il gagne par forfait, tout est dévoilé
        $this->as($g)->postJson('/api/tournoi/admin')->assertOk()->assertJsonPath('tournament.bracket.done', true)->assertJsonPath('tournament.bracket.champion', 'Gardien')
            ->assertJsonPath('tournament.bracket.rounds.0.0.bye', true);
        $this->as($g)->postJson('/api/tournoi/claim')->assertOk()->assertJsonPath('gold', 50000);
        $this->as($a)->postJson('/api/tournoi/join')->assertStatus(409); // tableau déjà tiré
        // complet
        DB::table('tournaments')->delete();
        $tid = DB::table('tournaments')->insertGetId(['week' => 202649, 'created_at' => now(), 'updated_at' => now()]);
        $bots = User::factory()->count(128)->sequence(fn ($s) => ['pseudo' => 'Bot'.$s->index])->create();
        DB::table('tournament_players')->insert($bots->map(fn ($u) => ['tournament_id' => $tid, 'user_id' => $u->id, 'pseudo' => $u->pseudo, 'level' => 1])->all());
        $this->as($a)->postJson('/api/tournoi/join')->assertStatus(409)->assertJsonPath('message', 'Le tournoi est complet');
    }
}
