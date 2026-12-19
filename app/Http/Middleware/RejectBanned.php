<?php

namespace App\Http\Middleware;

use App\Http\Controllers\GameAccountController;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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

        // 2.203 : on garde la date de sa dernière venue sur son compte (au plus une fois par minute ; pas quand un admin joue à sa place)
        $token = $user?->currentAccessToken();
        $asAdmin = $token && isset($token->name) && str_starts_with((string) $token->name, 'admin:');
        if ($user && ! $asAdmin && (! $user->last_seen_at || $user->last_seen_at->lessThan(now()->subMinute()))) {
            DB::table('users')->where('id', $user->id)->update(['last_seen_at' => now()]);
        }

        return $next($request);
    }
}
