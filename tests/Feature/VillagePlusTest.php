<?php

namespace Tests\Feature;

use App\Http\Controllers\VillageController;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/** 2.231 : le village, vraie Base commune : autorisations, marché, coffre, niveau, défi, chef et adjoints, blason, tchat, livre d'or, session. */
class VillagePlusTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo): array
    {
        $u = User::factory()->create(['pseudo' => $pseudo]);
        $this->rich($pseudo);

        return [$u->createToken('jeu')->plainTextToken, (int) $u->id];
    }

    private function as(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($token);
    }

    /** Alice fonde « Les Pins », Bob et Chloé y habitent ; Dan est un visiteur. */
    private function village(): array
    {
        [$a, $ai] = $this->player('Alice');
        [$b, $bi] = $this->player('Bob');
        [$c, $ci] = $this->player('Chloe');
        [$d, $di] = $this->player('Dan');
        $this->as($a)->postJson('/api/village', ['name' => 'Les Pins'])->assertCreated();
        $vid = (int) DB::table('villages')->value('id');
        DB::table('village_members')->insert([
            ['village_id' => $vid, 'user_id' => $bi, 'slot' => 1, 'created_at' => now(), 'updated_at' => now()],
            ['village_id' => $vid, 'user_id' => $ci, 'slot' => 2, 'created_at' => now(), 'updated_at' => now()],
        ]);

        return [$vid, [$a, $ai], [$b, $bi], [$c, $ci], [$d, $di]];
    }

    public function test_autorisations_visite_tableaux_et_livre_d_or(): void
    {
        [$vid, [$a], [$b, $bi], [$c], [$d, $di]] = $this->village();
        $this->rich('Bob', ['level' => 40, 'power' => 9, 'gold' => 5]);

        // un visiteur sans autorisation ne voit rien
        $this->as($d)->getJson("/api/village/$vid/guest")->assertStatus(403);
        $this->as($d)->getJson("/api/village/$vid/board")->assertStatus(403);
        $this->as($d)->getJson('/api/village/999/guest')->assertStatus(403);
        $this->as($d)->postJson('/api/village/pass', ['pseudo' => 'Alice', 'permanent' => true])->assertStatus(404);
        $this->as($d)->postJson('/api/village/unpass', ['pseudo' => 'Alice'])->assertStatus(404);
        // seuls le chef et ses adjoints donnent les autorisations
        $this->as($b)->postJson('/api/village/pass', ['pseudo' => 'Dan', 'permanent' => false])->assertStatus(403);
        $this->as($b)->postJson('/api/village/unpass', ['pseudo' => 'Dan'])->assertStatus(403);
        $this->as($a)->postJson('/api/village/pass', ['pseudo' => 'Personne', 'permanent' => false])->assertStatus(404);
        $this->as($a)->postJson('/api/village/pass', ['pseudo' => 'bob', 'permanent' => false])->assertStatus(409);
        $this->as($a)->postJson('/api/village/pass', ['pseudo' => 'dan', 'permanent' => false])->assertOk()
            ->assertJsonPath('village.passes.0.pseudo', 'Dan')->assertJsonPath('village.passes.0.permanent', false);
        $this->as($d)->getJson('/api/village')->assertJsonPath('allowed.0.name', 'Les Pins')->assertJsonPath('allowed.0.permanent', false);
        $this->as($d)->getJson("/api/village/$vid/guest")->assertOk()->assertJsonCount(3, 'village.members')->assertJsonPath('village.emblem', '🏘️')->assertJsonPath('village.level', 1);
        $this->as($d)->getJson("/api/village/$vid/board")->assertOk()->assertJsonPath('level.0.pseudo', 'Bob')->assertJsonPath('level.0.value', 40);
        // le livre d'or : les visiteurs écrivent, tout le monde lit
        $this->as($d)->postJson('/api/village/chat', ['text' => 'Très joli village !', 'village' => $vid])->assertOk()->assertJsonPath('book.0.text', 'Très joli village !');
        $this->as($a)->getJson('/api/village')->assertJsonPath('village.book.0.pseudo', 'Dan')->assertJsonPath('village.chat', []);
        // une visite : 24 heures ; ensuite il faut une nouvelle autorisation
        $this->travel(25)->hours();
        $this->as($d)->getJson("/api/village/$vid/guest")->assertStatus(403);
        $this->as($d)->postJson('/api/village/chat', ['text' => 'Re', 'village' => $vid])->assertStatus(403);
        $this->as($a)->postJson('/api/village/pass', ['pseudo' => 'Dan', 'permanent' => true])->assertOk()->assertJsonPath('village.passes.0.permanent', true);
        $this->travel(400)->days();
        $this->as($d)->getJson("/api/village/$vid/guest")->assertOk();
        $this->as($a)->postJson('/api/village/unpass', ['pseudo' => 'Dan'])->assertOk()->assertJsonPath('village.passes', []);
        $this->as($d)->getJson("/api/village/$vid/guest")->assertStatus(403);
        // tchat du village (habitants seulement)
        $this->as($c)->postJson('/api/village/chat', ['text' => '<b>Salut</b>'])->assertOk()->assertJsonPath('village.chat.0.text', 'Salut')->assertJsonPath('book', null);
        $this->as($d)->postJson('/api/village/chat', ['text' => 'Coucou'])->assertStatus(403);
    }

    public function test_marche_de_cinq_stands(): void
    {
        [$vid, [$a, $ai], [$b, $bi], [$c], [$d]] = $this->village();
        $sword = ['kind' => 'weapon', 'key' => 'epee', 'level' => 3, 'qty' => 2, 'price' => 100];
        $this->as($d)->postJson('/api/village/stall', ['slot' => 0, 'items' => [$sword]])->assertStatus(404);
        $this->as($b)->postJson('/api/village/stall', ['slot' => 5, 'items' => [$sword]])->assertStatus(422);
        $this->as($b)->postJson('/api/village/stall', ['slot' => 0, 'items' => [$sword, ['kind' => 'ore', 'key' => 'fer', 'level' => 1, 'qty' => 5, 'price' => 3]]])->assertCreated()
            ->assertJsonPath('village.stalls.0.pseudo', 'Bob')->assertJsonPath('village.stalls.0.items.1.key', 'fer');
        $this->as($b)->postJson('/api/village/stall', ['slot' => 1, 'items' => [$sword]])->assertStatus(409);
        $this->as($c)->postJson('/api/village/stall', ['slot' => 0, 'items' => [$sword]])->assertStatus(409);
        // acheter : visiteur sans autorisation, objet qui n'existe pas, son propre stand
        $this->as($d)->postJson('/api/village/stall/buy', ['village' => $vid, 'slot' => 0, 'idx' => 0, 'qty' => 1])->assertStatus(403);
        $this->as($a)->postJson('/api/village/stall/buy', ['village' => $vid, 'slot' => 0, 'idx' => 7, 'qty' => 1])->assertStatus(409);
        $this->as($a)->postJson('/api/village/stall/buy', ['village' => $vid, 'slot' => 0, 'idx' => 0, 'qty' => 3])->assertStatus(409);
        $this->as($b)->postJson('/api/village/stall/buy', ['village' => $vid, 'slot' => 0, 'idx' => 0, 'qty' => 1])->assertStatus(409);
        $this->as($a)->postJson('/api/village/stall/buy', ['village' => $vid, 'slot' => 0, 'idx' => 0, 'qty' => 2])->assertOk()
            ->assertJsonPath('cost', 200)->assertJsonPath('item.key', 'epee')->assertJsonPath('item.qty', 2);
        $this->as($a)->postJson('/api/village/stall/buy', ['village' => $vid, 'slot' => 0, 'idx' => 0, 'qty' => 2])->assertOk()->assertJsonPath('cost', 6);
        $this->as($b)->getJson('/api/village')->assertJsonPath('earned', 206)->assertJsonPath('village.stalls.0.items.0.qty', 3);
        $this->as($b)->postJson('/api/village/collect')->assertOk()->assertJsonPath('gold', 206)->assertJsonPath('earned', 0);
        // tout est vendu : le stand se libère
        $this->as($a)->postJson('/api/village/stall/buy', ['village' => $vid, 'slot' => 0, 'idx' => 0, 'qty' => 3])->assertOk();
        $this->as($b)->getJson('/api/village')->assertJsonPath('village.stalls', []);
        // reprendre ses objets
        $this->as($b)->postJson('/api/village/stall/close')->assertStatus(404);
        $this->as($c)->postJson('/api/village/stall', ['slot' => 3, 'items' => [$sword]])->assertCreated();
        $this->as($c)->postJson('/api/village/stall/close')->assertOk()->assertJsonPath('items.0.key', 'epee')->assertJsonPath('village.stalls', []);
        // en quittant le village, ses objets invendus et ses gains reviennent
        $this->as($c)->postJson('/api/village/stall', ['slot' => 3, 'items' => [$sword]])->assertCreated();
        $this->as($a)->postJson('/api/village/stall/buy', ['village' => $vid, 'slot' => 3, 'idx' => 0, 'qty' => 1])->assertOk();
        $this->as($c)->postJson('/api/village/leave')->assertOk()->assertJsonPath('items.0.qty', 1)->assertJsonPath('gold', 100);
    }

    public function test_chef_adjoints_coffre_et_renvoi(): void
    {
        [$vid, [$a, $ai], [$b, $bi], [$c, $ci], [$d, $di]] = $this->village();
        // nommer des adjoints : seulement le chef
        $this->as($b)->postJson('/api/village/role', ['user' => $ci, 'adjoint' => true])->assertStatus(403);
        // inviter : seulement le chef et ses adjoints
        $this->as($c)->postJson('/api/village/invite', ['user' => $di])->assertStatus(403)->assertJsonPath('message', 'Seuls le chef et ses adjoints peuvent faire ça');
        $this->as($a)->postJson('/api/village/role', ['user' => $di, 'adjoint' => true])->assertStatus(404);
        $this->as($a)->postJson('/api/village/role', ['user' => $bi, 'adjoint' => true])->assertOk()->assertJsonPath('village.members.1.adjoint', true);
        $this->as($b)->getJson('/api/village')->assertJsonPath('village.lead', true);
        $this->as($c)->getJson('/api/village')->assertJsonPath('village.lead', false);
        // coffre commun : tout le monde dépose, les mêmes objets s'empilent
        $ore = ['kind' => 'ore', 'key' => 'fer', 'level' => 1, 'qty' => 4];
        $this->as($d)->postJson('/api/village/deposit', ['gold' => 10, 'items' => []])->assertStatus(404);
        $this->as($c)->postJson('/api/village/deposit', ['gold' => 500, 'items' => [$ore]])->assertOk()->assertJsonPath('village.bank.gold', 500);
        $this->as($c)->postJson('/api/village/deposit', ['gold' => 0, 'items' => [$ore, ['kind' => 'potion', 'key' => 'potion', 'level' => 1, 'qty' => 1]]])->assertOk()
            ->assertJsonPath('village.bank.items.0.qty', 8)->assertJsonPath('village.bank.items.1.kind', 'potion');
        // retirer : le chef et ses adjoints
        $this->as($c)->postJson('/api/village/withdraw', ['gold' => 10, 'idx' => null, 'qty' => 0])->assertStatus(403);
        $this->as($b)->postJson('/api/village/withdraw', ['gold' => 900, 'idx' => null, 'qty' => 0])->assertStatus(409);
        $this->as($b)->postJson('/api/village/withdraw', ['gold' => 0, 'idx' => 5, 'qty' => 1])->assertStatus(409);
        $this->as($b)->postJson('/api/village/withdraw', ['gold' => 100, 'idx' => 0, 'qty' => 3])->assertOk()->assertJsonPath('gold', 100)
            ->assertJsonPath('items.0.qty', 3)->assertJsonPath('village.bank.gold', 400)->assertJsonPath('village.bank.items.0.qty', 5);
        $this->as($a)->postJson('/api/village/withdraw', ['gold' => 0, 'idx' => 1, 'qty' => 1])->assertOk()->assertJsonCount(1, 'village.bank.items');
        // blason
        $this->as($c)->postJson('/api/village/emblem', ['emblem' => '🐉', 'color' => '#ff0000'])->assertStatus(403);
        $this->as($b)->postJson('/api/village/emblem', ['emblem' => '💩', 'color' => '#ff0000'])->assertStatus(422);
        $this->as($b)->postJson('/api/village/emblem', ['emblem' => '🐉', 'color' => '#ff0000'])->assertOk()->assertJsonPath('village.emblem', '🐉')->assertJsonPath('village.color', '#ff0000');
        // renvoyer : jamais le chef, ni soi-même ; un adjoint ne renvoie pas un autre adjoint
        $this->as($c)->postJson('/api/village/kick', ['user' => $bi])->assertStatus(403);
        $this->as($b)->postJson('/api/village/kick', ['user' => $ai])->assertStatus(403);
        $this->as($b)->postJson('/api/village/kick', ['user' => $di])->assertStatus(404);
        $this->as($a)->postJson('/api/village/role', ['user' => $ci, 'adjoint' => true])->assertOk();
        $this->as($b)->postJson('/api/village/kick', ['user' => $ci])->assertStatus(403);
        $this->as($a)->postJson('/api/village/role', ['user' => $ci, 'adjoint' => false])->assertOk();
        // Chloé avait un stand et des gains : ils vont au coffre commun
        $this->as($c)->postJson('/api/village/stall', ['slot' => 2, 'items' => [$ore + ['price' => 5]]])->assertCreated();
        DB::table('village_members')->where('user_id', $ci)->update(['earned' => 50]);
        $this->as($b)->postJson('/api/village/kick', ['user' => $ci])->assertOk()->assertJsonCount(2, 'village.members')
            ->assertJsonPath('village.bank.gold', 450)->assertJsonPath('village.bank.items.0.qty', 9)->assertJsonPath('village.stalls', []);
        $this->as($a)->postJson('/api/village/kick', ['user' => $bi])->assertOk(); // le chef renvoie un adjoint (sans stand)
        // le chef part : l'adjoint le plus ancien devient chef (ici il ne reste personne : le village ferme)
        $this->as($a)->postJson('/api/village/leave')->assertOk();
        $this->assertSame(0, DB::table('villages')->count());
    }

    public function test_niveau_et_defi_de_la_semaine(): void
    {
        $this->travelTo(Carbon::parse('2026-12-21 10:00:00'));
        [$vid, [$a], [$b], [$c], [$d]] = $this->village();
        $this->assertSame(1, VillageController::level(0));
        $this->assertSame(2, VillageController::level(200));
        $this->assertSame(30, VillageController::level(10 ** 9));
        $this->as($d)->postJson('/api/village/xp', ['kills' => 5, 'sold' => 0])->assertStatus(404);
        $this->as($d)->postJson('/api/village/claim')->assertStatus(404);
        $this->as($a)->postJson('/api/village/xp', ['kills' => 501, 'sold' => 0])->assertStatus(422);
        $this->as($a)->postJson('/api/village/xp', ['kills' => 300, 'sold' => 5000])->assertOk()->assertJsonPath('village.xp', 605)
            ->assertJsonPath('village.level', 2)->assertJsonPath('village.week.kills', 300)->assertJsonPath('village.week.target', 500);
        $this->as($a)->postJson('/api/village/claim')->assertStatus(409);
        $this->as($b)->postJson('/api/village/xp', ['kills' => 200, 'sold' => 0])->assertOk()->assertJsonPath('village.week.kills', 500);
        $this->as($b)->postJson('/api/village/claim')->assertOk()->assertJsonPath('gold', 20000)->assertJsonPath('village.week.claimed', true);
        $this->as($b)->postJson('/api/village/claim')->assertStatus(409);
        // la semaine suivante, le compteur repart de zéro
        $this->travel(7)->days();
        $this->as($c)->getJson('/api/village')->assertJsonPath('village.week.kills', 0)->assertJsonPath('village.week.claimed', false);
        $this->as($c)->postJson('/api/village/xp', ['kills' => 10, 'sold' => 0])->assertOk()->assertJsonPath('village.week.kills', 10);
    }

    public function test_session_du_village(): void
    {
        [$vid, [$a, $ai], [$b], [$c], [$d]] = $this->village();
        $old = $this->as($a)->postJson('/api/mp/hello')->json('session.id');
        // pas de changement si on n'est pas dans la session d'un village
        $this->as($a)->postJson('/api/mp/village/back')->assertOk()->assertJsonPath('session.id', $old);
        $this->as($d)->postJson('/api/mp/village', ['village' => $vid])->assertStatus(403);
        $this->as($d)->postJson('/api/mp/village', ['village' => 999])->assertStatus(403);
        $vs = $this->as($a)->postJson('/api/mp/village', ['village' => $vid])->assertOk()->assertJsonPath('session.max', 50)->json('session.id');
        $this->assertNotEquals($old, $vs);
        $this->assertSame($vid, (int) DB::table('mp_sessions')->where('id', $vs)->value('village_id'));
        $this->as($a)->postJson('/api/mp/village', ['village' => $vid])->assertOk()->assertJsonPath('session.id', $vs); // déjà dedans
        // la session du village garde 50 places
        $code = $this->as($a)->postJson('/api/mp/hello')->assertJsonPath('session.max', 50)->assertJsonPath('session.village', true)->json('session.code');
        $this->as($d)->postJson('/api/mp/join', ['code' => $code])->assertOk()->assertJsonPath('session.max', 50); // avec son code aussi, 50 places
        $this->as($b)->postJson('/api/mp/village', ['village' => $vid])->assertOk()->assertJsonPath('session.id', $vs); // sans session avant
        // on retrouve sa session d'avant en partant
        $this->as($a)->postJson('/api/mp/village/back')->assertOk()->assertJsonPath('session.id', $old);
        // l'ancienne session n'existe plus : une nouvelle
        $this->as($b)->postJson('/api/mp/village/back')->assertOk();
        $this->assertNotEquals($vs, (int) DB::table('users')->where('pseudo', 'Bob')->value('mp_session_id'));
        // 50 joueurs déjà dans le village : plein
        foreach (User::factory()->count(50)->create() as $u) {
            DB::table('mp_presence')->insert(['session_id' => $vs, 'user_id' => $u->id, 'pseudo' => 'x', 'world' => 'base', 'state' => '{}', 'seen_at' => now()->getTimestampMs()]);
        }
        $this->as($c)->postJson('/api/mp/village', ['village' => $vid])->assertStatus(422);
    }

    public function test_demander_a_rejoindre(): void
    {
        [$vid, [$a, $ai], [$b, $bi], [$c], [$d, $di]] = $this->village();
        [$e, $ei] = $this->player('Eve');
        [$z, $zi] = $this->player('Zoe');
        $this->as($z)->postJson('/api/village', ['name' => 'Autre'])->assertCreated();
        $this->as($d)->getJson('/api/villages')->assertOk()->assertJsonPath('villages.0.name', 'Les Pins')->assertJsonPath('villages.0.members', 3)
            ->assertJsonPath('villages.0.chef', 'Alice')->assertJsonPath('villages.0.asked', false)->assertJsonPath('max', 50);
        $this->as($b)->postJson('/api/village/ask', ['village' => $vid])->assertStatus(409);
        $this->as($d)->postJson('/api/village/ask', ['village' => 999])->assertStatus(404);
        $this->as($d)->postJson('/api/village/ask', ['village' => $vid])->assertOk();
        $this->as($d)->getJson('/api/villages')->assertJsonPath('villages.0.asked', true);
        $this->as($a)->getJson('/api/village')->assertJsonPath('village.requests.0.pseudo', 'Dan');
        $this->as($b)->getJson('/api/village')->assertJsonPath('village.requests', []);
        // seuls le chef et ses adjoints répondent
        $this->as($b)->postJson('/api/village/answer', ['user' => $di, 'ok' => true])->assertStatus(403);
        $this->as($a)->postJson('/api/village/answer', ['user' => $ei, 'ok' => true])->assertStatus(404);
        $this->as($a)->postJson('/api/village/answer', ['user' => $di, 'ok' => false])->assertOk()->assertJsonPath('village.requests', []);
        $this->as($d)->postJson('/api/village/ask', ['village' => $vid])->assertOk();
        $this->as($a)->postJson('/api/village/answer', ['user' => $di, 'ok' => true])->assertOk()->assertJsonCount(4, 'village.members')->assertJsonPath('village.members.3.slot', 51);
        // entre-temps, il a rejoint un autre village
        $this->as($e)->postJson('/api/village/ask', ['village' => $vid])->assertOk();
        DB::table('village_members')->insert(['village_id' => DB::table('villages')->where('name', 'Autre')->value('id'), 'user_id' => $ei, 'slot' => 1, 'created_at' => now(), 'updated_at' => now()]);
        $this->as($a)->postJson('/api/village/answer', ['user' => $ei, 'ok' => true])->assertStatus(409);
        // village complet
        DB::table('village_members')->where('user_id', $ei)->delete();
        $this->as($e)->postJson('/api/village/ask', ['village' => $vid])->assertOk();
        foreach (User::factory()->count(46)->create() as $k => $u) {
            DB::table('village_members')->insert(['village_id' => $vid, 'user_id' => $u->id, 'slot' => $k + 4, 'created_at' => now(), 'updated_at' => now()]);
        }
        $this->as($a)->postJson('/api/village/answer', ['user' => $ei, 'ok' => true])->assertStatus(409);
        $this->assertSame(1, DB::table('village_requests')->count());
    }

    public function test_erreur_du_serveur_expliquee(): void
    {
        [$a] = $this->player('Alice');
        [$g] = $this->player('Gaspard');
        Schema::drop('village_passes');
        $this->as($a)->getJson('/api/village')->assertStatus(500)->assertJsonPath('message', 'Le village ne répond pas : réessaie plus tard.');
        $this->as($g)->getJson('/api/village')->assertStatus(500)->assertJsonPath('message', fn ($m) => str_starts_with($m, 'QueryException : ')); // les admins voient la cause
    }

    public function test_choisir_l_emplacement_de_sa_maison(): void
    {
        [$vid, [$a, $ai], [$b, $bi], [$c, $ci], [$d, $di]] = $this->village();
        $this->as($d)->postJson('/api/village/move', ['slot' => 9])->assertStatus(404);
        $this->as($b)->postJson('/api/village/move', ['slot' => 56])->assertStatus(422);
        $this->as($b)->postJson('/api/village/move', ['slot' => 2])->assertStatus(409);
        // à côté des maisons des PNJ (terrains 50 à 55) : le chef s'y installe tout de suite
        $this->as($a)->postJson('/api/village/move', ['slot' => 52])->assertOk()->assertJsonPath('moved', true);
        $this->assertSame(52, (int) DB::table('village_members')->where('user_id', $ai)->value('slot'));
        // un habitant demande, le chef voit la demande
        $this->as($b)->postJson('/api/village/move', ['slot' => 9])->assertOk()->assertJsonPath('moved', false)->assertJsonPath('village.want', 9);
        $this->as($c)->postJson('/api/village/move', ['slot' => 10])->assertOk();
        $this->as($a)->getJson('/api/village')->assertJsonPath('village.moves.0.pseudo', 'Bob')->assertJsonPath('village.moves.0.from', 1)->assertJsonPath('village.moves.0.to', 9);
        $this->as($b)->getJson('/api/village')->assertJsonPath('village.moves', []);
        // seul le chef répond
        $this->as($c)->postJson('/api/village/move/answer', ['user' => $bi, 'ok' => true])->assertStatus(403);
        $this->as($a)->postJson('/api/village/move/answer', ['user' => $di, 'ok' => true])->assertStatus(404);
        $this->as($a)->postJson('/api/village/move/answer', ['user' => $bi, 'ok' => true])->assertOk();
        $this->assertSame(9, (int) DB::table('village_members')->where('user_id', $bi)->value('slot'));
        // refus, puis annulation
        $this->as($a)->postJson('/api/village/move/answer', ['user' => $ci, 'ok' => false])->assertOk();
        $this->assertSame(2, (int) DB::table('village_members')->where('user_id', $ci)->value('slot'));
        $this->as($c)->postJson('/api/village/move', ['slot' => 11])->assertOk();
        $this->as($c)->postJson('/api/village/move/cancel')->assertOk()->assertJsonPath('village.want', null);
        // le terrain demandé a été pris entre-temps
        $this->as($c)->postJson('/api/village/move', ['slot' => 12])->assertOk();
        $this->as($a)->postJson('/api/village/move', ['slot' => 12])->assertOk()->assertJsonPath('moved', true);
        $this->as($a)->postJson('/api/village/move/answer', ['user' => $ci, 'ok' => true])->assertStatus(409);
        $this->assertNull(DB::table('village_members')->where('user_id', $ci)->value('want_slot'));
    }

    public function test_l_ile_a_la_taille_de_ses_habitants(): void
    {
        [$vid, [$a, $ai], [$b, $bi], [$c, $ci]] = $this->village();
        $slot = fn (int $u) => (int) DB::table('village_members')->where('user_id', $u)->value('slot');
        foreach (User::factory()->count(6)->create() as $k => $u) {
            DB::table('village_members')->insert(['village_id' => $vid, 'user_id' => $u->id, 'slot' => $k + 3, 'created_at' => now(), 'updated_at' => now()]);
        }
        DB::table('village_members')->where('user_id', $ci)->update(['want_slot' => 51]);
        // village déjà créé (9 habitants) : les maisons les plus loin prennent les places à côté des PNJ, les autres ne bougent pas
        $migration = require database_path('migrations/2026_12_30_090099_villages_serres.php');
        $migration->up();
        $this->assertSame([50, 1, 2], [$slot($ai), $slot($bi), $slot($ci)]);
        $this->assertSame([0, 1, 2, 50, 51, 52, 53, 54, 55], DB::table('village_members')->where('village_id', $vid)->orderBy('slot')->pluck('slot')->map(fn ($s) => (int) $s)->all());
        $this->assertSame(51, (int) DB::table('village_members')->where('user_id', $ci)->value('want_slot'));
        // un habitant part : la maison la plus loin prend sa place, et l'île rétrécit
        $this->as($a)->postJson('/api/village/kick', ['user' => $bi])->assertOk();
        $this->assertSame([0, 1, 50, 51, 52, 53, 54, 55], DB::table('village_members')->where('village_id', $vid)->orderBy('slot')->pluck('slot')->map(fn ($s) => (int) $s)->all());
        $this->assertSame(1, $slot($ci));
        $this->assertNull(DB::table('village_members')->where('user_id', $ci)->value('want_slot'));
    }
}
