<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** 2.260 : deux joueurs du début à la fin — se retrouver, discuter, échanger, avec les droits retirés, les objets interdits et les mots interdits. */
class DeuxJoueursTest extends TestCase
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

    private function sync(string $token, string $world, array $state = [])
    {
        return $this->as($token)->postJson('/api/mp/sync', ['world' => $world, 'state' => $state + ['x' => 1, 'z' => 2, 'rot' => 0, 'hp' => 100, 'max' => 100], 'chat_since' => 0])->assertOk();
    }

    private function user(string $pseudo): User
    {
        return User::where('pseudo', $pseudo)->firstOrFail();
    }

    private function table(string $a, string $b, int $n): int
    {
        $this->sync($a, 'commerce', ['table' => $n]);

        return (int) $this->sync($b, 'commerce', ['table' => $n])->json('trade.id');
    }

    public function test_deux_joueurs_echangent_avec_droits_objets_et_mots_interdits(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code])->assertOk();

        // ils se voient et discutent
        $this->sync($a, 'commerce');
        $this->sync($b, 'commerce')->assertJsonPath('players.0.pseudo', 'Alice');
        $this->as($a)->postJson('/api/mp/chat', ['text' => 'On échange ?'])->assertCreated();
        $this->sync($b, 'commerce')->assertJsonPath('chat.0.text', 'On échange ?');

        // un admin interdit à Alice d'échanger son katana : l'offre est refusée, une autre arme passe
        $t = $this->table($a, $b, 2);
        $alice = $this->user('Alice');
        $alice->blocked_items = ['echanger' => ['weapon:katana']];
        $alice->save();
        $this->as($a)->postJson("/api/mp/trade/{$t}", ['gold' => 0, 'power' => 0, 'items' => [['kind' => 'weapon', 'key' => 'katana', 'level' => 2, 'qty' => 1]]])
            ->assertStatus(403)->assertJsonPath('blocked', 'echanger');
        $this->as($a)->postJson("/api/mp/trade/{$t}", ['gold' => 0, 'power' => 0, 'items' => [['kind' => 'weapon', 'key' => 'epee', 'level' => 2, 'qty' => 1]]])->assertOk();

        // le droit d'échanger retiré à Bob : il ne peut ni proposer ni accepter
        $bob = $this->user('Bob');
        $bob->blocked = ['echanger'];
        $bob->save();
        $this->as($b)->postJson("/api/mp/trade/{$t}", ['gold' => 100, 'power' => 0, 'items' => []])->assertStatus(403)->assertJsonPath('blocked', 'echanger');
        $this->as($b)->postJson("/api/mp/trade/{$t}/ok", ['ok' => true])->assertStatus(403);

        // le droit rendu : l'échange se conclut
        $bob->blocked = [];
        $bob->save();
        $this->as($b)->postJson("/api/mp/trade/{$t}", ['gold' => 100, 'power' => 0, 'items' => []])->assertOk();
        $this->as($a)->postJson("/api/mp/trade/{$t}/ok", ['ok' => true])->assertJsonPath('trade.status', 'open');
        $this->as($b)->postJson("/api/mp/trade/{$t}/ok", ['ok' => true])->assertJsonPath('trade.status', 'done')
            ->assertJsonPath('trade.theirs.items.0.key', 'epee')->assertJsonPath('trade.mine.gold', 100);
        $this->as($a)->postJson("/api/mp/trade/{$t}/applied")->assertOk();
        $this->as($b)->postJson("/api/mp/trade/{$t}/applied")->assertOk();

        // un mot interdit dans le petit mot de l'offre : Bob est banni et ne peut plus rien faire
        DB::table('banned_words')->insert(['word' => 'patate', 'seconds' => 3600, 'active' => true, 'created_by' => 'Gaspard', 'created_at' => now(), 'updated_at' => now()]);
        $t2 = $this->table($a, $b, 4);
        $this->as($b)->postJson("/api/mp/trade/{$t2}", ['gold' => 0, 'power' => 0, 'items' => [], 'note' => 'Une PATATE pour toi'])->assertStatus(403)->assertJsonPath('banned', true);
        $this->assertNotNull($this->user('Bob')->banned_until);
        $this->assertSame(0, DB::table('personal_access_tokens')->where('tokenable_id', $bob->id)->count());

        // dans le tchat aussi, pour Alice
        $this->as($a)->postJson('/api/mp/chat', ['text' => 'patate !'])->assertStatus(403)->assertJsonPath('banned', true);
        $this->assertSame(2, (int) DB::table('banned_words')->where('word', 'patate')->value('hits'));
        $this->as($a)->postJson('/api/mp/chat', ['text' => 'Salut'])->assertStatus(401);
    }
}
