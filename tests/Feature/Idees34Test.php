<?php

namespace Tests\Feature;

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
}
