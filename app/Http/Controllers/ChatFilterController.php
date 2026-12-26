<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AdminLog;
use App\Support\PlayerStats;
use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * 2.192 : les mots interdits du tchat (choisis par Gaspard et les rois) et les statistiques des joueurs (admins).
 * Un message qui contient un mot interdit n'est pas affiché, et son auteur est banni pour la durée choisie pour ce mot.
 * Les commandes (qui commencent par /) ne sont jamais vérifiées.
 */
class ChatFilterController extends Controller
{
    /** Minuscules, sans accents, seulement lettres et chiffres séparés par une espace. */
    public static function norm(string $s): string
    {
        return trim(preg_replace('/[^a-z0-9]+/', ' ', strtolower(Str::ascii($s))));
    }

    /**
     * Vérifier un message du tchat. Rien à redire : null. Sinon, la réponse à renvoyer (message bloqué, auteur banni).
     * S'il y a plusieurs mots interdits, on prend le ban le plus long.
     */
    public static function check(User $u, string $text, string $where = 'tchat'): ?JsonResponse
    {
        if ($where === 'tchat' && str_starts_with(ltrim($text), '/')) {
            return null;
        }
        $t = preg_replace('/ pique nique(s?)(?! (?:ta|tes|ton|toi|sa|ses) )/', ' piquenique$1', ' '.self::norm($text).' '); // « un pique-nique » n'est pas un gros mot
        $hit = null;
        foreach (DB::table('banned_words')->where('active', true)->get() as $w) {
            $n = self::norm($w->word);
            if ($n === '' || ! str_contains($t, ' '.$n.' ')) {
                continue;
            }
            if (! $hit || $w->seconds === null || ($hit->seconds !== null && $w->seconds > $hit->seconds)) {
                $hit = $w;
            }
        }
        if (! $hit) {
            return null;
        }
        DB::table('banned_words')->where('id', $hit->id)->increment('hits');
        if ($u->isAdmin()) {
            return response()->json(['message' => match ($where) {
                'lettre' => 'Lettre bloquée', 'mot' => 'Texte bloqué', default => 'Message bloqué'
            }.' : il contient un mot interdit (« '.$hit->word.' »). Tu es admin : pas de ban.', 'blocked' => true], 422);
        }
        $u->banned_until = $hit->seconds === null ? now()->setDate(9999, 12, 31) : now()->addSeconds((int) $hit->seconds);
        $u->ban_reason = 'Mot interdit '.match ($where) {
            'lettre' => 'dans une lettre', 'village' => 'dans le tchat du village', 'mot' => 'dans un texte que les autres peuvent lire', default => 'dans le tchat'
        }.' : « '.$hit->word.' »'; // 2.201 : aussi le courrier
        $u->banned_by = match ($where) {
            'lettre' => 'Filtre du courrier', 'mot' => 'Filtre des textes', default => 'Filtre du tchat'
        };
        $u->save();
        $msg = GameAccountController::banMessage($u);
        Realtime::player($u->id, 'kicked', ['message' => $msg]);
        $u->tokens()->delete();
        DB::table('mp_presence')->where('user_id', $u->id)->delete();
        AdminLog::add($u, 'mot_interdit', $u->pseudo, ['mot' => $hit->word, 'seconds' => $hit->seconds, 'message' => mb_substr($text, 0, 200), 'ou' => $where]);

        return response()->json(['message' => $msg, 'banned' => true], 403);
    }

    private function owner(Request $request): User
    {
        $me = $request->user();
        abort_unless($me && $me->isOwner(), 403, 'Réservé aux rois.');

        return $me;
    }

    /** La liste des mots (rois). */
    public function index(Request $request): JsonResponse
    {
        $this->owner($request);

        return response()->json(['words' => DB::table('banned_words')->orderBy('word')->get()->map(fn ($w) => [
            'id' => (int) $w->id, 'word' => $w->word, 'seconds' => $w->seconds === null ? null : (int) $w->seconds,
            'active' => (bool) $w->active, 'by' => $w->created_by, 'hits' => (int) $w->hits,
        ])]);
    }

    /** Ajouter un mot ou une phrase (ou changer sa durée s'il existe déjà). */
    public function store(Request $request): JsonResponse
    {
        $me = $this->owner($request);
        $data = $request->validate([
            'word' => ['required', 'string', 'max:100'],
            'seconds' => ['nullable', 'integer', 'min:1', 'max:3155760000'],
        ]);
        $word = trim(preg_replace('/\s+/u', ' ', $data['word']));
        if (self::norm($word) === '') {
            return response()->json(['message' => 'Écris au moins une lettre ou un chiffre.'], 422);
        }
        $same = DB::table('banned_words')->get()->first(fn ($w) => self::norm($w->word) === self::norm($word));
        if ($same) {
            DB::table('banned_words')->where('id', $same->id)->update(['seconds' => $data['seconds'] ?? null, 'active' => true, 'updated_at' => now()]);
        } else {
            DB::table('banned_words')->insert(['word' => $word, 'seconds' => $data['seconds'] ?? null, 'active' => true, 'created_by' => $me->pseudo, 'created_at' => now(), 'updated_at' => now()]);
        }
        AdminLog::add($me, 'mot_ajoute', null, ['mot' => $word, 'seconds' => $data['seconds'] ?? null]);

        return $this->index($request)->setStatusCode(201);
    }

    /** Interdire ou autoriser un mot, ou changer la durée de son ban. */
    public function update(Request $request, int $id): JsonResponse
    {
        $me = $this->owner($request);
        $data = $request->validate([
            'active' => ['sometimes', 'boolean'],
            'seconds' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:3155760000'],
        ]);
        $w = DB::table('banned_words')->where('id', $id)->first() ?? abort(404, 'Mot introuvable.');
        DB::table('banned_words')->where('id', $id)->update($data + ['updated_at' => now()]);
        AdminLog::add($me, 'mot_change', null, ['mot' => $w->word] + $data);

        return $this->index($request);
    }

    /** Enlever un mot de la liste. */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $me = $this->owner($request);
        $w = DB::table('banned_words')->where('id', $id)->first() ?? abort(404, 'Mot introuvable.');
        DB::table('banned_words')->where('id', $id)->delete();
        AdminLog::add($me, 'mot_enleve', null, ['mot' => $w->word]);

        return $this->index($request);
    }

    /** Liste 6 : joueurs connectés heure par heure sur 7 jours (rois). */
    public function hours(Request $request): JsonResponse
    {
        $me = $request->user();
        abort_unless($me && $me->isOwner(), 403, 'Réservé aux rois.');
        PlayerStats::sample();

        return response()->json(['hours' => PlayerStats::hours()]);
    }

    /** Statistiques des joueurs (admins) : connectés maintenant, records, comptes, activité. */
    public function stats(Request $request): JsonResponse
    {
        $me = $request->user();
        abort_unless($me && $me->isAdmin(), 403, 'Commande réservée aux admins du jeu.');
        $now = PlayerStats::sample();
        $today = now('Europe/Paris')->startOfDay()->utc();
        $tokens = fn ($since) => DB::table('personal_access_tokens')->where('tokenable_type', User::class)->where('last_used_at', '>=', $since)->distinct()->count('tokenable_id');
        $best = DB::table('online_peaks')->orderByDesc('total')->orderBy('day')->first();
        $bestAcc = DB::table('online_peaks')->orderByDesc('accounts')->orderBy('day')->first();
        $worlds = DB::table('mp_presence')->where('seen_at', '>', MultiplayerController::nowMs() - 30_000)
            ->selectRaw('world, count(*) as n')->groupBy('world')->orderByDesc('n')->limit(8)->pluck('n', 'world');

        return response()->json([
            'now' => $now,
            'sessions' => DB::table('mp_presence')->where('seen_at', '>', MultiplayerController::nowMs() - 30_000)->distinct()->count('session_id'),
            'worlds' => $worlds,
            'today' => DB::table('online_peaks')->where('day', now('Europe/Paris')->toDateString())->first(),
            'best' => $best,
            'best_accounts' => $bestAcc,
            'days' => DB::table('online_peaks')->orderByDesc('day')->limit(14)->get(),
            'accounts' => [
                'total' => User::count(),
                'new_today' => User::where('created_at', '>=', $today)->count(),
                'new_7' => User::where('created_at', '>=', now()->subDays(7))->count(),
                'new_30' => User::where('created_at', '>=', now()->subDays(30))->count(),
                'active_today' => $tokens($today),
                'active_7' => $tokens(now()->subDays(7)),
                'active_30' => $tokens(now()->subDays(30)),
                'banned' => User::where('banned_until', '>', now())->count(),
                'admins' => User::where(fn ($q) => $q->where('is_admin', true)->orWhere('is_king', true))->count(),
            ],
            'guests' => [
                'total' => DB::table('guests')->count(),
                'active_today' => DB::table('guests')->where('last_seen_at', '>=', $today)->count(),
            ],
            'chat_today' => DB::table('mp_messages')->where('created_at', '>=', $today)->count(),
            'words' => DB::table('banned_words')->where('active', true)->count(),
        ]);
    }

    /** Un petit mot que les autres joueurs verront (gravé sur une arme) : vérifié et nettoyé. */
    public function word(Request $request): JsonResponse
    {
        $text = $request->validate(['text' => ['required', 'string', 'max:200']])['text'];

        return self::check($request->user(), $text, 'lettre') ?? response()->json(['text' => GuestbookController::clean($text)]);
    }
}
