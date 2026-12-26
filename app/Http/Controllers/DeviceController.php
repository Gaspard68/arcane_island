<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Devices;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** « Mes appareils » : où mon compte est connecté, et déconnecter un appareil perdu ou prêté. */
class DeviceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $here = (int) $request->user()->currentAccessToken()->id;

        return response()->json(['devices' => $this->mine($request->user())->orderByRaw('id = ? DESC', [$here])->orderByRaw('COALESCE(last_used_at, created_at) DESC')->limit(50)
            ->get(['id', 'name', 'last_used_at', 'created_at'])->map(fn ($t) => [
                'id' => (int) $t->id, 'name' => Devices::label((string) $t->name), 'here' => (int) $t->id === $here,
                'at' => ($t->last_used_at ?? $t->created_at)->toIso8601String(), 'since' => $t->created_at->toIso8601String(),
            ])]);
    }

    /** Déconnecte un appareil. */
    public function destroy(Request $request, int $id): JsonResponse
    {
        abort_if($request->user()->playedByAdmin(), 403, 'Seul le joueur peut déconnecter ses appareils.');
        $this->others($request->user())->where('id', $id)->delete();

        return $this->index($request);
    }

    /** Déconnecte tous les autres appareils. */
    public function destroyOthers(Request $request): JsonResponse
    {
        abort_if($request->user()->playedByAdmin(), 403, 'Seul le joueur peut déconnecter ses appareils.');
        $this->others($request->user())->delete();

        return $this->index($request);
    }

    /** Ses appareils à lui (la visite d'un roi n'en est pas un). */
    private function mine(User $u)
    {
        return $u->tokens()->where('name', 'not like', 'admin:%');
    }

    private function others(User $u)
    {
        return $this->mine($u)->where('id', '!=', $u->currentAccessToken()->id);
    }
}
