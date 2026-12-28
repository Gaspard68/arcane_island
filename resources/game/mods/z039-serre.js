/* ===== Brouillon 039 : Serre — une serre sur la Base pour faire pousser des plantes rares toute l’année (/serre) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b039');
  const MIN = 60 * 1000, PRICE = 20000, BIG_PRICE = 25000, POTS = [6, 9];
  /* les plantes poussent même quand tu ne joues pas (heure du serveur) */
  const PLANTS = {
    fraise: {name: 'Fraisier', ico: '🍓', ms: 15 * MIN, price: 60, col: 0xff4d5e, give: () => { gardenS().crops.fraise = (gardenS().crops.fraise || 0) + 3; return '3 fraises (pour l’alchimie)'; }},
    herbe: {name: 'Herbe magique', ico: '🌿', ms: 20 * MIN, price: 80, col: 0x5fe08a, give: () => { gardenS().crops.herbe = (gardenS().crops.herbe || 0) + 2; return '2 herbes magiques (pour l’alchimie)'; }},
    lune: {name: 'Fleur de lune', ico: '🌸', ms: 45 * MIN, price: 200, col: 0xdff4ff, glow: 0x9fdcff, give: () => { gardenS().crops.lune = (gardenS().crops.lune || 0) + 1; return '1 fleur de lune (pour l’alchimie)'; }},
    orchidee: {name: 'Orchidée de serre', ico: '🌺', ms: 60 * MIN, price: 250, col: 0xd77aff, give: () => { const g = 500 + S.level * 6; S.gold += g; return `une orchidée vendue ${fmt(g)} $`; }},
    mandragore: {name: 'Mandragore', ico: '🥕', ms: 90 * MIN, price: 300, col: 0x8b6a3e, give: () => { S.inv.mpotion = (S.inv.mpotion || 0) + 2; try { renderHotbar(); } catch (e) { void e; } return '2 potions de mana (la mandragore crie : AAAH !)'; }},
    carnivore: {name: 'Plante carnivore', ico: '🪴', ms: 120 * MIN, price: 500, col: 0x3fa84a, give: () => { const g = 1200 + S.level * 10; S.gold += g; return `une plante carnivore vendue ${fmt(g)} $ à un collectionneur`; }},
    cristal: {name: 'Cactus de cristal', ico: '💎', ms: 180 * MIN, price: 600, col: 0x9ff0ff, glow: 0x5ff0ff, give: () => { S.res.cristalmine = (S.res.cristalmine || 0) + 3; return '3 cristaux'; }}
  };
  function D() {
    if (!S.b039 || typeof S.b039 !== 'object' || Array.isArray(S.b039)) S.b039 = {};
    const d = S.b039; d.lvl = Math.max(0, Math.min(2, +d.lvl || 0)); d.picked = +d.picked || 0;
    if (!Array.isArray(d.pots)) d.pots = [];
    while (d.pots.length < POTS[1]) d.pots.push(null);
    d.pots = d.pots.map(p => (p && PLANTS[p.k] ? p : null));
    if (!d.seen || typeof d.seen !== 'object' || Array.isArray(d.seen)) d.seen = {};
    return d;
  }
  const potsN = () => (D().lvl ? POTS[D().lvl - 1] : 0);
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const visiting = () => typeof MP !== 'undefined' && !!MP.visit;
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const btn = (act, k, txt, cls, dis) => `<button class="btn ${cls || ''}" data-act="${act}" data-k="${k}" ${dis ? 'disabled' : ''}>${txt}</button>`;
  const stage = p => (p ? Math.min(1, Math.max(0, (now() - p.t0) / PLANTS[p.k].ms)) : 0);
  const left = p => { const m = Math.max(0, Math.ceil((p.t0 + PLANTS[p.k].ms - now()) / MIN)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
  const rebuild = () => { if (!W || !W.baseIsle) return; const pos = player.pos.clone(), rot = player.rot; buildWorld(worldId); player.pos.copy(pos); player.rot = rot; };
  const pay = (n, what) => {
    if (visiting()) { toast('Tu es chez quelqu’un : retourne chez toi', '#ff9a8b'); return false; }
    if (S.gold < n) { toast(`Il te faut ${fmt(n)} $ pour ${what} (tu as ${fmt(Math.floor(S.gold))} $)`, '#ff9a8b'); sfx('error'); return false; }
    S.gold = Math.round((S.gold - n) * 100) / 100; sfx('coin'); refreshHud(true); return true;
  };
  const clearAt = (x, z, rad) => Math.hypot(x, z) < edgeAt(x, z) - rad - 3 && !(Math.abs(x) < 7 && z > R - 16)
    && !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + rad)
    && !interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < rad + 1.2)
    && !portals.some(p => p.pos && Math.hypot(p.pos.x - x, p.pos.z - z) < rad + 2.5);
  function spotNear(seed, cands, rad) {
    for (const [x, z] of cands) if (clearAt(x, z, rad)) return {x, z};
    const h = strHash(seed);
    for (let k = 0; k < 200; k++) { const a = (h % 628) / 100 + k * 0.77, d = 10 + (k * 1.7) % 26, x = Math.cos(a) * d, z = -11 + Math.sin(a) * d; if (clearAt(x, z, rad)) return {x, z}; }
    return null;
  }

  /* ---------- la serre sur la Base ---------- */
  let GH = null;
  function plantMesh(k) {
    const P0 = PLANTS[k], g = new THREE.Group();
    const st = CYL(0.03, 0.04, 0.5, 0x3f8a3f, 5); st.position.y = 0.25; g.add(st);
    const top = k === 'cristal' ? mesh(new THREE.OctahedronGeometry(0.18, 0), P0.col, {basic: true}) : k === 'carnivore' ? mesh(new THREE.ConeGeometry(0.16, 0.3, 6), P0.col) : SPH(0.15, P0.col);
    top.position.y = 0.55; g.add(top);
    [-1, 1].forEach(s => { const lf = SPH(0.09, 0x3f9a45); lf.scale.set(1.6, 0.3, 0.8); lf.position.set(s * 0.12, 0.3, 0); g.add(lf); });
    if (P0.glow) { const gl = glowSprite(P0.glow, 0.8); gl.position.y = 0.55; g.add(gl); }
    g.userData.top = top; return g;
  }
  function buildGreenhouse() {
    GH = null;
    const d = D(); if (!d.lvl || visiting()) return;
    const p = spotNear('b039', [[-10.5, -16], [11, -15.5], [-12, -10], [12.5, -9.5], [0, -22]], 3.6); if (!p) return;
    const y0 = hAt(p.x, p.z), g = new THREE.Group(); g.position.set(p.x, y0, p.z); g.rotation.y = Math.atan2(-p.x, -(p.z + 11)); worldGroup.add(g);
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    const Wd = 6, Dp = 4.4, Hh = 2.6;
    add(B(Wd + 0.2, 0.15, Dp + 0.2, 0x9a9aa6), 0, 0.07, 0);
    const glass = {transparent: true, opacity: 0.28, basic: true};
    add(B(Wd, Hh, 0.05, 0xcff6ff, glass), 0, Hh / 2, -Dp / 2); [-1, 1].forEach(s => add(B(0.05, Hh, Dp, 0xcff6ff, glass), s * Wd / 2, Hh / 2, 0));
    [-1, 1].forEach(s => add(B(Wd / 2 - 0.6, Hh, 0.05, 0xcff6ff, glass), s * (Wd / 4 + 0.3), Hh / 2, Dp / 2));
    [-1, 1].forEach(s => { const rf = add(B(Wd + 0.1, 0.05, Dp / 2 + 0.5, 0xcff6ff, glass), 0, Hh + 0.6, s * Dp / 4); rf.rotation.x = s * 0.5; });
    for (let i = 0; i <= 4; i++) { const x = -Wd / 2 + i * Wd / 4; [-1, 1].forEach(s => add(B(0.08, Hh, 0.08, 0xf2f2f2), x, Hh / 2, s * Dp / 2)); }
    add(B(Wd + 0.2, 0.08, 0.08, 0xf2f2f2), 0, Hh + 1.2, 0);
    /* deux longues tables avec les pots */
    [-1, 1].forEach(s => add(B(Wd - 1, 0.1, 1.1, 0x8b5a2b), 0, 0.8, s * 1.3));
    const n = potsN(), vis = [];
    for (let i = 0; i < n; i++) {
      const row = i % 2 ? 1 : -1, col = Math.floor(i / 2), x = -2 + col * (4 / Math.max(1, Math.ceil(n / 2) - 1)), z = row * 1.3;
      add(CYL(0.22, 0.17, 0.3, 0xc9774a, 8), x, 1.0, z);
      const pl = d.pots[i]; if (!pl) continue;
      const m = plantMesh(pl.k); m.position.set(x, 1.12, z); g.add(m); vis.push({m, pl});
    }
    /* petite brume chaude à l'intérieur */
    const mist = add(B(Wd - 0.4, 1.5, Dp - 0.4, 0xffffff, {transparent: true, opacity: 0.08, basic: true}), 0, 1.2, 0); mist.castShadow = false;
    let acc = 1;
    animated.push(t => { acc += 1 / 60; const upd = acc > 1; if (upd) acc = 0;
      vis.forEach((v, i) => { if (upd) { const st = stage(v.pl); v.m.scale.setScalar(0.3 + 0.7 * st); v.m.userData.top.visible = st >= 0.5; } v.m.rotation.y = Math.sin(t * 0.8 + i) * 0.2; }); });
    const cs = Math.cos(g.rotation.y), sn = Math.sin(g.rotation.y), wp = (lx, lz) => ({x: p.x + lx * cs + lz * sn, z: p.z - lx * sn + lz * cs});
    [-1.5, 1.5].forEach(lx => { const c = wp(lx, 0); colliders.push({x: c.x, z: c.z, r: 2.2}); });
    const door = wp(0, Dp / 2 + 0.9);
    addLabel(g, Hh + 2.0, `Serre<br><span style="font-size:11px">${vis.filter(v => stage(v.pl) >= 1).length} plante(s) à cueillir</span>`, 'portal');
    GH = {x: p.x, z: p.z};
    interactables.push({pos: new THREE.Vector3(door.x, 0, door.z), r: 2.0, label: 'Entrer dans la serre (plantes rares)', action: () => openPanel('b039')});
  }
  HOOK.world.push(() => { try { if (S && W && W.baseIsle) buildGreenhouse(); else GH = null; } catch (e) { console.warn('b039', e); } });

  /* ---------- menu ---------- */
  (window.APERCU = window.APERCU || {}).b039 = {D, build: buildGreenhouse, prix: PRICE};
  PANELS.b039 = {
    title: () => '🌱 Ta serre',
    html: () => {
      const d = D();
      let h = item('Des plantes rares toute l’année', 'Dans ta serre, il fait toujours chaud : les plantes rares y poussent en toute saison, même quand tu ne joues pas. Plante une graine dans un pot, attends, puis cueille-la !');
      if (!d.lvl) return h + `<div class="item"><b>Construire la serre</b><small>${POTS[0]} pots. Elle apparaît sur la Base, près de ta maison.</small>${btn('b039_buy', 1, `Construire (${fmt(PRICE)} $)`, 'green')}</div>`;
      const n = potsN(), ready = d.pots.slice(0, n).filter(p => p && stage(p) >= 1).length;
      if (ready) h += `<div class="item"><b>🌼 ${ready} plante${ready > 1 ? 's' : ''} prête${ready > 1 ? 's' : ''} !</b>${btn('b039_all', 0, 'Tout cueillir', 'green')}</div>`;
      h += '<div class="bgrid">' + d.pots.slice(0, n).map((p, i) => {
        if (!p) return `<div class="item"><b>Pot ${i + 1}</b><small>Vide</small><div class="row" style="gap:4px;flex-wrap:wrap">${Object.entries(PLANTS).map(([k, P0]) => btn('b039_plant', `${i}:${k}`, `${P0.ico} ${P0.name} <small>(${fmt(P0.price)} $)</small>`, 'alt')).join('')}</div></div>`;
        const P0 = PLANTS[p.k], st = stage(p);
        return `<div class="item"><b>${P0.ico} ${P0.name}</b><small>${st >= 1 ? 'Prête à cueillir !' : `Pousse… ${Math.floor(st * 100)} % (encore ${left(p)})`}</small>${st >= 1 ? btn('b039_pick', i, 'Cueillir', 'green') : ''}</div>`;
      }).join('') + '</div>';
      h += item('Ce que donnent les plantes', Object.values(PLANTS).map(P0 => `${P0.ico} ${P0.name} : ${Math.round(P0.ms / MIN)} min`).join(' · '));
      if (d.lvl < 2) h += `<div class="item"><b>Agrandir la serre</b><small>${POTS[1]} pots au lieu de ${POTS[0]}.</small>${btn('b039_buy', 2, `Agrandir (${fmt(BIG_PRICE)} $)`, 'alt')}</div>`;
      h += item('Ta collection', `${Object.keys(d.seen).length} / ${Object.keys(PLANTS).length} plantes déjà cueillies · ${d.picked} récoltes`);
      return h;
    }
  };
  const rer = () => { if (panelOpen === 'b039') { const pb = document.getElementById('panelBody'), sc = pb ? pb.scrollTop : 0; renderPanel(); if (pb) pb.scrollTop = sc; } };
  ACTS.b039_buy = b => {
    const d = D(), lv = +b.dataset.k; if (lv !== d.lvl + 1) return;
    if (!pay(lv === 1 ? PRICE : BIG_PRICE, lv === 1 ? 'la serre' : 'agrandir la serre')) return;
    d.lvl = lv; save(); toast(lv === 1 ? '🌱 Ta serre est construite sur la Base !' : '🌱 Ta serre est plus grande : 9 pots !', '#7ee0a1'); rebuild(); rer();
  };
  ACTS.b039_plant = b => {
    const d = D(), [is, k] = String(b.dataset.k).split(':'), i = +is, P0 = PLANTS[k];
    if (!P0 || i < 0 || i >= potsN() || d.pots[i]) return;
    if (!pay(P0.price, 'cette graine')) return;
    d.pots[i] = {k, t0: now()}; save(); sfx('item'); toast(`🌱 ${P0.name} plantée ! Prête dans ${left(d.pots[i])}.`, '#7ee081'); rebuild(); rer();
  };
  function pick(i, quiet) {
    const d = D(), p = d.pots[i]; if (!p || stage(p) < 1 || visiting()) return null;
    const got = PLANTS[p.k].give(); d.pots[i] = null; d.picked++; d.seen[p.k] = 1;
    if (!quiet) { sfx('item'); toast(`🌼 Tu as cueilli : ${got}`, '#7ee0a1'); }
    return got;
  }
  ACTS.b039_pick = b => { if (pick(+b.dataset.k)) { refreshHud(true); save(); rebuild(); rer(); try { achCheck(); } catch (e) { void e; } } };
  ACTS.b039_all = () => {
    const got = []; for (let i = 0; i < potsN(); i++) { const g = pick(i, true); if (g) got.push(g); }
    if (!got.length) return; sfx('item'); toast(`🌼 Récolte : ${got.join(', ')}`, '#7ee0a1'); refreshHud(true); save(); rebuild(); rer(); try { achCheck(); } catch (e) { void e; }
  };

  CMDS['/serre'] = () => openPanel('b039');
  CMDS['/serreok'] = () => { if (!adminOk()) return; const d = D(); d.lvl = 2; d.pots.forEach(p => { if (p) p.t0 = now() - 1e9; }); save(); log('Serre : grande serre construite, toutes les plantes sont prêtes.', '#7ee0a1'); rebuild(); };
  ACT_INFO['/serre'] = ['collection', '🌱 Serre', 'Construis une serre sur la Base : fais pousser des plantes rares toute l’année (ingrédients d’alchimie, orchidées, cristaux…), même quand tu ne joues pas.'];
  ACTIVITIES.push(['🌱 Serre', '/serre']);
  HELP_EXTRA.push('<div class="item"><b>🌱 Serre (/serre)</b><small>Achète une serre pour ta Base. Plante des graines dans les pots (fraisier, herbe magique, fleur de lune, orchidée, mandragore, plante carnivore, cactus de cristal). Elles poussent même quand tu ne joues pas. Reviens les cueillir : ingrédients d’alchimie, potions, cristaux ou argent !</small></div>');
  AIDE_EXTRA.push('🌱 Serre (/serre) : fais pousser des plantes rares toute l’année sur ta Base');
  CMD_EXTRA.push(['Serre', '/serre', false], ['Serre : grande serre et tout prêt', '/serreok', true]);
  ACH.push({id: 'b039_serre', name: 'Main verte', what: 'plantes cueillies dans ta serre', t: [5, 50, 250], title: 'Main Verte', get: () => (S && S.b039 ? +S.b039.picked || 0 : 0)});
})();
