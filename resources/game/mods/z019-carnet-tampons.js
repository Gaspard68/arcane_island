/* Brouillon 019 : Carnet de tampons — un tampon à prendre sur chaque île principale ; grosse récompense quand le carnet est plein */
(() => {
  'use strict';

  /* ---------- outils ---------- */
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const add = (m, x, y, z, parent) => { m.position.set(x, y, z); (parent || worldGroup).add(m); return m; };
  const lvl = () => Math.max(1, Math.min(400, (S && S.level) || 1));
  const giveGold = n => { S.gold = (S.gold || 0) + n; refreshHud(true); };
  const edge = (x, z) => { try { return edgeAt(x, z); } catch (e) { void e; } return R; };
  const clearAt = (x, z, rad) => !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + rad)
    && !interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < rad + 2.5)
    && !portals.some(p => p.pos && Math.hypot(p.pos.x - x, p.pos.z - z) < rad + 3);
  function spotOn(seed, rMin, rMax, rad) {
    const h = strHash(seed + ':' + worldId), span = Math.max(1, Math.round(rMax - rMin));
    for (let k = 0; k < 90; k++) {
      const a = (h % 628) / 100 + k * 0.83, d = rMin + ((h >>> 3) + k * 7) % span, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.hypot(x, z) > edge(x, z) - 4) continue;
      if (z > R - 12 && Math.abs(x) < 6) continue;
      if (!clearAt(x, z, rad)) continue;
      return {x, z};
    }
    return null;
  }

  /* les îles principales : la ville de chaque univers + l'Île de départ */
  const MAIN = () => [...new Set(['ile_depart', ...Object.values(UNIVERSES).map(u => u && u.hub)])].filter(id => id && WORLDS[id]);
  const COLORS = [0xe0524a, 0x4a8fe0, 0x4ac27a, 0xe0b84a, 0xa06ae0, 0x4ad0d0, 0xe07ab8, 0x8a6a4a, 0x6a7ae0, 0xc2e04a];
  const colOf = id => COLORS[MAIN().indexOf(id) % COLORS.length];
  const hex = c => '#' + new THREE.Color(c).getHexString();

  SAVE_MAPS.push('b019');
  const X = () => { if (!S.b019 || typeof S.b019 !== 'object') S.b019 = {got: {}, done: false}; if (!S.b019.got) S.b019.got = {}; return S.b019; };
  const nGot = () => MAIN().filter(id => X().got[id]).length;

  HOOK.world.push(id => {
    if (!W || !MAIN().includes(id)) return;
    const p = spotOn('b019', W.depart ? 10 : 7, R - 6, 1.6); if (!p) return;
    const y0 = hAt(p.x, p.z), g = new THREE.Group(); g.position.set(p.x, y0, p.z); g.rotation.y = Math.atan2(-p.x, -p.z); worldGroup.add(g);
    add(CYL(0.12, 0.14, 1.5, 0x6b4a2e, 6), 0, 0.75, 0, g);
    add(B(1.1, 0.8, 0.7, 0xc9a06a), 0, 1.7, 0, g);
    const st = add(CYL(0.28, 0.28, 0.35, colOf(id), 10), 0, 2.3, 0, g);
    add(SPH(0.22, 0x3a2a1a, null, 8, 6), 0, 2.65, 0, g);
    const gl = add(glowSprite(colOf(id), 2.2), 0, 2.4, 0, g);
    animated.push(t => { const has = !!X().got[id]; gl.visible = !has; st.position.y = 2.3 + (has ? 0 : Math.abs(Math.sin(t * 2)) * 0.15); gl.scale.setScalar(2 + Math.sin(t * 3) * 0.3); });
    addLabel(g, 3.4, '📮 Tampon', 'portal');
    colliders.push({x: p.x, z: p.z, r: 0.5});
    interactables.push({pos: V3(p.x, 0, p.z), r: 2.2, secret: true, done: () => !!X().got[id],
      get label() { return X().got[id] ? 'Tampon déjà dans ton carnet ✅' : 'Prendre le tampon de cette île (E)'; }, action: () => stamp(id, p)});
  });

  function stamp(id, p) {
    const o = X(); if (o.got[id]) { openPanel('b019'); return; }
    o.got[id] = Date.now();
    const gold = 300 + lvl() * 20; giveGold(gold); sfx('item');
    sparks(V3(p.x, hAt(p.x, p.z) + 2.4, p.z), colOf(id), 16, 0.3);
    const n = nGot(), tot = MAIN().length;
    toast(`📮 Tampon de ${WORLDS[id].name} ! (${n}/${tot}) +${fmt(gold)} $`, hex(colOf(id)));
    if (n >= tot && !o.done) {
      o.done = true; const big = 20000 + lvl() * 500; giveGold(big); gainXp(500 + lvl() * 50);
      S.inv.potion = (S.inv.potion || 0) + 5; sfx('level');
      setTimeout(() => toast(`📒 Carnet plein ! Bravo, grand voyageur : +${fmt(big)} $ · +5 potions`, '#ffd84a'), 900);
    }
    persist(); achCheck(); openPanel('b019');
  }

  /* ---------- fenêtre ---------- */
  PANELS.b019 = {title: () => '📒 Carnet de tampons', html: () => {
    const o = X(), list = MAIN(), n = nGot();
    let h = `<div class="item"><b>Ton carnet : ${n} / ${list.length}</b><small>Sur chaque île principale (l’Île de départ et la grande ville de chaque univers), cherche la boîte aux lettres 📮 et prends le tampon (E). Quand le carnet est plein, tu gagnes une grosse récompense !</small></div>`;
    h += '<div class="bgrid">' + list.map(id => {
      const has = !!o.got[id], c = hex(colOf(id)), w = WORLDS[id];
      return `<div class="item" style="text-align:center"><div style="width:52px;height:52px;margin:0 auto 4px;border-radius:50%;border:3px dashed ${has ? c : '#bbb'};display:flex;align-items:center;justify-content:center;font-size:24px;background:${has ? c + '33' : '#f2f2f2'};transform:rotate(${has ? -12 : 0}deg)">${has ? '📮' : '❔'}</div><small>${esc(w.name)}${has ? '' : ` · niv. ${w.req || 1}`}</small></div>`;
    }).join('') + '</div>';
    h += `<div class="item"><small>${o.done ? '✅ Récompense du carnet plein déjà reçue.' : '🎁 Récompense du carnet plein : beaucoup d’argent, de l’XP et 5 potions.'}</small></div>`;
    return h;
  }};
  CMDS['/tampons'] = () => openPanel('b019');
  CMDS['/tamponsok'] = () => {
    if (!admin()) return;
    const o = X(), miss = MAIN().filter(id => !o.got[id]);
    if (miss.length > 1) { miss.slice(0, -1).forEach(id => { o.got[id] = Date.now(); }); o.done = false; persist(); log(`Tous les tampons sauf un : il te manque ${WORLDS[miss[miss.length - 1]].name}.`, '#9fdcff'); }
    else { o.got = {}; o.done = false; persist(); log('Carnet remis à zéro.', '#9fdcff'); }
    openPanel('b019');
  };

  ACT_INFO['/tampons'] = ['collection', '📒 Carnet de tampons', 'Prends le tampon 📮 de chaque île principale (Île de départ et villes des univers). Carnet plein = grosse récompense !'];
  ACTIVITIES.push(['📒 Carnet de tampons', '/tampons']);
  HELP_EXTRA.push('<div class="item"><b>📒 Carnet de tampons</b><small>L’Île de départ et la grande ville de chaque univers ont une boîte aux lettres 📮 avec un tampon. Approche-toi et appuie sur E pour le mettre dans ton carnet (/tampons). Chaque tampon donne un peu d’argent, et le carnet plein donne une grosse récompense.</small></div>');
  AIDE_EXTRA.push('📒 Carnet de tampons (/tampons) : un tampon par île principale, récompense quand le carnet est plein');
  CMD_EXTRA.push(['Carnet de tampons', '/tampons', false], ['Tampons : tous sauf un / remise à zéro (test)', '/tamponsok', true]);
  ACH.push({id: 'b019_tampons', name: 'Voyageur', what: 'tampons dans le carnet', t: [3, 10, 20], title: 'Grand voyageur', get: () => (S && S.b019 && S.b019.got ? Object.keys(S.b019.got).length : 0)});
})();
