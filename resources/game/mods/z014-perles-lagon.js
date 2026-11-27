/* Brouillon 014 : Perles du lagon — plonge en apnée (air limité) et ramasse les perles au fond, près des côtes */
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
  const seaHere = () => { try { return canSwim(); } catch (e) { void e; } return false; };

  const N = 6;
  SAVE_MAPS.push('b014');
  const X = () => {
    if (!S.b014 || typeof S.b014 !== 'object') S.b014 = {n: 0, noire: 0};
    if (!S.b014.j || typeof S.b014.j !== 'object' || S.b014.j.day !== today()) S.b014.j = {day: today(), got: []};
    return S.b014;
  };

  /* ---------- les huîtres du jour, au fond de la mer ---------- */
  const PL = {list: [], g: null, hintT: 0};
  HOOK.travel.push(() => { PL.list = []; PL.g = null; });
  HOOK.world.push(id => {
    if (!W || W.interior || !seaHere()) return;
    const o = X(), r = rng(strHash('b014:' + id + ':' + today()) % 2147483000 + 11);
    PL.g = new THREE.Group(); PL.g.visible = false; worldGroup.add(PL.g);
    for (let i = 0; i < N; i++) {
      /* sous l'eau, le pied de l'île empêche d'aller trop près : on reste à plus de 15 de la plage */
      const a = r() * Math.PI * 2, d = edge(Math.cos(a), Math.sin(a)) + 16 + r() * 10, x = Math.cos(a) * d, z = Math.sin(a) * d, y = bedY(x, z);
      const key = id + ':' + i, noire = r() < 0.17;
      const g = new THREE.Group(); g.position.set(x, y + 0.1, z); PL.g.add(g);
      const low = add(new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({color: 0x8c8a9a, side: THREE.DoubleSide})), 0, 0, 0, g);
      low.rotation.x = Math.PI; low.scale.y = 0.4;
      const lid = add(new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({color: 0xa3a1b2, side: THREE.DoubleSide})), 0, 0.02, 0, g);
      lid.scale.y = 0.4; lid.rotation.x = -0.7;
      const pearl = add(SPH(0.2, noire ? 0x2a2440 : 0xfff6ea, null, 10, 8), 0, 0.12, 0.1, g);
      const gl = add(glowSprite(noire ? 0xb48cff : 0xfff2d0, 1.6), 0, 0.4, 0, g);
      animated.push(t => { gl.scale.setScalar(1.3 + Math.sin(t * 2.5 + i) * 0.3); lid.rotation.x = -0.5 - Math.abs(Math.sin(t * 0.8 + i)) * 0.4; });
      const p = {x, y, z, key, noire, g, pearl, gl};
      if (o.j.got.includes(key)) { pearl.visible = false; gl.visible = false; }
      PL.list.push(p);
    }
  });

  function take(p) {
    const o = X(); if (o.j.got.includes(p.key)) return;
    o.j.got.push(p.key); o.n = (o.n || 0) + 1;
    p.pearl.visible = false; p.gl.visible = false; sfx('item');
    sparks(V3(p.x, p.y + 0.6, p.z), p.noire ? 0xb48cff : 0xffffff, 12, 0.2);
    /* une bulle d'air cachée dans l'huître : un peu de souffle en plus */
    player.air = Math.min(typeof AIR_MAX === 'number' ? AIR_MAX : 20, (player.air || 0) + 4);
    if (p.noire) {
      o.noire = (o.noire || 0) + 1; const gold = 2500 + lvl() * 150; giveGold(gold); gainXp(60 + lvl() * 20);
      toast(`🖤 Perle noire ! +${fmt(gold)} $ (et une bulle d’air)`, '#d8c4ff');
    } else {
      if (ORES && ORES.perle) { S.ores.perle = (S.ores.perle || 0) + 1; toast(`🫧 Perle du lagon : +1 perle (${o.j.got.length}/${N} ici… et une bulle d’air)`, '#e8f6ff'); }
      else { const gold = 600 + lvl() * 50; giveGold(gold); toast(`🫧 Perle du lagon : +${fmt(gold)} $`, '#e8f6ff'); }
      gainXp(20 + lvl() * 8);
    }
    persist(); achCheck(); if (panelOpen === 'b014') renderPanel();
  }

  function pearlTick(dt) {
    if (!PL.g || !PL.list.length) return;
    const under = typeof UW !== 'undefined' && UW.on;
    PL.g.visible = !!under;
    const jy = player.jy || 0;
    if (under) {
      for (const p of PL.list) {
        if (!p.pearl.visible) continue;
        if (Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 1.9 && jy < p.y + 3) take(p);
      }
      return;
    }
    /* à la surface : des reflets montrent où plonger */
    PL.hintT -= dt; if (PL.hintT > 0 || !player.swim) return; PL.hintT = 0.5;
    for (const p of PL.list) if (p.pearl.visible && Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 9) sparks(V3(p.x, -0.6, p.z), 0xfff2d0, 3, 0.25);
  }
  HOOK.tick.push(dt => { if (S && W) pearlTick(dt || 0.016); });

  /* ---------- fenêtre ---------- */
  PANELS.b014 = {title: () => '🫧 Perles du lagon', html: () => {
    const o = X(), here = PL.list.filter(p => !p.pearl.visible).length;
    let h = '<div class="item"><b>Plonge chercher les perles !</b><small>Autour de chaque île, 6 huîtres brillent au fond de la mer (nouvelles chaque jour). Nage un peu au large, regarde les reflets à la surface, puis plonge avec Alt (▼ sur mobile). Attention : tu n’as que 20 secondes d’air ! Chaque huître te donne une petite bulle d’air en plus. Parfois, c’est une perle noire très rare.</small></div>';
    h += PL.list.length ? `<div class="item"><b>Ici aujourd’hui : ${here} / ${PL.list.length}</b><small>${here >= PL.list.length ? '✅ Tout ramassé sur cette île !' : 'Il reste des perles au fond.'}</small></div>` : '<div class="item"><small>Pas de mer ici. Va sur une île entourée d’eau.</small></div>';
    h += `<div class="item"><small>Perles ramassées : ${fmt(o.n || 0)} · Perles noires : ${fmt(o.noire || 0)}</small></div>`;
    return h;
  }};
  CMDS['/perles'] = () => openPanel('b014');
  CMDS['/perlesok'] = () => {
    if (!admin()) return;
    const o = X(); o.j = {day: today(), got: []}; persist();
    PL.list.forEach(p => { p.pearl.visible = true; p.gl.visible = true; });
    const p = PL.list[0]; if (!p) { log('Pas de mer ici.', '#ff9a8b'); return; }
    player.pos.set(p.x + 1, 0, p.z); player.diveY = p.y + 0.9; player.jy = p.y + 0.9; player.vy = 0;
    log('Huîtres remplies. Tu es au fond, à côté d’une perle.', '#9fdcff');
  };

  ACT_INFO['/perles'] = ['collection', '🫧 Perles du lagon', 'Plonge au fond de la mer (Alt ou ▼) près des îles pour ramasser les perles des huîtres. Air limité ! 6 huîtres par île et par jour, parfois une perle noire.'];
  ACTIVITIES.push(['🫧 Perles du lagon', '/perles']);
  HELP_EXTRA.push('<div class="item"><b>🫧 Perles du lagon</b><small>Autour des îles entourées d’eau, 6 huîtres brillent au fond (nouvelles chaque jour). Des reflets à la surface montrent où plonger. Plonge avec Alt (▼), touche l’huître pour prendre sa perle (+1 perle, et une bulle d’air). Remonte avant d’être à court d’air ! Les perles noires rapportent beaucoup d’argent.</small></div>');
  AIDE_EXTRA.push('🫧 Perles du lagon (/perles) : plonge en apnée pour ramasser les perles au fond de la mer');
  CMD_EXTRA.push(['Perles du lagon', '/perles', false], ['Perles : huîtres remplies + au fond (test)', '/perlesok', true]);
  ACH.push({id: 'b014_perles', name: 'Plongeur de perles', what: 'perles ramassées au fond', t: [1, 30, 150], title: 'Pêcheur de perles', get: () => (S && S.b014 ? S.b014.n || 0 : 0)});
})();
