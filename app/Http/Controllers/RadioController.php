<?php

namespace App\Http\Controllers;

use App\Support\Realtime;
use App\Support\ServerSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** La radio de l'île : une file de musiques dédicacées. Tous ceux qui écoutent entendent la même au même moment. */
class RadioController extends Controller
{
    public const PLAY_MS = 90_000;

    public const QUEUE = 10;

    public function show(): JsonResponse
    {
        $now = MultiplayerController::nowMs();

        return response()->json(['now' => $now, 'list' => DB::table('radio_plays')->where('ends_ms', '>', $now)->orderBy('starts_ms')->get()->map(fn ($r) => [
            'id' => (int) $r->id, 'by' => $r->pseudo, 'style' => $r->style, 'to' => $r->to_pseudo, 'message' => $r->message, 'starts' => (int) $r->starts_ms, 'ends' => (int) $r->ends_ms,
        ])]);
    }

    private static function tell(): void
    {
        foreach (array_chunk(ServerSettings::online()->pluck('user_id')->all(), 90) as $some) {
            Realtime::poke($some, 'radio');
        }
    }

    /** Dédicacer une musique : elle passe après celles qui attendent déjà (une seule à la fois par joueur). */
    public function store(Request $request): JsonResponse
    {
        $d = $request->validate(['style' => ['required', 'string', 'regex:/^[a-zA-Z0-9_]{1,20}$/'], 'to' => ['nullable', 'string', 'max:32'], 'message' => ['nullable', 'string', 'max:80']]);
        $me = $request->user();
        $now = MultiplayerController::nowMs();
        $to = trim((string) ($d['to'] ?? ''));
        $friend = $to === '' ? null : DB::table('users')->where('pseudo', $to)->value('pseudo');
        if ($to !== '' && ! $friend) {
            return response()->json(['message' => 'Ce joueur n’existe pas.'], 404);
        }
        $wait = DB::table('radio_plays')->where('ends_ms', '>', $now)->get();
        if ($wait->contains('user_id', $me->id)) {
            return response()->json(['message' => 'Ta musique passe déjà ou attend son tour.'], 409);
        }
        if ($wait->count() >= self::QUEUE) {
            return response()->json(['message' => 'La file est pleine : réessaie dans quelques minutes.'], 409);
        }
        if ($stop = ChatFilterController::check($me, (string) ($d['message'] ?? ''), 'mot')) {
            return $stop;
        }
        $at = max($now + 1500, (int) $wait->max('ends_ms'));
        DB::table('radio_plays')->insert([
            'user_id' => $me->id, 'pseudo' => $me->pseudo, 'style' => $d['style'], 'to_pseudo' => $friend, 'message' => GuestbookController::clean((string) ($d['message'] ?? '')),
            'starts_ms' => $at, 'ends_ms' => $at + self::PLAY_MS, 'created_at' => now(), 'updated_at' => now(),
        ]);
        self::tell();

        return $this->show();
    }

    /** Celui qui l'a mise (ou un aide-admin) enlève une musique : les suivantes avancent. */
    public function drop(Request $request, int $id): JsonResponse
    {
        $r = DB::table('radio_plays')->find($id) ?? abort(404, 'Cette musique est déjà finie.');
        abort_unless((int) $r->user_id === (int) $request->user()->id || $request->user()->isMod(), 403, 'Ce n’est pas ta musique.');
        $gap = max(0, (int) $r->ends_ms - max(MultiplayerController::nowMs(), (int) $r->starts_ms));
        DB::table('radio_plays')->where('id', $id)->delete();
        DB::table('radio_plays')->where('starts_ms', '>=', $r->ends_ms)->update(['starts_ms' => DB::raw('starts_ms - '.$gap), 'ends_ms' => DB::raw('ends_ms - '.$gap)]);
        self::tell();

        return $this->show();
    }
}
