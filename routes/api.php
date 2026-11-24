<?php

use App\Http\Controllers\GameAccountController;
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
});
