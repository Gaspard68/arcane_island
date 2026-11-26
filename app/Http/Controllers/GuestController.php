<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Lottery;

/** Joueurs invités (sans compte) : ils se signalent de temps en temps pour apparaître dans le tableau des admins. */
class GuestController extends Controller
{
    /** 2.66 : pendant qu'un admin le regarde, le jeu de l'invité envoie sa position et son état ;
     *  2.71 : il envoie aussi sa partie quand elle change, et reçoit les ordres du roi */
    public function live(Request $request): JsonResponse
    {
        $data = $request->validate([
            'key' => ['required', 'string', 'regex:/^[A-Za-z0-9-]{16,40}$/'],
            'st' => ['required', 'array'],
            'save' => ['nullable', 'array'],
        ]);
        $g = DB::table('guests')->where('key', $data['key'])->first(['id', 'watch_until']);
        if (! $g || ! $g->watch_until || strtotime($g->watch_until) <= time()) {
            return response()->json(['watch' => false]);
        }
        $fields = ['last_seen_at' => now()];
        $json = json_encode($data['st']);
        if ($json !== false && strlen($json) <= 8000) {
            $fields['live'] = $json;
            $fields['live_t'] = (int) floor(microtime(true) * 1000);
        }
        if (! empty($data['save'])) {
            $sv = json_encode($data['save']);
            if ($sv !== false && strlen($sv) <= 600_000) {
                $fields['save'] = $sv;
                $fields['save_at'] = now();
            }
        }
        DB::table('guests')->where('id', $g->id)->update($fields);

        return DB::transaction(function () use ($g) {
            $cmds = DB::table('guest_cmds')->where('guest_id', $g->id)->orderBy('id')->lockForUpdate()->get();
            if ($cmds->isNotEmpty()) {
                DB::table('guest_cmds')->whereIn('id', $cmds->pluck('id'))->delete();
            }

            return response()->json(['watch' => true, 'cmds' => $cmds->map(fn ($c) => json_decode($c->cmd, true))->values()]);
        });
    }

    public function ping(Request $request): JsonResponse
    {
        $data = $request->validate([
            'key' => ['required', 'string', 'regex:/^[A-Za-z0-9-]{16,40}$/'],
            'level' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'gold' => ['nullable', 'numeric', 'min:0', 'max:1000000000000000'],
            'power' => ['nullable', 'integer', 'min:0', 'max:1000000000000000'],
            'world' => ['nullable', 'string', 'max:60'],
            'device' => ['nullable', 'in:pc,mobile'],
            'v' => ['nullable', 'string', 'regex:/^\d{1,2}\.\d{1,3}(\.\d{1,4})?$/'], // version de son jeu (« 2.75 » ou, avec semantic-release, « 2.76.0 »)
            'save' => ['nullable', 'array'], // 2.64 : copie de sa partie, pour que les admins puissent l'ouvrir
            'ack' => ['nullable', 'array', 'max:200'], // 2.75 : cadeaux bien reçus (son jeu confirme)
            'ack.*' => ['integer'],
        ]);
        $now = now();
        $g = DB::table('guests')->where('key', $data['key'])->first();
        $fields = [
            'level' => (int) ($data['level'] ?? 1), 'gold' => (float) ($data['gold'] ?? 0), 'power' => (int) ($data['power'] ?? 0),
            'world' => $data['world'] ?? null, 'device' => $data['device'] ?? null, 'last_seen_at' => $now, 'updated_at' => $now,
            'version' => $data['v'] ?? null,
        ];
        if (! empty($data['save']) && ! ($g && $g->pending_save)) { // 2.75 : sa vieille partie n'écrase pas celle qu'un admin vient de lui renvoyer
            $json = json_encode($data['save']);
            if ($json !== false && strlen($json) <= 600_000) {
                $fields['save'] = $json;
                $fields['save_at'] = $now;
            }
        }
        if ($g) {
            // temps de jeu : on compte l'écart depuis le dernier signal (au plus 2 minutes, sinon c'était une pause)
            $gap = $g->last_seen_at ? $now->getTimestamp() - strtotime($g->last_seen_at) : 0;
            $fields['playtime'] = $g->playtime + max(0, min(120, $gap));
            DB::table('guests')->where('id', $g->id)->update($fields);
            $id = $g->id;
        } else {
            $id = DB::table('guests')->insertGetId($fields + ['key' => $data['key'], 'playtime' => 0, 'created_at' => $now]);
            Lottery::odds(1, 50)->winner(function () use ($now) {
                DB::table('guests')->where('last_seen_at', '<', $now->copy()->subDays(90))->delete(); // ménage : invités disparus depuis 3 mois
            })->choose();
        }

        // 2.64 : cadeaux des admins et partie modifiée par un admin (une seule fois)
        // 2.75 : à partir de la 2.75, un cadeau n'est marqué reçu que quand son jeu le confirme (rien ne se perd si la réponse se perd)
        $ackMode = isset($data['v']) && version_compare($data['v'], '2.75', '>=');
        $ack = array_map('intval', $data['ack'] ?? []);

        return DB::transaction(function () use ($id, $ackMode, $ack) {
            if ($ackMode && $ack) {
                DB::table('guest_gifts')->where('guest_id', $id)->whereIn('id', $ack)->whereNull('claimed_at')->update(['claimed_at' => now(), 'updated_at' => now()]);
            }
            $gifts = DB::table('guest_gifts')->where('guest_id', $id)->whereNull('claimed_at')->orderBy('id')->lockForUpdate()->get();
            if ($gifts->isNotEmpty() && ! $ackMode) {
                DB::table('guest_gifts')->whereIn('id', $gifts->pluck('id'))->update(['claimed_at' => now(), 'updated_at' => now()]);
            }
            $row = DB::table('guests')->where('id', $id)->lockForUpdate()->first(['pending_save', 'pending_by']);
            $replace = null;
            if ($row && $row->pending_save) {
                $replace = ['save' => json_decode($row->pending_save, true), 'by' => $row->pending_by];
                DB::table('guests')->where('id', $id)->update(['pending_save' => null, 'pending_by' => null]);
            }
            $out = ['ok' => true, 'n' => $id];
            $w = DB::table('guests')->where('id', $id)->value('watch_until');
            if ($w && strtotime($w) > time()) {
                $out['watch'] = true; // 2.66 : un admin le regarde : son jeu envoie sa position toutes les secondes
            }
            if ($ackMode) { // un cadeau à la fois, avec son numéro
                if ($gifts->isNotEmpty()) {
                    $out['gift_list'] = $gifts->map(fn ($g) => ['id' => (int) $g->id, 'take' => (bool) $g->take] + AdminController::giftSum(collect([$g])))->values();
                }
                if ($replace) {
                    $out['replace'] = $replace;
                }

                return response()->json($out);
            }
            $give = $gifts->where('take', false);
            if ($give->isNotEmpty()) {
                $out['gifts'] = AdminController::giftSum($give);
            }
            $takes = $gifts->where('take', true);
            if ($takes->isNotEmpty()) {
                $out['takes'] = AdminController::giftSum($takes); // 2.72 : ce qu'un admin lui retire
            }
            if ($replace) {
                $out['replace'] = $replace;
            }

            return response()->json($out);
        });
    }
}
