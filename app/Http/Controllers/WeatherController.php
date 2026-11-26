<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Météo choisie par un admin : elle ne vaut que pour la session multijoueur où il joue
 * (surface, sous l'eau, espace, saison, jour ou nuit). Toutes les autres sessions gardent la météo
 * automatique, calculée par le jeu à partir de l'heure du serveur : la même partout, au même moment.
 * La météo automatique revient quand l'admin remet « Automatique », change de session, se déconnecte,
 * n'est plus admin, ou ferme le jeu (plus de signal depuis ALIVE_MS).
 */
class WeatherController extends Controller
{
    public const ALIVE_MS = 75_000;

    public const FIELDS = ['air', 'eau', 'espace', 'season', 'time'];

    /** la météo de la session du joueur connecté (rien pour un invité : il a la météo commune) */
    public function show(Request $request): JsonResponse
    {
        $sid = $request->user('sanctum')?->mp_session_id;

        return response()->json(['weather' => $sid ? self::forSession((int) $sid) : null])->header('Cache-Control', 'no-store');
    }

    public function set(Request $request): JsonResponse
    {
        $me = $request->user();
        abort_unless($me->isAdmin(), 403, 'Seuls les admins peuvent changer la météo.');
        $data = $request->validate([
            'env' => ['required', 'in:air,eau,espace,season,time'],
            // toutes les météos peuvent se combiner ; l'heure : jour ou nuit
            'kind' => ['nullable', 'string', 'max:255', 'regex:/^[a-z_]+(\+[a-z_]+)*$/', ...($request->input('env') === 'time' ? ['in:day,night'] : [])],
        ]);
        $sid = (int) app(MultiplayerController::class)->sessionOf($me)->id;
        $fields = array_intersect_key(self::forSession($sid) ?? [], array_flip(self::FIELDS)) + array_fill_keys(self::FIELDS, null);
        $fields[$data['env']] = $data['kind'] ?? null;
        DB::table('world_weather')->where('session_id', $sid)->delete();
        if (array_filter($fields)) {
            DB::table('world_weather')->insert($fields + [
                'session_id' => $sid, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'seen_at' => MultiplayerController::nowMs(),
                'created_at' => now(), 'updated_at' => now(),
            ]);
        }
        Realtime::pokeSession($sid, 'weather'); // les joueurs de la session la voient changer tout de suite

        return response()->json(['weather' => self::forSession($sid)]);
    }

    /** signal de l'admin qui a choisi la météo de sa session, tant qu'il joue */
    public function ping(Request $request): JsonResponse
    {
        $me = $request->user();
        DB::table('world_weather')->where('user_id', $me->id)->where('session_id', $me->mp_session_id)->update(['seen_at' => MultiplayerController::nowMs()]);

        return $this->show($request);
    }

    /** l'admin se déconnecte ou quitte sa session : sa météo s'arrête tout de suite */
    public static function clearFor(User $user): void
    {
        DB::table('world_weather')->where('user_id', $user->id)->delete();
    }

    /** @return array<string, string|null>|null */
    public static function forSession(int $sessionId): ?array
    {
        $row = DB::table('world_weather')->where('session_id', $sessionId)->first();
        if (! $row) {
            return null;
        }
        $admin = User::find($row->user_id);
        if ($row->seen_at < MultiplayerController::nowMs() - self::ALIVE_MS || ! $admin?->isAdmin() || (int) $admin->mp_session_id !== $sessionId) {
            DB::table('world_weather')->where('id', $row->id)->delete();

            return null;
        }

        return ['air' => $row->air, 'eau' => $row->eau, 'espace' => $row->espace, 'season' => $row->season, 'time' => $row->time, 'by' => $row->pseudo];
    }
}
