/* Brouillon 27 : Champignons — à cueillir (E) dans les forêts, dont un très rare qui brille ; collection + vente */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  SAVE_MAPS.push('b027');
  const dayKey = () => { const n = srvNow(); let off = 0; try { off = parisOff(n); } catch (e) { void e; } return Math.floor((n + off) / 864e5); };
  const CH = () => {
    S.b027 = Object.assign({stock: {}, log: {}, picked: {}, day: 0, total: 0, prize: 0}, obj(S.b027)); const C = S.b027;
    C.stock = obj(C.stock); C.log = obj(C.log); C.picked = obj(C.picked);
    if (C.day !== dayKey()) { C.day = dayKey(); C.picked = {}; } return C;
  };

  /* w = poids pour le tirage ; cap/stem = couleurs ; glow = il brille */
  const SHROOMS = {
    girolle: {name: 'Girolle', ico: '🍄', w: 40, sell: 60, cap: 0xffb52a, stem: 0xffd27a, d: 'Petite, orange, elle sent l’abricot.'},
    cepe: {name: 'Cèpe', ico: '🍄', w: 30, sell: 120, cap: 0x7a4a22, stem: 0xf2e2c0, d: 'Un gros chapeau marron tout rond.'},
    amanite: {name: 'Amanite rouge', ico: '🍄', w: 18, sell: 200, cap: 0xd1302a, stem: 0xffffff, dots: true, d: 'Rouge à pois blancs. Très jolie, mais on ne la mange JAMAIS !'},
    morille: {name: 'Morille', ico: '🍄', w: 8, sell: 600, cap: 0x8a6a42, stem: 0xf2e2c0, tall: true, d: 'Un chapeau plein de trous, comme une éponge.'},
    truffe: {name: 'Truffe noire', ico: '🟤', w: 3.5, sell: 2500, cap: 0x2a1f1a, stem: 0x2a1f1a, ball: true, d: 'Cachée au pied des arbres. Très chère !'},
    lune: {name: 'Champignon-lune', ico: '✨', w: 0.5, sell: 15000, cap: 0x7ff0ff, stem: 0xe0fbff, glow: true, d: 'Il brille dans le noir. On dit qu’il en pousse un seul par forêt, et pas tous les jours…'}
  };
  const PRIZE = 8000;
  /* forêts : thème/univers ; bonus = chance en plus pour les rares */
  const FOREST = {foret: 1, jungle: 1.2, marais: 1.2, bois_fee: 2};
  const forestHere = id => FOREST[id] || (W && !W.interior && (W.theme === 'foret' || W.theme === 'jungle_w' || W.theme === 'bois_fee') ? 1 : 0);
  const sName = k => SHROOMS[k] ? SHROOMS[k].name : k;
  function roll(rand, boost) {
    const night = typeof nightAmount === 'function' ? nightAmount() : 0;
    const ws = Object.entries(SHROOMS).map(([k, s]) => [k, s.w * (s.w < 10 ? boost * (s.glow ? 1 + night * 2 : 1) : 1)]);
    let r = rand() * ws.reduce((a, [, w]) => a + w, 0);
    for (const [k, w] of ws) { r -= w; if (r <= 0) return k; }
    return 'girolle';
  }
  function shroomMesh(s) {
    const g = new THREE.Group(), add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    if (s.ball) { add(SPH(0.2, s.cap, undefined, 8, 6), 0, 0.12, 0).scale.y = 0.8; return g; }
    add(CYL(0.07, 0.09, s.tall ? 0.35 : 0.25, s.stem, 6), 0, s.tall ? 0.17 : 0.12, 0);
    const cap = add(s.tall ? mesh(new THREE.ConeGeometry(0.16, 0.36, 7), s.cap) : SPH(0.22, s.cap, s.glow ? {basic: true} : undefined, 10, 6), 0, s.tall ? 0.5 : 0.27, 0);
    if (!s.tall) cap.scale.y = 0.55;
    if (s.dots) for (let i = 0; i < 5; i++) add(SPH(0.035, 0xffffff, {basic: true}, 4, 3), Math.cos(i * 1.3) * 0.13, 0.36, Math.sin(i * 1.3) * 0.13);
    if (s.glow) { const gl = glowSprite(s.cap, 1.8); gl.position.y = 0.3; g.add(gl); const s0 = gl.scale.x; animated.push(t => { gl.scale.setScalar(s0 * (1 + Math.sin(t * 3) * 0.2)); cap.rotation.y = t * 0.5; }); }
    return g;
  }

  /* chaque jour, 9 champignons poussent dans chaque forêt (mêmes places pour tout le monde ; la nuit, le Champignon-lune sort plus souvent) */
  HOOK.world.push(id => {
    try {
      const boost = forestHere(id); if (!S || !boost || (W && W.interior)) return; const C = CH();
      const rand = rng(strHash('b027:' + id + ':' + C.day) || 27), avoid = [{x: 0, z: 0, r: 6}];
      let hasLune = false;
      for (let i = 0; i < 9; i++) {
        let k = roll(rand, boost); if (k === 'lune') { if (hasLune) k = 'cepe'; hasLune = true; }
        const sp = freeSpot(rand, 6, Math.max(8, R - 4), avoid); avoid.push({x: sp.x, z: sp.z, r: 3});
        const pid = id + ':' + i; if (C.picked[pid]) continue;
        const s = SHROOMS[k], m = shroomMesh(s); m.position.set(sp.x, hAt(sp.x, sp.z), sp.z); m.rotation.y = rand() * 6.28; worldGroup.add(m);
        if (s.glow) { const pl = new THREE.PointLight(s.cap, 0.8, 6); pl.position.set(sp.x, hAt(sp.x, sp.z) + 0.6, sp.z); worldGroup.add(pl); m.userData.b027light = pl; }
        const it = {pos: new THREE.Vector3(sp.x, 0, sp.z), r: 1.6, label: `${s.ico} Cueillir : ${s.name} (touche E)`, action: () => pick(pid, k, m, it)};
        interactables.push(it);
      }
    } catch (e) { console.warn('champignons', e); }
  });
  function pick(pid, k, m, it) {
    const C = CH(), s = SHROOMS[k]; if (C.picked[pid]) return;
    C.picked[pid] = 1; C.stock[k] = (+C.stock[k] || 0) + 1; const first = !C.log[k]; C.log[k] = (+C.log[k] || 0) + 1; C.total++;
    if (m.parent) m.parent.remove(m); if (m.userData.b027light && m.userData.b027light.parent) m.userData.b027light.parent.remove(m.userData.b027light);
    const i = interactables.indexOf(it); if (i >= 0) interactables.splice(i, 1);
    sparks(new THREE.Vector3(m.position.x, m.position.y + 0.3, m.position.z), s.glow ? s.cap : 0xffe27a, s.glow ? 24 : 8, 0.2);
    sfx(s.glow ? 'special' : 'item', 0.3);
    toast(`${s.ico} ${s.name} cueilli${first ? ' · nouveau dans ta collection !' : ''}`, s.glow ? '#7ff0ff' : '#7ee0a1');
    if (s.glow) log('✨ Incroyable ! Tu as trouvé un Champignon-lune qui brille !', '#7ff0ff');
    if (!C.prize && Object.keys(SHROOMS).every(x => C.log[x])) { C.prize = 1; S.gold += PRIZE; sfx('level', 0.4); toast(`🏅 Collection de champignons complète ! +${fmt(PRIZE)} $`, '#ffc933'); }
    persist(); refreshHud(true); achCheck();
  }

  PANELS.b027 = {
    title: () => '🍄 Champignons',
    html: () => {
      const C = CH(), got = Object.keys(SHROOMS).filter(k => C.log[k]).length;
      let h = item(`📘 Collection : ${got} / ${Object.keys(SHROOMS).length} · ${fmt(C.total)} cueilli(s)`, `Des champignons poussent chaque jour dans les forêts : Forêt d’Émeraude, Jungle, Marais et surtout le Bois des Champignons (plus de rares). Approche-toi et appuie sur E pour les cueillir. Le Champignon-lune brille et sort plus souvent la nuit ! Trouve les ${Object.keys(SHROOMS).length} sortes : +${fmt(PRIZE)} $${C.prize ? ' (déjà gagné)' : ''}.`);
      h += '<div class="bgrid">' + Object.entries(SHROOMS).map(([k, s]) => C.log[k]
        ? `<div class="item"><b>${s.ico} ${s.name} × ${C.stock[k] || 0}</b><small>${s.d}<br>Cueilli ${C.log[k]} fois · ${fmt(s.sell)} $</small>${(C.stock[k] || 0) > 0 ? row(btn('b027_sell', 'Vendre 1', ` data-k="${k}" data-n="1"`, 'alt') + btn('b027_sell', 'Tout vendre', ` data-k="${k}" data-n="all"`)) : ''}</div>`
        : `<div class="item" style="opacity:.75"><b>❓ ???</b><small>Pas encore trouvé</small></div>`).join('') + '</div>';
      return h;
    }
  };
  ACTS.b027_sell = b => {
    const C = CH(), k = b.dataset.k, s = SHROOMS[k]; if (!s) return; const have = +C.stock[k] || 0, n = b.dataset.n === 'all' ? have : Math.min(1, have); if (n <= 0) return;
    C.stock[k] = have - n; if (!C.stock[k]) delete C.stock[k]; S.gold += n * s.sell; sfx('coin', 0.3); toast(`${s.ico} Vendu : ${n} × ${s.name} = +${fmt(n * s.sell)} $`, '#ffc933'); persist(); renderPanel(); refreshHud(true);
  };

  CMDS['/champignons'] = () => openPanel('b027');
  CMDS['/champignonsok'] = () => { if (!admin()) return; const C = CH(); C.picked = {}; Object.keys(SHROOMS).forEach(k => { C.stock[k] = (+C.stock[k] || 0) + 1; }); persist(); if (forestHere(worldId)) travel(worldId, 'center', W.name); openPanel('b027'); log('Admin : +1 de chaque champignon, et les champignons du jour repoussent.', '#c9bfff'); };

  ACT_INFO['/champignons'] = ['collection', '🍄 Champignons', 'Dans les forêts, cueille les champignons avec E. Trouve les 6 sortes, dont le très rare Champignon-lune qui brille, et vends-les.'];
  ACTIVITIES.push(['🍄 Champignons', '/champignons']);
  HELP_EXTRA.push(item('🍄 Champignons', 'Chaque jour, des champignons poussent dans la Forêt d’Émeraude, la Jungle, le Marais et le Bois des Champignons. Cueille-les avec E : girolle, cèpe, amanite, morille, truffe… et le Champignon-lune qui brille (plus souvent la nuit) ! Complète la collection pour une récompense. (/champignons)'));
  AIDE_EXTRA.push('🍄 Champignons (/champignons) : cueille des champignons dans les forêts, collection + vente');
  CMD_EXTRA.push(['Champignons', '/champignons', false], ['Champignons : +1 de chaque, repousse', '/champignonsok', true]);
  ACH.push({id: 'b027', name: 'Cueilleur', what: 'champignons cueillis', t: [10, 100, 500], title: 'Ami des champignons', get: () => (S.b027 && +S.b027.total) || 0});
  GIFT_KINDS.b027 = {label: '🍄 Champignons', max: 100, list: () => Object.entries(SHROOMS).map(([k, s]) => [k, s.ico + ' ' + s.name]), name: k => sName(k), give: (k, n) => { if (!SHROOMS[k]) return; const C = CH(); C.stock[k] = (+C.stock[k] || 0) + n; C.log[k] = (+C.log[k] || 0) + n; }};
})();
