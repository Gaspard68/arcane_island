<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Friends;
use App\Support\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Liste 10 : les rendez-vous entre amis (« samedi 15 h, boss du volcan »). Chacun répond oui ou non.
 * Dix minutes avant, ceux qui viennent reçoivent une notification (App\Support\GameEvents::meetups).
 */
class MeetupController extends Controller
{
    public const MAX = 5; // rendez-vous à venir par joueur

    public const DAYS = 30;

    public const WARN_MIN = 10;

    private function list(User $me): array
    {
        $rows = DB::table('meetups')->join('meetup_guests', 'meetup_guests.meetup_id', '=', 'meetups.id')->where('meetup_guests.user_id', $me->id)
            ->where('meetups.at', '>', now()->subHour())->orderBy('meetups.at')->orderBy('meetups.id')->get(['meetups.*', 'meetup_guests.answer']);
        $guests = DB::table('meetup_guests')->join('users', 'users.id', '=', 'meetup_guests.user_id')->whereIn('meetup_id', $rows->pluck('id'))->orderBy('users.pseudo')->get(['meetup_id', 'users.id', 'users.pseudo', 'answer'])->groupBy('meetup_id');

        return ['meetups' => $rows->map(fn ($m) => [
            'id' => (int) $m->id, 'text' => $m->text, 'place' => $m->place, 'at' => strtotime($m->at) * 1000, 'mine' => (int) $m->user_id === (int) $me->id, 'answer' => $m->answer,
            'guests' => $guests[$m->id]->map(fn ($g) => ['id' => (int) $g->id, 'pseudo' => $g->pseudo, 'answer' => $g->answer, 'host' => (int) $g->id === (int) $m->user_id])->values(),
        ])->values()];
    }

    public function index(Request $request): JsonResponse
    {
        return response()->json($this->list($request->user()));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'text' => ['required', 'string', 'max:60'], 'place' => ['nullable', 'string', 'max:40', 'regex:/^[a-z0-9_]+$/D'],
            'at' => ['required', 'integer', 'min:'.((time() + 300) * 1000), 'max:'.((time() + self::DAYS * 86400) * 1000)],
            'users' => ['required', 'array', 'min:1', 'max:20'], 'users.*' => ['integer'],
        ], ['at.min' => 'Choisis une heure dans plus de cinq minutes', 'at.max' => 'Choisis un jour dans moins d’un mois', 'users.required' => 'Invite au moins un ami']);
        $me = $request->user();
        $ids = Friends::of((int) $me->id)->only($data['users'])->keys();
        if ($ids->isEmpty()) {
            return response()->json(['message' => 'Invite au moins un ami'], 422);
        }
        if (DB::table('meetups')->where('user_id', $me->id)->where('at', '>', now())->count() >= self::MAX) {
            return response()->json(['message' => 'Tu as déjà cinq rendez-vous prévus'], 429);
        }
        if ($stop = ChatFilterController::check($me, $data['text'], 'mot')) {
            return $stop;
        }
        DB::transaction(function () use ($me, $data, $ids) {
            $id = DB::table('meetups')->insertGetId(['user_id' => $me->id, 'text' => GuestbookController::clean($data['text']), 'place' => $data['place'] ?? null, 'at' => date('Y-m-d H:i:s', intdiv($data['at'], 1000)), 'created_at' => now(), 'updated_at' => now()]);
            DB::table('meetup_guests')->insert($ids->prepend((int) $me->id)->map(fn ($u) => ['meetup_id' => $id, 'user_id' => $u, 'answer' => $u === (int) $me->id ? true : null])->all());
        });
        Realtime::player($ids->reject((int) $me->id)->values()->all(), 'poke', ['what' => 'rdv', 'pseudo' => $me->pseudo]);

        return response()->json($this->list($me), 201);
    }

    /** Oui ou non ; on peut changer d'avis. */
    public function answer(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['ok' => ['required', 'boolean']]);
        $me = $request->user();
        $m = DB::table('meetups')->find($id);
        if (! $m || (int) $m->user_id === (int) $me->id || ! DB::table('meetup_guests')->where('meetup_id', $id)->where('user_id', $me->id)->update(['answer' => $data['ok']])) {
            return response()->json(['message' => 'Rendez-vous introuvable'], 404);
        }
        Realtime::player((int) $m->user_id, 'poke', ['what' => 'rdv', 'pseudo' => $me->pseudo, 'ok' => (bool) $data['ok']]);

        return response()->json($this->list($me));
    }

    /** Annuler : seulement celui qui a proposé le rendez-vous. */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        if (! DB::table('meetups')->where('user_id', $me->id)->where('id', $id)->exists()) {
            return response()->json(['message' => 'Rendez-vous introuvable'], 404);
        }
        $ids = DB::table('meetup_guests')->where('meetup_id', $id)->where('user_id', '!=', $me->id)->pluck('user_id')->all();
        DB::table('meetups')->where('id', $id)->delete();
        Realtime::player($ids, 'poke', ['what' => 'rdv', 'pseudo' => $me->pseudo, 'annule' => true]);

        return response()->json($this->list($me));
    }

    /** Chaque minute : prévenir ceux qui viennent, dix minutes avant ; oublier les rendez-vous d'hier. */
    public static function remind(): void
    {
        foreach (DB::table('meetups')->where('warned', false)->where('at', '<=', now()->addMinutes(self::WARN_MIN))->where('at', '>', now()->subMinutes(5))->get() as $m) {
            if (! DB::table('meetups')->where('id', $m->id)->where('warned', false)->update(['warned' => true])) {
                continue; // @codeCoverageIgnore
            }
            $yes = User::whereIn('id', DB::table('meetup_guests')->where('meetup_id', $m->id)->where('answer', true)->pluck('user_id'))->get();
            foreach ($yes as $u) {
                HelpdeskController::notify($u, null, '📅', 'Rendez-vous dans '.self::WARN_MIN.' minutes', $m->text);
            }
        }
        DB::table('meetups')->where('at', '<', now()->subDay())->delete();
    }
}
