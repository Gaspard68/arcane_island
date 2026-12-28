/* ===== Un personnage qu'un admin fait apparaître sur l'eau (/spawn, /creerpnj) arrive debout dans une barque ===== */
(() => {
  'use strict';
  const K = window.K2, TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const PONT = -0.55, COULEURS = [0xe2574c, 0x3a9fe0, 0xffc933, 0x35b87a, 0xb48cff]; /* la hauteur du plancher, et le liseré de la coque */

  function coque(c) {
    const g = new THREE.Group(), bois = 0x8b5a30, fonce = 0x6b4220, put = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    put(B(2.2, 1, 4.2, bois), 0, -0.5, 0).receiveShadow = true;
    for (let i = -2; i <= 2; i++) put(B(0.04, 0.02, 4.1, fonce), i * 0.42, 0.01, 0);
    [-1, 1].forEach(s => {
      put(B(0.16, 0.5, 4.2, bois), s * 1.1, 0.2, 0); put(B(0.24, 0.1, 4.3, c), s * 1.1, 0.48, 0);
      const p = put(mesh(new THREE.ConeGeometry(1.13, 1.5, 4, 1).rotateY(Math.PI / 4), bois), 0, -0.26, s * 2.84); p.rotation.x = s * Math.PI / 2; p.scale.set(1.38, 1, 0.92);
      put(B(2.3, 0.1, 0.16, c), 0, 0.48, s * 2.1); put(B(2, 0.12, 0.5, 0xb07a44), 0, 0.3, s * 1.6);
      const r = put(new THREE.Group(), s * 1.2, 0.55, -0.5); const m = CYL(0.05, 0.05, 2.6, 0xd8b98a, 6); m.position.y = -0.5; r.add(m); const l = B(0.34, 0.8, 0.07, 0xd8b98a); l.position.y = -1.9; r.add(l); r.rotation.z = s * 0.95; g.userData[s < 0 ? 'rameG' : 'rameD'] = r;
    });
    put(CYL(0.05, 0.05, 1.5, fonce, 6), 0, 0.9, 2.3); put(SPH(0.17, 0xffd27a, {basic: true}), 0, 1.7, 2.3); put(glowSprite(0xffb84a, 1.8), 0, 1.7, 2.3);
    /* la caméra ne la prend pas pour un mur, et le relief de l'île ne la déplace pas */
    g.userData.noRelief = g.userData.garde230 = g.userData.barque295 = true; return g;
  }

  /* met une barque sous le personnage h. « bouge » dit s'il peut quitter sa place (fonction « Suivre le joueur ») : sa barque l'emmène, et reste au bord quand il va à terre */
  function embarquer(g, it, taille, bouge) {
    const x0 = g.position.x, z0 = g.position.z, n = strHash('barque:' + x0.toFixed(1) + ':' + z0.toFixed(1)) >>> 0, s = clamp(taille || 1, 0.7, 6), b = coque(COULEURS[n % COULEURS.length]), ph = n % 628 / 100, monde = worldGroup;
    b.scale.setScalar(s); b.rotation.order = 'YXZ'; b.rotation.y = n % 1000 / 1000 * TAU; b.position.set(x0, PONT, z0); g.position.y = PONT; g.userData.fixe217 = true; /* il ne part pas se promener dans l'eau */ monde.add(b);
    const cs = [-1.7, 0, 1.7].map(o => { const c = {x: 0, z: 0, r: 1.25 * s, top: PONT, o: o * s}; colliders.push(c); return c; }); const portee = it ? Math.max(it.r, 3.4 + 1.6 * s) : 0;
    const place = () => cs.forEach(c => { c.x = b.position.x + sin(b.rotation.y) * c.o; c.z = b.position.z + cos(b.rotation.y) * c.o; }); place();
    const anime = t => {
      if (!b.parent || !g.parent || worldGroup !== monde) { retire(); return; }
      const x = g.position.x, z = g.position.z, mer = !bouge || inSea(x, z), dx = x - b.position.x, dz = z - b.position.z, d = hyp(dx, dz), y = PONT + sin(t * 1.4 + ph) * 0.05; let rame = 0;
      if (mer && d > 0.001) { const a = Math.atan2(dx, dz) - b.rotation.y; b.rotation.y += Math.atan2(sin(a), cos(a)) * 0.08; b.position.x = x; b.position.z = z; place(); rame = 1; }
      if (it) it.r = document.body.classList.contains('bt286') ? portee + 6 : portee; /* on lui parle en nageant, ou de plus loin depuis son bateau */
      b.position.y = y; b.rotation.x = sin(t * 1.1 + ph) * 0.02; b.rotation.z = sin(t * 0.9 + ph) * 0.03; if (mer) g.position.y = y;
      if (!bouge) { const px = player.pos.x - x, pz = player.pos.z - z; if (hyp(px, pz) < 9) { const a = Math.atan2(px, pz) - g.rotation.y; g.rotation.y += Math.atan2(sin(a), cos(a)) * 0.08; } } /* il se tourne vers celui qui approche */
      const w = rame ? sin(t * 5) * 0.5 : sin(t * 0.8 + ph) * 0.05; b.userData.rameG.rotation.x = b.userData.rameD.rotation.x = w;
    };
    const retire = () => { if (b.parent) b.parent.remove(b); [[animated, [anime]], [colliders, cs]].forEach(([l, q]) => q.forEach(o => { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); })); };
    animated.push(anime); return {b, cs, retire};
  }

  /* /spawn : les barques sont créées en même temps que les personnages, donc /despawn les enlève aussi */
  const spawn0 = applySpawn0; applySpawn0 = function (ev) {
    const n = worldGroup.children.length, ni = interactables.length, ok = spawn0.apply(this, arguments);
    if (ok && /^pnj/.test(ev.what)) worldGroup.children.slice(n).filter(g => g.userData.npcName && inSea(g.position.x, g.position.z)).forEach(g => {
      const p = g.position; g.rotation.set(0, Math.atan2(player.pos.x - p.x, player.pos.z - p.z), 0);
      embarquer(g, interactables.slice(ni).find(i => i.pos && hyp(i.pos.x - p.x, i.pos.z - p.z) < 0.01), 1, false);
    });
    return ok;
  };
  /* /creerpnj : il reste là jusqu'à ce qu'un admin l'enlève */
  const pnj0 = AX.make.pnj; AX.make.pnj = t => {
    const n = worldGroup.children.length, ni = interactables.length, o = pnj0(t), g = worldGroup.children.slice(n).find(q => q.userData.npcName); if (!g || !inSea(t.x, t.z)) return o;
    const q = embarquer(g, interactables[ni], t.data.size, true); return {remove() { q.retire(); o.remove(); }};
  };
  K.tests.barque295 = () => ({barques: () => worldGroup.children.filter(o => o.userData.barque295), PONT});
})();
