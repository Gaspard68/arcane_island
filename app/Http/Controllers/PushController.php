<?php

namespace App\Http\Controllers;

use App\Support\WebPush;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** 2.221 : abonnement d'un appareil aux vraies notifications (Web Push) et notification à afficher quand le signal arrive. */
class PushController extends Controller
{
    public const MAX_DEVICES = 10;

    public function key(): JsonResponse
    {
        return response()->json(['key' => WebPush::publicKey()]);
    }

    public function subscribe(Request $request): JsonResponse
    {
        $data = $request->validate(['endpoint' => ['required', 'string', 'max:1000', 'url:https']]);
        if (! WebPush::trusted($data['endpoint'])) {
            return response()->json(['message' => 'Ce service de notifications n’est pas accepté.'], 422);
        }
        DB::table('push_subscriptions')->updateOrInsert(['hash' => hash('sha256', $data['endpoint'])], [
            'user_id' => $request->user()->id, 'endpoint' => $data['endpoint'], 'updated_at' => now(), 'created_at' => now(),
        ]);
        $keep = DB::table('push_subscriptions')->where('user_id', $request->user()->id)->orderByDesc('updated_at')->orderByDesc('id')->limit(self::MAX_DEVICES)->pluck('id');
        DB::table('push_subscriptions')->where('user_id', $request->user()->id)->whereNotIn('id', $keep)->delete(); // les plus vieux appareils sont oubliés

        return response()->json(['ok' => true]);
    }

    public function unsubscribe(Request $request): JsonResponse
    {
        $data = $request->validate(['endpoint' => ['required', 'string', 'max:1000']]);
        DB::table('push_subscriptions')->where('hash', hash('sha256', $data['endpoint']))->where('user_id', $request->user()->id)->delete();

        return response()->json(['ok' => true]);
    }

    /** Appelé par le service worker de l'appareil : la dernière notification pas encore vue (l'adresse d'abonnement sert de clé secrète). */
    public function latest(Request $request): JsonResponse
    {
        $data = $request->validate(['endpoint' => ['required', 'string', 'max:1000']]);
        $uid = DB::table('push_subscriptions')->where('hash', hash('sha256', $data['endpoint']))->value('user_id');
        $n = $uid ? DB::table('player_notifications')->where('user_id', $uid)->whereNull('seen_at')->where('created_at', '>', now()->subDay())->orderByDesc('id')->first() : null;

        return response()->json(['notification' => $n ? [
            'id' => (int) $n->id,
            'title' => trim(($n->emoji ? $n->emoji.' ' : '').($n->title ?: 'Arcane Island')),
            'body' => $n->text,
        ] : null]);
    }
}
