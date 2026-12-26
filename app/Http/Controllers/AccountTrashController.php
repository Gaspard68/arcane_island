<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AccountTrash;
use App\Support\AdminLog;
use App\Support\FindPlayer;
use App\Support\SaveRead;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

/** Corbeille des comptes : le joueur change d'avis, ou un roi remet le compte (App\Support\AccountTrash). */
class AccountTrashController extends Controller
{
    /** Le joueur a supprimé son compte lui-même et veut le retrouver : pseudo et mot de passe, comme pour se connecter. */
    public function resume(Request $request): JsonResponse
    {
        $data = $request->validate(['pseudo' => ['required', 'string', 'max:32'], 'password' => ['required', 'string', 'max:100']]);
        $u = User::where('pseudo', $data['pseudo'])->first();
        if (! $u || ! Hash::check($data['password'], $u->password)) {
            return response()->json(['message' => 'Pseudo ou mot de passe incorrect'], 422);
        }
        if ($u->trashed_at && $u->trashed_by === null) {
            AccountTrash::back($u);
        }

        return app(GameAccountController::class)->login($request);
    }

    /** La liste pour les rois. */
    public function index(Request $request): JsonResponse
    {
        $this->king($request);
        $rows = User::whereNotNull('trashed_at')->orderByDesc('trashed_at')->limit(200)->get()->map(function (User $u) {
            $s = json_decode((string) $u->gameSave()->value('data'), true);

            return ['pseudo' => $u->pseudo, 'by' => $u->trashed_by, 'reason' => $u->trashed_by ? $u->delete_reason : null, 'at' => $u->trashed_at->toIso8601String(),
                'ends' => AccountTrash::ends($u)->toIso8601String(), 'level' => (int) ($s['level'] ?? 0), 'gold' => SaveRead::num($s['gold'] ?? 0)];
        });

        return response()->json(['accounts' => $rows, 'days' => AccountTrash::DAYS]);
    }

    /** Un roi rend le compte à nouveau utilisable. */
    public function restore(Request $request, string $pseudo): JsonResponse
    {
        $me = $this->king($request);
        $u = FindPlayer::exact($pseudo);
        if (! $u->trashed_at) {
            return response()->json(['message' => 'Ce compte n’est pas dans la corbeille.'], 422);
        }
        if ($u->isOwner() && ! $me->isRoot()) {
            return response()->json(['message' => 'Seul '.config('services.game.owner').' peut remettre le compte d’un roi.'], 403);
        }
        AccountTrash::back($u);
        AdminLog::add($me, 'compte_remis', $u->pseudo);

        return response()->json(['ok' => true, 'pseudo' => $u->pseudo]);
    }

    private function king(Request $request): User
    {
        abort_unless($request->user()->isOwner(), 403, 'Réservé aux rois.');

        return $request->user();
    }
}
