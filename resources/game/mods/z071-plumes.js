/* ===== Brouillon 071 « Plumes d’oiseaux » : petites plumes brillantes à ramasser au sol dans chaque univers (/plumes) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b071');
  function P() {
    if (!S) return null;
    if (!S.b071 || typeof S.b071 !== 'object' || Array.isArray(S.b071)) S.b071 = {};
    const p = S.b071;
    ['got', 'rw', 'pick', 'titles'].forEach(k => { if (!p[k] || typeof p[k] !== 'object' || Array.isArray(p[k])) p[k] = {}; });
    return p;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const hud = () => { try { refreshHud(true); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const pNow = () => { const n = srvNow(); return n + parisOff(n); };
  const today = () => Math.floor(pNow() / 864e5);
  const lv = () => Math.max(1, (S && S.level) || 1);
  const rer = () => { if (panelOpen === 'b071') renderPanel(); };
  const outdoorOk = () => W && W.uni && UNIVERSES[W.uni] && !W.jeu && !W.interior && !W.arena && !W.tower && !W.boss && !W.depart;
  const bar = (pc, col) => `<div style="height:12px;border-radius:6px;background:#e3e0f5;overflow:hidden;border:2px solid var(--ink)"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, pc))}%;background:${col}"></i></div>`;
  function gold(n, why) { n = Math.round(n); S.gold += n; toast(`${why} +${fmt(n)} $`, '#ffd84a'); hud(); }
  function giveTitle(t) { const p = P(); if (!p.titles[t]) { p.titles[t] = 1; if (!S.title) S.title = t; } }

  /* ---------- les plumes : 30 sortes, réparties entre les univers ---------- */
  const NAMES = [
    ['Plume de geai bleu', 0x3f7fff], ['Plume de rouge-gorge', 0xff5a3a], ['Plume de canari', 0xffe04a], ['Plume de corbeau', 0x2a2a3a],
    ['Plume de paon', 0x1fbfa0], ['Plume de flamant', 0xff8ac0], ['Plume de chouette', 0xc8a070], ['Plume de colibri', 0x3fe08a],
    ['Plume de mouette', 0xf2f2f2], ['Plume de perroquet', 0x2fd84a], ['Plume d’aigle', 0x8b5a2b], ['Plume de pie', 0x5a6aa8],
    ['Plume de cygne', 0xffffff], ['Plume de martin-pêcheur', 0x1fa8ff], ['Plume de faisan', 0xd8702a], ['Plume de hibou des neiges', 0xe8f4ff],
    ['Plume de phénix', 0xff7a1a], ['Plume de griffon', 0xd8b040], ['Plume d’oiseau-lune', 0xbfd8ff], ['Plume d’oiseau des sables', 0xe0c080],
    ['Plume d’oiseau des abysses', 0x2a6ad8], ['Plume d’oiseau-tonnerre', 0xb48cff], ['Plume de comète', 0xff9a5a], ['Plume d’étoile', 0xfff6b0],
    ['Plume de nébuleuse', 0xd86cff], ['Plume d’aurore', 0x7affd8], ['Plume de cristal', 0x9fe8ff], ['Plume d’ombre', 0x4a3a6a],
    ['Plume arc-en-ciel', 0xffa0ff], ['Plume d’or pur', 0xffc933]
  ];
  let LIST = null;
  function feathers() {
    if (LIST) return LIST;
    const unis = Object.keys(UNIVERSES).filter(u => Object.values(WORLDS).some(w => w && w.uni === u && w.enemies));
    LIST = NAMES.map(([name, col], i) => ({k: 'f' + i, name, col, u: unis.length ? unis[i % unis.length] : 'origine'}));
    return LIST;
  }
  const featherOf = k => feathers().find(f => f.k === k);
  const UNI_RW = () => 12000 + lv() * 100, ALL_RW = 150000, PICK_RW = () => 150 + lv() * 8;

  function featherAdd(k, n) {
    const p = P(), f = featherOf(k); if (!f) return;
    const first = !(p.got[k] > 0); p.got[k] = (p.got[k] || 0) + (n || 1);
    if (first) toast(`🪶 Nouvelle plume dans ta collection : ${f.name} !`, '#7ee0a1');
    const row = feathers().filter(x => x.u === f.u);
    if (!p.rw[f.u] && row.every(x => p.got[x.k] > 0)) { p.rw[f.u] = 1; sfx('level'); gold(UNI_RW(), `🪶 Plumes de l’${UNIVERSES[f.u] ? UNIVERSES[f.u].name : f.u} complètes !`); }
    if (!p.rw.all && feathers().every(x => p.got[x.k] > 0)) { p.rw.all = 1; giveTitle('Ami des oiseaux'); gold(ALL_RW, '🪶 Toutes les plumes ! Titre « Ami des oiseaux »'); }
  }
  /* ramassée aujourd'hui ? (les plumes changent de place chaque jour) */
  function picked(key) { const p = P(), d = today(); if (p.pick.d !== d) p.pick = {d, k: {}}; return !!p.pick.k[key]; }
  function setPicked(key) { picked(key); P().pick.k[key] = 1; }
  function spotNear(rand, minR, maxR) {
    for (let i = 0; i < 30; i++) { const s = freeSpot(rand, minR, maxR, [{x: 0, z: 0, r: 9}]); if (Math.hypot(s.x, s.z) < edgeAt(s.x, s.z) - 3) return s; }
    return freeSpot(rand, minR, maxR);
  }

  /* ---------- une plume posée au sol : elle brille et tourne doucement ---------- */
  function featherMesh(col) {
    const g = new THREE.Group();
    const vane = SPH(0.22, col); vane.scale.set(0.35, 0.06, 1); vane.position.set(0, 0.12, 0.04); g.add(vane);
    const quill = CYL(0.012, 0.018, 0.55, 0xf2ead2, 5); quill.rotation.x = Math.PI / 2; quill.position.set(0, 0.13, 0); g.add(quill);
    const tip = SPH(0.07, 0xffffff, {basic: true}); tip.scale.set(0.6, 0.4, 1); tip.position.set(0, 0.14, 0.2); g.add(tip);
    g.rotation.z = 0.25;
    return g;
  }
  function worldFeathers(id) {
    const L = feathers().filter(f => f.u === W.uni); if (!L.length) return;
    const r = rng(strHash('b071:' + id + ':' + today()) % 2147483000 + 11), n = W.hub ? 1 : 3;
    for (let i = 0; i < n; i++) {
      const f = L[Math.floor(r() * L.length)], key = id + ':' + i, s = spotNear(r, 6, R - 4);
      if (picked(key)) continue;
      const pos = new THREE.Vector3(s.x, hAt(s.x, s.z), s.z);
      const g = new THREE.Group(); g.position.copy(pos); worldGroup.add(g);
      const m = featherMesh(f.col); g.add(m);
      const gl = glowSprite(f.col, 1.3); gl.position.y = 0.25; g.add(gl);
      animated.push(t => { m.rotation.y = t * 0.8 + i; m.position.y = 0.05 + Math.sin(t * 2 + i) * 0.04; gl.scale.setScalar(1 + Math.sin(t * 4 + i) * 0.3); });
      const it = {pos: pos.clone(), r: 2, label: 'Ramasser la plume 🪶 (touche E)', action: () => {
        if (picked(key)) return; setPicked(key);
        const ix = interactables.indexOf(it); if (ix >= 0) interactables.splice(ix, 1);
        if (g.parent) g.parent.remove(g);
        sparks(pos.clone().add(new THREE.Vector3(0, 0.4, 0)), f.col, 12, 0.35); sfx('item');
        featherAdd(f.k, 1); gold(PICK_RW(), `🪶 ${f.name} ramassée !`); save(); rer(); achCheck();
      }};
      interactables.push(it);
    }
  }

  /* ---------- panneau ---------- */
  PANELS.b071 = {
    title: () => '🪶 Plumes d’oiseaux',
    html: () => {
      const p = P(), L = feathers(), have = L.filter(f => p.got[f.k] > 0).length;
      let h = `<div class="item"><b>Plumes trouvées : ${have} / ${L.length}</b>${bar(have / L.length * 100, '#7ad8ff')}<small>De petites plumes brillantes tombent au sol dans les mondes de chaque univers (3 par monde, 1 sur les îles principales). Elles changent de place chaque jour. Approche-toi et appuie sur E. Univers complet : ${fmt(UNI_RW())} $ · toutes les plumes : ${fmt(ALL_RW)} $ et un titre.</small></div>`;
      [...new Set(L.map(f => f.u))].forEach(u => {
        const row = L.filter(f => f.u === u), n = row.filter(f => p.got[f.k] > 0).length;
        h += `<div class="item"><b>${esc(UNIVERSES[u] ? UNIVERSES[u].name : u)} · ${n} / ${row.length}${p.rw[u] ? ' ✓' : ''}</b><div class="row" style="gap:6px;flex-wrap:wrap">`;
        row.forEach(f => { const k = p.got[f.k] || 0, c = '#' + f.col.toString(16).padStart(6, '0'); h += `<div style="width:118px;border:2px solid ${k ? c : 'var(--ink)'};border-radius:10px;padding:4px;background:${k ? '#f4fbff' : '#fff'};text-align:center"><span style="font-size:22px;${k ? '' : 'filter:grayscale(1);opacity:.35'}">🪶</span><br><b style="font-size:12px">${k ? esc(f.name) : '???'}</b>${k ? `<br><small>× ${k}</small>` : ''}</div>`; });
        h += '</div></div>';
      });
      return h;
    }
  };
  CMDS['/plumes'] = () => openPanel('b071');
  CMDS['/plumesok'] = () => { if (!adminOk()) return; const u = W && W.uni; feathers().filter(f => f.u === u || !UNIVERSES[u]).forEach(f => featherAdd(f.k, 1)); save(); log('🪶 Plumes de cet univers ajoutées (test).', '#7ee0a1'); rer(); };
  CMDS['/plumesici'] = () => { if (!adminOk()) return; const p = P(); p.pick = {}; save(); if (!outdoorOk()) { log('Va dehors, dans un monde d’un univers.', '#ff9a8b'); return; } worldFeathers(worldId); log('🪶 Les plumes du jour sont revenues dans ce monde (test).', '#7ee0a1'); };

  HOOK.world.push(id => { if (!S || !outdoorOk()) return; try { worldFeathers(id); } catch (e) { console.warn('b071 plumes', e); } });

  HELP_EXTRA.push('<div class="item"><b>🪶 Plumes d’oiseaux</b><small>Dans les mondes de chaque univers, de petites plumes brillantes sont tombées au sol. Approche-toi et appuie sur E pour les ramasser. Elles changent de place chaque jour. Complète les plumes d’un univers pour une grosse récompense (/plumes).</small></div>');
  AIDE_EXTRA.push('🪶 Plumes (/plumes) : ramasse avec E les plumes brillantes au sol dans chaque univers');
  ACT_INFO['/plumes'] = ['collection', '🪶 Plumes d’oiseaux', 'Ramasse avec E les petites plumes brillantes au sol dans les mondes. Un univers complet donne une grosse récompense.'];
  ACTIVITIES.push(['🪶 Plumes d’oiseaux', '/plumes']);
  CMD_EXTRA.push(['Plumes d’oiseaux', '/plumes', false], ['Test : plumes de cet univers', '/plumesok', true], ['Test : faire revenir les plumes ici', '/plumesici', true]);
  ACH.push({id: 'b071', name: 'Ami des oiseaux', what: 'plumes différentes', t: [5, 15, 30], title: 'Ornithologue', get: () => { const p = P(); return p ? Object.keys(p.got).filter(k => p.got[k] > 0).length : 0; }});
  GIFT_KINDS.b071 = {label: '🪶 Plume d’oiseau', max: 20, list: () => feathers().map(f => [f.k, f.name]), name: k => '🪶 ' + ((featherOf(k) || {}).name || k), give: (k, n) => featherAdd(k, n)};
})();
