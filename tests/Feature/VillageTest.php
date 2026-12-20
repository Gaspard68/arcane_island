<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** 2.229 : villages entre amis (créer, inviter ses amis, rejoindre, quitter, maisons et notes au tableau du port). */
class VillageTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo): array
    {
        $u = User::factory()->create(['pseudo' => $pseudo]);

        return [$u->createToken('jeu')->plainTextToken, (int) $u->id];
    }

    private function as(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($token);
    }

    private function friends(int $a, int $b): void
    {
        DB::table('friendships')->insert(['user_id' => $a, 'friend_id' => $b, 'status' => 'accepted', 'created_at' => now(), 'updated_at' => now()]);
    }

    public function test_creer_inviter_rejoindre_noter_et_quitter(): void
    {
        [$a, $ai] = $this->player('Alice');
        [$b, $bi] = $this->player('Bob');
        [$c, $ci] = $this->player('Chloe');
        $this->friends($ai, $bi);
        DB::table('friendships')->insert(['user_id' => $ai, 'friend_id' => $ci, 'status' => 'pending', 'created_at' => now(), 'updated_at' => now()]);

        $this->as($a)->getJson('/api/village')->assertOk()->assertJsonPath('village', null)->assertJsonPath('max', 8);
        $this->as($a)->postJson('/api/village/invite', ['user' => $bi])->assertStatus(404);
        $this->as($a)->postJson('/api/village/leave')->assertStatus(404);
        $this->as($a)->postJson('/api/village/house', ['house' => ['fond' => true]])->assertStatus(404);
        $this->as($a)->postJson('/api/village', ['name' => 'x'])->assertStatus(422);
        $this->as($a)->postJson('/api/village', ['name' => '<b>Les Pins</b>'])->assertCreated()
            ->assertJsonPath('village.name', 'Les Pins')->assertJsonPath('village.owner', $ai)->assertJsonPath('village.members.0.slot', 0);
        $this->as($a)->postJson('/api/village', ['name' => 'Encore'])->assertStatus(409);

        // seulement ses amis (une demande en attente ne compte pas), et pas soi-même
        $this->as($a)->postJson('/api/village/invite', ['user' => $ci])->assertStatus(403);
        $this->as($a)->postJson('/api/village/invite', ['user' => $ai])->assertStatus(403);
        $this->as($a)->postJson('/api/village/invite', ['user' => $bi])->assertOk()->assertJsonPath('village.pending.0', 'Bob');
        $this->as($b)->getJson('/api/village')->assertJsonPath('invites.0.name', 'Les Pins')->assertJsonPath('invites.0.by', 'Alice');
        $vid = DB::table('villages')->value('id');
        $this->as($c)->postJson('/api/village/accept', ['village' => $vid])->assertStatus(404);
        $this->as($b)->postJson('/api/village/accept', ['village' => $vid])->assertOk()
            ->assertJsonPath('village.members.1.pseudo', 'Bob')->assertJsonPath('village.members.1.slot', 1)->assertJsonPath('invites', []);
        $this->as($a)->postJson('/api/village/invite', ['user' => $bi])->assertStatus(409);

        // maisons : copie de la maison de la partie
        $this->as($b)->postJson('/api/village/house', ['house' => ['fond' => true, 'murs' => true]])->assertOk()->assertJsonPath('village.members.1.house.murs', true);
        $this->as($b)->postJson('/api/village/house', ['house' => ['x' => str_repeat('a', 41000)]])->assertStatus(422);

        // notes au tableau du port
        $this->as($a)->postJson('/api/village/rate', ['user' => $ai, 'stars' => 5])->assertStatus(403);
        $this->as($a)->postJson('/api/village/rate', ['user' => $ci, 'stars' => 5])->assertStatus(404);
        $this->as($a)->postJson('/api/village/rate', ['user' => $bi, 'stars' => 6])->assertStatus(422);
        $this->as($a)->postJson('/api/village/rate', ['user' => $bi, 'stars' => 3])->assertOk()->assertJsonPath('village.members.1.mine', 3);
        $this->as($a)->postJson('/api/village/rate', ['user' => $bi, 'stars' => 4])->assertOk()->assertJsonPath('village.members.1.stars', 4.0)->assertJsonPath('village.members.1.votes', 1);
        $this->as($b)->postJson('/api/village/rate', ['user' => $ai, 'stars' => 5])->assertOk()->assertJsonPath('village.members.0.stars', 5.0)->assertJsonPath('village.members.0.mine', 5);
        $this->as($b)->getJson('/api/village')->assertJsonPath('village.members.1.mine', null)->assertJsonPath('village.members.1.stars', 4.0);

        // la fondatrice part : Bob devient le chef, les notes d'Alice partent avec elle
        $this->as($a)->postJson('/api/village/leave')->assertOk()->assertJsonPath('village', null);
        $this->as($b)->getJson('/api/village')->assertJsonPath('village.owner', $bi)->assertJsonCount(1, 'village.members')->assertJsonPath('village.members.0.stars', null);
        $this->assertSame(0, DB::table('village_ratings')->count());
        // le dernier qui part ferme le village
        $this->as($b)->postJson('/api/village/leave')->assertOk();
        $this->assertSame(0, DB::table('villages')->count());
    }

    public function test_village_complet_et_refus(): void
    {
        [$a, $ai] = $this->player('Chef');
        $this->as($a)->postJson('/api/village', ['name' => 'Grand'])->assertCreated();
        $vid = DB::table('villages')->value('id');
        $tokens = [];
        foreach (range(1, 8) as $i) {
            [$t, $id] = $this->player('Ami'.$i);
            $this->friends($ai, $id);
            $tokens[$i] = [$t, $id];
            $this->as($a)->postJson('/api/village/invite', ['user' => $id])->assertOk();
        }
        // refuser une invitation
        $this->as($tokens[8][0])->postJson('/api/village/decline', ['village' => $vid])->assertOk()->assertJsonPath('invites', []);
        foreach (range(1, 6) as $i) {
            $this->as($tokens[$i][0])->postJson('/api/village/accept', ['village' => $vid])->assertOk();
        }
        // 7 membres : on peut encore inviter ; le 8e arrive, puis c'est complet
        $this->as($a)->postJson('/api/village/invite', ['user' => $tokens[8][1]])->assertOk();
        $this->as($tokens[7][0])->postJson('/api/village/accept', ['village' => $vid])->assertOk()->assertJsonCount(8, 'village.members');
        $this->as($tokens[8][0])->postJson('/api/village/accept', ['village' => $vid])->assertStatus(409);
        [$t9, $i9] = $this->player('Ami9');
        $this->friends($ai, $i9);
        $this->as($a)->postJson('/api/village/invite', ['user' => $i9])->assertStatus(409);
        // déjà dans un village : il faut d'abord le quitter pour en rejoindre un autre
        [$z, $zi] = $this->player('Zoe');
        $this->as($z)->postJson('/api/village', ['name' => 'Autre'])->assertCreated();
        $this->friends($zi, $tokens[1][1]);
        $this->as($z)->postJson('/api/village/invite', ['user' => $tokens[1][1]])->assertStatus(409);
        DB::table('village_invites')->insert(['village_id' => DB::table('villages')->where('name', 'Autre')->value('id'), 'user_id' => $tokens[1][1], 'by_id' => $zi, 'created_at' => now(), 'updated_at' => now()]);
        $this->as($tokens[1][0])->postJson('/api/village/accept', ['village' => DB::table('villages')->where('name', 'Autre')->value('id')])->assertStatus(409);
    }
}
