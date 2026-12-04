<?php

namespace Tests\Feature;

use App\Http\Controllers\ContestController;
use App\Http\Controllers\MailController;
use App\Support\GameEvents;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Module social : courrier, hôtel des ventes, concours de la semaine, duels amicaux. */
class SocialTest extends TestCase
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

    private function id(string $pseudo): int
    {
        return (int) DB::table('users')->where('pseudo', $pseudo)->value('id');
    }

    private function sync(string $token): void
    {
        $this->as($token)->postJson('/api/mp/sync', ['world' => 'base', 'state' => ['x' => 0, 'z' => 0, 'hp' => 100, 'max' => 100]])->assertOk();
    }

    public function test_courrier_envoyer_lire_recuperer_jeter(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($a)->postJson('/api/mail', ['to' => 'Personne', 'text' => 'coucou'])->assertStatus(404);
        $this->as($a)->postJson('/api/mail', ['to' => 'Alice', 'text' => 'moi'])->assertStatus(422);
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'text' => '   '])->assertStatus(422);
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'items' => [['kind' => 'epee', 'key' => 'x', 'qty' => 1]]])->assertStatus(422);
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'text' => 'Salut   Bob', 'gold' => 500, 'items' => [['kind' => 'potion', 'key' => 'potion', 'qty' => 3, 'label' => 'Potion'], ['kind' => 'ore', 'key' => 'fer', 'qty' => 2]]])
            ->assertCreated()->assertJsonPath('to', 'Bob');
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'text' => 'Juste un mot'])->assertCreated();
        $list = $this->as($b)->getJson('/api/mail')->assertOk()->assertJsonPath('unread', 2)->assertJsonPath('mails.1.text', 'Salut Bob')
            ->assertJsonPath('mails.1.items.1.label', 'fer')->assertJsonPath('mails.1.system', false)->json();
        [$word, $gift] = [$list['mails'][0]['id'], $list['mails'][1]['id']];
        $this->as($a)->postJson("/api/mail/$gift/read")->assertStatus(404); // pas à Alice
        $this->as($a)->postJson("/api/mail/$gift/claim")->assertStatus(404);
        $this->as($a)->postJson("/api/mail/$gift/delete")->assertStatus(404);
        $this->as($b)->postJson("/api/mail/$word/read")->assertOk()->assertJsonPath('unread', 1);
        $this->as($b)->postJson("/api/mail/$gift/delete")->assertStatus(409); // encore quelque chose dedans
        $this->as($b)->postJson("/api/mail/$gift/claim")->assertOk()->assertJsonPath('gold', 500)->assertJsonPath('items.0.qty', 3)->assertJsonPath('unread', 0);
        $this->as($b)->postJson("/api/mail/$gift/claim")->assertStatus(409); // une seule fois
        $this->as($b)->postJson("/api/mail/$gift/delete")->assertOk();
        $this->as($b)->postJson("/api/mail/$word/delete")->assertOk()->assertJsonCount(0, 'mails');
        // pas plus de 30 lettres par heure
        for ($i = 0; $i < MailController::PER_HOUR; $i++) {
            MailController::deliver($this->id('Bob'), $this->id('Alice'), 'Alice', 'x');
        }
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'text' => 'encore'])->assertStatus(429);
    }

    public function test_hotel_des_ventes(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $this->as($a)->postJson('/api/auctions', ['kind' => 'ore', 'key' => 'fer', 'qty' => 5, 'price' => 100, 'hours' => 2])->assertStatus(422);
        $id = $this->as($a)->postJson('/api/auctions', ['kind' => 'ore', 'key' => 'fer', 'qty' => 5, 'label' => 'Fer', 'price' => 100, 'hours' => 1])
            ->assertCreated()->assertJsonPath('mine.0.min', 100)->json('id');
        $this->as($b)->getJson('/api/auctions?q=fer')->assertOk()->assertJsonPath('auctions.0.seller', 'Alice')->assertJsonPath('auctions.0.mine', false);
        $this->as($b)->getJson('/api/auctions?q=zzz')->assertOk()->assertJsonCount(0, 'auctions');
        $this->as($a)->postJson("/api/auctions/$id/bid", ['amount' => 500])->assertStatus(403);
        $this->as($b)->postJson("/api/auctions/$id/bid", ['amount' => 99])->assertStatus(422);
        $this->as($b)->postJson("/api/auctions/$id/bid", ['amount' => 100])->assertOk()->assertJsonPath('paid', 100)->assertJsonPath('bids.0.leading', true);
        $this->as($b)->postJson("/api/auctions/$id/bid", ['amount' => 200])->assertStatus(409);
        $this->as($c)->postJson("/api/auctions/$id/bid", ['amount' => 104])->assertStatus(422); // + 5 % au moins
        $this->as($c)->postJson("/api/auctions/$id/bid", ['amount' => 105])->assertOk();
        $this->as($b)->getJson('/api/mail')->assertJsonPath('mails.0.gold', 100)->assertJsonPath('mails.0.system', true); // Bob est remboursé
        $this->as($b)->getJson('/api/auctions')->assertJsonPath('bids.0.leading', false);
        // une vente sans offre
        $this->as($a)->postJson('/api/auctions', ['kind' => 'potion', 'key' => 'potion', 'qty' => 1, 'price' => 50, 'hours' => 6])->assertCreated();
        $this->travel(7)->hours();
        $this->as($b)->postJson("/api/auctions/$id/bid", ['amount' => 1000])->assertStatus(404); // finie
        $this->as($a)->getJson('/api/auctions')->assertJsonPath('mine.0.done', true); // finie, même avant d'être réglée
        GameEvents::auctions(); // le planificateur règle les enchères finies
        $this->as($c)->getJson('/api/mail')->assertJsonPath('mails.0.items.0.key', 'fer');
        $mails = $this->as($a)->getJson('/api/mail')->json('mails');
        $this->assertSame([0, 105], [$mails[0]['gold'], $mails[1]['gold']]);
        $this->assertSame('potion', $mails[0]['items'][0]['key']); // rendu au vendeur
        $this->as($a)->getJson('/api/auctions')->assertJsonPath('mine.0.done', true)->assertJsonCount(0, 'auctions');
        $this->assertSame(3, DB::table('mails')->where('user_id', $this->id('Alice'))->count() + DB::table('mails')->where('user_id', $this->id('Chloe'))->count());
        // au plus 10 ventes en même temps
        for ($i = 0; $i < 10; $i++) {
            $this->as($a)->postJson('/api/auctions', ['kind' => 'fish', 'key' => 'truite*', 'qty' => 1, 'price' => 10, 'hours' => 24])->assertCreated();
        }
        $this->as($a)->postJson('/api/auctions', ['kind' => 'egg', 'key' => 'origine', 'qty' => 1, 'price' => 10, 'hours' => 24])->assertStatus(409);
    }

    public function test_concours_maisons_et_compagnons(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $this->as($a)->postJson('/api/contest/vote', ['category' => 'maison', 'target' => 'Personne'])->assertStatus(404);
        $this->as($a)->postJson('/api/contest/vote', ['category' => 'maison', 'target' => 'Alice'])->assertStatus(422);
        $this->as($a)->postJson('/api/contest/vote', ['category' => 'compagnon', 'target' => 'Bob'])->assertStatus(404); // pas inscrit
        $this->as($a)->postJson('/api/contest/vote', ['category' => 'maison', 'target' => 'Bob'])->assertOk()->assertJsonPath('houses.0.pseudo', 'Bob')->assertJsonPath('my_votes.maison', 'Bob');
        $this->as($a)->postJson('/api/contest/vote', ['category' => 'maison', 'target' => 'Chloe'])->assertStatus(409);
        $this->as($b)->postJson('/api/contest/pet', ['name' => 'Gluant', 'u' => 'origine', 'species' => 'Slime', 'gold' => true, 'lvl' => 12])->assertOk()
            ->assertJsonPath('entered', true)->assertJsonPath('pets.0.pet.gold', true);
        $this->as($c)->postJson('/api/contest/vote', ['category' => 'compagnon', 'target' => 'Bob'])->assertOk()->assertJsonPath('pets.0.votes', 1)->assertJsonPath('entered', false);
        $this->as($b)->postJson('/api/contest/claim', ['category' => 'maison'])->assertStatus(404); // la semaine n'est pas finie
        // la semaine suivante : Bob est 1er des maisons et des compagnons
        $this->travel(7)->days();
        $this->as($b)->getJson('/api/contest')->assertOk()->assertJsonPath('last_week.maison.0.pseudo', 'Bob')->assertJsonCount(2, 'prizes')->assertJsonCount(0, 'houses');
        $this->as($b)->postJson('/api/contest/claim', ['category' => 'maison'])->assertOk()->assertJsonPath('gold', ContestController::PRIZES[1])->assertJsonCount(1, 'prizes');
        $this->as($b)->postJson('/api/contest/claim', ['category' => 'maison'])->assertStatus(404); // une seule fois
        $this->as($b)->postJson('/api/contest/claim', ['category' => 'compagnon'])->assertOk()->assertJsonPath('rank', 1);
    }

    public function test_duel_amical(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $this->sync($a);
        $sid = (int) DB::table('users')->where('pseudo', 'Alice')->value('mp_session_id');
        DB::table('users')->whereIn('pseudo', ['Bob', 'Chloe'])->update(['mp_session_id' => $sid]);
        $this->sync($b);
        [$ia, $ib, $ic] = [$this->id('Alice'), $this->id('Bob'), $this->id('Chloe')];

        $this->as($a)->getJson('/api/duel')->assertOk()->assertJsonPath('duel', null);
        $this->as($a)->postJson('/api/duel', ['to' => $ic])->assertStatus(404); // Chloé n'est pas en ligne
        $this->as($a)->postJson('/api/duel', ['to' => $ia])->assertStatus(404);
        $this->as($a)->postJson('/api/duel/hit', ['pct' => 10])->assertStatus(409);
        $this->as($a)->postJson('/api/duel/leave')->assertOk()->assertJsonPath('duel', null);

        // défi refusé
        $this->as($a)->postJson('/api/duel', ['to' => $ib])->assertCreated()->assertJsonPath('duel.status', 'pending')->assertJsonPath('duel.foe', 'Bob');
        $this->assertSame('duel', DB::table('mp_events')->where('to_user_id', $ib)->value('type'));
        $this->as($a)->postJson('/api/duel', ['to' => $ib])->assertStatus(409);
        $this->as($a)->postJson('/api/duel/answer', ['accept' => true])->assertStatus(404); // seul Bob répond
        $this->as($b)->postJson('/api/duel/answer', ['accept' => false])->assertOk()->assertJsonPath('duel.status', 'refused');
        // défi annulé par celui qui défie, puis invitation trop vieille
        $this->as($a)->postJson('/api/duel', ['to' => $ib])->assertCreated();
        $this->as($a)->postJson('/api/duel/leave')->assertOk()->assertJsonPath('duel.status', 'expired');
        $this->as($a)->postJson('/api/duel', ['to' => $ib])->assertCreated();
        $this->travel(61)->seconds();
        $this->as($b)->getJson('/api/duel')->assertJsonPath('duel.status', 'expired');
        $this->sync($a);
        $this->sync($b);

        // duel jusqu'au bout : 25 % au plus par coup, 4 coups par seconde au plus
        $this->as($a)->postJson('/api/duel', ['to' => $ib])->assertCreated();
        $this->as($b)->postJson('/api/duel/answer', ['accept' => true])->assertOk()->assertJsonPath('duel.status', 'fighting')->assertJsonPath('duel.challenger', false);
        $this->as($a)->postJson('/api/duel/hit', ['pct' => 90])->assertOk()->assertJsonPath('duel.foe_hp', 75);
        $this->as($a)->postJson('/api/duel/hit', ['pct' => 10])->assertStatus(429);
        $this->as($b)->postJson('/api/duel/hit', ['pct' => 10])->assertOk()->assertJsonPath('duel.me_hp', 75)->assertJsonPath('duel.foe_hp', 90);
        foreach ([50, 25, 0] as $left) {
            $this->travel(1)->seconds();
            $this->as($a)->postJson('/api/duel/hit', ['pct' => 25])->assertOk()->assertJsonPath('duel.foe_hp', $left);
        }
        $this->as($b)->getJson('/api/duel')->assertJsonPath('duel.status', 'done')->assertJsonPath('duel.winner', 'foe');
        $this->as($a)->getJson('/api/duel')->assertJsonPath('duel.winner', 'me');
        $this->travel(30)->seconds();
        $this->as($a)->getJson('/api/duel')->assertJsonPath('duel', null);

        // abandon pendant le duel : l'autre gagne
        $this->sync($a);
        $this->sync($b);
        $this->as($b)->postJson('/api/duel', ['to' => $ia])->assertCreated();
        $this->as($a)->postJson('/api/duel/answer', ['accept' => true])->assertOk();
        $this->as($a)->postJson('/api/duel/leave')->assertOk()->assertJsonPath('duel.winner', 'foe');
        // un duel trop long : égalité, puis le plus en forme gagne
        foreach ([false, true] as $hit) {
            $this->sync($a);
            $this->sync($b);
            $this->as($a)->postJson('/api/duel', ['to' => $ib])->assertCreated();
            $this->as($b)->postJson('/api/duel/answer', ['accept' => true])->assertOk();
            if ($hit) {
                $this->travel(1)->seconds();
                $this->as($b)->postJson('/api/duel/hit', ['pct' => 5])->assertOk();
            }
            $this->travel(181)->seconds();
            $this->as($a)->getJson('/api/duel')->assertJsonPath('duel.status', 'done')->assertJsonPath('duel.winner', $hit ? 'foe' : null);
            $this->travel(30)->seconds();
        }
    }
}
