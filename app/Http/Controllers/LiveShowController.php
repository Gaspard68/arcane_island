<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AdminLog;
use App\Support\Realtime;
use App\Support\ServerSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Animations en direct lancées par un admin : quiz, trésor caché, boss joué par l'admin, tirage au sort, compte à rebours géant.
 * Le serveur choisit les gagnants et envoie les prix ; la fin est faite par le planificateur (App\Support\GameEvents::shows).
 */
class LiveShowController extends Controller
{
    /** Ce qui peut arriver à la fin du compte à rebours (l'admin en choisit une ou plusieurs). */
    public const ENDINGS = ['feux', 'message', 'cadeau', 'musique', 'etoiles', 'monstres', 'boss', 'coffre', 'nuit', 'voyage'];

    public const SHOWN_MS = 15_000; // le résultat reste affiché 15 secondes

    public const BOSS_HITS = 5; // coups comptés au plus par envoi (le jeu envoie toutes les secondes)

    public function store(Request $request): JsonResponse
    {
        $me = ServerController::admin($request);
        $d = $request->validate([
            'type' => ['required', 'in:quiz,tresor,boss,tirage,rebours'],
            'question' => ['required_if:type,quiz', 'string', 'max:160'], 'answers' => ['required_if:type,quiz', 'array', 'size:4'], 'answers.*' => ['string', 'max:60'],
            'good' => ['required_if:type,quiz', 'integer', 'between:0,3'], 'winners' => ['nullable', 'integer', 'between:1,20'],
            'seconds' => ['nullable', 'integer', 'between:3,3600'],
            'hint' => ['required_if:type,tresor', 'string', 'max:160'],
            'world' => ['required_if:type,tresor,boss', 'string', 'max:60', 'regex:/^[a-z0-9_]+$/'],
            'x' => ['required_if:type,tresor', 'numeric', 'between:-2000,2000'], 'z' => ['required_if:type,tresor', 'numeric', 'between:-2000,2000'],
            'name' => ['nullable', 'string', 'max:30'], 'hp' => ['nullable', 'integer', 'between:20,5000'],
            'endings' => ['nullable', 'array', 'max:10'], 'endings.*' => ['in:'.implode(',', self::ENDINGS)],
            'text' => ['nullable', 'string', 'max:160'], 'monster' => ['nullable', 'string', 'max:60', 'regex:/^[a-z0-9_]*$/'], 'music' => ['nullable', 'string', 'max:40', 'regex:/^[a-z0-9_-]*$/'], 'to' => ['nullable', 'string', 'max:60', 'regex:/^[a-z0-9_]*$/'],
        ]);
        [$g, $items] = AdminController::giftData($request);
        $gift = $g['gold'] + $g['power'] > 0 || $items ? ['gold' => $g['gold'], 'power' => $g['power'], 'items' => $items] : null;
        $type = $d['type'];
        if (DB::table('live_shows')->where('status', 'on')->where('type', $type)->exists()) {
            return response()->json(['message' => 'Il y en a déjà un en cours : arrête-le ou attends la fin.'], 409);
        }
        if ($type === 'rebours' && in_array('cadeau', $d['endings'] ?? [], true) && ! $gift) {
            return response()->json(['message' => 'Choisis ce que contient le cadeau de la fin.'], 422);
        }
        $now = MultiplayerController::nowMs();
        $sid = (int) app(MultiplayerController::class)->sessionOf($me)->id;
        $n = (int) ($d['winners'] ?? 1);
        $data = match ($type) {
            'quiz' => ['question' => trim($d['question']), 'answers' => array_values($d['answers']), 'good' => (int) $d['good'], 'winners' => $n],
            'tresor' => ['hint' => trim($d['hint']), 'world' => $d['world'], 'x' => (float) $d['x'], 'z' => (float) $d['z']],
            'boss' => ['name' => trim((string) ($d['name'] ?? '')) ?: $me->pseudo, 'world' => $d['world'], 'hp' => (int) ($d['hp'] ?? 200), 'left' => (int) ($d['hp'] ?? 200)],
            'tirage' => ['winners' => $n],
            'rebours' => ['endings' => array_values(array_unique($d['endings'] ?? [])), 'text' => trim((string) ($d['text'] ?? '')), 'monster' => (string) ($d['monster'] ?? ''), 'music' => (string) ($d['music'] ?? ''), 'to' => (string) ($d['to'] ?? '')],
        };
        if ($type === 'tirage') {
            $in = ServerSettings::online()->reject(fn ($p) => User::find($p->user_id)?->isAdmin())->values();
            if ($in->isEmpty()) {
                return response()->json(['message' => 'Aucun joueur connecté (les admins ne participent pas).'], 422);
            }
            $won = $in->shuffle()->take($n)->values();
            $data += ['names' => $in->pluck('pseudo')->take(40)->all(), 'ids' => $won->pluck('user_id')->all(), 'won' => $won->pluck('pseudo')->all()];
        }
        $secs = ['quiz' => (int) ($d['seconds'] ?? 20), 'tresor' => (int) ($d['seconds'] ?? 900), 'boss' => (int) ($d['seconds'] ?? 600), 'tirage' => 8, 'rebours' => (int) ($d['seconds'] ?? 10)][$type];
        $start = $now + 3000; // le temps que tous les jeux le lisent
        $id = DB::table('live_shows')->insertGetId([
            'session_id' => in_array($type, ['boss', 'rebours'], true) ? $sid : null, 'type' => $type, 'data' => json_encode($data, JSON_UNESCAPED_UNICODE), 'gift' => $gift ? json_encode($gift) : null,
            'starts_ms' => $start, 'ends_ms' => $start + 1000 * $secs, 'user_id' => $me->id, 'by_pseudo' => $me->pseudo, 'created_at' => now(), 'updated_at' => now(),
        ]);
        AdminLog::add($me, 'direct_'.$type, null, array_diff_key($data, array_flip(['ids', 'names'])) + ['cadeau' => $gift]);
        ServerSettings::tell();

        return response()->json(['id' => $id], 201);
    }

    public function stop(Request $request, int $id): JsonResponse
    {
        ServerController::admin($request);
        $n = DB::table('live_shows')->where('id', $id)->where('status', 'on')->update(['status' => 'stop', 'updated_at' => now()]);
        abort_unless($n, 404, 'C’est déjà fini.');
        ServerSettings::tell();

        return response()->json(['ok' => true]);
    }

    /** Un joueur répond au quiz, ouvre le coffre ou frappe le boss. */
    public function play(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $d = $request->validate(['v' => ['required', 'integer', 'between:0,10']]);
        $now = MultiplayerController::nowMs();

        return DB::transaction(function () use ($me, $d, $now, $id) {
            $s = DB::table('live_shows')->where('id', $id)->lockForUpdate()->first();
            if (! $s || $s->status !== 'on' || $now < $s->starts_ms || $now > $s->ends_ms) {
                return response()->json(['message' => 'C’est fini !'], 410);
            }
            abort_if((int) $s->user_id === (int) $me->id || ($s->session_id && (int) $s->session_id !== (int) $me->mp_session_id), 403, 'Tu ne peux pas jouer à celui-ci.');
            $data = json_decode($s->data, true);
            $row = ['show_id' => $id, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'at_ms' => $now, 'created_at' => now(), 'updated_at' => now()];
            if ($s->type === 'quiz') {
                return DB::table('live_plays')->insertOrIgnore($row + ['score' => $d['v']]) ? response()->json(['ok' => true]) : response()->json(['message' => 'Tu as déjà répondu.'], 409);
            }
            abort_unless(in_array($s->type, ['tresor', 'boss'], true), 422, 'Il n’y a rien à faire ici.');
            $p = DB::table('mp_presence')->where('user_id', $me->id)->first(['world', 'state']);
            if (! $p || $p->world !== $data['world']) {
                return response()->json(['message' => 'Tu n’es pas sur la bonne île.'], 422);
            }
            if ($s->type === 'tresor') {
                $at = json_decode($p->state, true) ?: [];
                if (hypot((float) ($at['x'] ?? 9999) - $data['x'], (float) ($at['z'] ?? 9999) - $data['z']) > 15) {
                    return response()->json(['message' => 'Approche-toi du coffre.'], 422);
                }
                DB::table('live_plays')->insert($row + ['score' => 1]);
                self::finish($s);

                return response()->json(['ok' => true, 'won' => true]);
            }
            $mine = DB::table('live_plays')->where('show_id', $id)->where('user_id', $me->id)->first();
            if ($mine && $now - $mine->at_ms < 700) {
                return response()->json(['ok' => true, 'left' => $data['left']]); // trop vite : ces coups ne comptent pas
            }
            $hit = min(self::BOSS_HITS, $d['v'], $data['left']);
            $mine ? DB::table('live_plays')->where('id', $mine->id)->update(['score' => $mine->score + $hit, 'at_ms' => $now]) : DB::table('live_plays')->insert($row + ['score' => $hit]);
            $data['left'] -= $hit;
            $s->data = json_encode($data, JSON_UNESCAPED_UNICODE);
            DB::table('live_shows')->where('id', $id)->update(['data' => $s->data, 'updated_at' => now()]);
            if ($data['left'] <= 0) {
                self::finish($s);
            }

            return response()->json(['ok' => true, 'left' => $data['left']]);
        }, 5);
    }

    /** Les animations que ce joueur voit en ce moment (la bonne réponse et la place du trésor ne sont jamais dites trop tôt). */
    public static function visible(?User $me): array
    {
        $now = MultiplayerController::nowMs();
        $rows = DB::table('live_shows')->where('ends_ms', '>', $now - self::SHOWN_MS - 10_000)->where('status', '!=', 'stop')
            ->where(fn ($q) => $q->whereNull('session_id')->orWhere('session_id', $me?->mp_session_id ?? 0))->orderBy('id')->get();
        $world = $rows->contains('type', 'tresor') && $me ? DB::table('mp_presence')->where('user_id', $me->id)->value('world') : null;

        return $rows->map(function ($s) use ($me, $world) {
            $d = json_decode($s->data, true);
            $on = $s->status === 'on';
            unset($d['ids']);
            if ($on) {
                unset($d['good']);
                if ($s->type === 'tresor' && $d['world'] !== $world) {
                    unset($d['world'], $d['x'], $d['z']);
                }
            }

            return ['id' => (int) $s->id, 'type' => $s->type, 'by' => $s->by_pseudo, 'host' => (int) $s->user_id, 'mine' => (int) $s->user_id === (int) $me?->id, 'on' => $on, 'start' => (int) $s->starts_ms, 'end' => (int) $s->ends_ms,
                'data' => $d, 'gift' => $s->gift ? json_decode($s->gift, true) : null, 'result' => $s->result ? json_decode($s->result, true) : null];
        })->values()->all();
    }

    /** Fin d'une animation : les gagnants, leurs prix, et le résultat montré à tous. */
    private static function finish(object $s): void
    {
        $d = json_decode($s->data, true);
        $plays = DB::table('live_plays')->where('show_id', $s->id)->orderBy('at_ms')->orderBy('id')->get();
        $won = match ($s->type) {
            'quiz' => $plays->where('score', $d['good'])->take($d['winners']),
            'tresor' => $plays->take(1),
            'boss' => $d['left'] <= 0 ? $plays->where('score', '>', 0) : $plays->take(0), // il a été battu : tous ceux qui l'ont frappé
            'tirage' => collect($d['ids'])->map(fn ($id, $i) => (object) ['user_id' => $id, 'pseudo' => $d['won'][$i]]),
            'rebours' => in_array('cadeau', $d['endings'], true) ? ServerSettings::online()->where('session_id', $s->session_id) : collect(),
        };
        $done = DB::table('live_shows')->where('id', $s->id)->where('status', 'on')->update([
            'status' => 'done', 'ends_ms' => min((int) $s->ends_ms, MultiplayerController::nowMs()), 'updated_at' => now(),
            'result' => json_encode(['won' => $won->pluck('pseudo')->take(20)->values(), 'n' => $plays->count(), 'beaten' => $s->type === 'boss' && $d['left'] <= 0], JSON_UNESCAPED_UNICODE),
        ]);
        if ($done && $s->gift) {
            $g = json_decode($s->gift, true);
            foreach ($won->pluck('user_id')->chunk(200) as $ids) {
                DB::table('admin_gifts')->insert($ids->map(fn ($id) => ['user_id' => $id, 'gold' => $g['gold'], 'power' => $g['power'], 'items' => $g['items'] ? json_encode($g['items']) : null, 'take' => false,
                    'from_pseudo' => $s->by_pseudo, 'note' => ['quiz' => 'Quiz en direct', 'tresor' => 'Trésor caché', 'boss' => 'Boss battu', 'tirage' => 'Tirage au sort', 'rebours' => 'Compte à rebours'][$s->type], 'created_at' => now(), 'updated_at' => now()])->values()->all());
                Realtime::player($ids->all(), 'poke', ['what' => 'gift']);
            }
        }
        ServerSettings::tell();
    }

    /** Appelé toutes les 5 secondes par le planificateur : termine ce dont le temps est fini, oublie ce qui est vieux. */
    public static function tidy(): void
    {
        foreach (DB::table('live_shows')->where('status', 'on')->where('ends_ms', '<=', MultiplayerController::nowMs())->pluck('id') as $id) {
            DB::transaction(function () use ($id) {
                $s = DB::table('live_shows')->where('id', $id)->where('status', 'on')->lockForUpdate()->first();
                if ($s) {
                    self::finish($s);
                }
            });
        }
    }
}
