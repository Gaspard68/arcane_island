<?php

namespace Tests\Feature;

use App\Http\Controllers\GuildController;
use App\Models\User;
use App\Support\GameEvents;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Module groupe : raid de guilde de la semaine et jeux de groupe d'une session. */
class GroupeTest extends TestCase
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

    private function id(string $pseudo): int
    {
        return (int) DB::table('users')->where('pseudo', $pseudo)->value('id');
    }

    private function sync(string $token, float $x = 0, float $z = 0, string $world = 'hub_origine'): void
    {
        $this->as($token)->postJson('/api/mp/sync', ['world' => $world, 'state' => ['x' => $x, 'z' => $z, 'hp' => 100, 'max' => 100]])->assertOk();
    }

    /** Trois joueurs dans la même session. */
    private function trio(): array
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $this->sync($a);
        $sid = (int) DB::table('users')->where('pseudo', 'Alice')->value('mp_session_id');
        DB::table('users')->whereIn('pseudo', ['Bob', 'Chloe'])->update(['mp_session_id' => $sid]);
        $this->sync($b);
        $this->sync($c);

        return [$a, $b, $c];
    }

    public function test_raid_de_guilde(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $this->as($a)->getJson('/api/raid')->assertOk()->assertJsonPath('raid', null);
        $this->as($a)->postJson('/api/raid/hit', ['pct' => 1])->assertStatus(404);
        $this->as($a)->postJson('/api/raid/claim')->assertStatus(404);
        $this->as($a)->postJson('/api/guild', ['name' => 'Les Loups', 'tag' => 'LOUP'])->assertCreated();
        $this->as($b)->postJson('/api/guild/join', ['tag' => 'LOUP'])->assertOk();
        $this->as($c)->postJson('/api/guild/join', ['tag' => 'LOUP'])->assertOk();
        $w = GuildController::week();
        $this->as($a)->getJson('/api/raid')->assertOk()->assertJsonPath('raid.hp', 100)->assertJsonPath('raid.status', 'on')
            ->assertJsonPath('raid.boss', $w % 4)->assertJsonPath('raid.week', $w)->assertJsonPath('raid.fighters', 0)->assertJsonPath('raid.claimable', false);
        $this->as($a)->postJson('/api/raid/hit', ['pct' => 0])->assertStatus(422);
        $this->as($a)->postJson('/api/raid/hit', ['pct' => 50])->assertOk()->assertJsonPath('raid.hp', 98)->assertJsonPath('raid.mine', 2); // au plus 2 %
        $this->as($a)->postJson('/api/raid/hit', ['pct' => 1])->assertStatus(429);
        $this->as($c)->postJson('/api/raid/hit', ['pct' => 0.5])->assertOk()->assertJsonPath('raid.top.0.pseudo', 'Alice')->assertJsonPath('raid.fighters', 2);
        $this->as($a)->postJson('/api/raid/claim')->assertStatus(409); // pas encore vaincu
        // Bob finit le boss (presque tout)
        DB::table('guild_raids')->where('week', $w)->update(['hp' => 1.5]);
        $this->travel(1)->seconds();
        $this->as($b)->postJson('/api/raid/hit', ['pct' => 2])->assertOk()->assertJsonPath('raid.hp', 0)->assertJsonPath('raid.status', 'won')->assertJsonPath('raid.mine', 1.5);
        $this->as($a)->postJson('/api/raid/hit', ['pct' => 1])->assertStatus(409);
        $this->as($a)->getJson('/api/raid')->assertJsonPath('raid.claimable', true);
        $this->as($a)->postJson('/api/raid/claim')->assertOk()->assertJsonPath('gold', 50000)->assertJsonPath('potions', 3)->assertJsonPath('raid.claimed', true);
        $this->as($a)->postJson('/api/raid/claim')->assertStatus(409); // une seule fois
        $this->as($b)->postJson('/api/raid/claim')->assertOk();
        $this->as($c)->postJson('/api/raid/claim')->assertStatus(409); // moins de 1 %
        // la semaine suivante : un nouveau boss
        $this->travel(7)->days();
        $this->as($a)->getJson('/api/raid')->assertOk()->assertJsonPath('raid.hp', 100)->assertJsonPath('raid.boss', GuildController::week() % 4);
    }

    public function test_chat_perche(): void
    {
        [$a, $b, $c] = $this->trio();
        [$ia, $ib, $ic] = [$this->id('Alice'), $this->id('Bob'), $this->id('Chloe')];
        $this->as($a)->getJson('/api/party')->assertOk()->assertJsonPath('game', null)->assertJsonPath('open', []);
        $this->as($a)->postJson('/api/party', ['type' => 'foot'])->assertStatus(422);
        $this->as($a)->postJson('/api/party/start')->assertStatus(403);
        $this->as($a)->postJson('/api/party/tag', ['target' => $ib])->assertStatus(409);
        $this->as($a)->postJson('/api/party/leave')->assertOk()->assertJsonPath('game', null);
        $id = $this->as($a)->postJson('/api/party', ['type' => 'chat'])->assertCreated()->assertJsonPath('game.status', 'lobby')->assertJsonPath('game.host', true)->json('game.id');
        $this->assertSame(2, DB::table('mp_events')->where('type', 'party')->count()); // Bob et Chloé sont invités
        $this->as($a)->postJson('/api/party', ['type' => 'roi'])->assertStatus(409);
        $this->as($a)->postJson('/api/party/start')->assertStatus(409); // seule
        $this->as($b)->getJson('/api/party')->assertOk()->assertJsonPath('open.0.id', $id)->assertJsonPath('open.0.host', 'Alice');
        $this->as($b)->postJson('/api/party/join', ['id' => 999])->assertStatus(404);
        $this->as($b)->postJson('/api/party/join', ['id' => $id])->assertOk()->assertJsonPath('game.host', false);
        $this->as($b)->postJson('/api/party/join', ['id' => $id])->assertStatus(409);
        $this->as($b)->postJson('/api/party/start')->assertStatus(403); // pas l'hôte
        $this->as($c)->postJson('/api/party/join', ['id' => $id])->assertOk();
        $this->as($a)->postJson('/api/party/start')->assertOk()->assertJsonPath('game.status', 'on');
        $it = (int) DB::table('party_games')->value('it_id');
        $tok = [$ia => $a, $ib => $b, $ic => $c];
        $other = $it === $ia ? $ib : $ia;
        $third = array_values(array_diff([$ia, $ib, $ic], [$it, $other]))[0];
        $this->as($tok[$other])->postJson('/api/party/tag', ['target' => $it])->assertStatus(409); // pas le chat
        // trop loin
        $this->sync($tok[$it], 0, 0);
        $this->sync($tok[$other], 10, 0);
        $this->travel(3)->seconds();
        $this->sync($tok[$it], 0, 0);
        $this->sync($tok[$other], 10, 0);
        $this->as($tok[$it])->postJson('/api/party/tag', ['target' => $other])->assertStatus(422);
        $this->sync($tok[$other], 1.5, 0);
        $this->as($tok[$it])->postJson('/api/party/tag', ['target' => $other])->assertOk()->assertJsonPath('game.it_id', $other)->assertJsonPath('game.role', 'joueur');
        $this->as($tok[$other])->postJson('/api/party/tag', ['target' => $it])->assertStatus(422); // pas de retour immédiat
        // le chat s'en va : un autre devient le chat
        $this->as($tok[$other])->postJson('/api/party/leave')->assertOk();
        $this->assertNotSame($other, (int) DB::table('party_games')->value('it_id'));
        // un joueur qui n'est pas le chat s'en va
        $now = (int) DB::table('party_games')->value('it_id');
        $notIt = $now === $it ? $third : $it;
        $this->as($tok[$notIt])->postJson('/api/party/leave')->assertOk();
        $this->assertSame('done', DB::table('party_games')->value('status')); // moins de 2 joueurs
        $this->as($tok[$now])->getJson('/api/party')->assertOk()->assertJsonPath('game.status', 'done')->assertJsonPath('game.won', true);
        $this->as($tok[$now])->postJson('/api/party/leave')->assertOk()->assertJsonPath('game', null); // déjà finie
        DB::table('party_games')->delete();

        // une partie jusqu'au bout du temps : celui qui a été chat le moins longtemps gagne
        $this->sync($a);
        $this->sync($b);
        $this->as($a)->postJson('/api/party', ['type' => 'chat'])->assertCreated();
        $gid = (int) DB::table('party_games')->value('id');
        $this->as($b)->postJson('/api/party/join', ['id' => $gid])->assertOk();
        $this->as($a)->postJson('/api/party/start')->assertOk();
        $it = (int) DB::table('party_games')->value('it_id');
        $this->travel(200)->seconds();
        $res = $this->as($a)->getJson('/api/party')->assertOk()->assertJsonPath('game.status', 'done')->json('game');
        $this->assertSame([$it === $ia ? 'Bob' : 'Alice'], $res['winners']);
        // une partie jamais lancée disparaît
        $this->sync($a);
        $this->as($a)->postJson('/api/party', ['type' => 'chat'])->assertCreated();
        $this->travel(11)->minutes();
        $this->as($a)->getJson('/api/party')->assertOk()->assertJsonPath('game.status', 'done')->assertJsonPath('game.winners', []);
        GameEvents::fights();
        $this->travel(2)->days();
        $this->as($a)->getJson('/api/party')->assertOk();
        GameEvents::fights(); // le planificateur termine et efface les vieilles parties
        $this->assertSame(0, DB::table('party_games')->count());
        // hors multijoueur (pas de position récente)
        $this->as($a)->postJson('/api/party', ['type' => 'chat'])->assertStatus(409);
    }

    public function test_cache_cache(): void
    {
        [$a, $b, $c] = $this->trio();
        [$ia, $ib, $ic] = [$this->id('Alice'), $this->id('Bob'), $this->id('Chloe')];
        $tok = [$ia => $a, $ib => $b, $ic => $c];
        $this->as($a)->postJson('/api/party', ['type' => 'cache'])->assertCreated();
        $gid = (int) DB::table('party_games')->value('id');
        $this->as($b)->postJson('/api/party/join', ['id' => $gid])->assertOk();
        $this->as($c)->postJson('/api/party/join', ['id' => $gid])->assertOk();
        // l'hôte part avant le début : un autre devient l'hôte
        $this->as($c)->postJson('/api/party/leave')->assertOk();
        $this->as($a)->postJson('/api/party/leave')->assertOk();
        $this->as($b)->postJson('/api/party/start')->assertStatus(409);
        $this->as($a)->postJson('/api/party/join', ['id' => $gid])->assertOk();
        $this->as($c)->postJson('/api/party/join', ['id' => $gid])->assertOk();
        $this->as($b)->postJson('/api/party/start')->assertOk()->assertJsonPath('game.type', 'cache');
        $seek = (int) DB::table('party_games')->value('it_id');
        $hiders = array_values(array_diff([$ia, $ib, $ic], [$seek]));
        $this->as($tok[$seek])->postJson('/api/party/tag', ['target' => $hiders[0]])->assertStatus(422); // encore 30 s pour se cacher
        $this->travel(31)->seconds();
        foreach ($tok as $t) {
            $this->sync($t, 0, 0);
        }
        $this->as($tok[$seek])->postJson('/api/party/tag', ['target' => $hiders[0]])->assertOk()->assertJsonPath('game.score', 1);
        $this->as($tok[$seek])->postJson('/api/party/tag', ['target' => $hiders[0]])->assertStatus(422); // déjà trouvé
        $this->as($tok[$seek])->postJson('/api/party/tag', ['target' => $hiders[1]])->assertOk()->assertJsonPath('game.status', 'done')
            ->assertJsonPath('game.won', true); // tout le monde trouvé : le chercheur gagne

        // le chercheur s'en va : ceux qui restent cachés gagnent
        $this->travel(30)->seconds();
        foreach ($tok as $t) {
            $this->sync($t, 0, 0);
        }
        $this->as($a)->postJson('/api/party', ['type' => 'cache'])->assertCreated();
        $gid = (int) DB::table('party_games')->where('status', 'lobby')->value('id');
        $this->as($b)->postJson('/api/party/join', ['id' => $gid])->assertOk();
        $this->as($c)->postJson('/api/party/join', ['id' => $gid])->assertOk();
        $this->as($a)->postJson('/api/party/start')->assertOk();
        $seek = (int) DB::table('party_games')->where('id', $gid)->value('it_id');
        $this->as($tok[$seek])->postJson('/api/party/leave')->assertOk();
        $this->assertCount(2, json_decode(DB::table('party_games')->where('id', $gid)->value('winners'), true));

        // la partie est pleine
        DB::table('party_games')->delete();
        $this->as($a)->postJson('/api/party', ['type' => 'cache'])->assertCreated();
        $gid = (int) DB::table('party_games')->value('id');
        foreach (User::factory()->count(11)->create() as $i => $u) {
            DB::table('party_players')->insert(['game_id' => $gid, 'user_id' => $u->id, 'pseudo' => 'x'.$i]);
        }
        $this->as($b)->postJson('/api/party/join', ['id' => $gid])->assertStatus(409);
        // temps écoulé : ceux qui ne sont pas trouvés gagnent
        DB::table('party_games')->delete();
        $this->as($a)->postJson('/api/party', ['type' => 'cache'])->assertCreated();
        $gid = (int) DB::table('party_games')->value('id');
        $this->as($b)->postJson('/api/party/join', ['id' => $gid])->assertOk();
        $this->as($a)->postJson('/api/party/start')->assertOk();
        $this->travel(220)->seconds();
        $res = $this->as($a)->getJson('/api/party')->assertOk()->json('game');
        $seek = (int) DB::table('party_games')->value('it_id');
        $this->assertSame([$seek === $ia ? 'Bob' : 'Alice'], $res['winners']);
    }

    public function test_roi_de_la_colline(): void
    {
        [$a, $b] = $this->trio();
        $this->sync($a, 5, 5);
        $this->as($a)->postJson('/api/party/zone', ['seconds' => 1])->assertStatus(409);
        $this->as($a)->postJson('/api/party', ['type' => 'roi'])->assertCreated()->assertJsonPath('game.zone.x', 5)->assertJsonPath('game.zone.r', 4);
        $gid = (int) DB::table('party_games')->value('id');
        $this->as($b)->postJson('/api/party/join', ['id' => $gid])->assertOk();
        $this->as($a)->postJson('/api/party/start')->assertOk()->assertJsonPath('game.it_id', null);
        $this->as($a)->postJson('/api/party/tag', ['target' => $this->id('Bob')])->assertStatus(409);
        $this->as($a)->postJson('/api/party/zone', ['seconds' => 9])->assertStatus(422);
        $this->travel(3)->seconds();
        $this->sync($a, 5, 6);
        $this->sync($b, 30, 30);
        $sc = $this->as($a)->postJson('/api/party/zone', ['seconds' => 5])->assertOk()->json('game.score');
        $this->assertEqualsWithDelta(3.5, $sc, 1); // pas plus que le temps passé (+0,5 s)
        $this->as($b)->postJson('/api/party/zone', ['seconds' => 3])->assertOk()->assertJsonPath('game.score', 0); // hors du cercle
        $this->travel(130)->seconds();
        $this->as($b)->getJson('/api/party')->assertOk()->assertJsonPath('game.winners', ['Alice'])->assertJsonPath('game.won', false);
        // personne dans le cercle : pas de gagnant
        $this->travel(30)->seconds();
        $this->sync($a, 5, 5);
        $this->sync($b, 5, 5);
        $this->as($a)->postJson('/api/party', ['type' => 'roi'])->assertCreated();
        $gid = (int) DB::table('party_games')->where('status', 'lobby')->value('id');
        $this->as($b)->postJson('/api/party/join', ['id' => $gid])->assertOk();
        $this->as($a)->postJson('/api/party/start')->assertOk();
        $this->travel(130)->seconds();
        $this->as($a)->getJson('/api/party')->assertOk()->assertJsonPath('game.winners', []);
        // seule dans une partie pas commencée : elle disparaît quand on part
        $this->sync($a, 5, 5);
        $this->as($a)->postJson('/api/party', ['type' => 'roi'])->assertCreated();
        $this->as($a)->postJson('/api/party/leave')->assertOk();
        $this->assertSame(0, DB::table('party_games')->where('status', 'lobby')->count());
    }
}
