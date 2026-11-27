<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Journal du serveur : les exploits de tous les joueurs (œuf rare, boss vaincu, record, niveau…).
 * Le jeu envoie seulement un type connu et des paramètres : c'est le serveur qui écrit la phrase.
 * Un envoi toutes les 15 s, 20 par heure au plus, et jamais deux fois la même phrase en 24 h.
 */
class NewsController extends Controller
{
    public const SHOW = 50;

    public const KEEP = 500;

    public const GAP_S = 15;

    public const PER_HOUR = 20;

    /** type => [modèle, il faut un nom ?, nombre min, nombre max, multiple de] */
    public const TYPES = [
        'oeuf' => ['🥚 {p} a fait éclore un œuf rare : {name} !', true, null, null, null],
        'boss' => ['⚔️ {p} a vaincu {name} !', true, null, null, null],
        'niveau' => ['⭐ {p} a atteint le niveau {n} !', false, 50, 400, 50],
        'renaissance' => ['🔁 {p} a fait sa renaissance n°{n} !', false, 1, 1000, null],
        'record' => ['🏅 {p} a battu un record : {name} ({n}) !', true, 1, 1_000_000_000, null],
        'poisson' => ['🎣 {p} a pêché {name} de {n} kg !', true, 1, 100_000, null],
        'succes' => ['🏆 {p} a gagné le succès « {name} » !', true, null, null, null],
        'monture' => ['🐎 {p} a apprivoisé une monture rare : {name} !', true, null, null, null],
    ];

    /**
     * Ajouter une nouvelle (aussi utilisé par le serveur lui-même : boss de la semaine, meilleurs amis).
     * Le planificateur ne garde que les 500 dernières (App\Support\GameEvents::cleanup).
     */
    public static function add(User $u, string $type, string $text): void
    {
        DB::table('server_news')->insert(['user_id' => $u->id, 'pseudo' => $u->pseudo, 'type' => $type, 'text' => mb_substr($text, 0, 200), 'created_at' => now(), 'updated_at' => now()]);
    }

    /** Un nom propre : lettres, chiffres, espaces et un peu de ponctuation, sans gros mots, 40 lettres au plus. */
    public static function name(string $s): string
    {
        $s = preg_replace('/[^\p{L}\p{N} \'’\-.!]/u', '', $s);

        return mb_substr(GuestbookController::clean($s), 0, 40);
    }

    private function list(): array
    {
        return ['news' => DB::table('server_news')->orderByDesc('id')->limit(self::SHOW)->get()
            ->map(fn ($n) => ['id' => (int) $n->id, 'pseudo' => $n->pseudo, 'type' => $n->type, 'text' => $n->text, 'at' => strtotime($n->created_at) * 1000])->values()->all()];
    }

    /** Les 50 dernières nouvelles (public). */
    public function index(): JsonResponse
    {
        return response()->json($this->list());
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'type' => ['required', 'string', 'in:'.implode(',', array_keys(self::TYPES))],
            'name' => ['nullable', 'string', 'max:60'],
            'n' => ['nullable', 'integer'],
        ]);
        [$tpl, $needName, $min, $max, $mult] = self::TYPES[$data['type']];
        $name = self::name((string) ($data['name'] ?? ''));
        $n = $data['n'] ?? null;
        if (($needName && $name === '') || ($min !== null && ($n === null || $n < $min || $n > $max || ($mult && $n % $mult !== 0)))) {
            return response()->json(['message' => 'Nouvelle incorrecte'], 422);
        }
        $me = $request->user();
        $text = strtr($tpl, ['{p}' => $me->pseudo, '{name}' => $name, '{n}' => number_format((int) $n, 0, ',', ' ')]);
        $mine = DB::table('server_news')->where('user_id', $me->id);
        if ((clone $mine)->where('created_at', '>', now()->subSeconds(self::GAP_S))->exists()
            || (clone $mine)->where('created_at', '>', now()->subHour())->count() >= self::PER_HOUR) {
            return response()->json(['message' => 'Trop de nouvelles à la fois'], 429);
        }
        if ((clone $mine)->where('text', $text)->where('created_at', '>', now()->subDay())->exists()) {
            return response()->json(['message' => 'Déjà dans le journal'], 409);
        }
        self::add($me, $data['type'], $text);

        return response()->json(['ok' => true, 'text' => $text] + $this->list(), 201);
    }
}
