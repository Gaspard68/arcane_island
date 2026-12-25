<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\AdminLog;
use App\Support\Perms;
use App\Support\Wallet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * 2.209 : entre joueurs —
 * signaler un joueur aux admins (48), prix moyens du marché (50),
 * prêts d'argent avec intérêts de retard (56), coffre partagé avec un ami (57).
 * L'argent et les objets vivent dans la sauvegarde : le serveur garantit que chaque somme
 * n'est donnée qu'une fois, et il la retire lui-même de la partie de celui qui paie (App\Support\Wallet).
 */
class SocialPlusController extends Controller
{
    public const REASONS = ['insultes', 'triche', 'arnaque', 'spam', 'autre'];

    public const KINDS = ['weapon', 'ore', 'res', 'potion', 'mount', 'pet'];

    public const INTEREST = 0.005; // 0,5 % de la somme prêtée, chaque jour de retard

    public const CHEST_SLOTS = 40;

    private function other(string $pseudo, User $me): User
    {
        $u = User::whereRaw('LOWER(pseudo) = ?', [mb_strtolower(trim($pseudo))])->first();
        abort_unless($u, 404, 'Joueur introuvable.');
        abort_if($u->id === $me->id, 422, 'C’est toi !');

        return $u;
    }

    /* ------------------------------------------------------------ 48 : signaler */

    public function report(Request $request): JsonResponse
    {
        $data = $request->validate([
            'pseudo' => ['required', 'string', 'max:32'],
            'reason' => ['required', 'string', 'in:'.implode(',', self::REASONS)],
            'details' => ['nullable', 'string', 'max:300'],
            'chat' => ['nullable', 'array', 'max:15'], // 2.260 : ses derniers messages dans le tchat
            'chat.*' => ['nullable', 'string', 'max:220'],
        ]);
        $me = $request->user();
        $u = $this->other($data['pseudo'], $me);
        $details = trim((string) ($data['details'] ?? '')) ?: null;
        $chat = $this->said($u, $data['chat'] ?? []) ?: null;
        $chat = $chat ? json_encode($chat, JSON_UNESCAPED_UNICODE) : null;
        $open = DB::table('player_reports')->where('reporter_id', $me->id)->where('target_id', $u->id)->where('status', 'open')->first();
        if ($open) {
            DB::table('player_reports')->where('id', $open->id)->update(['reason' => $data['reason'], 'details' => $details, 'chat' => $chat, 'updated_at' => now()]);

            return response()->json(['ok' => true, 'updated' => true]);
        }
        $today = DB::table('player_reports')->where('reporter_id', $me->id)->where('created_at', '>', now()->subDay())->count();
        abort_if($today >= 10, 429, 'Tu as déjà fait 10 signalements aujourd’hui.');
        DB::table('player_reports')->insert(['reporter_id' => $me->id, 'target_id' => $u->id, 'reason' => $data['reason'], 'details' => $details, 'chat' => $chat, 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(['ok' => true, 'updated' => false], 201);
    }

    /**
     * Le tchat joint vient du jeu de celui qui signale : on ne garde que ce que le joueur a vraiment écrit (sinon on pourrait lui inventer des insultes).
     *
     * @param  array<int, ?string>  $lines  « Pseudo : message »
     * @return list<string>
     */
    private function said(User $u, array $lines): array
    {
        if (! $lines) {
            return [];
        }
        $real = DB::table('mp_messages')->where('user_id', $u->id)->orderByDesc('id')->limit(500)->get(['pseudo', 'text'])
            ->map(fn (object $m) => mb_substr($m->pseudo.' : '.$m->text, 0, 200))->flip();

        return array_values(array_filter(array_map(fn (?string $l) => trim((string) $l), $lines), fn (string $l) => $real->has(mb_substr($l, 0, 200))));
    }

    public function reports(Request $request): JsonResponse
    {
        abort_unless($request->user()->isAdmin(), 403, 'Réservé aux admins.');
        $rows = DB::table('player_reports as r')->join('users as a', 'a.id', '=', 'r.reporter_id')->join('users as b', 'b.id', '=', 'r.target_id')
            ->orderByRaw("CASE WHEN r.status = 'open' THEN 0 ELSE 1 END")->orderByDesc('r.id')->limit(200)
            ->get(['r.id', 'r.reason', 'r.details', 'r.chat', 'r.status', 'r.handled_by', 'r.created_at', 'r.target_id', 'a.pseudo as reporter', 'b.pseudo as target']);
        $count = DB::table('player_reports')->where('status', 'open')->selectRaw('target_id, COUNT(*) as n')->groupBy('target_id')->pluck('n', 'target_id');

        return response()->json(['reports' => $rows->map(fn ($r) => [
            'id' => (int) $r->id, 'reason' => $r->reason, 'details' => $r->details, 'status' => $r->status, 'handled_by' => $r->handled_by,
            'at' => Carbon::parse($r->created_at)->getTimestampMs(), 'reporter' => $r->reporter, 'target' => $r->target,
            'chat' => json_decode((string) $r->chat, true) ?: [], 'against' => (int) ($count[$r->target_id] ?? 0), // 2.260 : combien de signalements ouverts sur ce joueur
        ])->all(), 'open' => (int) $count->sum()]);
    }

    /** 2.260 : mes signalements et ce qu'ils sont devenus. */
    public function myReports(Request $request): JsonResponse
    {
        $rows = DB::table('player_reports as r')->join('users as b', 'b.id', '=', 'r.target_id')->where('r.reporter_id', $request->user()->id)
            ->orderByDesc('r.id')->limit(20)->get(['r.id', 'r.reason', 'r.status', 'r.created_at', 'r.updated_at', 'b.pseudo as target']);

        return response()->json(['reports' => $rows->map(fn ($r) => [
            'id' => (int) $r->id, 'reason' => $r->reason, 'status' => $r->status, 'target' => $r->target,
            'at' => Carbon::parse($r->created_at)->getTimestampMs(), 'done_at' => $r->status === 'open' ? null : Carbon::parse($r->updated_at)->getTimestampMs(),
        ])->all()]);
    }

    public function closeReport(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        abort_unless($me->isAdmin(), 403, 'Réservé aux admins.');
        $r = DB::table('player_reports')->where('id', $id)->first();
        abort_unless($r, 404, 'Signalement introuvable.');
        DB::table('player_reports')->where('id', $id)->update(['status' => 'closed', 'handled_by' => $me->pseudo, 'updated_at' => now()]);
        AdminLog::add($me, 'signalement_traite', User::find($r->target_id)?->pseudo, ['raison' => $r->reason]);

        return response()->json(['ok' => true]);
    }

    /* ------------------------------------------------------------ 50 : prix moyens */

    public function prices(): JsonResponse
    {
        $since = now()->subDays(30);
        $acc = [];
        $add = function (string $kind, string $key, float $gold, int $qty) use (&$acc) {
            $k = $kind.'|'.$key;
            $acc[$k] ??= ['kind' => $kind, 'key' => $key, 'gold' => 0.0, 'qty' => 0, 'n' => 0];
            $acc[$k]['gold'] += $gold;
            $acc[$k]['qty'] += max(1, $qty);
            $acc[$k]['n']++;
        };
        DB::table('market_listings')->where('status', 'sold')->where('sold_at', '>', $since)->where('price_gold', '>', 0)
            ->get(['kind', 'item_key', 'qty', 'price_gold'])->each(fn ($l) => $add($l->kind, $l->item_key, (float) $l->price_gold, (int) $l->qty));
        DB::table('stalls')->whereNotNull('sold_at')->where('sold_at', '>', $since)->where('price', '>', 0)
            ->get(['kind', 'key', 'qty', 'price'])->each(fn ($l) => $add($l->kind, $l->key, (float) $l->price, (int) $l->qty));

        return response()->json(['prices' => array_values(array_map(fn ($a) => [
            'kind' => $a['kind'], 'key' => $a['key'], 'avg' => round($a['gold'] / $a['qty'], 2), 'n' => $a['n'],
        ], $acc))]);
    }

    /* ------------------------------------------------------------ 56 : prêts */

    public static function interestPerDay(int $amount): int
    {
        return max(1, (int) round($amount * self::INTEREST));
    }

    /** Intérêts dus depuis la date limite : un jour compté dès qu'elle est passée, puis un de plus toutes les 24 h, jusqu'au remboursement complet. */
    public static function interestTotal(object $l): int
    {
        if (! $l->due_at || ! in_array($l->status, ['active', 'done'], true)) {
            return 0;
        }
        $due = Carbon::parse($l->due_at);
        $end = $l->done_at ? Carbon::parse($l->done_at) : now();
        if ($end->lte($due)) {
            return 0;
        }

        return (intdiv((int) $due->diffInSeconds($end, true), 86400) + 1) * self::interestPerDay((int) $l->amount);
    }

    private function loanView(object $l, int $me, array $names): array
    {
        $total = self::interestTotal($l);
        $lender = (int) $l->lender_id === $me;

        return [
            'id' => (int) $l->id, 'role' => $lender ? 'lender' : 'borrower', 'other' => $names[$lender ? $l->borrower_id : $l->lender_id] ?? '?',
            'amount' => (int) $l->amount, 'days' => (int) $l->days, 'status' => $l->status,
            'due_at' => $l->due_at ? Carbon::parse($l->due_at)->getTimestampMs() : null, 'repaid' => (int) $l->repaid,
            'owed' => max(0, (int) $l->amount - (int) $l->repaid), 'per_day' => self::interestPerDay((int) $l->amount),
            'interest_total' => $total, 'interest_taken' => (int) $l->interest_taken, 'interest_due' => max(0, $total - (int) $l->interest_taken),
            'to_take' => ! $lender && in_array($l->status, ['active', 'done'], true) && ! $l->borrower_claimed ? (int) $l->amount : 0,
            'pending' => $lender ? (int) $l->lender_pending : 0,
        ];
    }

    public function loans(Request $request): JsonResponse
    {
        $me = (int) $request->user()->id;
        $rows = DB::table('loans')->where(fn ($q) => $q->where('lender_id', $me)->orWhere('borrower_id', $me))
            ->where(fn ($q) => $q->whereIn('status', ['asked', 'active'])->orWhere('lender_pending', '>', 0)->orWhere('updated_at', '>', now()->subDays(7)))
            ->orderByDesc('id')->limit(60)->get();
        $names = User::whereIn('id', $rows->pluck('lender_id')->merge($rows->pluck('borrower_id'))->unique())->pluck('pseudo', 'id')->all();
        $list = $rows->map(fn ($l) => $this->loanView($l, $me, $names))->all();

        return response()->json(['loans' => $list, 'rate' => self::INTEREST * 100]);
    }

    public function askLoan(Request $request): JsonResponse
    {
        $data = $request->validate([
            'pseudo' => ['required', 'string', 'max:32'],
            'amount' => ['required', 'integer', 'min:1', 'max:1000000000000'],
            'days' => ['nullable', 'integer', 'min:1', 'max:60'], // 2.224 : c'est le prêteur qui choisit la date limite
        ]);
        $me = $request->user();
        $u = $this->other($data['pseudo'], $me);
        $asked = DB::table('loans')->where('borrower_id', $me->id)->where('status', 'asked')->count();
        abort_if($asked >= 5, 429, 'Tu as déjà 5 demandes de prêt en attente.');
        $id = DB::table('loans')->insertGetId(['lender_id' => $u->id, 'borrower_id' => $me->id, 'amount' => $data['amount'], 'days' => (int) ($data['days'] ?? 0), 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(['id' => $id], 201);
    }

    /** Le prêt verrouillé, avec ce rôle-là pour moi et ce statut. */
    private function lockLoan(int $id, int $me, string $role, array $status): object
    {
        $l = DB::table('loans')->where('id', $id)->lockForUpdate()->first();
        abort_unless($l && (int) $l->{$role.'_id'} === $me, 404, 'Prêt introuvable.');
        abort_unless(in_array($l->status, $status, true), 409, 'Ce prêt n’est plus dans cet état.');

        return $l;
    }

    public function answerLoan(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['accept' => ['required', 'boolean'], 'due' => ['nullable', 'integer']]);
        $me = $request->user();
        if ($data['accept'] && ($deny = Perms::deny($me, 'donner'))) {
            return $deny;
        }
        // 2.224 : le prêteur choisit la date limite (le jour où les intérêts commencent) : entre 1 heure et 60 jours
        $due = isset($data['due']) ? Carbon::createFromTimestampMs($data['due']) : null;
        if ($data['accept'] && (! $due || $due->lt(now()->addMinutes(59)) || $due->gt(now()->addDays(60)->addMinute()))) {
            return response()->json(['message' => 'Choisis la date limite de remboursement : entre 1 heure et 60 jours.'], 422);
        }

        return DB::transaction(function () use ($id, $me, $data, $due) {
            $l = $this->lockLoan($id, (int) $me->id, 'lender', ['asked']);
            if (! $data['accept']) {
                DB::table('loans')->where('id', $id)->update(['status' => 'refused', 'updated_at' => now()]);

                return response()->json(['ok' => true, 'status' => 'refused', 'pay' => 0]);
            }
            $led = Wallet::pay($me, (int) $l->amount);
            DB::table('loans')->where('id', $id)->update(['status' => 'active', 'due_at' => $due, 'days' => max(1, (int) ceil(now()->diffInSeconds($due, true) / 86400)), 'updated_at' => now()]);

            return response()->json(['ok' => true, 'status' => 'active', 'pay' => (int) $l->amount, 'led' => $led]);
        });
    }

    public function cancelLoan(Request $request, int $id): JsonResponse
    {
        return DB::transaction(function () use ($request, $id) {
            $this->lockLoan($id, (int) $request->user()->id, 'borrower', ['asked']);
            DB::table('loans')->where('id', $id)->update(['status' => 'cancelled', 'updated_at' => now()]);

            return response()->json(['ok' => true]);
        });
    }

    public function takeLoan(Request $request, int $id): JsonResponse
    {
        return DB::transaction(function () use ($request, $id) {
            $l = $this->lockLoan($id, (int) $request->user()->id, 'borrower', ['active', 'done']);
            abort_if($l->borrower_claimed, 409, 'Tu as déjà reçu cet argent.');
            DB::table('loans')->where('id', $id)->update(['borrower_claimed' => true, 'updated_at' => now()]);

            return response()->json(['gold' => (int) $l->amount]);
        });
    }

    public function repayLoan(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['amount' => ['required', 'integer', 'min:1', 'max:1000000000000']]);

        return DB::transaction(function () use ($request, $id, $data) {
            $l = $this->lockLoan($id, (int) $request->user()->id, 'borrower', ['active']);
            $n = min((int) $data['amount'], (int) $l->amount - (int) $l->repaid);
            $led = Wallet::pay($request->user(), $n);
            $repaid = (int) $l->repaid + $n;
            $done = $repaid >= (int) $l->amount;
            DB::table('loans')->where('id', $id)->update(['repaid' => $repaid, 'lender_pending' => (int) $l->lender_pending + $n,
                'status' => $done ? 'done' : 'active', 'done_at' => $done ? now() : null, 'updated_at' => now()]);

            return response()->json(['paid' => $n, 'done' => $done, 'led' => $led]);
        });
    }

    public function payInterest(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['amount' => ['required', 'integer', 'min:1', 'max:1000000000000']]);

        return DB::transaction(function () use ($request, $id, $data) {
            $l = $this->lockLoan($id, (int) $request->user()->id, 'borrower', ['active', 'done']);
            $n = min((int) $data['amount'], max(0, self::interestTotal($l) - (int) $l->interest_taken));
            if ($n < 1) {
                return response()->json(['paid' => 0]);
            }
            $led = Wallet::pay($request->user(), $n);
            DB::table('loans')->where('id', $id)->update(['interest_taken' => (int) $l->interest_taken + $n, 'lender_pending' => (int) $l->lender_pending + $n, 'updated_at' => now()]);

            return response()->json(['paid' => $n, 'led' => $led]);
        });
    }

    /** Le prêteur reçoit tout ce qui l'attend (remboursements et intérêts). */
    public function claimLoans(Request $request): JsonResponse
    {
        $me = (int) $request->user()->id;

        return DB::transaction(function () use ($me) {
            $rows = DB::table('loans')->where('lender_id', $me)->where('lender_pending', '>', 0)->lockForUpdate()->get(['id', 'lender_pending']);
            DB::table('loans')->whereIn('id', $rows->pluck('id'))->update(['lender_pending' => 0, 'updated_at' => now()]);

            return response()->json(['gold' => (int) $rows->sum('lender_pending')]);
        });
    }

    /* ------------------------------------------------------------ 57 : coffre partagé */

    private function chest(User $me, string $pseudo, bool $lock = false): object
    {
        $u = $this->other($pseudo, $me);
        $friends = DB::table('friendships')->where('status', 'accepted')
            ->where(fn ($q) => $q->where(fn ($q2) => $q2->where('user_id', $me->id)->where('friend_id', $u->id))->orWhere(fn ($q2) => $q2->where('user_id', $u->id)->where('friend_id', $me->id)))
            ->exists();
        abort_unless($friends, 403, 'Le coffre partagé, c’est seulement entre amis.');
        [$a, $b] = $me->id < $u->id ? [$me->id, $u->id] : [$u->id, $me->id];
        DB::table('shared_chests')->insertOrIgnore(['a_id' => $a, 'b_id' => $b, 'items' => '[]', 'created_at' => now(), 'updated_at' => now()]);
        $q = DB::table('shared_chests')->where('a_id', $a)->where('b_id', $b);

        return $lock ? $q->lockForUpdate()->first() : $q->first();
    }

    private static function items(object $c): array
    {
        return array_values(array_filter((array) json_decode($c->items, true), 'is_array'));
    }

    public function showChest(Request $request, string $pseudo): JsonResponse
    {
        return response()->json(['items' => self::items($this->chest($request->user(), $pseudo)), 'slots' => self::CHEST_SLOTS]);
    }

    private function itemRules(): array
    {
        return [
            'kind' => ['required', 'string', 'in:'.implode(',', self::KINDS)],
            'key' => ['required', 'string', 'regex:/^[a-z0-9_]{1,60}$/'], // jamais « * » : le niveau d'un animal est à part
            'level' => ['nullable', 'integer', 'min:1', 'max:1000'],
            'qty' => ['required', 'integer', 'min:1', 'max:1000000'],
            'label' => ['nullable', 'string', 'max:80'],
        ];
    }

    public function putChest(Request $request, string $pseudo): JsonResponse
    {
        $d = $request->validate($this->itemRules());
        $me = $request->user();
        if ($deny = Perms::deny($me, 'donner') ?? Perms::denyItems($me, 'donner', [$d])) {
            return $deny;
        }

        return DB::transaction(function () use ($me, $pseudo, $d) {
            $c = $this->chest($me, $pseudo, true);
            $items = self::items($c);
            $lvl = (int) ($d['level'] ?? 1);
            $led = Wallet::pay($me, items: [$d]);
            $i = collect($items)->search(fn ($it) => $it['kind'] === $d['kind'] && $it['key'] === $d['key'] && (int) $it['level'] === $lvl);
            if ($i === false) {
                abort_if(count($items) >= self::CHEST_SLOTS, 409, 'Le coffre est plein ('.self::CHEST_SLOTS.' cases).');
                $items[] = ['kind' => $d['kind'], 'key' => $d['key'], 'level' => $lvl, 'qty' => (int) $d['qty'], 'label' => mb_substr(trim((string) ($d['label'] ?? '')), 0, 80), 'by' => $me->pseudo];
            } else {
                $items[$i]['qty'] += (int) $d['qty'];
                $items[$i]['by'] = $me->pseudo;
            }
            DB::table('shared_chests')->where('id', $c->id)->update(['items' => json_encode($items, JSON_UNESCAPED_UNICODE), 'updated_at' => now()]);

            return response()->json(['items' => $items, 'led' => $led]);
        });
    }

    public function takeChest(Request $request, string $pseudo): JsonResponse
    {
        $d = $request->validate($this->itemRules());
        $me = $request->user();

        return DB::transaction(function () use ($me, $pseudo, $d) {
            $c = $this->chest($me, $pseudo, true);
            $items = self::items($c);
            $lvl = (int) ($d['level'] ?? 1);
            $i = collect($items)->search(fn ($it) => $it['kind'] === $d['kind'] && $it['key'] === $d['key'] && (int) $it['level'] === $lvl);
            abort_if($i === false, 409, 'Cet objet n’est plus dans le coffre.');
            $n = min((int) $d['qty'], (int) $items[$i]['qty']);
            $items[$i]['qty'] -= $n;
            if ($items[$i]['qty'] <= 0) {
                array_splice($items, $i, 1);
            }
            DB::table('shared_chests')->where('id', $c->id)->update(['items' => json_encode($items, JSON_UNESCAPED_UNICODE), 'updated_at' => now()]);

            return response()->json(['taken' => $n, 'items' => $items]);
        });
    }
}
