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

Le jeu n’a pas besoin de base de données : les comptes et les sauvegardes restent dans le navigateur de chaque joueur.
