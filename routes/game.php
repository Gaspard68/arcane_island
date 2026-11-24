<?php

use Illuminate\Support\Facades\Route;

// Le jeu Arcane Island tient dans un seul fichier HTML (resources/game/index.html).
// Cette route est chargée hors du groupe « web » (voir bootstrap/app.php) :
// le jeu n'a besoin ni de session, ni de cookies, ni de base de données,
// car les sauvegardes restent dans le navigateur de chaque joueur.
Route::get('/', function () {
    return response()->file(resource_path('game/index.html'), [
        'Content-Type' => 'text/html; charset=UTF-8',
        'Cache-Control' => 'no-cache',
    ]);
});
