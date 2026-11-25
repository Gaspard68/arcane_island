<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Joueurs invités (sans compte) : ils se signalent de temps en temps pour apparaître dans le tableau des admins. */
class GuestController extends Controller
{
    public function ping(Request $request): JsonResponse
    {
        $data = $request->validate([
            'key' => ['required', 'string', 'regex:/^[A-Za-z0-9-]{16,40}$/'],
            'level' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'gold' => ['nullable', 'numeric', 'min:0', 'max:1000000000000000'],
            'power' => ['nullable', 'integer', 'min:0', 'max:1000000000000000'],
            'world' => ['nullable', 'string', 'max:60'],
            'device' => ['nullable', 'in:pc,mobile'],
        ]);
        $now = now();
        $g = DB::table('guests')->where('key', $data['key'])->first();
        $fields = [
            'level' => (int) ($data['level'] ?? 1), 'gold' => (float) ($data['gold'] ?? 0), 'power' => (int) ($data['power'] ?? 0),
            'world' => $data['world'] ?? null, 'device' => $data['device'] ?? null, 'last_seen_at' => $now, 'updated_at' => $now,
        ];
        if ($g) {
            // temps de jeu : on compte l'écart depuis le dernier signal (au plus 2 minutes, sinon c'était une pause)
            $gap = $g->last_seen_at ? $now->getTimestamp() - strtotime($g->last_seen_at) : 0;
            $fields['playtime'] = $g->playtime + max(0, min(120, $gap));
            DB::table('guests')->where('id', $g->id)->update($fields);
            $id = $g->id;
        } else {
            $id = DB::table('guests')->insertGetId($fields + ['key' => $data['key'], 'playtime' => 0, 'created_at' => $now]);
            if (random_int(1, 50) === 1) {
                DB::table('guests')->where('last_seen_at', '<', $now->copy()->subDays(90))->delete(); // ménage : invités disparus depuis 3 mois
            }
        }

        return response()->json(['ok' => true, 'n' => $id]);
    }
}
