/* ===== Armures en relief selon leur matière, et armes dont l'allure change avec leur expérience ===== */
(() => {
  'use strict';
  const K = window.K2, K3 = window.K3D, {two, PI, shade, mix, fige} = K3, H2 = PI / 2, V = THREE.Vector3, OR = 0xffc933;

  /* ---------- une coque carrée aux coins doux, à la forme des personnages, qui entoure un membre (r = demi-largeur, a = ouverture vers l'avant en radians) ---------- */
  const coque = (k, m, w, h, d, p, a, haut, net) => k.op(null, m, sg => { const n = Math.max(24, sg * 2 - sg * 2 % 8), P = [], IX = [], U = [], ep = 0.03, R = (th, e) => { const c = Math.cos(th), s = Math.sin(th), q = Math.pow(Math.pow(Math.abs(s), 12) + Math.pow(Math.abs(c), 12), -1 / 12); return [s * q * (w + e), c * q * (d + e)]; }, A = (a || 0) / 2, tour = !a;
    for (let i = 0; i <= n; i++) { const th = A + (PI * 2 - A * 2) * i / n, o = R(th, 0), q = R(th, -ep), f = haut || 1, o1 = [o[0] * f, o[1] * f], q1 = [q[0] * f, q[1] * f]; [[o, -h / 2], [o1, h / 2], [q1, h / 2], [q, -h / 2], [o, -h / 2]].forEach(([x, y], j) => { P.push(x[0], y, x[1]); U.push(i / n * 4, j); }); }
    const nb = 5; for (let i = 0; i < n; i++) for (let j = 0; j < nb - 1; j++) { const x = i * nb + j, y = x + nb; IX.push(x, y, x + 1, y, y + 1, x + 1); } if (!tour) { IX.push(0, 1, 2, 0, 2, 3); const z = n * nb; IX.push(z, z + 2, z + 1, z, z + 3, z + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(IX); const e = g.toNonIndexed(); e.computeVertexNormals(); return e; }, p, null, net);
  const rivets = (k, m, L, r) => L.forEach(p => k.s(null, m, [r || 0.03, r || 0.03, r || 0.03], p, {q: 0.6, net: 1}));

  /* cinq familles de matière, avec chacune son relief ; les autres minerais : métal serti de pierres de leur couleur */
  function matiere(k, id) {
    const c = FORGE_MATS[id] ? FORGE_MATS[id].color : 0x9aa2b4;
    if (id === 'pierre') { const m = k.m('rock', 0x8a8478), b = k.m('rock', 0x5f5a52), h = k.m('fur', 0x6f9a4a); return {m, b, orne: (p, i) => { k.d(null, i % 2 ? b : m, [0.09, 0.07, 0.06], p, [i, i * 2, 0]); if (i % 3 === 0) k.s(null, h, [0.07, 0.03, 0.05], [p[0], p[1] + 0.05, p[2]], {net: 1}); }}; }
    if (id === 'fer') { const m = k.m('metal', 0xa4adbe), b = k.m('metal', 0x5a6274); return {m, b, orne: p => rivets(k, b, [p], 0.035)}; }
    if (id === 'cristalmine') { const m = k.m('crystal', c), b = k.m('metal', 0x5a6a9a), q = k.m('crystal', mix(c, 0xffffff, 0.5)); return {m, b, orne: (p, i) => k.d(null, i % 2 ? q : m, [0.045, 0.13 + (i % 3) * 0.03, 0.045], [p[0], p[1] + 0.04, p[2]], [p[2] * 0.7, 0, -p[0] * 0.8])}; }
    if (id === 'mithril') { const m = k.m('metal', 0xd4e4f4), b = k.m('metal', 0x7fa8d0), r = k.g(0x7fe8ff); return {m, b, rune: r, orne: (p, i) => { const z = p[2] >= 0 ? 1 : -1; k.op(null, r, () => new THREE.BoxGeometry(0.018, 0.09, 0.018), p); k.op(null, r, () => new THREE.BoxGeometry(0.055, 0.018, 0.018), [p[0], p[1] + (i % 2 ? 0.03 : -0.02), p[2] + z * 0.001]); }}; }
    if (id === 'ambre') { const m = k.m('wet', 0xf0a020), b = k.m('bark', 0x7a4a26), v = k.m('gel', 0xffc860); return {m, b, orne: (p, i) => { k.s(null, v, [0.075, 0.06, 0.045], p, {net: 1}); if (i % 2) k.s(null, k.m('chitin', 0x3a2414), [0.022, 0.014, 0.014], [p[0], p[1], p[2] + (p[2] >= 0 ? 0.03 : -0.03)], {net: 1}); }}; }
    const g = k.m('crystal', c), brut = /or|argent|cuivre|bronze|titane|acier|platine|nickel/.test(id); return {m: k.m('metal', brut ? c : mix(c, 0x9aa2b4, 0.35)), b: k.m('metal', shade(c, -0.25)), orne: p => k.d(null, brut ? k.m('metal', shade(c, 0.12)) : g, [0.05, 0.06, 0.04], p)};
  }
  const PIECE = {
    casque: (k, M, x) => {
      const o = x ? k.m('metal', OR) : M.b; k.s(null, M.m, [0.475, 0.36, 0.475], [0, 0.24, 0], {e: 0.3, q: 1.3, f: (X, Y, Z) => [X, Math.max(-0.02, Y), Z]}); coque(k, M.m, 0.47, 0.6, 0.47, [0, -0.03, 0], 2.1); coque(k, o, 0.49, 0.08, 0.49, [0, 0.23, 0], 0);
      k.x(null, M.b, [[-0.05, 0.2], [0.05, 0.2], [0.045, -0.1], [0, -0.16], [-0.045, -0.1]], 0.05, [0, 0.0, 0.47], null, {bv: 0.012}); two(s => { k.s(null, M.b, [0.05, 0.1, 0.1], [s * 0.48, 0.02, 0.02]); k.s(null, o, [0.035, 0.045, 0.045], [s * 0.52, 0.02, 0.02]); });
      [0.62, 1.4, 2.3, 3.14, -2.3, -1.4, -0.62].forEach((a, i) => M.orne([Math.sin(a) * 0.5, 0.33, Math.cos(a) * 0.5], i));
      if (x) { const cr = k.m('cloth', 0xe0304a); for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.36; k.s(null, cr, [0.05, 0.15, 0.09], [0, 0.26 + Math.cos(a) * 0.4, -Math.sin(a) * 0.42 - 0.02], {r: [-a, 0, 0]}); } k.d(null, k.m('crystal', 0xff3b5c), [0.05, 0.065, 0.03], [0, 0.28, 0.5]); }
    },
    plastron: (k, M, x) => {
      const o = x ? k.m('metal', OR) : M.b; coque(k, M.m, 0.49, 0.6, 0.34, [0, 0.14, 0], 0, 0.98); coque(k, M.m, 0.485, 0.22, 0.33, [0, -0.25, 0], 0, 1.0); two(s => k.s(null, M.m, [0.225, 0.175, 0.1], [s * 0.21, 0.21, 0.3], {e: 0.85})); [0, -0.14].forEach((y, i) => two(s => k.s(null, M.m, [0.17, 0.065, 0.06], [s * 0.16, -0.02 + y, 0.315 - i * 0.01], {e: 0.7})));
      coque(k, o, 0.5, 0.07, 0.355, [0, -0.18, 0], 0); k.o(null, o, 0.27, 0.045, [0, 0.45, 0], [H2, 0, 0]); k.x(null, o, [[-0.09, 0.05], [0.09, 0.05], [0.07, -0.06], [0, -0.11], [-0.07, -0.06]], 0.04, [0, -0.17, 0.35], null, {bv: 0.012});
      two(s => { [[0.24, 0], [0.2, -0.08], [0.15, -0.15]].forEach(([r, y], i) => k.s(null, i % 2 ? M.b : M.m, [r, 0.115, r * 1.35], [s * (0.55 + i * 0.03), 0.44 + y, 0], {e: 0.85, f: (X, Y, Z) => [X, Math.max(-0.05, Y), Z]})); k.t(null, o, [[s * 0.38, 0.42, 0.24], [s * 0.72, 0.36, 0.22], [s * 0.76, 0.34, 0], [s * 0.72, 0.36, -0.22], [s * 0.38, 0.42, -0.24]], 0.025); M.orne([s * 0.58, 0.56, 0.1], 0); M.orne([s * 0.62, 0.55, -0.12], 1); M.orne([s * 0.4, 0.02, 0.36], 2); M.orne([s * 0.4, 0.33, 0.34], 3); M.orne([s * 0.3, 0.3, -0.36], 4); });
      if (x) { k.x(null, k.m('metal', OR), Array.from({length: 10}, (_, i) => { const a = i / 10 * PI * 2, q = i % 2 ? 0.06 : 0.135; return [Math.sin(a) * q, Math.cos(a) * q]; }), 0.03, [0, 0.24, 0.41], null, {bv: 0.008}); k.d(null, k.m('crystal', 0x3b8cff), [0.045, 0.045, 0.03], [0, 0.24, 0.44]); }
    },
    jambieres: (k, M, x) => { const o = x ? k.m('metal', OR) : M.b; coque(k, M.m, 0.215, 0.4, 0.215, [0, -0.2, 0], 0, 1.05); coque(k, o, 0.23, 0.05, 0.23, [0, -0.03, 0], 0); k.s(null, M.b, [0.13, 0.12, 0.09], [0, -0.39, 0.2], {e: 0.8}); k.s(null, o, [0.06, 0.06, 0.05], [0, -0.39, 0.27]); [-0.12, -0.24].forEach((y, i) => { k.t(null, M.b, [[-0.19, y, 0.2], [0, y - 0.05, 0.235], [0.19, y, 0.2]], 0.018); M.orne([0, y + 0.03, 0.23], i); }); },
    bottes: (k, M, x) => { const o = x ? k.m('metal', OR) : M.b; coque(k, M.m, 0.21, 0.24, 0.215, [0, -0.56, 0], 0, 1.08); k.s(null, M.m, [0.215, 0.125, 0.31], [0, -0.68, 0.09], {e: 0.4, f: (X, Y, Z) => [X, Math.max(-0.07, Y), Z]}); [0.18, 0.27, 0.35].forEach((z, i) => k.t(null, M.b, [[-0.19 + i * 0.02, -0.7, z], [0, -0.575 - i * 0.022, z + 0.01], [0.19 - i * 0.02, -0.7, z]], 0.018)); coque(k, o, 0.235, 0.05, 0.24, [0, -0.45, 0], 0); M.orne([0, -0.52, 0.23], 0); two(s => M.orne([s * 0.21, -0.55, 0.05], 1)); if (x) two(s => k.x(null, k.m('feather', 0xffffff), [[0, 0], [0.2, 0.05, 0.12, -0.03], [0.26, 0.18, 0.26, 0.1], [0.1, 0.13], [0, 0.1]], 0.02, [s * 0.225, -0.56, -0.04], [0, H2 + s * 0.25, 0], {bv: 0.005})); }
  };
  const piece = (slot, a) => fige(`armure_${slot}_${a.m}_${a.x ? 1 : 0}`, {color: 0xffffff}, k => PIECE[slot](k, matiere(k, a.m), !!a.x), {seg: 0.75});
  K3.pieceArmure = piece;
  const plat = applyArmorLook; applyArmorLook = function (sig) {
    if (sig === armorShown) return; const ar = armorFromSig(sig);
    try {
      armorAcc.forEach(m => m.parent && m.parent.remove(m)); armorAcc = [];
      const met = (par, slot) => { const g = piece(slot, ar[slot]); g.traverse(m => { if (m.isMesh && !m.userData.trait) { m.userData.armorPiece = 1; } }); par.add(g); armorAcc.push(g); };
      if (ar.casque) met(P.head, 'casque'); if (ar.plastron) met(P.torso, 'plastron'); [P.legL, P.legR].forEach(l => { if (ar.jambieres) met(l, 'jambieres'); if (ar.bottes) { const bas = l.userData.low || l; met(bas, 'bottes'); /* la botte suit le mollet, mais ses mesures partent de la hanche */ let y = 0; for (let o = bas; o && o !== l; o = o.parent) y += o.position.y; armorAcc[armorAcc.length - 1].position.y = -y; } });
      armorShown = sig;
    } catch (e) { console.warn('armure', e); armorShown = null; plat(sig); }
  };
  try { armorShown = null; applyArmor(); } catch (e) { void e; }

  /* ================= armes : gravures, pierres et lueur selon l'étape (Aguerrie, Héroïque, Épique, Légendaire) ================= */
  const TEINTE = [0, 0x7ee0a1, 0x7fb8ff, 0xc48cff, OR], RUNES = [];
  const rune = i => { if (!RUNES[i]) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 7; x.lineCap = x.lineJoin = 'round'; x.shadowColor = '#fff'; x.shadowBlur = 7; [[[32, 8], [32, 56]], [[32, 12], [16, 26]], [[32, 12], [48, 26]], i % 2 ? [[18, 44], [46, 44]] : [[32, 34], [48, 46]], i % 3 ? [[32, 36], [18, 48]] : [[20, 34], [44, 34]]].slice(0, 3 + i % 3).forEach(L => { x.beginPath(); L.forEach((p, j) => (j ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); }); RUNES[i] = new THREE.CanvasTexture(c); } return RUNES[i]; };
  const PLAN = new THREE.PlaneGeometry(1, 1), ANNEAU = new THREE.TorusGeometry(1, 0.22, 6, 18), GEMME = new THREE.OctahedronGeometry(1, 0), M = new Map();
  const mr = (i, c) => { const k = 'r' + i + c; if (!M.has(k)) { const m = new THREE.MeshBasicMaterial({map: rune(i), color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3}); m.userData.shared = true; M.set(k, m); } return M.get(k); }, mo = c => { const k = 'm' + c; if (!M.has(k)) { const m = new THREE.MeshPhongMaterial({color: c, shininess: 110, specular: 0xffffff, emissive: new THREE.Color(c).multiplyScalar(0.25)}); m.userData.shared = true; M.set(k, m); } return M.get(k); };
  const ray = new THREE.Raycaster();
  function orner(g, n) {
    if (!n || !g || g.userData.orne) return g; const L = []; g.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), b = new THREE.Box3(), v = new V(); g.traverse(o => { if (!o.isMesh || !o.visible || o.userData.trait || o.isSkinnedMesh || !o.geometry.attributes.position) return; L.push(o); const a = o.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 400)); for (let i = 0; i < a.count; i += st) b.expandByPoint(v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv)); }); if (!L.length || b.isEmpty()) return g;
    const s = b.getSize(new V()), ax = ['x', 'y', 'z'].sort((p, q) => s[q] - s[p]), l = ax[0], w = ax[1], e = ax[2], c = b.getCenter(new V()), sens = Math.abs(b.max[l]) >= Math.abs(b.min[l]) ? 1 : -1, bout = sens > 0 ? b.max[l] : b.min[l], G = new THREE.Group(); G.userData.orne217 = true;
    const touche = (u, side, d) => { const o = new V(), dir = new V(); o[l] = bout * u; o[w] = c[w] + (d || 0); o[e] = side > 0 ? b.max[e] + 0.3 : b.min[e] - 0.3; dir[e] = -side; ray.set(o.clone().applyMatrix4(g.matrixWorld), dir.clone().transformDirection(g.matrixWorld)); const h = ray.intersectObjects(L, false)[0]; return h ? {p: h.point.clone().applyMatrix4(inv), n: dir.clone().negate()} : null; };
    const chercher = (u, side) => { for (const d of [0, 0.12, -0.12, 0.26, -0.26, 0.4, -0.4]) { const h = touche(u, side, d * s[w]); if (h) return h; } return null; }, ec = Math.max(0.05, Math.min(0.13, s[w] * 0.4)), col = TEINTE[n];
    /* 1 : anneaux gravés ; 2 : runes ; 3 : pierres précieuses et lueur ; 4 : or partout, lueur vive et étincelles */
    const Z = new V(0, 0, 1), po = (o, h, t) => { o.position.copy(h.p).addScaledVector(h.n, 0.006); o.quaternion.setFromUnitVectors(Z, h.n); if (t) { const y = new V(0, 1, 0).applyQuaternion(o.quaternion), x = new V(); x[l] = 1; o.rotateZ(Math.atan2(new V().crossVectors(y, x).dot(h.n), y.dot(x))); } G.add(o); return o; };
    (n >= 4 ? [0.16, 0.24, 0.9] : [0.16, 0.24]).forEach(u => { const h1 = chercher(u, 1), h2 = chercher(u, -1); if (!h1 || !h2) return; const o = new THREE.Mesh(ANNEAU, mo(n >= 4 ? OR : n >= 3 ? 0xd8c8f0 : n >= 2 ? 0xc8d8ee : 0xb8c0cc)), r = Math.max(0.025, Math.min(0.16, Math.abs(h1.p[e] - h2.p[e]) / 2 + 0.012)); o.position.copy(h1.p).add(h2.p).multiplyScalar(0.5); const x = new V(); x[l] = 1; o.quaternion.setFromUnitVectors(Z, x); o.scale.setScalar(r); G.add(o); });
    if (n >= 2) for (let i = 0; i < 3 + n; i++) [1, -1].forEach(sd => { const h = chercher(0.34 + i / (2 + n) * 0.5, sd); if (!h) return; const o = new THREE.Mesh(PLAN, mr((i * 2 + n) % 6, col)); o.scale.setScalar(ec * (n >= 4 ? 1.25 : 1.05)); po(o, h, true); });
    if (n >= 3) [1, -1].forEach(sd => [0.29, n >= 4 ? 0.94 : null].forEach((u, i) => { const h = u && chercher(u, sd); if (!h) return; const o = new THREE.Mesh(GEMME, mo(n >= 4 ? 0xff3b5c : 0xb06cff)); po(o, h); o.scale.set(ec * 0.34, ec * 0.42, ec * 0.24); void i; }));
    if (n >= 3) { const k = n >= 4 ? 3 : 2; for (let i = 0; i < k; i++) { const h = glowSprite(col, s[l] * (n >= 4 ? 0.36 : 0.28)); h.material.opacity = n >= 4 ? 0.2 : 0.13; h.position.copy(c); h.position[l] = bout * (0.4 + i * 0.5 / k); G.add(h); } }
    if (n >= 4) for (let i = 0; i < 4; i++) { const h = glowSprite(0xfff2b0, 0.12); h.position.copy(c); h.position[l] = bout * (0.35 + i * 0.17); G.add(h); const ph = i * 1.7; h.onBeforeRender = () => { const t = performance.now() / 1000 * 2.4 + ph; h.position[w] = c[w] + Math.sin(t) * (s[w] * 0.5 + 0.05); h.position[e] = c[e] + Math.cos(t) * (s[e] * 0.5 + 0.07); }; }
    g.add(G); g.userData.orne = n; return g;
  }
  const etape = id => { try { return window.stageArme && S ? stageArme(id) : 0; } catch (e) { return 0; } };
  K3.orner = orner; K3.etapeArme = etape;
  const eq = equip; equip = function () { const r = eq.apply(this, arguments); try { if (weaponMesh) { const p = weaponMesh.parent, q = weaponMesh.rotation.x; orner(weaponMesh, etape(curWeaponId())); void p; void q; } } catch (e) { console.warn('allure', e); } return r; };
  /* les autres joueurs voient aussi l'allure de ton arme */
  HOOK.state.push(st => { const n = S ? etape(curWeaponId()) : 0; if (n) st.wev = n; });
  HOOK.remote.push((R, p) => { const n = p.wev | 0; if (R && R.wm && n > 0 && n < 5 && R.wm.userData.orne !== n) { if (R.wm.userData.orne) { R.wm.children.filter(c => c.userData.orne217).forEach(c => R.wm.remove(c)); R.wm.userData.orne = 0; } orner(R.wm, n); } });
  K.tests.allure218 = n => { S.combat2 = S.combat2 || {}; S.combat2.wxp = S.combat2.wxp || {}; S.combat2.wxp[curWeaponId()] = [0, 50, 200, 600, 1500][n]; equip(); return weaponMesh.userData.orne || 0; };
})();
