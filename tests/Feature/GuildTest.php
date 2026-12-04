<?php

namespace Tests\Feature;

use App\Http\Controllers\GuildController;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class GuildTest extends TestCase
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

    public function test_creer_rejoindre_discuter_et_quitter(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $this->as($a)->getJson('/api/guild')->assertOk()->assertJsonPath('guild', null);
        $this->as($a)->postJson('/api/guild', ['name' => 'Les Loups', 'tag' => 'loup'])->assertStatus(422); // sigle en majuscules
        $this->as($a)->postJson('/api/guild', ['name' => 'Les Loups', 'tag' => 'LOUP', 'color' => '#ff0000'])->assertCreated()
            ->assertJsonPath('guild.tag', 'LOUP')->assertJsonPath('guild.owner', true)->assertJsonPath('guild.level', 1)->assertJsonPath('guild.goal', 2000)->assertJsonPath('members.0.chef', true);
        $this->as($a)->postJson('/api/guild', ['name' => 'Autre', 'tag' => 'AUT'])->assertStatus(409); // déjà dans une guilde
        $this->as($b)->postJson('/api/guild', ['name' => 'Les Loups', 'tag' => 'XX'])->assertStatus(422); // nom déjà pris
        $this->as($b)->postJson('/api/guild/join', ['tag' => 'NOPE'])->assertStatus(404);
        $this->as($b)->postJson('/api/guild/join', ['tag' => 'loup'])->assertOk()->assertJsonPath('guild.members', 2)->assertJsonPath('guild.owner', false);
        $this->as($b)->postJson('/api/guild/join', ['tag' => 'LOUP'])->assertStatus(409);
        $this->as($b)->postJson('/api/guild/manage', ['open' => false])->assertStatus(403); // pas le chef
        $this->as($a)->postJson('/api/guild/manage', ['open' => false])->assertOk()->assertJsonPath('guild.open', false);
        $this->as($c)->postJson('/api/guild/join', ['tag' => 'LOUP'])->assertStatus(403); // fermée
        $this->as($a)->postJson('/api/guild/manage', ['open' => true])->assertOk();
        $this->as($a)->postJson('/api/guild/chat', ['text' => '   '])->assertStatus(422);
        $this->as($c)->postJson('/api/guild/chat', ['text' => 'coucou'])->assertStatus(404);
        $this->as($b)->postJson('/api/guild/chat', ['text' => 'Salut   la guilde'])->assertCreated()->assertJsonPath('messages.0.text', 'Salut la guilde')->assertJsonPath('messages.0.pseudo', 'Bob');
        $this->as($c)->getJson('/api/guilds')->assertOk()->assertJsonPath('guilds.0.tag', 'LOUP')->assertJsonPath('guilds.0.members', 2);
        // le chef renvoie un membre
        $this->as($c)->postJson('/api/guild/join', ['tag' => 'LOUP'])->assertOk();
        $this->as($a)->postJson('/api/guild/manage', ['kick' => 'Personne'])->assertStatus(404);
        $this->as($a)->postJson('/api/guild/manage', ['kick' => 'Alice'])->assertStatus(404); // pas soi-même
        $this->as($a)->postJson('/api/guild/manage', ['kick' => 'Chloe'])->assertOk()->assertJsonPath('guild.members', 2);
        // le chef part : Bob devient chef ; Bob part : la guilde disparaît
        $this->as($a)->postJson('/api/guild/leave')->assertOk()->assertJsonPath('guild', null);
        $this->as($b)->getJson('/api/guild')->assertJsonPath('guild.owner', true);
        $this->as($a)->postJson('/api/guild/leave')->assertStatus(404);
        $this->as($b)->postJson('/api/guild/leave')->assertOk();
        $this->assertSame(0, DB::table('guilds')->count());
    }

    public function test_guilde_pleine(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($a)->postJson('/api/guild', ['name' => 'Pleine', 'tag' => 'PL'])->assertCreated();
        $g = DB::table('guilds')->first();
        $ids = [];
        for ($i = 0; $i < GuildController::MAX_MEMBERS - 1; $i++) {
            $ids[] = DB::table('users')->insertGetId(['name' => 'U'.$i, 'email' => 'u'.$i.'@x.test', 'pseudo' => 'U'.$i, 'password' => 'x', 'created_at' => now(), 'updated_at' => now()]);
        }
        foreach ($ids as $id) {
            DB::table('guild_members')->insert(['guild_id' => $g->id, 'user_id' => $id, 'week' => 0, 'created_at' => now(), 'updated_at' => now()]);
        }
        $this->as($b)->postJson('/api/guild/join', ['tag' => 'PL'])->assertStatus(409);
    }

    public function test_objectif_de_la_semaine_prime_et_coffre(): void
    {
        $this->travelTo(now()->startOfWeek()->addDay());
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $this->as($c)->postJson('/api/guild/kills', ['n' => 5])->assertOk()->assertJsonPath('guild', null);
        $this->as($c)->postJson('/api/guild/claim')->assertStatus(404);
        $this->as($c)->postJson('/api/guild/bank', ['deposit' => 5])->assertStatus(404);
        $this->as($a)->postJson('/api/guild', ['name' => 'Equipe', 'tag' => 'EQ'])->assertCreated();
        $this->as($b)->postJson('/api/guild/join', ['tag' => 'EQ'])->assertOk();
        $this->as($a)->postJson('/api/guild/kills', ['n' => 501])->assertStatus(422);
        $this->as($a)->postJson('/api/guild/claim')->assertStatus(409); // objectif pas atteint
        for ($i = 0; $i < 4; $i++) {
            $this->as($a)->postJson('/api/guild/kills', ['n' => 500])->assertOk();
            $this->as($a)->postJson('/api/guild/kills', ['n' => 500])->assertStatus(429); // un paquet toutes les 15 s au plus
            $this->travel(16)->seconds();
        }
        $this->as($b)->postJson('/api/guild/kills', ['n' => 10])->assertOk()->assertJsonPath('guild.week_kills', 2010)->assertJsonPath('guild.done', true)->assertJsonPath('guild.claimable', true)
            ->assertJsonPath('guild.level', 3)->assertJsonPath('members.0.week_kills', 2000)->assertJsonPath('members.1.week_kills', 10);
        $this->as($b)->postJson('/api/guild/claim')->assertOk()->assertJsonPath('gold', GuildController::PRIZE);
        $this->as($b)->postJson('/api/guild/claim')->assertStatus(409); // une seule fois
        $this->as($b)->getJson('/api/guild')->assertJsonPath('guild.claimable', false);
        // coffre commun
        $this->as($b)->postJson('/api/guild/bank', ['deposit' => 300])->assertOk()->assertJsonPath('deposited', 300)->assertJsonPath('guild.bank', 300);
        $this->as($b)->postJson('/api/guild/bank', ['withdraw' => 100])->assertStatus(403); // pas le chef
        $this->as($a)->postJson('/api/guild/bank', ['withdraw' => 500])->assertStatus(403); // plus que le coffre
        $this->as($a)->postJson('/api/guild/bank', [])->assertStatus(403);
        $this->as($a)->postJson('/api/guild/bank', ['withdraw' => 100])->assertOk()->assertJsonPath('withdrawn', 100)->assertJsonPath('guild.bank', 200);
        // la semaine suivante, les compteurs repartent de zéro
        $this->travel(7)->days();
        $this->as($a)->getJson('/api/guilds')->assertJsonPath('guilds.0.week_kills', 0)->assertJsonPath('guilds.0.level', 3);
        $this->as($a)->getJson('/api/guild')->assertJsonPath('guild.week_kills', 0)->assertJsonPath('guild.done', false)->assertJsonPath('members.0.week_kills', 0);
        $this->as($b)->postJson('/api/guild/kills', ['n' => 3])->assertJsonPath('members.1.week_kills', 3);
        $this->assertSame(10000, GuildController::goal(50));
    }

    public function test_le_sigle_de_guilde_passe_en_multijoueur(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $s = $this->as($a)->postJson('/api/mp/hello')->json('session');
        $this->as($b)->postJson('/api/mp/join', ['code' => $s['code']])->assertOk();
        $this->as($a)->postJson('/api/mp/sync', ['world' => 'plaines', 'state' => ['x' => 1, 'z' => 1, 'gt' => 'LOUP', 'zz' => str_repeat('x', 9000)]])->assertOk();
        $this->as($b)->postJson('/api/mp/sync', ['world' => 'plaines', 'state' => ['x' => 0, 'z' => 0]])->assertJsonPath('players.0.gt', 'LOUP');
    }
}
