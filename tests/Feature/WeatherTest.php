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

    /** $who rejoint la session de $host */
    private function joinOf(string $who, string $host): void
    {
        $code = $this->as($host)->postJson('/api/mp/hello')->json('session.code');
        $this->as($who)->postJson('/api/mp/join', ['code' => $code])->assertOk();
    }

    public function test_seul_un_admin_change_la_meteo_et_seulement_dans_sa_session(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $zoe = $this->player('Zoe');
        $this->joinOf($bob, $g); // Bob joue avec Gaspard ; Zoé est dans sa propre session
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/weather')->assertOk()->assertJsonPath('weather', null);
        $this->as($bob)->postJson('/api/weather', ['env' => 'air', 'kind' => 'neige'])->assertStatus(403);
        $this->as($g)->postJson('/api/weather', ['env' => 'air', 'kind' => 'Neige!'])->assertStatus(422);
        $this->as($g)->postJson('/api/weather', ['env' => 'piscine', 'kind' => 'neige'])->assertStatus(422);
        $this->as($g)->postJson('/api/weather', ['env' => 'time', 'kind' => 'neige'])->assertStatus(422);
        $all = 'soleil+nuages+pluie+orage+tornade+grele+tempete_sable+eruption+neige+brouillard+calme+courant+trouble+tempete_mer+neige_marine+meteores+tempete_solaire+poussiere+etoiles_filantes';
        $this->as($g)->postJson('/api/weather', ['env' => 'air', 'kind' => $all])->assertOk()->assertJsonPath('weather.air', $all); // tout se combine
        $this->as($g)->postJson('/api/weather', ['env' => 'air', 'kind' => str_repeat('a', 256)])->assertStatus(422);

        $this->as($g)->postJson('/api/weather', ['env' => 'air', 'kind' => 'neige+brouillard'])->assertOk()->assertJsonPath('weather.air', 'neige+brouillard');
        $this->as($g)->postJson('/api/weather', ['env' => 'season', 'kind' => 'hiver'])->assertJsonPath('weather.season', 'hiver')->assertJsonPath('weather.air', 'neige+brouillard');
        $this->as($g)->postJson('/api/weather', ['env' => 'time', 'kind' => 'night'])->assertJsonPath('weather.time', 'night');
        $this->as($bob)->getJson('/api/weather')->assertJsonPath('weather.air', 'neige+brouillard')->assertJsonPath('weather.by', 'Gaspard')->assertJsonPath('weather.eau', null);
        $this->as($bob)->postJson('/api/mp/sync', ['world' => 'plaines'])->assertJsonPath('weather.time', 'night')->assertJsonPath('weather.season', 'hiver');

        // les autres sessions et les invités gardent la météo commune
        $this->as($zoe)->getJson('/api/weather')->assertJsonPath('weather', null);
        $this->as($zoe)->postJson('/api/mp/sync', ['world' => 'plaines'])->assertJsonPath('weather', null);
        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->getJson('/api/weather')->assertJsonPath('weather', null);

        // retour à la météo automatique : « Automatique » partout
        $this->as($g)->postJson('/api/weather', ['env' => 'air', 'kind' => null])->assertJsonPath('weather.season', 'hiver');
        $this->as($g)->postJson('/api/weather', ['env' => 'time'])->assertJsonPath('weather.time', null);
        $this->as($g)->postJson('/api/weather', ['env' => 'season'])->assertJsonPath('weather', null);
        $this->assertSame(0, DB::table('world_weather')->count());
    }

    public function test_deux_admins_dans_deux_sessions_ont_chacun_leur_meteo(): void
    {
        $g = $this->player('Gaspard');
        $alice = $this->player('Alice');
        DB::table('users')->where('pseudo', 'Alice')->update(['is_admin' => true]);
        $this->as($g)->postJson('/api/weather', ['env' => 'air', 'kind' => 'orage'])->assertOk();
        $this->as($alice)->postJson('/api/weather', ['env' => 'air', 'kind' => 'neige'])->assertOk();
        $this->as($g)->getJson('/api/weather')->assertJsonPath('weather.air', 'orage');
        $this->as($alice)->getJson('/api/weather')->assertJsonPath('weather.air', 'neige');
        $this->assertSame(2, DB::table('world_weather')->count());

        // Alice rejoint la session de Gaspard : sa météo s'arrête, elle a celle de Gaspard
        $this->joinOf($alice, $g);
        $this->as($alice)->getJson('/api/weather')->assertJsonPath('weather.air', 'orage');
        $this->assertSame(1, DB::table('world_weather')->count());
        // elle la change : c'est maintenant la sienne, pour toute la session
        $this->as($alice)->postJson('/api/weather', ['env' => 'air', 'kind' => 'pluie'])->assertJsonPath('weather.by', 'Alice');
        $this->as($g)->getJson('/api/weather')->assertJsonPath('weather.air', 'pluie');
    }

    public function test_la_meteo_revient_quand_l_admin_ferme_le_jeu_ou_se_deconnecte(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->joinOf($bob, $g);
        $this->as($g)->postJson('/api/weather', ['env' => 'air', 'kind' => 'orage']);
        $this->travel(60)->seconds();
        $this->as($bob)->postJson('/api/weather/ping')->assertJsonPath('weather.air', 'orage'); // le signal de Bob ne compte pas
        $this->as($g)->postJson('/api/weather/ping')->assertJsonPath('weather.air', 'orage');
        $this->travel(60)->seconds();
        $this->as($bob)->getJson('/api/weather')->assertJsonPath('weather.air', 'orage'); // Gaspard a envoyé son signal il y a 60 s
        $this->travel(WeatherController::ALIVE_MS / 1000)->seconds();
        $this->as($bob)->getJson('/api/weather')->assertJsonPath('weather', null); // plus de signal : il a fermé le jeu

        $this->as($g)->postJson('/api/weather', ['env' => 'espace', 'kind' => 'meteores']);
        $this->as($g)->postJson('/api/logout')->assertOk();
        $this->as($bob)->getJson('/api/weather')->assertJsonPath('weather', null);
    }

    public function test_la_meteo_s_arrete_si_l_admin_perd_ses_pouvoirs_ou_change_de_session(): void
    {
        $alice = $this->player('Alice');
        DB::table('users')->where('pseudo', 'Alice')->update(['is_admin' => true]);
        $this->as($alice)->postJson('/api/weather', ['env' => 'eau', 'kind' => 'courant'])->assertJsonPath('weather.eau', 'courant');
        DB::table('users')->where('pseudo', 'Alice')->update(['is_admin' => false]);
        $this->as($alice)->getJson('/api/weather')->assertJsonPath('weather', null);

        // ligne restée d'une ancienne session (l'admin est ailleurs maintenant) : elle ne compte plus
        DB::table('users')->where('pseudo', 'Alice')->update(['is_admin' => true]);
        $this->as($alice)->postJson('/api/weather', ['env' => 'eau', 'kind' => 'courant']);
        $old = (int) DB::table('world_weather')->value('session_id');
        $new = $this->as($alice)->postJson('/api/mp/sessions')->json('session.id');
        DB::table('world_weather')->insert(['session_id' => $old, 'eau' => 'trouble', 'user_id' => DB::table('users')->where('pseudo', 'Alice')->value('id'), 'pseudo' => 'Alice', 'seen_at' => now()->getTimestampMs()]);
        $this->assertNull(WeatherController::forSession($old));
        $this->assertNotSame($old, $new);
        $this->assertSame(0, DB::table('world_weather')->count());
    }
}
