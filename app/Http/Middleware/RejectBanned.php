<?php

namespace App\Http\Middleware;

use App\Http\Controllers\GameAccountController;
use App\Http\Controllers\HelpdeskController;
use App\Support\ServerSettings;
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

        // 2.255 : un roi en mode « regarder seulement » ne peut rien changer sur le compte (seulement lire et se déconnecter)
        if ($user && ! $request->isMethod('GET') && ! $request->is('api/logout') && $user->viewOnly()) {
            return response()->json(['message' => 'Mode « regarder seulement » : rien n’est changé sur ce compte.', 'view_only' => true], 403);
        }

        // maintenance : seuls les admins jouent ; la partie en cours peut encore être enregistrée
        if ($user && ! $request->is('api/save', 'api/save/*', 'api/logout') && ($message = ServerSettings::shut($user))) {
            return response()->json(['message' => $message, 'maintenance' => true], 503);
        }

        // 2.203 : on garde la date de sa dernière venue sur son compte (au plus une fois par minute ; pas quand un admin joue à sa place)
        if ($user && ! $user->playedByAdmin() && (! $user->last_seen_at || $user->last_seen_at->lessThan(now()->subMinute()))) {
            DB::table('users')->where('id', $user->id)->update(['last_seen_at' => now()]);
            if (! $user->last_seen_at || $user->last_seen_at->lessThan(now()->subMinutes(10))) {
                HelpdeskController::arrived($user);
            }
        }

        return $next($request);
    }
}
