/* Brouillon 23 : Menuiserie — fabrique tes meubles avec ton bois (S.res.bois) et pose-les dans les pièces de ta maison */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const arr = v => Array.isArray(v) ? v : Object.values(v || {});
  SAVE_MAPS.push('b023');
  const M = () => { S.b023 = Object.assign({inv: {}, placed: {}, made: 0}, obj(S.b023)); S.b023.inv = obj(S.b023.inv); S.b023.placed = obj(S.b023.placed); return S.b023; };
  const MAX_ROOM = 4;
  const myHouse = () => { try { return inMyHouse() && !(typeof MP !== 'undefined' && MP.visit && !window.__visitBuild); } catch (e) { return false; } };

  /* bois = coût en bois, gold = argent ; seat : on peut s’asseoir dessus (sitAt du jeu) */
  const WOOD = 0x9b6a3b, DARK = 0x6b4a2e;
  const FURN = {
    tabouret: {name: 'Tabouret', ico: '🪑', bois: 10, gold: 100, seat: 0.62, r: 0.45},
    banc: {name: 'Banc', ico: '🪑', bois: 25, gold: 300, seat: 0.62, r: 0.9},
    tablebasse: {name: 'Table basse', ico: '🟫', bois: 30, gold: 400, r: 0.8},
    etagere: {name: 'Étagère à livres', ico: '📚', bois: 45, gold: 800, r: 0.8},
    horloge: {name: 'Horloge comtoise', ico: '🕰️', bois: 60, gold: 1500, r: 0.5},
    cheval: {name: 'Cheval à bascule', ico: '🐴', bois: 50, gold: 1200, r: 0.7},
    coffre: {name: 'Coffre sculpté', ico: '🧰', bois: 80, gold: 2500, r: 0.6}
  };
  function furnMesh(k) {
    const g = new THREE.Group(), a = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    if (k === 'tabouret') { a(CYL(0.35, 0.35, 0.1, WOOD, 10), 0, 0.6, 0); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => a(B(0.07, 0.6, 0.07, DARK), x * 0.2, 0.3, z * 0.2)); }
    else if (k === 'banc') { a(B(1.8, 0.1, 0.5, WOOD), 0, 0.6, 0); a(B(1.8, 0.5, 0.08, WOOD), 0, 0.9, -0.22); [-0.8, 0.8].forEach(x => a(B(0.1, 0.6, 0.45, DARK), x, 0.3, 0)); }
    else if (k === 'tablebasse') { a(B(1.4, 0.1, 0.9, WOOD), 0, 0.5, 0); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => a(B(0.1, 0.5, 0.1, DARK), x * 0.6, 0.25, z * 0.38)); a(CYL(0.1, 0.12, 0.2, 0xf2ead2, 8), 0.3, 0.65, 0); }
    else if (k === 'etagere') { a(B(1.4, 2, 0.4, DARK), 0, 1, 0); for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) a(B(0.18, 0.4, 0.25, [0xc0392b, 0x2f5fa8, 0x3f8a5a, 0xffc933, 0x7b3fbf][(r + i) % 5]), -0.45 + i * 0.22, 0.42 + r * 0.6, 0.08); }
    else if (k === 'horloge') {
      a(B(0.7, 2.2, 0.45, DARK), 0, 1.1, 0); a(CYL(0.26, 0.26, 0.05, 0xf2ead2, 16), 0, 1.75, 0.24).rotation.x = Math.PI / 2;
      const hand = a(B(0.03, 0.2, 0.02, 0x1d1d28), 0, 1.75, 0.28), pend = a(SPH(0.09, 0xffc933), 0, 0.9, 0.24);
      animated.push(t => { hand.rotation.z = -t * 0.5; pend.position.x = Math.sin(t * 3) * 0.15; });
    }
    else if (k === 'cheval') {
      const top = new THREE.Group(); g.add(top);
      const b = (m, x, y, z) => { m.position.set(x, y, z); top.add(m); return m; };
      [-1, 1].forEach(s => { const r = b(new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.04, 5, 16, Math.PI), new THREE.MeshLambertMaterial({color: DARK})), 0, 0.62, s * 0.22); r.rotation.z = Math.PI; });
      b(B(0.9, 0.35, 0.3, 0xf2ead2), 0, 0.8, 0); b(B(0.25, 0.5, 0.25, 0xf2ead2), 0.45, 1.05, 0); b(B(0.35, 0.22, 0.22, 0xf2ead2), 0.6, 1.25, 0);
      b(B(0.1, 0.4, 0.1, 0xc0392b), 0.35, 1.15, 0); b(B(0.12, 0.3, 0.12, 0xc0392b), -0.5, 0.85, 0);
      animated.push(t => { top.rotation.z = Math.sin(t * 2) * 0.12; });
    }
    else if (k === 'coffre') { a(B(1.1, 0.6, 0.65, WOOD), 0, 0.3, 0); a(B(1.12, 0.22, 0.67, DARK), 0, 0.7, 0); a(B(0.15, 0.18, 0.05, 0xffc933), 0, 0.55, 0.34); [-0.45, 0.45].forEach(x => a(B(0.06, 0.82, 0.68, 0xffc933), x, 0.42, 0)); }
    return g;
  }
  const canMake = F => (S.res.bois || 0) >= F.bois && S.gold >= F.gold;

  PANELS.b023 = {
    title: () => '🪚 Menuiserie',
    html: () => {
      const m = M(), here = myHouse() ? arr(m.placed[worldId]) : null, inv = Object.entries(m.inv).filter(([k, n]) => n > 0 && FURN[k]);
      let h = item(`🪵 Ton bois : ${fmt(S.res.bois || 0)} · ${fmt(m.made)} meuble(s) fabriqué(s)`, `Fabrique tes propres meubles avec le bois que tu coupes (/bucheron), puis pose-les dans les pièces de ta maison : jusqu’à ${MAX_ROOM} par pièce. Tu peux t’asseoir sur les tabourets et les bancs !`);
      h += '<b>Fabriquer</b><div class="bgrid">' + Object.entries(FURN).map(([k, F]) => `<div class="item"><b>${F.ico} ${F.name}</b><small>${F.bois} bois · ${fmt(F.gold)} $ · tu en as ${m.inv[k] || 0}</small>${canMake(F) ? btn('b023_make', 'Fabriquer', ` data-k="${k}"`, 'green') : '<small style="color:#ff9a8b">Il te manque du bois ou de l’argent</small>'}</div>`).join('') + '</div>';
      if (here) {
        h += item(`🏠 Cette pièce : ${here.length} / ${MAX_ROOM} meubles faits main`, here.length ? here.map((k, i) => `${FURN[k] ? FURN[k].ico + ' ' + FURN[k].name : k} ${btn('b023_take', 'Ranger', ` data-k="${i}"`, 'alt')}`).join('<br>') : 'Aucun meuble fait main ici.');
        if (here.length < MAX_ROOM && inv.length) h += row(inv.map(([k, n]) => btn('b023_put', `Poser : ${FURN[k].ico} ${FURN[k].name} (${n})`, ` data-k="${k}"`, 'green')).join(''));
      } else h += item('🏠 Poser tes meubles', 'Entre dans ta maison (n’importe quelle pièce, même les étages) et ouvre /menuiserie pour poser tes meubles.');
      return h;
    }
  };
  ACTS.b023_make = b => {
    const k = b.dataset.k, F = FURN[k]; if (!F) return;
    if (!canMake(F)) { toast('Il te manque du bois ou de l’argent', '#ff9a8b'); sfx('error', 0.2); return; }
    const m = M(); S.res.bois -= F.bois; S.gold -= F.gold; m.inv[k] = (+m.inv[k] || 0) + 1; m.made++;
    sfx('heavy', 0.3); toast(`🪚 Tu as fabriqué : ${F.name} !`, '#7ee0a1'); persist(); renderPanel(); refreshHud(true); achCheck();
  };
  ACTS.b023_put = b => {
    const k = b.dataset.k, m = M(); if (!myHouse() || !FURN[k] || !(m.inv[k] > 0)) return;
    const L = m.placed[worldId] = arr(m.placed[worldId]); if (L.length >= MAX_ROOM) { toast('Cette pièce est pleine', '#ff9a8b'); return; }
    m.inv[k]--; L.push(k); sfx('item', 0.3); persist(); rebuild(); renderPanel();
    if (lastMiss) toast('Pas assez de place libre dans cette pièce : enlève un autre meuble pour voir celui-ci.', '#ff9a8b');
  };
  ACTS.b023_take = b => {
    const m = M(), L = arr(m.placed[worldId]), i = +b.dataset.k; if (!myHouse() || !L[i]) return;
    const k = L.splice(i, 1)[0]; m.placed[worldId] = L; m.inv[k] = (+m.inv[k] || 0) + 1; persist(); rebuild(); renderPanel();
  };
  function rebuild() { if (!W) return; const pos = player.pos.clone(), rot = player.rot; buildWorld(worldId); player.pos.copy(pos); player.rot = rot; }

  /* ================= Pose dans la pièce : on cherche une place libre (loin des meubles du jeu et des portes) ================= */
  const SPOTS = [[-4.6, -4.4], [4.6, -4.4], [-5.4, -1.2], [5.4, -1.2], [-5.2, 2], [5.2, 2], [-1.8, -4.6], [1.8, -4.6], [-4.4, 4.6], [4.4, 4.6], [-2.4, 1.6], [2.4, 1.6]];
  let lastMiss = false;
  HOOK.world.push(id => {
    lastMiss = false;
    try {
      if (!S || !S.b023 || !myHouse()) return; const L = arr(M().placed[id]); if (!L.length) return;
      const doors = (typeof ROOM_DOORS === 'object' && W && ROOM_DOORS[W.room]) || [];
      L.forEach(k => {
        const F = FURN[k]; if (!F) return;
        const sp = SPOTS.find(([x, z]) => !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 1) + F.r + 0.3)
          && !interactables.some(o => o.pos && Math.hypot(o.pos.x - x, o.pos.z - z) < 1.4) && !doors.some(d => Math.hypot(d.x - x, d.z - z) < 2));
        if (!sp) { lastMiss = true; return; }
        const [x, z] = sp, rot = Math.atan2(-x, -z), g = furnMesh(k); g.position.set(x, 0, z); g.rotation.y = rot; worldGroup.add(g);
        colliders.push({x, z, r: F.r});
        if (F.seat && typeof sitAt === 'function') {
          const ax = x + Math.sin(rot) * 1.1, az = z + Math.cos(rot) * 1.1;
          interactables.push({pos: new THREE.Vector3(ax, 0, az), r: 1.4, label: `S’asseoir sur le ${F.name.toLowerCase()}`, action: () => sitAt(x, z, rot, F.seat, false)});
        }
      });
    } catch (e) { console.warn('menuiserie maison', e); }
  });

  CMDS['/menuiserie'] = () => openPanel('b023');
  CMDS['/menuiserieok'] = () => { if (!admin()) return; S.res.bois = (S.res.bois || 0) + 500; S.gold += 10000; persist(); openPanel('b023'); log('Admin : +500 bois et +10 000 $ pour la menuiserie.', '#c9bfff'); };

  ACT_INFO['/menuiserie'] = ['collection', '🪚 Menuiserie', 'Avec ton bois, fabrique tabourets, bancs, tables, étagères, horloges, chevaux à bascule et coffres, puis pose-les dans les pièces de ta maison.'];
  ACTIVITIES.push(['🪚 Menuiserie', '/menuiserie']);
  HELP_EXTRA.push(item('🪚 Menuiserie', `Fabrique ${Object.keys(FURN).length} meubles avec ton bois (de 10 à 80 bois). Entre dans ta maison et ouvre /menuiserie pour les poser : ${MAX_ROOM} par pièce, ils se placent tout seuls dans un coin libre. Assieds-toi sur les tabourets et les bancs avec E. (/menuiserie)`));
  AIDE_EXTRA.push('🪚 Menuiserie (/menuiserie) : fabrique des meubles avec ton bois et pose-les chez toi');
  CMD_EXTRA.push(['Menuiserie', '/menuiserie', false], ['Menuiserie : +500 bois', '/menuiserieok', true]);
  ACH.push({id: 'b023', name: 'Menuisier', what: 'meubles fabriqués', t: [3, 15, 50], title: 'Maître menuisier', get: () => (S.b023 && +S.b023.made) || 0});
  GIFT_KINDS.b023 = {label: '🪚 Meubles faits main', max: 20, list: () => Object.entries(FURN).map(([k, F]) => [k, F.ico + ' ' + F.name]), name: k => FURN[k] ? FURN[k].name : k, give: (k, n) => { if (!FURN[k]) return; const m = M(); m.inv[k] = (+m.inv[k] || 0) + n; }};
})();
