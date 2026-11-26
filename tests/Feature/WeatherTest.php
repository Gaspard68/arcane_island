<?php

namespace Tests\Feature;

use App\Http\Controllers\WeatherController;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class WeatherTest extends TestCase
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

    public function test_seul_un_admin_change_la_meteo_et_elle_vaut_pour_tous(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->getJson('/api/weather')->assertOk()->assertJsonPath('weather', null);
        $this->as($bob)->postJson('/api/weather', ['env' => 'air', 'kind' => 'neige'])->assertStatus(403);
        $this->as($g)->postJson('/api/weather', ['env' => 'air', 'kind' => 'Neige!'])->assertStatus(422);
        $this->as($g)->postJson('/api/weather', ['env' => 'piscine', 'kind' => 'neige'])->assertStatus(422);
        $all = 'soleil+nuages+pluie+orage+tornade+grele+tempete_sable+eruption+neige+brouillard+calme+courant+trouble+tempete_mer+neige_marine+meteores+tempete_solaire+poussiere+etoiles_filantes';
        $this->as($g)->postJson('/api/weather', ['env' => 'air', 'kind' => $all])->assertOk()->assertJsonPath('weather.air', $all); // tout se combine
        $this->as($g)->postJson('/api/weather', ['env' => 'air', 'kind' => str_repeat('a', 256)])->assertStatus(422);

        $this->as($g)->postJson('/api/weather', ['env' => 'air', 'kind' => 'neige+brouillard'])->assertOk()->assertJsonPath('weather.air', 'neige+brouillard');
        $this->as($g)->postJson('/api/weather', ['env' => 'season', 'kind' => 'hiver'])->assertJsonPath('weather.season', 'hiver')->assertJsonPath('weather.air', 'neige+brouillard');
        $this->flushHeaders()->getJson('/api/weather')->assertJsonPath('weather.air', 'neige+brouillard')->assertJsonPath('weather.by', 'Gaspard')->assertJsonPath('weather.eau', null);

        // retour à la météo automatique : « Automatique » partout
        $this->as($g)->postJson('/api/weather', ['env' => 'air', 'kind' => null])->assertJsonPath('weather.season', 'hiver');
        $this->as($g)->postJson('/api/weather', ['env' => 'season'])->assertJsonPath('weather', null);
        $this->assertSame(0, DB::table('world_weather')->count());
    }

    public function test_la_meteo_revient_quand_l_admin_ferme_le_jeu_ou_se_deconnecte(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->as($g)->postJson('/api/weather', ['env' => 'air', 'kind' => 'orage']);
        $this->travel(60)->seconds();
        $this->as($bob)->postJson('/api/weather/ping')->assertJsonPath('weather.air', 'orage'); // le signal de Bob ne compte pas
        $this->as($g)->postJson('/api/weather/ping')->assertJsonPath('weather.air', 'orage');
        $this->travel(60)->seconds();
        $this->flushHeaders()->getJson('/api/weather')->assertJsonPath('weather.air', 'orage'); // Gaspard a envoyé son signal il y a 60 s
        $this->travel(WeatherController::ALIVE_MS / 1000)->seconds();
        $this->getJson('/api/weather')->assertJsonPath('weather', null); // plus de signal : il a fermé le jeu

        $this->as($g)->postJson('/api/weather', ['env' => 'espace', 'kind' => 'meteores']);
        $this->as($g)->postJson('/api/logout')->assertOk();
        $this->flushHeaders()->getJson('/api/weather')->assertJsonPath('weather', null);
    }

    public function test_la_meteo_s_arrete_si_l_admin_perd_ses_pouvoirs(): void
    {
        $alice = $this->player('Alice');
        DB::table('users')->where('pseudo', 'Alice')->update(['is_admin' => true]);
        $this->as($alice)->postJson('/api/weather', ['env' => 'eau', 'kind' => 'courant'])->assertJsonPath('weather.eau', 'courant');
        DB::table('users')->where('pseudo', 'Alice')->update(['is_admin' => false]);
        $this->flushHeaders()->getJson('/api/weather')->assertJsonPath('weather', null);
    }
}
