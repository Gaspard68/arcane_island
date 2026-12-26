/* =========================================================
   Module « histoire » : Histoire en chapitres (8 chapitres)
   et Réputation des univers (rangs, missions du jour)
   ========================================================= */
(() => {
  'use strict';

  /* ---------- outils ---------- */
  const DAY = () => Math.floor(srvNow() / 86400000);
  const lvl = () => Math.max(1, (S && S.level) || 1);
  const adm = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const box = (k) => { if (!S[k] || typeof S[k] !== 'object' || Array.isArray(S[k])) S[k] = {}; return S[k]; };
  const kindName = k => (ENEMIES[k] && ENEMIES[k].name) || k;
  const wName = id => (WORLDS[id] && WORLDS[id].name) || id;
  const uName = u => (UNIVERSES[u] && UNIVERSES[u].name) || u;
  const keyOf = e => (e && e.def && e.def.baseKind) || (e && e.kind);
  SAVE_MAPS.push('histoire', 'reputation');

  /* une place libre près du centre de l’île (on évite les objets déjà posés) */
  function freePlace(seed, rMin, rMax) {
    const rand = rng(strHash(String(seed)));
    for (let i = 0; i < 60; i++) {
      const a = rand() * Math.PI * 2, d = rMin + rand() * (rMax - rMin), x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + 2.5)) continue;
      if (interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < 4)) continue;
      if (Math.hypot(x, z) > edgeAt(x, z) - 5) continue;
      return {x, z};
    }
    return {x: rMin, z: 0};
  }
  function dropLabel(L) { if (!L) return; L.el.remove(); const i = labels.indexOf(L); if (i >= 0) labels.splice(i, 1); }
  function dropIt(it) { const i = interactables.indexOf(it); if (i >= 0) interactables.splice(i, 1); }

  /* =========================================================
     1. HISTOIRE EN CHAPITRES
     ========================================================= */
  const NPCS = {
    lina: {name: '🧭 Lina l’exploratrice', ico: '🧭', c: {skin: 0xf2c49b, shirt: 0x2f8a5a, pants: 0x6b4a2e, hair: 0xc0612a, hat: 0x8b5a2b}, hi: 'Salut l’aventurier ! On a encore du chemin à faire ensemble.'},
    sylvain: {name: '🌲 Sylvain le garde forestier', ico: '🌲', c: {skin: 0xe0b08a, shirt: 0x3f6a2a, pants: 0x4a3a20, hair: 0x5a3a1a, hat: 0x2f5a20}, hi: 'La forêt est calme… pour le moment.'},
    neree: {name: '🐚 Nérée la plongeuse', ico: '🐚', c: {skin: 0xd9a880, shirt: 0x2a8ab0, pants: 0x1d4a6a, hair: 0x1d1d28}, hi: 'Les vagues racontent des histoires, tu sais ?'},
    karim: {name: '🐪 Karim le caravanier', ico: '🐪', c: {skin: 0xb07a50, shirt: 0xe8c070, pants: 0x8b6a3e, hair: 0x1d1d28, hat: 0xf2ead2}, hi: 'Le sable garde bien ses secrets !'},
    astra: {name: '🚀 Astra la pilote', ico: '🚀', c: {skin: 0xf5d0b0, shirt: 0x5b6282, pants: 0x2a2f45, hair: 0xe8e8ff}, hi: 'Prêt pour un petit tour dans les étoiles ?'},
    gardien: {name: '☁️ Le Gardien des Nuages', ico: '☁️', c: {skin: 0xf5e6d8, shirt: 0xf2f6ff, pants: 0xc9d6ff, hair: 0xffffff, hat: 0xffd84a}, hi: 'Le ciel t’attendait, jeune héros.'}
  };
  const SAGE = '🧙 Vieux Sage', LINA = '🧭 Lina', OMBRE = '🌑 Voix mystérieuse';

  /* chaque étape : d = dialogue montré quand l’étape commence, o = objectif */
  const CHAPTERS = [
    {name: 'Le cristal perdu', steps: [
      {d: [[SAGE, 'Jeune aventurier, une chose terrible est arrivée : le <b>Cristal de Lumière</b> a disparu !'], [SAGE, 'Sans lui, les îles perdent leur lumière, petit à petit…'], [SAGE, 'Rejoins-moi sur l’<b>Île de départ</b> (le bateau t’y emmène si tu es ailleurs).']], o: {t: 'aller', w: 'ile_depart'}},
      {d: [[SAGE, 'Sur l’Île de départ, cherche <b>Lina l’exploratrice</b>, le long de l’allée du port. Elle connaît tous les chemins.']], o: {t: 'parler', npc: 'lina', w: 'ile_depart'}},
      {d: [[LINA, 'Oh, toi aussi tu cherches le cristal ? Super, on fait équipe !'], [LINA, 'J’ai vu une lueur bizarre dans les <b>Plaines Dorées</b>. Allons voir !']], o: {t: 'aller', w: 'plaines'}},
      {d: [[LINA, 'Regarde ces slimes… ils sont tout agités, comme si quelque chose leur faisait peur.'], [LINA, 'Calme-les : bats <b>5 Slimes</b> !']], o: {t: 'battre', k: 'slime', w: 'plaines', n: 5}},
      {d: [[LINA, 'Là-bas, ça brille ! Ramasse vite cet <b>éclat de cristal</b>.']], o: {t: 'trouver', w: 'plaines', item: '💎 Éclat de cristal'}}
    ], fin: [[LINA, 'Un éclat du Cristal de Lumière ! Il a été brisé en morceaux…'], [OMBRE, 'Hé hé… tu ne retrouveras jamais les autres…'], [LINA, 'Tu as entendu ça ?! Il faut continuer l’enquête.']]},
    {name: 'La forêt qui chuchote', steps: [
      {d: [[LINA, 'L’ombre est partie vers la <b>Forêt d’Émeraude</b>. Suis-la !']], o: {t: 'aller', w: 'foret'}},
      {d: [[LINA, 'Le garde forestier <b>Sylvain</b> a sûrement vu quelque chose. Va lui parler.']], o: {t: 'parler', npc: 'sylvain', w: 'foret'}},
      {d: [['🌲 Sylvain', 'Une ombre est passée cette nuit, et depuis, les loups sont devenus fous !'], ['🌲 Sylvain', 'Aide-moi : bats <b>8 Loups</b> de la forêt.']], o: {t: 'battre', k: 'loup', w: 'foret', n: 8}},
      {d: [['🌲 Sylvain', 'Merci ! L’ombre a laissé tomber une <b>feuille d’argent</b> près des arbres. Trouve-la !']], o: {t: 'trouver', w: 'foret', item: '🍃 Feuille d’argent'}},
      {d: [[LINA, 'Cette feuille montre un chemin vers le désert… mais c’est dangereux.'], [LINA, 'Entraîne-toi un peu : atteins le <b>niveau 12</b>.']], o: {t: 'niveau', n: 12}}
    ], fin: [[LINA, 'Tu deviens vraiment fort ! Sur la feuille, il y a un dessin : une boussole…'], [OMBRE, 'Le désert te mangera tout cru, petit héros !']]},
    {name: 'La boussole des sables', steps: [
      {d: [[LINA, 'Direction le <b>Désert d’Ambre</b> ! Prends de l’eau, il fait chaud.']], o: {t: 'aller', w: 'desert'}},
      {d: [[LINA, 'Les scarabées gardent quelque chose sous le sable. Bats <b>8 Scarabées</b> !']], o: {t: 'battre', k: 'scarabee', w: 'desert', n: 8}},
      {d: [[LINA, 'Ça y est, le sable bouge… Une <b>boussole ancienne</b> est apparue. Ramasse-la !']], o: {t: 'trouver', w: 'desert', item: '🧭 Boussole ancienne'}},
      {d: [[LINA, 'La boussole ne montre pas le nord… elle montre la mer ! Va à la <b>Cité de Corail</b>.']], o: {t: 'aller', w: 'hub_abysses'}},
      {d: [[LINA, 'Ici, une plongeuse s’appelle <b>Nérée</b>. Elle peut nous aider.']], o: {t: 'parler', npc: 'neree', w: 'hub_abysses'}}
    ], fin: [['🐚 Nérée', 'Une boussole qui pointe vers le fond de la mer ? J’ai vu une perle noire là-bas…'], ['🐚 Nérée', 'Mais méfie-toi : l’ombre y a fait son nid.']]},
    {name: 'L’ombre sous la mer', steps: [
      {d: [['🐚 Nérée', 'Plonge avec moi dans les <b>Abysses de Corail</b> !']], o: {t: 'aller', w: 'abysses'}},
      {d: [['🐚 Nérée', 'Les monstres des abysses sont sous le charme de l’ombre. Bats-en <b>10</b>, peu importe lesquels !']], o: {t: 'battre', w: 'abysses', n: 10}},
      {d: [['🐚 Nérée', 'Regarde, la <b>perle d’ombre</b> ! Attrape-la avant qu’elle s’enfuie !']], o: {t: 'trouver', w: 'abysses', item: '🖤 Perle d’ombre'}},
      {d: [['🐚 Nérée', 'Lina t’attend à la <b>Cité de Corail</b>. Va lui montrer la perle.']], o: {t: 'parler', npc: 'lina', w: 'hub_abysses'}}
    ], fin: [[LINA, 'La perle s’est cassée… et un 2e éclat de cristal était dedans !'], [OMBRE, 'Grrr… tu commences à m’agacer.'], [LINA, 'Tu as bien mérité un cadeau spécial : tu es le <b>Gardien du Cristal</b> !']]},
    {name: 'Le cœur du volcan', steps: [
      {d: [[LINA, 'Un vieil ami à moi vit sur l’<b>Île du Désert</b>. Allons-y.']], o: {t: 'aller', w: 'hub_desert'}},
      {d: [[LINA, 'Parle à <b>Karim le caravanier</b>, il voyage partout.']], o: {t: 'parler', npc: 'karim', w: 'hub_desert'}},
      {d: [['🐪 Karim', 'L’ombre ? Je l’ai vue voler vers le <b>Volcan Cendrâtre</b>, avec quelque chose de brillant !']], o: {t: 'aller', w: 'volcan'}},
      {d: [[LINA, 'Les golems de lave bloquent le chemin. Bats <b>10 Golems de lave</b> !']], o: {t: 'battre', k: 'golem', w: 'volcan', n: 10}},
      {d: [[LINA, 'Au bord de la lave… une <b>braise éternelle</b> ! Prends-la, elle ne brûle pas.']], o: {t: 'trouver', w: 'volcan', item: '🔥 Braise éternelle'}}
    ], fin: [[LINA, 'Dans la braise, il y a une carte du ciel… L’ombre se cache dans l’espace !'], [OMBRE, 'Les étoiles sont à moi. Tu n’oseras pas venir.']]},
    {name: 'Vers les étoiles', steps: [
      {d: [[LINA, 'On part dans l’espace ! Va à la <b>Station Orbitale</b>.']], o: {t: 'aller', w: 'hub_cosmos'}},
      {d: [[LINA, 'La meilleure pilote de l’univers s’appelle <b>Astra</b>. Va la voir.']], o: {t: 'parler', npc: 'astra', w: 'hub_cosmos'}},
      {d: [['🚀 Astra', 'Pour réparer mon vaisseau, il me faut du venin de scorpion. Va au <b>Canyon Écarlate</b> !']], o: {t: 'aller', w: 'canyon'}},
      {d: [['🚀 Astra', 'Bats <b>12 Scorpions écarlates</b>, ça devrait suffire.']], o: {t: 'battre', k: 'scorpion', w: 'canyon', n: 12}},
      {d: [['🚀 Astra', 'Mon vaisseau est presque prêt ! Pendant ce temps, deviens plus fort : <b>niveau 45</b>.']], o: {t: 'niveau', n: 45}}
    ], fin: [['🚀 Astra', 'Le vaisseau est prêt ! J’ai repéré un signal sur la Lune de Cendre…'], [OMBRE, 'Viens donc… si tu n’as pas peur du noir.']]},
    {name: 'La Lune de Cendre', steps: [
      {d: [['🚀 Astra', 'Accroche-toi, on décolle pour la <b>Lune de Cendre</b> !']], o: {t: 'aller', w: 'lune'}},
      {d: [['🚀 Astra', 'Les crabes de cratère protègent le signal. Bats-en <b>12</b> !']], o: {t: 'battre', k: 'crabe', w: 'lune', n: 12}},
      {d: [['🚀 Astra', 'Le signal vient d’ici : un <b>fragment d’étoile</b> ! Ramasse-le.']], o: {t: 'trouver', w: 'lune', item: '⭐ Fragment d’étoile'}},
      {d: [['🚀 Astra', 'Retourne voir Lina sur l’<b>Île de départ</b>, elle saura quoi en faire.']], o: {t: 'parler', npc: 'lina', w: 'ile_depart'}}
    ], fin: [[LINA, 'Avec les éclats et le fragment d’étoile, on voit enfin où est le Cristal…'], [LINA, 'Tout là-haut, sur l’<b>Île Céleste</b>. C’est la dernière étape !']]},
    {name: 'La lumière retrouvée', steps: [
      {d: [[LINA, 'C’est le grand moment. Monte jusqu’à l’<b>Île Céleste</b> !']], o: {t: 'aller', w: 'hub_celeste'}},
      {d: [[LINA, 'Le <b>Gardien des Nuages</b> garde l’entrée du ciel. Parle-lui.']], o: {t: 'parler', npc: 'gardien', w: 'hub_celeste'}},
      {d: [['☁️ Gardien', 'L’ombre s’est cachée dans les <b>Jardins des Nuages</b>. Va, je te laisse passer.']], o: {t: 'aller', w: 'nuages'}},
      {d: [[OMBRE, 'Mes serviteurs vont t’arrêter !'], [LINA, 'Courage ! Bats <b>15 monstres</b> des Jardins des Nuages !']], o: {t: 'battre', w: 'nuages', n: 15}},
      {d: [[OMBRE, 'Non… non ! Ma lumière volée s’échappe !'], [LINA, 'Le <b>Cristal de Lumière</b> est là ! Prends-le, vite !']], o: {t: 'trouver', w: 'nuages', item: '🌟 Cristal de Lumière'}}
    ], fin: [[OMBRE, 'Aaah… la lumière… je disparais…'], [LINA, 'Tu as réussi ! Les îles brillent de nouveau, grâce à toi !'], [SAGE, 'Tout l’archipel te dit merci. Tu es le <b>Héros de l’Archipel</b> !']]}
  ];
  const NCH = CHAPTERS.length;
  const chReq = ch => ch * 8 - 7;
  const chGold = ch => 2000 * ch;
  const chXp = ch => Math.round(60 * Math.pow(chReq(ch) + 5, 1.15) * ch);
  const SPECIAL = {4: {title: 'Gardien du Cristal', egg: 'origine'}, 8: {title: 'Héros de l’Archipel', egg: 'celeste'}};

  function hs() {
    const H = box('histoire');
    if (!(H.ch >= 1)) H.ch = 1;
    if (!(H.step >= 0)) H.step = 0;
    if (!H.done || typeof H.done !== 'object') H.done = {};
    if (!H.titles || typeof H.titles !== 'object') H.titles = {};
    H.cnt = H.cnt || 0;
    return H;
  }
  const chapter = () => CHAPTERS[hs().ch - 1] || null;
  const curStep = () => { const H = hs(), C = chapter(); if (!C || H.fin) return null; return C.steps[H.step] || null; };
  const gateOk = () => { const H = hs(); return H.ch > NCH || lvl() >= chReq(H.ch); };
  const chDone = () => Object.keys(hs().done).length;

  function objText(o) {
    if (!o) return '';
    if (o.t === 'aller') return 'Va sur ' + wName(o.w);
    if (o.t === 'parler') return 'Parle à ' + NPCS[o.npc].name + ' (' + wName(o.w) + ')';
    if (o.t === 'battre') return 'Bats ' + o.n + ' ' + (o.k ? kindName(o.k) : 'monstres') + (o.w ? ' (' + wName(o.w) + ')' : '');
    if (o.t === 'trouver') return 'Trouve : ' + o.item + ' (' + wName(o.w) + ')';
    if (o.t === 'niveau') return 'Atteins le niveau ' + o.n;
    return '';
  }

  function stepDone() {
    const H = hs(), C = chapter(); if (!C || H.fin) return;
    sfx('item', 0.2);
    H.step++; H.cnt = 0;
    if (H.step >= C.steps.length) { H.fin = true; toast('📖 Chapitre ' + H.ch + ' terminé ! Récupère ta récompense (/histoire)', '#ffc933'); }
    else toast('📖 Nouvelle étape : ' + objText(C.steps[H.step].o), '#c9bfff');
    persist(); placeHere(); checkNow();
    if (!panelOpen || panelOpen === 'histoire') openPanel('histoire');
  }
  /* objectifs qui se vérifient tout seuls (aller, niveau) */
  function checkNow() {
    const st = curStep(); if (!st || !gateOk()) return;
    if (autoOk(st)) setTimeout(() => { if (curStep() === st && gateOk() && autoOk(st)) stepDone(); }, 600);
  }
  function autoOk(st) { const o = st.o; return (o.t === 'aller' && worldId === o.w) || (o.t === 'niveau' && lvl() >= o.n); }
  function claimChapter() {
    const H = hs(); if (!H.fin) return;
    const ch = H.ch, g = chGold(ch), xp = chXp(ch);
    S.gold += g; gainXp(xp); H.done[ch] = 1;
    let msg = '🏆 Chapitre ' + ch + ' fini ! +' + fmt(g) + ' $ et de l’expérience';
    const sp = SPECIAL[ch];
    if (sp) { H.titles[sp.title] = 1; if (!S.title) S.title = sp.title; eggGive(sp.egg, true); msg += ' · titre « ' + sp.title + ' » · œuf doré'; }
    H.ch++; H.step = 0; H.cnt = 0; H.fin = false; if (window.livre260) window.livre260(ch);
    toast(msg, '#ffc933'); sfx('level', 0.3);
    refreshHud(true); persist(); achCheck(); placeHere(); checkNow(); renderPanel();
  }

  window.histoire260 = {CHAPTERS, hs}; /* liste 10 : le grand livre des héros */

  /* ---------- personnages et objets placés dans les mondes ---------- */
  const HERE = {wg: null, npcs: {}, item: null};
  function npcTalk(id) {
    const st = curStep();
    if (st && gateOk() && st.o.t === 'parler' && st.o.npc === id && st.o.w === worldId) { stepDone(); return; }
    toast(NPCS[id].ico + ' ' + NPCS[id].hi, '#c9bfff');
    if (id === 'lina') openPanel('histoire');
  }
  function placeNpc(id) {
    if (HERE.npcs[id]) return;
    const p = (W.depart && depSpot(id)) || freePlace(worldId + ':' + id, 6, Math.min(16, R * 0.45));
    makeNPC(p.x, p.z, NPCS[id].c, NPCS[id].name, () => npcTalk(id), 'Parler à ' + NPCS[id].name.replace(/^\S+ /, ''));
    HERE.npcs[id] = 1;
  }
  function placeItem(st) {
    if (HERE.item) return;
    const p = freePlace(worldId + ':item:' + hs().ch, 9, Math.max(12, R * 0.7));
    const g = new THREE.Group(); g.position.set(p.x, hAt(p.x, p.z), p.z); worldGroup.add(g);
    const gem = mesh(new THREE.OctahedronGeometry(0.55), 0x9fe8ff); gem.position.y = 1.2; g.add(gem);
    const gl = glowSprite(0xffe27a, 3.2); gl.position.y = 1.2; g.add(gl);
    animated.push(t => { gem.rotation.y = t * 1.6; gem.position.y = 1.2 + Math.sin(t * 2.4) * 0.2; gl.scale.setScalar(2.8 + Math.sin(t * 3) * 0.5); });
    const L = addLabel(g, 2.4, st.o.item, 'portal');
    const it = {pos: new THREE.Vector3(p.x, 0, p.z), r: 2.6, label: 'Ramasser : ' + st.o.item, action: () => {
      const cur = curStep();
      dropIt(it); dropLabel(L); if (g.parent) g.parent.remove(g); HERE.item = null;
      sparks(new THREE.Vector3(p.x, 1.2, p.z), 0xffe27a, 18, 1);
      if (cur === st) stepDone();
    }};
    interactables.push(it); HERE.item = {it, L, g};
  }
  function placeHere() {
    if (!S || !W) return;
    if (HERE.wg !== worldGroup) { HERE.wg = worldGroup; HERE.npcs = {}; HERE.item = null; }
    try {
      if (worldId === attrIsle('hub_origine')) placeNpc('lina');
      const H = hs(), C = chapter();
      if (!C || !gateOk()) return;
      C.steps.forEach((st, i) => { if (i >= H.step && st.o.t === 'parler' && st.o.w === worldId) placeNpc(st.o.npc); });
      const st = curStep();
      if (st && st.o.t === 'trouver' && st.o.w === worldId) placeItem(st);
    } catch (e) { console.warn('histoire', e); }
  }

  /* ---------- panneau ---------- */
  function dlgHtml(lines) {
    return '<div style="margin:8px auto;max-width:460px;background:linear-gradient(180deg,#2a2550,#1d2340);border:3px solid #b48cff;border-radius:16px;padding:10px 12px;box-shadow:0 6px 18px #0006">'
      + lines.map(([who, txt]) => '<div style="margin:6px 0;text-align:left"><b style="color:#ffe27a">' + who + '</b><div style="color:#fff;font-size:14px;line-height:1.35;margin-top:2px">' + txt + '</div></div>').join('')
      + '</div>';
  }
  PANELS.histoire = {title: () => '📖 Histoire en chapitres', html: () => {
    const H = hs();
    let h = '<small>' + chDone() + ' / ' + NCH + ' chapitres terminés. Chaque chapitre : <b>' + '2 000 $ × le numéro du chapitre</b>, de l’expérience, et des cadeaux spéciaux aux chapitres 4 et 8.</small>';
    if (H.ch > NCH) {
      h += dlgHtml([[SAGE, 'Tu as fini toute l’histoire ! L’archipel brille grâce à toi. Bravo, <b>Héros de l’Archipel</b> !']]);
    } else {
      const C = chapter();
      h += '<div class="item" style="text-align:center"><b>Chapitre ' + H.ch + ' : ' + C.name + '</b></div>';
      if (!gateOk()) {
        h += dlgHtml([[LINA, 'Ce chapitre est trop dangereux pour l’instant… Reviens au <b>niveau ' + chReq(H.ch) + '</b> !']]);
      } else {
        h += '<div class="item">' + C.steps.map((st, i) => {
          const ok = H.fin || i < H.step, now = !H.fin && i === H.step;
          let line = (ok ? '✅ ' : now ? '👉 ' : '⬜ ') + objText(st.o);
          if (now && st.o.t === 'battre') line += ' : ' + Math.min(H.cnt, st.o.n) + ' / ' + st.o.n;
          return '<small style="display:block;' + (now ? 'color:#ffe27a;font-weight:800' : ok ? 'opacity:.7' : '') + '">' + line + '</small>';
        }).join('') + '</div>';
        h += dlgHtml(H.fin ? C.fin : C.steps[H.step].d);
        if (H.fin) {
          const sp = SPECIAL[H.ch];
          h += '<div class="row" style="justify-content:center;gap:6px;flex-wrap:wrap"><button class="btn green" data-act="histoire_claim">🎁 Récupérer : ' + fmt(chGold(H.ch)) + ' $' + (sp ? ' + titre « ' + sp.title + ' » + œuf doré' : '') + '</button></div>';
        } else {
          h += '<div class="row" style="justify-content:center"><button class="btn" data-act="histoire_ok">Continuer</button></div>';
        }
      }
    }
    const T = Object.keys(H.titles);
    if (T.length) h += '<div class="item"><b>🏅 Titres de l’histoire</b><div class="row" style="gap:6px;flex-wrap:wrap">' + T.map(t => '<button class="btn ' + (S.title === t ? '' : 'alt') + '" style="padding:4px 10px" data-act="histoire_title" data-t="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div></div>';
    return h;
  }};
  ACTS.histoire_ok = () => closePanel();
  ACTS.histoire_claim = () => claimChapter();
  ACTS.histoire_title = b => { S.title = b.dataset.t || ''; persist(); renderPanel(); toast('Ton titre : ' + S.title, '#c9bfff'); };

  CMDS['/histoire'] = () => openPanel('histoire');
  CMDS['/histoireok'] = () => {
    if (!adm()) return;
    const H = hs();
    if (H.ch > NCH) { log('Histoire déjà finie.', '#c9bfff'); return; }
    if (H.fin) { claimChapter(); log('Chapitre récupéré.', '#7ee0a1'); return; }
    stepDone(); log('Étape de l’histoire validée.', '#7ee0a1');
  };

  /* =========================================================
     2. RÉPUTATION DES UNIVERS
     ========================================================= */
  const RANKS = [['Inconnu', 0, '#b7b7c2'], ['Ami', 100, '#7ee0a1'], ['Héros', 350, '#8fe3ff'], ['Légende', 700, '#ffc933']];
  const REP_MAX = 1000;
  const rankOf = p => { let r = 0; RANKS.forEach((k, i) => { if (p >= k[1]) r = i; }); return r; };
  const repTitle = u => 'Héros de l’' + uName(u);
  const missGold = () => 300 + lvl() * 15;
  let repSel = null;

  function rec(u) {
    const Rp = box('reputation');
    if (!Rp[u] || typeof Rp[u] !== 'object') Rp[u] = {p: 0, r: 0};
    const o = Rp[u]; o.p = o.p || 0; o.r = o.r || 0; return o;
  }
  const uReq = u => { const h = UNIVERSES[u] && WORLDS[UNIVERSES[u].hub]; return (h && h.req) || 1; };
  const uOpen = u => lvl() >= uReq(u) || (u === 'cosmos' && S.unlockedCosmos);
  const uWorlds = u => Object.entries(WORLDS).filter(([, w]) => w && w.uni === u && !w.hub && (w.req || 1) <= lvl());

  function repAdd(u, n) {
    if (!UNIVERSES[u] || !S) return;
    const o = rec(u), before = o.p; o.p = Math.max(0, Math.min(REP_MAX, o.p + n));
    const rk = rankOf(o.p);
    while (o.r < rk) { o.r++; rankReward(u, o.r); }
    if (o.p !== before) persist();
  }
  function rankReward(u, r) {
    const g = 5000 * r; S.gold += g;
    let msg = '🤝 ' + uName(u) + ' : tu es maintenant « ' + RANKS[r][0] + ' » ! Coffre : +' + fmt(g) + ' $';
    if (r >= 2) msg += ' · titre « ' + repTitle(u) + ' »';
    if (r >= 3) { S.gold += 50000; eggGive(u, true); msg += ' · +50 000 $ · œuf doré'; }
    if (r >= 2 && !S.title) S.title = repTitle(u);
    toast(msg, RANKS[r][2]); sfx('chest', 0.3); refreshHud(true); persist(); achCheck();
  }

  /* 2 missions par jour et par univers (tirées avec le jour + l’univers) */
  function missions(u) {
    const o = rec(u), d = DAY();
    if (o.day === d && o.m && o.m.length) return o.m;
    const rand = rng(strHash(d + ':' + u));
    const ws = uWorlds(u).map(([, w]) => w);
    const kinds = [...new Set(ws.flatMap(w => w.enemies || []))].filter(k => ENEMIES[k]);
    const ores = [...new Set(ws.map(w => w.ore))].filter(k => k && ORES[k]);
    const pool = [];
    if (kinds.length) pool.push({t: 'kill', k: kinds[Math.floor(rand() * kinds.length)], n: 15, got: 0});
    if (ores.length) pool.push({t: 'ore', o: ores[Math.floor(rand() * ores.length)], n: 10});
    pool.push({t: 'fish', n: 3, got: 0});
    while (pool.length > 2) pool.splice(Math.floor(rand() * pool.length), 1);
    o.day = d; o.m = pool; persist();
    return o.m;
  }
  function missText(m) {
    if (m.t === 'kill') return '⚔️ Bats ' + m.n + ' ' + kindName(m.k) + ' de ce peuple';
    if (m.t === 'ore') return '⛏️ Apporte ' + m.n + ' ' + ((ORES[m.o] && ORES[m.o].name) || m.o);
    return '🎣 Pêche ' + m.n + ' poissons dans cet univers';
  }
  function missProgress(u, type, k) {
    const o = rec(u); if (o.day !== DAY() || !o.m) return;
    let ch = false;
    o.m.forEach(m => { if (m.t === type && !m.paid && (type !== 'kill' || m.k === k) && m.got < m.n) { m.got++; ch = true; if (m.got >= m.n) toast('🤝 Mission finie pour l’' + uName(u) + ' ! Va la récupérer (/reputation)', '#ffc933'); } });
    if (ch && panelOpen === 'reputation') renderPanel();
  }

  PANELS.reputation = {title: () => '🤝 Réputation des univers', html: () => {
    const us = Object.keys(UNIVERSES).sort((a, b) => uReq(a) - uReq(b));
    if (!repSel || !UNIVERSES[repSel]) repSel = (W && UNIVERSES[W.uni]) ? W.uni : us[0];
    let h = '<small>Gagne de la réputation : <b>+1</b> par monstre battu dans un univers, <b>+20</b> par mission du jour. Rangs : Inconnu → Ami (100) → Héros (350) → Légende (700). Chaque rang donne un coffre, Héros donne un titre, Légende un œuf doré et 50 000 $.</small>';
    const u = repSel, o = rec(u), rk = rankOf(o.p), nx = RANKS[rk + 1];
    const pct = nx ? Math.round((o.p - RANKS[rk][1]) / (nx[1] - RANKS[rk][1]) * 100) : 100;
    h += '<div class="item"><b>' + esc(uName(u)) + ' : <span style="color:' + RANKS[rk][2] + '">' + RANKS[rk][0] + '</span></b><small>' + o.p + ' / ' + REP_MAX + (nx ? ' · prochain rang « ' + nx[0] + ' » à ' + nx[1] : ' · rang maximum !') + '</small>'
      + '<div style="height:10px;background:#0004;border-radius:6px;overflow:hidden;margin-top:4px"><div style="width:' + pct + '%;height:100%;background:' + RANKS[rk][2] + '"></div></div></div>';
    if (!uOpen(u)) h += '<div class="item"><small>🔒 Cet univers s’ouvre au niveau ' + uReq(u) + '. Reviens plus tard pour ses missions !</small></div>';
    else {
      missions(u).forEach((m, i) => {
        const cnt = m.t === 'ore' ? Math.min((S.ores && S.ores[m.o]) || 0, m.n) : Math.min(m.got || 0, m.n), ok = cnt >= m.n;
        let btn = '';
        if (m.paid) btn = '<small>✅ Faite ! Reviens demain.</small>';
        else if (m.t === 'ore') btn = '<button class="btn ' + (ok ? 'green' : 'alt') + '" data-act="reputation_do" data-u="' + u + '" data-i="' + i + '">Livrer</button>';
        else if (ok) btn = '<button class="btn green" data-act="reputation_do" data-u="' + u + '" data-i="' + i + '">Récupérer</button>';
        h += '<div class="item"><b>' + missText(m) + '</b><small>' + cnt + ' / ' + m.n + ' · récompense : +20 réputation et ' + fmt(missGold()) + ' $</small>' + btn + '</div>';
      });
    }
    h += '<div class="bgrid">' + us.map(k => {
      const r2 = rankOf(rec(k).p);
      return '<button class="btn ' + (k === u ? '' : 'alt') + '" style="padding:4px 8px;font-size:12px" data-act="reputation_sel" data-u="' + k + '">' + esc(uName(k)) + '<br><span style="color:' + RANKS[r2][2] + '">' + RANKS[r2][0] + '</span> ' + (uOpen(k) ? '' : '🔒') + '</button>';
    }).join('') + '</div>';
    const T = us.filter(k => rec(k).r >= 2).map(repTitle);
    if (T.length) h += '<div class="item"><b>🏅 Titres de réputation</b><div class="row" style="gap:6px;flex-wrap:wrap">' + T.map(t => '<button class="btn ' + (S.title === t ? '' : 'alt') + '" style="padding:4px 10px" data-act="reputation_title" data-t="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div></div>';
    return h;
  }};
  ACTS.reputation_sel = b => { repSel = b.dataset.u; renderPanel(); };
  ACTS.reputation_title = b => { S.title = b.dataset.t || ''; persist(); renderPanel(); toast('Ton titre : ' + S.title, '#c9bfff'); };
  ACTS.reputation_do = b => {
    const u = b.dataset.u, o = rec(u), m = o.m && o.m[+b.dataset.i];
    if (!m || m.paid || o.day !== DAY()) { renderPanel(); return; }
    if (m.t === 'ore') {
      const have = (S.ores && S.ores[m.o]) || 0;
      if (have < m.n) { toast('Il te manque ' + (m.n - have) + ' ' + ((ORES[m.o] && ORES[m.o].name) || m.o), '#ff9a8b'); sfx('error'); return; }
      S.ores[m.o] = have - m.n;
    } else if ((m.got || 0) < m.n) return;
    m.paid = true; S.gold += missGold(); sfx('coin');
    toast('🤝 Mission livrée ! +20 réputation · +' + fmt(missGold()) + ' $', '#7ee0a1');
    repAdd(u, 20); refreshHud(true); persist(); renderPanel();
  };
  CMDS['/reputation'] = () => { repSel = (W && UNIVERSES[W.uni]) ? W.uni : null; openPanel('reputation'); };
  CMDS['/repplus'] = () => {
    if (!adm()) return;
    const u = W && UNIVERSES[W.uni] ? W.uni : 'origine';
    repAdd(u, 200); log('+200 réputation : ' + uName(u) + ' (' + rec(u).p + ')', '#7ee0a1');
    if (panelOpen === 'reputation') renderPanel();
  };
  function envoy() {
    const u = W.uni; if (!UNIVERSES[u] || attrIsle(UNIVERSES[u].hub) !== worldId) return;
    const p = (W.depart && depSpot('messager')) || freePlace(worldId + ':messager', 7, Math.min(18, R * 0.5));
    makeNPC(p.x, p.z, {skin: 0xf2c49b, shirt: 0xffc933, pants: 0x5a3a9a, hair: 0x3a2a20, hat: 0x5a3a9a}, '📯 Messager de l’' + uName(u), () => { repSel = u; openPanel('reputation'); }, 'Parler au messager (réputation)');
  }

  GIFT_KINDS.reputation = {label: '🤝 Réputation d’univers (par 10)', max: 100, list: () => Object.keys(UNIVERSES).map(u => [u, uName(u)]), name: u => '🤝 10 réputation : ' + uName(u), give: (u, n) => repAdd(u, n * 10)};

  /* =========================================================
     Branchements au jeu
     ========================================================= */
  HOOK.kill.push(e => {
    if (!S || !e) return; const k = keyOf(e);
    /* histoire */
    const st = curStep();
    if (st && st.o.t === 'battre' && gateOk() && (!st.o.w || st.o.w === worldId) && (!st.o.k || st.o.k === k)) {
      const H = hs(); H.cnt++;
      if (H.cnt >= st.o.n) stepDone(); else { persist(); if (panelOpen === 'histoire') renderPanel(); }
    }
    /* réputation */
    if (W && UNIVERSES[W.uni]) { missProgress(W.uni, 'kill', k); repAdd(W.uni, 1); }
  });
  HOOK.fish.push(() => { if (S && W && UNIVERSES[W.uni]) { missProgress(W.uni, 'fish'); persist(); } });
  HOOK.world.push(id => {
    if (!S || !W) return;
    placeHere();
    if (attrHere(id)) { try { envoy(); } catch (e) { console.warn('reputation', e); } }
    checkNow();
    void id;
  });
  let tAcc = 0;
  HOOK.tick.push(dt => {
    if (!S) return; tAcc += dt; if (tAcc < 1) return; tAcc = 0;
    const st = curStep(); if (st && st.o.t === 'niveau' && gateOk() && autoOk(st)) stepDone();
  });
  HOOK.start.push(() => { HERE.wg = null; setTimeout(() => { if (S) { placeHere(); checkNow(); } }, 1500); });

  ACT_INFO['/histoire'] = ['aventure', '📖 Histoire en chapitres', 'Une grande aventure en 8 chapitres avec Lina l’exploratrice : retrouve le Cristal de Lumière volé par l’ombre. Commence en parlant à Lina sur l’Île de départ.'];
  ACT_INFO['/reputation'] = ['aventure', '🤝 Réputation des univers', 'Bats des monstres et fais les 2 missions du jour de chaque univers pour devenir Ami, Héros puis Légende : coffres, titres et œufs dorés.'];
  HELP_EXTRA.push('<div class="item"><b>📖 Histoire en chapitres (/histoire)</b><small>8 chapitres à travers les univers avec Lina l’exploratrice (sur l’Île de départ). Chaque étape : aller sur une île, parler à quelqu’un, battre des monstres, trouver un objet qui brille ou monter de niveau. Le chapitre N demande le niveau N × 8 − 7. Récompenses : argent, expérience, et aux chapitres 4 et 8 un titre et un œuf doré.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🤝 Réputation des univers (/reputation)</b><small>Chaque univers a sa réputation (0 à 1 000) : +1 par monstre battu chez lui, +20 par mission du jour (2 par jour : battre, livrer des minerais ou pêcher). Rangs Ami (100), Héros (350), Légende (700) : un coffre d’argent à chaque rang, le titre « Héros de… » puis un œuf doré et 50 000 $. Le messager de chaque univers t’attend sur son île principale (celui de l’Univers Origine est sur l’Île de départ).</small></div>');
  AIDE_EXTRA.push('📖 Histoire (/histoire) : 8 chapitres avec Lina pour retrouver le Cristal de Lumière');
  AIDE_EXTRA.push('🤝 Réputation (/reputation) : deviens Ami, Héros puis Légende de chaque univers');
  ACTIVITIES.push(['📖 Histoire en chapitres', '/histoire'], ['🤝 Réputation des univers', '/reputation']);
  CMD_EXTRA.push(['Histoire en chapitres', '/histoire', false], ['Réputation des univers', '/reputation', false],
    ['Valider l’étape de l’histoire', '/histoireok', true], ['+200 réputation (univers actuel)', '/repplus', true]);
  TUTO_EXTRA.push({t: '📖 L’histoire commence', d: 'Le Cristal de Lumière a disparu ! Sur l’Île de départ, parle à Lina l’exploratrice pour commencer l’Histoire en chapitres (/histoire).'});
  ACH.push({id: 'histoire_chap', name: 'Conteur d’aventures', what: 'chapitres de l’histoire terminés', t: [1, 4, 8], title: 'Légende vivante', get: () => (S && S.histoire && S.histoire.done) ? Object.keys(S.histoire.done).length : 0});
  ACH.push({id: 'reputation_leg', name: 'Ami de tous les peuples', what: 'univers où tu es une Légende', t: [1, 3, 6], title: 'Ambassadeur des univers', get: () => (S && S.reputation) ? Object.values(S.reputation).filter(o => o && o.p >= 700).length : 0});
})();
