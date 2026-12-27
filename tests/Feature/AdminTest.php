<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\GameEvents;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AdminTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        $this->app['auth']->forgetGuards();

        return $token;
    }

    private function as(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($token);
    }

    public function test_gaspard_est_admin_mais_pas_gaspard_en_minuscules(): void
    {
        $g = $this->player('Gaspard');
        $this->as($g)->getJson('/api/me')->assertJsonPath('admin', true);
        $this->postJson('/api/register', ['pseudo' => 'gaspard', 'password' => 'secret1'])->assertStatus(422); // plus personne ne peut prendre ce pseudo
        if (DB::getDriverName() === 'mysql') { // comme sur le vrai site : la base refuse d'elle-même un deuxième « gaspard »
            $this->expectException(UniqueConstraintViolationException::class);
        }
        $faux = User::create(['pseudo' => 'gaspard', 'name' => 'gaspard', 'password' => 'secret1'])->createToken('jeu')->plainTextToken; // un compte d'avant
        $this->as($faux)->getJson('/api/me')->assertJsonPath('admin', false);
        $this->as($faux)->getJson('/api/admin/user/Gaspard')->assertStatus(403);
    }

    public function test_voir_un_compte_sans_son_mot_de_passe(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($bob)->putJson('/api/save', ['save' => ['level' => 12, 'gold' => 500, 'weapons' => ['epee', 'arc']], 'saved_at' => 10])->assertOk();
        $this->as($bob)->getJson('/api/admin/user/Gaspard')->assertStatus(403); // pas admin
        $r = $this->as($g)->getJson('/api/admin/user/bob')->assertOk()
            ->assertJsonPath('user.pseudo', 'Bob')->assertJsonPath('user.save.level', 12)->assertJsonPath('user.save.weapons', 2)->assertJsonPath('user.save.data.level', 12)->assertJsonPath('user.admin', false);
        $this->assertStringNotContainsString('secret1', $r->getContent());
        $this->assertArrayNotHasKey('password', $r->json('user'));
        $this->as($g)->getJson('/api/admin/user/Personne')->assertStatus(404);
    }

    public function test_nommer_un_admin(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($g)->postJson('/api/admin/user/Bob/admin', ['admin' => true])->assertOk()->assertJsonPath('admin', true);
        $this->as($bob)->getJson('/api/admin/user/Gaspard')->assertOk();
        $this->as($bob)->postJson('/api/admin/user/Gaspard/admin', ['admin' => false])->assertStatus(403); // seul Gaspard retire des droits
        $this->as($g)->postJson('/api/admin/user/Bob/admin', ['admin' => false])->assertOk()->assertJsonPath('admin', false);
        $this->as($bob)->getJson('/api/admin/user/Gaspard')->assertStatus(403);
    }

    public function test_bannir_puis_debannir(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($g)->postJson('/api/admin/user/Gaspard/ban', ['minutes' => 60])->assertStatus(422); // pas soi-même
        $this->as($g)->postJson('/api/admin/user/Bob/ban', ['minutes' => 120, 'reason' => 'triche'])->assertOk();
        $this->as($bob)->getJson('/api/me')->assertStatus(401); // déconnecté tout de suite
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertStatus(403)->assertJsonPath('banned', true);
        $this->as($g)->getJson('/api/admin/user/Bob')->assertJsonPath('user.banned', true)->assertJsonPath('user.ban_reason', 'triche')->assertJsonPath('user.banned_by', 'Gaspard');
        // la durée passe : il peut revenir
        $this->travel(3)->hours();
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertOk();
        // ban définitif puis débannir
        $this->as($g)->postJson('/api/admin/user/Bob/ban', [])->assertOk();
        $this->as($g)->getJson('/api/admin/user/Bob')->assertJsonPath('user.banned_until', 'definitif');
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Bob/unban')->assertOk()->assertJsonPath('was_banned', true);
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertOk();
        $this->assertNull(DB::table('users')->where('pseudo', 'Bob')->value('banned_until'));
    }

    public function test_on_ne_bannit_pas_un_admin(): void
    {
        $g = $this->player('Gaspard');
        $this->player('Alice');
        $this->as($g)->postJson('/api/admin/user/Alice/admin', ['admin' => true])->assertOk();
        $this->as($g)->postJson('/api/admin/user/Alice/ban', ['minutes' => 10])->assertStatus(422);
    }

    public function test_deconnecter_un_joueur(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($bob)->postJson('/api/admin/user/Gaspard/kick')->assertStatus(403); // pas admin
        $this->as($g)->postJson('/api/admin/user/Gaspard/kick')->assertStatus(422); // pas soi-même
        $this->as($g)->postJson('/api/admin/user/Bob/kick', ['reason' => 'AFK'])->assertOk()->assertJsonPath('devices', 1);
        $this->as($bob)->getJson('/api/me')->assertStatus(401);
        // pas banni : il peut se reconnecter tout de suite
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertOk();
    }

    public function test_ban_definitif_seul_un_admin_peut_le_lever(): void
    {
        $g = $this->player('Gaspard');
        $this->player('Bob');
        $this->as($g)->postJson('/api/admin/user/Bob/ban', ['reason' => 'triche'])->assertOk();
        $this->travel(5)->years();
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Bob/unban')->assertOk();
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertOk();
    }

    public function test_une_connexion_restee_ouverte_est_refusee_si_banni(): void
    {
        $this->player('Gaspard');
        $bob = $this->player('Bob');
        // ban posé directement en base (sans passer par la commande qui coupe les connexions)
        DB::table('users')->where('pseudo', 'Bob')->update(['banned_until' => now()->addDay()]);
        $this->as($bob)->putJson('/api/save', ['save' => ['level' => 3], 'saved_at' => 5])->assertStatus(403)->assertJsonPath('banned', true);
        $this->as($bob)->getJson('/api/me')->assertStatus(401); // et sa connexion est coupée
    }

    public function test_seul_gaspard_retire_les_droits_admin(): void
    {
        $g = $this->player('Gaspard');
        $alice = $this->player('Alice');
        $this->player('Bob');
        $this->as($g)->postJson('/api/admin/user/Alice/admin', ['admin' => true])->assertOk();
        $this->as($g)->postJson('/api/admin/user/Bob/admin', ['admin' => true])->assertOk();
        // Alice est admin, mais ne peut pas retirer les droits de Bob
        $this->as($alice)->postJson('/api/admin/user/Bob/admin', ['admin' => false])->assertStatus(403)->assertJsonPath('message', 'Seul Gaspard (ou un roi) peut retirer les droits admin.');
        // Gaspard le peut
        $this->as($g)->postJson('/api/admin/user/Bob/admin', ['admin' => false])->assertOk()->assertJsonPath('admin', false);
        $this->as($g)->postJson('/api/admin/user/Gaspard/admin', ['admin' => false])->assertStatus(422); // pas lui-même
    }

    public function test_envoyer_de_l_argent_a_un_joueur(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($bob)->postJson('/api/admin/user/Gaspard/money', ['gold' => 100])->assertStatus(403); // pas admin
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['gold' => 0])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['gold' => 2500, 'note' => 'bravo'])->assertOk()->assertJsonPath('gold', 2500);
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['gold' => 500])->assertOk();
        // Bob le voit à sa synchronisation, puis le récupère une seule fois
        $this->as($bob)->postJson('/api/mp/hello');
        $this->as($bob)->postJson('/api/mp/sync', ['world' => 'plaines'])->assertJsonPath('gift', true);
        $this->as($bob)->postJson('/api/gifts/claim')->assertJsonPath('gold', 3000)->assertJsonPath('gifts.0.from', 'Gaspard')->assertJsonPath('gifts.0.note', 'bravo');
        $this->as($bob)->postJson('/api/gifts/claim')->assertJsonPath('gold', 0);
        $this->as($bob)->postJson('/api/mp/sync', ['world' => 'plaines'])->assertJsonPath('gift', false);
    }

    public function test_seul_gaspard_supprime_un_compte_sans_mot_de_passe(): void
    {
        $g = $this->player('Gaspard');
        $alice = $this->player('Alice');
        $tricheur = $this->player('Tricheur');
        $this->as($tricheur)->putJson('/api/save', ['save' => ['level' => 999], 'saved_at' => 5])->assertOk();
        $this->as($g)->postJson('/api/admin/user/Alice/admin', ['admin' => true])->assertOk();
        $this->as($alice)->postJson('/api/admin/user/Tricheur/delete')->assertStatus(403); // admin, mais pas Gaspard
        $this->as($g)->postJson('/api/admin/user/Gaspard/delete')->assertStatus(422); // pas soi-même
        $this->as($g)->postJson('/api/admin/user/tricheur/delete')->assertOk()->assertJsonPath('pseudo', 'Tricheur');
        $this->emptyTrash();
        $this->assertDatabaseMissing('users', ['pseudo' => 'Tricheur']);
        $this->assertSame(0, DB::table('game_saves')->whereNotIn('user_id', DB::table('users')->pluck('id'))->count());
        $this->as($tricheur)->getJson('/api/me')->assertStatus(401);
        // le pseudo est libre pour quelqu'un d'autre
        $this->flushHeaders()->postJson('/api/register', ['pseudo' => 'Tricheur', 'password' => 'nouveau1'])->assertCreated();
    }

    public function test_tableau_de_tous_les_comptes(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->player('Chloe');
        $this->as($bob)->putJson('/api/save', ['save' => ['level' => 42, 'gold' => 1234.5, 'power' => 77], 'saved_at' => 5])->assertOk();
        $this->as($bob)->getJson('/api/admin/users')->assertStatus(403); // pas admin
        $r = $this->as($g)->getJson('/api/admin/users')->assertOk()->assertJsonPath('total', 3);
        $b = collect($r->json('users'))->firstWhere('pseudo', 'Bob');
        $this->assertSame(42, $b['level']);
        $this->assertSame(77, $b['power']);
        $this->assertFalse($b['admin']);
        $this->assertTrue(collect($r->json('users'))->firstWhere('pseudo', 'Gaspard')['admin']);
        $this->assertStringNotContainsString('secret1', $r->getContent());
        $this->assertStringNotContainsString('password', $r->getContent());
    }

    public function test_un_admin_rejoint_la_session_de_n_importe_qui(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $chloe = $this->player('Chloe');
        $code = $this->as($bob)->postJson('/api/mp/hello')->json('session.code');
        $this->as($g)->postJson('/api/mp/hello');
        $this->as($chloe)->postJson('/api/admin/user/Bob/join')->assertStatus(403); // pas admin
        $this->as($g)->postJson('/api/admin/user/Bob/join')->assertOk()->assertJsonPath('session.code', $code)->assertJsonPath('target_pseudo', 'Bob');
        $this->as($g)->postJson('/api/admin/user/Chloe/join')->assertStatus(404); // Chloé n'a pas de session
        // demande d'ami depuis le tableau : la route habituelle avec l'id du joueur
        $bobId = DB::table('users')->where('pseudo', 'Bob')->value('id');
        $this->as($g)->postJson('/api/mp/friends', ['user' => $bobId])->assertSuccessful();
    }

    public function test_un_admin_se_teleporte_sur_un_joueur(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $chloe = $this->player('Chloe');
        $this->as($bob)->putJson('/api/save', ['save' => ['house' => ['porte' => true, 'toit' => true]], 'saved_at' => 5])->assertOk();
        $this->as($bob)->postJson('/api/mp/hello');
        $bobId = DB::table('users')->where('pseudo', 'Bob')->value('id');
        $this->as($bob)->postJson('/api/mp/sync', ['world' => 'chez_moi@'.$bobId, 'state' => ['x' => 2.5, 'z' => -3]])->assertOk();
        $this->as($g)->postJson('/api/mp/hello');
        $this->as($chloe)->postJson('/api/admin/user/Bob/tp')->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Chloe/tp')->assertStatus(404); // pas en ligne
        $this->as($g)->postJson('/api/admin/user/Bob/tp')->assertOk()
            ->assertJsonPath('switched', true)->assertJsonPath('world', 'chez_moi')->assertJsonPath('owner', $bobId)
            ->assertJsonPath('x', 2.5)->assertJsonPath('z', -3)->assertJsonPath('house.porte', true);
        $this->as($g)->postJson('/api/admin/user/Bob/tp')->assertJsonPath('switched', false); // déjà dans sa session
    }

    public function test_envoyer_de_la_force_a_un_joueur(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['power' => 0])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['power' => 750, 'note' => 'courage'])->assertOk()->assertJsonPath('power', 750)->assertJsonPath('gold', 0);
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['gold' => 100])->assertOk();
        $this->as($bob)->postJson('/api/gifts/claim')->assertJsonPath('power', 750)->assertJsonPath('gold', 100)->assertJsonPath('gifts.0.note', 'courage');
    }

    public function test_envoyer_compagnons_oeufs_poissons_et_monture_doree(): void
    {
        $g = $this->player('Gaspard');
        $this->player('Bob');
        $items = [['kind' => 'pet', 'key' => 'enfer_dore', 'level' => 25, 'qty' => 1], ['kind' => 'egg', 'key' => 'origine', 'qty' => 2], ['kind' => 'fish', 'key' => 'nippon_c', 'qty' => 3], ['kind' => 'goldmount', 'key' => 'sanglier', 'qty' => 1]];
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['items' => [['kind' => 'dragon', 'key' => 'x', 'qty' => 1]]])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['items' => $items])->assertOk()
            ->assertJsonPath('items.0.kind', 'pet')->assertJsonPath('items.0.level', 25)
            ->assertJsonPath('items.1.kind', 'egg')->assertJsonPath('items.2.qty', 3)->assertJsonPath('items.3.kind', 'goldmount');
        $new = [['kind' => 'gem', 'key' => 'rubis', 'qty' => 2], ['kind' => 'card', 'key' => 'loup', 'qty' => 1], ['kind' => 'elixir', 'key' => 'vol', 'qty' => 3], ['kind' => 'crop', 'key' => 'carotte', 'qty' => 10], ['kind' => 'mappiece', 'key' => 'piece', 'qty' => 4], ['kind' => 'token', 'key' => 'noel', 'qty' => 50], ['kind' => 'saisonps', 'key' => 'ps', 'qty' => 100], ['kind' => 'reputation', 'key' => 'ocean', 'qty' => 100], ['kind' => 'ferme', 'key' => 'oeuf', 'qty' => 12], ['kind' => 'plante', 'key' => 'p1', 'qty' => 1], ['kind' => 'insecte', 'key' => 'i1', 'qty' => 1], ['kind' => 'fossile', 'key' => 'f1', 'qty' => 1], ['kind' => 'miel', 'key' => 'miel', 'qty' => 5], ['kind' => 'feux', 'key' => 'feu', 'qty' => 20], ['kind' => 'combat2_armexp', 'key' => 'epee', 'qty' => 10], ['kind' => 'graine', 'key' => 'rose', 'qty' => 3], ['kind' => 'karma', 'key' => 'heros', 'qty' => 2], ['kind' => 'fete_tickets', 'key' => 't', 'qty' => 5], ['kind' => 'fete_fantome', 'key' => 'f', 'qty' => 1], ['kind' => 'b022', 'key' => 'vase_3', 'qty' => 1], ['kind' => 'b078', 'key' => 'origine_b', 'qty' => 1]];
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['items' => $new])->assertOk()->assertJsonPath('items.0.kind', 'gem')->assertJsonPath('items.5.qty', 50);
    }

    public function test_envoyer_une_arme_a_un_joueur(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($bob)->postJson('/api/admin/user/Gaspard/money', ['items' => [['kind' => 'weapon', 'key' => 'katana', 'level' => 3, 'qty' => 1]]])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['items' => [['kind' => 'weapon', 'key' => 'katana', 'level' => 51, 'qty' => 1]]])->assertStatus(422); // niveau 50 max (compagnons)
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['items' => [['kind' => 'weapon', 'key' => 'katana', 'level' => 3, 'qty' => 2]], 'note' => 'cadeau'])->assertOk()->assertJsonPath('items.0.key', 'katana');
        $this->as($bob)->postJson('/api/gifts/claim')->assertJsonPath('items.0.key', 'katana')->assertJsonPath('items.0.level', 3)->assertJsonPath('items.0.qty', 2)->assertJsonPath('gold', 0);
        $this->as($bob)->postJson('/api/gifts/claim')->assertJsonPath('items', []);
    }

    public function test_gaspard_nomme_un_roi_qui_peut_renoncer(): void
    {
        $g = $this->player('Gaspard');
        $alice = $this->player('Alice');
        $this->player('Bob');
        $this->player('Tricheur');
        // Alice, simple admin, ne peut ni nommer un roi ni supprimer un compte
        $this->as($g)->postJson('/api/admin/user/Alice/admin', ['admin' => true])->assertOk();
        $this->as($alice)->postJson('/api/admin/user/Bob/king', ['king' => true])->assertStatus(403);
        $this->as($alice)->postJson('/api/admin/user/Tricheur/delete')->assertStatus(403);
        // Gaspard nomme Bob roi : il a tous ses pouvoirs
        $this->as($g)->postJson('/api/admin/user/Bob/king', ['king' => true])->assertOk()->assertJsonPath('king', true);
        $bob = $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertJsonPath('admin', true)->assertJsonPath('owner', true)->assertJsonPath('root', false)->json('token');
        $this->as($bob)->getJson('/api/admin/users')->assertOk();
        $this->as($bob)->postJson('/api/admin/user/Alice/admin', ['admin' => false])->assertOk()->assertJsonPath('admin', false); // retirer un admin
        $this->as($bob)->postJson('/api/admin/user/Tricheur/delete')->assertOk(); // supprimer un compte
        $this->as($bob)->postJson('/api/admin/user/Gaspard/delete')->assertStatus(403); // jamais Gaspard
        $this->as($bob)->postJson('/api/admin/user/Alice/king', ['king' => true])->assertStatus(403); // seul Gaspard nomme les rois
        // Bob renonce : il redevient un joueur normal
        $this->as($bob)->postJson('/api/admin/abdicate')->assertOk()->assertJsonPath('admin', false)->assertJsonPath('owner', false);
        $this->as($bob)->getJson('/api/admin/users')->assertStatus(403);
        $this->as($bob)->getJson('/api/me')->assertJsonPath('owner', false);
        $this->as($g)->postJson('/api/admin/abdicate')->assertStatus(422); // Gaspard garde ses pouvoirs
    }

    public function test_offrir_une_tenue_a_un_joueur(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($bob)->postJson('/api/admin/user/Gaspard/money', ['items' => [['kind' => 'outfit', 'key' => 'goku', 'qty' => 1]]])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['items' => [['kind' => 'outfit', 'key' => 'Goku!', 'qty' => 1]]])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['items' => [['kind' => 'outfit', 'key' => 'goku', 'qty' => 1]], 'note' => 'joyeux anniversaire'])->assertOk()->assertJsonPath('items.0.kind', 'outfit');
        $this->as($bob)->postJson('/api/gifts/claim')->assertJsonPath('items.0.kind', 'outfit')->assertJsonPath('items.0.key', 'goku')->assertJsonPath('gifts.0.note', 'joyeux anniversaire');
    }

    public function test_gaspard_se_connecte_au_compte_d_un_joueur(): void
    {
        $g = $this->player('Gaspard');
        $alice = $this->player('Alice');
        $this->player('Bob');
        $this->as($g)->postJson('/api/admin/user/Alice/admin', ['admin' => true])->assertOk();
        $this->as($alice)->postJson('/api/admin/user/Bob/login')->assertStatus(403); // simple admin : non
        $this->as($g)->postJson('/api/admin/user/Gaspard/login')->assertStatus(422);
        $tok = $this->as($g)->postJson('/api/admin/user/bob/login')->assertOk()->assertJsonPath('pseudo', 'Bob')->json('token');
        $this->as($tok)->getJson('/api/me')->assertOk()->assertJsonPath('pseudo', 'Bob');
        $this->as($tok)->postJson('/api/logout')->assertOk(); // « revenir à mon compte » : le jeton est supprimé
        $this->as($tok)->getJson('/api/me')->assertStatus(401);
        // un roi ne peut pas entrer dans le compte de Gaspard
        $this->as($g)->postJson('/api/admin/user/Alice/king', ['king' => true])->assertOk();
        $this->as($alice)->postJson('/api/admin/user/Gaspard/login')->assertStatus(403);
        $this->as($alice)->postJson('/api/admin/user/Bob/login')->assertOk();
    }

    public function test_tableau_des_joueurs_invites(): void
    {
        $this->freezeTime(); // le temps de jeu compté ne dépend pas de la vitesse de l'ordinateur
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->flushHeaders()->postJson('/api/guest/ping', ['key' => 'court'])->assertStatus(422);
        $n = $this->flushHeaders()->postJson('/api/guest/ping', ['key' => 'invite-abcdef-123456', 'level' => 12, 'gold' => 340.5, 'power' => 80, 'world' => 'foret', 'device' => 'mobile'])->assertOk()->json('n');
        $this->travel(1)->minutes();
        $this->flushHeaders()->postJson('/api/guest/ping', ['key' => 'invite-abcdef-123456', 'level' => 13, 'world' => 'desert', 'device' => 'mobile'])->assertOk()->assertJsonPath('n', $n);
        $this->as($bob)->getJson('/api/admin/guests')->assertStatus(403);
        $this->as($g)->getJson('/api/admin/guests')->assertOk()->assertJsonPath('total', 1)->assertJsonPath('guests.0.level', 13)->assertJsonPath('guests.0.world', 'desert')->assertJsonPath('guests.0.playtime', 60)->assertJsonPath('guests.0.online', true);
        $this->travel(10)->minutes();
        $this->as($g)->getJson('/api/admin/guests')->assertJsonPath('guests.0.online', false);
    }

    public function test_cadeaux_et_partie_des_invites(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $key = 'invite-zyxwvu-987654';
        $n = $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key, 'level' => 3, 'save' => ['level' => 3, 'gold' => 50, 'world' => 'plaines']])->assertOk()->assertJsonMissingPath('gifts')->assertJsonMissingPath('replace')->json('n');
        $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key, 'v' => '2.69'])->assertOk();
        $this->as($g)->getJson('/api/admin/guests')->assertJsonPath('guests.0.has_save', true)->assertJsonPath('guests.0.version', '2.69');
        // cadeaux : seulement les admins ; l'invité les reçoit une seule fois
        $this->as($bob)->postJson("/api/admin/guests/$n/gift", ['gold' => 100])->assertStatus(403);
        $this->as($g)->postJson("/api/admin/guests/$n/gift", ['gold' => 0])->assertStatus(422);
        $this->as($g)->postJson("/api/admin/guests/$n/gift", ['gold' => 100, 'note' => 'Bravo'])->assertOk()->assertJsonPath('pseudo', "Invité #$n");
        $this->as($g)->postJson("/api/admin/guests/$n/gift", ['items' => [['kind' => 'level', 'key' => 'lvl', 'qty' => 2]]])->assertOk();
        $this->as($g)->postJson('/api/admin/guests/99999/gift', ['gold' => 5])->assertStatus(404);
        $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key])->assertOk()
            ->assertJsonPath('gifts.gold', 100)->assertJsonPath('gifts.items.0.kind', 'level')->assertJsonPath('gifts.gifts.0.from', 'Gaspard')->assertJsonPath('gifts.gifts.0.note', 'Bravo');
        $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key])->assertOk()->assertJsonMissingPath('gifts');
        // ouvrir sa partie et la lui renvoyer : Gaspard et les rois seulement
        $this->as($bob)->getJson("/api/admin/guests/$n/save")->assertStatus(403);
        $this->as($g)->getJson("/api/admin/guests/$n/save")->assertOk()->assertJsonPath('save.gold', 50);
        $this->as($g)->postJson("/api/admin/guests/$n/save", ['save' => ['level' => 3, 'gold' => 999]])->assertOk();
        $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key, 'save' => ['level' => 3, 'gold' => 51]])->assertOk()->assertJsonPath('replace.save.gold', 999)->assertJsonPath('replace.by', 'Gaspard');
        $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key])->assertOk()->assertJsonMissingPath('replace');
    }

    public function test_observer_et_reinitialiser_un_invite(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $key = 'invite-observe-123456';
        $n = $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key, 'level' => 7, 'save' => ['level' => 7]])->assertOk()->assertJsonMissingPath('watch')->json('n');
        // sans admin qui regarde, la position n'est pas gardée
        $this->flushHeaders()->postJson('/api/guest/live', ['key' => $key, 'st' => ['x' => 1]])->assertOk()->assertJsonPath('watch', false);
        $this->as($bob)->postJson("/api/admin/guests/$n/watch")->assertStatus(403);
        $this->as($g)->postJson("/api/admin/guests/$n/watch")->assertOk()->assertJsonPath('save.level', 7);
        $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key])->assertOk()->assertJsonPath('watch', true);
        $this->flushHeaders()->postJson('/api/guest/live', ['key' => $key, 'st' => ['w' => 'plaines', 'x' => 3.5, 'z' => -2]])->assertOk()->assertJsonPath('watch', true);
        $this->as($g)->getJson("/api/admin/guests/$n/live")->assertOk()->assertJsonPath('live.st.x', 3.5)->assertJsonPath('live.st.w', 'plaines');
        // 2.71 : les ordres du roi arrivent au jeu de l'invité (une seule fois), et sa partie remonte
        $this->as($bob)->postJson("/api/admin/guests/$n/remote", ['cmd' => ['k' => 'atk']])->assertStatus(403);
        $this->as($g)->postJson("/api/admin/guests/$n/remote", ['cmd' => ['k' => 'atk']])->assertOk();
        $this->as($g)->postJson("/api/admin/guests/$n/remote", ['cmd' => ['k' => 'mv', 'x' => 1, 'z' => 0]])->assertOk();
        $this->flushHeaders()->postJson('/api/guest/live', ['key' => $key, 'st' => ['x' => 4], 'save' => ['level' => 8]])->assertOk()->assertJsonPath('cmds.0.k', 'atk')->assertJsonPath('cmds.1.k', 'mv');
        $this->flushHeaders()->postJson('/api/guest/live', ['key' => $key, 'st' => ['x' => 4]])->assertOk()->assertJsonCount(0, 'cmds');
        $this->as($g)->getJson("/api/admin/guests/$n/save")->assertJsonPath('save.level', 8);
        $this->as($g)->postJson("/api/admin/guests/$n/watch", ['stop' => true])->assertOk();
        $this->flushHeaders()->postJson('/api/guest/live', ['key' => $key, 'st' => ['x' => 1]])->assertJsonPath('watch', false);
        $this->as($g)->postJson("/api/admin/guests/$n/remote", ['cmd' => ['k' => 'atk']])->assertStatus(409);
        // réinitialiser : son jeu repart de zéro au prochain signal
        $this->as($bob)->postJson("/api/admin/guests/$n/reset")->assertStatus(403);
        $this->as($g)->postJson("/api/admin/guests/$n/gift", ['gold' => 100])->assertOk();
        $this->as($g)->postJson("/api/admin/guests/$n/reset")->assertOk();
        $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key])->assertOk()->assertJsonPath('replace.save._reset', true)->assertJsonMissingPath('gifts');
    }

    /** 2.75 : une remise à zéro ne peut être annulée par aucune vieille sauvegarde (même forcée), seulement par le jeu qui l'a reprise (30 fois) */
    public function test_reinitialisation_jamais_annulee_30_fois(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        for ($i = 0; $i < 30; $i++) {
            $lvl = 10 + $i;
            $this->as($bob)->putJson('/api/save', ['save' => ['level' => $lvl], 'saved_at' => (int) floor(microtime(true) * 1000), 'force' => true])->assertOk();
            $this->as($g)->postJson('/api/admin/user/Bob/reset')->assertOk();
            $id = $this->as($bob)->getJson('/api/me')->json('save._reset');
            $this->assertIsInt($id);
            // une vieille copie (même plus récente, même forcée) est refusée
            $this->as($bob)->putJson('/api/save', ['save' => ['level' => $lvl], 'saved_at' => (int) floor(microtime(true) * 1000) + 5000, 'force' => (bool) ($i % 2)])->assertStatus(409)->assertJsonPath('save._reset', $id);
            $this->as($bob)->putJson('/api/save', ['save' => ['level' => $lvl, '_resetId' => $id - 1], 'saved_at' => (int) floor(microtime(true) * 1000) + 5000])->assertStatus(409);
            // le jeu qui a repris la remise à zéro peut sauvegarder
            $this->as($bob)->putJson('/api/save', ['save' => ['level' => 1, '_resetId' => $id], 'saved_at' => (int) floor(microtime(true) * 1000) + 1000])->assertOk();
            $this->assertSame(1, $this->as($bob)->getJson('/api/me')->json('save.level'));
        }
    }

    /** 2.75 : une date de sauvegarde dans le futur est ramenée à maintenant (sinon les autres appareils sont bloqués) — 30 fois */
    public function test_date_de_sauvegarde_dans_le_futur_30_fois(): void
    {
        $bob = $this->player('Bob');
        for ($i = 0; $i < 30; $i++) {
            $future = (int) floor(microtime(true) * 1000) + 86_400_000 * ($i + 1); // horloge en avance de plusieurs jours
            $at = $this->as($bob)->putJson('/api/save', ['save' => ['level' => 5 + $i], 'saved_at' => $future])->assertOk()->json('saved_at');
            $this->assertLessThan((int) floor(microtime(true) * 1000) + 61_000, $at, "essai $i");
            // un autre appareil à l'heure juste peut sauvegarder juste après
            $this->as($bob)->putJson('/api/save', ['save' => ['level' => 50 + $i], 'saved_at' => (int) floor(microtime(true) * 1000) + 61_000])->assertOk();
            $this->assertSame((int) floor(microtime(true) * 1000) > 0 ? 50 + $i : 0, $this->as($bob)->getJson('/api/me')->json('save.level'));
            $this->assertIsInt($this->as($bob)->getJson('/api/save/stamp')->assertOk()->json('saved_at'));
        }
    }

    /** 2.75 : un roi ne peut pas supprimer le compte d'un autre roi ; Gaspard oui (30 rois) */
    public function test_un_roi_ne_supprime_pas_un_roi_30_fois(): void
    {
        $g = $this->player('Gaspard');
        $roi = $this->player('Roi');
        $this->as($g)->postJson('/api/admin/user/Roi/king', ['king' => true])->assertOk();
        for ($i = 0; $i < 30; $i++) {
            $p = "Roi$i";
            User::forceCreate(['name' => $p, 'email' => strtolower($p).'@test.local', 'pseudo' => $p, 'password' => bcrypt('secret1'), 'is_king' => true]); // (l'inscription est limitée en nombre)
            $this->as($roi)->postJson("/api/admin/user/$p/delete")->assertStatus(403);
            $this->assertTrue(DB::table('users')->where('pseudo', $p)->exists(), "roi $i supprimé");
            if ($i % 3 === 0) {
                $this->as($g)->postJson("/api/admin/user/$p/delete")->assertOk(); // Gaspard peut
                $this->emptyTrash();
                $this->assertFalse(DB::table('users')->where('pseudo', $p)->exists());
            }
        }
        // un roi peut toujours supprimer un simple joueur
        $this->player('Simple');
        $this->as($roi)->postJson('/api/admin/user/Simple/delete')->assertOk();
    }

    /** 2.75 : un cadeau d'invité reste disponible tant que son jeu ne l'a pas confirmé (la réponse peut se perdre) — 30 cadeaux */
    public function test_cadeaux_invite_confirmes_30_fois(): void
    {
        $g = $this->player('Gaspard');
        $key = 'invite-confirme-123456';
        $n = $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key, 'v' => '2.75'])->json('n');
        for ($i = 0; $i < 30; $i++) {
            $take = $i % 3 === 0;
            $this->travel(1)->minutes(); // (le signal des invités est limité à 12 par minute)
            $this->as($g)->postJson("/api/admin/guests/$n/gift", ['gold' => 10 + $i, 'take' => $take])->assertOk();
            $first = $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key, 'v' => '2.75'])->assertOk()->json('gift_list');
            $this->assertCount(1, $first, "cadeau $i");
            $this->assertSame($take, $first[0]['take']);
            $this->assertEquals(10 + $i, $first[0]['gold']);
            // la réponse s'est perdue : le cadeau revient au signal suivant
            $again = $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key, 'v' => '2.75'])->json('gift_list');
            $this->assertSame($first[0]['id'], $again[0]['id']);
            // confirmé : il ne revient plus
            $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key, 'v' => '2.75', 'ack' => [$first[0]['id']]])->assertOk()->assertJsonMissingPath('gift_list');
        }
        // un jeu plus ancien (sans confirmation) reçoit ses cadeaux une seule fois, comme avant
        $this->travel(1)->minutes();
        $this->as($g)->postJson("/api/admin/guests/$n/gift", ['gold' => 5])->assertOk();
        $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key, 'v' => '2.74'])->assertJsonPath('gifts.gold', 5);
        $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key, 'v' => '2.74'])->assertJsonMissingPath('gifts');
    }

    /** 2.75 : la vieille partie que l'invité envoie en même temps n'écrase pas celle que l'admin vient de lui renvoyer (30 fois) */
    public function test_partie_renvoyee_pas_ecrasee_30_fois(): void
    {
        $g = $this->player('Gaspard');
        $key = 'invite-renvoi-1234567';
        $n = $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key, 'v' => '2.75', 'save' => ['level' => 1]])->json('n');
        for ($i = 0; $i < 30; $i++) {
            $this->travel(1)->minutes();
            $this->as($g)->postJson("/api/admin/guests/$n/save", ['save' => ['level' => 100 + $i]])->assertOk();
            // son jeu envoie encore l'ancienne partie dans le signal qui lui livre la nouvelle
            $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key, 'v' => '2.75', 'save' => ['level' => 2]])->assertOk()->assertJsonPath('replace.save.level', 100 + $i);
            $this->as($g)->getJson("/api/admin/guests/$n/save")->assertJsonPath('save.level', 100 + $i);
        }
    }

    public function test_retirer_des_choses(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $alice = $this->player('Alice');
        $this->as($g)->postJson('/api/admin/user/Alice/admin', ['admin' => true])->assertOk();
        $items = [['kind' => 'weapon', 'key' => 'epee', 'level' => 2, 'qty' => 1], ['kind' => 'level', 'key' => 'niveau', 'qty' => 3]];
        // un simple admin peut donner, mais pas retirer ; personne ne retire à Gaspard
        $this->as($alice)->postJson('/api/admin/user/Bob/money', ['gold' => 10, 'take' => true])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Gaspard/money', ['gold' => 10, 'take' => true])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['gold' => 500, 'power' => 20, 'items' => $items, 'take' => true, 'note' => 'triche'])->assertOk()->assertJsonPath('take', true);
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['gold' => 7])->assertOk()->assertJsonPath('take', false);
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['gold' => 2.555])->assertStatus(422); // 2 chiffres après la virgule au maximum
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['gold' => 0.25, 'items' => [['kind' => 'res', 'key' => 'bois', 'qty' => 12], ['kind' => 'mpotion', 'key' => 'mpotion', 'qty' => 3]]])->assertOk();
        $this->as($bob)->postJson('/api/gifts/claim')->assertOk()
            ->assertJsonPath('gold', 7.25)->assertJsonPath('items.0.kind', 'res')->assertJsonPath('items.1.kind', 'mpotion')->assertJsonPath('takes.gold', 500)->assertJsonPath('takes.power', 20)->assertJsonPath('takes.items.1.kind', 'level')->assertJsonPath('takes.gifts.0.note', 'triche');
        $this->as($bob)->postJson('/api/gifts/claim')->assertOk()->assertJsonMissingPath('takes')->assertJsonPath('gold', 0);
        // invités
        $key = 'invite-retirer-123456';
        $n = $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key])->json('n');
        $this->as($alice)->postJson("/api/admin/guests/$n/gift", ['gold' => 5, 'take' => true])->assertStatus(403);
        $this->as($g)->postJson("/api/admin/guests/$n/gift", ['power' => 9, 'take' => true])->assertOk();
        $this->as($g)->postJson("/api/admin/guests/$n/gift", ['gold' => 4])->assertOk();
        $this->flushHeaders()->postJson('/api/guest/ping', ['key' => $key])->assertOk()->assertJsonPath('takes.power', 9)->assertJsonPath('gifts.gold', 4);
    }

    public function test_reinitialiser_un_compte(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($bob)->putJson('/api/save', ['save' => ['level' => 30, 'gold' => 9999], 'saved_at' => 1000])->assertOk();
        $this->as($bob)->postJson('/api/admin/user/Gaspard/reset')->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Gaspard/reset')->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Bob/reset')->assertOk();
        $me = $this->as($bob)->getJson('/api/me')->assertOk();
        $this->assertIsInt($me->json('save._reset')); // numéro de remise à zéro
        $this->assertGreaterThan(1000, $me->json('saved_at'));
        // une ancienne sauvegarde de son appareil ne peut plus écraser la remise à zéro
        $this->as($bob)->putJson('/api/save', ['save' => ['level' => 30], 'saved_at' => 2000])->assertStatus(409);
    }

    public function test_classements_sans_les_rois(): void
    {
        $g = $this->player('Gaspard');
        $roi = $this->player('Roi');
        $alice = $this->player('Alice');
        $bob = $this->player('Bob');
        $races = [null, ['sol' => ['best' => 1000, 'mount' => 'X']], ['sol' => ['best' => 65000, 'mount' => 'Loup sylvestre'], 'ciel' => ['best' => 90000]], ['sol' => ['best' => 52000, 'mount' => 'Dragon de braise']]];
        foreach ([[$g, 999, 9e9, 999999, 99], [$roi, 500, 5e8, 50000, 80], [$alice, 40, 1200.5, 300, 12], [$bob, 55, 80, 900, null]] as $i => [$tok, $lvl, $gold, $pow, $tour]) {
            $this->as($tok)->putJson('/api/save', ['save' => ['level' => $lvl, 'gold' => $gold, 'power' => $pow] + ($tour ? ['tower' => ['best' => $tour]] : []) + ($races[$i] ? ['race' => $races[$i]] : []), 'saved_at' => 10])->assertOk();
        }
        $this->as($g)->postJson('/api/admin/user/Roi/king', ['king' => true])->assertOk();
        Cache::forget('leaderboard.v1');
        $this->flushHeaders()->getJson('/api/leaderboard')->assertOk()
            ->assertJsonPath('level.0.pseudo', 'Bob')->assertJsonPath('level.0.value', 55)
            ->assertJsonPath('gold.0.pseudo', 'Alice')->assertJsonPath('power.0.pseudo', 'Bob')
            ->assertJsonCount(2, 'level')->assertJsonMissing(['pseudo' => 'Roi'])->assertJsonMissing(['pseudo' => 'Gaspard'])
            ->assertJsonCount(1, 'tower')->assertJsonPath('tower.0.pseudo', 'Alice')->assertJsonPath('tower.0.value', 12)
            ->assertJsonCount(2, 'race_sol')->assertJsonPath('race_sol.0.pseudo', 'Bob')->assertJsonPath('race_sol.0.value', 52000)->assertJsonPath('race_sol.0.mount', 'Dragon de braise')
            ->assertJsonPath('race_sol.1.pseudo', 'Alice')->assertJsonCount(1, 'race_ciel')->assertJsonPath('race_ciel.0.mount', '');
    }

    public function test_un_roi_prend_la_main_sur_un_joueur(): void
    {
        $g = $this->player('Gaspard');
        $roi = $this->player('Roi');
        $alice = $this->player('Alice');
        $bob = $this->player('Bob');
        $this->as($bob)->putJson('/api/save', ['save' => ['level' => 7, 'gold' => 42], 'saved_at' => 5])->assertOk();
        $this->as($g)->postJson('/api/admin/user/Alice/admin', ['admin' => true])->assertOk();
        $this->as($alice)->getJson('/api/admin/user/Bob/save')->assertStatus(403); // simple admin : non
        $this->as($alice)->postJson('/api/admin/user/Bob/remote', ['cmd' => ['k' => 'jump']])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Roi/king', ['king' => true])->assertOk();
        $this->as($roi)->getJson('/api/admin/user/Bob/save')->assertOk()->assertJsonPath('save.level', 7)->assertJsonPath('save.gold', 42);
        $this->as($roi)->getJson('/api/admin/user/Gaspard/save')->assertStatus(403); // jamais Gaspard
        $this->as($roi)->postJson('/api/admin/user/Bob/remote', ['cmd' => ['k' => 'jump']])->assertOk();
        $this->as($bob)->postJson('/api/mp/hello');
        $this->as($bob)->postJson('/api/mp/sync', ['world' => 'plaines'])->assertJsonPath('events.0.type', 'remote')->assertJsonPath('events.0.payload.k', 'jump');
    }

    public function test_offrir_des_niveaux_et_un_animal(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['items' => [['kind' => 'level', 'key' => 'niveau', 'qty' => 101]]])->assertStatus(422); // 100 maximum
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['items' => [['kind' => 'level', 'key' => 'niveau', 'qty' => 25], ['kind' => 'mount', 'key' => 'dragon', 'qty' => 2]]])->assertOk();
        $this->as($bob)->postJson('/api/gifts/claim')->assertJsonPath('items.0.kind', 'level')->assertJsonPath('items.0.qty', 25)->assertJsonPath('items.1.kind', 'mount')->assertJsonPath('items.1.key', 'dragon');
    }

    public function test_bannir_quelques_secondes(): void
    {
        $g = $this->player('Gaspard');
        $this->player('Bob');
        $this->as($g)->postJson('/api/admin/user/Bob/ban', ['seconds' => 30])->assertOk();
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertStatus(403)->assertJsonPath('banned', true);
        $this->travel(31)->seconds();
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertOk();
    }

    public function test_un_roi_ne_retire_pas_les_droits_d_un_autre_roi(): void
    {
        $g = $this->player('Gaspard');
        $roi = $this->player('Roi');
        $this->player('Reine');
        $this->as($g)->postJson('/api/admin/user/Roi/king', ['king' => true])->assertOk();
        $this->as($g)->postJson('/api/admin/user/Reine/king', ['king' => true])->assertOk();
        $this->as($roi)->postJson('/api/admin/user/Reine/admin', ['admin' => false])->assertStatus(403)
            ->assertJsonPath('message', 'Reine est roi : seul Gaspard peut lui retirer ses pouvoirs (/unking).');
        $this->assertTrue((bool) DB::table('users')->where('pseudo', 'Reine')->value('is_king'));
        // Gaspard, lui, retire tout d'un coup (admin et roi)
        $this->as($g)->postJson('/api/admin/user/Reine/admin', ['admin' => false])->assertOk()->assertJsonPath('admin', false);
        $this->assertFalse((bool) DB::table('users')->where('pseudo', 'Reine')->value('is_king'));
    }

    public function test_un_admin_de_la_config_reste_admin(): void
    {
        config(['services.game.admins' => ['Gaspard', 'Carl']]);
        $this->player('Carl');
        $g = $this->player('Gaspard');
        $this->as($g)->postJson('/api/admin/user/Carl/admin', ['admin' => false])->assertStatus(422)
            ->assertJsonPath('message', 'Carl reste admin : il est dans la liste ADMIN_PSEUDOS du serveur.');
        $this->as($g)->getJson('/api/admin/user/Carl')->assertJsonPath('user.admin', true)->assertJsonPath('user.admin_config', true);
    }

    public function test_on_ne_deconnecte_pas_un_admin(): void
    {
        $g = $this->player('Gaspard');
        $alice = $this->player('Alice');
        $this->as($g)->postJson('/api/admin/user/Alice/admin', ['admin' => true])->assertOk();
        $this->as($g)->postJson('/api/admin/user/Alice/kick')->assertStatus(422)->assertJsonPath('message', 'On ne peut pas déconnecter un admin.');
        $this->as($alice)->getJson('/api/me')->assertOk(); // toujours connectée
    }

    public function test_commandes_d_invites_reservees_aux_rois(): void
    {
        $g = $this->player('Gaspard');
        $alice = $this->player('Alice');
        $this->as($g)->postJson('/api/admin/user/Alice/admin', ['admin' => true])->assertOk();
        $n = $this->flushHeaders()->postJson('/api/guest/ping', ['key' => 'invite-reserve-123456', 'level' => 4])->assertOk()->json('n');
        $roi = 'Réservé à Gaspard et aux rois.';
        // Alice est admin, mais pas roi
        $this->as($alice)->postJson("/api/admin/guests/$n/gift", ['gold' => 10, 'take' => true])->assertStatus(403)->assertJsonPath('message', $roi);
        $this->as($alice)->getJson("/api/admin/guests/$n/save")->assertStatus(403)->assertJsonPath('message', $roi);
        $this->as($alice)->postJson("/api/admin/guests/$n/save", ['save' => ['level' => 99]])->assertStatus(403)->assertJsonPath('message', $roi);
        $this->as($alice)->postJson("/api/admin/guests/$n/watch")->assertStatus(403)->assertJsonPath('message', $roi);
        $this->as($alice)->getJson("/api/admin/guests/$n/live")->assertStatus(403)->assertJsonPath('message', $roi);
        $this->as($alice)->postJson("/api/admin/guests/$n/remote", ['cmd' => ['k' => 'atk']])->assertStatus(403)->assertJsonPath('message', $roi);
        $this->as($alice)->postJson("/api/admin/guests/$n/reset")->assertStatus(403)->assertJsonPath('message', $roi);
        $this->assertSame(0, DB::table('guest_gifts')->count());
        $this->assertSame(0, DB::table('guest_cmds')->count());
        $this->assertNull(DB::table('guests')->where('id', $n)->value('pending_save'));
        $this->assertNull(DB::table('guests')->where('id', $n)->value('watch_until'));
        // un simple admin peut quand même lui offrir quelque chose
        $this->as($alice)->postJson("/api/admin/guests/$n/gift", ['gold' => 10])->assertOk();

        // sa partie n'a pas encore été envoyée
        $this->as($g)->getJson("/api/admin/guests/$n/save")->assertStatus(404);
        // partie ou ordre trop gros
        $this->as($g)->postJson("/api/admin/guests/$n/save", ['save' => ['pad' => str_repeat('a', 600_001)]])->assertStatus(422)->assertJsonPath('message', 'Partie trop grosse.');
        $this->assertNull(DB::table('guests')->where('id', $n)->value('pending_save'));
        $this->as($g)->postJson("/api/admin/guests/$n/watch")->assertOk();
        $this->as($g)->postJson("/api/admin/guests/$n/remote", ['cmd' => ['pad' => str_repeat('a', 6001)]])->assertStatus(422)->assertJsonPath('message', 'Ordre trop gros.');
        $this->assertSame(0, DB::table('guest_cmds')->count());
    }

    public function test_ordre_trop_gros_pour_un_joueur(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($bob)->postJson('/api/mp/hello');
        $this->as($g)->postJson('/api/admin/user/Bob/remote', ['cmd' => ['pad' => str_repeat('a', 6001)]])->assertStatus(422)->assertJsonPath('message', 'Ordre trop gros.');
        $this->assertSame(0, DB::table('mp_events')->count());
    }

    public function test_gaspard_ne_se_nomme_pas_roi_et_un_joueur_normal_n_abdique_pas(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($g)->postJson('/api/admin/user/Gaspard/king', ['king' => false])->assertStatus(422)->assertJsonPath('message', 'C’est déjà toi le roi !');
        $this->as($bob)->postJson('/api/admin/abdicate')->assertStatus(422)->assertJsonPath('message', 'Tu es déjà un joueur normal.');
    }

    /** 2.171 : le ménage du planificateur efface les invités disparus depuis 3 mois */
    public function test_menage_des_invites_disparus_depuis_3_mois(): void
    {
        $vieux = $this->flushHeaders()->postJson('/api/guest/ping', ['key' => 'invite-vieux-1234567'])->assertOk()->json('n');
        $this->travel(30)->days();
        $recent = $this->flushHeaders()->postJson('/api/guest/ping', ['key' => 'invite-recent-123456'])->assertOk()->json('n');
        $this->travel(61)->days();
        $this->flushHeaders()->postJson('/api/guest/ping', ['key' => 'invite-nouveau-12345'])->assertOk();
        $this->assertSame(3, DB::table('guests')->count()); // les requêtes ne font plus le ménage
        $this->flushHeaders()->postJson('/api/guest/ping', ['key' => 'invite-nouveau2-1234'])->assertOk();
        GameEvents::cleanup();
        $this->assertFalse(DB::table('guests')->where('id', $vieux)->exists()); // 91 jours : effacé
        $this->assertTrue(DB::table('guests')->where('id', $recent)->exists()); // 61 jours : gardé
        $this->assertSame(3, DB::table('guests')->count());
    }

    /** 2.150 : un joueur caché du classement y revient quand sa partie est réinitialisée (par lui ou par un admin) */
    public function test_joueur_cache_du_classement_jusqu_a_reinitialisation(): void
    {
        $g = $this->player('Gaspard');
        $m = $this->player('Maelys');
        $this->as($m)->putJson('/api/save', ['save' => ['level' => 30], 'saved_at' => 5])->assertOk();
        DB::table('users')->where('pseudo', 'Maelys')->update(['board_hidden_at' => 1000]);
        Cache::forget('leaderboard.v1');
        $this->flushHeaders()->getJson('/api/leaderboard')->assertOk()->assertJsonMissing(['pseudo' => 'Maelys']);

        // une ancienne remise à zéro (avant d'être caché) ne compte pas
        $this->as($m)->putJson('/api/save', ['save' => ['level' => 30, '_resetSelf' => 500], 'saved_at' => 6])->assertOk();
        $this->assertSame(1000, (int) DB::table('users')->where('pseudo', 'Maelys')->value('board_hidden_at'));
        // il réinitialise lui-même sa partie : il revient au classement
        $this->as($m)->putJson('/api/save', ['save' => ['level' => 1, '_resetSelf' => 2000], 'saved_at' => 7])->assertOk();
        $this->assertNull(DB::table('users')->where('pseudo', 'Maelys')->value('board_hidden_at'));
        $this->flushHeaders()->getJson('/api/leaderboard')->assertOk()->assertJsonPath('level.0.pseudo', 'Maelys');

        // caché de nouveau, puis réinitialisé par un admin : il revient aussi
        DB::table('users')->where('pseudo', 'Maelys')->update(['board_hidden_at' => 3000]);
        Cache::forget('leaderboard.v1');
        $this->flushHeaders()->getJson('/api/leaderboard')->assertOk()->assertJsonMissing(['pseudo' => 'Maelys']);
        $this->as($g)->postJson('/api/admin/user/Maelys/reset')->assertOk();
        $this->assertNull(DB::table('users')->where('pseudo', 'Maelys')->value('board_hidden_at'));
    }
}
