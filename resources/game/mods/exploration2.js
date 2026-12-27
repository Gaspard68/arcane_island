/* Module Exploration 2 : Île mystère du jour, Ville engloutie, Dirigeable, Journal d'explorateur, Météo extrême, Montagne géante */
(() => {
  'use strict';

  /* ---------- outils ---------- */
  const today = () => Math.floor(srvNow() / 864e5);
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const add = (m, x, y, z, parent) => { m.position.set(x, y, z); (parent || worldGroup).add(m); return m; };
  const basic = color => new THREE.MeshBasicMaterial({color});
  const giveGold = n => { S.gold = (S.gold || 0) + n; refreshHud(true); };
  const lvl = () => Math.max(1, Math.min(400, (S && S.level) || 1));
  const edge = (x, z) => { try { if (typeof edgeAt === 'function') return edgeAt(x, z); } catch (e) { void e; } return R; };
  const clearAt = (x, z, rad) => !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + rad)
    && !interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < 2.5)
    && !portals.some(p => p.pos && Math.hypot(p.pos.x - x, p.pos.z - z) < 3.5);
  const fmtT = ms => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + '.' + Math.floor((ms % 1000) / 100); };

  SAVE_MAPS.push('explo2');
  const X = () => {
    if (!S.explo2 || typeof S.explo2 !== 'object') S.explo2 = {};
    const o = S.explo2;
    if (!o.j || typeof o.j !== 'object') o.j = {};
    if (!o.mont || typeof o.mont !== 'object') o.mont = {};
    return o;
  };
  const bottomHud = (id, html) => {
    let el = document.getElementById(id);
    if (!html) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = id; el.style.cssText = 'position:fixed;left:50%;top:calc(128px + env(safe-area-inset-top));transform:translateX(-50%);z-index:24;background:rgba(29,35,64,.85);color:#fff;font:bold 15px system-ui,sans-serif;padding:6px 14px;border-radius:14px;pointer-events:none;white-space:nowrap'; document.body.appendChild(el); }
    if (el.innerHTML !== html) el.innerHTML = html;
  };

  /* un monstre au niveau voulu (comme la Tour des épreuves) */
  const MOBS = {list: [], wait: []};
  function mob(kind, lv, x, z) {
    if (!ENEMIES[kind]) return null;
    const e = spawnMonster(kind); if (!e) return null;
    e.pos.set(x, 0, z); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    e.spawned = true; e.explo2 = worldId;
    const L = lv - 1; e.level = lv;
    e.maxHp = Math.round(e.def.hp * (1 + L * 0.35)); e.hp = e.maxHp;
    e.dmg = Math.round(e.def.dmg * (1 + L * 0.25));
    updateEnemyLabel(e); MOBS.list.push(e); return e;
  }
  function mobPool(uni) {
    return [...new Set(Object.values(WORLDS).filter(w => w.uni === uni && w.enemies && !w.boss && !w.arena).flatMap(w => w.enemies))].filter(k => ENEMIES[k] && !ENEMIES[k].miniboss);
  }
  function mobSpawnAt(pool, rnd, avoid) {
    if (!pool.length) return;
    const p = freeSpot(rnd, 9, R - 4, avoid), k = pool[Math.floor(rnd() * pool.length)];
    mob(k, lvl() + 1 + Math.floor(rnd() * 3), p.x, p.z);
  }
  HOOK.kill.push(e => { if (e && e.explo2 && e.explo2 === worldId && MOBS.pool) MOBS.wait.push({t: 25, w: worldId}); });
  HOOK.travel.push(() => { MOBS.list = []; MOBS.wait = []; MOBS.pool = null; });
  function mobTick(dt) {
    if (!MOBS.wait.length) return;
    MOBS.wait.forEach(q => { q.t -= dt; });
    const ready = MOBS.wait.filter(q => q.t <= 0); MOBS.wait = MOBS.wait.filter(q => q.t > 0);
    ready.forEach(q => { if (q.w === worldId && MOBS.pool) mobSpawnAt(MOBS.pool, Math.random, [{x: 0, z: 0, r: 8}, {x: player.pos.x, z: player.pos.z, r: 10}]); });
  }

  /* un coffre simple (2 boîtes et une lueur) */
  function chestAt(x, z, y, opened, parent) {
    const g = new THREE.Group(); g.position.set(x, y || 0, z); (parent || worldGroup).add(g);
    add(B(1.6, 1, 1.1, 0x8b5a2b), 0, 0.5, 0, g);
    const lid = new THREE.Group(); lid.position.set(0, 1, -0.55); g.add(lid);
    add(B(1.64, 0.35, 1.14, 0xffc933), 0, 0.17, 0.55, lid);
    const gl = add(glowSprite(0xffd84a, 3), 0, 1.6, 0, g);
    animated.push(t => { gl.visible = !g.userData.open; gl.scale.setScalar(2.6 + Math.sin(t * 3) * 0.5); });
    g.userData.lid = lid; if (opened) { lid.rotation.x = -1.1; g.userData.open = true; }
    colliders.push({x, z, r: 0.9, top: (y || 0) + 1.1});
    return g;
  }
  const openChest = g => { if (g) { g.userData.open = true; g.userData.lid.rotation.x = -1.1; } };
  function backDoor(x, z, label, dest) {
    add(B(0.25, 2.2, 0.25, 0x6b4a2e), x, 1.1, z); const s = add(B(1.6, 0.7, 0.12, 0xd8b98a), x, 2.1, z);
    addLabel(s, 0.8, label, 'portal');
    interactables.push({pos: V3(x, 0, z), r: 2.2, label: label + ' (E)', action: () => travel(dest, 'dock', label)});
  }

  /* =========================================================
     9. ÎLE MYSTÈRE DU JOUR
     ========================================================= */
  const BIOMES = [
    {n: 'Prairie enchantée', ground: 0x7cc45a, sand: 0xeedc9a, sea: 0x3aa8e6, sky: 0xbfe6ff, p: 'arbre', c: [0x3f9a45, 0x7ee081]},
    {n: 'Désert rose', ground: 0xe8b4a0, sand: 0xf2d2b8, sea: 0x4ab8d8, sky: 0xffd9c9, p: 'cactus', c: [0x5a9a4a, 0x8ac46a]},
    {n: 'Forêt de champignons', ground: 0x6a8f5a, sand: 0xd8c89a, sea: 0x3a8fc8, sky: 0xd9c9ff, p: 'champi', c: [0xff6b8a, 0xb48cff, 0xffe27a]},
    {n: 'Glacier bleu', ground: 0xe6f4ff, sand: 0xcfe6f5, sea: 0x5fb7e8, sky: 0xdff2ff, p: 'cristal', c: [0x8fd8ff, 0xc9bfff]},
    {n: 'Île des volcans', ground: 0x5a4a44, sand: 0x8a7064, sea: 0x2f6f9a, sky: 0xe8b090, p: 'rocher', c: [0x3a3030, 0xff8a3d]},
    {n: 'Jungle violette', ground: 0x6a4a9a, sand: 0xd9c0e8, sea: 0x3a7fd8, sky: 0xe0c9ff, p: 'palmier', c: [0xb48cff, 0x7ee0a1]},
    {n: 'Île en bonbons', ground: 0xffb8d8, sand: 0xfff0c0, sea: 0x7fd6ff, sky: 0xffe0f0, p: 'sucette', c: [0xff6b8a, 0xffc933, 0x7ee0a1, 0x5fb7d9]},
    {n: 'Savane dorée', ground: 0xd9c060, sand: 0xf0e0a0, sea: 0x3aa0d0, sky: 0xffe9b0, p: 'arbre', c: [0x8a9a3a, 0xc9b040]}
  ];
  const myRng = () => rng(strHash('ilemystere:' + today()) % 2147483000 + 17);
  function mystDay() {
    const r = myRng(), b = BIOMES[Math.floor(r() * BIOMES.length)], tint = (r() - 0.5) * 0.08;
    const unis = Object.keys(UNIVERSES).filter(u => mobPool(u).length >= 2);
    const uni = unis.length ? unis[Math.floor(r() * unis.length)] : 'origine';
    const tc = c => { const k = new THREE.Color(c); k.offsetHSL(tint, 0, 0); return k.getHex(); };
    return {b, uni, r, theme: {ground: tc(b.ground), sand: tc(b.sand), sea: b.sea, sky: tc(b.sky)}};
  }
  WORLDS.ile_mystere = {name: 'Île mystère du jour', uni: 'origine', builder: 'explo2_myst', theme: 'ile_mystere', R: 36, req: 1, sub: 'Une nouvelle île chaque jour'};
  THEMES.ile_mystere = Object.assign({}, BIOMES[0]);
  function mystPrep() {
    try { const d = mystDay(); THEMES.ile_mystere = Object.assign({}, d.theme); WORLDS.ile_mystere.sub = d.b.n + ' · monstres : ' + (UNIVERSES[d.uni] ? UNIVERSES[d.uni].name : d.uni); } catch (e) { void e; }
  }
  mystPrep();
  HOOK.travel.push(id => { if (id === 'ile_mystere') mystPrep(); });
  const MY = {chest: null};
  WORLD_BUILDERS.explo2_myst = () => {
    const d = mystDay(), r = d.r, b = d.b, avoid = [{x: 0, z: 0, r: 7}, {x: 0, z: R - 4, r: 8}];
    const mats = b.c.map(c => new THREE.MeshLambertMaterial({color: c}));
    const trunk = new THREE.MeshLambertMaterial({color: 0x7a5232});
    const prop = (x, z, s) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r() * 6; g.scale.setScalar(s); worldGroup.add(g);
      const m = mats[Math.floor(r() * mats.length)];
      if (b.p === 'arbre') { add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 2, 6), trunk), 0, 1, 0, g); add(new THREE.Mesh(new THREE.ConeGeometry(1.4, 3, 7), m), 0, 3.2, 0, g); }
      else if (b.p === 'cactus') { add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 3, 7), m), 0, 1.5, 0, g); add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1.2, 6), m), 0.6, 1.8, 0, g).rotation.z = -0.6; }
      else if (b.p === 'champi') { add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 2, 6), new THREE.MeshLambertMaterial({color: 0xf2ead2})), 0, 1, 0, g); add(new THREE.Mesh(new THREE.SphereGeometry(1.3, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), m), 0, 2, 0, g); }
      else if (b.p === 'cristal') { add(new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), m), 0, 1.4, 0, g).scale.set(0.6, 1.6, 0.6); }
      else if (b.p === 'rocher') { add(new THREE.Mesh(new THREE.DodecahedronGeometry(1.2, 0), m), 0, 0.8, 0, g); }
      else if (b.p === 'palmier') { const t = add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 3.4, 6), trunk), 0, 1.7, 0, g); if (window.nxArbres) window.nxArbres.palmier(g, t, m.color.getHex()); else add(new THREE.Mesh(new THREE.ConeGeometry(1.8, 0.8, 6), m), 0, 3.6, 0, g); }
      else { add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 5), new THREE.MeshLambertMaterial({color: 0xffffff})), 0, 1.1, 0, g); add(new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.25, 10), m), 0, 2.4, 0, g).rotation.x = Math.PI / 2; }
      colliders.push({x, z, r: 0.7 * s});
    };
    for (let i = 0; i < 24; i++) { const p = freeSpot(r, 6, R - 3, avoid); prop(p.x, p.z, 0.8 + r() * 0.7); }
    /* petit phare (lieu remarquable) */
    { const a = r() * 6.28, x = Math.cos(a) * (R - 8), z = Math.sin(a) * (R - 8) * 0.6 - 4;
      add(CYL(0.9, 1.2, 6, 0xf2ead2, 8), x, 3, z); add(CYL(1.0, 1.0, 1, 0xd9475b, 8), x, 6.5, z);
      const gl = add(glowSprite(0xffe27a, 4), x, 7.4, z); animated.push(t => { gl.material.opacity = 0.5 + Math.sin(t * 3) * 0.4; });
      colliders.push({x, z, r: 1.3}); jSpecial('ile_mystere:phare', x + 2, z + 2, 0); }
    /* le trésor caché */
    const cp = freeSpot(r, R * 0.55, R - 5, avoid), done = X().myst === today();
    MY.chest = chestAt(cp.x, cp.z, 0, done); MY.pos = cp;
    interactables.push({pos: V3(cp.x, 0, cp.z), r: 2.3, get label() { return X().myst === today() ? 'Coffre de l’île (déjà ouvert aujourd’hui)' : 'Ouvrir le trésor de l’île mystère (E)'; }, action: mystChest});
    /* les monstres d'un univers au hasard, à ton niveau */
    MOBS.pool = mobPool(d.uni);
    for (let i = 0; i < 8; i++) mobSpawnAt(MOBS.pool, r, avoid);
    addLabel(add(new THREE.Group(), 0, 0, -3), 3.2, '🏝️ ' + esc(b.n), 'portal');
    backDoor(4, R - 7, 'Retour à Havrebrume', 'hub_origine');
    makeDock('boat');
  };
  function mystChest() {
    const o = X(); if (o.myst === today()) { toast('Déjà ouvert ! Une nouvelle île mystère t’attend demain.', '#ffe27a'); return; }
    const d = mystDay(), gold = 2000 + lvl() * 150, xp = 50 + lvl() * 30;
    o.myst = today(); o.mystN = (o.mystN || 0) + 1; giveGold(gold); gainXp(xp); openChest(MY.chest); sfx('chest');
    toast(`🏝️ Trésor de l’île mystère : +${fmt(gold)} $ et +${fmt(xp)} XP !`, '#ffd84a');
    if (d.r() < 0.35) eggGive(d.uni, 0);
    persist(); achCheck();
  }
  const goMyst = after => travel('ile_mystere', 'dock', 'Île mystère du jour', after);
  CMDS['/ilemystere'] = () => { if (worldId === 'ile_mystere') { log('Tu es sur l’île mystère du jour : ' + WORLDS.ile_mystere.sub + '. Cherche le coffre !', '#7ee0a1'); return; } goMyst(); };
  CMDS['/mystereok'] = () => { if (!admin()) return; const tp = () => { if (MY.pos) player.pos.set(MY.pos.x + 2, 0, MY.pos.z); }; if (worldId === 'ile_mystere') tp(); else goMyst(() => setTimeout(tp, 50)); };

  /* =========================================================
     10. VILLE ENGLOUTIE
     ========================================================= */
  WORLDS.ville_engloutie = {name: 'Ville engloutie', uni: 'origine', builder: 'explo2_ville', theme: 'ville_engloutie', R: 40, req: 1, sub: 'Ruines sous la mer et salle du trésor (combinaison de plongée)'};
  THEMES.ville_engloutie = {ground: 0x4a7f86, sand: 0x7aa6a0, sea: 0x0a3d5c, sky: 0x0d5f80, water: true};
  const VL = {lit: [0, 0, 0], open: false, doorC: [], door: null, chest: null};
  WORLD_BUILDERS.explo2_ville = () => {
    const r = rng(4242), stone = 0x8a9e9a, dark = 0x5f7470;
    Object.assign(VL, {lit: [0, 0, 0], open: false, doorC: [], door: null, chest: null, bulbs: []});
    const stoneM = new THREE.MeshLambertMaterial({color: stone}), darkM = new THREE.MeshLambertMaterial({color: dark});
    const wallC = (x1, z1, x2, z2, skip, list) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(L / 0.9); for (let k = 0; k <= n; k++) { const x = x1 + (x2 - x1) * k / n, z = z1 + (z2 - z1) * k / n; if (skip && skip(x, z)) continue; const c = {x, z, r: 0.6}; colliders.push(c); if (list) list.push(c); } };
    add(new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 0.2, 20), darkM), 0, 0.05, -4);
    /* l'avenue des colonnes (certaines cassées) */
    for (let i = 0; i < 5; i++) [-5, 5].forEach((x, k) => {
      const z = 8 - i * 6, h = (i + k) % 3 === 0 ? 2 + r() * 1.5 : 6;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, h, 8), stoneM), x, h / 2, z); colliders.push({x, z, r: 0.9});
      if (h > 5) add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 1.6), darkM), x, h + 0.2, z);
    });
    { const fallen = add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 5, 8), stoneM), 9, 0.6, -6); fallen.rotation.z = Math.PI / 2; fallen.rotation.y = 0.5; colliders.push({x: 9, z: -6, r: 1.2, top: 1.2}); }
    /* maisons en ruine */
    [[-16, 4], [16, 4], [-16, -12], [16, -12]].forEach(([hx, hz], i) => {
      const h = 3 + (i % 2), s = i % 2 ? 1 : -1;
      add(new THREE.Mesh(new THREE.BoxGeometry(7, h, 0.7), stoneM), hx, h / 2, hz - 3);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.7, h - 1, 6), stoneM), hx + 3.5 * s, (h - 1) / 2, hz);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.7, h, 3), stoneM), hx - 3.5 * s, h / 2, hz - 1.5);
      wallC(hx - 3.5, hz - 3, hx + 3.5, hz - 3); wallC(hx + 3.5 * s, hz - 3, hx + 3.5 * s, hz + 3); wallC(hx - 3.5 * s, hz - 3, hx - 3.5 * s, hz);
    });
    /* coraux lumineux */
    const corM = [0xff6b8a, 0x5ff0ff, 0xb48cff, 0xffe27a, 0x7ee0a1].map(basic);
    for (let i = 0; i < 18; i++) {
      const p = freeSpot(r, 8, R - 3, [{x: 0, z: 0, r: 8}, {x: 0, z: -26, r: 8}]), m = corM[i % corM.length], s = 0.6 + r() * 0.8;
      if (i % 2) add(new THREE.Mesh(new THREE.ConeGeometry(0.4 * s, 2.2 * s, 5), m), p.x, 1.1 * s, p.z);
      else add(new THREE.Mesh(new THREE.SphereGeometry(0.6 * s, 6, 4), m), p.x, 0.5 * s, p.z);
      if (i % 4 === 0) { const gl = add(glowSprite(m.color.getHex(), 3), p.x, 1.4, p.z), ph = i; animated.push(t => { gl.material.opacity = 0.35 + Math.sin(t * 1.6 + ph) * 0.25; }); }
    }
    /* salle du trésor (temple au dôme) */
    const tz = -26, fz = -21;
    add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 5, 9), stoneM), -5, 2.5, tz); add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 5, 9), stoneM), 5, 2.5, tz);
    add(new THREE.Mesh(new THREE.BoxGeometry(10.8, 5, 0.8), stoneM), 0, 2.5, tz - 4.5);
    add(new THREE.Mesh(new THREE.BoxGeometry(3.6, 5, 0.8), stoneM), -3.4, 2.5, fz); add(new THREE.Mesh(new THREE.BoxGeometry(3.6, 5, 0.8), stoneM), 3.4, 2.5, fz);
    add(new THREE.Mesh(new THREE.SphereGeometry(6, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), darkM), 0, 5, tz);
    wallC(-5, fz, 5, fz, x => Math.abs(x) < 1.7); wallC(-5, fz, -5, tz - 4.5); wallC(5, fz, 5, tz - 4.5); wallC(-5, tz - 4.5, 5, tz - 4.5);
    [-1.2, -0.4, 0.4, 1.2].forEach(x => { const c = {x, z: fz, r: 0.6}; colliders.push(c); VL.doorC.push(c); });
    VL.door = add(new THREE.Mesh(new THREE.BoxGeometry(3.2, 4, 0.4), new THREE.MeshLambertMaterial({color: 0x2f9b9a, emissive: 0x0a3d3c})), 0, 2, fz);
    addLabel(add(new THREE.Group(), 0, 0, fz + 0.8), 5.4, '🔒 Allume les 3 lanternes de corail', 'portal');
    animated.push(() => { if (VL.open && VL.door.position.y > -2.2) VL.door.position.y -= 0.03; });
    VL.chest = chestAt(0, tz - 1.5, 0, X().ville === today());
    interactables.push({pos: V3(0, 0, tz - 0.5), r: 2.3, get label() { return X().ville === today() ? 'Trésor englouti (déjà pris aujourd’hui)' : 'Ouvrir le trésor englouti (E)'; }, action: villeChest});
    jSpecial('ville_engloutie:dome', 3, fz + 2.5, 0);
    /* les 3 lanternes de corail */
    [[-22, -4], [22, -4], [0, 18]].forEach(([x, z], i) => {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 1.6, 7), darkM), x, 0.8, z);
      const bm = new THREE.MeshBasicMaterial({color: 0x335566}), bulb = add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), bm), x, 2.1, z);
      const gl = add(glowSprite(0x5ff0ff, 4), x, 2.1, z); gl.visible = false; VL.bulbs.push({bm, gl, bulb});
      colliders.push({x, z, r: 0.9});
      interactables.push({pos: V3(x, 0, z), r: 2.2, get label() { return VL.lit[i] ? 'Lanterne allumée' : 'Allumer la lanterne de corail (E)'; }, action: () => villeLight(i)});
    });
    animated.push(t => { VL.bulbs.forEach((q, k) => { if (q.gl.visible) q.gl.scale.setScalar(3.4 + Math.sin(t * 2 + k) * 0.6); }); });
    /* monstres marins */
    MOBS.pool = mobPool('abyssal');
    for (let i = 0; i < 7; i++) mobSpawnAt(MOBS.pool, r, [{x: 0, z: 0, r: 9}, {x: 0, z: -26, r: 7}]);
    backDoor(4, R - 7, 'Retour à Havrebrume', 'hub_origine');
    makeDock('sub');
  };
  function villeLight(i) {
    if (VL.lit[i]) return;
    VL.lit[i] = 1; const q = VL.bulbs[i]; if (q) { q.bm.color.set(0x5ff0ff); q.gl.visible = true; sparks(q.bulb.position, 0x5ff0ff, 14, 0.25); }
    sfx('magic'); const n = VL.lit.filter(Boolean).length;
    if (n < 3) { toast(`💡 Lanterne allumée (${n}/3)`, '#5ff0ff'); return; }
    villeOpen();
  }
  function villeOpen() {
    if (VL.open) return; VL.open = true; VL.lit = [1, 1, 1];
    VL.bulbs.forEach(q => { q.bm.color.set(0x5ff0ff); q.gl.visible = true; });
    VL.doorC.forEach(c => { const j = colliders.indexOf(c); if (j >= 0) colliders.splice(j, 1); });
    camShake = Math.max(camShake, 0.4); sfx('special'); toast('🏛️ La porte de la salle du trésor s’ouvre !', '#ffe27a');
  }
  function villeChest() {
    const o = X(); if (o.ville === today()) { toast('Le trésor englouti est déjà pris aujourd’hui. Reviens demain !', '#ffe27a'); return; }
    if (!VL.open) { toast('La porte est fermée : allume les 3 lanternes de corail', '#ff9a8b'); return; }
    const gold = 3000 + lvl() * 180; o.ville = today(); o.villeN = (o.villeN || 0) + 1; giveGold(gold); gainXp(80 + lvl() * 35); openChest(VL.chest); sfx('chest');
    toast(`🔱 Trésor englouti : +${fmt(gold)} $ !`, '#ffd84a');
    if (Math.random() < 0.3) eggGive('abyssal', 0);
    persist(); achCheck();
  }
  const goVille = after => travel('ville_engloutie', 'dock', 'Ville engloutie', after);
  CMDS['/villeengloutie'] = () => { if (worldId === 'ville_engloutie') { log('Allume les 3 lanternes de corail pour ouvrir la salle du trésor.', '#7ee0a1'); return; } goVille(); };
  CMDS['/villeok'] = () => { if (!admin()) return; if (worldId === 'ville_engloutie') villeOpen(); else goVille(() => setTimeout(villeOpen, 100)); };

  /* =========================================================
     15. MONTAGNE GÉANTE (parcours vertical)
     ========================================================= */
  WORLDS.montagne = {name: 'Montagne géante', uni: 'origine', builder: 'explo2_mont', theme: 'montagne', R: 40, req: 1, sub: 'Grimpe jusqu’au sommet le plus vite possible'};
  THEMES.montagne = {ground: 0x7cae5a, sand: 0xd9c99a, sea: 0x3aa8e6, sky: 0xbfe0ff};
  const HC = 48, RB = 22, RT = 3.4, TIER = 4, rc = y => RB - (RB - RT) * Math.max(0, Math.min(HC, y)) / HC;
  const MT = {plats: [], cps: [], run: false, t0: 0, cp: -1, sumTop: HC, start: null};
  WORLD_BUILDERS.explo2_mont = () => {
    Object.assign(MT, {plats: [], cps: [], run: false, t0: 0, cp: -1, start: null});
    /* la montagne (le dessus est enneigé) */
    const ySnow = 34;
    add(CYL(rc(ySnow), RB, ySnow, 0x7a7468, 16), 0, ySnow / 2, 0);
    add(CYL(RT, rc(ySnow), HC - ySnow, 0xf4f8ff, 16), 0, ySnow + (HC - ySnow) / 2, 0);
    /* paliers invisibles : on ne traverse pas la montagne et on ne peut pas l'escalader sans les plateformes */
    for (let k = 1; k * TIER <= HC; k++) colliders.push({x: 0, z: 0, r: rc(k * TIER - TIER), top: k * TIER});
    /* plateformes en spirale (une seule forme pour tout : rapide sur mobile) */
    const list = []; let a = Math.PI / 2, y = 1.2;
    while (y < HC - 0.6) { const r = rc(y - TIER) + 3.1; list.push({x: Math.cos(a) * r, z: Math.sin(a) * r, y}); a += 3.7 / r; y += 1.25; }
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 0.5, 3), new THREE.MeshLambertMaterial({color: 0xa0773f}), list.length), mx = new THREE.Matrix4();
    list.forEach((p, i) => {
      mx.makeRotationY(-Math.atan2(p.z, p.x)); mx.setPosition(p.x, p.y - 0.25, p.z); inst.setMatrixAt(i, mx);
      const c = {x: p.x, z: p.z, r: 1.6, top: p.y}; colliders.push(c); MT.plats.push(c);
      if (i % 8 === 7) { add(CYL(0.06, 0.06, 2, 0xffffff, 5), p.x, p.y + 1, p.z); add(B(0.05, 0.6, 0.9, 0xd9475b), p.x, p.y + 1.7, p.z + 0.45); MT.cps.push(i); }
    });
    inst.castShadow = true; inst.receiveShadow = true; worldGroup.add(inst);
    /* sommet : coffre et drapeau */
    add(CYL(0.08, 0.08, 3, 0xffffff, 5), 1.6, HC + 1.5, 0); add(B(0.05, 0.9, 1.4, 0xffc933), 1.6, HC + 2.5, 0.7);
    MT.chest = chestAt(-1, 0, HC, false);
    interactables.push({pos: V3(-0.5, 0, 1), r: 3, get label() { return MT.run ? 'Toucher le sommet et ouvrir le coffre (E)' : 'Redescendre au pied de la montagne (E)'; }, action: montSummit});
    jSpecial('montagne:sommet', 1.5, -1.5, HC);
    /* départ */
    const s0 = list[0], sx = s0.x + 2.8, sz = s0.z + 2.5;
    add(B(0.25, 2.2, 0.25, 0x6b4a2e), sx, 1.1, sz); addLabel(add(B(1.8, 0.8, 0.12, 0xd8b98a), sx, 2.1, sz), 0.9, '⛰️ Départ', 'portal');
    MT.start = {x: sx, z: sz + 1.5};
    interactables.push({pos: V3(sx, 0, sz), r: 2.4, label: 'Commencer l’ascension (E)', action: montStart});
    /* quelques sapins */
    const r2 = rng(99), pine = new THREE.MeshLambertMaterial({color: 0x2f7a45});
    for (let i = 0; i < 10; i++) { const p = freeSpot(r2, 27, R - 4, [{x: 0, z: R - 4, r: 8}]); add(new THREE.Mesh(new THREE.ConeGeometry(1.2, 3.6, 6), pine), p.x, 1.8, p.z); colliders.push({x: p.x, z: p.z, r: 0.8}); }
    backDoor(4, R - 7, 'Retour à Havrebrume', 'hub_origine');
    makeDock('boat');
  };
  function montStart() {
    MT.run = true; MT.t0 = performance.now(); MT.cp = -1; sfx('click');
    toast('⛰️ C’est parti ! Saute de plateforme en plateforme jusqu’au sommet. Les drapeaux rouges sont des points de contrôle.', '#7ee0a1');
  }
  function montSummit() {
    if (!MT.run) { if (MT.start) { player.pos.set(MT.start.x, 0, MT.start.z); player.jy = groundAt(MT.start.x, MT.start.z); player.vy = 0; } toast('Retour au pied de la montagne', '#9fdcff'); return; }
    const ms = performance.now() - MT.t0, o = X().mont, first = o.day !== today(), rec = !o.best || ms < o.best;
    MT.run = false; bottomHud('explo2_mtHud', null);
    o.n = (o.n || 0) + 1; if (rec) o.best = Math.round(ms);
    let gold = first ? 2500 + lvl() * 60 : 300; if (rec && o.n > 1) gold += 1000;
    o.day = today(); giveGold(gold); openChest(MT.chest); sfx('chest'); camShake = Math.max(camShake, 0.3);
    toast(`🏔️ Sommet atteint en ${fmtT(ms)} !${rec ? ' Nouveau record !' : ''} +${fmt(gold)} $`, '#ffd84a');
    persist(); achCheck();
  }
  function montTick() {
    if (worldId !== 'montagne') { if (MT.run) { MT.run = false; bottomHud('explo2_mtHud', null); } return; }
    if (player.soar) { soarSet(false); toast('Pas de vol sur la Montagne géante : grimpe !', '#ff9a8b'); }
    if (!MT.run) return;
    const jy = player.jy || 0;
    MT.cps.forEach(i => { const c = MT.plats[i]; if (i > MT.cp && Math.hypot(player.pos.x - c.x, player.pos.z - c.z) < 1.9 && Math.abs(jy - c.top) < 0.4) { MT.cp = i; sfx('coin'); toast(`🚩 Point de contrôle ${MT.cps.indexOf(i) + 1}/${MT.cps.length}`, '#7ee0a1'); } });
    if (MT.cp >= 0 && Math.abs(player.vy || 0) < 0.01) {
      const c = MT.plats[MT.cp];
      if (jy < c.top - 4) { player.pos.set(c.x, 0, c.z); player.jy = c.top; player.vy = 0; puff(c.x, c.z, 0xffffff); toast('Oups ! Retour au point de contrôle', '#9fdcff'); }
    }
    const best = X().mont.best;
    bottomHud('explo2_mtHud', `⛰️ ${fmtT(performance.now() - MT.t0)} · 🚩 ${MT.cps.indexOf(MT.cp) + 1}/${MT.cps.length}${best ? ' · record ' + fmtT(best) : ''}`);
  }
  const goMont = after => travel('montagne', 'dock', 'Montagne géante', after);
  CMDS['/montagne'] = () => {
    if (worldId === 'montagne') { const b = X().mont.best; log(`Montagne géante : va au panneau Départ et grimpe. Ton record : ${b ? fmtT(b) : 'aucun'}.`, '#7ee0a1'); return; }
    goMont(() => { if (MT.start) player.pos.set(MT.start.x, 0, MT.start.z); });
  };
  CMDS['/montagneok'] = () => {
    if (!admin()) return;
    const tp = () => { montStart(); MT.t0 = performance.now() - 60000; player.pos.set(-0.5, 0, 1.5); player.jy = HC + (MT.plats.length ? MT.plats[0].top - 1.2 : 0); player.vy = 0; };
    if (worldId === 'montagne') tp(); else goMont(() => setTimeout(tp, 50));
  };

  /* =========================================================
     11. DIRIGEABLE
     ========================================================= */
  const AIR_PRICE = 50000, AIR = {busy: false};
  const hubs = () => ['ile_depart'].concat(Object.keys(UNIVERSES).map(u => UNIVERSES[u].hub)).filter(id => WORLDS[id]); /* l’Île de départ en premier (ses attractions) */
  PANELS.explo2_air = {
    title: () => '🎈 Dirigeable',
    html: () => {
      const o = X();
      if (!o.air) return `<div class="item"><b>🎈 Ton propre dirigeable</b><small>Vole d’une île principale à l’autre en quelques secondes, au-dessus de la mer, depuis presque partout. Prix : ${fmt(AIR_PRICE)} $ (une seule fois). Tu as ${fmt(S.gold || 0)} $.</small><button class="btn green" data-act="explo2_airbuy" ${(S.gold || 0) < AIR_PRICE ? 'disabled' : ''}>Acheter (${fmt(AIR_PRICE)} $)</button></div>`;
      let h = '<small>Choisis une île principale : ton dirigeable t’y emmène tout de suite, gratuitement.</small><div class="bgrid">';
      hubs().forEach(id => {
        const w = WORLDS[id], here = id === worldId, ok = S.level >= (w.req || 1);
        h += `<div class="item"><b>${esc(w.name)}</b><small>${UNIVERSES[w.uni] ? esc(UNIVERSES[w.uni].name) : ''}${(w.req || 1) > 1 ? ' · niv ' + w.req : ''}</small><button class="btn" data-act="explo2_airgo" data-k="${id}" ${here || !ok ? 'disabled' : ''}>${here ? 'Tu es ici' : ok ? 'Décoller' : 'Niveau ' + w.req}</button></div>`;
      });
      return h + '</div>';
    }
  };
  ACTS.explo2_airbuy = () => {
    const o = X(); if (o.air) return;
    if ((S.gold || 0) < AIR_PRICE) { toast(`Il te faut ${fmt(AIR_PRICE)} $`, '#ff9a8b'); sfx('error'); return; }
    S.gold -= AIR_PRICE; o.air = 1; refreshHud(true); persist(); sfx('level'); toast('🎈 Bravo ! Tu as ton dirigeable. Choisis une île pour décoller.', '#ffd84a'); renderPanel(); achCheck();
  };
  ACTS.explo2_airgo = b => airGo(b.dataset.k);
  function airGo(id) {
    const w = WORLDS[id];
    if (!X().air || !w || id === worldId || AIR.busy) return;
    if (S.level < (w.req || 1)) { toast(`${w.name} : niveau ${w.req} requis`, '#ff9a8b'); return; }
    if (player.dying || (typeof voyage !== 'undefined' && voyage)) { toast('Pas maintenant !', '#ff9a8b'); return; }
    if (W && W.interior) { toast('Sors dehors pour prendre ton dirigeable', '#ff9a8b'); return; }
    if (typeof WX !== 'undefined' && WX.tor && WX.tor.caught) { toast('🌪️ Impossible de décoller dans la tornade !', '#ff9a8b'); return; }
    closePanel(); AIR.busy = true; sfx('swish');
    airCine(w.name, () => { AIR.busy = false; travel(id, 'dock', 'Le dirigeable atterrit…', null, 'air'); });
  }
  function airCine(name, done) {
    if (!document.getElementById('explo2_airCss')) {
      const st = document.createElement('style'); st.id = 'explo2_airCss';
      st.textContent = '#explo2_air{position:fixed;inset:0;z-index:9000;overflow:hidden;background:linear-gradient(180deg,#7fc8ff 0%,#bfe6ff 55%,#2f8fd0 56%,#1f6fa8 100%);animation:ex2fade 2.8s ease forwards;pointer-events:none}'
        + '#explo2_air .sh{position:absolute;top:28%;left:-30%;width:150px;animation:ex2fly 2.8s ease-in-out forwards}'
        + '#explo2_air .cl{position:absolute;background:#fff;border-radius:50px;opacity:.85;animation:ex2cl 2.8s linear forwards}'
        + '#explo2_air .wv{position:absolute;left:0;right:0;top:58%;height:4px;background:repeating-linear-gradient(90deg,#fff6 0 40px,transparent 40px 90px);animation:ex2wv 1s linear infinite}'
        + '#explo2_air .tt{position:absolute;bottom:14%;left:0;right:0;text-align:center;color:#fff;font:bold 22px system-ui,sans-serif;text-shadow:0 2px 6px #0008}'
        + '@keyframes ex2fly{0%{left:-30%;transform:translateY(0)}50%{transform:translateY(-14px)}100%{left:110%;transform:translateY(6px)}}'
        + '@keyframes ex2cl{from{transform:translateX(0)}to{transform:translateX(-140vw)}}'
        + '@keyframes ex2wv{from{background-position:0 0}to{background-position:-90px 0}}'
        + '@keyframes ex2fade{0%{opacity:0}10%{opacity:1}88%{opacity:1}100%{opacity:0}}';
      document.head.appendChild(st);
    }
    const el = document.createElement('div'); el.id = 'explo2_air';
    let h = '';
    for (let i = 0; i < 6; i++) h += `<div class="cl" style="left:${20 + i * 22}%;top:${6 + (i * 37) % 40}%;width:${90 + (i % 3) * 50}px;height:${30 + (i % 2) * 14}px;animation-duration:${2 + (i % 3) * 0.6}s"></div>`;
    const ship = (typeof TRANS_ICONS !== 'undefined' && TRANS_ICONS.air) || '<span style="font-size:90px">🎈</span>';
    el.innerHTML = h + '<div class="wv"></div><div class="sh">' + ship + '</div><div class="tt">🎈 Cap sur ' + esc(name) + '…</div>';
    document.body.appendChild(el);
    setTimeout(() => { try { done(); } finally { setTimeout(() => el.remove(), 500); } }, 2500);
  }
  /* le dirigeable garé sur les îles principales (si tu l'as) */
  HOOK.world.push(() => {
    if (!S || !W || !(W.hub || W.depart) || !X().air) return;
    const c = W.depart ? DEP_SPOTS.dirigeable : [[-9, R - 9], [9, R - 9], [-12, R - 14], [12, R - 14], [-7, R - 13]].find(([x, z]) => clearAt(x, z, 2));
    if (!c) return;
    const [x, z] = c, y = hAt(x, z), g = new THREE.Group(); g.position.set(x, y + 5, z); worldGroup.add(g);
    const env = add(SPH(1.6, 0xff8a8a), 0, 1.4, 0, g); env.scale.set(1.9, 0.9, 0.9);
    add(B(1.6, 0.6, 0.8, 0x8b5a2b), 0, 0, 0, g); add(CYL(0.03, 0.03, 5, 0xd8b98a, 4), 0, -2.6, 0, g); nd(g, 'dirigeable2');
    animated.push(t => { g.position.y = y + 5 + Math.sin(t * 1.3) * 0.25; g.rotation.y = Math.sin(t * 0.3) * 0.2; });
    addLabel(g, 3, '🎈 Ton dirigeable', 'portal');
    interactables.push({pos: V3(x, 0, z), r: 2.6, label: 'Monter dans ton dirigeable (E)', action: () => openPanel('explo2_air')});
  });
  CMDS['/dirigeable'] = () => openPanel('explo2_air');
  CMDS['/dirigeableok'] = () => { if (!admin()) return; X().air = 1; persist(); toast('🎈 Dirigeable donné (test)', '#ffd84a'); openPanel('explo2_air'); };

  /* =========================================================
     13. JOURNAL D'EXPLORATEUR
     ========================================================= */
  const JNAMES = ['🔭 Belvédère des vents', '🗿 Statue oubliée', '🌳 Arbre millénaire', '🏮 Vieille lanterne', '🪨 Pierre qui chante', '⛲ Source cachée', '🌉 Arche de pierre', '🦅 Rocher de l’aigle', '🌺 Jardin secret', '🔔 Cloche perdue', '🌄 Point de vue du couchant', '🐚 Coquillage géant'];
  const JSPEC = [['ile_mystere:phare', 'ile_mystere', '🗼 Phare de l’île mystère'], ['ville_engloutie:dome', 'ville_engloutie', '🔱 Dôme de la ville engloutie'], ['montagne:sommet', 'montagne', '🏔️ Sommet de la Montagne géante']];
  let JL = null, JLn = -1;
  function jList() {
    const n = Object.keys(UNIVERSES).length; if (JL && JLn === n) return JL;
    JL = []; JLn = n;
    Object.keys(UNIVERSES).forEach(u => {
      const hub = UNIVERSES[u].hub; if (!WORLDS[hub]) return;
      const h = strHash('journal:' + hub);
      [0, 5].forEach((off, i) => JL.push({k: hub + ':' + i, w: attrIsle(hub), n: JNAMES[(h + off) % JNAMES.length], uni: u, i}));
    });
    JSPEC.forEach(([k, w, nm]) => JL.push({k, w, n: nm, uni: 'origine', spec: true}));
    return JL;
  }
  const JM = {marks: []};
  function jMarker(p, x, z, y) {
    const g = new THREE.Group(); g.position.set(x, y, z); worldGroup.add(g);
    add(CYL(0.1, 0.12, 1.8, 0x6b4a2e, 5), 0, 0.9, 0, g); add(B(0.9, 0.5, 0.1, 0xd8b98a), 0, 1.6, 0, g);
    const found = !!X().j[p.k], gl = add(glowSprite(found ? 0x9fb4c8 : 0xffe27a, 1.8), 0, 2.3, 0, g);
    const L = addLabel(g, 2.9, found ? esc(p.n) : '❓ Lieu remarquable', 'portal');
    JM.marks.push({p, x, z, y, gl, L});
    animated.push(t => { if (!X().j[p.k]) gl.scale.setScalar(1.6 + Math.sin(t * 3 + x) * 0.3); });
  }
  /* appelé par mes propres mondes (au bon endroit, même en hauteur) */
  function jSpecial(k, x, z, y) { const p = jList().find(q => q.k === k); if (p) JM.pending.push([p, x, z, y]); }
  JM.pending = [];
  HOOK.world.push(id => {
    JM.marks = [];
    const pend = JM.pending; JM.pending = [];
    pend.forEach(([p, x, z, y]) => jMarker(p, x, z, y + hAt(x, z)));
    if (!W || W.interior) return;
    jList().filter(p => !p.spec && p.w === id).forEach(p => {
      const d0 = W.depart && depSpot('lieu' + p.i); if (d0) { jMarker(p, d0.x, d0.z, 0); return; }
      const h = strHash('jpos:' + p.k);
      for (let t = 0; t < 14; t++) {
        const a = ((h % 628) / 100) + t * 0.9 + p.i * 3.1, rr = R * (0.5 + ((h >> 4) % 30) / 100) - (t % 3) * 2;
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
        if (Math.hypot(x, z) > edge(x, z) - 3) continue;
        if (!clearAt(x, z, 1.5)) continue;
        jMarker(p, x, z, hAt(x, z)); break;
      }
    });
  });
  function jRecord(m) {
    const o = X(); if (o.j[m.p.k]) return;
    o.j[m.p.k] = today(); const n = Object.keys(o.j).length; if (window.photoLieu249) photoLieu249(m.p.k);
    m.gl.material.color.set(0x9fb4c8); m.L.el.innerHTML = esc(m.p.n);
    sfx('magic'); sparks(V3(m.x, m.y + 2, m.z), 0xffe27a, 16, 0.3);
    toast(`📖 Nouveau lieu dans ton journal : ${m.p.n} (${n}/${jList().length})`, '#ffe27a');
    if (n % 10 === 0) { const gold = 5000 * (n / 10); giveGold(gold); toast(`🏅 ${n} lieux découverts ! Récompense : +${fmt(gold)} $`, '#ffd84a'); sfx('level'); }
    persist(); achCheck(); if (panelOpen === 'explo2_journal') renderPanel();
  }
  let jAcc = 0;
  function jTick(dt) {
    jAcc += dt; if (jAcc < 0.25) return; jAcc = 0;
    const jy = player.jy || 0;
    for (const m of JM.marks) if (!X().j[m.p.k] && Math.hypot(player.pos.x - m.x, player.pos.z - m.z) < 3.2 && Math.abs(jy - m.y) < 4) jRecord(m);
  }
  PANELS.explo2_journal = {
    title: () => '📖 Journal d’explorateur',
    html: () => {
      const L = jList(), o = X(), n = L.filter(p => o.j[p.k]).length, next = (Math.floor(n / 10) + 1) * 10;
      let h = `<small>Trouve les lieux remarquables (un panneau avec une lumière dorée) sur l’Île de départ, les autres îles principales et dans les mondes spéciaux. Approche-toi pour les noter. <b>${n}/${L.length}</b> lieux trouvés.${next <= L.length ? ` Prochaine récompense à ${next} lieux : ${fmt(5000 * next / 10)} $.` : ''}</small>`;
      const groups = {};
      L.forEach(p => { const u = p.spec ? 'Mondes spéciaux' : UNIVERSES[p.uni] ? UNIVERSES[p.uni].name : p.uni; (groups[u] = groups[u] || []).push(p); });
      Object.keys(groups).forEach(u => {
        const list = groups[u], f = list.filter(p => o.j[p.k]).length;
        let g = '<div class="bgrid">';
        list.forEach(p => { const w = WORLDS[p.w], ok = o.j[p.k]; g += `<div class="item">${window.imgLieu249 ? imgLieu249(p.k, p.w, ok) : ''}<b>${ok ? '✅ ' + esc(p.n) : '❓ ???'}</b><small>${w ? esc(w.name) : ''}</small></div>`; });
        h += K2.fold('jex:' + u, `${f === list.length ? '✅ ' : ''}${esc(u)} (${f}/${list.length})`, g + '</div>', !!(W && list.some(p => p.w === worldId)));
      });
      return h;
    }
  };
  CMDS['/journal'] = () => openPanel('explo2_journal');
  CMDS['/journalok'] = () => {
    if (!admin()) return;
    const o = X(), L = jList().filter(p => !o.j[p.k]).slice(0, 10);
    L.forEach(p => { const m = JM.marks.find(q => q.p.k === p.k); if (m) jRecord(m); else o.j[p.k] = today(); });
    const n = Object.keys(o.j).length; if (L.length && n % 10 === 0) { const gold = 5000 * (n / 10); giveGold(gold); toast(`🏅 ${n} lieux découverts ! +${fmt(gold)} $`, '#ffd84a'); }
    persist(); toast(`📖 Test : ${L.length} lieux ajoutés (${n}/${jList().length})`, '#ffe27a'); if (panelOpen === 'explo2_journal') renderPanel();
  };

  /* =========================================================
     14. MÉTÉO EXTRÊME (rare, en vrai temps, différente dans chaque monde)
     ========================================================= */
  const XWK = {
    tornade: {n: '🌪️ Tornade', wx: 'tornade', gold: 2, xp: 1, txt: 'or des monstres ×2 (attention à ne pas te faire emporter !)'},
    aurore: {n: '🌌 Aurore boréale', wx: 'aurore', gold: 1, xp: 1.5, txt: 'XP des monstres +50 %'},
    etoiles: {n: '🌠 Pluie d’étoiles', wx: 'etoiles_filantes', gold: 1.25, xp: 1.25, txt: 'or et XP +25 %'},
    sable: {n: '🏜️ Tempête de sable', wx: 'tempete_sable', gold: 1.5, xp: 1, txt: 'or des monstres +50 %'}
  };
  const XW_SLOT = 40 * 60000, XW_DUR = 8 * 60000, XW = {force: null, last: null};
  function xwNow() {
    if (!W || W.interior || !worldId) return null;
    const now = srvNow();
    if (XW.force && XW.force.until > now && XW.force.w === worldId) return XW.force.k;
    if (typeof wxEnv === 'function' && wxEnv() !== 'air') return null;
    if (W.arena || W.tower || W.boss || W.sanct) return null;
    const slot = Math.floor(now / XW_SLOT); if (now - slot * XW_SLOT > XW_DUR) return null;
    const h = strHash('xw:' + worldId + ':' + slot); if (h % 100 >= 12) return null;
    const ks = Object.keys(XWK); return ks[Math.floor(h / 100) % ks.length];
  }
  const xwEnds = () => { const now = srvNow(); if (XW.force && XW.force.until > now && XW.force.w === worldId) return XW.force.until; return Math.floor(now / XW_SLOT) * XW_SLOT + XW_DUR; };
  /* la météo extrême passe devant la météo automatique, mais jamais devant celle choisie par un admin */
  try {
    if (typeof wxKind === 'function') {
      const base = wxKind;
      wxKind = function () {
        const k = base.apply(this, arguments);
        try { if (!k) return k; const env = wxEnv(); if (wxSel(env)) return k; const ev = xwNow(); if (ev && XWK[ev]) return XWK[ev].wx; } catch (e) { void e; }
        return k;
      };
    }
  } catch (e) { console.warn('exploration2 météo', e); }
  HOOK.gold.push(() => { const k = xwNow(); return k ? XWK[k].gold : 1; });
  HOOK.xp.push(() => { const k = xwNow(); return k ? XWK[k].xp : 1; });
  let xwAcc = 0;
  function xwTick(dt) {
    xwAcc += dt; if (xwAcc < 1) return; xwAcc = 0;
    const k = xwNow(), key = k ? worldId + ':' + k : null;
    if (key !== XW.last) {
      XW.last = key;
      if (k) { const o = X(); o.xwN = (o.xwN || 0) + 1; persist(); toast(`⚡ Météo extrême ici : ${XWK[k].n} ! Bonus : ${XWK[k].txt}`, '#ffe27a'); sfx('special'); camShake = Math.max(camShake, 0.3); achCheck(); }
    }
    if (k && !(worldId === 'montagne' && MT.run)) { const left = Math.max(0, xwEnds() - srvNow()); bottomHud('explo2_xwHud', `${XWK[k].n} · ${XWK[k].txt.split(' (')[0]} · ${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`); }
    else bottomHud('explo2_xwHud', null);
  }
  CMDS['/meteoextreme'] = (rest) => {
    const want = String(rest || '').trim().toLowerCase();
    if (want) {
      if (!admin()) return;
      const k = Object.keys(XWK).find(q => q.startsWith(want.slice(0, 3)));
      if (!k) { log('Météos extrêmes : ' + Object.keys(XWK).join(', '), '#ff9a8b'); return; }
      XW.force = {k, w: worldId, until: srvNow() + 3 * 60000}; XW.last = null; toast('Test : ' + XWK[k].n + ' pendant 3 minutes', '#9fdcff'); return;
    }
    const k = xwNow();
    log(k ? `Météo extrême ici : ${XWK[k].n} — ${XWK[k].txt}.` : 'Pas de météo extrême ici en ce moment. Elles arrivent rarement, dans un monde à la fois : tornade, aurore boréale, pluie d’étoiles, tempête de sable.', '#9fdcff');
  };

  /* =========================================================
     BOUCLE, BATEAU, AIDE, ACTIVITÉS, SUCCÈS
     ========================================================= */
  HOOK.tick.push(dt => { if (!S || !W) return; mobTick(dt || 0.016); jTick(dt || 0.016); montTick(); xwTick(dt || 0.016); });

  ['ile_mystere', 'ville_engloutie', 'montagne'].forEach(id => {
    if (BOAT_DESTS.indexOf(id) >= 0) return;
    const i = BOAT_DESTS.indexOf('ile_boss'); if (i >= 0) BOAT_DESTS.splice(i, 0, id); else BOAT_DESTS.push(id);
  });

  ACT_INFO['/ilemystere'] = ['aventure', '🏝️ Île mystère du jour', 'Chaque jour une nouvelle île apparaît (couleurs, plantes et monstres différents, à ton niveau). Trouve son coffre caché ! Bateau ou /ilemystere.'];
  ACT_INFO['/villeengloutie'] = ['aventure', '🔱 Ville engloutie', 'Une ville en ruine au fond de la mer (combinaison de plongée). Allume les 3 lanternes de corail pour ouvrir la salle du trésor.'];
  ACT_INFO['/dirigeable'] = ['aventure', '🎈 Dirigeable', 'Achète ton dirigeable (50 000 $) et vole en quelques secondes vers n’importe quelle île principale.'];
  ACT_INFO['/journal'] = ['aventure', '📖 Journal d’explorateur', 'Trouve les lieux remarquables (panneaux à lumière dorée) sur les îles. Une récompense tous les 10 lieux.'];
  ACT_INFO['/montagne'] = ['aventure', '⛰️ Montagne géante', 'Saute de plateforme en plateforme jusqu’au sommet. Drapeaux rouges = points de contrôle. Bats ton record !'];
  ACT_INFO['/meteoextreme'] = ['aventure', '⚡ Météo extrême', 'Parfois, une tornade, une aurore, une pluie d’étoiles ou une tempête de sable arrive dans un monde : plus d’or ou d’XP pendant 8 minutes.'];
  ACTIVITIES.push(['🏝️ Île mystère du jour', '/ilemystere'], ['🔱 Ville engloutie', '/villeengloutie'], ['🎈 Dirigeable', '/dirigeable'], ['📖 Journal d’explorateur', '/journal'], ['⛰️ Montagne géante', '/montagne']);
  HELP_EXTRA.push(
    '<div class="item"><b>🏝️ Île mystère du jour</b><small>Prends le bateau ou tape /ilemystere : chaque jour une île différente (prairie, désert rose, glacier, bonbons…), avec des monstres d’un univers au hasard à ton niveau. Trouve le coffre caché (une fois par jour) : beaucoup d’argent, de l’XP, parfois un œuf.</small></div>',
    '<div class="item"><b>🔱 Ville engloutie</b><small>Bateau ou /villeengloutie (mets ta combinaison de plongée). Colonnes, ruines et coraux lumineux… Allume les 3 lanternes de corail (E) pour ouvrir la porte du dôme, puis ouvre le trésor englouti. Attention aux monstres marins !</small></div>',
    '<div class="item"><b>🎈 Dirigeable</b><small>Achète ton dirigeable pour 50 000 $ (/dirigeable). Ensuite, vole gratuitement vers n’importe quelle île principale en quelques secondes. Il t’attend aussi garé sur chaque île principale.</small></div>',
    '<div class="item"><b>📖 Journal d’explorateur</b><small>Des panneaux avec une lumière dorée sont cachés sur l’Île de départ, les autres îles principales et dans les mondes spéciaux. Approche-toi : le lieu s’écrit dans ton journal (/journal). Tous les 10 lieux, tu gagnes de l’argent.</small></div>',
    '<div class="item"><b>⚡ Météo extrême</b><small>De temps en temps, un monde a une météo extrême pendant 8 minutes : 🌪️ tornade (or ×2), 🌌 aurore boréale (XP +50 %), 🌠 pluie d’étoiles (or et XP +25 %), 🏜️ tempête de sable (or +50 %). Un message te prévient. /meteoextreme pour savoir.</small></div>',
    '<div class="item"><b>⛰️ Montagne géante</b><small>Bateau ou /montagne. Touche le panneau Départ, puis saute de plateforme en plateforme autour de la montagne jusqu’au sommet. Si tu tombes, tu reviens au dernier drapeau rouge. Au sommet : coffre et record de temps. Pas de vol ici !</small></div>'
  );
  AIDE_EXTRA.push(
    '🏝️ Île mystère (/ilemystere) : une nouvelle île chaque jour, trouve son coffre caché',
    '🔱 Ville engloutie (/villeengloutie) : allume les 3 lanternes de corail, puis ouvre le trésor',
    '🎈 Dirigeable (/dirigeable) : 50 000 $, vol rapide vers les îles principales',
    '📖 Journal (/journal) : trouve les lieux remarquables, récompense tous les 10',
    '⚡ Météo extrême (/meteoextreme) : tornade, aurore, étoiles ou sable = bonus d’or ou d’XP',
    '⛰️ Montagne géante (/montagne) : parcours jusqu’au sommet, bats ton record'
  );
  CMD_EXTRA.push(
    ['Île mystère du jour', '/ilemystere', false], ['Ville engloutie', '/villeengloutie', false], ['Dirigeable', '/dirigeable', false], ['Journal d’explorateur', '/journal', false], ['Météo extrême (en ce moment ?)', '/meteoextreme', false], ['Montagne géante', '/montagne', false],
    ['Aller au coffre de l’île mystère (test)', '/mystereok', true], ['Ouvrir la salle du trésor engloutie (test)', '/villeok', true], ['Recevoir le dirigeable (test)', '/dirigeableok', true],
    ['Ajouter 10 lieux au journal (test)', '/journalok', true], ['Météo extrême tornade (test)', '/meteoextreme tornade', true], ['Météo extrême aurore (test)', '/meteoextreme aurore', true], ['Aller au sommet de la montagne (test)', '/montagneok', true]
  );
  TUTO_EXTRA.push({t: '📖 Journal d’explorateur', d: 'Sur les îles, cherche les panneaux avec une lumière dorée : approche-toi pour les noter dans ton journal (/journal). Tous les 10 lieux, tu gagnes une récompense !'});
  ACH.push(
    {id: 'explo2_journal', name: 'Grand explorateur', what: 'lieux remarquables trouvés', t: [5, 20, 40], title: 'Cartographe', get: () => (S && S.explo2 && S.explo2.j ? Object.keys(S.explo2.j).length : 0)},
    {id: 'explo2_montagne', name: 'Alpiniste', what: 'sommets atteints', t: [1, 10, 50], title: 'Roi de la montagne', get: () => (S && S.explo2 && S.explo2.mont ? S.explo2.mont.n || 0 : 0)},
    {id: 'explo2_tresors', name: 'Chasseur d’îles', what: 'trésors (île mystère et ville engloutie)', t: [1, 10, 50], title: 'Chasseur de trésors', get: () => (S && S.explo2 ? (S.explo2.mystN || 0) + (S.explo2.villeN || 0) : 0)}
  );
})();
