/* Brouillon 004 : pièges dans les mondes. Pics qui sortent du sol, rochers qui roulent, sol qui s’effondre (/pieges). Jamais sur les îles tranquilles */
(() => {
  'use strict';
  const adm = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  SAVE_MAPS.push('b004');
  const ST = () => { S.b004 = Object.assign({off: false, hits: 0}, S.b004 || {}); return S.b004; };

  /* les îles tranquilles (départ, villes, Base, marché, intérieurs, courses, arène, tour, boss, eau) n’ont jamais de pièges */
  const fightWorld = () => !!(W && W.enemies && W.enemies.length && W.lvl && !W.depart && !W.hub && !W.baseIsle && !W.market && !W.interior
    && !W.race && !W.arena && !W.tower && !W.boss && !W.sanct && worldId !== 'base' && THEMES[W.theme] && !THEMES[W.theme].water);

  const T = {list: [], hitCd: 0};
  const onGround = () => !player.soar && ((player.jy || 0) - hAt(player.pos.x, player.pos.z)) < 0.6;
  function ouch(frac, msg) {
    if (T.hitCd > 0 || S.hp <= 0 || player.dying) return false;
    T.hitCd = 0.9; ST().hits++;
    hurtPlayer(Math.max(3, Math.round(maxHp() * frac)), null);
    dmgNum(player.pos, msg, '#ffb08a', 3);
    return true;
  }

  /* ---------- 1. pics qui sortent du sol ---------- */
  function spikes(x, z, ph) {
    const g = new THREE.Group(), y = hAt(x, z); g.position.set(x, y, z); worldGroup.add(g);
    const plate = B(2.6, 0.12, 2.6, 0x6d6a72); plate.position.y = 0.06; g.add(plate);
    const pins = new THREE.Group(); g.add(pins);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = mesh(new THREE.ConeGeometry(0.22, 0.9, 6), 0xd8dce6); c.position.set(i * 0.8, 0.45, j * 0.8); pins.add(c); }
    pins.position.y = -0.85;
    T.list.push({k: 'pics', x, z, g, pins, t: ph, up: false});
  }
  function spikesTick(o, dt) {
    o.t = (o.t + dt) % 3.2;
    /* 0–1,8 s : rentrés · 1,8–2,4 s : ils tremblent (attention !) · 2,4–3,2 s : sortis */
    const warn = o.t > 1.8 && o.t < 2.4; o.up = o.t >= 2.4;
    const ty = o.up ? 0 : warn ? -0.6 : -0.85;
    o.pins.position.y += (ty - o.pins.position.y) * Math.min(1, dt * (o.up ? 30 : 8));
    o.pins.position.x = warn ? Math.sin(o.t * 80) * 0.04 : 0;
    if (o.up && onGround() && Math.abs(player.pos.x - o.x) < 1.35 && Math.abs(player.pos.z - o.z) < 1.35) ouch(0.1, 'Aïe, des pics !');
  }

  /* ---------- 2. rocher qui roule d’un bout à l’autre ---------- */
  function boulder(x, z, ang, len) {
    const g = new THREE.Group(); worldGroup.add(g);
    const rock = mesh(new THREE.DodecahedronGeometry(1.1, 0), 0x8a7d6e); g.add(rock);
    T.list.push({k: 'rocher', ax: x - Math.cos(ang) * len / 2, az: z - Math.sin(ang) * len / 2, dx: Math.cos(ang), dz: Math.sin(ang), len, u: Math.random(), dir: 1, g, rock});
  }
  function boulderTick(o, dt) {
    o.u += o.dir * dt * 6 / o.len;
    if (o.u > 1) { o.u = 1; o.dir = -1; } else if (o.u < 0) { o.u = 0; o.dir = 1; }
    const x = o.ax + o.dx * o.len * o.u, z = o.az + o.dz * o.len * o.u;
    o.g.position.set(x, hAt(x, z) + 1.05, z);
    o.rock.rotation.set(o.rock.rotation.x + o.dir * dt * 5.5 * o.dz, 0, o.rock.rotation.z - o.dir * dt * 5.5 * o.dx);
    const px = player.pos.x - x, pz = player.pos.z - z, d = Math.hypot(px, pz);
    if (d < 1.7 && onGround() && ouch(0.12, 'Écrasé par un rocher !')) {
      const k = d > 0.01 ? 1 / d : 1;
      player.kbv = new THREE.Vector3(px * k * 14, 0, pz * k * 14);
      camShake = Math.max(camShake, 0.3); sfx('heavy', 0.1);
    }
  }

  /* ---------- 3. sol qui s’effondre ---------- */
  function crumble(x, z) {
    const g = new THREE.Group(), y = hAt(x, z); g.position.set(x, y, z); worldGroup.add(g);
    const slab = B(2.8, 0.25, 2.8, 0x9b7b55); slab.position.y = 0.1; g.add(slab);
    [[-0.5, 0.3, 0.4], [0.4, -0.4, -0.6], [0.1, 0.6, 1.2]].forEach(([cx, cz, r]) => { const c = B(1.6, 0.27, 0.06, 0x4a3a2a); c.position.set(cx, 0.11, cz); c.rotation.y = r; g.add(c); });
    const hole = mesh(new THREE.CircleGeometry(1.45, 16), 0x120d0a, {basic: true}); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.03; hole.visible = false; g.add(hole);
    T.list.push({k: 'sol', x, z, g, slab, hole, st: 'ok', t: 0, y0: 0.1});
  }
  function crumbleTick(o, dt) {
    const on = onGround() && Math.abs(player.pos.x - o.x) < 1.4 && Math.abs(player.pos.z - o.z) < 1.4;
    if (o.st === 'ok' && on) { o.st = 'shake'; o.t = 0.9; sfx('click', 0.2); dmgNum(new THREE.Vector3(o.x, 0, o.z), 'Ça craque…', '#e0c090', 1.5); }
    else if (o.st === 'shake') {
      o.t -= dt; o.slab.position.x = Math.sin(o.t * 70) * 0.06;
      if (o.t <= 0) {
        o.st = 'fall'; o.t = 8; o.slab.visible = false; o.hole.visible = true; puff(o.x, o.z, 0x9b7b55); puff(o.x, o.z, 0x6a5a48); sfx('heavy', 0.1);
        if (on && ouch(0.1, 'Tu tombes dans un trou !')) player.slowT = Math.max(player.slowT || 0, 1.5);
      }
    } else if (o.st === 'fall') {
      o.t -= dt;
      if (o.t <= 0) { o.st = 'ok'; o.slab.visible = true; o.slab.position.x = 0; o.hole.visible = false; }
    }
  }

  /* ---------- placement (toujours le même dans un monde) ---------- */
  function place(rand, cx, cz, rad) {
    const avoid = [{x: 0, z: 0, r: 12}, {x: 0, z: R - 4, r: 10}, {x: player.pos.x, z: player.pos.z, r: 6}];
    const spot = (minR, maxR) => {
      const p = cx == null ? freeSpot(rand, minR, maxR, avoid) : {x: cx + (rand() - 0.5) * rad * 2, z: cz + (rand() - 0.5) * rad * 2};
      avoid.push({x: p.x, z: p.z, r: 5}); return p;
    };
    const big = R >= 45, n = cx == null ? (big ? 3 : 2) : 1;
    for (let i = 0; i < n; i++) { const p = spot(13, R - 5); spikes(p.x, p.z, rand() * 3.2); }
    for (let i = 0; i < n; i++) { const p = spot(13, R - 5); crumble(p.x, p.z); }
    for (let i = 0; i < (big ? 2 : 1); i++) {
      const p = spot(14, R - 10), a = Math.atan2(p.z, p.x) + Math.PI / 2;
      const room = Math.max(6, Math.min(16, (typeof edgeAt === 'function' ? edgeAt(p.x, p.z) : R) - Math.hypot(p.x, p.z) - 3) * 2);
      boulder(p.x, p.z, a, room);
    }
  }
  HOOK.world.push(id => {
    T.list = [];
    if (!S || ST().off || !fightWorld()) return;
    place(rng(strHash('b004:' + id) % 2147483000 + 11));
  });

  HOOK.tick.push(dt => {
    if (T.hitCd > 0) T.hitCd -= dt;
    if (!T.list.length || voyage || !running) return;
    const d = Math.min(dt, 0.05);
    for (const o of T.list) {
      if (o.k === 'pics') spikesTick(o, d);
      else if (o.k === 'rocher') boulderTick(o, d);
      else crumbleTick(o, d);
    }
  });

  /* ---------- fenêtre ---------- */
  PANELS.b004_pieges = {
    title: () => '⚠️ Pièges des mondes',
    html: () => {
      const s = ST();
      let h = item('Comment ça marche', 'Dans les mondes de combat, fais attention où tu marches ! <b>Pics</b> : une plaque grise, les pics tremblent puis sortent. <b>Rochers</b> : ils roulent d’un bout à l’autre, ne reste pas sur leur chemin. <b>Sol fragile</b> : une dalle fendue s’effondre si tu restes dessus. Saute par-dessus ou contourne-les. Les îles tranquilles (villes, Base, Île de départ…) n’ont jamais de pièges.');
      h += item('🤕 Pièges qui t’ont eu', fmt(s.hits) + ' fois');
      h += item('⚙️ Réglage', s.off ? 'Les pièges sont <b>désactivés</b> (effet au prochain voyage).' : 'Les pièges sont <b>activés</b>.');
      h += `<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn${s.off ? ' green' : ' alt'}" data-act="b004_toggle">${s.off ? 'Activer les pièges' : 'Désactiver les pièges'}</button></div>`;
      return h;
    }
  };
  ACTS.b004_toggle = () => { ST().off = !ST().off; persist(); renderPanel(); };

  CMDS['/pieges'] = () => openPanel('b004_pieges');
  CMDS['/piegesici'] = () => {
    if (!adm()) return;
    const a = player.rot || 0, cx = player.pos.x + Math.sin(a) * 7, cz = player.pos.z + Math.cos(a) * 7;
    place(Math.random, cx, cz, 4);
    log('Admin : un pic, un sol fragile et un rocher posés devant toi.', '#c9bfff');
  };

  HELP_EXTRA.push('<div class="item"><b>⚠️ Pièges des mondes (/pieges)</b><small>Dans les mondes de combat : pics qui sortent du sol, rochers qui roulent et dalles qui s’effondrent. Regarde où tu marches ! Jamais de pièges sur les îles tranquilles.</small></div>');
  AIDE_EXTRA.push('⚠️ Pièges des mondes (/pieges) : pics, rochers qui roulent et sol qui s’effondre');
  ACT_INFO['/pieges'] = ['aventure', '⚠️ Pièges des mondes', 'Des pics, des rochers qui roulent et du sol qui s’effondre dans les mondes de combat. Évite-les ! Tu peux les couper ici.'];
  ACTIVITIES.push(['⚠️ Pièges des mondes', '/pieges']);
  CMD_EXTRA.push(['Pièges des mondes', '/pieges', false], ['Pièges : en poser devant moi', '/piegesici', true]);
})();
