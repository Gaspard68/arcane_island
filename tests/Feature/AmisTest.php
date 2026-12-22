<?php

namespace Tests\Feature;

use App\Http\Controllers\GuestbookController;
use App\Http\Controllers\ReferralController;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Module amis : stand de vente perso, parrainage, livre d'or, statues des légendes. */
class AmisTest extends TestCase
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

    private function id(string $pseudo): int
    {
        return (int) DB::table('users')->where('pseudo', $pseudo)->value('id');
    }

    private function mails(string $pseudo)
    {
        return DB::table('mails')->where('user_id', $this->id($pseudo))->orderBy('id')->get();
    }

    public function test_stand_poser_acheter_retirer(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($a)->postJson('/api/stalls', ['kind' => 'epee', 'key' => 'x', 'qty' => 1, 'price' => 10])->assertStatus(422);
        $id = $this->as($a)->postJson('/api/stalls', ['kind' => 'ore', 'key' => 'fer', 'qty' => 5, 'label' => 'Fer', 'price' => 300])
            ->assertCreated()->assertJsonPath('mine.0.label', 'Fer')->assertJsonPath('stalls', [])->json('id');
        for ($i = 0; $i < 5; $i++) {
            $this->as($a)->postJson('/api/stalls', ['kind' => 'potion', 'key' => 'potion', 'qty' => 1, 'price' => 50])->assertCreated();
        }
        $this->as($a)->postJson('/api/stalls', ['kind' => 'potion', 'key' => 'potion', 'qty' => 1, 'price' => 50])->assertStatus(409);
        $this->as($b)->getJson('/api/stalls?q=Fer')->assertOk()->assertJsonCount(1, 'stalls')->assertJsonPath('stalls.0.seller', 'Alice')->assertJsonPath('stalls.0.mine', false);
        $this->as($a)->postJson("/api/stalls/$id/buy")->assertStatus(403);
        $this->as($b)->postJson("/api/stalls/$id/buy")->assertOk()->assertJsonPath('paid', 300);
        $this->as($b)->postJson("/api/stalls/$id/buy")->assertStatus(404);
        $this->as($b)->postJson('/api/stalls/99999/buy')->assertStatus(404);
        $this->assertSame('fer', json_decode($this->mails('Bob')[0]->items, true)[0]['key']);
        $this->assertSame(300, (int) $this->mails('Alice')[0]->gold);
        $this->as($a)->getJson('/api/stalls')->assertJsonPath('mine.5.sold', true)->assertJsonPath('mine.5.buyer', 'Bob');
        // retirer : seulement le sien, pas déjà vendu
        $other = DB::table('stalls')->where('seller_id', $this->id('Alice'))->whereNull('sold_at')->value('id');
        $this->as($b)->postJson("/api/stalls/$other/cancel")->assertStatus(404);
        $this->as($a)->postJson("/api/stalls/$id/cancel")->assertStatus(404);
        $this->as($a)->postJson("/api/stalls/$other/cancel")->assertOk()->assertJsonCount(5, 'mine');
        $this->as($a)->postJson("/api/stalls/$other/cancel")->assertStatus(404);
        $this->assertSame('potion', json_decode($this->mails('Alice')[1]->items, true)[0]['key']);
    }

    public function test_parrainage(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $code = $this->as($a)->getJson('/api/referral')->assertOk()->assertJsonPath('can_enter', true)->assertJsonPath('godfather', null)->json('code');
        $this->assertSame($code, $this->as($a)->getJson('/api/referral')->json('code'));
        $this->as($a)->postJson('/api/referral', ['code' => $code])->assertStatus(422);
        $this->as($b)->postJson('/api/referral', ['code' => 'NOPE'])->assertStatus(404);
        $this->as($b)->postJson('/api/referral', ['code' => strtolower($code)])->assertCreated()->assertJsonPath('godfather', 'Alice')->assertJsonPath('can_enter', false);
        $this->as($b)->postJson('/api/referral', ['code' => $code])->assertStatus(409);
        $bCode = $this->as($b)->getJson('/api/referral')->json('code');
        $this->as($a)->postJson('/api/referral', ['code' => $bCode])->assertStatus(422); // Bob est déjà son filleul
        DB::table('users')->where('pseudo', 'Chloe')->update(['created_at' => now()->subDays(4)]);
        $this->as($c)->postJson('/api/referral', ['code' => $code])->assertStatus(403);
        // niveau 10 : récompense une seule fois
        $this->rich('Bob', ['level' => 9]);
        $this->as($b)->postJson('/api/referral/level', ['level' => 50])->assertOk()->assertJsonPath('rewarded', false);
        $this->rich('Bob', ['level' => 10]);
        $this->as($b)->postJson('/api/referral/level', ['level' => 10])->assertOk()->assertJsonPath('rewarded', true);
        $this->as($b)->postJson('/api/referral/level', ['level' => 12])->assertOk()->assertJsonPath('rewarded', false);
        $this->as($c)->postJson('/api/referral/level', ['level' => 50])->assertOk()->assertJsonPath('rewarded', false);
        $this->assertSame(ReferralController::GODSON_GOLD, (int) $this->mails('Bob')[0]->gold);
        $this->assertSame(ReferralController::GODFATHER_GOLD, (int) $this->mails('Alice')[0]->gold);
        $this->as($a)->getJson('/api/referral')->assertJsonPath('godsons.0.pseudo', 'Bob')->assertJsonPath('godsons.0.rewarded', true);
        $this->as($b)->getJson('/api/referral')->assertJsonPath('godfather.pseudo', 'Alice')->assertJsonPath('godfather.rewarded', true);
    }

    public function test_livre_d_or(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($b)->postJson('/api/guestbook', ['pseudo' => 'Personne', 'text' => 'coucou'])->assertStatus(404);
        $this->as($a)->postJson('/api/guestbook', ['pseudo' => 'Alice', 'text' => 'moi'])->assertStatus(422);
        $this->as($b)->postJson('/api/guestbook', ['pseudo' => 'Alice', 'text' => str_repeat('a', 121)])->assertStatus(422);
        $this->as($b)->postJson('/api/guestbook', ['pseudo' => 'Alice', 'text' => ' '])->assertStatus(422);
        $this->as($b)->postJson('/api/guestbook', ['pseudo' => 'Alice', 'text' => 'Super   maison, MERDE quelle déco ! Concombre'])->assertCreated()
            ->assertJsonPath('messages.0.text', 'Super maison, ***** quelle déco ! Concombre')->assertJsonPath('mine', false)->assertJsonPath('messages.0.can_delete', true);
        $this->as($b)->postJson('/api/guestbook', ['pseudo' => 'Alice', 'text' => 'encore'])->assertStatus(429);
        $this->as($b)->getJson('/api/guestbook?pseudo=Nobody')->assertStatus(404);
        $id = $this->as($a)->getJson('/api/guestbook')->assertOk()->assertJsonPath('owner', 'Alice')->assertJsonPath('mine', true)->assertJsonPath('messages.0.from', 'Bob')->json('messages.0.id');
        $this->as($b)->getJson('/api/guestbook?pseudo=Alice')->assertJsonCount(1, 'messages');
        $c = $this->player('Chloe');
        $this->as($c)->postJson("/api/guestbook/$id/delete")->assertStatus(404);
        $this->as($a)->postJson("/api/guestbook/$id/delete")->assertOk()->assertJsonCount(0, 'messages');
        // 20 mots par heure au plus
        for ($i = 0; $i < GuestbookController::PER_HOUR; $i++) {
            DB::table('guestbook')->insert(['owner_id' => $this->id('Bob'), 'author_id' => $this->id('Chloe'), 'author_pseudo' => 'Chloe', 'text' => 'x', 'created_at' => now(), 'updated_at' => now()]);
        }
        $this->as($c)->postJson('/api/guestbook', ['pseudo' => 'Alice', 'text' => 'coucou'])->assertStatus(429);
    }

    public function test_statues_des_legendes(): void
    {
        $saves = ['Alice' => ['level' => 30, 'power' => 5, 'look' => ['skin' => 0xFFE0C4, 'hair' => 'rouge', 'shirt' => 99999999]], 'Bob' => ['level' => 30, 'power' => 9], 'Chloe' => ['level' => 80],
            'Dan' => ['level' => 2], 'Eve' => ['level' => 5], 'Fred' => ['level' => 1], 'Roi' => ['level' => 400]];
        foreach ($saves as $p => $s) {
            $t = $this->player($p);
            $this->as($t)->putJson('/api/save', ['save' => $s, 'saved_at' => 1000])->assertOk();
        }
        $t = $this->player('Vide');
        DB::table('game_saves')->updateOrInsert(['user_id' => $this->id('Vide')], ['data' => '"rien"', 'saved_at' => 1, 'created_at' => now(), 'updated_at' => now()]);
        DB::table('users')->where('pseudo', 'Roi')->update(['is_king' => true]);
        Cache::forget('legends.v1');
        $this->as($t)->getJson('/api/legends')->assertOk()->assertJsonCount(5, 'legends')
            ->assertJsonPath('legends.0.pseudo', 'Chloe')->assertJsonPath('legends.1.pseudo', 'Bob')->assertJsonPath('legends.2.pseudo', 'Alice')
            ->assertJsonPath('legends.2.look', ['skin' => 0xFFE0C4])->assertJsonPath('legends.4.pseudo', 'Dan');
    }
}
