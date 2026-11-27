/* ===== Module « collection2 » : herbier, insectes, maîtrise des monstres, fossiles et coquillages, défis photo, calendrier de connexion, monstres de la nuit ===== */
(() => {
  'use strict';

  /* ---------- sauvegarde ---------- */
  SAVE_MAPS.push('c2');
  const MAPS = ['herb', 'herbRw', 'ins', 'insRw', 'mast', 'fos', 'fosRw', 'nuit', 'ph', 'cal', 'pick', 'titles'];
  function C() {
    if (!S) return null;
    if (!S.c2 || typeof S.c2 !== 'object' || Array.isArray(S.c2)) S.c2 = {};
    const c = S.c2;
    MAPS.forEach(k => { if (!c[k] || typeof c[k] !== 'object' || Array.isArray(c[k])) c[k] = {}; });
    return c;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const hud = () => { try { refreshHud(true); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const pNow = () => { const n = srvNow(); return n + parisOff(n); };
  const today = () => Math.floor(pNow() / 864e5);
  const lv = () => Math.max(1, (S && S.level) || 1);
  const rer = name => { if (panelOpen === name) renderPanel(); };
  const night = () => { try { return nightAmount(); } catch (e) { return 0; } };
  const outdoorOk = () => W && W.uni && UNIVERSES[W.uni] && !W.interior && !W.arena && !W.tower && !W.boss && !W.depart;
  const bar = (pc, col) => `<div style="height:12px;border-radius:6px;background:#e3e0f5;overflow:hidden;border:2px solid var(--ink)"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, pc))}%;background:${col}"></i></div>`;
  const pickW = (list, r) => { let tot = 0; list.forEach(x => { tot += x.w; }); let v = r() * tot; for (const x of list) { if (v < x.w) return x; v -= x.w; } return list[list.length - 1]; };
  function giveTitle(t) { const c = C(); if (!c.titles[t]) { c.titles[t] = 1; if (!S.title) S.title = t; } }
  function gold(n, why) { n = Math.round(n); S.gold += n; toast(`${why} +${fmt(n)} $`, '#ffd84a'); hud(); }
  /* ce qui a déjà été ramassé aujourd'hui dans ce monde (plantes, monticules) */
  function picked(key) { const c = C(), d = today(); if (c.pick.d !== d) { c.pick = {d, k: {}}; } return !!c.pick.k[key]; }
  function setPicked(key) { const c = C(); picked(key); c.pick.k[key] = 1; }
  const groundPos = (x, z) => new THREE.Vector3(x, hAt(x, z), z);
  function spotNear(rand, minR, maxR) {
    for (let i = 0; i < 30; i++) {
      const p = freeSpot(rand, minR, maxR, [{x: 0, z: 0, r: 9}]);
      if (Math.hypot(p.x, p.z) < edgeAt(p.x, p.z) - 3) return p;
    }
    return freeSpot(rand, minR, maxR);
  }

  /* =========================================================
     38. HERBIER (/herbier) : plantes rares qui brillent
     ========================================================= */
  const PLANT_NAMES = [
    ['Trèfle d’argent', 0xd8e6ff], ['Rose de lune', 0xff9ad9], ['Lys d’étoile', 0xfff1a8], ['Fougère dorée', 0xffc933],
    ['Mousse de cristal', 0x9fe8ff], ['Orchidée de feu', 0xff7a3d], ['Champignon lumineux', 0x7ee0a1], ['Tulipe des vents', 0xb48cff],
    ['Pavot de rêve', 0xff5a7a], ['Chardon bleu', 0x5a8cff], ['Lotus d’aurore', 0xffb3e6], ['Menthe glacée', 0xbfffe8],
    ['Racine de soleil', 0xffd84a], ['Bambou de jade', 0x3fbf7a], ['Fleur de cendre', 0xa0a0b8], ['Clochette des fées', 0xff9ad9],
    ['Algue d’or', 0xe0c040], ['Cactus étoilé', 0x8ad35a], ['Violette d’ombre', 0x8a3ad8], ['Sauge du ciel', 0x9fdcff],
    ['Iris d’orage', 0x7b6cff], ['Marguerite géante', 0xffffff], ['Bourgeon de comète', 0xff8a3d], ['Saphir des prés', 0x2f6fd8],
    ['Pétale de nébuleuse', 0xd86cff], ['Lierre de rubis', 0xd8304a], ['Jacinthe de perle', 0xf2ead2], ['Edelweiss de givre', 0xe8f8ff],
    ['Coquelicot de lave', 0xff3d1a], ['Fleur arc-en-ciel', 0xffa0ff]
  ];
  let PLANTS = null;
  function plants() {
    if (PLANTS) return PLANTS;
    const unis = Object.keys(UNIVERSES).filter(u => Object.values(WORLDS).some(w => w && w.uni === u && w.enemies));
    PLANTS = PLANT_NAMES.map(([name, col], i) => ({k: 'p' + i, name, col, u: unis.length ? unis[i % unis.length] : 'origine'}));
    return PLANTS;
  }
  const plantOf = k => plants().find(p => p.k === k);
  const HERB_UNI_RW = () => 15000 + lv() * 100, HERB_ALL_RW = 150000;
  function herbAdd(k, n) {
    const c = C(), p = plantOf(k); if (!p) return;
    const first = !(c.herb[k] > 0); c.herb[k] = (c.herb[k] || 0) + (n || 1);
    if (first) toast(`🌿 Nouvelle plante dans ton herbier : ${p.name} !`, '#7ee0a1');
    const row = plants().filter(x => x.u === p.u);
    if (!c.herbRw[p.u] && row.every(x => c.herb[x.k] > 0)) { c.herbRw[p.u] = 1; sfx('level'); gold(HERB_UNI_RW(), `🌿 Herbier ${UNIVERSES[p.u] ? UNIVERSES[p.u].name : p.u} complet !`); }
    if (!c.herbRw.all && plants().every(x => c.herb[x.k] > 0)) { c.herbRw.all = 1; giveTitle('Grand botaniste'); gold(HERB_ALL_RW, '🌿 Herbier entier complet ! Titre « Grand botaniste »'); }
  }
  function herbWorld(id) {
    const L = plants().filter(p => p.u === W.uni); if (!L.length) return;
    const r = rng(strHash('herb:' + id + ':' + today()) % 2147483000 + 7), n = W.hub ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const p = L[Math.floor(r() * L.length)], key = 'h:' + id + ':' + i, s = spotNear(r, 8, R - 4);
      if (picked(key)) continue;
      const g = new THREE.Group(); g.position.copy(groundPos(s.x, s.z)); worldGroup.add(g);
      const stem = CYL(0.04, 0.06, 0.6, 0x3f8a3a, 6); stem.position.y = 0.3; g.add(stem);
      const fl = SPH(0.17, p.col); fl.position.y = 0.66; g.add(fl);
      [-1, 1].forEach(k => { const lf = SPH(0.11, 0x4fae4a); lf.scale.set(1.4, 0.3, 0.7); lf.position.set(k * 0.14, 0.3, 0); g.add(lf); });
      const gl = glowSprite(p.col, 1.6); gl.position.y = 0.66; g.add(gl);
      animated.push(t => { gl.scale.setScalar(1.3 + Math.sin(t * 3 + i) * 0.35); g.rotation.y = t * 0.6; });
      const it = {pos: groundPos(s.x, s.z), r: 2.2, label: `Cueillir : ${p.name} 🌿 (touche E)`, action: () => {
        if (picked(key)) return; setPicked(key);
        const ix = interactables.indexOf(it); if (ix >= 0) interactables.splice(ix, 1);
        if (g.parent) g.parent.remove(g);
        sparks(g.position.clone().add(new THREE.Vector3(0, 0.6, 0)), p.col, 14, 0.4); sfx('item');
        herbAdd(p.k, 1); gold(200 + lv() * 10, `🌿 ${p.name} cueillie !`); save(); rer('c2_herbier'); achCheck();
      }};
      interactables.push(it);
    }
  }
  PANELS.c2_herbier = {
    title: () => '🌿 Herbier',
    html: () => {
      const c = C(), L = plants(), have = L.filter(p => c.herb[p.k] > 0).length;
      let h = `<div class="item"><b>Plantes trouvées : ${have} / ${L.length}</b>${bar(have / L.length * 100, '#7ee081')}<small>Des plantes rares qui brillent poussent dans les mondes de chaque univers (elles changent chaque jour). Approche-toi et appuie sur E pour les cueillir. Univers complet : ${fmt(HERB_UNI_RW())} $ · herbier entier : ${fmt(HERB_ALL_RW)} $ et un titre.</small></div>`;
      const unis = [...new Set(L.map(p => p.u))];
      unis.forEach(u => {
        const row = L.filter(p => p.u === u), n = row.filter(p => c.herb[p.k] > 0).length;
        h += `<div class="item"><b>${esc(UNIVERSES[u] ? UNIVERSES[u].name : u)} · ${n} / ${row.length}${c.herbRw[u] ? ' ✓' : ''}</b><div class="row" style="gap:6px;flex-wrap:wrap">`;
        row.forEach(p => { const k = c.herb[p.k] || 0; h += `<div style="width:118px;border:2px solid ${k ? '#3f8a3a' : 'var(--ink)'};border-radius:10px;padding:4px;background:${k ? '#e8ffe4' : '#fff'};text-align:center"><span style="font-size:22px">${k ? '🌸' : '❔'}</span><br><b style="font-size:11px">${k ? esc(p.name) : '???'}</b>${k ? `<br><small>× ${k}</small>` : ''}</div>`; });
        h += '</div></div>';
      });
      return h;
    }
  };
  CMDS['/herbier'] = () => openPanel('c2_herbier');
  CMDS['/herbierok'] = () => { if (!adminOk()) return; const u = W && W.uni; plants().filter(p => p.u === u || !u).forEach(p => herbAdd(p.k, 1)); save(); log('🌿 Plantes de cet univers ajoutées.', '#7ee0a1'); rer('c2_herbier'); };

  /* =========================================================
     39. INSECTES (/insectes) : filet à papillons
     ========================================================= */
  const NET_PRICE = 2500;
  const INSECTS = [
    ['papillon', 'Papillon bleu', '🦋', 0x5a8cff, 'jour', 10], ['papillon_j', 'Papillon citron', '🦋', 0xffe066, 'jour', 10], ['papillon_m', 'Monarque', '🦋', 0xff8a3d, 'jour', 7],
    ['papillon_r', 'Papillon rose', '🦋', 0xff9ad9, 'jour', 7], ['machaon', 'Machaon', '🦋', 0xfff1a8, 'jour', 4], ['morpho', 'Morpho géant', '🦋', 0x2fa8ff, 'jour', 2],
    ['coccinelle', 'Coccinelle', '🐞', 0xff3d3d, 'jour', 10], ['abeille', 'Abeille', '🐝', 0xffc933, 'jour', 9], ['bourdon', 'Bourdon', '🐝', 0xd8a030, 'jour', 6],
    ['libellule', 'Libellule', '🪰', 0x3fd8c8, 'jour', 7], ['sauterelle', 'Sauterelle', '🦗', 0x7ee081, 'jour', 8], ['scarabee', 'Scarabée doré', '🪲', 0xffd84a, 'jour', 2],
    ['cigale', 'Cigale', '🦗', 0x9b7653, 'jour', 6], ['mante', 'Mante religieuse', '🦗', 0x5fd35a, 'jour', 3], ['papillon_arc', 'Papillon arc-en-ciel', '🦋', 0xffa0ff, 'jour', 1],
    ['luciole', 'Luciole', '✨', 0xeaff7a, 'nuit', 10], ['luciole_b', 'Luciole bleue', '✨', 0x7ad8ff, 'nuit', 6], ['phalene', 'Phalène', '🦋', 0xc8b8a0, 'nuit', 8],
    ['sphinx', 'Sphinx de nuit', '🦋', 0x8a6ad8, 'nuit', 5], ['grillon', 'Grillon', '🦗', 0x6b4a2e, 'nuit', 8], ['luna', 'Papillon lune', '🦋', 0xbfffd8, 'nuit', 3],
    ['cafard', 'Cafard des ombres', '🪳', 0x5a3a2a, 'nuit', 5], ['luciole_or', 'Luciole d’or', '✨', 0xffd84a, 'nuit', 1], ['etoile', 'Insecte étoile', '🌟', 0xffffff, 'nuit', 1]
  ].map(([k, name, ico, col, when, w]) => ({k, name, ico, col, when, w}));
  const insOf = k => INSECTS.find(x => x.k === k);
  const INS_STEP = 6, INS_STEP_RW = () => 8000 + lv() * 60, INS_ALL_RW = 120000;
  const IN = {list: [], t: 0};
  function insAdd(k, n) {
    const c = C(), x = insOf(k); if (!x) return;
    const first = !(c.ins[k] > 0); c.ins[k] = (c.ins[k] || 0) + (n || 1);
    if (first) toast(`${x.ico} Nouvel insecte dans ton album : ${x.name} !`, '#7ee0a1');
    const got = INSECTS.filter(y => c.ins[y.k] > 0).length;
    for (let s = INS_STEP; s <= INSECTS.length; s += INS_STEP) if (got >= s && !c.insRw['s' + s]) { c.insRw['s' + s] = 1; gold(INS_STEP_RW(), `🦋 ${s} insectes différents !`); }
    if (got >= INSECTS.length && !c.insRw.all) { c.insRw.all = 1; giveTitle('Roi des insectes'); gold(INS_ALL_RW, '🦋 Album d’insectes complet ! Titre « Roi des insectes »'); }
  }
  function insRemove(b) {
    const i = IN.list.indexOf(b); if (i >= 0) IN.list.splice(i, 1);
    const j = interactables.indexOf(b.it); if (j >= 0) interactables.splice(j, 1);
    if (b.g.parent) b.g.parent.remove(b.g);
  }
  function insSpawn() {
    const nt = night() > 0.5, pool = INSECTS.filter(x => (x.when === 'nuit') === nt), x = pickW(pool, Math.random), s = spotNear(Math.random, 8, R - 4);
    const g = new THREE.Group(); worldGroup.add(g);
    const body = SPH(0.08, 0x2a2a30); body.scale.set(1, 1, 2.2); g.add(body);
    const wings = [-1, 1].map(k => { const w = B(0.28, 0.02, 0.2, x.col); w.position.x = k * 0.15; g.add(w); return w; });
    if (x.when === 'nuit' || x.w <= 2) { const gl = glowSprite(x.col, 0.9); g.add(gl); }
    const b = {g, x, wings, hx: s.x, hz: s.z, a: Math.random() * 6.28, t: Math.random() * 10, wg: worldGroup};
    g.position.set(s.x, hAt(s.x, s.z) + 0.8, s.z);
    b.it = {pos: groundPos(s.x, s.z), r: 2.2, get label() { return C() && C().filet ? `Attraper : ${x.name} ${x.ico} (touche E)` : `${x.ico} ${x.name} : il te faut un filet (/insectes)`; }, action: () => insCatch(b)};
    interactables.push(b.it); IN.list.push(b);
  }
  function insCatch(b) {
    const c = C();
    if (!c.filet) { toast('Il te faut un filet à papillons : achète-le dans /insectes', '#ff9a8b'); sfx('error'); return; }
    if (Math.random() < 0.15) { toast(`${b.x.ico} Raté ! Il s’est envolé…`, '#ffb36b'); b.a += 2; b.hx += Math.cos(b.a) * 4; b.hz += Math.sin(b.a) * 4; return; }
    sparks(b.g.position.clone(), b.x.col, 10, 0.3); sfx('item'); insRemove(b);
    insAdd(b.x.k, 1); gold(250 + lv() * 12 * (b.x.w <= 2 ? 4 : 1), `${b.x.ico} ${b.x.name} attrapé !`);
    save(); rer('c2_insectes'); achCheck();
  }
  function insTick(dt) {
    IN.list = IN.list.filter(b => b.wg === worldGroup);
    if (!outdoorOk()) return;
    IN.t -= dt; if (IN.t <= 0) { IN.t = 25; if (IN.list.length < 4) insSpawn(); }
    IN.list.forEach(b => {
      b.t += dt; b.a += dt * (0.6 + Math.sin(b.t * 0.7) * 0.8);
      const x = b.hx + Math.cos(b.a) * 2.2, z = b.hz + Math.sin(b.a * 1.3) * 2.2, y = hAt(x, z) + 0.7 + Math.sin(b.t * 2.3) * 0.35;
      b.g.position.set(x, y, z); b.g.rotation.y = -b.a; b.it.pos.set(x, y - 0.8, z);
      const f = Math.sin(b.t * 28) * 0.9; b.wings[0].rotation.z = f; b.wings[1].rotation.z = -f;
    });
  }
  PANELS.c2_insectes = {
    title: () => '🦋 Insectes',
    html: () => {
      const c = C(), got = INSECTS.filter(x => c.ins[x.k] > 0).length;
      let h = `<div class="item"><b>Insectes attrapés : ${got} / ${INSECTS.length}</b>${bar(got / INSECTS.length * 100, '#ff9ad9')}<small>Des insectes volent près du sol dans les mondes. Le jour : papillons, abeilles… La nuit : lucioles, phalènes… Approche-toi et appuie sur E avec ton filet. Tous les ${INS_STEP} insectes différents : ${fmt(INS_STEP_RW())} $ · album complet : ${fmt(INS_ALL_RW)} $ et un titre.</small></div>`;
      h += c.filet ? '<div class="item"><b>🥅 Tu as un filet à papillons</b></div>' : `<div class="item"><b>🥅 Filet à papillons</b><small>Indispensable pour attraper les insectes.</small><button class="btn green" data-act="c2_filet">Acheter (${fmt(NET_PRICE)} $)</button></div>`;
      ['jour', 'nuit'].forEach(when => {
        h += `<div class="item"><b>${when === 'jour' ? '☀️ Insectes du jour' : '🌙 Insectes de la nuit'}</b><div class="row" style="gap:6px;flex-wrap:wrap">`;
        INSECTS.filter(x => x.when === when).forEach(x => { const k = c.ins[x.k] || 0; h += `<div style="width:110px;border:2px solid ${k ? '#d86cb0' : 'var(--ink)'};border-radius:10px;padding:4px;background:${k ? '#ffeefa' : '#fff'};text-align:center"><span style="font-size:22px">${k ? x.ico : '❔'}</span><br><b style="font-size:11px">${k ? esc(x.name) : '???'}</b><br><small>${k ? '× ' + k : x.w <= 2 ? 'très rare' : x.w <= 5 ? 'rare' : ''}</small></div>`; });
        h += '</div></div>';
      });
      return h;
    }
  };
  ACTS.c2_filet = () => {
    const c = C(); if (c.filet) return;
    if (S.gold < NET_PRICE) { toast('Pas assez d’argent pour le filet', '#ff9a8b'); sfx('error'); return; }
    S.gold -= NET_PRICE; c.filet = 1; sfx('coin'); toast('🥅 Tu as un filet à papillons !', '#7ee0a1'); hud(); save(); renderPanel();
  };
  CMDS['/insectes'] = () => openPanel('c2_insectes');
  CMDS['/insecteok'] = () => { if (!adminOk()) return; const c = C(); c.filet = 1; if (outdoorOk()) { for (let i = 0; i < 3; i++) insSpawn(); } const x = INSECTS[Math.floor(Math.random() * INSECTS.length)]; insAdd(x.k, 1); save(); log('🦋 Filet donné, 3 insectes apparus et ' + x.name + ' ajouté.', '#7ee0a1'); rer('c2_insectes'); };

  /* =========================================================
     40. MAÎTRISE DES MONSTRES (/maitrise)
     ========================================================= */
  const MAST_N = 100, MAST_RW = () => 5000 + lv() * 50;
  let KINDS = null;
  function kinds() {
    if (KINDS) return KINDS;
    const seen = {}; KINDS = [];
    Object.values(WORLDS).forEach(w => { if (!w || !w.enemies) return; [...w.enemies, ...Object.keys(w.extra || {})].forEach(k => { if (ENEMIES[k] && !seen[k]) { seen[k] = 1; KINDS.push(k); } }); });
    return KINDS;
  }
  const mastered = k => !!(C() && C().mast[k]);
  function mastCheck(k) {
    const c = C(); if (!k || c.mast[k] || huntN(k) < MAST_N || !ENEMIES[k]) return;
    c.mast[k] = 1; sfx('level');
    gold(MAST_RW(), `⭐ Maîtrise : ${ENEMIES[k].name} ! +10 % de dégâts contre eux.`);
    const n = Object.keys(c.mast).length; if (n >= 10) giveTitle('Maître chasseur');
  }
  PANELS.c2_maitrise = {
    title: () => '⭐ Maîtrise des monstres',
    html: () => {
      kinds().forEach(mastCheck); save();
      const c = C(), L = kinds(), done = L.filter(k => c.mast[k]);
      let h = `<div class="item"><b>Étoiles de maîtrise : ${done.length} / ${L.length}</b>${bar(done.length / L.length * 100, '#ffc933')}<small>Bats ${MAST_N} monstres d’une même sorte pour gagner une étoile : +10 % de dégâts contre cette sorte pour toujours, et ${fmt(MAST_RW())} $.</small></div>`;
      if (done.length) h += `<div class="item"><b>⭐ Maîtrisés</b><div class="row" style="gap:6px;flex-wrap:wrap">${done.map(k => `<span class="btn alt" style="padding:3px 8px;cursor:default">⭐ ${esc(ENEMIES[k].name)}</span>`).join('')}</div></div>`;
      const run = L.filter(k => !c.mast[k]).map(k => [k, huntN(k)]).sort((a, b) => b[1] - a[1]).slice(0, 40);
      h += '<div class="item"><b>En cours</b>';
      run.forEach(([k, n]) => { h += `<div style="margin:4px 0"><small>${esc(ENEMIES[k].name)} : ${fmt(n)} / ${MAST_N}</small>${bar(n / MAST_N * 100, '#7b6cff')}</div>`; });
      h += '</div>';
      return h;
    }
  };
  CMDS['/maitrise'] = () => openPanel('c2_maitrise');
  CMDS['/maitriseok'] = () => {
    if (!adminOk()) return;
    const L = W && W.enemies ? W.enemies.filter(k => ENEMIES[k]) : [];
    if (!L.length) { log('Va dans un monde avec des monstres.', '#ff9a8b'); return; }
    const c = C(); L.forEach(k => { if (!c.mast[k]) { c.mast[k] = 1; toast(`⭐ Maîtrise (test) : ${ENEMIES[k].name}`, '#ffc933'); } }); save(); rer('c2_maitrise');
  };

  /* =========================================================
     41. FOSSILES ET COQUILLAGES (/fossiles)
     ========================================================= */
  const SHELLS = ['Coquille Saint-Jacques', 'Bigorneau', 'Conque rose', 'Moule bleue', 'Coque', 'Étoile de mer', 'Oursin', 'Nautile', 'Cauri', 'Coquille spirale', 'Dent de requin', 'Perle de sable']
    .map((name, i) => ({k: 's' + i, name, ico: i === 5 ? '⭐' : i === 6 ? '🟣' : i === 10 ? '🦷' : i === 11 ? '⚪' : '🐚', w: i >= 9 ? 2 : 6, type: 'coquillage'}));
  const FOSSILS = ['Ammonite', 'Trilobite', 'Dent de T-Rex', 'Griffe de raptor', 'Os de mammouth', 'Feuille fossile', 'Œuf de dinosaure', 'Crâne de tricératops', 'Plume d’archéoptéryx', 'Ambre avec moustique']
    .map((name, i) => ({k: 'f' + i, name, ico: i === 5 ? '🍂' : i === 6 ? '🥚' : i === 9 ? '🟠' : '🦴', w: i >= 6 ? 1 : 3, type: 'fossile'}));
  const FOS_ALL = [...SHELLS, ...FOSSILS];
  const fosOf = k => FOS_ALL.find(x => x.k === k);
  const FOS_RW = {coquillage: 25000, fossile: 50000};
  function fosAdd(k, n) {
    const c = C(), x = fosOf(k); if (!x) return;
    const first = !(c.fos[k] > 0); c.fos[k] = (c.fos[k] || 0) + (n || 1);
    if (first) toast(`${x.ico} Nouveau ${x.type} : ${x.name} !`, '#7ee0a1');
    [['coquillage', SHELLS], ['fossile', FOSSILS]].forEach(([t, L]) => {
      if (!c.fosRw[t] && L.every(y => c.fos[y.k] > 0)) { c.fosRw[t] = 1; sfx('level'); gold(FOS_RW[t], t === 'fossile' ? '🦴 Tous les fossiles trouvés !' : '🐚 Tous les coquillages trouvés !'); }
    });
    if (c.fosRw.coquillage && c.fosRw.fossile && !c.fosRw.all) { c.fosRw.all = 1; giveTitle('Paléontologue'); toast('🏅 Titre « Paléontologue » !', '#ffd84a'); }
  }
  function fosWorld(id) {
    const T = THEMES[W.theme] || {}; if (T.space || T.sky2) return;
    const r = rng(strHash('fos:' + id + ':' + today()) % 2147483000 + 11), n = W.uni === 'sable' || W.uni === 'pirate' || W.uni === 'dino' ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const key = 'f:' + id + ':' + i; if (picked(key)) continue;
      let x = 0, z = 0, ok = false;
      for (let j = 0; j < 30 && !ok; j++) { const a = r() * 6.283, d = edgeR(a) - 1.4; x = Math.cos(a) * d; z = Math.sin(a) * d; ok = !colliders.some(c2 => Math.hypot(c2.x - x, c2.z - z) < c2.r + 1.2) && Math.hypot(x, z) > 10; }
      if (!ok) continue;
      const g = new THREE.Group(); g.position.copy(groundPos(x, z)); worldGroup.add(g);
      const m = SPH(0.55, T.sand || 0xe8d6a0); m.scale.set(1, 0.4, 1); m.position.y = 0.05; g.add(m);
      const peek = SPH(0.1, 0xf2ead2); peek.position.set(0.2, 0.25, 0.1); g.add(peek);
      const it = {pos: groundPos(x, z), r: 2.2, label: 'Creuser le petit tas de sable ⛏️ (touche E)', action: () => {
        if (picked(key)) return; setPicked(key);
        const ix = interactables.indexOf(it); if (ix >= 0) interactables.splice(ix, 1);
        if (g.parent) g.parent.remove(g); puff(x, z, T.sand || 0xe8d6a0); sfx('hit', 0.3);
        const f = pickW(Math.random() < 0.7 ? SHELLS : FOSSILS, Math.random);
        fosAdd(f.k, 1); gold((f.type === 'fossile' ? 500 : 200) + lv() * 10, `${f.ico} ${f.name} trouvé !`); save(); rer('c2_fossiles'); achCheck();
      }};
      interactables.push(it);
    }
  }
  PANELS.c2_fossiles = {
    title: () => '🐚 Fossiles et coquillages',
    html: () => {
      const c = C(), got = FOS_ALL.filter(x => c.fos[x.k] > 0).length;
      let h = `<div class="item"><b>Trouvailles : ${got} / ${FOS_ALL.length}</b>${bar(got / FOS_ALL.length * 100, '#e0b060')}<small>De petits tas de sable se cachent sur les plages, au bord des îles (plus nombreux dans les univers des Sables, des Pirates et Préhistorique). Appuie sur E pour creuser. Tous les coquillages : ${fmt(FOS_RW.coquillage)} $ · tous les fossiles : ${fmt(FOS_RW.fossile)} $ · les deux : un titre.</small></div>`;
      [['🐚 Coquillages', SHELLS, 'coquillage'], ['🦴 Fossiles', FOSSILS, 'fossile']].forEach(([t, L, kk]) => {
        const n = L.filter(x => c.fos[x.k] > 0).length;
        h += `<div class="item"><b>${t} · ${n} / ${L.length}${c.fosRw[kk] ? ' ✓' : ''}</b><div class="row" style="gap:6px;flex-wrap:wrap">`;
        L.forEach(x => { const k = c.fos[x.k] || 0; h += `<div style="width:110px;border:2px solid ${k ? '#c08a30' : 'var(--ink)'};border-radius:10px;padding:4px;background:${k ? '#fff4dc' : '#fff'};text-align:center"><span style="font-size:22px">${k ? x.ico : '❔'}</span><br><b style="font-size:11px">${k ? esc(x.name) : '???'}</b>${k ? `<br><small>× ${k}</small>` : ''}</div>`; });
        h += '</div></div>';
      });
      return h;
    }
  };
  CMDS['/fossiles'] = () => openPanel('c2_fossiles');
  CMDS['/fossileok'] = () => { if (!adminOk()) return; const f = FOS_ALL[Math.floor(Math.random() * FOS_ALL.length)]; fosAdd(f.k, 1); const c = C(); c.pick = {d: today(), k: {}}; save(); log('🐚 ' + f.name + ' ajouté. Les tas de sable reviendront au prochain voyage.', '#7ee0a1'); rer('c2_fossiles'); };

  /* =========================================================
     42. DÉFIS PHOTO (/defisphoto) avec le mode photo (Y)
     ========================================================= */
  const PH_RW = () => 3000 + lv() * 60, PH_BONUS = () => 10000 + lv() * 100;
  function phDefis() {
    const d = today(), r = rng(strHash('photo:' + d) % 2147483000 + 5);
    const ws = Object.entries(WORLDS).filter(([, w]) => w && w.enemies && w.uni && !w.boss && !w.arena && !w.tower && (w.req || 1) <= Math.max(5, lv()));
    const all = ws.length ? ws : Object.entries(WORLDS).filter(([, w]) => w && w.enemies);
    const w1 = all[Math.floor(r() * all.length)], ks = (w1[1].enemies || []).filter(k => ENEMIES[k] && !ENEMIES[k].boss);
    const kind = ks.length ? ks[Math.floor(r() * ks.length)] : kinds()[0];
    const w2 = all[Math.floor(r() * all.length)];
    return [
      {t: 'monstre', k: kind, txt: `Photographie un ${ENEMIES[kind] ? ENEMIES[kind].name : kind} (${w1[1].name})`},
      {t: 'lieu', k: w2[0], txt: `Prends une photo dans ce lieu : ${w2[1].name}`},
      {t: 'dore', k: '', txt: 'Photographie un monstre doré ✨'}
    ];
  }
  function phState() { const c = C(), d = today(); if (c.ph.d !== d) c.ph = {d, done: {}}; return c.ph; }
  const FR = new THREE.Frustum(), FM = new THREE.Matrix4(), TV = new THREE.Vector3();
  function onScreen(e) {
    if (!e || e.dead || !e.g || !e.g.visible) return false;
    TV.set(e.pos.x, e.pos.y + (e.def.h || 1) * (e.def.size || 1) * 0.5, e.pos.z);
    return camera.position.distanceTo(TV) < 40 && FR.containsPoint(TV);
  }
  function phSeen() {
    camera.updateMatrixWorld(); FM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); FR.setFromProjectionMatrix(FM);
    return phDefis().map(df => df.t === 'lieu' ? worldId === df.k : df.t === 'monstre' ? enemies.some(e => e.kind === df.k && onScreen(e)) : enemies.some(e => e.gold != null && onScreen(e)));
  }
  const PHS = {on: false, last: null};
  function phDone(seen) {
    if (!seen || !S) return;
    const st = phState(), L = phDefis(); let any = false;
    L.forEach((df, i) => { if (seen[i] && !st.done[i]) { st.done[i] = 1; any = true; sfx('coin'); gold(PH_RW(), `📸 Défi photo réussi : ${df.txt} !`); } });
    if (any && L.every((df, i) => st.done[i]) && !st.bonus) { st.bonus = 1; C().phTot = (C().phTot || 0) + 1; gold(PH_BONUS(), '📸 Les 3 défis photo du jour sont réussis !'); }
    if (any) { save(); rer('c2_defisphoto'); achCheck(); }
  }
  function phTick() {
    const on = document.body.classList.contains('mj-photo');
    if (on) { try { PHS.last = phSeen(); } catch (e) { PHS.last = null; } }
    else if (PHS.on) { phDone(PHS.last); PHS.last = null; }
    PHS.on = on;
  }
  /* le bouton « Prendre la photo » du mode photo */
  document.addEventListener('click', ev => {
    const t = ev.target; if (!t || !t.closest || !t.closest('#mj_photoBar [data-a="shot"]')) return;
    try { phDone(phSeen()); } catch (e) { void e; }
  }, true);
  window.addEventListener('keydown', ev => {
    if (!document.body.classList.contains('mj-photo') || ev.repeat) return;
    if (ev.key === ' ' || ev.key === 'Enter') { try { phDone(phSeen()); } catch (e) { void e; } }
  }, true);
  PANELS.c2_defisphoto = {
    title: () => '📸 Défis photo',
    html: () => {
      const st = phState(), L = phDefis();
      let h = `<div class="item"><b>3 défis par jour</b><small>Ouvre le mode photo (touche Y ou /photo), vise la cible pour qu’elle soit bien à l’écran, puis prends la photo (ou quitte le mode photo). Chaque défi : ${fmt(PH_RW())} $ · les 3 : ${fmt(PH_BONUS())} $ en plus. Nouveaux défis chaque jour.</small></div>`;
      L.forEach((df, i) => { h += `<div class="item"><b>${st.done[i] ? '✅' : '📷'} ${esc(df.txt)}</b></div>`; });
      h += '<button class="btn" data-act="c2_photo">📷 Ouvrir le mode photo</button>';
      return h;
    }
  };
  ACTS.c2_photo = () => { closePanel(); if (CMDS['/photo']) CMDS['/photo']('', []); };
  CMDS['/defisphoto'] = () => openPanel('c2_defisphoto');
  CMDS['/defisphotook'] = () => { if (!adminOk()) return; phDone([true, true, true]); log('📸 Défis photo du jour réussis (test).', '#7ee0a1'); };

  /* =========================================================
     52. CALENDRIER DE CONNEXION (/calendrier) : 28 cadeaux
     ========================================================= */
  const CAL_N = 28;
  function calGift(d) {
    const m = 1 + lv() / 40;
    if (d === CAL_N) return {gold: Math.round(60000 * m), potion: 10, mpotion: 10, egg: 'gold', txt: 'Le grand cadeau !'};
    const g = {gold: Math.round((800 + d * 350) * m)};
    if (d % 7 === 0) { g.potion = 3; g.mpotion = 3; }
    if (d === 14) g.egg = 'normal';
    return g;
  }
  const giftTxt = g => [fmt(g.gold) + ' $', g.potion ? g.potion + ' potions' : '', g.mpotion ? g.mpotion + ' potions de mana' : '', g.egg === 'gold' ? 'un œuf doré' : g.egg ? 'un œuf' : ''].filter(Boolean).join(' · ');
  const calCan = () => { const c = C(); return c.cal.last !== today(); };
  function calClaim() {
    const c = C(); if (!calCan()) { toast('Tu as déjà ouvert le cadeau du jour. Reviens demain !', '#ff9a8b'); return; }
    const d = ((c.cal.n || 0) % CAL_N) + 1, g = calGift(d);
    c.cal.last = today(); c.cal.n = d >= CAL_N ? 0 : d; c.cal.tot = (c.cal.tot || 0) + 1;
    S.gold += g.gold; if (g.potion) S.inv.potion = (S.inv.potion || 0) + g.potion; if (g.mpotion) S.inv.mpotion = (S.inv.mpotion || 0) + g.mpotion;
    if (g.egg) { const us = Object.keys(PET_UNI || {}); try { eggGive(us.length ? us[Math.floor(Math.random() * us.length)] : 'origine', g.egg === 'gold'); } catch (e) { void e; } }
    if (d >= CAL_N) { c.cal.cycles = (c.cal.cycles || 0) + 1; giveTitle('Fidèle d’Arcane'); sfx('level'); }
    else sfx('chest');
    toast(`🎁 Jour ${d} : ${giftTxt(g)}`, '#ffd84a'); hud(); save(); renderPanel(); achCheck();
  }
  PANELS.c2_calendrier = {
    title: () => '🎁 Calendrier de connexion',
    html: () => {
      const c = C(), n = c.cal.n || 0, can = calCan(), next = (n % CAL_N) + 1;
      let h = `<div class="item"><b>Un cadeau par jour où tu joues</b><small>Pas besoin de jouer tous les jours d’affilée : chaque jour où tu te connectes, tu ouvres la case suivante. Les cadeaux grossissent, et le jour ${CAL_N} c’est le grand cadeau ! Ensuite, le calendrier recommence.</small>${can ? `<button class="btn green" data-act="c2_cal">🎁 Ouvrir le cadeau du jour ${next}</button>` : '<small>✅ Cadeau du jour ouvert. Reviens demain !</small>'}</div>`;
      h += '<div class="bgrid" style="grid-template-columns:repeat(7,1fr)">';
      for (let d = 1; d <= CAL_N; d++) {
        const done = d <= n, nx = d === next && can, g = calGift(d);
        h += `<div title="${esc(giftTxt(g))}" style="border:2px solid ${nx ? '#3f8a5a' : 'var(--ink)'};border-radius:8px;padding:3px;text-align:center;background:${done ? '#e3e0f5' : nx ? '#e8ffe4' : d === CAL_N ? '#fff1c4' : '#fff'}"><b style="font-size:11px">${d}</b><br><span style="font-size:18px">${done ? '✅' : d === CAL_N ? '👑' : g.egg ? '🥚' : g.potion ? '🧪' : '🎁'}</span><br><small style="font-size:9px">${fmt(g.gold)} $</small></div>`;
      }
      h += '</div>';
      if (c.cal.cycles) h += `<small>Calendriers terminés : ${c.cal.cycles}</small>`;
      return h;
    }
  };
  ACTS.c2_cal = () => calClaim();
  CMDS['/calendrier'] = () => openPanel('c2_calendrier');
  CMDS['/calendrierok'] = () => { if (!adminOk()) return; C().cal.last = -1; save(); log('🎁 Tu peux rouvrir un cadeau du calendrier (test).', '#7ee0a1'); rer('c2_calendrier'); };

  /* =========================================================
     53. MONSTRES DE LA NUIT (/monstresnuit)
     ========================================================= */
  const NT = {t: 8};
  function nightMake(e) {
    e.nuit = true; e.spawned = true;
    const base = e.def; e.def = Object.assign({}, base, {name: '🌙 ' + base.name + ' de la nuit'});
    e.maxHp = Math.round(e.maxHp * 2); e.hp = e.maxHp; e.dmg = Math.round(e.dmg * 1.3); e.level += 3;
    const map = new Map(), dark = new THREE.Color(0x2a1446);
    e.g.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const one = m => { if (!map.has(m)) { const c2 = m.clone(); if (c2.color) c2.color.multiplyScalar(0.35).lerp(dark, 0.35); if (c2.emissive) c2.emissive.setHex(0x1a0830); map.set(m, c2); } return map.get(m); };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
    });
    if (e.mats) e.mats = e.mats.map(m => map.get(m) || m);
    const h = (base.h || 1) * 0.72;
    [-1, 1].forEach(k => { const s = glowSprite(0xff3d5a, 0.35); s.position.set(k * 0.16, h, 0.42); e.g.add(s); });
    const aura = glowSprite(0x7b4ad1, 2.2); aura.position.y = h * 0.6; aura.material.opacity = 0.45; e.g.add(aura);
    updateEnemyLabel(e); if (e.nmEl) e.nmEl.style.color = '#c9a8ff';
  }
  function nightSpawn(force) {
    if (!outdoorOk() || !W.enemies) return null;
    const L = W.enemies.filter(k => ENEMIES[k] && !ENEMIES[k].boss && !ENEMIES[k].miniboss); if (!L.length) return null;
    const e = spawnMonster(L[Math.floor(Math.random() * L.length)]); if (!e) return null;
    nightMake(e);
    if (force) { const a = player.rot || 0, x = player.pos.x + Math.sin(a) * 8, z = player.pos.z + Math.cos(a) * 8; e.pos.set(x, hAt(x, z), z); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos); }
    toast(`🌙 Un ${e.def.name} rôde dans la nuit…`, '#c9a8ff');
    return e;
  }
  function nightTick(dt) {
    NT.t -= dt; if (NT.t > 0) return; NT.t = 20;
    const alive = enemies.filter(e => e.nuit && !e.dead);
    if (night() < 0.2) { alive.forEach(e => { puff(e.pos.x, e.pos.z, 0x2a1446); enemySilentDeath(e, 1e9); }); return; }
    if (night() > 0.6 && alive.length < 2 && Math.random() < 0.35) nightSpawn(false);
  }
  HOOK.gold.push(e => (e && e.nuit ? 3 : 1));
  HOOK.xp.push(e => (e && e.nuit ? 3 : 1));
  HOOK.hit.push(e => (e && e.kind && mastered(e.kind) ? 1.1 : 1));
  HOOK.kill.push(e => {
    if (!e || !S) return;
    try { mastCheck(e.kind); } catch (er) { void er; }
    if (e.nuit) {
      const c = C(), first = !c.nuit[e.kind]; c.nuit[e.kind] = (c.nuit[e.kind] || 0) + 1; c.nuitTot = (c.nuitTot || 0) + 1;
      if (first) gold(2000 + lv() * 40, `🌙 Nouveau monstre de la nuit : ${ENEMIES[e.kind] ? ENEMIES[e.kind].name : e.kind} !`);
      else toast('🌙 Monstre de la nuit vaincu ! Récompenses ×3', '#c9a8ff');
      if (Math.random() < 0.2) { S.inv.potion = (S.inv.potion || 0) + 1; toast('🌙 Il laisse tomber une potion', '#c9a8ff'); }
      save(); rer('c2_nuit');
    }
    achCheck();
  });
  PANELS.c2_nuit = {
    title: () => '🌙 Monstres de la nuit',
    html: () => {
      const c = C(), L = kinds().filter(k => !ENEMIES[k].boss && !ENEMIES[k].miniboss), got = L.filter(k => c.nuit[k]);
      const nt = night() > 0.6;
      let h = `<div class="item"><b>${nt ? '🌙 C’est la nuit : ils rôdent !' : '☀️ C’est le jour : ils dorment…'}</b><small>La nuit, des monstres sombres aux yeux qui brillent apparaissent dans les mondes. Ils sont plus forts mais donnent 3 fois plus d’argent et d’expérience. Chaque nouvelle sorte vaincue : ${fmt(2000 + lv() * 40)} $. Ils disparaissent au lever du jour.</small></div>`;
      h += `<div class="item"><b>Bestiaire de la nuit : ${got.length} / ${L.length}</b>${bar(got.length / L.length * 100, '#7b4ad1')}<div class="row" style="gap:6px;flex-wrap:wrap">`;
      h += got.length ? got.map(k => `<span class="btn alt" style="padding:3px 8px;cursor:default">🌙 ${esc(ENEMIES[k].name)} × ${c.nuit[k]}</span>`).join('') : '<small>Aucun pour l’instant.</small>';
      h += '</div></div>';
      return h;
    }
  };
  CMDS['/monstresnuit'] = () => openPanel('c2_nuit');
  CMDS['/monstresnuitok'] = () => { if (!adminOk()) return; if (!nightSpawn(true)) log('Va dehors, dans un monde avec des monstres.', '#ff9a8b'); };

  /* ---------- branchements au jeu ---------- */
  HOOK.world.push(id => {
    IN.list = []; IN.t = 3; NT.t = 6;
    if (!S || !outdoorOk()) return;
    try { herbWorld(id); } catch (e) { console.warn('collection2 herbier', e); }
    try { fosWorld(id); } catch (e) { console.warn('collection2 fossiles', e); }
    try { for (let i = 0; i < 2; i++) insSpawn(); } catch (e) { console.warn('collection2 insectes', e); }
  });
  HOOK.tick.push(dt => {
    if (!S) return;
    try { insTick(dt); } catch (e) { console.warn('collection2 insectes', e); }
    try { nightTick(dt); } catch (e) { console.warn('collection2 nuit', e); }
    try { phTick(); } catch (e) { void e; }
  });
  HOOK.start.push(() => { setTimeout(() => { if (S && calCan()) toast('🎁 Ton cadeau du jour t’attend : tape /calendrier', '#ffd84a'); }, 4000); });

  /* ---------- aide, activités, commandes ---------- */
  HELP_EXTRA.push(
    '<div class="item"><b>🌿 Herbier</b><small>Des plantes rares qui brillent poussent dans les mondes (elles changent chaque jour). Approche-toi et appuie sur E pour les cueillir. Complète les plantes d’un univers pour une grosse récompense (/herbier).</small></div>',
    '<div class="item"><b>🦋 Insectes</b><small>Achète un filet dans /insectes, puis attrape avec E les insectes qui volent près du sol : papillons le jour, lucioles la nuit… Récompenses tous les 6 insectes différents.</small></div>',
    '<div class="item"><b>⭐ Maîtrise des monstres</b><small>Bats 100 monstres d’une même sorte pour gagner une étoile : +10 % de dégâts contre eux pour toujours (/maitrise).</small></div>',
    '<div class="item"><b>🐚 Fossiles et coquillages</b><small>De petits tas de sable se cachent au bord des îles, sur la plage. Appuie sur E pour creuser : coquillages et fossiles à collectionner (/fossiles).</small></div>',
    '<div class="item"><b>📸 Défis photo</b><small>Chaque jour, 3 défis : photographier un monstre, un lieu, un monstre doré. Ouvre le mode photo (Y), vise bien, prends la photo (/defisphoto).</small></div>',
    '<div class="item"><b>🎁 Calendrier de connexion</b><small>Un cadeau chaque jour où tu joues, de plus en plus gros. Le jour 28 : le grand cadeau ! (/calendrier)</small></div>',
    '<div class="item"><b>🌙 Monstres de la nuit</b><small>La nuit, des monstres sombres aux yeux brillants apparaissent. Plus forts, mais 3 fois plus de récompenses (/monstresnuit).</small></div>'
  );
  AIDE_EXTRA.push(
    '🌿 Herbier (/herbier) : cueille avec E les plantes qui brillent dans les mondes',
    '🦋 Insectes (/insectes) : achète un filet, attrape les insectes avec E',
    '⭐ Maîtrise (/maitrise) : 100 monstres d’une sorte = +10 % de dégâts contre eux',
    '🐚 Fossiles (/fossiles) : creuse avec E les petits tas de sable sur les plages',
    '📸 Défis photo (/defisphoto) : 3 photos à prendre chaque jour avec le mode photo (Y)',
    '🎁 Calendrier (/calendrier) : un cadeau par jour de jeu, grand cadeau au jour 28',
    '🌙 Monstres de la nuit (/monstresnuit) : monstres sombres la nuit, récompenses ×3'
  );
  ACTIVITIES.push(['🌿 Herbier', '/herbier'], ['🦋 Insectes', '/insectes'], ['⭐ Maîtrise', '/maitrise'], ['🐚 Fossiles', '/fossiles'], ['📸 Défis photo', '/defisphoto'], ['🎁 Calendrier', '/calendrier'], ['🌙 Monstres de la nuit', '/monstresnuit']);
  CMD_EXTRA.push(
    ['Herbier', '/herbier', false], ['Insectes et filet', '/insectes', false], ['Maîtrise des monstres', '/maitrise', false], ['Fossiles et coquillages', '/fossiles', false],
    ['Défis photo du jour', '/defisphoto', false], ['Calendrier de connexion', '/calendrier', false], ['Monstres de la nuit', '/monstresnuit', false],
    ['Test : plantes de cet univers', '/herbierok', true], ['Test : filet + insectes', '/insecteok', true], ['Test : maîtrise des monstres d’ici', '/maitriseok', true],
    ['Test : un fossile + tas de sable', '/fossileok', true], ['Test : défis photo réussis', '/defisphotook', true], ['Test : rouvrir le calendrier', '/calendrierok', true], ['Test : monstre de la nuit', '/monstresnuitok', true]
  );
  ACT_INFO['/herbier'] = ['collection', '🌿 Herbier', 'Cueille avec E les plantes rares qui brillent dans les mondes. Un univers complet donne une grosse récompense.'];
  ACT_INFO['/insectes'] = ['collection', '🦋 Insectes', 'Achète un filet, puis attrape avec E les insectes qui volent près du sol. Certains ne sortent que la nuit.'];
  ACT_INFO['/maitrise'] = ['collection', '⭐ Maîtrise des monstres', 'Bats 100 monstres d’une même sorte pour gagner une étoile : +10 % de dégâts contre eux.'];
  ACT_INFO['/fossiles'] = ['collection', '🐚 Fossiles et coquillages', 'Creuse avec E les petits tas de sable au bord des îles pour trouver coquillages et fossiles.'];
  ACT_INFO['/defisphoto'] = ['collection', '📸 Défis photo', 'Chaque jour, 3 photos à prendre avec le mode photo (Y) : un monstre, un lieu, un monstre doré.'];
  ACT_INFO['/calendrier'] = ['collection', '🎁 Calendrier de connexion', 'Un cadeau chaque jour où tu joues. Les cadeaux grossissent jusqu’au grand cadeau du jour 28.'];
  ACT_INFO['/monstresnuit'] = ['collection', '🌙 Monstres de la nuit', 'La nuit, des monstres sombres apparaissent : plus forts, mais 3 fois plus de récompenses.'];
  TUTO_EXTRA.push({t: '🌿 Herbier, insectes et fossiles', d: 'En te promenant, cherche les plantes qui brillent (/herbier), les insectes qui volent (/insectes, avec un filet) et les petits tas de sable sur les plages (/fossiles). Appuie sur E pour les ramasser. Et ouvre ton cadeau du jour dans /calendrier !'});
  ACH.push(
    {id: 'c2_herb', name: 'Botaniste', what: 'plantes différentes', t: [5, 15, 30], title: 'Botaniste', get: () => { const c = C(); return c ? Object.keys(c.herb).filter(k => c.herb[k] > 0).length : 0; }},
    {id: 'c2_ins', name: 'Chasseur d’insectes', what: 'insectes différents', t: [5, 12, 24], title: 'Entomologiste', get: () => { const c = C(); return c ? Object.keys(c.ins).filter(k => c.ins[k] > 0).length : 0; }},
    {id: 'c2_mast', name: 'Maître des monstres', what: 'étoiles de maîtrise', t: [1, 5, 20], title: 'Maître des monstres', get: () => { const c = C(); return c ? Object.keys(c.mast).length : 0; }},
    {id: 'c2_fos', name: 'Fouilleur de plage', what: 'trouvailles différentes', t: [5, 12, 22], title: 'Fouilleur de plage', get: () => { const c = C(); return c ? Object.keys(c.fos).filter(k => c.fos[k] > 0).length : 0; }},
    {id: 'c2_nuit', name: 'Chasseur de la nuit', what: 'monstres de la nuit vaincus', t: [5, 50, 300], title: 'Chasseur de la nuit', get: () => { const c = C(); return (c && c.nuitTot) || 0; }},
    {id: 'c2_cal', name: 'Fidèle', what: 'cadeaux du calendrier ouverts', t: [7, 28, 100], title: 'Fidèle', get: () => { const c = C(); return (c && c.cal.tot) || 0; }}
  );
  GIFT_KINDS.plante = {label: '🌿 Plante de l’herbier', max: 20, list: () => plants().map(p => [p.k, p.name]), name: k => '🌿 ' + ((plantOf(k) || {}).name || k), give: (k, n) => herbAdd(k, n)};
  GIFT_KINDS.insecte = {label: '🦋 Insecte', max: 20, list: () => INSECTS.map(x => [x.k, x.ico + ' ' + x.name]), name: k => { const x = insOf(k); return x ? x.ico + ' ' + x.name : k; }, give: (k, n) => insAdd(k, n)};
  GIFT_KINDS.fossile = {label: '🐚 Fossile ou coquillage', max: 20, list: () => FOS_ALL.map(x => [x.k, x.ico + ' ' + x.name]), name: k => { const x = fosOf(k); return x ? x.ico + ' ' + x.name : k; }, give: (k, n) => fosAdd(k, n)};
})();
