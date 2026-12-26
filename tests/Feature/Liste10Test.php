<?php

namespace Tests\Feature;

use App\Http\Controllers\ArticleController;
use App\Http\Controllers\ChatFilterController;
use App\Http\Controllers\GuestbookController;
use App\Models\User;
use App\Support\GameEvents;
use App\Support\SaveItems;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Liste 10 : le journal des reporters et les boîtes de chocolats. */
class Liste10Test extends TestCase
{
    use RefreshDatabase;

    private array $t = [];

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['Gaspard', 'Bob', 'Lea', 'Zoe'] as $p) {
            $this->t[$p] = $this->postJson('/api/register', ['pseudo' => $p, 'password' => 'secret1'])->json('token');
            $this->app['auth']->forgetGuards();
        }
        DB::table('banned_words')->insert(['word' => 'prout', 'seconds' => 60, 'active' => true, 'created_by' => 'Test', 'created_at' => now(), 'updated_at' => now()]);
    }

    private function as(string $pseudo): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($this->t[$pseudo]);
    }

    private function article(array $plus = []): array
    {
        return $plus + ['title' => 'Un dragon  sur la plage', 'text' => 'Il dormait au soleil.', 'photo' => 'data:image/jpeg;base64,'.base64_encode("\xFF\xD8\xFF".str_repeat('a', 60))];
    }

    public function test_journal_des_reporters(): void
    {
        $this->getJson('/api/articles')->assertUnauthorized();
        $this->as('Bob')->getJson('/api/articles')->assertOk()->assertJsonPath('done', false)->assertJsonPath('subject', ArticleController::subject())->assertJsonCount(0, 'articles');
        $this->as('Bob')->postJson('/api/articles', $this->article(['title' => '']))->assertStatus(422);
        $this->as('Bob')->postJson('/api/articles', $this->article(['photo' => 'https://exemple.fr/a.jpg']))->assertStatus(422);
        $this->as('Bob')->postJson('/api/articles', $this->article(['photo' => 'data:image/jpeg;base64,'.base64_encode('pas une image')]))->assertStatus(422);
        $this->as('Bob')->postJson('/api/articles', $this->article())->assertCreated()->assertJsonPath('done', true)->assertJsonPath('articles.0.title', 'Un dragon sur la plage')->assertJsonPath('articles.0.can_delete', true);
        $this->as('Bob')->postJson('/api/articles', $this->article())->assertStatus(409); // un par jour
        $this->as('Zoe')->postJson('/api/articles', $this->article(['text' => 'Gros prout']))->assertStatus(403);
        $id = (int) DB::table('articles')->value('id');
        $this->as('Bob')->postJson('/api/articles/999/delete')->assertNotFound();
        DB::table('articles')->update(['day' => now('Europe/Paris')->subDay()->toDateString()]); // le lendemain
        $this->as('Lea')->getJson('/api/articles')->assertOk()->assertJsonPath('articles.0.can_delete', false);
        $this->as('Lea')->postJson("/api/articles/$id/delete")->assertNotFound();
        $this->as('Bob')->postJson('/api/articles', $this->article())->assertCreated()->assertJsonCount(2, 'articles');
        $this->as('Gaspard')->postJson("/api/articles/$id/delete")->assertOk()->assertJsonCount(1, 'articles'); // un roi peut effacer
        $this->travel(ArticleController::KEEP_DAYS + 1)->days();
        GameEvents::cleanup();
        $this->assertSame(0, DB::table('articles')->count());
    }

    public function test_douze_sujets_differents(): void
    {
        $vus = [];
        for ($i = 0; $i < ArticleController::SUBJECTS; $i++) {
            $vus[] = ArticleController::subject();
            $this->travel(1)->days();
        }
        $this->assertCount(ArticleController::SUBJECTS, array_unique($vus));
    }

    public function test_dessin_du_tshirt(): void
    {
        $px = str_repeat('0123456789abcdef', 16);
        $id = fn (string $p) => (int) DB::table('users')->where('pseudo', $p)->value('id');
        $this->as('Bob')->postJson('/api/shirts', ['px' => $px.'0'])->assertStatus(422);
        $this->as('Bob')->getJson('/api/shirts/0')->assertOk()->assertJsonPath('px', null)->assertJsonPath('version', 0);
        $this->as('Bob')->postJson('/api/shirts', ['px' => $px])->assertOk()->assertJsonPath('px', $px)->assertJsonPath('version', 1);
        $this->as('Bob')->postJson('/api/shirts', ['px' => $px])->assertStatus(429);
        $this->as('Lea')->getJson('/api/shirts/'.$id('Bob'))->assertOk()->assertJsonPath('px', $px);
        $this->as('Lea')->getJson('/api/shirts')->assertForbidden();
        $this->as('Lea')->postJson('/api/shirts/'.$id('Bob').'/delete')->assertNotFound();
        $this->as('Bob')->postJson('/api/shirts/0/delete')->assertOk(); // le sien : pas de punition
        $this->as('Bob')->postJson('/api/shirts', ['px' => $px])->assertOk()->assertJsonPath('version', 2);
        $this->as('Gaspard')->getJson('/api/shirts')->assertOk()->assertJsonPath('shirts.0.pseudo', 'Bob');
        $this->as('Gaspard')->postJson('/api/shirts/999/delete')->assertNotFound();
        $this->as('Gaspard')->postJson('/api/shirts/'.$id('Bob').'/delete')->assertOk(); // un roi peut retirer un dessin
        $this->as('Lea')->getJson('/api/shirts/'.$id('Bob'))->assertJsonPath('px', null);
        $this->as('Bob')->postJson('/api/shirts', ['px' => $px])->assertForbidden();
        $this->travel(25)->hours();
        $this->as('Bob')->postJson('/api/shirts', ['px' => $px])->assertOk()->assertJsonPath('blocked_until', null);
    }

    private function id(string $pseudo): int
    {
        return (int) DB::table('users')->where('pseudo', $pseudo)->value('id');
    }

    private function amis(string $a, string $b): void
    {
        DB::table('friendships')->insert(['user_id' => $this->id($a), 'friend_id' => $this->id($b), 'status' => 'accepted', 'created_at' => now(), 'updated_at' => now()]);
    }

    public function test_journal_amitie(): void
    {
        $this->amis('Bob', 'Lea');
        $bob = $this->id('Bob');
        $lea = $this->id('Lea');
        $this->as('Bob')->getJson('/api/friendbook/'.$this->id('Zoe'))->assertNotFound();
        $this->as('Bob')->getJson("/api/friendbook/$lea")->assertOk()->assertJsonPath('pseudo', 'Lea')->assertJsonCount(0, 'bosses');
        $this->as('Bob')->postJson('/api/friendbook/boss', ['key' => 'titan', 'users' => [$lea, 999]])->assertOk()->assertJsonPath('added', 1);
        $this->as('Lea')->postJson('/api/friendbook/boss', ['key' => 'titan', 'users' => [$bob]])->assertOk()->assertJsonPath('added', 0); // la même victoire
        $this->travel(2)->minutes();
        $this->as('Lea')->postJson('/api/friendbook/boss', ['key' => 'titan', 'users' => [$bob]])->assertJsonPath('added', 1);
        $photo = $this->article()['photo'];
        $this->as('Bob')->postJson("/api/friendbook/$lea/photo", ['photo' => 'data:image/jpeg;base64,'.base64_encode('rien')])->assertStatus(422);
        $this->as('Bob')->postJson("/api/friendbook/$lea/photo", ['photo' => $photo, 'text' => 'À la plage'])->assertOk()->assertJsonPath('photos.0.text', 'À la plage')->assertJsonPath('photos.0.mine', true)->assertJsonPath('bosses.0.n', 2);
        $this->as('Bob')->postJson("/api/friendbook/$lea/photo", ['photo' => $photo])->assertStatus(429);
        for ($i = 0; $i < 12; $i++) {
            $this->travel(1)->minutes();
            $r = $this->as('Lea')->postJson("/api/friendbook/$bob/photo", ['photo' => $photo])->assertOk();
        }
        $r->assertJsonCount(12, 'photos');
        $this->as('Bob')->postJson("/api/friendbook/$lea/photo/".$r->json('photos.0.id').'/delete')->assertOk()->assertJsonCount(11, 'photos');
        $this->travel(1)->minutes();
        $this->as('Zoe')->postJson("/api/friendbook/$lea/photo", ['photo' => $photo])->assertNotFound();
        $this->amis('Zoe', 'Lea');
        $this->as('Zoe')->postJson("/api/friendbook/$lea/photo", ['photo' => $photo, 'text' => 'prout'])->assertForbidden();
    }

    public function test_rendez_vous(): void
    {
        $this->amis('Bob', 'Lea');
        $lea = $this->id('Lea');
        $at = (time() + 3600) * 1000;
        $go = fn (array $plus = []) => $plus + ['text' => 'Boss du volcan', 'place' => 'volcan', 'at' => $at, 'users' => [$lea]];
        $this->as('Bob')->postJson('/api/meetups', $go(['at' => time() * 1000]))->assertStatus(422);
        $this->as('Bob')->postJson('/api/meetups', $go(['users' => [$this->id('Zoe')]]))->assertStatus(422);
        $this->as('Bob')->postJson('/api/meetups', $go())->assertCreated()->assertJsonPath('meetups.0.mine', true)->assertJsonPath('meetups.0.answer', 1);
        $id = (int) DB::table('meetups')->value('id');
        $this->as('Lea')->getJson('/api/meetups')->assertOk()->assertJsonPath('meetups.0.answer', null)->assertJsonPath('meetups.0.at', $at);
        $this->as('Zoe')->postJson("/api/meetups/$id/answer", ['ok' => true])->assertNotFound();
        $this->as('Lea')->postJson("/api/meetups/$id/answer", ['ok' => true])->assertOk()->assertJsonPath('meetups.0.answer', 1);
        GameEvents::meetups();
        $this->assertSame(0, DB::table('player_notifications')->count());
        $this->travel(51)->minutes();
        GameEvents::meetups();
        GameEvents::meetups();
        $this->assertSame(2, DB::table('player_notifications')->where('text', 'Boss du volcan')->count()); // une seule fois chacun
        $this->as('Lea')->postJson("/api/meetups/$id/delete")->assertNotFound();
        $this->as('Bob')->postJson("/api/meetups/$id/delete")->assertOk()->assertJsonCount(0, 'meetups');
        for ($i = 0; $i < 5; $i++) {
            $this->as('Bob')->postJson('/api/meetups', $go(['at' => (now()->timestamp + 7200) * 1000]))->assertCreated();
        }
        $this->as('Bob')->postJson('/api/meetups', $go(['at' => (now()->timestamp + 7200) * 1000]))->assertStatus(429);
        $this->amis('Zoe', 'Lea');
        $this->as('Zoe')->postJson('/api/meetups', $go(['at' => (now()->timestamp + 7200) * 1000, 'text' => 'prout']))->assertForbidden();
        $this->travel(2)->days();
        GameEvents::meetups();
        $this->assertSame(0, DB::table('meetups')->count() + DB::table('meetup_guests')->count());
    }

    public function test_regarder_un_ami(): void
    {
        $this->amis('Bob', 'Lea');
        $lea = $this->id('Lea');
        $this->as('Bob')->postJson('/api/watch/'.$this->id('Zoe'))->assertNotFound();
        $this->as('Bob')->postJson("/api/watch/$lea")->assertStatus(422);
        $this->as('Lea')->postJson('/api/mp/hello')->assertOk();
        $this->as('Lea')->postJson('/api/mp/sync', ['world' => 'plaines', 'state' => ['x' => 1, 'z' => 1]])->assertOk();
        $this->as('Bob')->postJson("/api/watch/$lea")->assertOk();
        $this->as('Lea')->postJson('/api/watch/'.$this->id('Bob').'/answer', ['ok' => true])->assertOk();
    }

    public function test_dire_merci(): void
    {
        $this->as('Bob')->getJson('/api/thanks')->assertOk()->assertJsonPath('count', 0)->assertJsonPath('left', 5);
        $lea = $this->id('Lea');
        $this->as('Bob')->postJson("/api/thanks/$lea")->assertStatus(422); // pas dans la même session
        DB::table('users')->update(['mp_session_id' => DB::table('mp_sessions')->insertGetId(['name' => 'Test', 'code' => 'AAAA', 'code_expires_at' => now(), 'public_at' => now(), 'created_at' => now(), 'updated_at' => now()])]);
        $this->as('Bob')->postJson('/api/thanks/'.$this->id('Bob'))->assertStatus(422);
        $this->as('Bob')->postJson("/api/thanks/$lea")->assertOk()->assertJsonPath('left', 4)->assertJsonPath('top.0.pseudo', 'Lea');
        $this->as('Bob')->postJson("/api/thanks/$lea")->assertStatus(409);
        $this->as('Lea')->getJson('/api/thanks')->assertJsonPath('count', 1);
        foreach (['A1', 'A2', 'A3', 'A4', 'A5'] as $p) {
            $ids[] = DB::table('users')->insertGetId(['name' => $p, 'pseudo' => $p, 'password' => 'x', 'mp_session_id' => DB::table('mp_sessions')->value('id'), 'created_at' => now(), 'updated_at' => now()]);
        }
        foreach (array_slice($ids, 0, 4) as $i) {
            $this->as('Bob')->postJson("/api/thanks/$i")->assertOk();
        }
        $this->as('Bob')->postJson("/api/thanks/{$ids[4]}")->assertStatus(429);
    }

    public function test_village_des_iles(): void
    {
        $this->travelTo('2027-01-15 12:00:00');
        $t = $this->as('Bob')->getJson('/api/place')->assertOk()->assertJsonPath('month', '2027-01')->assertJsonPath('mine', null)->assertJsonCount(0, 'built');
        $this->assertSame(['pont', 'parc', 'fontaine'], array_column($t->json('options'), 'k'));
        $this->as('Bob')->postJson('/api/place/vote', ['choice' => 'phare'])->assertStatus(422);
        $this->as('Bob')->postJson('/api/place/vote', ['choice' => 'parc'])->assertOk()->assertJsonPath('mine', 'parc')->assertJsonPath('options.1.n', 1);
        $this->as('Bob')->postJson('/api/place/vote', ['choice' => 'pont'])->assertStatus(409);
        $this->as('Lea')->postJson('/api/place/vote', ['choice' => 'parc'])->assertOk();
        $this->as('Zoe')->postJson('/api/place/vote', ['choice' => 'pont'])->assertOk();
        GameEvents::town(); // le mois n'est pas fini
        $this->assertSame(0, DB::table('town_works')->count());
        $this->travelTo('2027-02-01 00:30:00');
        GameEvents::town();
        GameEvents::town();
        $this->assertSame([['parc', '2027-01', 2]], DB::table('town_works')->get()->map(fn ($w) => [$w->kind, $w->month, (int) $w->votes])->all());
        DB::table('town_votes')->insert(['user_id' => User::min('id'), 'month' => '2026-12', 'choice' => 'parc', 'created_at' => now(), 'updated_at' => now()]);
        GameEvents::town(); // un vieux vote pour une construction déjà faite ne bâtit rien
        $this->assertSame(1, DB::table('town_works')->count());
    }

    public function test_boite_de_chocolats_par_la_poste(): void
    {
        $s = json_decode('{"k2":{"choco":{"b":{"cn3_a55":1}}}}');
        $this->assertFalse(SaveItems::take($s, 'choco', 'cn3_a55', 1, 2));
        $this->assertTrue(SaveItems::take($s, 'choco', 'cn3_a55', 1, 1));
        $this->assertFalse(isset($s->k2->choco->b->{'cn3_a55'}));
        $s = json_decode('{"k2":[]}'); // une vieille partie, sans chocolats
        $this->assertFalse(SaveItems::take($s, 'choco', 'cn3_a55', 1, 1));
    }

    public function test_un_pique_nique_n_est_pas_un_gros_mot(): void
    {
        $this->assertSame('Notre premier pique-nique !', GuestbookController::clean('Notre premier pique-nique !'));
        $this->assertSame('***** toi', GuestbookController::clean('nique toi'));
        DB::table('banned_words')->insert(['word' => 'nique', 'seconds' => 60, 'active' => true, 'created_by' => 'Test', 'created_at' => now(), 'updated_at' => now()]);
        $this->as('Lea');
        $lea = User::where('pseudo', 'Lea')->firstOrFail();
        $this->assertNull(ChatFilterController::check($lea, 'On fait un pique-nique ? J’adore les pique niques'));
        $this->assertNotNull(ChatFilterController::check($lea, 'pique nique ta soeur'));
    }

    public function test_classements_des_nouveaux_petits_jeux(): void
    {
        foreach (['crepes' => 1940, 'billes' => 5200, 'differences' => 42] as $jeu => $score) {
            $this->as('Lea')->postJson('/api/scores/'.$jeu, ['score' => $score])->assertOk()->assertJsonPath('mine', $score);
        }
    }
}
