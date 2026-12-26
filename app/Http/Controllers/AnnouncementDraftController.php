<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Liste 10 : un roi écrit l'annonce, un autre roi la relit et la valide avant l'envoi à tout le monde. */
class AnnouncementDraftController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return $this->list(ServerController::king($request));
    }

    /** Écrire un brouillon, ou corriger celui d'un autre (il faudra alors que l'autre relise). */
    public function store(Request $request, ?int $id = null): JsonResponse
    {
        $me = ServerController::king($request);
        $d = $request->validate(['text' => ['required', 'string', 'min:2', 'max:200'], 'sender' => ['required', 'in:jeu,admins'], 'minutes' => ['nullable', 'integer', 'min:1', 'max:60']]);
        $row = ['user_id' => $me->id, 'text' => trim(preg_replace('/\s+/u', ' ', $d['text'])), 'sender' => $d['sender'], 'minutes' => $d['minutes'] ?? 5, 'note' => null, 'updated_at' => now()];
        if ($id) {
            abort_unless(DB::table('announcement_drafts')->where('id', $id)->update($row), 404, 'Ce brouillon n’existe plus.');
        } else {
            abort_if(DB::table('announcement_drafts')->count() >= 20, 422, 'Il y a déjà 20 brouillons : relisez-les d’abord.');
            DB::table('announcement_drafts')->insert($row + ['created_at' => now()]);
        }
        $this->tell($me, 'relire');

        return $this->list($me);
    }

    /** Valider le brouillon d'un autre roi : l'annonce part tout de suite. */
    public function approve(Request $request, int $id): JsonResponse
    {
        $me = ServerController::king($request);
        $text = $request->validate(['text' => ['required', 'string']])['text']; // ce que le roi a lu : si l'auteur vient de le changer, on relit
        DB::transaction(function () use ($me, $id, $text) {
            $a = DB::table('announcement_drafts')->where('id', $id)->lockForUpdate()->first();
            abort_unless($a, 404, 'Ce brouillon n’existe plus.');
            abort_if((int) $a->user_id === (int) $me->id, 403, 'C’est ton texte : un autre roi doit le relire.');
            abort_unless($a->text === $text, 409, 'Le texte vient de changer : relis-le.');
            DB::table('announcement_drafts')->where('id', $id)->delete();
            AnnouncementController::publish($me, $a->text, $a->sender, (int) $a->minutes, null, User::find($a->user_id)->pseudo);
        });
        $this->tell($me, 'envoye');

        return $this->list($me);
    }

    /** Le renvoyer à son auteur avec un petit mot. */
    public function refuse(Request $request, int $id): JsonResponse
    {
        $me = ServerController::king($request);
        $note = trim((string) $request->validate(['note' => ['required', 'string', 'min:2', 'max:200']])['note']);
        abort_unless(DB::table('announcement_drafts')->where('id', $id)->where('user_id', '!=', $me->id)->update(['note' => $me->pseudo.' : '.mb_substr($note, 0, 180), 'updated_at' => now()]), 404, 'Ce brouillon n’existe plus.');
        $this->tell($me, 'corriger');

        return $this->list($me);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $me = ServerController::king($request);
        DB::table('announcement_drafts')->where('id', $id)->where('user_id', $me->id)->delete();

        return $this->list($me);
    }

    private function kings(User $but): array
    {
        return User::where('is_king', true)->orWhere('pseudo', config('services.game.owner'))->pluck('id')->reject(fn ($id) => (int) $id === (int) $but->id)->values()->all();
    }

    private function tell(User $me, string $state): void
    {
        if ($to = $this->kings($me)) {
            Realtime::player($to, 'poke', ['what' => 'brouillon', 'pseudo' => $me->pseudo, 'state' => $state]);
        }
    }

    private function list(User $me): JsonResponse
    {
        return response()->json(['kings' => count($this->kings($me)), 'drafts' => DB::table('announcement_drafts')->join('users', 'users.id', '=', 'announcement_drafts.user_id')->orderBy('announcement_drafts.id')->get(['announcement_drafts.*', 'users.pseudo'])->map(fn ($a) => [
            'id' => (int) $a->id, 'text' => $a->text, 'sender' => $a->sender, 'minutes' => (int) $a->minutes, 'note' => $a->note, 'by' => $a->pseudo, 'mine' => (int) $a->user_id === (int) $me->id,
        ])]);
    }
}
