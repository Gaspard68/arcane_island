<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /** Le souvenir d'une connexion réussie de ce joueur à cette adresse (l'adresse n'est pas gardée en clair). */
    public static function knownPlace(string $pseudo, string $ip): string
    {
        return 'auth-ok.'.hash_hmac('sha256', mb_strtolower($pseudo).'|'.$ip, (string) config('app.key'));
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Limites de requêtes, chacune avec son propre compteur : la synchronisation multijoueur
        // (plusieurs fois par seconde) ne doit pas épuiser la limite de la sauvegarde, du chat, etc.
        $by = fn (string $name, int $perMinute) => RateLimiter::for($name, fn (Request $r) => Limit::perMinute($perMinute)->by($name.'|'.($r->user()?->id ?: $r->ip())));
        // inscription, connexion : 10 par minute pour un appareil, et 30 par heure pour un même pseudo (deviner un mot de passe depuis plusieurs appareils) ;
        // là où le joueur s'est déjà connecté, les essais sont comptés à part : un autre ne peut pas l'empêcher de se connecter en se trompant exprès
        RateLimiter::for('auth', function (Request $r) {
            $name = $r->input('pseudo') ?? $r->input('login');
            $name = is_string($name) ? mb_strtolower(trim($name)) : '';
            $home = $name !== '' && Cache::has(self::knownPlace($name, (string) $r->ip()));

            return [
                Limit::perMinute(10)->by('auth|'.($r->user()?->id ?: $r->ip())),
                Limit::perHour(30)->by('auth-u|'.($name ?: $r->ip()).($home ? '|'.$r->ip() : '')),
            ];
        });
        $by('save', 120);       // sauvegarde de la partie
        $by('account', 10);     // suppression du compte
        $by('admin', 60);       // commandes d'administration
        $by('market', 120);     // stands de l'île du Commerce
        $by('mp-sync', 400);    // synchronisation multijoueur (4 par seconde)
        $by('mp', 200);         // sessions, chat, amis, invitations, échanges, arène
        $by('mp-hit', 600);     // coups dans l'arène
        $by('board', 30);
        $by('remote', 600);     // ordres d'un roi au joueur qu'il observe (attaques…)       // classements de l'Île de départ
        $by('guest', 12);
        $by('weather', 30);     // météo commune (lue toutes les 15 s)
        $by('serveur', 90);     // état du serveur et choses posées (lus toutes les 15 s, et quand un admin change quelque chose)
        $by('spawns', 40);      // apparitions des admins (lues toutes les 3 s)
        $by('erreurs', 20);     // 2.261 : erreurs du jeu envoyées par les appareils
        // emails (codes) : 3 par minute et 10 par heure au plus, par joueur (ou par adresse IP sans compte)
        RateLimiter::for('mail', fn (Request $r) => [Limit::perMinute(3)->by('mail-m|'.($r->user()?->id ?: $r->ip())), Limit::perHour(10)->by('mail-h|'.($r->user()?->id ?: $r->ip()))]);
        $by('lien', 60);  // ordinateur qui attend le téléphone (une question toutes les 2 à 3 secondes)
        $by('guestlive', 240);  // 2.66 : position d'un invité regardé par un admin (~1 par seconde)       // signal des joueurs invités (toutes les 20 s)
    }
}
