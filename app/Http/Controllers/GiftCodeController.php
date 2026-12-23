<?php

namespace App\Http\Controllers;

use App\Support\AdminLog;
use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Codes cadeaux : un admin choisit un code (ex. NOEL2026), ce qu'il donne et la date limite.
 * Chaque joueur le tape une seule fois ; le cadeau arrive par le même chemin que ceux du panneau « Donner » (admin_gifts).
 */
class GiftCodeController extends Controller
{
    /** Majuscules, sans espaces ni tirets : « noel 2026 » et « NOEL-2026 » sont le même code. */
    public static function norm(string $code): string
    {
        return preg_replace('/[^A-Z0-9]/', '', mb_strtoupper(strtr(mb_strtolower($code), ['é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'à' => 'a', 'â' => 'a', 'î' => 'i', 'ï' => 'i', 'ô' => 'o', 'û' => 'u', 'ù' => 'u', 'ç' => 'c'])));
    }

    private function admin(Request $request): void
    {
        abort_unless($request->user()->isAdmin(), 403, 'Réservé aux admins.');
    }

    private function list(): JsonResponse
    {
        return response()->json(['codes' => DB::table('gift_codes')->orderByDesc('id')->limit(50)->get()->map(fn ($c) => [
            'id' => (int) $c->id, 'code' => $c->code, 'gold' => (float) $c->gold, 'power' => (int) $c->power, 'items' => json_decode($c->items ?? '[]', true),
            'note' => $c->note, 'max_uses' => $c->max_uses, 'uses' => (int) $c->uses, 'by' => $c->by_pseudo,
            'ends_at' => Carbon::parse($c->ends_at)->getTimestampMs(), 'on' => self::open($c),
        ])]);
    }

    private static function open(object $c): bool
    {
        return ! $c->stopped_at && Carbon::parse($c->ends_at)->isFuture() && ($c->max_uses === null || $c->uses < $c->max_uses);
    }

    public function index(Request $request): JsonResponse
    {
        $this->admin($request);

        return $this->list();
    }

    public function store(Request $request): JsonResponse
    {
        $this->admin($request);
        $data = $request->validate([
            'code' => ['required', 'string', 'max:40'],
            'ends_at' => ['required', 'integer'], // date limite, en millisecondes
            'max_uses' => ['nullable', 'integer', 'min:1', 'max:1000000'],
        ]);
        [$gift, $items] = AdminController::giftData($request);
        $code = self::norm($data['code']);
        $ends = Carbon::createFromTimestampMs($data['ends_at']);
        if (strlen($code) < 4 || strlen($code) > 24) {
            return response()->json(['message' => 'Le code doit avoir entre 4 et 24 lettres ou chiffres.'], 422);
        }
        if ($ends->isPast() || $ends->gt(now()->addYears(2))) {
            return response()->json(['message' => 'Choisis une date limite dans le futur (2 ans au plus).'], 422);
        }
        if ($gift['gold'] + $gift['power'] <= 0 && ! $items) {
            return response()->json(['message' => 'Choisis au moins une chose à donner.'], 422);
        }
        if (DB::table('gift_codes')->where('code', $code)->exists()) {
            return response()->json(['message' => 'Ce code existe déjà : choisis-en un autre.'], 409);
        }
        DB::table('gift_codes')->insert(['code' => $code, 'gold' => $gift['gold'], 'power' => $gift['power'], 'items' => json_encode($items),
            'note' => trim($gift['note'] ?? '') ?: null, 'max_uses' => $data['max_uses'] ?? null, 'by_pseudo' => $request->user()->pseudo,
            'ends_at' => $ends, 'created_at' => now(), 'updated_at' => now()]);
        AdminLog::add($request->user(), 'code_cadeau', $code, ['argent' => $gift['gold'], 'force' => $gift['power'], 'objets' => count($items), 'fin' => $ends->toIso8601String()]);

        return $this->list()->setStatusCode(201);
    }

    /** Arrêter un code avant sa date limite. */
    public function stop(Request $request, int $id): JsonResponse
    {
        $this->admin($request);
        $c = DB::table('gift_codes')->find($id) ?? abort(404, 'Code introuvable.');
        DB::table('gift_codes')->where('id', $id)->whereNull('stopped_at')->update(['stopped_at' => now(), 'updated_at' => now()]);
        AdminLog::add($request->user(), 'code_cadeau_stop', $c->code);

        return $this->list();
    }

    /** Un joueur tape un code. */
    public function redeem(Request $request): JsonResponse
    {
        $data = $request->validate(['code' => ['required', 'string', 'max:40']]);
        $me = $request->user();

        return DB::transaction(function () use ($me, $data) {
            $c = DB::table('gift_codes')->where('code', self::norm($data['code']))->lockForUpdate()->first();
            if (! $c) {
                return response()->json(['message' => 'Ce code n’existe pas : vérifie les lettres.'], 404);
            }
            if (DB::table('gift_code_uses')->where('code_id', $c->id)->where('user_id', $me->id)->exists()) {
                return response()->json(['message' => 'Tu as déjà pris ce cadeau.'], 409);
            }
            if (! self::open($c)) {
                return response()->json(['message' => 'Trop tard : ce code est terminé.'], 410);
            }
            DB::table('gift_code_uses')->insert(['code_id' => $c->id, 'user_id' => $me->id, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('gift_codes')->where('id', $c->id)->increment('uses');
            DB::table('admin_gifts')->insert(['user_id' => $me->id, 'gold' => $c->gold, 'power' => $c->power, 'items' => $c->items === '[]' ? null : $c->items,
                'take' => false, 'from_pseudo' => $c->by_pseudo, 'note' => $c->note ?? 'Code '.$c->code, 'created_at' => now(), 'updated_at' => now()]);
            Realtime::player((int) $me->id, 'poke', ['what' => 'gift']);

            return response()->json(['ok' => true, 'code' => $c->code]);
        }, 5); // réessaie si deux joueurs écrivent au même instant
    }
}
