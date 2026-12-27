/* ===== La Grande Mer, partie 3 : les voyages en bateau se passent dans la vraie mer. On part du vrai port, on longe les vraies îles, on fait escale au phare du large et on arrive au vrai port ===== */
(() => {
  'use strict';
  const M2 = window.MER2, hyp = Math.hypot, HAUT = 0.48, VMER = 40;
  const idDe = w => Object.keys(WORLDS).find(k => WORLDS[k] === w), ileDe = w => { const id = idDe(w), o = id && M2.ile(id); return o || null; }, plat = o => !!o && (o.k === 'mer' || o.k === 'lave');
  let PH = null; /* la phase en cours : traversée, escale… */

  /* le phare du large, au milieu de la mer */
  let phareG = null; const phare = () => { if (!phareG) { const F = new M2.Fonte(), G = M2.formes; F.pose(G.ico(), 0x7d808c, 0, -0.6, 0, 8, 2.6, 7); F.pose(G.ico(), 0x8d8f99, 4, -0.4, 3, 4, 2, 4); F.pose(G.cyl(14), 0xd8d2c0, 0, 1.6, 0, 4.4, 1, 4.4); for (let k = 0; k < 6; k++) F.pose(G.cyl(14), k % 2 ? 0xd1405a : 0xffffff, 0, 3 + k * 1.9, 0, 2.3 - k * 0.14, 1.9, 2.3 - k * 0.14); F.pose(G.cyl(14), 0x2a3040, 0, 14.4, 0, 2.2, 0.4, 2.2); F.pose(G.bou(), 0xffe27a, 0, 15.6, 0, 1.1); F.pose(G.con(14), 0xd1405a, 0, 17.4, 0, 1.9, 1.8, 1.9); phareG = F.fin(); } const m = new THREE.Mesh(phareG, M2.mat); return m; };
  /* une île posée dans le décor du voyage ; les rayons du phare ne servent que la nuit */
  const pose = (g, o, x, z, y) => { const m = M2.maquette(o.id); if (m.userData.tour) m.userData.tour.visible = false; m.position.set(x, y || 0, z); g.add(m); };
  const MAX = IS_TOUCH ? 5 : 9;
  /* les îles autour d'un point de la mer */
  function autour(g, X, Z, sauf, garde) { M2.mains().filter(o => o !== sauf && plat(o)).map(o => ({o, x: o.X - X, z: o.Z - Z})).map(q => ({...q, d: hyp(q.x, q.z) - q.o.Rr})).filter(q => q.d < 560 && garde(q)).sort((a, b) => a.d - b.d).slice(0, MAX).forEach(q => pose(g, q.o, q.x, q.z)); }

  /* la route : un vrai morceau de mer entre les deux îles, sans rien sur le chemin et avec de belles îles à regarder derrière */
  function route(A, B, L, haut) {
    const d = Math.max(1, hyp(B.X - A.X, B.Z - A.Z)), ux = (B.X - A.X) / d, uz = (B.Z - A.Z) / d, l = M2.mains().filter(plat).map(o => ({o, X: o.X, Z: o.Z, r: o.Rr})).concat({o: null, X: 0, Z: 0, r: 12}); let best = null;
    for (let i = 0; i <= 8; i++) for (let v = -180; v <= 180; v += 18) {
      const s = d <= L ? (d - L) / 2 : (d - L) * i / 8, cx = A.X + ux * s - uz * v, cz = A.Z + uz * s + ux * v; let n = -Math.abs(v) / 260, ok = true; const vus = [];
      for (const q of l) { const px = (q.X - cx) * ux + (q.Z - cz) * uz, pz = -(q.X - cx) * uz + (q.Z - cz) * ux; if (px < -260 || px > L + 260) continue; if (!haut && px > -q.r - 40 && px < L + q.r + 40 && pz > -q.r - 13 && pz < q.r + 34) { ok = false; break; } if (Math.abs(pz) < 420) vus.push({q, px, pz}); if (px > -30 && px < L + 30 && pz < 0) n += (q.o ? 1 : 1.6) / (1 + Math.max(0, -pz - q.r) / 60); }
      if (ok && (!best || n > best.n)) best = {n, cx, cz, vus};
    }
    if (!best) return null; const g = new THREE.Group(), t = new THREE.Group(); t.rotation.y = Math.atan2(uz, ux); g.add(t); best.vus.filter(v => v.pz < 60 || haut).sort((a, b) => Math.abs(a.pz) - Math.abs(b.pz)).slice(0, MAX).forEach(({q}) => { if (q.o) pose(t, q.o, q.X - best.cx, q.Z - best.cz); else { const m = phare(); m.position.set(-best.cx, 0, -best.cz); t.add(m); } }); g.userData.n = t.children.length; return g;
  }

  const env0 = vEnv; vEnv = function (kind, w, sea) {
    const deco = env0.apply(this, arguments); if (!voyage || kind !== 'sea' && kind !== 'sky') return deco;
    try {
      const mer = kind === 'sea'; if (mer) { for (let i = deco.length - 1; i >= 0; i--) if (deco[i].o.geometry && deco[i].o.geometry.type === 'DodecahedronGeometry') { vRoot.remove(deco[i].o); deco.splice(i, 1); } if (vScene.fog) { vScene.fog.near = 130; vScene.fog.far = 620; } } else if (vScene.fog) vScene.fog.far = 460;
      if (PH && PH.k === 'route') { const L = PH.v * PH.dur, g = route(PH.A, PH.B, L, !mer); if (g) { g.position.y = mer ? HAUT : -59.5; vRoot.add(g); if (mer) deco.forEach(d => { d.k *= PH.v / 18; }); deco.push({o: g, k: mer ? PH.v / 18 : 1, wrap: 0}); } }
      else if (PH && PH.k === 'escale' && mer) { const g = new THREE.Group(); autour(g, 0, 0, null, q => q.z < -120); g.position.y = HAUT; vRoot.add(g); }
    } catch (e) { console.warn('voyage287', e); } return deco;
  };

  /* le vrai port : la même île, le même ponton, le même phare, et les îles voisines à l'horizon */
  const isl0 = vIsland; vIsland = function (w, side) {
    const o = ileDe(w); if (!voyage || voyage.k1 === 'fly' || !plat(o) || envOf(w) !== 'sea' || !(w.hub || w.boss || w.sanct || w.baseIsle || w.arena || w.market || w.depart || w.race)) return isl0.apply(this, arguments);
    const g = new THREE.Group(), t = new THREE.Group(), R0 = w.R; pose(t, o, 0, 0); autour(t, o.X, o.Z, o, q => q.x * -side < 60 && q.d > 20); t.rotation.y = -side * Math.PI / 2; g.add(t); if (side < 0) g.scale.z = -1; /* le phare reste derrière, il ne cache pas le personnage */ g.position.set(side * (R0 + 11), HAUT, 0); g.userData.sol = x => { const z = R0 + 11 - Math.abs(x), k = z / o.bord(Math.PI / 2); return Math.max(0.7, M2.sol(o.id, 0, z) + HAUT + (k > 1.02 ? -9 : 0.04)); }; PORT = g; return g;
  };
  let PORT = null; const marche = f => function () { const ph = f.apply(this, arguments), b = ph.build, t = ph.tick; ph.build = function () { PORT = null; PH = null; b.call(ph); }; ph.tick = function (p, s) { t.call(ph, p, s); const H = voyage && voyage.hero; if (PORT && H && H.parent === vRoot && Math.abs(H.position.x) > 9.5) H.position.y = Math.max(H.position.y, PORT.userData.sol(H.position.x)); if (PORT) recule(1.28, 5.4, 4.6); }; return ph; };
  /* la caméra se tient plus loin et plus bas : on voit l'horizon et les îles */
  const recule = (k, y, vise) => { const c = vCam.position; c.z *= k; c.y = y; vCam.lookAt(c.x + (c.x > 0 ? -1 : 1) * 0.2, vise, 0); };
  vPhaseDepart = marche(vPhaseDepart); vPhaseArrive = marche(vPhaseArrive);
  const O = {X: 0, Z: 0, Rr: 12}, dans = (ph, f) => { const b = ph.build; ph.build = function () { PH = f(ph); try { b.call(ph); } finally { PH = null; } }; return ph; };
  const cr0 = vPhaseCross; vPhaseCross = function (kind, w) { const ph = cr0.apply(this, arguments); if (kind === 'boat') { ph.dur = 5.4; const t = ph.tick; ph.tick = function (p, s) { t.call(ph, p, s); const c = vCam.position; c.x *= 1.45; c.z *= 1.45; c.y = 4.8; vCam.lookAt(0, 4.1, 0); }; } return dans(ph, () => { if (kind !== 'boat' && kind !== 'air') return null; const V = voyage, A = V.i > 1 ? O : ileDe(V.from287) || O, B = V.i > 1 || V.k1 === V.k2 ? ileDe(V.to287) || O : O; return {k: 'route', A: A === B ? {X: A.X - 200, Z: A.Z} : A, B, dur: ph.dur, v: kind === 'boat' ? VMER : 22}; }); };
  const st0 = vPhaseStop; vPhaseStop = function () {
    const ph = st0.apply(this, arguments), b = ph.build; ph.build = function () { b.call(ph); /* la tour devient le vrai phare du large */ const g = ph.cab && ph.cab.parent; if (!g || !g.children.some(m => m.position.y === -1.2)) return; g.children.forEach(m => { if (m.position.x === -4 && m.position.z === -4.5 && m.position.y < 10) m.visible = false; }); const F = phare(); F.scale.setScalar(0.62); F.position.set(-4, -0.4, -5.5); g.add(F); };
    return dans(ph, () => ({k: 'escale'}));
  };
  const fc0 = vPhaseFlyCross; vPhaseFlyCross = function (from, to) { return dans(fc0.apply(this, arguments), ph => { const A = ileDe(from) || O, B = ileDe(to) || O; return {k: 'route', A: A === B ? {X: A.X - 200, Z: A.Z} : A, B, dur: ph.dur, v: 34}; }); };
  /* le voyage retient d'où l'on part et où l'on va */
  const nx0 = vNext; vNext = function () { if (voyage && voyage.i < 0 && !voyage.from287) { voyage.from287 = TR.a; voyage.to287 = TR.b; } return nx0.apply(this, arguments); };
  const TR = {a: null, b: null}, sv0 = startVoyage; startVoyage = function (a, b) { TR.a = WORLDS[a]; TR.b = WORLDS[b]; return sv0.apply(this, arguments); };
  window.K2.tests.voy287 = () => ({route, ileDe});
})();
