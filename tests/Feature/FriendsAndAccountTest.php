<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class FriendsAndAccountTest extends TestCase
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

    public function test_demande_d_ami_acceptee_puis_rejoindre_sa_session(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $sa = $this->as($a)->postJson('/api/mp/hello')->json('session');
        $this->as($b)->postJson('/api/mp/hello');

        $this->as($a)->postJson('/api/mp/friends', ['pseudo' => 'inconnu'])->assertStatus(404);
        $this->as($a)->postJson('/api/mp/friends', ['pseudo' => 'alice'])->assertStatus(422);
        $this->as($a)->postJson('/api/mp/friends', ['pseudo' => 'bob'])->assertCreated();
        $this->as($a)->postJson('/api/mp/friends', ['pseudo' => 'Bob'])->assertStatus(422); // déjà demandé

        $this->as($a)->getJson('/api/mp/friends')->assertJsonPath('outgoing.0.pseudo', 'Bob')->assertJsonCount(0, 'friends');
        $this->as($b)->postJson('/api/mp/sync', ['world' => 'plaines'])->assertJsonPath('friend_requests', 1);
        $inbox = $this->as($b)->getJson('/api/mp/friends')->assertJsonPath('incoming.0.pseudo', 'Alice')->json('incoming.0');
        $req = $inbox['id'];
        $this->assertIsInt($inbox['since']); // date de la demande, pour « il y a 3 min »
        $this->assertArrayHasKey('online', $inbox);

        // pas encore amis : impossible de rejoindre
        $this->as($b)->postJson("/api/mp/friends/{$req}/join")->assertStatus(404);
        $this->as($b)->postJson("/api/mp/friends/{$req}/accept")->assertOk();
        $this->as($a)->getJson('/api/mp/friends')->assertJsonPath('friends.0.pseudo', 'Bob');

        // Bob rejoint la session privée d'Alice d'un bouton
        $this->as($b)->postJson("/api/mp/friends/{$req}/join")->assertOk()->assertJsonPath('session.id', $sa['id']);
        $this->as($a)->getJson('/api/mp/friends')->assertJsonPath('friends.0.same_session', true);

        $this->as($a)->postJson("/api/mp/friends/{$req}/remove")->assertOk();
        $this->as($b)->getJson('/api/mp/friends')->assertJsonCount(0, 'friends');
    }

    public function test_amis_avec_niveau_force_et_serie_pour_les_rivalites(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($a)->postJson('/api/mp/friends', ['pseudo' => 'Bob'])->assertCreated();
        $req = $this->as($b)->getJson('/api/mp/friends')->json('incoming.0.id');
        $this->as($b)->postJson("/api/mp/friends/{$req}/accept")->assertOk();
        $bob = DB::table('users')->where('pseudo', 'Bob')->value('id');

        // sans partie enregistrée : niveau 1
        $this->as($a)->getJson('/api/mp/friends')->assertJsonPath('friends.0.stats', ['lvl' => 1, 'pow' => 0, 'streak' => 0]);

        DB::table('game_saves')->updateOrInsert(['user_id' => $bob], ['data' => json_encode(['level' => 7, 'power' => 120, 'att136' => ['st' => ['n' => 4]]]), 'saved_at' => 1, 'created_at' => now(), 'updated_at' => now()]);
        $this->as($a)->getJson('/api/mp/friends')->assertJsonPath('friends.0.stats', ['lvl' => 7, 'pow' => 120, 'streak' => 4]);

        DB::table('game_saves')->where('user_id', $bob)->update(['data' => '"abime"']); // partie abîmée
        $this->as($a)->getJson('/api/mp/friends')->assertJsonPath('friends.0.stats', ['lvl' => 1, 'pow' => 0, 'streak' => 0]);
    }

    public function test_pseudo_approchant_suggestions_et_ajout_par_joueur(): void
    {
        $a = $this->player('Alice');
        $this->player('Zoé_Fun');
        $this->player('Marcel');
        $marcelId = DB::table('users')->where('pseudo', 'Marcel')->value('id');

        // accent, espace et souligné oubliés : on trouve quand même le compte
        $this->as($a)->postJson('/api/mp/friends', ['pseudo' => ' zoe fun '])->assertCreated()->assertJsonPath('status', 'pending');
        // faute de frappe : suggestions
        $this->as($a)->postJson('/api/mp/friends', ['pseudo' => 'Marcell'])->assertStatus(404)->assertJsonPath('suggest.0', 'Marcel');
        // ajout depuis la liste des joueurs (par identifiant)
        $this->as($a)->postJson('/api/mp/friends', ['user' => $marcelId])->assertCreated();
        $this->as($a)->postJson('/api/mp/friends', ['pseudo' => 'xyzzyq'])->assertStatus(404)->assertJsonPath('suggest', []);
    }

    public function test_supprimer_son_compte(): void
    {
        $a = $this->player('Alice');
        $this->as($a)->putJson('/api/save', ['save' => ['level' => 5], 'saved_at' => 10])->assertOk();
        $this->as($a)->postJson('/api/mp/hello');
        $this->as($a)->deleteJson('/api/account', ['password' => 'mauvais'])->assertStatus(422);
        $this->as($a)->deleteJson('/api/account', ['password' => 'secret1'])->assertOk();
        $this->emptyTrash();

        $this->assertDatabaseMissing('users', ['pseudo' => 'Alice']);
        $this->assertSame(0, DB::table('game_saves')->count());
        $this->assertSame(0, DB::table('personal_access_tokens')->count());
        $this->as($a)->getJson('/api/me')->assertStatus(401);
        // le pseudo est de nouveau libre
        $this->flushHeaders()->postJson('/api/register', ['pseudo' => 'Alice', 'password' => 'autre12'])->assertCreated();
    }

    public function test_changer_son_mot_de_passe(): void
    {
        $a = $this->player('Alice');
        $this->app['auth']->forgetGuards();
        $other = $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Alice', 'password' => 'secret1'])->json('token'); // autre appareil
        $this->as($a)->putJson('/api/account/password', ['current' => 'mauvais', 'password' => 'nouveau1'])->assertStatus(422)->assertJsonPath('message', 'Mot de passe actuel incorrect.');
        $this->as($a)->putJson('/api/account/password', ['current' => 'secret1', 'password' => 'abc'])->assertStatus(422);
        $this->as($a)->putJson('/api/account/password', ['current' => 'secret1', 'password' => 'nouveau1'])->assertOk();
        $this->as($a)->getJson('/api/me')->assertOk(); // cet appareil reste connecté
        $this->as($other)->getJson('/api/me')->assertStatus(401); // l'autre doit se reconnecter
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Alice', 'password' => 'secret1'])->assertStatus(422);
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Alice', 'password' => 'nouveau1'])->assertOk();
    }

    public function test_changer_son_pseudo(): void
    {
        $a = $this->player('Alice');
        $this->player('Bob');
        $this->as($a)->putJson('/api/save', ['save' => ['level' => 7], 'saved_at' => 10])->assertOk();
        $this->as($a)->putJson('/api/account/pseudo', ['pseudo' => 'Alicia', 'password' => 'faux'])->assertStatus(422)->assertJsonPath('message', 'Mot de passe incorrect.');
        $this->as($a)->putJson('/api/account/pseudo', ['pseudo' => 'bob', 'password' => 'secret1'])->assertStatus(422)->assertJsonPath('message', 'Ce pseudo est déjà pris');
        $this->as($a)->putJson('/api/account/pseudo', ['pseudo' => 'gaspard', 'password' => 'secret1'])->assertStatus(422)->assertJsonPath('message', 'Ce pseudo est réservé.');
        $this->as($a)->putJson('/api/account/pseudo', ['pseudo' => 'A', 'password' => 'secret1'])->assertStatus(422);
        $this->as($a)->putJson('/api/account/pseudo', ['pseudo' => 'Alicia', 'password' => 'secret1'])->assertOk()->assertJsonPath('pseudo', 'Alicia');
        // même compte, même partie, on reste connecté ; on se reconnecte avec le nouveau pseudo
        $this->as($a)->getJson('/api/me')->assertJsonPath('pseudo', 'Alicia')->assertJsonPath('save.level', 7);
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Alice', 'password' => 'secret1'])->assertStatus(422);
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Alicia', 'password' => 'secret1'])->assertOk();
        // l'ancien pseudo est libre
        $this->flushHeaders()->postJson('/api/register', ['pseudo' => 'Alice', 'password' => 'autre12'])->assertCreated();
    }

    public function test_gaspard_ne_change_pas_de_pseudo(): void
    {
        $g = $this->player('Gaspard');
        $this->as($g)->putJson('/api/account/pseudo', ['pseudo' => 'Gaspard2', 'password' => 'secret1'])->assertStatus(422);
    }

    public function test_demandes_croisees_et_ami_sans_session(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($a)->postJson('/api/mp/friends', ['user' => 99999])->assertStatus(404)->assertJsonPath('message', 'Ce joueur n’existe plus.');
        // Bob avait déjà demandé Alice : quand Alice le demande à son tour, ils deviennent amis
        $this->as($b)->postJson('/api/mp/friends', ['pseudo' => 'Alice'])->assertCreated();
        $this->as($a)->postJson('/api/mp/friends', ['pseudo' => 'Bob'])->assertOk()->assertJsonPath('status', 'accepted')->assertJsonPath('message', 'Vous êtes maintenant amis !');
        $this->assertSame(1, DB::table('friendships')->count());
        $this->as($a)->postJson('/api/mp/friends', ['pseudo' => 'Bob'])->assertStatus(422)->assertJsonPath('message', 'Bob est déjà ton ami.');
        $this->as($b)->postJson('/api/mp/friends', ['pseudo' => 'Alice'])->assertStatus(422)->assertJsonPath('message', 'Alice est déjà ton ami.');
        // Bob ne s'est jamais connecté au multijoueur : pas de session à rejoindre
        $id = $this->as($a)->getJson('/api/mp/friends')->assertJsonPath('friends.0.pseudo', 'Bob')->json('friends.0.id');
        $this->as($a)->postJson("/api/mp/friends/$id/join")->assertStatus(404)->assertJsonPath('message', 'Ton ami n’a pas encore de session.');
    }

    /** un ami supprimé pendant que la liste se construit (entre les deux requêtes) est simplement ignoré */
    public function test_liste_d_amis_avec_un_compte_supprime_en_meme_temps(): void
    {
        $a = $this->player('Alice');
        $this->player('Bob');
        $this->player('Chloe');
        $this->as($a)->postJson('/api/mp/friends', ['pseudo' => 'Bob'])->assertCreated();
        $this->as($a)->postJson('/api/mp/friends', ['pseudo' => 'Chloe'])->assertCreated();
        $done = false;
        DB::listen(function ($q) use (&$done) {
            if (! $done && str_contains(str_replace('`', '"', $q->sql), 'from "friendships"')) {
                $done = true;
                DB::table('users')->where('pseudo', 'Bob')->delete(); // son compte disparaît juste après la lecture des amitiés
            }
        });
        $this->as($a)->getJson('/api/mp/friends')->assertOk()->assertJsonCount(1, 'outgoing')->assertJsonPath('outgoing.0.pseudo', 'Chloe');
        $this->assertTrue($done);
    }

    public function test_changer_pour_le_meme_pseudo(): void
    {
        $a = $this->player('Alice');
        $this->as($a)->putJson('/api/account/pseudo', ['pseudo' => 'Alice', 'password' => 'secret1'])->assertStatus(422)->assertJsonPath('message', 'C’est déjà ton pseudo.');
    }
}
