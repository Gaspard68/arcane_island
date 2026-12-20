/* Brouillon 012 : Tyrolienne — un câble entre une tour (point haut) et un poteau (point bas) : on glisse dessus */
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
  const gAt = (x, z) => { try { return groundAt(x, z); } catch (e) { void e; } return 0; };
  const isle = id => { const w = WORLDS[id]; return !!w && Array.isArray(w.enemies) && w.enemies.length > 0 && !!w.lvl && !w.boss && !w.arena && !w.tower && !w.interior && !w.builder && !w.market && !w.race && !w.hub; };
  const clearAt = (x, z, rad) => !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + rad)
    && !interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < rad + 2)
    && !portals.some(p => p.pos && Math.hypot(p.pos.x - x, p.pos.z - z) < rad + 3);
  const inside = (x, z, m) => Math.hypot(x, z) < edge(x, z) - m && !(z > R - 14 && Math.abs(x) < 8);

  SAVE_MAPS.push('b012');
  const X = () => { if (!S.b012 || typeof S.b012 !== 'object') S.b012 = {n: 0, day: 0}; return S.b012; };

  const TOWER_H = 9, POLE_H = 4.5;
  const ZL = {line: null, ride: null, up: null};
  HOOK.travel.push(() => { ZL.line = null; ZL.ride = null; ZL.up = null; });

  /* on cherche une tour et un poteau assez loin l'un de l'autre */
  function findLine() {
    const h = strHash('b012:' + worldId);
    for (const flat of [0.4, 0.9, 99]) for (let k = 0; k < 60; k++) { /* 2.229 : la tour et le poteau sur un sol plat, posés au plus bas */
      const a = (h % 628) / 100 + k * 0.71, d = Math.max(10, R * 0.55) - (k % 5) * 2, ax = Math.cos(a) * d, az = Math.sin(a) * d;
      if (!inside(ax, az, 6) || !clearAt(ax, az, 3)) continue;
      const ga = groundSpan(ax, az, 2); if (ga.d > flat) continue;
      for (let j = 0; j < 8; j++) {
        const b = a + Math.PI * (0.55 + j * 0.06) * (j % 2 ? 1 : -1), L = 28 - (j % 3) * 3, bx = ax + Math.cos(b) * L, bz = az + Math.sin(b) * L;
        if (!inside(bx, bz, 5) || !clearAt(bx, bz, 2.5)) continue;
        const gb = groundSpan(bx, bz, 1.6); if (gb.d > flat) continue;
        return {ax, az, bx, bz, ya: ga.lo, yb: gb.lo};
      }
    }
    return null;
  }

  HOOK.world.push(id => {
    if (!W || !isle(id)) return;
    const L = structLook(id); if (!L.tyro) return; /* 2.229 : pas de tyrolienne sous l'eau ni dans l'espace ; ailleurs, elle prend les matières du monde */
    const p = findLine(); if (!p) return;
    const ya = p.ya != null ? p.ya : hAt(p.ax, p.az), yb = p.yb != null ? p.yb : hAt(p.bx, p.bz), top = ya + TOWER_H;
    /* la tour en bois */
    const g = new THREE.Group(); g.position.set(p.ax, ya, p.az); worldGroup.add(g);
    [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]].forEach(([x, z]) => add(B(0.35, TOWER_H, 0.35, L.wood[0]), x, TOWER_H / 2, z, g));
    add(B(3.2, 0.3, 3.2, L.wood[1]), 0, TOWER_H + 0.15, 0, g);
    add(B(0.3, 3, 0.3, L.wood[0]), 0, TOWER_H + 1.5, 0, g);
    for (let k = 0; k < 9; k++) add(B(1, 0.12, 0.12, L.wood[1]), 0, 0.6 + k * 0.95, 1.45, g);
    const dA = Math.atan2(p.bx - p.ax, p.bz - p.az); g.rotation.y = dA + Math.PI;
    addLabel(g, TOWER_H + 3.8, '🪢 Tyrolienne', 'portal');
    colliders.push({x: p.ax, z: p.az, r: 1.8, top});
    /* le poteau d'arrivée */
    const g2 = new THREE.Group(); g2.position.set(p.bx, yb, p.bz); worldGroup.add(g2);
    add(B(0.4, POLE_H, 0.4, L.wood[0]), 0, POLE_H / 2, 0, g2);
    add(new THREE.Mesh(new THREE.CircleGeometry(1.6, 16).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({color: L.sand})), 0, 0.04, 0, g2);
    colliders.push({x: p.bx, z: p.bz, r: 0.4});
    /* le câble (légèrement courbé) */
    const A = V3(p.ax, top + 2.9, p.az), Bp = V3(p.bx, yb + POLE_H - 0.1, p.bz), pts = [];
    for (let i = 0; i <= 20; i++) { const u = i / 20, q = A.clone().lerp(Bp, u); q.y -= Math.sin(u * Math.PI) * 1.2; pts.push(q); }
    const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.05, 4, false), new THREE.MeshLambertMaterial({color: 0x2b2b2b}));
    worldGroup.add(cable);
    const pulley = add(new THREE.Group(), A.x, A.y, A.z);
    add(B(0.5, 0.35, 0.3, 0xd04040), 0, 0, 0, pulley); add(CYL(0.04, 0.04, 1.4, 0x2b2b2b, 4), 0, -0.8, 0, pulley); add(B(0.9, 0.12, 0.12, 0xffd84a), 0, -1.5, 0, pulley);
    ZL.line = {...p, ya, yb, top, A, B: Bp, pulley};
    /* E en bas : monter par l'échelle · E en haut : glisser */
    const fx = p.ax + Math.sin(dA + Math.PI) * 2.6, fz = p.az + Math.cos(dA + Math.PI) * 2.6;
    const onTop = () => (player.jy || 0) > top - 0.6;
    interactables.push({pos: V3(fx, 0, fz), r: 2.2, label: 'Monter à l’échelle de la tyrolienne (E)', action: () => { if (!onTop()) climbUp(fx, fz); }});
    interactables.push({pos: V3(p.ax, 0, p.az), r: 2.0, get label() { return onTop() ? 'Glisser sur la tyrolienne (E)' : 'Tyrolienne'; }, action: () => { if (onTop()) startRide(); }});
  });

  function climbUp(fx, fz) {
    const L = ZL.line; if (!L || ZL.up || ZL.ride) return;
    if (player.riding) { toast('Descends de ta monture pour monter à l’échelle !', '#ff9a8b'); return; }
    ZL.up = {t: 0, fx, fz}; sfx('click');
  }
  function startRide() {
    const L = ZL.line; if (!L || ZL.ride) return;
    if (player.riding) { toast('Descends de ta monture !', '#ff9a8b'); return; }
    const len = Math.hypot(L.bx - L.ax, L.bz - L.az);
    ZL.ride = {t: 0, dur: Math.max(2.2, len / 13)}; sfx('swing'); toast('🪢 Wiiiiii !', '#9fdcff');
  }
  function rideTick(dt) {
    const L = ZL.line; if (!L) return;
    if (ZL.up) {
      const U = ZL.up; U.t += dt; const u = Math.min(1, U.t / 2.4);
      player.pos.set(U.fx, 0, U.fz); player.vy = 0; player.jy = L.ya + (L.top + 0.4 - L.ya) * u;
      if (u >= 1) { ZL.up = null; player.pos.set(L.ax + (U.fx - L.ax) * 0.25, 0, L.az + (U.fz - L.az) * 0.25); player.jy = L.top; toast('En haut ! Appuie sur E pour glisser.', '#ffe27a'); }
      return;
    }
    const Z = ZL.ride;
    if (!Z) { if (L.pulley.position.distanceTo(L.A) > 0.1) L.pulley.position.lerp(L.A, Math.min(1, dt * 0.8)); return; }
    Z.t += dt; const u = Math.min(1, Z.t / Z.dur), e = u * u * (3 - 2 * u), q = L.A.clone().lerp(L.B, e);
    q.y -= Math.sin(e * Math.PI) * 1.2;
    L.pulley.position.copy(q);
    player.pos.set(q.x, 0, q.z); player.vy = 0; player.jy = Math.max(gAt(q.x, q.z) + 0.1, q.y - 2.4);
    player.rot = Math.atan2(L.bx - L.ax, L.bz - L.az);
    if (Math.random() < dt * 8) sparks(V3(q.x, q.y + 0.1, q.z), 0xffe9a8, 1, 0.12);
    if (u < 1) return;
    ZL.ride = null; player.jy = gAt(q.x, q.z); sfx('step');
    const o = X(); o.n = (o.n || 0) + 1;
    if (o.day !== today()) { o.day = today(); const gold = 500 + lvl() * 40; giveGold(gold); gainXp(20 + lvl() * 5); toast(`🪢 Première glissade du jour : +${fmt(gold)} $`, '#ffd84a'); }
    persist(); achCheck();
  }
  HOOK.tick.push(dt => { if (S && W) rideTick(dt || 0.016); });
  /* rien ne te touche pendant la glissade */
  HOOK.hurt.push(() => (ZL.ride ? 0 : 1));

  PANELS.b012 = {title: () => '🪢 Tyrolienne', html: () => {
    const o = X();
    return '<div class="item"><b>Glisse sur le câble !</b><small>Sur les îles de combat (sauf sous l’eau et dans l’espace), il y a une tour avec un câble, faite des matières de son monde (bois, métal, glace, bonbon…). Monte à l’échelle (E), puis appuie sur E en haut pour glisser jusqu’au poteau d’arrivée. Pendant la glissade, les monstres ne peuvent pas te toucher.</small></div>'
      + `<div class="item"><b>${ZL.line ? '✅ Il y a une tyrolienne sur cette île' : '❌ Pas de tyrolienne ici'}</b><small>Glissades : ${fmt(o.n || 0)} · Bonus du jour : ${o.day === today() ? 'déjà pris' : 'à prendre'}</small></div>`;
  }};
  CMDS['/tyrolienne'] = () => openPanel('b012');
  CMDS['/tyrolienneok'] = () => {
    if (!admin()) return;
    const L = ZL.line; if (!L) { log('Pas de tyrolienne ici : va sur une île de combat.', '#ff9a8b'); return; }
    X().day = 0; persist(); player.pos.set(L.ax + 0.6, 0, L.az); player.jy = L.top; player.vy = 0; startRide();
  };

  ACT_INFO['/tyrolienne'] = ['aventure', '🪢 Tyrolienne', 'Sur les îles de combat (sauf sous l’eau et dans l’espace), monte en haut de la tour et glisse sur le câble jusqu’en bas. Un petit bonus d’argent à la première glissade du jour.'];
  ACTIVITIES.push(['🪢 Tyrolienne', '/tyrolienne']);
  HELP_EXTRA.push('<div class="item"><b>🪢 Tyrolienne</b><small>Les îles de combat (sauf sous l’eau et dans l’espace) ont une tour reliée par un câble à un poteau plus bas, faite des matières de leur monde. Monte à l’échelle (E), puis appuie sur E en haut de la tour pour glisser. Rien ne peut te toucher pendant la glissade. Bonus d’argent à la première glissade du jour.</small></div>');
  AIDE_EXTRA.push('🪢 Tyrolienne (/tyrolienne) : monte sur la tour en bois et glisse sur le câble');
  CMD_EXTRA.push(['Tyrolienne', '/tyrolienne', false], ['Tyrolienne : glisser tout de suite (test)', '/tyrolienneok', true]);
  ACH.push({id: 'b012_glisse', name: 'Glisseur', what: 'glissades en tyrolienne', t: [1, 25, 150], title: 'Funambule', get: () => (S && S.b012 ? S.b012.n || 0 : 0)});
})();
