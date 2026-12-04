<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Realtime;
use App\Support\Wallet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Courrier entre joueurs : une lettre (200 caractères), de l'argent et des objets, même si le destinataire n'est pas connecté.
 * Les objets et l'argent vivent dans la sauvegarde du jeu : le jeu les retire avant l'envoi et les donne à la récupération.
 * Le serveur garantit qu'un courrier n'est récupéré qu'une seule fois. Le jeu lui-même envoie aussi du courrier (hôtel des ventes).
 */
class MailController extends Controller
{
    /** Types d'objets qu'on peut envoyer ou mettre aux enchères (le jeu sait les retirer et les donner). */
    public const KINDS = ['potion', 'mpotion', 'ore', 'fish', 'egg', 'card'];

    public const MAX_GOLD = 1_000_000_000_000;

    public const PER_HOUR = 30; // lettres envoyées par heure au plus, par joueur

    public const NO_ITEMS = 'Tu n’as pas ces objets dans ta partie enregistrée. Attends quelques secondes et réessaie.';

    /**
     * Le joueur n'a pas (assez de) ces objets dans sa dernière sauvegarde ?
     * Vérifié pour les objets que le serveur sait compter (potions, minerais) ; les autres restent déclarés par le jeu.
     */
    public static function missingItems(int $userId, array $items): bool
    {
        $need = [];
        foreach ($items as $it) {
            if (in_array($it['kind'], ['potion', 'ore'], true)) {
                $k = $it['kind'].'|'.$it['key'];
                $need[$k] = ($need[$k] ?? 0) + (int) $it['qty'];
            }
        }
        foreach ($need as $k => $n) {
            [$kind, $key] = explode('|', $k, 2);
            if (Wallet::itemCount($userId, $kind, $key) < $n) {
                return true;
            }
        }

        return false;
    }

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
    public static function deliver(int $to, ?int $fromId, string $fromPseudo, string $text, int $gold = 0, array $items = []): int
    {
        $id = DB::table('mails')->insertGetId([
            'user_id' => $to, 'from_user_id' => $fromId, 'from_pseudo' => mb_substr($fromPseudo, 0, 40), 'text' => mb_substr($text, 0, 200),
            'gold' => max(0, $gold), 'items' => $items ? json_encode(array_values($items)) : null, 'created_at' => now(), 'updated_at' => now(),
        ]);
        Realtime::poke($to, 'mail');

        return $id;
    }

    private static function toGame(object $m): array
    {
        return ['id' => (int) $m->id, 'from' => $m->from_pseudo, 'system' => $m->from_user_id === null, 'text' => $m->text, 'gold' => (int) $m->gold,
            'items' => $m->items ? json_decode($m->items, true) : [], 'read' => $m->read_at !== null, 'claimed' => $m->claimed_at !== null, 'at' => $m->created_at];
    }

    private function list(User $me): JsonResponse
    {
        $mails = DB::table('mails')->where('user_id', $me->id)->orderByDesc('id')->limit(50)->get();

        return response()->json([
            'mails' => $mails->map(fn ($m) => self::toGame($m))->values(),
            'unread' => DB::table('mails')->where('user_id', $me->id)->whereNull('read_at')->count(),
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
        $data = $request->validate([
            'to' => ['required', 'string', 'max:40'],
            'text' => ['nullable', 'string', 'max:200'],
            'gold' => ['nullable', 'integer', 'min:0', 'max:'.self::MAX_GOLD],
            'items' => ['nullable', 'array', 'max:5'],
        ] + self::itemRules());
        $me = $request->user();
        $to = User::where('pseudo', trim($data['to']))->first();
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
        if (DB::table('mails')->where('from_user_id', $me->id)->where('created_at', '>', now()->subHour())->count() >= self::PER_HOUR) {
            return response()->json(['message' => 'Tu as envoyé beaucoup de lettres : attends un peu'], 429);
        }
        // le serveur vérifie ce qui part : l'argent est retiré de la sauvegarde de l'expéditeur, les objets suivis doivent y être
        if (self::missingItems((int) $me->id, $items)) {
            return response()->json(['message' => self::NO_ITEMS], 422);
        }
        $id = DB::transaction(function () use ($to, $me, $text, $gold, $items) {
            if (! Wallet::spend((int) $me->id, $gold)) {
                return null;
            }

            return self::deliver((int) $to->id, (int) $me->id, $me->pseudo, $text, $gold, $items);
        });
        if ($id === null) {
            return response()->json(['message' => Wallet::SHORT, 'wallet' => true], 409);
        }

        return response()->json(['ok' => true, 'id' => $id, 'to' => $to->pseudo], 201);
    }

    private function mine(Request $request, int $id): ?object
    {
        return DB::table('mails')->where('id', $id)->where('user_id', $request->user()->id)->first();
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
        Wallet::credit((int) $request->user()->id, (float) $m->gold);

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
        DB::table('mails')->where('id', $id)->delete();

        return $this->list($request->user());
    }
}
