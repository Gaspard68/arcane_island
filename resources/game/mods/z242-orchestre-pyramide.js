/* ===== Liste 9, étape 8 : orchestre à plusieurs (/orchestre) et pyramide de joueurs (/pyramide) — sur le moteur commun NX.host ===== */
(() => {
  'use strict';
  const K = window.K2, NX = window.NX, {host, nomDe} = NX, COL = [0xe53935, 0x3a8dff, 0x4cc36b, 0xffc933, 0xb48cff, 0xff9a3c], hex = c => '#' + c.toString(16).padStart(6, '0');
  const W0 = m => { worldGroup.add(m); return m; }, put = (g, m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; }, moiK = k => k === NX.moi();
  const disque = (r, c, y, z) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshLambertMaterial({color: c})); m.rotation.x = -Math.PI / 2; m.position.set(0, y, z || 0); m.receiveShadow = true; return W0(m); };
  const choix = (act, v, l) => K.row(l.map(([n, t]) => K.btn(act, t, ` data-k="${n}" aria-pressed="${n === v}"`, n === v ? 'green' : 'alt')).join(''));
  const gens = i => ({skin: [0xf5c99b, 0xc98a5a, 0x8b5a3a][i % 3], shirt: COL[i % 6], pants: 0x3a3a42, hair: [0x4a2f1b, 0x1d1d28, 0xc9a26a][i % 3]});

  /* ================= 53. orchestre à plusieurs ================= */
  const OR = 'k2_orchestre', INS = [['🎶', 'Xylophone'], ['🎸', 'Guitare'], ['🎺', 'Trompette'], ['🥁', 'Tambour']], OV = {ins: 0, air: 0}, DEP = 2.4, VOIES = [0xff5a6a, 0xffc933, 0x4aa8ff];
  const N = {/*fr*/C: 60, /*fr*/D: 62, /*fr*/E: 64, /*fr*/F: 65, /*fr*/G: 67, /*fr*/A: 69, /*fr*/B: 71, /*fr*/c: 72, /*fr*/g: 55}, AC = {/*fr*/C: [48, 52, 55], /*fr*/G: [47, 50, 55], /*fr*/F: [45, 48, 53]};
  /* des airs du domaine public : la note, puis sa durée en temps ; les accords, un par mesure */
  const AIRS = [
    ['🔔 Frère Jacques', 104, /*fr*/'C1D1E1C1C1D1E1C1E1F1G2E1F1G2G.5A.5G.5F.5E1C1G.5A.5G.5F.5E1C1C1g1C2C1g1C2', /*fr*/'CCCCCCCC', 2],
    ['🌞 Ode à la joie', 112, /*fr*/'E1E1F1G1G1F1E1D1C1C1D1E1E1.5D.5D2E1E1F1G1G1F1E1D1C1C1D1E1D1.5C.5C2D1D1E1C1D1E.5F.5E1C1D1E.5F.5E1D1C1D1g2E1E1F1G1G1F1E1D1C1C1D1E1D1.5C.5C2', /*fr*/'CGCGCGCCGGGGCGCC', 1],
    ['🛷 Vive le vent', 138, /*fr*/'E1E1E2E1E1E2E1G1C1.5D.5E4F1F1F1.5F.5F1E1E1E.5E.5E1D1D1E1D2G2E1E1E2E1E1E2E1G1C1.5D.5E4F1F1F1.5F.5F1E1E1E.5E.5G1G1F1D1C4', /*fr*/'CCCCFCGGCCCCFCGC', 1],
    ['🌙 Au clair de la lune', 108, /*fr*/'C1C1C1D1E2D2C1E1D1D1C4C1C1C1D1E2D2C1E1D1D1C4D1D1D1D1A2A2D1C1B1A1G4C1C1C1D1E2D2C1E1D1D1C4', /*fr*/'CCGCCCGCGFGGCCGC', 1]];
  const partoches = {};
  function partoche(air, ins) {
    const cle = air + ',' + ins; if (partoches[cle]) return partoches[cle];
    const [, bpm, mel, acc, fois] = AIRS[air], b = 60 / bpm, m = [], out = []; let t = 0;
    for (const x of mel.matchAll(/*fr*/ /([A-Gcg])(\d?\.?\d)/g)) { m.push([t, N[x[1]], +x[2]]); t += +x[2]; }
    const T = t, bars = Math.ceil(T / 4), haut = m.map(x => x[1]), lo = Math.min(...haut), hi = Math.max(...haut), voie = p => clamp(Math.floor((p - lo) / (hi - lo + 0.01) * 3), 0, 2);
    for (let f = 0; f < fois; f++) {
      if (ins === 0) m.forEach(([s, p, d]) => out.push([s + f * T, voie(p), [p + 12], d]));
      else if (ins === 1) for (let i = 0; i < bars; i++) { const a = AC[acc[i % acc.length]]; [0, 1, 2, 3].forEach(q => out.push([i * 4 + q + f * T, q < 3 ? q : 1, q ? [a[q % 3] + 12] : a.map(x => x + 12), 1.6])); }
      else if (ins === 2) { let der = -9; m.forEach(([s, p]) => { if (s % 2 === 0 && s - der >= 2) { der = s; out.push([s + f * T, voie(p), [p], 1.8]); } }); }
      else for (let i = 0; i < T; i++) { out.push([i + f * T, i % 2 ? 2 : 0, [i % 2 ? 'tchac' : 'boum'], 0.5]); if (i % 4 === 3) out.push([i + 0.5 + f * T, 1, ['tss'], 0.3]); }
    }
    const l = out.map(([s, v, p, d]) => ({t: DEP + s * b, v, p, d: d * b})); l.fin = DEP + T * fois * b + 1.2; l.b = b; return (partoches[cle] = l);
  }
  function sonne(ins, n, vol) {
    n.p.forEach((p, i) => {
      if (p === 'boum') { tone(120, 0.22, {type: 'sine', slide: 45, vol: vol * 1.9}); return; } if (p === 'tchac') { noise(0.13, {vol: vol * 0.9, freq: 1800}); return; } if (p === 'tss') { noise(0.06, {vol: vol * 0.5, freq: 6000}); return; }
      const f = 440 * Math.pow(2, (p - 69) / 12);
      if (ins === 0) { tone(f, 0.5, {type: 'sine', vol}); tone(f * 4, 0.12, {type: 'sine', vol: vol * 0.25}); } else if (ins === 1) tone(f, 0.9, {type: 'triangle', vol: vol * 0.9, at: i * 0.018, filter: 2400}); else tone(f, Math.min(1.1, n.d), {type: 'sawtooth', vol: vol * 0.4, attack: 0.04, filter: 1500, rev: 0.2});
    });
  }
  const danse = [];
  K.world(OR, 'Le kiosque de l’orchestre', 'Jouez ensemble : le village danse', 40, {sansHerbe: true, ground: 0x7ac46a, sand: 0xe8d29a, sea: 0x3a9fe0, sky: 0xffd9b0}, () => {
    const so = put(worldGroup, CYL(9.4, 9.8, 0.9, 0xb9794a, 40), 0, 0.05, -2); so.receiveShadow = true; const pl = disque(9.2, 0xe0a868, 0.52, -2); pl.receiveShadow = true; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.39; if (Math.cos(a) > 0.2) continue; const p = put(worldGroup, CYL(0.2, 0.24, 6.4, 0xfff4e0, 12), Math.sin(a) * 8.6, 3.6, Math.cos(a) * 8.6 - 2); p.castShadow = true; }
    const toit = put(worldGroup, mesh(new THREE.ConeGeometry(10.6, 3.2, 8), 0xd9534a), 0, 8.4, -2); toit.rotation.y = 0.39; toit.castShadow = true; put(worldGroup, SPH(0.4, 0xffd84a), 0, 10.2, -2); const fond = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 8.8, 6, 24, 1, true, Math.PI * 0.68, Math.PI * 0.64), new THREE.MeshLambertMaterial({color: 0x7b3f8f, side: THREE.DoubleSide})); fond.position.set(0, 3.5, -2); W0(fond);
    for (let i = 0; i < 13; i++) { const a = -1.3 + i / 12 * 2.6, s = put(worldGroup, SPH(0.2, COL[i % 6], {basic: true}), Math.sin(a) * 9.9, 6.6 - Math.sin(i / 12 * Math.PI) * 0.35, Math.cos(a) * 9.9 - 2); animated.push(t => { s.scale.setScalar(1 + Math.max(0, Math.sin(t * 5 + i)) * 0.35); }); }
    danse.length = 0; for (let i = 0; i < 26; i++) { /* des villageois devant et de chaque côté de la scène */ const cote = i < 18, sg = i % 2 ? 1 : -1, k = i >> 1, x = cote ? sg * (6.6 + (k % 3) * 2.1 + (k > 5 ? 0.9 : 0)) : (i - 21.5) * 2.2, z = cote ? 9.4 - Math.floor(k / 3) * 2.2 : 13.5, h = makeHumanoid(gens(i)), ry = Math.atan2(-x, -2 - z); h.g.position.set(x, 0, z); h.g.rotation.y = ry; W0(h.g); danse.push([h, x, z, i, ry]); }
    [[-17, 1], [17, 1], [-19, 13], [19, 13], [-14, -12], [14, -12]].forEach(([x, z], i) => { put(worldGroup, CYL(0.3, 0.45, 3.4, 0x7a5433, 10), x, 1.7, z); [[0, 4.8, 0, 2], [1.2, 4.1, 0.3, 1.4], [-1, 4.2, -0.4, 1.4]].forEach(([a, y, b, q], j) => { const m = put(worldGroup, SPH(q, [0x5fa844, 0x6cb84e, 0x549a3c][(i + j) % 3]), x + a, y, z + b); m.scale.y = 0.85; m.castShadow = true; }); colliders.push({x, z, r: 0.7}); });
    animated.push(t => { const H = orch, G = H.G, on = worldId === OR && G && H.r.phase === 'on', h = on ? clamp((G.s.h || 0) / 100, 0, 1) : 0.12, b = on ? partoche(G.s.a || 0, 0).b : 0.6, u = (on ? H.r.time() : t) / b * Math.PI; danse.forEach(([q, x, z, i, ry]) => { const s = Math.abs(Math.sin(u + (h > 0.75 ? 0 : i))), k = h > 0.45 ? 1 : 0.25; q.g.position.y = s * h * 0.75 * k; q.g.position.x = x + Math.sin(u / 2) * h * 0.55; q.g.rotation.y = ry + (h > 0.8 ? Math.sin(u / 2 + i) * 0.7 : 0); q.armL.rotation.x = -2.7 * h * s * k; q.armR.rotation.x = -2.7 * h * (1 - s) * k; }); });
    K.exit(0, 27, 0xffc933);
  });
  /* l'instrument devant le musicien ; renvoie ce qui bouge quand il joue */
  function instrument(i) {
    const g = new THREE.Group(); let b;
    if (i === 0) { put(g, B(1.9, 0.12, 0.8, 0x7a4a26), 0, 0.92, 0.95); [-0.8, 0.8].forEach(x => put(g, B(0.1, 0.9, 0.6, 0x5a3418), x, 0.45, 0.95)); for (let k = 0; k < 8; k++) put(g, B(0.18, 0.07, 0.8 - k * 0.05, [0xe53935, 0xff8a3c, 0xffc933, 0x4cc36b, 0x2bb8a8, 0x3a8dff, 0x7a5ad8, 0xe85ab0][k]), -0.78 + k * 0.222, 1.02, 0.95); b = put(g, new THREE.Group(), 0, 1.3, 0.8); [-0.3, 0.3].forEach(x => { const m = put(b, CYL(0.025, 0.025, 0.6, 0xf0dcb0, 6), x, 0, -0.1); m.rotation.x = 1.1; put(b, SPH(0.09, 0xffffff), x, -0.13, 0.17); }); }
    else if (i === 1) { b = put(g, new THREE.Group(), 0, 1.05, 0.42); b.rotation.z = 0.5; const c = put(b, CYL(0.42, 0.42, 0.16, 0xd98a3a, 20), -0.25, 0, 0); c.rotation.x = Math.PI / 2; const d = put(b, CYL(0.31, 0.31, 0.16, 0xe09a4a, 20), 0.2, 0, 0); d.rotation.x = Math.PI / 2; const o = put(b, CYL(0.13, 0.13, 0.02, 0x2a1a10, 16), 0, 0, 0.09); o.rotation.x = Math.PI / 2; put(b, B(1.05, 0.12, 0.07, 0x5a3418), 0.95, 0, 0.03); put(b, B(0.26, 0.2, 0.08, 0x3a2010), 1.55, 0, 0.03); }
    else if (i === 2) { b = put(g, new THREE.Group(), 0, 1.72, 0.45); const T = (r1, r2, h, y, z) => { const m = put(b, CYL(r1, r2, h, 0xffcf3a, 16), 0, y, z); m.rotation.x = Math.PI / 2; m.material = new THREE.MeshPhongMaterial({color: 0xffcf3a, shininess: 110}); return m; }; T(0.05, 0.05, 0.9, 0, 0.45); T(0.3, 0.06, 0.38, 0, 1.06); T(0.05, 0.05, 0.55, -0.18, 0.5); [-0.1, 0.02, 0.14].forEach(z => put(b, CYL(0.035, 0.035, 0.3, 0xf2f2f7, 8), 0, 0.02, 0.5 + z)); }
    else { const t = put(g, CYL(0.55, 0.5, 0.75, 0xd9403a, 24), 0, 0.62, 0.95), p = put(g, CYL(0.56, 0.56, 0.06, 0xfff4e0, 24), 0, 1.01, 0.95); void t; void p; [0.3, 0.94].forEach(y => put(g, CYL(0.57, 0.57, 0.06, 0xffc933, 24), 0, y, 0.95)); const c = put(g, CYL(0.42, 0.42, 0.03, 0xf0c040, 20), 0.95, 1.4, 0.8); c.rotation.z = 0.2; put(g, CYL(0.03, 0.03, 1.4, 0x8b8f9a, 6), 0.95, 0.7, 0.8); b = put(g, new THREE.Group(), 0, 1.35, 0.8); [-0.25, 0.25].forEach(x => { const m = put(b, CYL(0.03, 0.03, 0.65, 0xe8c890, 6), x, 0, 0); m.rotation.x = 1.1; }); }
    b.userData.y = b.position.y; return {g, b, i, hit: -9};
  }
  const orch = host({id: OR, panel: 'k2_orchestre', key: 'orchestre', msg: '🎼 À tes notes', nojoy: true, size: n => clamp(n, 4, 8),
    init: (G, r) => { const n = G.e.length; G.e.forEach((e, i) => { e.x = (i - (n - 1) / 2) * Math.min(3.4, 15 / n); e.z = 1.2 - Math.abs(i - (n - 1) / 2) * 0.35; e.r = 0; e.y = 0.52; e.o = i % 4; e.f = 0; }); G.s = {h: 40, a: (r.seed || 0) % AIRS.length, p: G.e.map(() => 0)}; },
    start: (G, m) => { G.local = {dit: false}; G.obj = new Map(); piste(true); const e = G.e[m]; if (e) toast(`${INS[OV.ins][0]} Touche la bonne couleur quand la note arrive sur la ligne`, '#ffc933'); },
    on: (G, i, d) => {
      const e = G.e[i]; if (d.ins != null) { e.o = clamp(Math.floor(+d.ins) || 0, 0, 3); e.pris = 1; const lib = [0, 1, 2, 3].filter(q => !G.e.some(x => (x.k >= 0 && x.pris) && x.o === q)); G.e.filter(x => x.k < 0).forEach((x, j) => { x.o = lib.length ? lib[j % lib.length] : j % 4; }); }
      if (d.q != null) { e.f = clamp(+d.q || 0, 0, 100); G.s.p[i] = clamp(+d.p || 0, 0, 100); }
    },
    host: (G, dt, r) => { let a = 0, b = 0; G.e.forEach((e, i) => { if (e.k < 0) { e.f = 74 + Math.sin(r.time() * 0.7 + i * 2) * 8; G.s.p[i] = 78; } const w = e.k < 0 ? 1 : 4; a += e.f * w; b += w; }); if (r.time() > DEP + 1) G.s.h += (a / b - G.s.h) * Math.min(1, dt * 0.7); if (r.time() > partoche(G.s.a, 0).fin) G.s.fin = 1; },
    view: (G, dt, me, r, o) => {
      const e = G.e[me], t = r.time(), L = G.local; if (!L) return;
      if (e) { player.pos.set(e.x, 0, e.z); player.rot = 0; player.jy = 0.52; player.vy = 0; } else player.pos.set(0, 0, 11);
      if (r.phase === 'on' && e && !L.dit) { L.dit = true; orch.act({ins: OV.ins}); L.ins = OV.ins; L.no = partoche(G.s.a, OV.ins).map(n => Object.assign({}, n)); L.ok = L.vu = 0; L.rec = []; L.env = 0; L.serie = 0; L.i = 0; }
      G.e.forEach((q, i) => {
        let m = G.obj.get(i); const ins = i === me && L.ins != null ? L.ins : r.phase === 'on' || i !== me ? q.o : OV.ins; if (!m || m.i !== ins || m.g.parent !== worldGroup) { if (m && m.g.parent) m.g.parent.remove(m.g); m = instrument(ins); W0(m.g); G.obj.set(i, m); m.j = 0; m.l = partoche(G.s.a, ins); while (m.j < m.l.length && m.l[m.j].t < t) m.j++; }
        m.g.position.set(q.x, 0.52, q.z);
        if (r.phase === 'on' && i !== me) while (m.j < m.l.length && m.l[m.j].t <= t) { const n = m.l[m.j++]; if (t - n.t < 0.25 && Math.random() * 100 < q.f + 12) { sonne(ins, n, 0.035); m.hit = t; } }
        const c = Math.max(0, 1 - (t - m.hit) / 0.22); m.b.position.y = m.b.userData.y - (ins === 0 || ins === 3 ? Math.sin(c * Math.PI) * 0.22 : 0); m.b.rotation.x = ins === 2 ? -c * 0.25 : 0; if (ins === 1) m.b.rotation.z = 0.5 + c * 0.12; const h = q.k < 0 ? q.h : moiK(q.k) ? P : null; if (h) { h.armL.rotation.x = -(ins === 2 ? 1.75 : 1.05) - c * 0.25; h.armR.rotation.x = -(ins === 2 ? 1.75 : 1.05) + c * 0.25; }
      });
      if (r.phase === 'on' && L.no) {
        while (L.i < L.no.length && L.no[L.i].t < t - 0.17) { const n = L.no[L.i++]; if (!n.f) { L.vu++; L.rec.push(0); L.serie = 0; } } L.rec = L.rec.slice(-14); L.env -= dt; if (L.env <= 0) { L.env = 0.6; const moy = L.rec.length ? L.rec.reduce((a, b) => a + b, 0) / L.rec.length : 0.5; orch.act({q: Math.round(moy * 100), p: Math.round(L.vu ? L.ok / L.vu * 100 : 0)}); }
        dessine(L, t, G);
      } else dessine(null, t, G);
      const hh = Math.round(G.s.h); if (r.phase === 'on' && hh >= 80 && Math.random() < dt * 5) sparks({x: (Math.random() - 0.5) * 16, y: 5, z: 6 + Math.random() * 4}, COL[Math.floor(Math.random() * 6)], 8, 1.2);
      K.hud('k2_orchestreH', `${AIRS[G.s.a][0]} · 💞 Ensemble ${hh} %<div style="height:10px;border-radius:5px;background:#ffffff2e;margin-top:4px;overflow:hidden"><div style="height:100%;width:${hh}%;background:${hh >= 70 ? '#6fe08a' : hh >= 45 ? '#ffc933' : '#ff8a7a'}"></div></div>`, hh >= 70 ? '#6fe08a' : '#ffc933');
    },
    stop: () => { piste(false); const G = orch.G; if (G && G.obj) { G.obj.forEach(m => { if (m.g.parent) m.g.parent.remove(m.g); }); G.obj.clear(); } player.jy = 0; },
    over: (G, me) => { const h = Math.round(G.s.h), p = G.local && G.local.vu ? Math.round(G.local.ok / G.local.vu * 100) : 0; piste(false); void me; return {v: h, win: h >= 70, k: 0.7 + h / 200, txt: h >= 70 ? `🎉 Tout le village danse ! Ensemble ${h} %, toi ${p} %` : `🎼 Ensemble ${h} %, toi ${p} %. À 70 %, le village danse !`}; }});
  orch.r.graine = s => s - s % 4 + OV.air; /* l'air choisi par celui qui lance voyage dans la graine */

  let PI = null;
  function piste(on) {
    if (!on) { if (PI) { PI.el.remove(); document.removeEventListener('keydown', touche, true); PI = null; } return; } if (PI) return;
    const el = document.createElement('div'); el.id = 'orch242'; el.innerHTML = '<canvas width="640" height="400"></canvas>'; document.body.appendChild(el); const cv = el.firstChild; cv.height = Math.round(640 * cv.clientHeight / (cv.clientWidth || 1)) || 400; PI = {el, cv, g: cv.getContext('2d'), a: [0, 0, 0], m: ''};
    cv.addEventListener('pointerdown', ev => { ev.preventDefault(); const b = cv.getBoundingClientRect(); joue(clamp(Math.floor((ev.clientX - b.left) / b.width * 3), 0, 2)); }); document.addEventListener('keydown', touche, true);
  }
  function touche(ev) { if (ev.repeat || mgOpen || panelOpen || /INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) return; const v = {/*fr*/ArrowLeft: 0, /*fr*/ArrowDown: 1, /*fr*/ArrowRight: 2}[ev.key] ?? {/*fr*/j: 0, /*fr*/k: 1, /*fr*/l: 2}[String(ev.key).toLowerCase()]; if (v == null) return; ev.preventDefault(); ev.stopPropagation(); joue(v); }
  function joue(v) {
    const G = orch.G, L = G && G.local; if (!PI) return; PI.a[v] = time; if (!L || !L.no || orch.r.phase !== 'on') return; const t = orch.r.time(); let n = null; for (let i = L.i; i < L.no.length && L.no[i].t < t + 0.2; i++) { const x = L.no[i]; if (!x.f && x.v === v && Math.abs(x.t - t) < 0.18 && (!n || Math.abs(x.t - t) < Math.abs(n.t - t))) n = x; }
    if (!n) { tone(130, 0.07, {type: 'square', vol: 0.03}); L.rec.push(0.3); L.serie = 0; PI.m = 'Raté'; PI.mt = time; return; } const d = Math.abs(n.t - t), q = d < 0.075 ? 1 : 0.7; n.f = 1; L.vu++; L.ok += q; L.serie++; L.rec.push(q); PI.m = q === 1 ? 'Parfait !' : 'Bien'; PI.mt = time; sonne(L.ins, n, 0.13); const m = G.obj.get(orch.mine()); if (m) m.hit = t;
  }
  function dessine(L, t, G) {
    if (!PI) return; const g = PI.g, w = 640, h = PI.cv.height, y0 = h - 74, lw = w / 3; g.clearRect(0, 0, w, h); void G;
    for (let v = 0; v < 3; v++) { const c = hex(VOIES[v]), a = Math.max(0, 1 - (time - PI.a[v]) / 0.18); g.fillStyle = `rgba(20,26,58,${v % 2 ? 0.78 : 0.7})`; g.fillRect(v * lw, 0, lw, h); if (a) { g.globalAlpha = a * 0.45; g.fillStyle = c; g.fillRect(v * lw, 0, lw, h); g.globalAlpha = 1; } g.strokeStyle = c; g.lineWidth = 7; g.beginPath(); g.arc(v * lw + lw / 2, y0, 36, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.font = '800 24px system-ui'; g.textAlign = 'center'; if (!IS_TOUCH) g.fillText(['←', '↓', '→'][v], v * lw + lw / 2, y0 + 8); }
    if (L) { for (let i = L.i; i < L.no.length; i++) { const n = L.no[i], y = y0 - (n.t - t) * 190; if (y < -40) break; if (n.f) continue; const x = n.v * lw + lw / 2; g.fillStyle = hex(VOIES[n.v]); g.beginPath(); g.arc(x, y, 30, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#ffffffb0'; g.beginPath(); g.arc(x - 9, y - 10, 8, 0, 7); g.fill(); }
      if (time - (PI.mt || -9) < 0.6) { g.font = '900 38px system-ui'; g.textAlign = 'center'; g.lineWidth = 7; g.strokeStyle = '#1d2340'; g.fillStyle = PI.m === 'Raté' ? '#ff9a8b' : '#ffe27a'; g.strokeText(PI.m, w / 2, 150); g.fillText(PI.m, w / 2, 150); } if (L.serie > 4) { g.font = '800 26px system-ui'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(`🔥 ${L.serie} notes de suite`, w / 2, 40); } }
  }
  NX.cam(() => worldId === OR && orch.r.phase ? (innerHeight > innerWidth ? [0, 9.5, 25, 0, 0.4, 0] : [0, 6.4, 18.5, 0, 0.7, 0]) : null);

  /* ================= 55. pyramide de joueurs ================= */
  const PY = 'k2_pyramide', RANGS = [4, 3, 2, 1], HT = 1.62, PL = [], PV = {vu: 0}; RANGS.forEach((n, r) => { for (let i = 0; i < n; i++) PL.push([(i - (n - 1) / 2) * 1.3, r]); });
  const VUES = [[4, '🗼 On voit le phare !'], [7, '🌋 On voit le volcan !'], [9, '🏰 On voit le château des nuages !'], [10, '🌈 On voit toute la mer !']];
  K.world(PY, 'La clairière de la pyramide', 'Plus vous montez, plus on voit loin', 34, {sansHerbe: true, ground: 0x6cb850, sand: 0xe8d29a, sea: 0x2f8fd6, sky: 0x9fdcff}, () => {
    disque(8.5, 0xd9b877, 0.05); const an = new THREE.Mesh(new THREE.RingGeometry(8.2, 8.6, 48), new THREE.MeshBasicMaterial({color: 0xffffff})); an.rotation.x = -Math.PI / 2; an.position.y = 0.07; W0(an);
    /* la forêt cache l'horizon : il faut monter pour voir */
    const r = rng(55); for (let i = 0; i < 46; i++) { const a = Math.PI * (0.72 + i / 45 * 1.56), d = 17 + (i % 3) * 3.6 + r() * 1.5, x = Math.sin(a + Math.PI) * d, z = Math.cos(a) * d, s = 1 + r() * 0.35; if (z > 9) continue; const g = new THREE.Group(); put(g, CYL(0.3, 0.45, 2.6, 0x7a5433, 8), 0, 1.3, 0); [0, 1, 2].forEach(k => { const m = put(g, mesh(new THREE.ConeGeometry(2.1 - k * 0.5, 2.5, 9), [0x2f7a3f, 0x39904a, 0x46a557][k]), 0, 3 + k * 1.45, 0); m.castShadow = true; }); g.position.set(x, 0, z); g.scale.setScalar(s); colliders.push({x, z, r: 0.8}); W0(g); }
    /* au loin : le phare, le volcan, le château et l'arc-en-ciel */
    const L = (geo, c) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color: c, fog: false})), ile = (x, z, q, c) => { const m = L(new THREE.CylinderGeometry(q, q * 1.15, 3, 24), c); m.position.set(x, 0, z); W0(m); };
    ile(-52, -92, 15, 0xe4cf98); [0, 1, 2, 3, 4].forEach(i => { const m = L(new THREE.CylinderGeometry(3 - i * 0.3, 3.3 - i * 0.3, 5, 16), i % 2 ? 0xffffff : 0xe0483e); m.position.set(-52, 4 + i * 5, -92); W0(m); }); const feu = L(new THREE.SphereGeometry(2.4, 16, 12), 0xffe27a); feu.position.set(-52, 28, -92); W0(feu); animated.push(t => { feu.scale.setScalar(1 + Math.sin(t * 3) * 0.3); });
    ile(56, -118, 34, 0x6a5a58); const vo = L(new THREE.CylinderGeometry(6, 28, 30, 24), 0x7a5a52), la = L(new THREE.CylinderGeometry(5.6, 7.6, 3, 24), 0xff7a2a); vo.position.set(56, 14, -118); la.position.set(56, 29, -118); W0(vo); W0(la); for (let i = 0; i < 5; i++) { const f = L(new THREE.SphereGeometry(4 + i, 12, 10), 0xd8d0d6); f.material.transparent = true; f.material.opacity = 0.6; W0(f); animated.push(t => { const u = (t * 0.07 + i / 5) % 1; f.position.set(56 + u * 12, 33 + u * 32, -118); f.material.opacity = 0.65 * (1 - u); }); }
    [[0, 0, 13, 4], [-9, 1, 9, 3], [9, 1, 9, 3], [0, 6, 8, 3]].forEach(([x, z, h, q], i) => { const T = L(new THREE.CylinderGeometry(q, q, h, 14), i % 2 ? 0xf3e6ff : 0xffffff), C = L(new THREE.ConeGeometry(q * 1.35, 6, 14), 0x8a6ad8); T.position.set(2 + x, 24 + h / 2, -150 + z); C.position.set(2 + x, 27 + h, -150 + z); W0(T); W0(C); }); for (let i = 0; i < 9; i++) { const n = L(new THREE.SphereGeometry(6 + i % 3 * 2, 14, 10), 0xffffff); n.position.set(2 + (i - 4) * 5, 21 + i % 2 * 2, -150 + i % 3 * 3); n.scale.y = 0.6; W0(n); }
    [0xff5a5a, 0xffa53c, 0xffe24a, 0x5fd86a, 0x4aa8ff, 0x9a6ae0].forEach((c, i) => { const m = L(new THREE.TorusGeometry(104 - i * 3, 1.6, 8, 64, Math.PI), c); m.material.transparent = true; m.material.opacity = 0.62; m.position.set(0, -8, -190); W0(m); });
    K.exit(12, 14, 0xffc933);
  });
  const tour = (s, slot) => { /* où se tient quelqu'un : dans la pyramide (penchée d'un angle a) ou devant, en attendant */ const [x, r] = PL[slot], y = r * HT, c = Math.cos(s.a), q = Math.sin(s.a); return [x * c + y * q, Math.max(0, y * c - x * q * 0.6)]; };
  const pyra = host({id: PY, panel: 'k2_pyramide', key: 'pyramide', msg: '🤸 En place', keep: [], glisse: true, size: () => 10,
    init: (G, r) => { const h = G.e.filter(e => e.k >= 0).length, d = (r.seed || 0) % Math.max(1, h); G.e.forEach((e, i) => { e.o = i < h ? 9 - (i + d) % h : i - h; e.r = Math.PI; e.x = (e.o % 2 ? 1 : -1) * (4.6 + (e.o >> 1) * 1.05); e.z = 1.5 + (e.o >> 1) * 0.5; e.y = 0; }); G.s = {n: 0, a: 0, v: 0, w: 0, t: srvNow() + 5000, c: 0, m: 0, p: 0, h: 0}; G.u = []; },
    start: (G, m) => { G.dit = 0; if (G.e[m]) toast('🤸 Va à gauche ou à droite pour garder l’équilibre', '#ffc933'); },
    on: (G, i, d) => { if (d.u != null) G.u[i] = clamp(+d.u || 0, -1, 1); },
    host: (G, dt, r) => {
      const s = G.s, now = srvNow(), t = r.time(); if (s.c > now) return; if (s.k) { s.k = 0; s.a = s.v = 0; s.n = Math.max(0, s.n - 4); s.t = now + 2500; }
      const hu = G.e.map((e, i) => e.k >= 0 ? G.u[i] || 0 : null).filter(u => u != null), u = hu.reduce((a, b) => a + b, 0) / (hu.length || 1), robots = -clamp(s.a * 2.2 + s.v * 0.8, -1, 1) * 0.3, q = 0.25 + s.n / 10;
      s.w = (Math.sin(t * 0.83 + r.seed % 7) + Math.sin(t * 0.47 + r.seed % 5) * 0.8) * 0.42 * q; s.v += (s.a * 1.15 * q + s.w + u * 1.25 + robots) * dt; s.v *= Math.exp(-dt * 0.9); s.a += s.v * dt;
      s.p += s.n * dt; if (s.n > s.m) s.m = s.n; if (s.n >= 10) s.h += dt; if (Math.abs(s.a) > 0.52 && s.n > 0) { s.k = 1; s.c = now + 2200; s.ch = (s.ch || 0) + 1; return; }
      if (s.n < 10 && now > s.t && Math.abs(s.a) < 0.24) { s.n++; s.t = now + 3300; } if (s.h > 12 || t > 100) s.fin = 1;
    },
    view: (G, dt, me, r, o) => {
      const s = G.s, now = srvNow(), tombe = s.c > now ? 1 - (s.c - now) / 2200 : 0, st = r.phase === 'on' ? NX.stick() : {x: 0}; const u = Math.round((st.x || 0) * 10) / 10; G.env = (G.env || 0) - dt; if (r.phase === 'on' && (u !== G.dit || G.env < 0)) { G.dit = u; G.env = 1; pyra.act({u}); }
      o.a = (o.a || 0) + (s.a - (o.a || 0)) * Math.min(1, dt * 10);
      G.e.forEach((e, i) => {
        const haut = e.o < s.n; let x, y, z; if (haut) { [x, y] = tour({a: o.a}, e.o); z = 0; } else { const q = e.o % 2 ? 1 : -1; x = q * (4.6 + (e.o >> 1) * 1.05); y = 0; z = 1.5 + (e.o >> 1) * 0.5; } if (haut && tombe) { const d = Math.sign(s.a) || 1; x += d * tombe * (2 + PL[e.o][1] * 1.6); y = Math.max(0, y * (1 - tombe * tombe * 1.6)); z += Math.sin(e.o * 2) * tombe * 2.5; }
        const p = e.p2 || (e.p2 = {x, y, z}), k = Math.min(1, dt * (tombe ? 14 : 6)); p.x += (x - p.x) * k; p.z += (z - p.z) * k; p.y += (y - p.y) * k; const h = e.k < 0 ? e.h : moiK(e.k) ? P : (R => R && (R.h || null))(MP.remotes.get(e.k));
        if (e.k < 0) { e.x = p.x; e.z = p.z; e.tx = null; e.vx = e.vz = 0; e.y = p.y; e.r = 0.001; } else if (moiK(e.k)) { player.pos.set(p.x, 0, p.z); player.jy = p.y; player.vy = 0; player.rot = 0; } else { const R = MP.remotes.get(e.k); if (R && R.root) R.root.position.set(p.x, p.y, p.z); }
        if (h && h.g) { h.g.rotation.z = haut ? -o.a * (0.6 + PL[e.o][1] * 0.15) + (tombe ? (Math.sign(s.a) || 1) * -tombe * 1.3 : 0) : 0; if (haut) { const top = PL[e.o][1] === 3; h.armL.rotation.z = top ? 2.6 : 1.35; h.armR.rotation.z = top ? -2.6 : -1.35; h.armL.rotation.x = h.armR.rotation.x = 0; } else { h.armL.rotation.z = h.armR.rotation.z = 0; } }
      });
      if (o.n !== s.n) { if (o.n != null && s.n > o.n) { tone(300 + s.n * 60, 0.18, {type: 'triangle', vol: 0.12}); const v = VUES.find(q => q[0] === s.n); if (v && !(o.vu || (o.vu = {}))[s.n]) { o.vu[s.n] = 1; toast(v[1], '#9fe8ff'); sfx('level', 0.12); } } o.n = s.n; } if (o.k !== s.ch) { if (s.ch) { sfx('hurt', 0.2); camShake = 0.4; toast('💥 La pyramide est tombée ! On recommence.', '#ff9a8b'); } o.k = s.ch; }
      const g = clamp(s.a / 0.52, -1, 1); K.hud('k2_pyramideH', `🤸 <b>${s.n}</b> / 10 · ${s.n >= 10 ? `👑 Tenez encore ${Math.max(0, Math.ceil(12 - s.h))} s !` : s.c > now ? 'Oh non !' : `⏱️ ${K.mmss(100 - Math.max(0, r.time()))}`}<div style="position:relative;height:14px;border-radius:7px;margin-top:6px;background:linear-gradient(90deg,#e5484d,#ffc933 28%,#4cc36b 42%,#4cc36b 58%,#ffc933 72%,#e5484d)"><div style="position:absolute;top:-4px;width:8px;height:22px;border-radius:4px;background:#fff;border:2px solid #1d2340;box-sizing:border-box;left:calc(${50 + g * 48}% - 4px)"></div></div><small>${Math.abs(s.w) > 0.12 ? `💨 Le vent pousse vers la ${s.w > 0 ? 'droite' : 'gauche'}` : '🍃 Le vent est calme'}</small>`, '#b48cff');
    },
    stop: () => { player.jy = 0; P.g.rotation.z = 0; P.armL.rotation.z = P.armR.rotation.z = 0; },
    over: G => { const s = G.s, w = s.h > 12, v = Math.round(s.p); return {v, win: w, k: 0.5 + s.m / 10, txt: w ? '👑 Pyramide complète ! Vous avez tenu jusqu’au bout.' : `🤸 Vous étiez ${s.m} dans la pyramide`}; }});
  let cam55 = 0; NX.cam(dt => { if (worldId !== PY || !pyra.r.phase || !pyra.G) { cam55 = 0; return null; } const n = pyra.G.s.n, h = n < 5 ? n * 0.28 : n < 8 ? 1.4 + (n - 4) * 0.55 : 3 + (n - 7) * 0.75, v = innerHeight > innerWidth; cam55 += (h - cam55) * Math.min(1, dt * 1.6); return [0, 2.6 + cam55 * 1.75, (v ? 19 : 13.5) + cam55 * 1.1, 0, 2.2 + cam55 * 0.72, 0]; });
  HOOK.speed.push(() => (worldId === OR && orch.r.phase) || (worldId === PY && pyra.r.phase) ? 0 : 1);
  { const st = document.createElement('style'); st.textContent = /*fr*/'body.k2clean :is(#k2_orchestreH,#k2_pyramideH){top:calc(8px + env(safe-area-inset-top))!important}#orch242{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(10px + env(safe-area-inset-bottom));z-index:29;width:min(420px,calc(100vw - 20px));border-radius:16px;overflow:hidden;border:3px solid #1d2340;box-shadow:0 4px 16px #0006}#orch242 canvas{display:block;width:100%;height:min(262px,36vh);touch-action:none;cursor:pointer}body.k2pan #orch242{display:none}'; document.head.appendChild(st); }

  /* ---------- fenêtres et commandes ---------- */
  PANELS.k2_orchestre = NX.racePanel(orch.r, OR, '🎼 L’orchestre du village', `Choisis un instrument. Des notes tombent : ${IS_TOUCH ? 'touche la bonne couleur' : 'appuie sur ←, ↓ ou → (ou J, K, L)'} quand elles arrivent sur la ligne. Mieux vous jouez ensemble, plus le village danse. De 1 à 8 joueurs, des robots prennent les autres instruments.`, v => v + ' %', false, () => K.item('Ton instrument', '') + choix('or242i', OV.ins, INS.map((x, i) => [i, x.join(' ')])) + K.item('Le morceau', 'C’est celui qui donne le départ qui choisit.') + choix('or242a', OV.air, AIRS.map((x, i) => [i, x[0]])));
  ACTS.or242i = b => { OV.ins = +b.dataset.k; renderPanel(); }; ACTS.or242a = b => { OV.air = +b.dataset.k; renderPanel(); };
  PANELS.k2_pyramide = NX.racePanel(pyra.r, PY, '🤸 La pyramide', `Dix personnes montent les unes sur les autres. Le vent pousse la pyramide : va ${IS_TOUCH ? 'à gauche ou à droite avec le joystick' : 'à gauche ou à droite avec Q et D (ou les flèches)'} pour garder la barre au vert. Les joueurs présents sont tout en haut, des villageois complètent. Montez à dix et tenez 12 secondes !`, v => v + ' points', false);
  [['/orchestre', 'k2_orchestre', '🎼 Orchestre à plusieurs', 'chacun son instrument : jouez bien ensemble et le village danse', 'orchestre', 'Chef d’orchestre'], ['/pyramide', 'k2_pyramide', '🤸 Pyramide de joueurs', 'montez les uns sur les autres et gardez l’équilibre', 'pyramide', 'Tout en haut']].forEach(([cmd, panel, title, desc, key, a]) => { K.add({cmd, panel, cat: 'jeux', title, desc}); ACH.push({id: 'eq_' + key, name: a, what: 'réussites', t: [1, 10, 40], title: a, get: () => (S.k2 && S.k2[key] && S.k2[key].wins) || 0}); });
  K.tests.ensemble242 = () => ({orch, pyra, joue, OV, partoche, AIRS});
})();
