<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\GameEvents;
use App\Support\Wallet;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * Le serveur ne croit plus le jeu sur parole pour ce qui a de la valeur : chaque test rejoue une triche de l'audit de sécurité
 * (console du navigateur ou requête directe) et vérifie qu'elle est bloquée.
 */
class ServerAuthorityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.game.guard.enabled' => true]);
    }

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

    private function id(string $pseudo): int
    {
        return (int) User::where('pseudo', $pseudo)->value('id');
    }

    private function saved(string $pseudo): array
    {
        return json_decode((string) DB::table('game_saves')->where('user_id', $this->id($pseudo))->value('data'), true);
    }

    private function save(string $token, array $save, int $plusMs = 0)
    {
        return $this->as($token)->putJson('/api/save', ['save' => $save, 'saved_at' => (int) now()->getTimestampMs() + $plusMs]);
    }

    private function sync(string $token, string $world)
    {
        return $this->as($token)->postJson('/api/mp/sync', ['world' => $world, 'state' => ['x' => 0, 'z' => 0, 'hp' => 100, 'max' => 100]])->assertOk();
    }

    /** F1 : « S.gold = 1e15; syncNow(true) » : le gain impossible est retiré, noté, et le jeu recharge la partie corrigée */
    public function test_argent_force_et_niveau_modifies_dans_la_console(): void
    {
        $a = $this->player('Alice');
        $this->save($a, ['level' => 5, 'gold' => 1000, 'power' => 10, 'inv' => (object) []])->assertOk();
        $this->travel(1)->minutes();
        $r = $this->save($a, ['level' => 999, 'gold' => 1e15, 'power' => 1e15, 'inv' => (object) []], 1000)->assertStatus(409)
            ->assertJsonPath('corrected', ['gold', 'power', 'level']);
        $s = $this->saved('Alice');
        $this->assertLessThan(1e7, $s['gold']);
        $this->assertLessThan(1e6, $s['power']);
        $this->assertLessThan(100, $s['level']);
        $this->assertSame($s['gold'], $r->json('save.gold'));
        $this->assertSame([], $r->json('save.inv')); // les objets vides « {} » restent des objets
        $this->assertSame(3, DB::table('save_flags')->where('user_id', $this->id('Alice'))->count());
        // le classement ne montre pas les valeurs truquées
        $this->assertLessThan(1e7, collect($this->getJson('/api/leaderboard')->json('gold'))->max('gold'));
    }

    /** une partie normale n'est jamais corrigée : petits gains réguliers, et baisses (dépenses, mort) */
    public function test_partie_normale_jamais_corrigee(): void
    {
        $a = $this->player('Alice');
        $gold = 50;
        for ($i = 0; $i < 30; $i++) {
            $this->travel(5)->seconds();
            $gold += $i % 5 === 4 ? -40 : 1500; // monstres, quêtes… et parfois une dépense
            $this->save($a, ['level' => 1 + intdiv($i, 10), 'gold' => $gold, 'power' => $i * 10], 1000)->assertOk();
        }
        $this->assertSame($gold, $this->saved('Alice')['gold']);
        $this->assertSame(0, DB::table('save_flags')->count());
    }

    /** ce que le serveur donne lui-même (cadeau d'un admin) passe en plus du budget */
    public function test_cadeau_d_un_admin_accepte(): void
    {
        $g = $this->player('Gaspard');
        $b = $this->player('Bob');
        $this->save($b, ['level' => 1, 'gold' => 100])->assertOk();
        $this->as($g)->postJson('/api/admin/user/Bob/money', ['gold' => 50_000_000, 'power' => 0])->assertOk();
        $this->as($b)->postJson('/api/gifts/claim')->assertJsonPath('gold', 50_000_000);
        $this->save($b, ['level' => 1, 'gold' => 50_000_100], 1000)->assertOk();
        $this->assertSame(50_000_100, $this->saved('Bob')['gold']);
    }

    /** une partie inventée à l'inscription (invité « converti ») est plafonnée */
    public function test_partie_inventee_a_l_inscription(): void
    {
        $this->postJson('/api/register', ['pseudo' => 'Malin', 'password' => 'secret1', 'save' => ['level' => 5000, 'gold' => 1e18, 'power' => 1e18], 'saved_at' => 5])->assertCreated();
        $s = $this->saved('Malin');
        $this->assertLessThanOrEqual(config('services.game.guard.new_account.gold') + 50, $s['gold']);
        $this->assertLessThanOrEqual(101, $s['level']);
    }

    /** F3 : « force » ne permet plus de remettre une vieille partie par-dessus la plus récente */
    public function test_force_ne_restaure_plus_une_vieille_partie(): void
    {
        $a = $this->player('Alice');
        $this->as($a)->putJson('/api/save', ['save' => ['gold' => 500], 'saved_at' => 2000])->assertOk();
        $this->as($a)->putJson('/api/save', ['save' => ['gold' => 400], 'saved_at' => 1000, 'force' => true])->assertStatus(409)->assertJsonPath('save.gold', 500);
        $this->assertSame(500, $this->saved('Alice')['gold']);
    }

    /** F4 : payer avec de l'argent qu'on n'a pas (courrier, enchères, stands, guilde, marché) est refusé */
    public function test_payer_sans_avoir_l_argent(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->save($a, ['gold' => 1000, 'ores' => ['fer' => 10], 'inv' => ['potion' => 2]])->assertOk();
        $this->save($b, ['gold' => 300])->assertOk();

        // courrier : envoyer un milliard à un ami
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'gold' => 1_000_000_000])->assertStatus(409)->assertJsonPath('wallet', true);
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'gold' => 600])->assertCreated();
        $this->assertSame(400, $this->saved('Alice')['gold']); // retiré côté serveur
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'gold' => 600])->assertStatus(409);
        // ni des objets qu'on n'a pas
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'items' => [['kind' => 'potion', 'key' => 'potion', 'qty' => 50]]])->assertStatus(422);

        // stand : Bob « achète » à 10 000 sans les avoir (son complice serait payé par courrier)
        $sid = $this->as($a)->postJson('/api/stalls', ['kind' => 'ore', 'key' => 'fer', 'qty' => 1, 'price' => 10_000])->assertCreated()->json('id');
        $this->as($a)->postJson('/api/stalls', ['kind' => 'ore', 'key' => 'fer', 'qty' => 999, 'price' => 1])->assertStatus(422);
        $this->as($b)->postJson("/api/stalls/$sid/buy")->assertStatus(409);
        $this->assertSame(0, DB::table('mails')->where('user_id', $this->id('Alice'))->count());

        // enchères : enchérir sans avoir l'argent, puis être remboursé par courrier
        $aid = $this->as($a)->postJson('/api/auctions', ['kind' => 'ore', 'key' => 'fer', 'qty' => 1, 'price' => 100, 'hours' => 1])->assertCreated()->json('id');
        $this->as($b)->postJson("/api/auctions/$aid/bid", ['amount' => 1_000_000_000])->assertStatus(409);
        $this->as($b)->postJson("/api/auctions/$aid/bid", ['amount' => 200])->assertOk();
        $this->assertSame(100, $this->saved('Bob')['gold']);

        // banque de guilde : déposer ce qu'on n'a pas, puis le retirer
        $this->as($b)->postJson('/api/guild', ['name' => 'Bande', 'tag' => 'BD'])->assertCreated();
        $this->as($b)->postJson('/api/guild/bank', ['deposit' => 1_000_000])->assertStatus(409);
        $this->as($b)->postJson('/api/guild/bank', ['deposit' => 100])->assertOk();
        $this->assertSame(0, $this->saved('Bob')['gold']);
    }

    /** F4 : le marché vérifie l'objet du vendeur et l'argent de l'acheteur */
    public function test_marche_objet_fantome_et_achat_sans_argent(): void
    {
        $v = $this->player('Vendeur');
        $ach = $this->player('Acheteur');
        $this->save($v, ['gold' => 0, 'weapons' => ['katana'], 'wstock' => ['katana' => ['3' => 1]]])->assertOk();
        $this->save($ach, ['gold' => 400])->assertOk();
        $code = $this->as($v)->postJson('/api/mp/hello')->json('session.code');
        $this->as($ach)->postJson('/api/mp/join', ['code' => $code])->assertOk();
        $this->sync($v, 'commerce');
        $this->sync($ach, 'commerce');
        // un objet jamais possédé
        $this->as($v)->postJson('/api/market', ['kind' => 'weapon', 'key' => 'excalibur', 'level' => 50, 'qty' => 1, 'gold' => 1, 'power' => 0])->assertStatus(422);
        $this->as($v)->postJson('/api/market', ['kind' => 'ore', 'key' => 'mithril', 'qty' => 1000, 'gold' => 1, 'power' => 0])->assertStatus(422);
        $id = $this->as($v)->postJson('/api/market', ['kind' => 'weapon', 'key' => 'katana', 'level' => 3, 'qty' => 1, 'gold' => 500, 'power' => 0])->assertCreated()->json('listing.id');
        $this->as($ach)->postJson("/api/market/$id/buy")->assertStatus(409)->assertJsonPath('wallet', true);
        $this->save($ach, ['gold' => 600], 1000)->assertOk();
        $this->as($ach)->postJson("/api/market/$id/buy")->assertOk();
        $this->assertSame(100, $this->saved('Acheteur')['gold']);
        // le vendeur encaisse, et sa sauvegarde suivante (avec l'argent) est acceptée
        $this->as($v)->postJson('/api/market/claim')->assertJsonPath('gold', 500);
        $this->save($v, ['gold' => 500, 'weapons' => ['katana'], 'wstock' => ['katana' => (object) []]], 2000)->assertOk();
    }

    /** F2 : un coup à 1 milliard ne tue plus en un coup, et un joueur qui refuse de mourir est éliminé par le serveur */
    public function test_arene_degats_bornes_et_mort_comptee_par_le_serveur(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->save($a, ['level' => 10, 'gold' => 100])->assertOk();
        $this->save($b, ['level' => 10, 'gold' => 100])->assertOk();
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code])->assertOk();
        $this->sync($a, 'arene');
        $this->sync($b, 'arene');
        $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 1000, 'power' => 0]])->assertStatus(409); // mise qu'on n'a pas
        $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 100, 'power' => 0]])->assertCreated();
        $this->as($b)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 100, 'power' => 0]])->assertCreated();
        $this->assertSame(0, $this->saved('Alice')['gold']);
        $this->sync($a, 'arene')->assertJsonPath('arena.round.status', 'fighting');
        DB::table('arena_rounds')->update(['starts_at' => now()->getTimestampMs()]);

        $max = (100 + 10 * 25) * 3;
        $bob = $this->id('Bob');
        $this->travel(2)->seconds();
        $hit = $this->as($a)->postJson('/api/mp/arena/hit', ['to' => $bob, 'dmg' => 1_000_000_000])->assertOk()->json('dmg');
        $this->assertSame((int) floor($max * 0.35), $hit);
        $this->sync($b, 'arene')->assertJsonPath('events.0.payload.dmg', $hit);
        $this->as($a)->postJson('/api/mp/arena/hit', ['to' => $bob, 'dmg' => 1_000_000_000])->assertStatus(429); // trop vite
        // Bob n'envoie jamais /arena/dead : le serveur compte sa vie et l'élimine
        for ($i = 0; $i < 10 && DB::table('arena_rounds')->value('status') === 'fighting'; $i++) {
            $this->travel(2)->seconds();
            $this->sync($b, 'arene');
            $this->as($a)->postJson('/api/mp/arena/hit', ['to' => $bob, 'dmg' => 1_000_000_000])->assertOk();
        }
        $this->sync($a, 'arene')->assertJsonPath('arena.round.status', 'done')->assertJsonPath('arena.round.winner', 'Alice');
        $this->as($a)->postJson('/api/mp/arena/claim')->assertJsonPath('gold', 200);
        $this->save($a, ['level' => 10, 'gold' => 200], 60_000)->assertOk(); // les gains de l'arène sont acceptés
    }

    /** F2 : le boss géant de session ne peut plus être vaincu seul en quelques secondes */
    public function test_boss_geant_limite_dans_le_temps(): void
    {
        $this->travelTo(Carbon::create(2027, 1, 10, 14, 1, 0, 'Europe/Paris'));
        $a = $this->player('Alice');
        $this->as($a)->postJson('/api/mp/hello');
        $this->sync($a, 'hub_origine');
        GameEvents::sessionBosses();
        for ($i = 0; $i < 100; $i++) {
            $this->as($a)->postJson('/api/mp/sync', ['world' => 'hub_origine', 'boss_hit' => 3])->assertOk();
        }
        $this->assertGreaterThan(90, (float) DB::table('session_bosses')->value('hp'));
    }

    /** échange à une table : on ne peut pas offrir l'argent qu'on n'a pas ; une fois conclu, chacun paie pour de vrai */
    public function test_echange_a_une_table_paye_pour_de_vrai(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->save($a, ['gold' => 10, 'weapons' => ['katana'], 'wstock' => ['katana' => ['2' => 1]]])->assertOk();
        $this->save($b, ['gold' => 100])->assertOk();
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code]);
        $this->as($a)->postJson('/api/mp/sync', ['world' => 'commerce', 'state' => ['table' => 3]])->assertOk();
        $t = $this->as($b)->postJson('/api/mp/sync', ['world' => 'commerce', 'state' => ['table' => 3]])->json('trade');
        $this->as($a)->postJson("/api/mp/trade/{$t['id']}", ['gold' => 0, 'power' => 0, 'items' => [['kind' => 'weapon', 'key' => 'katana', 'level' => 2, 'qty' => 1]]])->assertOk();
        $this->as($b)->postJson("/api/mp/trade/{$t['id']}", ['gold' => 300, 'power' => 0, 'items' => []])->assertOk();
        $this->as($a)->postJson("/api/mp/trade/{$t['id']}/ok", ['ok' => true])->assertJsonPath('trade.status', 'open');
        // Bob n'a que 100 $ : l'échange attend
        $this->as($b)->postJson("/api/mp/trade/{$t['id']}/ok", ['ok' => true])->assertStatus(409)->assertJsonPath('wallet', true)->assertJsonPath('trade.status', 'open');
        $this->as($a)->postJson("/api/mp/trade/{$t['id']}/ok", ['ok' => true])->assertJsonPath('trade.status', 'open');
        $this->save($b, ['gold' => 400], 1000)->assertOk();
        $this->as($b)->postJson("/api/mp/trade/{$t['id']}/ok", ['ok' => true])->assertOk()->assertJsonPath('trade.status', 'done');
        $this->assertSame(100, $this->saved('Bob')['gold']);
        $this->save($a, ['gold' => 310, 'weapons' => [], 'wstock' => (object) []], 2000)->assertOk(); // Alice reçoit les 300 $
        $this->assertSame(0, DB::table('save_flags')->count());
    }

    /** cas particuliers : valeurs absurdes, centimes, partie absente, mise d'un objet qu'on n'a pas */
    public function test_cas_particuliers(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        // pas encore de partie enregistrée : rien à dépenser, rien à vendre ; un crédit attend sa première sauvegarde
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'gold' => 1])->assertStatus(409);
        $this->assertSame(0, Wallet::itemCount($this->id('Alice'), 'ore', 'fer'));
        Wallet::credit($this->id('Alice'), 100);
        $this->assertSame(0, DB::table('game_saves')->count());
        $this->assertSame(0, Wallet::itemCount($this->id('Alice'), 'dragon', 'x'));

        // texte, négatif : la valeur du serveur est gardée
        $this->save($a, ['gold' => 12.5, 'power' => 3, 'level' => 2, 'res' => ['bois' => 4]])->assertOk();
        $this->assertSame(4, Wallet::itemCount($this->id('Alice'), 'res', 'bois'));
        $this->assertSame(0, Wallet::itemCount($this->id('Alice'), 'dragon', 'x')); // objet que le serveur ne sait pas compter
        $this->save($a, ['gold' => 'beaucoup', 'power' => -5, 'level' => 2], 1000)->assertStatus(409)->assertJsonPath('corrected', ['gold', 'power']);
        $this->assertSame(['gold' => 12.5, 'power' => 3, 'level' => 2], array_intersect_key($this->saved('Alice'), array_flip(['gold', 'power', 'level'])));
        // un gain trop grand est retiré
        $this->travel(10)->minutes();
        $this->save($a, ['gold' => 1e12, 'power' => 3, 'level' => 2], 2000)->assertStatus(409);
        $this->assertLessThan(1e7, $this->saved('Alice')['gold']);

        // enchères et arène : un objet qu'on n'a pas
        $this->as($a)->postJson('/api/auctions', ['kind' => 'ore', 'key' => 'fer', 'qty' => 5, 'price' => 100, 'hours' => 1])->assertStatus(422);
        $code = $this->as($a)->postJson('/api/mp/hello')->json('session.code');
        $this->as($b)->postJson('/api/mp/join', ['code' => $code]);
        $this->sync($a, 'arene');
        $this->as($a)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 0, 'power' => 0, 'item' => ['kind' => 'mount', 'key' => 'dragon', 'qty' => 1]]])->assertStatus(422);
    }
}
