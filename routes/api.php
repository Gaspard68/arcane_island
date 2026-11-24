<?php

use App\Http\Controllers\GameAccountController;
use App\Http\Controllers\MarketController;
use Illuminate\Support\Facades\Route;

// Comptes joueurs : créer un compte, se connecter, retrouver et enregistrer sa partie.
Route::middleware('throttle:10,1')->group(function () {
    Route::post('/register', [GameAccountController::class, 'register']);
    Route::post('/login', [GameAccountController::class, 'login']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [GameAccountController::class, 'me']);
    Route::put('/save', [GameAccountController::class, 'save'])->middleware('throttle:120,1');
    Route::post('/logout', [GameAccountController::class, 'logout']);

    // Marché de l'île du Commerce : vendre et acheter des objets entre joueurs.
    Route::middleware('throttle:90,1')->group(function () {
        Route::get('/market', [MarketController::class, 'index']);
        Route::post('/market', [MarketController::class, 'store']);
        Route::post('/market/claim', [MarketController::class, 'claim']);
        Route::post('/market/{id}/buy', [MarketController::class, 'buy'])->whereNumber('id');
        Route::post('/market/{id}/cancel', [MarketController::class, 'cancel'])->whereNumber('id');
    });
});
