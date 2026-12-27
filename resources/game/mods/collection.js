/* ===== Module « collection » : cartes à collectionner, trophées de la maison, musée, fêtes de saison, combats de compagnons, quiz du Sage ===== */
(() => {
  'use strict';

  /* ---------- sauvegarde ---------- */
  SAVE_MAPS.push('collec');
  const MAPS = ['cards', 'rw', 'mus', 'musRw', 'titles', 'tok', 'feteTitle', 'pb', 'quiz'];
  function C() {
    if (!S) return null;
    if (!S.collec || typeof S.collec !== 'object' || Array.isArray(S.collec)) S.collec = {};
    const c = S.collec;
    MAPS.forEach(k => { if (!c[k] || typeof c[k] !== 'object' || Array.isArray(c[k])) c[k] = {}; });
    if (!Array.isArray(c.lastPack)) c.lastPack = [];
    return c;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const pNow = () => { const n = srvNow(); return n + parisOff(n); };
  const today = () => Math.floor(pNow() / 864e5);
  const hud = () => { try { refreshHud(true); } catch (e) { void e; } };
  const rer = name => { if (panelOpen === name) renderPanel(); };
  function giveTitle(t) {
    const c = C(); if (!c.titles[t]) { c.titles[t] = 1; if (!S.title) S.title = t; }
  }
  function titlesHtml() {
    const c = C(), L = Object.keys(c.titles); if (!L.length) return '';
    return `<div class="item"><b>🏅 Titres gagnés ici</b><div class="row" style="gap:6px;flex-wrap:wrap">` + L.map(t => `<button class="btn ${S.title === t ? '' : 'alt'}" style="padding:4px 10px" data-act="collection_title" data-t="${esc(t)}">${esc(t)}</button>`).join('') + `</div></div>`;
  }
  ACTS.collection_title = b => { S.title = b.dataset.t || ''; save(); renderPanel(); toast('Ton titre : ' + S.title, '#c9bfff'); };
  const bar = (pc, col, to) => `<div style="height:12px;border-radius:6px;background:#e3e0f5;overflow:hidden;border:2px solid var(--ink)"><i ${to != null ? `data-collto="${to}"` : ''} style="display:block;height:100%;width:${Math.max(0, Math.min(100, pc))}%;background:${col};transition:width .6s ease"></i></div>`;

  /* =========================================================
     27. CARTES À COLLECTIONNER (/album)
     ========================================================= */
  const RAR = [
    {k: 'c', name: 'Commune', col: '#7a8aa8', w: 0.6, rw: 5000},
    {k: 'r', name: 'Rare', col: '#2f6fd8', w: 0.28, rw: 10000},
    {k: 'e', name: 'Épique', col: '#8a3ad8', w: 0.1, rw: 25000},
    {k: 'l', name: 'Légendaire', col: '#d98a00', w: 0.02, rw: 60000}
  ];
  const SHAPE_ICO = {blob: '🟢', quad: '🐾', mush: '🍄', tree: '🌳', beetle: '🪲', humanoid: '🗿', dragon: '🐉', jelly: '🪼', bird: '🐦', fish: '🐟', snake: '🐍'};
  const PACK_PRICE = 1500, DUP_PRICE = 200, UNI_RW = 3000, ALBUM_RW = 100000;
  let CARDS = null;
  function cards() {
    if (CARDS) return CARDS;
    const per = {}, seen = {};
    Object.values(WORLDS).forEach(w => {
      if (!w || !w.enemies || !UNIVERSES[w.uni]) return;
      [...w.enemies, ...Object.keys(w.extra || {})].forEach(k => {
        const d = ENEMIES[k]; if (!d || d.boss || d.miniboss || seen[k]) return; seen[k] = 1; (per[w.uni] = per[w.uni] || []).push(k);
      });
    });
    const unis = Object.keys(UNIVERSES).filter(u => per[u] && per[u].length), out = [];
    for (let r = 0; out.length < 60 && r < 40; r++) unis.forEach(u => { if (out.length < 60 && per[u][r]) out.push({k: per[u][r], u}); });
    const byHp = out.slice().sort((a, b) => (ENEMIES[a.k].hp || 0) - (ENEMIES[b.k].hp || 0) || (a.k < b.k ? -1 : 1));
    const n = byHp.length, cut = [Math.round(n * 0.4), Math.round(n * 0.7), Math.round(n * 0.9)];
    byHp.forEach((cd, i) => { cd.rar = i < cut[0] ? 0 : i < cut[1] ? 1 : i < cut[2] ? 2 : 3; });
    out.forEach(cd => { const d = ENEMIES[cd.k]; cd.name = d.name; cd.ico = SHAPE_ICO[d.shape] || '👾'; });
    CARDS = out; return out;
  }
  const cardOf = k => cards().find(c => c.k === k);
  function drawCard() {
    const L = cards(); let x = Math.random(), ri = 3;
    for (let i = 0; i < RAR.length; i++) { if (x < RAR[i].w) { ri = i; break; } x -= RAR[i].w; }
    let pool = L.filter(c => c.rar === ri); if (!pool.length) pool = L;
    return pool[Math.floor(Math.random() * pool.length)].k;
  }
  function addCards(list) {
    const c = C(); list.forEach(k => { c.cards[k] = (c.cards[k] || 0) + 1; });
    albumRewards();
  }
  function albumRewards() {
    const c = C(), L = cards(), have = k => (c.cards[k] || 0) > 0; let msg = [];
    RAR.forEach((r, i) => { const row = L.filter(x => x.rar === i), key = 'rar_' + r.k; if (row.length && !c.rw[key] && row.every(x => have(x.k))) { c.rw[key] = 1; S.gold += r.rw; msg.push(`toutes les cartes ${r.name.toLowerCase()}s : +${fmt(r.rw)} $`); } });
    Object.keys(UNIVERSES).forEach(u => { const row = L.filter(x => x.u === u), key = 'uni_' + u; if (row.length && !c.rw[key] && row.every(x => have(x.k))) { c.rw[key] = 1; S.gold += UNI_RW; msg.push(`${UNIVERSES[u].name} complet : +${fmt(UNI_RW)} $`); } });
    if (!c.rw.all && L.every(x => have(x.k))) { c.rw.all = 1; S.gold += ALBUM_RW; giveTitle('Maître des cartes'); msg.push(`ALBUM COMPLET : +${fmt(ALBUM_RW)} $ et le titre « Maître des cartes »`); }
    if (msg.length) { toast('🃏 Album : ' + msg.join(' · '), '#ffd84a'); sfx('level'); hud(); }
  }
  function buyPack() {
    if (S.gold < PACK_PRICE) { toast(`Il te faut ${fmt(PACK_PRICE)} $ pour un paquet de cartes`, '#ff9a8b'); sfx('error'); return; }
    S.gold -= PACK_PRICE; const got = []; for (let i = 0; i < 5; i++) got.push(drawCard());
    const c = C(), neuves = got.map((k, i) => !(c.cards[k] > 0) && got.indexOf(k) === i), fresh = neuves.filter(Boolean).length;
    c.lastPack = got; addCards(got); sfx('chest'); hud(); save();
    toast(`🃏 Paquet ouvert : ${fresh} nouvelle${fresh > 1 ? 's' : ''} carte${fresh > 1 ? 's' : ''} !`, '#c9bfff');
    cartes231(got.map((k, i) => { const cd = cardOf(k); return {cd, r: RAR[cd.rar], neuf: neuves[i]}; })); /* liste 9 : on ouvre le paquet et on retourne les cartes */
  }
  function cardHtml(cd, n, small) {
    const r = RAR[cd.rar], own = n > 0, img = own ? (typeof BESTI !== 'undefined' && BESTI.img && BESTI.img[cd.k] ? `<img src="${BESTI.img[cd.k]}" style="width:64px;height:64px">` : `<img data-collk="${cd.k}" style="width:64px;height:64px;display:none"><span data-collico="${cd.k}" style="font-size:38px;line-height:64px">${cd.ico}</span>`) : boss231(cd.k, false).replace('width:84px;height:84px', 'width:64px;height:64px');
    return `<div style="width:${small ? 86 : 98}px;border:3px solid ${r.col};border-radius:10px;padding:4px;text-align:center;background:${own ? '#fff' : '#e9e7f2'};display:flex;flex-direction:column;align-items:center;gap:2px">${img}<b style="font-size:12px;line-height:1.1">${own ? esc(cd.name) : '???'}</b><small style="color:${r.col};font-size:12px">${r.name}</small>${own ? `<small style="font-size:12px">× ${n}</small>` : ''}${!small && n > 1 ? `<button class="btn alt" style="padding:2px 6px;font-size:12px" data-act="collection_sell" data-k="${cd.k}">Vendre 1 double</button>` : ''}</div>`;
  }
  function albumThumbs() {
    if (panelOpen !== 'collection_album' || typeof bestiShot !== 'function') return;
    const im = document.querySelector('#panelBody img[data-collk]:not([src])'); if (!im) return;
    const k = im.dataset.collk; let src = null; try { src = bestiShot(k); } catch (e) { void e; }
    document.querySelectorAll(`#panelBody img[data-collk="${k}"]`).forEach(x => { if (src) { x.src = src; x.style.display = ''; const ic = x.parentNode.querySelector(`[data-collico="${k}"]`); if (ic) ic.remove(); } else x.setAttribute('src', ''); });
    setTimeout(albumThumbs, 60);
  }
  PANELS.collection_album = {
    title: () => '🃏 Album de cartes',
    html: () => {
      const c = C(), L = cards(), own = L.filter(x => c.cards[x.k] > 0).length, dup = L.reduce((a, x) => a + Math.max(0, (c.cards[x.k] || 0) - 1), 0);
      let h = `<small>${L.length} cartes de monstres de tous les univers. Un paquet = 5 cartes au hasard pour ${fmt(PACK_PRICE)} $. Les doubles se vendent ${DUP_PRICE} $ (ou s’envoient à un ami par le courrier, s’il existe). Une rareté complète, un univers complet ou l’album entier donnent de l’argent !</small>`;
      h += `<div class="item"><b>📒 ${own} / ${L.length} cartes · ${dup} double${dup > 1 ? 's' : ''}</b>${bar(own / L.length * 100, '#7b6cff')}<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn green" data-act="collection_pack">🎴 Acheter un paquet (${fmt(PACK_PRICE)} $)</button>${dup ? `<button class="btn alt" data-act="collection_sellall">Vendre tous les doubles (+${fmt(dup * DUP_PRICE)} $)</button>` : ''}</div></div>`;
      if (c.lastPack.length) h += `<div class="item"><b>🎴 Ton dernier paquet</b><div class="row" style="gap:6px;flex-wrap:wrap">${c.lastPack.map(k => { const cd = cardOf(k); return cd ? cardHtml(cd, c.cards[k] || 0, true) : ''; }).join('')}</div></div>`;
      h += `<div class="item"><b>⭐ Raretés</b><small>${RAR.map((r, i) => { const row = L.filter(x => x.rar === i), n = row.filter(x => c.cards[x.k] > 0).length; return `<span style="color:${r.col}">${r.name} ${n}/${row.length}</span>${c.rw['rar_' + r.k] ? ' ✓' : ` (+${fmt(r.rw)} $)`}`; }).join(' · ')} · Album entier : ${c.rw.all ? '✓' : `+${fmt(ALBUM_RW)} $ et un titre`}</small></div>`;
      Object.keys(UNIVERSES).forEach(u => {
        const row = L.filter(x => x.u === u); if (!row.length) return; const n = row.filter(x => c.cards[x.k] > 0).length;
        h += K2.fold('album:' + u, `<span>${esc(UNIVERSES[u].name)} · ${n}/${row.length}${c.rw['uni_' + u] ? ' ✓' : ` (complet : +${fmt(UNI_RW)} $)`}</span>`, `<div class="row" style="gap:6px;flex-wrap:wrap">${row.map(cd => cardHtml(cd, c.cards[cd.k] || 0)).join('')}</div>`, u === ((W && W.uni) || 'origine'));
      });
      h += titlesHtml();
      setTimeout(albumThumbs, 80);
      return h;
    }
  };
  ACTS.collection_pack = () => buyPack();
  ACTS.collection_sell = b => { const c = C(), k = b.dataset.k; if ((c.cards[k] || 0) < 2) return; c.cards[k]--; S.gold += DUP_PRICE; sfx('coin'); hud(); save(); renderPanel(); };
  ACTS.collection_sellall = () => { const c = C(); let n = 0; Object.keys(c.cards).forEach(k => { if (c.cards[k] > 1) { n += c.cards[k] - 1; c.cards[k] = 1; } }); if (!n) return; S.gold += n * DUP_PRICE; sfx('coin'); toast(`${n} doubles vendus : +${fmt(n * DUP_PRICE)} $`, '#ffc933'); hud(); save(); renderPanel(); };
  CMDS['/album'] = () => openPanel('collection_album');
  CMDS['/cartes'] = () => openPanel('collection_album');
  CMDS['/cartes100'] = () => { if (!adminOk()) return; const got = []; for (let i = 0; i < 100; i++) got.push(drawCard()); addCards(got); save(); toast('🃏 +100 cartes au hasard', '#ffd84a'); openPanel('collection_album'); };

  /* =========================================================
     28. TROPHÉES DANS LA MAISON (/trophees)
     ========================================================= */
  const nMini = () => Object.keys(S.miniKills || {}).filter(k => S.miniKills[k] > 0).length;
  const nSb = () => Object.keys(S.sbDone || {}).length;
  const tBest = () => (S.tower && S.tower.best) || 0;
  const tFound = () => (S.tmap && S.tmap.found) || 0;
  const titanName = () => { try { return ENEMIES[WORLDS.ile_boss.boss].name; } catch (e) { return 'Roi Titan'; } };
  const TROPHIES = [
    {id: 'titan', ico: '🗿', col: 0x9a8fb0, name: () => 'Tête du ' + titanName(), how: 'Bats le Titan sur l’île du boss', cur: () => S.bossKills || 0, need: 1},
    {id: 'dragon', ico: '🐉', col: 0xe0674f, name: () => 'Crâne du Dragon Ancien', how: 'Bats le Dragon Ancien', cur: () => S.dragonKills || 0, need: 1},
    {id: 'mini1', ico: '👑', col: 0xffc933, name: () => 'Couronne de mini-boss', how: 'Bats un mini-boss (dernier monde d’une île)', cur: nMini, need: 1},
    {id: 'mini5', ico: '👑', col: 0xffe27a, name: () => 'Grande couronne', how: 'Bats les mini-boss de 5 mondes différents', cur: nMini, need: 5},
    {id: 'sb1', ico: '💀', col: 0xf2ead2, name: () => 'Crâne de boss géant', how: 'Aide à battre un boss géant (toutes les 2 heures)', cur: nSb, need: 1},
    {id: 'sb10', ico: '💀', col: 0xb48cff, name: () => 'Crâne géant violet', how: 'Bats 10 boss géants', cur: nSb, need: 10},
    {id: 'tour10', ico: '🏰', col: 0xcd7f32, name: () => 'Tour de bronze', how: 'Atteins l’étage 10 de la Tour des épreuves', cur: tBest, need: 10},
    {id: 'tour25', ico: '🏰', col: 0xc0c6d4, name: () => 'Tour d’argent', how: 'Atteins l’étage 25 de la Tour', cur: tBest, need: 25},
    {id: 'tour50', ico: '🏰', col: 0xffd700, name: () => 'Tour d’or', how: 'Atteins l’étage 50 de la Tour', cur: tBest, need: 50},
    {id: 'tmap1', ico: '🗺️', col: 0x8b5a2b, name: () => 'Coffre au trésor', how: 'Trouve un trésor avec une carte au trésor', cur: tFound, need: 1},
    {id: 'tmap10', ico: '🗺️', col: 0xffc933, name: () => 'Coffre de pirate doré', how: 'Trouve 10 trésors de cartes', cur: tFound, need: 10}
  ];
  const trOk = t => { try { return t.cur() >= t.need; } catch (e) { return false; } };
  window.m_trophyIds = () => TROPHIES.filter(trOk).map(t => t.id);
  PANELS.collection_trophees = {
    title: () => '🏆 Trophées de la maison',
    html: () => {
      const got = TROPHIES.filter(trOk).length;
      let h = `<small>Chaque grand exploit ajoute un trophée sur le mur du salon de ta maison. ${got} / ${TROPHIES.length} trophées.</small>${bar(got / TROPHIES.length * 100, '#ffc933')}<div class="bgrid">`;
      TROPHIES.forEach(t => { const ok = trOk(t), v = Math.min(t.cur(), t.need); h += `<div class="item" style="gap:4px;padding:8px${ok ? ';background:#fff1c4;border-color:#e0a800' : ';opacity:.85'}"><img class="im289" data-i289="tr:${t.id}:${ok ? 1 : 0}" alt=""><b>${ok ? t.ico : '🔒'} ${esc(t.name())}</b><small>${esc(t.how)}</small><small>${ok ? '✓ Sur ton mur' : `${v} / ${t.need}`}</small></div>`; });
      h += `</div><button class="btn alt" data-act="collection_succes" style="align-self:flex-start">🏅 Voir aussi mes succès</button>`;
      return h;
    }
  };
  ACTS.collection_succes = () => openPanel('succes');
  CMDS['/trophees'] = () => openPanel('collection_trophees');
  CMDS['/mestrophees'] = () => openPanel('collection_trophees');
  window.trophees289 = {liste: TROPHIES, ok: trOk, faire: t => trophyMesh(t)};
  function trophyMesh(t) {
    const g = new THREE.Group(), base = B(0.42, 0.1, 0.3, 0x3a2a20); base.position.y = 0.05; g.add(base);
    const top = new THREE.Group(); top.position.y = 0.38; g.add(top);
    const add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = false; top.add(m); return m; };
    if (t.id === 'titan') { add(B(0.32, 0.34, 0.28, t.col), 0, 0, 0); [-0.08, 0.08].forEach(x => add(SPH(0.04, 0xff4d4d, {basic: true}), x, 0.04, 0.15)); for (let i = 0; i < 3; i++) add(mesh(new THREE.ConeGeometry(0.05, 0.14, 4), 0xffc933), -0.1 + i * 0.1, 0.24, 0); }
    else if (t.id === 'dragon') { add(SPH(0.18, t.col), 0, 0, 0).scale.set(1, 0.85, 1.3); add(B(0.16, 0.1, 0.2, t.col), 0, -0.04, 0.2); [-1, 1].forEach(k => { const h2 = add(mesh(new THREE.ConeGeometry(0.04, 0.22, 5), 0xf2ead2), k * 0.1, 0.18, -0.05); h2.rotation.x = -0.5; }); }
    else if (t.id.startsWith('mini')) { add(CYL(0.16, 0.16, 0.12, t.col, 10, {shininess: 120}), 0, 0, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; add(mesh(new THREE.ConeGeometry(0.04, 0.14, 4), t.col), Math.cos(a) * 0.14, 0.12, Math.sin(a) * 0.14); } add(SPH(0.04, 0xe0115f, {basic: true}), 0, 0.02, 0.16); }
    else if (t.id.startsWith('sb')) { add(SPH(0.17, t.col), 0, 0.02, 0); add(B(0.18, 0.08, 0.14, t.col), 0, -0.14, 0.04); [-0.07, 0.07].forEach(x => add(SPH(0.045, 0x15151c, {basic: true}), x, 0.03, 0.15)); }
    else if (t.id.startsWith('tour')) { add(CYL(0.1, 0.12, 0.4, t.col, 8, {shininess: 120}), 0, 0.02, 0); add(mesh(new THREE.ConeGeometry(0.14, 0.18, 8), t.col), 0, 0.31, 0); }
    else { add(B(0.32, 0.18, 0.22, t.col), 0, -0.05, 0); add(B(0.33, 0.06, 0.23, 0xffd700), 0, 0.06, 0); add(SPH(0.05, 0xffe27a, {basic: true}), 0, 0.12, 0); }
    const gl = glowSprite(t.col, 0.7); gl.position.y = 0.4; g.add(gl);
    g.userData.top = top; return g;
  }
  function buildTrophyWall() {
    const got = window.__visitBuild ? TROPHIES.filter(t => (window.__visitTrophies || []).includes(t.id)) : TROPHIES.filter(trOk), y = 3.55, z = -5.55, x0 = -5.4, step = 0.82;
    const shelf = B(9.9, 0.1, 0.42, 0x6b4a2e); shelf.position.set(-1.2, y, z); worldGroup.add(shelf);
    [-5.8, -1.2, 3.4].forEach(x => { const br = B(0.08, 0.3, 0.3, 0x5b3a22); br.position.set(x, y - 0.18, z + 0.02); worldGroup.add(br); });
    const tops = [];
    got.forEach((t, i) => { const m = trophyMesh(t); m.position.set(x0 + i * step, y + 0.05, z); worldGroup.add(m); tops.push(m.userData.top); });
    const anchor = new THREE.Object3D(); anchor.position.set(-1.2, y, z); worldGroup.add(anchor);
    addLabel(anchor, 0.95, `🏆 Trophées ${got.length} / ${TROPHIES.length}`, 'portal');
    if (tops.length) animated.push(t => tops.forEach((o, i) => { o.rotation.y = Math.sin(t * 0.8 + i) * 0.5; }));
    interactables.push({pos: new THREE.Vector3(2.2, 0, -4.6), r: 1.5, label: 'Regarder tes trophées (touche E)', action: () => openPanel('collection_trophees')});
  }

  /* =========================================================
     29. MUSÉE (/musee) sur l'Île de départ
     ========================================================= */
  const MUS_FISH = ['origine_r', 'abyssal_r', 'sable_r', 'cosmos_r', 'poissonlune', 'espadon', 'raieelec', 'anguillearg'].filter(k => FISH_DB[k]);
  const MUS_ORES = ['fer', 'mithril', 'ambre', 'titane', 'cristal', 'matiere', 'perle', 'rubis'].filter(k => ORES[k]);
  const MUS_EGGS = ['origine', 'abyssal', 'sable', 'celeste', 'cosmos'];
  const ORE_N = 10, MUS_RW = 20000;
  const goldMount = () => allMounts().find(x => x.m.gold);
  const goldPet = () => (S.pets || []).find(p => p.gold);
  const wTotal = id => S.weapons.includes(id) ? Object.values(wStock(id)).reduce((a, b) => a + b, 0) : 0;
  const TREASURES = {
    monture: {name: 'Monture dorée', ico: '🐎', has: () => !!goldMount()},
    compagnon: {name: 'Compagnon doré', ico: '🐾', has: () => !!goldPet()},
    oeufdore: {name: 'Œuf doré', ico: '✨', has: () => (S.eggs || []).some(e => e.gold)},
    lame: {name: WEAPONS.lame_titan ? WEAPONS.lame_titan.name : 'Lame du Titan', ico: '🗡️', has: () => wTotal('lame_titan') > 0 && (wTotal('lame_titan') > 1 || S.weapons.length > 1)},
    croc: {name: WEAPONS.croc_dragon ? WEAPONS.croc_dragon.name : 'Croc du Dragon Ancien', ico: '🐉', has: () => wTotal('croc_dragon') > 0 && (wTotal('croc_dragon') > 1 || S.weapons.length > 1)}
  };
  const fishHave = k => (S.fish && ((S.fish[k] || 0) + (S.fish[k + '*'] || 0))) || 0;
  const eggIdx = u => (S.eggs || []).findIndex(e => e.u === u && !e.gold) >= 0 ? (S.eggs || []).findIndex(e => e.u === u && !e.gold) : (S.eggs || []).findIndex(e => e.u === u);
  const WINGS = [
    {id: 'poissons', name: '🐟 Aile des poissons rares', title: 'Gardien des océans', items: () => MUS_FISH.map(k => ({k, name: FISH_DB[k].name, ico: '🐟', has: fishHave(k) > 0, need: '1 poisson'}))},
    {id: 'minerais', name: '⛏️ Aile des minerais', title: 'Géologue royal', items: () => MUS_ORES.map(k => ({k, name: ORES[k].name, ico: '💎', has: (S.ores[k] || 0) >= ORE_N, need: `${ORE_N} minerais (tu en as ${fmt(S.ores[k] || 0)})`}))},
    {id: 'oeufs', name: '🥚 Aile des œufs', title: 'Ami des créatures', items: () => MUS_EGGS.filter(u => UNIVERSES[u]).map(k => ({k, name: 'Œuf · ' + UNIVERSES[k].name, ico: '🥚', has: eggIdx(k) >= 0, need: '1 œuf de cet univers'}))},
    {id: 'tresors', name: '👑 Aile des trésors', title: 'Grand conservateur', items: () => Object.entries(TREASURES).map(([k, t]) => ({k, name: t.name, ico: t.ico, has: t.has(), need: 'à trouver'}))}
  ];
  function musDonate(wing, k) {
    const c = C(), key = wing + ':' + k; if (c.mus[key]) return;
    if (wing === 'poissons') { const kk = (S.fish[k] || 0) > 0 ? k : k + '*'; if (!(S.fish[kk] > 0)) return; S.fish[kk]--; if (!S.fish[kk]) delete S.fish[kk]; }
    else if (wing === 'minerais') { if ((S.ores[k] || 0) < ORE_N) return; S.ores[k] -= ORE_N; }
    else if (wing === 'oeufs') { const i = eggIdx(k); if (i < 0) return; S.eggs.splice(i, 1); }
    else if (wing === 'tresors') {
      const T = TREASURES[k]; if (!T || !T.has()) return;
      if (k === 'monture') { const p = goldMount(); S.boxes[p.bi].splice(p.i, 1); if (S.selMount === p.m.uid) { if (player.riding) setRiding(false); const nx = allMounts()[0]; S.selMount = nx ? nx.m.uid : null; } }
      else if (k === 'compagnon') { const p = goldPet(); S.pets.splice(S.pets.indexOf(p), 1); petOnList(); }
      else if (k === 'oeufdore') { S.eggs.splice(S.eggs.findIndex(e => e.gold), 1); }
      else { const id = k === 'lame' ? 'lame_titan' : 'croc_dragon', st = wStock(id), L = Object.keys(st).filter(l => st[l] > 0).map(Number).sort((a, b) => a - b)[0]; st[L]--; if (!st[L]) delete st[L]; if (!Object.values(st).some(x => x > 0)) { const cur = curWeaponId(); S.weapons.splice(S.weapons.indexOf(id), 1); delete S.wstock[id]; delete S.enchants[id]; S.slot = Math.max(0, S.weapons.indexOf(cur)); try { equip(); } catch (e) { void e; } } else { try { renderHotbar(); } catch (e) { void e; } } }
    } else return;
    c.mus[key] = 1; sfx('item'); toast('🏛️ Merci pour ton don au musée !', '#7ee0a1');
    const W2 = WINGS.find(w => w.id === wing);
    if (W2 && !c.musRw[wing] && W2.items().every(it => c.mus[wing + ':' + it.k])) { c.musRw[wing] = 1; S.gold += MUS_RW; giveTitle(W2.title); sfx('level'); toast(`🏛️ ${W2.name} complète ! +${fmt(MUS_RW)} $ · titre « ${W2.title} »`, '#ffd84a'); }
    hud(); save(); renderPanel();
  }
  PANELS.collection_musee = {
    title: () => '🏛️ Musée d’Arcane',
    html: () => {
      const c = C(); let tot = 0, done = 0;
      let h = `<small>Le conservateur cherche des pièces rares. Donne-lui un objet de ton inventaire (il disparaît de ton sac) pour l’exposer. Chaque aile complète rapporte ${fmt(MUS_RW)} $ et un titre.</small>`;
      WINGS.forEach(w => {
        const it = w.items(), n = it.filter(x => c.mus[w.id + ':' + x.k]).length; tot += it.length; done += n;
        h += `<div class="item"><b>${w.name} · ${n} / ${it.length}${c.musRw[w.id] ? ' ✓' : ''}</b>${bar(n / it.length * 100, c.musRw[w.id] ? '#ffc933' : '#7ee081')}<div class="row" style="gap:6px;flex-wrap:wrap">`;
        it.forEach(x => { const d = c.mus[w.id + ':' + x.k]; h += `<div style="width:128px;border:2px solid ${d ? '#e0a800' : 'var(--ink)'};border-radius:10px;padding:5px;background:${d ? '#fff1c4' : '#fff'};display:flex;flex-direction:column;gap:3px;align-items:center;text-align:center">${w.id === 'tresors' ? `<span style="font-size:38px;line-height:62px${d ? '' : ';filter:brightness(0);opacity:.24'}">${x.ico}</span>` : img231({poissons: 'poisson', minerais: 'minerai', oeufs: 'oeuf'}[w.id], {k: x.k, col: w.id === 'minerais' ? ORES[x.k].color : 0}, d)}<b style="font-size:12px">${esc(x.name)}</b>${d ? '<small>✓ Exposé</small>' : x.has ? `<button class="btn green" style="padding:2px 8px;font-size:12px" data-act="collection_don" data-w="${w.id}" data-k="${x.k}">Donner</button>` : `<small style="font-size:12px">${esc(x.need)}</small>`}</div>`; });
        h += `</div><small>Récompense : ${fmt(MUS_RW)} $ · titre « ${esc(w.title)} »</small></div>`;
      });
      h = `<div class="item"><b>Collection du musée : ${done} / ${tot}</b>${bar(done / tot * 100, '#7b6cff')}</div>` + h + titlesHtml();
      return h;
    }
  };
  ACTS.collection_don = b => {
    const w = b.dataset.w, k = b.dataset.k;
    if (w === 'tresors' && !confirm('Donner ce trésor au musée ? Il quittera ton inventaire pour toujours.')) return;
    musDonate(w, k);
  };
  CMDS['/musee'] = () => openPanel('collection_musee');
  function buildMuseum() {
    const rand = rng(9137); let x = 0, z = R * 0.7;
    for (let i = 0; i < 80; i++) { const a = rand() * Math.PI * 2, d = R * (0.58 + rand() * 0.16), px = Math.cos(a) * d, pz = Math.sin(a) * d; if (Math.hypot(px, pz) < 17) continue; if (colliders.some(c2 => Math.hypot(c2.x - px, c2.z - pz) < c2.r + 5)) continue; if (typeof SHAPE !== 'undefined' && SHAPE && typeof edgeR === 'function' && edgeR(a) < d + 6) continue; x = px; z = pz; break; }
    if (W.depart && depSpot('musee')) ({x, z} = depSpot('musee'));
    const rot = Math.atan2(-x, -z), cs = Math.cos(rot), sn = Math.sin(rot), wp = (lx, lz) => ({x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs});
    const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.rotation.y = rot; worldGroup.add(g);
    const add = (m, px, py, pz) => { m.position.set(px, py, pz); g.add(m); return m; };
    add(B(8, 0.4, 5.6, 0xd8d2c0), 0, 0.2, 0); add(B(8.4, 0.25, 6, 0xc9c2ad), 0, 0.05, 0);
    add(B(7.4, 3.6, 0.3, 0xf2ead2), 0, 2.2, -2.5); [-1, 1].forEach(k => add(B(0.3, 3.6, 5, 0xf2ead2), k * 3.6, 2.2, 0));
    for (let i = 0; i < 5; i++) add(CYL(0.25, 0.3, 3.6, 0xffffff, 10), -3 + i * 1.5, 2.2, 2.3);
    add(B(8.2, 0.4, 5.8, 0xe6dcc0), 0, 4.2, 0);
    const ped = add(mesh(new THREE.ConeGeometry(4.9, 1.4, 4), 0xd8c9a0), 0, 5.1, 0); ped.rotation.y = Math.PI / 4; ped.scale.z = 0.72; nd(g, 'musee');
    add(B(2.4, 0.5, 0.1, 0x7b3fbf), 0, 3.6, 2.6);
    [[-1.8, 0x7fd8ff], [0, 0xffc933], [1.8, 0x7ee081]].forEach(([px, col]) => { add(CYL(0.35, 0.4, 1, 0x8a8a96, 8), px, 0.9, -1.4); add(mesh(new THREE.OctahedronGeometry(0.3, 0), col, {basic: true}), px, 1.7, -1.4); });
    const gl = glowSprite(0xffd27a, 3); gl.position.set(0, 2, -1); g.add(gl);
    addLabel(g, 6.4, '🏛️ Musée d’Arcane', 'portal');
    [[-3.6, -2.5], [0, -2.5], [3.6, -2.5], [-3.6, 0], [3.6, 0], [-3.6, 2.3], [3.6, 2.3], [-1.5, -2.4], [1.5, -2.4]].forEach(([lx, lz]) => { const p = wp(lx, lz); colliders.push({x: p.x, z: p.z, r: 0.9}); });
    const np = wp(0, 4.2);
    makeNPC(np.x, np.z, {skin: 0xf0c8a0, shirt: 0x2f5fa8, pants: 0x1d1d28, hair: 0x6b4a2e}, '🏛️ Le Conservateur', () => openPanel('collection_musee'), 'Parler au Conservateur du musée (touche E)');
  }

  /* =========================================================
     18. FÊTES DE SAISON
     ========================================================= */
  const FETES = {
    halloween: {name: 'Halloween', ico: '🎃', tok: 'bonbons', tokIco: '🍬', mob: 'Citrouille hantée', mobIco: '🎃', emi: 0xff7a1a, title: 'Roi des citrouilles', npc: 'La Sorcière des bonbons', look: {skin: 0xc8e6a0, shirt: 0x3a1a4a, pants: 0x1d1d28, hair: 0x15151c, hat: 'wizard'}},
    noel: {name: 'Noël', ico: '🎄', tok: 'cadeaux', tokIco: '🎁', mob: 'Bonhomme de neige', mobIco: '⛄', emi: 0x9fdcff, title: 'Lutin du Père Noël', npc: 'Le Père Noël', look: {skin: 0xf5c99b, shirt: 0xc0392b, pants: 0xc0392b, hair: 0xffffff}},
    nouvelan: {name: 'Nouvel An lunaire', ico: '🏮', tok: 'lanternes', tokIco: '🏮', mob: 'Dragon des lanternes', mobIco: '🐲', emi: 0xff3a3a, title: 'Dragon de l’An neuf', npc: 'Le Maître des lanternes', look: {skin: 0xf0c8a0, shirt: 0xc0392b, pants: 0xffc933, hair: 0x15151c}},
    paques: {name: 'Pâques', ico: '🐣', tok: 'œufs en chocolat', tokIco: '🍫', mob: 'Lapin farceur', mobIco: '🐰', emi: 0xffb6e0, title: 'Chasseur d’œufs', npc: 'Le Lapin de Pâques', look: {skin: 0xffffff, shirt: 0xffb6e0, pants: 0x7ee081, hair: 0xffffff}},
    ete: {name: 'Fête de l’été', ico: '🏖️', tok: 'glaces', tokIco: '🍦', mob: 'Crabe des vacances', mobIco: '🦀', emi: 0xffd84a, title: 'Star de l’été', npc: 'Le Marchand de glaces', look: {skin: 0xf0c8a0, shirt: 0x5ff0ff, pants: 0xffe27a, hair: 0xffc933}}
  };
  function feteAuto() {
    const d = new Date(pNow()), m = d.getUTCMonth() + 1, day = d.getUTCDate(), md = m * 100 + day;
    if (md >= 1015 && md <= 1105) return 'halloween';
    if (md >= 1201 || md <= 106) return 'noel';
    if (md >= 125 && md <= 215) return 'nouvelan';
    if (md >= 320 && md <= 425) return 'paques';
    if (md >= 621 && md <= 715) return 'ete';
    return null;
  }
  const feteCur = () => { const f = S && S.feteForce; if (f === 'aucune') return null; if (f && FETES[f]) return f; return feteAuto(); };
  const FSHOP = [
    {id: 'argent', name: '20 000 $', cost: 40, give: () => { S.gold += 20000; hud(); }},
    {id: 'potions', name: '5 potions de vie + 3 potions de mana', cost: 10, give: () => { S.inv.potion = (S.inv.potion || 0) + 5; S.inv.mpotion = (S.inv.mpotion || 0) + 3; try { renderHotbar(); } catch (e) { void e; } }},
    {id: 'oeuf', name: 'Un œuf de compagnon', cost: 30, give: () => { const u = Object.keys(PET_UNI); eggGive(u[Math.floor(Math.random() * u.length)], false); }},
    {id: 'oeufdore', name: 'Un œuf doré ✨', cost: 120, give: () => { const u = Object.keys(PET_UNI); eggGive(u[Math.floor(Math.random() * u.length)], true); }},
    {id: 'titre', name: 'Le titre de la fête', cost: 60, once: true, give: f => { giveTitle(FETES[f].title); C().feteTitle[f] = 1; }}
  ];
  PANELS.collection_fete = {
    title: () => { const f = feteCur(); return f ? `${FETES[f].ico} ${FETES[f].name}` : '🎉 Fêtes de saison'; },
    html: () => {
      const f = feteCur(), c = C();
      let h = `<small>Calendrier (heure de Paris) : 🎃 Halloween du 15 octobre au 5 novembre · 🎄 Noël du 1er décembre au 6 janvier · 🏮 Nouvel An lunaire du 25 janvier au 15 février · 🐣 Pâques du 20 mars au 25 avril · 🏖️ Fête de l’été du 21 juin au 15 juillet.</small>`;
      if (!f) return h + `<div class="item"><b>Pas de fête en ce moment</b><small>Reviens pendant une fête : décorations sur l’Île de départ, monstres déguisés qui donnent des jetons, et une boutique spéciale.</small></div>` + titlesHtml();
      const F = FETES[f], tk = c.tok[f] || 0;
      h += `<div class="item"><b>${F.ico} C’est ${F.name} !</b><small>Sur les îles principales, un monstre sur dix est déguisé (« ${F.mobIco} ${F.mob} ») : bats-le pour gagner des ${F.tok} ${F.tokIco}. Échange-les auprès de ${F.npc}.</small><b>Tu as ${tk} ${F.tok} ${F.tokIco}</b></div><div class="bgrid">`;
      FSHOP.forEach(it => { const owned = it.once && c.feteTitle[f]; h += `<div class="item" style="gap:4px;padding:8px"><b>${esc(it.id === 'titre' ? `Titre « ${F.title} »` : it.name)}</b><small>${it.cost} ${F.tok} ${F.tokIco}</small>${owned ? '<small>✓ Déjà gagné</small>' : `<button class="btn ${tk >= it.cost ? 'green' : 'alt'}" data-act="collection_fbuy" data-k="${it.id}">Échanger</button>`}</div>`; });
      return h + '</div>' + titlesHtml();
    }
  };
  ACTS.collection_fbuy = b => {
    const f = feteCur(); if (!f) return; const it = FSHOP.find(x => x.id === b.dataset.k), c = C(); if (!it) return;
    if (it.once && c.feteTitle[f]) return;
    if ((c.tok[f] || 0) < it.cost) { toast(`Il te faut ${it.cost} ${FETES[f].tok}`, '#ff9a8b'); sfx('error'); return; }
    c.tok[f] -= it.cost; it.give(f); sfx('item'); toast(`${FETES[f].ico} Échange réussi : ${it.id === 'titre' ? FETES[f].title : it.name}`, '#7ee0a1'); save(); renderPanel();
  };
  CMDS['/fete'] = rest => {
    const a = norm(rest || '');
    if (!a) { openPanel('collection_fete'); return; }
    if (!adminOk()) return;
    const map = {noel: 'noel', halloween: 'halloween', paques: 'paques', ete: 'ete', nouvelan: 'nouvelan', lunaire: 'nouvelan', aucune: 'aucune', auto: null};
    if (!(a in map)) { log('Utilise : /fete noel | halloween | paques | ete | nouvelan | aucune | auto', '#ff9a8b'); return; }
    S.feteForce = map[a]; if (S.feteForce == null) delete S.feteForce; save();
    const f = feteCur(); toast(f ? `${FETES[f].ico} Fête forcée : ${FETES[f].name}` : 'Plus de fête', '#ffd84a');
    try { const pos = player.pos.clone(); buildWorld(worldId); player.pos.copy(pos); } catch (e) { void e; }
  };
  CMDS['/jetons50'] = () => { if (!adminOk()) return; const f = feteCur(); if (!f) { log('Aucune fête en cours (essaie /fete noel)', '#ff9a8b'); return; } const c = C(); c.tok[f] = (c.tok[f] || 0) + 50; save(); toast(`+50 ${FETES[f].tok}`, '#ffd84a'); };
  function decoOne(f, x, z, rand) {
    const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.rotation.y = rand() * 6.28; worldGroup.add(g);
    const add = (m, px, py, pz) => { m.position.set(px, py, pz); g.add(m); return m; };
    if (f === 'halloween') { add(SPH(0.6, 0xff7a1a, null, 12, 8), 0, 0.45, 0).scale.y = 0.75; add(CYL(0.06, 0.08, 0.25, 0x3f6a2a, 5), 0, 0.95, 0); [-0.2, 0.2].forEach(px => add(B(0.12, 0.12, 0.05, 0xffe27a, {basic: true}), px, 0.55, 0.56)); add(CYL(0.08, 0.08, 0.35, 0xf2ead2, 6), 0.8, 0.18, 0.2); const gl = glowSprite(0xff9a3d, 1.6); gl.position.set(0.8, 0.5, 0.2); g.add(gl); }
    else if (f === 'noel') { add(CYL(0.15, 0.18, 0.6, 0x6b4a2e, 6), 0, 0.3, 0); [[1.1, 1.2, 0.9], [0.85, 1, 1.6], [0.55, 0.9, 2.2]].forEach(([r2, h2, y2]) => add(mesh(new THREE.ConeGeometry(r2, h2, 8), 0x2f7a3a), 0, y2, 0)); add(mesh(new THREE.OctahedronGeometry(0.18, 0), 0xffd700, {basic: true}), 0, 2.75, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, y2 = 0.9 + (i % 3) * 0.55, r2 = 0.95 - (i % 3) * 0.28; add(SPH(0.07, [0xff4d4d, 0xffe27a, 0x5ff0ff, 0xff6bd5][i % 4], {basic: true}), Math.cos(a) * r2, y2, Math.sin(a) * r2); } [[0.9, 0.5, 0xc0392b], [-0.8, 0.6, 0x2f5fa8]].forEach(([px, pz, col]) => { add(B(0.45, 0.4, 0.45, col), px, 0.2, pz); add(B(0.47, 0.08, 0.1, 0xffd700), px, 0.41, pz); }); nd(g, 'sapinnoel'); const gl = glowSprite(0xffe27a, 2); gl.position.y = 2.75; g.add(gl); }
    else if (f === 'nouvelan') { add(CYL(0.06, 0.06, 2.6, 0x6b4a2e, 5), 0, 1.3, 0); add(B(0.9, 0.06, 0.06, 0x6b4a2e), 0.4, 2.55, 0); add(SPH(0.35, 0xff2a2a, {basic: true}, 10, 8), 0.8, 2.05, 0).scale.y = 1.2; add(CYL(0.2, 0.2, 0.08, 0xffc933, 8), 0.8, 2.5, 0); add(CYL(0.2, 0.2, 0.08, 0xffc933, 8), 0.8, 1.62, 0); const gl = glowSprite(0xff6a3a, 2.2); gl.position.set(0.8, 2.05, 0); g.add(gl); }
    else if (f === 'paques') { [[0, 0, 0xffb6e0], [0.55, 0.2, 0x9fdcff], [-0.45, 0.35, 0xfff27a]].forEach(([px, pz, col], i) => { const e2 = add(SPH(0.32 - i * 0.04, col, null, 10, 8), px, 0.4, pz); e2.scale.y = 1.35; add(CYL(0.33 - i * 0.04, 0.33 - i * 0.04, 0.07, 0xffffff, 10), px, 0.42, pz); }); add(CYL(0.7, 0.7, 0.05, 0x7ee081, 10), 0, 0.03, 0.15); }
    else { add(CYL(0.05, 0.05, 2.4, 0xf2f2f2, 5), 0, 1.2, 0); const top = add(mesh(new THREE.ConeGeometry(1.3, 0.5, 8), [0xff4d4d, 0x5ff0ff, 0xffc933][Math.floor(rand() * 3)]), 0, 2.45, 0); top.castShadow = true; add(B(0.8, 0.03, 1.6, [0x7b6cff, 0xff6bd5, 0x7ee081][Math.floor(rand() * 3)]), 0.9, 0.03, 0); }
    colliders.push({x, z, r: f === 'noel' ? 1 : 0.7});
  }
  function buildFete(f) {
    const rand = rng(strHash('fete' + f + worldId));
    const dep = W.depart, near = dep ? [{x: 0, z: 0, r: 15}, {x: 0, z: R - 4, r: 8}].concat(Object.values(DEP_SPOTS).map(([x, z]) => ({x, z, r: 6}))) : [{x: 0, z: 0, r: 15}];
    for (let i = 0; i < 12; i++) { const p = freeSpot(rand, dep ? R - 12 : 16, Math.max(17, R - 4), near); decoOne(f, p.x, p.z, rand); }
    const F = FETES[f], p = (dep && depSpot('fete')) || freeSpot(rand, 15, 19, [{x: 0, z: 0, r: 14}]);
    makeNPC(p.x, p.z, F.look, `${F.ico} ${F.npc}`, () => openPanel('collection_fete'), `Parler à ${F.npc} (boutique de ${F.name})`);
  }
  function feteSpawn(e) {
    const f = feteCur(); if (!f || !e || e.tame || e.released || !W || !(W.hub || W.lvl)) return;
    const d = e.def; if (!d || d.boss || d.miniboss || d.ax || e.D || Math.random() >= 0.1) return;
    const F = FETES[f]; e.collFete = f; e.def = Object.assign({}, d, {name: `${F.mobIco} ${F.mob}`});
    const col = new THREE.Color(F.emi).multiplyScalar(0.35);
    (e.mats || []).forEach(m => { if (!m || !m.emissive) return; const be = (m.userData && m.userData.baseE) ? m.userData.baseE.clone() : m.emissive.clone(); be.add(col); if (m.userData) m.userData.baseE = be; m.emissive.copy(be); });
    try { const gl = glowSprite(F.emi, 1.2); gl.position.y = (d.h || 2) / Math.max(0.5, e.g.scale.y || 1); e.g.add(gl); } catch (er) { void er; }
    try { updateEnemyLabel(e); } catch (er) { void er; }
  }
  function feteKill(e) {
    if (!e || !e.collFete || e.sboss) return; const f = e.collFete; if (f !== feteCur()) return;
    const c = C(), n = 1 + (Math.random() < 0.25 ? 1 : 0); c.tok[f] = (c.tok[f] || 0) + n;
    try { dmgNum(e.pos, `+${n} ${FETES[f].tokIco}`, '#ffd84a', 3); } catch (er) { void er; }
    if (!feteKill.t || performance.now() - feteKill.t > 4000) { feteKill.t = performance.now(); toast(`${FETES[f].tokIco} +${n} ${FETES[f].tok} (tu en as ${c.tok[f]})`, '#ffd84a'); }
    save();
  }

  /* =========================================================
     20. COMBATS DE COMPAGNONS (/combatcompagnon)
     ========================================================= */
  const PB_MAX_WINS = 10;
  let PB = null;
  const pbStats = (lvl, gold) => { const k = (gold ? 1.25 : 1) * (lvl >= 25 ? 1.2 : 1); return {max: Math.round((80 + lvl * 14) * k), atk: Math.round((8 + lvl * 2.2) * k)}; };
  const pbImg = k => { try { return (typeof BESTI !== 'undefined' && BESTI.img && BESTI.img[k]) || bestiShot(k); } catch (e) { return null; } };
  function pbStart() {
    const pt = petCur(); if (!pt) { toast('Emmène d’abord un compagnon avec toi (menu → Compagnons)', '#ff9a8b'); sfx('error'); return; }
    const sp = petSpecies(pt), st = pbStats(pt.lvl, pt.gold), us = Object.keys(PET_UNI), u = us[Math.floor(Math.random() * us.length)], fl = Math.max(1, Math.min(50, pt.lvl + Math.floor(Math.random() * 7) - 3)), fg = Math.random() < 0.08, fs = pbStats(fl, fg);
    const trainers = ['Léa la dresseuse', 'Tom l’éleveur', 'Inès des collines', 'Maxime le rapide', 'Nora la championne', 'Hugo le malin', 'Zoé des étoiles'];
    const fsp = petSpecies({u});
    PB = {uid: pt.uid, trainer: trainers[Math.floor(Math.random() * trainers.length)],
      me: {name: pt.name, k: sp.k, lvl: pt.lvl, gold: pt.gold, hp: st.max, max: st.max, atk: st.atk, def: false, sp: 0, heals: 2, shown: 100},
      foe: {name: fsp.name + (fg ? ' doré' : ''), k: fsp.k, lvl: fl, gold: fg, hp: fs.max, max: fs.max, atk: fs.atk, def: false, sp: 0, heals: 2, shown: 100},
      log: ['Le combat commence ! À toi de jouer.'], busy: false, over: null};
    PB.me.img = pbImg(PB.me.k); PB.foe.img = pbImg(PB.foe.k);
    sfx('open'); openPanel('collection_pb');
  }
  function pbAct(a, who, tgt) {
    const n = who === PB.me ? 'Ton ' + who.name : who.name + ' (adversaire)';
    if (a === 'heal') { if (who.heals <= 0) return false; who.heals--; const h = Math.round(who.max * 0.3); who.hp = Math.min(who.max, who.hp + h); PB.log.unshift(`💚 ${n} se soigne : +${h} PV`); return true; }
    if (a === 'def') { who.def = true; PB.log.unshift(`🛡️ ${n} se met en défense`); return true; }
    if (a === 'sp' && who.sp > 1) return false;
    let dmg = Math.round(who.atk * (0.85 + Math.random() * 0.3) * (a === 'sp' ? 2 : 1));
    if (a === 'sp') who.sp = 2;
    if (tgt.def) { dmg = Math.round(dmg / 2); tgt.def = false; }
    tgt.hp = Math.max(0, tgt.hp - dmg); PB.log.unshift(`${a === 'sp' ? '💥' : '⚔️'} ${n} ${a === 'sp' ? 'lance son attaque spéciale' : 'attaque'} : −${dmg} PV`); return true;
  }
  function pbDraw() {
    if (panelOpen !== 'collection_pb') return; renderPanel();
    setTimeout(() => { document.querySelectorAll('#panelBody [data-collto]').forEach(el => { el.style.width = el.dataset.collto + '%'; }); if (PB) { PB.me.shown = PB.me.hp / PB.me.max * 100; PB.foe.shown = PB.foe.hp / PB.foe.max * 100; } }, 40);
  }
  function pbEnd(win) {
    const c = C(), pt = (S.pets || []).find(p => p.uid === PB.uid); PB.over = win ? 'win' : 'lose';
    if (!win) { PB.log.unshift('😢 Ton compagnon est K.O. Réessaie, tu vas y arriver !'); sfx('error'); return; }
    if (c.pb.day !== today()) { c.pb.day = today(); c.pb.wins = 0; }
    c.pb.wins = (c.pb.wins || 0) + 1; c.pb.total = (c.pb.total || 0) + 1;
    let msg = '🏆 Victoire !';
    if (c.pb.wins <= PB_MAX_WINS) { const g = 1000 + 100 * PB.me.lvl; S.gold += g; msg += ` +${fmt(g)} $`; } else msg += ' (plus d’argent aujourd’hui : 10 victoires payées par jour)';
    if (pt) { const xp = 30 + pt.lvl * 8; pt.xp = (pt.xp || 0) + xp; petLevelUp(pt); msg += ` · ${pt.name} +${xp} XP`; }
    PB.log.unshift(msg); toast(msg, '#ffd84a'); sfx('level'); hud(); save();
  }
  function pbTurn(a) {
    if (!PB || PB.busy || PB.over) return; const me = PB.me, foe = PB.foe;
    if (a === 'sp' && me.sp > 1) return;
    if (a === 'heal' && me.heals <= 0) return;
    if (me.sp > 0) me.sp--;
    if (!pbAct(a, me, foe)) return;
    sfx(a === 'heal' ? 'potion' : a === 'def' ? 'click' : a === 'sp' ? 'special' : 'hit');
    if (foe.hp <= 0) { pbEnd(true); pbDraw(); return; }
    PB.busy = true; pbDraw();
    setTimeout(() => {
      if (!PB || PB.over) return; if (foe.sp > 0) foe.sp--;
      const r = Math.random(); let b = 'atk';
      if (foe.hp < foe.max * 0.35 && foe.heals > 0 && r < 0.7) b = 'heal'; else if (foe.sp === 0 && r < 0.45) b = 'sp'; else if (r < 0.6 && !foe.def && me.sp <= 1) b = 'def';
      pbAct(b, foe, me); sfx(b === 'heal' ? 'potion' : 'hit');
      if (me.hp <= 0) pbEnd(false);
      PB.busy = false; pbDraw();
    }, 800);
  }
  const pbSide = (p, foe) => `<div class="item" style="flex:1;min-width:150px;align-items:center;text-align:center;gap:4px${p.gold ? ';background:#fff1c4' : ''}">${p.img ? `<img src="${p.img}" style="width:96px;height:96px${foe ? ';transform:scaleX(-1)' : ''}">` : '<span style="font-size:50px">🐾</span>'}<b>${p.gold ? '✨ ' : ''}${esc(p.name)}</b><small>Niveau ${p.lvl} · attaque ${p.atk}${p.def ? ' · 🛡️' : ''}</small>${bar(p.shown, p.hp / p.max > 0.5 ? '#7ee081' : p.hp / p.max > 0.2 ? '#ffc933' : '#ff4d4d', Math.round(p.hp / p.max * 100))}<small>${p.hp} / ${p.max} PV</small></div>`;
  PANELS.collection_pb = {
    title: () => '🐾 Combat de compagnons',
    html: () => {
      const c = C(), w = c.pb.day === today() ? (c.pb.wins || 0) : 0;
      let h = `<small>Ton compagnon (le premier qui te suit) affronte celui d’un dresseur. Chacun son tour ! Victoire : ${fmt(1000)} $ + 100 $ par niveau (${PB_MAX_WINS} victoires payées par jour) et de l’expérience pour ton compagnon. Victoires payées aujourd’hui : ${Math.min(w, PB_MAX_WINS)} / ${PB_MAX_WINS}.</small>`;
      if (!PB) { const pt = petCur(); return h + `<div class="item"><b>${pt ? `Prêt : ${esc(pt.name)} (niveau ${pt.lvl})` : 'Aucun compagnon avec toi'}</b><button class="btn green" data-act="collection_pbgo">⚔️ Chercher un adversaire</button></div>`; }
      h += `<div class="item"><b>Contre ${esc(PB.trainer)}</b><div class="row" style="gap:8px;flex-wrap:wrap;align-items:stretch">${pbSide(PB.me, false)}<div style="align-self:center;font-size:28px;font-weight:900">VS</div>${pbSide(PB.foe, true)}</div></div>`;
      if (PB.over) h += `<div class="item"><b>${PB.over === 'win' ? '🏆 Tu as gagné !' : '😢 Perdu…'}</b><div class="row" style="gap:6px"><button class="btn green" data-act="collection_pbgo">Nouveau combat</button><button class="btn alt" data-act="collection_pbquit">Quitter</button></div></div>`;
      else { const me = PB.me, dis = PB.busy ? 'disabled' : ''; h += `<div class="row" style="gap:6px;flex-wrap:wrap">${PB.busy ? '<small>L’adversaire réfléchit…</small>' : ''}<button class="btn" ${dis} data-act="collection_pbturn" data-k="atk">⚔️ Attaque</button><button class="btn ${me.sp > 1 ? 'alt' : 'red'}" ${dis || (me.sp > 1 ? 'disabled' : '')} data-act="collection_pbturn" data-k="sp">💥 Spéciale ×2${me.sp > 1 ? ' (recharge)' : ''}</button><button class="btn alt" ${dis} data-act="collection_pbturn" data-k="def">🛡️ Défense</button><button class="btn green" ${dis || (me.heals ? '' : 'disabled')} data-act="collection_pbturn" data-k="heal">💚 Soin +30 % (${me.heals})</button></div>`; }
      h += `<div class="item"><small>${PB.log.slice(0, 6).map(esc).join('<br>')}</small></div>`;
      return h;
    }
  };
  ACTS.collection_pbgo = () => pbStart();
  ACTS.collection_pbquit = () => { PB = null; renderPanel(); };
  ACTS.collection_pbturn = b => pbTurn(b.dataset.k);
  CMDS['/combatcompagnon'] = () => { if (!PB || PB.over) PB = null; openPanel('collection_pb'); };
  CMDS['/combatcompagnons'] = CMDS['/combatcompagnon'];
  CMDS['/pbgagne'] = () => { if (!adminOk()) return; if (!PB || PB.over) { log('Lance d’abord un combat (/combatcompagnon)', '#ff9a8b'); return; } PB.foe.hp = 0; pbEnd(true); pbDraw(); };

  /* =========================================================
     33. QUIZ DU SAGE (/quiz)
     ========================================================= */
  const pn = u => (PET_UNI[u] ? PET_UNI[u][1] : u);
  const wn = id => (WORLDS[id] ? WORLDS[id].name : id);
  const QUIZ = [
    ['Combien de compagnons peux-tu emmener avec toi en même temps ?', '3', '2', '5'],
    ['À quel niveau un compagnon évolue (plus grand et plus fort) ?', '25', '10', '40'],
    ['À partir de quel niveau un compagnon te soigne un peu ?', '10', '3', '35'],
    ['Combien d’œufs peux-tu garder au maximum ?', '9', '5', '20'],
    ['Comment fait-on éclore un œuf ?', 'En marchant', 'En le mettant au feu', 'En le vendant'],
    ['Comment s’appelle l’île principale de l’Univers Origine ?', wn('hub_origine'), wn('hub_abysses'), wn('hub_desert')],
    ['Comment s’appelle l’île principale de l’Univers Abyssal ?', wn('hub_abysses'), wn('hub_celeste'), wn('hub_origine')],
    ['Combien de vagues de monstres faut-il battre à chaque étage de la Tour des épreuves ?', '3', '5', '1'],
    ['Dans la Tour des épreuves, un gardien apparaît tous les…', '10 étages', '3 étages', '50 étages'],
    ['Le boss géant attaque les îles principales toutes les…', '2 heures', '10 minutes', '24 heures'],
    ['Combien d’argent gagne chaque joueur qui a combattu le boss géant ?', '10 000 $', '100 $', '1 000 000 $'],
    ['Quelle arme gagnes-tu en battant le Titan ?', 'La Lame du Titan', 'Le Croc du Dragon Ancien', 'L’Épée de fer'],
    ['Quelle arme te donne le Dragon Ancien ?', 'Le Croc du Dragon Ancien', 'La Lame du Titan', 'La Pioche'],
    ['Combien d’argent rapporte le Dragon Ancien ?', '25 000 $', '500 $', '5 000 000 $'],
    ['À partir de quel niveau peux-tu aller sur l’Île du Commerce ?', '10', '1', '100'],
    ['Sur quelle île se trouve la Tour des épreuves ?', 'L’Île du Commerce', wn('hub_cosmos'), 'L’île du boss'],
    ['Combien de morceaux faut-il pour faire une carte au trésor ?', '4', '2', '12'],
    ['Combien d’ingrédients mélange-t-on dans le chaudron d’alchimie ?', '3', '1', '10'],
    ['Combien de recettes secrètes de potions spéciales y a-t-il en alchimie ?', '12', '3', '100'],
    ['Combien de poissons différents peut-on collectionner ?', '48', '6', '500'],
    ['Où fabrique-t-on la canne à pêche ?', 'À la forge', 'Au Sanctuaire', 'Dans le chaudron'],
    ['Quelle touche sert à boire une potion ?', 'H', 'Z', 'M'],
    ['Quelle touche sert à monter sur ta monture ?', 'R', 'H', 'J'],
    ['Quelle touche ouvre le multijoueur ?', 'P', 'B', 'E'],
    ['Quelle touche sert à suivre tes quêtes ?', 'J', 'R', 'H'],
    ['Quelle touche ouvre l’Écurie (tes boîtes de montures) ?', 'B', 'P', 'M'],
    ['Combien de montures tiennent dans une boîte de l’Écurie ?', '6', '2', '50'],
    ['Comment apprivoise-t-on un monstre ?', 'Avec un câlin (E), si on en a déjà vaincu un', 'En lui donnant de l’argent', 'En dormant à côté'],
    ['Que perds-tu quand tu tombes au combat ?', '5 % de ton argent', 'Toutes tes armes', 'Tous tes niveaux'],
    ['Combien coûte le VIP ?', '20 000 000 $', '1 000 000 $', '100 $'],
    ['Combien de défis du jour y a-t-il chaque jour ?', '3', '1', '20'],
    ['Combien de temps un monstre doré reste-t-il avant de s’enfuir ?', '2 minutes', '10 secondes', '2 jours'],
    ['Que gagnes-tu en faisant un câlin à un monstre doré ?', 'Une monture dorée', 'Une maison', 'Rien du tout'],
    ['Combien d’anneaux faut-il passer dans une course de l’Hippodrome des Vents ?', '12', '3', '100'],
    ['Combien de montures peux-tu envoyer en expédition au maximum ?', '4', '1', '30'],
    ['Combien de temps peux-tu rester sous l’eau avant de manquer d’air ?', '20 secondes', '2 secondes', '1 heure'],
    ['Où vivent les montures relâchées ?', 'Au Sanctuaire', 'Dans la mine', 'Sur la lune'],
    [`Quel bébé compagnon vient de l’Univers des Sables ?`, pn('sable'), pn('glace'), pn('abyssal')],
    [`Quel bébé compagnon vient de l’Univers Abyssal ?`, pn('abyssal'), pn('origine'), pn('enfer')],
    ['Que fait dormir dans ton lit ?', 'Ça rend toute ta vie et ton mana', 'Ça te fait perdre un niveau', 'Ça vend tes armes'],
    ['Quel minerai trouve-t-on dans les Plaines Dorées ?', ORES.fer.name, ORES.astralite ? ORES.astralite.name : 'Astralite', ORES.matiere.name],
    ['À combien de victoires contre un monstre gagnes-tu la première étoile du carnet de chasse ?', '10', '1', '1 000']
  ];
  const QN = 5;
  function quizDay() {
    const d = today(), r = rng(strHash('quiz' + d)), idx = QUIZ.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return idx.slice(0, QN).map(qi => { const q = QUIZ[qi], ans = [1, 2, 3]; for (let i = 2; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ans[i], ans[j]] = [ans[j], ans[i]]; } return {q: q[0], ans: ans.map(a => q[a]), ok: ans.indexOf(1)}; });
  }
  function quizS() { const c = C(), d = today(); if (c.quiz.day !== d) c.quiz = {day: d, i: 0, good: 0, pick: -1}; return c.quiz; }
  const quizPay = () => 500 + (S.level || 1) * 20, quizBonus = () => 3000 + (S.level || 1) * 50;
  PANELS.collection_quiz = {
    title: () => '📜 Quiz du Sage',
    html: () => {
      const Q = quizS(), L = quizDay();
      let h = `<small>Le Vieux Sage te pose ${QN} questions sur le monde d’Arcane Island chaque jour (les mêmes pour tout le monde). Bonne réponse : +${fmt(quizPay())} $. Un sans-faute : +${fmt(quizBonus())} $ en plus !</small>`;
      if (Q.i >= QN) return h + `<div class="item"><b>✅ Quiz du jour fini : ${Q.good} / ${QN}</b><small>${Q.good === QN ? 'Sans-faute ! Le Sage est fier de toi.' : 'Reviens demain pour 5 nouvelles questions.'}</small></div>`;
      const q = L[Q.i];
      h += `<div class="item"><b>Question ${Q.i + 1} / ${QN} · ${Q.good} bonne${Q.good > 1 ? 's' : ''} réponse${Q.good > 1 ? 's' : ''}</b><b style="font-size:16px">${esc(q.q)}</b><div style="display:flex;flex-direction:column;gap:6px">`;
      q.ans.forEach((a, i) => { const cls = Q.pick < 0 ? 'alt' : i === q.ok ? 'green' : i === Q.pick ? 'red' : 'alt'; h += `<button class="btn ${cls}" ${Q.pick >= 0 ? 'disabled' : ''} data-act="collection_qans" data-k="${i}">${esc(a)}</button>`; });
      h += '</div>';
      if (Q.pick >= 0) h += `<small>${Q.pick === q.ok ? '🎉 Bravo, c’est juste !' : `❌ Raté ! La bonne réponse était : ${esc(q.ans[q.ok])}`}</small><button class="btn" data-act="collection_qnext">${Q.i + 1 < QN ? 'Question suivante' : 'Voir le résultat'}</button>`;
      return h + '</div>';
    }
  };
  ACTS.collection_qans = b => {
    const Q = quizS(); if (Q.pick >= 0 || Q.i >= QN) return; const q = quizDay()[Q.i]; Q.pick = +b.dataset.k;
    if (Q.pick === q.ok) { Q.good++; S.gold += quizPay(); sfx('coin'); hud(); } else sfx('error');
    save(); renderPanel();
  };
  ACTS.collection_qnext = () => {
    const Q = quizS(); if (Q.pick < 0) return; Q.i++; Q.pick = -1;
    if (Q.i >= QN) { if (Q.good === QN) { S.gold += quizBonus(); toast(`📜 Sans-faute au quiz ! +${fmt(quizBonus())} $ de bonus`, '#ffd84a'); sfx('level'); hud(); } else toast(`📜 Quiz fini : ${Q.good} / ${QN}`, '#c9bfff'); }
    save(); renderPanel();
  };
  CMDS['/quiz'] = () => openPanel('collection_quiz');
  CMDS['/quizreset'] = () => { if (!adminOk()) return; C().quiz = {}; save(); openPanel('collection_quiz'); };

  /* =========================================================
     HOOKS
     ========================================================= */
  HOOK.world.push(id => {
    if (!S || !W) return;
    const visit = typeof MP !== 'undefined' && MP.visit;
    if (W.interior === 'chez_moi' && curRoom() === 'salon' && (!visit || window.__visitBuild)) buildTrophyWall();
    if (id === attrIsle('hub_origine')) buildMuseum();
    if (id === 'commerce') {
      const p = freeSpot(rng(5151), 10, Math.max(12, R - 8), [{x: 0, z: 0, r: 8}]);
      makeNPC(p.x, p.z, {skin: 0xf0c8a0, shirt: 0xff6bd5, pants: 0x2f5fa8, hair: 0xffc933}, '🃏 Marchande de cartes', () => openPanel('collection_album'), `Acheter des paquets de cartes (${fmt(PACK_PRICE)} $)`);
    }
    const f = feteCur(); if (f && attrHere(id)) buildFete(f);
  });
  HOOK.spawn.push(e => feteSpawn(e));
  HOOK.kill.push(e => feteKill(e));
  HOOK.start.push(() => {
    const f = feteCur(); if (!f) return; const F = FETES[f];
    setTimeout(() => toast(`${F.ico} C’est ${F.name} ! Décorations sur l’Île de départ, monstres déguisés et ${F.tok} ${F.tokIco} à échanger (/fete)`, '#ffd84a'), 2500);
  });

  /* =========================================================
     AIDE, ACTIVITÉS, COMMANDES, TUTO
     ========================================================= */
  HELP_EXTRA.push(
    '<div class="item"><b>🃏 Cartes à collectionner</b><small>/album ou la Marchande de cartes de l’Île du Commerce : un paquet de 5 cartes de monstres coûte 1 500 $. 60 cartes (commune, rare, épique, légendaire). Une rareté ou un univers complet rapporte de l’argent, l’album entier 100 000 $ et un titre. Les doubles se vendent 200 $, ou s’envoient à un ami avec le courrier (/courrier) quand il le permet.</small></div>',
    '<div class="item"><b>🏆 Trophées de la maison</b><small>Titan, Dragon Ancien, mini-boss, boss géants, étages de la Tour, trésors des cartes : chaque grand exploit pose un trophée sur l’étagère du salon de ta maison. Liste avec /trophees (et tes succès avec /succes).</small></div>',
    '<div class="item"><b>🏛️ Musée d’Arcane</b><small>Sur l’Île de départ, parle au Conservateur (/musee). 4 ailes : poissons rares, minerais (10 de chaque), œufs de 5 univers et trésors (monture dorée, compagnon doré, Lame du Titan…). Un don quitte ton inventaire. Chaque aile complète : 20 000 $ et un titre.</small></div>',
    '<div class="item"><b>🎉 Fêtes de saison</b><small>Halloween, Noël, Nouvel An lunaire, Pâques et Fête de l’été (vraies dates). Pendant une fête : décorations sur l’Île de départ, un monstre sur dix déguisé qui donne des jetons, et un PNJ qui les échange contre de l’argent, des potions, des œufs et un titre (/fete).</small></div>',
    '<div class="item"><b>🐾 Combats de compagnons</b><small>/combatcompagnon : ton compagnon contre celui d’un dresseur, tour par tour : attaque, spéciale (×2, puis 1 tour de recharge), défense (le prochain coup fait moitié moins mal) et soin (+30 %, 2 fois). Victoire : 1 000 $ + 100 $ par niveau (10 fois par jour) et de l’expérience.</small></div>',
    '<div class="item"><b>📜 Quiz du Sage</b><small>/quiz : 5 questions par jour sur le jeu. Chaque bonne réponse rapporte 500 $ + 20 $ par niveau, et un sans-faute donne un gros bonus.</small></div>'
  );
  AIDE_EXTRA.push(
    '🃏 Cartes (/album) : paquets de 5 cartes à 1 500 $ (aussi chez la Marchande de l’Île du Commerce), 60 cartes, récompenses par rareté, univers et album complet, doubles à 200 $',
    '🏆 Trophées (/trophees) : tes grands exploits exposés sur l’étagère du salon de ta maison',
    '🏛️ Musée (/musee, Conservateur de l’Île de départ) : donne poissons rares, minerais, œufs et trésors ; 20 000 $ et un titre par aile complète',
    '🎉 Fêtes (/fete) : Halloween, Noël, Nouvel An lunaire, Pâques, été ; monstres déguisés, jetons et boutique spéciale',
    '🐾 Combat de compagnons (/combatcompagnon) : combat tour par tour contre un dresseur, argent (10 victoires par jour) et expérience',
    '📜 Quiz du Sage (/quiz) : 5 questions par jour, argent pour chaque bonne réponse'
  );
  ACTIVITIES.push(['🃏 Album de cartes', '/album'], ['🏆 Trophées', '/trophees'], ['🏛️ Musée', '/musee'], ['🎉 Fêtes', '/fete'], ['🐾 Combat de compagnons', '/combatcompagnon'], ['📜 Quiz du Sage', '/quiz']);
  CMD_EXTRA.push(
    ['🃏 Album de cartes', '/album', false], ['🏆 Trophées de la maison', '/trophees', false], ['🏛️ Musée', '/musee', false], ['🎉 Fête de saison', '/fete', false], ['🐾 Combat de compagnons', '/combatcompagnon', false], ['📜 Quiz du Sage', '/quiz', false],
    ['🃏 +100 cartes', '/cartes100', true], ['🎄 Forcer Noël', '/fete noel', true], ['🎃 Forcer Halloween', '/fete halloween', true], ['🚫 Aucune fête', '/fete aucune', true], ['📅 Fête selon la date', '/fete auto', true], ['🍬 +50 jetons de fête', '/jetons50', true], ['📜 Refaire le quiz', '/quizreset', true], ['🐾 Gagner le combat', '/pbgagne', true]
  );
  TUTO_EXTRA.push({t: '🃏 Collections et défis', d: 'Achète des paquets de cartes (/album), donne des objets rares au Musée de l’Île de départ (/musee), réponds au Quiz du Sage (/quiz) et fais combattre ton compagnon (/combatcompagnon). Tes grands exploits deviennent des trophées dans ton salon !'});

  /* 2.167 : les admins peuvent offrir des cartes à collectionner et des jetons de fête (panneau Donner) */
  GIFT_KINDS.card = {label: '🃏 Carte à collectionner', max: 20, list: () => cards().map(x => [x.k, (ENEMIES[x.k] ? ENEMIES[x.k].name : x.k)]), name: k => '🃏 ' + (ENEMIES[k] ? ENEMIES[k].name : k), give: (k, n) => { const c = C(); c.cards[k] = (c.cards[k] || 0) + n; }};
  GIFT_KINDS.token = {label: '🎟️ Jetons de fête', max: 100, list: () => Object.entries(FETES).map(([k, f]) => [k, f.tokIco + ' ' + f.tok + ' (' + f.name + ')']), name: k => FETES[k] ? FETES[k].tokIco + ' ' + FETES[k].name : k, give: (k, n) => { if (!FETES[k]) return; const c = C(); c.tok = c.tok || {}; c.tok[k] = (c.tok[k] || 0) + n; }};

  /* 2.169 : transformer une monture en compagnon (pour toujours : on ne peut pas revenir en arrière) */
  function mountToPet(uid) {
    const m = findMount(uid); if (!m) return;
    mountResolve(m.type); const nm = (MOUNTS[m.type] || {}).name || m.type;
    if (expList().some(x => x.uid === uid)) { toast('Cette monture est en expédition : attends son retour', '#ff9a8b'); return; }
    if (!confirm(`Transformer ${nm}${m.gold ? ' doré' : ''} en compagnon ?\n\nIl te suivra et combattra à tes côtés, mais tu ne pourras PLUS le monter : un compagnon ne peut jamais redevenir une monture.`)) return;
    let found = null; S.boxes.forEach(b => { const i = b.findIndex(x => x.uid === uid); if (i >= 0) found = b.splice(i, 1)[0]; }); if (!found) return;
    if (player.riding && S.selMount === uid) setRiding(false);
    if (S.selMount === uid) { const nx = allMounts()[0]; S.selMount = nx ? nx.m.uid : null; }
    const home = (WORLDS[mountHome(found.type)] || {}).uni, nv = S.monturesNiv && S.monturesNiv[uid] ? S.monturesNiv[uid].niv || 1 : 1;
    const pt = {uid: S.uid++, u: PET_UNI[home] ? home : 'origine', k: found.type, gold: found.gold ? 1 : 0, lvl: Math.max(1, Math.min(50, nv)), xp: 0};
    pt.name = nm + (pt.gold ? ' doré' : '');
    S.pets = S.pets || []; S.pets.push(pt); const L0 = petOnList(); if (L0.length < PET_MAX) L0.push(pt.uid);
    S.stats = S.stats || {}; S.stats.m2pet = (S.stats.m2pet || 0) + 1;
    sfx('special', 0.3); puff(player.pos.x, player.pos.z, 0xc9a8ff);
    toast(`🐾 ${nm} est maintenant ton compagnon !`, '#ffc933'); persist(); refreshHud(true); if (panelOpen) renderPanel(); achCheck();
  }
  ACTS.m2pet = () => mountToPet(S.selMount);
  CMDS['/encompagnon'] = () => { if (!findMount(S.selMount)) { log('Choisis d’abord une monture à l’écurie (B).', '#ff9a8b'); return; } mountToPet(S.selMount); };
  HELP_EXTRA.push('<div class="item"><b>🐾 Monture → compagnon</b><small>À l’écurie (B), choisis une monture puis « En faire un compagnon » : elle te suit et se bat à tes côtés comme un compagnon, avec sa propre forme. Attention : c’est pour toujours, un compagnon ne redevient jamais une monture. (/encompagnon)</small></div>');
  AIDE_EXTRA.push('🐾 Monture → compagnon (/encompagnon ou écurie B) : pour toujours, impossible de revenir en arrière');
  CMD_EXTRA.push(['Transformer la monture choisie en compagnon', '/encompagnon', false]);
  ACT_INFO['/encompagnon'] = ['collection', '🐾 Monture en compagnon', 'À l’écurie, une monture peut devenir ton compagnon : elle te suit et se bat avec toi. C’est pour toujours : un compagnon ne redevient jamais une monture.'];
})();
