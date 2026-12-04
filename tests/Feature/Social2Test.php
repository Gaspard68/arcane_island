<?php

namespace Tests\Feature;

use App\Http\Controllers\NewsController;
use App\Http\Controllers\WorldBossController;
use App\Models\User;
use App\Support\GameEvents;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Module social 2 : boss de la semaine, meilleurs amis, journal du serveur, galerie de photos. */
class Social2Test extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo, ?int $level = null): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        if ($level !== null) {
            $this->as($token)->putJson('/api/save', ['save' => ['level' => $level], 'saved_at' => 10])->assertOk();
        }
        $this->fund($pseudo); // le serveur vérifie l'argent et les objets avant un achat, une mise, un envoi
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

    private function friends(string $a, string $b): int
    {
        return DB::table('friendships')->insertGetId(['user_id' => $this->id($a), 'friend_id' => $this->id($b), 'status' => 'accepted', 'created_at' => now(), 'updated_at' => now()]);
    }

    private function jpeg(int $bytes): string
    {
        return 'data:image/jpeg;base64,'.base64_encode("\xFF\xD8\xFF".str_repeat('a', $bytes - 3));
    }

    public function test_boss_de_la_semaine(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-02 10:00:00', 'Europe/Paris'));
        GameEvents::worldBoss(); // le planificateur crée le boss de la semaine (et celui de la suivante)
        $a = $this->player('Alice', 120);
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $this->as($a)->getJson('/api/bossmonde')->assertOk()->assertJsonPath('boss.hp', WorldBossController::MAX_HP)->assertJsonPath('boss.status', 'on')
            ->assertJsonPath('boss.mine', 0)->assertJsonPath('boss.rank', 0)->assertJsonPath('boss.reward.gold', [300000 + 300, 200000 + 300, 120000 + 300, 60000 + 300]);
        $this->as($a)->postJson('/api/bossmonde/hit', ['dmg' => 0])->assertStatus(422);
        $this->as($a)->postJson('/api/bossmonde/hit', ['dmg' => 99999])->assertOk()->assertJsonPath('boss.mine', 2000)->assertJsonPath('boss.today', 2000)
            ->assertJsonPath('boss.rank', 1)->assertJsonPath('boss.hp', WorldBossController::MAX_HP - 2000);
        $this->as($a)->postJson('/api/bossmonde/hit', ['dmg' => 10])->assertStatus(429);
        $this->as($b)->postJson('/api/bossmonde/hit', ['dmg' => 300])->assertOk()->assertJsonPath('boss.fighters', 2)->assertJsonPath('boss.rank', 2)
            ->assertJsonPath('boss.top.0.pseudo', 'Alice');
        $this->as($a)->postJson('/api/bossmonde/claim')->assertStatus(409); // pas encore vaincu
        // le maximum du jour
        DB::table('world_boss_hits')->where('user_id', $this->id('Alice'))->update(['day_dmg' => WorldBossController::DAY_MAX - 100]);
        Carbon::setTestNow(now()->addSeconds(3));
        $this->as($a)->postJson('/api/bossmonde/hit', ['dmg' => 2000])->assertOk()->assertJsonPath('boss.mine', 2100);
        Carbon::setTestNow(now()->addSeconds(3));
        $this->as($a)->postJson('/api/bossmonde/hit', ['dmg' => 2000])->assertStatus(429);
        // le lendemain, ça repart
        Carbon::setTestNow(now()->addDay());
        $this->as($a)->getJson('/api/bossmonde')->assertOk()->assertJsonPath('boss.today', 0);
        DB::table('world_bosses')->update(['hp' => 500]);
        $this->as($a)->postJson('/api/bossmonde/hit', ['dmg' => 2000])->assertOk()->assertJsonPath('boss.status', 'won')->assertJsonPath('boss.hp', 0)
            ->assertJsonPath('boss.claimable', true)->assertJsonPath('boss.mine', 2600);
        $this->assertSame(1, DB::table('server_news')->where('type', 'bossmonde')->count());
        Carbon::setTestNow(now()->addSeconds(3));
        $this->as($b)->postJson('/api/bossmonde/hit', ['dmg' => 10])->assertStatus(409);
        $this->as($a)->postJson('/api/bossmonde/claim')->assertOk()->assertJsonPath('gold', 300000 + 300 * 120)->assertJsonPath('rank', 1)
            ->assertJsonPath('egg', true)->assertJsonPath('potions', 5)->assertJsonPath('boss.claimed', true);
        $this->as($a)->postJson('/api/bossmonde/claim')->assertStatus(409);
        $this->as($b)->postJson('/api/bossmonde/claim')->assertStatus(409); // moins de 500 points
        $this->as($c)->postJson('/api/bossmonde/claim')->assertStatus(409);
        DB::table('world_boss_hits')->where('user_id', $this->id('Bob'))->update(['dmg' => 600]);
        $this->as($b)->postJson('/api/bossmonde/claim')->assertOk()->assertJsonPath('gold', 200000 + 300)->assertJsonPath('rank', 2);
        // rangs 4 à 10, puis les autres
        $this->assertSame(120000 + 300 * 400, WorldBossController::gold(7, 999));
        $this->assertSame(60000 + 300, WorldBossController::gold(11, 0));
        // la semaine suivante : un nouveau boss
        Carbon::setTestNow(now()->addWeek());
        $this->as($a)->getJson('/api/bossmonde')->assertOk()->assertJsonPath('boss.status', 'on')->assertJsonPath('boss.mine', 0);
        Carbon::setTestNow();
    }

    public function test_boss_de_la_semaine_admin(): void
    {
        $a = $this->player('Alice');
        $g = $this->player('Gardien');
        DB::table('users')->where('pseudo', 'Gardien')->update(['is_admin' => true]);
        $this->as($a)->postJson('/api/bossmonde/admin')->assertStatus(403);
        $this->as($g)->postJson('/api/bossmonde/admin', ['pct' => 10])->assertOk()->assertJsonPath('boss.hp', 270000)->assertJsonPath('boss.mine', WorldBossController::MIN_DMG);
        $this->as($g)->postJson('/api/bossmonde/admin', ['reset' => true])->assertOk()->assertJsonPath('boss.hp', 300000)->assertJsonPath('boss.fighters', 0);
        $this->as($g)->postJson('/api/bossmonde/admin')->assertOk()->assertJsonPath('boss.status', 'won')->assertJsonPath('boss.claimable', true);
        $this->as($g)->postJson('/api/bossmonde/claim')->assertOk()->assertJsonPath('gold', 300000 + 300);
    }

    public function test_meilleurs_amis(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $this->as($a)->getJson('/api/meilleurami')->assertOk()->assertJsonPath('best', null)->assertJsonPath('chosen_by', []);
        $this->as($a)->postJson('/api/meilleurami', [])->assertStatus(422);
        $this->as($a)->postJson('/api/meilleurami', ['user' => $this->id('Alice')])->assertStatus(422);
        $this->as($a)->postJson('/api/meilleurami', ['user' => $this->id('Bob')])->assertStatus(422); // pas encore amis
        $fab = $this->friends('Alice', 'Bob');
        $this->friends('Chloe', 'Alice');
        $this->as($a)->postJson('/api/meilleurami', ['user' => $this->id('Bob')])->assertOk()->assertJsonPath('best.pseudo', 'Bob')
            ->assertJsonPath('best.mutual', false)->assertJsonPath('best.online', false)->assertJsonPath('best.friendship', $fab)->assertJsonPath('best.session', null);
        $this->as($b)->getJson('/api/meilleurami')->assertOk()->assertJsonPath('chosen_by.0.pseudo', 'Alice');
        // Bob et Alice dans la même session, Bob en ligne
        $s = DB::table('mp_sessions')->insertGetId(['name' => 'Île', 'code' => 'ABCD', 'code_expires_at' => now()->addDay(), 'public_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        DB::table('users')->whereIn('pseudo', ['Alice', 'Bob'])->update(['mp_session_id' => $s]);
        DB::table('mp_presence')->insert(['session_id' => $s, 'user_id' => $this->id('Bob'), 'pseudo' => 'Bob', 'world' => 'hub_origine', 'state' => '{}', 'seen_at' => now()->getTimestampMs()]);
        $this->as($b)->postJson('/api/meilleurami', ['user' => $this->id('Alice')])->assertOk()->assertJsonPath('best.mutual', true);
        $this->assertSame(1, DB::table('server_news')->where('type', 'meilleursamis')->count());
        $this->as($b)->postJson('/api/meilleurami', ['user' => $this->id('Alice')])->assertOk();
        $this->assertSame(1, DB::table('server_news')->where('type', 'meilleursamis')->count()); // pas deux fois
        $this->as($a)->getJson('/api/meilleurami')->assertOk()->assertJsonPath('best.mutual', true)->assertJsonPath('best.online', true)
            ->assertJsonPath('best.world', 'hub_origine')->assertJsonPath('best.same_session', true)->assertJsonPath('best.session', 'Île');
        // Chloe choisit Alice ; puis Alice retire Chloe de ses amis : Chloe n'est plus listée
        $this->as($c)->postJson('/api/meilleurami', ['user' => $this->id('Alice')])->assertOk();
        $this->as($a)->getJson('/api/meilleurami')->assertJsonCount(2, 'chosen_by');
        DB::table('friendships')->where('user_id', $this->id('Chloe'))->delete();
        $this->as($a)->getJson('/api/meilleurami')->assertJsonCount(1, 'chosen_by');
        $this->as($c)->getJson('/api/meilleurami')->assertJsonPath('best', null);
        $this->as($a)->postJson('/api/meilleurami', ['user' => null])->assertOk()->assertJsonPath('best', null);
        $this->as($b)->getJson('/api/meilleurami')->assertJsonPath('best.mutual', false);
    }

    public function test_journal_du_serveur(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->getJson('/api/nouvelles')->assertOk()->assertJsonPath('news', []);
        $this->as($a)->postJson('/api/nouvelles', ['type' => 'pirate'])->assertStatus(422);
        $this->as($a)->postJson('/api/nouvelles', ['type' => 'boss'])->assertStatus(422);
        $this->as($a)->postJson('/api/nouvelles', ['type' => 'boss', 'name' => '<<<>>>'])->assertStatus(422);
        $this->as($a)->postJson('/api/nouvelles', ['type' => 'niveau'])->assertStatus(422);
        $this->as($a)->postJson('/api/nouvelles', ['type' => 'niveau', 'n' => 75])->assertStatus(422);
        $this->as($a)->postJson('/api/nouvelles', ['type' => 'niveau', 'n' => 450])->assertStatus(422);
        $this->as($a)->postJson('/api/nouvelles', ['type' => 'niveau', 'n' => 0])->assertStatus(422);
        $this->as($a)->postJson('/api/nouvelles', ['type' => 'boss', 'name' => 'Titan <b>idiot</b>'])->assertCreated()->assertJsonPath('text', '⚔️ Alice a vaincu Titan bidiotb !');
        $this->as($a)->postJson('/api/nouvelles', ['type' => 'niveau', 'n' => 100])->assertStatus(429); // 15 s entre deux
        $this->travel(20)->seconds();
        $this->as($a)->postJson('/api/nouvelles', ['type' => 'boss', 'name' => 'Titan <b>idiot</b>'])->assertStatus(409); // déjà dans le journal
        $this->as($a)->postJson('/api/nouvelles', ['type' => 'poisson', 'name' => 'Thon', 'n' => 1234])->assertCreated()->assertJsonPath('text', '🎣 Alice a pêché Thon de 1 234 kg !');
        $this->as($b)->postJson('/api/nouvelles', ['type' => 'niveau', 'n' => 400])->assertCreated()->assertJsonPath('news.0.text', '⭐ Bob a atteint le niveau 400 !');
        $this->getJson('/api/nouvelles')->assertOk()->assertJsonCount(3, 'news');
        // 20 par heure au plus
        DB::table('server_news')->insert(array_fill(0, 20, ['user_id' => $this->id('Alice'), 'pseudo' => 'Alice', 'type' => 'boss', 'text' => 'x', 'created_at' => now()->subMinutes(5), 'updated_at' => now()]));
        $this->travel(20)->seconds();
        $this->as($a)->postJson('/api/nouvelles', ['type' => 'succes', 'name' => 'Chasseur'])->assertStatus(429);
        // on ne garde que les 500 dernières
        $u = DB::table('users')->where('pseudo', 'Bob')->first();
        $max = (int) DB::table('server_news')->max('id');
        DB::table('server_news')->insert(array_map(fn ($i) => ['user_id' => $u->id, 'pseudo' => 'Bob', 'type' => 'boss', 'text' => 'x'.$i, 'created_at' => now(), 'updated_at' => now()], range(1, 600 - $max - 1)));
        NewsController::add(User::find($u->id), 'boss', 'le 600e');
        $this->assertSame(600, DB::table('server_news')->count());
        GameEvents::cleanup(); // le planificateur fait le ménage
        $this->assertSame(500, DB::table('server_news')->count());
        $this->getJson('/api/nouvelles')->assertJsonCount(50, 'news')->assertJsonPath('news.0.text', 'le 600e');
    }

    public function test_galerie_de_photos(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $g = $this->player('Gardien');
        DB::table('users')->where('pseudo', 'Gardien')->update(['is_admin' => true]);
        $this->as($a)->getJson('/api/galerie')->assertOk()->assertJsonPath('tri', 'top')->assertJsonPath('photos', [])->assertJsonPath('pages', 1);
        $this->as($a)->postJson('/api/galerie', ['data' => 'data:image/png;base64,AAAA'])->assertStatus(422);
        $this->as($a)->postJson('/api/galerie', ['data' => 'data:image/jpeg;base64,'.base64_encode('pas une image')])->assertStatus(422);
        $this->as($a)->postJson('/api/galerie', ['data' => 'data:image/jpeg;base64,A'])->assertStatus(422);
        $this->as($a)->postJson('/api/galerie', ['data' => $this->jpeg(81 * 1024)])->assertStatus(422); // trop lourde
        $this->as($a)->postJson('/api/galerie', ['data' => $this->jpeg(2000), 'caption' => 'Mon île'])->assertCreated()->assertJsonPath('photos.0.caption', 'Mon île')
            ->assertJsonPath('photos.0.mine', true)->assertJsonPath('photos.0.can_delete', true);
        $this->as($a)->postJson('/api/galerie', ['data' => $this->jpeg(2000)])->assertStatus(429);
        foreach ([1, 2, 3] as $i) {
            $this->travel(61)->seconds();
            $this->as($a)->postJson('/api/galerie', ['data' => $this->jpeg(1000 + $i)])->assertCreated();
        }
        $this->assertSame(3, DB::table('photos')->where('user_id', $this->id('Alice'))->count()); // la plus vieille est remplacée
        $this->assertSame(0, DB::table('photos')->where('caption', 'Mon île')->count());
        $this->as($b)->postJson('/api/galerie', ['data' => $this->jpeg(3000)])->assertCreated();
        $ids = DB::table('photos')->orderBy('id')->pluck('id')->all();
        $this->as($b)->postJson('/api/galerie/999999/vote')->assertStatus(404);
        $this->as($b)->postJson('/api/galerie/'.$ids[3].'/vote')->assertStatus(422); // sa propre photo
        $this->as($b)->postJson('/api/galerie/'.$ids[1].'/vote')->assertOk()->assertJsonPath('photos.0.id', $ids[1])->assertJsonPath('photos.0.voted', true)
            ->assertJsonPath('photos.0.week_votes', 1)->assertJsonPath('photos.0.can_delete', false);
        $this->as($b)->postJson('/api/galerie/'.$ids[1].'/vote')->assertStatus(409);
        $this->as($g)->postJson('/api/galerie/'.$ids[1].'/vote')->assertOk()->assertJsonPath('photos.0.votes', 2)->assertJsonPath('photos.0.can_delete', true);
        $this->as($a)->getJson('/api/galerie?tri=new')->assertOk()->assertJsonPath('photos.0.id', $ids[3]);
        $this->as($a)->getJson('/api/galerie?tri=mine&page=2')->assertOk()->assertJsonPath('photos', [])->assertJsonPath('page', 2);
        $this->as($a)->getJson('/api/galerie?tri=mine')->assertOk()->assertJsonCount(3, 'photos');
        $this->as($a)->getJson('/api/galerie?tri=bizarre')->assertOk()->assertJsonPath('tri', 'top');
        // un vote de plus d'une semaine ne compte plus dans le tri de la semaine
        $this->travel(8)->days();
        $this->as($a)->getJson('/api/galerie')->assertOk()->assertJsonPath('photos.0.week_votes', 0)->assertJsonPath('photos.0.votes', 2);
        // effacer : la sienne, ou n'importe laquelle pour un admin
        $this->as($b)->postJson('/api/galerie/'.$ids[1].'/delete')->assertStatus(404);
        $this->as($a)->postJson('/api/galerie/'.$ids[1].'/delete')->assertOk()->assertJsonCount(3, 'photos');
        $this->as($g)->postJson('/api/galerie/'.$ids[3].'/delete')->assertOk()->assertJsonCount(2, 'photos');
        $this->as($g)->postJson('/api/galerie/'.$ids[3].'/delete')->assertStatus(404);
    }
}
