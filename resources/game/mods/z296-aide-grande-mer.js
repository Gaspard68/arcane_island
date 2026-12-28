/* ===== La Grande Mer au clavier, et l'aide des nouveautés du 28 décembre (bateau, carte de la mer, bateau fantôme, sac à dos) ===== */
(() => {
  'use strict';
  const K = window.K2, M2 = window.MER2;

  /* 8, 9, ; et : (à changer dans /touches). Sur un clavier français, 8 et 9 sans Maj donnent « _ » et « ç » */
  const FAIRE = {bateau: () => CMDS['/monbateau'](''), cartemer: () => openPanel('mer286'), cap: () => M2.rendre(), minicarte: () => CMDS['/minicarte']('')};
  const TOUCHE = {8: 'bateau', _: 'bateau', 9: 'cartemer', ç: 'cartemer', ';': 'cap', ':': 'minicarte'}, SANS_MAJ = {_: '8', ç: '9'};
  HOOK.key.push(k => {
    const a = TOUCHE[k]; if (!a || !S || !running || voyage) return false;
    if (SANS_MAJ[k] && window.confortKeyOf && window.confortKeyOf(a) !== SANS_MAJ[k]) return false; /* touche changée dans /touches */
    FAIRE[a](); return true;
  });

  K.add({cmd: '/suivrecap', alias: ['/barre'], run: () => M2.rendre(), cat: 'aventure', title: __t('🧭 Rendre la barre au bateau'), desc: __t('Ton bateau suit le cap tout seul jusqu’à l’île choisie sur la carte de la mer. Retape la commande pour reprendre la barre.')});

  const fiche = (t, d) => HELP_EXTRA.push(`<div class="item"><b>${t}</b><small>${d}</small></div>`);
  fiche(__t('⛵ Un seul bateau, et le bouton « Piloter »'), __t('Prends la barre au bout du ponton, avec /monbateau, ou avec le bouton vert « ⛵ Piloter » en haut de la fenêtre du bateau. Tu n’as qu’un bateau : celui du ponton disparaît quand tu navigues, et il reprend sa place quand tu accostes tout près. Sur une plage, il t’attend là où tu l’as laissé.'));
  fiche(__t('🗺️ Bien lire la carte de la Grande Mer'), __t('Vue de loin, elle ne montre que quelques noms : zoome, ou passe la souris sur une île, pour lire les autres. En mer, la loupe 🔍 de la mini-carte a trois tailles : de loin, normale ou tout près. Touches : 9 pour la carte, 8 pour ton bateau, ; pour lui rendre la barre, : pour la mini-carte (à changer dans /touches).'));
  fiche(__t('👻 Le bateau fantôme et ses 10 trajets'), __t('Certaines nuits, il voyage entre les îles. La carte de la mer montre 👻 et son chemin en pointillés verts. Il finit un trajet, va au départ du suivant et recommence. Reste près de lui pendant 40 secondes pour gagner son trésor, une fois par nuit.'));
  fiche(__t('🎮 La Grande Mer à la manette'), __t('Joystick gauche pour naviguer, croix puis Y pour les boutons en bas de l’écran. Sur la carte de la mer, la croix montre le nom des îles, A met le cap et LT / RT changent le zoom. Dans /manette, choisis un bouton pour ton bateau, la carte de la mer ou le cap.'));
  fiche(__t('🎒 L’animal de ton sac à dos (/sacados)'), __t('Dans « Ton sac à dos », chaque animal a son image : touche celui que tu veux voir dépasser de ton sac.'));
  AIDE_EXTRA.push(__t('⛵ Touche 8 : prendre la barre de ton bateau, ou en descendre.'), __t('🗺️ Touche 9 : la carte de la Grande Mer. Zoome pour lire tous les noms.'), __t('👻 La nuit, cherche 👻 sur la carte de la mer : son chemin est en pointillés verts.'));
  TUTO_EXTRA.push({t: __t('👻 Suis le bateau fantôme'), d: __t('Certaines nuits, la carte de la mer montre 👻 et son chemin. Prends la barre avec « ⛵ Piloter » et reste 40 secondes près de lui pour gagner son trésor.')});
})();
