/* ===== Beau décor : arbres, rochers, herbe, fleurs, sol, nuages, neige ronde et lumière =====
   Graphismes normaux : les mêmes formes, avec beaucoup moins de détails, pour rester fluide sur téléphone.
   Le décor d'origine est construit comme avant (mêmes places, mêmes collisions, même tirage au sort pour tous) :
   ici on remplace seulement la forme et la matière des objets déjà posés. */
(() => {
  'use strict';
  const GEO = new Map(), MATS = new Map(), C = c => new THREE.Color(c);
  const cached = (k, f) => { let g = GEO.get(k); if (!g) { g = f(); g.userData.shared = true; GEO.set(k, g); } return g; };
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  const soft = (x, y, z) => { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), e = t => t * t * (3 - 2 * t), u = e(x - a), v = e(y - b), w = e(z - c), L = (p, q, t) => p + (q - p) * t, h = (i, j, k) => hash(a + i, b + j, c + k); return L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v), L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w); };
  /* matière partagée par couleur, avec les ombrages peints dans la forme (blanc = couleur d'origine) */
  const mat = (color, flat, o) => { const k = color + '|' + (flat ? 1 : 0) + (o ? JSON.stringify(o) : ''); let m = MATS.get(k); if (!m) { m = new THREE.MeshPhongMaterial(Object.assign({color, vertexColors: true, flatShading: !!flat, shininess: 6, specular: 0x0c0c0c}, o || {})); MATS.set(k, m); } return m; };
  const paint = (g, f) => { const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const c = f(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)); if (typeof c === 'number') { a[i * 3] = a[i * 3 + 1] = a[i * 3 + 2] = c; } else { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  /* plusieurs formes en une seule : un arbre reste une seule pièce à dessiner */
  const join = L => { let n = 0; L = L.map(g => { const q = g.index ? g.toNonIndexed() : g; n += q.attributes.position.count; return q; }); const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0; L.forEach(g => { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g; };

  /* de vraies feuilles posées sur les boules : de près (1re personne, vue du dragon), on voit un feuillage et pas un ballon */
  const foliage = (v, big) => {
    const P = [], N = [], per = (LOW() ? 18 : PHONE ? 26 : 44) * (big ? 3 : 1), ca = Math.cos(v * 1.7), sa = Math.sin(v * 1.7), LB = LOBES.slice(0, LOW() ? 6 : 8).map(q => [q[0] * ca - q[2] * sa, q[1], q[0] * sa + q[2] * ca, q[3]]), n = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    LB.forEach((q, i) => { for (let j = 0; j < per; j++) {
      const y = 1 - (j + 0.5) / per * 2, r = Math.sqrt(1 - y * y), a = j * 2.39996 + i; n.set(Math.cos(a) * r, y, Math.sin(a) * r);
      const c = [q[0] + n.x * q[3] * 1.03, q[1] + n.y * q[3] * 0.98, q[2] + n.z * q[3] * 1.03]; if (LB.some((o, k) => k !== i && Math.hypot(c[0] - o[0], c[1] - o[1], c[2] - o[2]) < o[3] * 0.92)) continue;
      const t = hash(j, i, v) * 6.283, s = (LOW() ? 0.2 : 0.155) * (big ? 0.55 : 1) * (0.8 + hash(i, j, v + 3) * 0.6); u.crossVectors(up, n); if (u.lengthSq() < 0.01) u.set(1, 0, 0); u.normalize(); w.crossVectors(n, u); const lx = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)), ly = new THREE.Vector3().crossVectors(n, lx);
      const at = (p, o, h) => [c[0] + lx.x * p * s + ly.x * o * s + n.x * h * s, c[1] + lx.y * p * s + ly.y * o * s + n.y * h * s, c[2] + lx.z * p * s + ly.z * o * s + n.z * h * s], A = at(-0.9, 0, -0.1), B1 = at(0.1, 0.55, 0.25), B2 = at(0.1, -0.55, 0.25), D = at(1.25, 0, 0.75);
      [A, B2, B1, B1, B2, D].forEach(p => { P.push(...p); N.push(n.x * 0.75 + c[0] * 0.4, n.y * 0.75 + c[1] * 0.4 + 0.1, n.z * 0.75 + c[2] * 0.4); });
    } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
  };
  /* feuillage : une grappe de boules bosselées, sombre dessous, lumineuse dessus */
  const LOW = () => !HQ() ? 1 : 0, LITE = () => !HQ() || PHONE ? 1 : 0;
  const LOBES = [[0, 0.12, 0, 0.72], [0.58, -0.12, 0.12, 0.5], [-0.54, -0.08, 0.2, 0.52], [0.12, -0.16, -0.58, 0.5], [-0.1, -0.14, 0.6, 0.48], [0.3, 0.42, 0.26, 0.44], [-0.32, 0.46, -0.14, 0.44], [0.34, 0.3, -0.36, 0.42]];
  const leafGeo = (r, v) => cached('feuilles' + v + LOW() + (r > 1.95 ? 'g' : ''), () => { const leaves = foliage(v, r > 1.95 /* très grand arbre : plus de feuilles, plus petites */), L = (LOW() ? LOBES.slice(0, 6) : LOBES).map((q, i) => { const g = new THREE.IcosahedronGeometry(q[3] * (0.92 + hash(i, v, 1) * 0.2), LOW() ? 1 : 2), p = g.attributes.position, nn = new THREE.Vector3(), a = v * 1.7, x0 = q[0] * Math.cos(a) - q[2] * Math.sin(a), z0 = q[0] * Math.sin(a) + q[2] * Math.cos(a), N = g.attributes.normal; for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j), k = 0.86 + soft(x * 6 + i * 9, y * 6 + v * 5, z * 6) * 0.34; p.setXYZ(j, x * k + x0, y * k * 0.94 + q[1], z * k + z0); nn.set(x, y, z).normalize().multiplyScalar(0.75); const w = Math.hypot(x + x0, y + q[1], z + z0) || 1; nn.x += (x + x0) / w * 0.45; nn.y += (y + q[1]) / w * 0.45; nn.z += (z + z0) / w * 0.45; nn.normalize(); N.setXYZ(j, nn.x, nn.y, nn.z); } return g; }); L.push(leaves); const g = join(L); return paint(g, (x, y, z) => { const d = Math.min(1.1, Math.hypot(x, y, z)), s = soft(x * 9, y * 9, z * 9); const k = 0.62 + Math.max(0, Math.min(1, (y + 0.65) / 1.45)) * 0.38 + (d - 0.6) * 0.42 + (s - 0.5) * 0.34; return new THREE.Color(k * 0.98, k, k * 0.88); }); });
  /* étage de sapin : branches en étoile qui retombent */
  const pineGeo = (r, h, white) => { const g = cached('sapin' + (white ? 1 : 0) + LOW(), () => { const n = LOW() ? 14 : 22, rows = LOW() ? 3 : 5, P = [], I = [], col = []; for (let j = 0; j <= rows; j++) { const u = j / rows; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, tip = i % 2 ? 1 : 0.76, rr = Math.pow(u, 0.85) * (1 + (tip - 1) * u) * (1.04 + (hash(i, 3, 1) - 0.5) * 0.14 * u), y = 0.5 - u - (i % 2 ? 0.1 : -0.03) * u * u + Math.sin(u * Math.PI) * -0.07; P.push(Math.cos(a) * rr, y, Math.sin(a) * rr); const k = white ? 0.9 + u * 0.1 : 0.95 + u * 0.55 + (i % 2 ? 0.14 : -0.14) * u; col.push(k * 0.97, k, k * 0.93); } } for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, d = b + n; I.push(a, b, c, b, d, c); } const c0 = P.length / 3; P.push(0, -0.3, 0); col.push(0.35, 0.36, 0.35); for (let i = 0; i < n; i++) I.push(c0, rows * n + i, rows * n + (i + 1) % n); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }); g.type = 'ConeGeometry'; /* la météo reconnaît les sapins à ce nom : ils restent verts en hiver */ void r; void h; return g; };
  /* tronc : écorce en côtes, racines qui s'élargissent */
  const limb = (len, r, tilt, turn, y) => { const g = new THREE.CylinderGeometry(r * 0.35, r, len, 6, 1); g.translate(0, len / 2, 0); g.rotateZ(-tilt); g.rotateY(turn); g.translate(0, y, 0); return g; };
  const trunkGeo = (rt, rb, h, br) => cached(['tronc', rt.toFixed(2), rb.toFixed(2), h.toFixed(2), br ? 1 : 0].join(), () => { let g = new THREE.CylinderGeometry(1, 1, h, 14, 7), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), u = 0.5 - y / h, a = Math.atan2(z, x), root = (h < rb * 3.6 ? 0 : 1) * Math.pow(u, 7) * (0.75 + Math.sin(a * 5) * 0.55), rr = (rt + (rb - rt) * u) * (1 + Math.sin(a * 7 + y * 1.5) * 0.06 + root) * Math.hypot(x, z); p.setXYZ(i, Math.cos(a) * rr + Math.sin(u * 3.1) * rb * 0.16, y, Math.sin(a) * rr); } g.computeVertexNormals(); /* des branches qui montent dans le feuillage (on les voit bien en hiver) */ if (br) g = join([g].concat([0, 1, 2, 3, 4].map(i => limb(rt * (3 + hash(i, 1, 3) * 1.2), rt * 0.5, 0.45 + hash(i, 2, 3) * 0.4, i * 1.32, h * (0.32 + (i % 3) * 0.06))))); return paint(g, (x, y, z) => { const a = Math.atan2(z, x); return 0.88 + Math.sin(a * 7 + y * 1.5) * 0.17 + (soft(x * 5, y * 3, z * 5) - 0.5) * 0.25 - Math.max(0, y / h) * 0.2; }); });
  /* palme : longue feuille dentelée et courbée */
  const palmGeo = (L, w, onX) => cached(['palme', L.toFixed(2), w.toFixed(2), onX ? 1 : 0].join(), () => { const P = [], I = [], col = [], n = 12; for (let i = 0; i <= n; i++) { const u = i / n, s = (u - 0.5) * L, ww = w * (0.35 + Math.sin(Math.pow(u, 0.8) * Math.PI) * 0.85) * (i % 2 ? 1 : 0.62), y = (0.25 - (u - 0.5) * (u - 0.5)) * L * 0.42; [[-ww, y - ww * 0.35], [0, y + 0.03], [ww, y - ww * 0.35]].forEach((q, j) => { onX ? P.push(s, q[1], q[0]) : P.push(q[0], q[1], s); const k = j === 1 ? 1.1 : 0.78 + u * 0.15; col.push(k, k, k * 0.85); }); } for (let i = 0; i < n; i++) [0, 1].forEach(j => { const a = i * 3 + j, b = a + 1, c = a + 3, d = c + 1; I.push(a, c, b, b, c, d); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(I); g.computeVertexNormals(); return g; });
  /* rocher : bloc taillé, arêtes claires et creux sombres */
  const rockGeo = v => cached('rocher' + v + LOW(), () => { const g = new THREE.IcosahedronGeometry(1, LOW() ? 2 : 3), p = g.attributes.position, V = []; for (let i = 0; i < 11; i++) { const a = hash(i, v, 2) * 6.28, y = hash(i, v, 5) * 2 - 1, r = Math.sqrt(1 - y * y); V.push([Math.cos(a) * r, y, Math.sin(a) * r, 0.6 + hash(i, v, 8) * 0.2]); } const E = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i), cut = 0; V.forEach(q => { const d = x * q[0] + y * q[1] + z * q[2] - q[3]; if (d > 0) { x -= q[0] * d; y -= q[1] * d; z -= q[2] * d; cut = 1; } }); const k = 0.98 + (soft(x * 4 + v, y * 4, z * 4) - 0.5) * 0.12; p.setXYZ(i, x * k, y * k, z * k); E[i] = cut; } g.computeVertexNormals(); let i = 0; return paint(g, (x, y, z) => { const e = E[i++], s = soft(x * 3 + v * 4, y * 3, z * 3); return 0.8 + (e ? 0 : 0.2) + (s - 0.5) * 0.35; }); });
  const cloudGeo = () => cached('nuage' + LOW(), () => new THREE.IcosahedronGeometry(1, LOW() ? 2 : 3));

  const params = m => (m.geometry && m.geometry.parameters) || {};

  /* ---------- palmiers, arbres préhistoriques, bambous, cactus et grands sapins : de vraies formes, à hauteur d'yeux comme de loin ---------- */
  const buf = (P, N, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; };
  /* couronne de palmes (longueur 1) : chaque palme monte, se courbe et retombe, avec ses folioles de chaque côté comme une plume */
  const crownGeo = (v, fern) => { const g = cached('couronne' + v + (fern ? 'f' : 'p') + LOW(), () => {
    const P = [], N = [], col = [], nF = (fern ? 15 : 12) - LOW() * 3, m = LOW() ? 7 : PHONE ? 9 : 12;
    const tri = (a, b, c, n, ka, kb, kc) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) N.push(...n); [ka, kb, kc].forEach(k => col.push(k * 0.98, k, k * 0.82)); };
    for (let f = 0; f < nF; f++) {
      const lay = f % 3, a = f / nF * Math.PI * 2 + (hash(f, v, 1) - 0.5) * 0.35, len = (0.92 + hash(f, v, 2) * 0.2) * (lay ? 1 : 0.86), e0 = (fern ? [1.05, 0.7, 0.35] : [1.15, 0.72, 0.28])[lay] + (hash(f, v, 3) - 0.5) * 0.15, bend = (fern ? 1.35 : [1.95, 1.8, 1.7][lay]) + hash(f, v, 4) * 0.25, dx = Math.cos(a), dz = Math.sin(a), R = [];
      let r = 0.03, y = 0; for (let i = 0; i <= m; i++) { const u = i / m, e = e0 - bend * Math.pow(u, 1.25); R.push([dx * r, y, dz * r, e]); r += Math.cos(e) * len / m; y += Math.sin(e) * len / m; }
      const n = (out, side) => { const q = new THREE.Vector3(dx * out - dz * side, 0.85, dz * out + dx * side).normalize(); return [q.x, q.y, q.z]; };
      for (let i = 0; i < m; i++) {
        const A = R[i], Bq = R[i + 1], u = (i + 0.5) / m, w0 = 0.014 * (1.3 - u), k = 0.72 + u * 0.4;
        /* la nervure */
        const s1 = [A[0] - dz * w0, A[1] + 0.006, A[2] + dx * w0], s2 = [A[0] + dz * w0, A[1] + 0.006, A[2] - dx * w0]; tri(s1, s2, [Bq[0], Bq[1] + 0.006, Bq[2]], n(0.3, 0), k * 1.25, k * 1.25, k * 1.3);
        /* deux folioles, une de chaque côté, un peu tombantes */
        const w = (fern ? 0.2 : 0.3) * Math.sin(Math.min(1, u * 1.15 + 0.16) * Math.PI * 0.86) * (0.9 + hash(f, i, v) * 0.2) + 0.02;
        [1, -1].forEach(sd => { const fw = 0.5 * w + 0.05, ce = Math.cos(A[3]), se = Math.sin(A[3]), T = [Bq[0] - dz * sd * w + dx * ce * fw, Bq[1] + se * fw - w * (0.42 + u * 0.35), Bq[2] + dx * sd * w + dz * ce * fw], M = [A[0] + (T[0] - A[0]) * 0.5 + (Bq[0] - A[0]) * 0.45, A[1] + (T[1] - A[1]) * 0.42 + (Bq[1] - A[1]) * 0.45 + w * 0.05, A[2] + (T[2] - A[2]) * 0.5 + (Bq[2] - A[2]) * 0.45], nn = n(0.25, sd * 0.55); tri([A[0], A[1], A[2]], M, [Bq[0], Bq[1], Bq[2]], nn, k * 0.86, k, k * 0.9); tri([A[0], A[1], A[2]], T, M, nn, k * 0.86, k * 1.22, k); });
      }
      { const A = R[m - 1], Bq = R[m]; tri([A[0] - dz * 0.03, A[1], A[2] + dx * 0.03], [A[0] + dz * 0.03, A[1], A[2] - dx * 0.03], [Bq[0] + (Bq[0] - A[0]) * 0.9, Bq[1] + (Bq[1] - A[1]) * 0.9, Bq[2] + (Bq[2] - A[2]) * 0.9], n(0.4, 0), 1.05, 1.05, 1.25); }
    }
    return buf(P, N, col); }); g.type = 'ConeGeometry'; /* la météo le reconnaît comme un arbre toujours vert */ return g; };
  /* tronc de palmier : courbé, plus large au pied, avec les anneaux laissés par les vieilles palmes, et des noix de coco sous la couronne */
  const palmTrunk = (H, dx, dz, r0, r1, L, fern) => cached(['stipe', H.toFixed(1), dx.toFixed(1), dz.toFixed(1), r0.toFixed(2), r1.toFixed(2), L.toFixed(1), fern ? 1 : 0].join(), () => {
    const P = [], I = [], col = [], n = LOW() ? 7 : 10, rows = Math.max(5, Math.round(H * (LOW() ? 2 : 3.2)));
    const at = u => [dx * Math.pow(u, 1.7), H * u, dz * Math.pow(u, 1.7)];
    for (let j = 0; j <= rows * 2; j++) { const u = Math.min(1, Math.ceil(j / 2) / rows), up = j % 2, c = at(u), r = (r0 + (r1 - r0) * Math.pow(u, 0.7) + r0 * 0.7 * Math.pow(1 - u, 9)) * (up ? 0.9 : 1.1) * (fern && u > 0.9 ? 0.92 : 1); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = fern ? 1 + ((i + Math.ceil(j / 2)) % 2 ? 0.1 : -0.06) : 1; P.push(c[0] + Math.cos(a) * r * b, c[1], c[2] + Math.sin(a) * r * b); const k = (up ? 0.72 : 1.08) + (hash(i, Math.ceil(j / 2), 5) - 0.5) * 0.16; col.push(k, k, k * 0.96); } }
    for (let j = 0; j < rows * 2; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; I.push(a, a + n, b, b, a + n, b + n); }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const c0 = []; for (const q of I) c0.push(col[q * 3], col[q * 3 + 1], col[q * 3 + 2]);
    const T = at(1), parts = [g], ball = (x, y, z, r, sy, k) => { const b = new THREE.SphereGeometry(r, 7, 5); b.scale(1, sy, 1); b.translate(T[0] + x, T[1] + y, T[2] + z); parts.push(b); for (let i = 0; i < b.index.count; i++) c0.push(k, k * 0.92, k * 0.8); };
    ball(0, r1 * 0.2, 0, r1 * 1.35, 1.1, 0.8); if (!fern) for (let i = 0; i < 4; i++) { const a = i * 1.7 + H; ball(Math.cos(a) * (r1 + L * 0.055), -L * 0.05 - (i % 2) * L * 0.04, Math.sin(a) * (r1 + L * 0.055), L * 0.068, 1.15, 0.62); }
    g = join(parts); g.setAttribute('color', new THREE.Float32BufferAttribute(c0, 3)); return g; });
  /* remplace un palmier fait de cylindres et de planches : un tronc et une couronne, donc bien moins de pièces à dessiner */
  const inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), pv = new THREE.Vector3();
  function palmify(box, cyl, fr) {
    box.updateMatrixWorld(true); inv.copy(box.matrixWorld).invert(); const pos = (m, y) => { rel.multiplyMatrices(inv, m.matrixWorld); return new THREE.Vector3(0, y, 0).applyMatrix4(rel); };
    let lo = null, hi = null, r0 = 0, r1 = 9; cyl.forEach(m => { const q = params(m), a = pos(m, -q.height / 2), b = pos(m, q.height / 2); if (!lo || a.y < lo.y) { lo = a; } if (!hi || b.y > hi.y) hi = b; r0 = Math.max(r0, q.radiusBottom); r1 = Math.min(r1, q.radiusTop); });
    const c = new THREE.Vector3(); fr.forEach(m => c.add(pos(m, 0))); c.divideScalar(fr.length); let L = 0; fr.forEach(m => { const q = params(m), p = pos(m, 0); L = Math.max(L, Math.hypot(p.x - c.x, p.z - c.z) + Math.max(q.width, q.depth) * 0.5); });
    const H0 = hi.y - lo.y, fern = r0 / H0 > 0.17, H = H0 * (fern ? 1.05 : 1.18), one = cyl.length === 1, dx = (one ? hi.x - lo.x : c.x - lo.x) + (one && !fern ? 0.35 : 0), dz = (one ? hi.z - lo.z : c.z - lo.z); L *= fern ? 1.12 : 1.25;
    const v = Math.floor(Math.abs(cyl[0].id)) % 3, t = cyl[0], f = fr[0], rr = Math.max(0.12, r1 * (fern ? 0.95 : 0.78)), put = (m, x, y, zz, k) => { if (m.parent !== box) { m.parent.remove(m); box.add(m); } m.position.set(x, y, zz); m.rotation.set(0, 0, 0); m.scale.setScalar(k); };
    t.material = smoothOf(t, false); t.geometry = palmTrunk(H, dx, dz, r0 * (fern ? 1 : 0.9), rr, L, fern); put(t, lo.x, lo.y, lo.z, 1);
    const fc = f.material.color.getHex(); f.material = mat(fc, false, {side: THREE.DoubleSide, emissive: C(fc).multiplyScalar(0.2).getHex()}); /* le dessous des palmes reste vert, pas noir */ f.geometry = crownGeo(v, fern); f.castShadow = true; put(f, lo.x + dx, lo.y + H + rr * 0.5, lo.z + dz, L); f.rotation.y = v * 2 + H;
    cyl.slice(1).concat(fr.slice(1)).forEach(m => { if (m.parent) m.parent.remove(m); });
  }
  /* bouquet de feuilles de bambou : petits rameaux tout autour du haut de la tige */
  const bambooGeo = v => cached('bambou' + v + LOW(), () => { const P = [], N = [], col = [], lv = LOW() ? 6 : 10; for (let j = 0; j < lv; j++) { const y = -j * 0.42 - hash(j, v, 1) * 0.2, a = j * 2.4 + v, len = 0.4 + (1 - Math.abs(j / lv - 0.45)) * 0.55, dx = Math.cos(a), dz = Math.sin(a); for (let i = 0; i < (LOW() ? 4 : 6); i++) { const u = 0.25 + i * 0.15, b = a + (i % 2 ? 0.7 : -0.7) * (1 - i * 0.08), l = 0.5 + hash(i, j, v) * 0.25, ex = Math.cos(b), ez = Math.sin(b), o = [dx * len * u, y + u * 0.28, dz * len * u], w = 0.055, md = [o[0] + ex * l * 0.4, o[1] + 0.02, o[2] + ez * l * 0.4], tp = [o[0] + ex * l, o[1] - l * 0.38, o[2] + ez * l], m1 = [md[0] - ez * w, md[1], md[2] + ex * w], m2 = [md[0] + ez * w, md[1], md[2] - ex * w], k = 0.85 + hash(j, i, 7) * 0.3; [[o, m1, m2], [m1, tp, m2]].forEach(t3 => t3.forEach(p => { P.push(...p); N.push(ex * 0.35, 0.87, ez * 0.35); col.push(k, k, k * 0.85); })); } } return buf(P, N, col); });
  /* cactus : côtes, bout arrondi */
  const cactusGeo = (r, h) => cached(['cactus', r.toFixed(2), h.toFixed(2), LOW()].join(), () => { const n = LOW() ? 14 : 20, P = [], I = [], col = [], cap = 4, rows = 2 * cap + 1; for (let j = 0; j <= rows; j++) { const e = j <= cap ? -Math.PI / 2 + j / cap * Math.PI / 2 : (j - cap - 1) / cap * Math.PI / 2, y = (j <= cap ? -h / 2 : h / 2) + Math.sin(e) * r * 0.8, rr = Math.max(0.01, Math.cos(e)) * r; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, o = i % 2; P.push(Math.cos(a) * rr * (o ? 1.1 : 0.86), y, Math.sin(a) * rr * (o ? 1.1 : 0.86)); const k = (o ? 1.18 : 0.66) + Math.max(0, e) * 0.12; col.push(k, k, k * 0.85); } } for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; I.push(a, a + n, b, b, a + n, b + n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(I); g.computeVertexNormals(); return g; });
  /* grand sapin d'un seul bloc (un simple cône au départ) : quatre étages de branches */
  const firGeo = () => { const g = cached('grandsapin' + LOW(), () => { const base = pineGeo(1, 1, false), P = [], N = [], col = [], q = base.toNonIndexed(), p = q.attributes.position, n = q.attributes.normal, c = q.attributes.color; [[1, 0.42, -0.3, 0], [0.8, 0.38, -0.05, 1.1], [0.58, 0.34, 0.18, 2.1], [0.36, 0.32, 0.36, 0.5]].forEach(([r, h, y, a]) => { const ca = Math.cos(a), sa = Math.sin(a); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), nx = n.getX(i), nz = n.getZ(i); P.push((x * ca - z * sa) * r, p.getY(i) * h + y, (x * sa + z * ca) * r); N.push(nx * ca - nz * sa, n.getY(i), nx * sa + nz * ca); col.push(c.getX(i), c.getY(i), c.getZ(i)); } }); return buf(P, N, col); }); g.type = 'ConeGeometry'; return g; };
  const smoothOf = (m, flat, o) => mat(m.material.color.getHex(), flat, o);
  /* branche d'arbre mort : un rameau pointu avec deux brindilles, au lieu d'une planche */
  const twigGeo = (w, L) => cached(['rameau', w.toFixed(2), L.toFixed(2)].join(), () => { const a = limb(L * 0.42, w * 0.42, 0.7, 0, L * 0.38), b = limb(L * 0.34, w * 0.36, -0.75, 0.5, L * 0.55); return paint(join([limb(L * 0.85, w * 0.8, 0, 0, 0), a, b]), (x, y) => 0.85 + y / L * 0.25); });
  function dress(m, i, kind, br) {
    const g = m.geometry, q = params(m); if (!g || !m.material || Array.isArray(m.material) || !m.material.isMeshPhongMaterial || m.material.transparent || m.material.vertexColors) return;
    if (g.type === 'IcosahedronGeometry' && (!q.detail || (kind === 'bois' && q.detail === 1))) { const r = q.radius; m.material = smoothOf(m, false); m.geometry = leafGeo(r, i % 4); m.scale.multiplyScalar(r * 1.12); return; }
    if (kind === 'bois' && g.type === 'ConeGeometry' && !(q.thetaLength < 6) && q.radius > 0.4) { m.material = mat(m.material.color.getHex(), false, {side: THREE.DoubleSide}); const wh = m.material.color.r > 0.9 && m.material.color.b > 0.9; m.geometry = pineGeo(q.radius, q.height, wh); m.scale.x *= q.radius * (wh ? 1.1 : 1.14); m.scale.z *= q.radius * (wh ? 1.1 : 1.14); m.scale.y *= q.height * (wh ? 1.35 : 1.25); m.rotation.y += i * 0.9; return; }
    if (kind === 'bois' && g.type === 'CylinderGeometry' && q.radialSegments < 9 && q.radiusBottom > q.radiusTop && q.height > q.radiusBottom * 2.4) { m.material = smoothOf(m, false); m.geometry = trunkGeo(q.radiusTop, q.radiusBottom, q.height, br); return; }
    if (kind === 'bois' && br && g.type === 'BoxGeometry' && q.height > q.width * 6 && Math.abs(q.width - q.depth) < 0.01 && m.rotation.z) { m.material = smoothOf(m, false); m.geometry = twigGeo(q.width, q.height); return; }
    if (kind === 'bois' && g.type === 'BoxGeometry' && q.height < 0.1 && Math.max(q.width, q.depth) > 1) { const onX = q.width > q.depth; m.material = mat(m.material.color.getHex(), false, {side: THREE.DoubleSide}); m.geometry = palmGeo(Math.max(q.width, q.depth) * 1.12, Math.min(q.width, q.depth) * 0.62, onX); return; }
    if (g.type === 'DodecahedronGeometry' && !q.detail && q.radius > 0.3) { m.material = smoothOf(m, false, {shininess: 4}); m.geometry = rockGeo(i % 4); m.scale.multiplyScalar(q.radius * 1.2); }
  }
  /* un arbre entier : le tronc est plus haut sous un feuillage rond, sinon à hauteur d'yeux on ne voit qu'une boule posée par terre */
  function shape(obj, L, kind, next) {
    const ty = m => m.geometry && m.geometry.type, ball = kind === 'bois' ? L.filter(m => ty(m) === 'IcosahedronGeometry' && !(params(m).detail > 1)) : [], bar = L.filter(m => ty(m) === 'BoxGeometry' && params(m).height > 1 && m.rotation.z), fr = L.filter(m => ty(m) === 'BoxGeometry' && params(m).height < 0.1), tr = L.filter(m => ty(m) === 'CylinderGeometry');
    const t = tr[0], q = t && params(t), one = kind === 'bois' && tr.length === 1;
    if (one && ball.length === 1 && L.length === 2 && q.height < 5 * q.radiusBottom) { t.scale.y *= 1.4; t.position.y *= 1.4; ball[0].position.y += q.height * 0.36; }
    if (kind === 'bois' && fr.length > 4 && tr.length && !ball.length) { palmify(obj, tr, fr); return; }
    L.forEach(m => dress(m, next(), kind, one && (ball.length || bar.length)));
  }
  /* les arbres qu'on ne coupe pas (cerisiers, oliviers, jardins, îles au loin...) : mêmes feuillages que les autres */
  const BRUN = c => { const h = {}; c.getHSL(h); return h.h < 0.14 && h.s > 0.12 && h.l < 0.62; };
  const VERT = c => { const h = {}; c.getHSL(h); return h.h > 0.16 && h.h < 0.45 && h.s > 0.08; }, ROSE = c => { const h = {}; c.getHSL(h); return h.h > 0.88 && h.l > 0.75; };
  const simple = m => m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && m.geometry && m.material && m.material.color && !m.material.transparent && !m.material.map && !m.material.vertexColors && (m.material.isMeshPhongMaterial || m.material.isMeshLambertMaterial);
  const isT = (m, t) => m.geometry.type === t;
  /* les arbres posés dans une même liste (un groupe, ou le monde lui-même) : on part de chaque tronc et on cherche ce qui est en haut */
  function dressList(box, kids, any) {
    const L = kids.filter(simple), cy = L.filter(m => isT(m, 'CylinderGeometry')), loose = box === worldGroup; if (!L.length) return;
    /* un cône de n'importe quelle couleur juste au-dessus d'un tronc : un sapin des îles bleues, blanches ou violettes */
    const under = m => { const p = params(m); return p.height > 1.5 && p.height < 5 && p.height > p.radius * 1.4 && p.radialSegments < 9 && cy.some(t => BRUN(t.material.color) && params(t).radiusTop < 0.5 && Math.hypot(t.position.x - m.position.x, t.position.z - m.position.z) < 0.05 && Math.abs(t.position.y + params(t).height / 2 - (m.position.y - p.height / 2)) < 0.9); };
    const leaf = L.filter(m => { const q = params(m), r = q.radius || 0; return (any || VERT(m.material.color) || ROSE(m.material.color) || (isT(m, 'ConeGeometry') && under(m))) && r > 0.45 && (isT(m, 'IcosahedronGeometry') && !(q.detail > 1) || isT(m, 'SphereGeometry') && !(q.thetaLength < 3) || isT(m, 'ConeGeometry') && r < 2.3 && !(q.thetaLength < 6)); });
    const fr = L.filter(m => { const q = params(m); return isT(m, 'BoxGeometry') && q.height < 0.1 && Math.max(q.width, q.depth) >= 1.8 && Math.min(q.width, q.depth) < 0.8 && VERT(m.material.color); }), used = new Set(); let i = Math.floor(Math.abs(box.position.x * 7.3 + box.position.z * 3.1));
    cy.filter(m => BRUN(m.material.color)).forEach(t => {
      const q = params(t); if (q.radiusTop > 2.3 || q.height < q.radiusTop * 2.2) return; const top = pv.set(0, q.height / 2, 0).applyEuler(t.rotation).multiply(t.scale).add(t.position).clone(), near = (m, d) => !used.has(m) && Math.hypot(m.position.x - top.x, m.position.z - top.z) < d;
      const f = fr.filter(m => near(m, 2) && Math.abs(m.position.y - top.y) < 1.3); if (f.length > 3) { f.forEach(m => used.add(m)); used.add(t); palmify(box, [t], f); return; }
      const c = leaf.filter(m => { const r = params(m).radius; return near(m, r * 1.6 + q.radiusTop + 0.6) && m.position.y > t.position.y && m.position.y - r * 1.3 < top.y + 0.6 && q.radiusTop < r * 0.75 && !(isT(m, 'ConeGeometry') && cy.length > 3 && !loose); }); if (!c.length) return;
      if (!used.has(t) && q.radiusTop < 0.6 && q.radialSegments < 9 && q.height > q.radiusBottom * 2.4 && q.radiusBottom > q.radiusTop) { t.material = smoothOf(t, false); t.geometry = trunkGeo(q.radiusTop, q.radiusBottom, q.height, c.length < 3 && !isT(c[0], 'ConeGeometry')); } used.add(t);
      c.forEach(m => { used.add(m); const p = params(m), r = p.radius; if (isT(m, 'ConeGeometry')) { if (p.height > r * 1.4) fir(m, p); else dress(m, i++, 'bois'); return; } m.material = smoothOf(m, false); m.geometry = leafGeo(r, i++ % 4); m.scale.multiplyScalar(r * 1.12); });
    });
    /* sapins sans tronc : un grand cône vert posé par terre */
    leaf.forEach(m => { const p = params(m); if (!used.has(m) && isT(m, 'ConeGeometry') && p.height > p.radius * 2 && p.height < 7 && p.radialSegments > 5 && Math.abs(m.rotation.x) + Math.abs(m.rotation.z) < 0.01 && (loose || kids.length < 3)) fir(m, p); });
    /* bambous : la planche du haut devient un bouquet de feuilles */
    L.forEach(m => { const p = params(m); if (isT(m, 'BoxGeometry') && p.width === 1.1 && p.height === 0.04 && p.depth === 0.3 && VERT(m.material.color)) { m.material = mat(m.material.color.getHex(), false, {side: THREE.DoubleSide}); m.geometry = bambooGeo(i++ % 3); m.position.y += 0.3; } });
    /* cactus : un groupe fait seulement de cylindres verts */
    if (!loose && cy.length && cy.length < 7 && cy.length === kids.length && cy.every(m => VERT(m.material.color)) && params(cy[0]).height > 1.7 && params(cy[0]).radiusTop > 0.22 && params(cy[0]).radiusTop < 0.8) cy.forEach(m => { const p = params(m); m.material = smoothOf(m, false); m.geometry = cactusGeo((p.radiusTop + p.radiusBottom) / 2, p.height); });
  }
  function fir(m, p) { m.material = mat(m.material.color.getHex(), false, {side: THREE.DoubleSide}); m.geometry = firGeo(); m.scale.x *= p.radius * 1.1; m.scale.z *= p.radius * 1.1; m.scale.y *= p.height; }
  function others() {
    if (!worldGroup || !W || worldId === 'k2_gris') return; const cut = new Set(harvest.map(h => h.obj)), P = new Set([worldGroup]);
    worldGroup.traverse(m => { if (m.isMesh && m.geometry && m.geometry.type === 'CylinderGeometry' && m.parent !== worldGroup && !cut.has(m.parent)) P.add(m.parent); });
    P.forEach(o => dressList(o, o.children.slice()));
  }
  window.nxArbres = {
    habille: g => { try { dressList(g, g.children.slice(), true); } catch (e) { console.warn('beautify', e); } },
    /* un palmier d'une autre couleur : on donne le tronc, la couronne se pose en haut */
    palmier: (g, t, color) => { const h = params(t).height, L = [0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * Math.PI * 2, m = new THREE.Mesh(new THREE.BoxGeometry(2, 0.08, 0.5), new THREE.MeshPhongMaterial({color})); m.position.set(t.position.x + Math.cos(a) * 0.9, t.position.y + h / 2, t.position.z + Math.sin(a) * 0.9); g.add(m); return m; }); try { palmify(g, [t], L); } catch (e) { console.warn('beautify', e); } }
  };
  let othersAt = 0; HOOK.world.push(() => { othersAt = 2; }); HOOK.tick.push(() => { if (othersAt > 0 && --othersAt === 0) { try { others(); } catch (e) { console.warn('beautify', e); } } });
  const h0 = harv;
  harv = function (obj, x, z, kind, r) {
    if ((kind === 'bois' || kind === 'pierre')) { try { let i = Math.floor(Math.abs(x * 7.3 + z * 3.1)); const L = []; obj.traverse(m => { if (m.isMesh) L.push(m); }); shape(obj, L, kind, () => i++); } catch (e) { console.warn('beautify', e); } }
    return h0(obj, x, z, kind, r);
  };

  /* touffe d'herbe : sept brins courbés, sombres au pied et clairs au bout */
  const tuft = () => { const g = cached('herbe' + LITE(), () => { const P = [], N = [], col = []; for (let i = 0; i < (LITE() ? 4 : 7); i++) { const a = i * 2.4, r0 = 0.05 + hash(i, 1, 1) * 0.12, bx = Math.cos(a) * r0, bz = Math.sin(a) * r0, h = 0.34 + hash(i, 2, 2) * 0.3, lean = 0.1 + hash(i, 4, 4) * 0.16, w = 0.032, px = -Math.sin(a) * w, pz = Math.cos(a) * w, mid = [bx + Math.cos(a) * lean * 0.35, h * 0.55, bz + Math.sin(a) * lean * 0.35], tip = [bx + Math.cos(a) * lean, h, bz + Math.sin(a) * lean], b1 = [bx - px, 0, bz - pz], b2 = [bx + px, 0, bz + pz], m1 = [mid[0] - px * 0.8, mid[1], mid[2] - pz * 0.8], m2 = [mid[0] + px * 0.8, mid[1], mid[2] + pz * 0.8]; [[b1, 0.88], [b2, 0.88], [m1, 1.02], [b2, 0.88], [m2, 1.02], [m1, 1.02], [m1, 1.02], [m2, 1.02], [tip, 1.3], [b2, 0.88], [b1, 0.88], [m1, 1.02], [m2, 1.02], [b2, 0.88], [m1, 1.02], [m2, 1.02], [m1, 1.02], [tip, 1.3]].forEach(q => { P.push(...q[0]); N.push(Math.cos(a) * 0.25, 0.95, Math.sin(a) * 0.25); col.push(q[1], q[1], q[1] * 0.85); }); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; }); g.type = 'ConeGeometry'; return g; };
  /* petite fleur à cinq pétales avec sa tige */
  const flower = color => cached('fleur' + color + LOW(), () => { const L = [], cols = []; const add = (g, c) => { const q = g.index ? g.toNonIndexed() : g; L.push(q); for (let i = 0; i < q.attributes.position.count; i++) cols.push(c.r, c.g, c.b); }; const st = new THREE.CylinderGeometry(0.018, 0.024, 0.3, 5); st.translate(0, 0.07, 0); add(st, C(0x4a9a3a)); for (let i = 0; i < 5; i++) { const p = new THREE.SphereGeometry(0.075, LOW() ? 4 : 7, LOW() ? 3 : 5); p.scale(1, 0.3, 0.7); p.translate(0.085, 0, 0); p.rotateZ(0.3); p.rotateY(i / 5 * Math.PI * 2); p.translate(0, 0.23, 0); add(p, C(color)); } const c = new THREE.SphereGeometry(0.05, 7, 5); c.scale(1, 0.7, 1); c.translate(0, 0.25, 0); add(c, C(color === 0xffe27a ? 0xff9a3a : 0xffd84a)); [1, -1].forEach(s => { const f = new THREE.SphereGeometry(0.06, 6, 4); f.scale(1, 0.2, 0.45); f.translate(s * 0.06, 0.02, 0); add(f, C(0x5cb048)); }); const g = join(L); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); return g; });

  /* sol : grain, taches douces et nuances, calculés par la carte graphique */
  const NOISE = 'varying vec3 vGp;\nfloat gh(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }\nfloat gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1.0, 0.0)), f.x), mix(gh(i + vec2(0.0, 1.0)), gh(i + vec2(1.0, 1.0)), f.x), f.y); }\n';
  const KIND = {
    herbe: 'float n1 = gn(vGp.xz * 0.22), n2 = gn(vGp.xz * 1.1 + 7.0), n3 = gn(vec2(vGp.x * 9.0, vGp.z * 5.0)); diffuseColor.rgb *= 0.8 + n1 * 0.24 + n2 * 0.14 + n3 * 0.13; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.05, 0.7), smoothstep(0.52, 0.85, n1) * 0.4);',
    sable: 'float n1 = gn(vGp.xz * 0.16), n3 = gn(vGp.xz * 14.0); float rp = sin(vGp.x * 3.4 + vGp.z * 1.2 + gn(vGp.xz * 0.5) * 7.0); diffuseColor.rgb *= 0.86 + n1 * 0.16 + rp * 0.035 + n3 * 0.09;',
    neige: 'float n1 = gn(vGp.xz * 0.2), n2 = gn(vGp.xz * 0.9), n3 = gh(floor(vGp.xz * 22.0)); diffuseColor.rgb *= mix(vec3(0.92, 0.97, 1.04), vec3(1.04, 1.05, 1.06), clamp(n1 * 0.7 + n2 * 0.4, 0.0, 1.0)); diffuseColor.rgb += step(0.993, n3) * 0.12;',
    roche: 'float n1 = gn(vGp.xz * 0.3), n2 = gn(vGp.xz * 1.7), n3 = gn(vGp.xz * 9.0); diffuseColor.rgb *= 0.76 + n1 * 0.24 + n2 * 0.14 + n3 * 0.12;'
  };
  /* téléphone et graphismes normaux : deux calculs au lieu de trois ou quatre */
  const KIND_LITE = {
    herbe: 'float n1 = gn(vGp.xz * 0.22), n3 = gn(vec2(vGp.x * 6.0, vGp.z * 3.5)); diffuseColor.rgb *= 0.85 + n1 * 0.26 + n3 * 0.16; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.05, 0.7), smoothstep(0.52, 0.85, n1) * 0.4);',
    sable: 'float n1 = gn(vGp.xz * 0.16); diffuseColor.rgb *= 0.9 + n1 * 0.18 + sin(vGp.x * 3.4 + vGp.z * 1.2 + n1 * 14.0) * 0.035;',
    neige: 'float n1 = gn(vGp.xz * 0.35); diffuseColor.rgb *= mix(vec3(0.92, 0.97, 1.04), vec3(1.04, 1.05, 1.06), n1);',
    roche: 'float n1 = gn(vGp.xz * 0.3), n3 = gn(vGp.xz * 5.0); diffuseColor.rgb *= 0.82 + n1 * 0.26 + n3 * 0.18;'
  };
  const groundKind = T => { const h = {}, c = C(T.ground); c.getHSL(h); return h.l > 0.8 && c.b >= c.r - 0.04 ? 'neige' : h.l > 0.72 && c.r > c.g + 0.1 && c.b > c.g ? 'sable' : h.h > 0.18 && h.h < 0.45 && h.s > 0.2 ? 'herbe' : h.h > 0.05 && h.h < 0.18 && h.l > 0.5 ? 'sable' : 'roche'; };
  /* ultra : petits creux et bosses dans la lumière du sol */
  const BUMP = {herbe: 0.5, sable: 0.3, neige: 0.22, roche: 0.6};
  const bump = kind => '#include <normal_fragment_maps>\n{ vec2 bp = vGp.xz * 5.0; float b0 = gn(bp) + gn(bp * 2.7) * 0.5, bx = gn(bp + vec2(0.35, 0.0)) + gn((bp + vec2(0.35, 0.0)) * 2.7) * 0.5, bz = gn(bp + vec2(0.0, 0.35)) + gn((bp + vec2(0.0, 0.35)) * 2.7) * 0.5; float far = smoothstep(60.0, 15.0, length(vViewPosition)); normal = normalize(normal - (viewMatrix * vec4(bx - b0, 0.0, bz - b0, 0.0)).xyz * ' + BUMP[kind].toFixed(2) + ' * far); }';
  function groundMat(m, kind) { const ul = ULTRA(), li = LITE(); m.onBeforeCompile = sh => { sh.vertexShader = 'varying vec3 vGp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGp = (modelMatrix * vec4(position, 1.0)).xyz;'); sh.fragmentShader = NOISE + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + (li ? KIND_LITE : KIND)[kind]); if (ul) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', bump(kind)); }; m.customProgramCacheKey = () => 'sol-' + kind + (ul ? '-u' : li ? '-l' : ''); m.needsUpdate = true; }

  /* pas d'herbe qui pousse à travers les chemins, les places et les socles : les brins posés dessus sont enlevés */
  function mow(im) {
    const L = [], b = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Vector3(); worldGroup.updateMatrixWorld(true);
    worldGroup.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.userData.noRelief || o.userData.isSea || !o.geometry || L.length > 260 || !/^(Box|Cylinder|Circle|Ring|Plane)/.test(o.geometry.type) || (o.material && o.material.transparent)) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox; bb.getSize(b).applyMatrix4(m4.extractRotation(o.matrixWorld)); if (Math.abs(b.y) > 0.6 || Math.max(Math.abs(b.x), Math.abs(b.z)) < 1.2) return; const e = o.matrixWorld.elements, gy = hAt(e[12], e[14]); if (Math.abs(e[13] - gy) > 0.5) return; L.push({i: new THREE.Matrix4().copy(o.matrixWorld).invert(), bb, y: e[13], round: !/^(Box|Plane)/.test(o.geometry.type), x: e[12], z: e[14], r: Math.max(Math.abs(b.x), Math.abs(b.z)) * 0.75 * o.scale.x}); });
    if (!L.length) return; let n = 0; const c = new THREE.Color();
    for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m4); const x = m4.elements[12], z = m4.elements[14]; const on = L.some(o => { if (Math.abs(x - o.x) > o.r || Math.abs(z - o.z) > o.r) return false; q.set(x, o.y, z).applyMatrix4(o.i); const f = o.bb, cx = (f.min.x + f.max.x) / 2, k = (f.max.x - f.min.x) / 2; if (o.round) return Math.hypot(q.x - cx, Math.abs(f.max.y - f.min.y) > Math.abs(f.max.z - f.min.z) ? q.y : q.z) < k + 0.1; return q.x > f.min.x - 0.1 && q.x < f.max.x + 0.1 && (f.max.y - f.min.y < 0.6 || q.y > f.min.y && q.y < f.max.y) && (f.max.z - f.min.z < 0.001 || q.z > f.min.z - 0.1 && q.z < f.max.z + 0.1); }); if (on) continue; if (n !== i) { im.setMatrixAt(n, m4); im.getColorAt(i, c); im.setColorAt(n, c); } n++; }
    im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }

  function beautify() {
    if (!W || !worldGroup) return;
    const T = THEMES[W.theme] || {};
    if (!W.interior) {
      const kind = groundKind(T), gh = C(T.ground).getHex(), sh = C(T.sand || 0).getHex();
      if (RELIEF && RELIEF.material.isMeshPhongMaterial) { RELIEF.material.flatShading = false; groundMat(RELIEF.material, kind); }
      const once = {};
      worldGroup.children.forEach(o => { if (!o.isMesh || o === RELIEF || !o.userData.noRelief || !o.geometry || o.geometry.type !== 'CylinderGeometry' || !o.material.isMeshPhongMaterial) return; const hx = o.material.color.getHex(), k = hx === gh ? kind : hx === sh ? (groundKind({ground: sh}) === 'herbe' ? 'roche' : groundKind({ground: sh})) : null; if (!k) return; if (!once[hx]) { once[hx] = o.material.clone(); groundMat(once[hx], k); } o.material = once[hx]; });
      if (!T.space && !T.water && !T.dim && !T.storm && T.fam !== 'ombre' && T.fam !== 'info' && T.fam !== 'sucre' && !T.lava) { const sn = kind === 'neige'; sun.color.lerp(C(0xffe2b0), 0.4); sun.intensity *= sn ? 0.98 : 1.16; hemi.color.lerp(C(0xcfe4ff), 0.45); hemi.intensity *= sn ? 0.88 : 0.88; sunBase = sun.color.clone(); if (typeof NIGHT !== 'undefined') NIGHT.base = null; }
    }
    let i = 0;
    worldGroup.traverse(o => {
      if (o.isInstancedMesh) { if (o.geometry.type === 'ConeGeometry' && !o.geometry.userData.shared && params(o).radialSegments === 3) { o.geometry.dispose(); o.geometry = tuft(); mow(o); o.userData.herbe = o.count; const m = o.material; m.vertexColors = true; m.needsUpdate = true; } return; }
      if (!o.isMesh || !o.geometry || o.geometry.userData.shared || !o.material) return;
      if (typeof WX !== 'undefined' && o.material === WX.cloudMat) { if (o.geometry.type === 'IcosahedronGeometry') o.geometry = cloudGeo(); return; }
      if (o.parent !== worldGroup) return;
      const q = params(o);
      if (o.geometry.type === 'BoxGeometry' && q.width === 0.18 && q.height === 0.18 && q.depth === 0.18 && !W.interior) { const c = o.material.color.getHex(); o.geometry = flower(c); o.material = mat(0xffffff, false); o.rotation.y = i++ * 1.3; o.scale.setScalar(1.25); return; }
      if (o.geometry.type === 'IcosahedronGeometry' && q.radius < 1.6 && o.material.isMeshPhongMaterial) { const h = {}; o.material.color.getHSL(h); if (h.h > 0.15 && h.h < 0.5 && h.s > 0.2) dress(o, i++, 'buisson'); }
    });
  }
  HOOK.world.push(beautify);

  /* flocons, poussières et lucioles : des points ronds et doux au lieu de carrés */
  let dot = null;
  const dotTex = () => { if (!dot) { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 1, 16, 16, 15); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); dot = new THREE.CanvasTexture(c); } return dot; };
  const PM = THREE.PointsMaterial;
  THREE.PointsMaterial = class extends PM { constructor(p) { super(p && p.transparent && !p.map && p.sizeAttenuation !== false ? Object.assign({map: dotTex()}, p) : p); } };
})();
