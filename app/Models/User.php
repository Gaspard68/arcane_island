<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable(['pseudo', 'name', 'email', 'password'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_admin' => 'boolean',
            'is_king' => 'boolean',
            'banned_until' => 'datetime',
        ];
    }

    /** Gaspard lui-même (le propriétaire du jeu) : lui seul nomme ou retire les rois. */
    public function isRoot(): bool
    {
        return $this->pseudo === config('services.game.owner');
    }

    /** A tous les pouvoirs de Gaspard : Gaspard, ou un « roi » nommé par lui avec /king. */
    public function isOwner(): bool
    {
        return $this->isRoot() || (bool) $this->is_king;
    }

    /** Admin du jeu : choisi avec /admin_user, ou listé dans ADMIN_PSEUDOS (config Forge), ou roi. */
    public function isAdmin(): bool
    {
        if ($this->is_admin || $this->is_king) {
            return true;
        }

        // pseudo exact (majuscules comprises) : un compte « gaspard » n'est pas admin à la place de « Gaspard »
        return in_array($this->pseudo, config('services.game.admins', []), true);
    }

    /** Banni en ce moment ? */
    public function isBanned(): bool
    {
        return $this->banned_until !== null && $this->banned_until->isFuture();
    }

    /**
     * Sauvegarde de partie du joueur.
     */
    public function gameSave(): HasOne
    {
        return $this->hasOne(GameSave::class);
    }
}
