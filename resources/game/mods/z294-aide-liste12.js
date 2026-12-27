/* ===== Liste 12, étape 7 : l'aide, les commandes et le tuto des nouveautés ===== */
(() => {
  'use strict';
  const K = window.K2, {item, btn, row} = K;

  /* /robots : le même choix que dans la fenêtre d'un jeu, avec toutes tes étoiles */
  const NOMS = [__t('🙂 Faciles'), __t('😐 Normaux'), __t('😤 Forts')];
  PANELS.robots294 = {title: () => __t('🤖 Le niveau des robots'), html: () => {
    const n = NX.nivVoulu(), f = K.data('robots', {n: 1, f: {}}).f || {}, l = Object.keys(f).filter(k => f[k] && WORLDS[k]);
    return item(__t('Quand tu joues seul, tes adversaires sont'), row(NOMS.map((t, i) => btn('nx_niv', t, ` data-k="${i}" aria-pressed="${i === n}"`, i === n ? 'green' : 'alt')).join('')) + `<small>${__tt`Une victoire rapporte ${Math.round(NX.PRIX[n] * 100)} % de la récompense normale. Plus ton niveau est haut, plus elle est grande.`}</small>`)
      + item(__t('⭐ Tes victoires contre des robots forts'), l.length ? l.map(k => `${esc(WORLDS[k].name)} : ${f[k]}`).join('<br>') : __t('Aucune pour l’instant. Choisis « Forts », puis gagne une partie !')) + `<small>${__tt`Ce choix marche dans ${NX.avecNiv.size} jeux. À plusieurs, les robots restent normaux.`}</small>`;
  }};
  K.add({cmd: '/robots', alias: ['/niveaurobots'], panel: 'robots294', cat: 'jeux', title: __t('🤖 Le niveau des robots'), desc: __t('Choisis des adversaires faciles, normaux ou forts quand tu joues seul, et regarde tes étoiles.')});
  K.add({cmd: '/plierquetes', alias: ['/quetespliees'], run: () => { const b = document.querySelector('#quests .tete292'); if (b && b.offsetParent) b.click(); else openPanel('quests'); }, cat: 'aventure', title: __t('📜 Replier les quêtes'), desc: __t('Replie ou déplie le panneau des quêtes à droite de l’écran. Sur téléphone, ouvre la fenêtre des quêtes.')});

  const fiche = (t, d) => HELP_EXTRA.push(`<div class="item"><b>${t}</b><small>${d}</small></div>`);
  fiche(__t('🧭 Le bateau qui suit le cap'), __t('Ouvre la carte de la mer (/cartemer), cherche une île et touche-la : ton bateau y va tout seul en contournant les autres. Bouge pour reprendre la barre, et touche 🧭 pour la rendre au bateau. /premiervoyage t’apprend tout en deux minutes, et /carnetbord garde une photo de chaque îlot.'));
  fiche(__t('👀 Voir avant d’acheter'), __t('Les styles de maison ont leur photo, « Essayer » met un bouclier ou une teinture sur ton personnage, et « Voir sur ma Base » montre la piscine, la serre ou la cabane en transparent à leur vraie place. Rien n’est payé tant que tu n’achètes pas.'));
  fiche(__t('▶️ Jouer seul, contre des robots à ton niveau'), __t('Dans la fenêtre d’un jeu, « Jouer seul » t’y emmène et lance la partie. Tu choisis des robots faciles, normaux ou forts (/robots). Battre les forts rapporte plus et donne une étoile.'));
  fiche(__t('☀️ La carte du matin et les quêtes repliées'), __t('À ta première partie du jour, une seule carte réunit ton cadeau, tes choses à faire et les nouvelles. Le panneau des quêtes se replie d’un clic sur son titre (/plierquetes) et se range tout seul chez toi et dans les jeux.'));
  AIDE_EXTRA.push(__t('🧭 Touche une île sur la carte de la mer : ton bateau y va tout seul.'), __t('🤖 Trop facile ? Choisis des robots forts (/robots) : tu gagnes plus.'), __t('👀 « Essayer » et « Voir sur ma Base » montrent le résultat avant de payer.'));
  TUTO_EXTRA.push({t: __t('🧭 Voyager sans te perdre'), d: __t('Fais ton premier voyage guidé (/premiervoyage), puis touche une île sur la carte de la mer : le bateau suit le cap tout seul.')}, {t: __t('▶️ Jouer seul en un clic'), d: __t('Ouvre un jeu et touche « Jouer seul ». Choisis des robots faciles pour apprendre, puis forts pour gagner des étoiles (/robots).')}, {t: __t('👀 Essaie avant d’acheter'), d: __t('Maisons, boucliers, teintures et grandes constructions se regardent gratuitement avant de payer.')});
})();
