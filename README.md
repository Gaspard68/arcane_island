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
- Stands liés à la session et à la présence du vendeur sur l'île : `POST /api/market/close` ferme le stand et rend les objets invendus.
- Multijoueur (contrôleur `MultiplayerController`, tables `mp_*`, `arena_*`, `friendships`) : le jeu appelle `POST /api/mp/sync` 4 fois par seconde (présence, chat, événements, échanges, arène). Sessions de 45 joueurs max, code de partage qui change toutes les 15 min, publiques au bout d'1 h (`/api/mp/hello`, `/sessions`, `/join`), chat (`/chat`), invitations dans sa base (`/invite`), arène avec mises (`/arena/enter|hit|dead|leave|claim`), tables d'échange (`/trade/{id}`, `/ok`, `/applied`), amis (`/friends`, `/accept`, `/remove`, `/join`). Suppression du compte : `DELETE /api/account` (mot de passe).
- Pas de serveur de websockets à installer : tout passe par des requêtes HTTP. Sur Forge, prévoir assez de workers PHP-FPM (par ex. 20 ou plus) car chaque joueur en ligne fait environ 4 requêtes par seconde.
- Limites de requêtes séparées (`AppServiceProvider`) : `auth`, `save`, `account`, `market`, `mp-sync`, `mp`, `mp-hit`.
- Authentification par jeton (Laravel Sanctum). Le jeu garde le jeton dans le navigateur : on reste connecté à la réouverture.
- La partie est envoyée au serveur toutes les quelques secondes et quand on quitte la page. Une sauvegarde plus ancienne ne peut pas écraser une plus récente (réponse 409).
- Le mode invité reste possible ; un invité peut transformer sa partie en compte depuis l’onglet Compte.
- Tests : `php artisan test`.

## Temps réel (WebSocket avec Laravel Reverb)

Le multijoueur utilise des WebSockets (Laravel Reverb) : les positions passent directement entre les joueurs d'un même monde (10 fois par seconde, sans passer par PHP ni la base), et le chat, les coups de l'arène, les invitations et les échanges arrivent instantanément. Ce qui touche aux objets et à l'argent (mises, gains, échanges, stands) reste vérifié et enregistré par le serveur.

Si Reverb n'est pas installé ou ne répond pas, **le jeu marche quand même** : il repasse automatiquement sur la synchronisation HTTP (4 fois par seconde).

Mise en place sur Forge :

1. Dans Forge, sur le site : **Application → Laravel Reverb → activer** (Forge installe Reverb, le garde en marche et configure Nginx). Garder le port proposé.
2. Vérifier le `.env` du site (onglet Environment) : `BROADCAST_CONNECTION=reverb`, et les `REVERB_APP_ID`, `REVERB_APP_KEY`, `REVERB_APP_SECRET`, `REVERB_HOST`, `REVERB_PORT`, `REVERB_SCHEME` remplis par Forge.
3. Si l'adresse publique de Reverb n'est pas la même que `REVERB_HOST` (par exemple `ws.mondomaine.fr` en https), ajouter `REVERB_CLIENT_HOST`, `REVERB_CLIENT_PORT=443` et `REVERB_CLIENT_SCHEME=https`.
4. Redéployer. Dans le jeu, le panneau Multijoueur affiche « Connexion : ⚡ temps réel (WebSocket) » quand tout marche.

En local : `php artisan reverb:start` (port 8080) à côté de `php artisan serve`.

## Numéros de version (semantic-release)

Les versions sont faites automatiquement par **semantic-release**, à chaque push sur `main` dont la CI passe :
une **release GitHub** est créée (tag `vX.Y.Z`), le numéro est écrit dans le jeu (`GAME_VERSION` et une ligne dans `VERSIONS`)
et dans `CHANGELOG.md`, par un commit `chore(release): X.Y.Z [skip ci]`.

Le numéro dépend du message de commit (et une PR fusionnée donne toujours au moins un correctif) ([Conventional Commits](https://www.conventionalcommits.org/fr/)) :

| Message de commit | Exemple | Version |
| --- | --- | --- |
| `fix: …` | `fix: l'arène ne plante plus` | 2.75.0 → 2.75.**1** |
| `feat: …` | `feat: nouvelle île de glace` | 2.75.0 → 2.**76**.0 |
| `feat!: …` ou `BREAKING CHANGE:` | `feat!: nouvelles sauvegardes` | 2.75.0 → **3**.0.0 |
| `chore:`, `ci:`, `test:`, `docs:`, `refactor:`, `style:` | `ci: cache npm` | pas de nouvelle version |

Le texte après `feat:` / `fix:` / `perf:` est affiché dans l'historique des versions du jeu : l'écrire en français, pour les joueurs.
Après une release, faire `git pull` avant de modifier le jeu (le commit de release change `resources/game/index.html`).

Ne plus modifier `GAME_VERSION` ni `VERSIONS` à la main.

## CI/CD et sécurité (GitHub Actions)

`.github/workflows/ci.yml`, à chaque push et pull request :

1. **Tests PHP** (8.4 et 8.5) avec **100 % de couverture** exigée sur `app/` (`php artisan test --coverage --min=100`, pcov).
2. **Style PHP** : `vendor/bin/pint --test`.
3. **JavaScript** : syntaxe du jeu (`npm run check:game`), tests des scripts de release à 100 % (`npm run test:js`), build Vite.
4. **Sécurité** (`.github/workflows/security.yml`, aussi chaque lundi) :
   - secrets et mots de passe dans tout l'historique Git : **gitleaks** (exceptions vérifiées dans `.gitleaks.toml`) ;
   - dépendances vulnérables : **composer audit**, **npm audit** ;
   - vulnérabilités, secrets et mauvaises configurations : **Trivy** ;
   - analyse du code (SAST) PHP / JavaScript / GitHub Actions : **Semgrep**.
5. Sur `main` uniquement, si tout est vert : **release GitHub** (semantic-release), puis **mise en ligne** :
   appel du webhook de déploiement Forge (secret `FORGE_DEPLOY_WEBHOOK`, facultatif) et vérification que
   https://arcaneisland.tfs.im/version affiche la nouvelle version.

Pas de pull requests (un seul développeur) : tout est poussé directement sur `main`. Les dépendances vulnérables sont signalées par le scan de sécurité (CI et chaque lundi), puis mises à jour directement sur `main`. Si une PR est quand même fusionnée, elle crée toujours une release (au moins un correctif), même sans `feat:` ni `fix:`.

Pour lancer les mêmes vérifications en local :

```bash
php artisan test --coverage --min=100   # il faut pcov ou xdebug
vendor/bin/pint --test
npm ci && npm run check:game && npm run test:js
composer audit && npm audit --audit-level=high
```
