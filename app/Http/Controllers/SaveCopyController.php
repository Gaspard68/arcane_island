<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AdminLog;
use App\Support\SaveRead;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Copie de ma partie : le joueur télécharge un fichier, et seul un roi peut s'en servir.
 * Contre la triche : le serveur signe le fichier (une seule lettre changée et il est refusé), la copie vient de la partie du serveur et pas du jeu,
 * elle ne marche que pour le compte qui l'a faite, et le roi voit ce que le joueur a donné, vendu ou payé depuis, avant de décider.
 */
class SaveCopyController extends Controller
{
    private const MAX = 6_000_000;

    /** Le joueur télécharge sa copie. */
    public function show(Request $request): JsonResponse
    {
        $me = $request->user();
        abort_if($me->playedByAdmin(), 403, 'Seul le joueur peut copier sa partie.');
        $save = $me->gameSave()->first();
        abort_unless($save, 404, 'Ta partie n’est pas encore enregistrée en ligne.');
        $c = ['jeu' => 'arcane-island', 'v' => 1, 'compte' => (int) $me->id, 'pseudo' => $me->pseudo, 'date' => now()->getTimestamp(), 'led' => (int) $save->led, 'partie' => (string) $save->data];

        return response()->json($c + ['signature' => self::sign($c)]);
    }

    /** Un roi ouvre une copie : est-elle vraie, à qui est-elle, et que s'est-il passé depuis ? */
    public function check(Request $request): JsonResponse
    {
        [$me, $u, $c, $s] = $this->read($request);
        $cur = $u->gameSave()->first();
        $now = json_decode((string) $cur?->data, true) ?: [];
        $since = now()->setTimestamp($c['date']);
        $mails = DB::table('mails')->where('from_user_id', $u->id)->where('created_at', '>=', $since)->get(['gold', 'items']);
        $facts = fn (array $x) => ['level' => (int) ($x['level'] ?? 0), 'gold' => SaveRead::num($x['gold'] ?? 0), 'power' => SaveRead::num($x['power'] ?? 0), 'weapons' => count((array) ($x['weapons'] ?? [])),
            'mounts' => array_sum(array_map(fn ($b) => count((array) $b), (array) ($x['boxes'] ?? []))), 'pets' => count((array) ($x['pets'] ?? []))];

        return response()->json(['pseudo' => $u->pseudo, 'date' => $since->toIso8601String(), 'copy' => $facts($s), 'now' => $facts($now),
            'payments' => max(0, (int) ($cur?->led ?? 0) - $c['led']), // ce qu'il a payé, vendu ou donné depuis : le remettre le lui rendrait
            'mails' => $mails->count(), 'mail_gold' => (int) $mails->sum('gold'), 'mail_items' => $mails->sum(fn ($m) => count((array) json_decode((string) $m->items, true))),
            'reset' => isset($now['_reset']) && ! isset($s['_reset']), 'allowed' => $this->allowed($me, $u)]);
    }

    /** Le roi remet cette copie (la partie d'aujourd'hui est gardée dans « Sauvegardes d'avant »). */
    public function restore(Request $request): JsonResponse
    {
        [$me, $u, $c] = $this->read($request);
        if (! $this->allowed($me, $u)) {
            return response()->json(['message' => 'Impossible sur le compte de '.$u->pseudo.'.'], 403);
        }
        $t = app(AdminPlusController::class)->putBack($me, $u, $c['partie']);
        AdminLog::add($me, 'copie_remise', $u->pseudo, ['du' => now()->setTimestamp($c['date'])->toDateTimeString()]);

        return response()->json(['ok' => true, 'pseudo' => $u->pseudo, 'restore' => $t]);
    }

    private function allowed(User $me, User $u): bool
    {
        return $u->id !== $me->id && ! $u->isRoot() && (! $u->isOwner() || $me->isRoot());
    }

    /** @return array{0: User, 1: User, 2: array<string, mixed>, 3: array<string, mixed>} le roi, le joueur, la copie, sa partie */
    private function read(Request $request): array
    {
        $me = $request->user();
        abort_unless($me->isOwner(), 403, 'Réservé aux rois.');
        $c = json_decode($request->validate(['copie' => ['required', 'string', 'max:'.self::MAX]])['copie'], true);
        $ok = is_array($c) && is_string($c['signature'] ?? null) && is_int($c['compte'] ?? null) && is_int($c['date'] ?? null) && is_int($c['led'] ?? null) && is_string($c['partie'] ?? null);
        abort_unless($ok, 422, 'Ce fichier n’est pas une copie de partie.');
        abort_unless(hash_equals(self::sign($c), $c['signature']), 422, 'Ce fichier a été modifié : il ne peut pas servir.');
        $u = User::find($c['compte']);
        abort_unless($u, 404, 'Le compte de cette copie n’existe plus.');

        return [$me, $u, $c, (array) json_decode($c['partie'], true)];
    }

    private static function sign(array $c): string
    {
        return hash_hmac('sha256', implode('|', ['copie1', $c['compte'], $c['date'], $c['led'], hash('sha256', $c['partie'])]), (string) config('app.key'));
    }
}
