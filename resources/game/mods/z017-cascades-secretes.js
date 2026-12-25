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

  const CS = {c: null};
  HOOK.travel.push(() => { CS.c = null; });

  HOOK.world.push(id => {
    if (!W || !isle(id)) return;
    const L = structLook(id); if (!L.cascade) return; /* 2.229 : seulement là où une cascade a du sens ; l'eau et la roche prennent les couleurs du monde (chocolat, mana…) */
    const p = spotOn('b017', 14, R - 8, 6.5); if (!p) return;
    const y0 = p.y0 != null ? p.y0 : hAt(p.x, p.z), g = new THREE.Group(); g.position.set(p.x, y0, p.z);
    /* la grotte regarde vers le centre de l'île (+z local = vers le centre) */
    g.rotation.y = Math.atan2(-p.x, -p.z); worldGroup.add(g);
    const rock = L.rock, H = 8;
    add(B(10, H, 2, rock), 0, H / 2, -3.5, g);
    add(B(3.6, H, 6, rock), -3.3, H / 2, 0, g);
    add(B(3.6, H, 6, rock), 3.3, H / 2, 0, g);
    const roofM = new THREE.MeshLambertMaterial({color: rock, transparent: true, opacity: 1});
    const roof = add(new THREE.Mesh(new THREE.BoxGeometry(10, H - 4.4, 6.4), roofM), 0, 4.4 + (H - 4.4) / 2, -0.2, g);
    add(B(10.4, 0.5, 6.4, L.grass), 0, H + 0.25, -0.2, g);
    /* la cascade (devant l'entrée) et le bassin */
    const fallM = new THREE.MeshBasicMaterial({color: L.water[0], transparent: true, opacity: 0.85, side: THREE.DoubleSide});
    add(new THREE.Mesh(new THREE.PlaneGeometry(3.2, H + 0.2), fallM), 0, H / 2, 3.05, g);
    const streaks = [];
    for (let k = 0; k < 10; k++) streaks.push(add(B(0.12, 1.2, 0.05, 0xffffff), -1.4 + k * 0.31, (k * 1.7) % H, 3.12, g));
    wxEau(add(new THREE.Mesh(new THREE.CircleGeometry(3.4, 20).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({color: L.water[1]})), 0, 0.05, 5, g));
    const mist = add(glowSprite(0xffffff, 4), 0, 0.8, 3.6, g);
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
      streaks.forEach((s, k) => { s.position.y = H - ((t * 7 + k * 1.7) % H); });
      mist.scale.setScalar(3.6 + Math.sin(t * 4) * 0.4); cr1.rotation.y = t; cr2.rotation.y = -t * 1.3; lit.intensity = 0.7 + Math.sin(t * 2) * 0.15;
      const want = inside() ? 0.25 : 1; roofM.opacity += (want - roofM.opacity) * 0.1;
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
