<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AdminLog;
use App\Support\Pseudos;
use App\Support\Realtime;
use App\Support\SaveRead;
use App\Support\Snapshots;
use App\Support\WebPush;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * 2.214 : outils des admins.
 * - geler un joueur sur place (de 10 secondes à 1 mois) ;
 * - avertissements officiels (« 1er avertissement ») avant le ban ;
 * - notes sur un joueur, vues seulement par les admins ;
 * - remettre la partie d'un joueur à une sauvegarde d'avant (rois) ;
 * - joueurs suspects (gains trop rapides), statistiques des objets ;
 * - événements programmés (une fois, ou « officiels » chaque semaine à la même heure).
 */
class AdminPlusController extends Controller
{
    public const MAX_FREEZE = 2_592_000; // 30 jours

    public const EFFECTS = ['xp2', 'or2', 'dores', 'etoiles', 'feux'];

    /** 2.216 : sur une île choisie (ou « * » : toutes) : invasion, boss géant, monstres dorés */
    public const EXTRAS = ['inv', 'boss', 'dores'];

    /* ------------------------------------------------------------ geler */

    public function freeze(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->admin($request);
        $data = $request->validate(['seconds' => ['required', 'integer', 'min:0', 'max:'.self::MAX_FREEZE], 'reason' => ['nullable', 'string', 'max:300']]);
        $u = $this->target($me, $pseudo);
        if ($u instanceof JsonResponse) {
            return $u;
        }
        $secs = (int) $data['seconds'];
        $reason = trim((string) ($data['reason'] ?? '')) ?: null;
        $u->forceFill($secs > 0 ? ['frozen_until' => now()->addSeconds($secs)->startOfSecond(), 'frozen_reason' => $reason, 'frozen_by' => $me->pseudo] : ['frozen_until' => null, 'frozen_reason' => null, 'frozen_by' => null])->save();
        $until = $secs > 0 ? $u->frozen_until->getTimestampMs() : 0;
        $this->remote($me, $u, ['k' => 'freeze', 'until' => $until, 'reason' => $reason, 'by' => $me->pseudo]);
        AdminLog::add($me, $secs > 0 ? 'geler' : 'degeler', $u->pseudo, $secs > 0 ? ['secondes' => $secs, 'raison' => $reason] : []);

        return response()->json(['ok' => true, 'frozen_until' => $until]);
    }

    /* ------------------------------------------------------------ avertissements */

    public function warn(Request $request, string $pseudo): JsonResponse
    {
        $me = ServerController::mod($request); // les aide-admins aussi
        $data = $request->validate(['reason' => ['required', 'string', 'min:2', 'max:300']]);
        $u = $this->target($me, $pseudo);
        if ($u instanceof JsonResponse) {
            return $u;
        }
        $n = DB::table('player_warnings')->where('user_id', $u->id)->count() + 1;
        $id = DB::table('player_warnings')->insertGetId(['user_id' => $u->id, 'n' => $n, 'reason' => trim($data['reason']), 'by' => $me->pseudo, 'created_at' => now(), 'updated_at' => now()]);
        $this->remote($me, $u, ['k' => 'warn', 'id' => $id, 'n' => $n, 'reason' => trim($data['reason']), 'by' => $me->pseudo]);
        AdminLog::add($me, 'avertissement', $u->pseudo, ['n' => $n, 'raison' => trim($data['reason'])]);

        return response()->json(['ok' => true, 'n' => $n, 'id' => $id], 201);
    }

    /** 2.221 : notification personnalisée à un joueur (emoji, titre, texte, couleur), envoyée depuis sa fiche Infos. */
    public function notify(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->admin($request);
        $data = $request->validate([
            'text' => ['required', 'string', 'min:1', 'max:500'],
            'title' => ['nullable', 'string', 'max:80'],
            'emoji' => ['nullable', 'string', 'max:16'],
            'color' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
        ]);
        $u = $this->find($pseudo);
        $row = [
            'emoji' => trim((string) ($data['emoji'] ?? '')) ?: null, 'title' => trim((string) ($data['title'] ?? '')) ?: null,
            'text' => trim($data['text']), 'color' => $data['color'] ?? null, 'by' => $me->pseudo,
        ];
        $id = DB::table('player_notifications')->insertGetId($row + ['user_id' => $u->id, 'created_at' => now(), 'updated_at' => now()]);
        $this->remote($me, $u, ['k' => 'notif', 'id' => $id] + $row);
        $pushed = WebPush::send($u); // aussi sur son téléphone, même jeu fermé
        AdminLog::add($me, 'notification', $u->pseudo, ['titre' => $row['title'], 'texte' => $row['text']]);

        return response()->json(['ok' => true, 'id' => $id, 'pushed' => $pushed, 'push_errors' => WebPush::$errors], 201);
    }

    /** 2.222 : changer le pseudo d'un joueur sans son mot de passe (fiche Infos). L'ancien pseudo est gardé pour la connexion. */
    public function rename(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->admin($request);
        $data = $request->validate(['pseudo' => ['required', 'string', 'regex:/^[\pL\pN_-]{3,16}$/u']], [
            'pseudo.required' => 'Entre le nouveau pseudo', 'pseudo.regex' => 'Pseudo : 3 à 16 lettres ou chiffres',
        ]);
        $u = $this->find($pseudo);
        $new = $data['pseudo'];
        $error = match (true) {
            $u->isAdmin() && $u->id !== $me->id && ! $me->isOwner() => 'Seul un roi peut changer le pseudo d’un autre admin.',
            $u->isOwner() && $u->id !== $me->id && ! $me->isRoot() => 'Seul '.config('services.game.owner').' peut changer le pseudo d’un roi.',
            Pseudos::fixed($u) => 'Ce compte est admin d’office : son pseudo ne peut pas changer.',
            $new === $u->pseudo => 'C’est déjà son pseudo.',
            Pseudos::reserved($new) => 'Ce pseudo est réservé.',
            User::whereRaw('LOWER(pseudo) = ?', [mb_strtolower($new)])->where('id', '!=', $u->id)->exists() => 'Ce pseudo est déjà pris',
            default => null,
        };
        if ($error) {
            return response()->json(['message' => $error], 422);
        }
        $old = $u->pseudo;
        $u->dropAdminTokens();
        $u->forceFill(['pseudo' => $new, 'name' => $new])->save();
        DB::table('mp_presence')->where('user_id', $u->id)->update(['pseudo' => $new]);
        DB::table('pseudo_renames')->where('old_lower', mb_strtolower($new))->delete(); // ce nom est de nouveau un vrai compte
        DB::table('pseudo_renames')->insert(['user_id' => $u->id, 'old_pseudo' => $old, 'old_lower' => mb_strtolower($old), 'by' => $me->pseudo, 'created_at' => now(), 'updated_at' => now()]);
        $this->remote($me, $u, ['k' => 'pseudo', 'pseudo' => $new, 'old' => $old]);
        AdminLog::add($me, 'pseudo', $new, ['ancien' => $old, 'nouveau' => $new]);

        return response()->json(['ok' => true, 'pseudo' => $new, 'old' => $old]);
    }

    /** Connexion avec un ancien pseudo (changé par un admin) et le bon mot de passe : le message avec le nouveau pseudo, ou null. */
    public static function renamedMessage(string $pseudo, string $password): ?array
    {
        $r = DB::table('pseudo_renames')->where('old_lower', mb_strtolower($pseudo))->orderByDesc('id')->first();
        $u = $r ? User::find($r->user_id) : null;
        if (! $u || ! Hash::check($password, $u->password)) {
            return null;
        }

        return ['message' => 'Nom d’utilisateur modifié, votre nouveau pseudo est : '.$u->pseudo, 'notice' => true, 'renamed' => true, 'pseudo' => $u->pseudo];
    }

    public function seenNotification(Request $request, int $id): JsonResponse
    {
        $n = DB::table('player_notifications')->where('id', $id)->where('user_id', $request->user()->id)->whereNull('seen_at')->update(['seen_at' => now()]);

        return $n ? response()->json(['ok' => true]) : response()->json(['message' => 'Notification introuvable'], 404);
    }

    /** Le joueur : est-il gelé, a-t-il des avertissements pas encore lus ? (lu au début et toutes les minutes) */
    public function status(Request $request): JsonResponse
    {
        $u = $request->user();
        $frozen = $u->frozen_until && $u->frozen_until->isFuture();

        return response()->json([
            'frozen_until' => $frozen ? $u->frozen_until->getTimestampMs() : 0,
            'frozen_reason' => $frozen ? $u->frozen_reason : null,
            'frozen_by' => $frozen ? $u->frozen_by : null,
            'warnings' => DB::table('player_warnings')->where('user_id', $u->id)->whereNull('seen_at')->orderBy('id')->get(['id', 'n', 'reason', 'by', 'created_at']),
            'notifications' => DB::table('player_notifications')->where('user_id', $u->id)->whereNull('seen_at')->orderBy('id')->limit(20)->get(['id', 'emoji', 'title', 'text', 'color', 'by', 'created_at']),
        ]);
    }

    public function seenWarning(Request $request, int $id): JsonResponse
    {
        $n = DB::table('player_warnings')->where('id', $id)->where('user_id', $request->user()->id)->update(['seen_at' => now()]);

        return $n ? response()->json(['ok' => true]) : response()->json(['message' => 'Avertissement introuvable'], 404);
    }

    /* ------------------------------------------------------------ notes */

    public function addNote(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->admin($request);
        $data = $request->validate(['text' => ['required', 'string', 'min:1', 'max:1000']]);
        $u = $this->find($pseudo);
        $id = DB::table('admin_notes')->insertGetId(['user_id' => $u->id, 'author' => $me->pseudo, 'text' => trim($data['text']), 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(['ok' => true, 'id' => $id], 201);
    }

    public function deleteNote(Request $request, int $id): JsonResponse
    {
        $me = $this->admin($request);
        $note = DB::table('admin_notes')->where('id', $id)->first();
        if (! $note) {
            return response()->json(['message' => 'Note introuvable'], 404);
        }
        if ($note->author !== $me->pseudo && ! $me->isOwner()) {
            return response()->json(['message' => 'Seul son auteur (ou un roi) peut effacer cette note.'], 403);
        }
        DB::table('admin_notes')->where('id', $id)->delete();

        return response()->json(['ok' => true]);
    }

    /** Ce que la fiche Infos ajoute : tchat, notes, avertissements, gel. */
    public static function extra(User $u): array
    {
        $chat = DB::table('mp_messages')->where('user_id', $u->id)->orderByDesc('id')->limit(60)->get(['text', 'created_at'])->map(fn ($m) => ['where' => 'tchat', 'text' => $m->text, 'at' => $m->created_at]);
        $guild = DB::table('guild_messages')->where('user_id', $u->id)->orderByDesc('id')->limit(40)->get(['text', 'created_at'])->map(fn ($m) => ['where' => 'guilde', 'text' => $m->text, 'at' => $m->created_at]);
        $frozen = $u->frozen_until && $u->frozen_until->isFuture();

        return [
            'delete_reason' => $u->delete_reason,
            'chat' => $chat->concat($guild)->sortByDesc('at')->values()->take(80)->values(),
            'notes' => DB::table('admin_notes')->where('user_id', $u->id)->orderByDesc('id')->get(['id', 'author', 'text', 'created_at']),
            'warnings' => DB::table('player_warnings')->where('user_id', $u->id)->orderBy('id')->get(['id', 'n', 'reason', 'by', 'seen_at', 'created_at']),
            'push_devices' => DB::table('push_subscriptions')->where('user_id', $u->id)->count(),
            'notifications' => DB::table('player_notifications')->where('user_id', $u->id)->orderByDesc('id')->limit(10)->get(['id', 'emoji', 'title', 'text', 'color', 'by', 'seen_at', 'created_at']),
            'frozen_until' => $frozen ? $u->frozen_until->getTimestampMs() : 0,
            'frozen_reason' => $frozen ? $u->frozen_reason : null,
            'frozen_by' => $frozen ? $u->frozen_by : null,
        ];
    }

    /* ------------------------------------------------------------ sauvegardes d'avant */

    public function saves(Request $request, string $pseudo): JsonResponse
    {
        $this->admin($request);
        $u = $this->find($pseudo);

        return response()->json(['saves' => DB::table('save_snapshots')->where('user_id', $u->id)->orderByDesc('id')->get(['id', 'saved_at', 'level', 'gold', 'note', 'created_at'])]);
    }

    public function restore(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->admin($request);
        $data = $request->validate(['id' => ['required', 'integer']]);
        if (! $me->isOwner()) {
            return response()->json(['message' => 'Réservé à '.config('services.game.owner').' et aux rois.'], 403);
        }
        $u = $this->find($pseudo);
        if ($u->id === $me->id || $u->isRoot() || ($u->isOwner() && ! $me->isRoot())) {
            return response()->json(['message' => 'Impossible sur le compte de '.$u->pseudo.'.'], 403);
        }
        $snap = DB::table('save_snapshots')->where('id', $data['id'])->where('user_id', $u->id)->first();
        if (! $snap) {
            return response()->json(['message' => 'Sauvegarde introuvable'], 404);
        }
        $cur = $u->gameSave()->first();
        if ($cur) {
            Snapshots::store($u, (string) $cur->data, (int) $cur->saved_at, 'avant retour'); // on peut revenir en arrière
        }
        $t = (int) floor(microtime(true) * 1000);
        $save = json_decode((string) $snap->data);
        if (! is_object($save)) {
            $save = new \stdClass;
        }
        unset($save->_reset, $save->_resetId);
        $save->_restore = $t;
        $u->gameSave()->updateOrCreate([], ['data' => json_encode($save, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION), 'saved_at' => $t]);
        $this->remote($me, $u, ['k' => 'restore', 'id' => $t]);
        AdminLog::add($me, 'sauvegarde_avant', $u->pseudo, ['du' => (string) $snap->created_at, 'niveau' => (int) $snap->level]);

        return response()->json(['ok' => true, 'restore' => $t]);
    }

    /* ------------------------------------------------------------ suspects et objets */

    /** Joueurs qui gagnent beaucoup plus vite que les autres (dernières 24 heures, d'après les sauvegardes gardées). */
    public function suspects(Request $request): JsonResponse
    {
        $this->admin($request);
        $since = now()->subDay();
        $rows = DB::table('save_snapshots')->where('created_at', '>=', $since)->orderBy('id')->get(['user_id', 'level', 'gold', 'created_at']);
        $by = [];
        foreach ($rows as $r) {
            $by[$r->user_id][] = $r;
        }
        $list = [];
        foreach ($by as $uid => $snaps) {
            $a = $snaps[0];
            $b = $snaps[count($snaps) - 1];
            $hours = Carbon::parse($a->created_at)->diffInSeconds(Carbon::parse($b->created_at)) / 3600;
            if ($hours < 0.9) {
                continue;
            }
            $list[] = ['user_id' => (int) $uid, 'hours' => round($hours, 1), 'gold' => max(0, $b->gold - $a->gold), 'levels' => max(0, $b->level - $a->level),
                'gold_h' => round(max(0, $b->gold - $a->gold) / $hours), 'levels_h' => round(max(0, $b->level - $a->level) / $hours, 2), 'level' => (int) $b->level];
        }
        $median = function (array $v): float {
            sort($v);
            $n = count($v);

            return $n ? (float) $v[intdiv($n, 2)] : 0.0;
        };
        $mg = max(1.0, $median(array_column($list, 'gold_h')));
        $ml = max(0.05, $median(array_column($list, 'levels_h')));
        $names = User::whereIn('id', array_column($list, 'user_id'))->get(['id', 'pseudo', 'is_admin', 'is_king'])->keyBy('id');
        foreach ($list as &$p) {
            $p['pseudo'] = $names[$p['user_id']]->pseudo ?? '?';
            $p['admin'] = isset($names[$p['user_id']]) && $names[$p['user_id']]->isAdmin();
            $p['x_gold'] = round($p['gold_h'] / $mg, 1);
            $p['x_levels'] = round($p['levels_h'] / $ml, 1);
            $p['suspect'] = ($p['x_gold'] >= 10 && $p['gold_h'] >= 100_000) || ($p['x_levels'] >= 10 && $p['levels_h'] >= 2);
        }
        unset($p);
        usort($list, fn ($x, $y) => [$y['suspect'], max($y['x_gold'], $y['x_levels'])] <=> [$x['suspect'], max($x['x_gold'], $x['x_levels'])]);

        return response()->json(['median_gold_h' => $mg, 'median_levels_h' => $ml, 'players' => array_slice($list, 0, 40)]);
    }

    /** Combien de chaque objet existe dans le jeu (toutes les parties des comptes ; calculé au plus toutes les 10 minutes). */
    public function items(Request $request): JsonResponse
    {
        $this->admin($request);

        return response()->json(Cache::remember('admin.items.v1', 600, function () {
            $out = ['players' => 0, 'gold' => 0, 'power' => 0, 'weapons' => [], 'ores' => [], 'res' => [], 'inv' => [], 'mounts' => [], 'pets' => [], 'at' => now()->toIso8601String()];
            $add = function (array &$bag, $k, $n) {
                if (! is_string($k) && ! is_int($k)) {
                    return;
                }
                $n = SaveRead::num($n);
                if ($n > 0) {
                    $bag[(string) $k] = ($bag[(string) $k] ?? 0) + $n;
                }
            };
            DB::table('game_saves')->orderBy('id')->select(['id', 'data'])->chunkById(200, function ($saves) use (&$out, $add) {
                foreach ($saves as $sv) {
                    $s = json_decode((string) $sv->data, true);
                    if (! is_array($s) || isset($s['_reset'])) {
                        continue;
                    }
                    $out['players']++;
                    $out['gold'] += SaveRead::num($s['gold'] ?? 0);
                    $out['power'] += SaveRead::num($s['power'] ?? 0);
                    foreach ((is_array($s['wstock'] ?? null) ? $s['wstock'] : []) as $id => $lv) {
                        $add($out['weapons'], $id, is_array($lv) ? array_sum(array_map(SaveRead::num(...), $lv)) : 0);
                    }
                    foreach (['ores', 'res', 'inv'] as $k) {
                        foreach ((is_array($s[$k] ?? null) ? $s[$k] : []) as $id => $n) {
                            $add($out[$k], $id, $n);
                        }
                    }
                    foreach ((is_array($s['boxes'] ?? null) ? $s['boxes'] : []) as $box) {
                        foreach ((is_array($box) ? $box : []) as $m) {
                            if (is_array($m) && isset($m['type'])) {
                                $add($out['mounts'], $m['type'], 1);
                            }
                        }
                    }
                    foreach ((is_array($s['pets'] ?? null) ? $s['pets'] : []) as $p) {
                        if (is_array($p) && isset($p['u'])) {
                            $add($out['pets'], $p['u'], 1);
                        }
                    }
                }
            });
            foreach (['weapons', 'ores', 'res', 'inv', 'mounts', 'pets'] as $k) {
                arsort($out[$k]);
                $out[$k] = (object) $out[$k];
            }

            return $out;
        }));
    }

    /* ------------------------------------------------------------ événements programmés */

    /** Prochaine fenêtre (en cours ou à venir) d'un événement : [début, fin] en ms, ou null s'il est passé. */
    public static function window(object $e, int $now): ?array
    {
        $len = (int) $e->duration_min * 60_000;
        if ($e->once_at) {
            return (int) $e->once_at + $len > $now ? [(int) $e->once_at, (int) $e->once_at + $len] : null;
        }
        $days = array_map('intval', array_filter(explode(',', (string) $e->days), fn ($d) => $d !== ''));
        $base = Carbon::createFromTimestampMs($now)->setTimezone('Europe/Paris')->startOfDay();
        for ($i = -8; $i <= 8; $i++) {
            $d = $base->copy()->addDays($i);
            if (! in_array($d->dayOfWeek, $days, true)) {
                continue;
            }
            $start = $d->copy()->setTime((int) $e->hour, (int) $e->minute)->getTimestampMs();
            if ($start + $len > $now) {
                return [$start, $start + $len];
            }
        }

        return null;
    }

    private static function eventRow(object $e, int $now, bool $admin = false): ?array
    {
        $w = self::window($e, $now);
        if (! $w && ! $admin) {
            return null;
        }
        $r = ['id' => $e->id, 'name' => $e->name, 'message' => $e->message, 'effects' => array_values(array_filter(explode(',', $e->effects))), 'extras' => json_decode($e->extras ?? '[]', true), 'gift' => (int) $e->gift,
            'start' => $w[0] ?? null, 'end' => $w[1] ?? null, 'official' => ! $e->once_at,
            'days' => $e->once_at ? [] : array_map('intval', array_filter(explode(',', (string) $e->days), fn ($d) => $d !== ''))]; // les jours de la semaine, pour le calendrier du mois
        if ($admin) {
            $r = ['days' => $e->days] + $r + ['duration_min' => (int) $e->duration_min, 'hour' => (int) $e->hour, 'minute' => (int) $e->minute, 'once_at' => $e->once_at ? (int) $e->once_at : null, 'created_by' => $e->created_by];
        }

        return $r;
    }

    /** Tous les joueurs (même invités) : les événements en cours ou à venir dans les 8 prochains jours. */
    public function events(): JsonResponse
    {
        $now = MultiplayerController::nowMs();
        $list = DB::table('scheduled_events')->orderBy('id')->get()->map(fn ($e) => self::eventRow($e, $now))->filter()->sortBy('start')->values();

        return response()->json(['now' => $now, 'events' => $list]);
    }

    public function adminEvents(Request $request): JsonResponse
    {
        $this->admin($request);
        $now = MultiplayerController::nowMs();

        return response()->json(['now' => $now, 'events' => DB::table('scheduled_events')->orderByDesc('id')->get()->map(fn ($e) => self::eventRow($e, $now, true))->values()]);
    }

    public function storeEvent(Request $request): JsonResponse
    {
        $me = $this->admin($request);
        $data = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:60'],
            'message' => ['nullable', 'string', 'max:300'],
            'effects' => ['present', 'array', 'max:5'],
            'effects.*' => ['string', 'in:'.implode(',', self::EFFECTS)],
            'gift' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'duration_min' => ['required', 'integer', 'min:1', 'max:10080'],
            'official' => ['required', 'boolean'],
            'once_at' => ['required_if:official,false', 'nullable', 'integer', 'min:0'],
            'days' => ['nullable', 'array', 'max:7'],
            'days.*' => ['integer', 'min:0', 'max:6'],
            'hour' => ['required_if:official,true', 'nullable', 'integer', 'min:0', 'max:23'],
            'minute' => ['nullable', 'integer', 'min:0', 'max:59'],
            'extras' => ['nullable', 'array', 'max:10'],
            'extras.*.k' => ['required', 'string', 'in:'.implode(',', self::EXTRAS)],
            'extras.*.w' => ['required', 'string', 'max:40', 'regex:/^(\*|[a-z0-9_]+)$/'],
            'extras.*.m' => ['nullable', 'string', 'max:40', 'regex:/^[a-z0-9_]*$/'],
            'extras.*.n' => ['nullable', 'integer', 'min:1', 'max:30'],
        ]);
        $extras = array_map(fn ($x) => ['k' => $x['k'], 'w' => $x['w'], 'm' => (string) ($x['m'] ?? ''), 'n' => (int) ($x['n'] ?? 8)], $data['extras'] ?? []);
        if ($data['official'] && empty($data['days'])) {
            return response()->json(['message' => 'Choisis au moins un jour.'], 422);
        }
        if (! $data['effects'] && ! $extras && ! ($data['gift'] ?? 0) && ! trim((string) ($data['message'] ?? ''))) {
            return response()->json(['message' => 'Mets au moins quelque chose dedans (un message, un bonus ou un cadeau).'], 422);
        }
        $id = DB::table('scheduled_events')->insertGetId([
            'name' => trim($data['name']), 'message' => trim((string) ($data['message'] ?? '')) ?: null,
            'effects' => implode(',', array_values(array_unique($data['effects']))), 'extras' => json_encode($extras), 'gift' => (int) ($data['gift'] ?? 0), 'duration_min' => (int) $data['duration_min'],
            'once_at' => $data['official'] ? null : (int) $data['once_at'],
            'days' => $data['official'] ? implode(',', array_values(array_unique($data['days']))) : null,
            'hour' => $data['official'] ? (int) $data['hour'] : 0, 'minute' => $data['official'] ? (int) ($data['minute'] ?? 0) : 0,
            'created_by' => $me->pseudo, 'created_at' => now(), 'updated_at' => now(),
        ]);
        AdminLog::add($me, 'evenement_programme', null, ['nom' => trim($data['name']), 'officiel' => (bool) $data['official']]);
        $e = DB::table('scheduled_events')->where('id', $id)->first();

        return response()->json(['ok' => true, 'event' => self::eventRow($e, MultiplayerController::nowMs(), true)], 201);
    }

    public function deleteEvent(Request $request, int $id): JsonResponse
    {
        $me = $this->admin($request);
        $e = DB::table('scheduled_events')->where('id', $id)->first();
        if (! $e) {
            return response()->json(['message' => 'Événement introuvable'], 404);
        }
        DB::table('event_claims')->where('event_id', $id)->delete();
        DB::table('scheduled_events')->where('id', $id)->delete();
        AdminLog::add($me, 'evenement_supprime', null, ['nom' => $e->name]);

        return response()->json(['ok' => true]);
    }

    /** Le cadeau d'un événement : une fois par joueur et par fois où il a lieu, seulement pendant l'événement. */
    public function claimGift(Request $request, int $id): JsonResponse
    {
        $u = $request->user();
        $e = DB::table('scheduled_events')->where('id', $id)->first();
        $now = MultiplayerController::nowMs();
        $w = $e ? self::window($e, $now) : null;
        if (! $e || ! $w || $w[0] > $now || ! $e->gift) {
            return response()->json(['message' => 'Pas de cadeau en ce moment'], 422);
        }
        $ok = DB::table('event_claims')->insertOrIgnore(['event_id' => $e->id, 'user_id' => $u->id, 'start_ms' => $w[0], 'created_at' => now(), 'updated_at' => now()]);
        if (! $ok) {
            return response()->json(['message' => 'Cadeau déjà reçu'], 409);
        }

        return response()->json(['ok' => true, 'gift' => (int) $e->gift]);
    }

    /* ------------------------------------------------------------ compte supprimé */

    /** 2.216 : la raison de la suppression, écrite dans la fiche Infos avant de supprimer le compte (vide : pas de raison). */
    public function deleteReason(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->admin($request);
        $data = $request->validate(['reason' => ['nullable', 'string', 'max:300']]);
        $u = $this->target($me, $pseudo);
        if ($u instanceof JsonResponse) {
            return $u;
        }
        $u->forceFill(['delete_reason' => trim((string) ($data['reason'] ?? '')) ?: null])->save();

        return response()->json(['ok' => true, 'delete_reason' => $u->delete_reason]);
    }

    /** Appelé juste avant de supprimer un compte : on garde son pseudo et la raison, pour le dire s'il essaie de revenir. */
    public static function rememberDeleted(User $u, User $by): void
    {
        DB::table('deleted_accounts')->where('pseudo_lower', mb_strtolower($u->pseudo))->delete();
        DB::table('deleted_accounts')->insert(['pseudo' => $u->pseudo, 'pseudo_lower' => mb_strtolower($u->pseudo), 'reason' => $u->delete_reason, 'by' => $by->pseudo, 'created_at' => now(), 'updated_at' => now()]);
    }

    /** Le message « Compte supprimé » (avec la raison s'il y en a une), ou null si ce pseudo n'est pas un compte supprimé. */
    public static function deletedMessage(string $pseudo): ?string
    {
        $d = DB::table('deleted_accounts')->where('pseudo_lower', mb_strtolower($pseudo))->orderByDesc('id')->first();

        return $d ? 'Compte supprimé.'.($d->reason ? ' Raison : '.$d->reason : '') : null;
    }

    /** Au démarrage, quand la connexion enregistrée ne marche plus : ce compte a-t-il été supprimé ? */
    public function deletedCheck(string $pseudo): JsonResponse
    {
        $msg = User::whereRaw('LOWER(pseudo) = ?', [mb_strtolower($pseudo)])->exists() ? null : self::deletedMessage($pseudo);

        return response()->json(['deleted' => (bool) $msg, 'message' => $msg]);
    }

    /* ------------------------------------------------------------ outils */

    private function admin(Request $request): User
    {
        $me = $request->user();
        abort_unless($me && $me->isAdmin(), 403, 'Commande réservée aux admins du jeu.');

        return $me;
    }

    private function find(string $pseudo): User
    {
        $u = User::where('pseudo', $pseudo)->first() ?? User::whereRaw('LOWER(pseudo) = ?', [mb_strtolower($pseudo)])->first();
        abort_unless($u, 404, 'Aucun joueur avec le pseudo « '.$pseudo.' ».');

        return $u;
    }

    /** Un joueur qu'on peut geler ou avertir : pas soi-même, pas un admin. */
    private function target(User $me, string $pseudo): User|JsonResponse
    {
        $u = $this->find($pseudo);
        if ($u->id === $me->id || $u->isAdmin()) {
            return response()->json(['message' => 'Impossible sur un admin.'], 403);
        }

        return $u;
    }

    /** Ordre envoyé tout de suite au jeu du joueur (s'il joue), comme les autres ordres des admins. */
    private function remote(User $me, User $u, array $payload): void
    {
        $id = DB::table('mp_events')->insertGetId(['session_id' => app(MultiplayerController::class)->sessionOf($u)->id, 'to_user_id' => $u->id, 'from_user_id' => $me->id, 'type' => 'remote', 'payload' => json_encode($payload), 'created_at' => now(), 'updated_at' => now()]);
        Realtime::player($u->id, 'event', ['id' => $id, 'type' => 'remote', 'from' => $me->id, 'payload' => $payload]);
    }
}
