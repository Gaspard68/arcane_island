<?php

use App\Support\AccountTrash;
use App\Support\GameEvents;
use App\Support\PlayerStats;
use App\Support\WeekReport;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/*
 * Les événements à heure fixe du jeu (cron de Forge : « php artisan schedule:run » chaque minute).
 * Les requêtes des joueurs ne font plus que lire : tout ce qui arrive avec le temps est fait ici (App\Support\GameEvents).
 * withoutOverlapping(n) : jamais deux fois la même tâche en même temps ; le verrou tombe tout seul au bout de n minutes si un passage plante.
 */

// duels et jeux de groupe : invitations expirées, combats et parties dont le temps est fini
Schedule::call(fn () => GameEvents::fights())->name('duels-et-jeux-de-groupe')->everyFiveSeconds()->withoutOverlapping(2);

// boss géant de session (heures paires de Paris, 10 min) : apparaît vite pour un joueur qui arrive pendant la fenêtre
Schedule::call(fn () => GameEvents::sessionBosses())->name('boss-de-session')->everyTenSeconds()->withoutOverlapping(2);

Schedule::call(fn () => GameEvents::auctions())->name('encheres-finies')->everyMinute()->withoutOverlapping(2);
Schedule::call(fn () => GameEvents::invasions())->name('invasions')->everyMinute()->withoutOverlapping(2);
Schedule::call(fn () => GameEvents::worldBoss())->name('boss-de-la-semaine')->everyMinute()->withoutOverlapping(2);
Schedule::call(fn () => GameEvents::tournaments())->name('tournoi-de-la-semaine')->everyMinute()->timezone('Europe/Paris')->withoutOverlapping(2);
Schedule::call(fn () => GameEvents::guildWeeks())->name('guildes-nouvelle-semaine')->everyMinute()->withoutOverlapping(2);
Schedule::call(fn () => GameEvents::guildRaids())->name('raids-de-guilde')->everyMinute()->withoutOverlapping(2);
Schedule::call(fn () => GameEvents::mayors())->name('maires-des-villages')->everyMinute()->withoutOverlapping(2);
Schedule::call(fn () => GameEvents::town())->name('village-des-iles')->everyFiveMinutes()->withoutOverlapping(5);
Schedule::call(fn () => GameEvents::meetups())->name('rendez-vous-entre-amis')->everyMinute()->withoutOverlapping(2);
Schedule::call(fn () => GameEvents::bingo())->name('bingo')->everyTenSeconds()->withoutOverlapping(2);
Schedule::call(fn () => GameEvents::villageWars())->name('village-contre-village')->everyMinute()->withoutOverlapping(2);
Schedule::call(fn () => GameEvents::emptySessions())->name('sessions-vides')->everyMinute()->withoutOverlapping(2);

// liste 9 : cagnottes de plus de 7 jours (elles partent toutes seules) et trésors enterrés de plus de 14 jours (ils reviennent)
Schedule::call(fn () => GameEvents::friendGifts())->name('cagnottes-et-tresors')->hourly()->withoutOverlapping(10);

// liste 9 : les comptes supprimés depuis 7 jours disparaissent vraiment
Schedule::call(fn () => AccountTrash::purge())->name('corbeille-des-comptes')->hourly()->withoutOverlapping(10);

// le ménage des vieilles données
Schedule::call(fn () => GameEvents::cleanup())->name('menage')->everyFiveMinutes()->withoutOverlapping(10);

// 2.192 : record de joueurs connectés en même temps (bouton « Stats » des admins)
Schedule::call(fn () => PlayerStats::sample())->name('joueurs-connectes')->everyMinute()->withoutOverlapping(2);

// liste 7 : le temps passé sur chaque île, et le bilan de la semaine pour les rois (dimanche à 20 h)
Schedule::call(fn () => WeekReport::sampleIslands())->name('temps-par-ile')->everyMinute()->withoutOverlapping(2);
Schedule::call(fn () => WeekReport::write())->name('bilan-de-la-semaine')->weeklyOn(0, '20:00')->timezone('Europe/Paris')->withoutOverlapping(10);

// liste 11 : l'île qui grandit (les habitants aident chaque heure, nouveau chantier le lundi) et les gagnants des concours (dimanche à 18 h)
Schedule::call(fn () => GameEvents::islandWorks())->name('ile-qui-grandit')->hourly()->withoutOverlapping(10);
Schedule::call(fn () => GameEvents::weekContests())->name('concours-de-la-semaine')->weeklyOn(0, '18:00')->timezone('Europe/Paris')->withoutOverlapping(10);
