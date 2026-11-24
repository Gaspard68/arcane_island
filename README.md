# Arcane Island

Jeu d’aventure 3D dans le navigateur (Three.js), servi par une application **Laravel**.

Îles et univers à explorer en bateau, mondes reliés par des portails, monstres à apprivoiser en montures, armes à combiner, tenues, mini-jeux, trésors cachés, maison à construire, village visitable et arène.

## Où est le jeu

Tout le jeu tient dans un seul fichier : `resources/game/index.html`.
La route `/` (dans `routes/web.php`) renvoie ce fichier tel quel.

## Lancer en local

Il faut PHP 8.4 et Composer (le projet cible PHP 8.4).

```bash
composer install
cp .env.example .env
php artisan key:generate
php artisan serve --port=8765
```

Puis ouvrir http://localhost:8765.

## Déployer sur Laravel Forge

1. Dans Forge, créer un site, puis l’installer depuis le dépôt GitHub `greggythefly/arcane_island`, branche `main`.
2. Choisir **PHP 8.4** pour le site et garder le dossier web par défaut : `/public`.
3. Le script de déploiement par défaut de Forge suffit (`composer install`, `php artisan migrate --force`, `php artisan optimize`).
4. Activer le « Quick Deploy » pour que chaque push sur `main` mette le site à jour.

Le script de déploiement doit lancer `php artisan migrate --force` : c’est ce qui crée les tables des comptes joueurs et du marché.

## Comptes joueurs

Les comptes sont enregistrés dans la base de données : on crée un compte (pseudo + mot de passe), on se connecte depuis n’importe quel appareil et on retrouve sa partie.

- API (dans `routes/api.php`, contrôleur `GameAccountController`) : `POST /api/register`, `POST /api/login`, `GET /api/me`, `PUT /api/save`, `POST /api/logout`.
- Marché entre joueurs (île du Commerce, contrôleur `MarketController`, table `market_listings`) : `GET /api/market`, `POST /api/market` (mettre en vente), `POST /api/market/{id}/buy`, `POST /api/market/{id}/cancel`, `POST /api/market/claim` (le vendeur récupère ses gains). Une annonce n’est vendue qu’une fois et le vendeur n’est payé qu’une fois.
- Authentification par jeton (Laravel Sanctum). Le jeu garde le jeton dans le navigateur : on reste connecté à la réouverture.
- La partie est envoyée au serveur toutes les quelques secondes et quand on quitte la page. Une sauvegarde plus ancienne ne peut pas écraser une plus récente (réponse 409).
- Le mode invité reste possible ; un invité peut transformer sa partie en compte depuis l’onglet Compte.
- Tests : `php artisan test`.
