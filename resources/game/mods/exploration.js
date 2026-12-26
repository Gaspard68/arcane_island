/* Module Exploration : pierres de téléportation, épaves sous-marines, temple à énigmes, flèche de quête, labyrinthe du jour */
(() => {
  'use strict';

  /* ---------- outils ---------- */
  const today = () => Math.floor(srvNow() / 864e5);
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const add = (m, x, y, z, parent) => { m.position.set(x, y, z); (parent || worldGroup).add(m); return m; };
  const glowMat = (color, opacity) => new THREE.MeshBasicMaterial({color, transparent: opacity != null, opacity: opacity == null ? 1 : opacity, side: THREE.DoubleSide});
  const lambert = color => new THREE.MeshLambertMaterial({color});
  const giveGold = n => { S.gold = (S.gold || 0) + n; refreshHud(true); };
  /* un endroit libre (pas de collision ni d'objet interactif) parmi des propositions */
  const clearAt = (x, z, rad) => !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + rad)
    && !interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < 2)
    && !portals.some(p => Math.hypot(p.pos.x - x, p.pos.z - z) < 3);
  const pickSpot = (cands, rad) => cands.find(([x, z]) => clearAt(x, z, rad)) || null;
  const removeIt = it => { const j = interactables.indexOf(it); if (j >= 0) interactables.splice(j, 1); };

  SAVE_MAPS.push('visites', 'epaves');
  const visites = () => { S.visites = S.visites && typeof S.visites === 'object' ? S.visites : {}; return S.visites; };
  const okWorld = id => { const w = WORLDS[id]; return !!w && !w.interior && !w.sanct; };

  /* =========================================================
     10. PIERRES DE TÉLÉPORTATION
     ========================================================= */
  const TP_PRICE = 100;
  function runeStone(x, z) {
    const y = hAt(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(-x, -z); worldGroup.add(g);
    add(CYL(1.1, 1.3, 0.35, 0x6b7080, 10), 0, 0.17, 0, g);
    const st = add(B(1.1, 2.4, 0.55, 0x8d93a8), 0, 1.5, 0, g); st.rotation.z = 0.05;
    const runeM = glowMat(0x6ff3ff, 0.9), rune = add(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.6), runeM), 0, 1.55, 0.29, g);
    const rune2 = add(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.6), runeM), 0, 1.55, -0.29, g); rune2.rotation.y = Math.PI; nd(g, 'portaillum');
    const gl = add(glowSprite(0x6ff3ff, 2.4), 0, 3.1, 0, g);
    const ph = x + z;
    animated.push(t => { runeM.opacity = 0.55 + Math.sin(t * 2.4 + ph) * 0.35; gl.scale.setScalar(2 + Math.sin(t * 3 + ph) * 0.4); gl.position.y = 3.1 + Math.sin(t * 1.5) * 0.15; });
    colliders.push({x, z, r: 0.8});
    addLabel(g, 3.8, 'Pierre de téléportation', 'portal');
    interactables.push({pos: V3(x, 0, z), r: 2.6, label: 'Utiliser la pierre de téléportation (E)', action: () => openPanel('explo_tp')});
  }
  function placeStone() {
    if (!W || W.interior) return;
    let c = null;
    if (W.hub) c = pickSpot([[-3.2, 3.4], [3.2, 3.4], [-3.4, -2.6], [3.4, -2.6], [0, 6.5], [-6.5, 1], [6.5, 1]], 1.4);
    else if (W.depart) c = DEP_SPOTS.pierre_tp;
    else if (W.baseIsle) c = pickSpot([[5, R - 9], [-5, R - 9], [6, R - 13], [-6, R - 13], [9, R - 7]], 1.4);
    else if (W.enemies) c = pickSpot([[3.6, 4.2], [-3.6, 4.2], [4.2, -1.5], [-4.2, -1.5], [0, 7], [6, 3], [-6, 3]], 1.4);
    if (c) runeStone(c[0], c[1]);
  }
  function tpList() {
    const v = visites(), groups = {};
    Object.keys(v).forEach(id => {
      const w = WORLDS[id]; if (!okWorld(id) || !v[id] || (w.req || 1) > S.level) return;
      const u = UNIVERSES[w.uni] ? UNIVERSES[w.uni].name : 'Autres lieux';
      (groups[u] = groups[u] || []).push(id);
    });
    return groups;
  }
  PANELS.explo_tp = {
    title: () => '🔮 Pierres de téléportation',
    html: () => {
      const groups = tpList(), names = Object.keys(groups);
      let h = `<small>Voyage en un instant vers un lieu que tu as déjà visité. Prix : ${fmt(TP_PRICE)} $ par voyage (gratuit pour aller à ta Base). Tu as ${fmt(S.gold || 0)} $.</small>`;
      if (!names.length) return h + '<div class="item"><b>Aucun lieu</b><small>Visite des îles et des mondes : ils apparaîtront ici.</small></div>';
      names.forEach(u => {
        h += `<b style="display:block;margin-top:10px">${esc(u)}</b><div class="bgrid">`;
        groups[u].forEach(id => {
          const w = WORLDS[id], here = id === worldId, free = !!w.baseIsle;
          h += `<div class="item"><b>${esc(w.name)}</b><small>${free ? 'Gratuit' : fmt(TP_PRICE) + ' $'}</small><button class="btn ${free ? 'green' : ''}" data-act="explo_tp_go" data-k="${id}" ${here ? 'disabled' : ''}>${here ? 'Tu es ici' : 'Voyager'}</button></div>`;
        });
        h += '</div>';
      });
      return h;
    }
  };
  ACTS.explo_tp_go = b => {
    const id = b.dataset.k, w = WORLDS[id];
    if (!okWorld(id) || !visites()[id] || (w.req || 1) > S.level) { toast('Ce lieu n’est pas disponible', '#ff9a8b'); return; }
    if (id === worldId) return;
    const cost = w.baseIsle ? 0 : TP_PRICE;
    if ((S.gold || 0) < cost) { toast(`Il te faut ${fmt(cost)} $ pour voyager`, '#ff9a8b'); sfx('error'); return; }
    S.gold -= cost; refreshHud(true); persist();
    travel(id, 'center', 'Téléportation…', null, 'portal');
  };
  CMDS['/teleport'] = () => openPanel('explo_tp');
  CMDS['/teleportation'] = CMDS['/teleport'];

  /* =========================================================
     11. ÉPAVES SOUS-MARINES
     ========================================================= */
  const WK = {bed: null, chest: null, it: null, lid: null};
  function wreckSpot() {
    const r = rng(strHash('epave:' + worldId) % 2147483000 + 9);
    for (let i = 0; i < 30; i++) {
      const a = r() * Math.PI * 2, d = edgeR(a) + 14 + r() * 14, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (inSea(x, z)) return {x, z, rot: r() * Math.PI * 2, r};
    }
    return null;
  }
  function addWreck() {
    WK.bed = UW.bed; UW.bed.userData.exploWreck = true; WK.chest = null;
    const s = wreckSpot(); if (!s) return;
    const g = new THREE.Group(), y = bedY(s.x, s.z); g.position.set(s.x, y, s.z); g.rotation.y = s.rot; UW.bed.add(g);
    const wood = 0x5a3a22, dark = 0x3e2716;
    const hull = add(B(7.5, 1.8, 2.8, wood), 0, 0.6, 0, g); hull.rotation.z = 0.18; hull.rotation.x = 0.12;
    const side = add(B(4, 1.4, 0.25, dark), 1.5, 1.8, 1.3, g); side.rotation.z = 0.35;
    const bow = add(mesh(new THREE.ConeGeometry(1.5, 2.6, 4), wood), -4.6, 0.7, 0, g); bow.rotation.z = Math.PI / 2 + 0.2;
    const deck = add(B(5, 0.2, 2.4, 0x7a5232), 0.4, 1.6, 0, g); deck.rotation.z = 0.2;
    const mast = add(CYL(0.16, 0.22, 6.5, dark, 6), 1, 3.8, 0, g); mast.rotation.z = 0.7; mast.rotation.x = 0.2;
    const sail = add(B(0.06, 2.4, 2, 0xcfc2a0), 2.6, 4.4, 0, g); sail.rotation.z = 0.7;
    for (let i = 0; i < 9; i++) { const a = s.r() * Math.PI * 2, d = 3 + s.r() * 5, pl = add(B(1.6 + s.r(), 0.12, 0.35, i % 2 ? wood : dark), Math.cos(a) * d, 0.1, Math.sin(a) * d, g); pl.rotation.set((s.r() - 0.5) * 0.4, s.r() * 3, (s.r() - 0.5) * 0.3); }
    /* le coffre, posé à côté de la coque */
    const ch = new THREE.Group(); ch.position.set(0.5, 0.45, 2.6); g.add(ch);
    add(B(1.3, 0.8, 0.9, 0x8b5a2b), 0, 0, 0, ch);
    const lid = new THREE.Group(); lid.position.set(0, 0.4, -0.45); ch.add(lid);
    add(B(1.34, 0.3, 0.94, 0x6b4421), 0, 0.15, 0.45, lid); add(B(1.36, 0.08, 0.2, 0xffc933), 0, 0.31, 0.45, lid);
    add(B(0.25, 0.25, 0.1, 0xffc933), 0, 0.1, 0.47, ch);
    const gl = add(glowSprite(0xffd84a, 2.2), 0, 0.8, 0, ch); animated.push(t => { gl.scale.setScalar(1.8 + Math.sin(t * 3) * 0.4); });
    WK.lid = lid; g.updateMatrixWorld(true);
    const wp = new THREE.Vector3(); ch.getWorldPosition(wp); WK.chest = {x: wp.x, y: wp.y, z: wp.z};
    if (wreckDone()) lid.rotation.x = -1.1;
  }
  const wreckDone = () => S.epaves && S.epaves[worldId] === today();
  function openWreck() {
    if (wreckDone()) { toast('Coffre déjà ouvert aujourd’hui : reviens demain !', '#ffe27a'); return; }
    S.epaves = S.epaves || {}; S.epaves[worldId] = today();
    const gold = 2500 + S.level * 100; giveGold(gold);
    const rares = Object.keys(FISH_DB).filter(k => FISH_DB[k].rar !== 'c'), fk = rares[Math.floor(Math.random() * rares.length)];
    S.fish = S.fish || {}; if (fk) S.fish[fk] = (S.fish[fk] || 0) + 1;
    if (WK.lid) WK.lid.rotation.x = -1.1;
    sfx('chest'); if (WK.chest) sparks(V3(WK.chest.x, WK.chest.y + 0.6, WK.chest.z), 0xffd84a, 24, 1);
    toast(`🏴‍☠️ Trésor de l’épave : +${fmt(gold)} $${fk ? ' et un ' + FISH_DB[fk].name : ''} !`, '#ffd84a');
    log(`Coffre de l’épave ouvert : +${fmt(gold)} $${fk ? ', ' + FISH_DB[fk].name : ''}.`, '#ffd84a');
    if (Math.random() < 0.2) eggGive(W.uni || 'origine', false);
    persist();
  }
  function wreckTick() {
    if (!W || W.interior || !canSwim()) { if (WK.it) { removeIt(WK.it); WK.it = null; } return; }
    if (UW.bed && UW.bed.parent === worldGroup && !UW.bed.userData.exploWreck) addWreck();
    const c = WK.chest, ok = c && UW.on && WK.bed === UW.bed && Math.hypot(player.pos.x - c.x, player.pos.z - c.z, (player.jy || 0) - c.y) < 3.5;
    if (ok) {
      if (!WK.it) WK.it = {pos: V3(0, 0, 0), r: 1, get label() { return wreckDone() ? 'Coffre de l’épave (déjà ouvert aujourd’hui)' : 'Ouvrir le coffre de l’épave (E)'; }, action: openWreck};
      WK.it.pos.copy(player.pos); if (!interactables.includes(WK.it)) interactables.push(WK.it);
    } else if (WK.it) removeIt(WK.it);
  }

  /* =========================================================
     12. TEMPLE À ÉNIGMES
     ========================================================= */
  const SYM = ['☀️', '🌙', '⭐', '🔥'], SYM_COL = [0xffc933, 0x9fb4ff, 0xfff27a, 0xff6a3d];
  const TILE_X = [-6, -2, 2, 6], TILE_Z = -4, LEVER_X = [-4, 0, 4];
  const TP = {};
  function templePuzzle(day) {
    const r = rng(day * 7919 + 131), n = 4 + Math.floor(r() * 3), seq = [];
    while (seq.length < n) { const s = Math.floor(r() * 4); if (s !== seq[seq.length - 1]) seq.push(s); }
    const target = [0, 0, 0].map(() => Math.floor(r() * 4));
    if (target.every(v => v === 0)) target[1] = 1 + Math.floor(r() * 3);
    return {seq, target};
  }
  const templeDone = () => S.temple === today();
  function seqHtml() {
    return 'Runes : ' + TP.seq.map((s, i) => `<span style="opacity:${!TP.tiles && i < TP.step ? 0.35 : 1}">${SYM[s]}</span>`).join(' ') + (TP.tiles ? ' ✓' : '');
  }
  function templeOpen(instant) {
    if (TP.open) return; TP.open = true;
    TP.doorC.forEach(c => { const j = colliders.indexOf(c); if (j >= 0) colliders.splice(j, 1); });
    if (instant) { TP.door.position.y = -2.4; return; }
    sfx('special'); camShake = Math.max(camShake || 0, 0.4); toast('🚪 La porte dorée s’ouvre !', '#ffd84a');
    sparks(V3(0, 2, -14), 0xffd84a, 30, 2);
  }
  function templeCheck() {
    if (!TP.open && TP.tiles && TP.lev.every((v, i) => v === TP.target[i])) templeOpen(false);
  }
  WORLDS.temple_enigmes = {name: 'Temple des Énigmes', uni: 'origine', builder: 'explo_temple', theme: 'temple_enigmes', R: 30, req: 1, sub: 'Résous l’énigme du jour pour ouvrir la porte dorée'};
  THEMES.temple_enigmes = {ground: 0xc9b98a, sand: 0xe8d6a0, sea: 0x3aa8e6, sky: 0xf3d9a8};
  if (BOAT_DESTS.indexOf('ile_boss') >= 0) BOAT_DESTS.splice(BOAT_DESTS.indexOf('ile_boss'), 0, 'temple_enigmes'); else BOAT_DESTS.push('temple_enigmes');
  WORLD_BUILDERS.explo_temple = () => {
    const day = today(), pz = templePuzzle(day), stone = 0xb8ad94, dark = 0x8a8170;
    Object.assign(TP, {day, seq: pz.seq, target: pz.target, step: 0, tiles: false, lev: [0, 0, 0], open: false, cur: -1, doorC: [], tileM: [], levH: [], levL: [], seqL: null});
    add(CYL(R - 1, R - 1, 0.25, stone, 48), 0, 0.02, 0).castShadow = false;
    for (let i = 0; i < 50; i++) { const a = i * 2.4, d = 3 + (i * 7 % 23), t = add(B(1.6, 0.05, 1.6, [0xa89d84, 0xc4b99e, 0x9c917a][i % 3]), Math.cos(a) * d, 0.16, Math.sin(a) * d); t.rotation.y = i; t.castShadow = false; }
    /* colonnes */
    [[-10, 6], [10, 6], [-10, 0], [10, 0], [-10, -7], [10, -7], [-3.2, -12.4], [3.2, -12.4]].forEach(([x, z], i) => {
      add(CYL(0.7, 0.85, 7, i % 2 ? stone : 0xd2c7a8, 12), x, 3.5, z); add(B(1.9, 0.5, 1.9, dark), x, 7.1, z); add(B(1.9, 0.4, 1.9, dark), x, 0.2, z);
      colliders.push({x, z, r: 1.1});
    });
    /* les 4 dalles à symboles */
    TILE_X.forEach((x, i) => {
      const m = new THREE.MeshLambertMaterial({color: SYM_COL[i], emissive: SYM_COL[i], emissiveIntensity: 0.15});
      const t = add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 3.4), m), x, 0.12, TILE_Z); t.receiveShadow = true; TP.tileM.push(m);
      addLabel(add(new THREE.Group(), x, 0, TILE_Z), 0.9, `<span style="font-size:28px">${SYM[i]}</span>`, 'portal');
    });
    animated.push(() => { TP.tileM.forEach((m, i) => { const lit = !TP.tiles && TP.cur === i; m.emissiveIntensity += ((TP.tiles ? 0.5 : lit ? 0.7 : 0.12) - m.emissiveIntensity) * 0.15; }); });
    /* façade du temple et salle du trésor */
    const wz = -14, wallC = (x1, z1, x2, z2, skip) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(L / 0.8); for (let k = 0; k <= n; k++) { const x = x1 + (x2 - x1) * k / n, z = z1 + (z2 - z1) * k / n; if (skip && skip(x, z)) continue; colliders.push({x, z, r: 0.6}); } };
    add(B(10.2, 6.5, 1.2, stone), -6.9, 3.25, wz); add(B(10.2, 6.5, 1.2, stone), 6.9, 3.25, wz); add(B(3.6, 1.9, 1.2, stone), 0, 5.55, wz);
    add(B(26, 0.9, 2, dark), 0, 6.9, wz); add(mesh(new THREE.ConeGeometry(13.5, 3, 4, 1), stone), 0, 8.8, wz).rotation.y = Math.PI / 4;
    add(B(1.2, 6.5, 8, stone), -5.4, 3.25, -18.4); add(B(1.2, 6.5, 8, stone), 5.4, 3.25, -18.4); add(B(12, 6.5, 1.2, stone), 0, 3.25, -22.4); add(B(12, 0.8, 9.6, dark), 0, 6.8, -18.4);
    wallC(-12, wz, 12, wz, x => Math.abs(x) < 1.9); wallC(-5.4, wz, -5.4, -22.4); wallC(5.4, wz, 5.4, -22.4); wallC(-5.4, -22.4, 5.4, -22.4);
    [-1.4, -0.7, 0, 0.7, 1.4].forEach(x => { const c = {x, z: wz, r: 0.6}; colliders.push(c); TP.doorC.push(c); });
    TP.door = add(new THREE.Mesh(new THREE.BoxGeometry(3.6, 4.6, 0.4), new THREE.MeshLambertMaterial({color: 0xffc933, emissive: 0x7a5a00, emissiveIntensity: 0.4})), 0, 2.3, wz);
    add(B(0.7, 0.7, 0.1, 0xb8860b), 0, 2.6, wz + 0.25);
    animated.push(() => { if (TP.open && TP.door.position.y > -2.4) TP.door.position.y = Math.max(-2.4, TP.door.position.y - 0.03); });
    /* runes de la séquence (sur le mur) */
    const rs = add(B(5.4, 2, 0.15, 0x3b2a66), -7, 3.6, wz + 0.68);
    const rg = add(glowSprite(0xb48cff, 4), -7, 3.6, wz + 1); animated.push(t => { rg.material.opacity = 0.5 + Math.sin(t * 2) * 0.3; });
    TP.seqL = addLabel(rs, 1.8, seqHtml(), 'portal');
    /* symboles au-dessus de la porte (ce que doivent montrer les leviers) */
    addLabel(add(new THREE.Group(), 0, 0, wz + 0.8), 5.3, `<span style="font-size:22px">🔒 ${TP.target.map(s => SYM[s]).join(' ')}</span>`, 'portal');
    /* leviers */
    LEVER_X.forEach((x, i) => {
      const z = -10.6; add(B(0.9, 0.8, 0.7, dark), x, 0.4, z);
      const h = new THREE.Group(); h.position.set(x, 0.8, z); worldGroup.add(h); add(CYL(0.08, 0.08, 1.3, 0x5a3a22, 6), 0, 0.6, 0, h); add(SPH(0.18, 0xd9475b), 0, 1.25, 0, h);
      TP.levH.push(h); colliders.push({x, z, r: 0.6});
      TP.levL.push(addLabel(h, 1.8, `<span style="font-size:20px">${SYM[0]}</span>`, 'portal'));
      interactables.push({pos: V3(x, 0, z + 0.9), r: 1.6, get label() { return `Levier ${i + 1} : ${SYM[TP.lev[i]]} (E pour changer)`; }, action: () => {
        if (TP.open) { toast('La porte est déjà ouverte', '#ffe27a'); return; }
        TP.lev[i] = (TP.lev[i] + 1) % 4; sfx('click'); TP.levL[i].el.innerHTML = `<span style="font-size:20px">${SYM[TP.lev[i]]}</span>`;
        if (!TP.tiles) toast('Les leviers ne marchent qu’après la danse des dalles (suis les runes) !', '#ffe27a');
        templeCheck();
      }});
    });
    animated.push(() => { TP.levH.forEach((h, i) => { const want = -0.6 + TP.lev[i] * 0.4; h.rotation.x += (want - h.rotation.x) * 0.2; }); });
    /* le coffre du temple */
    const ch = new THREE.Group(); ch.position.set(0, 0, -19.5); worldGroup.add(ch);
    add(B(1.6, 1, 1.1, 0x8b5a2b), 0, 0.5, 0, ch); const lid = new THREE.Group(); lid.position.set(0, 1, -0.55); ch.add(lid);
    add(B(1.64, 0.35, 1.14, 0xffc933), 0, 0.17, 0.55, lid);
    const cg = add(glowSprite(0xffd84a, 3), 0, 1.6, 0, ch); animated.push(t => { cg.scale.setScalar(2.6 + Math.sin(t * 3) * 0.5); });
    TP.lid = lid; if (templeDone()) lid.rotation.x = -1.1;
    interactables.push({pos: V3(0, 0, -18.6), r: 2.2, get label() { return templeDone() ? 'Coffre du temple (déjà ouvert aujourd’hui)' : 'Ouvrir le coffre du temple (E)'; }, action: templeChest});
    /* sortie */
    const ez = 9; add(B(0.6, 4.2, 0.6, dark), -2, 2.1, ez); add(B(0.6, 4.2, 0.6, dark), 2, 2.1, ez); add(B(4.8, 0.7, 0.7, dark), 0, 4.4, ez);
    const pf = add(new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.8), glowMat(0x7ee0ff, 0.45)), 0, 1.95, ez); animated.push(t => { pf.material.opacity = 0.35 + Math.sin(t * 3) * 0.12; });
    colliders.push({x: -2, z: ez, r: 0.6}, {x: 2, z: ez, r: 0.6});
    addLabel(add(new THREE.Group(), 0, 0, ez), 5.2, 'Sortie', 'portal');
    interactables.push({pos: V3(0, 0, ez - 1), r: 2.4, label: 'Sortir du temple (retour à Havrebrume)', action: () => travel('hub_origine', 'center', 'Retour à Havrebrume')});
    if (templeDone()) { TP.tiles = true; TP.lev = TP.target.slice(); TP.levL.forEach((L, i) => { L.el.innerHTML = `<span style="font-size:20px">${SYM[TP.lev[i]]}</span>`; }); templeOpen(true); TP.seqL.el.innerHTML = seqHtml(); }
  };
  function templeChest() {
    if (templeDone()) { toast('Le trésor du temple est déjà pris aujourd’hui. Nouvelle énigme demain !', '#ffe27a'); return; }
    if (!TP.open) { toast('La porte est fermée', '#ff9a8b'); return; }
    S.temple = today();
    const gold = 4000 + S.level * 150; giveGold(gold);
    S.inv = S.inv || {}; S.inv.potion = (S.inv.potion || 0) + 3;
    if (TP.lid) TP.lid.rotation.x = -1.1;
    sfx('chest'); sparks(V3(0, 1.5, -19.5), 0xffd84a, 30, 1.5);
    toast(`🏛️ Énigme résolue ! +${fmt(gold)} $ et 3 potions`, '#ffd84a'); log(`Trésor du Temple des Énigmes : +${fmt(gold)} $, 3 potions.`, '#ffd84a');
    if (Math.random() < 0.3) eggGive('origine', true);
    if (typeof renderHotbar === 'function') renderHotbar();
    persist();
  }
  function templeTick() {
    if (worldId !== 'temple_enigmes' || !TP.seq) return;
    let on = -1; TILE_X.forEach((x, i) => { if (Math.abs(player.pos.x - x) < 1.7 && Math.abs(player.pos.z - TILE_Z) < 1.7) on = i; });
    if (on === TP.cur) return; TP.cur = on;
    if (on < 0 || TP.tiles) return;
    if (TP.seq[TP.step] === on) {
      TP.step++; sfx('click'); sparks(V3(TILE_X[on], 0.5, TILE_Z), SYM_COL[on], 10, 0.8);
      if (TP.step >= TP.seq.length) { TP.tiles = true; sfx('magic'); toast('✨ Bravo ! Maintenant, règle les 3 leviers comme les symboles au-dessus de la porte', '#c9bfff'); templeCheck(); }
    } else {
      TP.step = TP.seq[0] === on ? 1 : 0; sfx('error'); toast('Oups, mauvaise dalle : la suite recommence !', '#ff9a8b');
    }
    if (TP.seqL) TP.seqL.el.innerHTML = seqHtml();
  }
  CMDS['/temple'] = () => {
    if (worldId === 'temple_enigmes') { toast('Tu es déjà au temple !', '#ffe27a'); return; }
    travel('temple_enigmes', 'center', 'Temple des Énigmes');
  };
  CMDS['/templeok'] = () => {
    if (!admin()) return;
    const solve = () => { TP.tiles = true; TP.step = TP.seq.length; TP.lev = TP.target.slice(); TP.levL.forEach((L, i) => { L.el.innerHTML = `<span style="font-size:20px">${SYM[TP.lev[i]]}</span>`; }); if (TP.seqL) TP.seqL.el.innerHTML = seqHtml(); templeOpen(false); log('Temple résolu (admin).', '#7ee0a1'); };
    if (worldId === 'temple_enigmes') solve(); else travel('temple_enigmes', 'center', 'Temple des Énigmes', () => setTimeout(solve, 300));
  };

  /* =========================================================
     34. LABYRINTHE DU JOUR
     ========================================================= */
  const LN = 13, LC = 3.4, LH = LN * LC / 2, LAB = {need: false, cheat: false, t0: 0, run: false, back: 'hub_origine', el: null, done: false};
  const labDone = () => S.labyrinthe === today();
  WORLDS.labyrinthe = {name: 'Labyrinthe du jour', uni: 'origine', builder: 'explo_laby', theme: 'labyrinthe', R: 36, req: 1, sub: 'Trouve le coffre au centre (un nouveau chaque jour)'};
  THEMES.labyrinthe = {ground: 0x7cc45a, sand: 0xe8d6a0, sea: 0x3aa8e6, sky: 0xc9ecff};
  function maze(day) {
    const r = rng(day * 4931 + 77), east = [], south = [], seen = [];
    for (let i = 0; i < LN; i++) { east.push(new Array(LN).fill(true)); south.push(new Array(LN).fill(true)); seen.push(new Array(LN).fill(false)); }
    const st = [[6, LN - 1]]; seen[6][LN - 1] = true;
    while (st.length) {
      const [i, j] = st[st.length - 1], nb = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < LN && b < LN && !seen[a][b]);
      if (!nb.length) { st.pop(); continue; }
      const [a, b] = nb[Math.floor(r() * nb.length)];
      if (a > i) east[i][j] = false; else if (a < i) east[a][j] = false; else if (b > j) south[i][j] = false; else south[i][b] = false;
      seen[a][b] = true; st.push([a, b]);
    }
    return {east, south};
  }
  WORLD_BUILDERS.explo_laby = () => {
    const day = today(), m = maze(day), segs = [];
    LAB.need = true; LAB.run = false; LAB.done = false;
    add(CYL(R - 1, R - 1, 0.2, 0x6fb24e, 48), 0, 0.02, 0).castShadow = false;
    add(B(LN * LC + 1, 0.06, LN * LC + 1, 0xc9b27a), 0, 0.14, 0).castShadow = false;
    for (let i = 0; i < LN; i++) {
      segs.push([-LH + i * LC, -LH, -LH + (i + 1) * LC, -LH]);
      if (i !== 6) segs.push([-LH + i * LC, LH, -LH + (i + 1) * LC, LH]);
      segs.push([-LH, -LH + i * LC, -LH, -LH + (i + 1) * LC]); segs.push([LH, -LH + i * LC, LH, -LH + (i + 1) * LC]);
    }
    for (let i = 0; i < LN; i++) for (let j = 0; j < LN; j++) {
      const x0 = -LH + i * LC, z0 = -LH + j * LC;
      if (i < LN - 1 && m.east[i][j]) segs.push([x0 + LC, z0, x0 + LC, z0 + LC]);
      if (j < LN - 1 && m.south[i][j]) segs.push([x0, z0 + LC, x0 + LC, z0 + LC]);
    }
    const geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshLambertMaterial({color: 0x2f7d32}), im = new THREE.InstancedMesh(geo, mat, segs.length), dm = new THREE.Object3D(), seen = new Set(), tint = new THREE.Color();
    segs.forEach(([x1, z1, x2, z2], k) => {
      const horiz = z1 === z2; dm.position.set((x1 + x2) / 2, 1.3, (z1 + z2) / 2); dm.rotation.set(0, 0, 0); dm.scale.set(horiz ? LC + 0.6 : 0.6, 2.6, horiz ? 0.6 : LC + 0.6); dm.updateMatrix(); im.setMatrixAt(k, dm.matrix);
      im.setColorAt(k, tint.setHSL(0.33, 0.45, 0.28 + ((k * 37) % 10) / 100));
      for (let s = 0; s <= 5; s++) { const x = x1 + (x2 - x1) * s / 5, z = z1 + (z2 - z1) * s / 5, key = Math.round(x * 10) + ',' + Math.round(z * 10); if (seen.has(key)) continue; seen.add(key); colliders.push({x, z, r: 0.34}); }
    });
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = true; im.receiveShadow = true; im.userData.noRelief = true; worldGroup.add(im);
    /* le coffre au centre */
    const ch = new THREE.Group(); ch.position.set(-0.7, 0, -0.6); worldGroup.add(ch);
    add(B(1.3, 0.8, 0.9, 0x8b5a2b), 0, 0.4, 0, ch); const lid = new THREE.Group(); lid.position.set(0, 0.8, -0.45); ch.add(lid); add(B(1.34, 0.3, 0.94, 0xffc933), 0, 0.15, 0.45, lid);
    const cg = add(glowSprite(0xffd84a, 3), 0, 1.6, 0, ch); animated.push(t => { cg.scale.setScalar(2.4 + Math.sin(t * 3) * 0.5); });
    LAB.lid = lid; if (labDone()) lid.rotation.x = -1.1;
    interactables.push({pos: V3(-0.7, 0, -0.6), r: 1.6, get label() { return labDone() ? 'Coffre du labyrinthe (déjà ouvert aujourd’hui)' : 'Ouvrir le coffre du labyrinthe (E)'; }, action: labChest});
    /* portails de sortie : au départ et à côté du coffre */
    const exitP = (x, z, s) => {
      const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.9 * s, 0.12 * s, 6, 20), lambert(0xf2e2c0)), x, 1.2 * s, z);
      const disc = add(new THREE.Mesh(new THREE.CircleGeometry(0.8 * s, 20), glowMat(0x7ee0ff, 0.7)), x, 1.2 * s, z); ring.rotation.y = disc.rotation.y = Math.atan2(-x, -z) + Math.PI;
      animated.push(t => { disc.material.opacity = 0.55 + Math.sin(t * 3) * 0.15; });
      addLabel(add(new THREE.Group(), x, 0, z), 2.6 * s, 'Sortie', 'portal');
      interactables.push({pos: V3(x, 0, z), r: 1.8, label: 'Sortir du labyrinthe (E)', action: () => { LAB.run = false; travel(WORLDS[LAB.back] ? LAB.back : 'hub_origine', 'center', 'Retour…'); }});
    };
    exitP(5, LH + 3.5, 1.3); exitP(0.9, 0.9, 0.8);
    /* arche d'entrée */
    [-1.9, 1.9].forEach(x => add(B(0.8, 3.4, 0.8, 0x2f7d32), x, 1.7, LH + 0.1)); add(B(4.6, 0.7, 0.8, 0x2f7d32), 0, 3.6, LH + 0.1);
    addLabel(add(new THREE.Group(), 0, 0, LH + 0.1), 4.6, 'Labyrinthe du jour', 'portal');
  };
  function labTimerEl() {
    if (LAB.el) return LAB.el;
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:30;background:rgba(29,35,64,.85);color:#fff;font:bold 18px system-ui,sans-serif;padding:6px 14px;border-radius:12px;pointer-events:none;display:none';
    document.body.appendChild(el); LAB.el = el; return el;
  }
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function labChest() {
    if (labDone()) { toast('Tu as déjà gagné le labyrinthe aujourd’hui. Un nouveau demain !', '#ffe27a'); return; }
    const secs = LAB.run ? (performance.now() - LAB.t0) / 1000 : 999, fast = secs < 120;
    S.labyrinthe = today(); LAB.run = false; LAB.done = true;
    const gold = 3000 + S.level * 100 + (fast ? 2000 + S.level * 50 : 0); giveGold(gold);
    if (LAB.lid) LAB.lid.rotation.x = -1.1; sfx('chest'); sparks(V3(-0.7, 1.2, -0.6), 0xffd84a, 26, 1.2);
    toast(`🌿 Labyrinthe réussi en ${mmss(secs)} ! +${fmt(gold)} $${fast ? ' (bonus rapidité !)' : ''}`, '#ffd84a');
    log(`Labyrinthe du jour : ${mmss(secs)}, +${fmt(gold)} $${fast ? ' (moins de 2 minutes)' : ''}.`, '#ffd84a');
    persist();
  }
  function labTick() {
    const el = labTimerEl();
    if (worldId !== 'labyrinthe') { el.style.display = 'none'; LAB.run = false; return; }
    if (LAB.need) {
      LAB.need = false;
      if (LAB.cheat) { LAB.cheat = false; player.pos.set(-0.7, 0, 1.4); } else { player.pos.set(0, 0, LH + 2.2); player.rot = Math.PI; }
    }
    if (player.soar && typeof soarSet === 'function') { soarSet(false); toast('Pas de vol dans le labyrinthe : trouve le chemin à pied !', '#ffe27a'); }
    const inside = Math.abs(player.pos.x) < LH && Math.abs(player.pos.z) < LH;
    if (inside && !LAB.run && !LAB.done) { LAB.run = true; LAB.t0 = performance.now(); }
    el.style.display = LAB.run || LAB.done ? 'block' : 'none';
    if (LAB.run) { const s = (performance.now() - LAB.t0) / 1000; el.textContent = `🌿 ${mmss(s)}${s < 120 ? ' · bonus si moins de 2:00' : ''}`; }
    else if (LAB.done) el.textContent = '🌿 Coffre trouvé !';
  }
  function labArch() {
    if (!W || !attrHere()) return;
    const cands = []; for (let k = 0; k < 16; k++) { const a = Math.PI / 2 + 0.9 + k * 0.28, d = Math.min(R - 6, 20 + (k % 3) * 2); cands.push([Math.cos(a) * d, Math.sin(a) * d]); cands.push([Math.cos(Math.PI - a) * d, Math.sin(Math.PI - a) * d]); }
    const c = W.depart ? DEP_SPOTS.labyrinthe : pickSpot(cands, 3); if (!c) return;
    const [x, z] = c, g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.rotation.y = Math.atan2(-x, -z); worldGroup.add(g);
    [-1.8, 1.8].forEach(px => { add(B(0.9, 3.4, 0.9, 0x2f7d32), px, 1.7, 0, g); colliders.push({x: x + Math.cos(g.rotation.y) * px, z: z - Math.sin(g.rotation.y) * px, r: 0.7}); });
    add(B(4.5, 0.9, 0.9, 0x2f7d32), 0, 3.6, 0, g);
    for (let i = 0; i < 6; i++) add(SPH(0.16, [0xff6b8a, 0xffe27a, 0xffffff][i % 3]), -1.9 + i * 0.75, 4.1, 0.3, g);
    addLabel(g, 4.9, 'Labyrinthe du jour', 'portal');
    interactables.push({pos: V3(x, 0, z), r: 2.4, label: 'Entrer dans le Labyrinthe du jour (E)', action: () => goLab(false)});
  }
  function goLab(cheat) {
    if (worldId === 'labyrinthe') { if (cheat) { player.pos.set(-0.7, 0, 1.4); log('Te voilà à côté du coffre (admin).', '#7ee0a1'); } else toast('Tu es déjà dans le labyrinthe !', '#ffe27a'); return; }
    LAB.back = W && (W.hub || W.depart) ? worldId : 'hub_origine'; LAB.cheat = !!cheat;
    travel('labyrinthe', 'center', 'Labyrinthe du jour');
  }
  CMDS['/labyrinthe'] = () => goLab(false);
  CMDS['/labyok'] = () => { if (admin()) goLab(true); };

  /* =========================================================
     13. FLÈCHE DE QUÊTE
     ========================================================= */
  const AR = {mesh: null, t: 0};
  function arrowMesh() {
    if (AR.mesh) return AR.mesh;
    const g = new THREE.Group(), geo = new THREE.ConeGeometry(0.35, 1, 4); geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color: 0xffd84a, transparent: true, opacity: 0.9, depthTest: false}));
    m.renderOrder = 10; g.add(m); g.visible = false; scene.add(g); AR.mesh = g; return g;
  }
  function bountyKind() {
    for (const o of [S.prime, S.primes, S.bounty, S.bounties]) {
      if (!o || typeof o !== 'object') continue;
      const c = o.active || o.cur || o.current || o, k = c && (c.kind || c.target || c.monster);
      if (typeof k === 'string' && ENEMIES[k] && !c.done) return k;
    }
    return null;
  }
  function arrowTarget() {
    const g = window.guide226 && window.guide226(); if (g || g === false) return g ? {x: g.x, z: g.z} : null; /* « Me guider » passe avant les quêtes */
    const A = S.tmap && S.tmap.active;
    if (A && A.w === worldId) return {x: A.x, z: A.z};
    const kinds = new Set();
    Object.entries(QUESTS).forEach(([qid, q]) => { if (q.target && !(S.done && S.done[qid]) && ((S.quests && S.quests[qid]) || 0) < q.count) kinds.add(q.target); });
    const near = set => { let best = null, bd = 1e9; for (const e of enemies) { if (e.dead || !set.has(e.kind)) continue; const d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z); if (d < bd) { bd = d; best = e; } } return best; };
    let e = kinds.size ? near(kinds) : null; if (e) return {x: e.pos.x, z: e.pos.z};
    const bk = bountyKind(); if (bk) { e = near(new Set([bk])); if (e) return {x: e.pos.x, z: e.pos.z}; }
    return null;
  }
  function arrowTick(dt) {
    const g = arrowMesh(); AR.t += dt;
    if (S.fleche === false || !W || W.interior || (typeof voyage !== 'undefined' && voyage)) { g.visible = false; return; }
    const tg = arrowTarget();
    if (!tg) { g.visible = false; return; }
    const dx = tg.x - player.pos.x, dz = tg.z - player.pos.z;
    if (Math.hypot(dx, dz) < 2.5) { g.visible = false; return; }
    g.visible = true;
    g.position.set(playerGroup.position.x, playerGroup.position.y + (player.riding ? 4.8 : 3.3) + Math.sin(AR.t * 3) * 0.12, playerGroup.position.z);
    g.rotation.y = Math.atan2(dx, dz);
  }
  CMDS['/fleche'] = () => { S.fleche = S.fleche === false; persist(); toast(S.fleche ? '🧭 Flèche de quête activée' : '🧭 Flèche de quête cachée', '#c9bfff'); };

  /* =========================================================
     HOOKS
     ========================================================= */
  HOOK.world.push(id => {
    if (!S) return;
    if (okWorld(id)) { visites()[id] = true; }
    if (WORLDS[id] && !WORLDS[id].interior) { placeStone(); labArch(); }
    WK.it = null; WK.chest = null; WK.bed = null;
  });
  HOOK.travel.push(() => { if (AR.mesh) AR.mesh.visible = false; });
  HOOK.tick.push(dt => {
    if (!S || !W) return;
    if (okWorld(worldId) && !(S.visites && S.visites[worldId])) { visites()[worldId] = true; }
    wreckTick(); templeTick(); labTick(); arrowTick(dt || 0.016);
  });

  /* =========================================================
     AIDE, ACTIVITÉS, COMMANDES, TUTO
     ========================================================= */
  HELP_EXTRA.push(
    '<div class="item"><b>🔮 Pierres de téléportation</b><small>Une pierre aux runes bleues brille sur chaque île principale, sur l’Île de départ, sur ta Base et dans chaque monde à monstres. Touche E (ou /teleport) : choisis un lieu déjà visité et voyage en un instant pour 100 $ (gratuit vers ta Base).</small></div>',
    '<div class="item"><b>🏴‍☠️ Épaves sous-marines</b><small>Dans chaque monde avec la mer, un vieux bateau a coulé au fond. Plonge (Option/Alt ou ▼), trouve l’épave et ouvre son coffre (E) : beaucoup d’argent, un poisson rare, parfois un œuf. Un coffre par monde et par jour.</small></div>',
    '<div class="item"><b>🏛️ Temple des Énigmes</b><small>Va au temple (bateau ou /temple). Lis les runes sur le mur et marche sur les grandes dalles ☀️🌙⭐🔥 dans le bon ordre. Ensuite, règle les 3 leviers comme les symboles au-dessus de la porte dorée. Le coffre t’attend derrière ! Une nouvelle énigme chaque jour.</small></div>',
    '<div class="item"><b>🧭 Flèche de quête</b><small>Une flèche dorée au-dessus de ta tête montre ton objectif : le X de ta carte au trésor, ou le monstre le plus proche de tes quêtes. /fleche pour la cacher ou la remontrer.</small></div>',
    '<div class="item"><b>🌿 Labyrinthe du jour</b><small>Passe sous l’arche de haies sur l’Île de départ (ou /labyrinthe). Trouve le coffre au centre : un nouveau labyrinthe chaque jour ! Bonus si tu y arrives en moins de 2 minutes.</small></div>'
  );
  AIDE_EXTRA.push(
    '🔮 Téléportation (/teleport) : voyage vers un lieu déjà visité, 100 $ (gratuit vers la Base)',
    '🏴‍☠️ Épaves : plonge au fond de la mer et ouvre le coffre de l’épave, une fois par jour et par monde',
    '🏛️ Temple des Énigmes (/temple) : dalles dans l’ordre des runes, puis les 3 leviers, puis le coffre',
    '🧭 Flèche de quête (/fleche) : montre ou cache la flèche vers ton objectif',
    '🌿 Labyrinthe du jour (/labyrinthe) : trouve le coffre au centre, bonus en moins de 2 minutes'
  );
  ACTIVITIES.push(['🔮 Téléportation', '/teleport'], ['🏛️ Temple des Énigmes', '/temple'], ['🌿 Labyrinthe du jour', '/labyrinthe']);
  CMD_EXTRA.push(
    ['Pierres de téléportation', '/teleport', false], ['Temple des Énigmes', '/temple', false], ['Labyrinthe du jour', '/labyrinthe', false], ['Flèche de quête (montrer / cacher)', '/fleche', false],
    ['Résoudre l’énigme du temple (test)', '/templeok', true], ['Aller à côté du coffre du labyrinthe (test)', '/labyok', true]
  );
  TUTO_EXTRA.push({t: '🔮 Explorer plus vite', d: 'Touche une pierre de téléportation (runes bleues) pour revenir en un instant dans un lieu déjà visité. Suis la flèche dorée au-dessus de ta tête pour trouver tes objectifs !'});
})();
