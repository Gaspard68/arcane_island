<?php

namespace App\Http\Controllers;

use App\Support\AdminLog;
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
        $a = DB::table('announcements')->where('expires_at', '>', now())->orderByDesc('id')->first();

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
        ]);
        $text = trim(preg_replace('/\s+/u', ' ', $data['text']));
        $id = DB::table('announcements')->insertGetId([
            'user_id' => $me->id, 'pseudo' => $me->pseudo, 'sender' => $data['sender'], 'text' => $text,
            'expires_at' => now()->addMinutes($data['minutes'] ?? 5), 'created_at' => now(), 'updated_at' => now(),
        ]);
        DB::table('announcements')->where('expires_at', '<', now()->subDay())->delete();
        AdminLog::add($me, 'annonce', null, ['texte' => $text, 'de' => $data['sender'] === 'admins' ? 'les admins' : 'le jeu']);

        return response()->json(['ok' => true, 'id' => $id], 201);
    }

    /** Arrêter l'annonce en cours (admins). */
    public function stop(Request $request): JsonResponse
    {
        $me = $request->user();
        abort_unless($me && $me->isAdmin(), 403, 'Commande réservée aux admins du jeu.');
        $n = DB::table('announcements')->where('expires_at', '>', now())->update(['expires_at' => now()]);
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
