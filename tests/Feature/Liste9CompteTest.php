<?php

namespace Tests\Feature;

use App\Http\Controllers\DeviceLinkController;
use App\Http\Controllers\HardSpotController;
use App\Models\User;
use App\Support\AccountTrash;
use App\Support\GameEvents;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Liste 9 : corbeille des comptes, ordinateur ouvert avec le téléphone, copie de ma partie, endroits difficiles. */
class Liste9CompteTest extends TestCase
{
    use RefreshDatabase;

    private const PC = 'Mozilla/5.0 (Windows NT 10.0) Chrome/140';

    private array $t = [];

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['Gaspard', 'Bob', 'Lea', 'Roi'] as $p) {
            $this->t[$p] = $this->guest()->postJson('/api/register', ['pseudo' => $p, 'password' => 'secret1'])->json('token');
            $this->rich($p, ['gold' => 1000]);
        }
        User::where('pseudo', 'Roi')->update(['is_king' => true]);
    }

    private function guest(): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders();
    }

    private function as(string $pseudo): static
    {
        return $this->guest()->withToken($this->t[$pseudo]);
    }

    private function id(string $pseudo): int
    {
        return (int) User::where('pseudo', $pseudo)->value('id');
    }

    /* ------------------------------------------------------------ corbeille */

    public function test_un_joueur_supprime_son_compte_puis_change_d_avis(): void
    {
        $login = fn (string $p = 'secret1', string $url = '/api/login') => $this->guest()->postJson($url, ['pseudo' => 'Bob', 'password' => $p]);
        $this->as('Bob')->deleteJson('/api/account', ['password' => 'secret1'])->assertOk()->assertJsonPath('days', 7);
        $this->as('Bob')->getJson('/api/me')->assertStatus(401);
        $login('faux12')->assertStatus(422)->assertJsonPath('known', true); // rien n'est dit à quelqu'un d'autre
        $login()->assertStatus(403)->assertJsonPath('trash', true);
        $this->guest()->postJson('/api/register', ['pseudo' => 'bob', 'password' => 'secret1'])->assertStatus(422); // le pseudo l'attend
        $this->as('Lea')->postJson('/api/mail', ['to' => 'Bob', 'text' => 'Reviens !'])->assertNotFound(); // rien ne se perd dans un compte supprimé
        $this->assertNotContains('Bob', collect($this->guest()->getJson('/api/leaderboard')->json())->flatten()->all());
        $login('faux12', '/api/compte/reprendre')->assertStatus(422);
        $token = $login('secret1', '/api/compte/reprendre')->assertOk()->json('token');
        $this->guest()->withToken($token)->getJson('/api/me')->assertOk()->assertJsonPath('save.gold', 1000);
        $login()->assertOk();
    }

    public function test_un_roi_voit_un_compte_supprime_et_le_remet(): void
    {
        $this->as('Gaspard')->postJson('/api/admin/user/Bob/delete-reason', ['reason' => 'Triche'])->assertOk();
        $this->as('Roi')->postJson('/api/admin/user/Bob/delete')->assertOk()->assertJsonPath('days', 7);
        $this->as('Roi')->postJson('/api/admin/user/Bob/delete')->assertStatus(422); // déjà dans la corbeille
        $this->as('Roi')->getJson('/api/admin/user/Bob')->assertOk()->assertJsonPath('user.trashed.by', 'Roi')->assertJsonPath('user.trashed.reason', 'Triche')->assertJsonPath('user.save.gold', 1000);
        $this->assertTrue(collect($this->as('Roi')->getJson('/api/admin/users')->json('users'))->firstWhere('pseudo', 'Bob')['trashed']);
        $this->as('Roi')->getJson('/api/admin/corbeille')->assertOk()->assertJsonPath('accounts.0.pseudo', 'Bob')->assertJsonPath('accounts.0.level', 20);
        $this->as('Roi')->postJson('/api/admin/user/Bob/login')->assertStatus(422); // personne n'entre dans un compte supprimé
        // supprimé par un roi : le joueur ne peut pas le reprendre lui-même
        $this->guest()->postJson('/api/compte/reprendre', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertStatus(403)->assertJsonPath('message', 'Compte supprimé. Raison : Triche');
        $this->guest()->getJson('/api/compte-supprime/Bob')->assertJsonPath('deleted', true);
        $this->as('Lea')->getJson('/api/admin/corbeille')->assertForbidden();
        $this->as('Lea')->postJson('/api/admin/corbeille/Bob/remettre')->assertForbidden();
        $this->as('Roi')->postJson('/api/admin/corbeille/Bob/remettre')->assertOk();
        $this->as('Roi')->postJson('/api/admin/corbeille/Bob/remettre')->assertStatus(422);
        $this->guest()->postJson('/api/login', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertOk();
        $this->as('Roi')->getJson('/api/admin/user/Bob')->assertJsonPath('user.trashed', null);
        // le compte d'un roi : seul Gaspard le remet
        User::where('pseudo', 'Lea')->update(['is_king' => true]);
        $this->as('Gaspard')->postJson('/api/admin/user/Lea/delete')->assertOk();
        $this->as('Roi')->postJson('/api/admin/corbeille/Lea/remettre')->assertForbidden();
        $this->as('Gaspard')->postJson('/api/admin/corbeille/Lea/remettre')->assertOk();
    }

    public function test_apres_sept_jours_le_compte_disparait_vraiment(): void
    {
        $this->as('Bob')->deleteJson('/api/account', ['password' => 'secret1'])->assertOk();
        $this->travel(6)->days();
        AccountTrash::purge();
        $this->assertDatabaseHas('users', ['pseudo' => 'Bob']);
        $this->travel(2)->days();
        AccountTrash::purge();
        $this->assertDatabaseMissing('users', ['pseudo' => 'Bob']);
        $this->guest()->postJson('/api/compte/reprendre', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertStatus(422);
    }

    /* ------------------------------------------------------------ passer du téléphone à l'ordinateur */

    private function square(): array
    {
        return $this->guest()->withHeader('User-Agent', self::PC)->postJson('/api/lien')->assertCreated()->json();
    }

    public function test_ouvrir_l_ordinateur_avec_le_telephone(): void
    {
        $l = $this->square();
        $poll = fn (string $secret) => $this->guest()->postJson("/api/lien/{$l['code']}/etat", ['secret' => $secret])->assertOk();
        $poll($l['secret'])->assertExactJson(['state' => 'attente']);
        $poll('autre')->assertJsonPath('state', 'fini');
        $r = $this->as('Bob')->getJson('/api/lien/'.strtolower($l['code']))->assertOk()->assertJsonPath('device', 'Windows · Chrome')->assertJsonPath('near', true)->json();
        $this->assertCount(3, $r['choices']);
        $this->assertContains($l['num'], $r['choices']);
        $this->assertArrayNotHasKey('num', $r); // le téléphone ne dit pas lequel est le bon
        $this->as('Bob')->postJson("/api/lien/{$l['code']}", ['num' => $l['num']])->assertOk();
        $this->as('Lea')->postJson("/api/lien/{$l['code']}", ['num' => $l['num']])->assertNotFound(); // déjà pris
        $poll('autre')->assertJsonPath('state', 'fini'); // quelqu'un qui a vu le carré n'a pas le secret
        $token = $poll($l['secret'])->assertJsonPath('state', 'ok')->assertJsonPath('pseudo', 'Bob')->json('token');
        $this->guest()->withToken($token)->getJson('/api/me')->assertOk();
        $poll($l['secret'])->assertJsonPath('state', 'fini'); // une seule fois
    }

    public function test_un_carre_ne_se_laisse_pas_pieger(): void
    {
        $l = $this->square();
        $this->as('Bob')->postJson("/api/lien/{$l['code']}", ['num' => 1])->assertStatus(422);
        $this->as('Bob')->postJson("/api/lien/{$l['code']}", ['num' => $l['num']])->assertNotFound(); // une erreur : tout est annulé
        // trop tard
        $l = $this->square();
        $this->travel(DeviceLinkController::SECONDS + 1)->seconds();
        $this->as('Bob')->getJson("/api/lien/{$l['code']}")->assertNotFound();
        // un roi qui joue sur le compte d'un joueur ne peut pas l'ouvrir ailleurs
        $l = $this->square();
        $visit = $this->as('Roi')->postJson('/api/admin/user/Bob/login')->json('token');
        $this->guest()->withToken($visit)->getJson("/api/lien/{$l['code']}")->assertForbidden();
        // banni entre-temps
        $this->as('Bob')->postJson("/api/lien/{$l['code']}", ['num' => $l['num']])->assertOk();
        User::where('pseudo', 'Bob')->update(['banned_until' => now()->addDay()]);
        $this->guest()->postJson("/api/lien/{$l['code']}/etat", ['secret' => $l['secret']])->assertJsonPath('state', 'fini')->assertJsonMissingPath('token');
    }

    /* ------------------------------------------------------------ copie de ma partie */

    public function test_copie_de_ma_partie_verifiee_puis_remise_par_un_roi(): void
    {
        $copy = $this->as('Bob')->getJson('/api/account/copie')->assertOk()->assertJsonPath('pseudo', 'Bob')->json();
        $this->travel(5)->minutes();
        $this->as('Bob')->postJson('/api/mail', ['to' => 'Lea', 'text' => 'Pour toi', 'gold' => 400, 'items' => [['kind' => 'ore', 'key' => 'fer', 'qty' => 2, 'label' => 'Fer']]])->assertCreated();
        $send = fn (string $who, string $url, array $c) => $this->as($who)->postJson("/api/admin/copie/$url", ['copie' => json_encode($c)]);
        $send('Bob', 'verifier', $copy)->assertForbidden();
        $send('Bob', 'remettre', $copy)->assertForbidden();
        // le roi voit ce qui a été donné depuis
        $send('Roi', 'verifier', $copy)->assertOk()->assertJsonPath('pseudo', 'Bob')->assertJsonPath('copy.gold', 1000)->assertJsonPath('now.gold', 600)->assertJsonPath('payments', 1)
            ->assertJsonPath('mails', 1)->assertJsonPath('mail_gold', 400)->assertJsonPath('mail_items', 1)->assertJsonPath('reset', false)->assertJsonPath('allowed', true);
        $send('Roi', 'remettre', $copy)->assertOk()->assertJsonPath('pseudo', 'Bob');
        $this->assertEquals(1000, $this->saved('Bob')['gold']);
        $this->assertSame('avant retour', DB::table('save_snapshots')->where('user_id', $this->id('Bob'))->value('note')); // on peut revenir en arrière
        // remise à zéro par un admin après la copie : le roi est prévenu
        DB::table('game_saves')->where('user_id', $this->id('Bob'))->update(['data' => json_encode(['_reset' => 5])]);
        $send('Roi', 'verifier', $copy)->assertJsonPath('reset', true);
    }

    public function test_une_copie_modifiee_ou_volee_ne_sert_a_rien(): void
    {
        $copy = $this->as('Bob')->getJson('/api/account/copie')->json();
        $check = fn (array $c) => $this->as('Roi')->postJson('/api/admin/copie/verifier', ['copie' => json_encode($c)]);
        $check(['partie' => str_replace('1000', '9999999', $copy['partie'])] + $copy)->assertStatus(422);
        foreach (['compte' => $this->id('Lea'), 'date' => $copy['date'] + 60, 'led' => 99] as $k => $v) {
            $check([$k => $v] + $copy)->assertStatus(422);
        }
        $check(['bonjour' => 1])->assertStatus(422);
        // un roi ne se sert pas d'une copie pour lui-même, ni pour Gaspard
        foreach (['Roi', 'Gaspard'] as $p) {
            $c = $this->as($p)->getJson('/api/account/copie')->json();
            $check($c)->assertOk()->assertJsonPath('allowed', false);
            $this->as('Roi')->postJson('/api/admin/copie/remettre', ['copie' => json_encode($c)])->assertForbidden();
        }
        $visit = $this->as('Roi')->postJson('/api/admin/user/Bob/login')->json('token');
        $this->guest()->withToken($visit)->getJson('/api/account/copie')->assertForbidden();
        DB::table('users')->where('pseudo', 'Bob')->delete();
        $check($copy)->assertNotFound();
        DB::table('game_saves')->delete();
        $this->as('Lea')->getJson('/api/account/copie')->assertNotFound();
    }

    /* ------------------------------------------------------------ endroits difficiles */

    public function test_carte_des_endroits_difficiles_sans_savoir_qui(): void
    {
        $dead = fn (float $x, float $z) => ['w' => 'plaines', 'k' => 'mort', 'x' => $x, 'z' => $z, 'by' => 'sanglier'];
        $this->as('Bob')->postJson('/api/endroits', ['l' => [$dead(10, 11), $dead(11, 13), ['w' => 'foret', 'k' => 'bloque', 'x' => -5, 'z' => 2]]])->assertOk();
        $this->as('Lea')->postJson('/api/endroits', ['l' => [$dead(12, 12)]])->assertOk();
        $this->as('Lea')->postJson('/api/endroits', ['l' => [['w' => 'plaines', 'k' => 'autre', 'x' => 1, 'z' => 1]]])->assertStatus(422);
        $this->as('Lea')->getJson('/api/admin/endroits')->assertForbidden();
        $this->as('Roi')->getJson('/api/admin/endroits')->assertOk()->assertJsonPath('worlds.0.world', 'plaines')->assertJsonPath('worlds.0.deaths', 3)->assertJsonPath('worlds.0.by.sanglier', 3)
            ->assertJsonPath('worlds.0.spots.0', ['k' => 'mort', 'x' => 12, 'z' => 12, 'n' => 3])->assertJsonPath('worlds.1.stuck', 1);
        $this->assertNotContains('user_id', DB::getSchemaBuilder()->getColumnListing('hard_spots'));
        // un seul joueur ne peut pas fausser la carte
        foreach (range(1, 5) as $i) {
            $this->as('Bob')->postJson('/api/endroits', ['l' => array_fill(0, 10, $dead(0, 0))])->assertOk();
        }
        $this->assertSame(1 + HardSpotController::PER_HOUR, (int) DB::table('hard_spots')->sum('n'));
        $this->travel(10)->days();
        $this->as('Roi')->getJson('/api/admin/endroits')->assertJsonCount(0, 'worlds');
        $this->as('Roi')->getJson('/api/admin/endroits?semaines=4')->assertJsonCount(2, 'worlds');
        $this->travel(70)->days();
        GameEvents::cleanup();
        $this->assertSame(0, DB::table('hard_spots')->count());
    }
}
