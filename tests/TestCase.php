<?php

namespace Tests;

use App\Models\User;
use App\Support\AccountTrash;
use App\Support\Wallet;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\PersonalAccessToken;

abstract class TestCase extends BaseTestCase
{
    /** Comme le jeu : chaque requête d'un joueur porte le numéro de son dernier paiement (App\Support\Wallet), sauf si le test en envoie un lui-même. */
    public function call($method, $uri, $parameters = [], $cookies = [], $files = [], $server = [], $content = null)
    {
        $auth = $this->defaultHeaders['Authorization'] ?? '';
        if (! array_key_exists(Wallet::HEADER, $this->defaultHeaders) && str_starts_with($auth, 'Bearer ')) {
            $id = PersonalAccessToken::findToken(substr($auth, 7))?->tokenable_id;
            $server['HTTP_X_LED'] = (string) (int) DB::table('game_saves')->where('user_id', $id)->value('led');
        }

        return parent::call($method, $uri, $parameters, $cookies, $files, $server, $content);
    }

    /** Donne à un joueur une partie enregistrée bien remplie (ou celle du test), pour qu'il ait de quoi vendre, donner et payer. */
    protected function rich(string $pseudo, array $save = []): void
    {
        $mounts = fn (string $type, int $n, int $from, array $more = []) => array_map(fn ($i) => ['type' => $type, 'uid' => $from + $i] + $more, range(1, $n));
        $pets = fn (int $n, int $from, array $more) => array_map(fn ($i) => ['uid' => $from + $i] + $more, range(1, $n));
        $s = $save + [
            'level' => 20, 'gold' => 1e12, 'power' => 1e9, 'slot' => 0,
            'weapons' => ['epee', 'katana'], 'wstock' => ['epee' => array_fill(1, 50, 100), 'katana' => array_fill(1, 50, 100)],
            'ores' => ['fer' => 1000, 'or' => 1000, 'mithril' => 1000], 'res' => ['bois' => 1000, 'pierre' => 1000], 'inv' => ['potion' => 1000, 'mpotion' => 1000],
            'fish' => ['truite' => 50, 'truite*' => 50, 'nippon_c' => 50], 'eggs' => array_fill(0, 20, ['u' => 'origine']),
            'boxes' => [array_merge($mounts('loup', 60, 0), $mounts('dragon', 60, 100), $mounts('loup', 1, 200, ['gold' => true, 'nuit' => true]), $mounts('loup', 1, 300, ['nuit' => true]), $mounts('loup', 5, 400))],
            'monturesNiv' => ['201' => ['niv' => 12], '301' => ['niv' => 12]] + array_fill_keys(range(401, 405), ['niv' => 7]),
            'pets' => array_merge($pets(3, 500, ['u' => 'enfer', 'gold' => true, 'lvl' => 25]), $pets(3, 600, ['u' => 'origine', 'gold' => true, 'lvl' => 43])),
        ];
        User::where('pseudo', $pseudo)->firstOrFail()->gameSave()->updateOrCreate([], ['data' => json_encode($s), 'saved_at' => 1]);
    }

    /** Liste 9 : les 7 jours de la corbeille des comptes sont passés. */
    protected function emptyTrash(): void
    {
        DB::table('users')->whereNotNull('trashed_at')->update(['trashed_at' => now()->subDays(8)]);
        AccountTrash::purge();
    }

    /** La partie enregistrée d'un joueur. */
    protected function saved(string $pseudo): array
    {
        return json_decode((string) User::where('pseudo', $pseudo)->firstOrFail()->gameSave()->value('data'), true);
    }
}
