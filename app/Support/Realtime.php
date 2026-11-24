<?php

namespace App\Support;

use App\Events\MpPush;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Envoi temps réel « au mieux », après la réponse au joueur : si le serveur WebSocket (Reverb)
 * ne répond pas, la requête du joueur réussit quand même, tout de suite, et le jeu récupère
 * l'information à sa prochaine synchronisation HTTP.
 */
class Realtime
{
    public static function push(array|string $channels, string $name, array $data = []): void
    {
        if (! in_array(config('broadcasting.default'), ['reverb', 'pusher'], true)) {
            return;
        }
        $send = function () use ($channels, $name, $data) {
            try {
                broadcast(new MpPush((array) $channels, $name, $data));
            } catch (Throwable $e) {
                Log::debug('Temps réel indisponible : '.$e->getMessage());
            }
        };
        // envoyé APRÈS la réponse au joueur : sa demande (ami, chat, échange…) répond tout de suite,
        // même si le serveur WebSocket est lent ou injoignable
        if (app()->runningInConsole() && ! app()->runningUnitTests()) {
            $send();
        } else {
            app()->terminating($send);
        }
    }

    public static function session(int $sessionId, string $name, array $data = []): void
    {
        self::push('session.'.$sessionId, $name, $data);
    }

    public static function player(int|array $userIds, string $name, array $data = []): void
    {
        self::push(array_map(fn ($id) => 'player.'.(int) $id, (array) $userIds), $name, $data);
    }

    /** Dit au jeu de se resynchroniser tout de suite (arène, échange, stands, amis). */
    public static function poke(int|array $userIds, string $what): void
    {
        self::player($userIds, 'poke', ['what' => $what]);
    }

    public static function pokeSession(int $sessionId, string $what): void
    {
        self::session($sessionId, 'poke', ['what' => $what]);
    }
}
