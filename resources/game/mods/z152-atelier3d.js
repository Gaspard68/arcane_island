/* ===== Atelier 3D : outils pour sculpter les monstres (z153 à z155) =====
   Un modèle = des os + des formes posées dessus. Toutes les formes d'une même matière sont réunies dans un seul
   maillage animé par le squelette : un monstre coûte 5 à 10 affichages au lieu de 60 à 130.
   Les formes calculées sont gardées par monstre : le deuxième slime ne recalcule rien. */
(() => {
  'use strict';
  const R = {}, CACHE = new Map(), V = THREE.Vector3, PI = Math.PI;
  const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  const shade = (c, dl, ds, dh) => { const k = new THREE.Color(c); k.offsetHSL(dh || 0, ds || 0, dl || 0); return k.getHex(); };
  const mix = (a, b, u) => new THREE.Color(a).lerp(new THREE.Color(b), u).getHex();

  /* normales lissées entre les points confondus (coutures invisibles) ; hard : arêtes vives gardées pour l'éclairage */
  function smoothNormals(pos, nor) {
    const m = new Map(), n = pos.length / 3, out = new Float32Array(nor.length);
    for (let i = 0; i < n; i++) { const k = Math.round(pos[i * 3] * 2000) + ',' + Math.round(pos[i * 3 + 1] * 2000) + ',' + Math.round(pos[i * 3 + 2] * 2000); let a = m.get(k); if (!a) m.set(k, a = [0, 0, 0, []]); a[0] += nor[i * 3]; a[1] += nor[i * 3 + 1]; a[2] += nor[i * 3 + 2]; a[3].push(i); }
    m.forEach(a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; a[3].forEach(i => { out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l; }); });
    return out;
  }
  /* ellipsoïde / boîte arrondie : e = 1 rond, 0.3 presque carré ; t, tb = largeur en haut et en bas */
  function geoS(h, o, seg) {
    const ws = Math.max(6, Math.round(seg * (o.q || 1))), hs = Math.max(4, Math.round(ws * 0.7)), g = new THREE.SphereGeometry(1, ws, hs), p = g.attributes.position, e1 = o.e || 1, e2 = o.e2 || e1, tt = o.t == null ? 1 : o.t, tb = o.tb == null ? 1 : o.tb;
    if (e1 === 1 && e2 === 1 && tt === 1 && tb === 1 && !o.f) { g.scale(h[0], h[1], h[2]); return g; }
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const r = Math.hypot(x, z), a = Math.atan2(z, x), rr = spow(r, e1); y = spow(y, e1); x = rr * spow(Math.cos(a), e2); z = rr * spow(Math.sin(a), e2); const k = tb + (tt - tb) * (y + 1) / 2; x *= k * h[0]; y *= h[1]; z *= k * h[2]; if (o.f) [x, y, z] = o.f(x, y, z); p.setXYZ(i, x, y, z); }
    g.computeVertexNormals(); return g;
  }
  /* tube le long de points, avec un rayon qui change ; bouts fermés et arrondis */
  function geoT(pts, r, seg, flat) {
    const cv = new THREE.CatmullRomCurve3(pts.map(p => new V(p[0], p[1], p[2]))), n = Math.max(6, (pts.length - 1) * 4), rs = Math.max(5, Math.round(seg * 0.6)), fr = cv.computeFrenetFrames(n, false), rad = typeof r === 'function' ? r : u => r[0] + (r[1] - r[0]) * u, pos = [], uv = [], idx = [];
    const rings = [[0, 0], [0, 0.7]]; for (let i = 0; i <= n; i++) rings.push([i / n, 1]); rings.push([1, 0.7], [1, 0]);
    rings.forEach(([u, k], j) => { const c = cv.getPointAt(u), i = Math.round(u * n), N = fr.normals[i], B = fr.binormals[i], T = fr.tangents[i], rr = Math.max(0.001, rad(u)), push = j < 2 ? -(1 - k) * rr * 0.6 : j > n + 2 ? (1 - k) * rr * 0.6 : 0; for (let s = 0; s <= rs; s++) { const a = s / rs * PI * 2, x = Math.cos(a) * rr * k, y = Math.sin(a) * rr * k * (flat || 1); pos.push(c.x + N.x * x + B.x * y + T.x * push, c.y + N.y * x + B.y * y + T.y * push, c.z + N.z * x + B.z * y + T.z * push); uv.push(s / rs, u * 2); } });
    for (let j = 0; j < rings.length - 1; j++) for (let s = 0; s < rs; s++) { const a = j * (rs + 1) + s, b = a + rs + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function geoX(pts, d, o) { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); if (o.spline) s.splineThru(pts.slice(1).map(p => new THREE.Vector2(p[0], p[1]))); else pts.slice(1).forEach(p => p.length > 2 ? s.quadraticCurveTo(p[2], p[3], p[0], p[1]) : s.lineTo(p[0], p[1])); const bv = o.bv == null ? 0.015 : o.bv, g = new THREE.ExtrudeGeometry(s, {depth: d, bevelEnabled: bv > 0, bevelSize: bv, bevelThickness: bv, bevelSegments: 1, curveSegments: 5}); g.translate(0, 0, -d / 2); return g; }

  class Kit {
    constructor(key, def) {
      this.key = key; this.def = def; this.seg = ULTRA() ? 22 : HQ() ? 16 : 9; this.root = new THREE.Bone(); this.bones = [this.root]; this.mats = []; this.slots = []; this.ids = new Map(); this.fx = [];
      this.root.userData.i = 0; this.ck = key + '|' + this.seg; this.done = CACHE.get(this.ck);
      const hs = {}, c = new THREE.Color(def.color); c.getHSL(hs); c.setHSL(hs.h, Math.min(1, hs.s * 1.1 + 0.03), Math.max(0.17, hs.l)); this.c = c.getHex(); this.a = def.accent || 0xffd84a;
    }
    /* matière : kind = texture du jeu (fur, scales, metal, cloth, skin, rock, feather, bone, crystal, gel, wet, bark, chitin) */
    m(kind, color, extra) { const id = kind + color + (extra ? JSON.stringify(extra) : ''); let s = this.ids.get(id); if (!s) { const mt = smat(kind, this.teinte(color), this.mats, extra); if (kind === 'cloth') mt.bumpScale = 0.018; mt.vertexColors = true; mt.skinning = true; s = {mt, ops: [], ink: !mt.transparent}; this.ids.set(id, s); this.slots.push(s); } return s; }
    /* bébés d'élevage : couleur de l'autre parent ou couleurs choisies, aussi sur les modèles qui ont leurs propres couleurs (voir couleursDe) */
    teinte(color) { const i = this.slots.length, T = this.T; if (!T || this.oeil) return color; const c = T.plan[i] === 'c' ? T.c : T.plan[i] === 'a' ? T.a : null; if (c == null) return color; const h = {}; new THREE.Color(color).getHSL(h); return new THREE.Color(c).offsetHSL(0, 0, (h.l - 0.5) * 0.2).lerp(new THREE.Color(color), 0.15).getHex(); }
    /* matière lumineuse */
    g(color, op) { if (this.lueur) color = this.teinte(color); const id = 'g' + color + '|' + (op || 1); let s = this.ids.get(id); if (!s) { s = {mt: new THREE.MeshBasicMaterial({color, transparent: !!op, opacity: op || 1, skinning: true, depthWrite: !op}), ops: [], glow: true}; this.ids.set(id, s); this.slots.push(s); } return s; }
    b(par, x, y, z, rx, ry, rz) { const b = new THREE.Bone(); b.position.set(x || 0, y || 0, z || 0); b.rotation.set(rx || 0, ry || 0, rz || 0); b.userData.i = this.bones.length; b.userData.r = [rx || 0, ry || 0, rz || 0]; b.userData.p = [x || 0, y || 0, z || 0]; (par || this.root).add(b); this.bones.push(b); return b; }
    op(b, m, f, p, r) { if (!this.done) m.ops.push([(b || this.root), f, p, r]); }
    s(b, m, h, p, o) { o = o || {}; this.op(b, m, sg => geoS(h, o, sg), p, o.r); }
    cy(b, m, rt, rb, h, p, r, open) { this.op(b, m, sg => new THREE.CylinderGeometry(rt, rb, h, Math.max(7, Math.round(sg * 0.9)), 1, !!open), p, r); }
    n(b, m, r, h, p, rot, n) { this.op(b, m, sg => new THREE.ConeGeometry(r, h, n || Math.max(6, Math.round(sg * 0.6))), p, rot); }
    t(b, m, pts, r0, r1, flat) { this.op(b, m, sg => geoT(pts, typeof r0 === 'function' ? r0 : [r0, r1 == null ? r0 : r1], sg, flat)); }
    x(b, m, pts, d, p, r, o) { this.op(b, m, () => geoX(pts, d, o || {}), p, r); }
    l(b, m, prof, p, r) { let ar = 0; for (let i = 0; i < prof.length - 1; i++) ar += prof[i][0] * prof[i + 1][1] - prof[i + 1][0] * prof[i][1]; if (ar < 0) prof = prof.slice().reverse(); /* toujours l'extérieur dehors */ this.op(b, m, sg => new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(Math.max(0.0005, q[0]), q[1])), Math.round(sg * 1.3)), p, r); }
    o(b, m, Rr, r, p, rot, arc) { this.op(b, m, sg => new THREE.TorusGeometry(Rr, r, Math.max(5, Math.round(sg * 0.4)), Math.round(sg * 1.3), arc || PI * 2), p, rot); }
    d(b, m, r, p, o) { this.op(b, m, () => { const g = new THREE.IcosahedronGeometry(1, 0); g.scale(r[0], r[1], r[2]); return g; }, p, o); }
    halo(b, color, size, x, y, z) { const s = glowSprite(color, size); s.position.set(x || 0, y || 0, z || 0); (b || this.root).add(s); return s; }
    /* yeux : deux yeux ronds avec iris, pupille, reflet et paupières qui clignent ; o.angry incline les paupières */
    eyes(b, x, y, z, r, o) {
      o = o || {}; this.oeil = true; const w = this.m('wet', o.white || 0xf8f5ee, {roughness: 0.1}), ir = this.m('wet', o.iris || 0x3a6ea8, {roughness: 0.1}), bk = this.g(0x0b0a10), hl = this.g(0xffffff); this.oeil = false; [w, ir, bk, hl].forEach(q => { q.oeil = true; }); const xs = o.one ? [0] : [-1, 1], yaw = o.yaw || 0;
      xs.forEach(k => { const at = (dx, dy, dz) => { const a = k * yaw, X = dx * Math.cos(a) + dz * Math.sin(a), Z = -dx * Math.sin(a) + dz * Math.cos(a); return [k * x + X, y + dy, z + Z]; }, ry = {r: [0, k * yaw, 0], q: 0.7}; this.s(b, w, [r, r * (o.tall || 1), r * 0.8], at(0, 0, 0), ry); this.s(b, ir, [r * 0.62, r * 0.68, r * 0.22], at(0, 0, r * 0.66), ry); this.s(b, bk, [r * (o.slit ? 0.14 : 0.36), r * 0.46, r * 0.14], at(0, 0, r * 0.82), ry); this.s(b, hl, [r * 0.15, r * 0.15, r * 0.06], at(r * 0.22, r * 0.26, r * 0.9), ry);
        if (o.angry) this.s(b, o.lid || w, [r * 1.12, r * 0.42, r * 0.9], at(0, r * 0.72, r * 0.08), {r: [0, k * yaw, k * o.angry], q: 0.7}); });
      if (o.lid) { const L = this.b(b, 0, y, z); xs.forEach(k => this.s(L, o.lid, [r * 1.1, r * 1.1 * (o.tall || 1), r * 0.98], [k * x, 0, 0], {r: [0, k * yaw, 0], q: 0.7})); (this.lids = this.lids || []).push(L); L.scale.y = 0.02; L.userData.up = r * 0.7; }
    }
    glowEyes(b, x, y, z, r, color, o) { const g = this.g(color); o = o || {}; (o.one ? [0] : [-1, 1]).forEach(k => this.s(b, g, [r * (o.w || 1), r * (o.h || 1), r * 0.5], [k * x, y, z], {r: [0, k * (o.yaw || 0), k * (o.tilt || 0)], q: 0.7})); }
    /* aile à plumes, à plat vers l'extérieur, plumes vers l'arrière ; renvoie [épaule, coude] */
    feather(par, k, x, y, z, L, m1, m2, o) {
      o = o || {}; const n = o.n || 7, a = this.b(par, k * x, y, z, o.rx || 0, o.ry ? k * o.ry : 0, 0), b = this.b(a, k * L * 0.42, 0, 0); this.t(a, m1, [[0, 0, 0], [k * L * 0.22, 0.03, 0.05], [k * L * 0.44, 0, 0]], 0.09 * (o.k || 1), 0.07 * (o.k || 1)); this.t(b, m1, [[0, 0, 0], [k * L * 0.25, 0, 0.03], [k * L * 0.5, 0, -0.1]], 0.07 * (o.k || 1), 0.03);
      const fe = (bb, m, X, len, w, ang, lift) => this.s(bb, m, [w, 0.014, len / 2], [k * X + k * Math.sin(ang) * len / 2, lift, -Math.cos(ang) * len / 2], {r: [0, -k * ang, 0], q: 0.6, f: (p, q, s) => [p * (s < 0 ? 1 : 0.75), q, s]});
      const C = o.c || 0.5; for (let i = 0; i < n; i++) { const u = i / (n - 1); fe(a, m2, L * 0.44 * u, L * C * (0.72 + u * 0.12), L * 0.062, 0.05 + u * 0.12, -0.012 * i); fe(b, m2, L * 0.5 * u, L * C * (0.84 + u * 0.3), L * 0.06, 0.18 + u * 1.15, -0.012 * i - 0.01); }
      for (let i = 0; i < n - 1; i++) { const u = i / (n - 2); fe(a, m1, L * 0.44 * u, L * C * 0.42, L * 0.066, 0.05, 0.03); fe(b, m1, L * 0.46 * u, L * C * 0.45, L * 0.06, 0.15 + u * 0.9, 0.03); }
      return [a, b];
    }
    /* aile de chauve-souris : doigts + membrane festonnée */
    bat(par, k, x, y, z, L, mem, bone, o) {
      o = o || {}; const a = this.b(par, k * x, y, z, o.rx || 0, 0, 0), b = this.b(a, k * L * 0.4, 0, 0), D = o.d || 0.55; const flat = [PI / 2, 0, 0];
      this.t(a, bone, [[0, 0, 0], [k * L * 0.2, 0.04, 0.08], [k * L * 0.4, 0, 0.1]], 0.05, 0.04); this.x(a, mem, [[0, 0.02], [k * L * 0.4, 0.1], [k * L * 0.4, -L * D], [k * L * 0.03, -L * D * 0.62, k * L * 0.2, -L * D * 0.55]], 0.012, [0, 0, 0], flat, {bv: 0.004});
      this.x(b, mem, [[0, 0.1], [k * L * 0.6, -L * 0.12], [k * L * 0.4, -L * D * 0.72, k * L * 0.44, -L * 0.26], [k * L * 0.0, -L * D, k * L * 0.2, -L * D * 0.62]], 0.012, [0, 0, 0], flat, {bv: 0.004});
      [[k * L * 0.6, -L * 0.12], [k * L * 0.4, -L * D * 0.72], [0, -L * D]].forEach(q => this.t(b, bone, [[0, 0, 0.1], [q[0] * 0.5 + k * 0.03, 0.02, q[1] * 0.45 + 0.08], [q[0], 0, q[1]]], 0.032, 0.012)); this.n(b, bone, 0.03, 0.14, [0, 0.02, 0.18], [PI / 2, 0, 0]); return [a, b];
    }
    /* termine : réunit les formes par matière, ajoute le contour, renvoie {g, anim, mats} */
    end(anim, seat) {
      const def = this.def, g = new THREE.Group(); this.root.updateMatrixWorld(true); g.add(this.root);
      if (!this.done) { this.done = this.bake(); CACHE.set(this.ck, this.done); }
      const D = this.done, sk = new THREE.Skeleton(this.bones, D.inv);
      const put = (geo, mt, cast) => { const o = new THREE.SkinnedMesh(geo, mt); o.castShadow = cast; o.receiveShadow = cast; o.bind(sk, new THREE.Matrix4()); g.add(o); return o; };
      this.slots.forEach((s, i) => { if (D.geo[i]) { const o = put(D.geo[i], s.mt, !s.glow && s.mt.opacity > 0.5); if (this.lueur && s.glow && s.corps) o.userData.lueur = true; } }); if (this.lueur) g.userData.lueur = true; if (D.ink && HQ()) { const o = put(D.ink, INK, false); o.userData.ink = o.userData.trait = true; /* trait : jamais repeint à l'élevage */ }
      g.scale.setScalar(def.size); g.userData.k3d = true; if (seat) g.userData.seat = seat;
      const lids = this.lids || [], fx = this.fx, ph = Math.random() * 4;
      return {g, mats: this.mats, bones: this.bones, anim: (t, mv, fly) => { anim(t, mv, fly); if (lids.length) { const b = (t + ph) % 4.1 < 0.13; lids.forEach(l => { l.scale.y = b ? 1 : 0.02; l.position.y = l.userData.p[1] + (b ? 0 : l.userData.up); }); } fx.forEach(f => f(t, mv)); }};
    }
    bake() {
      const seg = this.seg, inv = this.bones.map(b => b.matrixWorld.clone().invert()), M4 = new THREE.Matrix4(), L = new THREE.Matrix4(), N3 = new THREE.Matrix3(), v = new V(), inkP = {p: [], si: [], ix: []};
      const geo = this.slots.map(s => { if (!s.ops.length) return null; const P = [], N = [], U = [], C = [], SI = [], IX = [];
        s.ops.forEach(([b, f, p, r]) => { const q = f(seg), ps = q.attributes.position, ns = q.attributes.normal, us = q.attributes.uv, base = P.length / 3, n = ps.count; L.makeRotationFromEuler(new THREE.Euler(...(r || [0, 0, 0]))); if (p) L.setPosition(p[0] || 0, p[1] || 0, p[2] || 0); M4.multiplyMatrices(b.matrixWorld, L); N3.getNormalMatrix(M4); const lp = new Float32Array(n * 3), ln = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) { v.fromBufferAttribute(ps, i).applyMatrix4(M4); lp[i * 3] = v.x; lp[i * 3 + 1] = v.y; lp[i * 3 + 2] = v.z; v.fromBufferAttribute(ns, i).applyMatrix3(N3).normalize(); ln[i * 3] = v.x; ln[i * 3 + 1] = v.y; ln[i * 3 + 2] = v.z; }
          const sm = smoothNormals(lp, ln); let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < n; i++) { y0 = Math.min(y0, lp[i * 3 + 1]); y1 = Math.max(y1, lp[i * 3 + 1]); x0 = Math.min(x0, lp[i * 3]); x1 = Math.max(x1, lp[i * 3]); z0 = Math.min(z0, lp[i * 3 + 2]); z1 = Math.max(z1, lp[i * 3 + 2]); }
          const big = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2, ix = q.index ? q.index.array : null, m = ix ? ix.length : n, bi = b.userData.i;
          for (let i = 0; i < n; i++) { const sx = sm[i * 3], sy = sm[i * 3 + 1], sz = sm[i * 3 + 2], keep = sx * ln[i * 3] + sy * ln[i * 3 + 1] + sz * ln[i * 3 + 2] > 0.75; P.push(lp[i * 3], lp[i * 3 + 1], lp[i * 3 + 2]); N.push(keep ? sx : ln[i * 3], keep ? sy : ln[i * 3 + 1], keep ? sz : ln[i * 3 + 2]); U.push(us ? us.getX(i) : 0, us ? us.getY(i) : 0); const u = (lp[i * 3 + 1] - y0) / (y1 - y0 || 1), k = Math.min(1, 0.7 + 0.2 * (sy * 0.5 + 0.5) + 0.16 * u); C.push(k, k, Math.min(1, k + 0.03)); SI.push(bi, 0, 0, 0); }
          for (let i = 0; i < m; i++) IX.push(base + (ix ? ix[i] : i));
          if (s.ink && big > 0.06) { const w = Math.min(0.024, big * 0.12), ib = inkP.p.length / 3; for (let i = 0; i < n; i++) { inkP.p.push(lp[i * 3] + sm[i * 3] * w, lp[i * 3 + 1] + sm[i * 3 + 1] * w, lp[i * 3 + 2] + sm[i * 3 + 2] * w); inkP.si.push(bi, 0, 0, 0); } for (let i = 0; i < m; i++) inkP.ix.push(ib + (ix ? ix[i] : i)); }
          q.dispose(); });
        return pack(P, SI, IX, N, U, C); });
      return {inv, geo, ink: inkP.p.length ? pack(inkP.p, inkP.si, inkP.ix) : null};
    }
  }
  const INK = new THREE.MeshBasicMaterial({color: 0x1d2340, side: THREE.BackSide, skinning: true});
  function pack(P, SI, IX, N, U, C) { const g = new THREE.BufferGeometry(), n = P.length / 3, w = new Float32Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 1; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (N) { g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); } g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(IX, 1) : new THREE.Uint16BufferAttribute(IX, 1)); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6; return g; }

  const two = f => [f(-1), f(1)];
  const rot = (b, x, y, z) => { const r = b.userData.r; b.rotation.set(r[0] + (x || 0), r[1] + (y || 0), r[2] + (z || 0)); };
  const up = (b, dy, dx, dz) => { const p = b.userData.p; b.position.set(p[0] + (dx || 0), p[1] + (dy || 0), p[2] + (dz || 0)); };

  /* un monstre qui a un modèle ici le prend, dans tous les réglages graphiques */
  const keyOf = def => { const d = def.baseDef || def; return (d.baseKind || enemyKeyOf(d)); };
  /* quelles matières d'un modèle suivent la couleur du monstre ? On le construit deux fois « à blanc » avec d'autres couleurs :
     celles qui ne bougent pas sont repeintes chez les bébés (la plus grande en couleur du corps, la suivante en couleur des détails). */
  const PLAN = new Map();
  class Essai extends Kit { end() { throw this; }
    m(kind, color, extra) { const id = kind + color + (extra ? JSON.stringify(extra) : ''); let s = this.ids.get(id); if (!s) { s = {mt: {userData: {}}, col: color, kind, ops: []}; this.ids.set(id, s); this.slots.push(s); } return s; }
    g(color, op) { const id = 'g' + color + '|' + (op || 1); let s = this.ids.get(id); if (!s) { s = {mt: {userData: {}}, col: color, ops: [], glow: true}; this.ids.set(id, s); this.slots.push(s); } return s; }
    halo() { return {material: {}, position: new V(), scale: new V()}; } }
  function essai(k, def, color, accent) { const q = new Essai(k, Object.assign({}, def, {color, accent})); q.done = null; try { R[k](q, q.def); } catch (e) { if (e !== q) throw e; } return q.slots; }
  function couleursDe(k, def) {
    let P = PLAN.get(k); if (P) return P;
    const A = essai(k, def, 0xc03030, 0x30c030), B = essai(k, def, 0x3040c0, 0x30c030), D = essai(k, def, 0xc03030, 0xc030c0), hx = s => s && new THREE.Color(s.col).getHex(), poids = s => s.ops.reduce((n, o) => { const g = o[1](6); g.computeBoundingSphere(); const r = g.boundingSphere.radius; g.dispose(); return n + r * r; }, 0);
    const os = s => /^bone/.test(s.kind || ''), P0 = A.map(poids), papier = P0.reduce((n, w, i) => n + (os(A[i]) ? w : 0), 0) > P0.reduce((n, w) => n + w, 0) * 0.5; /* tout en papier ou en os : on repeint quand même */
    const L = A.map((s, i) => ({i, n: P0[i], ok: !s.oeil && (papier || !os(s)) && (!s.glow || s.corps), c: hx(s) !== hx(B[i]), a: hx(s) !== hx(D[i])}));
    const tot = L.reduce((n, q) => n + (q.ok ? q.n : 0), 0) || 1, suitC = L.reduce((n, q) => n + (q.ok && q.c ? q.n : 0), 0) / tot, suitA = L.some(q => q.ok && q.a), F = L.filter(q => q.ok && !q.c && !q.a).sort((x, y) => y.n - x.n), plan = {};
    F.forEach((q, j) => { if (suitC < 0.35) plan[q.i] = j % 2 ? 'a' : 'c'; else if (!suitA && j < 2) plan[q.i] = 'a'; });
    P = {plan, seulA: suitC >= 0.35}; PLAN.set(k, P); return P;
  }
  function teintes(k, def) {
    const b = def.baseDef; if (!b || def.miniboss) return null; const c = def.color !== b.color ? def.color : null, a = def.accent != null && def.accent !== b.accent ? def.accent : null; if (c == null && a == null) return null;
    return {plan: couleursDe(k, b).plan, c, a: a != null ? a : c != null ? shade(c, -0.14) : null};
  }
  const core0 = makeCreatureCore;
  makeCreatureCore = function (def) { const k = def.lowpoly ? null : keyOf(def), f = k && R[k]; if (f) { try { const q = new Kit(k, def); q.T = teintes(k, def); return f(q, def); } catch (e) { console.warn('modele', k, e); } } return core0(def); };
  window.K3D = {R, Kit, two, rot, up, shade, mix, PI, reg(keys, f) { keys.split(' ').forEach(k => { R[k] = f; }); }};
})();
