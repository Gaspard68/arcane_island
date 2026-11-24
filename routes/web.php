<?php

use Illuminate\Support\Facades\Route;

// Le jeu Arcane Island tient dans un seul fichier HTML (resources/game/index.html).
Route::get('/', function () {
    return response()->file(resource_path('game/index.html'), [
        'Content-Type' => 'text/html; charset=UTF-8',
        'Cache-Control' => 'no-cache',
    ]);
});
