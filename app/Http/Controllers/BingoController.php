<?php

namespace App\Http\Controllers;

use App\Support\Wallet;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Le bingo du dimanche, 18 h (heure de Paris) : une grille de 25 monstres par joueur, un ticket à 10 $.
 * Chaque participant ajoute 9 $ à la cagnotte. La première ligne remplie gagne tout (partagé en cas d'égalité), envoyé par courrier.
 */
class BingoController extends Controller
{
    public const PRICE = 10;

    public const BASE = 100;

    public const PER_PLAYER = 9;

    public const MONSTERS = 60;

    public const STEP_MS = 6000; // un numéro toutes les 6 secondes

    public const SHOW_MIN = 10; // le résultat reste affiché 10 minutes après le début du tirage

    /** Le bingo en cours : celui de la semaine, ou le suivant une fois le tirage passé. */
    private static function current(): object
    {
        $p = now()->setTimezone('Europe/Paris');
        for ($i = 0; $i < 2; $i++) {
            $week = (int) $p->format('oW');
            $row = DB::table('bingos')->where('week', $week)->first();
            $at = $row ? Carbon::parse($row->draw_at) : $p->copy()->startOfWeek(Carbon::MONDAY)->addDays(6)->setTime(18, 0);
            if (now()->lt($at->copy()->addMinutes(self::SHOW_MIN))) {
                break;
            }
            $p = $p->addWeek();
        }
        if ($row) {
            return $row;
        }
        $balls = range(1, self::MONSTERS);
        shuffle($balls);
        DB::table('bingos')->insertOrIgnore(['week' => $week, 'draw_at' => $at->utc(), 'balls' => json_encode($balls), 'created_at' => now(), 'updated_at' => now()]);

        return DB::table('bingos')->where('week', $week)->first();
    }

    /** Combien de numéros sont déjà sortis. */
    private static function drawn(object $b): int
    {
        $ms = now()->getTimestampMs() - Carbon::parse($b->draw_at)->getTimestampMs();

        return $ms < 0 ? 0 : min(self::MONSTERS, intdiv($ms, self::STEP_MS) + 1);
    }

    /** À quel numéro cette grille a sa première ligne (rangée, colonne ou diagonale). */
    public static function lineAt(array $cells, array $balls): int
    {
        $when = array_flip($balls);
        $lines = [[0, 6, 12, 18, 24], [4, 8, 12, 16, 20]];
        for ($i = 0; $i < 5; $i++) {
            $lines[] = range($i * 5, $i * 5 + 4);
            $lines[] = range($i, 20 + $i, 5);
        }

        return min(array_map(fn ($l) => max(array_map(fn ($c) => $when[$cells[$c]], $l)), $lines)) + 1;
    }

    private static function pot(int $players): int
    {
        return self::BASE + self::PER_PLAYER * $players;
    }

    private function view(int $me): JsonResponse
    {
        $b = self::current();
        $tickets = DB::table('bingo_tickets')->where('bingo_id', $b->id)->orderBy('id')->get(['user_id', 'pseudo', 'cells']);
        $mine = $tickets->firstWhere('user_id', $me);
        $last = DB::table('bingos')->where('done', true)->whereNotNull('winners')->orderByDesc('week')->first();

        return response()->json(['draw_ms' => Carbon::parse($b->draw_at)->getTimestampMs(), 'step_ms' => self::STEP_MS, 'price' => self::PRICE,
            'count' => $tickets->count(), 'names' => $tickets->pluck('pseudo')->take(40), 'pot' => self::pot($tickets->count()),
            'cells' => $mine ? json_decode($mine->cells) : null, 'open' => now()->lt(Carbon::parse($b->draw_at)),
            'drawn' => array_slice(json_decode($b->balls), 0, self::drawn($b)), 'done' => (bool) $b->done, 'winners' => $b->winners ? json_decode($b->winners) : null,
            'last' => $last ? ['winners' => json_decode($last->winners), 'pot' => (int) $last->pot] : null]);
    }

    public function show(Request $request): JsonResponse
    {
        return $this->view((int) $request->user()->id);
    }

    /** Achète son ticket de la semaine (un seul par joueur). */
    public function buy(Request $request): JsonResponse
    {
        $me = $request->user();
        $b = self::current();
        if (now()->gte(Carbon::parse($b->draw_at))) {
            return response()->json(['message' => 'Le tirage a déjà commencé : reviens dans quelques minutes pour le prochain.'], 409);
        }
        $led = DB::transaction(function () use ($me, $b) {
            $cells = range(1, self::MONSTERS);
            shuffle($cells);
            $new = DB::table('bingo_tickets')->insertOrIgnore(['bingo_id' => $b->id, 'user_id' => $me->id, 'pseudo' => $me->pseudo,
                'cells' => json_encode(array_slice($cells, 0, 25)), 'created_at' => now(), 'updated_at' => now()]);

            return $new ? Wallet::pay($me, self::PRICE) : null;
        });
        if ($led === null) {
            return response()->json(['message' => 'Tu as déjà ton ticket pour ce bingo.'], 409);
        }

        return response()->json(['led' => $led] + $this->view((int) $me->id)->getData(true));
    }

    /** Un admin lance le tirage dans une minute, sans attendre dimanche. */
    public function start(Request $request): JsonResponse
    {
        abort_unless($request->user()->isAdmin(), 403, 'Commande réservée aux admins du jeu.');
        $b = self::current();
        if (now()->gte(Carbon::parse($b->draw_at))) {
            return response()->json(['message' => 'Le tirage a déjà commencé.'], 409);
        }
        DB::table('bingos')->where('id', $b->id)->update(['draw_at' => now()->addMinute(), 'updated_at' => now()]);

        return $this->show($request);
    }

    /** Chaque minute (planificateur) : donne la cagnotte dès que la première ligne est sortie. */
    public static function settle(): void
    {
        foreach (DB::table('bingos')->where('done', false)->where('draw_at', '<=', now())->get() as $b) {
            $tickets = DB::table('bingo_tickets')->where('bingo_id', $b->id)->orderBy('id')->get();
            $balls = json_decode($b->balls);
            $at = $tickets->map(fn ($t) => self::lineAt(json_decode($t->cells), $balls));
            if ($tickets->isNotEmpty() && self::drawn($b) < $at->min()) {
                continue;
            }
            $win = $tickets->filter(fn ($t, $i) => $at[$i] === $at->min())->values();
            $pot = $win->isEmpty() ? 0 : self::pot($tickets->count());
            DB::transaction(function () use ($b, $win, $pot) {
                $mine = DB::table('bingos')->where('id', $b->id)->where('done', false)->update(['done' => true, 'pot' => $pot, 'winners' => $win->isEmpty() ? null : $win->pluck('pseudo')->toJson(), 'updated_at' => now()]);
                foreach ($mine ? $win : [] as $t) {
                    MailController::deliver((int) $t->user_id, null, 'Bingo du dimanche', '🎱 BINGO ! Tu as rempli la première ligne. Voici ta part de la cagnotte.', intdiv($pot, $win->count()));
                }
            });
        }
    }
}
