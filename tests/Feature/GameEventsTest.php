<?php

namespace Tests\Feature;

use App\Http\Controllers\GuildController;
use App\Http\Controllers\InvasionController;
use App\Http\Controllers\TournamentController;
use App\Models\User;
use App\Support\GameEvents;
use Carbon\Carbon;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Le planificateur (App\Support\GameEvents) : les événements à heure fixe sont créés et terminés sans attendre un joueur. */
class GameEventsTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $pseudo): User
    {
        return User::factory()->create(['pseudo' => $pseudo]);
    }

    private function token(User $u): string
    {
        $this->app['auth']->forgetGuards();

        return $u->createToken('test')->plainTextToken;
    }

    private function as(User $u): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($this->token($u));
    }

    private function mpSession(User $owner): int
    {
        return DB::table('mp_sessions')->insertGetId(['name' => 'S', 'code' => strtoupper(substr(md5((string) $owner->id), 0, 6)), 'code_expires_at' => now()->addHour(),
            'owner_id' => $owner->id, 'public_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
    }

    public function test_toutes_les_taches_sont_planifiees_et_tournent(): void
    {
        $events = collect(app(Schedule::class)->events());
        $this->assertSame(['duels-et-jeux-de-groupe', 'boss-de-session', 'encheres-finies', 'invasions', 'boss-de-la-semaine', 'tournoi-de-la-semaine',
            'guildes-nouvelle-semaine', 'raids-de-guilde', 'maires-des-villages', 'village-des-iles', 'rendez-vous-entre-amis', 'bingo', 'village-contre-village', 'sessions-vides', 'cagnottes-et-tresors', 'corbeille-des-comptes', 'menage', 'joueurs-connectes', 'temps-par-ile', 'bilan-de-la-semaine', 'ile-qui-grandit', 'concours-de-la-semaine'], $events->pluck('description')->all());
        $events->each(fn ($e) => $e->run($this->app));
        $this->assertSame(2, DB::table('world_bosses')->count());
        $this->assertSame(2, DB::table('tournaments')->count());
    }

    public function test_invasions_creees_d_avance_et_changement_d_heure(): void
    {
        $this->travelTo(Carbon::parse('2026-12-01 14:30:00', 'Europe/Paris'));
        GameEvents::invasions();
        GameEvents::invasions(); // une seule fois chacune
        $this->assertSame([Carbon::parse('2026-12-01 15:00:00', 'Europe/Paris')->getTimestampMs()], DB::table('invasions')->pluck('starts_ms')->map(fn ($v) => (int) $v)->all());
        // le jour du passage à l'heure d'été (29 mars 2026, 2 h → 3 h) : la suivante n'est pas préparée d'avance, elle est créée à son heure
        DB::table('invasions')->delete();
        $this->travelTo(Carbon::parse('2026-03-29 01:20:00', 'Europe/Paris'));
        GameEvents::invasions();
        $this->assertSame(0, DB::table('invasions')->count());
        $this->travelTo(Carbon::parse('2026-03-29 03:05:00', 'Europe/Paris'));
        GameEvents::invasions();
        $this->assertSame(Carbon::parse('2026-03-29 03:00:00', 'Europe/Paris')->getTimestampMs(), (int) DB::table('invasions')->orderBy('id')->value('starts_ms'));
        $this->assertSame(0, InvasionController::slot(Carbon::parse('2026-03-29 03:00:00', 'Europe/Paris')->getTimestampMs())[1]);
    }

    public function test_boss_de_session_seulement_la_ou_quelqu_un_joue(): void
    {
        $this->travelTo(Carbon::parse('2027-01-10 14:01:00', 'Europe/Paris'));
        $a = $this->user('Alice');
        $b = $this->user('Bob');
        $sa = $this->mpSession($a);
        $sb = $this->mpSession($b);
        DB::table('mp_presence')->insert([
            ['session_id' => $sa, 'user_id' => $a->id, 'pseudo' => 'Alice', 'world' => 'plaines', 'state' => '{}', 'seen_at' => now()->getTimestampMs()],
            ['session_id' => $sb, 'user_id' => $b->id, 'pseudo' => 'Bob', 'world' => 'plaines', 'state' => '{}', 'seen_at' => now()->subMinutes(5)->getTimestampMs()],
        ]);
        GameEvents::sessionBosses();
        $this->assertSame([$sa], DB::table('session_bosses')->pluck('session_id')->map(fn ($v) => (int) $v)->all()); // Bob est parti depuis 5 min
        $this->travel(8)->minutes(); // 14 h 09
        GameEvents::sessionBosses();
        $this->assertSame('on', DB::table('session_bosses')->value('status'));
        $this->travel(2)->minutes(); // 14 h 11 : il repart
        GameEvents::sessionBosses();
        $this->assertSame('gone', DB::table('session_bosses')->value('status'));
    }

    public function test_tournoi_tire_le_samedi_par_le_planificateur(): void
    {
        $this->travelTo(Carbon::parse('2026-12-04 23:59:00', 'Europe/Paris')); // vendredi soir
        GameEvents::tournaments();
        $t = DB::table('tournaments')->where('week', TournamentController::week())->first();
        foreach (['Alice', 'Bob'] as $p) {
            DB::table('tournament_players')->insert(['tournament_id' => $t->id, 'user_id' => $this->user($p)->id, 'pseudo' => $p, 'level' => 5, 'created_at' => now(), 'updated_at' => now()]);
        }
        GameEvents::tournaments();
        $this->assertNull(DB::table('tournaments')->find($t->id)->bracket);
        $this->travel(2)->minutes(); // samedi 0 h 01
        GameEvents::tournaments();
        $this->assertNotNull(DB::table('tournaments')->find($t->id)->bracket);
        $this->assertSame([202649, 202650], DB::table('tournaments')->orderBy('week')->pluck('week')->map(fn ($v) => (int) $v)->all());
    }

    public function test_pas_encore_cree_par_le_planificateur(): void
    {
        $a = $this->user('Alice');
        // boss de la semaine
        $this->as($a)->getJson('/api/bossmonde')->assertOk()->assertJsonPath('boss', null);
        $this->as($a)->postJson('/api/bossmonde/hit', ['dmg' => 10])->assertStatus(409)->assertJsonPath('boss', null);
        $this->as($a)->postJson('/api/bossmonde/claim')->assertStatus(409);
        // tournoi
        $this->as($a)->getJson('/api/tournoi')->assertOk()->assertJsonPath('tournament', null);
        $this->as($a)->postJson('/api/tournoi/join')->assertStatus(409)->assertJsonPath('tournament', null);
        $this->as($a)->postJson('/api/tournoi/claim')->assertStatus(409)->assertJsonPath('tournament', null);
        // raid de guilde (créé avec la guilde, ici effacé)
        $this->as($a)->postJson('/api/guild', ['name' => 'Les Loups', 'tag' => 'LOUP'])->assertCreated();
        $this->assertSame(2, DB::table('guild_raids')->count()); // cette semaine et la suivante
        DB::table('guild_raids')->delete();
        $this->as($a)->getJson('/api/raid')->assertOk()->assertJsonPath('raid', null);
        $this->as($a)->postJson('/api/raid/hit', ['pct' => 1])->assertStatus(409)->assertJsonPath('raid', null);
        $this->as($a)->postJson('/api/raid/claim')->assertStatus(409);
        GameEvents::guildRaids();
        GameEvents::guildRaids();
        $this->assertSame([GuildController::week(), GuildController::week(1)], DB::table('guild_raids')->orderBy('week')->pluck('week')->map(fn ($v) => (int) $v)->all());
        $this->as($a)->getJson('/api/raid')->assertOk()->assertJsonPath('raid.hp', 100);
    }

    public function test_guildes_remises_a_zero_chaque_semaine(): void
    {
        $a = $this->user('Alice');
        $this->as($a)->postJson('/api/guild', ['name' => 'Les Loups', 'tag' => 'LOUP'])->assertCreated();
        $this->as($a)->postJson('/api/guild/kills', ['n' => 50])->assertOk()->assertJsonPath('guild.week_kills', 50);
        $this->travel(7)->days();
        $this->as($a)->getJson('/api/guild')->assertJsonPath('guild.week_kills', 0); // montré à zéro avant même le planificateur
        GameEvents::guildWeeks();
        $this->assertSame([GuildController::week(), 0, 50], [(int) DB::table('guilds')->value('week'), (int) DB::table('guilds')->value('week_kills'), (int) DB::table('guilds')->value('xp')]);
        $this->as($a)->postJson('/api/guild/kills', ['n' => 5])->assertOk()->assertJsonPath('guild.week_kills', 5)->assertJsonPath('guild.xp', 55);
    }

    public function test_duels_et_jeux_de_groupe_termines_par_le_planificateur(): void
    {
        $a = $this->user('Alice');
        $b = $this->user('Bob');
        $s = $this->mpSession($a);
        $duel = ['session_id' => $s, 'a_id' => $a->id, 'b_id' => $b->id, 'a_pseudo' => 'Alice', 'b_pseudo' => 'Bob', 'created_at' => now(), 'updated_at' => now()];
        $pending = DB::table('duels')->insertGetId($duel);
        $fight = DB::table('duels')->insertGetId(['status' => 'fighting', 'started_at' => now(), 'b_hp' => 40] + $duel);
        $game = ['session_id' => $s, 'world' => 'plaines', 'type' => 'roi', 'host_id' => $a->id, 'winners' => '[]', 'created_at' => now(), 'updated_at' => now()];
        $lobby = DB::table('party_games')->insertGetId($game);
        $on = DB::table('party_games')->insertGetId(['status' => 'on', 'started_at' => now(), 'ends_at' => now()->addMinutes(2)] + $game);
        DB::table('party_players')->insert([
            ['game_id' => $on, 'user_id' => $a->id, 'pseudo' => 'Alice', 'score' => 30, 'created_at' => now(), 'updated_at' => now()],
            ['game_id' => $on, 'user_id' => $b->id, 'pseudo' => 'Bob', 'score' => 10, 'created_at' => now(), 'updated_at' => now()],
        ]);
        GameEvents::fights();
        $this->assertSame(['pending', 'fighting'], DB::table('duels')->orderBy('id')->pluck('status')->all()); // rien n'est encore fini
        $this->assertSame(['lobby', 'on'], DB::table('party_games')->orderBy('id')->pluck('status')->all());

        $this->travel(11)->minutes();
        GameEvents::fights();
        $this->assertSame('expired', DB::table('duels')->where('id', $pending)->value('status'));
        $this->assertSame([$a->id, 'done'], [(int) DB::table('duels')->where('id', $fight)->value('winner_id'), DB::table('duels')->where('id', $fight)->value('status')]);
        $this->assertSame(['done', '[]'], [DB::table('party_games')->where('id', $lobby)->value('status'), DB::table('party_games')->where('id', $lobby)->value('winners')]);
        $this->assertSame(['Alice'], json_decode(DB::table('party_games')->where('id', $on)->value('winners'), true));

        $this->travel(2)->days();
        GameEvents::fights();
        $this->assertSame(0, DB::table('party_games')->count());
    }

    public function test_sessions_vides_et_menage(): void
    {
        $a = $this->user('Alice');
        $s = $this->mpSession($a);
        $this->assertSame(0, GameEvents::emptySessions()); // trop récente
        $this->travel(6)->minutes();
        $this->assertSame(1, GameEvents::emptySessions());
        $this->assertDatabaseMissing('mp_sessions', ['id' => $s]);
    }
}
