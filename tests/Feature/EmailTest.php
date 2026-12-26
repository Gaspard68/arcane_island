<?php

namespace Tests\Feature;

use App\Mail\GameCode;
use App\Models\User;
use App\Support\EmailCodes;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Mail\MailManager;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** Email du compte (confirmé par un code) et mot de passe oublié. */
class EmailTest extends TestCase
{
    use RefreshDatabase;

    /** @var array<int, string> derniers codes envoyés, par adresse */
    private array $codes = [];

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
    }

    private function player(string $pseudo, array $extra = []): string
    {
        $this->travel(7)->seconds(); // limite d'inscriptions (10 par minute)
        $token = $this->flushHeaders()->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'] + $extra)->assertCreated()->json('token');
        $this->app['auth']->forgetGuards();

        return $token;
    }

    private function as(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($token);
    }

    private function guest(): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders();
    }

    /** Le dernier code envoyé à cette adresse (lu dans l'email). */
    private function codeFor(string $email, string $purpose = 'verify'): string
    {
        $mail = Mail::sent(GameCode::class, fn (GameCode $m) => $m->hasTo($email) && $m->purpose === $purpose)->last();
        $this->assertNotNull($mail, "aucun email « $purpose » pour $email");

        return $mail->code;
    }

    /** Relie un email à un compte (code envoyé puis tapé). */
    private function link(string $token, string $email): void
    {
        $this->travel(61)->seconds();
        $this->as($token)->postJson('/api/account/email', ['email' => $email])->assertOk()->assertJsonPath('pending', mb_strtolower($email));
        $this->as($token)->postJson('/api/account/email/verify', ['code' => $this->codeFor(mb_strtolower($email))])->assertOk();
    }

    public function test_relier_un_email_avec_le_code_recu(): void
    {
        $t = $this->player('Alice');
        $this->as($t)->getJson('/api/me')->assertJsonPath('email', null)->assertJsonPath('email_pending', null);

        $this->as($t)->postJson('/api/account/email', ['email' => '  Alice@Exemple.FR '])->assertOk()->assertJsonPath('pending', 'alice@exemple.fr');
        Mail::assertSent(GameCode::class, fn (GameCode $m) => $m->hasTo('alice@exemple.fr') && $m->email === 'alice@exemple.fr' && $m->pseudo === 'Alice' && preg_match('/^\d{6}$/', $m->code));
        // pas encore relié : il attend son code
        $this->as($t)->getJson('/api/me')->assertJsonPath('email', null)->assertJsonPath('email_pending', 'alice@exemple.fr');
        $this->assertDatabaseMissing('email_codes', ['code_hash' => $this->codeFor('alice@exemple.fr')]); // jamais gardé en clair

        $this->as($t)->postJson('/api/account/email/verify', ['code' => ' '.$this->codeFor('alice@exemple.fr').' '])->assertOk()->assertJsonPath('email', 'alice@exemple.fr');
        $this->as($t)->getJson('/api/me')->assertJsonPath('email', 'alice@exemple.fr')->assertJsonPath('email_pending', null);
        $this->assertNotNull(User::where('pseudo', 'Alice')->first()->email_verified_at);
        // le code ne sert qu'une fois
        $this->as($t)->postJson('/api/account/email/verify', ['code' => $this->codeFor('alice@exemple.fr')])->assertStatus(422);
        // c'est déjà son email
        $this->travel(61)->seconds();
        $this->as($t)->postJson('/api/account/email', ['email' => 'alice@exemple.fr'])->assertStatus(422)->assertJsonPath('message', 'C’est déjà ton email.');
        // la connexion donne aussi l'email
        $this->guest()->postJson('/api/login', ['pseudo' => 'Alice', 'password' => 'secret1'])->assertOk()->assertJsonPath('email', 'alice@exemple.fr');
    }

    public function test_email_invalide_vide_ou_deja_pris(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        foreach (['', 'pas-un-email', str_repeat('a', 120).'@x.fr'] as $bad) {
            $this->as($a)->postJson('/api/account/email', ['email' => $bad])->assertStatus(422);
        }
        $this->link($a, 'alice@exemple.fr');
        $this->travel(61)->seconds();
        $this->as($b)->postJson('/api/account/email', ['email' => 'ALICE@exemple.fr'])->assertStatus(422)->assertJsonPath('message', 'Cette adresse est déjà reliée à un autre compte.');
        Mail::assertSentCount(1);
    }

    public function test_deux_comptes_demandent_la_meme_adresse_le_premier_qui_confirme_la_garde(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($a)->postJson('/api/account/email', ['email' => 'meme@exemple.fr'])->assertOk();
        $codeA = $this->codeFor('meme@exemple.fr');
        $this->as($b)->postJson('/api/account/email', ['email' => 'meme@exemple.fr'])->assertOk();
        $codeB = $this->codeFor('meme@exemple.fr');
        $this->as($b)->postJson('/api/account/email/verify', ['code' => $codeB])->assertOk();
        $this->as($a)->postJson('/api/account/email/verify', ['code' => $codeA])->assertStatus(422)->assertJsonPath('message', 'Cette adresse est déjà reliée à un autre compte.');
    }

    public function test_une_vieille_adresse_jamais_confirmee_ne_bloque_pas(): void
    {
        User::forceCreate(['pseudo' => 'Ancien', 'name' => 'Ancien', 'email' => 'vieux@exemple.fr', 'password' => 'x']);
        $t = $this->player('Alice');
        $this->link($t, 'vieux@exemple.fr');
        $this->assertNull(User::where('pseudo', 'Ancien')->value('email'));
        $this->assertSame('vieux@exemple.fr', User::where('pseudo', 'Alice')->value('email'));
    }

    public function test_attendre_une_minute_avant_un_nouveau_code(): void
    {
        $t = $this->player('Alice');
        $this->as($t)->postJson('/api/account/email', ['email' => 'a@exemple.fr'])->assertOk();
        $this->travel(20)->seconds();
        $this->as($t)->postJson('/api/account/email', ['email' => 'b@exemple.fr'])->assertStatus(429)->assertJsonPath('message', 'Attends 40 s avant de redemander un code.');
        $this->travel(41)->seconds();
        $this->as($t)->postJson('/api/account/email', ['email' => 'b@exemple.fr'])->assertOk();
        // seul le dernier code marche
        $this->as($t)->postJson('/api/account/email/verify', ['code' => $this->codeFor('a@exemple.fr')])->assertStatus(422);
        $this->as($t)->postJson('/api/account/email/verify', ['code' => $this->codeFor('b@exemple.fr')])->assertOk()->assertJsonPath('email', 'b@exemple.fr');
    }

    public function test_code_faux_cinq_essais_puis_perime(): void
    {
        $t = $this->player('Alice');
        $this->as($t)->postJson('/api/account/email/verify', ['code' => '123456'])->assertStatus(422)->assertJsonPath('message', 'Ce code n’est plus valable : demande un nouveau code.');
        $this->as($t)->postJson('/api/account/email/verify', [])->assertStatus(422)->assertJsonValidationErrors('code');
        $this->as($t)->postJson('/api/account/email', ['email' => 'a@exemple.fr'])->assertOk();
        $good = $this->codeFor('a@exemple.fr');
        $bad = $good === '000000' ? '111111' : '000000';
        $msgs = [];
        for ($i = 0; $i < 5; $i++) {
            $msgs[] = $this->as($t)->postJson('/api/account/email/verify', ['code' => $bad])->assertStatus(422)->json('message');
        }
        $this->assertSame(['Code incorrect. Il te reste 4 essais.', 'Code incorrect. Il te reste 3 essais.', 'Code incorrect. Il te reste 2 essais.', 'Code incorrect. Il te reste 1 essai.', 'Trop d’essais : demande un nouveau code.'], $msgs);
        // même le bon code ne marche plus
        $this->as($t)->postJson('/api/account/email/verify', ['code' => $good])->assertStatus(422);

        // un code de plus de 15 minutes ne marche plus
        $this->travel(61)->seconds();
        $this->as($t)->postJson('/api/account/email', ['email' => 'a@exemple.fr'])->assertOk();
        $this->travel(16)->minutes();
        $this->as($t)->getJson('/api/me')->assertJsonPath('email_pending', null);
        $this->as($t)->postJson('/api/account/email/verify', ['code' => $this->codeFor('a@exemple.fr')])->assertStatus(422)->assertJsonPath('message', 'Ce code n’est plus valable : demande un nouveau code.');
    }

    public function test_les_codes_sont_bien_au_hasard_30_essais(): void
    {
        $t = $this->player('Alice');
        $seen = [];
        for ($i = 0; $i < 30; $i++) {
            $this->travel(61)->seconds();
            $this->app['cache']->store()->clear(); // limite de 10 emails par heure
            $this->as($t)->postJson('/api/account/email', ['email' => "a$i@exemple.fr"])->assertOk();
            $code = $this->codeFor("a$i@exemple.fr");
            $this->assertMatchesRegularExpression('/^\d{6}$/', $code);
            $seen[$code] = true;
        }
        $this->assertGreaterThan(25, count($seen));
    }

    public function test_enlever_son_email(): void
    {
        $t = $this->player('Alice');
        $this->link($t, 'alice@exemple.fr');
        $this->as($t)->deleteJson('/api/account/email', [])->assertStatus(422)->assertJsonValidationErrors('password');
        $this->as($t)->deleteJson('/api/account/email', ['password' => 'faux'])->assertStatus(422)->assertJsonPath('message', 'Mot de passe incorrect.');
        $this->as($t)->deleteJson('/api/account/email', ['password' => 'secret1'])->assertOk();
        $this->as($t)->getJson('/api/me')->assertJsonPath('email', null);
        $this->assertDatabaseCount('email_codes', 0);
        $this->guest()->postJson('/api/password/forgot', ['login' => 'Alice'])->assertStatus(422);
    }

    public function test_email_a_l_inscription(): void
    {
        $this->guest()->postJson('/api/register', ['pseudo' => 'Alice', 'password' => 'secret1', 'email' => 'Alice@Exemple.fr'])
            ->assertCreated()->assertJsonPath('email', null)->assertJsonPath('email_pending', 'alice@exemple.fr')->assertJsonMissingPath('email_error');
        $t = $this->guest()->postJson('/api/login', ['pseudo' => 'Alice', 'password' => 'secret1'])->json('token');
        $this->as($t)->postJson('/api/account/email/verify', ['code' => $this->codeFor('alice@exemple.fr')])->assertOk();

        // adresse déjà reliée : le compte n'est pas créé
        $this->travel(7)->seconds();
        $this->guest()->postJson('/api/register', ['pseudo' => 'Bob', 'password' => 'secret1', 'email' => 'alice@exemple.fr'])->assertStatus(422)->assertJsonValidationErrors('email');
        $this->assertDatabaseMissing('users', ['pseudo' => 'Bob']);
        // adresse invalide
        $this->guest()->postJson('/api/register', ['pseudo' => 'Bob', 'password' => 'secret1', 'email' => 'nimporte'])->assertStatus(422)->assertJsonPath('errors.email.0', 'Adresse email invalide');
        // sans email : comme avant
        $this->guest()->postJson('/api/register', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertCreated()->assertJsonPath('email_pending', null);
    }

    public function test_email_qui_ne_part_pas(): void
    {
        // un vrai serveur SMTP injoignable : l'envoi échoue
        Mail::swap(new MailManager($this->app));
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => '127.0.0.1', 'mail.mailers.smtp.port' => 1, 'mail.mailers.smtp.timeout' => 1]);

        $r = $this->guest()->postJson('/api/register', ['pseudo' => 'Alice', 'password' => 'secret1', 'email' => 'alice@exemple.fr'])->assertCreated();
        $r->assertJsonPath('email_error', 'L’email n’a pas pu partir. Réessaie dans quelques minutes.')->assertJsonPath('email_pending', null);
        $this->assertDatabaseCount('email_codes', 0);
        $t = $r->json('token');
        $this->as($t)->postJson('/api/account/email', ['email' => 'alice@exemple.fr'])->assertStatus(503);

        // mot de passe oublié avec un email confirmé, mais le serveur d'emails est en panne
        User::where('pseudo', 'Alice')->first()->forceFill(['email' => 'alice@exemple.fr', 'email_verified_at' => now()])->save();
        $this->guest()->postJson('/api/password/forgot', ['login' => 'Alice'])->assertStatus(503);
    }

    public function test_mot_de_passe_oublie_par_pseudo_puis_par_email_30_fois(): void
    {
        $t = $this->player('Alice');
        $this->link($t, 'alice@exemple.fr');
        $other = $this->player('Bob'); // un autre appareil connecté sera déconnecté
        for ($i = 0; $i < 30; $i++) {
            $this->travel(61)->seconds();
            $this->app['cache']->store()->clear();
            $login = $i % 2 ? 'ALICE@exemple.fr' : 'alice';
            $this->guest()->postJson('/api/password/forgot', ['login' => $login])->assertOk()->assertJsonPath('sent_to', 'al•••@ex•••.fr');
            $code = $this->codeFor('alice@exemple.fr', 'reset');
            $new = 'nouveau'.$i;
            $this->guest()->postJson('/api/password/reset', ['login' => $login, 'code' => $code, 'password' => $new])->assertOk()->assertJsonPath('pseudo', 'Alice');
            $this->guest()->postJson('/api/login', ['pseudo' => 'Alice', 'password' => $new])->assertOk();
            $this->guest()->postJson('/api/password/reset', ['login' => $login, 'code' => $code, 'password' => 'encore'])->assertStatus(422); // une seule fois
        }
        // l'ancien mot de passe ne marche plus, les appareils connectés avant sont déconnectés
        $this->guest()->postJson('/api/login', ['pseudo' => 'Alice', 'password' => 'secret1'])->assertStatus(422);
        $this->as($t)->getJson('/api/me')->assertStatus(401);
        $this->as($other)->getJson('/api/me')->assertOk(); // Bob n'est pas touché
    }

    public function test_mot_de_passe_oublie_cas_d_erreur(): void
    {
        $t = $this->player('Alice');
        $this->player('SansEmail');
        $this->link($t, 'alice@exemple.fr');

        $this->guest()->postJson('/api/password/forgot', [])->assertStatus(422)->assertJsonValidationErrors('login');
        $this->guest()->postJson('/api/password/forgot', ['login' => 'Personne'])->assertStatus(404)->assertJsonPath('message', 'Aucun compte avec ce pseudo.');
        // par email, on ne dit pas si l'adresse existe
        $this->guest()->postJson('/api/password/forgot', ['login' => 'inconnu@exemple.fr'])->assertOk()->assertJsonPath('sent_to', null);
        $this->travel(1)->minutes();
        $this->guest()->postJson('/api/password/forgot', ['login' => 'SansEmail'])->assertStatus(422)->assertJsonPath('message', 'Ce compte n’a pas d’email confirmé : demande de l’aide à un admin.');

        $this->guest()->postJson('/api/password/forgot', ['login' => 'Alice'])->assertOk();
        $this->guest()->postJson('/api/password/forgot', ['login' => 'Alice'])->assertStatus(429);
        $code = $this->codeFor('alice@exemple.fr', 'reset');

        $this->guest()->postJson('/api/password/reset', ['login' => 'Alice', 'code' => $code])->assertStatus(422)->assertJsonValidationErrors('password');
        $this->guest()->postJson('/api/password/reset', ['login' => 'Alice', 'code' => $code, 'password' => 'abc'])->assertStatus(422)->assertJsonPath('errors.password.0', 'Nouveau mot de passe : 6 caractères minimum');
        $this->guest()->postJson('/api/password/reset', ['login' => 'Personne', 'code' => $code, 'password' => 'licorne7'])->assertStatus(422);
        $this->guest()->postJson('/api/password/reset', ['login' => 'SansEmail', 'code' => $code, 'password' => 'licorne7'])->assertStatus(422);
        $bad = $code === '000000' ? '111111' : '000000';
        $this->guest()->postJson('/api/password/reset', ['login' => 'Alice', 'code' => $bad, 'password' => 'licorne7'])->assertStatus(422)->assertJsonPath('message', 'Code incorrect. Il te reste 4 essais.');
        // le code de confirmation d'email ne sert pas à changer le mot de passe
        $this->guest()->postJson('/api/password/reset', ['login' => 'Alice', 'code' => $this->codeFor('alice@exemple.fr'), 'password' => 'licorne7'])->assertStatus(422);
        $this->guest()->postJson('/api/login', ['pseudo' => 'Alice', 'password' => 'secret1'])->assertOk();
    }

    public function test_un_compte_supprime_efface_ses_codes(): void
    {
        $t = $this->player('Alice');
        $this->as($t)->postJson('/api/account/email', ['email' => 'a@exemple.fr'])->assertOk();
        $this->assertDatabaseCount('email_codes', 1);
        $this->as($t)->deleteJson('/api/account', ['password' => 'secret1'])->assertOk();
        $this->emptyTrash();
        $this->assertDatabaseCount('email_codes', 0);
    }

    public function test_adresse_masquee(): void
    {
        $this->assertSame('ga•••@ex•••.fr', EmailCodes::mask('gaspard@exemple.fr'));
        $this->assertSame('a•••@b•••.co.uk', EmailCodes::mask('a@b.co.uk'));
        $this->assertSame('ro•••@lo•••', EmailCodes::mask('root@localhost'));
    }

    public function test_l_email_contient_le_code_en_html_et_en_texte(): void
    {
        foreach (['verify' => 'confirmer ton adresse email', 'reset' => 'choisir un nouveau mot de passe'] as $purpose => $text) {
            $m = new GameCode('Alice', '042137', $purpose);
            $m->assertSeeInHtml('042137')->assertSeeInHtml('Alice')->assertSeeInHtml($text)->assertSeeInText('042137')->assertSeeInText($text);
            $this->assertStringContainsString($purpose === 'reset' ? 'mot de passe' : 'confirmer ton email', $m->envelope()->subject);
        }
        $this->assertSame(0, DB::table('email_codes')->count());
    }

    public function test_l_email_de_confirmation_montre_l_adresse_et_ou_taper_le_code(): void
    {
        $m = new GameCode('Alice', '042137', 'verify', 'alice@exemple.fr');
        $m->assertSeeInHtml('alice@exemple.fr')->assertSeeInHtml('Valider le code')->assertSeeInHtml('Ne donne ce code à personne')
            ->assertSeeInText('alice@exemple.fr')->assertSeeInText('Valider le code');
        foreach (str_split('042137') as $d) {
            $m->assertSeeInHtml('>'.$d.'</div>', false);
        }
        (new GameCode('Alice', '042137', 'reset', 'alice@exemple.fr'))->assertSeeInHtml('Mot de passe oublié ?')->assertDontSeeInHtml('alice@exemple.fr')
            ->assertSeeInText('Changer le mot de passe et jouer');
    }

    public function test_le_nouveau_mot_de_passe_ne_peut_pas_etre_le_pseudo(): void
    {
        $this->guest()->postJson('/api/password/reset', ['login' => 'Pirouette', 'code' => '123456', 'password' => 'pirouette'])->assertStatus(422)->assertJsonPath('message', 'Ton mot de passe ne peut pas être ton pseudo.');
    }
}
