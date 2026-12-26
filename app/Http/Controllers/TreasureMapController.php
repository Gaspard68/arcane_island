<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Perms;
use App\Support\Realtime;
use App\Support\Wallet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Carte au trésor pour un ami : on enterre de l'argent ou un objet là où l'on se trouve, on dessine le chemin, et l'ami creuse.
 * Le serveur garde l'endroit exact et le contenu : le jeu de l'ami ne les reçoit pas. Pas trouvé en 14 jours : tout revient à l'expéditeur.
 */
class TreasureMapController extends Controller
{
    public const DAYS = 14;

    public const WAITING = 5; // cartes pas encore trouvées, par joueur qui envoie

    public const NEAR = 4; // il faut creuser à moins de 4 mètres

    public const MAX_GOLD = 1_000_000_000;

    private function list(int $me): JsonResponse
    {
        $rows = DB::table('treasure_maps')->join('users as u', 'u.id', '=', 'treasure_maps.to_id')
            ->where(fn ($q) => $q->where('to_id', $me)->orWhere('from_id', $me))->orderByDesc('treasure_maps.id')->limit(40)->get(['treasure_maps.*', 'u.pseudo as to_pseudo']);
        $toGame = fn ($m) => ['id' => (int) $m->id, 'from' => $m->from_pseudo, 'to' => $m->to_pseudo, 'world' => $m->world, 'note' => $m->note, 'map' => json_decode($m->map, true),
            'found' => $m->found_at !== null, 'ends' => (strtotime($m->created_at) + self::DAYS * 86400) * 1000];

        return response()->json(['received' => $rows->where('to_id', $me)->map($toGame)->values(), 'sent' => $rows->where('from_id', $me)->map($toGame)->values()]);
    }

    public function index(Request $request): JsonResponse
    {
        return $this->list((int) $request->user()->id);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'to' => ['required', 'string', 'max:40'],
            'world' => ['required', 'string', 'regex:/^[a-z0-9_]{1,60}$/D'],
            'x' => ['required', 'integer', 'between:-500,500'],
            'z' => ['required', 'integer', 'between:-500,500'],
            'note' => ['nullable', 'string', 'max:80'],
            'gold' => ['nullable', 'integer', 'min:0', 'max:'.self::MAX_GOLD],
            'items' => ['nullable', 'array', 'max:1'],
            'map' => ['required', 'array:cote,reperes,chemin'],
            'map.cote' => ['required', 'array', 'list', 'size:48'],
            'map.cote.*' => ['integer', 'between:0,600'],
            'map.reperes' => ['present', 'array', 'list', 'max:40'],
            'map.reperes.*' => ['array', 'list', 'size:3'],
            'map.reperes.*.*' => ['integer', 'between:-600,600'],
            'map.chemin' => ['required', 'array', 'list', 'between:2,160'],
            'map.chemin.*' => ['array', 'list', 'size:2'],
            'map.chemin.*.*' => ['integer', 'between:-600,600'],
        ] + MailController::itemRules());
        $me = $request->user();
        $items = array_map([MailController::class, 'cleanItem'], $data['items'] ?? []);
        $gold = (int) ($data['gold'] ?? 0);
        if ($gold === 0 && ! $items) {
            return response()->json(['message' => 'Mets quelque chose dans le coffre'], 422);
        }
        if ($stop = Perms::deny($me, 'donner') ?? Perms::denyItems($me, 'donner', $items) ?? ChatFilterController::check($me, (string) ($data['note'] ?? ''), 'lettre')) {
            return $stop;
        }
        $to = User::where('pseudo', trim($data['to']))->whereNull('trashed_at')->first();
        if (! $to || (int) $to->id === (int) $me->id) {
            return response()->json(['message' => 'Écris le pseudo d’un ami'], 422);
        }
        if (DB::table('treasure_maps')->where('from_id', $me->id)->whereNull('found_at')->count() >= self::WAITING) {
            return response()->json(['message' => 'Tu as déjà '.self::WAITING.' trésors qui attendent d’être trouvés'], 422);
        }
        $led = DB::transaction(function () use ($me, $to, $data, $gold, $items) {
            $led = Wallet::pay($me, $gold, items: $items);
            DB::table('treasure_maps')->insert(['from_id' => $me->id, 'from_pseudo' => $me->pseudo, 'to_id' => $to->id, 'world' => $data['world'], 'x' => $data['x'], 'z' => $data['z'],
                'map' => json_encode($data['map']), 'note' => GuestbookController::clean((string) ($data['note'] ?? '')), 'gold' => $gold, 'items' => $items ? json_encode($items) : null,
                'created_at' => now(), 'updated_at' => now()]);

            return $led;
        });
        Realtime::player((int) $to->id, 'poke', ['what' => 'tresor']);

        return response()->json(['led' => $led] + $this->list((int) $me->id)->getData(true), 201);
    }

    /** L'ami creuse : trouvé, ou un indice (plus ou moins chaud). Le contenu arrive par courrier. */
    public function dig(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['world' => ['required', 'string', 'max:60'], 'x' => ['required', 'numeric', 'between:-1000,1000'], 'z' => ['required', 'numeric', 'between:-1000,1000']]);
        $me = (int) $request->user()->id;
        $m = DB::table('treasure_maps')->where('id', $id)->where('to_id', $me)->whereNull('found_at')->first();
        if (! $m) {
            return response()->json(['message' => 'Ce trésor a déjà été trouvé'], 404);
        }
        $far = hypot($data['x'] - $m->x, $data['z'] - $m->z);
        if ($m->world !== $data['world'] || $far > self::NEAR) {
            return response()->json(['found' => false, 'world' => $m->world === $data['world'], 'heat' => $far < 9 ? 3 : ($far < 20 ? 2 : ($far < 45 ? 1 : 0))]);
        }
        // « trouvé » et le courrier ensemble : si l'un échoue, le trésor reste à trouver
        $found = DB::transaction(function () use ($id, $me, $m) {
            $found = DB::table('treasure_maps')->where('id', $id)->whereNull('found_at')->update(['found_at' => now(), 'updated_at' => now()]);
            if ($found) {
                MailController::deliver($me, null, $m->from_pseudo, 'Le trésor que tu as déterré ! '.$m->note, (int) $m->gold, $m->items ? json_decode($m->items, true) : []);
            }

            return $found;
        });
        if ($found && $m->from_id) {
            Realtime::player((int) $m->from_id, 'poke', ['what' => 'tresor']);
        }

        return response()->json(['found' => true, 'gold' => (int) $m->gold] + $this->list($me)->getData(true));
    }

    /** Rend ce qui n'a pas été trouvé à celui qui l'a enterré (ou à l'ami, si l'expéditeur n'a plus de compte). */
    private static function back(object $m, bool $friendGone = false): void
    {
        $to = $m->from_id ?? ($friendGone ? null : $m->to_id);
        if (DB::table('treasure_maps')->where('id', $m->id)->whereNull('found_at')->delete() && $to) {
            MailController::deliver((int) $to, null, 'Le jeu', $m->from_id ? 'Personne n’a trouvé ton trésor : le voici.' : "Un trésor enterré pour toi par {$m->from_pseudo}.", (int) $m->gold, $m->items ? json_decode($m->items, true) : []);
        }
    }

    /** Chaque heure (planificateur) : les trésors de plus de 14 jours. */
    public static function tidy(): void
    {
        foreach (DB::table('treasure_maps')->whereNull('found_at')->where('created_at', '<', now()->subDays(self::DAYS))->limit(100)->get() as $m) {
            DB::transaction(fn () => self::back($m));
        }
        DB::table('treasure_maps')->whereNotNull('found_at')->where('found_at', '<', now()->subDays(30))->delete();
    }

    /** L'ami supprime son compte : les trésors enterrés pour lui reviennent à leur expéditeur (dans la transaction de AccountClosing). */
    public static function removeUser(int $id): void
    {
        foreach (DB::table('treasure_maps')->where('to_id', $id)->whereNull('found_at')->lockForUpdate()->get() as $m) {
            self::back($m, true);
        }
    }
}
