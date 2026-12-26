<?php

namespace App\Http\Controllers;

use App\Support\Friends;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Liste 10 : le journal d'amitié. Pour chaque ami : le jour où l'amitié a commencé, les boss battus ensemble et les photos des deux.
 * Tout disparaît avec l'amitié.
 */
class FriendbookController extends Controller
{
    public const PHOTOS = 12; // par amitié : la plus vieille est remplacée

    public const SAME_S = 90; // les deux jeux annoncent la même victoire : on ne la compte qu'une fois

    /** L'ami et l'amitié, ou une erreur 404. */
    private function pair(Request $request, int $user): object
    {
        $f = Friends::of((int) $request->user()->id)->get($user);
        abort_unless($f !== null, 404, 'Ce joueur n’est pas ton ami.');

        return $f;
    }

    private function view(Request $request, int $user): JsonResponse
    {
        $me = (int) $request->user()->id;
        $f = $this->pair($request, $user);
        $pages = DB::table('friend_pages')->where('friendship_id', $f->id)->orderByDesc('updated_at')->orderByDesc('id')->get();

        return response()->json([
            'user' => $user, 'pseudo' => DB::table('users')->where('id', $user)->value('pseudo'), 'since' => strtotime($f->updated_at) * 1000,
            'bosses' => $pages->where('kind', 'boss')->map(fn ($p) => ['key' => $p->key, 'n' => (int) $p->n, 'first' => strtotime($p->created_at) * 1000])->values(),
            'photos' => $pages->where('kind', 'photo')->map(fn ($p) => ['id' => (int) $p->id, 'photo' => $p->photo, 'text' => $p->text, 'at' => strtotime($p->created_at) * 1000, 'mine' => (int) $p->user_id === $me])->values(),
        ]);
    }

    public function show(Request $request, int $user): JsonResponse
    {
        return $this->view($request, $user);
    }

    /** Un boss battu avec des amis tout près. */
    public function boss(Request $request): JsonResponse
    {
        $data = $request->validate(['key' => ['required', 'string', 'max:40', 'regex:/^[a-z0-9_]+$/D'], 'users' => ['required', 'array', 'max:10'], 'users.*' => ['integer']]);
        $n = 0;
        foreach (Friends::of((int) $request->user()->id)->only($data['users']) as $f) {
            DB::table('friend_pages')->insertOrIgnore(['friendship_id' => $f->id, 'user_id' => $request->user()->id, 'kind' => 'boss', 'key' => $data['key'], 'n' => 0, 'created_at' => now(), 'updated_at' => now()->subDay()]);
            $n += DB::table('friend_pages')->where('friendship_id', $f->id)->where('key', $data['key'])->where('updated_at', '<', now()->subSeconds(self::SAME_S))
                ->update(['n' => DB::raw('n + 1'), 'updated_at' => now()]);
        }

        return response()->json(['added' => $n]);
    }

    public function photo(Request $request, int $user): JsonResponse
    {
        $data = $request->validate(['photo' => PhotoController::rules(), 'text' => ['nullable', 'string', 'max:80']]);
        $f = $this->pair($request, $user);
        if (! PhotoController::isJpeg($data['photo'])) {
            return response()->json(['message' => 'Cette image n’est pas une petite photo JPEG'], 422);
        }
        $me = $request->user();
        if ($stop = ChatFilterController::check($me, (string) ($data['text'] ?? ''), 'mot')) {
            return $stop;
        }
        if (DB::table('friend_pages')->where('user_id', $me->id)->where('kind', 'photo')->where('created_at', '>', now()->subSeconds(20))->exists()) {
            return response()->json(['message' => 'Attends un peu avant de coller une autre photo'], 429);
        }
        $id = DB::table('friend_pages')->insertGetId(['friendship_id' => $f->id, 'user_id' => $me->id, 'kind' => 'photo', 'photo' => $data['photo'], 'text' => GuestbookController::clean((string) ($data['text'] ?? '')), 'created_at' => now(), 'updated_at' => now()]);
        DB::table('friend_pages')->where('id', $id)->update(['key' => 'photo'.$id]);
        $old = DB::table('friend_pages')->where('friendship_id', $f->id)->where('kind', 'photo')->orderByDesc('id')->skip(self::PHOTOS)->take(100)->pluck('id');
        DB::table('friend_pages')->whereIn('id', $old)->delete();

        return $this->view($request, $user);
    }

    /** Décoller une photo : les deux amis le peuvent. */
    public function destroy(Request $request, int $user, int $id): JsonResponse
    {
        DB::table('friend_pages')->where('id', $id)->where('kind', 'photo')->where('friendship_id', $this->pair($request, $user)->id)->delete();

        return $this->view($request, $user);
    }
}
