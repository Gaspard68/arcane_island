<?php

namespace Tests\Feature;

use App\Http\Controllers\MultiplayerController;
use App\Models\User;
use App\Support\WeekReport;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Liste 7 : nouveaux modèles montrés d'abord aux rois, bilan de la semaine. */
class Liste7Test extends TestCase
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

    public function test_les_rois_montrent_les_nouveaux_modeles_a_tous(): void
    {
        $g = $this->player('Gaspard');
        $modo = $this->player('Modo');
        User::where('pseudo', 'Modo')->update(['is_admin' => true]);
        $this->flushHeaders()->getJson('/api/serveur')->assertOk()->assertJsonPath('models', false);
        $this->as($modo)->postJson('/api/admin/serveur/modeles', ['on' => true])->assertStatus(403); // admin, mais pas roi
        $this->as($g)->postJson('/api/admin/serveur/modeles', [])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/serveur/modeles', ['on' => true])->assertOk();
        $this->flushHeaders()->getJson('/api/serveur')->assertJsonPath('models', true);
        $this->assertSame('reglage_models', DB::table('admin_logs')->orderByDesc('id')->value('action'));
        $this->as($g)->postJson('/api/admin/serveur/modeles', ['on' => false])->assertOk();
        $this->flushHeaders()->getJson('/api/serveur')->assertJsonPath('models', false);
    }

    public function test_bilan_de_la_semaine(): void
    {
        $this->travelTo(Carbon::parse('2026-12-30 18:00', 'Europe/Paris')); // un mercredi
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $ids = User::orderBy('id')->pluck('id');
        User::query()->update(['last_seen_at' => now()]);
        $s = DB::table('mp_sessions')->insertGetId(['name' => 'S', 'code' => 'ABCD', 'code_expires_at' => now()->addDay(), 'public_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        foreach ([[1, 'crique'], [2, 'crique']] as [$k, $w]) {
            DB::table('mp_presence')->insert(['user_id' => $ids[$k - 1], 'session_id' => $s, 'pseudo' => 'J'.$k, 'world' => $w, 'state' => '{}', 'seen_at' => MultiplayerController::nowMs()]);
        }
        DB::table('island_minutes')->insert(['day' => '2026-09-01', 'world' => 'vieux', 'minutes' => 9]);
        WeekReport::sampleIslands();
        WeekReport::sampleIslands();
        $this->assertSame(4, (int) DB::table('island_minutes')->sum('minutes')); // et le vieux jour est parti
        DB::table('online_peaks')->insert(['day' => '2026-12-29', 'accounts' => 3, 'guests' => 4, 'total' => 7]);
        DB::table('client_errors')->insert(['hash' => 'a', 'message' => 'x est vide', 'count' => 5, 'created_at' => now()->subMonth(), 'updated_at' => now()]);
        DB::table('player_reports')->insert(['reporter_id' => $ids[0], 'target_id' => $ids[1], 'reason' => 'insultes', 'status' => 'open', 'created_at' => now(), 'updated_at' => now()]);

        $this->as($bob)->getJson('/api/admin/bilans')->assertStatus(403);
        $r = $this->as($g)->getJson('/api/admin/bilans')->assertOk()->assertJsonCount(0, 'reports')->json('now');
        $this->assertSame('2026-12-28', $r['week']);
        $this->assertSame([2, 0, 2, 7, 1, 0, 1, 1], [$r['players'], $r['guests'], $r['accounts'], $r['peak'], $r['errors'], $r['errors_new'], $r['reports'], $r['reports_open']]);
        $this->assertSame([['world' => 'crique', 'minutes' => 4]], $r['islands']);
        $this->assertSame([['message' => 'x est vide', 'count' => 5]], $r['worst']);

        for ($i = 0; $i < WeekReport::KEEP; $i++) {
            DB::table('weekly_reports')->insert(['week' => Carbon::parse('2026-12-21')->subWeeks($i)->toDateString(), 'data' => '{"players":1}', 'created_at' => now()]);
        }
        WeekReport::write();
        WeekReport::write(); // une seule fois par semaine
        $this->assertSame(WeekReport::KEEP, DB::table('weekly_reports')->count());
        $this->as($g)->getJson('/api/admin/bilans')->assertJsonCount(8, 'reports')->assertJsonPath('reports.0.week', '2026-12-28')->assertJsonPath('reports.0.peak', 7);
    }

    public function test_le_bilan_part_le_dimanche_a_20_heures(): void
    {
        $e = collect($this->app->make(Schedule::class)->events())->keyBy('description');
        $this->assertSame('0 20 * * 0', $e['bilan-de-la-semaine']->expression);
        $this->assertSame('Europe/Paris', $e['bilan-de-la-semaine']->timezone);
        $e['bilan-de-la-semaine']->run($this->app);
        $e['temps-par-ile']->run($this->app);
        $this->assertSame(1, DB::table('weekly_reports')->count());
    }
}
