<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\AdminLog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** 2.191 : annonce à tous les joueurs, journal des actions admin (rois), historique des combats d'arène */
class AnnonceJournalTest extends TestCase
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

    public function test_annonce_du_jeu_ou_des_admins(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->getJson('/api/annonce')->assertOk()->assertJsonPath('announcement', null);
        $this->as($bob)->postJson('/api/admin/annonce', ['text' => 'Coucou', 'sender' => 'jeu'])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/annonce', ['text' => 'Maintenance à 20 h', 'sender' => 'jeu'])->assertCreated();
        $this->flushHeaders()->getJson('/api/annonce')->assertJsonPath('announcement.text', 'Maintenance à 20 h')->assertJsonPath('announcement.from', 'Arcane Island');
        $this->as($g)->postJson('/api/admin/annonce', ['text' => 'Double XP ce soir', 'sender' => 'admins', 'minutes' => 10])->assertCreated();
        $this->flushHeaders()->getJson('/api/annonce')->assertJsonPath('announcement.from', 'Les admins');
        $this->as($g)->postJson('/api/admin/annonce', ['text' => 'x', 'sender' => 'moi'])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/annonce/stop')->assertOk();
        $this->flushHeaders()->getJson('/api/annonce')->assertJsonPath('announcement', null);
    }

    public function test_journal_des_actions_admin_seulement_pour_les_rois(): void
    {
        $g = $this->player('Gaspard');
        $adm = $this->player('Modo');
        $this->player('Bob');
        User::where('pseudo', 'Modo')->update(['is_admin' => true]);
        $this->as($adm)->postJson('/api/admin/user/Bob/money', ['gold' => 500])->assertOk();
        $this->as($adm)->postJson('/api/admin/user/Bob/ban', ['minutes' => 10, 'reason' => 'triche'])->assertOk();
        $this->as($adm)->postJson('/api/admin/user/Bob/ban', [])->assertStatus(200); // re-ban : toujours écrit
        $this->as($adm)->getJson('/api/admin/journal')->assertStatus(403); // un simple admin ne le voit pas
        $logs = $this->as($g)->getJson('/api/admin/journal')->assertOk()->json('logs');
        $this->assertSame('ban', $logs[0]['action']);
        $this->assertSame('Modo', $logs[0]['actor']);
        $this->assertSame('Bob', $logs[0]['target']);
        $this->assertSame('giveMoney', $logs[2]['action']);
        $this->assertSame(500, $logs[2]['details']['gold']);
        $this->assertSame(3, DB::table('admin_logs')->count());
        // une action refusée n'est pas écrite
        $this->as($adm)->postJson('/api/admin/user/Modo/ban', ['minutes' => 1])->assertStatus(422);
        $this->assertSame(3, DB::table('admin_logs')->count());
        // un roi le voit aussi
        $k = $this->player('Roi');
        User::where('pseudo', 'Roi')->update(['is_king' => true]);
        $this->as($k)->getJson('/api/admin/journal')->assertOk();
    }

    public function test_journal_garde_les_2000_dernieres_lignes_et_coupe_les_details_trop_longs(): void
    {
        $this->player('Gaspard');
        $g = User::where('pseudo', 'Gaspard')->first();
        $rows = [];
        for ($i = 0; $i < AdminLog::KEEP; $i++) {
            $rows[] = ['actor_id' => $g->id, 'actor' => 'Gaspard', 'action' => 'kick', 'target' => 'X', 'details' => null, 'created_at' => now()];
        }
        foreach (array_chunk($rows, 400) as $chunk) {
            DB::table('admin_logs')->insert($chunk);
        }
        AdminLog::add($g, 'annonce', null, ['texte' => str_repeat('a', 1500)]);
        $this->assertSame(AdminLog::KEEP, DB::table('admin_logs')->count());
        $last = DB::table('admin_logs')->orderByDesc('id')->first();
        $this->assertStringEndsWith('…', $last->details);
        $this->assertSame(1001, mb_strlen($last->details));
    }

    public function test_historique_des_combats_d_arene(): void
    {
        $a = $this->player('Alice');
        $this->player('Bob');
        $ua = User::where('pseudo', 'Alice')->first();
        $ub = User::where('pseudo', 'Bob')->first();
        $s = DB::table('mp_sessions')->insertGetId(['name' => 'S', 'code' => 'ABCD', 'code_expires_at' => now()->addDay(), 'public_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        $r = DB::table('arena_rounds')->insertGetId(['session_id' => $s, 'status' => 'done', 'winner_id' => $ua->id, 'created_at' => now(), 'updated_at' => now()]);
        DB::table('arena_entries')->insert([
            ['round_id' => $r, 'user_id' => $ua->id, 'pseudo' => 'Alice', 'stake' => json_encode(['gold' => 100]), 'alive' => true, 'result' => 'win', 'created_at' => now(), 'updated_at' => now()],
            ['round_id' => $r, 'user_id' => $ub->id, 'pseudo' => 'Bob', 'stake' => json_encode(['gold' => 50, 'power' => 5]), 'alive' => false, 'result' => 'lose', 'created_at' => now(), 'updated_at' => now()],
        ]);
        $r2 = DB::table('arena_rounds')->insertGetId(['session_id' => $s, 'status' => 'cancelled', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('arena_entries')->insert(['round_id' => $r2, 'user_id' => $ua->id, 'pseudo' => 'Alice', 'stake' => json_encode(['gold' => 10]), 'alive' => true, 'result' => 'refund', 'created_at' => now(), 'updated_at' => now()]);
        $f = $this->as($a)->getJson('/api/mp/arena/history')->assertOk()->json('fights');
        $this->assertCount(2, $f);
        $this->assertSame('refund', $f[0]['result']);
        $this->assertSame(0, $f[0]['pot']['gold']); // une mise rendue n'est plus dans le pot
        array_shift($f);
        $this->assertSame('win', $f[0]['result']);
        $this->assertSame(['Bob'], $f[0]['opponents']);
        $this->assertSame(150, $f[0]['pot']['gold']);
        $this->assertSame(5, $f[0]['pot']['power']);
        $this->assertSame(100, $f[0]['stake']['gold']);
    }
}
