<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Les messages du serveur sont dans la langue du jeu : en français, ou en anglais si le joueur l'a choisi. */
class GameLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        app()->setLocale($request->header('X-Lang') === 'en' ? 'en' : 'fr');

        return $next($request);
    }
}
