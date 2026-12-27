<?php

namespace Tests\Feature;

use App\Http\Controllers\GuildController;
use App\Support\SaveItems;
use App\Support\WeekClaims;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Rejoue les triches qui marchaient (objets et argent en double, paiements sans argent, primes prises plusieurs fois) : toutes doivent échouer. */
class DuplicationTest extends TestCase
{
    use RefreshDatabase;

    private const SWORD = ['kind' => 'weapon', 'key' => 'epee', 'level' => 1, 'qty' => 1];

    private function player(string $pseudo, array $save = ['gold' => 1000, 'power' => 50, 'ores' => ['fer' => 5]]): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        $this->rich($pseudo, $save);
        $this->app['auth']->forgetGuards();

        return $token;
    }

    private function as(string $token, array $headers = []): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($token)->withHeaders($headers);
    }

    private function id(string $pseudo): int
    {
        return (int) DB::table('users')->where('pseudo', $pseudo)->value('id');
    }

    public function test_revenir_a_une_vieille_partie_apres_un_envoi_est_refuse(): void
    {
        $a = $this->player('Alice');
        $this->player('Bob');
        $old = $this->as($a)->getJson('/api/me')->json('save'); // la copie gardée dans un autre onglet
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'text' => 'cadeau', 'gold' => 900, 'items' => [['kind' => 'ore', 'key' => 'fer', 'qty' => 5]]])
            ->assertCreated()->assertJsonPath('led', 1);
        $this->assertEquals(100, $this->saved('Alice')['gold']);
        $this->assertSame(0, $this->saved('Alice')['ores']['fer']);
        // la vieille copie, plus « récente » et même forcée, n'est plus acceptée : le serveur rend la bonne partie
        foreach ([false, true] as $force) {
            $this->as($a)->putJson('/api/save', ['save' => $old, 'saved_at' => now()->addHour()->getTimestampMs(), 'force' => $force])
                ->assertStatus(409)->assertJsonPath('save.gold', 100)->assertJsonPath('save._led', 1);
        }
        $this->assertEquals(100, $this->saved('Alice')['gold']);
        // la partie à jour, elle, est enregistrée
        $this->as($a)->putJson('/api/save', ['save' => ['gold' => 150, '_led' => 1] + $old, 'saved_at' => now()->getTimestampMs()])->assertOk();
        $this->assertEquals(150, $this->saved('Alice')['gold']);
        $this->as($a)->getJson('/api/me')->assertJsonPath('save._led', 1);
        // un vieil onglet ne peut pas payer non plus, et un jeu pas à jour doit recharger la page
        $this->as($a, ['X-Led' => '0'])->postJson('/api/mail', ['to' => 'Bob', 'text' => 'x', 'gold' => 10])->assertStatus(409)->assertJsonPath('stale', true);
        $this->assertSame(1, DB::table('mails')->count());
    }

    public function test_un_jeu_pas_a_jour_doit_recharger_la_page(): void
    {
        $a = $this->player('Alice');
        $this->player('Bob');
        $this->app['auth']->forgetGuards();
        // sans passer par as() : aucun numéro de paiement n'est envoyé
        $this->flushHeaders()->postJson('/api/mail', ['to' => 'Bob', 'text' => 'x', 'gold' => 10], ['Authorization' => 'Bearer '.$a])->assertStatus(426)->assertJsonPath('unpaid', true);
        $this->assertSame(0, DB::table('mails')->count());
    }

    public function test_un_paiement_pendant_l_envoi_de_la_partie(): void
    {
        $a = $this->player('Alice');
        $save = $this->as($a)->getJson('/api/me')->json('save');
        // le paiement passe entre la lecture et l'écriture de la sauvegarde
        $done = false;
        DB::listen(function ($q) use (&$done) {
            if (! $done && str_starts_with(str_replace('`', '"', $q->sql), 'select * from "game_saves"')) {
                $done = true;
                DB::table('game_saves')->update(['led' => 1]);
            }
        });
        $this->as($a)->putJson('/api/save', ['save' => $save, 'saved_at' => now()->getTimestampMs()])->assertStatus(409)->assertJsonPath('save._led', 1);
    }

    public function test_on_ne_vend_ni_ne_paie_ce_qu_on_n_a_pas(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob', ['gold' => 5, 'power' => 0]);
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'text' => 'x', 'gold' => 1001])->assertStatus(409)->assertJsonPath('message', 'Tu n’as pas assez d’argent.');
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'text' => 'x', 'items' => [['kind' => 'ore', 'key' => 'fer', 'qty' => 6]]])->assertStatus(409);
        // la première moitié du paiement est annulée quand la seconde manque
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'text' => 'x', 'gold' => 10, 'items' => [['kind' => 'ore', 'key' => 'or', 'qty' => 1]]])->assertStatus(409);
        $this->assertEquals(1000, $this->saved('Alice')['gold']);
        $this->assertSame(0, DB::table('mails')->count());
        $this->as($a)->postJson('/api/stalls', ['kind' => 'potion', 'key' => 'potion', 'qty' => 2000, 'label' => 'Potion', 'price' => 10])->assertStatus(409);
        $this->assertSame(0, DB::table('stalls')->count());
        $id = $this->as($a)->postJson('/api/stalls', ['kind' => 'potion', 'key' => 'potion', 'qty' => 1, 'label' => 'Potion', 'price' => 10])->assertCreated()->json('id');
        $this->as($b)->postJson("/api/stalls/$id/buy")->assertStatus(409);
        $this->assertNull(DB::table('stalls')->value('sold_at'));
        $auc = $this->as($a)->postJson('/api/auctions', ['kind' => 'potion', 'key' => 'potion', 'qty' => 1, 'label' => 'Potion', 'price' => 10, 'hours' => 6])->assertCreated()->json('id');
        $this->as($b)->postJson("/api/auctions/$auc/bid", ['amount' => 10])->assertStatus(409);
        // pas de partie enregistrée : rien à vendre
        DB::table('game_saves')->where('user_id', $this->id('Bob'))->delete();
        $this->as($b)->postJson('/api/mail', ['to' => 'Alice', 'text' => 'x', 'gold' => 1])->assertStatus(409);
    }

    public function test_echange_l_autre_joueur_a_deja_depense_ce_qu_il_propose(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $s = $this->as($a)->postJson('/api/mp/hello')->json('session');
        $this->as($b)->postJson('/api/mp/join', ['code' => $s['code']])->assertOk();
        $sit = fn ($t) => $this->as($t)->postJson('/api/mp/sync', ['world' => 'commerce', 'state' => ['x' => 0, 'z' => 0, 'table' => 1]])->json('trade.id');
        $sit($a);
        $id = $sit($b);
        $this->as($a)->postJson("/api/mp/trade/$id", ['gold' => 1000, 'power' => 0, 'items' => []])->assertOk();
        $rev = $this->as($b)->postJson("/api/mp/trade/$id", ['gold' => 0, 'power' => 20, 'items' => [['kind' => 'ore', 'key' => 'fer', 'level' => 1, 'qty' => 5]]])->json('trade.rev');
        $this->as($a)->postJson("/api/mp/trade/$id/ok", ['ok' => true, 'rev' => $rev])->assertOk();
        // Alice envoie son argent ailleurs juste avant que Bob accepte
        $this->as($a)->postJson('/api/mail', ['to' => 'Bob', 'text' => 'x', 'gold' => 1])->assertCreated();
        $this->as($b)->postJson("/api/mp/trade/$id/ok", ['ok' => true, 'rev' => $rev])->assertStatus(409)->assertJsonPath('message', 'L’autre joueur n’a plus tout ce qu’il propose.');
        $this->assertSame(5, $this->saved('Bob')['ores']['fer']);
        $this->assertSame('open', DB::table('mp_trades')->where('id', $id)->value('status'));
        // Alice regagne 1 $ : l'échange se fait, et chacun est débité une seule fois
        $this->as($a)->putJson('/api/save', ['save' => ['gold' => 1000] + $this->saved('Alice'), 'saved_at' => now()->getTimestampMs()])->assertOk();
        $this->as($b)->postJson("/api/mp/trade/$id/ok", ['ok' => true, 'rev' => $rev])->assertOk()->assertJsonPath('trade.status', 'done')->assertJsonPath('trade.led', 1);
        $this->assertEquals(0, $this->saved('Alice')['gold']);
        $this->assertSame(2, $this->saved('Alice')['_led']);
        $this->assertSame(0, $this->saved('Bob')['ores']['fer']);
        $this->assertSame(30, $this->saved('Bob')['power']);
    }

    public function test_primes_de_la_semaine_une_seule_fois_meme_en_changeant_de_groupe(): void
    {
        $this->travelTo(now()->startOfWeek()->addDay());
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        // guilde : prendre la prime, partir, revenir
        $this->as($a)->postJson('/api/guild', ['name' => 'Equipe', 'tag' => 'EQ'])->assertCreated();
        $this->as($b)->postJson('/api/guild/join', ['tag' => 'EQ'])->assertOk();
        DB::table('guilds')->update(['week_kills' => 1000000, 'week' => GuildController::week()]);
        $this->as($b)->postJson('/api/guild/claim')->assertOk();
        $this->as($b)->postJson('/api/guild/leave')->assertOk();
        $this->as($b)->postJson('/api/guild/join', ['tag' => 'EQ'])->assertOk();
        $this->as($b)->getJson('/api/guild')->assertJsonPath('guild.claimable', false);
        $this->as($b)->postJson('/api/guild/claim')->assertStatus(409);
        // raid : récompense déjà prise dans une autre guilde
        $this->as($b)->getJson('/api/raid')->assertOk();
        DB::table('guild_raids')->update(['hp' => 0, 'status' => 'won']);
        DB::table('guild_raid_hits')->insert(['raid_id' => DB::table('guild_raids')->where('week', GuildController::week())->value('id'), 'user_id' => $this->id('Bob'), 'pseudo' => 'Bob', 'pct' => 5, 'claimed' => false, 'created_at' => now(), 'updated_at' => now()]);
        $this->assertTrue(WeekClaims::take($this->id('Bob'), 'raid', GuildController::week()));
        $this->as($b)->getJson('/api/raid')->assertJsonPath('raid.claimable', false);
        $this->as($b)->postJson('/api/raid/claim')->assertStatus(409);
        // village : pareil
        $this->as($a)->postJson('/api/village', ['name' => 'Les Pins'])->assertCreated();
        DB::table('villages')->update(['week_kills' => 1000000, 'week' => GuildController::week()]);
        $this->as($a)->postJson('/api/village/claim')->assertOk();
        DB::table('village_members')->update(['claimed_week' => 0]); // comme après être parti puis revenu
        $this->as($a)->getJson('/api/village')->assertJsonPath('village.week.claimed', true);
        $this->as($a)->postJson('/api/village/claim')->assertStatus(409);
    }

    public function test_quitter_deux_fois_le_village_ne_rend_les_objets_qu_une_fois(): void
    {
        $a = $this->player('Alice');
        $this->as($a)->postJson('/api/village', ['name' => 'Les Pins'])->assertCreated();
        $this->as($a)->postJson('/api/village/stall', ['slot' => 0, 'items' => [self::SWORD + ['price' => 100]]])->assertCreated()->assertJsonPath('led', 1);
        // une deuxième demande passe pendant que la première lit le village
        $done = false;
        DB::listen(function ($q) use (&$done) {
            if (! $done && str_starts_with(str_replace('`', '"', $q->sql), 'select "earned" from "village_members"')) {
                $done = true;
                DB::table('village_members')->delete();
            }
        });
        $this->as($a)->postJson('/api/village/leave')->assertOk()->assertJsonPath('items', [])->assertJsonPath('gold', 0);
    }

    public function test_retirer_chaque_sorte_d_objet_de_la_partie(): void
    {
        $s = json_decode(json_encode([
            'slot' => 1, 'weapons' => ['epee', 'arc'], 'wstock' => ['epee' => [1 => 1], 'arc' => [2 => 3]], 'enchants' => ['epee' => 'feu'],
            'ores' => [], 'res' => ['bois' => 4], 'inv' => ['potion' => 2], 'fish' => ['truite*' => 1, 'carpe' => 3],
            'eggs' => [['u' => 'origine'], ['u' => 'origine', 'gold' => true]],
            'boxes' => [[['type' => 'loup', 'uid' => 1], ['type' => 'loup', 'uid' => 2], ['type' => 'ours', 'uid' => 3, 'gold' => true, 'nuit' => true, 'om' => true, 'pw' => '012d', 'lk' => '12a']], []],
            'monturesNiv' => ['2' => ['niv' => 1, 'selle' => 'cuir']], 'selMount' => 1,
            'pets' => [['uid' => 7, 'lvl' => 60], ['uid' => 8, 'u' => 'enfer', 'gold' => true, 'lvl' => 4], ['uid' => 9, 'u' => 'enfer', 'gold' => true, 'lvl' => 4]], 'petsOn' => [8],
        ]));
        $take = fn (string $kind, string $key, int $n = 1, int $level = 1) => SaveItems::take($s, $kind, $key, $level, $n);
        // armes : la dernière d'une sorte part avec son enchantement, l'arme en main reste la même
        $this->assertFalse($take('weapon', 'lance'));
        $this->assertFalse($take('weapon', 'epee', 2));
        $this->assertTrue($take('weapon', 'arc', 1, 2));
        $this->assertSame(1, $s->slot);
        $this->assertTrue($take('weapon', 'epee'));
        $this->assertSame([['arc'], 0, false], [$s->weapons, $s->slot, isset($s->enchants->epee)]);
        // minerais, potions, poissons, œufs
        $this->assertFalse($take('ore', 'fer'));
        $this->assertTrue($take('res', 'bois', 4));
        $this->assertTrue($take('potion', 'potion', 2));
        $this->assertSame(0, $s->inv->potion);
        $this->assertTrue($take('fish', 'truite_dore'));
        $this->assertFalse(isset($s->fish->{'truite*'}));
        $this->assertFalse($take('egg', 'origine', 2));
        $this->assertTrue($take('egg', 'origine_dore'));
        $this->assertCount(1, $s->eggs);
        // montures : on garde celle qu'on monte, la selle reste au joueur
        $this->assertFalse($take('mount', 'loup', 3));
        $this->assertTrue($take('mount', 'loup'));
        $this->assertSame([1, 1], [$s->selMount, $s->montEquip->cuir]);
        $this->assertTrue($take('mount', 'loup*1'));
        $this->assertSame(3, $s->selMount);
        $this->assertTrue($take('mount', 'ours_dore_nuit_ombre_pw012d_lk12a'));
        $this->assertNull($s->selMount);
        // compagnons : d'abord ceux qui ne suivent pas le joueur
        $this->assertFalse($take('pet', 'enfer_dore', 3, 4));
        $this->assertTrue($take('pet', 'enfer_dore*4'));
        $this->assertSame([8], $s->petsOn);
        $this->assertTrue($take('pet', 'origine', 1, 50));
        $this->assertSame([8], array_column($s->pets, 'uid'));
        $this->assertFalse($take('card', 'loup'));
        // une clé de monture fait au plus 40 caractères : couleurs des parties puis apparence sont enlevées, comme dans le jeu
        $key = fn (string $type, string $lk) => SaveItems::mountKey((object) ['type' => $type, 'lk' => $lk]);
        $this->assertSame('loup_lk12a0112', $key('loup', '12a0112'));
        $this->assertSame(str_repeat('x', 31).'_lk12a', $key(str_repeat('x', 31), '12a0112'));
        $this->assertSame(str_repeat('x', 38), $key(str_repeat('x', 38), '12a0112'));
    }

    public function test_la_migration_garde_les_primes_deja_prises(): void
    {
        $this->player('Alice');
        $m = require database_path('migrations/2026_12_22_090089_wallet.php');
        $m->down();
        $gid = DB::table('guilds')->insertGetId(['name' => 'Equipe', 'tag' => 'EQ', 'owner_id' => $this->id('Alice'), 'created_at' => now(), 'updated_at' => now()]);
        DB::table('guild_members')->insert(['guild_id' => $gid, 'user_id' => $this->id('Alice'), 'week' => 0, 'claimed_week' => GuildController::week(), 'created_at' => now(), 'updated_at' => now()]);
        $m->up();
        $this->assertTrue(WeekClaims::taken($this->id('Alice'), 'guilde', GuildController::week()));
        $this->assertFalse(WeekClaims::take($this->id('Alice'), 'guilde', GuildController::week()));
    }
}
