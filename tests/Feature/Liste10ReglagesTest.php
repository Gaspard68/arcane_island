<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Liste 10, étape 12 : annuler un échange à deux, deux codes secrets, modèles d'animation et brouillons d'annonce. */
class Liste10ReglagesTest extends TestCase
{
    use RefreshDatabase;

    private array $t = [];

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['Gaspard', 'Bob', 'Lea', 'Zoe'] as $p) {
            $this->t[$p] = $this->postJson('/api/register', ['pseudo' => $p, 'password' => 'secret1'])->json('token');
            $this->app['auth']->forgetGuards();
        }
        User::where('pseudo', 'Lea')->update(['is_king' => true]);
        User::where('pseudo', 'Zoe')->update(['is_admin' => true]);
    }

    private function as(string $pseudo): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($this->t[$pseudo]);
    }

    private function id(string $pseudo): int
    {
        return (int) User::where('pseudo', $pseudo)->value('id');
    }

    private function trade(array $more = []): int
    {
        foreach (['Bob' => 500, 'Lea' => 900] as $p => $gold) {
            DB::table('game_saves')->updateOrInsert(['user_id' => $this->id($p)], ['data' => json_encode(['gold' => $gold, 'power' => 5, 'inv' => ['potion' => 3]]), 'saved_at' => 1, 'led' => 0, 'created_at' => now(), 'updated_at' => now()]);
        }
        $sid = $this->as('Bob')->postJson('/api/mp/hello')->json('session.id') ?? DB::table('mp_sessions')->value('id');

        return DB::table('mp_trades')->insertGetId($more + ['session_id' => $sid, 'table_no' => 1, 'a_id' => $this->id('Bob'), 'b_id' => $this->id('Lea'), 'status' => 'done', 'a_applied' => true, 'b_applied' => true,
            'a_offer' => json_encode(['gold' => 100, 'power' => 0, 'items' => []]), 'b_offer' => json_encode(['gold' => 0, 'power' => 0, 'items' => [['kind' => 'potion', 'key' => 'potion', 'level' => 1, 'qty' => 2]]]), 'created_at' => now(), 'updated_at' => now()]);
    }

    public function test_un_echange_revient_si_les_deux_sont_d_accord(): void
    {
        $id = $this->trade();
        $this->as('Zoe')->postJson("/api/mp/trade/$id/undo", ['ok' => true])->assertStatus(404);
        $this->as('Bob')->postJson("/api/mp/trade/$id/undo", ['ok' => true])->assertOk()->assertJson(['state' => 'demande', 'with' => 'Lea']);
        $this->as('Bob')->postJson("/api/mp/trade/$id/undo", ['ok' => true])->assertJsonPath('state', 'demande'); // tout seul, ça ne suffit pas
        $this->assertSame('done', DB::table('mp_trades')->value('status'));
        $this->travel(40)->seconds(); // l'autre a encore un peu de temps pour répondre
        $this->as('Lea')->postJson("/api/mp/trade/$id/undo", ['ok' => true])->assertOk()->assertJsonPath('state', 'fait');
        $this->assertSame('undone', DB::table('mp_trades')->value('status'));
        $save = fn ($p) => json_decode(DB::table('game_saves')->where('user_id', $this->id($p))->value('data'));
        $this->assertEquals([1, 800], [$save('Bob')->inv->potion, $save('Lea')->gold]);
        $this->assertEquals([100, 0], DB::table('admin_gifts')->orderBy('id')->pluck('gold')->map(fn ($g) => (int) $g)->all());
        $this->as('Lea')->postJson("/api/mp/trade/$id/undo", ['ok' => true])->assertStatus(409);
        $this->assertSame(2, DB::table('admin_gifts')->count());
    }

    public function test_un_echange_ne_revient_pas_trop_tard_ni_sans_accord(): void
    {
        $id = $this->trade();
        $this->as('Bob')->postJson("/api/mp/trade/$id/undo", ['ok' => true])->assertOk();
        $this->as('Lea')->postJson("/api/mp/trade/$id/undo", ['ok' => false])->assertJsonPath('state', 'non');
        $this->assertSame([0, 0], [(int) DB::table('mp_trades')->value('a_undo'), (int) DB::table('mp_trades')->value('b_undo')]);
        $this->travel(31)->seconds();
        $this->as('Bob')->postJson("/api/mp/trade/$id/undo", ['ok' => true])->assertStatus(409);
        $id = $this->trade(['b_applied' => false]);
        $this->as('Bob')->postJson("/api/mp/trade/$id/undo", ['ok' => true])->assertOk();
        $this->as('Lea')->postJson("/api/mp/trade/$id/undo", ['ok' => true])->assertStatus(409); // pas encore reçu
        $this->assertSame(0, DB::table('admin_gifts')->count());
    }

    public function test_deux_codes_l_un_apres_l_autre(): void
    {
        $in = fn (array $more = [], string $p = 'Zoe') => $this->flushHeaders()->postJson('/api/login', $more + ['pseudo' => $p, 'password' => 'secret1']);
        $this->as('Bob')->postJson('/api/codes-secrets', ['password' => 'secret1', 'code1' => '1234', 'code2' => '5678'])->assertStatus(403);
        $this->as('Zoe')->postJson('/api/codes-secrets', ['password' => 'faux123', 'code1' => '1234', 'code2' => '5678'])->assertStatus(422);
        $this->as('Zoe')->postJson('/api/codes-secrets', ['password' => 'secret1', 'code1' => '1234', 'code2' => '1234'])->assertStatus(422);
        $this->as('Zoe')->getJson('/api/codes-secrets')->assertJson(['on' => false]);
        $this->as('Zoe')->postJson('/api/codes-secrets', ['password' => 'secret1', 'code1' => '1234', 'code2' => '5678'])->assertJson(['on' => true]);
        $this->assertArrayNotHasKey('code1', User::where('pseudo', 'Zoe')->first()->toArray());
        $in(['password' => 'mauvais'])->assertStatus(422)->assertJsonMissingPath('codes');
        $in()->assertStatus(403)->assertJsonPath('codes', 1)->assertJsonMissingPath('token');
        $in(['code1' => '1234'])->assertStatus(403)->assertJsonPath('codes', 2)->assertJsonMissingPath('token');
        $in(['code1' => '1234', 'code2' => '0000'])->assertStatus(403)->assertJsonPath('faux', true);
        $in(['code2' => '5678'])->assertJsonPath('codes', 1);
        $this->assertNotEmpty($in(['code1' => '1234', 'code2' => '5678'])->assertOk()->json('token'));
        $this->travel(2)->minutes();
        for ($i = 0; $i < 5; $i++) {
            $in(['code1' => '9999'])->assertJsonPath('faux', true);
        }
        $in(['code1' => '1234', 'code2' => '5678'])->assertStatus(429); // cinq codes faux : une pause
    }

    public function test_enlever_les_codes(): void
    {
        $set = fn (string $p) => $this->as($p)->postJson('/api/codes-secrets', ['password' => 'secret1', 'code1' => '1234', 'code2' => '5678'])->assertOk();
        $set('Zoe');
        $this->as('Zoe')->postJson('/api/codes-secrets/enlever', ['password' => 'secret1'])->assertJson(['on' => false]);
        $set('Zoe');
        $set('Lea');
        $this->as('Zoe')->postJson('/api/codes-secrets/enlever', ['password' => 'secret1', 'pseudo' => 'Lea'])->assertStatus(403);
        $this->as('Lea')->postJson('/api/codes-secrets/enlever', ['password' => 'secret1', 'pseudo' => 'Zoe'])->assertJson(['on' => true]);
        $this->assertNull(User::where('pseudo', 'Zoe')->value('code1'));
        $this->as('Lea')->postJson('/api/codes-secrets/enlever', ['password' => 'secret1', 'pseudo' => 'Gaspard'])->assertStatus(403);
        $this->artisan('codes:enlever', ['pseudo' => 'Lea'])->assertSuccessful();
        $this->artisan('codes:enlever', ['pseudo' => 'Personne'])->assertFailed();
        $this->assertNull(User::where('pseudo', 'Lea')->value('code2'));
    }

    public function test_modeles_d_animation(): void
    {
        $body = ['type' => 'quiz', 'question' => 'Quelle île ?', 'answers' => ['A', 'B', 'C', 'D'], 'good' => 1, 'seconds' => 20, 'winners' => 1];
        $url = collect(app('router')->getRoutes()->getRoutes())->first(fn ($r) => str_ends_with($r->uri(), 'direct/modeles'))->uri();
        $this->as('Bob')->getJson($url)->assertStatus(403);
        $this->as('Zoe')->postJson($url, ['name' => 'Quiz des îles', 'body' => ['type' => 'fusée']])->assertStatus(422);
        $this->as('Zoe')->postJson($url, ['name' => 'Énorme', 'body' => $body + ['text' => str_repeat('a', 9000)]])->assertStatus(422);
        $id = $this->as('Zoe')->postJson($url, ['name' => 'Quiz des îles', 'body' => $body])->assertOk()->assertJsonPath('templates.0.by', 'Zoe')->json('templates.0.id');
        $this->as('Lea')->postJson("$url/$id/lancer")->assertStatus(201);
        $this->assertSame('Quelle île ?', json_decode(DB::table('live_shows')->value('data'))->question);
        $this->as('Lea')->postJson("$url/$id/lancer")->assertStatus(409); // il y en a déjà un
        $this->as('Lea')->getJson($url)->assertJsonPath('templates.0.used', 1);
        User::where('pseudo', 'Bob')->update(['is_admin' => true]);
        $this->as('Bob')->postJson("$url/$id/effacer")->assertStatus(403);
        $this->as('Lea')->postJson("$url/$id/effacer")->assertOk()->assertJsonCount(0, 'templates');
        $this->as('Lea')->postJson("$url/$id/lancer")->assertStatus(404);
    }

    public function test_brouillon_d_annonce_a_deux_rois(): void
    {
        $url = '/api/admin/annonce/brouillons';
        $this->as('Zoe')->getJson($url)->assertStatus(403); // une admin n'est pas reine
        $id = $this->as('Lea')->postJson($url, ['text' => 'Grande  fête ce soir', 'sender' => 'jeu', 'minutes' => 15])->assertOk()->assertJsonPath('drafts.0.text', 'Grande fête ce soir')->assertJsonPath('kings', 1)->json('drafts.0.id');
        $this->as('Lea')->postJson("$url/$id/valider", ['text' => 'Grande fête ce soir'])->assertStatus(403);
        $this->as('Gaspard')->postJson("$url/$id/renvoyer", ['note' => 'Dis à quelle heure'])->assertOk()->assertJsonPath('drafts.0.note', 'Gaspard : Dis à quelle heure');
        $this->as('Lea')->postJson("$url/$id", ['text' => 'Grande fête à 20 h', 'sender' => 'jeu'])->assertOk()->assertJsonPath('drafts.0.note', null);
        $this->as('Gaspard')->postJson("$url/$id/valider", ['text' => 'Grande fête ce soir'])->assertStatus(409);
        $this->assertSame(0, DB::table('announcements')->count());
        $this->as('Gaspard')->postJson("$url/$id/valider", ['text' => 'Grande fête à 20 h'])->assertOk()->assertJsonCount(0, 'drafts');
        $this->getJson('/api/annonce')->assertJsonPath('announcement.text', 'Grande fête à 20 h');
        $id = $this->as('Lea')->postJson($url, ['text' => 'Autre', 'sender' => 'admins'])->json('drafts.0.id');
        $this->as('Lea')->postJson("$url/$id/effacer")->assertJsonCount(0, 'drafts');
    }
}
