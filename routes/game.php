<?php

use App\Support\GamePage;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Le jeu Arcane Island tient dans un seul fichier HTML (resources/game/index.html).
// Cette route est chargée hors du groupe « web » (voir bootstrap/app.php) :
// le jeu n'a besoin ni de session, ni de cookies, ni de base de données,
// car les sauvegardes restent dans le navigateur de chaque joueur.
Route::get('/', function () {
    return response()->file(GamePage::path(), [
        'Content-Type' => 'text/html; charset=UTF-8',
        'Cache-Control' => 'no-cache',
        // le jeu ne peut être mis dans un cadre que par lui-même (écran partagé /duo), pas par un autre site
        'X-Frame-Options' => 'SAMEORIGIN',
        'Content-Security-Policy' => "frame-ancestors 'self'",
        'X-Content-Type-Options' => 'nosniff',
        'Referrer-Policy' => 'strict-origin-when-cross-origin',
    ]);
});

// Les gros scripts du jeu, rangés à part : leur nom change quand leur contenu change, le navigateur peut donc les garder un an
Route::get('/jeu/{hash}.js', function (Request $request, string $hash) {
    $gz = GamePage::file($hash) ?? abort(404);
    $zip = str_contains((string) $request->header('Accept-Encoding'), 'gzip');

    return response($zip ? $gz : gzdecode($gz), 200, [
        'Content-Type' => 'application/javascript; charset=UTF-8',
        'Cache-Control' => 'public, max-age=31536000, immutable',
        'Vary' => 'Accept-Encoding',
        'X-Content-Type-Options' => 'nosniff',
    ] + ($zip ? ['Content-Encoding' => 'gzip'] : []));
})->where('hash', '[0-9a-f]{20}');

// Écran partagé : deux moitiés de jeu côte à côte (deux joueurs, deux comptes, un seul écran)
Route::get('/duo', function () {
    return response()->file(resource_path('game/duo.html'), [
        'Content-Type' => 'text/html; charset=UTF-8',
        'Cache-Control' => 'no-cache',
        // le jeu ne peut être mis dans un cadre que par lui-même (écran partagé /duo), pas par un autre site
        'X-Frame-Options' => 'SAMEORIGIN',
        'Content-Security-Policy' => "frame-ancestors 'self'",
        'X-Content-Type-Options' => 'nosniff',
        'Referrer-Policy' => 'strict-origin-when-cross-origin',
    ]);
});

// Version du jeu (empreinte du fichier + nom comme « 1.50 ») : le jeu l'interroge régulièrement
// pour proposer la nouvelle version aux joueurs connectés.
Route::get('/version', function () {
    $file = resource_path('game/index.html');
    // nom de version lisible (1.0, 1.1…), écrit dans le jeu : const GAME_VERSION = '…'
    preg_match("/const GAME_VERSION = '([0-9.]+)'/", file_get_contents($file), $m);

    return response()->json(['version' => md5_file($file), 'name' => $m[1] ?? null])
        ->header('Cache-Control', 'no-store');
});
