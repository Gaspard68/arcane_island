<?php

namespace App\Support;

use App\Http\Controllers\AdminPlusController;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Corbeille des comptes : un compte supprimé attend 7 jours avant de disparaître vraiment.
 * Pendant ce temps, personne ne peut y entrer. Un joueur qui a supprimé son compte lui-même peut changer d'avis ; un roi peut remettre n'importe quel compte.
 */
class AccountTrash
{
    public const DAYS = 7;

    /** $by : le roi qui supprime ; null quand le joueur supprime son propre compte. */
    public static function put(User $u, ?User $by = null): void
    {
        $u->forceFill(['trashed_at' => now(), 'trashed_by' => $by?->pseudo])->save();
        $u->tokens()->delete();
        DB::table('mp_presence')->where('user_id', $u->id)->delete();
        self::boards();
    }

    public static function back(User $u): void
    {
        $u->forceFill(['trashed_at' => null, 'trashed_by' => null])->save();
        DB::table('deleted_accounts')->where('pseudo_lower', mb_strtolower($u->pseudo))->delete();
        self::boards();
    }

    /** Le compte disparaît pour de bon à cette date. */
    public static function ends(User $u): Carbon
    {
        return $u->trashed_at->copy()->addDays(self::DAYS);
    }

    /** Pourquoi on ne peut pas entrer dans ce compte (null : il n'est pas dans la corbeille). $self : c'est bien son joueur (bon mot de passe). */
    public static function refuse(User $u, bool $self): ?array
    {
        if (! $u->trashed_at) {
            return null;
        }
        if ($u->trashed_by !== null || ! $self) {
            return $u->trashed_by === null ? null : ['message' => (string) AdminPlusController::deletedMessage($u->pseudo), 'deleted' => true];
        }

        return ['message' => 'Tu as supprimé ce compte. Tu peux encore changer d’avis jusqu’au '.self::ends($u)->timezone('Europe/Paris')->format('d/m/Y à H:i').'.', 'trash' => true];
    }

    /** Chaque heure (planificateur) : les comptes supprimés depuis 7 jours disparaissent vraiment. */
    public static function purge(): void
    {
        User::whereNotNull('trashed_at')->where('trashed_at', '<=', now()->subDays(self::DAYS))->orderBy('id')->limit(50)->get()->each(fn (User $u) => AccountClosing::close($u));
    }

    /** Il quitte (ou retrouve) tout de suite les classements et les statues. */
    private static function boards(): void
    {
        Cache::forget('leaderboard.v1');
        Cache::forget('legends.v1');
    }
}
