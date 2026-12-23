/* ===== Brouillon 076 « Livres perdus » : de petites histoires à retrouver dans les mondes et à rapporter à la bibliothèque (/livres) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b076');
  function L() {
    if (!S) return null;
    if (!S.b076 || typeof S.b076 !== 'object' || Array.isArray(S.b076)) S.b076 = {};
    const l = S.b076;
    ['got', 'back', 'titles'].forEach(k => { if (!l[k] || typeof l[k] !== 'object' || Array.isArray(l[k])) l[k] = {}; });
    return l;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const hud = () => { try { refreshHud(true); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const lv = () => Math.max(1, (S && S.level) || 1);
  const rer = () => { if (panelOpen === 'b076') renderPanel(); };
  const outdoorOk = () => W && W.uni && UNIVERSES[W.uni] && !W.jeu && !W.interior && !W.arena && !W.tower && !W.boss && !W.depart;
  const LIB = 'maison_bibliotheque';
  const atLib = () => worldId === LIB || (IS_ADMIN && S && S.cheats);
  const BACK_RW = () => 1200 + lv() * 15, ALL_RW = 70000;
  const COLS = [0xc0392b, 0x2f5fa8, 0x3f8a5a, 0xffc933, 0x7b3fbf, 0xd1405a, 0x1fa8a0, 0x8b5a2b];

  /* ---------- les histoires (courtes et simples) ---------- */
  const BOOKS = [
    ['Le petit slime courageux', 'Un petit slime vert avait peur de tout. Un jour, un oiseau tomba de son nid. Le slime sauta, sauta, et le rattrapa avec son corps tout mou. Depuis, on l’appelle « le slime au grand cœur ».'],
    ['La lanterne qui ne voulait pas dormir', 'Chaque matin, la lanterne du port devait s’éteindre. Mais elle aimait trop regarder les bateaux. Alors le gardien lui fit une promesse : « Le soir, tu brilleras pour eux. » Et elle dort maintenant le jour, heureuse.'],
    ['Le dragon qui collectionnait les cailloux', 'On croit que les dragons aiment l’or. Celui-ci préférait les cailloux ronds. Il en avait mille, rangés par couleur. Le plus beau ? Un caillou gris tout simple, offert par un enfant.'],
    ['La sirène et le coquillage', 'Une sirène perdit sa voix dans une tempête. Un crabe lui offrit un coquillage. Quand elle souffla dedans, sa chanson revint, plus belle encore. Écoute bien les coquillages : elle chante toujours dedans.'],
    ['Le marchand de nuages', 'Dans l’Univers Céleste vivait un marchand de nuages. Un nuage pour la pluie, un nuage pour l’ombre, un nuage pour faire la sieste. Son nuage préféré ne se vendait pas : il avait la forme de son chat.'],
    ['L’étoile tombée', 'Une petite étoile glissa du ciel et tomba dans le sable. Les fennecs l’aidèrent à remonter : ils firent une pyramide, tout en haut des dunes. L’étoile clignote encore pour leur dire merci.'],
    ['Le golem qui apprit à lire', 'Un golem de papier gardait la Bibliothèque Infinie. Il voulait lire, mais ses doigts déchiraient les pages. Alors il apprit à tourner les pages avec une plume. Il a déjà lu trois livres. Il est très fier.'],
    ['La pêcheuse et le poisson-lune', 'Une pêcheuse attrapa un poisson qui brillait comme la lune. « Relâche-moi, dit-il, et je t’éclairerai la nuit. » Elle le relâcha. Depuis, la mer brille un peu sous son bateau, chaque nuit.'],
    ['Le loup qui avait froid aux pattes', 'Un loup des plaines avait toujours froid aux pattes. Sa grand-mère lui tricota quatre chaussettes. Les autres loups rirent un peu… puis ils en voulurent tous. Maintenant, c’est la mode chez les loups.'],
    ['La tour qui grandissait', 'Une tour poussait d’un étage chaque fois que quelqu’un était courageux. Elle est devenue si haute qu’elle touche presque les nuages. Peut-être que ton courage la fera encore grandir ?'],
    ['Le champignon qui riait', 'Dans la forêt vivait un champignon qui riait quand on le chatouillait. Son rire était si drôle que tous les arbres riaient aussi. C’est pour ça que les feuilles bougent, même sans vent.'],
    ['La comète en retard', 'Une comète était toujours en retard. Les planètes l’attendaient en soupirant. Un jour, elle arriva pile à l’heure… et personne n’était prêt ! Depuis, tout le monde rit de cette histoire dans le Cosmos.'],
    ['Le robot jardinier', 'Un vieux robot plantait des fleurs sur une île de pierre. Personne ne croyait qu’elles pousseraient. Il les arrosa pendant cent ans. Aujourd’hui, l’île est toute verte, et le robot sourit (oui, les robots sourient).'],
    ['La clé de toutes les portes', 'Un voleur cherchait la clé qui ouvre toutes les portes. Un sage lui dit : « Elle existe. C’est “s’il te plaît” et “merci”. » Le voleur essaya… et beaucoup de portes s’ouvrirent vraiment.'],
    ['Le fantôme timide', 'Un petit fantôme voulait faire peur, mais il disait « bouh » tout doucement. Les enfants pensaient qu’il disait bonjour. Ils devinrent ses amis, et il oublia complètement de faire peur.'],
    ['L’île qui voyageait', 'Il existe une île qui se déplace la nuit, portée par une tortue géante. Si un matin tu ne retrouves plus ton chemin, ce n’est peut-être pas ta faute : l’île a juste fait une promenade.']
  ].map(([name, txt], i) => ({k: 'l' + i, name, txt, col: COLS[i % COLS.length]}));
  const bookOf = k => BOOKS.find(b => b.k === k);
  /* un monde fixe par livre (les mondes des univers, des plus faciles aux plus durs) */
  let SPOTS = null;
  function spots() {
    if (SPOTS) return SPOTS;
    const ids = Object.keys(WORLDS).filter(id => { const w = WORLDS[id]; return w && w.enemies && UNIVERSES[w.uni] && !w.hub && !w.boss && !w.arena && !w.tower && !w.interior; }).sort((a, b) => (WORLDS[a].req || 0) - (WORLDS[b].req || 0));
    SPOTS = {}; BOOKS.forEach((b, i) => { const id = ids[Math.floor(i * ids.length / BOOKS.length)]; if (id && !SPOTS[id]) SPOTS[id] = b.k; else if (ids[i]) SPOTS[ids[i]] = b.k; });
    return SPOTS;
  }
  const worldOf = k => Object.keys(spots()).find(id => spots()[id] === k);

  function findBook(k, quiet) {
    const l = L(), b = bookOf(k); if (!b || l.got[k]) return;
    l.got[k] = 1; sfx('item'); save();
    if (!quiet) { toast(`📕 Livre perdu trouvé : « ${b.name} » ! Rapporte-le à la Bibliothécaire Iris (île Base)`, '#7ee0a1'); openPanel('b076'); readK = k; renderPanel(); }
  }
  function worldBook(id) {
    const k = spots()[id]; if (!k || L().got[k]) return; const b = bookOf(k);
    const r = rng(strHash('b076:' + id) % 2147483000 + 3);
    let s = freeSpot(r, 8, R - 5, [{x: 0, z: 0, r: 10}]); for (let i = 0; i < 20 && Math.hypot(s.x, s.z) > edgeAt(s.x, s.z) - 3; i++) s = freeSpot(r, 8, R - 5);
    const pos = new THREE.Vector3(s.x, hAt(s.x, s.z), s.z), g = new THREE.Group(); g.position.copy(pos); g.rotation.y = r() * 6.28; worldGroup.add(g);
    const cover = B(0.55, 0.12, 0.42, b.col); cover.position.y = 0.08; g.add(cover);
    const pages = B(0.5, 0.08, 0.38, 0xfff6e0); pages.position.set(0.02, 0.08, 0); g.add(pages);
    const gl = glowSprite(0xfff1a8, 1.5); gl.position.y = 0.3; g.add(gl);
    animated.push(t => { gl.scale.setScalar(1.2 + Math.sin(t * 3) * 0.3); });
    const it = {pos: pos.clone(), r: 2, label: 'Ramasser le livre perdu 📕 (touche E)', action: () => {
      const ix = interactables.indexOf(it); if (ix >= 0) interactables.splice(ix, 1);
      if (g.parent) g.parent.remove(g); sparks(pos.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xfff1a8, 12, 0.35); findBook(k);
    }};
    interactables.push(it);
  }
  function giveBack() {
    const l = L(), todo = BOOKS.filter(b => l.got[b.k] && !l.back[b.k]);
    if (!atLib()) { toast('Rapporte les livres à la Bibliothécaire Iris, dans sa maison sur l’île Base', '#ff9a8b'); return; }
    if (!todo.length) { toast('Tu n’as pas de livre à rendre pour l’instant', '#ff9a8b'); return; }
    todo.forEach(b => { l.back[b.k] = 1; });
    const g = BACK_RW() * todo.length; S.gold += g; sfx('coin');
    toast(`📚 Iris : « Merci ! » ${todo.length} livre${todo.length > 1 ? 's' : ''} rendu${todo.length > 1 ? 's' : ''} : +${fmt(g)} $`, '#ffd84a');
    if (!l.all && BOOKS.every(b => l.back[b.k])) { l.all = 1; S.gold += ALL_RW; if (!l.titles['Grand lecteur']) { l.titles['Grand lecteur'] = 1; if (!S.title) S.title = 'Grand lecteur'; } toast(`📚 Tous les livres perdus sont rentrés ! +${fmt(ALL_RW)} $ · titre « Grand lecteur »`, '#ffd84a'); }
    hud(); save(); rer();
    if (worldId === LIB) { try { const pos = player.pos.clone(); buildWorld(worldId); player.pos.copy(pos); } catch (e) { void e; } }
  }
  /* dans la maison de la bibliothécaire : une étagère avec les livres rendus */
  function libShelf() {
    const l = L(), back = BOOKS.filter(b => l.back[b.k]);
    const sh = B(0.5, 2.2, 2, 0x6b4a2e); sh.position.set(-5.6, 1.1, -2.4); worldGroup.add(sh);
    back.forEach((b, i) => { const m = B(0.3, 0.42, 0.16, b.col); m.position.set(-5.4, 0.35 + Math.floor(i / 8) * 0.55, -3.2 + (i % 8) * 0.22); worldGroup.add(m); });
    const anchor = new THREE.Object3D(); anchor.position.set(-5.6, 2.2, -2.4); worldGroup.add(anchor);
    addLabel(anchor, 0.6, `📚 Livres perdus ${back.length} / ${BOOKS.length}`, 'portal');
    colliders.push({x: -5.6, z: -2.4, r: 1});
    interactables.push({pos: new THREE.Vector3(-4.3, 0, -2.4), r: 1.6, label: 'Rendre les livres perdus à Iris (touche E)', action: () => { giveBack(); openPanel('b076'); }});
  }
  HOOK.world.push(id => {
    if (!S) return;
    try { if (id === LIB) libShelf(); else if (outdoorOk()) worldBook(id); } catch (e) { console.warn('b076 livres', e); }
  });

  /* ---------- panneau : la liste et la lecture ---------- */
  let readK = null;
  PANELS.b076 = {
    title: () => '📚 Livres perdus',
    html: () => {
      const l = L(), n = BOOKS.filter(b => l.got[b.k]).length, nb = BOOKS.filter(b => l.back[b.k]).length, todo = n - nb;
      const rb = readK && l.got[readK] ? bookOf(readK) : null;
      let h = '';
      if (rb) h += `<div class="item" style="background:#fffaf0;border-color:#c9a26a"><b>📖 ${esc(rb.name)}</b><small style="font-size:14px;line-height:1.5">${esc(rb.txt)}</small><button class="btn alt" style="align-self:flex-start" data-act="b076_read" data-k="">Fermer le livre</button></div>`;
      h += `<div class="item"><b>Livres trouvés : ${n} / ${BOOKS.length} · rendus : ${nb}</b><small>Des livres perdus sont tombés dans les mondes des univers. Appuie sur E pour les ramasser et lis leur histoire. Puis rapporte-les à la Bibliothécaire Iris, dans sa maison sur l’île Base : ${fmt(BACK_RW())} $ par livre. Tous rendus : ${fmt(ALL_RW)} $ et le titre « Grand lecteur ».</small>${todo ? `<button class="btn ${atLib() ? 'green' : 'alt'}" style="align-self:flex-start" data-act="b076_back">📚 Rendre ${todo} livre${todo > 1 ? 's' : ''}${atLib() ? '' : ' (chez Iris)'}</button>` : ''}</div><div class="bgrid">`;
      BOOKS.forEach(b => {
        const got = !!l.got[b.k], w = WORLDS[worldOf(b.k)];
        h += `<div class="item" style="gap:4px;padding:8px${got ? '' : ';opacity:.75'}"><b>${got ? '📕' : '🔒'} ${got ? esc(b.name) : '???'}</b><small>${got ? (l.back[b.k] ? '✓ Rendu à la bibliothèque' : 'À rendre à Iris') : `Perdu quelque part dans : ${esc(w ? w.name : '???')}`}</small>${got ? `<button class="btn alt" style="padding:3px 8px;align-self:flex-start" data-act="b076_read" data-k="${b.k}">Lire</button>` : ''}</div>`;
      });
      return h + '</div>';
    }
  };
  ACTS.b076_read = b => { readK = b.dataset.k || null; renderPanel(); const pb = document.getElementById('panelBody'); if (pb && readK) pb.scrollTop = 0; };
  ACTS.b076_back = () => giveBack();
  CMDS['/livres'] = () => { readK = null; openPanel('b076'); };
  CMDS['/livresok'] = () => { if (!adminOk()) return; BOOKS.forEach(b => findBook(b.k, true)); log('📚 Tous les livres perdus trouvés (test). Rends-les avec le bouton du panneau.', '#7ee0a1'); readK = null; openPanel('b076'); };

  HELP_EXTRA.push('<div class="item"><b>📚 Livres perdus</b><small>16 petits livres sont perdus dans les mondes des univers (toujours au même endroit). Appuie sur E pour les ramasser et lis leur histoire (/livres). Rapporte-les à la Bibliothécaire Iris, dans sa maison sur l’île Base : elle te récompense et les range sur son étagère.</small></div>');
  AIDE_EXTRA.push('📚 Livres perdus (/livres) : trouve 16 petites histoires et rapporte-les à la Bibliothécaire Iris');
  ACT_INFO['/livres'] = ['collection', '📚 Livres perdus', 'Ramasse les livres perdus dans les mondes, lis leur histoire, puis rapporte-les à la Bibliothécaire Iris sur l’île Base.'];
  ACTIVITIES.push(['📚 Livres perdus', '/livres']);
  CMD_EXTRA.push(['Livres perdus', '/livres', false], ['Test : tous les livres trouvés', '/livresok', true]);
  GIFT_KINDS.b076 = {label: '📕 Livre perdu', max: 1, list: () => BOOKS.map(b => [b.k, b.name]), name: k => '📕 ' + ((bookOf(k) || {}).name || k), give: k => findBook(k, true)};
})();
