<?php

use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

/*
| Canaux WebSocket du multijoueur (Laravel Reverb). Le jeu s'authentifie avec son jeton de compte.
| - session.{id}       : chat et nouvelles de la session (arène, stands)
| - player.{id}        : messages pour un seul joueur (coups, invitations, échanges, amis)
| - mp.{session}.{monde} (présence) : les joueurs d'un même monde s'envoient leur position
|   directement (événements « client-state »), sans passer par PHP ni la base de données.
*/

Broadcast::channel('session.{sessionId}', fn (User $user, int $sessionId) => (int) $user->mp_session_id === $sessionId);

Broadcast::channel('player.{id}', fn (User $user, int $id) => (int) $user->id === $id);

Broadcast::channel('mp.{sessionId}.{world}', function (User $user, int $sessionId, string $world) {
    if ((int) $user->mp_session_id !== $sessionId || ! preg_match('/^[a-z0-9_]{1,40}(@\d+)?$/', $world)) {
        return false;
    }

    // « a » : admin. Le jeu des autres joueurs n'accepte l'invisibilité que d'un admin
    return ['id' => (int) $user->id, 'pseudo' => $user->pseudo] + ($user->isAdmin() ? ['a' => 1] : []);
});
