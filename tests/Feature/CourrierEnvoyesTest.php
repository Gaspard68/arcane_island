<?php

namespace Tests\Feature;

use App\Http\Controllers\MailController;
use App\Support\Perms;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** 2.201 : « Envoyés » : on voit ses lettres envoyées et leur état (pas lue, lue, cadeau récupéré, jetée). */
class CourrierEnvoyesTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        $this->rich($pseudo);
        $this->app['auth']->forgetGuards();

        return $token;
    }

    private function as(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($token);
    }

    public function test_envoyer_un_compagnon_et_une_monture_par_courrier(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'items' => [['kind' => 'pet', 'key' => 'origine_dore*43', 'qty' => 1, 'label' => 'compagnon niv 43'], ['kind' => 'mount', 'key' => 'loup_nuit*12', 'qty' => 1]]])->assertCreated();
        $this->as($b)->getJson('/api/mail')->assertJsonPath('mails.0.items.0.key', 'origine_dore*43')->assertJsonPath('mails.0.items.1.key', 'loup_nuit*12');
        $this->assertSame('mount:loup', Perms::itemId('mount', 'loup_dore_nuit*12'));
    }

    public function test_les_lettres_envoyees_et_leur_etat(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($a)->getJson('/api/mail/sent')->assertOk()->assertJsonCount(0, 'sent');
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'text' => 'Un cadeau', 'gold' => 50])->assertCreated();
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'text' => 'Coucou'])->assertCreated();
        $sent = $this->as($a)->getJson('/api/mail/sent')->assertOk()->assertJsonCount(2, 'sent')
            ->assertJsonPath('sent.0.to', 'Bob')->assertJsonPath('sent.0.text', 'Coucou')->assertJsonPath('sent.0.read', false)
            ->assertJsonPath('sent.1.gold', 50)->assertJsonPath('sent.1.claimed', false)->json('sent');
        [$word, $gift] = [$sent[0]['id'], $sent[1]['id']];
        $this->as($b)->getJson('/api/mail/sent')->assertOk()->assertJsonCount(0, 'sent'); // Bob n'a rien envoyé
        $this->as($b)->postJson("/api/mail/$word/read")->assertOk();
        $this->as($b)->postJson("/api/mail/$gift/claim")->assertOk();
        $this->as($a)->getJson('/api/mail/sent')->assertJsonPath('sent.0.read', true)->assertJsonPath('sent.1.claimed', true)->assertJsonPath('sent.1.read', true);
        // Bob jette la lettre : elle disparaît de sa boîte mais Alice voit qu'elle a été jetée
        $this->as($b)->postJson("/api/mail/$word/delete")->assertOk()->assertJsonCount(1, 'mails');
        $this->as($b)->postJson("/api/mail/$word/read")->assertStatus(404);
        $this->as($a)->getJson('/api/mail/sent')->assertJsonPath('sent.0.deleted', true)->assertJsonPath('sent.1.deleted', false);
        // Alice l'efface de ses envoyés (une seule fois, et seulement les siennes)
        $this->as($b)->postJson("/api/mail/$gift/hide")->assertStatus(404);
        $this->as($a)->postJson("/api/mail/$word/hide")->assertOk()->assertJsonCount(1, 'sent');
        $this->as($a)->postJson("/api/mail/$word/hide")->assertStatus(404);
        // un courrier du jeu jeté disparaît vraiment
        $id = MailController::deliver((int) DB::table('users')->where('pseudo', 'Bob')->value('id'), null, 'Le jeu', 'Bravo');
        $this->as($b)->postJson("/api/mail/$id/delete")->assertOk();
        $this->assertDatabaseMissing('mails', ['id' => $id]);
    }
}
