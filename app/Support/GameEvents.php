<?php

namespace App\Support;

use App\Http\Controllers\ArticleController;
use App\Http\Controllers\AuctionController;
use App\Http\Controllers\BingoController;
use App\Http\Controllers\BoardGameController;
use App\Http\Controllers\ClassifiedController;
use App\Http\Controllers\DuelController;
use App\Http\Controllers\GroundMessageController;
use App\Http\Controllers\GroupGiftController;
use App\Http\Controllers\GuildController;
use App\Http\Controllers\GuildRaidController;
use App\Http\Controllers\HardSpotController;
use App\Http\Controllers\InvasionController;
use App\Http\Controllers\IslandWorkController;
use App\Http\Controllers\LiveShowController;
use App\Http\Controllers\MayorController;
use App\Http\Controllers\MeetupController;
use App\Http\Controllers\MultiplayerController;
use App\Http\Controllers\NewsController;
use App\Http\Controllers\PartyGameController;
use App\Http\Controllers\PollController;
use App\Http\Controllers\SpawnController;
use App\Http\Controllers\TournamentController;
use App\Http\Controllers\TownController;
use App\Http\Controllers\TreasureMapController;
use App\Http\Controllers\VillageWarController;
use App\Http\Controllers\WeekContestController;
use App\Http\Controllers\WorldBossController;
use Illuminate\Support\Facades\DB;

/**
 * Les événements à heure fixe du jeu, lancés par le planificateur de Laravel (routes/console.php, cron de Forge chaque minute)
 * au lieu d'être créés au passage d'un joueur. Les requêtes des joueurs ne font plus que lire.
 * Chaque méthode coûte peu : quelques requêtes sur des colonnes indexées, en une fois pour toutes les lignes (pas de boucle par joueur),
 * et rien du tout quand il n'y a rien à faire.
 */
class GameEvents
{
    /** Hôtel des ventes : règle les enchères terminées (gagnant, vendeur, objet rendu). */
    public static function auctions(): void
    {
        AuctionController::settle();
    }

    /**
     * Invasion de l'Île du Commerce : crée celle du créneau en cours (si on est dans ses 15 minutes) et prépare la suivante,
     * pour qu'elle soit là dès la première seconde (chaque ligne a son heure de début et de fin : la lecture reste juste).
     */
    public static function invasions(?int $now = null): void
    {
        $now ??= MultiplayerController::nowMs();
        [, $pos] = InvasionController::slot($now);
        $rows = [];
        foreach ([$now, $now - $pos + InvasionController::EVERY_MS] as $t) {
            [$slot, $p] = InvasionController::slot($t);
            if ($p < InvasionController::WINDOW_MS) { // le suivant est sauté au changement d'heure (créé à son tour, à la minute)
                $start = $t - $p;
                $rows[] = ['key' => 'n'.$slot, 'starts_ms' => $start, 'ends_ms' => $start + InvasionController::WINDOW_MS, 'created_at' => now(), 'updated_at' => now()];
            }
        }
        DB::table('invasions')->insertOrIgnore($rows);
    }

    /**
     * Boss géant de session (toutes les 2 heures, heures paires de Paris, 10 minutes) : pendant la fenêtre, il apparaît dans chaque
     * session où quelqu'un joue (en une requête) ; après, ceux qui n'ont pas été vaincus repartent.
     */
    public static function sessionBosses(?int $now = null): void
    {
        $now ??= MultiplayerController::nowMs();
        [$slot, $active] = MultiplayerController::bossSlot($now);
        if ($active) {
            $sessions = DB::table('mp_presence as p')->where('p.seen_at', '>', $now - 60_000)
                ->whereNotExists(fn ($q) => $q->select(DB::raw(1))->from('session_bosses as b')->whereColumn('b.session_id', 'p.session_id')->where('b.slot', $slot))
                ->distinct()->selectRaw("p.session_id, ?, 100, 'on', ?, ?", [$slot, now(), now()]);
            DB::table('session_bosses')->insertOrIgnoreUsing(['session_id', 'slot', 'hp', 'status', 'created_at', 'updated_at'], $sessions);
        }
        DB::table('session_bosses')->where('status', 'on')->where('slot', $active ? '<' : '<=', $slot)->update(['status' => 'gone', 'updated_at' => now()]);
    }

    /** Boss de la semaine (tout le serveur) : celui de cette semaine et celui de la semaine prochaine. */
    public static function worldBoss(): void
    {
        $rows = [];
        foreach ([GuildController::week(), GuildController::week(1)] as $w) {
            $rows[] = ['week' => $w, 'boss' => $w % count(WorldBossController::BOSSES), 'max_hp' => WorldBossController::MAX_HP, 'hp' => WorldBossController::MAX_HP, 'created_at' => now(), 'updated_at' => now()];
        }
        DB::table('world_bosses')->insertOrIgnore($rows);
    }

    /** Tournoi de la semaine (heure de Paris) : la ligne de cette semaine et de la suivante, puis le tirage du tableau le week-end. */
    public static function tournaments(): void
    {
        $w = TournamentController::week();
        DB::table('tournaments')->insertOrIgnore([
            ['week' => $w, 'created_at' => now(), 'updated_at' => now()],
            ['week' => TournamentController::week(1), 'created_at' => now(), 'updated_at' => now()],
        ]);
        $t = DB::table('tournaments')->where('week', $w)->whereNull('bracket')->first();
        if ($t) {
            TournamentController::draw($t);
        }
    }

    /** Guildes : la semaine a changé, les compteurs de la semaine repartent de zéro (toutes les guildes en une requête). */
    public static function guildWeeks(): void
    {
        $w = GuildController::week();
        DB::table('guilds')->where('week', '!=', $w)->update(['week' => $w, 'week_kills' => 0]);
    }

    /** Raid de guilde : le boss de cette semaine et de la suivante pour chaque guilde qui ne l'a pas encore (en une requête par semaine). */
    public static function guildRaids(): void
    {
        foreach ([GuildController::week(), GuildController::week(1)] as $w) {
            $guilds = DB::table('guilds as g')
                ->whereNotExists(fn ($q) => $q->select(DB::raw(1))->from('guild_raids as r')->whereColumn('r.guild_id', 'g.id')->where('r.week', $w))
                ->selectRaw("g.id, ?, ?, 100, 'on', ?, ?", [$w, $w % count(GuildRaidController::BOSSES), now(), now()]);
            DB::table('guild_raids')->insertOrIgnoreUsing(['guild_id', 'week', 'boss', 'hp', 'status', 'created_at', 'updated_at'], $guilds);
        }
    }

    /** Duels, jeux de groupe et animations des admins : invitations trop vieilles, combats et parties dont le temps est fini. */
    public static function fights(): void
    {
        DuelController::tidy();
        PartyGameController::tidy();
        LiveShowController::tidy();
    }

    /** Villages : les élections du maire qui sont finies. */
    public static function mayors(): void
    {
        MayorController::settle();
    }

    /** Liste 10 : le premier du mois, la construction choisie par les joueurs est bâtie dans le village des îles. */
    public static function town(): void
    {
        TownController::settle();
    }

    /** Liste 10 : rappel des rendez-vous entre amis, dix minutes avant. */
    public static function meetups(): void
    {
        MeetupController::remind();
    }

    /** Bingo du dimanche : la cagnotte part dès que la première ligne est sortie. */
    public static function bingo(): void
    {
        BingoController::settle();
    }

    /** Village contre village : début le premier mercredi du mois, gagnant après cinq jours. */
    public static function villageWars(): void
    {
        VillageWarController::settle();
    }

    /** Sessions multijoueur où il n'y a plus personne depuis 5 minutes. */
    public static function emptySessions(): int
    {
        return app(MultiplayerController::class)->pruneEmptySessions();
    }

    /** Le ménage des vieilles données : présences, messages, événements, boss de session, apparitions, invasions, journal. */
    public static function cleanup(?int $now = null): void
    {
        $now ??= MultiplayerController::nowMs();
        DB::table('mp_presence')->where('seen_at', '<', $now - 3_600_000)->delete();
        DB::table('mp_messages')->where('created_at', '<', now()->subDays(7))->delete(); // 2.214 : 7 jours (les admins les lisent dans la fiche Infos)
        DB::table('mp_events')->where('created_at', '<', now()->subHour())->delete();
        DB::table('session_bosses')->where('slot', '<', intdiv($now, MultiplayerController::BOSS_EVERY_MS) - 24)->delete();
        DB::table('world_spawns')->where('at', '<', $now - 10 * SpawnController::FRESH_MS)->delete(); // plus de 10 minutes
        DB::table('invasions')->where('ends_ms', '<', $now - 86_400_000)->delete();
        HardSpotController::tidy(); // endroits difficiles de plus de 8 semaines
        BoardGameController::tidy(); // parties à deux oubliées
        DB::table('live_shows')->where('ends_ms', '<', $now - 86_400_000)->delete(); // animations d'hier
        DB::table('mount_rentals')->where('ends_at', '<', now()->subDay())->delete(); // locations finies
        DB::table('radio_plays')->where('ends_ms', '<', $now - 86_400_000)->delete(); // musiques d'hier
        DB::table('nemeses')->where('updated_at', '<', now()->subDays(30))->delete(); // vieux monstres à venger
        DB::table('guests')->where('last_seen_at', '<', now()->subDays(90))->delete(); // invités disparus depuis 3 mois
        DB::table('ground_messages')->where('created_at', '<', now()->subDays(GroundMessageController::DAYS))->delete(); // 2.177 : mots au sol de plus de 7 jours
        DB::table('poll_votes')->where('created_at', '<', now()->subDays(PollController::KEEP_DAYS))->delete(); // votes de plus de 30 jours
        DB::table('classifieds')->where('created_at', '<', now()->subDays(ClassifiedController::DAYS))->delete(); // annonces de plus de 3 jours
        DB::table('articles')->where('day', '<', now()->subDays(ArticleController::KEEP_DAYS)->toDateString())->delete(); // vieux articles du journal
        DB::table('server_news')->where('id', '<=', (int) DB::table('server_news')->max('id') - NewsController::KEEP)->delete(); // les 500 dernières
    }

    /** Liste 9 : les cagnottes et les trésors qui attendent depuis trop longtemps. */
    public static function friendGifts(): void
    {
        GroupGiftController::tidy();
        TreasureMapController::tidy();
    }

    /** Liste 11 : l'île qui grandit. */
    public static function islandWorks(): void
    {
        IslandWorkController::hourly();
    }

    /** Liste 11 : les gagnants de la citrouille géante et du bonhomme de neige. */
    public static function weekContests(): void
    {
        WeekContestController::settle();
    }
}
