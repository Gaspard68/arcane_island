<?php

namespace Tests\Feature;

use App\Http\Controllers\AdminCreationController;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Créer de zéro depuis le tableau de bord : univers, armes, monstres, personnages, minerais. */
class AdminCreationTest extends TestCase
{
    use RefreshDatabase;

    /** @var array<string, string> */
    private array $tokens = [];

    private const ARME = ['type' => 'melee', 'model' => 'epee', 'color' => 0xFF0000, 'color2' => null, 'scale' => 1.2, 'dmg' => 50, 'range' => 3, 'cd' => 0.4, 'effect' => 'burn', 'glow' => true, 'price' => 900, 'special' => 'shock', 'spname' => 'Boum'];

    private const MONSTRE = ['shape' => 'dragon', 'skin' => 'scales', 'color' => 1, 'color2' => 2, 'size' => 2, 'hp' => 300, 'dmg' => 20, 'speed' => 3, 'parts' => ['couronne', 'aura'], 'gold' => 10, 'item' => ['kind' => 'weapon', 'key' => 'crea_a1', 'qty' => 1, 'pct' => 5]];

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['Alice', 'Chef'] as $n) {
            $this->tokens[$n] = $this->postJson('/api/register', ['pseudo' => $n, 'password' => 'secret1'])->json('token');
        }
        DB::table('users')->where('pseudo', 'Chef')->update(['is_admin' => true]);
    }

    private function as(string $n): static
    {
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->withToken($this->tokens[$n]);
    }

    private function cree(string $kind, array $data, string $name = 'Truc'): int
    {
        return $this->as('Chef')->postJson('/api/admin/atelier', ['kind' => $kind, 'name' => $name, 'data' => $data])->assertOk()->json('id');
    }

    private function noms(string $qui): array
    {
        return array_column($this->as($qui)->getJson('/api/atelier')->assertOk()->json('list'), 'name');
    }

    public static function creations(): array
    {
        return [
            'univers' => ['univers', ['icon' => '🍯', 'color' => 5, 'text' => 'Tout en miel', 'style' => 'olympe']],
            'arme' => ['arme', self::ARME],
            'vraie arme du jeu' => ['arme', ['like' => 'trident_marees'] + self::ARME],
            'monstre' => ['monstre', self::MONSTRE],
            'vrai monstre du jeu' => ['monstre', ['shape' => 'twister', 'like' => 'kitsune'] + self::MONSTRE],
            'pnj' => ['pnj', ['size' => 1, 'look' => ['skin' => 1], 'lines' => ['Salut'], 'when' => 'parler', 'fns' => [['k' => 'vendre', 'v' => 'weapon.crea_a1:500'], ['k' => 'quete', 'v' => 'crea_m2:10:weapon.crea_a1:1']]]],
            'minerai' => ['minerai', ['color' => 7, 'price' => 30]],
        ];
    }

    #[DataProvider('creations')]
    public function test_un_admin_cree_et_les_joueurs_ne_voient_rien_avant(string $kind, array $data): void
    {
        $body = ['kind' => $kind, 'name' => ' Miel ', 'data' => $data];
        $this->as('Alice')->postJson('/api/admin/atelier', $body)->assertForbidden();
        $r = $this->as('Chef')->postJson('/api/admin/atelier', $body)->assertOk()->assertJsonPath('list.0.kind', $kind)->assertJsonPath('list.0.name', 'Miel')->assertJsonPath('list.0.public', false)->assertJsonPath('list.0.by', 'Chef');
        $this->assertSame(Arr::sortRecursive($data), Arr::sortRecursive($r->json('list.0.data'))); // MySQL range les clés du JSON dans un autre ordre
        $this->assertSame([], $this->noms('Alice'));
        $this->assertSame(['Miel'], $this->noms('Chef'));
    }

    public static function mauvaises(): array
    {
        return [
            'sorte inconnue' => ['fusee', []],
            'arme trop forte' => ['arme', ['dmg' => 100001] + self::ARME],
            'arme sans vitesse' => ['arme', ['cd' => 0] + self::ARME],
            'effet inconnu' => ['arme', ['effect' => 'x'] + self::ARME],
            'réglage inconnu' => ['arme', ['triche' => 1] + self::ARME],
            'forme inconnue' => ['monstre', ['shape' => 'x'] + self::MONSTRE],
            'deux fois la même partie' => ['monstre', ['parts' => ['aura', 'aura']] + self::MONSTRE],
            'modèle au nom dangereux' => ['monstre', ['like' => '<b>'] + self::MONSTRE],
            'style au nom dangereux' => ['univers', ['icon' => '🍯', 'color' => 1, 'style' => '../x']],
            'icône dangereuse' => ['univers', ['icon' => '<b>', 'color' => 1]],
            'minerai gratuit' => ['minerai', ['color' => 1, 'price' => 0]],
        ];
    }

    #[DataProvider('mauvaises')]
    public function test_un_mauvais_reglage_est_refuse(string $kind, array $data): void
    {
        $this->as('Chef')->postJson('/api/admin/atelier', ['kind' => $kind, 'name' => 'Miel', 'data' => $data])->assertStatus(422);
        $this->assertSame(0, DB::table('admin_creations')->count());
    }

    public function test_un_nom_dangereux_est_refuse(): void
    {
        $this->as('Chef')->postJson('/api/admin/atelier', ['kind' => 'arme', 'name' => '<img>', 'data' => self::ARME])->assertJsonValidationErrors('name');
    }

    public function test_changer_une_creation_previent_tous_les_jeux(): void
    {
        $id = $this->cree('arme', self::ARME);
        $sig = $this->as('Alice')->getJson('/api/serveur')->json('creations');
        $this->as('Alice')->postJson("/api/admin/atelier/$id", ['kind' => 'arme', 'name' => 'Volée', 'data' => self::ARME])->assertForbidden();
        $this->as('Chef')->postJson("/api/admin/atelier/$id", ['kind' => 'minerai', 'name' => 'Lame', 'data' => ['color' => 1, 'price' => 1]])->assertStatus(422);
        $this->as('Chef')->postJson("/api/admin/atelier/$id", ['kind' => 'arme', 'name' => 'Lame', 'data' => ['dmg' => 70] + self::ARME])->assertOk()->assertJsonCount(1, 'list')->assertJsonPath('list.0.name', 'Lame')->assertJsonPath('list.0.data.dmg', 70);
        $this->assertNotSame($sig, $this->as('Alice')->getJson('/api/serveur')->json('creations'));
    }

    public function test_montrer_un_univers_montre_tout_ce_qu_il_contient(): void
    {
        $u = $this->cree('univers', ['icon' => '🍯', 'color' => 5], 'Miel');
        $this->cree('arme', self::ARME + ['univ' => $u], 'Dard');
        $this->cree('arme', self::ARME, 'Ailleurs');
        $isle = ['name' => 'Ruche', 'universe' => 'Miel', 'data' => ['kind' => 'normal', 'ground' => 1, 'sand' => 2, 'sea' => 3, 'sky' => 4, 'size' => 40, 'lmin' => 5, 'lmax' => 9, 'univ' => $u, 'like' => 'canyon', 'vie' => true, 'mer' => ['x' => 1500, 'z' => -300]]];
        $this->as('Chef')->postJson('/api/admin/iles', array_replace_recursive($isle, ['data' => ['mer' => ['x' => 9000]]]))->assertStatus(422);
        $this->as('Chef')->postJson('/api/admin/iles', $isle)->assertOk();
        $this->as('Alice')->postJson("/api/admin/atelier/$u/publier", ['public' => true])->assertForbidden();

        $this->as('Chef')->postJson("/api/admin/atelier/$u/publier", ['public' => true])->assertOk();
        $this->assertSame(['Miel', 'Dard'], $this->noms('Alice'));
        $this->as('Alice')->getJson('/api/iles')->assertJsonPath('list.0.name', 'Ruche')->assertJsonPath('list.0.data.mer', ['x' => 1500, 'z' => -300])->assertJsonPath('list.0.data.like', 'canyon')->assertJsonPath('list.0.data.vie', true);

        $this->as('Chef')->postJson("/api/admin/atelier/$u/publier", ['public' => false])->assertOk();
        $this->assertSame(['Dard'], $this->noms('Alice')); // des joueurs en ont peut-être une dans leur sac
        $this->as('Alice')->getJson('/api/iles')->assertJsonCount(0, 'list');
    }

    public function test_effacer_une_arme_deja_montree_la_laisse_aux_joueurs(): void
    {
        $id = $this->cree('arme', self::ARME, 'Dard');
        $this->as('Chef')->postJson("/api/admin/atelier/$id/publier", ['public' => true])->assertOk();
        $this->as('Alice')->postJson("/api/admin/atelier/$id/effacer")->assertForbidden();
        $this->as('Chef')->postJson("/api/admin/atelier/$id/effacer")->assertOk()->assertJsonPath('list.0.gone', true)->assertJsonPath('list.0.public', false);
        $this->assertSame(['Dard'], $this->noms('Alice'));
        foreach (['', '/publier', '/effacer'] as $u) {
            $this->as('Chef')->postJson("/api/admin/atelier/$id$u", ['kind' => 'arme', 'name' => 'x', 'data' => self::ARME, 'public' => true])->assertNotFound();
        }
    }

    public function test_effacer_un_monstre_deja_montre_le_laisse_a_ceux_qui_l_ont_en_monture(): void
    {
        $id = $this->cree('monstre', self::MONSTRE, 'Rouquin');
        $this->as('Chef')->postJson("/api/admin/atelier/$id/publier", ['public' => true])->assertOk();
        $this->as('Chef')->postJson("/api/admin/atelier/$id/effacer")->assertOk()->assertJsonPath('list.0.gone', true);
        $this->assertSame(['Rouquin'], $this->noms('Alice'));
    }

    public function test_effacer_enleve_aussi_ce_qui_est_pose_sur_les_iles(): void
    {
        $m = $this->cree('monstre', self::MONSTRE);
        $o = $this->cree('minerai', ['color' => 7, 'price' => 30]);
        foreach ([['kind' => 'monstre', 'data' => ['base' => "crea_m$m"]], ['kind' => 'spawner', 'data' => ['base' => "crea_m$m", 'count' => 3]], ['kind' => 'spawner', 'data' => ['base' => 'loup', 'count' => 3]], ['kind' => 'minerai', 'data' => ['ore' => "crea_o$o"]]] as $t) {
            $this->as('Chef')->postJson('/api/admin/choses', ['world' => 'plaines', 'x' => 1, 'z' => 1] + $t)->assertCreated();
        }
        $this->as('Chef')->postJson("/api/admin/atelier/$m/effacer")->assertOk();
        $this->as('Chef')->postJson("/api/admin/atelier/$o/effacer")->assertOk()->assertJsonCount(0, 'list');
        $this->as('Alice')->getJson('/api/monde/plaines/choses')->assertJsonCount(1, 'things')->assertJsonPath('things.0.data.base', 'loup');
    }

    public function test_pas_plus_que_la_limite_de_chaque_sorte(): void
    {
        DB::table('admin_creations')->insert(array_fill(0, AdminCreationController::MAX, ['kind' => 'arme', 'name' => 'x', 'data' => '{}', 'by_pseudo' => 'Chef']));
        $this->as('Chef')->postJson('/api/admin/atelier', ['kind' => 'arme', 'name' => 'De trop', 'data' => self::ARME])->assertStatus(422);
        $this->cree('minerai', ['color' => 7, 'price' => 30]);
    }
}
