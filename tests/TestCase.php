<?php

namespace Tests;

use App\Models\User;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\DB;

abstract class TestCase extends BaseTestCase
{
    /** Une partie bien remplie : de l'argent, de la force et des objets à vendre, miser ou envoyer. */
    public const RICH = [
        'gold' => 1_000_000_000, 'power' => 1_000_000_000,
        'weapons' => ['epee', 'katana'], 'wstock' => ['epee' => ['1' => 1000, '2' => 1000, '3' => 1000], 'katana' => ['1' => 1000, '2' => 1000, '3' => 1000]],
        'ores' => ['fer' => 100000, 'or' => 100000, 'mithril' => 100000], 'res' => ['bois' => 100000, 'pierre' => 100000],
        'inv' => ['potion' => 100000, 'mpotion' => 100000],
        'boxes' => [[['uid' => 1, 'type' => 'loup'], ['uid' => 2, 'type' => 'loup'], ['uid' => 3, 'type' => 'loup'], ['uid' => 4, 'type' => 'dragon'], ['uid' => 5, 'type' => 'dragon']]],
    ];

    protected function setUp(): void
    {
        parent::setUp();
        // la plupart des tests écrivent des parties « à la main » (niveau 999…) : le garde-fou des sauvegardes
        // est testé à part (SaveGuardTest), il est coupé ailleurs
        config(['services.game.guard.enabled' => false]);
    }

    /**
     * Donne à ces joueurs une partie enregistrée bien remplie ({@see RICH}) : le serveur vérifie maintenant
     * l'argent et les objets d'après la sauvegarde avant un achat, une mise, un envoi…
     */
    protected function fund(string ...$pseudos): void
    {
        foreach ($pseudos as $pseudo) {
            $u = User::where('pseudo', $pseudo)->firstOrFail();
            $cur = json_decode((string) DB::table('game_saves')->where('user_id', $u->id)->value('data'), true) ?: [];
            $data = json_encode(array_replace($cur, self::RICH, isset($cur['level']) ? ['level' => $cur['level']] : []));
            DB::table('game_saves')->updateOrInsert(['user_id' => $u->id], ['data' => $data, 'saved_at' => (int) DB::table('game_saves')->where('user_id', $u->id)->value('saved_at'), 'created_at' => now(), 'updated_at' => now()]);
        }
    }
}
