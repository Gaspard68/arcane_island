<?php

namespace App\Http\Controllers;

use App\Support\AdminLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Mur de graffitis de l'Île de départ : 12 × 6 petits carrés de 12 × 12 points. Un carré par joueur et par mois.
 * Le mur repart à blanc chaque mois (heure de Paris) ; les murs d'avant restent visibles en souvenir.
 */
class WallController extends Controller
{
    public const SLOTS = 72;

    public static function month(int $back = 0): int
    {
        return (int) now('Europe/Paris')->startOfMonth()->subMonths($back)->format('Ym');
    }

    private function view(Request $request, int $month): JsonResponse
    {
        $me = (int) $request->user()->id;

        return response()->json([
            'month' => $month, 'now' => self::month(),
            'months' => DB::table('wall_tiles')->where('month', '<', self::month())->distinct()->orderByDesc('month')->limit(24)->pluck('month'),
            'tiles' => DB::table('wall_tiles')->where('month', $month)->orderBy('slot')->get()
                ->map(fn ($t) => ['slot' => (int) $t->slot, 'pseudo' => $t->pseudo, 'pixels' => $t->pixels, 'mine' => (int) $t->user_id === $me]),
        ]);
    }

    public function show(Request $request): JsonResponse
    {
        return $this->view($request, (int) $request->query('month', self::month()));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['slot' => ['required', 'integer', 'min:0', 'max:'.(self::SLOTS - 1)], 'pixels' => ['required', 'regex:/^[0-9a-f]{144}$/D']]);
        $me = $request->user();
        $m = self::month();
        $owner = DB::table('wall_tiles')->where('month', $m)->where('slot', $data['slot'])->value('user_id');
        if ($owner && (int) $owner !== (int) $me->id) {
            return response()->json(['message' => 'Quelqu’un a déjà dessiné ici : choisis un autre carré.'], 409);
        }
        DB::table('wall_tiles')->updateOrInsert(['month' => $m, 'user_id' => $me->id], ['slot' => $data['slot'], 'pseudo' => $me->pseudo, 'pixels' => $data['pixels'], 'created_at' => now(), 'updated_at' => now()]);

        return $this->view($request, $m);
    }

    /** Un admin efface un dessin qui n'a rien à faire là. */
    public function destroy(Request $request, int $slot): JsonResponse
    {
        abort_unless($request->user()->isAdmin(), 403, 'Réservé aux admins.');
        $q = DB::table('wall_tiles')->where('month', self::month())->where('slot', $slot);
        $who = $q->value('pseudo') ?? abort(404, 'Ce carré est vide.');
        $q->delete();
        AdminLog::add($request->user(), 'graffiti_efface', $who);

        return $this->view($request, self::month());
    }
}
