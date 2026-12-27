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
 * Courrier entre joueurs : une lettre (200 caractères), de l'argent et des objets, même si le destinataire n'est pas connecté.
 * Les objets et l'argent vivent dans la sauvegarde du jeu : le serveur les retire à l'envoi (App\Support\Wallet), le jeu les donne à la récupération.
 * Le serveur garantit qu'un courrier n'est récupéré qu'une seule fois. Le jeu lui-même envoie aussi du courrier (hôtel des ventes).
 */
class MailController extends Controller
{
    /** Types d'objets qu'on peut envoyer ou mettre aux enchères (le jeu sait les retirer et les donner). */
    public const KINDS = ['potion', 'mpotion', 'ore', 'fish', 'egg', 'card', 'mount', 'pet', 'verre', 'maquette', 'choco', 'bouquet']; // 2.203 : montures et compagnons (clé « espèce*niveau »)

    public const MAX_GOLD = 1_000_000_000_000;

    /** Le bruit d'un cadeau emballé quand on le secoue : un indice, jamais la réponse exacte. */
    public const SOUNDS = ['gold' => 'tinte', 'ore' => 'tinte', 'potion' => 'glouglou', 'mpotion' => 'glouglou', 'fish' => 'glouglou', 'egg' => 'vivant', 'pet' => 'vivant', 'mount' => 'vivant', 'card' => 'leger', 'verre' => 'tinte', 'maquette' => 'leger', 'choco' => 'leger', 'bouquet' => 'leger'];

    public const PER_HOUR = 30; // lettres envoyées par heure au plus, par joueur

    /** Règles de validation d'une liste d'objets. */
    public static function itemRules(string $prefix = 'items.*.'): array
    {
        return [
            $prefix.'kind' => ['required', 'string', 'in:'.implode(',', self::KINDS)],
            $prefix.'key' => ['required', 'string', 'regex:/^[a-z0-9_*-]{1,40}$/'],
            $prefix.'qty' => ['required', 'integer', 'min:1', 'max:100000'],
            $prefix.'label' => ['nullable', 'string', 'max:60'],
        ];
    }

    public static function cleanItem(array $it): array
    {
        return ['kind' => $it['kind'], 'key' => $it['key'], 'qty' => (int) $it['qty'], 'label' => mb_substr(trim((string) ($it['label'] ?? '')), 0, 60) ?: $it['key']];
    }

    /** Dépose un courrier dans la boîte d'un joueur (et le prévient tout de suite s'il est connecté). */
    public static function deliver(int $to, ?int $fromId, string $fromPseudo, string $text, int $gold = 0, array $items = [], ?array $wrap = null): int
    {
        $id = DB::table('mails')->insertGetId([
            'user_id' => $to, 'from_user_id' => $fromId, 'from_pseudo' => mb_substr($fromPseudo, 0, 40), 'text' => mb_substr($text, 0, 200),
            'gold' => max(0, $gold), 'items' => $items ? json_encode(array_values($items)) : null, 'wrap' => $wrap ? json_encode($wrap) : null, 'created_at' => now(), 'updated_at' => now(),
        ]);
        Realtime::poke($to, 'mail');

        return $id;
    }

    private static function toGame(object $m): array
    {
        $items = $m->items ? json_decode($m->items, true) : [];
        $wrap = $m->wrap ? json_decode($m->wrap, true) : null;
        $shut = $wrap && $m->claimed_at === null; // pas encore déballé : le contenu reste secret

        return ['id' => (int) $m->id, 'from' => $m->from_pseudo, 'system' => $m->from_user_id === null, 'text' => $m->text, 'gold' => $shut ? 0 : (int) $m->gold,
            'items' => $shut ? [] : $items, 'read' => $m->read_at !== null, 'claimed' => $m->claimed_at !== null, 'at' => $m->created_at,
            'wrap' => $wrap ? ['paper' => $wrap['paper'], 'ribbon' => $wrap['ribbon'], 'shut' => $shut, 'guess' => $wrap['guess'] ?? null, 'right' => isset($wrap['guess']) ? $wrap['guess'] === self::inside($m) : null,
                'sound' => self::SOUNDS[self::inside($m)]] : null];
    }

    /** Ce qu'il y a surtout dans le cadeau : le premier objet, sinon de l'argent. */
    private static function inside(object $m): string
    {
        return $m->items ? json_decode($m->items, true)[0]['kind'] : 'gold';
    }

    /** Celui qui reçoit un cadeau emballé secoue la boîte et devine ce qu'il y a dedans, une seule fois. */
    public function guess(Request $request, int $id): JsonResponse
    {
        $kind = $request->validate(['kind' => ['required', 'in:gold,'.implode(',', self::KINDS)]])['kind'];
        $m = $this->mine($request, $id);
        $wrap = $m?->wrap ? json_decode($m->wrap, true) : null;
        if (! $wrap || $m->claimed_at !== null || isset($wrap['guess'])) {
            return response()->json(['message' => 'Tu as déjà deviné ou ouvert ce cadeau'], 409);
        }
        DB::table('mails')->where('id', $id)->update(['wrap' => json_encode(['guess' => $kind] + $wrap), 'read_at' => $m->read_at ?? now()]);

        return response()->json(['right' => $kind === self::inside($m)] + $this->list($request->user())->getData(true));
    }

    private function list(User $me): JsonResponse
    {
        $mails = DB::table('mails')->where('user_id', $me->id)->whereNull('deleted_at')->orderByDesc('id')->limit(50)->get();

        return response()->json([
            'mails' => $mails->map(fn ($m) => self::toGame($m))->values(),
            'unread' => DB::table('mails')->where('user_id', $me->id)->whereNull('deleted_at')->whereNull('read_at')->count(),
            'last' => (int) ($mails->first()->id ?? 0),
        ]);
    }

    /** Ma boîte aux lettres : les 50 derniers courriers. */
    public function index(Request $request): JsonResponse
    {
        return $this->list($request->user());
    }

    public function store(Request $request): JsonResponse
    {
        if (((int) $request->input('gold', 0) > 0 || ! empty($request->input('items'))) && ($stop = Perms::deny($request->user(), 'donner'))) {
            return $stop;
        }
        $data = $request->validate([
            'to' => ['required', 'string', 'max:40'],
            'text' => ['nullable', 'string', 'max:200'],
            'gold' => ['nullable', 'integer', 'min:0', 'max:'.self::MAX_GOLD],
            'items' => ['nullable', 'array', 'max:5'],
            'wrap' => ['nullable', 'array:paper,ribbon'],
            'wrap.paper' => ['required_with:wrap', 'integer', 'between:0,15'],
            'wrap.ribbon' => ['required_with:wrap', 'integer', 'between:0,15'],
        ] + self::itemRules());
        $me = $request->user();
        if ($stop = Perms::denyItems($me, 'donner', $data['items'] ?? [])) {
            return $stop;
        }
        $to = User::where('pseudo', trim($data['to']))->whereNull('trashed_at')->first();
        if (! $to) {
            return response()->json(['message' => 'Aucun joueur ne s’appelle comme ça'], 404);
        }
        if ((int) $to->id === (int) $me->id) {
            return response()->json(['message' => 'Tu ne peux pas t’écrire à toi-même'], 422);
        }
        $text = trim(preg_replace('/\s+/u', ' ', (string) ($data['text'] ?? '')));
        $gold = (int) ($data['gold'] ?? 0);
        $items = array_map([self::class, 'cleanItem'], $data['items'] ?? []);
        if ($text === '' && $gold === 0 && ! $items) {
            return response()->json(['message' => 'Ta lettre est vide'], 422);
        }
        $wrap = $data['wrap'] ?? null;
        if ($wrap && $gold === 0 && ! $items) {
            return response()->json(['message' => 'Mets quelque chose dans ton cadeau'], 422);
        }
        if ($text !== '' && ($stop = ChatFilterController::check($me, $text, 'lettre'))) {
            return $stop; // 2.201 : les mots interdits comptent aussi dans les lettres
        }
        if (DB::table('mails')->where('from_user_id', $me->id)->where('created_at', '>', now()->subHour())->count() >= self::PER_HOUR) {
            return response()->json(['message' => 'Tu as envoyé beaucoup de lettres : attends un peu'], 429);
        }
        [$id, $led] = DB::transaction(function () use ($to, $me, $text, $gold, $items, $wrap) {
            $led = $gold || $items ? ['led' => Wallet::pay($me, $gold, items: $items)] : [];

            return [self::deliver((int) $to->id, (int) $me->id, $me->pseudo, $text, $gold, $items, $wrap), $led];
        });

        return response()->json(['ok' => true, 'id' => $id, 'to' => $to->pseudo] + $led, 201);
    }

    private function mine(Request $request, int $id): ?object
    {
        return DB::table('mails')->where('id', $id)->where('user_id', $request->user()->id)->whereNull('deleted_at')->first();
    }

    public function read(Request $request, int $id): JsonResponse
    {
        if (! $this->mine($request, $id)) {
            return response()->json(['message' => 'Courrier introuvable'], 404);
        }
        DB::table('mails')->where('id', $id)->whereNull('read_at')->update(['read_at' => now()]);

        return $this->list($request->user());
    }

    /** Récupérer l'argent et les objets d'un courrier : une seule fois. */
    public function claim(Request $request, int $id): JsonResponse
    {
        $m = $this->mine($request, $id);
        if (! $m) {
            return response()->json(['message' => 'Courrier introuvable'], 404);
        }
        $done = DB::table('mails')->where('id', $id)->whereNull('claimed_at')->update(['claimed_at' => now(), 'read_at' => $m->read_at ?? now()]);
        if (! $done) {
            return response()->json(['message' => 'Tu as déjà récupéré ce courrier'], 409);
        }

        return response()->json(['gold' => (int) $m->gold, 'items' => $m->items ? json_decode($m->items, true) : []]
            + $this->list($request->user())->getData(true));
    }

    /** Jeter un courrier (seulement s'il n'y a plus rien à récupérer dedans). */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $m = $this->mine($request, $id);
        if (! $m) {
            return response()->json(['message' => 'Courrier introuvable'], 404);
        }
        if ($m->claimed_at === null && ($m->gold > 0 || $m->items)) {
            return response()->json(['message' => 'Récupère d’abord ce qu’il contient'], 409);
        }
        if ($m->from_user_id === null) {
            DB::table('mails')->where('id', $id)->delete(); // courrier du jeu : personne ne l'attend dans « Envoyés »
        } else {
            DB::table('mails')->where('id', $id)->update(['deleted_at' => now()]); // 2.201 : celui qui l'a envoyé voit qu'elle a été jetée
        }

        return $this->list($request->user());
    }

    /** 2.201 : « Envoyés » : mes 50 dernières lettres, avec leur état (pas encore lue, lue, cadeau récupéré, jetée). */
    public function sent(Request $request): JsonResponse
    {
        $me = $request->user();
        $rows = DB::table('mails')->leftJoin('users', 'users.id', '=', 'mails.user_id')
            ->where('mails.from_user_id', $me->id)->whereNull('mails.sender_hidden_at')
            ->orderByDesc('mails.id')->limit(50)
            ->get(['mails.*', 'users.pseudo as to_pseudo']);

        return response()->json(['sent' => $rows->map(fn ($m) => [
            'id' => (int) $m->id, 'to' => $m->to_pseudo ?? '?', 'text' => $m->text, 'gold' => (int) $m->gold,
            'items' => $m->items ? json_decode($m->items, true) : [], 'at' => $m->created_at,
            'read' => $m->read_at !== null, 'read_at' => $m->read_at, 'claimed' => $m->claimed_at !== null, 'claimed_at' => $m->claimed_at,
            'deleted' => $m->deleted_at !== null,
        ])->values()]);
    }

    /** 2.201 : effacer une lettre de mes « Envoyés » (elle reste chez celui qui l'a reçue). */
    public function hideSent(Request $request, int $id): JsonResponse
    {
        $done = DB::table('mails')->where('id', $id)->where('from_user_id', $request->user()->id)->whereNull('sender_hidden_at')->update(['sender_hidden_at' => now()]);
        if (! $done) {
            return response()->json(['message' => 'Courrier introuvable'], 404);
        }

        return $this->sent($request);
    }
}
