<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** 2.206 : arène 2 contre 2. */
class AreneDuoTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        $this->rich($pseudo);
        $this->app['auth']->forgetGuards();

        return $token;
    }

    private function as(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($token);
    }

    private function sync(string $token, string $world)
    {
        return $this->as($token)->postJson('/api/mp/sync', ['world' => $world, 'state' => ['x' => 1, 'z' => 2, 'rot' => 0, 'hp' => 100, 'max' => 100], 'chat_since' => 0])->assertOk();
    }

    private function id(string $p): int
    {
        return (int) DB::table('users')->where('pseudo', $p)->value('id');
    }

    public function test_deux_contre_deux(): void
    {
        $t = [];
        foreach (['Alice', 'Bob', 'Chloe', 'Dan', 'Eve'] as $p) {
            $t[$p] = $this->player($p);
        }
        $code = $this->as($t['Alice'])->postJson('/api/mp/hello')->json('session.code');
        foreach (['Bob', 'Chloe', 'Dan', 'Eve'] as $p) {
            $this->as($t[$p])->postJson('/api/mp/join', ['code' => $code]);
        }
        foreach ($t as $tok) {
            $this->sync($tok, 'arene');
        }
        $this->as($t['Alice'])->postJson('/api/mp/arena/enter', ['duo' => true, 'stake' => ['gold' => 100, 'power' => 1, 'item' => ['kind' => 'weapon', 'key' => 'katana', 'level' => 2, 'qty' => 1]]])->assertCreated();
        $this->as($t['Bob'])->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 100, 'power' => 0, 'item' => ['kind' => 'ore', 'key' => 'fer', 'qty' => 3]]])->assertCreated();
        $this->as($t['Chloe'])->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 100, 'power' => 0]])->assertCreated();
        $r = $this->sync($t['Alice'], 'arene')->json('arena.round');
        $this->assertSame('waiting', $r['status']); // il faut 4 joueurs
        $this->assertSame('duo', $r['mode']);
        $this->as($t['Dan'])->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 101, 'power' => 0]])->assertCreated();
        $this->as($t['Eve'])->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 1, 'power' => 0]])->assertStatus(409); // complet ou en cours
        $r = $this->sync($t['Alice'], 'arene')->json('arena.round');
        $this->assertSame('fighting', $r['status']);
        $teams = collect($r['fighters'])->pluck('team', 'pseudo');
        $this->assertSame([0, 1, 0, 1], [$teams['Alice'], $teams['Bob'], $teams['Chloe'], $teams['Dan']]);
        DB::table('arena_rounds')->update(['starts_at' => 0]);

        $this->as($t['Alice'])->postJson('/api/mp/arena/hit', ['to' => $this->id('Chloe'), 'dmg' => 5])->assertStatus(409); // équipière
        $this->as($t['Alice'])->postJson('/api/mp/arena/hit', ['to' => $this->id('Bob'), 'dmg' => 5])->assertOk();

        $this->as($t['Chloe'])->postJson('/api/mp/arena/dead')->assertOk(); // Chloé tombe, l'équipe 0 reste debout avec Alice
        $this->sync($t['Alice'], 'arene')->assertJsonPath('arena.round.status', 'fighting');
        $this->as($t['Bob'])->postJson('/api/mp/arena/dead')->assertOk();
        $this->as($t['Dan'])->postJson('/api/mp/arena/dead')->assertOk();
        $this->sync($t['Alice'], 'arene')->assertJsonPath('arena.round.status', 'done');

        // Alice et Chloé se partagent 401 $ et 1 force ; les 2 objets : un chacune
        $a = $this->as($t['Alice'])->postJson('/api/mp/arena/claim')->assertOk()->json();
        $c = $this->as($t['Chloe'])->postJson('/api/mp/arena/claim')->assertOk()->json();
        $this->assertSame(401, $a['gold'] + $c['gold']);
        $this->assertSame(201, $a['gold']);
        $this->assertSame(1, $a['power'] + $c['power']);
        $this->assertCount(1, $a['items']);
        $this->assertCount(1, $c['items']);
        $this->as($t['Bob'])->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 0);
    }

    public function test_duo_personne_debout_annule(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code]);
        $this->sync($a, 'arene');
        $this->sync($b, 'arene');
        $this->as($a)->postJson('/api/mp/arena/enter', ['duo' => true, 'stake' => ['gold' => 10, 'power' => 0]])->assertCreated();
        $this->as($b)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 10, 'power' => 0]])->assertCreated();
        // on force un combat à 2 pour vérifier le cas « plus personne debout »
        DB::table('arena_rounds')->update(['status' => 'fighting', 'starts_at' => 0]);
        DB::table('arena_entries')->update(['alive' => false]);
        $this->as($a)->postJson('/api/mp/arena/dead')->assertOk();
        $this->assertSame('cancelled', DB::table('arena_rounds')->value('status'));
    }
}
