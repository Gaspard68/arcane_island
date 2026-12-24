<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\AccountSearch;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** L'assistant des admins : trouver les comptes à problème en écrivant ce qu'on cherche. */
class AssistantAdminTest extends TestCase
{
    use RefreshDatabase;

    private array $t = [];

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['Gaspard', 'Bob', 'Lea', 'Zoe', 'Tom', 'Max'] as $p) {
            $this->t[$p] = $this->postJson('/api/register', ['pseudo' => $p, 'password' => 'secret1'])->json('token');
            $this->app['auth']->forgetGuards();
        }
        User::query()->update(['created_at' => now()->subDays(60), 'last_seen_at' => now()->subHour()]);
    }

    private function id(string $pseudo): int
    {
        return (int) User::where('pseudo', $pseudo)->value('id');
    }

    private function ask(string $q, ?string $before = null, string $who = 'Gaspard')
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($this->t[$who])->postJson('/api/admin/assistant', array_filter(['q' => $q, 'before' => $before]));
    }

    /** Les pseudos trouvés, dans l'ordre. */
    private function found(string $q, ?string $before = null): array
    {
        return array_column($this->ask($q, $before)->assertOk()->json('players'), 'pseudo');
    }

    private function save(string $pseudo, array $s): void
    {
        DB::table('game_saves')->updateOrInsert(['user_id' => $this->id($pseudo)], ['data' => json_encode($s), 'saved_at' => 1, 'created_at' => now(), 'updated_at' => now()]);
    }

    private function report(string $by, string $target, string $reason, int $daysAgo = 0): void
    {
        DB::table('player_reports')->insert(['reporter_id' => $this->id($by), 'target_id' => $this->id($target), 'reason' => $reason, 'created_at' => now()->subDays($daysAgo), 'updated_at' => now()]);
    }

    private function say(string $pseudo, string $text, int $n = 1): void
    {
        $sid = $this->room();
        for ($i = 0; $i < $n; $i++) {
            DB::table('mp_messages')->insert(['session_id' => $sid, 'user_id' => $this->id($pseudo), 'pseudo' => $pseudo, 'text' => $text, 'created_at' => now(), 'updated_at' => now()]);
        }
    }

    public function test_reserve_aux_admins(): void
    {
        $this->postJson('/api/admin/assistant', ['q' => 'x'])->assertUnauthorized();
        $this->ask('les tricheurs', null, 'Bob')->assertForbidden();
        $this->ask('')->assertStatus(422);
        $this->ask(str_repeat('a', 201))->assertStatus(422);
        $this->ask('bonjour toi')->assertOk()->assertJsonPath('understood', null)->assertJsonCount(0, 'players');
    }

    public function test_les_problemes(): void
    {
        $this->report('Lea', 'Bob', 'triche');
        $this->report('Zoe', 'Bob', 'triche');
        $this->report('Zoe', 'Bob', 'triche'); // la même personne compte une seule fois
        $this->report('Bob', 'Lea', 'insultes', 20);
        $this->say('Zoe', 'espèce de MERDE !');
        $this->say('Tom', 'coucou', 8);
        DB::table('loans')->insert(['lender_id' => $this->id('Bob'), 'borrower_id' => $this->id('Max'), 'amount' => 50, 'days' => 1, 'status' => 'active', 'due_at' => now()->subDay(), 'created_at' => now(), 'updated_at' => now()]);
        DB::table('player_warnings')->insert(['user_id' => $this->id('Lea'), 'n' => 1, 'reason' => 'x', 'by' => 'Gaspard', 'created_at' => now(), 'updated_at' => now()]);

        $r = $this->ask('Quels comptes trichent ?')->assertOk()->assertJsonPath('total', 1)->assertJsonPath('players.0.pseudo', 'Bob');
        $this->assertSame([['signale_triche', 2, '']], $r->json('players.0.why'));
        $this->assertSame(['Lea', 'Zoe'], $this->found('ceux qui disent des insultes'));
        $this->assertSame(['Tom'], $this->found('spam'));
        $this->assertSame(['Max'], $this->found('les arnaqueurs'));
        $this->assertSame(['Lea'], $this->found('joueurs avertis'));
        $this->assertSame(['Bob', 'Lea'], $this->found('signalés'));
        $this->assertSame(['Bob'], $this->found('signalés cette semaine'));
        $this->assertSame(['Bob'], $this->found('signalés pour triche'));
        $this->assertSame(['Bob'], $this->found('au moins 2 signalements'));
        $this->assertSame([], $this->found('signalés plus de 2 fois'));
        $this->assertSame(['Lea'], $this->found('signalés moins de 2 fois et avertis'));
        $this->assertSame(['Bob', 'Tom'], $this->found('les tricheurs ou les spammeurs'));
        $this->assertSame(['Bob'], $this->found('signalés mais jamais été avertis'));
        $this->assertSame(['Bob', 'Lea', 'Tom', 'Max', 'Zoe'], $this->found('les comptes problématiques'));
        // la question d'après continue celle d'avant
        $this->ask('et avertis', 'signalés')->assertOk()->assertJsonPath('query', 'signalés et avertis')->assertJsonPath('total', 1);
        $this->ask('spam', 'signalés')->assertOk()->assertJsonPath('query', 'spam');
    }

    public function test_l_etat_des_comptes(): void
    {
        User::where('pseudo', 'Bob')->update(['banned_until' => now()->addDay()]);
        User::where('pseudo', 'Lea')->update(['frozen_until' => now()->addDay()]);
        User::where('pseudo', 'Zoe')->update(['created_at' => now()->subHours(45)]);
        User::where('pseudo', 'Tom')->update(['last_seen_at' => now()->subDays(45)]);
        User::where('pseudo', 'Max')->update(['last_seen_at' => null, 'created_at' => null]);
        DB::table('pseudo_renames')->insert(['user_id' => $this->id('Lea'), 'old_pseudo' => 'Leo', 'old_lower' => 'leo', 'by' => 'Gaspard', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('mp_presence')->insert(['session_id' => $this->room(), 'user_id' => $this->id('Lea'), 'pseudo' => 'Lea', 'world' => 'base', 'seen_at' => now()->getTimestampMs(), 'state' => '{}']);
        $this->save('Lea', ['level' => 80, 'gold' => 2_000_000, 'power' => 900, 'vip' => true]);
        $this->save('Zoe', ['level' => 45, 'gold' => 5000, 'power' => 10]);

        $this->assertSame(['Bob'], $this->found('les bannis'));
        $this->assertSame(['Zoe', 'Lea', 'Max', 'Tom'], $this->found('pas bannis'));
        $this->assertSame(['Lea'], $this->found('comptes gelés'));
        $this->assertSame(['Zoe'], $this->found('nouveaux comptes'));
        $this->assertSame([], $this->found('nouveaux comptes depuis 1 jour'));
        $this->assertSame(['Max', 'Tom'], $this->found('inactifs'));
        $this->assertSame(['Max', 'Tom'], $this->found('pas connectés depuis 1 mois'));
        $this->assertSame(['Max'], $this->found('inactifs depuis 10 semaines'));
        $this->assertSame(['Lea'], $this->found('en ligne'));
        $this->assertSame(['Gaspard'], $this->found('les admins'));
        $this->assertSame(['Lea'], $this->found('VIP'));
        $this->assertSame(['Lea'], $this->found('ceux qui ont changé de pseudo'));
        $this->assertSame(['Zoe'], $this->found('pseudo qui contient zo'));
        $this->assertSame(['Lea'], $this->found('argent plus de 1 million'));
        $this->assertSame(['Lea'], $this->found('more than 999 gold and more than 1 million gold'));
        $this->assertSame(['Lea'], $this->found('plus de 1,5m'));
        $this->assertSame(['Zoe', 'Lea'], $this->found('plus de 4k $'));
        $this->assertSame([], $this->found('plus de 3 milliards de dollars'));
        $this->assertSame(['Zoe'], $this->found('niveau plus de 40 et moins de 10000 $'));
        $this->assertSame(['Lea'], $this->found('force au moins 900'));
        $this->assertSame(['Lea', 'Zoe'], array_slice($this->found('les plus riches'), 0, 2));
        $this->assertSame('Lea', $this->found('le plus haut niveau')[0]);
        $this->assertSame('Lea', $this->found('les plus forts')[0]);
        // niveau 45 en 2 jours : inquiétant
        $this->ask('les comptes louches')->assertOk()->assertJsonPath('total', 1)->assertJsonPath('players.0.pseudo', 'Zoe')->assertJsonPath('players.0.why.0.0', 'jeune');
    }

    private function room(): int
    {
        return (int) (DB::table('mp_sessions')->value('id') ?? DB::table('mp_sessions')->insertGetId(['name' => 'Essai', 'code' => 'ABCDEF', 'code_expires_at' => now()->addDay(), 'public_at' => now(), 'owner_id' => $this->id('Gaspard'), 'created_at' => now(), 'updated_at' => now()]));
    }

    public function test_un_mot_un_joueur_et_les_gains_trop_rapides(): void
    {
        $this->room();
        $this->say('Bob', 'donne ton mot de passe');
        $this->say('Lea', 'voici mon secret');
        DB::table('banned_words')->insert(['word' => 'Patate', 'created_by' => 'Gaspard', 'created_at' => now(), 'updated_at' => now()]);
        $this->say('Zoe', 'grosse patate');
        foreach (['Bob' => 1000, 'Lea' => 1000, 'Tom' => 9_000_000] as $p => $gold) {
            foreach ([10 => 0, 5 => $gold] as $h => $g) {
                DB::table('save_snapshots')->insert(['user_id' => $this->id($p), 'data' => '{}', 'saved_at' => 1, 'level' => 1, 'gold' => $g, 'created_at' => now()->subHours($h)]);
            }
        }
        $r = $this->ask('qui a écrit « mot de passe » ?')->assertOk()->assertJsonPath('total', 1)->assertJsonPath('players.0.pseudo', 'Bob');
        $this->assertSame([['mot', 1, 'donne ton mot de passe']], $r->json('players.0.why'));
        $this->assertSame(['Lea'], $this->found('ceux qui ont dit secret'));
        $this->assertSame(['Zoe'], $this->found('gros mots'));
        $this->assertSame(['Tom'], $this->found('tricheurs'));
        $this->ask('Que sais-tu sur Zoe ?')->assertJsonPath('understood.named', true)->assertJsonPath('total', 1)->assertJsonPath('players.0.why.0.0', 'insultes');
        $this->ask('lea')->assertJsonPath('players.0.pseudo', 'Lea')->assertJsonPath('players.0.risk', 0);
    }

    public function test_les_durees_et_les_comparaisons(): void
    {
        $h = fn (string $q) => AccountSearch::parse($q)['hours'];
        $this->assertSame([1, 5, 72, 336, 1440, 24, 48, 168, 720, null], [$h('spam depuis 30 min'), $h('spam depuis 5 heures'), $h('spam depuis 3j'), $h('spam 2 semaines'), $h('spam 2 mois'), $h('spam aujourd’hui'), $h('spam hier'), $h('spam cette semaine'), $h('spam ce mois'), $h('spam')]);
        $this->assertSame([], AccountSearch::parse('signalés depuis moins de 3 jours')['cmp']);
        $this->assertSame([['gold', '<', 2000.0]], AccountSearch::parse('moins de 2 mille dollars')['cmp']);
        $this->assertSame([['count', '>', 5.0]], AccountSearch::parse('plus de 5')['cmp']);
    }

    public function test_toutes_les_informations_du_compte(): void
    {
        $now = ['created_at' => now(), 'updated_at' => now()];
        // pseudos : gros mot, faux admin, ressemblance avec un admin
        foreach (['MerdeAlors' => 'Zoe', 'AdminDuJeu' => 'Tom', 'Gasp4rd_' => 'Max'] as $new => $old) {
            User::where('pseudo', $old)->update(['pseudo' => $new]);
        }
        $this->assertSame(['AdminDuJeu', 'Gasp4rd_', 'MerdeAlors'], $this->found('pseudos interdits'));
        $this->ask('que sais-tu sur Gasp4rd_ ?')->assertJsonPath('players.0.why', [['faux_admin', 1, 'Gaspard']]);
        $this->ask('MerdeAlors')->assertJsonPath('players.0.why', [['pseudo', 1, 'merde']]);
        $this->assertSame(['Bob', 'Lea'], $this->found('pas de pseudos insultants'));

        // temps de jeu
        foreach (['Bob' => [90, 1], 'Lea' => [50, 100], 'AdminDuJeu' => [20, 30], 'MerdeAlors' => [10, 0.2]] as $p => [$lvl, $h]) {
            $this->save($p, ['level' => $lvl, 'gold' => 10, 'b107' => ['time' => $h * 3600]]);
        }
        $this->save('Gasp4rd_', ['level' => 5, 'b107' => 'cassé']);
        $this->assertSame(['Lea'], $this->found('plus de 2 jours de jeu'));
        $this->assertSame(['AdminDuJeu', 'Gasp4rd_', 'MerdeAlors', 'Bob'], $this->found('temps de jeu moins de 40 heures'));
        $this->assertSame(['Gasp4rd_', 'MerdeAlors'], $this->found('played less than 30 minutes'));
        $this->assertSame(['Lea', 'AdminDuJeu', 'Bob'], array_slice($this->found('ceux qui jouent le plus'), 0, 3));
        $this->ask('trop haut niveau pour leur temps de jeu')->assertJsonPath('total', 1)->assertJsonPath('players.0.pseudo', 'Bob')->assertJsonPath('players.0.play', 1)->assertJsonPath('players.0.why.0', ['peu', 90, '1']);
        $this->assertSame(['Bob'], $this->found('tricheurs'));
        $this->assertSame([['pseudo' => true], []], array_slice(array_values(AccountSearch::parse('ceux qui se font passer pour un admin')), 0, 2));
        $this->assertNull(AccountSearch::parse('level too high for their play time')['sort']);
        $this->assertSame([], AccountSearch::parse('pas joué depuis plus de 30 jours')['cmp']);

        // bans passés (même sous son ancien pseudo), avertissements avec leur raison, notes, droits retirés, email
        DB::table('pseudo_renames')->insert(['user_id' => $this->id('Lea'), 'old_pseudo' => 'Leo', 'old_lower' => 'leo', 'by' => 'Gaspard'] + $now);
        foreach (['Lea' => 'ban', 'Leo' => 'mot_interdit', 'Bob' => 'unban'] as $p => $a) {
            DB::table('admin_logs')->insert(['actor' => 'Gaspard', 'action' => $a, 'target' => $p, 'created_at' => now()]);
        }
        DB::table('player_warnings')->insert(['user_id' => $this->id('Lea'), 'n' => 1, 'reason' => 'insulte tout le monde', 'by' => 'Gaspard'] + $now);
        DB::table('admin_notes')->insert(['user_id' => $this->id('Lea'), 'author' => 'Gaspard', 'text' => 'à surveiller'] + $now);
        User::where('pseudo', 'Lea')->first()->forceFill(['blocked' => ['tchat'], 'email' => 'lea@example.com'])->save();
        $this->assertSame(['Lea'], $this->found('déjà bannis avant'));
        $this->assertSame(['Lea'], $this->found('ceux qui ont une note'));
        $this->assertSame(['Lea'], $this->found('comptes restreints'));
        $this->assertNotContains('Lea', $this->found('sans email'));
        $this->assertContains('Bob', $this->found('sans email'));
        $this->ask('Lea')->assertJsonPath('players.0.mail', true)->assertJsonPath('players.0.why', [['averti', 1, 'insulte tout le monde'], ['dejabanni', 2, ''], ['restreint', 1, ''], ['note', 1, 'à surveiller']]);

        // plusieurs comptes sur le même appareil, dont un banni, et de l'argent envoyé de l'un à l'autre
        foreach (['Bob', 'Lea', 'AdminDuJeu'] as $p) {
            DB::table('player_devices')->insert(['user_id' => $this->id($p), 'device' => 'x'] + $now);
        }
        User::where('pseudo', 'AdminDuJeu')->update(['banned_until' => now()->addDay()]);
        foreach (['Lea' => 500, 'MerdeAlors' => 70] as $from => $gold) {
            DB::table('mails')->insert(['user_id' => $this->id('Bob'), 'from_user_id' => $this->id($from), 'from_pseudo' => $from, 'text' => 'merde', 'gold' => $gold] + $now);
        }
        $this->assertSame(['AdminDuJeu', 'Bob', 'Lea'], collect($this->found('doubles comptes'))->sort()->values()->all());
        $why = $this->ask('Bob')->assertJsonPath('players.0.twins', ['Lea', 'AdminDuJeu'])->json('players.0.why');
        $this->assertSame([['double_banni', 1, 'AdminDuJeu'], ['double', 1, 'Lea'], ['cadeaux', 500, '']], array_slice($why, 1));

        // les textes que tout le monde peut lire : gros mot déjà caché, mot cherché, annonce signalée ; jamais les lettres privées
        DB::table('guestbook')->insert(['owner_id' => $this->id('Bob'), 'author_id' => $this->id('Gasp4rd_'), 'author_pseudo' => 'x', 'text' => 'espèce de *****'] + $now);
        DB::table('classifieds')->insert(['user_id' => $this->id('Gasp4rd_'), 'pseudo' => 'x', 'kind' => 'ami', 'text' => 'vends dragon', 'reports' => 2] + $now);
        $this->assertSame(['Gasp4rd_'], $this->found('gros mots'));
        $this->assertSame(['Gasp4rd_'], $this->found('qui a écrit « dragon » ?'));
        $this->assertContains(['textes', 2, ''], $this->ask('Gasp4rd_')->json('players.0.why'));
        $this->assertSame([], $this->found('comptes de moins de 3 jours'));
    }
}
