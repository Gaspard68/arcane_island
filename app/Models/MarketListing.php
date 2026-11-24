<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Un objet mis en vente sur le marché de l'île du Commerce.
 */
#[Fillable(['kind', 'item_key', 'level', 'qty', 'price_gold', 'price_power', 'status', 'buyer_id', 'sold_at', 'claimed', 'returned'])]
class MarketListing extends Model
{
    protected function casts(): array
    {
        return [
            'level' => 'integer',
            'qty' => 'integer',
            'price_gold' => 'integer',
            'price_power' => 'integer',
            'claimed' => 'boolean',
            'returned' => 'boolean',
            'sold_at' => 'datetime',
        ];
    }

    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'buyer_id');
    }

    /** Forme envoyée au jeu. */
    public function toGame(): array
    {
        return [
            'id' => $this->id,
            'kind' => $this->kind,
            'key' => $this->item_key,
            'level' => $this->level,
            'qty' => $this->qty,
            'gold' => $this->price_gold,
            'power' => $this->price_power,
            'status' => $this->status,
            'seller' => $this->seller?->pseudo,
            'buyer' => $this->buyer?->pseudo,
            'claimed' => $this->claimed,
            'created_at' => $this->created_at?->getTimestampMs(),
        ];
    }
}
