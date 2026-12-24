<?php

namespace App\Http\Controllers;

use App\Support\AccountSearch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** L'assistant des admins, sous le tableau des comptes : trouver les comptes à problème en écrivant ce qu'on cherche. */
class AdminAssistantController extends Controller
{
    public function ask(Request $request): JsonResponse
    {
        abort_unless($request->user()->isAdmin(), 403, 'Commande réservée aux admins du jeu.');
        $data = $request->validate(['q' => ['required', 'string', 'max:200'], 'before' => ['nullable', 'string', 'max:300']]);
        $q = trim($data['q']);
        // « et ceux qui sont bannis ? » : la question continue celle d'avant
        if (($data['before'] ?? '') !== '' && preg_match('/^(?:et|parmi|seulement|mais|dont|aussi|sans|sauf|and|only|but|among|without)\b/iu', $q)) {
            $q = mb_substr($data['before'].' '.$q, 0, 300);
        }

        return response()->json(['query' => $q] + AccountSearch::run($q));
    }
}
