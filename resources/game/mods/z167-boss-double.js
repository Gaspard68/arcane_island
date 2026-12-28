/* ===== Le Double : un boss qui copie ton arme et tes habits, sur une île au-dessus de celle du Dragon. 30 attaques à lui, en plus des tiennes (/double) ===== */
(() => {
  'use strict';
  const K = window.K2, NX = window.NX, {item, btn, row} = K, ID = 'ile_double', LV = 200, AR = 42, TAU = Math.PI * 2;
  const BM = {haz: [], q: [], deck: [], cd: 3, name: '', form: 0, iv: 0}; window.nxDouble = BM;
  const cos = Math.cos, sin = Math.sin, rnd = (a, b) => a + Math.random() * (b - a), W0 = m => { worldGroup.add(m); return m; };
  const FORMS = ['Ton reflet', 'Ton ombre géante', 'Ton double de cristal'], COL = [0x5ff0ff, 0xb048ff, 0xffd76a];

  /* ---------- son corps : toi, avec tes habits et ton arme du moment ---------- */
  const lookKey = () => [outfitKey, S.ssj || 0, armorShown || '', lookStr(), powerKey(), curWeaponId(), BM.form].join('|');
  const dress = b => {
    const g = b.g; while (g.children.length > b.keep) g.remove(g.children[g.children.length - 1]); b.key = lookKey();
    const h = b.h = mpMakeHero(outfitKey || 'base', S.ssj || 0, armorShown || '', lookStr(), powerKey() !== outfitKey ? powerKey() : null); g.add(h.g); b.mats.length = 0;
    try { b.wm = makeWeaponMesh(curWeaponId()); (b.wm.userData.left ? h.handL : h.hand).add(b.wm); } catch (e) { b.wm = null; }
    const c = new THREE.Color(COL[BM.form]); h.g.traverse(o => { if (!o.isMesh || !o.material || !o.material.emissive) return; const m = o.material; if (BM.form === 1) m.color.multiplyScalar(0.28); if (BM.form === 2) { m.transparent = true; m.opacity = 0.72; } m.emissive.copy(c).multiplyScalar(BM.form ? 0.35 : 0.16); m.userData.baseE = m.emissive.clone(); b.mats.push(m); });
    if (BM.form === 2) [-1, 1].forEach(s => { for (let i = 0; i < 3; i++) { const w = mesh(new THREE.ConeGeometry(0.16, 1.5 - i * 0.25, 4), 0xffe9a8, {basic: true, transparent: true, opacity: 0.8}); w.position.set(s * (0.7 + i * 0.28), 1.9 - i * 0.28, -0.35); w.rotation.z = -s * (0.9 + i * 0.35); h.g.add(w); } });
  };
  const mc0 = makeCreature;
  makeCreature = function (def) {
    if (def.shape !== 'double') return mc0.apply(this, arguments);
    const g = new THREE.Group(), b = {g, keep: 1, mats: []}; g.add(new THREE.Group()); g.userData.dbl = b; if (S && P && P.g) dress(b);
    return {g, mats: b.mats, anim: (t, mv) => { if (!b.h) return; walkAnim(b.h, t * 1.4, mv || BM.walk ? 1 : 0); if (BM.pose) poseAttack(BM.pose.st, Math.min(1, BM.pose.t), b.h, false); else if (BM.cast > 0) { b.h.armL.rotation.x = b.h.armR.rotation.x = -2.7; b.h.armL.rotation.z = -0.35; b.h.armR.rotation.z = 0.35; } }};
  };

  /* ---------- ce qui peut te toucher : zones annoncées, projectiles, ondes, rayons ---------- */
  const flat = (geo, col, op) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide})); m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; m.userData.noRelief = true; m.renderOrder = 3; return W0(m); };
  const kill = m => { if (m) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); } };
  const slow = () => [1, 0.9, 0.8][BM.form];
  const ouch = (k, txt) => { const e = BM.e; if (!e || e.dead || BM.iv > 0 || S.hp <= 0) return; BM.iv = 0.45; hurtPlayer(e.dmg * k, e); if (txt) dmgNum(player.pos, txt, '#ff9a8b', 3.2); };
  const low = () => (player.jy || 0) < 1.1;
  /* z = {s:'disc'|'ring'|'rect'|'fn', x, z, r, r0, a, len, w, in(x,z)}, t : délai avant que ça tombe, k : force, stay : reste au sol */
  const zone = (z, t, k, o = {}) => {
    const col = o.col || 0xff3b4e; let geo; if (z.s === 'ring') geo = new THREE.RingGeometry(z.r0, z.r, 56); else if (z.s === 'rect') geo = new THREE.PlaneGeometry(z.w, z.len); else geo = new THREE.CircleGeometry(z.r, 36);
    const mk = (op, y) => { const m = flat(geo.clone(), col, op); if (z.s === 'rect') { m.rotation.y = z.a; m.position.set(z.x + sin(z.a) * z.len / 2, y, z.z + cos(z.a) * z.len / 2); } else m.position.set(z.x, y, z.z); return m; };
    const inside = (x, y) => { const dx = x - z.x, dz = y - z.z; if (z.s === 'rect') { const f = dx * sin(z.a) + dz * cos(z.a), l = dx * cos(z.a) - dz * sin(z.a); return f > 0 && f < z.len && Math.abs(l) < z.w / 2; } const d = Math.hypot(dx, dz); return d < z.r && (z.s !== 'ring' || d > z.r0); };
    const h = {t: 0, T: t * slow(), base: mk(0.2, 0.1), fill: mk(0.04, 0.12), stay: o.stay || 0}; geo.dispose();
    h.tick = dt => { h.t += dt; const u = h.t / h.T; if (u < 1) { h.fill.material.opacity = 0.05 + u * 0.45; return true; }
      if (!h.hit) { h.hit = 1; h.fill.material.opacity = 0.95; h.fill.material.color.set(o.boom || 0xffffff); if (o.fx) o.fx(); if (inside(player.pos.x, player.pos.z) && (!o.jump || low())) { ouch(k); if (o.on) o.on(); } camShake = Math.max(camShake, 0.12); if (z.s === 'disc') sparks({x: z.x, y: 0, z: z.z}, col, 8, 1); sfx('hit', 0.08); }
      const v = h.t - h.T; if (h.stay) { h.fill.material.color.set(col); h.fill.material.opacity = 0.45 + Math.sin(h.t * 9) * 0.1; if (inside(player.pos.x, player.pos.z) && low()) ouch(k * 0.5); return v < h.stay; } h.fill.material.opacity = Math.max(0, 0.95 - v * 3.6); h.base.visible = false; return v < 0.27; };
    h.end = () => { kill(h.base); kill(h.fill); }; BM.haz.push(h); return h;
  };
  const shot = (x, z, a, v, k, o = {}) => { const m = W0(SPH(o.r || 0.45, o.col || COL[BM.form], {basic: true})); if (o.long) m.scale.set(0.5, 0.5, 2.2); m.rotation.y = a; const h = {t: 0, x, z, vx: sin(a) * v, vz: cos(a) * v}, L = o.life || 4.5; m.position.set(x, 1.3, z);
    h.tick = dt => { h.t += dt; if (h.t < (o.wait || 0)) return true; if (o.home && h.t < L * 0.75) { const w = Math.atan2(player.pos.x - h.x, player.pos.z - h.z), c = Math.atan2(h.vx, h.vz), d = Math.atan2(sin(w - c), cos(w - c)), n = c + clamp(d, -o.home * dt, o.home * dt); h.vx = sin(n) * v; h.vz = cos(n) * v; } if (o.back && h.t > o.back && !h.b) { h.b = 1; h.vx *= -1.15; h.vz *= -1.15; } h.x += h.vx * dt; h.z += h.vz * dt; m.position.set(h.x, 1.3, h.z); if (o.spin) m.rotation.y += dt * 14; if (Math.hypot(h.x - player.pos.x, h.z - player.pos.z) < (o.r || 0.45) + 0.55 && (player.jy || 0) < 2) { ouch(k); if (o.on) o.on(); return false; } return h.t < L && Math.hypot(h.x, h.z) < AR + 10; };
    h.end = () => kill(m); BM.haz.push(h); return h; };
  const wave = (x, z, v, k, o = {}) => { const m = flat(new THREE.RingGeometry(0.9, 1, 64), o.col || 0xffc933, 0.85); m.position.set(x, 0.3, z); const h = {t: 0, r: 1}; h.tick = dt => { h.r += v * dt; m.scale.set(h.r, h.r, 1); const d = Math.hypot(player.pos.x - x, player.pos.z - z); if (!h.hit && Math.abs(d - h.r * 0.95) < 0.75) { h.hit = 1; if ((player.jy || 0) < 0.7 && !player.soar) ouch(k, 'Saute !'); else dmgNum(player.pos, 'Bien sauté !', '#7ee0a1', 3); } return h.r < (o.max || AR + 6); }; h.end = () => kill(m); BM.haz.push(h); };
  const beam = (at, a, w, T, k, o = {}) => { const len = o.len || AR * 1.6, m = flat(new THREE.PlaneGeometry(1, len), o.col || 0xff5ad0, 0.3), h = {t: 0, a}, warn = 0.9 * slow(); h.tick = dt => { h.t += dt; const on = h.t > warn, c = at(); if (on) h.a += w * dt; m.scale.x = on ? 1.5 : 0.25; m.material.opacity = on ? 0.8 : 0.35; m.rotation.y = h.a; m.position.set(c.x + sin(h.a) * len / 2, 0.35, c.z + cos(h.a) * len / 2); if (on) { const dx = player.pos.x - c.x, dz = player.pos.z - c.z, f = dx * sin(h.a) + dz * cos(h.a), l = Math.abs(dx * cos(h.a) - dz * sin(h.a)); if (f > 0 && f < len && l < 1.05 && (player.jy || 0) < 1) ouch(k, 'Saute !'); } return h.t < warn + T; }; h.end = () => kill(m); BM.haz.push(h); };
  const force = (T, f) => { const h = {t: 0, tick: dt => { h.t += dt; if (!player.soar) f(dt); return h.t < T; }, end: () => {}}; BM.haz.push(h); };
  const clampP = o => { const d = Math.hypot(o.x, o.z); if (d > AR - 2) { o.x *= (AR - 2) / d; o.z *= (AR - 2) / d; } };

  /* ---------- les 30 attaques : [nom, durée, fonction(e, à(temps, action))] ---------- */
  const pp = () => player.pos, toP = e => Math.atan2(pp().x - e.pos.x, pp().z - e.pos.z);
  const dash = (e, a, len, T, k) => { let t = 0, hit = 0; const x0 = e.pos.x, z0 = e.pos.z; BM.lock = T; force(T, dt => { t += dt; const u = Math.min(1, t / T); e.pos.x = x0 + sin(a) * len * u; e.pos.z = z0 + cos(a) * len * u; clampP(e.pos); if (!hit && Math.hypot(e.pos.x - pp().x, e.pos.z - pp().z) < 2.2 && low()) { hit = 1; ouch(k); player.kbv = new THREE.Vector3(sin(a) * 12, 0, cos(a) * 12); } }); e.g.rotation.y = a; sfx('swish', 0.1); };
  const leap = (e, x, z, T) => { let t = 0; const x0 = e.pos.x, z0 = e.pos.z; BM.lock = T; force(T, dt => { t += dt; const u = Math.min(1, t / T); e.pos.x = x0 + (x - x0) * u; e.pos.z = z0 + (z - z0) * u; BM.y = sin(u * Math.PI) * 9; if (u >= 1) BM.y = 0; }); };
  const blink = (e, x, z) => { puff(e.pos.x, e.pos.z, COL[BM.form]); e.pos.x = x; e.pos.z = z; clampP(e.pos); puff(e.pos.x, e.pos.z, COL[BM.form]); e.g.rotation.y = toP(e); sfx('swish', 0.1); };
  const disc = (x, z, r) => ({s: 'disc', x, z, r}), rect = (x, z, a, len, w) => ({s: 'rect', x, z, a, len, w});
  const ATT = [
    ['Frappe du reflet', 2, (e, at) => zone(disc(e.pos.x, e.pos.z, 9), 1.2, 1.1)],
    ['Pluie de météores', 4.4, (e, at) => { for (let i = 0; i < 13; i++) at(i * 0.24, () => zone(disc(pp().x + rnd(-9, 9), pp().z + rnd(-9, 9), 3), 1, 0.9, {col: 0xff7a2a})); }],
    ['Croix de feu', 2.6, (e, at) => { const a = toP(e); for (let i = 0; i < 4; i++) zone(rect(e.pos.x, e.pos.z, a + i * Math.PI / 2, 60, 4), 1.2, 1, {col: 0xff7a2a}); }],
    ['Onde de choc', 3, (e, at) => { at(0.5, () => wave(e.pos.x, e.pos.z, 15, 0.9)); }],
    ['Triple onde', 4.4, (e, at) => [0.5, 1.4, 2.3].forEach(t => at(t, () => wave(e.pos.x, e.pos.z, 14, 0.7)))],
    ['Éventail de dagues', 3, (e, at) => [0.5, 1.2, 1.9].forEach((t, j) => at(t, () => { const a = toP(e); for (let i = -3; i <= 3; i++) shot(e.pos.x, e.pos.z, a + i * 0.2 + (j % 2) * 0.1, 19, 0.6, {long: 1, col: 0xe8f4ff}); }))],
    ['Spirale d’étoiles', 4.6, (e, at) => { for (let i = 0; i < 44; i++) at(0.4 + i * 0.08, () => shot(e.pos.x, e.pos.z, i * 0.42, 11, 0.55, {col: 0xffe27a})); }],
    ['Orbes chercheurs', 4, (e, at) => { for (let i = 0; i < 5; i++) at(0.4 + i * 0.35, () => shot(e.pos.x, e.pos.z, toP(e) + (i - 2) * 0.7, 8.5, 0.8, {home: 1.7, r: 0.7, col: 0xb48cff, life: 5})); }],
    ['Rayon tournant', 5, (e, at) => beam(() => e.pos, toP(e) - 1.4, 1.25, 3.8, 0.8)],
    ['Ciseaux de lumière', 5, (e, at) => { const a = toP(e); beam(() => e.pos, a - 1.5, 0.85, 3.4, 0.8, {col: 0x5ff0ff}); beam(() => e.pos, a + 1.5, -0.85, 3.4, 0.8, {col: 0x5ff0ff}); }],
    ['Charge éclair', 2.2, (e, at) => { const a = toP(e); zone(rect(e.pos.x, e.pos.z, a, 24, 4), 0.9, 0, {col: 0x5ff0ff}); at(0.9 * slow(), () => dash(e, a, 24, 0.35, 1.1)); }],
    ['Triple charge', 4.4, (e, at) => [0, 1.3, 2.6].forEach(t => at(t, () => { const a = toP(e); zone(rect(e.pos.x, e.pos.z, a, 20, 3.6), 0.75, 0, {col: 0x5ff0ff}); at(0.75 * slow(), () => dash(e, a, 20, 0.3, 0.9)); }))],
    ['Dans ton dos', 3, (e, at) => [0.4, 1.7].forEach(t => at(t, () => { blink(e, pp().x - sin(player.rot) * 3, pp().z - cos(player.rot) * 3); zone(disc(e.pos.x, e.pos.z, 5), 0.8, 1); }))],
    ['Saut écrasant', 3, (e, at) => { const x = pp().x, z = pp().z; zone(disc(x, z, 7), 1.2 / slow(), 1.3); leap(e, x, z, 1.2); at(1.25, () => wave(x, z, 13, 0.6)); }],
    ['Anneau de glace', 3, (e, at) => zone({s: 'ring', x: e.pos.x, z: e.pos.z, r0: 5.5, r: 26}, 1.6, 1.1, {col: 0x9fe8ff, on: () => { BM.gel = 2; }})],
    ['Dernier refuge', 3.6, (e, at) => { const a = rnd(0, TAU), x = pp().x * 0.6 + cos(a) * 7, z = pp().z * 0.6 + sin(a) * 7; zone({s: 'ring', x, z, r0: 4, r: 90}, 2.3, 1.5); const m = flat(new THREE.CircleGeometry(4, 32), 0x7ee0a1, 0.4); m.position.set(x, 0.14, z); const h = {t: 0, tick: dt => (h.t += dt) < 2.4 * slow(), end: () => kill(m)}; BM.haz.push(h); }],
    ['Damier du miroir', 4.6, (e, at) => [0, 1].forEach(p => at(p * 1.6, () => { for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (((i + j) & 1) === p) { const x = Math.round(pp().x / 7) * 7 + i * 7, z = Math.round(pp().z / 7) * 7 + j * 7; if (Math.abs(i) < 3 && Math.abs(j) < 3) zone(rect(x, z - 3.4, 0, 6.8, 6.8), 1.5, 0.9, {col: p ? 0xb48cff : 0x5ff0ff}); } }))],
    ['La marée', 4.4, (e, at) => { const a = rnd(0, TAU); [0, 1].forEach(p => at(p * 1.7, () => { const b = a + p * Math.PI; zone(rect(0, 0, b, AR + 4, AR * 2.2), 1.6, 1.1, {col: 0x3a8dff}); })); }],
    ['Mur de lances', 4.4, (e, at) => [0.4, 1.8].forEach(t => at(t, () => { const a = toP(e), hole = Math.floor(rnd(2, 11)); for (let i = 0; i < 13; i++) { if (Math.abs(i - hole) < 1.5) continue; const l = (i - 6) * 1.9; shot(e.pos.x + cos(a) * l, e.pos.z - sin(a) * l, a, 11, 0.9, {long: 1, col: 0xffc933, life: 5}); } }))],
    ['Trou noir', 4, (e, at) => { force(2.4, dt => { const a = toP(e); pp().x -= sin(a) * 6.2 * dt; pp().z -= cos(a) * 6.2 * dt; }); at(1.2, () => zone(disc(e.pos.x, e.pos.z, 9.5), 1.5, 1.4, {col: 0x6a2bb0})); }],
    ['Grand vent', 4, (e, at) => { zone({s: 'ring', x: 0, z: 0, r0: AR - 7, r: AR + 4}, 1, 0.8, {col: 0xff7a2a, stay: 2.6}); const a = toP(e); force(3.2, dt => { pp().x += sin(a) * 5.4 * dt; pp().z += cos(a) * 5.4 * dt; clampP(pp()); }); }],
    ['Éclairs suiveurs', 4.6, (e, at) => { for (let i = 0; i < 9; i++) at(i * 0.42, () => zone(disc(pp().x, pp().z, 3.2), 0.75, 0.85, {col: 0xffe27a})); }],
    ['Armée de reflets', 4.6, (e, at) => { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4, x = pp().x + cos(a) * 11, z = pp().z + sin(a) * 11, g = W0(BM.body.h.g.clone(true)); g.scale.setScalar(1.5); g.position.set(x, 0, z); g.rotation.y = Math.atan2(pp().x - x, pp().z - z); const h = {t: 0, tick: dt => { h.t += dt; if (h.t > 0.6 + i * 0.75) { if (!h.z) { h.z = 1; h.a = Math.atan2(pp().x - x, pp().z - z); g.rotation.y = h.a; zone(rect(x, z, h.a, 20, 3), 0.7, 0.9, {col: 0x5ff0ff}); } const u = (h.t - 0.6 - i * 0.75 - 0.7 * slow()) / 0.3; if (u > 0) { g.position.x = x + sin(h.a) * 20 * u; g.position.z = z + cos(h.a) * 20 * u; } if (u > 1) return false; } return true; }, end: () => worldGroup.remove(g)}; BM.haz.push(h); } }],
    ['Salle des miroirs', 4.4, (e, at) => { for (let i = 0; i < 6; i++) at(i * 0.45, () => { const a = rnd(0, TAU), x = cos(a) * (AR - 4), z = sin(a) * (AR - 4); zone(rect(x, z, Math.atan2(pp().x - x, pp().z - z), AR * 2, 2.6), 1.1, 0.95, {col: 0x9fe8ff}); }); }],
    ['Monde à l’envers', 5, (e, at) => { BM.inv = 4.2; toast('🙃 Tes déplacements sont à l’envers !', '#b48cff'); [0.8, 1.8, 2.8].forEach(t => at(t, () => { const a = toP(e); for (let i = -1; i <= 1; i++) shot(e.pos.x, e.pos.z, a + i * 0.35, 12, 0.7, {col: 0xff5ad0, r: 0.6}); })); }],
    ['Fleurs de ronces', 4, (e, at) => { for (let i = 0; i < 7; i++) at(i * 0.2, () => zone(disc(pp().x + rnd(-10, 10), pp().z + rnd(-10, 10), 3), 1.1, 0.8, {col: 0x5fbf4a, stay: 5})); }],
    ['Serpent de feu', 4.6, (e, at) => { let x = e.pos.x, z = e.pos.z, a = toP(e); for (let i = 0; i < 22; i++) at(0.2 + i * 0.16, () => { const w = Math.atan2(pp().x - x, pp().z - z), d = Math.atan2(sin(w - a), cos(w - a)); a += clamp(d, -0.42, 0.42); x += sin(a) * 2.3; z += cos(a) * 2.3; zone(disc(x, z, 2.2), 0.55, 0.8, {col: 0xff5a1a, stay: 0.7}); }); }],
    ['Boomerangs jumeaux', 4.4, (e, at) => [0.4, 1.3].forEach(t => at(t, () => { const a = toP(e); [-0.32, 0, 0.32].forEach(o => shot(e.pos.x, e.pos.z, a + o, 17, 0.8, {back: 1.2, r: 0.7, spin: 1, col: 0xffc933, long: 1, life: 2.8})); }))],
    ['Pas de géant', 4.6, (e, at) => { BM.big = 4; [0.5, 1.8, 3.1].forEach(t => at(t, () => { const a = toP(e), d = Math.min(8, Math.hypot(pp().x - e.pos.x, pp().z - e.pos.z)); const x = e.pos.x + sin(a) * d, z = e.pos.z + cos(a) * d; zone(disc(x, z, 6.5), 0.9, 1.1); leap(e, x, z, 0.9 * slow()); at(0.95 * slow(), () => wave(x, z, 16, 0.5, {max: 18})); })); }],
    ['Étoile finale', 5, (e, at) => [0, 1.5, 3].forEach((t, j) => at(t, () => { for (let i = 0; i < 8; i++) zone(rect(e.pos.x, e.pos.z, i * Math.PI / 4 + j * Math.PI / 8, 60, 3.4 + j * 0.4), 1.3, 1, {col: COL[j]}); }))]
  ];
  /* il frappe aussi avec TON arme */
  const copy = (e, at) => {
    const id = curWeaponId(), w = WEAPONS[id], a = toP(e), col = w.color || 0xffffff, T = w.type; let st = atkStyle(w); BM.pose = {st, t: 0, d: 0.75};
    if (T === 'bow' || T === 'bomb' || T === 'boomerang' || w.disc) for (let i = 0; i < 3; i++) at(0.35 + i * 0.16, () => shot(e.pos.x, e.pos.z, toP(e), 21, 0.55, {long: T === 'bow', col, back: T === 'boomerang' || w.disc ? 0.9 : 0, spin: T === 'boomerang'}));
    else if (T === 'staff' || T === 'book') at(0.4, () => { for (let i = -1; i <= 1; i++) shot(e.pos.x, e.pos.z, a + i * 0.3, 13, 0.7, {home: 0.9, r: 0.6, col}); });
    else { zone({s: 'disc', x: e.pos.x + sin(a) * 2.6, z: e.pos.z + cos(a) * 2.6, r: 2.4 + (w.range || 3) * 0.4}, 0.5, 0.75, {col}); }
  };
  const next = e => {
    if (!BM.deck.length) { BM.deck = ATT.map((_, i) => i); for (let i = 29; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [BM.deck[i], BM.deck[j]] = [BM.deck[j], BM.deck[i]]; } }
    run(e, BM.force != null ? BM.force : BM.deck.pop());
  };
  const run = (e, i) => { const A = ATT[i]; BM.name = A[0]; BM.i = i; BM.cast = 0.7; const at = (t, f) => BM.q.push({t: BM.t + t, f}); A[2](e, at); BM.cd = A[1] * (BM.form ? 0.92 : 1) + 0.5; BM.copies = 1 + (Math.random() < 0.4 ? 1 : 0); const d = K.data('double', {vues: {}, n: 0}); if (!d.vues[i]) { d.vues[i] = 1; achCheck(); } dmgNum(e.pos, A[0], '#ffe27a', 6.5); };
  BM.run = i => run(BM.e, i); BM.ATT = ATT;
  const clear = () => { BM.haz.forEach(h => h.end()); BM.haz = []; BM.q = []; BM.pose = null; BM.inv = BM.big = BM.y = BM.lock = 0; };
  const setForm = (e, f) => { if (BM.form === f) return; clear(); BM.form = f; dress(BM.body); BM.cd = 2; BM.cast = 1.6; sparks(e.pos, COL[f], 40, 2); drgSound('roar'); camShake = 0.6; toast(`🎭 Il change de forme : ${FORMS[f]} !`, '#ffc933'); };

  ENEMIES.double = {name: 'Le Double', shape: 'double', color: 0x5ff0ff, size: 1.5, hp: 3600, dmg: 19, speed: 5.4, h: 3.6, boss: true, 
    brain: (e, dt, d) => {
      BM.e = e; const w = e.hp / e.maxHp, f = w > 0.66 ? 0 : w > 0.33 ? 1 : 2; e.kb.set(0, 0, 0); e.lift = 0;
      if (!e.aggro || S.hp <= 0) { BM.walk = 0; BM.name = ''; BM.cd = 2.5; if (BM.haz.length) clear(); if (e.hp < e.maxHp) { e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.04 * dt); updateEnemyLabel(e); } if (BM.form && w > 0.7) { BM.form = 0; dress(BM.body); } e.g.rotation.y += dt * 0.3; e.axG = 1; return true; }
      if (f > BM.form) setForm(e, f);
      BM.chk = (BM.chk || 0) - dt; if (BM.chk <= 0) { BM.chk = 1; if (BM.body.key !== lookKey()) { dress(BM.body); puff(e.pos.x, e.pos.z, COL[BM.form]); dmgNum(e.pos, 'Il te copie !', '#5ff0ff', 5); } }
      if (BM.big > 0) BM.big -= dt; const g = (BM.form === 1 ? 1.55 : 1) * (BM.big > 0 ? 1.6 : 1); e.axG = (e.axG || 1) + (g - (e.axG || 1)) * Math.min(1, dt * 4);
      if (!(BM.lock > 0)) { const a = toP(e); e.g.rotation.y = a; const want = 5; BM.walk = 0; if (d > want && !(BM.cast > 0)) { const sp = e.def.speed * (e.slow > 0 ? 0.6 : 1) * (BM.form === 2 ? 1.25 : 1); e.pos.x += sin(a) * sp * dt; e.pos.z += cos(a) * sp * dt; BM.walk = 1; } } else BM.lock -= dt;
      clampP(e.pos); e.pos.y = BM.y || 0; e.yawW = undefined;
      BM.cd -= dt; if (BM.copies > 0 && BM.cd < 1.1 && !(BM.lock > 0)) { BM.copies--; copy(e, (t, fn) => BM.q.push({t: BM.t + t, f: fn})); BM.cd += 0.95; } else if (BM.cd <= 0) next(e);
      return true;
    },
    win: () => { clear(); BM.name = ''; const d = K.data('double', {vues: {}, n: 0}), first = !d.n; d.n++; S.gold += 40000; gainXp(32000 * (S.vip ? 2 : 1)); giveWeapon('lame_reflet'); camShake = 0.8; drgSound('roar'); toast(`🎭 Le Double est vaincu ! +40 000 $ · Lame du Reflet${first ? ' (première victoire)' : ''}`, '#ffc933'); K.save(); achCheck(); }};
  WEAPONS.lame_reflet = {name: 'Lame du Reflet', type: 'melee', icon: 'sword', dmg: 1050, range: 4.6, arc: 2.3, cd: 0.4, color: 0x9fe8ff, glow: true, quest: true, special: {name: 'Souffle du Reflet', type: 'breath', r: 15, mult: 5.5, color: 0x9fe8ff, fx: 'slow'}};
  WORLDS[ID] = {name: 'Île du Double', uni: 'origine', builder: 'nx_double', theme: ID, R: 58, lvl: [LV, LV], req: LV, sub: 'Un boss qui te copie, avec 30 attaques à lui', flat: true, jeu: true, dedans: true, rouge: true}; THEMES[ID] = {ground: 0x2c3354, sand: 0x3c4570, sea: 0x141a38, sky: 0x39427a}; BOAT_DESTS.push(ID);
  WORLD_BUILDERS.nx_double = () => {
    clear(); BM.deck = []; BM.form = 0; BM.name = ''; /* il recopie le joueur en arrivant */
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(AR + 2, AR + 3, 0.12, 72), M(0x3b4478, {shininess: 80})); fl.position.y = 0; fl.receiveShadow = true; W0(fl); [[AR + 1.6, AR + 2.2], [14, 14.3], [28, 28.3]].forEach(([a, b]) => { const r = flat(new THREE.RingGeometry(a, b, 72), 0x5ff0ff, 0.6); r.position.y = 0.075; });
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.26, x = cos(a) * (AR + 7), z = sin(a) * (AR + 7), g = new THREE.Group(); const fr = B(4.6, 8.4, 0.4, 0xc9a24a), gl = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 7.6), new THREE.MeshStandardMaterial({color: 0xbfe6ff, metalness: 0.9, roughness: 0.12, emissive: 0x24406a})); fr.position.y = 4.8; gl.position.set(0, 4.8, 0.22); g.add(fr, gl); const cr = mesh(new THREE.OctahedronGeometry(0.7), 0x5ff0ff, {basic: true}); cr.position.y = 9.7; g.add(cr); g.position.set(x, 0, z); g.rotation.y = Math.atan2(-x, -z); W0(g); colliders.push({x, z, r: 2}); animated.push(t => { cr.rotation.y = t + i; cr.position.y = 9.7 + sin(t * 1.5 + i) * 0.25; }); }
    for (let i = 0; i < 22; i++) { const a = rnd(0, TAU), d = rnd(50, 66), sh = mesh(new THREE.OctahedronGeometry(rnd(0.4, 1.3)), i % 2 ? 0x9fe8ff : 0xb48cff, {basic: true, transparent: true, opacity: 0.6}), y = rnd(9, 20); sh.position.set(cos(a) * d, y, sin(a) * d); sh.scale.y = 2; W0(sh); animated.push(t => { sh.rotation.y = t * 0.6 + i; sh.position.y = y + sin(t + i); }); }
    makeDock('boat'); spawnEnemy('double', false, Math.random); const e = enemies[enemies.length - 1]; e.pos.set(0, 0, -6); e.home.set(0, 0, -6); BM.e = e; BM.body = e.g.userData.dbl;
  };
  /* caméra plus haute : on voit venir les attaques */
  NX.cam(dt => { if (worldId !== ID || fpv || tpv || player.dying) return null; const e = BM.e, on = e && !e.dead && e.aggro, k = Math.min(1, dt * 2.5); BM.cx = (BM.cx || 0) + ((on ? clamp((e.pos.x - player.pos.x) * 0.4, -6, 6) : 0) - (BM.cx || 0)) * k; BM.cz = (BM.cz || 0) + ((on ? clamp((e.pos.z - player.pos.z) * 0.4, -7, 5) : -2) - (BM.cz || 0)) * k; const x = player.pos.x + BM.cx, z = player.pos.z + BM.cz; return [x, (player.jy || 0) * 0.4 + 20, z + 17, x, 0.5, z - 1.5]; }, true);
  NX.turns.push(() => worldId === ID && BM.inv > 0 ? 0 : null); /* à l'envers : « en avant » recule */
  HOOK.speed.push(() => worldId === ID && BM.gel > 0 ? 0.45 : 1);
  HOOK.tick.push(dt => {
    if (worldId !== ID) { if (BM.on) { BM.on = 0; BM.haz = []; BM.q = []; K.hud('nxdb', null); } return; } BM.on = 1; BM.t = (BM.t || 0) + dt; ['iv', 'inv', 'cast', 'gel'].forEach(k => { if (BM[k] > 0) BM[k] -= dt; });
    if (BM.pose) { BM.pose.t += dt / BM.pose.d; if (BM.pose.t >= 1) BM.pose = null; } const e = BM.e; if (e && e.dead && BM.haz.length) clear();
    const q = BM.q.filter(o => o.t <= BM.t); if (q.length) { BM.q = BM.q.filter(o => o.t > BM.t); q.forEach(o => { if (e && !e.dead) o.f(); }); }
    BM.haz.slice().forEach(h => { if (!h.tick(dt)) { h.end(); const i = BM.haz.indexOf(h); if (i >= 0) BM.haz.splice(i, 1); } });
    K.hud('nxdb', e && !e.dead && e.aggro ? `🎭 ${FORMS[BM.form]} · ${Math.ceil(e.hp / e.maxHp * 100)} %${BM.name ? `<br><span style="color:#ffe27a">${BM.name}</span>` : ''}` : null, '#5ff0ff');
  });
  HOOK.travel.push(() => { if (worldId === ID) clear(); });
  ACH.push({id: 'nx_double', name: 'Face à moi-même', what: 'victoires contre le Double', t: [1, 5, 20], title: 'le Reflet', get: () => S.k2 && S.k2.double ? S.k2.double.n : 0});
  PANELS.nx_double = {title: () => '🎭 Le Double', html: () => { const d = K.data('double', {vues: {}, n: 0}), n = Object.keys(d.vues).length; return item('Le boss qui te ressemble', `Il porte tes habits et se bat avec ton arme : change d’arme, il change aussi. Il a trois formes et 30 attaques à lui. Regarde le sol : ce qui brille va faire mal. Saute par-dessus les ondes et les rayons !`) + (S.level >= LV ? row(btn('nx_dbgo', '⛵ Y aller', '', 'red')) : item('🔒 Niveau ' + LV, 'Son île est encore plus dure que l’Île du Dragon.')) + item(`Attaques vues : ${n} sur 30 · victoires : ${d.n}`, ATT.map((a, i) => d.vues[i] ? '✅ ' + a[0] : '❔').join(' · ')); }};
  ACTS.nx_dbgo = () => { if (S.level < LV) return; closePanel(); travel(ID, 'dock', '⛵ Vers l’Île du Double par la mer…'); };
  K.add({cmd: '/double', alias: ['/reflet'], panel: 'nx_double', cat: 'combat', title: '🎭 Le Double', desc: 'Un boss de niveau 200 qui copie ton arme et tes habits, avec 30 attaques différentes', help: 'Au-dessus du niveau du Dragon Ancien. Prends le bateau vers l’Île du Double. Il change trois fois de forme et copie ton arme du moment. Il donne la Lame du Reflet et 40 000 $.', test: ['/doubletest', 'Aller voir le Double (essai)', rest => { if (rest) BM.force = clamp((parseInt(rest, 10) || 1) - 1, 0, 29); travel(ID, 'dock', 'Essai du Double'); }]});
})();
