<?php

namespace Tests\Feature;

use App\Http\Controllers\TournamentController;
use App\Models\User;
use App\Support\Perms;
use App\Support\Pseudos;
use App\Support\SaveRead;
use App\Support\WebPush;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** Les failles et les bugs trouvés pendant la chasse du 22 décembre : chacun a son test, pour qu'il ne revienne pas. */
class FaillesTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo, ?array $save = null): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->assertCreated()->json('token');
        if ($save) {
            $this->rich($pseudo, $save);
        }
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

    private function king(string $pseudo): string
    {
        $t = $this->player($pseudo);
        DB::table('users')->where('pseudo', $pseudo)->update(['is_king' => true]);

        return $t;
    }

    private function village(string $chef, string ...$others): int
    {
        $v = DB::table('villages')->insertGetId(['name' => 'Port', 'owner_id' => $this->id($chef), 'created_at' => now(), 'updated_at' => now()]);
        foreach ([$chef, ...$others] as $i => $p) {
            DB::table('village_members')->insert(['village_id' => $v, 'user_id' => $this->id($p), 'slot' => $i, 'created_at' => now(), 'updated_at' => now()]);
        }

        return $v;
    }

    public function test_un_chef_qui_supprime_son_compte_n_efface_pas_la_guilde_ni_le_village(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($a)->postJson('/api/guild', ['name' => 'Les Loups', 'tag' => 'LOUP'])->assertCreated();
        $this->as($b)->postJson('/api/guild/join', ['tag' => 'LOUP'])->assertOk();
        DB::table('guilds')->update(['bank' => 777]);
        $this->village('Alice', 'Bob');

        $this->as($a)->deleteJson('/api/account', ['password' => 'secret1'])->assertOk();
        $this->emptyTrash();

        $this->as($b)->getJson('/api/guild')->assertJsonPath('guild.owner', true)->assertJsonPath('guild.bank', 777);
        $this->as($b)->getJson('/api/village')->assertJsonPath('village.owner', $this->id('Bob'));
        // le dernier qui part ferme tout ; un joueur sans guilde ni village peut partir aussi
        $c = $this->player('Chloe');
        $this->as($b)->deleteJson('/api/account', ['password' => 'secret1'])->assertOk();
        $this->as($c)->deleteJson('/api/account', ['password' => 'secret1'])->assertOk();
        $this->emptyTrash();
        $this->assertSame([0, 0, 0], [DB::table('guilds')->count(), DB::table('villages')->count(), DB::table('users')->count()]);
    }

    public function test_supprimer_un_compte_rend_leur_argent_et_leurs_objets_aux_autres(): void
    {
        $g = $this->player('Gaspard');
        $this->player('Triche');
        $b = $this->player('Bob');
        [$t, $bob] = [$this->id('Triche'), $this->id('Bob')];
        DB::table('auctions')->insert(['seller_id' => $t, 'seller_pseudo' => 'Triche', 'kind' => 'ore', 'key' => 'fer', 'qty' => 1, 'label' => 'Fer', 'start_price' => 1, 'bid' => 500, 'bidder_id' => $bob, 'bidder_pseudo' => 'Bob', 'ends_at' => now()->addHour(), 'created_at' => now(), 'updated_at' => now()]);
        $loan = ['days' => 1, 'due_at' => now()->addDay(), 'created_at' => now(), 'updated_at' => now()];
        DB::table('loans')->insert(['lender_id' => $bob, 'borrower_id' => $t, 'amount' => 90, 'status' => 'active', 'repaid' => 40, 'lender_pending' => 40, 'borrower_claimed' => true] + $loan);
        DB::table('loans')->insert(['lender_id' => $t, 'borrower_id' => $bob, 'amount' => 60, 'status' => 'active', 'borrower_claimed' => false] + $loan);
        DB::table('shared_chests')->insert(['a_id' => min($t, $bob), 'b_id' => max($t, $bob), 'created_at' => now(), 'updated_at' => now(), 'items' => json_encode([
            ['kind' => 'weapon', 'key' => 'epee', 'level' => 7, 'qty' => 2, 'label' => 'Épée', 'by' => 'Bob'],
            ['kind' => 'mount', 'key' => 'loup_dore', 'level' => 4, 'qty' => 1, 'label' => '', 'by' => 'Bob'],
        ])]);
        $chloe = $this->id('Gaspard');
        DB::table('shared_chests')->insert(['a_id' => $chloe, 'b_id' => $t, 'items' => '[]', 'created_at' => now(), 'updated_at' => now()]);

        $this->as($g)->postJson('/api/admin/user/Triche/delete')->assertOk();
        $this->emptyTrash();

        $mails = collect($this->as($b)->getJson('/api/mail')->json('mails'));
        $this->assertEqualsCanonicalizing([500, 40, 60, 0], $mails->pluck('gold')->all());
        $this->assertSame('loup_dore*4', $mails->firstWhere('gold', 0)['items'][0]['key']);
        $this->as($b)->postJson('/api/gifts/claim')->assertJsonPath('items', [['kind' => 'weapon', 'key' => 'epee', 'level' => 7, 'qty' => 2]]);
        $this->assertSame(1, DB::table('admin_gifts')->count()); // rien pour un coffre vide
    }

    public function test_une_partie_truquee_ne_casse_plus_les_classements(): void
    {
        $g = $this->player('Gaspard');
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $week = (int) now()->format('oW');
        $bad = ['level' => '1e999', 'gold' => '1e999', 'power' => '1e999', 'xp' => '1e999', 'ores' => ['fer' => '1e999'], 'wstock' => ['epee' => ['1' => '1e999', '2' => []]], 'tower' => 'x',
            'race' => ['sol' => ['best' => 5, 'mount' => ['a']], 'ciel' => 'x'], 'fishWeek' => ['week' => $week, 'kg' => '1e999', 'fish' => ['a']]];
        $this->as($a)->putJson('/api/save', ['save' => $bad, 'saved_at' => 10])->assertOk();
        $this->as($b)->putJson('/api/save', ['save' => ['level' => 3, 'gold' => 20, 'fishWeek' => ['week' => $week, 'kg' => 2.5, 'fish' => 'carpe']], 'saved_at' => 10])->assertOk();
        $v = $this->village('Alice', 'Bob');

        $this->getJson('/api/leaderboard')->assertOk()->assertJsonPath('gold.0', ['pseudo' => 'Bob', 'value' => 20])->assertJsonPath('fish_week.0.pseudo', 'Bob')->assertJsonPath('race_sol.0.mount', '');
        $this->getJson('/api/legends')->assertOk();
        $this->as($b)->getJson("/api/village/$v/board")->assertOk()->assertJsonPath('gold.0.pseudo', 'Bob');
        $this->as($g)->getJson('/api/admin/users')->assertOk()->assertJsonPath('users.1.gold', 0);
        $this->as($g)->getJson('/api/admin/objets')->assertOk()->assertJsonPath('gold', 20);
        $this->as($g)->getJson('/api/admin/suspects')->assertOk();
        $this->as($b)->getJson('/api/carte?pseudo=Alice')->assertOk();
        $this->assertSame([0.0, 0.0, SaveRead::MAX, 'abc', ''], [SaveRead::num('1e999'), SaveRead::num(-5), SaveRead::num(1e40), SaveRead::text('abcdef', 3), SaveRead::text(['a'])]);
    }

    public function test_un_nombre_infini_ne_paie_rien_et_n_abime_pas_la_partie(): void
    {
        $a = $this->player('Alice', ['gold' => '1e999', 'ores' => ['fer' => '1e999']]);
        $this->player('Bob');
        $before = DB::table('game_saves')->where('user_id', $this->id('Alice'))->value('data');
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'gold' => 10])->assertStatus(409)->assertJsonPath('message', 'Tu n’as pas assez d’argent.');
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'items' => [['kind' => 'ore', 'key' => 'fer', 'qty' => 1]]])->assertStatus(409);
        $this->assertSame([$before, 0], [DB::table('game_saves')->where('user_id', $this->id('Alice'))->value('data'), DB::table('mails')->count()]);
    }

    public function test_un_roi_qui_perd_ses_pouvoirs_perd_aussi_les_comptes_ouverts(): void
    {
        $g = $this->player('Gaspard');
        $this->player('Bob');
        $open = fn (string $king) => $this->as($king)->postJson('/api/admin/user/Bob/login')->assertOk()->json('token');
        $dead = fn (string $t) => $this->as($t)->getJson('/api/me')->assertStatus(401);

        $reine = $this->king('Reine');
        $t = $open($reine);
        $this->as($t)->getJson('/api/me')->assertOk()->assertJsonPath('pseudo', 'Bob');
        $this->as($g)->postJson('/api/admin/user/Reine/king', ['king' => false])->assertOk();
        $dead($t);

        $this->as($g)->postJson('/api/admin/user/Reine/king', ['king' => true])->assertOk();
        $t = $open($reine);
        $this->as($reine)->postJson('/api/admin/abdicate')->assertOk();
        $dead($t);

        $this->as($g)->postJson('/api/admin/user/Reine/king', ['king' => true])->assertOk();
        $t = $open($reine);
        $this->as($g)->postJson('/api/admin/user/Reine/admin', ['admin' => false])->assertOk();
        $dead($t);

        // il change de pseudo : ses comptes ouverts se ferment aussi (le jeton porte l'ancien nom)
        $this->as($g)->postJson('/api/admin/user/Reine/king', ['king' => true])->assertOk();
        $t = $open($reine);
        $this->as($reine)->putJson('/api/account/pseudo', ['pseudo' => 'Reinette', 'password' => 'secret1'])->assertOk();
        $dead($t);

        // Bob devient roi : la reine n'est plus sur son compte
        $t = $open($reine);
        $this->as($g)->postJson('/api/admin/user/Bob/king', ['king' => true])->assertOk();
        $dead($t);
    }

    public function test_un_roi_ne_peut_pas_prendre_le_compte_d_un_joueur_avec_un_email(): void
    {
        $r = $this->king('Reine');
        $this->player('Bob');
        $t = $this->as($r)->postJson('/api/admin/user/Bob/login')->json('token');
        $this->as($t)->postJson('/api/account/email', ['email' => 'voleur@example.com'])->assertStatus(403);
        $this->as($t)->postJson('/api/account/email/verify', ['code' => '123456'])->assertStatus(403);
        $this->assertSame(0, DB::table('email_codes')->count());
    }

    public function test_les_pseudos_des_chefs_sont_reserves(): void
    {
        config(['services.game.admins' => ['Gaspard', 'Carl']]);
        $g = $this->player('Gaspard');
        foreach (['Carl', 'carl', 'gaspard', 'Gаspard', 'Gaspard_', 'Gàspard'] as $faux) { // le 4e a un « а » russe
            $this->postJson('/api/register', ['pseudo' => $faux, 'password' => 'secret1'])->assertStatus(422)
                ->assertJsonPath('message', fn ($m) => in_array($m, ['Ce pseudo est réservé.', 'Ce pseudo est déjà pris'], true)); // MySQL ne fait pas la différence entre « gaspard » et « Gaspard »
        }
        $b = $this->player('Bob');
        $this->postJson('/api/register', ['pseudo' => 'BOB', 'password' => 'secret1'])->assertStatus(422)->assertJsonPath('message', 'Ce pseudo est déjà pris');
        $this->as($b)->putJson('/api/account/pseudo', ['pseudo' => 'Gaspard-', 'password' => 'secret1'])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/user/Bob/pseudo', ['pseudo' => 'gaspard_'])->assertStatus(422);
        $this->as($g)->deleteJson('/api/account', ['password' => 'secret1'])->assertStatus(422); // le pseudo de Gaspard ne se libère jamais
        $this->assertTrue(Pseudos::fixed(User::where('pseudo', 'Gaspard')->first()));
    }

    public function test_les_admins_ne_bloquent_pas_leurs_chefs(): void
    {
        $g = $this->player('Gaspard');
        $r = $this->king('Reine');
        $this->king('Duc');
        $m = $this->player('Modo');
        $this->player('Modo2');
        DB::table('users')->whereIn('pseudo', ['Modo', 'Modo2'])->update(['is_admin' => true]);
        foreach ([[$m, 'Gaspard'], [$m, 'Reine'], [$m, 'Modo2'], [$r, 'Gaspard'], [$r, 'Duc']] as [$who, $target]) {
            $this->as($who)->postJson("/api/admin/user/$target/notice", ['message' => 'bloqué'])->assertStatus(403);
        }
        $this->as($r)->postJson('/api/admin/user/Modo/notice', ['message' => 'viens me voir'])->assertOk();
        $this->as($g)->postJson('/api/admin/user/Reine/notice', ['message' => 'viens me voir'])->assertOk();
        // un roi ne change pas le pseudo d'un autre roi ; Gaspard, oui
        $this->as($r)->postJson('/api/admin/user/Duc/pseudo', ['pseudo' => 'Bouffon'])->assertStatus(422)->assertJsonPath('message', 'Seul Gaspard peut changer le pseudo d’un roi.');
        $this->as($g)->postJson('/api/admin/user/Duc/pseudo', ['pseudo' => 'Baron'])->assertOk();
    }

    public function test_le_village_respecte_les_droits_et_les_mots_interdits(): void
    {
        $a = $this->player('Alice', ['gold' => 100, 'ores' => ['fer' => 5]]);
        $b = $this->player('Bob', ['gold' => 100]);
        $v = $this->village('Alice', 'Bob');
        $iron = ['kind' => 'ore', 'key' => 'fer', 'level' => 1, 'qty' => 2];
        $stall = ['slot' => 0, 'items' => [$iron + ['price' => 3]]];
        $buy = ['village' => $v, 'slot' => 0, 'idx' => 0, 'qty' => 1];
        $perm = fn (string $p, ?array $acts, ?array $items = null) => DB::table('users')->where('pseudo', $p)->update(['blocked' => $acts ? json_encode($acts) : null, 'blocked_items' => $items ? json_encode($items) : null]);

        $perm('Alice', ['vendre', 'donner', 'tchat']);
        $this->as($a)->postJson('/api/village/stall', $stall)->assertStatus(403)->assertJsonPath('blocked', 'vendre');
        $this->as($a)->postJson('/api/village/deposit', ['gold' => 5, 'items' => []])->assertStatus(403)->assertJsonPath('blocked', 'donner');
        $this->as($a)->postJson('/api/village/chat', ['text' => 'coucou'])->assertStatus(403)->assertJsonPath('blocked', 'tchat');
        $perm('Alice', null, ['vendre' => ['ore:fer'], 'donner' => ['ore:*']]);
        $this->as($a)->postJson('/api/village/stall', $stall)->assertStatus(403);
        $this->as($a)->postJson('/api/village/deposit', ['gold' => 0, 'items' => [$iron]])->assertStatus(403);
        $perm('Alice', null);
        $this->as($a)->postJson('/api/village/stall', $stall)->assertCreated();
        $perm('Bob', ['acheter']);
        $this->as($b)->postJson('/api/village/stall/buy', $buy)->assertStatus(403);
        $perm('Bob', null, ['acheter' => ['ore:fer']]);
        $this->as($b)->postJson('/api/village/stall/buy', $buy)->assertStatus(403);
        $perm('Bob', null);
        $this->as($b)->postJson('/api/village/stall/buy', $buy)->assertOk();
        $this->assertEquals(97, $this->saved('Bob')['gold']);

        DB::table('banned_words')->insert(['word' => 'vilain mot', 'created_by' => 'Gaspard', 'seconds' => 60, 'active' => true, 'created_at' => now(), 'updated_at' => now()]);
        $this->as($b)->postJson('/api/village/chat', ['text' => 'un Vilain  mot !'])->assertStatus(403)->assertJsonPath('banned', true);
        $this->assertSame([0, 'Mot interdit dans le tchat du village : « vilain mot »'], [DB::table('village_messages')->count(), User::find($this->id('Bob'))->ban_reason]);
    }

    public function test_on_ne_change_plus_le_niveau_d_un_animal_en_trichant_sur_sa_cle(): void
    {
        $a = $this->player('Alice', ['pets' => [['uid' => 1, 'u' => 'origine', 'lvl' => 1]]]);
        $this->player('Bob');
        $this->village('Alice');
        DB::table('friendships')->insert(['user_id' => $this->id('Alice'), 'friend_id' => $this->id('Bob'), 'status' => 'accepted', 'created_at' => now(), 'updated_at' => now()]);
        foreach (['origine*1', '<img src=x>'] as $key) {
            $pet = ['kind' => 'pet', 'key' => $key, 'level' => 50, 'qty' => 1];
            $this->as($a)->postJson('/api/coffre/Bob/put', $pet)->assertStatus(422);
            $this->as($a)->postJson('/api/village/deposit', ['gold' => 0, 'items' => [$pet]])->assertStatus(422);
            $this->as($a)->postJson('/api/village/stall', ['slot' => 0, 'items' => [$pet + ['price' => 1]]])->assertStatus(422);
        }
        $this->assertCount(1, $this->saved('Alice')['pets']);
    }

    public function test_un_animal_interdit_le_reste_meme_avec_une_autre_apparence(): void
    {
        foreach (['loup', 'loup*4', 'loup_dore', 'loup_dore_nuit_ombre', 'loup_pwd013', 'loup_dore_pw0dd3_lk01a', 'loup_lk01ah1w2'] as $key) {
            $this->assertSame('mount:loup', Perms::itemId('mount', $key));
        }
        $this->assertSame(['weapon:epee_ombre', 'pet:feu'], [Perms::itemId('weapon', 'epee_ombre'), Perms::itemId('pet', 'feu_dore*3')]);
    }

    public function test_le_prix_du_tournoi_une_seule_fois_meme_avec_deux_clics(): void
    {
        $a = $this->player('Alice');
        $this->travelTo('2026-12-05 20:00:00');
        $me = ['id' => $this->id('Alice'), 'pseudo' => 'Alice', 'level' => 1];
        $t = DB::table('tournaments')->insertGetId(['week' => TournamentController::week(), 'forced' => true, 'bracket' => json_encode(['players' => [$me, ['id' => 0, 'pseudo' => 'Bot', 'level' => 1]], 'rounds' => [[[0, 1, 0]]]]), 'created_at' => now(), 'updated_at' => now()]);
        DB::table('tournament_players')->insert(['tournament_id' => $t, 'user_id' => $me['id'], 'pseudo' => 'Alice', 'level' => 1, 'created_at' => now(), 'updated_at' => now()]);
        // l'autre clic passe juste après la vérification du premier
        $race = true;
        DB::listen(function ($q) use (&$race, $t) {
            if ($race && str_starts_with($q->sql, 'select') && str_contains($q->sql, 'tournament_players')) {
                $race = false;
                DB::table('tournament_players')->where('tournament_id', $t)->update(['claimed' => true]);
            }
        });
        $this->as($a)->postJson('/api/tournoi/claim')->assertStatus(409)->assertJsonMissingPath('gold');
        $this->assertFalse($race);
        DB::table('tournament_players')->update(['claimed' => false]);
        $this->as($a)->postJson('/api/tournoi/claim')->assertOk()->assertJsonPath('gold', TournamentController::GOLD_WIN);
        $this->as($a)->postJson('/api/tournoi/claim')->assertStatus(409);
    }

    public function test_les_notifications_ne_partent_que_vers_les_vrais_services(): void
    {
        $a = $this->player('Alice');
        foreach (['https://evil.example/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com.evil.example/x', 'https://fcm.googleapis.com:8080/x', 'https://x@fcm.googleapis.com/x', 'https://evilgoogle.com/x'] as $e) {
            $this->assertFalse(WebPush::trusted($e), $e);
        }
        $this->as($a)->postJson('/api/push/abonner', ['endpoint' => 'https://evil.example/x'])->assertStatus(422);
        for ($i = 0; $i < 12; $i++) {
            $this->as($a)->postJson('/api/push/abonner', ['endpoint' => 'https://fcm.googleapis.com/fcm/send/'.$i])->assertOk();
        }
        $this->assertSame(10, DB::table('push_subscriptions')->count());
        // une mauvaise adresse enregistrée avant : jamais appelée, et oubliée
        DB::table('push_subscriptions')->delete();
        DB::table('push_subscriptions')->insert(['hash' => 'x', 'user_id' => $this->id('Alice'), 'endpoint' => 'https://evil.example/x', 'created_at' => now(), 'updated_at' => now()]);
        Http::fake();
        $this->assertSame(0, WebPush::send(User::find($this->id('Alice'))));
        Http::assertNothingSent();
        $this->assertSame(0, DB::table('push_subscriptions')->count());
    }

    public function test_un_nom_de_monde_ne_peut_pas_contenir_de_code(): void
    {
        $a = $this->player('Alice');
        $this->as($a)->postJson('/api/mp/sync', ['world' => '<b>x</b>'])->assertStatus(422);
        foreach (['plaines', 'base@12', 'maison_1@v3', 'plaines#123'] as $w) {
            $this->as($a)->postJson('/api/mp/sync', ['world' => $w])->assertOk();
        }
    }
}
