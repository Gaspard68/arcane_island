/* Brouillon 017 : Cascades secrètes — une cascade tombe d'une falaise ; derrière l'eau, une petite grotte cache un trésor */
(() => {
  'use strict';

  /* ---------- outils ---------- */
  const today = () => Math.floor(srvNow() / 864e5);
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const add = (m, x, y, z, parent) => { m.position.set(x, y, z); (parent || worldGroup).add(m); return m; };
  const lvl = () => Math.max(1, Math.min(400, (S && S.level) || 1));
  const giveGold = n => { S.gold = (S.gold || 0) + n; refreshHud(true); };
  const edge = (x, z) => { try { return edgeAt(x, z); } catch (e) { void e; } return R; };
  const isle = id => { const w = WORLDS[id]; if (!w) return false; const T = THEMES[w.theme] || {}; return Array.isArray(w.enemies) && w.enemies.length > 0 && !!w.lvl && !w.boss && !w.arena && !w.tower && !w.interior && !w.builder && !w.market && !w.race && !w.hub && !T.lava && !T.space; };
  const clearAt = (x, z, rad) => !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + rad)
    && !interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < rad + 2)
    && !portals.some(p => p.pos && Math.hypot(p.pos.x - x, p.pos.z - z) < rad + 3);
  function spotOn(seed, rMin, rMax, rad) {
    const h = strHash(seed + ':' + worldId), span = Math.max(1, Math.round(rMax - rMin));
    /* 2.229 : on cherche d'abord un endroit plat (sinon la cascade flottait au-dessus du sol ou passait au-dessus du joueur) */
    for (const flat of [0.4, 0.9, 99]) for (let k = 0; k < 90; k++) {
      const a = (h % 628) / 100 + k * 0.83, d = rMin + ((h >>> 3) + k * 7) % span, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.hypot(x, z) > edge(x, z) - rad - 3) continue;
      if (z > R - 16 && Math.abs(x) < 10) continue;
      if (!clearAt(x, z, rad)) continue;
      const gs = groundSpan(x, z, rad); if (gs.d > flat) continue;
      return {x, z, y0: gs.lo};
    }
    return null;
  }

  SAVE_MAPS.push('b017');
  const X = () => { if (!S.b017 || typeof S.b017 !== 'object') S.b017 = {d: {}, n: 0, seen: {}}; if (!S.b017.d) S.b017.d = {}; if (!S.b017.seen) S.b017.seen = {}; return S.b017; };
  const got = id => X().d[id] === today();

  /* un gros rocher : une boule bosselée, plus claire en haut, avec de la mousse sur le dessus */
  function rochers(L, liste, r) {
    const P = [], N = [], C = [], I = [], c = new THREE.Color(), base = new THREE.Color(L.rock), herbe = new THREE.Color(L.grass), v = V3(0, 0, 0), n = V3(0, 0, 0);
    for (const [x, y, z, sx, sy, sz] of liste) {
      const g = new THREE.SphereGeometry(1, 14, 10), p = g.attributes.position, a = r() * 9, b = r() * 9, ton = 0.82 + r() * 0.3, o = P.length / 3;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i); const k = 1 + 0.13 * Math.sin(v.x * 3.3 + a) * Math.cos(v.z * 3.1 + b) + 0.09 * Math.sin(v.y * 5.2 + a + v.x * 2) + 0.04 * Math.sin(v.z * 9 + b + v.y * 6);
        p.setXYZ(i, Math.sign(v.x) * Math.pow(Math.abs(v.x), 0.8) * k * sx, Math.sign(v.y) * Math.pow(Math.abs(v.y), 0.8) * k * sy, Math.sign(v.z) * Math.pow(Math.abs(v.z), 0.8) * k * sz);
      }
      g.computeVertexNormals(); const q = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        n.fromBufferAttribute(q, i); const h = (p.getY(i) / sy + 1) / 2, py = p.getY(i) + y;
        c.copy(base).multiplyScalar(ton * (0.62 + 0.5 * h) * (0.94 + 0.1 * Math.sin(py * 4 + a))); if (n.y > 0.55 && py > 1.2) c.lerp(herbe, Math.min(1, (n.y - 0.55) * 3.2));
        P.push(p.getX(i) + x, py, p.getZ(i) + z); N.push(n.x, n.y, n.z); C.push(c.r, c.g, c.b);
      }
      for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + o); g.dispose();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
  }
  /* image d'eau qui se répète : des filets clairs, épais et fins */
  let eauTex = null;
  const eau = () => { if (eauTex) return eauTex; const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'), r = rng(417); x.fillStyle = '#000'; x.fillRect(0, 0, 128, 256); /* blanc sur noir : sert de transparence, sans bord gris */ for (let i = 0; i < 90; i++) { const u = r() * 128, y = r() * 256, h = 50 + r() * 130, w = 1 + r() * 5; for (const d of [0, -256]) { const q = x.createLinearGradient(0, y + d, 0, y + d + h); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, `rgba(255,255,255,${0.25 + r() * 0.5})`); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(u, y + d, w, h); } } eauTex = new THREE.CanvasTexture(c); eauTex.wrapS = eauTex.wrapT = THREE.RepeatWrapping; return eauTex; };
  /* nappe d'eau courbe : elle passe par-dessus le bord, puis tombe en s'élargissant */
  function nappe(w0, w1, H, z, av) {
    const n = 16, P = [], U = [], I = [], cols = 6;
    for (let j = 0; j <= n; j++) { const u = j / n, y = u < 0.2 ? H - (u / 0.2) ** 2 * 0.5 : (H - 0.5) * (1 - (u - 0.2) / 0.8), zz = z + (u < 0.2 ? -1.6 * (1 - u / 0.2) : av * Math.sin((u - 0.2) / 0.8 * Math.PI / 2)), w = w0 + (w1 - w0) * u; for (let i = 0; i <= cols; i++) { const k = i / cols * 2 - 1; P.push(k * w / 2, y, zz - k * k * 0.35); U.push(i / cols, 1 - u); } }
    for (let j = 0; j < n; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + cols + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  function chute(g, L, H, r) {
    const mur = [], toitL = [], j = k => (r() - 0.5) * k;
    for (const s of [-1, 1]) { for (let z = -2.6; z <= 2.4; z += 1.7) for (let y = 0.9; y < H - 0.6; y += 2.1) mur.push([s * (3.6 + j(0.3)), y + j(0.3), z + j(0.3), 1.45 + r() * 0.3, 1.5, 1.35]); mur.push([s * 5.3, 0.6, 2.2 + j(1), 1.1, 0.9, 1], [s * 4.6, 0.5, 4.2 + j(1), 0.9, 0.7, 0.8], [s * 5, 1.4, -2, 1.4, 1.8, 1.6], [s * 3.9, 0.3, 6 + j(1), 0.7, 0.5, 0.7]); }
    for (let x = -3; x <= 3; x += 1.9) for (let y = 0.9; y < H; y += 2.1) mur.push([x + j(0.3), y, -3.7 + j(0.3), 1.35, 1.5, 1.05]);
    for (let x = -2.4; x <= 2.4; x += 1.6) for (let z = -2.4; z <= 1.6; z += 1.8) toitL.push([x + j(0.3), H - 1.4 + j(0.4), z, 1.35, 1.35 + r() * 0.35, 1.3]);
    toitL.push([-2.9, H - 0.6, 1.9, 1.2, 1.3, 1.2], [2.9, H - 0.6, 1.9, 1.2, 1.3, 1.2], [0, H - 1.7, 1.6, 2.2, 1, 1]);
    const mM = new THREE.MeshLambertMaterial({vertexColors: true}), toit = new THREE.MeshLambertMaterial({vertexColors: true, transparent: true, opacity: 1});
    const m1 = add(new THREE.Mesh(rochers(L, mur, r), mM), 0, 0, 0, g), m2 = add(new THREE.Mesh(rochers(L, toitL, r), toit), 0, 0, 0, g); m1.castShadow = m2.castShadow = true; m1.receiveShadow = m2.receiveShadow = true;
    /* l'eau : un fond coloré et deux couches de filets qui ne tombent pas à la même vitesse */
    const c0 = new THREE.Color(L.water[0]), c1 = new THREE.Color(L.water[1]), F = {transparent: true, side: THREE.DoubleSide, depthWrite: false};
    add(new THREE.Mesh(nappe(2.6, 3.5, H + 0.25, 3, 0.7), new THREE.MeshLambertMaterial(Object.assign({color: c0, emissive: c1, emissiveIntensity: 0.25, opacity: 0.72}, F))), 0, 0, 0, g);
    const T = [[1.4, 0.75, 1], [2.3, 1.15, 0.8]].map(([rep, v, o], i) => { const t = eau().clone(); t.needsUpdate = true; t.repeat.set(rep, 0.9 + i * 0.4); add(new THREE.Mesh(nappe(2.5, 3.4, H + 0.27, 3.05 + i * 0.07, 0.72), new THREE.MeshBasicMaterial(Object.assign({alphaMap: t, opacity: o, color: c0.clone().lerp(new THREE.Color(0xffffff), 0.75)}, F))), 0, 0, 0, g); return {t, v}; });
    /* le bassin : bord irrégulier, anneaux d'écume qui s'élargissent */
    const bs = new THREE.CircleGeometry(3.5, 32), bp = bs.attributes.position; for (let i = 1; i < bp.count; i++) { const a = Math.atan2(bp.getY(i), bp.getX(i)), k = 1 + 0.09 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5); bp.setXY(i, bp.getX(i) * k * 1.1, bp.getY(i) * k); } bs.rotateX(-Math.PI / 2);
    const bord = add(new THREE.Mesh(bs, new THREE.MeshBasicMaterial({color: c1.clone().lerp(new THREE.Color(0xffffff), 0.6), transparent: true, opacity: 0.55})), 0, 0.045, 5.1, g); bord.scale.setScalar(1.07);
    wxEau(add(new THREE.Mesh(bs, new THREE.MeshLambertMaterial({color: L.water[1], emissive: L.water[1], emissiveIntensity: 0.18})), 0, 0.06, 5.1, g));
    const ec = [0, 1, 2].map(() => add(new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false})), 0, 0.08, 4.1, g));
    const bul = []; for (let i = 0; i < 9; i++) { const s = 0.28 + r() * 0.3, x = -1.6 + i * 0.4, m = add(new THREE.Mesh(new THREE.SphereGeometry(s, 9, 7), new THREE.MeshLambertMaterial({color: 0xffffff, emissive: 0x9fb8c8, emissiveIntensity: 0.4, transparent: true, opacity: 0.85})), x, 0.1, 3.75 + r() * 0.5, g); bul.push({m, p: r() * 6}); }
    const br = []; for (let i = 0; i < (IS_TOUCH ? 3 : 6); i++) { const m = add(glowSprite(0xffffff, 3), 0, 0.8, 4, g); m.material.blending = THREE.NormalBlending; m.material.depthWrite = false; br.push({m, p: i / (IS_TOUCH ? 3 : 6), x: j(3)}); }
    return {toit, tick: t => {
      T.forEach(q => { q.t.offset.y = (t * q.v) % 1; }); bul.forEach(b => { b.m.position.y = 0.08 + Math.abs(Math.sin(t * 5 + b.p)) * 0.28; b.m.scale.setScalar(0.8 + Math.sin(t * 7 + b.p) * 0.25); });
      ec.forEach((m, i) => { const u = (t * 0.45 + i / 3) % 1; m.scale.set(1 + u * 2.3, 1, 0.6 + u * 1.7); m.material.opacity = 0.6 * (1 - u); });
      br.forEach(b => { const u = (t * 0.22 + b.p) % 1; b.m.position.set(b.x * (0.6 + u), 0.4 + u * 2.4, 3.9 + u * 1.3); b.m.scale.setScalar(1.6 + u * 3.4); b.m.material.opacity = 0.32 * Math.sin(u * Math.PI); });
    }};
  }

  const CS = {c: null};
  HOOK.travel.push(() => { CS.c = null; });

  HOOK.world.push(id => {
    if (!W || !isle(id)) return;
    const L = structLook(id); if (!L.cascade) return; /* 2.229 : seulement là où une cascade a du sens ; l'eau et la roche prennent les couleurs du monde (chocolat, mana…) */
    const p = spotOn('b017', 14, R - 8, 6.5); if (!p) return;
    const y0 = p.y0 != null ? p.y0 : hAt(p.x, p.z), g = new THREE.Group(); g.position.set(p.x, y0, p.z);
    /* la grotte regarde vers le centre de l'île (+z local = vers le centre) */
    g.rotation.y = Math.atan2(-p.x, -p.z); worldGroup.add(g);
    /* liste 9 : de vrais rochers arrondis, de l'eau qui coule, de l'écume et de la brume (même place et mêmes chocs qu'avant) */
    const H = 8, C = chute(g, L, H, rng(strHash('cascade:' + id) % 2147483000 + 3)), roofM = C.toit;
    /* le trésor au fond de la grotte */
    const ch = new THREE.Group(); ch.position.set(0, 0, -1.6); g.add(ch);
    add(B(1.4, 0.9, 1, 0x8b5a2b), 0, 0.45, 0, ch);
    const lid = new THREE.Group(); lid.position.set(0, 0.9, -0.5); ch.add(lid); add(B(1.44, 0.3, 1.04, 0xffc933), 0, 0.15, 0.5, lid);
    if (got(id)) lid.rotation.x = -1.1;
    const cr1 = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), new THREE.MeshBasicMaterial({color: 0x7fe0ff})), -1.1, 0.5, -2, g);
    const cr2 = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshBasicMaterial({color: 0xd8a8ff})), 1.1, 0.4, -2.1, g);
    const lit = add(new THREE.PointLight(0x9fe8ff, 0.8, 7), 0, 2, -1.2, g);
    /* passer du repère de la grotte au monde */
    g.updateMatrixWorld(true);
    const W2 = (lx, lz) => { const v = g.localToWorld(V3(lx, 0, lz)); return {x: v.x, z: v.z}; };
    for (let lz = -2.4; lz <= 2.6; lz += 1.25) { const a = W2(-3.4, lz), b = W2(3.4, lz); colliders.push({x: a.x, z: a.z, r: 1.6}, {x: b.x, z: b.z, r: 1.6}); }
    for (let lx = -4; lx <= 4; lx += 1.3) { const a = W2(lx, -3.6); colliders.push({x: a.x, z: a.z, r: 1.1}); }
    const inC = W2(0, -0.6), chW = W2(0, -1.6), fall = W2(0, 3.1);
    CS.c = {id, inC, chW, fall, lid, y0};
    const inside = () => Math.hypot(player.pos.x - inC.x, player.pos.z - inC.z) < 2.8;
    animated.push(t => {
      C.tick(t); cr1.rotation.y = t; cr2.rotation.y = -t * 1.3; lit.intensity = 0.7 + Math.sin(t * 2) * 0.15;
      const want = inside() ? 0.18 : 1; roofM.opacity += (want - roofM.opacity) * 0.1; roofM.depthWrite = roofM.opacity > 0.9;
    });
    interactables.push({pos: V3(chW.x, 0, chW.z), r: 1.9, secret: true, done: () => got(id), get label() { return got(id) ? 'Coffre vide (reviens demain)' : 'Ouvrir le trésor caché (E)'; }, action: () => openChest()});
  });

  function openChest() {
    const c = CS.c; if (!c || got(c.id)) return;
    const o = X(); o.d[c.id] = today(); o.n = (o.n || 0) + 1; o.seen[c.id] = 1;
    const gold = 2000 + lvl() * 140, xp = 50 + lvl() * 20; giveGold(gold); gainXp(xp);
    S.inv.potion = (S.inv.potion || 0) + 1; S.inv.mpotion = (S.inv.mpotion || 0) + 1;
    c.lid.rotation.x = -1.1; sfx('chest'); sparks(V3(c.chW.x, c.y0 + 1.2, c.chW.z), 0x9fe8ff, 18, 0.3);
    toast(`💧 Trésor de la cascade : +${fmt(gold)} $ · +${fmt(xp)} XP · +1 potion · +1 potion de mana`, '#9fe8ff');
    persist(); achCheck();
  }
  /* on passe à travers l'eau : un petit message la première fois */
  HOOK.tick.push(() => {
    const c = CS.c; if (!S || !W || !c) return;
    const d = Math.hypot(player.pos.x - c.fall.x, player.pos.z - c.fall.z);
    if (d < 1.2 && !c.wet) { c.wet = true; sfx('splash'); puff(player.pos.x, player.pos.z, 0xdff6ff); toast(X().seen[c.id] ? '💧 Tu passes derrière la cascade.' : '💧 Tu passes à travers la cascade… un passage secret !', '#9fe8ff'); X().seen[c.id] = 1; }
    if (d > 2.5) c.wet = false;
  });

  /* ---------- fenêtre ---------- */
  PANELS.b017 = {title: () => '💧 Cascades secrètes', html: () => {
    const o = X(), c = CS.c, nb = Object.keys(o.seen).length;
    let h = '<div class="item"><b>Que cache la cascade ?</b><small>Sur beaucoup d’îles de combat, une cascade tombe d’une falaise dans un petit bassin (pas sous l’eau, dans l’espace, la lave, le désert, les machines ni les jouets ; au Volcan de Chocolat, c’est une cascade de chocolat !). Regarde bien : on peut passer à travers l’eau ! Derrière, une petite grotte cache un trésor (une fois par jour).</small></div>';
    h += c ? `<div class="item"><b>💧 Il y a une cascade sur cette île</b><small>${got(c.id) ? '✅ Trésor déjà pris aujourd’hui.' : 'Le trésor t’attend…'}</small></div>` : '<div class="item"><small>Pas de cascade ici. Essaie une autre île de combat.</small></div>';
    h += `<div class="item"><small>Cascades découvertes : ${fmt(nb)} · Trésors pris : ${fmt(o.n || 0)}</small></div>`;
    return h;
  }};
  CMDS['/cascades'] = () => openPanel('b017');
  CMDS['/cascadesok'] = () => {
    if (!admin()) return;
    const c = CS.c; if (!c) { log('Pas de cascade ici : va sur une île de combat.', '#ff9a8b'); return; }
    delete X().d[c.id]; c.lid.rotation.x = 0; persist();
    player.pos.set(c.inC.x, 0, c.inC.z); player.jy = hAt(c.inC.x, c.inC.z); player.vy = 0;
    log('Trésor rempli, tu es derrière la cascade.', '#9fdcff');
  };

  ACT_INFO['/cascades'] = ['aventure', '💧 Cascades secrètes', 'Sur beaucoup d’îles de combat, passe à travers la cascade : derrière, une petite grotte cache un trésor, une fois par jour.'];
  ACTIVITIES.push(['💧 Cascades secrètes', '/cascades']);
  HELP_EXTRA.push('<div class="item"><b>💧 Cascades secrètes</b><small>Cherche la cascade qui tombe d’une falaise sur les îles de combat où il y a de l’eau (pas sous l’eau, dans l’espace, la lave, le désert, les machines ni les jouets). Sa couleur suit le monde : chocolat, mana, eau de marais… Marche à travers l’eau : derrière, il y a une petite grotte avec des cristaux et un coffre (E), rempli chaque jour. Il donne de l’argent, de l’XP et des potions.</small></div>');
  AIDE_EXTRA.push('💧 Cascades secrètes (/cascades) : passe derrière la cascade pour trouver la grotte au trésor');
  CMD_EXTRA.push(['Cascades secrètes', '/cascades', false], ['Cascade : trésor rempli + aller derrière (test)', '/cascadesok', true]);
  ACH.push({id: 'b017_cascades', name: 'Explorateur des cascades', what: 'cascades découvertes', t: [1, 5, 12], title: 'Ami des cascades', get: () => (S && S.b017 && S.b017.seen ? Object.keys(S.b017.seen).length : 0)});
})();
