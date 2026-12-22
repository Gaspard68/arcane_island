<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Perms;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** 2.197 : un admin peut interdire à un joueur de vendre, acheter, donner, miser ou échanger des objets précis. */
class ObjetsInterditsTest extends TestCase
{
    use RefreshDatabase;

    private function player(string $pseudo): string
    {
        $token = $this->postJson('/api/register', ['pseudo' => $pseudo, 'password' => 'secret1'])->json('token');
        $this->rich($pseudo);
        $this->app['auth']->forgetGuards();

        return $token;
    }

    private function as(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($token);
    }

    public function test_un_admin_choisit_les_objets_interdits(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $this->player('Modo');
        User::where('pseudo', 'Modo')->update(['is_admin' => true]);
        $url = '/api/admin/user/Bob/perms/items';
        $this->as($bob)->postJson('/api/admin/user/Gaspard/perms/items', ['act' => 'vendre', 'item' => 'ore:fer', 'allowed' => false])->assertStatus(403);
        $this->as($g)->postJson('/api/admin/user/Modo/perms/items', ['act' => 'vendre', 'item' => 'ore:fer', 'allowed' => false])->assertStatus(422);
        $this->as($g)->postJson($url, ['act' => 'tchat', 'item' => 'ore:fer', 'allowed' => false])->assertStatus(422);
        $this->as($g)->postJson($url, ['act' => 'vendre', 'item' => 'pas bon', 'allowed' => false])->assertStatus(422);
        $this->as($g)->postJson($url, ['act' => 'vendre', 'item' => 'ore:fer', 'allowed' => false])->assertOk()->assertJsonPath('blocked_items.vendre', ['ore:fer']);
        $this->as($g)->postJson($url, ['act' => 'vendre', 'item' => 'ore:fer', 'allowed' => false])->assertOk()->assertJsonPath('blocked_items.vendre', ['ore:fer']); // pas en double
        $this->as($g)->postJson($url, ['act' => 'donner', 'item' => 'potion:*', 'allowed' => false])->assertOk()->assertJsonPath('blocked_items.donner', ['potion:*']);
        $this->as($g)->getJson('/api/admin/user/Bob')->assertOk()->assertJsonPath('user.blocked_items.vendre', ['ore:fer']);
        $this->as($g)->postJson($url, ['act' => 'vendre', 'item' => 'ore:fer', 'allowed' => true])->assertOk()->assertJsonMissingPath('blocked_items.vendre');
        $this->as($g)->postJson($url, ['act' => 'donner', 'item' => 'potion:*', 'allowed' => true])->assertOk()->assertJsonPath('blocked_items', []);
        $this->assertNull(User::where('pseudo', 'Bob')->first()->blocked_items);
        // une vieille valeur abîmée est ignorée
        $u = User::where('pseudo', 'Bob')->first();
        $u->forceFill(['blocked_items' => ['voler' => ['ore:fer'], 'donner' => [], 'miser' => 'ore:fer']])->save();
        $this->assertSame([], Perms::blockedItems($u->fresh()));
        $this->assertSame('fish:saumon', Perms::itemId('fish', 'saumon_dore*3'));
    }

    public function test_les_objets_interdits_sont_bloques_par_le_serveur(): void
    {
        $g = $this->player('Gaspard');
        $bob = $this->player('Bob');
        $gid = User::where('pseudo', 'Gaspard')->value('id');
        User::where('pseudo', 'Bob')->first()->forceFill(['blocked_items' => [
            'vendre' => ['ore:fer'], 'acheter' => ['weapon:*', 'potion:potion'], 'donner' => ['ore:fer'], 'miser' => ['mount:loup'], 'echanger' => ['res:bois'],
        ]])->save();
        $this->as($bob)->postJson('/api/mp/hello')->assertOk();
        $no = fn ($res, $act) => $res->assertStatus(403)->assertJsonPath('blocked', $act);
        $no($this->as($bob)->postJson('/api/market', ['kind' => 'ore', 'key' => 'fer', 'qty' => 1, 'gold' => 5, 'power' => 0]), 'vendre');
        $no($this->as($bob)->postJson('/api/stalls', ['kind' => 'ore', 'key' => 'fer', 'qty' => 1, 'price' => 5]), 'vendre');
        $no($this->as($bob)->postJson('/api/auctions', ['kind' => 'ore', 'key' => 'fer', 'qty' => 1, 'price' => 5, 'hours' => 1]), 'vendre');
        $mk = DB::table('market_listings')->insertGetId(['seller_id' => $gid, 'kind' => 'weapon', 'item_key' => 'epee', 'created_at' => now(), 'updated_at' => now()]);
        $no($this->as($bob)->postJson("/api/market/{$mk}/buy"), 'acheter');
        $st = DB::table('stalls')->insertGetId(['seller_id' => $gid, 'seller_pseudo' => 'Gaspard', 'kind' => 'potion', 'key' => 'potion', 'qty' => 1, 'label' => 'Potion', 'price' => 5, 'created_at' => now(), 'updated_at' => now()]);
        $no($this->as($bob)->postJson("/api/stalls/{$st}/buy"), 'acheter');
        $au = DB::table('auctions')->insertGetId(['seller_id' => $gid, 'seller_pseudo' => 'Gaspard', 'kind' => 'potion', 'key' => 'potion', 'qty' => 1, 'label' => 'Potion', 'start_price' => 5, 'ends_at' => now()->addHour(), 'created_at' => now(), 'updated_at' => now()]);
        $no($this->as($bob)->postJson("/api/auctions/{$au}/bid", ['amount' => 50]), 'acheter');
        $no($this->as($bob)->postJson('/api/mail', ['to' => 'Gaspard', 'items' => [['kind' => 'ore', 'key' => 'fer', 'qty' => 1]]]), 'donner')
            ->assertJsonPath('message', '🔒 Un admin t’a interdit de donner cet objet : fer.');
        $this->as($bob)->postJson('/api/mail', ['to' => 'Gaspard', 'items' => [['kind' => 'ore', 'key' => 'or', 'qty' => 1]]])->assertStatus(201); // un autre objet : permis
        $no($this->as($bob)->postJson('/api/mp/arena/enter', ['stake' => ['gold' => 0, 'power' => 0, 'item' => ['kind' => 'mount', 'key' => 'loup', 'qty' => 1]]]), 'miser');
        $no($this->as($bob)->postJson('/api/mp/trade/1', ['gold' => 0, 'power' => 0, 'items' => [['kind' => 'res', 'key' => 'bois', 'qty' => 1]]]), 'echanger');
        $this->as($g)->postJson('/api/mp/hello')->assertOk();
        $this->as($g)->postJson('/api/mail', ['to' => 'Bob', 'items' => [['kind' => 'ore', 'key' => 'fer', 'qty' => 1]]])->assertStatus(201); // les autres joueurs ne sont pas touchés
    }
}
