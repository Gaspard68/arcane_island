<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Sauvegarde de partie d'un joueur (l'objet de jeu complet, en JSON).
 */
#[Fillable(['data', 'saved_at'])]
class GameSave extends Model
{
    protected function casts(): array
    {
        return [
            'data' => 'array',
            'saved_at' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
