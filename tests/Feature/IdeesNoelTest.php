<?php

namespace Tests\Feature;

use App\Http\Controllers\KeepsakeController;
use App\Http\Controllers\SharedHomeController;
use App\Models\User;
use App\Support\GameEvents;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Idées de Noël 2026 : records, maire du village, colocation, cadeaux emballés, bracelets, histoires, photo de classe, montagnes russes. */
class IdeesNoelTest extends TestCase
{
    use RefreshDatabase;

    private array $t = [];

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['Gaspard', 'Bob', 'Lea', 'Zoe', 'Max'] as $p) {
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

    private function id(string $pseudo): int
    {
        return (int) User::where('pseudo', $pseudo)->value('id');
    }

    private function friends(string $a, string $b): void
    {
        DB::table('friendships')->insert(['user_id' => $this->id($a), 'friend_id' => $this->id($b), 'status' => 'accepted', 'created_at' => now(), 'updated_at' => now()]);
    }

    public function test_records(): void
    {
        $this->as('Bob')->postJson('/api/scores/flipper', ['score' => 500])->assertOk()->assertJson(['best' => true, 'mine' => 500, 'rank' => 1]);
        $this->postJson('/api/scores/flipper', ['score' => 300])->assertJson(['best' => false, 'mine' => 500]);
        $this->postJson('/api/scores/flipper', ['score' => 900])->assertJson(['best' => true, 'mine' => 900]);
        $this->as('Lea')->postJson('/api/scores/flipper', ['score' => 1000])->assertJson(['rank' => 1, 'top' => [['pseudo' => 'Lea', 'mine' => true], ['pseudo' => 'Bob', 'mine' => false]]]);
        $this->postJson('/api/scores/flipper', ['score' => 0])->assertStatus(422);
        $this->postJson('/api/scores/inconnu', ['score' => 5])->assertNotFound();
        // un temps : le plus petit gagne, et le parcours du ninja repart à zéro chaque semaine
        $this->postJson('/api/scores/ninja', ['score' => 20000]);
        $this->postJson('/api/scores/ninja', ['score' => 30000])->assertJson(['best' => false, 'mine' => 20000]);
        $this->as('Bob')->postJson('/api/scores/ninja', ['score' => 15000])->assertJson(['rank' => 1, 'low' => true, 'weekly' => true]);
        $this->travel(8)->days();
        $this->getJson('/api/scores/ninja')->assertJson(['mine' => null, 'rank' => null, 'top' => []]);
        $this->getJson('/api/scores/flipper')->assertJson(['mine' => 900, 'rank' => 2]);
    }

    private function village(): int
    {
        $v = DB::table('villages')->insertGetId(['name' => 'Le Port', 'owner_id' => $this->id('Gaspard'), 'created_at' => now(), 'updated_at' => now()]);
        foreach (['Gaspard', 'Bob', 'Lea'] as $i => $p) {
            DB::table('village_members')->insert(['village_id' => $v, 'user_id' => $this->id($p), 'slot' => $i, 'created_at' => now(), 'updated_at' => now()]);
        }

        return $v;
    }

    private function adjoint(string $p): bool
    {
        return (bool) DB::table('village_members')->where('user_id', $this->id($p))->value('adjoint');
    }

    public function test_le_maire_est_elu_et_devient_adjoint_du_chef(): void
    {
        $this->travelTo('2026-12-10 12:00:00');
        $v = $this->village();
        $this->as('Zoe')->getJson('/api/mairie')->assertExactJson(['mairie' => null]);
        $this->postJson('/api/mairie/vote', ['user' => $this->id('Bob')])->assertNotFound();
        $this->postJson('/api/mairie', ['fete' => 'neige'])->assertForbidden();
        $this->as('Gaspard')->getJson('/api/mairie')->assertJson(['mairie' => ['state' => 'attente', 'mayor' => null]])->assertJsonCount(2, 'mairie.candidates');
        $this->postJson('/api/mairie/vote', ['user' => $this->id('Gaspard')])->assertStatus(422); // le chef est déjà chef
        $this->postJson('/api/mairie/vote', ['user' => $this->id('Zoe')])->assertStatus(422);
        $this->postJson('/api/mairie/vote', ['user' => $this->id('Lea')])->assertOk();
        $this->postJson('/api/mairie/vote', ['user' => $this->id('Bob')])->assertJson(['mairie' => ['state' => 'vote', 'my_vote' => $this->id('Bob')]]); // changer d'avis
        $this->as('Bob')->postJson('/api/mairie/vote', ['user' => $this->id('Bob')])->assertOk();
        $this->as('Lea')->postJson('/api/mairie/vote', ['user' => $this->id('Lea')])->assertOk();
        GameEvents::mayors();
        $this->assertFalse($this->adjoint('Bob'));

        $this->travel(4)->days();
        $this->postJson('/api/mairie/vote', ['user' => $this->id('Lea')])->assertStatus(409);
        GameEvents::mayors();
        $this->assertTrue($this->adjoint('Bob'));
        $this->assertSame($this->id('Gaspard'), (int) DB::table('villages')->where('id', $v)->value('owner_id'));
        $this->getJson('/api/mairie')->assertJson(['mairie' => ['state' => 'fini', 'mayor' => ['pseudo' => 'Bob', 'mine' => false]]]);
        $this->postJson('/api/mairie', ['color' => '#ff0000'])->assertForbidden();
        $this->as('Bob')->postJson('/api/mairie', ['color' => '#ff0000'])->assertJson(['mairie' => ['color' => '#ff0000', 'fete' => null]]);
        $this->postJson('/api/mairie', ['fete' => 'lanternes'])->assertJson(['mairie' => ['fete' => ['kind' => 'lanternes']]]);
        $this->postJson('/api/mairie', ['fete' => 'neige'])->assertStatus(409);
        $this->travel(2)->days();
        $this->getJson('/api/mairie')->assertJson(['mairie' => ['fete' => null]]);

        // le mois d'après : Léa est élue, Bob rend sa place d'adjoint
        $this->travelTo('2027-01-05 12:00:00');
        $this->as('Lea')->postJson('/api/mairie/vote', ['user' => $this->id('Lea')])->assertOk();
        $this->travel(4)->days();
        GameEvents::mayors();
        $this->assertFalse($this->adjoint('Bob'));
        $this->assertTrue($this->adjoint('Lea'));

        // l'élu est parti avant la fin : plus de maire
        $this->travelTo('2027-02-05 12:00:00');
        $this->postJson('/api/mairie/vote', ['user' => $this->id('Bob')])->assertOk();
        DB::table('village_members')->where('user_id', $this->id('Bob'))->delete();
        $this->travel(4)->days();
        GameEvents::mayors();
        $this->getJson('/api/mairie')->assertJson(['mairie' => ['mayor' => null, 'state' => 'fini']]);
    }

    public function test_maison_en_colocation(): void
    {
        $this->as('Bob')->getJson('/api/coloc')->assertJson(['home' => null, 'invites' => []]);
        $this->postJson('/api/coloc/invite', ['user' => $this->id('Lea')])->assertNotFound();
        $this->postJson('/api/coloc/leave')->assertNotFound();
        $this->postJson('/api/coloc/decor', ['where' => 'salon', 'items' => []])->assertNotFound();
        $this->as('Max')->postJson('/api/coloc', ['name' => 'Chez prout'])->assertForbidden(); // mot interdit : banni
        $id = $this->as('Bob')->postJson('/api/coloc', ['name' => 'Chez nous'])->assertJson(['home' => ['name' => 'Chez nous', 'mine' => true, 'room' => 0]])->json('home.id');
        $this->postJson('/api/coloc', ['name' => 'Encore'])->assertStatus(409);
        $this->postJson('/api/coloc/invite', ['user' => $this->id('Lea')])->assertForbidden();
        $this->friends('Lea', 'Bob');
        $this->friends('Bob', 'Zoe');
        $this->postJson('/api/coloc/invite', ['user' => $this->id('Lea')])->assertJson(['home' => ['pending' => ['Lea']]]);
        $this->postJson('/api/coloc/invite', ['user' => $this->id('Zoe')])->assertOk();

        $this->as('Lea')->getJson('/api/coloc')->assertJson(['home' => null, 'invites' => [['id' => $id, 'by' => 'Bob']]]);
        $this->postJson('/api/coloc/answer', ['id' => 999, 'ok' => true])->assertNotFound();
        $this->postJson('/api/coloc/answer', ['id' => $id, 'ok' => true])->assertJson(['home' => ['room' => 1, 'mine' => false]]);
        $this->as('Zoe')->postJson('/api/coloc/answer', ['id' => $id, 'ok' => false])->assertJson(['invites' => []]);

        // le salon est à tous, la chambre à soi
        $sofa = [['k' => 'canape', 'x' => 1.234, 'z' => 2, 'r' => 0, 'c' => 3]];
        $this->as('Lea')->postJson('/api/coloc/decor', ['where' => 'salon', 'items' => $sofa])->assertJson(['home' => ['living' => [['k' => 'canape', 'x' => 1.2]]]]);
        $this->postJson('/api/coloc/decor', ['where' => 'chambre', 'items' => $sofa])->assertOk();
        $this->as('Bob')->getJson('/api/coloc')->assertJsonCount(1, 'home.living')->assertJsonCount(0, 'home.members.0.decor')->assertJsonCount(1, 'home.members.1.decor');

        // déjà dans une maison : il faut la quitter d'abord ; et la maison est complète à six
        $this->as('Zoe')->postJson('/api/coloc', ['name' => 'Chez Zoe'])->assertOk();
        $this->as('Bob')->postJson('/api/coloc/invite', ['user' => $this->id('Zoe')])->assertOk();
        $this->as('Zoe')->postJson('/api/coloc/answer', ['id' => $id, 'ok' => true])->assertStatus(409);
        foreach (User::factory()->count(SharedHomeController::MAX - 3)->create() as $u) {
            DB::table('shared_home_members')->insert(['home_id' => $id, 'user_id' => $u->id, 'created_at' => now(), 'updated_at' => now()]);
        }
        $this->as('Bob')->postJson('/api/coloc/invite', ['user' => $this->id('Lea')])->assertStatus(409);

        // partir
        $this->as('Lea')->postJson('/api/coloc/leave', ['user' => $this->id('Bob')])->assertForbidden();
        $this->as('Bob')->postJson('/api/coloc/leave')->assertJson(['home' => null]);
        $this->as('Lea')->getJson('/api/coloc')->assertJson(['home' => ['mine' => true]]);
        $this->postJson('/api/coloc/leave', ['user' => $this->id('Zoe')])->assertOk();
        $this->postJson('/api/coloc/leave')->assertOk();
        $this->assertDatabaseMissing('shared_homes', ['id' => $id]);
    }

    public function test_cadeau_emballe(): void
    {
        $wrap = ['paper' => 3, 'ribbon' => 5];
        $this->as('Bob')->postJson('/api/mail', ['to' => 'Lea', 'text' => 'Surprise', 'wrap' => $wrap])->assertStatus(422)->assertJson(['message' => 'Mets quelque chose dans ton cadeau']);
        DB::table('mails')->insert(['user_id' => $this->id('Lea'), 'from_user_id' => $this->id('Bob'), 'from_pseudo' => 'Bob', 'text' => 'Surprise', 'gold' => 5, 'created_at' => now(), 'updated_at' => now(),
            'items' => json_encode([['kind' => 'potion', 'key' => 'potion', 'qty' => 2, 'label' => 'Potion']]), 'wrap' => json_encode($wrap)]);
        $id = (int) DB::table('mails')->value('id');
        $this->as('Lea')->getJson('/api/mail')->assertJson(['mails' => [['gold' => 0, 'items' => [], 'wrap' => ['paper' => 3, 'shut' => true, 'sound' => 'glouglou', 'guess' => null]]]]);
        $this->postJson("/api/mail/$id/guess", ['kind' => 'potion'])->assertJson(['right' => true, 'mails' => [['wrap' => ['guess' => 'potion', 'right' => true]]]]);
        $this->postJson("/api/mail/$id/guess", ['kind' => 'gold'])->assertStatus(409);
        $this->postJson("/api/mail/$id/claim")->assertJson(['gold' => 5, 'items' => [['key' => 'potion']], 'mails' => [['wrap' => ['shut' => false]]]]);
        $this->postJson('/api/mail/999/guess', ['kind' => 'gold'])->assertStatus(409);
    }

    public function test_bracelets_d_amitie(): void
    {
        $this->as('Bob')->postJson('/api/bracelets', ['to' => 'Personne', 'colors' => [1, 2, 3, 4]])->assertNotFound();
        $this->postJson('/api/bracelets', ['to' => 'Bob', 'colors' => [1, 2, 3, 4]])->assertStatus(422);
        $id = $this->postJson('/api/bracelets', ['to' => 'Lea', 'colors' => [1, 2, 3, 4]])->assertJson(['bracelets' => [['with' => 'Lea', 'done' => false, 'todo' => false]]])->json('bracelets.0.id');
        $this->postJson("/api/bracelets/$id/finish", ['colors' => [1, 1, 1, 1]])->assertNotFound();
        $this->as('Lea')->postJson('/api/bracelets', ['to' => 'Bob', 'colors' => [1, 2, 3, 4]])->assertStatus(409);
        $this->getJson('/api/bracelets')->assertJson(['bracelets' => [['with' => 'Bob', 'todo' => true]]]);
        $this->postJson("/api/bracelets/$id/finish", ['colors' => [5, 6, 7, 8]])->assertJson(['bracelets' => [['done' => true, 'colors' => [1, 2, 3, 4, 5, 6, 7, 8]]]]);
        foreach (User::factory()->count(KeepsakeController::BRACELETS)->create() as $u) {
            DB::table('bracelets')->insert(['from_id' => $this->id('Lea'), 'to_id' => $u->id, 'from_colors' => '[1,2,3,4]', 'created_at' => now(), 'updated_at' => now()]);
        }
        $this->postJson('/api/bracelets', ['to' => 'Zoe', 'colors' => [1, 2, 3, 4]])->assertStatus(409);
        $this->as('Bob')->postJson("/api/bracelets/$id/delete")->assertJson(['bracelets' => []]);
    }

    public function test_histoires_qui_font_peur(): void
    {
        $txt = str_repeat('Il faisait nuit. ', 4);
        $this->as('Max')->postJson('/api/histoires', ['title' => 'Le prout', 'text' => $txt])->assertForbidden();
        $id = $this->as('Bob')->postJson('/api/histoires', ['title' => 'La nuit', 'text' => $txt])->assertJson(['stories' => [['by' => 'Bob', 'mine' => true]]])->json('stories.0.id');
        for ($i = 1; $i < KeepsakeController::STORIES; $i++) {
            $this->postJson('/api/histoires', ['title' => "Nuit $i", 'text' => $txt])->assertOk();
        }
        $this->postJson('/api/histoires', ['title' => 'De trop', 'text' => $txt])->assertStatus(409);
        $this->as('Lea')->postJson("/api/histoires/$id/delete")->assertNotFound();
        $this->getJson('/api/histoires')->assertJsonCount(KeepsakeController::STORIES, 'stories');
        $this->as('Gaspard')->postJson("/api/histoires/$id/delete")->assertOk(); // le premier inscrit est admin
        $mine = $this->as('Bob')->getJson('/api/histoires')->assertJsonCount(KeepsakeController::STORIES - 1, 'stories')->json('stories.0.id');
        $this->postJson("/api/histoires/$mine/delete")->assertJsonCount(KeepsakeController::STORIES - 2, 'stories');
    }

    public function test_photo_de_classe(): void
    {
        $this->travelTo('2026-12-10 12:00:00');
        $this->as('Bob')->getJson('/api/classe')->assertJson(['now' => 202612, 'in' => false, 'people' => [], 'seasons' => []]);
        $this->postJson('/api/classe', ['look' => ['o' => 'base', 'lk' => '<b>']])->assertStatus(422);
        $this->postJson('/api/classe', ['look' => ['o' => 'base', 'ar' => 'fer', 'ss' => 1]])->assertJson(['in' => true, 'people' => [['pseudo' => 'Bob', 'mine' => true, 'look' => ['o' => 'base']]]]);
        $this->as('Lea')->postJson('/api/classe', ['look' => ['o' => 'pirate']])->assertJsonCount(2, 'people');
        $this->postJson('/api/classe/leave')->assertJsonCount(1, 'people');
        $this->travelTo('2027-01-02 12:00:00');
        $this->getJson('/api/classe')->assertJson(['now' => 202701, 'people' => [], 'seasons' => [202612]]);
        $this->getJson('/api/classe?season=202612')->assertJson(['season' => 202612, 'people' => [['pseudo' => 'Bob', 'mine' => false]]]);
    }

    public function test_montagnes_russes(): void
    {
        $parts = ['monte', 'monte', 'descend', 'boucle', 'gauche', 'vrille'];
        $this->as('Max')->postJson('/api/creations', ['kind' => 'rails', 'name' => 'Grand prout', 'parts' => $parts, 'color' => 3])->assertForbidden();
        $this->as('Bob')->postJson('/api/creations', ['kind' => 'rails', 'name' => 'Le grand huit', 'parts' => ['zigzag'], 'color' => 3])->assertStatus(422);
        $id = $this->postJson('/api/creations', ['kind' => 'rails', 'name' => 'Le grand huit', 'parts' => $parts, 'color' => 3])->assertCreated()->assertJson(['creation' => ['data' => ['parts' => $parts, 'color' => 3]]])->json('creation.id');
        $this->as('Lea')->getJson('/api/creations?kind=rails')->assertJsonCount(1, 'list');
        $this->postJson("/api/creations/$id/start")->assertOk();
        $this->travel(1)->minutes();
        $this->postJson("/api/creations/$id/finish", ['ms' => 30000])->assertJson(['creation' => ['done' => true, 'plays' => 1]]);
        $this->postJson("/api/creations/$id/rate", ['stars' => 5])->assertJson(['creation' => ['stars' => 5]]);
    }
}
