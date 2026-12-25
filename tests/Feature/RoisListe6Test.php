<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\FindPlayer;
use App\Support\PlayerStats;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

/** Liste 6 : annonces programmées, joueurs par heure, une partie du pseudo suffit dans les fenêtres des rois. */
class RoisListe6Test extends TestCase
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

    public function test_annonce_programmee(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $at = now()->addHour()->toIso8601String();
        $this->as($g)->postJson('/api/admin/annonce', ['text' => 'Événement à 21 h', 'sender' => 'jeu', 'at' => now()->subMinute()->toIso8601String()])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/annonce', ['text' => 'Événement à 21 h', 'sender' => 'jeu', 'at' => now()->addDays(40)->toIso8601String()])->assertStatus(422);
        $id = $this->as($g)->postJson('/api/admin/annonce', ['text' => 'Événement à 21 h', 'sender' => 'admins', 'at' => $at, 'minutes' => 15])->assertCreated()->json('id');
        $this->flushHeaders()->getJson('/api/annonce')->assertJsonPath('announcement', null); // pas encore l'heure
        $this->as($bob)->getJson('/api/admin/annonce/prevues')->assertStatus(403);
        $this->as($bob)->postJson("/api/admin/annonce/$id/annuler")->assertStatus(403);
        $p = $this->as($g)->getJson('/api/admin/annonce/prevues')->assertOk()->json('planned');
        $this->assertCount(1, $p);
        $this->assertSame(15, $p[0]['minutes']);
        $this->assertSame('Gaspard', $p[0]['by']);
        $this->as($g)->postJson('/api/admin/annonce/stop')->assertOk()->assertJsonPath('stopped', 0); // « Arrêter » ne touche pas aux annonces programmées
        $this->travel(61)->minutes();
        $this->flushHeaders()->getJson('/api/annonce')->assertJsonPath('announcement.text', 'Événement à 21 h');
        $this->as($g)->postJson("/api/admin/annonce/$id/annuler")->assertStatus(404); // déjà commencée
        $this->travelBack();
        $id2 = $this->as($g)->postJson('/api/admin/annonce', ['text' => 'Plus tard', 'sender' => 'jeu', 'at' => now()->addDay()->toIso8601String()])->assertCreated()->json('id');
        $this->as($g)->postJson("/api/admin/annonce/$id2/annuler")->assertOk();
        $this->assertSame(0, DB::table('announcements')->where('id', $id2)->count());
        $this->assertSame('annonce_annulee', DB::table('admin_logs')->orderByDesc('id')->value('action'));
    }

    public function test_joueurs_par_heure_pour_les_rois(): void
    {
        $g = $this->player('Gaspard');
        $adm = $this->player('Modo');
        User::where('pseudo', 'Modo')->update(['is_admin' => true]);
        $this->as($adm)->getJson('/api/admin/joueurs-par-heure')->assertStatus(403);
        DB::table('guests')->insert(['key' => str_repeat('a', 40), 'last_seen_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        $h = $this->as($g)->getJson('/api/admin/joueurs-par-heure')->assertOk()->json('hours');
        $this->assertCount(168, $h);
        $this->assertSame(1, end($h)['total']);
        $this->assertSame(0, $h[0]['total']);
        DB::table('guests')->insert(['key' => str_repeat('b', 40), 'last_seen_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        PlayerStats::sample(); // le record de l'heure monte
        PlayerStats::sample(); // et ne bouge plus si rien ne change
        $this->assertSame(2, (int) DB::table('online_hours')->value('total'));
        DB::table('online_hours')->insert(['hour' => now('Europe/Paris')->subDays(40)->format('Y-m-d H'), 'total' => 5]);
        $this->travel(1)->hours();
        PlayerStats::sample(); // nouvelle heure : les vieilles heures partent
        $this->assertSame(2, DB::table('online_hours')->count());
    }

    public function test_une_partie_du_pseudo_suffit(): void
    {
        $g = $this->player('Gaspard');
        foreach (['Bob', 'Bobby', 'Robert', 'Alice_99', 'Alicia'] as $p) {
            $this->player($p);
        }
        $this->as($g)->getJson('/api/admin/user/bob')->assertOk()->assertJsonPath('user.pseudo', 'Bob'); // exact, sans les majuscules
        $this->as($g)->getJson('/api/admin/user/ober')->assertOk()->assertJsonPath('user.pseudo', 'Robert'); // le seul qui contient
        $this->as($g)->getJson('/api/admin/user/Alice')->assertOk()->assertJsonPath('user.pseudo', 'Alice_99'); // le seul qui commence par
        $this->as($g)->getJson('/api/admin/user/e_9')->assertOk()->assertJsonPath('user.pseudo', 'Alice_99'); // « _ » compte pour de vrai
        $m = $this->as($g)->getJson('/api/admin/user/Bo')->assertStatus(404)->json('message');
        $this->assertStringContainsString('Bob, Bobby', $m);
        $this->assertStringNotContainsString('Robert', $m);
        $this->as($g)->getJson('/api/admin/user/li')->assertStatus(404)->assertJsonPath('message', fn ($t) => str_contains($t, 'Alice_99, Alicia'));
        $this->as($g)->getJson('/api/admin/user/zzz')->assertStatus(404)->assertJsonPath('message', 'Aucun joueur avec le pseudo « zzz ».');
        $this->as($g)->getJson('/api/admin/user/%25')->assertStatus(404);
        $this->expectException(HttpException::class);
        FindPlayer::admin('x'); // une seule lettre : seulement le pseudo exact
    }
}
