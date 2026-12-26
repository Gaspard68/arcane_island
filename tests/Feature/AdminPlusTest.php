<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Snapshots;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** 2.214 : geler, avertir, notes, tchat dans la fiche, sauvegardes d'avant, suspects, objets, événements programmés. */
class AdminPlusTest extends TestCase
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

    private function id(string $pseudo): int
    {
        return (int) User::where('pseudo', $pseudo)->value('id');
    }

    public function test_geler_et_avertir(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->player('Modo');
        User::where('pseudo', 'Modo')->update(['is_admin' => true]);

        $this->as($bob)->postJson('/api/admin/user/Gaspard/freeze', ['seconds' => 10])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Modo/freeze', ['seconds' => 10])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Bob/freeze', ['seconds' => 3_000_000])->assertStatus(422);
        $this->as($bob)->getJson('/api/statut')->assertOk()->assertJsonPath('frozen_until', 0)->assertJsonPath('warnings', []);

        $until = $this->as($g)->postJson('/api/admin/user/Bob/freeze', ['seconds' => 120, 'reason' => 'Calme-toi'])->assertOk()->json('frozen_until');
        $this->assertGreaterThan(now()->getTimestampMs(), $until);
        $this->assertSame(1, DB::table('mp_events')->where('to_user_id', $this->id('Bob'))->where('type', 'remote')->count());
        $this->as($bob)->getJson('/api/statut')->assertOk()->assertJsonPath('frozen_until', $until)->assertJsonPath('frozen_reason', 'Calme-toi')->assertJsonPath('frozen_by', 'Gaspard');
        $this->as($g)->getJson('/api/admin/user/Bob')->assertOk()->assertJsonPath('user.frozen_until', $until)->assertJsonPath('user.frozen_by', 'Gaspard');
        $this->as($g)->postJson('/api/admin/user/Bob/freeze', ['seconds' => 0])->assertOk()->assertJsonPath('frozen_until', 0);
        $this->as($bob)->getJson('/api/statut')->assertOk()->assertJsonPath('frozen_until', 0);

        $this->as($g)->postJson('/api/admin/user/Modo/warn', ['reason' => 'Non'])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Bob/warn', ['reason' => ''])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/user/Bob/warn', ['reason' => 'Insultes dans le tchat'])->assertCreated()->assertJsonPath('n', 1);
        $w2 = $this->as($g)->postJson('/api/admin/user/Bob/warn', ['reason' => 'Encore'])->assertCreated()->assertJsonPath('n', 2)->json('id');
        $this->as($bob)->getJson('/api/statut')->assertOk()->assertJsonCount(2, 'warnings')->assertJsonPath('warnings.0.reason', 'Insultes dans le tchat');
        $this->as($g)->postJson('/api/avertissements/'.$w2.'/vu')->assertStatus(404); // pas le sien
        $this->as($bob)->postJson('/api/avertissements/'.$w2.'/vu')->assertOk();
        $this->as($bob)->getJson('/api/statut')->assertOk()->assertJsonCount(1, 'warnings');
        $this->as($g)->getJson('/api/admin/user/Bob')->assertOk()->assertJsonCount(2, 'user.warnings');
        $this->assertSame(1, DB::table('admin_logs')->where('action', 'avertissement')->where('target', 'Bob')->where('details', 'like', '%Encore%')->count());
    }

    public function test_notes_et_tchat_dans_la_fiche(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $modo = $this->player('Modo');
        User::where('pseudo', 'Modo')->update(['is_admin' => true]);

        $this->as($bob)->postJson('/api/admin/user/Bob/notes', ['text' => 'moi'])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Bob/notes', ['text' => ''])->assertStatus(422);
        $n1 = $this->as($g)->postJson('/api/admin/user/Bob/notes', ['text' => ' Joueur gentil '])->assertCreated()->json('id');
        $n2 = $this->as($modo)->postJson('/api/admin/user/Bob/notes', ['text' => 'A triché ?'])->assertCreated()->json('id');
        $this->as($modo)->postJson('/api/admin/notes/'.$n1.'/delete')->assertStatus(403); // pas son auteur, pas roi
        $this->as($modo)->postJson('/api/admin/notes/999999/delete')->assertStatus(404);
        $this->as($g)->getJson('/api/admin/user/Bob')->assertOk()->assertJsonCount(2, 'user.notes')->assertJsonPath('user.notes.0.text', 'A triché ?')->assertJsonPath('user.notes.1.text', 'Joueur gentil');
        $this->as($g)->postJson('/api/admin/notes/'.$n2.'/delete')->assertOk(); // un roi peut tout effacer
        $this->as($g)->postJson('/api/admin/notes/'.$n1.'/delete')->assertOk();
        $this->assertSame(0, DB::table('admin_notes')->count());

        $sid = DB::table('mp_sessions')->insertGetId(['name' => 'S', 'code' => 'ABCD', 'code_expires_at' => now()->addHour(), 'public_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        $gid = DB::table('guilds')->insertGetId(['name' => 'Les Fous', 'tag' => 'FOU', 'owner_id' => $this->id('Bob'), 'created_at' => now(), 'updated_at' => now()]);
        DB::table('mp_messages')->insert(['session_id' => $sid, 'user_id' => $this->id('Bob'), 'pseudo' => 'Bob', 'text' => 'salut tout le monde', 'created_at' => now()->subMinute(), 'updated_at' => now()]);
        DB::table('guild_messages')->insert(['guild_id' => $gid, 'user_id' => $this->id('Bob'), 'pseudo' => 'Bob', 'text' => 'on attaque le raid', 'created_at' => now(), 'updated_at' => now()]);
        $this->as($g)->getJson('/api/admin/user/Bob')->assertOk()->assertJsonCount(2, 'user.chat')
            ->assertJsonPath('user.chat.0.text', 'on attaque le raid')->assertJsonPath('user.chat.0.where', 'guilde')->assertJsonPath('user.chat.1.where', 'tchat');
    }

    public function test_sauvegardes_d_avant(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $modo = $this->player('Modo');
        User::where('pseudo', 'Modo')->update(['is_admin' => true]);

        $this->as($bob)->putJson('/api/save', ['save' => ['level' => 5, 'gold' => 100, 'house' => (object) []], 'saved_at' => 1000])->assertOk();
        $this->as($bob)->putJson('/api/save', ['save' => ['level' => 6, 'gold' => 200], 'saved_at' => 2000])->assertOk(); // moins d'une heure : pas de copie
        $this->assertSame(1, DB::table('save_snapshots')->count());
        $this->travel(61)->minutes();
        $this->as($bob)->putJson('/api/save', ['save' => ['level' => 9, 'gold' => 900], 'saved_at' => 3000])->assertOk();
        $saves = $this->as($g)->getJson('/api/admin/user/Bob/saves')->assertOk()->assertJsonCount(2, 'saves')->json('saves');
        $this->assertSame(9, $saves[0]['level']);
        $first = $saves[1]['id'];

        $this->as($modo)->postJson('/api/admin/user/Bob/restore', ['id' => $first])->assertStatus(403); // rois seulement
        $this->as($g)->postJson('/api/admin/user/Gaspard/restore', ['id' => $first])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Bob/restore', ['id' => 999999])->assertStatus(404);
        $t = $this->as($g)->postJson('/api/admin/user/Bob/restore', ['id' => $first])->assertOk()->json('restore');
        $this->assertSame(3, DB::table('save_snapshots')->where('user_id', $this->id('Bob'))->count()); // la partie d'avant le retour est gardée
        $this->assertSame('avant retour', DB::table('save_snapshots')->orderByDesc('id')->value('note'));

        $me = $this->as($bob)->getJson('/api/me')->assertOk();
        $me->assertJsonPath('save.level', 5)->assertJsonPath('save._restore', $t);
        $this->assertIsArray($me->json('save.house'));
        // un vieil appareil ne peut pas écraser la partie remise
        $this->as($bob)->putJson('/api/save', ['save' => ['level' => 9], 'saved_at' => $t + 10, 'force' => true])->assertStatus(409);
        $this->as($bob)->putJson('/api/save', ['save' => ['level' => 5, '_resetId' => $t], 'saved_at' => $t + 10])->assertOk();
        $this->assertSame(1, DB::table('admin_logs')->where('action', 'sauvegarde_avant')->count());

        // une copie abîmée redonne une partie vide ; une partie remise à zéro n'est pas gardée comme copie
        $bad = DB::table('save_snapshots')->insertGetId(['user_id' => $this->id('Bob'), 'data' => '"x"', 'saved_at' => 1, 'level' => 1, 'gold' => 0, 'created_at' => now()]);
        $this->as($g)->postJson('/api/admin/user/Bob/reset')->assertOk();
        $before = DB::table('save_snapshots')->count();
        $t2 = $this->as($g)->postJson('/api/admin/user/Bob/restore', ['id' => $bad])->assertOk()->json('restore');
        $this->assertSame($before, DB::table('save_snapshots')->count());
        $this->as($bob)->getJson('/api/me')->assertOk()->assertJsonPath('save._restore', $t2);
    }

    public function test_les_copies_sont_rangees(): void
    {
        $this->player('Bob');
        $u = User::where('pseudo', 'Bob')->first();
        $row = fn ($at) => ['user_id' => $u->id, 'data' => '{}', 'saved_at' => 1, 'level' => 1, 'gold' => 0, 'created_at' => $at];
        DB::table('save_snapshots')->insert([
            $row(now()->subDays(40)), // trop vieille
            $row(now()->subDays(5)->setTime(8, 0)), $row(now()->subDays(5)->setTime(9, 0)), // le même jour : on garde la première
            $row(now()->subDays(4)->setTime(8, 0)),
            $row(now()->subHours(3)), $row(now()->subHours(2)),
        ]);
        Snapshots::store($u, '{"level":3}', 5);
        $this->assertSame(5, DB::table('save_snapshots')->where('user_id', $u->id)->count());
        $this->assertSame(0, DB::table('save_snapshots')->where('created_at', '<', now()->subDays(30))->count());
    }

    public function test_suspects_et_objets(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        foreach (['Ana', 'Leo', 'Zoe', 'Tom'] as $p) {
            DB::table('users')->insert(['name' => $p, 'email' => $p.'@x.fr', 'pseudo' => $p, 'password' => 'x', 'created_at' => now(), 'updated_at' => now()]);
        }
        $snap = fn ($p, $h, $lvl, $gold) => DB::table('save_snapshots')->insert(['user_id' => $this->id($p), 'data' => '{}', 'saved_at' => 1, 'level' => $lvl, 'gold' => $gold, 'created_at' => now()->subMinutes((int) round($h * 60))]);
        foreach (['Ana', 'Leo', 'Zoe'] as $p) {
            $snap($p, 10, 10, 1000);
            $snap($p, 0, 11, 5000);
        }
        $snap('Tom', 10, 10, 0);
        $snap('Tom', 0, 40, 50_000_000); // beaucoup trop vite
        $snap('Bob', 0.2, 3, 10); // une seule petite période : pas comptée
        $snap('Bob', 0, 4, 20);
        $this->as($bob)->getJson('/api/admin/suspects')->assertStatus(403);
        $r = $this->as($g)->getJson('/api/admin/suspects')->assertOk();
        $r->assertJsonCount(4, 'players')->assertJsonPath('players.0.pseudo', 'Tom')->assertJsonPath('players.0.suspect', true)->assertJsonPath('players.1.suspect', false);
        $this->assertEquals(400, $r->json('median_gold_h'));

        DB::table('game_saves')->insert([
            ['user_id' => $this->id('Ana'), 'data' => json_encode(['gold' => 100, 'power' => 5, 'wstock' => ['epee' => ['1' => 2, '2' => 1], 'hache' => 'x'], 'ores' => ['fer' => 3, 'mithril' => 0], 'res' => ['bois' => 7], 'inv' => ['potion' => 2],
                'boxes' => [[['type' => 'loup'], ['type' => ['x']], 'rien'], 'pas une boîte'], 'pets' => [['u' => 'chat'], 'x']]), 'saved_at' => 1, 'created_at' => now(), 'updated_at' => now()],
            ['user_id' => $this->id('Leo'), 'data' => json_encode(['gold' => 50, 'wstock' => ['epee' => ['1' => 1]], 'boxes' => [[['type' => 'loup']]]]), 'saved_at' => 1, 'created_at' => now(), 'updated_at' => now()],
            ['user_id' => $this->id('Zoe'), 'data' => json_encode(['_reset' => 5]), 'saved_at' => 1, 'created_at' => now(), 'updated_at' => now()],
            ['user_id' => $this->id('Tom'), 'data' => '"abîmé"', 'saved_at' => 1, 'created_at' => now(), 'updated_at' => now()],
        ]);
        Cache::forget('admin.items.v1');
        $this->as($bob)->getJson('/api/admin/objets')->assertStatus(403);
        $o = $this->as($g)->getJson('/api/admin/objets')->assertOk();
        $o->assertJsonPath('players', 2)->assertJsonPath('weapons.epee', 4)->assertJsonPath('ores.fer', 3)->assertJsonPath('res.bois', 7)
            ->assertJsonPath('inv.potion', 2)->assertJsonPath('mounts.loup', 2)->assertJsonPath('pets.chat', 1);
        $this->assertEquals(150, $o->json('gold'));
        $this->assertNull($o->json('ores.mithril'));
    }

    public function test_evenements_programmes(): void
    {
        $this->travelTo(Carbon::parse('2027-01-07 13:00', 'Europe/Paris')); // un jeudi
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $base = ['name' => 'Jeudi magique', 'message' => 'Bonne fête !', 'effects' => ['xp2', 'or2'], 'gift' => 500, 'duration_min' => 60];

        $this->as($bob)->postJson('/api/admin/evenements', $base + ['official' => true, 'days' => [4], 'hour' => 14])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/evenements', $base + ['official' => true, 'days' => [], 'hour' => 14])->assertStatus(422)->assertJsonPath('message', 'Choisis au moins un jour.');
        $this->as($g)->postJson('/api/admin/evenements', ['name' => 'Vide', 'effects' => [], 'duration_min' => 10, 'official' => false, 'once_at' => 5])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/evenements', array_merge($base, ['effects' => ['voler']]) + ['official' => false, 'once_at' => 5])->assertStatus(422);

        $ev = $this->as($g)->postJson('/api/admin/evenements', $base + ['official' => true, 'days' => [4, 4], 'hour' => 14, 'minute' => 0])->assertCreated()->json('event');
        $start = Carbon::parse('2027-01-07 14:00', 'Europe/Paris')->getTimestampMs();
        $this->assertSame($start, $ev['start']);
        $this->assertSame('4', $ev['days']);
        $now = now()->getTimestampMs();
        $this->as($g)->postJson('/api/admin/evenements', ['name' => 'Passé', 'message' => 'x', 'effects' => [], 'duration_min' => 5, 'official' => false, 'once_at' => $now - 3_600_000])->assertCreated();
        $once = $this->as($g)->postJson('/api/admin/evenements', ['name' => 'Étoiles', 'effects' => ['etoiles'], 'duration_min' => 30, 'official' => false, 'once_at' => $now - 60_000])->assertCreated()->json('event');
        DB::table('scheduled_events')->insert(['name' => 'Sans jour', 'effects' => 'feux', 'duration_min' => 5, 'days' => '', 'hour' => 1, 'minute' => 0, 'created_by' => 'x', 'created_at' => now(), 'updated_at' => now()]);

        $list = $this->flushHeaders()->getJson('/api/evenements')->assertOk()->json('events'); // même sans compte
        $this->assertSame(['Étoiles', 'Jeudi magique'], array_column($list, 'name'));
        $this->as($g)->getJson('/api/admin/evenements')->assertOk()->assertJsonCount(4, 'events');

        $this->as($bob)->postJson('/api/evenements/'.$once['id'].'/cadeau')->assertStatus(422); // pas de cadeau dedans
        $this->as($bob)->postJson('/api/evenements/'.$ev['id'].'/cadeau')->assertStatus(422); // pas encore commencé
        $this->travel(70)->minutes();
        $this->as($bob)->postJson('/api/evenements/'.$ev['id'].'/cadeau')->assertOk()->assertJsonPath('gift', 500);
        $this->as($bob)->postJson('/api/evenements/'.$ev['id'].'/cadeau')->assertStatus(409);
        $this->as($bob)->postJson('/api/evenements/999999/cadeau')->assertStatus(422);
        // la semaine suivante, il revient
        $this->travel(7)->days();
        $this->assertSame($start + 7 * 86_400_000, collect($this->flushHeaders()->getJson('/api/evenements')->json('events'))->firstWhere('name', 'Jeudi magique')['start']);

        $this->as($g)->postJson('/api/admin/evenements/999999/delete')->assertStatus(404);
        $this->as($g)->postJson('/api/admin/evenements/'.$ev['id'].'/delete')->assertOk();
        $this->assertSame(0, DB::table('event_claims')->count());
    }

    public function test_evenement_sur_une_ile(): void
    {
        $g = $this->player('Gaspard');
        $now = now()->getTimestampMs();
        $extras = [['k' => 'inv', 'w' => 'hub_desert', 'm' => 'loup', 'n' => 12], ['k' => 'boss', 'w' => 'hub_glace'], ['k' => 'dores', 'w' => '*']];
        $this->as($g)->postJson('/api/admin/evenements', ['name' => 'Mauvaise île', 'effects' => [], 'extras' => [['k' => 'inv', 'w' => 'Île !']], 'duration_min' => 5, 'official' => false, 'once_at' => $now])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/evenements', ['name' => 'Mauvais type', 'effects' => [], 'extras' => [['k' => 'pluie', 'w' => 'hub_desert']], 'duration_min' => 5, 'official' => false, 'once_at' => $now])->assertStatus(422);
        $ev = $this->as($g)->postJson('/api/admin/evenements', ['name' => 'Attaque', 'effects' => [], 'extras' => $extras, 'duration_min' => 30, 'official' => false, 'once_at' => $now])->assertCreated()->json('event');
        $this->assertSame([['k' => 'inv', 'w' => 'hub_desert', 'm' => 'loup', 'n' => 12], ['k' => 'boss', 'w' => 'hub_glace', 'm' => '', 'n' => 8], ['k' => 'dores', 'w' => '*', 'm' => '', 'n' => 8]], $ev['extras']);
        DB::table('scheduled_events')->insert(['name' => 'Ancien', 'effects' => 'feux', 'duration_min' => 60, 'once_at' => $now, 'hour' => 0, 'minute' => 0, 'created_by' => 'x', 'created_at' => now(), 'updated_at' => now()]);
        $list = collect($this->flushHeaders()->getJson('/api/evenements')->assertOk()->json('events'));
        $this->assertSame('hub_desert', $list->firstWhere('name', 'Attaque')['extras'][0]['w']);
        $this->assertSame([], $list->firstWhere('name', 'Ancien')['extras']);
    }

    public function test_notification_personnalisee(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $alice = $this->player('Alice');

        $this->as($bob)->postJson('/api/admin/user/Alice/notification', ['text' => 'Salut'])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Bob/notification', ['text' => ''])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/user/Bob/notification', ['text' => 'x', 'color' => 'rouge'])->assertStatus(422);
        $this->as($g)->postJson('/api/admin/user/Personne/notification', ['text' => 'x'])->assertStatus(404);

        $id = $this->as($g)->postJson('/api/admin/user/Bob/notification', ['text' => '  Bravo pour ton record !  ', 'title' => ' Félicitations ', 'emoji' => '🏆', 'color' => '#ffc933'])
            ->assertStatus(201)->json('id');
        $this->as($g)->postJson('/api/admin/user/Bob/notification', ['text' => 'Deuxième', 'title' => '', 'emoji' => ''])->assertStatus(201);
        $this->assertSame(2, DB::table('mp_events')->where('to_user_id', $this->id('Bob'))->where('type', 'remote')->count());

        $this->as($bob)->getJson('/api/statut')->assertOk()->assertJsonCount(2, 'notifications')
            ->assertJsonPath('notifications.0.text', 'Bravo pour ton record !')->assertJsonPath('notifications.0.title', 'Félicitations')
            ->assertJsonPath('notifications.0.emoji', '🏆')->assertJsonPath('notifications.0.color', '#ffc933')->assertJsonPath('notifications.0.by', 'Gaspard')
            ->assertJsonPath('notifications.1.title', null)->assertJsonPath('notifications.1.emoji', null);
        $this->as($alice)->getJson('/api/statut')->assertOk()->assertJsonPath('notifications', []);

        $this->as($alice)->postJson("/api/notifications/{$id}/vue")->assertStatus(404);
        $this->as($bob)->postJson("/api/notifications/{$id}/vue")->assertOk();
        $this->as($bob)->postJson("/api/notifications/{$id}/vue")->assertStatus(404);
        $this->as($bob)->getJson('/api/statut')->assertOk()->assertJsonCount(1, 'notifications');
        $this->as($g)->getJson('/api/admin/user/Bob')->assertOk()->assertJsonCount(2, 'user.notifications')
            ->assertJsonPath('user.notifications.0.text', 'Deuxième')->assertJsonPath('user.notifications.1.text', 'Bravo pour ton record !');
        $this->assertNotNull(DB::table('player_notifications')->where('id', $id)->value('seen_at'));
        $this->assertSame(2, DB::table('admin_logs')->where('action', 'notification')->count());

        // à soi-même aussi (pour essayer)
        $this->as($g)->postJson('/api/admin/user/Gaspard/notification', ['text' => 'Essai'])->assertStatus(201);
    }

    public function test_compte_supprime(): void
    {
        $g = $this->player('Gaspard');
        $this->player('Tricheur');
        $this->player('Sanslaraison');
        $this->player('Modo');
        User::where('pseudo', 'Modo')->update(['is_admin' => true]);

        $this->as($g)->postJson('/api/admin/user/Modo/delete-reason', ['reason' => 'x'])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Tricheur/delete-reason', ['reason' => '  Triche avec un logiciel  '])->assertOk()->assertJsonPath('delete_reason', 'Triche avec un logiciel');
        $this->as($g)->getJson('/api/admin/user/Tricheur')->assertOk()->assertJsonPath('user.delete_reason', 'Triche avec un logiciel');
        $this->as($g)->postJson('/api/admin/user/Sanslaraison/delete-reason', ['reason' => 'tmp'])->assertOk();
        $this->as($g)->postJson('/api/admin/user/Sanslaraison/delete-reason', ['reason' => ''])->assertOk()->assertJsonPath('delete_reason', null);

        $this->as($g)->postJson('/api/admin/user/Tricheur/delete')->assertOk();
        $this->as($g)->postJson('/api/admin/user/Sanslaraison/delete')->assertOk();

        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'tricheur', 'password' => 'nimporte'])->assertStatus(403)
            ->assertJsonPath('deleted', true)->assertJsonPath('message', 'Compte supprimé. Raison : Triche avec un logiciel');
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Sanslaraison', 'password' => 'secret1'])->assertStatus(403)->assertJsonPath('message', 'Compte supprimé.');
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Personne', 'password' => 'secret1'])->assertStatus(422);
        $this->getJson('/api/compte-supprime/Tricheur')->assertOk()->assertJsonPath('deleted', true)->assertJsonPath('message', 'Compte supprimé. Raison : Triche avec un logiciel');
        $this->getJson('/api/compte-supprime/Personne')->assertOk()->assertJsonPath('deleted', false);

        $this->emptyTrash(); // les 7 jours sont passés : le pseudo est libre, et le message reste
        $this->getJson('/api/compte-supprime/Tricheur')->assertJsonPath('deleted', true);
        // quelqu'un reprend le pseudo : c'est son compte, plus le message
        $this->player('Tricheur');
        $this->getJson('/api/compte-supprime/Tricheur')->assertOk()->assertJsonPath('deleted', false);
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Tricheur', 'password' => 'secret1'])->assertOk();
        $this->assertSame(1, DB::table('deleted_accounts')->where('pseudo_lower', 'tricheur')->count());
        $this->as($g)->postJson('/api/admin/user/Tricheur/delete')->assertOk();
        $this->assertSame(1, DB::table('deleted_accounts')->where('pseudo_lower', 'tricheur')->count());
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Tricheur', 'password' => 'secret1'])->assertStatus(403)->assertJsonPath('message', 'Compte supprimé.');
    }

    public function test_changer_le_pseudo(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->player('Alice');
        $modo = $this->player('Modo');
        $this->player('Modo2');
        User::whereIn('pseudo', ['Modo', 'Modo2'])->update(['is_admin' => true]);

        $this->as($bob)->postJson('/api/admin/user/Alice/pseudo', ['pseudo' => 'Zoe'])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Bob/pseudo', ['pseudo' => 'ab'])->assertStatus(422)->assertJsonPath('message', 'Pseudo : 3 à 16 lettres ou chiffres');
        $this->as($g)->postJson('/api/admin/user/Personne/pseudo', ['pseudo' => 'Zoe'])->assertStatus(404);
        $this->as($g)->postJson('/api/admin/user/Bob/pseudo', ['pseudo' => 'Bob'])->assertStatus(422)->assertJsonPath('message', 'C’est déjà son pseudo.');
        $this->as($g)->postJson('/api/admin/user/Bob/pseudo', ['pseudo' => 'gaspard'])->assertStatus(422)->assertJsonPath('message', 'Ce pseudo est réservé.');
        $this->as($g)->postJson('/api/admin/user/Bob/pseudo', ['pseudo' => 'alice'])->assertStatus(422)->assertJsonPath('message', 'Ce pseudo est déjà pris');
        $this->as($g)->postJson('/api/admin/user/Gaspard/pseudo', ['pseudo' => 'Gaspi'])->assertStatus(422)->assertJsonPath('message', 'Ce compte est admin d’office : son pseudo ne peut pas changer.');
        $this->as($modo)->postJson('/api/admin/user/Modo2/pseudo', ['pseudo' => 'Zoe'])->assertStatus(422)->assertJsonPath('message', 'Seul un roi peut changer le pseudo d’un autre admin.');
        $this->as($modo)->postJson('/api/admin/user/Modo/pseudo', ['pseudo' => 'Moderateur'])->assertOk();

        $this->as($g)->postJson('/api/admin/user/Bob/pseudo', ['pseudo' => 'Robert'])->assertOk()->assertJsonPath('pseudo', 'Robert')->assertJsonPath('old', 'Bob');
        $this->assertSame(1, DB::table('mp_events')->where('to_user_id', $this->id('Robert'))->where('type', 'remote')->count());
        $this->assertSame(1, DB::table('admin_logs')->where('action', 'pseudo')->where('target', 'Robert')->count());
        $this->as($bob)->getJson('/api/me')->assertOk()->assertJsonPath('pseudo', 'Robert'); // il reste connecté

        // ancien pseudo + bon mot de passe : on lui dit le nouveau
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'bob', 'password' => 'secret1'])->assertStatus(403)
            ->assertJsonPath('renamed', true)->assertJsonPath('notice', true)->assertJsonPath('pseudo', 'Robert')
            ->assertJsonPath('message', 'Nom d’utilisateur modifié, ton nouveau pseudo est : Robert');
        $this->postJson('/api/login', ['pseudo' => 'Bob', 'password' => 'mauvais'])->assertStatus(422);
        $this->postJson('/api/login', ['pseudo' => 'Robert', 'password' => 'secret1'])->assertOk();

        // il reprend son ancien pseudo : c'est de nouveau un vrai compte
        $this->as($g)->postJson('/api/admin/user/Robert/pseudo', ['pseudo' => 'Bob'])->assertOk();
        $this->assertSame(0, DB::table('pseudo_renames')->where('old_lower', 'bob')->count());
        $this->flushHeaders()->postJson('/api/login', ['pseudo' => 'Bob', 'password' => 'secret1'])->assertOk();
    }
}
