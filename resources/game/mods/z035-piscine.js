/* ===== Brouillon 035 : Piscine — sur la Base, une piscine ronde avec un plongeoir : on nage et on plonge (/piscine) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b035');
  const PRICE = 25000, PRAD = 3.6, WALL = 1.15, FLOOR = 0.45, WATER = 1.0, BOARD = 2.7, DAILY = 5;
  function D() {
    if (!S.b035 || typeof S.b035 !== 'object' || Array.isArray(S.b035)) S.b035 = {};
    const d = S.b035; d.dives = +d.dives || 0; d.best = +d.best || 0; d.day = +d.day || 0; d.today = +d.today || 0;
    return d;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const visiting = () => typeof MP !== 'undefined' && !!MP.visit;
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const today = () => { const n = now(); let off = 0; try { off = parisOff(n); } catch (e) { void e; } return Math.floor((n + off) / 864e5); };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const rebuild = () => { if (!W || !W.baseIsle) return; const pos = player.pos.clone(), rot = player.rot; buildWorld(worldId); player.pos.copy(pos); player.rot = rot; };
  const diveGold = () => 60 + S.level * 6;
  const clearAt = (x, z, rad) => Math.hypot(x, z) < edgeAt(x, z) - rad - 3 && !(Math.abs(x) < 7 && z > R - 16)
    && !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + rad)
    && !interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < rad + 1.2)
    && !portals.some(p => p.pos && Math.hypot(p.pos.x - x, p.pos.z - z) < rad + 2.5);
  function spotNear(seed, cands, rad) {
    for (const [x, z] of cands) if (clearAt(x, z, rad)) return {x, z};
    const h = strHash(seed);
    for (let k = 0; k < 200; k++) { const a = (h % 628) / 100 + k * 0.77, d = 10 + (k * 1.7) % 26, x = Math.cos(a) * d, z = -11 + Math.sin(a) * d; if (clearAt(x, z, rad)) return {x, z}; }
    return null;
  }

  /* ---------- la piscine ---------- */
  let POOL = null;
  const inPool = () => POOL && Math.hypot(player.pos.x - POOL.x, player.pos.z - POOL.z) < PRAD - 0.45;
  const onBoard = () => POOL && Math.hypot(player.pos.x - POOL.mx, player.pos.z - POOL.mz) < 1.9 && (player.jy || 0) > POOL.y0 + BOARD - 0.4;
  function buildPool() {
    POOL = null;
    if (!D().bought || visiting()) return;
    const p = spotNear('b035', [[0, -21], [-10, -18], [10, -18], [-13, -5], [13, -3]], PRAD + 2.2); if (!p) return;
    const y0 = hAt(p.x, p.z), g = new THREE.Group(); g.position.set(p.x, y0, p.z); worldGroup.add(g);
    /* o = direction vers l'extérieur de l'île : le plongeoir est de ce côté, l'échelle d'entrée de l'autre */
    const out = Math.atan2(p.z, p.x), ox = Math.cos(out), oz = Math.sin(out);
    const add = (m, x, y, z, par) => { m.position.set(x, y, z); (par || g).add(m); return m; };
    add(CYL(PRAD + 0.25, PRAD + 0.35, WALL, 0xf2f2f2, 28), 0, WALL / 2, 0);
    add(CYL(PRAD + 0.45, PRAD + 0.45, 0.12, 0x9fb8c8, 28), 0, WALL + 0.02, 0);
    const water = add(CYL(PRAD, PRAD, 0.06, 0x4fc3ef, 28, {transparent: true, opacity: 0.6}), 0, WATER, 0); water.castShadow = false;
    const shine = add(new THREE.Mesh(new THREE.CylinderGeometry(PRAD * 0.6, PRAD * 0.6, 0.02, 20), new THREE.MeshBasicMaterial({color: 0xdff4ff, transparent: true, opacity: 0.25})), 0.6, WATER + 0.04, -0.4);
    const bot = add(CYL(PRAD, PRAD, 0.04, 0x2f8fd0, 28), 0, FLOOR - 0.05, 0); bot.castShadow = false;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.12, 6, 14), M(0xff5a5a)); ring.rotation.x = Math.PI / 2; add(ring, -1.2, WATER + 0.05, 1.0);
    /* l'échelle d'entrée (côté centre de l'île) */
    const lx = -ox * (PRAD + 0.5), lz = -oz * (PRAD + 0.5);
    [-0.3, 0.3].forEach(s => add(CYL(0.04, 0.04, WALL + 0.8, 0xc9cfda, 6), lx - oz * s, (WALL + 0.8) / 2, lz + ox * s));
    /* le plongeoir : dans son repère, +z va vers le centre de la piscine */
    const G = {x: ox * (PRAD + 0.4), z: oz * (PRAD + 0.4)}, board = new THREE.Group(); board.position.set(G.x, 0, G.z); board.rotation.y = Math.atan2(-ox, -oz); g.add(board);
    add(B(0.9, BOARD, 0.9, 0x9a9aa6), 0, BOARD / 2, -0.8, board);
    add(B(0.7, 0.12, 3.0, 0x3f8ad0), 0, BOARD + 0.06, 0.3, board);
    [-0.3, 0.3].forEach(s => add(B(0.06, BOARD, 0.06, 0xc9cfda), s, BOARD / 2, -1.3, board));
    for (let i = 0; i < 6; i++) add(B(0.6, 0.06, 0.06, 0xc9cfda), 0, 0.4 + i * 0.4, -1.3, board);
    const at = z => ({x: p.x + G.x - ox * z, z: p.z + G.z - oz * z});
    /* collisions : le bord (on peut sauter dessus), le fond de l'eau, la planche */
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; colliders.push({x: p.x + Math.cos(a) * (PRAD + 0.2), z: p.z + Math.sin(a) * (PRAD + 0.2), r: 0.55, top: y0 + WALL}); }
    colliders.push({x: p.x, z: p.z, r: PRAD - 0.6, top: y0 + FLOOR});
    [-0.9, -0.2, 0.5, 1.2, 1.8].forEach(z => { const c = at(z); colliders.push({x: c.x, z: c.z, r: 0.42, top: y0 + BOARD + 0.12}); });
    addLabel(g, BOARD + 1.6, 'Piscine', 'portal');
    const mid = at(0.6), back = at(-2.0), top0 = at(-0.6);
    POOL = {x: p.x, z: p.z, y0, mx: mid.x, mz: mid.z, ox, oz, back, ripples: []};
    for (let i = 0; i < 4; i++) { const rp = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.03, 4, 18), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0})); rp.rotation.x = Math.PI / 2; worldGroup.add(rp); POOL.ripples.push({m: rp, t: 9}); }
    animated.push(t => { ring.position.y = WATER + 0.05 + Math.sin(t * 1.6) * 0.04; ring.rotation.z = t * 0.2; shine.material.opacity = 0.18 + Math.sin(t * 1.3) * 0.08;
      if (POOL) POOL.ripples.forEach(r => { r.t += 1 / 60; const k = Math.min(1, r.t / 1.2); r.m.scale.setScalar(0.4 + k * 3); r.m.material.opacity = Math.max(0, 0.6 * (1 - k)); }); });
    /* entrer / sortir par l'échelle */
    interactables.push({pos: new THREE.Vector3(p.x + lx * 1.12, 0, p.z + lz * 1.12), r: 1.6,
      get label() { return inPool() ? 'Sortir de la piscine (E)' : 'Entrer dans la piscine (E)'; },
      action: () => {
        if (player.riding) { try { setRiding(false); } catch (e) { void e; } }
        if (inPool()) { player.pos.set(p.x + lx * 1.35, 0, p.z + lz * 1.35); player.jy = hAt(player.pos.x, player.pos.z); player.vy = 0; }
        else { player.pos.set(p.x - ox * 1.6, 0, p.z - oz * 1.6); player.jy = y0 + FLOOR; player.vy = 0; splash(0.6); }
      }});
    /* monter sur le plongeoir (par derrière ou depuis l'eau), puis plonger */
    const boardIt = {get label() { return onBoard() ? 'Plonger ! (E)' : 'Monter sur le plongeoir (E)'; },
      action: () => {
        if (onBoard()) { dive(); return; }
        if (player.riding) { try { setRiding(false); } catch (e) { void e; } }
        player.pos.set(top0.x, 0, top0.z); player.jy = y0 + BOARD + 0.12; player.vy = 0; player.rot = Math.atan2(-ox, -oz);
        toast('🏊 Appuie sur E pour plonger, ou saute du bout de la planche !', '#9fdcff');
      }};
    interactables.push(Object.defineProperties({pos: new THREE.Vector3(back.x, 0, back.z), r: 1.6}, Object.getOwnPropertyDescriptors(boardIt)));
    interactables.push(Object.defineProperties({pos: new THREE.Vector3(mid.x, 0, mid.z), r: 1.7}, Object.getOwnPropertyDescriptors(boardIt)));
  }
  function splash(big) {
    if (!POOL) return;
    sfx(big > 1 ? 'bigSplash' : 'splash', 0.1);
    const x = player.pos.x, z = player.pos.z, y = POOL.y0 + WATER + 0.2;
    sparks(new THREE.Vector3(x, y, z), 0xdff4ff, Math.round(10 * big + 6), 0.8);
    const r = POOL.ripples.find(q => q.t > 1.2) || POOL.ripples[0]; r.t = 0; r.m.position.set(x, POOL.y0 + WATER + 0.05, z);
  }
  /* plongeon : un saut en avant avec une rotation, compté à l'arrivée dans l'eau */
  let DIVE = null, lastJy = 0, swimSet = false;
  function dive() {
    if (!POOL) return;
    player.rot = Math.atan2(-POOL.ox, -POOL.oz); player.vy = 6; player.kbv = new THREE.Vector3(-POOL.ox * 4.5, 0, -POOL.oz * 4.5);
    DIVE = {t: 0, a: 0}; sfx('swish');
  }
  HOOK.tick.push(dt => {
    if (!POOL || !W || !W.baseIsle) { if (swimSet) { swimSet = false; player.swim = false; } DIVE = null; return; }
    const isIn = inPool(), jy = player.jy || 0, wet = isIn && jy < POOL.y0 + WATER - 0.2;
    const wy = POOL.y0 + WATER;
    if (isIn && lastJy > wy && jy <= wy && (player.vy || 0) < -3) splash((player.vy || 0) < -9 ? 2 : 1);
    /* l'eau freine la chute : pas de dégâts en sautant dans la piscine */
    if (isIn && (player.vy || 0) < -12) player.vy = -12;
    if (isIn && DIVE && jy <= POOL.y0 + FLOOR + 0.05) {
      const d = D(); d.dives++; if (d.day !== today()) { d.day = today(); d.today = 0; }
      let msg = `🌊 Splash ! Plongeon n°${d.dives}`;
      if (d.today < DAILY) { d.today++; const g = diveGold(); S.gold += g; msg += ` (+${fmt(g)} $)`; refreshHud(true); }
      toast(msg, '#9fdcff'); save(); DIVE = null; P.g.rotation.x = 0; P.g.position.set(0, 0, 0); try { achCheck(); } catch (e) { void e; }
    }
    /* dans l'eau : on nage (la nage du jeu), plus lentement */
    if (wet && !player.riding && !player.soar) { player.swim = true; swimSet = true; }
    else if (swimSet) { swimSet = false; player.swim = false; }
    lastJy = jy;
  });
  /* le jeu joue « sortir de l'eau » quand il ne voit pas la mer : on coupe ce bruit dans la piscine */
  {
    const prevSfx = sfx;
    sfx = function (name) { if (swimSet && (name === 'waterOut' || name === 'wade')) return; return prevSfx.apply(this, arguments); };
  }
  HOOK.speed.push(() => (swimSet ? 0.6 : 1));
  HOOK.world.push(() => {
    DIVE = null; lastJy = 0; if (swimSet) { swimSet = false; player.swim = false; }
    try { if (S && W && W.baseIsle) buildPool(); else POOL = null; } catch (e) { console.warn('b035', e); }
    /* l'animation du plongeon (après celle du joueur) */
    animated.push(() => {
      if (!DIVE) return;
      DIVE.t += 1 / 60; DIVE.a = Math.min(Math.PI * 2, DIVE.t * 7);
      const c = 0.9, a = DIVE.a; P.g.rotation.x = a; P.g.position.y = c - c * Math.cos(a); P.g.position.z = -c * Math.sin(a);
      if (DIVE.t > 3) { DIVE = null; P.g.rotation.x = 0; P.g.position.set(0, 0, 0); }
    });
  });

  /* ---------- menu et commandes ---------- */
  (window.APERCU = window.APERCU || {}).b035 = {D, build: buildPool, prix: PRICE};
  PANELS.b035 = {
    title: () => '🏊 Piscine',
    html: () => {
      const d = D();
      let h = item('Ta piscine sur la Base', 'Une grande piscine ronde avec un plongeoir. Entre par l’échelle (E) ou saute par-dessus le bord, et nage ! Monte sur le plongeoir et appuie sur E pour faire un plongeon avec une pirouette.');
      if (!d.bought) return h + `<div class="item"><b>Construire la piscine</b><small>Elle apparaît sur la Base, près de ta maison.</small><button class="btn green" data-act="b035_buy">Construire (${fmt(PRICE)} $)</button></div>`;
      h += item('Tes plongeons', `${d.dives} plongeon${d.dives > 1 ? 's' : ''} · les ${DAILY} premiers de chaque jour rapportent ${fmt(diveGold())} $ (aujourd’hui : ${d.day === today() ? d.today : 0} / ${DAILY}).`);
      if (W && W.baseIsle && POOL) h += '<button class="btn" data-act="b035_go">🪜 Aller au plongeoir</button>';
      return h;
    }
  };
  ACTS.b035_buy = () => {
    const d = D(); if (d.bought || visiting()) return;
    if (S.gold < PRICE) { toast(`Il te faut ${fmt(PRICE)} $ (tu as ${fmt(Math.floor(S.gold))} $)`, '#ff9a8b'); sfx('error'); return; }
    S.gold = Math.round((S.gold - PRICE) * 100) / 100; d.bought = 1; sfx('coin'); refreshHud(true); save();
    toast('🏊 Ta piscine est prête sur la Base ! Mets ton maillot.', '#7ee0a1'); rebuild(); renderPanel();
  };
  ACTS.b035_go = () => { if (!POOL) return; closePanel(); player.pos.set(POOL.back.x + POOL.ox * 0.6, 0, POOL.back.z + POOL.oz * 0.6); player.jy = hAt(player.pos.x, player.pos.z); player.vy = 0; };
  CMDS['/piscine'] = () => openPanel('b035');
  CMDS['/piscineok'] = () => { if (!adminOk()) return; const d = D(); d.bought = 1; d.today = 0; save(); log('Piscine construite, plongeons du jour remis à zéro.', '#7ee0a1'); rebuild(); };
  ACT_INFO['/piscine'] = ['jeux', '🏊 Piscine', 'Construis une piscine avec un plongeoir sur la Base : nage, et fais des plongeons avec pirouette (les premiers de chaque jour rapportent de l’argent).'];
  ACTIVITIES.push(['🏊 Piscine', '/piscine']);
  HELP_EXTRA.push('<div class="item"><b>🏊 Piscine (/piscine)</b><small>Achète une piscine pour ta Base. Entre par l’échelle (E) pour nager. Monte sur le plongeoir (E), puis appuie encore sur E pour plonger avec une pirouette : splash ! Les 5 premiers plongeons du jour rapportent de l’argent.</small></div>');
  AIDE_EXTRA.push('🏊 Piscine (/piscine) : une piscine avec plongeoir sur la Base, pour nager et plonger');
  CMD_EXTRA.push(['Piscine', '/piscine', false], ['Piscine : construire et remettre les plongeons', '/piscineok', true]);
  ACH.push({id: 'b035_plongeon', name: 'Champion de plongeon', what: 'plongeons dans ta piscine', t: [5, 50, 250], title: 'Roi du Plongeon', get: () => (S && S.b035 ? +S.b035.dives || 0 : 0)});
})();
