<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Brouillon 68 : carte de visite d'un joueur. */
class ProfileCardTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo, ?array $save = null): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        if ($save !== null) {
            $this->as($token)->putJson('/api/save', ['save' => $save, 'saved_at' => 10])->assertOk();
        }
        $this->app['auth']->forgetGuards();

        return $token;
    }

    private function as(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($token);
    }

    public function test_carte_de_visite(): void
    {
        $a = $this->player('Alice', ['level' => 77, 'title' => 'Maître de la Tour', 'gold' => 123456, 'tower' => ['best' => 31],
            'pets' => [['k' => 1], ['k' => 2]], 'boxes' => [[['t' => 'a'], ['t' => 'b']], [['t' => 'c']]],
            'b070' => ['pins' => ['premier_pas', 'premier_pas', 'BAD id!', 'peche', 'tour', 'boss']]]);
        $b = $this->player('Bob');
        $this->as($b)->getJson('/api/carte')->assertStatus(422);
        $this->as($b)->getJson('/api/carte?pseudo=Personne')->assertStatus(404);
        $this->as($b)->getJson('/api/carte?pseudo=Alice')->assertOk()
            ->assertJsonPath('card.level', 77)->assertJsonPath('card.title', 'Maître de la Tour')->assertJsonPath('card.tower', 31)
            ->assertJsonPath('card.pets', 2)->assertJsonPath('card.mounts', 3)->assertJsonPath('card.badges', ['premier_pas', 'peche', 'tour'])
            ->assertJsonPath('card.guild', null)->assertJsonPath('card.online', false)->assertJsonPath('card.me', false)->assertJsonMissingPath('card.gold');
        $this->as($b)->getJson('/api/carte?pseudo=Bob')->assertOk()->assertJsonPath('card.me', true)->assertJsonPath('card.level', 1)->assertJsonPath('card.badges', []);
        // avec une guilde
        $gid = DB::table('guilds')->insertGetId(['name' => 'Lune', 'tag' => 'LUNE', 'owner_id' => DB::table('users')->where('pseudo', 'Alice')->value('id'), 'created_at' => now(), 'updated_at' => now()]);
        DB::table('guild_members')->insert(['guild_id' => $gid, 'user_id' => DB::table('users')->where('pseudo', 'Alice')->value('id'), 'created_at' => now(), 'updated_at' => now()]);
        $this->as($b)->getJson('/api/carte?pseudo=Alice')->assertJsonPath('card.guild.tag', 'LUNE');
    }
}
