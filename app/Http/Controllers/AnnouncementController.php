<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AdminLog;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * 2.191 : annonce en grand sur l'écran de tous les joueurs (invités compris).
 * Un admin choisit si elle vient « du jeu » (Arcane Island) ou « des admins ». Le jeu la lit toutes les 20 s.
 * 2.191 aussi : le journal des actions admin, lu seulement par Gaspard et les rois.
 */
class AnnouncementController extends Controller
{
    /** La dernière annonce encore valable (public). */
    public function show(): JsonResponse
    {
        $a = DB::table('announcements')->where('expires_at', '>', now())
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now())) // liste 6 : une annonce programmée attend son heure
            ->orderByDesc('id')->first();

        return response()->json(['announcement' => $a ? [
            'id' => (int) $a->id,
            'text' => $a->text,
            'from' => $a->sender === 'admins' ? 'Les admins' : 'Arcane Island',
            'sender' => $a->sender,
        ] : null]);
    }

    /** Envoyer une annonce (admins). */
    public function store(Request $request): JsonResponse
    {
        $me = $request->user();
        abort_unless($me && $me->isAdmin(), 403, 'Commande réservée aux admins du jeu.');
        $data = $request->validate([
            'text' => ['required', 'string', 'min:2', 'max:200'],
            'sender' => ['required', 'in:jeu,admins'],
            'minutes' => ['nullable', 'integer', 'min:1', 'max:60'],
            'at' => ['nullable', 'date', 'after:now', 'before:+31 days'], // liste 6 : annonce programmée
        ]);
        $text = trim(preg_replace('/\s+/u', ' ', $data['text']));
        $start = isset($data['at']) ? Carbon::parse($data['at'])->utc() : null;
        $id = self::publish($me, $text, $data['sender'], $data['minutes'] ?? 5, $start);

        return response()->json(['ok' => true, 'id' => $id, 'starts_at' => $start?->toIso8601String()], 201);
    }

    /** Met l'annonce en ligne. $writer : le roi qui l'a écrite, quand un autre l'a relue. */
    public static function publish(User $me, string $text, string $sender, int $minutes, ?Carbon $start = null, ?string $writer = null): int
    {
        $id = DB::table('announcements')->insertGetId([
            'user_id' => $me->id, 'pseudo' => $me->pseudo, 'sender' => $sender, 'text' => $text, 'starts_at' => $start,
            'expires_at' => ($start ?? now())->copy()->addMinutes($minutes), 'created_at' => now(), 'updated_at' => now(),
        ]);
        DB::table('announcements')->where('expires_at', '<', now()->subDay())->delete();
        AdminLog::add($me, $start ? 'annonce_programmee' : 'annonce', null, array_filter(['texte' => $text, 'de' => $sender === 'admins' ? 'les admins' : 'le jeu', 'a' => $start?->toIso8601String(), 'ecrit_par' => $writer]));

        return $id;
    }

    /** Liste 6 : les annonces programmées qui n'ont pas encore commencé (admins). */
    public function planned(Request $request): JsonResponse
    {
        $me = $request->user();
        abort_unless($me && $me->isAdmin(), 403, 'Commande réservée aux admins du jeu.');
        $rows = DB::table('announcements')->where('starts_at', '>', now())->orderBy('starts_at')->limit(50)->get()->map(fn ($a) => [
            'id' => (int) $a->id, 'text' => $a->text, 'sender' => $a->sender, 'by' => $a->pseudo,
            'starts_at' => Carbon::parse($a->starts_at)->toIso8601String(),
            'minutes' => (int) round(Carbon::parse($a->starts_at)->diffInMinutes(Carbon::parse($a->expires_at))),
        ]);

        return response()->json(['planned' => $rows]);
    }

    /** Liste 6 : annuler une annonce programmée (admins). */
    public function cancel(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        abort_unless($me && $me->isAdmin(), 403, 'Commande réservée aux admins du jeu.');
        $a = DB::table('announcements')->where('id', $id)->where('starts_at', '>', now())->first();
        abort_unless($a, 404, 'Cette annonce programmée n’existe plus (elle a peut-être déjà commencé).');
        DB::table('announcements')->where('id', $id)->delete();
        AdminLog::add($me, 'annonce_annulee', null, ['texte' => $a->text]);

        return response()->json(['ok' => true]);
    }

    /** Arrêter l'annonce en cours (admins). */
    public function stop(Request $request): JsonResponse
    {
        $me = $request->user();
        abort_unless($me && $me->isAdmin(), 403, 'Commande réservée aux admins du jeu.');
        $n = DB::table('announcements')->where('expires_at', '>', now())
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))->update(['expires_at' => now()]); // les annonces programmées restent
        if ($n) {
            AdminLog::add($me, 'annonce_stop');
        }

        return response()->json(['ok' => true, 'stopped' => $n]);
    }

    /** Journal des actions admin : Gaspard et les rois seulement. */
    public function journal(Request $request): JsonResponse
    {
        $me = $request->user();
        abort_unless($me && $me->isOwner(), 403, 'Réservé aux rois.');
        $rows = DB::table('admin_logs')->orderByDesc('id')->limit(300)->get()->map(fn ($r) => [
            'id' => (int) $r->id, 'actor' => $r->actor, 'action' => $r->action, 'target' => $r->target,
            'details' => $r->details ? json_decode($r->details, true) ?? $r->details : null, 'at' => $r->created_at,
        ]);

        return response()->json(['logs' => $rows]);
    }
}
