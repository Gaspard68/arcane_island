/* ===== Attaque du château (/chateau) : catapultes, murs à casser, gardes, puis le drapeau ===== */
(() => {
  'use strict';
  const K = window.K2, {item, btn, row} = K, ID = 'k2_chateau', LIMIT = 420;
  const C = {on: false, t: 0, segs: [], cats: [], cur: null, ang: 0, pow: 0.5, load: 0, rocks: [], arrows: [], towers: [], guards: [], breach: false, flag: null, mark: null};
  const lvl = () => clamp(S.level || 1, 1, 400), D = () => K.data('chateau', {wins: 0, best: 0});
  const add = (m, x, y, z, g) => { m.position.set(x, y, z); (g || worldGroup).add(m); return m; };
  function wall(x, z, w, d, hp) {
    const g = new THREE.Group(); g.position.set(x, 0, z); add(B(w, 5, d, 0x9a94a6), 0, 2.5, 0, g); const n = Math.round(Math.max(w, d) / 2); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 2; add(B(1.1, 0.9, 1.1, 0x837d92), w > d ? o : 0, 5.4, w > d ? 0 : o, g); }
    for (let i = 0; i < 6; i++) { const u = (Math.random() - 0.5) * (Math.max(w, d) - 1.4), y = 0.6 + Math.random() * 3.8; add(w > d ? B(1, 0.45, d + 0.06, 0x8b8598) : B(w + 0.06, 0.45, 1, 0x8b8598), w > d ? u : 0, y, w > d ? 0 : u, g); }
    worldGroup.add(g); const cs = []; for (let i = 0; i < 4; i++) { const o = (i - 1.5) * Math.max(w, d) / 4, c = w > d ? {x: x + o, z, r: 1.35} : {x, z: z + o, r: 1.35}; colliders.push(c); cs.push(c); } const s = {g, x, z, hp: hp || 3, max: hp || 3, cs, w, d}; C.segs.push(s); return s;
  }
  K.world(ID, 'Le château des monstres', 'Casse les murs et prends le drapeau', 62, {ground: 0x6d9a4e, sand: 0xc9b98a, sea: 0x3a7fb0, sky: 0xffc9a0}, () => {
    C.segs = []; C.cats = []; C.towers = []; C.rocks = []; C.arrows = []; C.guards = []; C.breach = false; C.cur = null; C.on = false; C.mark = null;
    /* murs : devant z = -6, côtés x = ±18, fond z = -42 */
    for (let i = 0; i < 6; i++) { const x = -15 + i * 6; if (i === 2 || i === 3) continue; wall(x, -6, 6, 1.6); } const gate = wall(0, -6, 12, 1.4, 5); gate.g.children[0].material = M(0x6b4a2e); for (let i = 0; i < 5; i++) add(B(0.3, 4.6, 0.2, 0x3a3a42), -4.8 + i * 2.4, 2.4, 0.75, gate.g);
    [-18, 18].forEach(x => { for (let i = 0; i < 6; i++) wall(x, -9 - i * 6, 1.6, 6); }); for (let i = 0; i < 6; i++) wall(-15 + i * 6, -42, 6, 1.6);
    [[-18, -6], [18, -6], [-18, -42], [18, -42]].forEach(([x, z], i) => { add(CYL(2.6, 2.9, 8, 0x8b8598, 14), x, 4, z); const r = add(mesh(new THREE.ConeGeometry(3.2, 3.4, 14), 0x8b1e14), x, 10.6, z); r.castShadow = true; add(CYL(2.7, 2.7, 0.4, 0x6f6a7c, 14), x, 8.1, z); colliders.push({x, z, r: 2.9}); if (i < 2) C.towers.push({x, z, cd: 3 + i * 1.5}); });
    add(CYL(4.5, 5, 0.8, 0x9a94a6, 20), 0, 0.4, -34); const pole = add(CYL(0.08, 0.1, 6, 0x6b4a2e, 8), 0, 3.6, -34), fl = add(B(2.2, 1.3, 0.08, 0xe53935), 1.1, 5.8, -34); animated.push(t => { fl.rotation.y = Math.sin(t * 3) * 0.25; fl.visible = pole.visible = !C.won; }); C.flag = {x: 0, z: -34}; colliders.push({x: 0, z: -34, r: 5, top: 0.8}); const gl = glowSprite(0xffc933, 5); add(gl, 0, 5, -34);
    [-9, 9].forEach((x, i) => {
      const g = new THREE.Group(); g.position.set(x, 0, 22); add(B(2, 0.4, 3.2, 0x6b4a2e), 0, 0.7, 0, g); [[-1, -1.1], [1, -1.1], [-1, 1.1], [1, 1.1]].forEach(([a, b]) => { const w = add(CYL(0.55, 0.55, 0.25, 0x4a3320, 14), a * 1.1, 0.55, b, g); w.rotation.z = Math.PI / 2; }); [-0.8, 0.8].forEach(a => add(B(0.25, 2, 0.3, 0x8b5a2b), a, 1.8, -0.3, g));
      const arm = new THREE.Group(); arm.position.set(0, 2.4, -0.3); add(B(0.24, 0.24, 3.6, 0x8b5a2b), 0, 0, 1, arm); add(CYL(0.6, 0.35, 0.4, 0x4a3320, 10), 0, 0.15, 2.8, arm); add(mesh(new THREE.IcosahedronGeometry(0.45, 0), 0x77737f), 0, 0.5, 2.8, arm); arm.rotation.x = 0.35; g.add(arm); nd(g, 'catapulte', {bras: arm, garde: [arm]}); worldGroup.add(g); colliders.push({x, z: 22, r: 1.9}); addLabel(g, 3.6, 'Catapulte', 'portal');
      const cat = {x, z: 22, g, arm, sw: 0}; C.cats.push(cat); interactables.push({pos: new THREE.Vector3(x, 0, 24.6), r: 2.2, label: 'Utiliser la catapulte (E)', action: () => use(cat)}, {pos: new THREE.Vector3(x + (i ? 2.6 : -2.6), 0, 22), r: 1.8, label: 'Utiliser la catapulte (E)', action: () => use(cat)});
    });
    interactables.push({pos: new THREE.Vector3(0, 0, -34), r: 6, label: 'Prendre le drapeau ! (E)', action: take}); K.exit(0, 40, 0xffc933);
  });
  function begin() {
    C.on = true; C.won = false; C.t = LIMIT; const R0 = sbRefDef(), L = lvl() - 1, kinds = ['sentinelle', 'momie', 'golem', 'pharaon', 'golemcristal'].filter(k => ENEMIES[k]);
    for (let i = 0; i < 9; i++) { const chief = i === 8, k = chief ? 'golemcristal' : kinds[i % 4], e = spawnMonster(k), x = chief ? 0 : -12 + (i % 4) * 8, z = chief ? -27 : i < 4 ? -14 : -22; e.def = Object.assign({}, ENEMIES[k], {name: chief ? 'Chef des gardes' : 'Garde du château', size: chief ? 2.4 : 1.2}); e.g.scale.setScalar(e.def.size); e.spawned = true; e.level = lvl(); e.maxHp = e.hp = Math.max(30, Math.round(R0.hp * (1 + L * 0.35) * (chief ? 4 : 1))); e.dmg = Math.min(Math.round(R0.dmg * (1 + L * 0.25)), Math.round(maxHp() * (chief ? 0.09 : 0.05))); e.pos.set(x, 0, z); e.home.set(x, 0, z); e.wander.set(x, 0, z); updateEnemyLabel(e); C.guards.push(e); }
    toast('🏰 À l’attaque ! Va à une catapulte et casse un mur.', '#ffc933'); sfx('special', 0.3);
  }
  function use(cat) { if (!C.on) return; if (player.riding) setRiding(false); C.cur = cat; C.ang = 0; ctrl(); toast('🎯 Vise avec les boutons (ou les flèches), puis tire !', '#ffc933'); }
  const target = () => { const d = 18 + C.pow * 50; return {x: C.cur.x + Math.sin(C.ang) * d, z: C.cur.z - Math.cos(C.ang) * d}; };
  function ctrl() {
    if (worldId === ID) K.clean(!!C.cur);
    let el = document.getElementById('k2cat'); if (!C.cur || worldId !== ID) { if (el) el.remove(); if (C.mark) { worldGroup.remove(C.mark); C.mark = null; } return; }
    if (!el) { el = document.createElement('div'); el.id = 'k2cat'; el.className = 'card pe'; el.style.cssText = 'position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;padding:8px;display:flex;gap:6px;flex-wrap:wrap;justify-content:center;width:max-content;max-width:calc(100vw - 24px);box-sizing:border-box';
      const b = (a, t, c) => `<button class="btn ${c || 'alt'}" data-b="${a}" style="min-width:52px;min-height:48px;touch-action:none">${t}</button>`; el.innerHTML = b('l', '◀') + b('r', '▶') + b('m', '➖ Moins loin') + b('p', '➕ Plus loin') + b('f', '🔥 Tirer', 'green') + b('q', 'Quitter', 'red'); document.body.appendChild(el);
      el.addEventListener('pointerdown', ev => { const q = ev.target.closest('[data-b]'); if (!q) return; const a = q.dataset.b; if (a === 'f') fire(); else if (a === 'q') { C.cur = null; ctrl(); } else C.hold = a; }); const up = () => { C.hold = null; }; ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, up)); }
  }
  function fire() { if (!C.cur || C.load > 0) return; const t = target(); C.load = 2; C.cur.sw = 0.5; const m = mesh(new THREE.IcosahedronGeometry(0.7, 0), 0x77737f); m.position.set(C.cur.x, 4, C.cur.z); scene.add(m); C.rocks.push({m, x0: C.cur.x, z0: C.cur.z, x1: t.x, z1: t.z, t: 0}); sfx('heavy', 0.2); }
  function land(x, z) {
    camShake = 0.5; sfx('heavy', 0.3); spRing(x, z, 4, 0xffb070, 0.4); for (let i = 0; i < 8; i++) puff(x + (Math.random() - 0.5) * 4, z + (Math.random() - 0.5) * 4, 0xb0a8a0);
    const R0 = sbRefDef(); C.guards.forEach(e => { if (!e.dead && Math.hypot(e.pos.x - x, e.pos.z - z) < 3.5) spHit(e, R0.hp * (1 + (lvl() - 1) * 0.35) * 0.4, ''); });
    C.segs.forEach(s => { if (s.hp <= 0) return; const dx = Math.max(0, Math.abs(x - s.x) - s.w / 2), dz = Math.max(0, Math.abs(z - s.z) - s.d / 2); if (Math.hypot(dx, dz) > 2.2) return; s.hp--; s.g.rotation.z = (Math.random() - 0.5) * 0.05; dmgNum(new THREE.Vector3(s.x, 0, s.z), s.hp > 0 ? `${s.hp} / ${s.max}` : 'Cassé !', '#ffe27a', 5); if (s.hp <= 0) smash(s); });
  }
  function smash(s) {
    worldGroup.remove(s.g); s.cs.forEach(c => { const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); }); for (let i = 0; i < 9; i++) { const m = B(0.6 + Math.random() * 0.8, 0.5, 0.6 + Math.random() * 0.6, 0x8b8598); m.rotation.set(Math.random(), Math.random() * 6, Math.random()); add(m, s.x + (Math.random() - 0.5) * (s.w + 2), 0.2, s.z + (Math.random() - 0.5) * (s.d + 2)); }
    if (!C.breach) { C.breach = true; toast('💥 Le mur est cassé ! Les gardes arrivent. Bats-les et prends le drapeau !', '#ff9a6b'); }
  }
  function take() { if (!C.on) return; const n = C.guards.filter(e => !e.dead).length; if (n) { K.bad(`Bats d’abord les gardes (encore ${n})`); return; } win(); }
  function win() {
    const s = Math.round(LIMIT - C.t), d = D(); C.on = false; C.won = true; C.cur = null; ctrl(); d.wins++; if (!d.best || s < d.best) d.best = s; const full = K.daily('chateau', 3), g = Math.round((5000 + lvl() * 250) * (full ? 1 : 0.25)); S.gold += g; if (full) S.inv.potion = (S.inv.potion || 0) + 2;
    sfx('level', 0.4); toast(`🏰 Château pris en ${K.mmss(s)} ! +${fmt(g)} $${full ? ' · 2 potions' : ''}`, '#ffc933'); for (let i = 0; i < 5; i++) setTimeout(() => sparks(new THREE.Vector3(player.pos.x + (Math.random() - 0.5) * 6, 4, player.pos.z), [0xffc933, 0xe53935, 0x3a8dff][i % 3], 20, 2), i * 250); K.save(); achCheck(); setTimeout(() => { if (worldId === ID) openPanel('k2_chateau'); }, 2500);
  }
  HOOK.tick.push(dt => {
    if (worldId !== ID) { if (C.cur) { C.cur = null; ctrl(); K.hud('k2ch', null); } C.on = false; return; }
    C.cats.forEach(c => { c.sw = Math.max(0, c.sw - dt); c.arm.rotation.x = 0.35 - Math.sin(Math.min(1, c.sw / 0.5) * Math.PI) * 1.7; if (c === C.cur) c.g.rotation.y = -C.ang; });
    C.rocks = C.rocks.filter(r => { r.t += dt / 1.5; const u = Math.min(1, r.t); r.m.position.set(lerp(r.x0, r.x1, u), 4 * (1 - u) + Math.sin(u * Math.PI) * 13, lerp(r.z0, r.z1, u)); r.m.rotation.x += dt * 5; if (u >= 1) { scene.remove(r.m); land(r.x1, r.z1); return false; } return true; });
    if (!C.on) { K.hud('k2ch', null); return; } C.t -= dt; C.load -= dt; const left = C.guards.filter(e => !e.dead).length;
    K.hud('k2ch', `🏰 ${K.mmss(C.t)} · ${!C.breach ? 'Casse un mur avec une catapulte' : left ? `Gardes : ${left}` : '🚩 Prends le drapeau !'}`, '#ffc933');
    if (C.t <= 0) { C.on = false; C.cur = null; ctrl(); toast('⏱️ Trop tard : le château a tenu bon. Réessaie !', '#ff9a8b'); openPanel('k2_chateau'); return; }
    if (!C.breach) C.guards.forEach(e => { e.root = 0.3; e.aggro = false; e.cd = 1; });
    if (C.cur) {
      if (Math.hypot(player.pos.x - C.cur.x, player.pos.z - C.cur.z) > 5) { C.cur = null; ctrl(); } else {
        const k = (a, ...q) => C.hold === a || q.some(x => keys[x]); C.ang = clamp(C.ang + ((k('r', 'arrowright') ? 1 : 0) - (k('l', 'arrowleft') ? 1 : 0)) * dt * 0.5, -0.9, 0.9); C.pow = clamp(C.pow + ((k('p', 'arrowup') ? 1 : 0) - (k('m', 'arrowdown') ? 1 : 0)) * dt * 0.35, 0, 1); const t = target();
        if (!C.mark) { C.mark = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.3, 32), new THREE.MeshBasicMaterial({color: 0xff3b3b, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthTest: false})); C.mark.rotation.x = -Math.PI / 2; C.mark.renderOrder = 5; worldGroup.add(C.mark); } C.mark.position.set(t.x, 0.2, t.z); C.mark.material.color.setHex(C.load > 0 ? 0xaaaaaa : 0xff3b3b); }
    }
    /* les archers des deux tours de devant : la flèche tombe où tu étais */
    C.towers.forEach(t => { t.cd -= dt; if (t.cd > 0) return; t.cd = 4 + Math.random() * 2; const m = makeArrow(0x3a3a42), g = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), new THREE.MeshBasicMaterial({color: 0xff3b3b, transparent: true, opacity: 0.35, depthWrite: false})); m.scale.setScalar(1.6); scene.add(m); g.rotation.x = -Math.PI / 2; g.position.set(player.pos.x, 0.12, player.pos.z); worldGroup.add(g); C.arrows.push({m, g, x0: t.x, z0: t.z, x: player.pos.x, z: player.pos.z, t: 0}); });
    C.arrows = C.arrows.filter(a => { a.t += dt / 1.4; const u = Math.min(1, a.t); a.m.position.set(lerp(a.x0, a.x, u), 9 * (1 - u) + Math.sin(u * Math.PI) * 5, lerp(a.z0, a.z, u)); a.m.rotation.y = Math.atan2(a.x - a.x0, a.z - a.z0); if (u < 1) return true; scene.remove(a.m); worldGroup.remove(a.g); if (Math.hypot(player.pos.x - a.x, player.pos.z - a.z) < 1.6) hurtPlayer(maxHp() * 0.07, null); return false; });
  });
  /* devant la catapulte, les flèches du clavier servent à viser */
  HOOK.speed.push(() => worldId === ID && C.cur && ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].some(k => keys[k]) ? 0 : 1);
  /* à la catapulte, on voit le château de haut */
  CAM_FIXE.push(() => worldId === ID && !!C.cur && C.on);
  const update0 = update; update = function (dt) { const r = update0(dt); if (worldId === ID && C.cur && C.on && !voyage) { const c = C.cur; camera.position.set(c.x, 21, c.z + 17); camera.lookAt(c.x * 0.4, 0, -10); camPos.copy(camera.position); } return r; };
  HOOK.world.push(id => { if (id === ID) return; [...C.rocks, ...C.arrows].forEach(o => scene.remove(o.m)); C.rocks = []; C.arrows = []; C.cur = null; C.on = false; ctrl(); K.hud('k2ch', null); });
  K.pad.push((i, p) => { /* manette : croix pour viser, A ou X pour tirer, B pour lâcher la catapulte */
    if (worldId !== ID || !C.cur) return false; const a = {12: 'p', 13: 'm', 14: 'l', 15: 'r'}[i];
    if (a) { if (p) C.hold = a; else if (C.hold === a) C.hold = null; return true; }
    if (i === 0 || i === 2 || i === 7) { if (p) fire(); return true; } if (i === 1) { if (p) { C.cur = null; C.hold = null; ctrl(); } return true; } return false;
  });
  HOOK.key.push(k => { if (worldId === ID && C.cur && (k === 'g' || k === 'enter')) { fire(); return true; } });
  PANELS.k2_chateau = {title: () => '🏰 Attaque du château', html: () => item('Prends le château !', '1. Va à une catapulte et vise le mur (le cercle rouge montre où tombe le rocher). 2. Quand un mur est cassé, bats les gardes et leur chef. 3. Prends le drapeau avant la fin du temps ! Attention aux archers des tours : bouge quand tu vois un rond rouge.') + (D().wins ? item(`Châteaux pris : ${D().wins}`, `Ton meilleur temps : ${K.mmss(D().best)}`) : '') + row(btn('k2_chgo', worldId === ID ? '🔄 Nouvelle attaque' : '⚔️ À l’attaque !', '', 'green'))};
  ACTS.k2_chgo = () => { closePanel(); if (worldId === ID) { buildWorld(ID); player.pos.set(0, 0, 30); begin(); } else K.go(ID, '🏰 Attaque du château', () => { player.pos.set(0, 0, 30); begin(); }); };
  K.add({cmd: '/chateau', panel: 'k2_chateau', cat: 'combat', title: '🏰 Attaque du château', desc: 'Casse les murs avec les catapultes, bats les gardes et prends le drapeau.', test: ['/chateauok', 'Le mur se casse et les gardes tombent', () => { if (!C.on) return; const s = C.segs.find(x => x.hp > 0 && x.z === -6); if (s) { s.hp = 0; smash(s); } C.guards.forEach(e => { if (!e.dead) enemySilentDeath(e, 1e9); }); }]});
  TUTO_EXTRA.push({t: '🏰 Attaque du château', d: 'Tire à la catapulte, casse les murs, bats les gardes et prends le drapeau : tape /chateau !'});
  ACH.push({id: 'k2_chateau', name: 'Preneur de châteaux', what: 'châteaux pris', t: [1, 10, 50], title: 'Preneur de châteaux', get: () => (S.k2 && S.k2.chateau && S.k2.chateau.wins) || 0});
})();
