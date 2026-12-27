/* ===== Liste 11 (étape 13) : l'aide des nouveautés, et des noms clairs pour les admins (/quantites et données d'une partie) ===== */
(() => {
  'use strict';
  const K = window.K2;
  const NOMS = {annees: '🎬 Ton année en images', architecte: '📐 Architecte', bonhomme: '⛄ Bonshommes de neige', brocante: '🪑 Brocante', chatvillage: '🐱 Le chat du village', citrouille: '🎃 La citrouille géante', coiffeur: '💇 Coiffeur', dinoos: '🦖 Réveille ton dinosaure', empreintes: '🐾 Album des empreintes', fenetre: '🪟 Vue de ta fenêtre', fleuriste: '💐 Fleuriste', haricot: '🌱 Le haricot magique', journalpirate: '📜 Le journal du pirate disparu', journee: '🕐 Une journée avec un habitant', karaoke: '🎤 Chanson à plusieurs', monemotes: '🕺 Crée ton emote', musee: '🗿 Le musée la nuit', poignees: '🤝 Poignée de main secrète', sirenes: '🧜 Le royaume des sirènes', slalom: '🚩 Slalom à monture', sources: '♨️ Les sources chaudes', tortues: '🐢 Les bébés tortues', traces: '🌸 Pas qui laissent une trace', tribunal: '⚖️ Le tribunal des îles', voisins: '🧺 La fête des voisins', wagonnet: '🛤️ Course en wagonnet', train: '🚂 L’attaque du train'};
  if (typeof SAVE_LABELS !== 'undefined') Object.keys(NOMS).forEach(k => { if (!SAVE_LABELS[k]) SAVE_LABELS[k] = __t(NOMS[k]); });

  /* le panneau « Donner » des admins */
  const T = K.tests.z281(), B = K.tests.z277();
  GIFT_KINDS.trace281 = {label: '🌸 Trace de pas', max: 1, list: () => Object.keys(T.TR).map(k => [k, `${T.TR[k][0]} ${__t(T.TR[k][1])}`]), name: k => T.TR[k] ? `${T.TR[k][0]} ${__t(T.TR[k][1])}` : k, give: k => { const d = T.DT(); if (T.TR[k] && !d.l.includes(k)) d.l.push(k); K.save(); }};
  GIFT_KINDS.meuble277 = {label: '🪑 Meuble restauré', max: 5, list: () => B.MK.map(k => [k, __t(B.ME[k][0])]), name: k => B.ME[k] ? '🪑 ' + __t(B.ME[k][0]) : k, give: (k, n) => { if (!B.ME[k]) return; const d = B.BD(); for (let i = 0; i < n; i++) d.ok.push({t: k, c: B.TEI[(i + 5) % B.TEI.length], q: 3, p: 300}); K.save(); }};

  const fiche = (t, d) => HELP_EXTRA.push(`<div class="item"><b>${__t(t)}</b><small>${__t(d)}</small></div>`);
  fiche('🗼 Le phare des voyages', 'Il y a un grand phare à côté de chaque port, sur toutes les îles. Tu cherches ton bateau ? Marche vers le phare. La nuit, sa lumière tourne et se voit de loin.');
  fiche('🐉 Dragons, train et maestro', 'Dans le duel de dragons (/dueldragons), cache-toi dans les nuages pour surprendre l’autre. Dans le train (/train), baisse-toi avant chaque tunnel. Face au maestro (/maestro), frappe quand le cercle rose se referme : plus tu en réussis de suite, plus tu fais mal.');
  fiche('🧊 Chat glacé et jeux d’équipe', 'Un joueur gelé au chat glacé (/chatglace) est délivré quand un ami le touche. À la fin de la partie, tout le monde est dégelé. Pour la cuisine en folie (/cuisinefolle), les gendarmes (/gendarmes) et le mur qui avance (/murquiavance), des robots prennent les places libres.');
  fiche('🤐 Jouer autour d’une table', 'Le mot tabou (/tabou), l’histoire à plusieurs mains (/histoiresuite), le téléphone dessiné (/teldessin) et la chanson à plusieurs (/karaoke) se jouent entre joueurs de la même île. Ouvre la table : les autres reçoivent une invitation. Les gros mots sont refusés, comme dans le tchat.');
  fiche('🦖 Ton dinosaure en os', 'Finis un squelette aux fouilles (/fouilles), puis réveille-le (/dinoos). Il devient une vraie monture : tu le retrouves à l’écurie, à l’élevage, au Sanctuaire et au slalom (/slalom).');
  fiche('🌍 Le tour du monde', 'Passe par toutes les îles principales sans te téléporter (/tourdumonde). Le bateau, le dirigeable, les portes et les montures qui volent comptent. Si tu te téléportes, ton carnet se met en pause.');
  fiche('🎃 Les concours de la semaine', 'La citrouille la plus lourde (/citrouille) et le plus beau bonhomme de neige (/bonshommes, en hiver) gagnent le dimanche à 18 h, heure de Paris. Un nouveau concours commence le lundi.');
  fiche('🎬 Tes années en images', 'Tape /monannee pour voir le film de ton année. Les années passées gardent chacune leur bouton : tu peux les revoir quand tu veux.');
  AIDE_EXTRA.push('🗼 Tu cherches le bateau ? Il est au pied du phare.', '🧊 Gelé au chat glacé ? Un ami te délivre en te touchant, et tout le monde est dégelé à la fin.', '🎬 /monannee montre ton année en images, et les années d’avant.');
})();
