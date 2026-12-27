<?php

namespace Tests\Feature;

use App\Http\Controllers\BoardGameController;
use App\Http\Controllers\CreationController;
use App\Http\Controllers\GiftCodeController;
use App\Http\Controllers\PartyGameController;
use App\Http\Controllers\PostcardController;
use App\Http\Controllers\WallController;
use App\Support\GameEvents;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Les nouvelles idées de décembre 2026 qui passent par le serveur. */
class IdeesTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo, ?array $save = null): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        $this->app['auth']->forgetGuards();
        if ($save) {
            DB::table('game_saves')->updateOrInsert(['user_id' => $this->id($pseudo)], ['data' => json_encode($save), 'saved_at' => 1, 'led' => 0, 'created_at' => now(), 'updated_at' => now()]);
        }

        return $token;
    }

    private function as(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($token);
    }

    private function id(string $pseudo): int
    {
        return (int) DB::table('users')->where('pseudo', $pseudo)->value('id');
    }

    private function sync(string $token, float $x = 0, float $z = 0, string $world = 'hub_origine'): void
    {
        $this->as($token)->postJson('/api/mp/sync', ['world' => $world, 'state' => ['x' => $x, 'z' => $z, 'hp' => 100, 'max' => 100]])->assertOk();
    }

    /** Des joueurs dans la même session. @return array<int, string> id du joueur => jeton */
    private function party(string ...$names): array
    {
        $tok = [];
        foreach ($names as $n) {
            $t = $this->player($n);
            $tok[$this->id($n)] = $t;
            $this->sync($t);
        }
        DB::table('users')->update(['mp_session_id' => DB::table('users')->where('pseudo', $names[0])->value('mp_session_id')]);
        foreach ($tok as $t) {
            $this->sync($t);
        }

        return $tok;
    }

    private function launch(array $tok, string $type)
    {
        $all = array_values($tok);
        $id = $this->as($all[0])->postJson('/api/party', ['type' => $type])->assertCreated()->json('game.id');
        foreach (array_slice($all, 1) as $t) {
            $this->as($t)->postJson('/api/party/join', ['id' => $id])->assertOk();
        }

        return $this->as($all[0])->postJson('/api/party/start');
    }

    public function test_codes_cadeaux(): void
    {
        $admin = $this->player('Gaspard');
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $end = now()->addDays(10)->getTimestampMs();
        $gift = ['code' => 'Noël 2026', 'ends_at' => $end, 'gold' => 5000, 'items' => [['kind' => 'potion', 'key' => 'potion', 'qty' => 3]]];
        $this->as($a)->postJson('/api/admin/codes', $gift)->assertStatus(403);
        $this->as($a)->getJson('/api/admin/codes')->assertStatus(403);
        $this->as($admin)->postJson('/api/admin/codes', ['code' => 'ab'] + $gift)->assertStatus(422);
        $this->as($admin)->postJson('/api/admin/codes', ['ends_at' => now()->subHour()->getTimestampMs()] + $gift)->assertStatus(422);
        $this->as($admin)->postJson('/api/admin/codes', ['code' => 'VIDE2026', 'ends_at' => $end])->assertStatus(422);
        $id = $this->as($admin)->postJson('/api/admin/codes', $gift)->assertCreated()->assertJsonPath('codes.0.code', 'NOEL2026')->assertJsonPath('codes.0.on', true)->json('codes.0.id');
        $this->as($admin)->postJson('/api/admin/codes', $gift)->assertStatus(409);
        $this->as($a)->postJson('/api/codes', ['code' => 'RIEN'])->assertStatus(404);
        $this->as($a)->postJson('/api/codes', ['code' => 'noel-2026'])->assertOk()->assertJsonPath('code', 'NOEL2026');
        $this->as($a)->postJson('/api/codes', ['code' => 'NOEL2026'])->assertStatus(409); // une seule fois
        $this->as($a)->postJson('/api/gifts/claim')->assertOk()->assertJsonPath('gold', 5000)->assertJsonPath('items.0.qty', 3);
        $this->travel(11)->days();
        $this->as($b)->postJson('/api/codes', ['code' => 'NOEL2026'])->assertStatus(410); // date limite passée
        $this->travelBack();
        $this->as($admin)->postJson("/api/admin/codes/$id/stop")->assertOk()->assertJsonPath('codes.0.on', false);
        $this->as($b)->postJson('/api/codes', ['code' => 'NOEL2026'])->assertStatus(410);
        $this->as($admin)->postJson('/api/admin/codes', ['code' => 'PREMIER', 'max_uses' => 1, 'power' => 5, 'ends_at' => $end])->assertCreated();
        $this->as($b)->postJson('/api/codes', ['code' => 'premier'])->assertOk();
        $this->as($a)->postJson('/api/codes', ['code' => 'premier'])->assertStatus(410); // plus de place
        $this->as($admin)->getJson('/api/admin/codes')->assertOk()->assertJsonPath('codes.0.uses', 1);
        $this->assertSame('ETE', GiftCodeController::norm('é-t è'));
    }

    public function test_parcours(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $parts = [['t' => 'plat', 'x' => 1, 'y' => 1, 'z' => 1], ['t' => 'fin', 'x' => 5, 'y' => 2, 'z' => 5]];
        $new = ['kind' => 'parcours', 'name' => 'Le grand saut', 'parts' => $parts];
        $this->as($a)->postJson('/api/creations', ['parts' => [$parts[0], $parts[0]]] + $new)->assertStatus(422); // pas d'arrivée
        $id = $this->as($a)->postJson('/api/creations', $new)->assertCreated()->assertJsonPath('creation.status', 'on')->json('creation.id');
        DB::table('banned_words')->insert(['word' => 'vilain', 'active' => true, 'seconds' => 60, 'created_by' => 'Gaspard', 'created_at' => now(), 'updated_at' => now()]);
        $c = $this->player('Chloe');
        $this->as($c)->postJson('/api/creations', ['name' => 'un vilain'] + $new)->assertStatus(403);
        $this->as($b)->postJson("/api/creations/$id/finish", ['ms' => 5000])->assertStatus(409); // pas commencé
        $this->as($b)->postJson("/api/creations/$id/rate", ['stars' => 5])->assertStatus(409);
        $this->as($b)->postJson("/api/creations/$id/start")->assertOk()->assertJsonPath('creation.data.parts.1.t', 'fin');
        $this->as($b)->postJson("/api/creations/$id/finish", ['ms' => 60000])->assertStatus(422); // plus long que le temps passé
        $this->travel(30)->seconds();
        $this->as($b)->postJson("/api/creations/$id/finish", ['ms' => 20000])->assertOk()->assertJsonPath('creation.my_ms', 20000)->assertJsonPath('creation.plays', 1);
        $this->as($b)->postJson("/api/creations/$id/finish", ['ms' => 25000])->assertOk()->assertJsonPath('creation.my_ms', 20000)->assertJsonPath('creation.plays', 1);
        $this->as($b)->postJson("/api/creations/$id/rate", ['stars' => 5])->assertOk()->assertJsonPath('creation.stars', 5);
        $this->as($b)->postJson("/api/creations/$id/rate", ['stars' => 3])->assertOk()->assertJsonPath('creation.stars', 3)->assertJsonPath('creation.votes', 1);
        $this->as($a)->getJson("/api/creations/$id")->assertOk()->assertJsonPath('top.0.pseudo', 'Bob');
        $this->as($b)->getJson('/api/creations?kind=parcours')->assertOk()->assertJsonPath('list.0.done', true)->assertJsonMissingPath('list.0.data');
        for ($i = 1; $i < CreationController::MAX; $i++) {
            $this->as($a)->postJson('/api/creations', $new)->assertCreated();
        }
        $this->as($a)->postJson('/api/creations', $new)->assertStatus(409);
        $this->as($b)->postJson("/api/creations/$id/delete")->assertStatus(404);
        $admin = $this->player('Gaspard');
        $this->as($admin)->postJson("/api/creations/$id/delete")->assertOk();
        $this->as($b)->getJson("/api/creations/$id")->assertStatus(404);
    }

    public function test_quetes_des_joueurs(): void
    {
        $admin = $this->player('Gaspard');
        $a = $this->player('Alice', ['gold' => 1000]);
        $b = $this->player('Bob');
        $c = $this->player('Chloe');
        $q = ['kind' => 'quete', 'name' => 'Les loups', 'npc' => 'Mamie', 'look' => 1, 'text' => 'Aide-moi', 'thanks' => 'Merci', 'goal' => 'kill', 'key' => 'loup', 'n' => 3, 'reward' => 100, 'places' => 2];
        $this->as($a)->withHeader('X-Led', '0')->postJson('/api/creations', ['reward' => 900] + $q)->assertStatus(409); // pas assez d'argent
        $id = $this->as($a)->withHeader('X-Led', '0')->postJson('/api/creations', $q)->assertCreated()->assertJsonPath('paid', 200)->assertJsonPath('led', 1)->json('creation.id');
        $this->as($b)->postJson("/api/creations/$id/start")->assertStatus(404); // pas encore validée
        $this->as($b)->getJson('/api/admin/creations')->assertStatus(403);
        $this->as($b)->postJson("/api/admin/creations/$id", ['ok' => true])->assertStatus(403);
        $this->as($admin)->getJson('/api/admin/creations')->assertOk()->assertJsonPath('list.0.data.npc', 'Mamie');
        $this->as($admin)->postJson("/api/admin/creations/$id", ['ok' => true])->assertOk()->assertJsonPath('list', []);
        $this->as($admin)->postJson("/api/admin/creations/$id", ['ok' => true])->assertStatus(404);
        foreach ([$a, $b, $c] as $t) {
            $this->as($t)->postJson("/api/creations/$id/start")->assertOk();
        }
        $this->as($b)->postJson("/api/creations/$id/finish")->assertStatus(409); // trop vite
        $this->travel(30)->seconds();
        $this->as($a)->postJson("/api/creations/$id/finish")->assertStatus(409); // sa propre quête
        $this->as($b)->postJson("/api/creations/$id/finish")->assertOk()->assertJsonPath('creation.places', 1);
        $this->as($b)->postJson("/api/creations/$id/finish")->assertStatus(409); // une seule fois
        $this->as($b)->postJson('/api/gifts/claim')->assertOk()->assertJsonPath('gold', 100);
        $this->as($c)->postJson("/api/creations/$id/finish")->assertOk()->assertJsonPath('creation.status', 'done');
        // refusée : l'argent revient ; effacée : aussi
        $id = $this->as($a)->withHeader('X-Led', '1')->postJson('/api/creations', $q)->assertCreated()->json('creation.id');
        $this->as($admin)->postJson("/api/admin/creations/$id", ['ok' => false])->assertOk();
        $this->as($a)->postJson('/api/gifts/claim')->assertOk()->assertJsonPath('gold', 200);
        $this->as($a)->postJson("/api/creations/$id/delete")->assertOk();
        $this->as($a)->postJson('/api/gifts/claim')->assertOk()->assertJsonPath('gold', 0); // pas rendu deux fois
        DB::table('users')->where('pseudo', 'Alice')->update(['blocked' => json_encode(['donner'])]);
        $this->as($a)->withHeader('X-Led', '2')->postJson('/api/creations', $q)->assertStatus(403);
    }

    public function test_mur_de_graffitis(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $px = str_repeat('0a', 72);
        $this->as($a)->postJson('/api/wall', ['slot' => 3, 'pixels' => 'xx'])->assertStatus(422);
        $this->as($a)->postJson('/api/wall', ['slot' => 3, 'pixels' => $px])->assertOk()->assertJsonPath('tiles.0.mine', true);
        $this->as($b)->postJson('/api/wall', ['slot' => 3, 'pixels' => $px])->assertStatus(409);
        $this->as($a)->postJson('/api/wall', ['slot' => 5, 'pixels' => $px])->assertOk()->assertJsonCount(1, 'tiles')->assertJsonPath('tiles.0.slot', 5);
        DB::table('wall_tiles')->insert(['month' => WallController::month(1), 'slot' => 0, 'user_id' => $this->id('Bob'), 'pseudo' => 'Bob', 'pixels' => $px]);
        $this->as($a)->getJson('/api/wall')->assertOk()->assertJsonPath('months.0', WallController::month(1));
        $this->as($a)->getJson('/api/wall?month='.WallController::month(1))->assertOk()->assertJsonPath('tiles.0.pseudo', 'Bob');
        $this->as($b)->postJson('/api/admin/wall/5/clear')->assertStatus(403);
        $admin = $this->player('Gaspard');
        $this->as($admin)->postJson('/api/admin/wall/5/clear')->assertOk()->assertJsonPath('tiles', []);
        $this->as($admin)->postJson('/api/admin/wall/5/clear')->assertStatus(404);
        $this->as($a)->postJson('/api/words', ['text' => 'La  belle'])->assertOk()->assertJsonPath('text', 'La belle');
    }

    public function test_cartes_postales(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $img = 'data:image/jpeg;base64,'.base64_encode("\xFF\xD8\xFF".str_repeat('x', 60));
        $card = ['to' => 'Bob', 'text' => 'Bonjour de la plage', 'image' => $img];
        $this->as($a)->postJson('/api/postcards', ['image' => 'data:image/png;base64,AAAA'] + $card)->assertStatus(422);
        $this->as($a)->postJson('/api/postcards', ['to' => 'Personne'] + $card)->assertStatus(404);
        $this->as($a)->postJson('/api/postcards', ['to' => 'Alice'] + $card)->assertStatus(422);
        $this->as($a)->postJson('/api/postcards', $card)->assertCreated()->assertJsonPath('to', 'Bob');
        $this->as($a)->postJson('/api/postcards', $card)->assertStatus(429);
        $id = $this->as($b)->getJson('/api/postcards')->assertOk()->assertJsonPath('cards.0.from', 'Alice')->json('cards.0.id');
        $this->as($b)->postJson("/api/postcards/$id/delete")->assertOk()->assertJsonPath('cards', []);
        for ($i = 0; $i <= PostcardController::KEEP; $i++) {
            $this->travel(1)->minutes();
            $this->as($a)->postJson('/api/postcards', $card)->assertCreated();
        }
        $this->assertSame(PostcardController::KEEP, DB::table('postcards')->count());
        DB::table('banned_words')->insert(['word' => 'vilain', 'active' => true, 'seconds' => 60, 'created_by' => 'Gaspard', 'created_at' => now(), 'updated_at' => now()]);
        $this->as($a)->postJson('/api/postcards', ['text' => 'vilain'] + $card)->assertStatus(403);
    }

    public function test_montures_a_louer(): void
    {
        $a = $this->player('Alice', ['gold' => 0, 'boxes' => [[['uid' => 'm1', 'type' => 'loup', 'gold' => true, 'x' => ['pas', 'gardé']], ['uid' => 'm2', 'type' => 'loup'], ['uid' => 'm3', 'type' => 'loup'], ['uid' => 'm4', 'type' => 'loup']]]]);
        $b = $this->player('Bob', ['gold' => 500]);
        $offer = ['uid' => 'm1', 'name' => 'Loup doré', 'price' => 200];
        $this->as($a)->postJson('/api/rentals', ['uid' => 'zz'] + $offer)->assertStatus(409);
        $id = $this->as($a)->postJson('/api/rentals', $offer)->assertCreated()->assertJsonPath('rentals.0.mount', fn ($m) => $m == ['uid' => 'm1', 'type' => 'loup', 'gold' => true]) /* MySQL range les clés à sa façon */ ->json('rentals.0.id');
        $this->as($a)->postJson('/api/rentals', $offer)->assertStatus(409);
        $two = $this->as($a)->postJson('/api/rentals', ['uid' => 'm2'] + $offer)->assertCreated()->json('rentals.0.id');
        $three = $this->as($a)->postJson('/api/rentals', ['uid' => 'm3'] + $offer)->assertCreated()->json('rentals.0.id');
        $this->as($a)->postJson('/api/rentals', ['uid' => 'm4'] + $offer)->assertStatus(409); // 3 au plus
        $this->as($a)->postJson("/api/rentals/$three/cancel")->assertOk()->assertJsonCount(2, 'rentals');
        $this->as($a)->postJson("/api/rentals/$id/rent")->assertStatus(409); // la sienne
        $this->as($b)->withHeader('X-Led', '0')->postJson("/api/rentals/$id/rent")->assertOk()->assertJsonPath('led', 1)->assertJsonPath('paid', 200);
        $this->as($b)->withHeader('X-Led', '1')->postJson("/api/rentals/$two/rent")->assertStatus(409); // une à la fois
        $this->as($b)->getJson('/api/rentals')->assertOk()->assertJsonPath('rentals.1.renting', true)->assertJsonPath('rentals.1.owner', 'Alice');
        $this->as($a)->getJson('/api/rentals')->assertOk()->assertJsonPath('rentals.1.renter', 'Bob');
        $this->as($a)->postJson('/api/gifts/claim')->assertOk()->assertJsonPath('gold', 200);
        $this->travel(61)->minutes();
        $this->as($b)->getJson('/api/rentals')->assertOk()->assertJsonCount(1, 'rentals'); // revenue toute seule
        $this->travel(2)->days();
        GameEvents::cleanup();
        $this->assertSame(1, DB::table('mount_rentals')->count());
        DB::table('users')->where('pseudo', 'Alice')->update(['blocked' => json_encode(['donner'])]);
        $this->as($a)->postJson('/api/rentals', $offer)->assertStatus(403);
    }

    private function board(string $a, string $b, string $type): int
    {
        $id = $this->as($a)->postJson('/api/boards', ['type' => $type, 'pseudo' => 'Bob'])->assertCreated()->json('game.id');
        $this->as($b)->postJson("/api/boards/$id/accept")->assertOk()->assertJsonPath('game.status', 'on');

        return $id;
    }

    public function test_echecs_et_pierre_feuille_ciseaux(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $this->as($a)->postJson('/api/boards', ['type' => 'echecs', 'pseudo' => 'Alice'])->assertStatus(404);
        $id = $this->as($a)->postJson('/api/boards', ['type' => 'echecs', 'pseudo' => 'Bob'])->assertCreated()->json('game.id');
        $this->as($a)->postJson('/api/boards', ['type' => 'echecs', 'pseudo' => 'Bob'])->assertStatus(409);
        $this->as($a)->postJson("/api/boards/$id/accept")->assertStatus(404); // c'est à Bob d'accepter
        $this->as($b)->postJson("/api/boards/$id/leave")->assertOk()->assertJsonPath('game', null); // refusé

        $id = $this->board($a, $b, 'echecs');
        $this->as($b)->postJson("/api/boards/$id/play", ['move' => 'e7e5'])->assertStatus(409); // les blancs commencent
        $this->as($a)->postJson("/api/boards/$id/play", ['move' => 'z9'])->assertStatus(422);
        $this->as($a)->postJson("/api/boards/$id/play", ['move' => 'e2e4'])->assertOk()->assertJsonPath('game.my_turn', false);
        $this->as($b)->getJson("/api/boards/$id")->assertOk()->assertJsonPath('game.state.moves.0', 'e2e4')->assertJsonPath('game.my_turn', true);
        $this->as($b)->postJson("/api/boards/$id/play", ['end' => 'mat'])->assertOk()->assertJsonPath('game.won', false); // celui qui ne peut plus jouer annonce sa défaite
        $this->as($a)->getJson('/api/boards')->assertOk()->assertJsonPath('games.0.won', true)->assertJsonPath('games.0.state.end', 'mat');
        $id = $this->board($a, $b, 'echecs');
        $this->as($a)->postJson("/api/boards/$id/play", ['end' => 'pat'])->assertStatus(409); // on peut encore jouer : pas d'égalité
        $this->as($a)->postJson("/api/boards/$id/play", ['end' => 'mat'])->assertOk()->assertJsonPath('game.status', 'done');
        $this->as($a)->postJson("/api/boards/$id/play", ['move' => 'e2e4'])->assertStatus(404);

        $id = $this->board($a, $b, 'pfc');
        $this->as($a)->postJson("/api/boards/$id/play", ['pick' => 'pierre'])->assertOk()->assertJsonPath('game.state.picked', true);
        $this->as($a)->postJson("/api/boards/$id/play", ['pick' => 'feuille'])->assertStatus(409);
        $this->as($b)->getJson("/api/boards/$id")->assertOk()->assertJsonPath('game.state.other_picked', true)->assertJsonPath('game.state.rounds', []); // caché
        $this->as($b)->postJson("/api/boards/$id/play", ['pick' => 'ciseaux'])->assertOk()->assertJsonPath('game.state.rounds.0.other', 'pierre');
        $this->as($b)->postJson("/api/boards/$id/play", ['pick' => 'feuille'])->assertOk();
        $this->as($a)->postJson("/api/boards/$id/play", ['pick' => 'ciseaux'])->assertOk()->assertJsonPath('game.won', true);

        $id = $this->board($a, $b, 'pfc');
        $this->as($b)->postJson("/api/boards/$id/leave")->assertOk()->assertJsonPath('game.won', false); // abandon
        $this->as($b)->postJson("/api/boards/$id/leave")->assertStatus(404);
        $this->travel(BoardGameController::DAYS + 1)->days();
        BoardGameController::tidy();
        $this->assertSame(0, DB::table('board_games')->count());
    }

    public function test_bataille_navale(): void
    {
        $a = $this->player('Alice');
        $b = $this->player('Bob');
        $id = $this->board($a, $b, 'naval');
        $fleet = [[0, 1, 2, 3, 4], [10, 11, 12, 13], [20, 21, 22], [30, 31, 32], [49, 59]];
        $bad = [
            [[0, 1, 2, 3, 4], [10, 11, 12, 13], [20, 21, 22], [30, 31, 32], [32, 33]], // l'un sur l'autre
            [[0, 1, 2, 3, 4], [10, 11, 12, 13], [20, 21, 22], [30, 31, 32], [49, 50]], // passe à la ligne
            [[0, 1, 2, 3, 5], [10, 11, 12, 13], [20, 21, 22], [30, 31, 32], [49, 59]], // un trou
        ];
        foreach ($bad as $ships) {
            $this->as($a)->postJson("/api/boards/$id/play", ['ships' => $ships])->assertStatus(422);
        }
        $this->as($a)->postJson("/api/boards/$id/play", ['ships' => $fleet])->assertOk()->assertJsonPath('game.state.ready', true);
        $this->as($a)->postJson("/api/boards/$id/play", ['cell' => 0])->assertStatus(409); // Bob place ses bateaux
        $this->as($b)->postJson("/api/boards/$id/play", ['ships' => $fleet])->assertOk()->assertJsonPath('game.my_turn', false);
        $cells = array_merge($fleet[4], ...array_slice($fleet, 0, 4));
        foreach ($cells as $i => $cell) {
            $r = $this->as($a)->postJson("/api/boards/$id/play", ['cell' => $cell])->assertOk();
            if ($i === 0) {
                $r->assertJsonPath('game.state.shots.0', [49, true])->assertJsonPath('game.state.sunk', []);
                $this->as($b)->postJson("/api/boards/$id/play", ['cell' => 99])->assertOk()->assertJsonPath('game.state.shots.0', [99, false]);
                $this->as($a)->postJson("/api/boards/$id/play", ['cell' => 49])->assertStatus(409); // déjà tiré
            } elseif ($i < count($cells) - 1) {
                $this->as($b)->postJson("/api/boards/$id/play", ['cell' => 98 - $i])->assertOk();
            }
            if ($i === 1) {
                $r->assertJsonPath('game.state.sunk', [[49, 59]]);
            }
        }
        $r->assertJsonPath('game.status', 'done')->assertJsonPath('game.won', true);
    }

    public function test_tir_a_la_corde(): void
    {
        $tok = $this->party('Alice', 'Bob', 'Chloe');
        $this->as(reset($tok))->postJson('/api/party/pull', ['pulls' => 1])->assertStatus(409);
        $this->launch($tok, 'corde')->assertOk()->assertJsonPath('game.rope', 0);
        $roles = DB::table('party_players')->pluck('role', 'user_id');
        $red = $roles->filter(fn ($r) => $r === 'rouge')->keys();
        $this->assertCount(2, $red);
        for ($i = 0; $i < 8 && DB::table('party_games')->value('status') === 'on'; $i++) {
            $this->travel(3)->seconds();
            foreach ($red as $u) {
                $this->sync($tok[$u]);
                $this->as($tok[$u])->postJson('/api/party/pull', ['pulls' => 20]);
            }
        }
        $this->as($tok[$red[0]])->getJson('/api/party')->assertOk()->assertJsonPath('game.status', 'done')->assertJsonPath('game.won', true)->assertJsonPath('game.rope', 1);
        DB::table('party_games')->delete();
        foreach ($tok as $t) {
            $this->sync($t);
        }
        // personne ne tire : pas de gagnant ; une équipe vide : la partie s'arrête
        $this->launch($tok, 'corde')->assertOk();
        $this->travel(PartyGameController::TYPES['corde'] + 5)->seconds();
        GameEvents::fights();
        $this->assertSame('[]', DB::table('party_games')->value('winners'));
        DB::table('party_games')->delete();
        foreach ($tok as $t) {
            $this->sync($t);
        }
        $this->launch($tok, 'corde')->assertOk();
        $blue = DB::table('party_players')->where('role', 'bleu')->value('user_id');
        $this->as($tok[$blue])->postJson('/api/party/leave')->assertOk();
        $this->assertSame('done', DB::table('party_games')->value('status'));
    }

    private function crew(string $t, string $do, array $more = [])
    {
        return $this->as($t)->postJson('/api/party/crew', ['do' => $do] + $more);
    }

    public function test_imposteur(): void
    {
        $tok = $this->party('Alice', 'Bob', 'Chloe', 'David');
        $this->crew(reset($tok), 'appel')->assertStatus(409);
        $this->launch(array_slice($tok, 0, 2, true), 'imposteur')->assertStatus(409); // 3 joueurs au moins
        DB::table('party_games')->delete();
        $this->launch($tok, 'imposteur')->assertOk()->assertJsonPath('game.it_id', null)->assertJsonPath('game.boat.need', 12);
        $spy = (int) DB::table('party_games')->value('it_id');
        $crew = array_values(array_diff(array_keys($tok), [$spy]));
        // un autre joueur ne voit pas qui est l'imposteur
        $view = $this->as($tok[$crew[0]])->getJson('/api/party')->assertOk()->json('game');
        $this->assertNotContains('imposteur', array_column($view['players'], 'role'));
        $this->as($tok[$spy])->getJson('/api/party')->assertOk()->assertJsonPath('game.role', 'imposteur');
        $this->as($tok[$spy])->postJson('/api/party/tag', ['target' => $crew[0]])->assertStatus(409);

        $this->crew($tok[$crew[0]], 'repare', ['spot' => 0])->assertStatus(409); // trop loin
        $this->sync($tok[$crew[0]], PartyGameController::SPOT_R, 0);
        $this->crew($tok[$crew[0]], 'repare', ['spot' => 0])->assertOk()->assertJsonPath('game.boat.done', 1);
        $this->crew($tok[$crew[0]], 'repare', ['spot' => 0])->assertStatus(409); // trop vite
        $this->sync($tok[$spy], PartyGameController::SPOT_R, 0);
        $this->crew($tok[$spy], 'repare', ['spot' => 0])->assertOk()->assertJsonPath('game.boat.done', 1); // il fait semblant
        $this->crew($tok[$spy], 'sabote')->assertStatus(409); // trop tôt
        $this->travel(21)->seconds();
        $this->crew($tok[$crew[0]], 'sabote')->assertStatus(409);
        $this->crew($tok[$spy], 'sabote')->assertOk()->assertJsonPath('game.boat.done', 0)->assertJsonPath('game.boat.last.what', 'sabotage');

        // vote 1 : une seule voix, contre l'imposteur ; les 30 s passent : il est démasqué
        $this->crew($tok[$crew[0]], 'vote', ['target' => $spy])->assertStatus(409); // pas de vote en cours
        $this->crew($tok[$crew[0]], 'appel')->assertOk()->assertJsonPath('game.boat.called', true);
        $this->crew($tok[$crew[0]], 'repare')->assertStatus(409); // pendant le vote
        $this->crew($tok[$crew[0]], 'vote', ['target' => $spy])->assertOk()->assertJsonPath('game.boat.vote.voted', true);
        $this->travel(PartyGameController::VOTE_SEC + 1)->seconds();
        GameEvents::fights();
        $this->assertEqualsCanonicalizing(array_map($this->pseudo(...), $crew), json_decode(DB::table('party_games')->value('winners'), true));
        DB::table('party_games')->delete();

        // vote 2 : un joueur honnête sort, puis encore un : l'imposteur gagne
        foreach ($tok as $t) {
            $this->sync($t);
        }
        $this->launch($tok, 'imposteur')->assertOk();
        $spy = (int) DB::table('party_games')->value('it_id');
        $crew = array_values(array_diff(array_keys($tok), [$spy]));
        $this->crew($tok[$crew[1]], 'appel')->assertOk();
        $this->crew($tok[$crew[1]], 'vote')->assertOk(); // personne
        foreach ([$spy, $crew[0], $crew[2]] as $u) {
            $this->crew($tok[$u], 'vote', ['target' => $crew[1]])->assertOk();
        }
        $this->crew($tok[$crew[1]], 'appel')->assertStatus(409); // sorti
        $this->crew($tok[$crew[0]], 'appel')->assertOk()->assertJsonPath('game.boat.last.spy', false);
        $this->crew($tok[$crew[0]], 'vote')->assertOk();
        $this->crew($tok[$spy], 'vote', ['target' => $crew[0]])->assertOk();
        $this->crew($tok[$crew[2]], 'vote')->assertOk()->assertJsonPath('game.boat.out', [$crew[1]]); // « personne » gagne
        $this->crew($tok[$crew[0]], 'appel')->assertStatus(409); // une fois par joueur
        $this->crew($tok[$crew[2]], 'appel')->assertOk();
        foreach ([$spy, $crew[0], $crew[2]] as $u) {
            $r = $this->crew($tok[$u], 'vote', ['target' => $crew[0]])->assertOk();
        }
        $r->assertJsonPath('game.status', 'done')->assertJsonPath('game.winners', [$this->pseudo($spy)]);
        DB::table('party_games')->delete();

        // le bateau est réparé : les joueurs honnêtes gagnent ; l'imposteur part : aussi
        $this->launch($tok, 'imposteur')->assertOk();
        $g = DB::table('party_games')->first();
        DB::table('party_games')->update(['data' => json_encode(['done' => 11] + json_decode($g->data, true))]);
        $u = (int) DB::table('party_players')->where('user_id', '!=', $g->it_id)->value('user_id');
        $this->sync($tok[$u], PartyGameController::SPOT_R, 0);
        $this->crew($tok[$u], 'repare', ['spot' => 0])->assertOk()->assertJsonPath('game.won', true);
        DB::table('party_games')->delete();
        $this->launch($tok, 'imposteur')->assertOk();
        $spy = (int) DB::table('party_games')->value('it_id');
        $this->as($tok[$spy])->postJson('/api/party/leave')->assertOk();
        $this->assertCount(3, json_decode(DB::table('party_games')->value('winners'), true));
    }

    private function pseudo(int $id): string
    {
        return DB::table('users')->where('id', $id)->value('pseudo');
    }
}
