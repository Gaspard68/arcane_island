<?php

namespace App\Support;

use App\Models\GameSave;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * La partie vient du jeu du joueur : il peut y écrire l'argent, la force ou le niveau qu'il veut.
 * À chaque sauvegarde, le serveur compare avec la précédente. Un gain impossible en si peu de temps est noté, et le joueur
 * arrive dans la liste des joueurs à surveiller des admins. Rien n'est bloqué ni corrigé : un vrai joueur ne perd jamais rien.
 */
class SaveGuard
{
    /** Au-dessus : jamais vu en jouant, même en vendant tout son sac. [fixe, par niveau du joueur, par minute] */
    private const ROOM = ['gold' => [1_000_000, 50_000, 20_000], 'power' => [200_000, 10_000, 5_000], 'level' => [12, 0, 2]];

    /** Une première partie envoyée au serveur (invité qui crée son compte). */
    private const FIRST = ['gold' => 100_000_000, 'power' => 50_000_000, 'level' => 150];

    private const MAX_MINUTES = 600;

    private const QUIET_MINUTES = 30; // pas deux notes du même genre en moins de temps

    private const KEEP_DAYS = 60;

    /** @param array<string, mixed> $new */
    public static function look(User $u, ?GameSave $old, array $new): void
    {
        if ($u->isAdmin() || $u->playedByAdmin()) {
            return; // les admins ont des commandes de test
        }
        $before = $old ? json_decode((string) $old->data, true) : null;
        $minutes = $old ? (int) min(self::MAX_MINUTES, $old->updated_at->diffInMinutes(now(), true)) : 0;
        $level = max(1.0, SaveRead::num($before['level'] ?? 1));
        foreach (self::ROOM as $f => [$fixed, $perLevel, $perMinute]) {
            $a = SaveRead::num($before[$f] ?? 0);
            $b = SaveRead::num($new[$f] ?? 0);
            // une partie qui a beaucoup d'argent en gagne aussi plus vite : elle peut doubler
            $room = is_array($before) ? $fixed + $perLevel * $level + $perMinute * $minutes + ($f === 'level' ? 0 : $a) : self::FIRST[$f];
            if ($b - $a <= $room || $b - $a - self::given($u, $f) <= $room || self::noted($u, $f)) {
                continue;
            }
            DB::table('save_flags')->where('created_at', '<', now()->subDays(self::KEEP_DAYS))->delete();
            DB::table('save_flags')->insert(['user_id' => $u->id, 'field' => $f, 'before' => $a, 'sent' => $b, 'minutes' => $minutes, 'created_at' => now()]);
        }
    }

    private static function noted(User $u, string $field): bool
    {
        return DB::table('save_flags')->where('user_id', $u->id)->where('field', $field)->where('created_at', '>', now()->subMinutes(self::QUIET_MINUTES))->exists();
    }

    /** Ce que le serveur sait lui avoir donné ces 2 derniers jours (cadeaux des admins et codes, courrier, ventes, échanges, prêts). */
    private static function given(User $u, string $field): float
    {
        $since = now()->subDays(2);
        $gifts = DB::table('admin_gifts')->where('user_id', $u->id)->where('take', false)->where('claimed_at', '>', $since);
        if ($field === 'level') {
            return (float) $gifts->pluck('items')->flatMap(fn ($i) => Exchanges::json($i))->where('kind', 'level')->sum('qty');
        }
        $sum = (float) $gifts->sum($field);
        $sum += (float) DB::table('market_listings')->where('seller_id', $u->id)->where('sold_at', '>', $since)->sum('price_'.$field);
        foreach (['a' => 'b', 'b' => 'a'] as $me => $other) {
            $sum += DB::table('mp_trades')->where($me.'_id', $u->id)->where('status', 'done')->where('updated_at', '>', $since)->pluck($other.'_offer')->sum(fn ($o) => SaveRead::num(Exchanges::json($o)[$field] ?? 0));
        }
        if ($field === 'gold') {
            $sum += (float) DB::table('mails')->where('user_id', $u->id)->where('claimed_at', '>', $since)->sum('gold');
            $sum += (float) DB::table('loans')->where(fn ($q) => $q->where('borrower_id', $u->id)->orWhere('lender_id', $u->id))->where('updated_at', '>', $since)->sum('amount');
        }

        return $sum;
    }

    /** Les joueurs notés que les admins n'ont pas encore jugés normaux, le plus récent d'abord. */
    public static function suspects(): array
    {
        return DB::table('save_flags as f')->join('users as u', 'u.id', '=', 'f.user_id')->whereNull('f.ok_at')->orderByDesc('f.id')->limit(300)
            ->get(['u.pseudo', 'u.last_seen_at', 'f.field', 'f.before', 'f.sent', 'f.minutes', 'f.created_at'])->groupBy('pseudo')
            ->map(fn ($g, $pseudo) => ['pseudo' => (string) $pseudo, 'last_seen_at' => $g[0]->last_seen_at, 'count' => $g->count(),
                'flags' => $g->take(4)->map(fn ($f) => ['field' => $f->field, 'before' => (float) $f->before, 'sent' => (float) $f->sent, 'minutes' => (int) $f->minutes, 'at' => $f->created_at])->values()])
            ->values()->all();
    }

    public static function count(): int
    {
        return DB::table('save_flags')->whereNull('ok_at')->distinct()->count('user_id');
    }
}
