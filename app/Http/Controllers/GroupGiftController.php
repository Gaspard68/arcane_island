<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Perms;
use App\Support\Realtime;
use App\Support\Wallet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Cadeau à plusieurs : un joueur ouvre une cagnotte pour un ami, ses amis y mettent chacun de l'argent et un mot,
 * puis l'ami reçoit tout d'un coup. Il ne voit la cagnotte qu'une fois le cadeau envoyé.
 * Au bout de 7 jours, elle part toute seule. Si on l'annule, chacun est remboursé par courrier.
 */
class GroupGiftController extends Controller
{
    public const DAYS = 7;

    public const PER_OWNER = 3; // cagnottes ouvertes en même temps

    public const MAX_PARTS = 20;

    public const MAX_GOLD = 1_000_000_000;

    /** Mes amis (dans les deux sens). */
    private static function friends(int $me): array
    {
        return DB::table('friendships')->where('status', 'accepted')->where(fn ($q) => $q->where('user_id', $me)->orWhere('friend_id', $me))->get(['user_id', 'friend_id'])
            ->map(fn ($f) => (int) ($f->user_id == $me ? $f->friend_id : $f->user_id))->all();
    }

    /** Les cagnottes ouvertes que ce joueur peut voir : les siennes, celles de ses amis, celles où il a déjà mis sa part. Jamais une surprise pour lui. */
    private static function visible(int $me)
    {
        return DB::table('group_gifts')->whereNull('sent_at')->where('to_id', '!=', $me)->where(fn ($q) => $q->where('owner_id', $me)->orWhereIn('owner_id', self::friends($me))
            ->orWhereIn('id', DB::table('group_gift_parts')->where('user_id', $me)->select('gift_id')));
    }

    private function list(int $me): JsonResponse
    {
        $open = self::visible($me)->orderBy('id')->limit(30)->get();
        $mine = DB::table('group_gifts')->whereNotNull('sent_at')->where('to_id', $me)->orderByDesc('id')->limit(10)->get();
        $parts = DB::table('group_gift_parts')->whereIn('gift_id', $open->concat($mine)->pluck('id'))->orderBy('id')->get()->groupBy('gift_id');
        $toGame = fn ($g) => [
            'id' => (int) $g->id, 'owner' => $g->owner_pseudo, 'mine' => (int) $g->owner_id === $me, 'to' => $g->to_pseudo, 'occasion' => $g->occasion,
            'gold' => (int) ($parts[$g->id] ?? collect())->sum('gold'), 'in' => ($parts[$g->id] ?? collect())->contains(fn ($p) => (int) $p->user_id === $me),
            'ends' => (strtotime($g->created_at) + self::DAYS * 86400) * 1000,
            'parts' => ($parts[$g->id] ?? collect())->map(fn ($p) => ['pseudo' => $p->pseudo, 'gold' => (int) $p->gold, 'word' => $p->word])->values(),
        ];

        return response()->json(['open' => $open->map($toGame)->values(), 'received' => $mine->map($toGame)->values(), 'days' => self::DAYS, 'max' => self::MAX_GOLD]);
    }

    public function index(Request $request): JsonResponse
    {
        return $this->list((int) $request->user()->id);
    }

    /** Ouvrir une cagnotte pour un ami. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['to' => ['required', 'string', 'max:40'], 'occasion' => ['required', 'string', 'max:60']]);
        $me = $request->user();
        $to = User::where('pseudo', trim($data['to']))->whereNull('trashed_at')->first();
        if (! $to || ! in_array((int) $to->id, self::friends((int) $me->id), true)) {
            return response()->json(['message' => 'Choisis un joueur de ta liste d’amis'], 422);
        }
        if ($stop = ChatFilterController::check($me, $data['occasion'], 'lettre')) {
            return $stop;
        }
        if (DB::table('group_gifts')->where('owner_id', $me->id)->whereNull('sent_at')->count() >= self::PER_OWNER) {
            return response()->json(['message' => 'Tu as déjà '.self::PER_OWNER.' cagnottes ouvertes'], 422);
        }
        DB::table('group_gifts')->insert(['owner_id' => $me->id, 'owner_pseudo' => $me->pseudo, 'to_id' => $to->id, 'to_pseudo' => $to->pseudo,
            'occasion' => GuestbookController::clean($data['occasion']), 'created_at' => now(), 'updated_at' => now()]);
        foreach (array_diff(self::friends((int) $me->id), [(int) $to->id]) as $id) {
            Realtime::player($id, 'poke', ['what' => 'cagnotte']);
        }

        return $this->list((int) $me->id)->setStatusCode(201);
    }

    /** Mettre sa part : l'argent quitte la partie tout de suite (Wallet), avec un petit mot. */
    public function part(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['gold' => ['required', 'integer', 'min:1', 'max:'.self::MAX_GOLD], 'word' => ['required', 'string', 'max:80']]);
        $me = $request->user();
        if ($stop = Perms::deny($me, 'donner') ?? ChatFilterController::check($me, $data['word'], 'lettre')) {
            return $stop;
        }
        $led = DB::transaction(function () use ($me, $id, $data) {
            if (! self::visible((int) $me->id)->where('id', $id)->lockForUpdate()->exists()) {
                abort(404, 'Cette cagnotte n’est plus ouverte');
            }
            $parts = DB::table('group_gift_parts')->where('gift_id', $id)->get(['user_id']);
            abort_if($parts->contains(fn ($p) => (int) $p->user_id === (int) $me->id), 409, 'Tu as déjà mis ta part');
            abort_if($parts->count() >= self::MAX_PARTS, 422, 'Cette cagnotte a déjà '.self::MAX_PARTS.' participants');
            $led = Wallet::pay($me, (int) $data['gold']);
            DB::table('group_gift_parts')->insert(['gift_id' => $id, 'user_id' => $me->id, 'pseudo' => $me->pseudo, 'gold' => (int) $data['gold'],
                'word' => GuestbookController::clean($data['word']), 'created_at' => now(), 'updated_at' => now()]);

            return $led;
        });

        return response()->json(['led' => $led] + $this->list((int) $me->id)->getData(true));
    }

    /** Envoyer (celui qui a ouvert la cagnotte). */
    public function send(Request $request, int $id): JsonResponse
    {
        $me = (int) $request->user()->id;
        DB::transaction(function () use ($me, $id) {
            $g = $this->own($me, $id);
            abort_unless(DB::table('group_gift_parts')->where('gift_id', $id)->exists(), 422, 'Personne n’a encore mis d’argent');
            self::deliver($g);
        });

        return $this->list($me);
    }

    /** Annuler : chacun est remboursé. */
    public function cancel(Request $request, int $id): JsonResponse
    {
        $me = (int) $request->user()->id;
        DB::transaction(function () use ($me, $id) {
            self::refund($this->own($me, $id));
        });

        return $this->list($me);
    }

    private function own(int $me, int $id): object
    {
        $g = DB::table('group_gifts')->where('id', $id)->where('owner_id', $me)->whereNull('sent_at')->lockForUpdate()->first();
        abort_unless($g, 404, 'Cette cagnotte n’est plus ouverte');

        return $g;
    }

    /** Le cadeau arrive dans la boîte aux lettres, emballé. Les mots se lisent dans la fenêtre du cadeau à plusieurs. */
    private static function deliver(object $g): void
    {
        // son compte est dans la corbeille : l'argent disparaîtrait avec lui, chacun le récupère
        if (User::whereKey($g->to_id)->whereNotNull('trashed_at')->exists()) {
            self::refund($g);

            return;
        }
        $parts = DB::table('group_gift_parts')->where('gift_id', $g->id)->orderBy('id')->get();
        DB::table('group_gifts')->where('id', $g->id)->update(['sent_at' => now(), 'updated_at' => now()]);
        MailController::deliver((int) $g->to_id, null, $g->owner_pseudo, "{$g->occasion} · Un cadeau de {$parts->count()} ami(s) ! Lis leurs mots avec /cagnotte",
            (int) $parts->sum('gold'), [], ['paper' => $g->id % 6, 'ribbon' => $g->id % 5]);
        Realtime::player((int) $g->to_id, 'poke', ['what' => 'cagnotte']);
    }

    private static function refund(object $g): void
    {
        foreach (DB::table('group_gift_parts')->where('gift_id', $g->id)->whereNotNull('user_id')->get() as $p) {
            MailController::deliver((int) $p->user_id, null, $g->owner_pseudo, "La cagnotte pour {$g->to_pseudo} est annulée : voici ton argent.", (int) $p->gold);
        }
        DB::table('group_gifts')->where('id', $g->id)->delete();
    }

    /** Chaque heure (planificateur) : les cagnottes de plus de 7 jours partent toutes seules ; une cagnotte vide disparaît. */
    public static function tidy(): void
    {
        foreach (DB::table('group_gifts')->whereNull('sent_at')->where('created_at', '<', now()->subDays(self::DAYS))->limit(100)->get() as $old) {
            DB::transaction(function () use ($old) {
                $g = DB::table('group_gifts')->where('id', $old->id)->whereNull('sent_at')->lockForUpdate()->first();
                if ($g) {
                    DB::table('group_gift_parts')->where('gift_id', $g->id)->exists() ? self::deliver($g) : self::refund($g);
                }
            });
        }
    }

    /** L'ami qui devait recevoir le cadeau supprime son compte : on rend l'argent (dans la transaction de AccountClosing). */
    public static function removeUser(int $id): void
    {
        foreach (DB::table('group_gifts')->where('to_id', $id)->whereNull('sent_at')->lockForUpdate()->get() as $g) {
            self::refund($g);
        }
    }
}
