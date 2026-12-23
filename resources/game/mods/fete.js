/* ===== Module « fete » : fête foraine du week-end (Île du Commerce), chasse aux fantômes (pleine lune), instruments de musique ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('fete');
  const FT = () => {
    if (!S.fete || typeof S.fete !== 'object' || Array.isArray(S.fete)) S.fete = {};
    const f = S.fete;
    ['tickets', 'jeux', 'tours', 'mount', 'lanterne', 'fantomes', 'notes'].forEach(k => { if (typeof f[k] !== 'number' || !isFinite(f[k])) f[k] = 0; });
    ['plush', 'hats', 'best', 'ghosts', 'instr'].forEach(k => { if (!f[k] || typeof f[k] !== 'object' || Array.isArray(f[k])) f[k] = {}; });
    if (!f.nuit || typeof f.nuit !== 'object') f.nuit = {d: '', n: 0};
    if (f.hat && !HATS[f.hat]) f.hat = null;
    return f;
  };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, d, extra) => `<div class="item"><b>${t}</b><small>${d}</small>${extra || ''}</div>`;
  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const rer = name => { if (panelOpen === name) { const b = document.getElementById('panelBody'), sc = b ? b.scrollTop : 0; renderPanel(); if (b) b.scrollTop = sc; } };
  const hud = () => { try { refreshHud(true); } catch (e) { void e; } };
  const night = () => { try { return nightAmount(); } catch (e) { return 0; } };
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const lv = () => Math.max(1, (S && S.level) || 1);
  const typing = ev => { const t = ev.target; return !!(t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable)); };
  const outdoorOk = () => W && W.uni && UNIVERSES[W.uni] && !W.jeu && !W.interior && !W.arena && !W.tower && !W.boss && !W.depart && !W.underwater;
  const pay = (n, what) => {
    if (S.gold < n) { toast(`Il te faut ${fmt(n)} $ pour ${what}`, '#ff9a8b'); sfx('error'); return false; }
    S.gold -= n; sfx('coin', 0.2); hud(); return true;
  };
  const addTickets = (n, why) => { if (n <= 0) return; FT().tickets += n; persist(); toast(`🎟️ +${n} ticket${n > 1 ? 's' : ''} de fête${why ? ' (' + why + ')' : ''}`, '#ffd23f'); };
  /* jour de Paris (0 = dimanche … 6 = samedi) */
  const parisDate = ms => { let off = 3600000; try { if (typeof parisOff === 'function') off = parisOff(ms); } catch (e) { void e; } return new Date(ms + off); };
  const parisDay = () => parisDate(now()).getUTCDay();
  const parisKey = () => { const d = parisDate(now()); return d.getUTCFullYear() + '-' + (d.getUTCMonth() + 1) + '-' + d.getUTCDate(); };

  /* =========================================================
     1. FÊTE FORAINE (samedi et dimanche, Île du Commerce)
     ========================================================= */
  const FAIR = {force: false, built: false, open: false, g: null, c: null, wheel: null, lights: [], musT: 0, musI: 0};
  const fairOpen = () => FAIR.force || [0, 6].includes(parisDay());
  const daysToFair = () => { const d = parisDay(); return d === 0 || d === 6 ? 0 : 6 - d; };
  const GAME_COST = 40, WHEEL_COST = 30;
  const PLUSH = {
    ours: {name: 'Ours en peluche', ico: '🧸', price: 20, c: 0xa0683a, c2: 0xe8c9a0},
    lapin: {name: 'Lapin tout doux', ico: '🐰', price: 25, c: 0xffc2d6, c2: 0xffffff},
    chat: {name: 'Chat roux', ico: '🐱', price: 25, c: 0xff9a3d, c2: 0xfff2d6},
    pingouin: {name: 'Pingouin', ico: '🐧', price: 35, c: 0x2a2f45, c2: 0xffffff},
    dragon: {name: 'Petit dragon', ico: '🐲', price: 50, c: 0x4fbf5a, c2: 0xffe27a},
    licorne: {name: 'Licorne arc-en-ciel', ico: '🦄', price: 60, c: 0xffffff, c2: 0xff7ad8},
    geant: {name: 'Ours géant', ico: '🐻', price: 120, c: 0x8b5a2b, c2: 0xffd84a, big: 1}
  };
  const HATS = {
    cotillon: {name: 'Chapeau de cotillon', ico: '🎉', price: 30},
    canotier: {name: 'Canotier de paille', ico: '👒', price: 40},
    oreilles: {name: 'Oreilles de lapin', ico: '🐰', price: 50},
    hautforme: {name: 'Haut-de-forme', ico: '🎩', price: 60},
    helice: {name: 'Casquette à hélice', ico: '🧢', price: 80},
    couronne: {name: 'Couronne de la fête', ico: '👑', price: 150}
  };
  const MOUNT_PRICE = 400;
  const fairMountType = () => (MOUNTS.chevalbascule ? 'chevalbascule' : (MOUNTS.licorne ? 'licorne' : 'loup'));

  /* --- chapeaux : posés sur la tête du joueur (seulement chez toi, pas vus par les autres joueurs) --- */
  let hatMesh = null, hatKey = null, hatProp = null;
  function hatBuild(k) {
    const g = new THREE.Group(), add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    hatProp = null;
    if (k === 'cotillon') { const c = add(mesh(new THREE.ConeGeometry(0.28, 0.75, 10), 0xff5fa2), 0, 0.85, 0); c.rotation.z = 0.15; add(SPH(0.09, 0xffe27a), -0.05, 1.24, 0); [0.6, 0.75, 0.9].forEach((y, i) => add(CYL(0.21 - i * 0.05, 0.21 - i * 0.05, 0.05, [0x7ad8ff, 0xffe27a, 0x7ee0a1][i], 10), 0.015 * i, y - 0.05, 0)); }
    else if (k === 'canotier') { add(CYL(0.62, 0.62, 0.05, 0xf2d27a, 16), 0, 0.46, 0); add(CYL(0.38, 0.4, 0.26, 0xf2d27a, 16), 0, 0.6, 0); add(CYL(0.41, 0.41, 0.08, 0xd1405a, 16), 0, 0.52, 0); }
    else if (k === 'oreilles') { add(B(0.5, 0.08, 0.12, 0xffffff), 0, 0.44, 0); [-1, 1].forEach(s => { const e = add(B(0.14, 0.55, 0.08, 0xffffff), s * 0.18, 0.75, 0); e.rotation.z = -s * 0.15; const i = add(B(0.07, 0.4, 0.02, 0xffa8c8), s * 0.18, 0.75, 0.05); i.rotation.z = -s * 0.15; }); }
    else if (k === 'hautforme') { add(CYL(0.55, 0.55, 0.05, 0x1d1d28, 16), 0, 0.45, 0); add(CYL(0.34, 0.34, 0.6, 0x1d1d28, 16), 0, 0.77, 0); add(CYL(0.35, 0.35, 0.1, 0xd1405a, 16), 0, 0.55, 0); }
    else if (k === 'helice') { add(SPH(0.4, 0xd1405a, null, 12, 8), 0, 0.42, 0).scale.set(1, 0.55, 1); add(B(0.5, 0.04, 0.3, 0x2f5fa8), 0, 0.42, 0.4); add(CYL(0.03, 0.03, 0.2, 0x888888, 6), 0, 0.72, 0); hatProp = new THREE.Group(); hatProp.position.set(0, 0.83, 0); g.add(hatProp); [0, 1].forEach(i => { const p = B(0.7, 0.03, 0.1, i ? 0xffe27a : 0x7ad8ff); p.rotation.y = i * Math.PI / 2; hatProp.add(p); }); }
    else if (k === 'couronne') { add(CYL(0.36, 0.36, 0.2, 0xffc933, 12), 0, 0.5, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(mesh(new THREE.ConeGeometry(0.07, 0.22, 6), 0xffc933), Math.cos(a) * 0.32, 0.7, Math.sin(a) * 0.32); add(SPH(0.05, [0xd1405a, 0x2f5fa8, 0x4fbf5a][i % 3]), Math.cos(a) * 0.37, 0.5, Math.sin(a) * 0.37); } }
    g.traverse(o => { o.castShadow = false; });
    return g;
  }
  function hatSync() {
    const want = S && S.fete && S.fete.hat && HATS[S.fete.hat] ? S.fete.hat : null;
    if (want !== hatKey || (hatMesh && hatMesh.parent !== PP.head)) {
      if (hatMesh && hatMesh.parent) hatMesh.parent.remove(hatMesh);
      hatMesh = null; hatKey = want;
      if (want && PP && PP.head) { hatMesh = hatBuild(want); PP.head.add(hatMesh); }
    }
    if (hatMesh) hatMesh.visible = !(typeof fpv !== 'undefined' && fpv);
  }

  /* les autres joueurs voient ton chapeau (clé « fh » dans l'état multijoueur) */
  MP_STATE.push(() => (S && S.fete && S.fete.hat && HATS[S.fete.hat] ? {fh: S.fete.hat} : {}));
  HOOK.remote.push((Rm, p) => {
    if (!Rm) return;
    const want = p && p.fh && HATS[p.fh] ? p.fh : null, head = Rm.h && Rm.h.head, cur = Rm.feteHat;
    if (cur && cur.k === want && cur.head === head && cur.m.parent === head) return;
    if (cur && cur.m.parent) cur.m.parent.remove(cur.m);
    Rm.feteHat = null;
    if (want && head) {
      const sv = hatProp, m = hatBuild(want); hatProp = sv;
      head.add(m); Rm.feteHat = {k: want, head, m};
    }
  });

  /* --- peluches : posées sur une étagère du salon de ta maison --- */
  function plushMesh(k) {
    const P0 = PLUSH[k], g = new THREE.Group(), add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    add(SPH(0.2, P0.c, null, 10, 8), 0, 0.2, 0).scale.set(1, 1.1, 0.9);
    add(SPH(0.16, k === 'pingouin' ? P0.c2 : P0.c2, null, 10, 8), 0, 0.18, 0.08).scale.set(0.8, 0.9, 0.6);
    add(SPH(0.17, P0.c, null, 10, 8), 0, 0.48, 0);
    [-1, 1].forEach(s => { add(SPH(0.05, 0x1d1d28), s * 0.06, 0.52, 0.15); add(SPH(0.07, P0.c), s * 0.17, 0.1, 0.1); });
    if (k === 'lapin') [-1, 1].forEach(s => add(B(0.08, 0.3, 0.05, P0.c), s * 0.07, 0.75, 0));
    else if (k === 'chat') [-1, 1].forEach(s => add(mesh(new THREE.ConeGeometry(0.06, 0.12, 4), P0.c), s * 0.1, 0.65, 0));
    else if (k === 'licorne') { add(mesh(new THREE.ConeGeometry(0.04, 0.22, 6), 0xffd84a), 0, 0.72, 0.06).rotation.x = 0.3; add(B(0.06, 0.22, 0.12, P0.c2), 0, 0.5, -0.15); }
    else if (k === 'dragon') { [-1, 1].forEach(s => { const w = add(B(0.25, 0.14, 0.03, P0.c2), s * 0.24, 0.32, -0.12); w.rotation.z = s * 0.4; }); }
    else if (k === 'pingouin') add(mesh(new THREE.ConeGeometry(0.04, 0.1, 4), 0xffa23a), 0, 0.46, 0.18).rotation.x = Math.PI / 2;
    else [-1, 1].forEach(s => add(SPH(0.06, P0.c), s * 0.13, 0.62, 0));
    if (P0.big) g.scale.setScalar(1.6);
    return g;
  }
  function buildPlushShelf() {
    const owned = Object.keys(PLUSH).filter(k => (FT().plush[k] || 0) > 0);
    if (!owned.length) return;
    const y = 2.45, z = -5.5, step = 1.15, x0 = -1.2 - (owned.length - 1) * step / 2;
    const shelf = B(Math.max(2, owned.length * step + 0.6), 0.1, 0.5, 0xd98aa8); shelf.position.set(-1.2, y, z); worldGroup.add(shelf);
    owned.forEach((k, i) => { const m = plushMesh(k); m.position.set(x0 + i * step, y + 0.05, z + 0.02); worldGroup.add(m); });
    const anchor = new THREE.Object3D(); anchor.position.set(-1.2, y, z); worldGroup.add(anchor);
    addLabel(anchor, 0.9, `🧸 Peluches de la fête ${owned.length} / ${Object.keys(PLUSH).length}`, 'portal');
  }

  /* --- construction de la fête (ou du champ vide) sur l'Île du Commerce --- */
  function fairSpot() {
    let best = null;
    const its = interactables || [], pts = (typeof portals !== 'undefined' && portals) || [];
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2;
      for (const d of [24, 20, 27, 17]) {
        const x = Math.cos(a) * d, z = Math.sin(a) * d;
        let lim = R; try { lim = edgeAt(x, z); } catch (e) { void e; }
        if (Math.hypot(x, z) > lim - 12) continue;
        let s = 0;
        colliders.forEach(c => { const q = Math.hypot(c.x - x, c.z - z); if (q < 12 + c.r) s += 12 + c.r - q; });
        its.forEach(it => { if (it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < 11) s += 6; });
        pts.forEach(p => { if (p.pos && Math.hypot(p.pos.x - x, p.pos.z - z) < 12) s += 30; });
        if (!best || s < best.s) best = {x, z, s};
      }
    }
    return best || {x: 0, z: R * 0.55};
  }
  function buildFair() {
    FAIR.built = false; FAIR.g = null; FAIR.wheel = null; FAIR.lights = []; FAIR.c = null;
    FAIR.open = fairOpen();
    const sp = fairSpot(), g = new THREE.Group(); g.position.set(sp.x, hAt(sp.x, sp.z), sp.z); g.lookAt(0, g.position.y, 0); worldGroup.add(g);
    FAIR.g = g; FAIR.c = new THREE.Vector3(sp.x, 0, sp.z);
    const toW = (lx, lz) => new THREE.Vector3(lx, 0, lz).applyQuaternion(g.quaternion).add(new THREE.Vector3(g.position.x, 0, g.position.z));
    const add = (par, m, x, y, z) => { m.position.set(x, y, z); par.add(m); return m; };
    if (!FAIR.open) {
      /* champ vide : herbe, bottes de foin et un panneau */
      add(g, B(14, 0.05, 10, 0xa8d870), 0, 0.03, 0).receiveShadow = true;
      [[-4, -2], [3, 1], [5, -3], [-2, 3]].forEach(([x, z]) => add(g, CYL(0.6, 0.6, 0.9, 0xe8c96a, 10), x, 0.45, z).rotation.z = Math.PI / 2);
      add(g, B(0.15, 1.8, 0.15, 0x6b4a2e), 0, 0.9, 4); const board = add(g, B(2.6, 1.1, 0.12, 0xf2ead2), 0, 1.8, 4.05);
      addLabel(board, 1.1, '🎡 Fête foraine : À ce week-end !', 'portal');
      const p = toW(0, 5);
      interactables.push({pos: p, r: 2.4, label: 'Lire le panneau de la fête foraine', action: () => {
        const n = daysToFair(); toast(`🎡 La fête foraine revient samedi et dimanche ! ${n ? 'Encore ' + n + ' jour' + (n > 1 ? 's' : '') + '.' : ''}`, '#ffd23f'); openPanel('fete_foire');
      }});
      return;
    }
    /* sol de la fête */
    add(g, CYL(12.5, 12.5, 0.06, 0xe8d9b0, 32), 0, 0.03, 0).receiveShadow = true;
    /* stands */
    const booth = (lx, lz, col, title, label, fn) => {
      const p = toW(lx, lz), b = new THREE.Group(); b.position.set(lx, hAt(p.x, p.z) - g.position.y, lz); g.add(b);
      add(b, B(3.2, 1.0, 1.0, 0xf2ead2), 0, 0.5, 0); add(b, B(3.3, 0.1, 1.1, col), 0, 1.02, 0);
      [-1, 1].forEach(s => add(b, B(0.12, 2.9, 0.12, 0xffffff), s * 1.55, 1.45, -0.45));
      add(b, B(3.2, 2.2, 0.08, col), 0, 1.6, -0.55);
      for (let i = 0; i < 6; i++) add(b, B(0.56, 0.1, 1.6, i % 2 ? 0xffffff : col), -1.4 + i * 0.56, 2.95, 0.15).rotation.x = 0.18;
      addLabel(b, 3.6, title, 'portal');
      colliders.push({x: p.x, z: p.z, r: 1.7});
      const f = toW(lx, lz + 1.7);
      interactables.push({pos: f, r: 2.3, label, action: fn});
      return b;
    };
    const tir = booth(-7.5, 1, 0xd1405a, '🎯 Tir à la carabine', `Jouer au tir à la carabine (${GAME_COST} $)`, () => gameOpen('tir'));
    [-0.9, 0, 0.9].forEach((x, i) => add(tir, CYL(0.22, 0.22, 0.05, [0xffffff, 0xd1405a, 0xffe27a][i], 12), x, 1.9, -0.5).rotation.x = Math.PI / 2);
    const ch = booth(-3, 3.6, 0x2f5fa8, '🥫 Chamboule-tout', `Jouer au chamboule-tout (${GAME_COST} $)`, () => gameOpen('chamb'));
    [[-0.3, 1.2], [0, 1.2], [0.3, 1.2], [-0.15, 1.5], [0.15, 1.5], [0, 1.8]].forEach(([x, y]) => add(ch, CYL(0.13, 0.13, 0.3, 0xd8d8e0, 8), x, y, 0));
    const cn = booth(3, 3.6, 0x3fae5a, '🦆 Pêche aux canards', `Jouer à la pêche aux canards (${GAME_COST} $)`, () => gameOpen('canard'));
    const ducks = [];
    for (let i = 0; i < 5; i++) { const d = new THREE.Group(); d.add(SPH(0.16, 0xffd23f)); const hd = SPH(0.1, 0xffd23f); hd.position.set(0, 0.14, 0.1); d.add(hd); cn.add(d); ducks.push(d); }
    const shop = booth(7.5, 1, 0x8a3ad8, '🎟️ Boutique des tickets', 'Échanger tes tickets de fête (peluches, chapeaux, monture)', () => openPanel('fete_foire'));
    Object.keys(PLUSH).slice(0, 4).forEach((k, i) => { const m = plushMesh(k); m.scale.multiplyScalar(0.8); m.position.set(-1.1 + i * 0.72, 1.08, 0); shop.add(m); });
    makeNPC(toW(9.8, 2.4).x, toW(9.8, 2.4).z, {skin: 0xf5c99b, shirt: 0x8a3ad8, pants: 0x1d2340, hair: 0xffc933, hat: 0xd1405a}, '🎪 Forain Gaston', () => openPanel('fete_foire'), 'Parler au forain (boutique des tickets)');
    /* grande roue */
    const wp = toW(0, -5), wg = new THREE.Group(); wg.position.set(0, hAt(wp.x, wp.z) - g.position.y, -5); g.add(wg);
    const RW = 6.2, HUB = 9.4;
    [-1, 1].forEach(s => { [-1, 1].forEach(t => { const leg = add(wg, B(0.3, HUB + 0.6, 0.3, 0xdcdce6), t * 2.2, HUB / 2, s * 0.9); leg.rotation.z = t * 0.24; leg.rotation.x = -s * 0.08; }); });
    add(wg, CYL(0.35, 0.35, 2.2, 0x888899, 10), 0, HUB, 0).rotation.x = Math.PI / 2;
    const rot = new THREE.Group(); rot.position.set(0, HUB, 0); wg.add(rot);
    rot.add(mesh(new THREE.TorusGeometry(RW, 0.14, 6, 40), 0xff5fa2));
    rot.add(mesh(new THREE.TorusGeometry(RW * 0.55, 0.1, 6, 30), 0x7ad8ff));
    for (let i = 0; i < 8; i++) { const s = B(0.12, RW * 2, 0.12, 0xffffff); s.rotation.z = i / 8 * Math.PI; rot.add(s); }
    const lights = [];
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, gl = glowSprite([0xffe27a, 0xff5fa2, 0x7ad8ff, 0x7ee0a1][i % 4], 1.1); gl.position.set(Math.cos(a) * RW, Math.sin(a) * RW, 0.2); rot.add(gl); lights.push(gl); }
    const cabins = [];
    for (let i = 0; i < 8; i++) {
      const cb = new THREE.Group(), col = [0xd1405a, 0xffc933, 0x2f5fa8, 0x3fae5a][i % 4]; wg.add(cb);
      add(cb, B(0.08, 3.0, 0.08, 0xcccccc), 0, -1.5, 0);
      add(cb, B(1.7, 0.12, 1.5, col), 0, -3.0, 0);
      [[0, -0.72, 1.7, 0.08], [0, 0.72, 1.7, 0.08]].forEach(([x, z, w, d]) => add(cb, B(w, 0.6, d, col), x, -2.68, z));
      [-0.82, 0.82].forEach(x => add(cb, B(0.08, 0.6, 1.5, col), x, -2.68, 0));
      add(cb, B(1.9, 0.12, 1.7, 0xffffff), 0, -0.25, 0);
      cabins.push(cb);
    }
    addLabel(wg, HUB + RW + 1.6, '🎡 Grande roue', 'portal');
    const wbase = toW(0, -3.2);
    colliders.push({x: toW(-2.2, -5).x, z: toW(-2.2, -5).z, r: 0.8}, {x: toW(2.2, -5).x, z: toW(2.2, -5).z, r: 0.8});
    interactables.push({pos: wbase, r: 2.4, label: `Monter dans la grande roue (${WHEEL_COST} $)`, action: () => rideStart()});
    FAIR.wheel = {wg, rot, cabins, RW, HUB, ang: 0, base: wbase};
    /* guirlandes lumineuses autour de la fête */
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3, lx = Math.cos(a) * 11.5, lz = Math.sin(a) * 11.5;
      if (lz < -2 && Math.abs(lx) < 4) continue;
      const p = toW(lx, lz), pole = add(g, B(0.14, 3.2, 0.14, 0x6b4a2e), lx, hAt(p.x, p.z) - g.position.y + 1.6, lz);
      for (let j = 0; j < 3; j++) { const gl = glowSprite([0xff5fa2, 0xffe27a, 0x7ad8ff][(i + j) % 3], 0.9); gl.position.set(0, 1.4 - j * 0.35, 0); pole.add(gl); lights.push(gl); }
    }
    FAIR.lights = lights;
    animated.push(t => {
      if (!FAIR.wheel || FAIR.wheel.rot !== rot) return;
      const n = night();
      lights.forEach((l, i) => { l.material.opacity = (0.35 + 0.65 * n) * (0.6 + 0.4 * Math.max(0, Math.sin(t * 3 + i * 0.8))); });
      ducks.forEach((d, i) => { const a = t * 1.2 + i / 5 * Math.PI * 2; d.position.set(Math.cos(a) * 1.1, 1.12 + Math.sin(t * 4 + i) * 0.03, Math.sin(a) * 0.3); d.rotation.y = -a; });
    });
    FAIR.built = true;
  }
  /* la roue tourne et les nacelles restent droites */
  function wheelTick(dt) {
    const Wh = FAIR.wheel; if (!Wh) return;
    Wh.ang += dt * Math.PI * 2 / 36; Wh.rot.rotation.z = Wh.ang;
    Wh.cabins.forEach((cb, i) => { const th = Wh.ang + i / 8 * Math.PI * 2; cb.position.set(Math.sin(th) * Wh.RW, Wh.HUB - Math.cos(th) * Wh.RW, 0); });
  }
  /* petite musique de manège (valse) quand on est près de la fête */
  const MEL = [72, 76, 79, 76, 77, 74, 71, 74, 72, 76, 79, 84, 83, 79, 77, 74, 72, 76, 79, 76, 77, 81, 79, 77, 76, 74, 72, 71, 72, 0, 0, 0];
  const BAS = [48, 55, 55, 50, 55, 55, 43, 50, 50, 48, 55, 55];
  function fairMusic(dt) {
    if (!FAIR.built || !FAIR.open || !FAIR.c || typeof actx === 'undefined' || !actx || (typeof AU !== 'undefined' && AU.mute)) return;
    const d = Math.hypot(player.pos.x - FAIR.c.x, player.pos.z - FAIR.c.z); if (d > 24) return;
    FAIR.musT -= dt; if (FAIR.musT > 0) return; FAIR.musT += 0.24; if (FAIR.musT < -0.5) FAIR.musT = 0.24;
    const v = 0.05 * Math.max(0, 1 - d / 24), i = FAIR.musI++;
    const m = MEL[i % MEL.length]; if (m) { try { tone(mtof(m), 0.22, {type: 'square', vol: v * 0.5, filter: 2400}); tone(mtof(m + 12), 0.18, {type: 'triangle', vol: v * 0.3}); } catch (e) { void e; } }
    if (i % 3 === 0) { try { tone(mtof(BAS[Math.floor(i / 3) % BAS.length]), 0.3, {type: 'triangle', vol: v * 0.8}); } catch (e) { void e; } }
  }

  /* --- grande roue : on monte dans une nacelle, la caméra voit l'île d'en haut --- */
  const RIDE = {on: false, cab: 0, a0: 0, el: null, F: new THREE.Vector3(), tmp: new THREE.Vector3()};
  function rideStart() {
    if (!FAIR.wheel || RIDE.on || mgOpen) return;
    if (player.riding) { toast('Descends de ta monture pour monter dans la grande roue (touche R)', '#ff9a8b'); return; }
    if (!pay(WHEEL_COST, 'la grande roue')) return;
    const Wh = FAIR.wheel; let best = 0, bd = 9;
    for (let i = 0; i < 8; i++) { const th = (((Wh.ang + i / 8 * Math.PI * 2) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), dd = Math.min(th, Math.PI * 2 - th); if (dd < bd) { bd = dd; best = i; } }
    RIDE.on = true; RIDE.cab = best; RIDE.a0 = Wh.ang; mgOpen = true; atkHeld = false; Object.keys(keys).forEach(k => { keys[k] = false; });
    const el = document.createElement('div'); el.id = 'fete_ride';
    el.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:30;background:rgba(29,35,64,.85);color:#fff;border-radius:14px;padding:8px 14px;display:flex;gap:10px;align-items:center;font-weight:700';
    el.innerHTML = '<span>🎡 Tu es dans la grande roue ! Admire la vue.</span><button class="btn alt" id="fete_rideOff">Descendre (Échap)</button>';
    document.body.appendChild(el); el.querySelector('#fete_rideOff').onclick = () => rideEnd(false);
    RIDE.el = el; FT().tours++; persist(); sfx('open', 0.2);
  }
  function rideEnd(full) {
    if (!RIDE.on) return;
    RIDE.on = false; mgOpen = false;
    if (RIDE.el) { RIDE.el.remove(); RIDE.el = null; }
    if (full) addTickets(2, 'tour de grande roue'); else toast('🎡 Tu es descendu de la grande roue', '#c9bfff');
  }
  function rideTick() {
    if (!RIDE.on) return;
    if (!FAIR.wheel || !running) { rideEnd(false); return; }
    if (FAIR.wheel.ang - RIDE.a0 >= Math.PI * 2) rideEnd(true);
  }
  {
    const prevRender = renderer.render.bind(renderer);
    renderer.render = (sc, cam) => {
      if (RIDE.on && cam === camera && FAIR.wheel) {
        try {
          const cb = FAIR.wheel.cabins[RIDE.cab]; cb.updateMatrixWorld(true);
          const F = cb.localToWorld(RIDE.F.set(0, -2.95, 0));
          playerGroup.position.copy(F);
          const tc = RIDE.tmp.set(-F.x, 0, -F.z); const len = tc.length() || 1; tc.multiplyScalar(1 / len);
          camera.position.set(F.x - tc.x * 7, F.y + 4.5, F.z - tc.z * 7);
          camera.lookAt(F.x + tc.x * 22, Math.max(0, F.y - 9), F.z + tc.z * 22);
          if (typeof skyDome !== 'undefined' && skyDome) skyDome.position.copy(camera.position);
        } catch (e) { void e; }
      }
      return prevRender(sc, cam);
    };
  }

  /* --- les 3 jeux de stand (fenêtre avec un dessin, comme le billard) --- */
  let OV = null;
  const GAMES = {
    tir: {
      name: '🎯 Tir à la carabine', help: 'Vise avec la souris (ou le doigt) et clique ou appuie sur E pour tirer. 12 plombs, 20 secondes. Les petites cibles rapides valent plus !',
      reset(g) { g.t = 20; g.ammo = 12; g.score = 0; g.shots = []; g.tg = []; [[80, 170, 30, 15], [165, -120, 20, 20], [250, 80, 10, 25]].forEach(([y, v, pts, r], row) => { for (let i = 0; i < 4; i++) g.tg.push({x: i * 160 + row * 50, y, v, pts, r, hit: 0}); }); },
      step(g, dt) {
        g.t -= dt;
        g.tg.forEach(o => { o.x += o.v * dt; if (o.x > 640) o.x -= 680; if (o.x < -40) o.x += 680; if (o.hit > 0) { o.hit -= dt; if (o.hit <= 0) o.hit = 0; } });
        g.shots.forEach(s => { s.t -= dt; }); g.shots = g.shots.filter(s => s.t > 0);
        if (g.t <= 0 || (g.ammo <= 0 && !g.shots.length)) g.over = true;
      },
      shoot(g, p) {
        if (g.ammo <= 0) return; g.ammo--; sfx('hit', 0.05);
        const o = g.tg.find(q => !q.hit && Math.hypot(q.x - p.x, q.y - p.y) < q.r + 3);
        g.shots.push({x: p.x, y: p.y, t: 0.5, ok: !!o});
        if (o) { o.hit = 1.2; g.score += o.pts; sfx('coin', 0.05); }
      },
      draw(g, x) {
        x.fillStyle = '#3a1830'; x.fillRect(0, 0, 600, 340);
        for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#8b1a3a' : '#a8284a'; x.fillRect(i * 50, 0, 50, 26); }
        [80, 165, 250].forEach(y => { x.fillStyle = '#6b4a2e'; x.fillRect(0, y + 28, 600, 8); });
        g.tg.forEach(o => {
          if (o.hit) { x.fillStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.arc(o.x, o.y + (1.2 - o.hit) * 30, o.r * 0.6, 0, 7); x.fill(); return; }
          x.fillStyle = '#6b4a2e'; x.fillRect(o.x - 2, o.y, 4, 30);
          [[1, '#ffffff'], [0.7, '#d1405a'], [0.4, '#ffffff'], [0.18, '#d1405a']].forEach(([k, c]) => { x.fillStyle = c; x.beginPath(); x.arc(o.x, o.y, o.r * k, 0, 7); x.fill(); });
        });
        g.shots.forEach(s => { x.fillStyle = s.ok ? '#ffe27a' : '#222'; x.beginPath(); x.arc(s.x, s.y, s.ok ? 10 * s.t * 2 : 3, 0, 7); x.fill(); });
        hudTxt(x, `Points : ${g.score}   Plombs : ${g.ammo}   Temps : ${Math.max(0, Math.ceil(g.t))} s`);
      },
      tickets: g => g.score > 0 ? Math.max(1, Math.round(g.score / 30)) : 0,
      res: g => `${g.score} points`
    },
    chamb: {
      name: '🥫 Chamboule-tout', help: 'La flèche monte et descend : clique ou appuie sur E pour lancer la balle au bon moment. 3 balles pour faire tomber les 6 boîtes !',
      reset(g) {
        g.balls = 3; g.ball = null; g.wait = 0; g.cans = [];
        const pos = [[0, 0], [1, 0], [2, 0], [0.5, 1], [1.5, 1], [1, 2]];
        pos.forEach(([c, r]) => g.cans.push({x: 432 + c * 38, y: 250 - r * 42 - 42, w: 32, h: 40, st: 1, vx: 0, vy: 0, a: 0, va: 0, row: r, col: c}));
      },
      ang: () => (Math.sin(performance.now() / 1000 * 2.2) * 0.5 + 0.5) * 0.75,
      step(g, dt) {
        const b = g.ball;
        if (b) {
          b.vy += 500 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
          g.cans.forEach(c => {
            const nx = Math.max(c.x, Math.min(b.x, c.x + c.w)), ny = Math.max(c.y, Math.min(b.y, c.y + c.h));
            if (Math.hypot(b.x - nx, b.y - ny) < 9 && !c.hitBy) { c.hitBy = 1; c.st = 0; c.vx = b.vx * 0.5 + 40 + Math.random() * 60; c.vy = Math.min(-80, b.vy * 0.3 - 120); c.va = (Math.random() - 0.3) * 10; b.vx *= 0.6; sfx('heavy', 0.03); }
          });
          if (b.y > 360 || b.x > 620) g.ball = null;
        }
        /* une boîte sans support tombe aussi */
        g.cans.forEach(c => {
          if (c.st && c.row > 0) { const sup = g.cans.filter(o => o.row === c.row - 1 && Math.abs(o.col - c.col) === 0.5); if (sup.some(o => !o.st)) { c.st = 0; c.vx = (Math.random() - 0.5) * 120; c.vy = -40; c.va = (Math.random() - 0.5) * 8; } }
          if (!c.st) { c.vy += 600 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt; }
        });
        if (!g.ball && g.balls <= 0) { g.wait += dt; if (g.wait > 1.4) g.over = true; }
        if (g.cans.every(c => !c.st)) { g.wait += dt; if (g.wait > 1.2) g.over = true; }
      },
      shoot(g) {
        if (g.ball || g.balls <= 0) return; g.balls--;
        const a = this.ang(); g.ball = {x: 60, y: 280, vx: Math.cos(a) * 700, vy: -Math.sin(a) * 700}; sfx('swing', 0.05);
      },
      draw(g, x) {
        x.fillStyle = '#1d2e5a'; x.fillRect(0, 0, 600, 340); x.fillStyle = '#27407a'; for (let i = 0; i < 12; i++) if (i % 2) x.fillRect(i * 50, 0, 50, 340);
        x.fillStyle = '#6b4a2e'; x.fillRect(410, 250, 140, 14); x.fillRect(470, 264, 20, 76);
        g.cans.forEach(c => { x.save(); x.translate(c.x + c.w / 2, c.y + c.h / 2); x.rotate(c.a); x.fillStyle = '#d8d8e0'; x.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); x.fillStyle = ['#d1405a', '#2f5fa8', '#3fae5a'][(c.row + Math.round(c.col * 2)) % 3]; x.fillRect(-c.w / 2, -c.h / 4, c.w, c.h / 2); x.restore(); });
        if (!g.ball && g.balls > 0 && !g.over) { const a = this.ang(); x.strokeStyle = '#ffe27a'; x.lineWidth = 4; x.beginPath(); x.moveTo(60, 280); x.lineTo(60 + Math.cos(a) * 90, 280 - Math.sin(a) * 90); x.stroke(); }
        x.fillStyle = '#ffffff'; x.beginPath(); x.arc(g.ball ? g.ball.x : 60, g.ball ? g.ball.y : 280, 8, 0, 7); x.fill();
        hudTxt(x, `Balles : ${g.balls}   Boîtes tombées : ${g.cans.filter(c => !c.st).length} / 6`);
      },
      tickets: g => { const n = g.cans.filter(c => !c.st).length; return n + (n >= 6 ? 6 : 0); },
      res: g => `${g.cans.filter(c => !c.st).length} boîte(s) sur 6`
    },
    canard: {
      name: '🦆 Pêche aux canards', help: 'Les canards tournent dans la rivière. Clique ou appuie sur E pour baisser la canne quand un canard passe sous l’hameçon. Le canard doré vaut 3 points ! 20 secondes.',
      reset(g) { g.t = 20; g.pts = 0; g.dip = 0; g.cd = 0; g.ang = 0; g.ducks = []; for (let i = 0; i < 8; i++) g.ducks.push({o: i / 8 * Math.PI * 2, gold: i === 3, up: 0}); },
      pos(g, d) { const a = g.ang + d.o; return {x: 300 + Math.cos(a) * 220, y: 175 + Math.sin(a) * 95}; },
      step(g, dt) {
        g.t -= dt; g.ang += dt * (0.55 + (20 - g.t) * 0.02); g.dip = Math.max(0, g.dip - dt); g.cd = Math.max(0, g.cd - dt);
        g.ducks.forEach(d => { if (d.up > 0) { d.up -= dt; if (d.up <= 0) { d.up = 0; d.gold = Math.random() < 0.15; } } });
        if (g.t <= 0) g.over = true;
      },
      shoot(g) {
        if (g.cd > 0) return; g.cd = 0.45; g.dip = 0.3; sfx('splash', 0.05);
        const d = g.ducks.find(q => !q.up && (() => { const p = this.pos(g, q); return Math.abs(p.x - 300) < 24 && p.y > 230; })());
        if (d) { d.up = 2; g.pts += d.gold ? 3 : 1; sfx(d.gold ? 'chest' : 'coin', 0.05); }
      },
      draw(g, x) {
        x.fillStyle = '#2f6a3a'; x.fillRect(0, 0, 600, 340);
        x.strokeStyle = '#3aa8e6'; x.lineWidth = 46; x.beginPath(); x.ellipse(300, 175, 220, 95, 0, 0, 7); x.stroke();
        x.strokeStyle = '#7ad8ff'; x.lineWidth = 2; x.beginPath(); x.ellipse(300, 175, 220, 95, 0, 0, 7); x.stroke();
        g.ducks.forEach(d => {
          const p = this.pos(g, d), y = p.y - (d.up ? (2 - d.up) * 80 : 0); if (d.up && y < -30) return;
          x.fillStyle = d.gold ? '#ffb300' : '#ffd23f'; x.beginPath(); x.ellipse(p.x, y, 16, 11, 0, 0, 7); x.fill();
          x.beginPath(); x.arc(p.x + 9, y - 10, 8, 0, 7); x.fill(); x.fillStyle = '#ff8a2a'; x.fillRect(p.x + 15, y - 11, 8, 4); x.fillStyle = '#1d1d28'; x.fillRect(p.x + 10, y - 13, 3, 3);
          if (d.gold) { x.fillStyle = '#fff'; x.font = 'bold 10px sans-serif'; x.textAlign = 'center'; x.fillText('★', p.x - 3, y + 4); }
        });
        const hy = 252 + (g.dip ? 14 : 0);
        x.strokeStyle = '#6b4a2e'; x.lineWidth = 5; x.beginPath(); x.moveTo(420, 40); x.lineTo(300, 60); x.stroke();
        x.strokeStyle = '#ffffff'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(300, 60); x.lineTo(300, hy); x.stroke();
        x.strokeStyle = '#c0c0c0'; x.lineWidth = 3; x.beginPath(); x.arc(300, hy + 6, 6, 0, Math.PI); x.stroke();
        hudTxt(x, `Points : ${g.pts}   Temps : ${Math.max(0, Math.ceil(g.t))} s`);
      },
      tickets: g => Math.min(14, Math.round(g.pts * 0.7)),
      res: g => `${g.pts} point(s)`
    }
  };
  function hudTxt(x, s) { x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, 312, 600, 28); x.fillStyle = '#fff'; x.font = 'bold 15px sans-serif'; x.textAlign = 'left'; x.fillText(s, 10, 331); }
  function gameOpen(kind) {
    if (OV || mgOpen) return;
    const G0 = GAMES[kind]; if (!G0) return;
    mgOpen = true; atkHeld = false; Object.keys(keys).forEach(k => { keys[k] = false; });
    const wrap = document.createElement('div'); wrap.id = 'fete_game';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(20,24,48,.6);padding:12px;touch-action:none';
    wrap.innerHTML = `<div class="card" style="padding:12px;max-width:100%;display:flex;flex-direction:column;gap:8px;align-items:center"><b style="font-size:20px">${G0.name}</b><small id="fete_gInfo" style="text-align:center;max-width:600px">${G0.help}</small><canvas id="fete_gCv" width="600" height="340" style="max-width:100%;border-radius:12px;border:3px solid var(--ink);cursor:crosshair;touch-action:none"></canvas><div class="row" style="gap:8px"><button class="btn green" id="fete_gPlay">Jouer (${GAME_COST} $)</button><button class="btn alt" id="fete_gClose">Fermer (Échap)</button></div></div>`;
    document.body.appendChild(wrap);
    const cv = wrap.querySelector('#fete_gCv'), x = cv.getContext('2d'), info = wrap.querySelector('#fete_gInfo'), play = wrap.querySelector('#fete_gPlay');
    const g = {over: false}; G0.reset(g);
    OV = {kind: 'game', wrap, g, G0, st: 'idle', mx: 300, my: 170, raf: 0, last: performance.now()};
    const pos = e => { const r = cv.getBoundingClientRect(); return {x: (e.clientX - r.left) * 600 / r.width, y: (e.clientY - r.top) * 340 / r.height}; };
    cv.addEventListener('pointermove', e => { const p = pos(e); OV.mx = p.x; OV.my = p.y; });
    cv.addEventListener('pointerdown', e => { e.preventDefault(); const p = pos(e); OV.mx = p.x; OV.my = p.y; ovShoot(); });
    play.onclick = () => {
      if (OV.st === 'play') return;
      if (!pay(GAME_COST, 'jouer')) return;
      g.over = false; G0.reset(g); OV.st = 'play'; play.disabled = true; info.textContent = G0.help;
    };
    wrap.querySelector('#fete_gClose').onclick = ovClose;
    const loop = t => {
      if (!OV || OV.wrap !== wrap) return;
      const dt = Math.min(0.05, (t - OV.last) / 1000); OV.last = t;
      if (OV.st === 'play') {
        G0.step(g, dt);
        if (g.over) {
          OV.st = 'end'; play.disabled = false; play.textContent = `Rejouer (${GAME_COST} $)`;
          const n = G0.tickets(g), F = FT(); F.jeux++;
          const sc = kind === 'tir' ? g.score : kind === 'canard' ? g.pts : g.cans.filter(c => !c.st).length;
          const rec = sc > (F.best[kind] || 0); if (rec) F.best[kind] = sc;
          persist();
          info.textContent = `Fini : ${G0.res(g)} ! ${n ? 'Tu gagnes ' + n + ' ticket' + (n > 1 ? 's' : '') + ' de fête.' : 'Pas de ticket cette fois, retente ta chance !'}${rec ? ' Nouveau record !' : ''}`;
          if (n) { addTickets(n, ''); sfx('level', 0.1); } else sfx('error');
          try { achCheck(); } catch (e) { void e; }
        }
      }
      G0.draw(g, x);
      if (G0 === GAMES.tir && OV.st === 'play') { x.strokeStyle = '#ffe27a'; x.lineWidth = 2; x.beginPath(); x.arc(OV.mx, OV.my, 12, 0, 7); x.moveTo(OV.mx - 18, OV.my); x.lineTo(OV.mx + 18, OV.my); x.moveTo(OV.mx, OV.my - 18); x.lineTo(OV.mx, OV.my + 18); x.stroke(); }
      if (OV.st !== 'play') { x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 130, 600, 60); x.fillStyle = '#fff'; x.font = 'bold 20px sans-serif'; x.textAlign = 'center'; x.fillText(OV.st === 'idle' ? `Appuie sur « Jouer » (${GAME_COST} $)` : 'Partie finie ! Rejoue pour gagner plus de tickets', 300, 167); }
      OV.raf = requestAnimationFrame(loop);
    };
    OV.raf = requestAnimationFrame(loop);
  }
  function ovShoot() { if (!OV || OV.kind !== 'game' || OV.st !== 'play') return; OV.G0.shoot(OV.g, {x: OV.mx, y: OV.my}); }
  function ovClose() {
    if (!OV) return;
    cancelAnimationFrame(OV.raf || 0); OV.wrap.remove(); OV = null; mgOpen = false; sfx('close', 0.1);
  }

  /* touches pendant les jeux, la grande roue et les instruments (avant les touches du jeu) */
  window.addEventListener('keydown', ev => {
    if (!OV && !RIDE.on) return;
    if (typing(ev)) return;
    const k = (ev.key || '').toLowerCase();
    if (RIDE.on && !OV) { if (k === 'escape') { rideEnd(false); ev.preventDefault(); ev.stopImmediatePropagation(); } return; }
    if (k === 'escape') ovClose();
    else if (OV.kind === 'game' && (k === 'e' || k === ' ')) { if (!ev.repeat) ovShoot(); }
    else if (OV.kind === 'instr' && /^[1-8]$/.test(k)) { if (!ev.repeat) instrPlay(OV.ins, +k - 1); }
    else return;
    ev.preventDefault(); ev.stopImmediatePropagation();
  }, true);

  /* --- panneau de la fête : infos, boutique des tickets --- */
  PANELS.fete_foire = {
    title: () => '🎡 Fête foraine',
    html: () => {
      const F = FT(), open = fairOpen();
      let h = item(open ? '🎉 La fête foraine est ouverte !' : '🌙 La fête est fermée aujourd’hui', open
        ? 'Elle est sur l’Île du Commerce tout le week-end : tir à la carabine, chamboule-tout, pêche aux canards et grande roue. Chaque jeu coûte ' + GAME_COST + ' $ et donne des tickets de fête.'
        : `Elle revient samedi et dimanche sur l’Île du Commerce (encore ${daysToFair()} jour${daysToFair() > 1 ? 's' : ''}). Tu peux quand même utiliser tes tickets ici.`);
      h += `<div class="row" style="gap:6px;flex-wrap:wrap">${worldId !== 'commerce' ? btn('fete_aller', '⛵ Aller à l’Île du Commerce', '', 'green') : ''}</div>`;
      h += item(`🎟️ Tu as ${fmt(F.tickets)} ticket${F.tickets > 1 ? 's' : ''} de fête`, `Records : tir ${F.best.tir || 0} pts · chamboule-tout ${F.best.chamb || 0}/6 · canards ${F.best.canard || 0} pts · ${F.tours} tour(s) de grande roue`);
      h += '<b>🧸 Peluches (elles s’affichent sur une étagère de ton salon)</b><div class="bgrid">';
      Object.entries(PLUSH).forEach(([k, p]) => { const n = F.plush[k] || 0; h += item(`${p.ico} ${p.name}`, `${p.price} tickets${n ? ' · tu en as ' + n : ''}`, btn('fete_buy', 'Gagner', ` data-t="plush" data-k="${k}"`, F.tickets >= p.price ? '' : 'alt')); });
      h += '</div><b>🎩 Chapeaux (sur ta tête)</b><div class="bgrid">';
      Object.entries(HATS).forEach(([k, p]) => {
        const own = F.hats[k], worn = F.hat === k;
        h += item(`${p.ico} ${p.name}`, own ? (worn ? 'Sur ta tête !' : 'À toi') : `${p.price} tickets`, own ? btn('fete_hat', worn ? 'Enlever' : 'Mettre', ` data-k="${k}"`, worn ? 'alt' : 'green') : btn('fete_buy', 'Gagner', ` data-t="hat" data-k="${k}"`, F.tickets >= p.price ? '' : 'alt'));
      });
      h += '</div><b>🐴 Monture spéciale</b>';
      const mt = fairMountType(), MN = MOUNTS[mt];
      h += item(`🎠 ${MN ? MN.name : 'Monture'} de la fête`, `${MOUNT_PRICE} tickets · ${MN && MN.perk ? MN.perk : ''}${F.mount ? ' · déjà gagnée ' + F.mount + ' fois' : ''}`, btn('fete_buy', 'Gagner', ' data-t="mount" data-k="m"', F.tickets >= MOUNT_PRICE ? '' : 'alt'));
      return h;
    }
  };
  ACTS.fete_aller = () => {
    const w = WORLDS.commerce; if (!w) return;
    if (S.level < (w.req || 1)) { toast(`Niveau ${w.req} requis pour l’Île du Commerce`, '#ff9a8b'); return; }
    closePanel(); travel('commerce', 'center', w.name);
  };
  ACTS.fete_buy = b => {
    const F = FT(), t = b.dataset.t, k = b.dataset.k;
    const def = t === 'plush' ? PLUSH[k] : t === 'hat' ? HATS[k] : t === 'mount' ? {name: 'monture', price: MOUNT_PRICE} : null;
    if (!def) return;
    if (t === 'hat' && F.hats[k]) return;
    if (F.tickets < def.price) { toast(`Il te faut ${def.price} tickets (tu en as ${F.tickets}). Joue aux stands de la fête !`, '#ff9a8b'); sfx('error'); return; }
    if (t === 'mount') {
      const bi = addMount(fairMountType()); if (bi < 0) { toast('Ton écurie est pleine : libère une place (touche B)', '#ff9a8b'); return; }
      F.mount++; toast(`🎠 Nouvelle monture : ${MOUNTS[fairMountType()].name} ! Va la voir dans l’écurie (B)`, '#7ee0a1');
    } else if (t === 'plush') { F.plush[k] = (F.plush[k] || 0) + 1; toast(`${def.ico} ${def.name} gagné ! Il t’attend sur l’étagère de ton salon.`, '#7ee0a1'); }
    else { F.hats[k] = 1; F.hat = k; hatSync(); toast(`${def.ico} ${def.name} gagné et mis sur ta tête !`, '#7ee0a1'); }
    F.tickets -= def.price; sfx('chest', 0.2); persist(); renderPanel();
    try { achCheck(); } catch (e) { void e; }
  };
  ACTS.fete_hat = b => { const F = FT(), k = b.dataset.k; if (!F.hats[k]) return; F.hat = F.hat === k ? null : k; persist(); hatSync(); sfx('item', 0.2); renderPanel(); };

  CMDS['/foire'] = () => openPanel('fete_foire');
  CMDS['/foireici'] = () => {
    if (!adminOk()) return;
    FAIR.force = !FAIR.force;
    log(`Admin : fête foraine ${FAIR.force ? 'forcée ouverte' : 'remise au calendrier normal'}.`, '#c9bfff');
    if (worldId === 'commerce') { const pos = player.pos.clone(), r0 = player.rot; buildWorld(worldId); player.pos.copy(pos); player.rot = r0; }
    else if (FAIR.force && WORLDS.commerce) travel('commerce', 'center', WORLDS.commerce.name);
  };
  CMDS['/foiretickets'] = () => { if (!adminOk()) return; FT().tickets += 100; persist(); log('Admin : +100 tickets de fête.', '#c9bfff'); rer('fete_foire'); };

  /* =========================================================
     2. CHASSE AUX FANTÔMES (nuits de pleine lune)
     ========================================================= */
  const SYN = 29.530588853 * 864e5, NEW0 = Date.UTC(2000, 0, 6, 18, 14);
  const moonPhase = ms => ((((ms - NEW0) / SYN) % 1) + 1) % 1;
  const fullMoonDay = ms => Math.abs(moonPhase(ms) - 0.5) * 29.530588853 <= 1.5;
  const nextFull = ms => ms + ((0.5 - moonPhase(ms) + 1) % 1) * SYN;
  const moonIco = ms => ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'][Math.round(moonPhase(ms) * 8) % 8];
  const GH = {force: false, list: [], wid: null, spawned: false, lamp: null, chk: 0};
  const ghostNight = () => GH.force || (fullMoonDay(now()) && night() > 0.5);
  const NIGHT_MAX = 30;
  const GHOSTS = {
    drap: {name: 'Fantôme en drap', ico: '👻', c: 0xffffff, w: 50, m: 1},
    feufollet: {name: 'Feu follet bleu', ico: '🔵', c: 0x7ad8ff, w: 25, m: 1.5},
    citrouille: {name: 'Fantôme citrouille', ico: '🎃', c: 0xff9a3d, w: 12, m: 2},
    chevalier: {name: 'Chevalier spectral', ico: '🛡️', c: 0x9fb8ff, w: 7, m: 3},
    dame: {name: 'Dame blanche', ico: '🌫️', c: 0xe6e0ff, w: 4, m: 5},
    roi: {name: 'Roi des fantômes', ico: '👑', c: 0xc77dff, w: 1.6, m: 10},
    arcenciel: {name: 'Fantôme arc-en-ciel', ico: '🌈', c: 0xff7ad8, w: 0.5, m: 25}
  };
  const LAMP_PRICE = () => 300 + lv() * 5;
  const ghostGold = k => Math.round((30 + lv() * 6) * GHOSTS[k].m);
  function pickGhost() { let tot = 0; Object.values(GHOSTS).forEach(g => { tot += g.w; }); let v = Math.random() * tot; for (const [k, g] of Object.entries(GHOSTS)) { if (v < g.w) return k; v -= g.w; } return 'drap'; }
  function ghostMesh(k) {
    const D = GHOSTS[k], g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({color: D.c, transparent: true, opacity: 0.55, depthWrite: false});
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), mat); body.scale.set(1, 1.2, 1); g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 14, 1, true), mat); tail.rotation.x = Math.PI; tail.position.y = -0.75; g.add(tail);
    [-1, 1].forEach(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({color: 0x1d1d28})); e.position.set(s * 0.18, 0.15, 0.48); g.add(e); });
    if (k === 'roi') { const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 8), new THREE.MeshBasicMaterial({color: 0xffc933})); cr.position.y = 0.72; g.add(cr); }
    if (k === 'citrouille') { const p = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({color: 0xff7a1a})); p.position.y = 0.75; p.scale.y = 0.8; g.add(p); }
    if (k === 'chevalier') { const h = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.7), new THREE.MeshBasicMaterial({color: 0x9fb8ff, transparent: true, opacity: 0.6})); h.position.y = 0.45; g.add(h); }
    const gl = glowSprite(D.c, 3.2); g.add(gl);
    g.userData.mat = mat; g.userData.gl = gl;
    return g;
  }
  function ghostSpawn(n) {
    if (!outdoorOk()) return 0;
    let made = 0;
    for (let i = 0; i < n; i++) {
      const p = freeSpot(Math.random, 8, Math.max(10, R - 5), [{x: player.pos.x, z: player.pos.z, r: 10}]); if (!p) continue;
      const k = pickGhost(), m = ghostMesh(k); m.position.set(p.x, hAt(p.x, p.z) + 1.6, p.z); worldGroup.add(m);
      const o = {k, m, x: p.x, z: p.z, tx: p.x, tz: p.z, t: Math.random() * 9, it: null};
      o.it = {pos: new THREE.Vector3(p.x, 0, p.z), r: 2.6, label: `Attraper ${GHOSTS[k].name} (touche E)`, action: () => ghostCatch(o)};
      interactables.push(o.it); GH.list.push(o); made++;
    }
    return made;
  }
  function ghostRemove(o, poof) {
    if (o.m.parent) o.m.parent.remove(o.m);
    const i = interactables.indexOf(o.it); if (i >= 0) interactables.splice(i, 1);
    GH.list = GH.list.filter(q => q !== o);
    if (poof) { try { sparks(o.m.position.clone(), GHOSTS[o.k].c, 14, 1.5); } catch (e) { void e; } }
  }
  function ghostCatch(o) {
    const F = FT();
    if (!F.lanterne) { toast('Il te faut une lanterne pour attraper les fantômes (/fantomes)', '#ff9a8b'); sfx('error'); return; }
    if (F.nuit.d !== parisKey()) F.nuit = {d: parisKey(), n: 0};
    if (F.nuit.n >= NIGHT_MAX && !GH.force) { toast('Ta lanterne est fatiguée : reviens à la prochaine pleine lune !', '#ff9a8b'); return; }
    ghostRemove(o, true);
    F.ghosts[o.k] = (F.ghosts[o.k] || 0) + 1; F.fantomes++; F.nuit.n++;
    const gold = ghostGold(o.k); S.gold += gold; persist(); hud();
    sfx(GHOSTS[o.k].m >= 5 ? 'special' : 'magic', 0.2);
    toast(`${GHOSTS[o.k].ico} ${GHOSTS[o.k].name} attrapé ! +${fmt(gold)} $`, GHOSTS[o.k].m >= 5 ? '#ffd23f' : '#c9bfff');
    try { achCheck(); } catch (e) { void e; }
    rer('fete_fantomes');
  }
  function ghostTick(dt) {
    if (GH.wid !== worldId) return;
    const on = ghostNight() && running;
    if (!on) { if (GH.list.length) GH.list.slice().forEach(o => ghostRemove(o, true)); return; }
    if (!GH.spawned && outdoorOk() && !voyage) { GH.spawned = true; if (ghostSpawn(3 + Math.floor(Math.random() * 3))) toast('👻 Pleine lune : des fantômes se cachent ici ! Prends ta lanterne (E pour les attraper)', '#c9bfff'); }
    const F = FT(), lamp = F.lanterne;
    GH.list.forEach(o => {
      o.t += dt;
      const dx = o.x - player.pos.x, dz = o.z - player.pos.z, d = Math.hypot(dx, dz) || 0.01;
      let sp = 1.2;
      if (d < 7) { sp = lamp && d < 4 ? 1.6 : 4.2; o.tx = o.x + dx / d * 6; o.tz = o.z + dz / d * 6; }
      else if (Math.hypot(o.tx - o.x, o.tz - o.z) < 0.5) { const a = Math.random() * Math.PI * 2; o.tx = o.x + Math.cos(a) * 6; o.tz = o.z + Math.sin(a) * 6; }
      let lim = R - 4; try { lim = edgeAt(o.tx, o.tz) - 4; } catch (e) { void e; }
      const td = Math.hypot(o.tx, o.tz); if (td > lim) { o.tx *= lim / td; o.tz *= lim / td; }
      const mx = o.tx - o.x, mz = o.tz - o.z, md = Math.hypot(mx, mz);
      if (md > 0.05) { const st = Math.min(md, sp * dt); o.x += mx / md * st; o.z += mz / md * st; o.m.rotation.y = Math.atan2(mx, mz); }
      o.m.position.set(o.x, hAt(o.x, o.z) + 1.5 + Math.sin(o.t * 2) * 0.3, o.z);
      o.it.pos.set(o.x, 0, o.z);
      const mt = o.m.userData.mat; mt.opacity = 0.35 + 0.25 * Math.sin(o.t * 3);
      if (o.k === 'arcenciel') { mt.color.setHSL((o.t * 0.2) % 1, 0.9, 0.7); o.m.userData.gl.material.color.copy(mt.color); }
    });
  }
  /* lanterne dans la main du joueur pendant les nuits de fantômes */
  function lampSync() {
    const want = !!(S && S.fete && S.fete.lanterne && ghostNight() && running);
    if (want && !GH.lamp) {
      const g = new THREE.Group(); g.add(B(0.18, 0.24, 0.18, 0x3a3a52)); const gl = glowSprite(0xffd27a, 1.6); g.add(gl);
      const lt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.12), new THREE.MeshBasicMaterial({color: 0xffe9a8})); g.add(lt);
      g.position.set(0.7, 1.1, 0.35); P.g.add(g); GH.lamp = g;
    } else if (!want && GH.lamp) { if (GH.lamp.parent) GH.lamp.parent.remove(GH.lamp); GH.lamp = null; }
  }
  PANELS.fete_fantomes = {
    title: () => '👻 Chasse aux fantômes',
    html: () => {
      const F = FT(), t = now(), full = fullMoonDay(t), nx = nextFull(t), on = ghostNight();
      if (F.nuit.d !== parisKey()) F.nuit = {d: parisKey(), n: 0};
      const nd = new Date(nx), dstr = nd.toLocaleDateString('fr-FR', {weekday: 'long', day: 'numeric', month: 'long'});
      let h = item(`${moonIco(t)} ${on ? 'Les fantômes sont de sortie !' : full ? 'C’est la pleine lune : attends la nuit !' : 'Pas de pleine lune en ce moment'}`,
        on ? 'Va dehors dans n’importe quel monde : des fantômes brillants se cachent. Approche-toi avec ta lanterne et appuie sur E pour les attraper. Sans lanterne, ils s’enfuient trop vite !'
          : full ? 'Les fantômes sortent la nuit (dans le jeu) pendant les jours de pleine lune.' : `Prochaine pleine lune : ${dstr}. Les fantômes sortent la nuit, pendant 3 jours autour de la pleine lune.`);
      h += F.lanterne ? item('🏮 Ta lanterne', `Elle éclaire les fantômes et les ralentit. Ce soir : ${F.nuit.n} / ${NIGHT_MAX} fantômes attrapés.`)
        : item('🏮 Lanterne magique', `Indispensable pour attraper les fantômes. Prix : ${fmt(LAMP_PRICE())} $ (une seule fois).`, btn('fete_lampe', 'Acheter', '', 'green'));
      const all = Object.keys(GHOSTS), got = all.filter(k => F.ghosts[k]).length;
      h += `<b>Collection : ${got} / ${all.length} fantômes · ${fmt(F.fantomes)} attrapés en tout</b><div class="bgrid">`;
      all.forEach(k => { const G = GHOSTS[k], n = F.ghosts[k] || 0; h += n ? item(`${G.ico} ${G.name}`, `× ${n} · ${fmt(ghostGold(k))} $ par fantôme${G.m >= 5 ? ' · rare !' : ''}`) : item('❔ ???', G.m >= 5 ? 'Un fantôme très rare…' : 'Pas encore attrapé'); });
      h += '</div>';
      return h;
    }
  };
  ACTS.fete_lampe = () => { const F = FT(); if (F.lanterne) return; if (!pay(LAMP_PRICE(), 'la lanterne')) return; F.lanterne = 1; persist(); toast('🏮 Lanterne achetée ! Les nuits de pleine lune, attrape les fantômes avec E.', '#7ee0a1'); renderPanel(); };
  CMDS['/fantomes'] = () => openPanel('fete_fantomes');
  CMDS['/fantomesici'] = () => {
    if (!adminOk()) return;
    GH.force = true; FT().lanterne = 1; persist();
    GH.wid = worldId; GH.spawned = true;
    const n = ghostSpawn(5);
    log(n ? `Admin : ${n} fantômes apparus ici (chasse forcée pour cette partie, lanterne donnée).` : 'Va dehors, dans un monde normal, pour faire apparaître des fantômes.', '#c9bfff');
  };

  /* =========================================================
     3. INSTRUMENTS DE MUSIQUE
     ========================================================= */
  const INSTR = {
    piano: {name: 'Piano', ico: '🎹', price: 1500, col: '#ffffff'},
    guitare: {name: 'Guitare', ico: '🎸', price: 1000, col: '#ffb36b'},
    flute: {name: 'Flûte', ico: '🪈', price: 800, col: '#9fe0ff'},
    tambour: {name: 'Tambour', ico: '🥁', price: 600, col: '#ff9a8b'}
  };
  const IKEYS = Object.keys(INSTR);
  const SCALE = [60, 62, 64, 65, 67, 69, 71, 72], NOTE_N = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Do'];
  const DRUM_N = ['Grosse caisse', 'Caisse claire', 'Tom grave', 'Tom aigu', 'Charleston', 'Cymbale', 'Claves', 'Cloche'];
  function instrSound(ins, i, vol) {
    if (typeof actx === 'undefined' || !actx) { try { audioInit(); } catch (e) { void e; } }
    if (typeof actx === 'undefined' || !actx) return;
    const f = mtof(SCALE[i]), v = vol == null ? 1 : vol;
    try {
      if (ins === 'piano') { tone(f, 1.2, {type: 'triangle', vol: 0.22 * v, rev: 0.3}); tone(f * 2, 0.6, {type: 'sine', vol: 0.06 * v}); tone(f, 0.15, {type: 'square', vol: 0.03 * v, filter: 1800}); }
      else if (ins === 'guitare') { tone(f / 2, 0.9, {type: 'sawtooth', vol: 0.12 * v, filter: 1500, attack: 0.003}); tone(f, 0.6, {type: 'triangle', vol: 0.08 * v, attack: 0.003}); noise(0.03, {freq: 3000, q: 2, vol: 0.04 * v}); }
      else if (ins === 'flute') { tone(f * 2, 0.7, {type: 'sine', vol: 0.16 * v, attack: 0.06, rev: 0.4, detune: 6}); noise(0.5, {freq: f * 2, q: 8, vol: 0.02 * v, attack: 0.05}); }
      else if (ins === 'tambour') {
        if (i === 0) tone(110, 0.4, {slide: 45, vol: 0.4 * v});
        else if (i === 1) { noise(0.2, {freq: 1800, q: 0.8, vol: 0.22 * v}); tone(200, 0.12, {type: 'triangle', vol: 0.1 * v}); }
        else if (i === 2) tone(140, 0.35, {slide: 90, vol: 0.3 * v, type: 'sine'});
        else if (i === 3) tone(230, 0.3, {slide: 150, vol: 0.28 * v, type: 'sine'});
        else if (i === 4) noise(0.06, {type: 'highpass', freq: 7000, q: 0.7, vol: 0.12 * v});
        else if (i === 5) noise(0.9, {type: 'highpass', freq: 5000, q: 0.5, vol: 0.12 * v, rev: 0.4});
        else if (i === 6) tone(2400, 0.05, {type: 'square', vol: 0.06 * v, filter: 3000});
        else tone(800, 0.4, {type: 'square', vol: 0.06 * v, filter: 2200});
      }
    } catch (e) { void e; }
  }
  function noteFx(pos, ins, i) { try { dmgNum(pos, i % 2 ? '♪' : '♫', INSTR[ins].col, 2.6); } catch (e) { void e; } }
  function instrPlay(ins, i) {
    if (!INSTR[ins] || !FT().instr[ins]) return;
    instrSound(ins, i, 1);
    noteFx(player.pos, ins, i);
    FT().notes++;
    if (FT().notes % 25 === 0) persist();
    try { if (typeof mpFx === 'function') mpFx({k: 'fete_note', s: IKEYS.indexOf(ins), n: i}); } catch (e) { void e; }
    if (OV && OV.kind === 'instr') { const kb = OV.wrap.querySelector(`[data-n="${i}"]`); if (kb) { kb.style.transform = 'translateY(3px)'; setTimeout(() => { kb.style.transform = ''; }, 120); } }
  }
  /* les notes des autres joueurs arrivent par le canal « client-fx » (k = 'fete_note') */
  const mpFxIn0 = window.mpFxIn;
  if (typeof mpFxIn0 === 'function') {
    window.mpFxIn = function (id, d) {
      if (d && d.k === 'fete_note') {
        const Rm = MP.remotes.get(id); if (!Rm || !d.i || d.i <= (Rm.fxSeen || 0)) return;
        Rm.fxSeen = d.i;
        const ins = IKEYS[+d.s], n = +d.n;
        if (!running || !ins || !(n >= 0 && n < 8)) return;
        const x = d.x != null ? +d.x : Rm.x, z = d.z != null ? +d.z : Rm.z, dist = Math.hypot(x - player.pos.x, z - player.pos.z);
        if (dist > 30) return;
        instrSound(ins, n, Math.max(0.15, 1 - dist / 30));
        noteFx(new THREE.Vector3(x, 0, z), ins, n);
        return;
      }
      return mpFxIn0.apply(this, arguments);
    };
  }
  function instrOpen(ins) {
    if (OV || mgOpen) return;
    if (!FT().instr[ins]) return;
    closePanel();
    try { audioInit(); } catch (e) { void e; }
    mgOpen = true; atkHeld = false; Object.keys(keys).forEach(k => { keys[k] = false; });
    const wrap = document.createElement('div'); wrap.id = 'fete_instr';
    wrap.style.cssText = 'position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:30;max-width:calc(100% - 24px);touch-action:none';
    document.body.appendChild(wrap);
    OV = {kind: 'instr', wrap, ins};
    instrDraw();
  }
  function instrDraw() {
    if (!OV || OV.kind !== 'instr') return;
    const F = FT(), ins = OV.ins, I = INSTR[ins], drum = ins === 'tambour';
    const tabs = IKEYS.filter(k => F.instr[k]).map(k => `<button class="btn ${k === ins ? '' : 'alt'}" style="padding:4px 10px" data-ins="${k}">${INSTR[k].ico} ${INSTR[k].name}</button>`).join('');
    const keysH = SCALE.map((m, i) => `<button class="btn" data-n="${i}" style="min-width:58px;min-height:${drum ? 58 : 86}px;padding:4px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;background:${drum ? '#ffe0d8' : '#ffffff'};color:#1d2340;transition:transform .08s"><b>${i + 1}</b><small style="font-size:10px">${drum ? DRUM_N[i] : NOTE_N[i]}</small></button>`).join('');
    OV.wrap.innerHTML = `<div class="card" style="padding:10px;display:flex;flex-direction:column;gap:8px;align-items:center"><div class="row" style="gap:6px;flex-wrap:wrap;justify-content:center"><b style="font-size:18px">${I.ico} ${I.name}</b>${tabs}<button class="btn red" style="padding:4px 10px" data-close="1">Ranger (Échap)</button></div><div class="row" style="gap:4px;flex-wrap:wrap;justify-content:center">${keysH}</div><small>Clique sur les touches ou appuie sur 1 à 8. Les joueurs autour de toi t’entendent !</small></div>`;
    OV.wrap.querySelectorAll('[data-n]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); instrPlay(OV.ins, +b.dataset.n); }));
    OV.wrap.querySelectorAll('[data-ins]').forEach(b => { b.onclick = () => { OV.ins = b.dataset.ins; instrDraw(); }; });
    OV.wrap.querySelector('[data-close]').onclick = () => { persist(); ovClose(); };
  }
  PANELS.fete_instruments = {
    title: () => '🎵 Instruments de musique',
    html: () => {
      const F = FT();
      let h = item('Joue de la musique !', 'Achète un instrument, puis clique sur « Jouer » : des touches apparaissent en bas de l’écran (clique dessus ou appuie sur 1 à 8). Les joueurs près de toi entendent tes notes.');
      h += '<div class="bgrid">';
      IKEYS.forEach(k => { const I = INSTR[k], own = F.instr[k]; h += item(`${I.ico} ${I.name}`, own ? 'À toi !' : `${fmt(I.price)} $`, own ? btn('fete_jouer', '🎵 Jouer', ` data-k="${k}"`, 'green') : btn('fete_instr', 'Acheter', ` data-k="${k}"`)); });
      h += `</div><small>Notes jouées en tout : ${fmt(F.notes)}</small>`;
      return h;
    }
  };
  ACTS.fete_instr = b => { const k = b.dataset.k, I = INSTR[k], F = FT(); if (!I || F.instr[k]) return; if (!pay(I.price, I.name.toLowerCase())) return; F.instr[k] = 1; persist(); toast(`${I.ico} ${I.name} acheté ! Clique sur « Jouer ».`, '#7ee0a1'); renderPanel(); };
  ACTS.fete_jouer = b => instrOpen(b.dataset.k);
  CMDS['/instruments'] = rest => {
    const k = String(rest || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (k && INSTR[k] && FT().instr[k]) { instrOpen(k); return; }
    openPanel('fete_instruments');
  };

  /* =========================================================
     HOOKS
     ========================================================= */
  HOOK.world.push(id => {
    if (RIDE.on) rideEnd(false);
    if (OV) ovClose();
    FAIR.built = false; FAIR.wheel = null; FAIR.g = null;
    GH.list = []; GH.wid = id; GH.spawned = false;
    if (id === 'commerce') { try { buildFair(); } catch (e) { console.warn('fete', e); } }
    const visit = typeof MP !== 'undefined' && MP.visit && !window.__visitBuild;
    try { if (W.interior === 'chez_moi' && curRoom() === 'salon' && !visit) buildPlushShelf(); } catch (e) { void e; }
  });
  HOOK.travel.push(() => { if (RIDE.on) rideEnd(false); if (OV) ovClose(); });
  HOOK.start.push(() => { FAIR.force = false; GH.force = false; hatKey = '?'; if (GH.lamp && GH.lamp.parent) GH.lamp.parent.remove(GH.lamp); GH.lamp = null; });
  HOOK.tick.push(dt => {
    if (!S) return;
    if (FAIR.built) { wheelTick(dt); fairMusic(dt); }
    rideTick();
    ghostTick(dt);
    GH.chk -= dt; if (GH.chk <= 0) { GH.chk = 0.5; lampSync(); hatSync(); }
    if (hatProp) hatProp.rotation.y += dt * 12;
  });

  /* objets donnés par les admins */
  GIFT_KINDS.fete_tickets = {label: '🎟️ Tickets de fête (par 10)', max: 100, list: () => [['t', '10 tickets de fête']], name: () => '🎟️ 10 tickets de fête', give: (k, n) => { FT().tickets += 10 * n; }};
  GIFT_KINDS.fete_fantome = {label: '👻 Fantômes (collection)', max: 20, list: () => Object.entries(GHOSTS).map(([k, g]) => [k, g.ico + ' ' + g.name]), name: k => GHOSTS[k] ? GHOSTS[k].ico + ' ' + GHOSTS[k].name : k, give: (k, n) => { if (!GHOSTS[k]) return; const F = FT(); F.ghosts[k] = (F.ghosts[k] || 0) + n; F.fantomes += n; }};

  /* aide, activités, commandes */
  HELP_EXTRA.push(
    item('🎡 Fête foraine (/foire)', 'Le samedi et le dimanche, une fête foraine s’installe sur l’Île du Commerce : tir à la carabine, chamboule-tout, pêche aux canards et grande roue. Chaque jeu coûte un peu d’argent et donne des tickets de fête, à échanger contre des peluches (pour ton salon), des chapeaux et une monture spéciale.'),
    item('👻 Chasse aux fantômes (/fantomes)', 'Pendant les 3 jours de pleine lune, la nuit, des fantômes brillants se cachent dans les mondes. Achète une lanterne, approche-toi et appuie sur E pour les attraper. Complète ta collection (certains sont très rares) !'),
    item('🎵 Instruments (/instruments)', 'Achète un piano, une guitare, une flûte ou un tambour, puis joue avec les touches 1 à 8 (ou en cliquant). Les joueurs autour de toi entendent ta musique et voient les notes.')
  );
  AIDE_EXTRA.push(
    '🎡 Fête foraine (/foire) : le week-end sur l’Île du Commerce, jeux de stand et grande roue, tickets à échanger',
    '👻 Chasse aux fantômes (/fantomes) : les nuits de pleine lune, attrape les fantômes avec ta lanterne (E)',
    '🎵 Instruments (/instruments) : piano, guitare, flûte, tambour, joue avec 1 à 8, les autres t’entendent'
  );
  ACTIVITIES.push(['🎡 Fête foraine', '/foire'], ['👻 Chasse aux fantômes', '/fantomes'], ['🎵 Instruments', '/instruments']);
  ACT_INFO['/foire'] = ['jeux', '🎡 Fête foraine', 'Le week-end sur l’Île du Commerce : joue aux stands et à la grande roue pour gagner des tickets, puis échange-les contre des peluches, des chapeaux et une monture.'];
  ACT_INFO['/fantomes'] = ['collection', '👻 Chasse aux fantômes', 'Les nuits de pleine lune, des fantômes se cachent dans les mondes : attrape-les avec ta lanterne (touche E) et complète ta collection.'];
  ACT_INFO['/instruments'] = ['jeux', '🎵 Instruments', 'Achète un instrument et joue des notes avec les touches 1 à 8 : les joueurs autour de toi t’entendent.'];
  CMD_EXTRA.push(
    ['Fête foraine', '/foire', false], ['Chasse aux fantômes', '/fantomes', false], ['Instruments de musique', '/instruments', false],
    ['Forcer la fête foraine (admin)', '/foireici', true], ['+100 tickets de fête (admin)', '/foiretickets', true], ['Faire apparaître des fantômes (admin)', '/fantomesici', true]
  );
  TUTO_EXTRA.push({t: '🎡 Fête, fantômes et musique', d: 'Le week-end, la fête foraine t’attend sur l’Île du Commerce (/foire). Les nuits de pleine lune, chasse les fantômes (/fantomes). Et joue de la musique avec /instruments !'});
  ACH.push({id: 'fete_fantomes', name: 'Chasseur de fantômes', what: 'fantômes attrapés', t: [10, 50, 200], title: 'Chasseur de fantômes', get: () => (S && S.fete && S.fete.fantomes) || 0});
  ACH.push({id: 'fete_jeux', name: 'Roi de la fête', what: 'jeux de stand joués', t: [5, 30, 100], title: 'Roi de la fête', get: () => (S && S.fete && S.fete.jeux) || 0});
})();
