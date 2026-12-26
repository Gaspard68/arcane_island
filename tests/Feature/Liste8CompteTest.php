<?php

namespace Tests\Feature;

use App\Http\Controllers\MailController;
use App\Models\User;
use App\Support\Devices;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Liste 8 : parties protégées contre la triche, mes appareils, mots de passe plus solides. */
class Liste8CompteTest extends TestCase
{
    use RefreshDatabase;

    private int $at = 1000;

    private function player(string $pseudo, array $more = []): string
    {
        return $this->as()->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'] + $more)->assertCreated()->json('token');
    }

    private function as(?string $token = null): static
    {
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();

        return $token ? $this->withToken($token) : $this;
    }

    private function id(string $pseudo): int
    {
        return (int) User::where('pseudo', $pseudo)->value('id');
    }

    private function save(string $token, array $s): void
    {
        $this->as($token)->putJson('/api/save', ['save' => $s, 'saved_at' => $this->at += 1000])->assertOk();
    }

    private function flags(string $pseudo): array
    {
        return DB::table('save_flags')->where('user_id', $this->id($pseudo))->orderBy('id')->pluck('field')->all();
    }

    /* ------------------------------------------------------------ triche */

    public function test_un_gain_impossible_met_le_joueur_dans_la_liste_a_surveiller_sans_rien_bloquer(): void
    {
        $g = $this->player('Gaspard');
        $t = $this->player('Tricheur');
        $this->save($t, ['level' => 5, 'gold' => 300, 'power' => 10]);
        $this->save($t, ['level' => 9, 'gold' => 90_000, 'power' => 900]); // une bonne partie
        $this->assertSame([], $this->flags('Tricheur'));
        $this->save($t, ['level' => 500, 'gold' => 999_999_999, 'power' => 1e9]);
        $this->assertSame(['gold', 'power', 'level'], $this->flags('Tricheur'));
        $this->save($t, ['level' => 5000, 'gold' => 1e15, 'power' => 1e15]); // pas une note par sauvegarde
        $this->assertCount(3, $this->flags('Tricheur'));
        $this->assertEquals(1e15, $this->saved('Tricheur')['gold']); // sa partie est gardée telle quelle

        $this->as($t)->getJson('/api/admin/surveiller')->assertStatus(403);
        $this->as($g)->getJson('/api/admin/surveiller')->assertOk()->assertJsonPath('suspects.0.pseudo', 'Tricheur')->assertJsonPath('suspects.0.count', 3)
            ->assertJsonPath('suspects.0.flags.0.field', 'level')->assertJsonPath('suspects.0.flags.0.before', 9)->assertJsonPath('suspects.0.flags.0.sent', 500);
        $this->as($g)->getJson('/api/admin/tableau')->assertJsonPath('cheats', 1);
        $this->as($t)->postJson('/api/admin/user/Tricheur/normal')->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Tricheur/normal')->assertOk()->assertJsonCount(0, 'suspects');
    }

    public function test_ce_que_le_serveur_a_donne_et_les_admins_ne_sont_pas_suspects(): void
    {
        $g = $this->player('Gaspard');
        $t = $this->player('Chanceux');
        $id = $this->id('Chanceux');
        $this->save($t, ['level' => 5, 'gold' => 0, 'power' => 0]);
        DB::table('admin_gifts')->insert(['user_id' => $id, 'gold' => 3_000_000, 'power' => 5_000_000, 'items' => json_encode([['kind' => 'level', 'key' => 'niveau', 'qty' => 100]]), 'take' => false, 'from_pseudo' => 'Gaspard', 'claimed_at' => now(), 'created_at' => now()]);
        MailController::deliver($id, $this->id('Gaspard'), 'Gaspard', 'Tiens', 2_000_000);
        DB::table('mails')->update(['claimed_at' => now()]);
        $session = $this->as($t)->postJson('/api/mp/hello')->json('session.id') ?? DB::table('mp_sessions')->value('id');
        DB::table('mp_trades')->insert(['session_id' => $session, 'table_no' => 1, 'a_id' => $id, 'b_id' => $this->id('Gaspard'), 'a_offer' => null, 'b_offer' => json_encode(['gold' => 4_000_000, 'power' => 0, 'items' => []]), 'status' => 'done', 'updated_at' => now()]);
        $this->save($t, ['level' => 105, 'gold' => 9_500_000, 'power' => 5_000_000]);
        $this->assertSame([], $this->flags('Chanceux'));

        $this->save($g, ['level' => 1, 'gold' => 0]);
        $this->save($g, ['level' => 9999, 'gold' => 1e15]);
        $this->assertSame([], $this->flags('Gaspard'));
    }

    public function test_une_premiere_partie_impossible_est_notee(): void
    {
        $this->player('Normal', ['save' => ['level' => 60, 'gold' => 2_000_000], 'saved_at' => 5]);
        $this->player('Louche', ['save' => ['level' => 60, 'gold' => 1e12], 'saved_at' => 5]);
        $this->assertSame([], $this->flags('Normal'));
        $this->assertSame(['gold'], $this->flags('Louche'));
    }

    /* ------------------------------------------------------------ appareils */

    public function test_mes_appareils_se_voient_et_se_deconnectent(): void
    {
        $here = $this->as()->withHeader('User-Agent', 'Mozilla/5.0 (Windows NT 10.0) Chrome/130 Safari/537 Edg/130')->postJson('/api/register', ['pseudo' => 'Alice', 'password' => 'secret1'])->json('token');
        $login = fn (string $agent) => $this->as()->withHeader('User-Agent', $agent)->postJson('/api/login', ['pseudo' => 'Alice', 'password' => 'secret1'])->assertOk()->assertJsonPath('weak', false)->json('token');
        $phone = $login('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18 Safari/604');
        $old = User::where('pseudo', 'Alice')->first()->createToken('jeu')->plainTextToken; // une connexion d'avant
        $visit = User::where('pseudo', 'Alice')->first()->createToken('admin:Gaspard')->plainTextToken;
        $bob = $this->player('Bob');

        $d = $this->as($here)->getJson('/api/account/appareils')->assertOk()->assertJsonCount(3, 'devices')->assertJsonPath('devices.0.name', 'Windows · Edge')->assertJsonPath('devices.0.here', true)->json('devices');
        $this->assertEqualsCanonicalizing(['Windows · Edge', 'iPhone · Safari', 'Appareil'], array_column($d, 'name'));
        $this->as($old)->withHeader('User-Agent', 'Mozilla/5.0 (Linux; Android 15) Chrome/130 Mobile')->getJson('/api/me')->assertOk();
        $this->assertContains('Android · Chrome', array_column($this->as($here)->getJson('/api/account/appareils')->json('devices'), 'name'));

        $iphone = collect($d)->firstWhere('name', 'iPhone · Safari')['id'];
        $this->as($bob)->deleteJson('/api/account/appareils/'.$iphone)->assertOk(); // pas le sien : rien ne se passe
        $this->as($phone)->getJson('/api/me')->assertOk();
        $this->as($visit)->deleteJson('/api/account/appareils/'.$iphone)->assertStatus(403);
        $this->as($visit)->postJson('/api/account/appareils/autres')->assertStatus(403);
        $this->as($here)->deleteJson('/api/account/appareils/'.$iphone)->assertJsonCount(2, 'devices');
        $this->as($phone)->getJson('/api/me')->assertStatus(401);
        $this->as($here)->deleteJson('/api/account/appareils/'.$d[0]['id'])->assertJsonCount(2, 'devices'); // jamais celui qu'on utilise
        $this->as($here)->postJson('/api/account/appareils/autres')->assertJsonCount(1, 'devices');
        $this->as($old)->getJson('/api/me')->assertStatus(401);
        $this->as($visit)->getJson('/api/me')->assertOk();
        $this->assertSame('jeu', Devices::name(null));
    }

    /* ------------------------------------------------------------ mots de passe */

    #[DataProvider('motsDePasseRefuses')]
    public function test_un_nouveau_mot_de_passe_trop_facile_est_refuse(string $password): void
    {
        $this->postJson('/api/register', ['pseudo' => 'Camille', 'password' => $password])->assertStatus(422);
        $t = $this->player('Camille');
        $this->as($t)->putJson('/api/account/password', ['current' => 'secret1', 'password' => $password])->assertStatus(422);
        $this->as($t)->putJson('/api/account/password', ['current' => 'secret1', 'password' => 'licorne7'])->assertOk();
    }

    public static function motsDePasseRefuses(): array
    {
        return ['trop court' => ['abc12'], 'tout le monde l’essaie' => ['Azerty'], 'une seule lettre' => ['aaaaaaa'], 'son pseudo' => ['camille']];
    }

    public function test_un_ancien_compte_garde_son_mot_de_passe_court_et_recoit_un_conseil(): void
    {
        $this->postJson('/api/register', ['pseudo' => 'Vieux', 'password' => 'abcd'])->assertStatus(422);
        $this->postJson('/api/register', ['pseudo' => 'Vieux', 'password' => 'abcd', 'legacy' => true])->assertCreated(); // ancien compte de l'appareil
        $this->postJson('/api/login', ['pseudo' => 'Vieux', 'password' => 'abcd'])->assertOk()->assertJsonPath('weak', true);
    }
}
