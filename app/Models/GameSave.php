<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Sauvegarde de partie d'un joueur : l'objet de jeu complet, gardé en JSON brut
 * (pour ne pas transformer les objets vides « {} » en listes « [] »).
 */
#[Fillable(['data', 'saved_at'])]
class GameSave extends Model
{
    protected function casts(): array
    {
        return [
            'saved_at' => 'integer',
            'led' => 'integer', // numéro du dernier paiement (App\Support\Wallet)
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
