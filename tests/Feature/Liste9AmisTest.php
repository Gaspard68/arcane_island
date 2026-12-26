<?php

namespace Tests\Feature;

use App\Http\Controllers\GroupGiftController;
use App\Http\Controllers\TreasureMapController;
use App\Models\User;
use App\Support\GameEvents;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Liste 9 : cadeaux à plusieurs, cartes au trésor pour un ami, verres et maquettes par la poste. */
class Liste9AmisTest extends TestCase
{
    use RefreshDatabase;

    private array $t = [];

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['Gaspard', 'Bob', 'Lea', 'Zoe', 'Max'] as $p) {
            $this->t[$p] = $this->postJson('/api/register', ['pseudo' => $p, 'password' => 'secret1'])->json('token');
            $this->app['auth']->forgetGuards();
            $this->rich($p, ['gold' => 1000]);
        }
        DB::table('banned_words')->insert(['word' => 'prout', 'seconds' => 60, 'active' => true, 'created_by' => 'Test', 'created_at' => now(), 'updated_at' => now()]);
        foreach ([['Bob', 'Lea'], ['Zoe', 'Bob'], ['Bob', 'Max']] as [$a, $b]) {
            DB::table('friendships')->insert(['user_id' => $this->id($a), 'friend_id' => $this->id($b), 'status' => 'accepted', 'created_at' => now(), 'updated_at' => now()]);
        }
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

    private function ban(string $pseudo): void
    {
        $this->as('Gaspard')->postJson("/api/admin/user/$pseudo/perms", ['key' => 'donner', 'allowed' => false])->assertOk();
    }

    private function open(string $to = 'Lea', string $occasion = 'Bon anniversaire'): int
    {
        return (int) $this->as('Bob')->postJson('/api/cagnottes', ['to' => $to, 'occasion' => $occasion])->assertCreated()->json('open.0.id');
    }

    /* ------------------------------------------------------------ cadeau à plusieurs */

    public function test_cadeau_a_plusieurs(): void
    {
        $this->as('Bob')->postJson('/api/cagnottes', ['to' => 'Gaspard', 'occasion' => 'x'])->assertStatus(422); // pas un ami
        $this->as('Bob')->postJson('/api/cagnottes', ['to' => 'Personne', 'occasion' => 'x'])->assertStatus(422);
        $this->as('Max')->postJson('/api/cagnottes', ['to' => 'Bob', 'occasion' => 'gros prout'])->assertForbidden(); // mot interdit : comme dans une lettre
        $id = $this->open();
        $this->as('Bob')->postJson("/api/cagnottes/$id/envoyer")->assertStatus(422); // encore vide
        $this->as('Bob')->postJson("/api/cagnottes/$id/part", ['gold' => 100, 'word' => 'Bravo'])->assertOk()->assertJsonPath('open.0.gold', 100)->assertJsonPath('open.0.in', true)->assertJsonPath('led', 1);
        $this->assertEquals(900, $this->saved('Bob')['gold']);
        $this->as('Bob')->postJson("/api/cagnottes/$id/part", ['gold' => 100, 'word' => 'Encore'])->assertStatus(409);
        $this->as('Zoe')->postJson("/api/cagnottes/$id/part", ['gold' => 5000, 'word' => 'Trop'])->assertStatus(409); // pas assez d'argent
        $this->as('Zoe')->getJson('/api/cagnottes')->assertJsonPath('open.0.mine', false)->assertJsonPath('open.0.in', false);
        $this->as('Zoe')->postJson("/api/cagnottes/$id/part", ['gold' => 50, 'word' => 'Bisous'])->assertOk()->assertJsonPath('open.0.gold', 150);
        // la surprise : Lea ne voit rien, ne peut pas participer ; Gaspard n'est pas un ami de Bob
        $this->as('Lea')->getJson('/api/cagnottes')->assertJsonCount(0, 'open')->assertJsonCount(0, 'received');
        foreach (['Lea', 'Gaspard'] as $p) {
            $this->as($p)->postJson("/api/cagnottes/$id/part", ['gold' => 1, 'word' => 'x'])->assertNotFound();
        }
        $this->as('Zoe')->postJson("/api/cagnottes/$id/envoyer")->assertNotFound(); // seulement celui qui l'a ouverte
        $this->as('Bob')->postJson("/api/cagnottes/$id/envoyer")->assertOk()->assertJsonCount(0, 'open');
        $this->as('Bob')->postJson("/api/cagnottes/$id/envoyer")->assertNotFound(); // jamais deux fois
        $this->as('Lea')->getJson('/api/cagnottes')->assertJsonPath('received.0.gold', 150)->assertJsonPath('received.0.parts.1.word', 'Bisous');
        $this->assertSame([150], DB::table('mails')->where('user_id', $this->id('Lea'))->pluck('gold')->map(fn ($g) => (int) $g)->all());
    }

    public function test_cagnotte_annulee_ou_trop_vieille(): void
    {
        $id = $this->open();
        $this->as('Zoe')->postJson("/api/cagnottes/$id/part", ['gold' => 70, 'word' => 'Coucou'])->assertOk();
        $this->as('Bob')->postJson("/api/cagnottes/$id/annuler")->assertOk()->assertJsonCount(0, 'open');
        $this->assertSame(70, (int) DB::table('mails')->where('user_id', $this->id('Zoe'))->value('gold'));
        foreach (['Lea', 'Max', 'Zoe'] as $to) {
            $this->as('Bob')->postJson('/api/cagnottes', ['to' => $to, 'occasion' => 'Fête'])->assertCreated();
        }
        $this->as('Bob')->postJson('/api/cagnottes', ['to' => 'Lea', 'occasion' => 'Fête'])->assertStatus(422); // trois au maximum
        $lea = DB::table('group_gifts')->where('to_id', $this->id('Lea'))->value('id');
        $this->as('Bob')->postJson("/api/cagnottes/$lea/part", ['gold' => 30, 'word' => 'Pour toi'])->assertOk();
        // cagnotte pleine
        DB::table('group_gift_parts')->insert(array_map(fn ($i) => ['gift_id' => $lea, 'user_id' => null, 'pseudo' => "P$i", 'gold' => 1, 'word' => 'x'], range(2, GroupGiftController::MAX_PARTS)));
        $this->as('Zoe')->postJson("/api/cagnottes/$lea/part", ['gold' => 30, 'word' => 'Moi aussi'])->assertStatus(422);
        $this->travel(8)->days();
        GameEvents::friendGifts();
        $this->assertSame(49, (int) DB::table('mails')->where('user_id', $this->id('Lea'))->value('gold'));
        $this->assertSame(1, DB::table('group_gifts')->count()); // les deux vides ont disparu
    }

    public function test_cagnotte_pour_un_compte_dans_la_corbeille_est_remboursee(): void
    {
        foreach ([fn (int $id) => $this->as('Bob')->postJson("/api/cagnottes/$id/envoyer")->assertOk(), function () {
            $this->travel(8)->days();
            GameEvents::friendGifts();
        }] as $i => $envoi) {
            DB::table('users')->where('pseudo', 'Lea')->update(['trashed_at' => null]);
            $id = $this->open();
            $this->as('Zoe')->postJson("/api/cagnottes/$id/part", ['gold' => 60, 'word' => 'Coucou'])->assertOk();
            DB::table('users')->where('pseudo', 'Lea')->update(['trashed_at' => now()]);
            $envoi($id);
            $this->assertSame($i + 1, DB::table('mails')->where('user_id', $this->id('Zoe'))->where('gold', 60)->count());
            $this->assertSame([0, 0], [DB::table('mails')->where('user_id', $this->id('Lea'))->count(), DB::table('group_gifts')->count()]);
        }
    }

    public function test_un_joueur_interdit_de_donner_ne_participe_pas(): void
    {
        $id = $this->open();
        $this->ban('Zoe');
        $this->as('Zoe')->postJson("/api/cagnottes/$id/part", ['gold' => 5, 'word' => 'Coucou'])->assertForbidden();
        $this->as('Zoe')->postJson('/api/tresors-amis', $this->map(['to' => 'Bob', 'gold' => 5]))->assertForbidden();
    }

    /* ------------------------------------------------------------ carte au trésor */

    private function map(array $more = []): array
    {
        return $more + ['to' => 'Lea', 'world' => 'origine', 'x' => 30, 'z' => -12, 'note' => 'Près du grand arbre', 'gold' => 200,
            'map' => ['cote' => array_fill(0, 48, 60), 'reperes' => [[1, 10, 12]], 'chemin' => [[0, 0], [30, -12]]]];
    }

    public function test_carte_au_tresor_pour_un_ami(): void
    {
        $this->as('Bob')->postJson('/api/tresors-amis', $this->map(['gold' => 0]))->assertStatus(422); // coffre vide
        $this->as('Bob')->postJson('/api/tresors-amis', $this->map(['to' => 'Bob']))->assertStatus(422);
        $this->as('Max')->postJson('/api/tresors-amis', $this->map(['note' => 'prout']))->assertForbidden();
        $this->as('Bob')->postJson('/api/tresors-amis', $this->map(['map' => ['cote' => [1], 'reperes' => [], 'chemin' => []]]))->assertStatus(422);
        $this->as('Bob')->postJson('/api/tresors-amis', $this->map(['items' => [['kind' => 'ore', 'key' => 'fer', 'qty' => 3, 'label' => 'Fer']]]))->assertCreated()->assertJsonPath('sent.0.to', 'Lea')->assertJsonPath('sent.0.found', false);
        $this->assertEquals([800, 997], [$this->saved('Bob')['gold'], $this->saved('Bob')['ores']['fer']]);
        $r = $this->as('Lea')->getJson('/api/tresors-amis')->assertJsonPath('received.0.note', 'Près du grand arbre')->json('received.0');
        $this->assertSame([], array_intersect(['x', 'z', 'gold', 'items'], array_keys($r))); // ni l'endroit exact, ni le contenu
        $dig = fn (float $x, float $z, string $w = 'origine') => $this->as('Lea')->postJson("/api/tresors-amis/{$r['id']}/creuser", ['world' => $w, 'x' => $x, 'z' => $z])->assertOk();
        $dig(30, -12, 'enfer')->assertJson(['found' => false, 'world' => false]);
        foreach ([[100, 100, 0], [30, 20, 1], [30, 0, 2], [30, -5, 3]] as [$x, $z, $heat]) {
            $dig($x, $z)->assertJson(['found' => false, 'heat' => $heat]);
        }
        $this->as('Zoe')->postJson("/api/tresors-amis/{$r['id']}/creuser", ['world' => 'origine', 'x' => 30, 'z' => -12])->assertNotFound(); // la carte d'une autre
        $dig(31, -12.5)->assertJson(['found' => true, 'gold' => 200])->assertJsonPath('received.0.found', true);
        $this->as('Lea')->postJson("/api/tresors-amis/{$r['id']}/creuser", ['world' => 'origine', 'x' => 30, 'z' => -12])->assertNotFound(); // jamais deux fois
        $mail = DB::table('mails')->where('user_id', $this->id('Lea'))->get();
        $this->assertCount(1, $mail);
        $this->assertSame([200, 'fer'], [(int) $mail[0]->gold, json_decode($mail[0]->items, true)[0]['key']]);
    }

    public function test_tresors_jamais_trouves(): void
    {
        foreach (range(1, TreasureMapController::WAITING) as $i) {
            $this->as('Bob')->postJson('/api/tresors-amis', $this->map(['gold' => $i]))->assertCreated();
        }
        $this->as('Bob')->postJson('/api/tresors-amis', $this->map())->assertStatus(422);
        DB::table('treasure_maps')->where('gold', 1)->update(['from_id' => null]); // l'expéditeur n'a plus de compte
        DB::table('treasure_maps')->where('gold', 2)->update(['found_at' => now()]);
        $this->travel(40)->days();
        GameEvents::friendGifts();
        $this->assertSame(0, DB::table('treasure_maps')->count());
        $this->assertSame(1, (int) DB::table('mails')->where('user_id', $this->id('Lea'))->value('gold'));
        $this->assertSame(12, (int) DB::table('mails')->where('user_id', $this->id('Bob'))->sum('gold'));
    }

    public function test_l_ami_supprime_son_compte(): void
    {
        $id = $this->open();
        $this->as('Zoe')->postJson("/api/cagnottes/$id/part", ['gold' => 70, 'word' => 'Coucou'])->assertOk();
        $this->as('Bob')->postJson('/api/tresors-amis', $this->map())->assertCreated();
        DB::table('treasure_maps')->insert(['from_id' => null, 'from_pseudo' => 'Parti', 'to_id' => $this->id('Lea'), 'world' => 'origine', 'x' => 0, 'z' => 0, 'map' => '{}', 'note' => '', 'gold' => 9]);
        DB::transaction(function () {
            GroupGiftController::removeUser($this->id('Lea'));
            TreasureMapController::removeUser($this->id('Lea'));
        });
        $this->assertSame([70, 200], [(int) DB::table('mails')->where('user_id', $this->id('Zoe'))->value('gold'), (int) DB::table('mails')->where('user_id', $this->id('Bob'))->value('gold')]);
        $this->assertSame([0, 0, 2], [DB::table('group_gifts')->count(), DB::table('treasure_maps')->count(), DB::table('mails')->count()]);
    }

    /* ------------------------------------------------------------ verres et maquettes */

    public function test_verres_et_maquettes_par_la_poste(): void
    {
        $m = 'm'.str_repeat('a', 35);
        $this->rich('Bob', ['k2' => ['art241' => ['v' => ['vase_bleu_2' => 2], 'm' => [$m => 1]]]]);
        $send = fn (string $kind, string $key, int $qty = 1) => $this->as('Bob')->postJson('/api/mail', ['to' => 'Lea', 'text' => 'Pour toi', 'items' => [['kind' => $kind, 'key' => $key, 'qty' => $qty, 'label' => 'Objet']]]);
        $send('verre', 'vase_bleu_2')->assertCreated();
        $send('maquette', $m)->assertCreated();
        $send('maquette', $m)->assertStatus(409);
        $send('verre', 'vase_bleu_2', 2)->assertStatus(409);
        $this->assertSame(['v' => ['vase_bleu_2' => 1], 'm' => []], $this->saved('Bob')['k2']['art241']);
    }
}
