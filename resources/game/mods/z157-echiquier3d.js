/* ===== Échiquier : les pièces sculptées (z150). Chaque camp a sa tenue : ivoire, or et bleu, ou obsidienne, cuivre et rouge ===== */
(() => {
  'use strict';
  const {R, Kit, two, rot, up, shade, PI} = window.K3D, H2 = PI / 2;
  const CAMP = {
    w: {slime: 0x7fd4f7, stone: 0xd9d2c2, stone2: 0xaaa394, trim: 0xf2b632, cloth: 0x2f6fd0, glow: 0x6fd8ff, coat: 0xf8f5ee, mane: 0xf0d28a, wing: 0xffffff, spectre: 0x7fdcf5, harpie: 0x9cc4f5, iris: 0x2f6fd0},
    b: {slime: 0x8a44d8, stone: 0x5a5266, stone2: 0x37323f, trim: 0xd9823a, cloth: 0xb02030, glow: 0xff5a3a, coat: 0x4a4358, mane: 0xc42c3c, wing: 0x6a607c, spectre: 0xe0508a, harpie: 0x9a2f58, iris: 0xe04a30}
  };
  const crown = (k, b, y, z, r, m, gem, n) => { k.cy(b, m, r * 1.06, r * 0.96, 0.1, [0, y, z], null, true); k.o(b, m, r * 0.97, 0.02, [0, y - 0.05, z], [H2, 0, 0]); for (let i = 0; i < n; i++) { const a = i / n * PI * 2; k.n(b, m, 0.05, 0.18, [Math.sin(a) * r * 1.04, y + 0.12, z + Math.cos(a) * r * 1.04], null, 4); k.s(b, gem, [0.026, 0.026, 0.026], [Math.sin(a) * r * 1.05, y + 0.22, z + Math.cos(a) * r * 1.05], {q: 0.5}); } };
  const cross = (k, b, m, y, z, s) => { k.s(b, m, [0.035 * s, 0.15 * s, 0.03 * s], [0, y, z], {e: 0.35}); k.s(b, m, [0.11 * s, 0.035 * s, 0.03 * s], [0, y + 0.03 * s, z], {e: 0.35}); };
  /* créneaux d'une tour */
  const creneaux = (k, b, m, x, y, z, r, n, h) => { for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * PI * 2; k.s(b, m, [r * 0.3, h, r * 0.17], [x + Math.sin(a) * r, y, z + Math.cos(a) * r], {e: 0.25, r: [0, a, 0], q: 0.7}); } };
  /* un monstre déjà sculpté (z153 à z155), avec des objets en plus et ses ailes repliées quand il attend */
  const habille = (nom, plus, pose) => (k, C) => { const fin = k.end; k.end = function (anim, seat) { const q = plus(k, C) || {}; return fin.call(k, (t, mv, f) => { anim(t, mv, f); if (q.anim) q.anim(t, mv); if (pose && !mv) pose(k, t); }, seat); }; return R[nom](k, k.def); };

  const M = {
    /* pion : slime soldat, avec son casque à plumet et son petit bouclier */
    P: {size: 0.9, c: 'slime', f: habille('slime', (k, C) => {
      const b = k.bones[1], mt = k.m('metal', C.stone), tr = k.m('metal', C.trim), cl = k.m('feather', C.cloth);
      k.l(b, mt, [[0.61, 0.75], [0.6, 0.84], [0.52, 1.02], [0.36, 1.18], [0.16, 1.28], [0.01, 1.3]]); k.o(b, tr, 0.6, 0.045, [0, 0.77, 0], [H2, 0, 0]); k.t(b, tr, [[0, 0.8, 0.6], [0, 1.08, 0.48], [0, 1.31, 0.05], [0, 1.1, -0.47]], 0.035, 0.035);
      for (let i = 0; i < 5; i++) k.s(b, cl, [0.06, 0.17 - i * 0.012, 0.11], [0, 1.44 - i * i * 0.022, 0.12 - i * 0.13], {r: [-0.25 - i * 0.28, 0, 0], q: 0.7});
      const s = k.b(b, 0.62, 0.3, 0.42, 0, 0.6, 0); k.s(s, k.m('cloth', C.cloth), [0.21, 0.25, 0.05], [0, 0, 0], {e: 0.8, tb: 0.6}); k.o(s, tr, 0.2, 0.03, [0, 0.01, 0.02]); k.s(s, tr, [0.06, 0.06, 0.05], [0, 0.01, 0.05]);
    })},

    /* tour : golem bâti comme un donjon, créneaux sur la tête et les épaules */
    T: {size: 1.45, f: (k, C) => {
      const st = k.m('rock', C.stone), s2 = k.m('rock', C.stone2), tr = k.m('metal', C.trim), gl = k.g(C.glow), cl = k.m('cloth', C.cloth), nuit = k.g(0x15131c);
      const hips = k.b(null, 0, 0.72, 0), sp = k.b(hips, 0, 0.12, 0), hd = k.b(sp, 0, 0.88, 0.04);
      k.s(hips, s2, [0.36, 0.17, 0.27], [0, 0, 0], {e: 0.4}); k.s(sp, st, [0.5, 0.42, 0.34], [0, 0.44, 0], {e: 0.42, t: 1.14, tb: 0.78}); [[-0.24, 0.62], [0.24, 0.62], [0, 0.26]].forEach((q, i) => k.s(sp, s2, [i === 2 ? 0.2 : 0.2, 0.12, 0.06], [q[0], q[1], i === 2 ? 0.27 : 0.33], {e: 0.35}));
      k.d(sp, gl, [0.1, 0.13, 0.07], [0, 0.46, 0.37]); k.o(sp, tr, 0.145, 0.03, [0, 0.46, 0.35]); [[[-0.14, 0.42, 0.35], [-0.26, 0.4, 0.33], [-0.34, 0.3, 0.28]], [[0.14, 0.42, 0.35], [0.24, 0.44, 0.34], [0.36, 0.36, 0.28]]].forEach(p => k.t(sp, gl, p, 0.016, 0.008));
      k.s(hips, cl, [0.17, 0.27, 0.03], [0, -0.17, 0.29], {e: 0.35, tb: 0.8}); k.s(hips, tr, [0.19, 0.035, 0.045], [0, 0.07, 0.29], {e: 0.4}); cross(k, hips, tr, -0.18, 0.325, 0.7);
      /* la tête : le haut d'une tour */
      k.cy(hd, st, 0.29, 0.33, 0.42, [0, 0.2, 0]); k.cy(hd, s2, 0.37, 0.3, 0.12, [0, 0.45, 0]); creneaux(k, hd, st, 0, 0.58, 0, 0.31, 7, 0.09); k.o(hd, tr, 0.335, 0.025, [0, 0.03, 0], [H2, 0, 0]);
      k.s(hd, nuit, [0.2, 0.085, 0.06], [0, 0.23, 0.27], {e: 0.6}); two(s => k.s(hd, gl, [0.055, 0.045, 0.03], [s * 0.09, 0.235, 0.325], {r: [0, 0, s * 0.25]})); k.s(hd, s2, [0.23, 0.045, 0.08], [0, 0.34, 0.27], {e: 0.4}); k.s(hd, s2, [0.12, 0.05, 0.05], [0, 0.09, 0.31], {e: 0.4});
      const mat = k.b(hd, 0, 0.5, -0.05); k.cy(mat, tr, 0.018, 0.018, 0.55, [0, 0.27, 0]); const dr = k.b(mat, 0, 0.44, 0); k.x(dr, cl, [[0, 0.1], [0.36, 0], [0, -0.1]], 0.015, null, null, {bv: 0.004});
      const arms = two(s => { const u = k.b(sp, s * 0.62, 0.68, 0, 0, 0, s * 0.12), l = k.b(u, 0, -0.42, 0, -0.25, 0, 0); k.cy(u, s2, 0.23, 0.19, 0.24, [0, 0.05, 0]); creneaux(k, u, st, 0, 0.21, 0, 0.18, 5, 0.06); k.o(u, tr, 0.2, 0.022, [0, -0.05, 0], [H2, 0, 0]); k.s(u, st, [0.15, 0.2, 0.15], [0, -0.22, 0], {e: 0.55}); k.s(l, st, [0.19, 0.22, 0.19], [0, -0.14, 0], {e: 0.42, t: 0.8}); k.o(l, tr, 0.18, 0.025, [0, -0.25, 0], [H2, 0, 0]); k.s(l, s2, [0.2, 0.16, 0.2], [0, -0.42, 0.02], {e: 0.45}); [-1, 0, 1].forEach(i => k.s(l, st, [0.055, 0.07, 0.05], [i * 0.11, -0.44, 0.2], {e: 0.5, q: 0.7})); return {u, l}; });
      const legs = two(s => { const l = k.b(hips, s * 0.21, -0.08, 0); k.s(l, st, [0.16, 0.26, 0.17], [0, -0.22, 0], {e: 0.42, tb: 1.1}); k.s(l, s2, [0.2, 0.1, 0.26], [0, -0.54, 0.05], {e: 0.38}); k.o(l, tr, 0.17, 0.022, [0, -0.4, 0], [H2, 0, 0]); return l; });
      return k.end((t, mv) => { const s = mv ? Math.sin(t * 7) : 0, i = Math.sin(t * 1.6); legs.forEach((l, j) => rot(l, (j ? -s : s) * 0.45)); arms.forEach((a, j) => { rot(a.u, (j ? s : -s) * 0.7 - (mv ? 0.3 : 0), 0, (j ? 1 : -1) * i * 0.03); rot(a.l, mv ? -0.5 : i * 0.04); }); up(hips, mv ? Math.abs(s) * 0.05 : i * 0.012); rot(sp, mv ? 0.1 : 0, s * 0.12); rot(hd, 0, mv ? 0 : Math.sin(t * 0.6) * 0.25); rot(dr, 0, -0.5 + Math.sin(t * 3) * 0.35); });
    }},

    /* cavalier : pégase en armure, ailes repliées au repos */
    C: {size: 1.2, f: (k, C) => {
      const co = k.m('fur', C.coat), c2 = k.m('fur', shade(C.coat, -0.1)), mn = k.m('fur', C.mane), tr = k.m('metal', C.trim), mt = k.m('metal', C.stone), cl = k.m('cloth', C.cloth), hf = k.m('chitin', 0x2c2830), w1 = k.m('feather', C.wing), w2 = k.m('feather', shade(C.wing, -0.14));
      const bd = k.b(null, 0, 1.14, 0), nk = k.b(bd, 0, 0.16, 0.46, 0.1), hd = k.b(nk, 0, 0.7, 0.3, 0.12);
      k.s(bd, co, [0.29, 0.31, 0.6]); k.s(bd, co, [0.3, 0.36, 0.32], [0, 0.02, 0.36]); k.s(bd, co, [0.32, 0.34, 0.33], [0, 0.03, -0.38]);
      k.t(nk, co, [[0, -0.22, -0.14], [0, 0.12, 0.06], [0, 0.42, 0.19], [0, 0.7, 0.26]], 0.29, 0.155);
      k.s(hd, co, [0.15, 0.17, 0.19], [0, 0.03, 0.02]); k.t(hd, co, [[0, 0.02, 0.06], [0, -0.08, 0.26], [0, -0.17, 0.42]], 0.14, 0.1); k.s(hd, c2, [0.1, 0.09, 0.1], [0, -0.18, 0.45]); two(s => { k.s(hd, hf, [0.018, 0.025, 0.015], [s * 0.055, -0.15, 0.54], {q: 0.6}); k.n(hd, co, 0.055, 0.19, [s * 0.09, 0.24, -0.04], [-0.15, 0, -s * 0.2]); }); k.t(hd, hf, [[-0.06, -0.225, 0.5], [0, -0.235, 0.545], [0.06, -0.225, 0.5]], 0.008);
      k.eyes(hd, 0.115, 0.05, 0.13, 0.055, {iris: C.iris, lid: c2, yaw: 0.95, tall: 1.15});
      for (let i = 0; i < 9; i++) { const u = i / 8; k.s(nk, mn, [0.055, 0.17, 0.11], [Math.sin(i * 2) * 0.03, 0.02 + u * 0.72, -0.24 + u * 0.3], {r: [-0.85 + u * 0.3, 0, Math.sin(i * 1.7) * 0.2], q: 0.7}); } k.s(hd, mn, [0.06, 0.13, 0.06], [0, 0.17, 0.12], {r: [0.9, 0, 0.1], q: 0.7});
      /* armure : chanfrein, collier, caparaçon */
      k.s(hd, mt, [0.09, 0.05, 0.2], [0, 0.06, 0.23], {e: 0.6, r: [0.45, 0, 0]}); k.s(hd, tr, [0.035, 0.035, 0.03], [0, 0.13, 0.2]); k.o(hd, tr, 0.135, 0.015, [0, -0.08, 0.26], [-0.4, 0, 0]); for (let i = 0; i < 3; i++) k.s(hd, k.m('feather', C.cloth), [0.035, 0.15, 0.06], [0, 0.35 - i * 0.03, 0.03 - i * 0.08], {r: [-0.2 - i * 0.35, 0, 0], q: 0.6});
      k.s(bd, mt, [0.31, 0.24, 0.2], [0, 0.03, 0.5], {e: 0.8}); k.o(bd, tr, 0.27, 0.025, [0, 0.05, 0.56]); cross(k, bd, tr, 0.02, 0.71, 0.9);
      k.s(bd, cl, [0.35, 0.34, 0.24], [0, 0.03, -0.34], {e: 0.75}); two(s => { k.s(bd, cl, [0.03, 0.27, 0.25], [s * 0.32, -0.2, -0.34], {e: 0.4}); k.s(bd, tr, [0.035, 0.025, 0.26], [s * 0.325, -0.45, -0.34], {e: 0.4}); }); k.s(bd, k.m('cloth', shade(C.cloth, -0.12)), [0.2, 0.07, 0.2], [0, 0.33, 0], {e: 0.6});
      const jambe = (s, z, av) => { const u = k.b(bd, s * 0.18, -0.12, z), l = k.b(u, 0, -0.48, av ? 0.02 : -0.06); k.t(u, co, [[0, 0.08, 0], [0, -0.2, av ? 0.02 : 0.03], [0, -0.48, av ? 0.02 : -0.06]], av ? 0.14 : 0.17, 0.075); k.t(l, co, [[0, 0, 0], [0, -0.22, 0], [0, -0.42, 0.02]], 0.075, 0.06); k.s(l, mn, [0.09, 0.07, 0.1], [0, -0.4, 0.02], {q: 0.7}); k.cy(l, hf, 0.075, 0.1, 0.12, [0, -0.48, 0.04]); if (av) k.o(l, tr, 0.075, 0.018, [0, -0.05, 0], [H2, 0, 0]); return {u, l}; };
      const J = [jambe(-1, 0.42, 1), jambe(1, 0.42, 1), jambe(-1, -0.42, 0), jambe(1, -0.42, 0)], q1 = k.b(bd, 0, 0.16, -0.66), q2 = k.b(q1, 0, -0.32, -0.2); k.t(q1, mn, [[0, 0, 0.04], [0, 0.03, -0.12], [0, -0.32, -0.2]], 0.07, 0.12); k.t(q2, mn, [[0, 0.04, 0], [0, -0.25, -0.03], [0, -0.55, 0.06]], 0.12, 0.02);
      const W = two(s => k.feather(bd, s, 0.25, 0.24, 0.16, 1.25, w1, w2, {n: 8, c: 0.5}));
      return k.end((t, mv) => { const i = Math.sin(t * 1.7), g = t * 10; J.forEach((j, n) => { const p = mv ? Math.sin(g + (n === 1 || n === 2 ? PI : 0) + (n > 1 ? 0.6 : 0)) : 0; rot(j.u, p * 0.65); rot(j.l, mv ? Math.max(0, -Math.cos(g + (n === 1 || n === 2 ? PI : 0))) * 0.9 : 0); }); if (!mv) { const f = Math.max(0, Math.sin(t * 0.7)) ** 8; rot(J[0].u, -0.7 * f); rot(J[0].l, 1.1 * f); }
        up(bd, mv ? Math.abs(Math.sin(g)) * 0.08 : i * 0.01); rot(bd, mv ? -0.06 : 0); rot(nk, mv ? 0.15 + Math.sin(g) * 0.08 : i * 0.04); rot(hd, i * 0.04, mv ? 0 : Math.sin(t * 0.5) * 0.2); rot(q1, i * 0.08, 0, Math.sin(t * 2.2) * 0.15); rot(q2, Math.sin(t * 2.2 - 1) * 0.1);
        W.forEach((q, n) => { const s = n ? 1 : -1, a = Math.sin(t * 12) * 0.6; if (mv) { rot(q[0], 0, 0, s * (a + 0.3)); rot(q[1], 0, 0, s * a * 0.6); } else { rot(q[0], 0, s * 1.05, s * (0.5 + i * 0.04)); rot(q[1], 0, s * 0.35, s * -0.25); } }); });
    }},

    /* fou : spectre évêque, mitre et crosse */
    F: {size: 1.2, c: 'spectre', f: habille('spectre', (k, C) => {
      const b = k.bones[1], cl = k.m('cloth', C.cloth), iv = k.m('cloth', C.stone), tr = k.m('metal', C.trim), gl = k.lueur; k.lueur = false; const gm = k.g(C.glow); k.lueur = gl;
      [0.09, -0.09].forEach((z, i) => k.x(b, i ? cl : iv, [[-0.24, 0], [0.24, 0], [0.27, 0.24], [0, 0.66, 0.2, 0.52], [-0.27, 0.24, -0.2, 0.52]], 0.06, [0, 0.27, z - 0.03], [z * -1.2, 0, 0], {bv: 0.025})); k.o(b, tr, 0.255, 0.04, [0, 0.3, 0], [H2, 0, 0]); cross(k, b, tr, 0.58, 0.14, 1); k.s(b, gm, [0.04, 0.04, 0.03], [0, 0.31, 0.27]);
      k.l(b, cl, [[0.2, -0.24], [0.33, -0.34], [0.5, -0.62], [0.47, -0.62], [0.3, -0.36], [0.18, -0.27]]); k.o(b, tr, 0.49, 0.025, [0, -0.62, 0], [H2, 0, 0]);
      const m = k.b(b, 0.62, -0.1, 0.22, 0.05, 0, -0.06); k.t(m, tr, [[0, -0.95, 0], [0, 0, 0], [0, 0.55, 0]], 0.032, 0.034); k.t(m, tr, [[0, 0.52, 0], [0.02, 0.75, 0], [-0.13, 0.88, 0], [-0.26, 0.76, 0], [-0.2, 0.62, 0], [-0.1, 0.68, 0]], 0.034, 0.02); k.d(m, gm, [0.055, 0.075, 0.055], [-0.13, 0.74, 0]); return {anim: t => rot(m, 0, 0, Math.sin(t * 1.5) * 0.05)};
    })},

    /* dame : harpie couronnée, ailes en manteau */
    D: {size: 1.1, c: 'harpie', f: habille('harpie', (k, C) => {
      const b = k.bones[1], h = k.bones[2], tr = k.m('metal', C.trim), gm = k.g(C.glow); crown(k, h, 0.42, -0.02, 0.2, tr, gm, 8); k.s(h, gm, [0.03, 0.04, 0.02], [0, 0.4, 0.2]);
      k.o(b, tr, 0.13, 0.025, [0, 0.5, 0.02], [H2 - 0.25, 0, 0]); k.d(b, gm, [0.045, 0.065, 0.03], [0, 0.42, 0.2]); k.o(b, tr, 0.215, 0.028, [0, 0.12, 0], [H2, 0, 0]); two(s => k.s(h, gm, [0.022, 0.035, 0.022], [s * 0.2, 0.08, 0.06]));
      const cl = k.m('cloth', C.cloth); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; k.s(b, cl, [0.1, 0.26, 0.025], [Math.sin(a) * 0.24, -0.16, Math.cos(a) * 0.21], {r: [-0.32 * Math.cos(a), a, 0.32 * Math.sin(a)], tb: 1.35, e: 0.6, q: 0.7}); }
    }, (k, t) => { const L = k.ailes || (k.ailes = k.bones.filter(q => q.parent === k.bones[1] && Math.abs(q.userData.p[1] - 0.42) < 0.001)); L.forEach(q => { const s = Math.sign(q.userData.p[0]), i = Math.sin(t * 1.8); rot(q, 0, s * 0.95, s * (0.55 + i * 0.05)); rot(q.children[0], 0, s * 0.4, s * -0.3); }); })},

    /* roi : pharaon, sceptre, cape et croix d'or */
    R: {size: 1.35, peau: true, f: habille('pharaon', (k, C) => {
      const sp = k.bones[2], h = k.bones[3], tr = k.m('metal', C.trim), gm = k.g(C.glow), iv = k.m('fur', 0xf6f0e2); crown(k, h, 0.7, -0.05, 0.24, tr, gm, 6); cross(k, h, tr, 1.0, -0.05, 1.1); k.cy(h, tr, 0.05, 0.12, 0.12, [0, 0.8, -0.05]);
      const c1 = k.b(sp, 0, 0.72, -0.24, 0.08), c2 = k.b(c1, 0, -0.62, 0), cl = k.m('cloth', C.cloth); k.s(c1, cl, [0.47, 0.36, 0.04], [0, -0.3, 0], {e: 0.4, t: 0.85, f: (x, y, z) => [x, y, z - Math.cos(x * 3) * 0.07]}); k.s(c2, cl, [0.55, 0.38, 0.04], [0, -0.3, 0], {e: 0.4, t: 0.86, f: (x, y, z) => [x, y, z - Math.cos(x * 2.6) * 0.07]}); for (let i = 0; i < 7; i++) k.s(c2, iv, [0.095, 0.07, 0.07], [(i - 3) * 0.165, -0.66, -0.06 * Math.cos((i - 3) * 0.4)], {q: 0.7}); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.42; k.s(sp, iv, [0.1, 0.075, 0.08], [Math.sin(a) * 0.36, 0.79, -Math.cos(a) * 0.25], {q: 0.7}); }
      return {anim: (t, mv) => { rot(c1, (mv ? 0.35 : 0.05) + Math.sin(t * 1.7) * 0.03); rot(c2, (mv ? 0.2 : 0.02) + Math.sin(t * 1.7 - 0.9) * 0.05); }};
    })}
  };
  const ROI_NOIR = {[0x2a5fc0]: 0xb02030, [0xf4ecd8]: 0x3a3242, [0xf2b632]: 0xd9823a, [0x9a6a42]: 0x7a4a34};
  /* une pièce : T = P, T, C, F, D ou R ; blanc = le camp ivoire */
  window.ECHECS3D = (T, blanc) => {
    const S0 = M[T], q = blanc ? 'w' : 'b', C = CAMP[q]; if (!S0) return null;
    const k = new Kit('ech' + T + q, {color: C[S0.c] || C.stone, accent: C.iris, size: S0.size});
    if (S0.peau && !blanc) k.teinte = c => ROI_NOIR[c] || c;
    return S0.f(k, C);
  };
})();
