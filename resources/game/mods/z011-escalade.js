/* Brouillon 011 : Escalade — grimpe aux falaises et aux grands arbres (prises jaunes, touche E) pour trouver un coffre en haut */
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
  const isle = id => { const w = WORLDS[id]; return !!w && Array.isArray(w.enemies) && w.enemies.length > 0 && !!w.lvl && !w.boss && !w.arena && !w.tower && !w.interior && !w.builder && !w.market && !w.race && !w.hub; };
  const clearAt = (x, z, rad) => !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + rad)
    && !interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < rad + 2)
    && !portals.some(p => p.pos && Math.hypot(p.pos.x - x, p.pos.z - z) < rad + 3);
  function spotOn(seed, rMin, rMax, rad) {
    const h = strHash(seed + ':' + worldId), span = Math.max(1, Math.round(rMax - rMin));
    for (const flat of [0.4, 0.9, 99]) for (let k = 0; k < 80; k++) { /* 2.229 : d'abord un endroit plat, posé au plus bas (plus de falaise ou d'arbre qui flotte) */
      const a = (h % 628) / 100 + k * 0.83, d = rMin + ((h >>> 3) + k * 7) % span, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.hypot(x, z) > edge(x, z) - 5) continue;
      if (z > R - 14 && Math.abs(x) < 8) continue;
      if (!clearAt(x, z, rad)) continue;
      const gs = groundSpan(x, z, rad); if (gs.d > flat) continue;
      return {x, z, y0: gs.lo};
    }
    return null;
  }

  SAVE_MAPS.push('b011');
  const X = () => {
    if (!S.b011 || typeof S.b011 !== 'object') S.b011 = {};
    if (!S.b011.d || typeof S.b011.d !== 'object') S.b011.d = {};
    return S.b011;
  };
  const got = key => X().d[key] === today();

  /* un coffre simple */
  function chestAt(x, y, z, opened) {
    const g = new THREE.Group(); g.position.set(x, y, z); worldGroup.add(g);
    add(B(1.4, 0.9, 1, 0x8b5a2b), 0, 0.45, 0, g);
    const lid = new THREE.Group(); lid.position.set(0, 0.9, -0.5); g.add(lid);
    add(B(1.44, 0.3, 1.04, 0xffc933), 0, 0.15, 0.5, lid);
    const gl = add(glowSprite(0xffd84a, 3), 0, 1.5, 0, g);
    animated.push(t => { gl.visible = !g.userData.open; gl.scale.setScalar(2.4 + Math.sin(t * 3) * 0.5); });
    g.userData.lid = lid; if (opened) { lid.rotation.x = -1.1; g.userData.open = true; }
    return g;
  }

  /* ---------- les endroits à escalader ---------- */
  const CL = {spots: [], go: null};
  HOOK.travel.push(() => { CL.spots = []; CL.go = null; });

  function buildSpot(i, kind, L) {
    const p = spotOn('b011' + kind + i, 13, R - 6, 3.6); if (!p) return;
    const y0 = p.y0 != null ? p.y0 : hAt(p.x, p.z), h = kind === 'arbre' ? 8 : 7, top = y0 + h, rr = 2.1, key = worldId + ':' + i;
    const g = new THREE.Group(); g.position.set(p.x, y0, p.z); worldGroup.add(g);
    if (kind === 'arbre') {
      add(CYL(1.0, 1.4, h, L.wood[0], 9), 0, h / 2, 0, g);
      add(CYL(rr + 0.2, rr + 0.2, 0.3, L.wood[1], 10), 0, h + 0.15, 0, g);
      [[0, 3.2, 0, 3.4], [2.2, 2.2, 1, 2.2], [-2, 2.5, -1.2, 2.3], [0.8, 4.4, -1.6, 2]].forEach(([fx, fy, fz, r]) => add(SPH(r, L.leaf, null, 9, 7), fx, h + fy, fz, g));
    } else {
      add(CYL(rr, rr + 1.2, h, L.rock, 7), 0, h / 2, 0, g);
      add(CYL(rr + 0.15, rr, 0.4, L.grass, 7), 0, h + 0.2, 0, g);
      for (let k = 0; k < 4; k++) { const r = add(new THREE.Mesh(new THREE.DodecahedronGeometry(1 + k * 0.2, 0), new THREE.MeshLambertMaterial({color: new THREE.Color(L.rock).multiplyScalar(0.88)})), Math.cos(k * 1.7) * 2.6, 0.6 + k * 0.3, Math.sin(k * 1.7) * 2.6, g); r.rotation.set(k, k * 2, 0); }
    }
    nd(g, kind === 'arbre' ? 'arbregrimper' : 'falaise', {h, b: L.wood[0], b2: L.wood[1], f: L.leaf, r: L.rock, g: L.grass, a: Math.atan2(-p.x, -p.z)});
    /* face au centre de l'île : prises jaunes et corde */
    const d = Math.hypot(p.x, p.z) || 1, ux = -p.x / d, uz = -p.z / d, side = (kind === 'arbre' ? 1.3 : rr + 0.5);
    for (let k = 0; k < Math.floor(h / 0.9); k++) {
      const hold = add(B(0.35, 0.18, 0.25, 0xffd84a), ux * (side + 0.05) + (k % 2 ? 0.3 : -0.3) * uz, 0.6 + k * 0.9, uz * (side + 0.05) - (k % 2 ? 0.3 : -0.3) * ux, g);
      hold.rotation.y = Math.atan2(ux, uz);
    }
    addLabel(g, h + 2.2, kind === 'arbre' ? '🌳 Grand arbre à escalader' : '🧗 Falaise à escalader', 'portal');
    const chest = chestAt(p.x, top, p.z, got(key));
    const spot = {i, key, x: p.x, z: p.z, y0, top, r: rr, bx: p.x + ux * (rr + 1.3), bz: p.z + uz * (rr + 1.3), chest, kind};
    CL.spots.push(spot);
    colliders.push({x: p.x, z: p.z, r: rr, top});
    const onTop = () => (player.jy || 0) > top - 0.6 && Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < rr + 0.3;
    interactables.push({pos: V3(spot.bx, 0, spot.bz), r: 2.0, secret: true, done: () => got(key), label: kind === 'arbre' ? 'Grimper dans le grand arbre (E)' : 'Escalader la falaise (E)', action: () => climb(spot, 'up')});
    interactables.push({pos: V3(p.x, 0, p.z), r: rr + 0.2,
      get label() { if (!onTop()) return 'Escalade'; return got(key) ? 'Redescendre (E)' : 'Ouvrir le coffre du sommet (E)'; },
      action: () => { if (!onTop()) return; if (!got(key)) openTop(spot); else climb(spot, 'down'); }});
  }

  HOOK.world.push(id => {
    if (!W || !isle(id)) return;
    /* 2.229 : la falaise prend la roche du monde ; le grand arbre seulement là où des arbres ont du sens (pas sous l'eau, dans l'espace, la lave, le désert, les machines ni les jouets) */
    const L = structLook(id);
    buildSpot(0, 'falaise', L); if (L.arbre) buildSpot(1, 'arbre', L);
  });

  function climb(s, dir) {
    if (CL.go) return;
    if (dir === 'up' && (player.jy || 0) > s.top - 0.6) return;
    if (player.riding) { toast('Descends de ta monture pour grimper !', '#ff9a8b'); return; }
    if (player.soar) { toast('Pose-toi d’abord par terre.', '#ff9a8b'); return; }
    CL.go = {s, dir, t: 0, dur: Math.max(1.6, (s.top - s.y0) / 3.2)};
    sfx('click'); if (dir === 'up') toast('🧗 Tu grimpes…', '#9fdcff');
  }
  function climbTick(dt) {
    const c = CL.go; if (!c) return;
    const s = c.s; c.t += dt; const u = Math.min(1, c.t / c.dur);
    const ya = c.dir === 'up' ? s.y0 : s.top, yb = c.dir === 'up' ? s.top + 0.4 : s.y0;
    player.pos.set(s.bx, 0, s.bz); player.vy = 0; player.jy = ya + (yb - ya) * u;
    player.rot = Math.atan2(s.x - s.bx, s.z - s.bz);
    if (u < 1) return;
    CL.go = null;
    if (c.dir === 'up') {
      const k = 0.55; player.pos.set(s.x + (s.bx - s.x) / (s.r + 1.3) * s.r * k, 0, s.z + (s.bz - s.z) / (s.r + 1.3) * s.r * k); player.jy = s.top;
      toast(got(s.key) ? '⛰️ Quelle vue ! (coffre déjà ouvert aujourd’hui)' : '⛰️ Tu es en haut ! Ouvre le coffre (E)', '#ffe27a');
    } else { player.jy = hAt(s.bx, s.bz); toast('Tu es redescendu.', '#9fdcff'); }
  }
  function openTop(s) {
    const o = X(); if (got(s.key)) return;
    o.d[s.key] = today(); o.n = (o.n || 0) + 1;
    const gold = 1200 + lvl() * 100, xp = 30 + lvl() * 15; giveGold(gold); gainXp(xp);
    let extra = '';
    if (Math.random() < 0.35) { S.inv.potion = (S.inv.potion || 0) + 1; extra = ' · +1 potion'; }
    s.chest.userData.open = true; s.chest.userData.lid.rotation.x = -1.1; sfx('chest');
    sparks(V3(s.x, s.top + 1, s.z), 0xffd84a, 16, 0.3);
    toast(`🧗 Coffre du sommet : +${fmt(gold)} $ · +${fmt(xp)} XP${extra}`, '#ffd84a');
    persist(); achCheck(); if (panelOpen === 'b011') renderPanel();
  }
  HOOK.tick.push(dt => { if (S && W) climbTick(dt || 0.016); });
  HOOK.travel.push(() => { CL.go = null; });

  /* ---------- fenêtre ---------- */
  PANELS.b011 = {title: () => '🧗 Escalade', html: () => {
    const o = X(), here = CL.spots.length;
    let h = '<div class="item"><b>Grimpe tout en haut !</b><small>Sur chaque île de combat, cherche une falaise avec des prises jaunes (et un grand arbre, là où il pousse des arbres : pas sous l’eau, dans l’espace, la lave, le désert, les machines ni les jouets). Approche-toi et appuie sur E pour grimper. En haut, un coffre t’attend (un par jour). Appuie encore sur E pour redescendre, ou saute (attention à la chute !).</small></div>';
    if (here) h += CL.spots.map(s => `<div class="item"><b>${s.kind === 'arbre' ? '🌳 Grand arbre' : '🧗 Falaise'}</b><small>${got(s.key) ? '✅ Coffre ouvert aujourd’hui' : '🎁 Coffre à prendre'}</small></div>`).join('');
    else h += '<div class="item"><small>Pas d’escalade sur cette île. Va sur une île de combat (Plaines Dorées, Forêt d’Émeraude…).</small></div>';
    h += `<div class="item"><small>Coffres des sommets ouverts : ${fmt(o.n || 0)}</small></div>`;
    return h;
  }};
  CMDS['/escalade'] = () => openPanel('b011');
  CMDS['/escaladeok'] = () => {
    if (!admin()) return;
    const s = CL.spots[0]; if (!s) { log('Pas de falaise ici : va sur une île de combat.', '#ff9a8b'); return; }
    CL.spots.forEach(q => { delete X().d[q.key]; q.chest.userData.open = false; q.chest.userData.lid.rotation.x = 0; });
    persist(); player.pos.set(s.bx, 0, s.bz); player.jy = hAt(s.bx, s.bz); player.vy = 0; climb(s, 'up');
  };

  ACT_INFO['/escalade'] = ['aventure', '🧗 Escalade', 'Sur les îles de combat, grimpe aux falaises et aux grands arbres (prises jaunes, touche E). Ils prennent la roche, l’herbe et les feuilles de leur monde. En haut, un coffre par jour !'];
  ACTIVITIES.push(['🧗 Escalade', '/escalade']);
  HELP_EXTRA.push('<div class="item"><b>🧗 Escalade</b><small>Chaque île de combat a une falaise (de la roche de son monde) avec des prises jaunes, et un grand arbre là où des arbres ont leur place. Approche-toi et appuie sur E pour grimper. En haut, ouvre le coffre (un par jour et par endroit), puis appuie sur E pour redescendre. Tu ne peux pas grimper sur une monture.</small></div>');
  AIDE_EXTRA.push('🧗 Escalade (/escalade) : grimpe aux falaises et aux grands arbres pour les coffres des sommets');
  CMD_EXTRA.push(['Escalade', '/escalade', false], ['Escalade : coffres remplis + grimper (test)', '/escaladeok', true]);
  ACH.push({id: 'b011_sommets', name: 'Grimpeur', what: 'coffres des sommets ouverts', t: [1, 20, 100], title: 'Roi des sommets', get: () => (S && S.b011 ? S.b011.n || 0 : 0)});
})();
