<?php

namespace Tests\Feature;

use App\Http\Controllers\ChatFilterController;
use App\Models\User;
use App\Support\PlayerStats;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** 2.192 : mots interdits du tchat (rois) et statistiques des joueurs (admins) */
class MotsInterditsTest extends TestCase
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

    public function test_les_rois_gerent_les_mots_interdits(): void
    {
        $g = $this->player('Gaspard');
        $adm = $this->player('Modo');
        User::where('pseudo', 'Modo')->update(['is_admin' => true]);
        $this->as($adm)->getJson('/api/admin/mots')->assertStatus(403); // un simple admin : non
        $this->as($adm)->postJson('/api/admin/mots', ['word' => 'nul', 'seconds' => 600])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/mots', ['word' => '  Gros   Mot ', 'seconds' => 3600])->assertCreated()->assertJsonPath('words.0.word', 'Gros Mot');
        $this->as($g)->postJson('/api/admin/mots', ['word' => '?!'])->assertStatus(422); // pas une lettre
        // le même mot (accents et majuscules compris) change seulement de durée
        $this->as($g)->postJson('/api/admin/mots', ['word' => 'gros mot'])->assertCreated()->assertJsonCount(1, 'words')->assertJsonPath('words.0.seconds', null);
        $id = DB::table('banned_words')->value('id');
        $this->as($g)->postJson("/api/admin/mots/$id", ['active' => false, 'seconds' => 1800])->assertOk()->assertJsonPath('words.0.active', false)->assertJsonPath('words.0.seconds', 1800);
        $this->as($g)->postJson('/api/admin/mots/999', ['active' => true])->assertStatus(404);
        $this->as($g)->postJson("/api/admin/mots/$id/delete")->assertOk()->assertJsonCount(0, 'words');
        $this->as($g)->postJson("/api/admin/mots/$id/delete")->assertStatus(404);
        $this->assertSame(4, DB::table('admin_logs')->where('action', 'like', 'mot_%')->count());
    }

    public function test_un_mot_interdit_bannit_son_auteur_et_n_est_pas_affiche(): void
    {
        $this->player('Gaspard');
        $bob = $this->player('Bob');
        DB::table('banned_words')->insert([
            ['word' => 'crétin', 'seconds' => 3600, 'active' => true, 'created_by' => 'Gaspard', 'created_at' => now(), 'updated_at' => now()],
            ['word' => 'très gros mot', 'seconds' => null, 'active' => true, 'created_by' => 'Gaspard', 'created_at' => now(), 'updated_at' => now()],
            ['word' => 'banane', 'seconds' => 300, 'active' => false, 'created_by' => 'Gaspard', 'created_at' => now(), 'updated_at' => now()],
            ['word' => 'idiot', 'seconds' => 7200, 'active' => true, 'created_by' => 'Gaspard', 'created_at' => now(), 'updated_at' => now()],
            ['word' => '!!!', 'seconds' => 60, 'active' => true, 'created_by' => 'Gaspard', 'created_at' => now(), 'updated_at' => now()], // sans lettre : ignoré
        ]);
        $this->as($bob)->postJson('/api/mp/hello')->assertOk();
        $this->as($bob)->postJson('/api/mp/chat', ['text' => 'J’aime la BANANE'])->assertCreated(); // mot autorisé pour le moment
        $this->as($bob)->postJson('/api/mp/chat', ['text' => 'cretinerie'])->assertCreated(); // pas le mot entier
        $this->as($bob)->postJson('/api/mp/chat', ['text' => '/cretin test'])->assertCreated(); // une commande n'est pas vérifiée
        $this->as($bob)->postJson('/api/mp/chat', ['text' => 'Espèce de CRÉTIN, idiot !'])->assertStatus(403)->assertJsonPath('banned', true);
        $u = User::where('pseudo', 'Bob')->first();
        $this->assertTrue($u->isBanned());
        $this->assertSame('Filtre du tchat', $u->banned_by);
        $this->assertStringContainsString('idiot', $u->ban_reason); // le ban le plus long des deux
        $this->assertTrue($u->banned_until->lessThan(now()->addMinutes(121)) && $u->banned_until->greaterThan(now()->addMinutes(119)));
        $this->assertSame(0, DB::table('mp_messages')->where('text', 'like', '%idiot%')->count());
        $this->assertSame(0, $u->tokens()->count());
        $this->assertSame(1, (int) DB::table('banned_words')->where('word', 'idiot')->value('hits'));
        $this->assertSame(1, DB::table('admin_logs')->where('action', 'mot_interdit')->count());

        // ban définitif : toujours le plus long
        $cara = $this->player('Cara');
        $this->as($cara)->postJson('/api/guild', ['name' => 'Les Loups', 'tag' => 'LOUP'])->assertCreated();
        $this->as($cara)->postJson('/api/guild/chat', ['text' => 'bonjour'])->assertCreated();
        $this->as($cara)->postJson('/api/guild/chat', ['text' => 'idiot, très gros mot'])->assertStatus(403);
        $this->assertSame(9999, User::where('pseudo', 'Cara')->first()->banned_until->year);
    }

    public function test_un_admin_est_bloque_sans_ban(): void
    {
        $g = $this->player('Gaspard');
        DB::table('banned_words')->insert(['word' => 'zut', 'seconds' => 600, 'active' => true, 'created_by' => 'Gaspard', 'created_at' => now(), 'updated_at' => now()]);
        $this->as($g)->postJson('/api/mp/hello')->assertOk();
        $this->as($g)->postJson('/api/mp/chat', ['text' => 'Zut alors'])->assertStatus(422)->assertJsonPath('blocked', true);
        $this->assertFalse(User::where('pseudo', 'Gaspard')->first()->isBanned());
        $this->assertSame('zut alors', ChatFilterController::norm('  Zut, alors !'));
    }

    public function test_les_mots_interdits_comptent_aussi_dans_les_lettres(): void
    {
        $g = $this->player('Gaspard');
        $eve = $this->player('Eve');
        $this->player('Fred');
        DB::table('banned_words')->insert(['word' => 'nul', 'seconds' => 600, 'active' => true, 'created_by' => 'Gaspard', 'created_at' => now(), 'updated_at' => now()]);
        $this->as($g)->postJson('/api/mail', ['to' => 'Fred', 'text' => 'T’es nul'])->assertStatus(422)->assertJsonPath('message', 'Lettre bloquée : il contient un mot interdit (« nul »). Tu es admin : pas de ban.');
        $this->as($eve)->postJson('/api/mail', ['to' => 'Fred', 'text' => 'nullement fâchée'])->assertCreated(); // pas le mot entier
        $this->as($eve)->postJson('/api/mail', ['to' => 'Fred', 'text' => '/nul'])->assertStatus(403); // dans une lettre, même ce qui commence par « / » est vérifié
        $u = User::where('pseudo', 'Eve')->first();
        $this->assertTrue($u->isBanned());
        $this->assertSame('Filtre du courrier', $u->banned_by);
        $this->assertStringContainsString('dans une lettre', $u->ban_reason);
        $this->assertSame(1, DB::table('mails')->count()); // la lettre interdite n'est pas arrivée
    }

    public function test_duree_libre_en_secondes(): void
    {
        $g = $this->player('Gaspard');
        $dan = $this->player('Dan');
        $this->as($g)->postJson('/api/admin/mots', ['word' => 'mince', 'seconds' => 10])->assertCreated()->assertJsonPath('words.0.seconds', 10);
        $this->as($g)->postJson('/api/admin/mots', ['word' => 'flute', 'seconds' => 3155760001])->assertStatus(422);
        $this->as($dan)->postJson('/api/mp/hello')->assertOk();
        $this->as($dan)->postJson('/api/mp/chat', ['text' => 'Mince !'])->assertStatus(403);
        $until = User::where('pseudo', 'Dan')->first()->banned_until;
        $this->assertTrue($until->lessThanOrEqualTo(now()->addSeconds(11)) && $until->greaterThan(now()->addSeconds(8)));
    }

    public function test_statistiques_des_joueurs(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($bob)->getJson('/api/admin/stats')->assertStatus(403);
        $this->as($bob)->postJson('/api/mp/hello')->assertOk();
        $this->as($bob)->postJson('/api/mp/sync', ['world' => 'plaines', 'state' => ['x' => 1, 'z' => 2, 'rot' => 0, 'hp' => 100, 'max' => 100]])->assertOk();
        DB::table('guests')->insert(['key' => str_repeat('a', 40), 'created_at' => now(), 'updated_at' => now(), 'last_seen_at' => now()]);
        $r = $this->as($g)->getJson('/api/admin/stats')->assertOk();
        $r->assertJsonPath('now.accounts', 1)->assertJsonPath('now.guests', 1)->assertJsonPath('now.total', 2)
            ->assertJsonPath('accounts.total', 2)->assertJsonPath('accounts.new_today', 2)->assertJsonPath('guests.total', 1)
            ->assertJsonPath('today.total', 2)->assertJsonPath('best.total', 2)->assertJsonPath('worlds.plaines', 1)->assertJsonPath('sessions', 1);
        // le record ne baisse pas quand des joueurs partent, et monte quand il y en a plus
        DB::table('mp_presence')->delete();
        $this->assertSame(['accounts' => 0, 'guests' => 1, 'total' => 1], PlayerStats::sample());
        $this->assertSame(2, (int) DB::table('online_peaks')->value('total'));
        DB::table('guests')->insert(['key' => str_repeat('b', 40), 'created_at' => now(), 'updated_at' => now(), 'last_seen_at' => now()]);
        DB::table('guests')->insert(['key' => str_repeat('c', 40), 'created_at' => now(), 'updated_at' => now(), 'last_seen_at' => now()]);
        PlayerStats::sample();
        $row = DB::table('online_peaks')->first();
        $this->assertSame(3, (int) $row->total);
        $this->assertSame(3, (int) $row->guests);
        $this->assertSame(1, (int) $row->accounts);
        $this->as($bob)->postJson('/api/mp/sync', ['world' => 'plaines', 'state' => ['x' => 1]])->assertOk();
        $this->as($g)->postJson('/api/mp/hello')->assertOk();
        $this->as($g)->postJson('/api/mp/sync', ['world' => 'plaines', 'state' => ['x' => 1]])->assertOk();
        PlayerStats::sample();
        $this->assertSame(5, (int) DB::table('online_peaks')->value('total'));
        $this->assertSame(2, (int) DB::table('online_peaks')->value('accounts')); // le record de comptes monte aussi
    }

    /** Tous les textes que les autres joueurs peuvent lire passent par le filtre (pas seulement le tchat et les lettres). */
    public function test_les_mots_interdits_comptent_dans_tous_les_textes_publics(): void
    {
        $token = $this->postJson('/api/register', ['pseudo' => 'Auteur', 'password' => 'secret1'])->json('token');
        $this->postJson('/api/register', ['pseudo' => 'Voisin', 'password' => 'secret1']);
        $u = User::where('pseudo', 'Auteur')->first();
        DB::table('banned_words')->insert(['word' => 'zut', 'seconds' => 60, 'active' => true, 'created_by' => 'Test', 'created_at' => now(), 'updated_at' => now()]);
        $bad = 'oh Zut alors';
        $sent = [
            ['contest/pet', ['name' => $bad, 'u' => 'chat', 'lvl' => 3]],
            ['guild', ['name' => $bad, 'tag' => 'ABC']],
            ['guild', ['name' => 'Gentils', 'tag' => 'ZUT']],
            ['mp/sessions', ['name' => $bad]],
            ['mp/trade/1', ['gold' => 0, 'power' => 0, 'note' => $bad]],
            ['radio', ['style' => 'calme', 'message' => $bad]],
            ['idees', ['text' => $bad]],
            ['village', ['name' => $bad]],
            ['galerie', ['data' => 'data:image/jpeg;base64,'.base64_encode("\xFF\xD8\xFF".str_repeat('a', 50)), 'caption' => $bad]],
            ['guestbook', ['pseudo' => 'Voisin', 'text' => $bad]],
            ['motsol', ['world' => 'ile_depart', 'x' => 1, 'z' => 1, 'text' => $bad]],
            ['annonces', ['kind' => 'ami', 'text' => $bad]],
            ['rentals', ['uid' => 'a', 'name' => $bad, 'price' => 5]],
        ];
        foreach ($sent as [$url, $body]) {
            $this->app['auth']->forgetGuards();
            $r = $this->flushHeaders()->withToken($token)->postJson('/api/'.$url, $body);
            $this->assertSame(403, $r->status(), $url.' : '.$r->content());
            $u->refresh();
            $this->assertSame('Filtre des textes', $u->banned_by);
            $this->assertStringContainsString('dans un texte que les autres peuvent lire', $u->ban_reason);
            $u->forceFill(['banned_until' => null, 'ban_reason' => null])->save();
            $token = $u->createToken('game')->plainTextToken;
        }
        $u->forceFill(['is_admin' => true])->save();
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->postJson('/api/idees', ['text' => $bad])->assertStatus(422)->assertJsonFragment(['message' => 'Texte bloqué : il contient un mot interdit (« zut »). Tu es admin : pas de ban.']);
        $this->assertDatabaseCount('suggestions', 0);
    }
}
