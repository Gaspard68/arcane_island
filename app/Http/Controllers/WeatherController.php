<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Météo choisie par un admin : elle s'applique à tous les joueurs (surface, sous l'eau, espace, saison).
 * La météo automatique revient quand l'admin remet « Automatique », se déconnecte, n'est plus admin,
 * ou ferme le jeu (plus de signal depuis ALIVE_MS).
 */
class WeatherController extends Controller
{
    public const ALIVE_MS = 75_000;

    public const FIELDS = ['air', 'eau', 'espace', 'season'];

    public function show(): JsonResponse
    {
        return response()->json(['weather' => self::current()])->header('Cache-Control', 'no-store');
    }

    public function set(Request $request): JsonResponse
    {
        $me = $request->user();
        abort_unless($me->isAdmin(), 403, 'Seuls les admins peuvent changer la météo.');
        $data = $request->validate([
            'env' => ['required', 'in:air,eau,espace,season'],
            'kind' => ['nullable', 'string', 'max:255', 'regex:/^[a-z_]+(\+[a-z_]+)*$/'], // toutes les météos peuvent se combiner
        ]);
        $fields = array_intersect_key(self::current() ?? [], array_flip(self::FIELDS)) + array_fill_keys(self::FIELDS, null);
        $fields[$data['env']] = $data['kind'] ?? null;
        DB::table('world_weather')->delete();
        if (array_filter($fields)) {
            DB::table('world_weather')->insert($fields + [
                'id' => 1, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'seen_at' => MultiplayerController::nowMs(),
                'created_at' => now(), 'updated_at' => now(),
            ]);
        }

        return $this->show();
    }

    /** signal de l'admin qui a choisi la météo, tant qu'il joue */
    public function ping(Request $request): JsonResponse
    {
        DB::table('world_weather')->where('user_id', $request->user()->id)->update(['seen_at' => MultiplayerController::nowMs()]);

        return $this->show();
    }

    /** l'admin se déconnecte : sa météo s'arrête tout de suite */
    public static function clearFor(User $user): void
    {
        DB::table('world_weather')->where('user_id', $user->id)->delete();
    }

    /** @return array<string, string|null>|null */
    public static function current(): ?array
    {
        $row = DB::table('world_weather')->first();
        if (! $row) {
            return null;
        }
        if ($row->seen_at < MultiplayerController::nowMs() - self::ALIVE_MS || ! User::find($row->user_id)?->isAdmin()) {
            DB::table('world_weather')->delete();

            return null;
        }

        return ['air' => $row->air, 'eau' => $row->eau, 'espace' => $row->espace, 'season' => $row->season, 'by' => $row->pseudo];
    }
}
