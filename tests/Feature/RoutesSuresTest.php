<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

/** Toutes les routes du jeu, une par une : les droits des admins, et des données bizarres qui ne doivent jamais faire planter le serveur. */
class RoutesSuresTest extends TestCase
{
    use RefreshDatabase;

    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutMiddleware(ThrottleRequests::class);
        foreach (['Gaspard', 'Bob'] as $p) {
            $t[$p] = $this->postJson('/api/register', ['pseudo' => $p, 'password' => 'secret1'])->json('token');
            $this->app['auth']->forgetGuards();
        }
        $this->token = $t['Bob'];
        $this->admin = $t['Gaspard'];
    }

    private string $admin;

    /** [méthode, adresse] de chaque route de l'API. */
    private function routes(callable $keep): array
    {
        $out = [];
        foreach (Route::getRoutes() as $r) {
            if (str_starts_with($r->uri(), 'api/') && $keep($r)) {
                $out[] = [$r->methods()[0], '/'.preg_replace(['/\{pseudo\}/', '/\{world\}/', '/\{batch\}/', '/\{game\}/', '/\{[a-z_]+\?\}/', '/\{[a-z_]+\}/'], ['Gaspard', 'ile_depart', str_repeat('a', 16), 'ricochet', '1', '1'], $r->uri())];
            }
        }

        return $out;
    }

    public function test_les_routes_des_admins_refusent_un_joueur(): void
    {
        $open = [];
        foreach ($this->routes(fn ($r) => str_contains($r->uri(), 'admin') && ! str_contains($r->uri(), 'abdicate')) as [$m, $url]) {
            $this->app['auth']->forgetGuards();
            $code = $this->flushHeaders()->json($m, $url)->status();
            $this->app['auth']->forgetGuards();
            $as = $this->flushHeaders()->withToken($this->token)->json($m, $url, self::GOOD)->status();
            if ($code !== 401 || ! in_array($as, [403, 404, 405], true)) {
                $open[] = "$m $url : $code, $as";
            }
        }
        $this->assertSame([], $open);
    }

    /** De bonnes données pour passer les vérifications de forme et arriver jusqu'aux droits. */
    private const GOOD = ['q' => 'les bannis', 'on' => true, 'ok' => true, 'text' => 'bonjour', 'reason' => 'essai', 'gold' => 5, 'seconds' => 60, 'minutes' => 5, 'pseudo' => 'Zoe', 'message' => 'bonjour', 'world' => 'ile_depart'];

    public function test_des_donnees_bizarres_ne_font_jamais_planter(): void
    {
        $names = ['q', 'text', 'pseudo', 'to', 'gold', 'items', 'kind', 'key', 'qty', 'world', 'x', 'z', 'data', 'id', 'ids', 'name', 'message', 'state', 'code', 'n', 'score', 'level', 'style', 'reason', 'stake', 'list', 'day', 'days', 'price', 'on', 'seconds', 'password', 'email', 'title', 'choice', 'answer', 'move', 'type', 'trial', 'monster'];
        $evil = [
            array_fill_keys($names, null), array_fill_keys($names, []), array_fill_keys($names, [[['a' => ['b' => 1]]]]), array_fill_keys($names, '1e999'), array_fill_keys($names, -1),
            array_fill_keys($names, PHP_INT_MAX), array_fill_keys($names, "\u{0}\u{202E}💥'\"<img src=x onerror=alert(1)>"), array_fill_keys($names, str_repeat('é', 400)), array_fill_keys($names, true), array_fill_keys($names, 0.5), array_fill_keys($names, 'a'),
        ];
        $bad = [];
        foreach (['Bob' => $this->token, 'Gaspard' => $this->admin] as $who => $token) {
            foreach ($this->routes(fn ($r) => ! preg_match('/abdicate|logout|account/', $r->uri()) && str_contains($r->uri(), 'admin') === ($who === 'Gaspard')) as [$m, $url]) {
                foreach ($evil as $i => $body) {
                    $this->app['auth']->forgetGuards();
                    User::query()->update(['banned_until' => null]);
                    $r = $this->flushHeaders()->withToken($token)->json($m, $url, $body);
                    if ($r->status() >= 500) {
                        $bad["$m $url"] = "$who #$i : ".mb_substr((string) ($r->exception?->getMessage() ?? $r->status()), 0, 160);
                    }
                }
            }
            $this->app['auth']->forgetGuards();
            $this->withToken($token)->getJson('/api/guild')->assertOk(); // toujours connecté : les essais ont bien servi
        }
        $this->assertSame([], $bad);
    }
}
