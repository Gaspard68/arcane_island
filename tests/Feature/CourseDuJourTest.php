<?php

namespace Tests\Feature;

use App\Http\Controllers\DailyRunController;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** 2.263 : la course du jour (le plus de monstres battus en 3 minutes) et son classement. */
class CourseDuJourTest extends TestCase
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

    private function course(string $token, int $score, int $seconds = 180)
    {
        $this->as($token)->postJson('/api/course-du-jour/depart')->assertOk()->assertJsonPath('seconds', DailyRunController::SECONDS);
        $this->travel($seconds)->seconds();

        return $this->as($token)->postJson('/api/course-du-jour/arrivee', ['score' => $score]);
    }

    public function test_courses_records_et_classement(): void
    {
        $this->travelTo(now()->setTime(12, 0)); // en plein milieu de la journée : le test ne change pas de jour par hasard
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $c = $this->player('Chloe');

        $this->as($a)->getJson('/api/course-du-jour')->assertOk()->assertJsonPath('me.best', 0)->assertJsonPath('me.rank', null)
            ->assertJsonPath('players', 0)->assertJsonPath('runs_left', DailyRunController::RUNS_PER_DAY)->assertJsonCount(0, 'top');

        // pas de course en cours
        $this->as($a)->postJson('/api/course-du-jour/arrivee', ['score' => 5])->assertStatus(409);
        // un score impossible
        $this->as($a)->postJson('/api/course-du-jour/arrivee', ['score' => DailyRunController::MAX_SCORE + 1])->assertStatus(422);

        $this->course($a, 30)->assertOk()->assertJsonPath('record', true)->assertJsonPath('me.best', 30)->assertJsonPath('me.rank', 1);
        $this->course($b, 42)->assertOk()->assertJsonPath('me.rank', 1);
        $this->course($c, 30)->assertOk()->assertJsonPath('me.rank', 2);
        // moins bien que son record : le record reste
        $this->course($a, 10)->assertOk()->assertJsonPath('record', false)->assertJsonPath('me.best', 30)->assertJsonPath('me.runs', 2);

        $this->as($a)->getJson('/api/course-du-jour')->assertJsonPath('players', 3)
            ->assertJsonPath('top.0.pseudo', 'Bob')->assertJsonPath('top.0.best', 42)
            ->assertJsonPath('top.1.pseudo', 'Alice') // à égalité, celui qui l'a fait en premier
            ->assertJsonPath('top.2.pseudo', 'Chloe')->assertJsonPath('runs_left', DailyRunController::RUNS_PER_DAY - 2);

        // une course finie trop tôt ne compte pas (et peut se finir ensuite), une course trop longue est oubliée
        $this->as($a)->postJson('/api/course-du-jour/depart')->assertOk();
        $this->travel(60)->seconds();
        $this->as($a)->postJson('/api/course-du-jour/arrivee', ['score' => 99])->assertStatus(422);
        $this->travel(DailyRunController::MAX_SECONDS)->seconds();
        $this->as($a)->postJson('/api/course-du-jour/arrivee', ['score' => 99])->assertStatus(409);
        $this->as($a)->postJson('/api/course-du-jour/arrivee', ['score' => 99])->assertStatus(409);
        $this->as($a)->getJson('/api/course-du-jour')->assertJsonPath('me.best', 30);

        // un nouveau jour : un nouveau classement
        $this->travel(1)->days();
        $this->as($a)->getJson('/api/course-du-jour')->assertJsonPath('me.best', 0)->assertJsonPath('players', 0);
    }

    public function test_vingt_courses_par_jour_au_plus(): void
    {
        $a = $this->player('Alice');
        DB::table('daily_runs')->insert(['day' => now()->toDateString(), 'user_id' => DB::table('users')->where('pseudo', 'Alice')->value('id'), 'pseudo' => 'Alice',
            'runs' => DailyRunController::RUNS_PER_DAY, 'created_at' => now(), 'updated_at' => now()]);
        $this->as($a)->postJson('/api/course-du-jour/depart')->assertStatus(429);
        $this->as($a)->getJson('/api/course-du-jour')->assertJsonPath('runs_left', 0);
    }
}
