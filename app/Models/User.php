<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Http\Controllers\LeaderboardController;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\HasApiTokens;

#[Fillable(['pseudo', 'name', 'email', 'password'])]
#[Hidden(['password', 'remember_token', 'code1', 'code2'])]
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
            'is_mod' => 'boolean', // aide-admin
            'banned_until' => 'datetime',
            'board_hide' => 'array',
            'blocked' => 'array',
            'blocked_items' => 'array', // 2.197 : objets interdits par action
            'last_seen_at' => 'datetime', // 2.203 : dernière venue (« Vu »)
            'trashed_at' => 'datetime', // liste 9 : dans la corbeille des comptes
            'frozen_until' => 'datetime', // 2.214 : gelé sur place par un admin
        ];
    }

    /** Panneaux de classement où ce compte n'apparaît pas : tous s'il est caché jusqu'à sa réinitialisation (board_hidden_at), sinon ceux choisis par un admin. */
    public function hiddenBoards(): array
    {
        return $this->board_hidden_at ? LeaderboardController::BOARDS : array_values(array_intersect(LeaderboardController::BOARDS, $this->board_hide ?? []));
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

    /** Admin du jeu : choisi avec /admin_Pseudo, ou listé dans ADMIN_PSEUDOS (config Forge), ou roi. */
    public function isAdmin(): bool
    {
        if ($this->is_admin || $this->is_king) {
            return true;
        }

        // pseudo exact (majuscules comprises) : un compte « gaspard » n'est pas admin à la place de « Gaspard »
        return in_array($this->pseudo, config('services.game.admins', []), true);
    }

    /** Peut avertir, effacer des messages du tchat et répondre aux questions : aide-admin, ou admin. */
    public function isMod(): bool
    {
        return $this->is_mod || $this->isAdmin();
    }

    /** Ce compte est ouvert par un roi à la place du joueur (/login) : il peut jouer, mais pas prendre le compte. */
    public function playedByAdmin(): bool
    {
        return str_starts_with((string) ($this->currentAccessToken()->name ?? ''), 'admin:');
    }

    /** 2.255 : un roi regarde ce compte sans rien pouvoir changer (jeton « admin: » avec le seul droit « voir »). */
    public function viewOnly(): bool
    {
        return $this->playedByAdmin() && ($this->currentAccessToken()->abilities ?? null) === ['voir'];
    }

    /** Ferme les comptes de joueurs que ce roi avait ouverts : quand il perd ses pouvoirs, change de pseudo ou s'en va. */
    public function dropAdminTokens(): void
    {
        DB::table('personal_access_tokens')->where('name', 'admin:'.$this->pseudo)->delete();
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
