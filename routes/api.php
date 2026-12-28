<?php

use App\Http\Controllers\AccountTrashController;
use App\Http\Controllers\AdminAssistantController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\AdminCreationController;
use App\Http\Controllers\AdminIslandController;
use App\Http\Controllers\AdminPlusController;
use App\Http\Controllers\AnnouncementController;
use App\Http\Controllers\AnnouncementDraftController;
use App\Http\Controllers\ArticleController;
use App\Http\Controllers\AuctionController;
use App\Http\Controllers\BestFriendController;
use App\Http\Controllers\BingoController;
use App\Http\Controllers\BirthdayController;
use App\Http\Controllers\BoardGameController;
use App\Http\Controllers\ChatFilterController;
use App\Http\Controllers\ClassifiedController;
use App\Http\Controllers\ClientErrorController;
use App\Http\Controllers\ContestController;
use App\Http\Controllers\CreationController;
use App\Http\Controllers\DailyRunController;
use App\Http\Controllers\DeviceController;
use App\Http\Controllers\DeviceLinkController;
use App\Http\Controllers\DuelController;
use App\Http\Controllers\EmailController;
use App\Http\Controllers\FriendbookController;
use App\Http\Controllers\GameAccountController;
use App\Http\Controllers\GameScoreController;
use App\Http\Controllers\GameTextController;
use App\Http\Controllers\GiftCodeController;
use App\Http\Controllers\GroundMessageController;
use App\Http\Controllers\GroupGiftController;
use App\Http\Controllers\GuestbookController;
use App\Http\Controllers\GuestController;
use App\Http\Controllers\GuildController;
use App\Http\Controllers\GuildIslandController;
use App\Http\Controllers\GuildRaidController;
use App\Http\Controllers\HardSpotController;
use App\Http\Controllers\HelpdeskController;
use App\Http\Controllers\InvasionController;
use App\Http\Controllers\IslandWorkController;
use App\Http\Controllers\KeepsakeController;
use App\Http\Controllers\LeaderboardController;
use App\Http\Controllers\LeagueController;
use App\Http\Controllers\LegendController;
use App\Http\Controllers\LiveShowController;
use App\Http\Controllers\MailController;
use App\Http\Controllers\MarketAlertController;
use App\Http\Controllers\MarketController;
use App\Http\Controllers\MayorController;
use App\Http\Controllers\MeetupController;
use App\Http\Controllers\MountRentalController;
use App\Http\Controllers\MultiplayerController;
use App\Http\Controllers\NemesisController;
use App\Http\Controllers\NewsController;
use App\Http\Controllers\PartyGameController;
use App\Http\Controllers\PhotoController;
use App\Http\Controllers\PollController;
use App\Http\Controllers\PostcardController;
use App\Http\Controllers\ProfileCardController;
use App\Http\Controllers\PushController;
use App\Http\Controllers\RaceGhostController;
use App\Http\Controllers\RadioController;
use App\Http\Controllers\ReferralController;
use App\Http\Controllers\SaveCopyController;
use App\Http\Controllers\SecondPasswordController;
use App\Http\Controllers\ServerController;
use App\Http\Controllers\SharedHomeController;
use App\Http\Controllers\ShirtController;
use App\Http\Controllers\ShowTemplateController;
use App\Http\Controllers\SocialPlusController;
use App\Http\Controllers\SpawnController;
use App\Http\Controllers\StallController;
use App\Http\Controllers\SuggestionController;
use App\Http\Controllers\ThanksController;
use App\Http\Controllers\TournamentController;
use App\Http\Controllers\TownController;
use App\Http\Controllers\TradeUndoController;
use App\Http\Controllers\TreasureMapController;
use App\Http\Controllers\VillageController;
use App\Http\Controllers\VillageJournalController;
use App\Http\Controllers\VillageWarController;
use App\Http\Controllers\WallController;
use App\Http\Controllers\WatchController;
use App\Http\Controllers\WeatherController;
use App\Http\Controllers\WeekContestController;
use App\Http\Controllers\WorldBossController;
use Illuminate\Support\Facades\Route;

// Joueurs invités (sans compte) : un signal anonyme de temps en temps, pour le tableau des admins (2.41)
Route::post('/guest/ping', [GuestController::class, 'ping'])->middleware('throttle:guest');
Route::post('/guest/live', [GuestController::class, 'live'])->middleware('throttle:guestlive'); // 2.66 : position pendant qu'un admin le regarde

// Classements des panneaux de l'Île de départ (2.51) : publics, sans compte
Route::get('/leaderboard', [LeaderboardController::class, 'index'])->middleware('throttle:board');
Route::get('/legends', [LegendController::class, 'index'])->middleware('throttle:board'); // 2.170 : les invités voient aussi les statues
Route::get('/nouvelles', [NewsController::class, 'index'])->middleware('throttle:board'); // journal du serveur : public
Route::get('/annonce', [AnnouncementController::class, 'show'])->middleware('throttle:weather'); // 2.191 : annonce des admins à tous (lue toutes les 20 s)
Route::get('/push/cle', [PushController::class, 'key'])->middleware('throttle:weather'); // 2.221 : vraies notifications (Web Push)
Route::post('/push/derniere', [PushController::class, 'latest'])->middleware('throttle:weather'); // le service worker de l'appareil : quoi afficher
Route::get('/evenements', [AdminPlusController::class, 'events'])->middleware('throttle:weather'); // 2.214 : événements programmés par les admins
Route::get('/compte-supprime/{pseudo}', [AdminPlusController::class, 'deletedCheck'])->middleware('throttle:weather'); // 2.216

// Décembre 2026 : l'état du serveur (maintenance, bonus, îles fermées, animations en direct) et ce que les admins ont posé dans les mondes
Route::get('/serveur', [ServerController::class, 'show'])->middleware('throttle:serveur');
Route::get('/iles', [AdminIslandController::class, 'index'])->middleware('throttle:serveur');
Route::get('/atelier', [AdminCreationController::class, 'index'])->middleware('throttle:serveur'); // ce que les admins ont créé de zéro
Route::get('/monde/{world}/choses', [ServerController::class, 'things'])->where('world', '[a-z0-9_]+')->middleware('throttle:serveur');
Route::post('/pardon', [HelpdeskController::class, 'appeal'])->middleware('throttle:auth'); // un joueur banni demande pardon
Route::post('/erreurs', [ClientErrorController::class, 'store'])->middleware('throttle:erreurs'); // 2.261 : une erreur du jeu chez un joueur (invités compris)

// Météo choisie par un admin pour sa session (les invités et les autres sessions ont la météo commune)
Route::get('/weather', [WeatherController::class, 'show'])->middleware('throttle:weather');
Route::get('/spawns', [SpawnController::class, 'index'])->middleware('throttle:spawns'); // ce que les admins font apparaître

// Comptes joueurs : créer un compte, se connecter, retrouver et enregistrer sa partie.
Route::post('/lien/{code}/etat', [DeviceLinkController::class, 'poll'])->middleware('throttle:lien');
Route::middleware('throttle:auth')->group(function () {
    Route::post('/register', [GameAccountController::class, 'register']);
    Route::post('/login', [GameAccountController::class, 'login']);
    Route::post('/compte/reprendre', [AccountTrashController::class, 'resume']); // liste 9 : je change d'avis
    Route::post('/lien', [DeviceLinkController::class, 'store']); // liste 9 : carré à scanner
    Route::post('/password/forgot', [EmailController::class, 'forgot'])->middleware('throttle:mail'); // mot de passe oublié : code par email
    Route::post('/password/reset', [EmailController::class, 'reset']);
});

// Connexion WebSocket (Reverb) pour le jeu : désactivée si le serveur n'utilise pas Reverb.
Route::get('/realtime', fn () => response()->json([
    'enabled' => config('broadcasting.default') === 'reverb' && (bool) config('broadcasting.connections.reverb.key'),
    'key' => config('broadcasting.connections.reverb.key'),
    'host' => config('services.realtime.host'),
    'port' => config('services.realtime.port'),
    'scheme' => config('services.realtime.scheme'),
]));

Route::middleware(['auth:sanctum', 'not.banned'])->group(function () {
    Route::get('/me', [GameAccountController::class, 'me']);
    Route::put('/save', [GameAccountController::class, 'save'])->middleware('throttle:save');
    Route::get('/save/stamp', [GameAccountController::class, 'stamp'])->middleware('throttle:save'); // 2.75
    Route::post('/logout', [GameAccountController::class, 'logout']);
    Route::post('/weather', [WeatherController::class, 'set'])->middleware('throttle:admin'); // admins : changer la météo de sa session
    Route::post('/weather/ping', [WeatherController::class, 'ping'])->middleware('throttle:weather'); // l'admin est toujours là
    Route::post('/spawns', [SpawnController::class, 'store'])->middleware('throttle:admin'); // admins : faire apparaître dans sa session
    Route::delete('/account', [GameAccountController::class, 'destroy'])->middleware('throttle:account');
    Route::post('/gifts/claim', [AdminController::class, 'claimGifts'])->middleware('throttle:save'); // argent envoyé par un admin
    // 2.165 : guildes
    Route::middleware('throttle:mp')->group(function () {
        Route::get('/guild', [GuildController::class, 'show']);
        Route::get('/guilds', [GuildController::class, 'index']);
        Route::post('/guild', [GuildController::class, 'store']);
        Route::post('/guild/join', [GuildController::class, 'join']);
        Route::post('/guild/leave', [GuildController::class, 'leave']);
        Route::post('/guild/manage', [GuildController::class, 'manage']);
        Route::post('/guild/chat', [GuildController::class, 'chat']);
        Route::post('/guild/kills', [GuildController::class, 'kills']);
        Route::post('/guild/claim', [GuildController::class, 'claim']);
        Route::post('/guild/bank', [GuildController::class, 'bank']);
    });
    // module social : courrier, hôtel des ventes, concours de la semaine, duels amicaux
    Route::middleware('throttle:mp')->group(function () {
        Route::get('/mail', [MailController::class, 'index']);
        Route::post('/mail', [MailController::class, 'store']);
        Route::post('/mail/{id}/read', [MailController::class, 'read'])->whereNumber('id');
        Route::post('/mail/{id}/guess', [MailController::class, 'guess'])->whereNumber('id'); // cadeau emballé : deviner ce qu'il y a dedans
        Route::post('/mail/{id}/claim', [MailController::class, 'claim'])->whereNumber('id');
        Route::post('/mail/{id}/delete', [MailController::class, 'destroy'])->whereNumber('id');
        Route::get('/mail/sent', [MailController::class, 'sent']); // 2.201 : lettres envoyées et leur état
        Route::post('/mail/{id}/hide', [MailController::class, 'hideSent'])->whereNumber('id');
        Route::get('/auctions', [AuctionController::class, 'index']);
        Route::post('/auctions', [AuctionController::class, 'store']);
        Route::post('/auctions/{id}/bid', [AuctionController::class, 'bid'])->whereNumber('id');
        Route::get('/contest', [ContestController::class, 'show']);
        Route::post('/contest/vote', [ContestController::class, 'vote']);
        Route::post('/contest/pet', [ContestController::class, 'enter']);
        Route::post('/contest/claim', [ContestController::class, 'claim']);
        Route::post('/duel', [DuelController::class, 'store']);
        Route::post('/duel/answer', [DuelController::class, 'answer']);
        Route::post('/duel/leave', [DuelController::class, 'leave']);
    });
    Route::middleware('throttle:mp-hit')->group(function () {
        Route::get('/duel', [DuelController::class, 'show']); // lu chaque seconde pendant un duel
        Route::post('/duel/hit', [DuelController::class, 'hit']);
    });
    // module groupe : raid de guilde de la semaine, jeux de groupe (chat perché, cache-cache, roi de la colline)
    Route::middleware('throttle:mp')->group(function () {
        Route::post('/raid/claim', [GuildRaidController::class, 'claim']);
        Route::post('/party', [PartyGameController::class, 'store']);
        Route::post('/party/join', [PartyGameController::class, 'join']);
        Route::post('/party/start', [PartyGameController::class, 'start']);
        Route::post('/party/leave', [PartyGameController::class, 'leave']);
        Route::post('/mp/texte', [GameTextController::class, 'store']); // une phrase écrite dans un jeu à plusieurs
    });
    Route::middleware('throttle:mp-hit')->group(function () {
        Route::get('/raid', [GuildRaidController::class, 'show']);
        Route::post('/raid/hit', [GuildRaidController::class, 'hit']); // au plus 2 % toutes les 300 ms
        Route::get('/party', [PartyGameController::class, 'show']); // lu chaque seconde pendant une partie
        Route::post('/party/tag', [PartyGameController::class, 'tag']);
        Route::post('/party/zone', [PartyGameController::class, 'zone']);
        Route::post('/party/pull', [PartyGameController::class, 'pull']); // tir à la corde
        Route::post('/party/crew', [PartyGameController::class, 'crew']); // imposteur : réparer, saboter, voter
    });
    // module amis : stand de vente perso, parrainage, livre d'or, statues des légendes
    Route::middleware('throttle:mp')->group(function () {
        Route::get('/stalls', [StallController::class, 'index']);
        Route::post('/stalls', [StallController::class, 'store']);
        Route::post('/stalls/{id}/buy', [StallController::class, 'buy'])->whereNumber('id');
        Route::post('/stalls/{id}/cancel', [StallController::class, 'cancel'])->whereNumber('id');
        Route::get('/referral', [ReferralController::class, 'show']);
        Route::post('/referral', [ReferralController::class, 'enter']);
        Route::post('/referral/level', [ReferralController::class, 'level']);
        Route::get('/guestbook', [GuestbookController::class, 'show']);
        Route::post('/guestbook', [GuestbookController::class, 'store']);
        Route::post('/guestbook/{id}/delete', [GuestbookController::class, 'destroy'])->whereNumber('id');
    });
    // module événements : invasion de l'Île du Commerce, île de guilde, tournoi de la semaine
    Route::middleware('throttle:mp')->group(function () {
        Route::get('/invasion', [InvasionController::class, 'show']);
        Route::post('/invasion/claim', [InvasionController::class, 'claim']);
        Route::post('/invasion/admin', [InvasionController::class, 'admin']);
        Route::get('/ileguilde', [GuildIslandController::class, 'show']);
        Route::post('/ileguilde/place', [GuildIslandController::class, 'place']);
        Route::post('/ileguilde/remove', [GuildIslandController::class, 'remove']);
        // 2.229 : villages entre amis
        Route::get('/village', [VillageController::class, 'show']);
        Route::post('/village', [VillageController::class, 'store']);
        Route::post('/village/invite', [VillageController::class, 'invite']);
        Route::post('/village/accept', [VillageController::class, 'accept']);
        Route::post('/village/decline', [VillageController::class, 'decline']);
        Route::post('/village/leave', [VillageController::class, 'leave']);
        Route::post('/village/house', [VillageController::class, 'house']);
        Route::post('/village/rate', [VillageController::class, 'rate']);
        Route::post('/village/pass', [VillageController::class, 'pass']);
        Route::post('/village/unpass', [VillageController::class, 'unpass']);
        Route::get('/village/{id}/guest', [VillageController::class, 'guest'])->whereNumber('id');
        Route::get('/village/{id}/board', [VillageController::class, 'board'])->whereNumber('id');
        Route::post('/village/stall', [VillageController::class, 'stallOpen']);
        Route::post('/village/stall/close', [VillageController::class, 'stallClose']);
        Route::post('/village/stall/buy', [VillageController::class, 'stallBuy']);
        Route::post('/village/collect', [VillageController::class, 'collect']);
        Route::post('/village/kick', [VillageController::class, 'kick']);
        Route::post('/village/role', [VillageController::class, 'role']);
        Route::post('/village/move', [VillageController::class, 'move']);
        Route::post('/village/move/cancel', [VillageController::class, 'moveCancel']);
        Route::post('/village/move/answer', [VillageController::class, 'moveAnswer']);
        Route::post('/village/deposit', [VillageController::class, 'deposit']);
        Route::post('/village/withdraw', [VillageController::class, 'withdraw']);
        Route::post('/village/xp', [VillageController::class, 'xp']);
        Route::post('/village/claim', [VillageController::class, 'claim']);
        Route::post('/village/emblem', [VillageController::class, 'emblem']);
        Route::post('/village/chat', [VillageController::class, 'chat']);
        Route::get('/villages', [VillageController::class, 'index']);
        Route::post('/village/ask', [VillageController::class, 'ask']);
        Route::post('/village/answer', [VillageController::class, 'answer']);
        Route::get('/tournoi', [TournamentController::class, 'show']);
        Route::post('/tournoi/join', [TournamentController::class, 'join']);
        Route::post('/tournoi/claim', [TournamentController::class, 'claim']);
        Route::post('/tournoi/admin', [TournamentController::class, 'admin']);
    });
    Route::post('/invasion/kill', [InvasionController::class, 'kill'])->middleware('throttle:mp-hit'); // au plus 3 monstres par seconde
    // module social 2 : boss de la semaine (vie commune à tout le serveur), meilleurs amis, journal du serveur, galerie de photos
    Route::middleware('throttle:mp')->group(function () {
        Route::get('/bossmonde', [WorldBossController::class, 'show']);
        Route::post('/bossmonde/claim', [WorldBossController::class, 'claim']);
        Route::post('/bossmonde/admin', [WorldBossController::class, 'admin']);
        Route::get('/meilleurami', [BestFriendController::class, 'show']);
        Route::post('/meilleurami', [BestFriendController::class, 'choose']);
        Route::post('/nouvelles', [NewsController::class, 'store']);
        Route::get('/place', [TownController::class, 'show']); // liste 10 : le village des îles
        Route::post('/place/vote', [TownController::class, 'vote']);
        Route::get('/articles', [ArticleController::class, 'index']); // liste 10 : le journal des reporters
        Route::post('/articles', [ArticleController::class, 'store']);
        Route::post('/articles/{id}/delete', [ArticleController::class, 'destroy'])->whereNumber('id');
        Route::get('/shirts', [ShirtController::class, 'index']); // liste 10 : le dessin du t-shirt (0 : le mien)
        Route::post('/shirts', [ShirtController::class, 'store']);
        Route::get('/shirts/{user}', [ShirtController::class, 'show'])->whereNumber('user');
        Route::post('/shirts/{user}/delete', [ShirtController::class, 'destroy'])->whereNumber('user');
        Route::post('/friendbook/boss', [FriendbookController::class, 'boss']); // liste 10 : journal d'amitié
        Route::get('/friendbook/{user}', [FriendbookController::class, 'show'])->whereNumber('user');
        Route::post('/friendbook/{user}/photo', [FriendbookController::class, 'photo'])->whereNumber('user');
        Route::post('/friendbook/{user}/photo/{id}/delete', [FriendbookController::class, 'destroy'])->whereNumber(['user', 'id']);
        Route::get('/meetups', [MeetupController::class, 'index']); // liste 10 : rendez-vous entre amis
        Route::post('/meetups', [MeetupController::class, 'store']);
        Route::post('/meetups/{id}/answer', [MeetupController::class, 'answer'])->whereNumber('id');
        Route::post('/meetups/{id}/delete', [MeetupController::class, 'destroy'])->whereNumber('id');
        Route::post('/watch/{user}', [WatchController::class, 'ask'])->whereNumber('user'); // liste 10 : regarder un ami jouer
        Route::post('/watch/{user}/answer', [WatchController::class, 'answer'])->whereNumber('user');
        Route::get('/thanks', [ThanksController::class, 'index']); // liste 10 : dire merci
        Route::post('/thanks/{user}', [ThanksController::class, 'store'])->whereNumber('user');
        Route::get('/galerie', [PhotoController::class, 'index']);
        Route::post('/galerie', [PhotoController::class, 'store']);
        Route::post('/galerie/{id}/vote', [PhotoController::class, 'vote'])->whereNumber('id');
        Route::post('/galerie/{id}/delete', [PhotoController::class, 'destroy'])->whereNumber('id');
    });
    // 2.177 : messages au sol, anniversaire du compte, sondage du jour, petites annonces, carte de visite, fantômes des records
    Route::middleware('throttle:mp')->group(function () {
        Route::get('/motsol', [GroundMessageController::class, 'index']);
        Route::post('/motsol', [GroundMessageController::class, 'store']);
        Route::post('/motsol/{id}/delete', [GroundMessageController::class, 'destroy'])->whereNumber('id');
        Route::post('/motsol/{id}/report', [GroundMessageController::class, 'report'])->whereNumber('id');
        Route::get('/anniversaire', [BirthdayController::class, 'show']);
        Route::post('/anniversaire/claim', [BirthdayController::class, 'claim']);
        Route::get('/sondage', [PollController::class, 'show']);
        Route::post('/sondage', [PollController::class, 'vote']);
        Route::get('/annonces', [ClassifiedController::class, 'index']);
        Route::post('/annonces', [ClassifiedController::class, 'store']);
        Route::post('/annonces/{id}/delete', [ClassifiedController::class, 'destroy'])->whereNumber('id');
        Route::post('/annonces/{id}/report', [ClassifiedController::class, 'report'])->whereNumber('id');
        Route::get('/carte', [ProfileCardController::class, 'show']);
        Route::get('/fantome', [RaceGhostController::class, 'show']);
        Route::post('/fantome', [RaceGhostController::class, 'store']);
    });
    Route::post('/bossmonde/hit', [WorldBossController::class, 'hit'])->middleware('throttle:mp-hit'); // au plus 2 000 points toutes les 2 s
    Route::put('/account/pseudo', [GameAccountController::class, 'changePseudo'])->middleware('throttle:account');
    Route::get('/account/appareils', [DeviceController::class, 'index'])->middleware('throttle:mp'); // mes appareils connectés
    Route::post('/account/appareils/autres', [DeviceController::class, 'destroyOthers'])->middleware('throttle:mp');
    Route::delete('/account/appareils/{id}', [DeviceController::class, 'destroy'])->whereNumber('id')->middleware('throttle:mp');
    Route::put('/account/password', [GameAccountController::class, 'changePassword'])->middleware('throttle:account');
    Route::post('/account/email', [EmailController::class, 'send'])->middleware('throttle:mail'); // relier un email (code envoyé)
    Route::post('/account/email/verify', [EmailController::class, 'verify'])->middleware('throttle:account');
    Route::delete('/account/email', [EmailController::class, 'remove'])->middleware('throttle:account');

    Route::get('/admin/users', [AdminController::class, 'index'])->middleware('throttle:admin'); // tableau de tous les comptes
    Route::post('/admin/annonce', [AnnouncementController::class, 'store'])->middleware('throttle:admin'); // 2.191 : annonce à tous les joueurs
    Route::get('/admin/annonce/brouillons', [AnnouncementDraftController::class, 'index'])->middleware('throttle:admin'); // liste 10 : relue par un autre roi
    Route::post('/admin/annonce/brouillons/{id?}', [AnnouncementDraftController::class, 'store'])->whereNumber('id')->middleware('throttle:admin');
    Route::post('/admin/annonce/brouillons/{id}/valider', [AnnouncementDraftController::class, 'approve'])->whereNumber('id')->middleware('throttle:admin');
    Route::post('/admin/annonce/brouillons/{id}/renvoyer', [AnnouncementDraftController::class, 'refuse'])->whereNumber('id')->middleware('throttle:admin');
    Route::post('/admin/annonce/brouillons/{id}/effacer', [AnnouncementDraftController::class, 'destroy'])->whereNumber('id')->middleware('throttle:admin');
    Route::get('/motdepasse2', [SecondPasswordController::class, 'show'])->middleware('throttle:admin'); // liste 10 : deuxième mot de passe des admins
    Route::post('/motdepasse2', [SecondPasswordController::class, 'store'])->middleware('throttle:auth');
    Route::post('/motdepasse2/enlever', [SecondPasswordController::class, 'destroy'])->middleware('throttle:auth');
    Route::post('/admin/annonce/stop', [AnnouncementController::class, 'stop'])->middleware('throttle:admin');
    Route::get('/admin/annonce/prevues', [AnnouncementController::class, 'planned'])->middleware('throttle:admin'); // liste 6 : annonces programmées
    Route::post('/admin/annonce/{id}/annuler', [AnnouncementController::class, 'cancel'])->whereNumber('id')->middleware('throttle:admin');
    Route::get('/admin/joueurs-par-heure', [ChatFilterController::class, 'hours'])->middleware('throttle:admin'); // liste 6 : graphique des rois
    Route::get('/admin/journal', [AnnouncementController::class, 'journal'])->middleware('throttle:admin'); // 2.191 : journal des actions admin (rois)
    Route::get('/admin/stats', [ChatFilterController::class, 'stats'])->middleware('throttle:admin'); // 2.192 : statistiques des joueurs (admins)
    Route::middleware('throttle:admin')->group(function () { // 2.192 : mots interdits du tchat (rois)
        Route::get('/admin/mots', [ChatFilterController::class, 'index']);
        Route::post('/admin/mots', [ChatFilterController::class, 'store']);
        Route::post('/admin/mots/{id}', [ChatFilterController::class, 'update'])->whereNumber('id');
        Route::post('/admin/mots/{id}/delete', [ChatFilterController::class, 'destroy'])->whereNumber('id');
    });
    Route::get('/admin/guests', [AdminController::class, 'guests'])->middleware('throttle:admin'); // tableau des invités
    Route::post('/admin/guests/{n}/gift', [AdminController::class, 'giveGuest'])->whereNumber('n')->middleware('throttle:admin'); // 2.64 : cadeau à un invité
    Route::get('/admin/guests/{n}/save', [AdminController::class, 'guestSave'])->whereNumber('n')->middleware('throttle:admin'); // 2.64 : ouvrir sa partie
    Route::post('/admin/guests/{n}/save', [AdminController::class, 'guestSetSave'])->whereNumber('n')->middleware('throttle:admin'); // 2.64 : lui renvoyer
    Route::post('/admin/guests/{n}/watch', [AdminController::class, 'guestWatch'])->whereNumber('n')->middleware('throttle:admin'); // 2.66 : le regarder jouer
    Route::get('/admin/guests/{n}/live', [AdminController::class, 'guestLive'])->whereNumber('n')->middleware('throttle:remote');
    Route::post('/admin/guests/{n}/remote', [AdminController::class, 'guestRemote'])->whereNumber('n')->middleware('throttle:remote'); // 2.71 : ordres du roi à l'invité observé
    Route::post('/admin/guests/{n}/reset', [AdminController::class, 'guestReset'])->whereNumber('n')->middleware('throttle:admin'); // 2.66 : réinitialiser
    Route::post('/admin/user/{pseudo}/reset', [AdminController::class, 'resetPlayer'])->middleware('throttle:admin'); // 2.66 : réinitialiser un compte
    Route::post('/admin/user/{pseudo}/remote', [AdminController::class, 'remote'])->middleware('throttle:remote'); // 2.52 : ordres du roi au joueur observé
    Route::post('/admin/abdicate', [AdminController::class, 'abdicate'])->middleware('throttle:admin'); // renoncer à ses pouvoirs
    Route::post('/admin/user/{pseudo}/join', [MultiplayerController::class, 'adminJoin'])->middleware('throttle:admin'); // rejoindre sa session
    Route::post('/admin/user/{pseudo}/tp', [MultiplayerController::class, 'adminTp'])->middleware('throttle:admin'); // se téléporter sur lui
    // Administration (admins du jeu seulement) : infos d'un compte, nommer un admin, bannir, débannir.
    Route::prefix('admin/user/{pseudo}')->middleware('throttle:admin')->group(function () {
        Route::get('/', [AdminController::class, 'show']);
        Route::post('/admin', [AdminController::class, 'setAdmin']);
        Route::post('/ban', [AdminController::class, 'ban']);
        Route::post('/unban', [AdminController::class, 'unban']);
        Route::post('/kick', [AdminController::class, 'kick']);
        Route::post('/perms', [AdminController::class, 'setPerms']); // 2.196 : vendre, donner, miser… autorisé ou non
        Route::post('/notice', [AdminController::class, 'setLoginNotice']); // 2.204 : message qui bloque une connexion
        Route::post('/perms/items', [AdminController::class, 'setItemPerms']); // 2.197 : objets interdits par action
        Route::post('/boards', [AdminController::class, 'setBoards']); // 2.179 : panneaux de classement où il apparaît
        Route::post('/money', [AdminController::class, 'giveMoney']); // argent et/ou force
        Route::post('/delete', [AdminController::class, 'destroyAccount']);
        Route::post('/king', [AdminController::class, 'setKing']); // Gaspard seulement
        Route::post('/login', [AdminController::class, 'loginAs']); // se connecter au compte (Gaspard et rois)
        Route::get('/save', [AdminController::class, 'playerSave']); // 2.52 : la partie du joueur observé (rois)
    });

    // 2.214 : outils des admins (geler, avertir, notes, sauvegardes d'avant, suspects, objets, événements programmés)
    Route::middleware('throttle:admin')->group(function () {
        Route::post('/admin/user/{pseudo}/freeze', [AdminPlusController::class, 'freeze']);
        Route::post('/admin/user/{pseudo}/warn', [AdminPlusController::class, 'warn']);
        Route::post('/admin/user/{pseudo}/notes', [AdminPlusController::class, 'addNote']);
        Route::post('/admin/notes/{id}/delete', [AdminPlusController::class, 'deleteNote'])->whereNumber('id');
        Route::get('/admin/user/{pseudo}/saves', [AdminPlusController::class, 'saves']);
        Route::post('/admin/user/{pseudo}/restore', [AdminPlusController::class, 'restore']);
        Route::post('/admin/user/{pseudo}/delete-reason', [AdminPlusController::class, 'deleteReason']);
        Route::post('/admin/user/{pseudo}/notification', [AdminPlusController::class, 'notify']); // 2.221 : notification personnalisée
        Route::post('/admin/user/{pseudo}/pseudo', [AdminPlusController::class, 'rename']); // 2.222 : changer son pseudo sans son mot de passe
        Route::get('/admin/suspects', [AdminPlusController::class, 'suspects']);
        Route::post('/admin/assistant', [AdminAssistantController::class, 'ask']); // trouver des comptes en écrivant ce qu'on cherche
        Route::get('/admin/objets', [AdminPlusController::class, 'items']);
        Route::get('/admin/evenements', [AdminPlusController::class, 'adminEvents']);
        Route::post('/admin/evenements', [AdminPlusController::class, 'storeEvent']);
        Route::post('/admin/evenements/{id}/delete', [AdminPlusController::class, 'deleteEvent'])->whereNumber('id');
    });
    Route::middleware('throttle:mp')->group(function () {
        Route::get('/statut', [AdminPlusController::class, 'status']); // gelé ? avertissements pas lus ?
        Route::post('/avertissements/{id}/vu', [AdminPlusController::class, 'seenWarning'])->whereNumber('id');
        Route::post('/notifications/{id}/vue', [AdminPlusController::class, 'seenNotification'])->whereNumber('id');
        Route::post('/push/abonner', [PushController::class, 'subscribe']);
        Route::post('/push/desabonner', [PushController::class, 'unsubscribe']);
        Route::post('/evenements/{id}/cadeau', [AdminPlusController::class, 'claimGift'])->whereNumber('id');
    });

    // 2.209 : signaler un joueur, prix moyens du marché, prêts entre joueurs, coffre partagé entre amis
    Route::middleware('throttle:mp')->group(function () {
        Route::post('/report', [SocialPlusController::class, 'report']);
        Route::get('/report/mine', [SocialPlusController::class, 'myReports']); // 2.260
        Route::get('/course-du-jour', [DailyRunController::class, 'show']); // 2.263 : la course du jour et son classement
        Route::post('/course-du-jour/depart', [DailyRunController::class, 'start']);
        Route::post('/course-du-jour/arrivee', [DailyRunController::class, 'finish']);
        Route::get('/market/prices', [SocialPlusController::class, 'prices']);
        Route::get('/loans', [SocialPlusController::class, 'loans']);
        Route::post('/loans', [SocialPlusController::class, 'askLoan']);
        Route::post('/loans/claim', [SocialPlusController::class, 'claimLoans']);
        Route::post('/loans/{id}/answer', [SocialPlusController::class, 'answerLoan'])->whereNumber('id');
        Route::post('/loans/{id}/cancel', [SocialPlusController::class, 'cancelLoan'])->whereNumber('id');
        Route::post('/loans/{id}/take', [SocialPlusController::class, 'takeLoan'])->whereNumber('id');
        Route::post('/loans/{id}/repay', [SocialPlusController::class, 'repayLoan'])->whereNumber('id');
        Route::post('/loans/{id}/interest', [SocialPlusController::class, 'payInterest'])->whereNumber('id');
        Route::get('/coffre/{pseudo}', [SocialPlusController::class, 'showChest']);
        Route::post('/coffre/{pseudo}/put', [SocialPlusController::class, 'putChest']);
        Route::post('/coffre/{pseudo}/take', [SocialPlusController::class, 'takeChest']);
    });
    Route::get('/admin/reports', [SocialPlusController::class, 'reports'])->middleware('throttle:admin');
    Route::get('/admin/erreurs', [ClientErrorController::class, 'index'])->middleware('throttle:admin'); // 2.261 : les rois
    Route::post('/admin/erreurs/effacer', [ClientErrorController::class, 'clear'])->middleware('throttle:admin');
    Route::post('/admin/reports/{id}/close', [SocialPlusController::class, 'closeReport'])->whereNumber('id')->middleware('throttle:admin');

    // Décembre 2026 : codes cadeaux, créations des joueurs, mur de graffitis, jeux à deux, montures à louer, cartes postales
    Route::middleware('throttle:mp')->group(function () {
        Route::post('/codes', [GiftCodeController::class, 'redeem'])->middleware('throttle:10,1');
        Route::get('/creations', [CreationController::class, 'index']);
        Route::post('/creations', [CreationController::class, 'store']);
        Route::get('/creations/{id}', [CreationController::class, 'show'])->whereNumber('id');
        Route::post('/creations/{id}/start', [CreationController::class, 'start'])->whereNumber('id');
        Route::post('/creations/{id}/finish', [CreationController::class, 'finish'])->whereNumber('id');
        Route::post('/creations/{id}/rate', [CreationController::class, 'rate'])->whereNumber('id');
        Route::post('/creations/{id}/delete', [CreationController::class, 'destroy'])->whereNumber('id');
        Route::post('/words', [ChatFilterController::class, 'word']); // un petit mot à montrer aux autres (arme gravée)
        Route::get('/wall', [WallController::class, 'show']);
        Route::post('/wall', [WallController::class, 'store']);
        Route::get('/boards', [BoardGameController::class, 'index']);
        Route::post('/boards', [BoardGameController::class, 'store']);
        Route::get('/boards/{id}', [BoardGameController::class, 'show'])->whereNumber('id');
        Route::post('/boards/{id}/accept', [BoardGameController::class, 'accept'])->whereNumber('id');
        Route::post('/boards/{id}/leave', [BoardGameController::class, 'leave'])->whereNumber('id');
        Route::post('/boards/{id}/play', [BoardGameController::class, 'play'])->whereNumber('id');
        Route::get('/rentals', [MountRentalController::class, 'index']);
        Route::post('/rentals', [MountRentalController::class, 'store']);
        Route::post('/rentals/{id}/rent', [MountRentalController::class, 'rent'])->whereNumber('id');
        Route::post('/rentals/{id}/cancel', [MountRentalController::class, 'destroy'])->whereNumber('id');
        // Liste 9 : ouvrir l'ordinateur avec le téléphone, copie de ma partie, endroits difficiles, corbeille des comptes
        Route::get('/lien/{code}', [DeviceLinkController::class, 'show']);
        Route::post('/lien/{code}', [DeviceLinkController::class, 'approve']);
        Route::get('/account/copie', [SaveCopyController::class, 'show']);
        Route::post('/admin/copie/verifier', [SaveCopyController::class, 'check']);
        Route::post('/admin/copie/remettre', [SaveCopyController::class, 'restore']);
        Route::post('/endroits', [HardSpotController::class, 'store']);
        Route::get('/admin/endroits', [HardSpotController::class, 'index']);
        Route::get('/admin/corbeille', [AccountTrashController::class, 'index']);
        Route::post('/admin/corbeille/{pseudo}/remettre', [AccountTrashController::class, 'restore']);
        // Liste 9 : cadeaux à plusieurs et cartes au trésor pour un ami
        Route::get('/cagnottes', [GroupGiftController::class, 'index']);
        Route::post('/cagnottes', [GroupGiftController::class, 'store']);
        Route::post('/cagnottes/{id}/part', [GroupGiftController::class, 'part'])->whereNumber('id');
        Route::post('/cagnottes/{id}/envoyer', [GroupGiftController::class, 'send'])->whereNumber('id');
        Route::post('/cagnottes/{id}/annuler', [GroupGiftController::class, 'cancel'])->whereNumber('id');
        Route::get('/tresors-amis', [TreasureMapController::class, 'index']);
        Route::post('/tresors-amis', [TreasureMapController::class, 'store']);
        Route::post('/tresors-amis/{id}/creuser', [TreasureMapController::class, 'dig'])->whereNumber('id');
        Route::get('/postcards', [PostcardController::class, 'index']);
        Route::post('/postcards', [PostcardController::class, 'store']);
        Route::post('/postcards/{id}/delete', [PostcardController::class, 'destroy'])->whereNumber('id');
        // Noël 2026 : records des petits jeux, maire du village, colocation, bracelets, histoires, photo de classe
        Route::get('/scores/{game}', [GameScoreController::class, 'show'])->whereIn('game', array_keys(GameScoreController::GAMES));
        Route::post('/scores/{game}', [GameScoreController::class, 'store'])->whereIn('game', array_keys(GameScoreController::GAMES));
        Route::get('/mairie', [MayorController::class, 'show']);
        Route::post('/mairie/vote', [MayorController::class, 'vote']);
        Route::post('/mairie', [MayorController::class, 'decide']);
        Route::get('/coloc', [SharedHomeController::class, 'show']);
        Route::post('/coloc', [SharedHomeController::class, 'store']);
        Route::post('/coloc/invite', [SharedHomeController::class, 'invite']);
        Route::post('/coloc/answer', [SharedHomeController::class, 'answer']);
        Route::post('/coloc/leave', [SharedHomeController::class, 'leave']);
        Route::post('/coloc/decor', [SharedHomeController::class, 'decor']);
        Route::get('/bracelets', [KeepsakeController::class, 'bracelets']);
        Route::post('/bracelets', [KeepsakeController::class, 'storeBracelet']);
        Route::post('/bracelets/{id}/finish', [KeepsakeController::class, 'finishBracelet'])->whereNumber('id');
        Route::post('/bracelets/{id}/delete', [KeepsakeController::class, 'deleteBracelet'])->whereNumber('id');
        Route::get('/histoires', [KeepsakeController::class, 'stories']);
        Route::post('/histoires', [KeepsakeController::class, 'storeStory']);
        Route::post('/histoires/{id}/delete', [KeepsakeController::class, 'deleteStory'])->whereNumber('id');
        Route::get('/classe', [KeepsakeController::class, 'classPhoto']);
        Route::post('/classe', [KeepsakeController::class, 'joinClass']);
        Route::post('/classe/leave', [KeepsakeController::class, 'leaveClass']);
        // liste 4 : bingo du dimanche
        Route::get('/bingo', [BingoController::class, 'show']);
        Route::post('/bingo', [BingoController::class, 'buy']);
        Route::get('/ligue', [LeagueController::class, 'show']);
        Route::get('/vengeance', [NemesisController::class, 'index']);
        Route::post('/vengeance', [NemesisController::class, 'store']);
        Route::post('/vengeance/{id}', [NemesisController::class, 'slay'])->whereNumber('id');
        Route::get('/radio', [RadioController::class, 'show']);
        Route::post('/radio', [RadioController::class, 'store']);
        Route::post('/radio/{id}/enlever', [RadioController::class, 'drop'])->whereNumber('id');
        Route::get('/village/journal', [VillageJournalController::class, 'show']);
        Route::get('/village/epreuves', [VillageWarController::class, 'show']);
        Route::post('/village/epreuves', [VillageWarController::class, 'add']);
        Route::get('/idees', [SuggestionController::class, 'index']);
        Route::post('/idees', [SuggestionController::class, 'store']);
        Route::post('/idees/{id}/vote', [SuggestionController::class, 'vote'])->whereNumber('id');
        Route::post('/idees/{id}/effacer', [SuggestionController::class, 'destroy'])->whereNumber('id');
    });
    Route::middleware('throttle:admin')->prefix('admin')->group(function () {
        Route::post('/bingo', [BingoController::class, 'start']);
        Route::post('/epreuves', [VillageWarController::class, 'start']);
        Route::post('/idees/{id}', [SuggestionController::class, 'answer'])->whereNumber('id');
        Route::get('/codes', [GiftCodeController::class, 'index']);
        Route::post('/codes', [GiftCodeController::class, 'store']);
        Route::post('/codes/{id}/stop', [GiftCodeController::class, 'stop'])->whereNumber('id');
        Route::get('/creations', [CreationController::class, 'waiting']);
        Route::post('/creations/{id}', [CreationController::class, 'review'])->whereNumber('id');
        Route::post('/wall/{slot}/clear', [WallController::class, 'destroy'])->whereNumber('slot');
    });

    // Commandes admin de décembre 2026 (c'est le contrôleur qui vérifie les droits : admin, ou aide-admin)
    Route::middleware('throttle:admin')->prefix('admin')->group(function () {
        Route::post('/serveur/maintenance', [ServerController::class, 'maintenance']);
        Route::post('/serveur/tchat', [ServerController::class, 'slow']);
        Route::post('/serveur/ile', [ServerController::class, 'island']);
        Route::post('/serveur/bonus', [ServerController::class, 'bonus']);
        Route::post('/serveur/regles', [ServerController::class, 'rules']);
        Route::post('/serveur/modeles', [ServerController::class, 'models']); // liste 7 : les rois
        Route::get('/bilans', [ServerController::class, 'reports']);
        Route::post('/choses/{id?}', [ServerController::class, 'put'])->whereNumber('id');
        Route::post('/choses/{id}/enlever', [ServerController::class, 'drop'])->whereNumber('id');
        Route::post('/choses/lot', [ServerController::class, 'paste']);
        Route::post('/choses/enlever', [ServerController::class, 'dropMany']);
        Route::post('/iles/{id?}', [AdminIslandController::class, 'store'])->whereNumber('id');
        Route::post('/iles/{id}/publier', [AdminIslandController::class, 'publish'])->whereNumber('id');
        Route::post('/iles/{id}/effacer', [AdminIslandController::class, 'destroy'])->whereNumber('id');
        Route::post('/atelier/{id?}', [AdminCreationController::class, 'store'])->whereNumber('id');
        Route::post('/atelier/{id}/publier', [AdminCreationController::class, 'publish'])->whereNumber('id');
        Route::post('/atelier/{id}/effacer', [AdminCreationController::class, 'destroy'])->whereNumber('id');
        Route::get('/tchat', [ServerController::class, 'messages']);
        Route::post('/tchat/effacer/{id?}', [ServerController::class, 'erase'])->whereNumber('id');
        Route::post('/rassembler', [ServerController::class, 'gather']);
        Route::post('/fairedire', [ServerController::class, 'speak']);
        Route::post('/direct', [LiveShowController::class, 'store']);
        Route::get('/direct/modeles', [ShowTemplateController::class, 'index']); // liste 10 : animations gardées en modèle
        Route::post('/direct/modeles', [ShowTemplateController::class, 'store']);
        Route::post('/direct/modeles/{id}/lancer', [ShowTemplateController::class, 'launch'])->whereNumber('id');
        Route::post('/direct/modeles/{id}/effacer', [ShowTemplateController::class, 'destroy'])->whereNumber('id');
        Route::post('/direct/{id}/stop', [LiveShowController::class, 'stop'])->whereNumber('id');
        Route::post('/cadeautous', [HelpdeskController::class, 'giveAll']);
        Route::post('/cadeautous/{batch}/annuler', [HelpdeskController::class, 'undoAll'])->where('batch', '[A-Za-z0-9]{16}');
        Route::post('/cadeau/{id}/annuler', [HelpdeskController::class, 'undoGift'])->whereNumber('id');
        Route::post('/avertissement/{id}/annuler', [HelpdeskController::class, 'undoWarn'])->whereNumber('id');
        Route::get('/user/{pseudo}/historique', [HelpdeskController::class, 'history']);
        Route::post('/echange/{id}/annuler', [HelpdeskController::class, 'undoTrade'])->whereNumber('id');
        Route::get('/doubles', [HelpdeskController::class, 'doubles']);
        Route::get('/questions', [HelpdeskController::class, 'questions']);
        Route::post('/questions/{id}', [HelpdeskController::class, 'answer'])->whereNumber('id');
        Route::get('/pardons', [HelpdeskController::class, 'appeals']);
        Route::post('/pardons/{id}', [HelpdeskController::class, 'judge'])->whereNumber('id');
        Route::get('/surveiller', [HelpdeskController::class, 'watched']);
        Route::post('/user/{pseudo}/surveiller', [HelpdeskController::class, 'watch']);
        Route::post('/user/{pseudo}/normal', [HelpdeskController::class, 'clearSuspect']);
        Route::get('/moderateurs', [HelpdeskController::class, 'moderators']);
        Route::post('/user/{pseudo}/moderateur', [HelpdeskController::class, 'moderator']);
        Route::get('/tableau', [HelpdeskController::class, 'dashboard']);
    });
    Route::middleware('throttle:mp')->group(function () {
        Route::post('/appareil', [HelpdeskController::class, 'device']);
        Route::get('/questions', [HelpdeskController::class, 'myQuestions']);
        Route::post('/questions', [HelpdeskController::class, 'ask']);
        Route::post('/direct/{id}/jouer', [LiveShowController::class, 'play'])->whereNumber('id');
        // liste 11 : l'île que tout le serveur construit, et les concours de la semaine
        Route::get('/ile', [IslandWorkController::class, 'show']);
        Route::post('/ile', [IslandWorkController::class, 'give']);
        Route::get('/concours/{kind}', [WeekContestController::class, 'show'])->whereIn('kind', WeekContestController::KINDS);
        Route::post('/concours/citrouille', [WeekContestController::class, 'pumpkin']);
        Route::post('/concours/bonhomme', [WeekContestController::class, 'snowman']);
        Route::post('/concours/bonhomme/{id}/vote', [WeekContestController::class, 'vote'])->whereNumber('id');
    });

    // Marché de l'île du Commerce : vendre et acheter des objets entre joueurs.
    Route::middleware('throttle:market')->group(function () {
        Route::get('/market', [MarketController::class, 'index']);
        Route::post('/market', [MarketController::class, 'store']);
        Route::get('/market/alerts', [MarketAlertController::class, 'index']); // « préviens-moi quand… »
        Route::post('/market/alerts', [MarketAlertController::class, 'store']);
        Route::delete('/market/alerts/{id}', [MarketAlertController::class, 'destroy'])->whereNumber('id');
        Route::get('/market/echanges', [MarketAlertController::class, 'exchanges']); // mes derniers échanges
        Route::post('/market/claim', [MarketController::class, 'claim']);
        Route::post('/market/close', [MarketController::class, 'close']);
        Route::post('/market/{id}/buy', [MarketController::class, 'buy'])->whereNumber('id');
        Route::post('/market/{id}/cancel', [MarketController::class, 'cancel'])->whereNumber('id');
    });

    // Multijoueur : sessions, présence (synchronisée plusieurs fois par seconde), chat, arène, tables d'échange.
    Route::prefix('mp')->group(function () {
        Route::post('/sync', [MultiplayerController::class, 'sync'])->middleware('throttle:mp-sync');
        Route::post('/arena/hit', [MultiplayerController::class, 'arenaHit'])->middleware('throttle:mp-hit');
        Route::middleware('throttle:mp')->group(function () {
            Route::post('/hello', [MultiplayerController::class, 'hello']);
            Route::get('/sessions', [MultiplayerController::class, 'sessions']);
            Route::post('/sessions', [MultiplayerController::class, 'create']);
            Route::post('/join', [MultiplayerController::class, 'join']);
            Route::post('/village', [MultiplayerController::class, 'villageJoin']); // 2.231 : session du village
            Route::post('/village/back', [MultiplayerController::class, 'villageBack']);
            Route::post('/session/visibility', [MultiplayerController::class, 'visibility']); // publique / privée
            Route::post('/chat', [MultiplayerController::class, 'chat']);
            Route::post('/treasure', [MultiplayerController::class, 'treasure']); // déterrer le trésor d'un monde (le même pour toute la session)
            Route::post('/invite', [MultiplayerController::class, 'invite']);
            Route::post('/arena/enter', [MultiplayerController::class, 'arenaEnter']);
            Route::post('/arena/dead', [MultiplayerController::class, 'arenaDead']);
            Route::post('/arena/leave', [MultiplayerController::class, 'arenaLeaveRoute']);
            Route::post('/arena/claim', [MultiplayerController::class, 'arenaClaim']);
            Route::get('/arena/history', [MultiplayerController::class, 'arenaHistory']); // 2.191 : mes derniers combats d'arène
            Route::post('/trade/{id}', [MultiplayerController::class, 'tradeOffer'])->whereNumber('id');
            Route::post('/trade/{id}/ok', [MultiplayerController::class, 'tradeOk'])->whereNumber('id');
            Route::post('/trade/{id}/undo', [TradeUndoController::class, 'store'])->whereNumber('id'); // liste 10 : revenir en arrière à deux
            Route::post('/trade/{id}/applied', [MultiplayerController::class, 'tradeApplied'])->whereNumber('id');
            Route::get('/friends', [MultiplayerController::class, 'friends']);
            Route::post('/friends', [MultiplayerController::class, 'friendRequest']);
            Route::post('/friends/{id}/accept', [MultiplayerController::class, 'friendAccept'])->whereNumber('id');
            Route::post('/friends/{id}/remove', [MultiplayerController::class, 'friendRemove'])->whereNumber('id');
            Route::post('/friends/{id}/join', [MultiplayerController::class, 'friendJoin'])->whereNumber('id');
        });
    });
});
