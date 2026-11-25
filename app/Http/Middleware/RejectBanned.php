<?php

namespace App\Http\Middleware;

use App\Http\Controllers\GameAccountController;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Un joueur banni est refusé sur toutes les routes de son compte (sauvegarde, multijoueur, marché…),
 * même si une de ses connexions était encore ouverte au moment du ban.
 */
class RejectBanned
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if ($user && $user->isBanned()) {
            $user->tokens()->delete();

            return response()->json(['message' => GameAccountController::banMessage($user), 'banned' => true], 403);
        }

        return $next($request);
    }
}
