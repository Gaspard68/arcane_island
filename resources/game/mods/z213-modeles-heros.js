/* ===== Modèles 3D refaits, série 4 : le héros, les autres joueurs et les habitants =====
   Le corps garde exactement les mêmes articulations et les mêmes tailles qu'avant (makeHumanoid) : seules les formes changent.
   Les tenues, chapeaux, armes et armures se posent donc toujours au bon endroit. */
(() => {
  'use strict';
  const K3 = window.K3D, {two, PI, forme} = K3, H2 = PI / 2, S1 = 0.75;
  const pli = 0xb8b8c0, cuir = 0x4a3a34, sombre = 0x8a8a94;

  /* ---------- formes ---------- */
  const F = {
    torse: () => forme('torse', (k, m) => { const A = k.argile(m, {k: 0.09}); two(s => A.e(null, [0.27, 0.27, 0.225], [s * 0.17, 0.2, 0]).e(null, [0.23, 0.26, 0.2], [s * 0.16, -0.2, 0.0])); A.e(null, [0.4, 0.42, 0.235], [0, 0, 0]).e(null, [0.2, 0.09, 0.16], [0, 0.42, 0]); two(s => A.e(null, [0.15, 0.13, 0.17], [s * 0.31, 0.32, 0])); A.p(null, [0.6, 0.032, 0.5], [0, -0.325, 0], {c: cuir}); A.p(null, [0.055, 0.05, 0.5], [0, -0.325, 0.3], {c: 0xf2c84a}); A.p(null, [0.17, 0.05, 0.3], [0, 0.44, 0.1], {c: pli}); }, S1),
    tete: () => forme('tete', (k, m) => { const A = k.argile(m, {k: 0.07}); A.e(null, [0.35, 0.36, 0.33], [0, 0.03, 0]).e(null, [0.31, 0.22, 0.3], [0, -0.14, 0.03]); two(s => { A.e(null, [0.13, 0.11, 0.12], [s * 0.18, -0.13, 0.22], {k: 0.06}); A.e(null, [0.055, 0.1, 0.075], [s * 0.365, -0.01, -0.02], {k: 0.03}); A.p(null, [0.075, 0.05, 0.12], [s * 0.245, -0.1, 0.3], {c: 0xffc4ba}); }); A.e(null, [0.042, 0.04, 0.045], [0, -0.045, 0.36], {k: 0.035}); }, S1),
    brasH: () => forme('brasH', (k, m) => { k.argile(m, {k: 0.04}).e(null, [0.125, 0.125, 0.125], [0, -0.06, 0]).t(null, [[0, -0.03, 0], [0, -0.2, 0], [0, -0.42, 0]], 0.118, 0.103); }, S1),
    brasB: () => forme('brasB', (k, m) => { k.argile(m, {k: 0.04}).t(null, [[0, 0.02, 0], [0, -0.16, 0.005], [0, -0.38, 0]], 0.107, 0.086); }, S1),
    manche: () => forme('manche', (k, m) => { k.argile(m, {k: 0.05}).e(null, [0.15, 0.14, 0.155], [0, -0.05, 0]).t(null, [[0, -0.05, 0], [0, -0.23, 0]], 0.142, 0.138); k.o(null, m, 0.132, 0.016, [0, -0.235, 0], [H2, 0, 0]); }, S1),
    main: () => forme('main', (k, m) => { const A = k.argile(m, {k: 0.03, pas: 0.02}); A.e(null, [0.105, 0.115, 0.125], [0, 0.005, 0]); [-0.075, -0.025, 0.025, 0.075].forEach((z, i) => A.e(null, [0.075, 0.062, 0.031], [0, -0.07, z], {k: 0.014, i})); two(s => A.t(null, [[s * 0.03, 0.03, 0.1], [s * 0.05, -0.03, 0.135]], 0.036, 0.03, {k: 0.02})); }, S1),
    cuisse: () => forme('cuisse', (k, m) => { k.argile(m, {k: 0.05}).e(null, [0.165, 0.13, 0.18], [0, -0.05, 0]).t(null, [[0, -0.03, 0], [0, -0.2, 0.01], [0, -0.38, 0]], 0.158, 0.132); }, S1),
    mollet: () => forme('mollet', (k, m) => { const A = k.argile(m, {k: 0.04}); A.t(null, [[0, 0.02, 0], [0, -0.2, 0]], 0.134, 0.122); A.t(null, [[0, -0.16, 0], [0, -0.28, 0]], 0.138, 0.125, {c: cuir}).e(null, [0.135, 0.075, 0.15], [0, -0.29, 0.0], {c: cuir}).e(null, [0.135, 0.08, 0.15], [0, -0.285, 0.12], {c: cuir}); A.e(null, [0.142, 0.028, 0.205], [0, -0.342, 0.055], {c: 0x2a201e, k: 0.015}); }, S1)
  };
  /* blanc de l'œil et reflets : posés sur chaque iris, ils se ferment avec lui quand le personnage cligne (la bouche est dans z177) */
  let VISAGE = null;
  function visage() {
    if (VISAGE) return VISAGE; const P = [], C = [], add = (g, c, x, y, z, rx, ry, rz) => { g = g.index ? g.toNonIndexed() : g; if (rx || ry || rz) g.rotateX(rx || 0).rotateY(ry || 0).rotateZ(rz || 0); g.translate(x, y, z); const p = g.attributes.position, k = new THREE.Color(c); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); C.push(k.r, k.g, k.b); } };
    add(new THREE.SphereGeometry(1, 14, 10).scale(0.1, 0.12, 0.045), 0xffffff, 0, 0, -0.027); add(new THREE.SphereGeometry(1, 8, 6).scale(0.022, 0.026, 0.012), 0xffffff, 0.02, 0.04, 0.026); add(new THREE.SphereGeometry(1, 6, 5).scale(0.011, 0.012, 0.008), 0xffffff, -0.02, -0.03, 0.026);
    const g = VISAGE = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.userData.shared = true; return g;
  }
  const M_VIS = new THREE.MeshBasicMaterial({vertexColors: true}); M_VIS.userData.shared = true;
  const OEIL = new THREE.SphereGeometry(1, 12, 9).scale(0.056, 0.076, 0.03); OEIL.userData.shared = true;
  const sourcils = () => forme('sourcils', (k, m) => two(s => k.t(null, m, [[s * 0.07, 0.175, 0.342], [s * 0.155, 0.2, 0.335], [s * 0.24, 0.175, 0.292]], 0.02, 0.011)), S1);

  /* ---------- coiffures ---------- */
  const CO = {}, coiffe = hs => (CO[hs] = CO[hs] || (() => forme('cheveux_' + hs, (k, m) => {
    const A = k.argile(m, {k: 0.035}), y = -0.39, a = (h, p, o) => A.e(null, h, [p[0], p[1] + y, p[2]], o), t = (P, r0, r1, o) => A.t(null, P.map(p => [p[0], p[1] + y, p[2]]), r0, r1, o); /* y : la forme est posée à 0.39 au-dessus du centre de la tête */
    const base = () => { a([0.37, 0.25, 0.355], [0, 0.2, -0.045]); a([0.36, 0.3, 0.2], [0, 0.03, -0.19]); two(s => a([0.075, 0.15, 0.13], [s * 0.325, 0.1, -0.02])); };
    const frange = (n, d, e) => { for (let i = 0; i < n; i++) { const u = (i / (n - 1) - 0.5) * 2, z = 0.335 - u * u * 0.11; t([[u * 0.17 + 0.03, 0.42, 0.12], [u * 0.28 + 0.015, 0.33, z - 0.02], [u * 0.3 + (e || 0) * (0.6 - Math.abs(u)), d - (i % 2) * 0.02 - u * u * 0.05, z + 0.02]], 0.085, 0.022); } };
    if (hs === 'crete') { for (let i = 0; i < 7; i++) { const b = -0.9 + i * 0.36; t([[0, 0.02 + Math.cos(b) * 0.34, -Math.sin(b) * 0.33], [0, 0.05 + Math.cos(b) * 0.5, -Math.sin(b) * 0.46], [0, 0.08 + Math.cos(b) * 0.66, -Math.sin(b) * 0.6 - 0.05]], 0.09, 0.02); } a([0.355, 0.24, 0.345], [0, 0.165, -0.03]); return; }
    if (hs === 'afro') { a([0.47, 0.36, 0.44], [0, 0.32, -0.08]); two(s => a([0.2, 0.28, 0.27], [s * 0.36, 0.12, -0.1])); a([0.38, 0.3, 0.2], [0, 0.05, -0.3]); for (let i = 0; i < 26; i++) { const u = i / 26, b = i * 2.4, r = Math.sqrt(1 - (u * 0.9) ** 2); a([0.1, 0.1, 0.1], [Math.sin(b) * r * 0.47, 0.3 + u * 0.36, Math.cos(b) * r * 0.42 - 0.08], {k: 0.03}); } return; }
    base();
    if (hs === 'herisse') { [[0, 0.3, 0.55], [-0.28, 0.12, 0.35], [0.28, 0.12, 0.35], [-0.16, 0.2, 0.6], [0.16, 0.2, 0.6], [0, -0.25, 0.5], [-0.3, -0.2, 0.4], [0.3, -0.2, 0.4], [0, 0, 0.75], [-0.18, -0.1, 0.65], [0.18, -0.1, 0.65]].forEach(([x, z, h]) => t([[x * 0.6, 0.3, z * 0.6 - 0.04], [x * 1.05, 0.42 + h * 0.08, z * 0.95 - 0.04], [x * 1.55, 0.44 + h * 0.28, z * 1.35 - 0.06]], 0.12, 0.012)); frange(5, 0.24, 0); }
    else if (hs === 'frange') frange(9, 0.16, 0); else if (hs === 'meche') { frange(4, 0.25, 0); t([[0.2, 0.42, 0.16], [0.02, 0.34, 0.34], [-0.17, 0.24, 0.355], [-0.3, 0.08, 0.28]], 0.09, 0.025); t([[0.2, 0.42, 0.16], [0.26, 0.32, 0.26], [0.32, 0.18, 0.2]], 0.08, 0.025); }
    else frange(7, 0.235, 0.02);
    if (hs === 'longs') for (let i = 0; i < 9; i++) { const u = (i / 8 - 0.5) * 2, b = PI + u * 1.65; t([[Math.sin(b) * 0.28, 0.25, Math.cos(b) * 0.26 - 0.04], [Math.sin(b) * 0.385, -0.05, Math.cos(b) * 0.34 - 0.04], [Math.sin(b) * 0.37, -0.3, Math.cos(b) * 0.36 - 0.04], [Math.sin(b) * 0.33, -0.5 + u * u * 0.1, Math.cos(b) * 0.33 - 0.06]], 0.095, 0.03); }
    else if (hs === 'queue') { a([0.1, 0.09, 0.08], [0, 0.3, -0.4]); [-0.05, 0.05, 0].forEach((x, i) => t([[x, 0.3, -0.42], [x * 2, 0.2, -0.62], [x * 2.2, -0.05, -0.66], [x, -0.3 - i * 0.03, -0.55]], 0.085, 0.02)); }
    else if (hs === 'couettes') two(s => { a([0.085, 0.085, 0.085], [s * 0.4, 0.24, -0.12]); [0, 1].forEach(i => t([[s * 0.42, 0.24, -0.12], [s * 0.56, 0.14, -0.1 - i * 0.06], [s * 0.58, -0.1, -0.1 - i * 0.05], [s * (0.5 + i * 0.05), -0.3, -0.08]], 0.09, 0.02)); });
    else if (hs === 'tresses') two(s => { t([[s * 0.32, 0.12, 0.0], [s * 0.35, -0.08, 0.14]], 0.09, 0.07); for (let j = 0; j < 5; j++) a([0.075 - j * 0.007, 0.075, 0.07 - j * 0.006], [s * (0.35 - j * 0.004), -0.12 - j * 0.105, 0.19 + j * 0.012], {k: 0.016}); t([[s * 0.335, -0.62, 0.24], [s * 0.33, -0.72, 0.24]], 0.03, 0.045); });
    else if (hs === 'chignon') { a([0.17, 0.15, 0.17], [0, 0.55, -0.16]); a([0.14, 0.06, 0.14], [0, 0.42, -0.14]); }
  }, S1)))();

  /* ---------- habiller un personnage de ces formes ---------- */
  const PH = new Map(), douce = m => { if (!m || !m.color || m.isMeshBasicMaterial) return m; const id = m.color.getHex() + '|' + (m.shininess || 0) + '|' + (m.emissive ? m.emissive.getHex() : 0) + '|' + (m.transparent ? m.opacity : 1); let q = PH.get(id); if (!q) { q = new THREE.MeshPhongMaterial({color: m.color.getHex(), vertexColors: true, shininess: 14, specular: 0x222222, emissive: m.emissive ? m.emissive.getHex() : 0, transparent: !!m.transparent, opacity: m.opacity}); q.userData.shared = true; PH.set(id, q); } return q; };
  function met(o, g, m, y, x, z) { o.geometry = g; if (m) o.material = m; o.position.set(x == null ? o.position.x : x, y == null ? o.position.y : y, z == null ? o.position.z : z); }
  function ajout(par, g, m, x, y, z) { const e = new THREE.Mesh(g, m); e.position.set(x || 0, y || 0, z || 0); e.castShadow = false; e.receiveShadow = true; e.userData.trait = false; par.add(e); return e; }
  function habille(h, c, propre) {
    const mt = o => propre ? Object.assign(o.material, {vertexColors: true, flatShading: false, shininess: 14, needsUpdate: true}) && o.material : douce(o.material), statue = c.skin === c.shirt && c.skin === c.pants;
    if (h.face) h.face.g.position.set(0, -0.155, 0.366); met(h.torso, F.torse(), mt(h.torso)); met(h.head, F.tete(), mt(h.head)); if (h.hair) met(h.hair, coiffe(c.hs || 'court'), mt(h.hair));
    [h.armL, h.armR].forEach(a => { const m = a.children.find(o => o.isMesh); met(m, F.brasH(), mt(m), 0); met(a.userData.low, F.brasB(), mt(a.userData.low), 0); if (!statue) { const s = ajout(a, F.manche(), h.torso.material); s.castShadow = true; } });
    [h.legL, h.legR].forEach(a => { const m = a.children.find(o => o.isMesh); met(m, F.cuisse(), mt(m), 0); met(a.userData.low, F.mollet(), mt(a.userData.low), 0); }); h.fists.forEach(f => met(f, F.main(), mt(f)));
    h.eyes.forEach((e, i) => { met(e, OEIL, null, 0.045, (i ? 1 : -1) * 0.152, 0.337); e.rotation.y = (i ? 1 : -1) * 0.2; });
    if (!statue) { h.eyes.forEach(e => { ajout(e, visage(), M_VIS).receiveShadow = false; }); h.sourcils = ajout(h.head, sourcils(), h.hair ? h.hair.material : douce({color: new THREE.Color(0x3a2a20)})); } return h;
  }
  /* habitants : une coiffure différente selon leurs couleurs, toujours la même pour le même habitant */
  const STY = ['court', 'meche', 'frange', 'longs', 'queue', 'herisse', 'chignon', 'court', 'couettes'];
  const make0 = makeHumanoid; makeHumanoid = function (c) { const h = make0(c); try { const n = ((c.skin || 0) * 7 + (c.shirt || 0) * 13 + (c.hair || 0) * 3 + (c.pants || 0)) >>> 0, chapeau = c.hat; habille(h, Object.assign({}, c, {hs: c.hs || (chapeau ? 'court' : STY[(n >> 4) % STY.length])})); if (chapeau) h.head.children.filter(o => o.isMesh && o.geometry.type === 'BoxGeometry').forEach(o => { const p = o.geometry.parameters; if (p.width < 0.7 && p.height > 0.4) { o.geometry = forme('chapeau', (k, m) => k.l(null, m, [[0.35, -0.24], [0.33, 0.12], [0.27, 0.24], [0.01, 0.27]]), S1); o.material = douce(o.material); } else if (p.width > 0.85) { o.geometry = forme('bord', (k, m) => { k.l(null, m, [[0.3, 0.02], [0.52, 0.0], [0.56, 0.035], [0.53, 0.05], [0.3, 0.06]]); k.o(null, m, 0.35, 0.035, [0, 0.09, 0], [H2, 0, 0]); }, S1); o.material = douce(o.material); } }); } catch (e) { console.warn('modele personnage', e); } return h; };
  /* le héros existe déjà : on change ses formes sur place (ses matières restent les siennes) */
  try { habille(P, {skin: 1, shirt: 2, pants: 3}, true); } catch (e) { console.warn('modele heros', e); }

  /* ---------- tenues : coins arrondis partout, et vraies coiffures ---------- */
  const NB = {court: 0, frange: 3, meche: 2, herisse: 8, longs: 3, queue: 2, couettes: 4, tresses: 10, chignon: 2, afro: 3, crete: 2, chauve: 0}, DOUX = new Map();
  const doux = g => { if (!g || g.type !== 'BoxGeometry' || !g.parameters) return g; const {width: w, height: h, depth: d} = g.parameters, id = [w, h, d].map(v => v.toFixed(3)).join(); let q = DOUX.get(id); if (!q) { const r = Math.min(w, h, d) * 0.34, X = w / 2 - r, Y = h / 2 - r, Z = d / 2 - r; q = new THREE.BoxGeometry(w, h, d, 4, 4, 4); const p = q.attributes.position, n = q.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3(), sn = [-1, -0.62, 0, 0.62, 1]; const pos = (a, L) => { const i = Math.round((a / L + 0.5) * 4), s = sn[i], m = L / 2 - r; return i === 0 || i === 4 ? s * L / 2 : i === 2 ? 0 : s * 0 + Math.sign(s) * (m + r * 0.42); }; for (let i = 0; i < p.count; i++) { v.set(pos(p.getX(i), w), pos(p.getY(i), h), pos(p.getZ(i), d)); c.set(Math.max(-X, Math.min(X, v.x)), Math.max(-Y, Math.min(Y, v.y)), Math.max(-Z, Math.min(Z, v.z))); v.sub(c); if (v.lengthSq() > 1e-9) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); } v.add(c); p.setXYZ(i, v.x, v.y, v.z); } q.userData.shared = true; DOUX.set(id, q); } return q; };
  K3.doux = doux;
  const ao0 = applyOutfit; applyOutfit = function (key) {
    const was = outfitKey, r = ao0.apply(this, arguments); if (key === was) return r;
    try { const o = OUTFITS[key], hs = curLook().hs; if (P.hair) { P.hair.geometry = coiffe(NB[hs] == null ? 'court' : hs); if (o && o.hair) { outfitAcc.splice(0, NB[hs] || 0).forEach(m => m.parent && m.parent.remove(m)); if (hs === 'afro' || hs === 'crete') P.hair.visible = true; } if (P.sourcils) P.sourcils.visible = !(o && o.skin); }
      outfitAcc.forEach(a => a.traverse(m => { if (m.isMesh && m.geometry && m.geometry.type === 'BoxGeometry') { m.geometry = doux(m.geometry); if (m.material && m.material.flatShading) { m.material.flatShading = false; m.material.needsUpdate = true; } } })); } catch (e) { console.warn('tenue', e); } return r;
  };
  try { const k = outfitKey; if (k) { outfitKey = null; applyOutfit(k); } } catch (e) { void e; }
  Object.assign(K3, {habille, coiffe});
})();
