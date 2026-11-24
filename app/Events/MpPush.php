<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

/**
 * Message temps réel envoyé aux joueurs par WebSocket (Laravel Reverb) :
 * chat, coups reçus, invitations, et « pokes » qui disent au jeu de se resynchroniser
 * (arène, échange, stands, amis).
 */
class MpPush implements ShouldBroadcastNow
{
    /**
     * @param  string[]  $channels  canaux privés, ex. « session.3 », « player.12 »
     */
    public function __construct(public array $channels, public string $name, public array $data = []) {}

    public function broadcastOn(): array
    {
        return array_map(fn ($c) => new PrivateChannel($c), $this->channels);
    }

    public function broadcastAs(): string
    {
        return $this->name;
    }

    public function broadcastWith(): array
    {
        return $this->data;
    }
}
