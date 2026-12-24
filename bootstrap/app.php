<?php

use App\Http\Middleware\GameLocale;
use App\Http\Middleware\RejectBanned;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        // le jeu est servi sans le groupe « web » : pas de session ni de base de données
        then: function () {
            Route::group([], base_path('routes/game.php'));
        },
    )
    // WebSocket (Reverb) : le jeu s'authentifie sur /api/broadcasting/auth avec son jeton de compte
    ->withBroadcasting(__DIR__.'/../routes/channels.php', ['prefix' => 'api', 'middleware' => ['api', 'auth:sanctum', 'not.banned']])
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->api(prepend: [GameLocale::class]);
        // joueur banni : refusé partout, même avec une connexion encore ouverte
        $middleware->alias(['not.banned' => RejectBanned::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
