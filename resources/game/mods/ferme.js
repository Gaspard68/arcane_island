/* Module Ferme : poules, vaches et moutons sur l'île Base ; œufs, lait, laine ; tricot ; potion du fermier */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const pay = n => { if (S.gold < n) { toast(`Il te manque ${fmt(n - S.gold)} $`, '#ff9a8b'); sfx('error', 0.2); return false; } S.gold -= n; return true; };
  const refresh = () => { if (panelOpen) renderPanel(); refreshHud(true); };
  SAVE_MAPS.push('ferme');

  /* ================= Données ================= */
  const AN = {
    poule: {ico: '🐔', name: 'Poule', names: 'Poules', pen: 'Poulailler', price: 2000, max: 6, per: 20 * 60000, prod: 'oeuf'},
    vache: {ico: '🐄', name: 'Vache', names: 'Vaches', pen: 'Étable', price: 10000, max: 4, per: 45 * 60000, prod: 'lait'},
    mouton: {ico: '🐑', name: 'Mouton', names: 'Moutons', pen: 'Bergerie', price: 6000, max: 4, per: 60 * 60000, prod: 'laine'}
  };
  const PROD = {
    oeuf: {ico: '🥚', name: 'Œuf', names: 'œufs', sell: 150},
    lait: {ico: '🥛', name: 'Lait', names: 'bouteilles de lait', sell: 400},
    laine: {ico: '🧶', name: 'Laine', names: 'pelotes de laine', sell: 600},
    oeufor: {ico: '🌟', name: 'Œuf d’or', names: 'œufs d’or', sell: 5000}
  };
  const CAP = 12, GRAIN_PRICE = 100, GRAIN_N = 10, GOLD_EGG = 0.01, KNIT = 3;
  const FEED_CROPS = {carotte: 3, fraise: 3, herbe: 4, citrouille: 8};
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : Object.assign({}, v || {});
  const fm = () => {
    if (!S.ferme || typeof S.ferme !== 'object') S.ferme = {}; const F = S.ferme;
    ['an', 'ready', 'acc', 't', 'stock'].forEach(k => { F[k] = obj(F[k]); });
    F.feed = Math.max(0, +F.feed || 0); F.total = +F.total || 0; return F;
  };
  const cnt = k => Math.max(0, Math.min(AN[k].max, +fm().an[k] || 0));
  const cap = k => CAP * cnt(k);
  const ready = k => Math.floor(+fm().ready[k] || 0);
  const has = () => Object.keys(AN).some(k => cnt(k) > 0);

  /* Production en temps réel (même hors du jeu) : 1 portion de nourriture = 1 produit à pleine vitesse ; sans nourriture, moitié moins vite */
  function accrue() {
    if (!S) return 0; const F = fm(), now = srvNow(); let made = 0;
    for (const k of Object.keys(AN)) {
      const n = cnt(k), last = +F.t[k] || 0; F.t[k] = now;
      if (!last || n <= 0) continue;
      const room = cap(k) - (+F.ready[k] || 0) - (+F.acc[k] || 0); if (room <= 0) { F.acc[k] = 0; continue; }
      const full = n * Math.max(0, now - last) / AN[k].per; let use = Math.min(F.feed, full), prod = use + (full - use) / 2;
      if (prod > room) { const f = room / prod; use *= f; prod = room; }
      F.feed = Math.max(0, F.feed - use); F.acc[k] = (+F.acc[k] || 0) + prod;
      const whole = Math.floor(F.acc[k] + 1e-9); if (whole > 0) { F.acc[k] -= whole; F.ready[k] = Math.min(cap(k), (+F.ready[k] || 0) + whole); made += whole; }
    }
    return made;
  }
  const nextIn = k => { const F = fm(), n = cnt(k); if (!n || ready(k) >= cap(k)) return 0; const rate = n / AN[k].per * (F.feed > 0 ? 1 : 0.5); return Math.max(0, (1 - (+F.acc[k] || 0)) / rate); };
  const mins = ms => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };

  function collect(kinds) {
    accrue(); const F = fm(), got = {}; let tot = 0;
    for (const k of kinds) {
      const q = ready(k); if (q <= 0) continue; const P = AN[k].prod;
      F.ready[k] = (+F.ready[k] || 0) - q;
      let gold = 0; if (P === 'oeuf') for (let i = 0; i < q; i++) if (Math.random() < GOLD_EGG) gold++;
      if (q - gold > 0) { F.stock[P] = (+F.stock[P] || 0) + q - gold; got[P] = q - gold; }
      if (gold) { F.stock.oeufor = (+F.stock.oeufor || 0) + gold; got.oeufor = gold; }
      tot += q;
    }
    if (!tot) { toast(has() ? 'Rien à ramasser pour l’instant : reviens un peu plus tard !' : 'Achète d’abord des animaux (/ferme)', '#ff9a8b'); return 0; }
    F.total += tot; sfx('item', 0.3);
    toast('🧺 Ramassé : ' + Object.entries(got).map(([p, n]) => `${PROD[p].ico} ${n} ${n > 1 ? PROD[p].names : PROD[p].name.toLowerCase()}`).join(', '), '#7ee0a1');
    if (got.oeufor) { sfx('chest', 0.4); toast(`🌟 Incroyable ! Une poule a pondu ${got.oeufor > 1 ? got.oeufor + ' œufs d’or' : 'un œuf d’or'} (${fmt(PROD.oeufor.sell)} $ chacun) !`, '#ffc933'); }
    persist(); refresh(); achCheck(); return tot;
  }

  /* ================= Panneau ================= */
  PANELS.ferme = {
    title: () => '🐔 Ferme',
    html: () => {
      accrue(); const F = fm(), C = (gardenS() || {crops: {}}).crops;
      let h = item('Ta ferme sur l’île Base', `Achète des animaux : ils produisent tout seuls, même quand tu ne joues pas ! Chaque animal garde jusqu’à ${CAP} produits, alors pense à venir ramasser (touche E devant les enclos, ou le bouton ci-dessous). Donne-leur à manger : sans nourriture, ils produisent 2 fois moins vite.${W && W.baseIsle ? '' : ' <b>Les enclos sont sur l’île Base.</b>'}`);
      h = '<div class="vue220 vue289" id="ferme289"></div>' + h;
      h += '<div class="bgrid">' + Object.entries(AN).map(([k, A]) => {
        const n = cnt(k), P = PROD[A.prod], nx = nextIn(k);
        return `<div class="item"><b>${A.ico} ${A.names} : ${n} / ${A.max}</b><small>1 ${P.name.toLowerCase()} ${P.ico} toutes les ${A.per / 60000} min par animal.<br>Prêts à ramasser : ${ready(k)} / ${cap(k)}${n ? (nx ? ` · prochain dans ${mins(nx)}` : ' · c’est plein !') : ''}</small>${n < A.max ? btn('ferme_buy', `Acheter (${fmt(A.price)} $)`, ` data-k="${k}"`, 'green') : '<small>Enclos complet</small>'}</div>`;
      }).join('') + '</div>';
      h += row(btn('ferme_all', '🧺 Tout ramasser', '', 'green') + (ACTS.metiers_ruches_open ? btn('metiers_ruches_open', '🐝 Ruches et miel', '', 'alt') : ''));
      h += item(`🌾 Nourriture : ${fmt(Math.floor(F.feed))} portion(s)`, `1 portion = 1 produit à pleine vitesse. Le grain coûte ${fmt(GRAIN_PRICE)} $ les ${GRAIN_N} portions. Tu peux aussi donner les légumes de ton potager : ${Object.entries(FEED_CROPS).map(([c, v]) => `${CROPS[c] ? CROPS[c].ico : ''} = ${v} portions`).join(', ')}.`);
      h += row(btn('ferme_grain', `🌾 ${GRAIN_N} portions (${fmt(GRAIN_PRICE)} $)`, ' data-k="1"') + btn('ferme_grain', `🌾 ${GRAIN_N * 10} portions (${fmt(GRAIN_PRICE * 10)} $)`, ' data-k="10"')
        + Object.keys(FEED_CROPS).filter(c => (C[c] || 0) > 0 && CROPS[c]).map(c => btn('ferme_crop', `${CROPS[c].ico} Donner 1 ${CROPS[c].name.toLowerCase()} (${C[c]})`, ` data-k="${c}"`, 'alt')).join(''));
      h += item('🧺 Ton panier', Object.entries(PROD).map(([p, P]) => `${P.ico} ${P.name} : ${fmt(+F.stock[p] || 0)} (${fmt(P.sell)} $)`).join(' · '));
      h += row(Object.entries(PROD).filter(([p]) => (+F.stock[p] || 0) > 0).map(([p, P]) => btn('ferme_sell', `Vendre 1 ${P.ico}`, ` data-k="${p}" data-n="1"`, 'alt') + btn('ferme_sell', `Tout vendre ${P.ico}`, ` data-k="${p}" data-n="all"`)).join('') || '<small>Ton panier est vide.</small>');
      const own = typeof hasOutfit === 'function' && OUTFITS.echarpe && hasOutfit('echarpe');
      if (OUTFITS.echarpe) h += `<div class="item"><b>🧣 Tricot</b><small>Avec ${KNIT} 🧶 laines, tricote l’<b>Écharpe chaude</b> : une tenue personnalisée (à mettre dans ton profil, Tenues personnalisées).${own ? ' Tu l’as déjà !' : ''}</small>${own ? '' : btn('ferme_knit', `Tricoter (${KNIT} 🧶)`, '', 'green')}</div>`;
      h += item('🍳 Idées', 'Au restaurant (/restaurant) : omelette, crêpes et gâteau au lait avec tes œufs et ton lait. Au chaudron d’alchimie : œuf, lait et laine sont des ingrédients… une recette secrète t’attend !');
      return h;
    }
  };
  ACTS.ferme_buy = b => {
    const k = b.dataset.k, A = AN[k]; if (!A) return; accrue(); const F = fm();
    if (cnt(k) >= A.max) { toast('Cet enclos est complet', '#ff9a8b'); return; }
    if (!pay(A.price)) return;
    F.an[k] = cnt(k) + 1; F.t[k] = srvNow(); sfx('tame', 0.3); toast(`${A.ico} Un nouvel animal dans ta ferme : ${A.name} ! (${F.an[k]} / ${A.max})`, '#7ee0a1');
    persist(); fillPen(k); refresh(); achCheck();
  };
  ACTS.ferme_all = () => collect(Object.keys(AN));
  ACTS.ferme_grain = b => { const m = Math.max(1, Math.min(10, +b.dataset.k || 1)); accrue(); if (!pay(GRAIN_PRICE * m)) return; fm().feed += GRAIN_N * m; sfx('coin', 0.2); toast(`🌾 +${GRAIN_N * m} portions de nourriture`, '#7ee0a1'); persist(); refresh(); };
  ACTS.ferme_crop = b => {
    const c = b.dataset.k, C = (gardenS() || {crops: {}}).crops; if (!FEED_CROPS[c] || !(C[c] > 0)) return; accrue();
    C[c]--; if (!C[c]) delete C[c]; fm().feed += FEED_CROPS[c]; sfx('item', 0.2); toast(`${CROPS[c].ico} Miam ! +${FEED_CROPS[c]} portions de nourriture`, '#7ee0a1'); persist(); refresh();
  };
  ACTS.ferme_sell = b => {
    const p = b.dataset.k, P = PROD[p], F = fm(); if (!P) return; const have = Math.floor(+F.stock[p] || 0), n = b.dataset.n === 'all' ? have : Math.min(1, have);
    if (n <= 0) return; F.stock[p] = have - n; if (!F.stock[p]) delete F.stock[p]; S.gold += n * P.sell;
    sfx('coin', 0.3); toast(`${P.ico} Vendu : ${n} × ${P.name} = +${fmt(n * P.sell)} $`, '#ffc933'); persist(); refresh();
  };
  ACTS.ferme_knit = () => {
    const F = fm(); if (!OUTFITS.echarpe) return; if (hasOutfit('echarpe')) { toast('Tu as déjà l’Écharpe chaude', '#ff9a8b'); return; }
    if ((+F.stock.laine || 0) < KNIT) { toast(`Il te faut ${KNIT} 🧶 laines`, '#ff9a8b'); return; }
    F.stock.laine -= KNIT; S.outfits = S.outfits || {}; S.outfits.echarpe = true; sfx('magic', 0.3);
    toast('🧣 Tu as tricoté l’Écharpe chaude ! Mets-la dans ton profil (Tenues personnalisées).', '#7ee0a1'); persist(); refresh();
  };
  CMDS['/ferme'] = () => openPanel('ferme');
  CMDS['/fermeok'] = () => { if (!admin()) return; accrue(); const F = fm(); Object.keys(AN).forEach(k => { F.ready[k] = cap(k); F.acc[k] = 0; }); persist(); openPanel('ferme'); log('Admin : tous les enclos sont pleins.', '#c9bfff'); };
  CMDS['/fermeanimaux'] = () => { if (!admin()) return; accrue(); const F = fm(); Object.keys(AN).forEach(k => { F.an[k] = Math.min(AN[k].max, cnt(k) + 2); if (!F.t[k]) F.t[k] = srvNow(); fillPen(k); }); persist(); openPanel('ferme'); log('Admin : +2 animaux de chaque sorte.', '#c9bfff'); };

  /* ================= Tenue « Écharpe chaude » (tricot) ================= */
  if (typeof OUTFITS === 'object' && !OUTFITS.echarpe) {
    OUTFITS.echarpe = {name: 'Écharpe chaude', custom: true, shirt: 0x7b6cff, pants: 0x2e3561, arms: null, gloves: null, hair: true, parts: [['scarf', 0xd1405a]]};
    if (typeof OUTFIT_PRICES === 'object') OUTFIT_PRICES.echarpe = 8000;
  }

  /* ================= Alchimie : œuf, lait, laine deviennent des ingrédients ================= */
  try {
    if (typeof ALCH_ING === 'object' && typeof ELIXIRS === 'object' && typeof alchHave === 'function' && typeof alchTake === 'function') {
      ALCH_ING.oeuf = ['🥚', 'Œuf']; ALCH_ING.lait = ['🥛', 'Lait']; ALCH_ING.laine = ['🧶', 'Laine'];
      ELIXIRS.fermier = {ico: '🥛', name: 'Potion du fermier', fx: '+25 % de vie maximum', min: 5, r: ['lait', 'oeuf', 'herbe']};
      const oldHave = alchHave, oldTake = alchTake, mine = k => k === 'oeuf' || k === 'lait' || k === 'laine';
      window.alchHave = k => mine(k) ? (S ? Math.floor(+fm().stock[k] || 0) : 0) : oldHave(k);
      window.alchTake = k => { if (!mine(k)) return oldTake(k); const F = fm(); F.stock[k] = Math.max(0, (+F.stock[k] || 0) - 1); };
      HOOK.maxHp.push(() => (typeof elxOn === 'function' && elxOn('fermier') ? 1.25 : 1));
    }
  } catch (e) { console.warn('ferme alchimie', e); }

  /* ================= La ferme en 3D sur l'île Base ================= */
  const FM = {g: null, pens: {}, ani: [], marks: {}};
  const UP = new THREE.Vector3(0, 1, 0);
  const PENS = {poule: {ox: -7, w: 6, d: 5}, vache: {ox: 0, w: 6, d: 5}, mouton: {ox: 7, w: 6, d: 5}};
  const put = (par, m, x, y, z) => { m.position.set(x, y, z); par.add(m); return m; };

  function makeHen() {
    if (window.K3D && K3D.poule) return K3D.poule();
    const g = new THREE.Group(), col = Math.random() < 0.5 ? 0xffffff : 0xb5651d;
    const body = put(g, SPH(0.26, col, undefined, 8, 6), 0, 0.36, 0); body.scale.set(1.25, 1, 1);
    put(g, B(0.14, 0.22, 0.2, col), -0.3, 0.5, 0);
    const head = new THREE.Group(); put(g, head, 0.24, 0.52, 0);
    put(head, SPH(0.13, col, undefined, 8, 6), 0.06, 0.06, 0); put(head, B(0.14, 0.1, 0.04, 0xd1302a), 0.06, 0.2, 0); put(head, B(0.04, 0.08, 0.04, 0xd1302a), 0.16, -0.04, 0);
    const beak = put(head, mesh(new THREE.ConeGeometry(0.045, 0.12, 4), 0xffa31a), 0.22, 0.05, 0); beak.rotation.z = -Math.PI / 2;
    [-1, 1].forEach(s => { put(head, SPH(0.025, 0x1d1d28, {basic: true}), 0.14, 0.1, s * 0.09); });
    const legs = [-1, 1].map(s => put(g, CYL(0.025, 0.025, 0.24, 0xffa31a, 4), 0, 0.12, s * 0.08));
    return {g, head, legs, sp: 0.7, kind: 'poule'};
  }
  function makeCow() {
    if (window.K3D && K3D.vache) return K3D.vache();
    const g = new THREE.Group(), body = put(g, B(1.3, 0.7, 0.66, 0xf6f6f2), 0, 0.88, 0);
    [[0.25, 0.1, 1], [-0.3, 0, -1], [-0.1, -0.15, 1]].forEach(([x, y, s]) => put(body, B(0.36, 0.28, 0.02, 0x1d1d28), x, y, s * 0.34));
    put(g, SPH(0.14, 0xffa6b8, undefined, 6, 5), -0.25, 0.5, 0);
    put(g, B(0.05, 0.45, 0.05, 0xf6f6f2), -0.68, 0.8, 0).rotation.z = 0.2;
    const head = new THREE.Group(); put(g, head, 0.62, 1.05, 0);
    put(head, B(0.42, 0.42, 0.4, 0xf6f6f2), 0.2, 0, 0); put(head, B(0.14, 0.22, 0.32, 0xffa6b8), 0.45, -0.1, 0);
    [-1, 1].forEach(s => { put(head, B(0.06, 0.2, 0.06, 0xf2ead2), 0.15, 0.28, s * 0.14); put(head, B(0.08, 0.1, 0.16, 0xf6f6f2), 0.05, 0.12, s * 0.27); put(head, SPH(0.035, 0x1d1d28, {basic: true}), 0.4, 0.08, s * 0.14); });
    const legs = [[0.45, 0.2], [0.45, -0.2], [-0.45, 0.2], [-0.45, -0.2]].map(([x, z]) => put(g, B(0.16, 0.56, 0.16, 0xf6f6f2), x, 0.28, z));
    return {g, head, legs, sp: 0.45, kind: 'vache'};
  }
  function makeSheep() {
    if (window.K3D && K3D.mouton) return K3D.mouton();
    const g = new THREE.Group(), wool = 0xf4f1ea, dark = 0x2a2a2e;
    const body = put(g, SPH(0.48, wool, undefined, 8, 6), 0, 0.72, 0); body.scale.set(1.3, 0.95, 1);
    [[0.2, 0.42, 0], [-0.2, 0.4, 0.12], [0, 0.38, -0.18]].forEach(([x, y, z]) => put(g, SPH(0.24, wool, undefined, 6, 5), x, 0.72 + y * 0.5, z));
    const head = new THREE.Group(); put(g, head, 0.58, 0.85, 0);
    put(head, B(0.3, 0.3, 0.26, dark), 0.14, 0, 0); put(head, SPH(0.14, wool, undefined, 6, 5), 0.06, 0.15, 0);
    [-1, 1].forEach(s => { put(head, B(0.06, 0.06, 0.16, dark), 0.06, 0.05, s * 0.18); put(head, SPH(0.03, 0xffffff, {basic: true}), 0.29, 0.06, s * 0.08); });
    const legs = [[0.32, 0.18], [0.32, -0.18], [-0.32, 0.18], [-0.32, -0.18]].map(([x, z]) => put(g, B(0.1, 0.46, 0.1, dark), x, 0.23, z));
    return {g, head, legs, sp: 0.5, kind: 'mouton', laine: g.children.slice(0, 4)};
  }
  window.ferme289 = {AN, fm, cnt, ready, cap, faire: k => MAKERS[k]()};
  const MAKERS = {poule: makeHen, vache: makeCow, mouton: makeSheep};
  /* zone où les animaux se promènent : devant la cabane, dans l'enclos */
  const area = k => { const P = PENS[k]; return {x0: P.ox - P.w / 2 + 0.7, x1: P.ox + P.w / 2 - 0.7, z0: -P.d / 2 + 2, z1: P.d / 2 - 0.6}; };
  const pick = (a, A) => { a.tx = A.x0 + Math.random() * (A.x1 - A.x0); a.tz = A.z0 + Math.random() * (A.z1 - A.z0); };

  function fillPen(k) {
    if (!FM.g || !FM.g.parent || !PENS[k]) return;
    FM.ani.filter(a => a.kind === k).forEach(a => FM.g.remove(a.g)); FM.ani = FM.ani.filter(a => a.kind !== k);
    const A = area(k), n = cnt(k);
    for (let i = 0; i < n; i++) {
      const a = MAKERS[k](); a.x = A.x0 + Math.random() * (A.x1 - A.x0); a.z = A.z0 + Math.random() * (A.z1 - A.z0);
      a.g.position.set(a.x, 0, a.z); a.g.rotation.y = Math.random() * 6.28; a.ph = Math.random() * 10; a.wait = Math.random() * 3; pick(a, A);
      FM.g.add(a.g); FM.ani.push(a); if (k === 'mouton' && window.coiffe239) window.coiffe239(a, i); /* liste 9 : sa coupe du salon */
    }
  }

  window.pen239 = () => fillPen('mouton');

  function fence(g, P) {
    const col = 0xb08a5a, x0 = P.ox - P.w / 2, z0 = -P.d / 2;
    for (let i = 0; i <= P.w; i++) [z0, -z0].forEach(z => put(g, B(0.14, 0.9, 0.14, col), x0 + i, 0.45, z));
    for (let i = 1; i < P.d; i++) [x0, x0 + P.w].forEach(x => put(g, B(0.14, 0.9, 0.14, col), x, 0.45, z0 + i));
    [0.35, 0.72].forEach(y => {
      [z0, -z0].forEach(z => put(g, B(P.w, 0.08, 0.06, col), P.ox, y, z));
      [x0, x0 + P.w].forEach(x => put(g, B(0.06, 0.08, P.d, col), x, y, 0));
    });
    const floor = put(g, B(P.w - 0.1, 0.04, P.d - 0.1, 0xb9a36a), P.ox, 0.02, 0); floor.castShadow = false;
  }
  function shed(g, P, wall, roof, w, h, d) {
    const s = new THREE.Group(); put(g, s, P.ox, 0, -P.d / 2 + d / 2 + 0.15);
    put(s, B(w, h, d, wall), 0, h / 2, 0); put(s, B(w * 0.35, h * 0.6, 0.04, 0x3a2a20), 0, h * 0.3, d / 2 + 0.01);
    const rf = put(s, mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.6, 4), roof), 0, h + h * 0.3, 0); rf.rotation.y = Math.PI / 4; rf.scale.z = d / w;
    return s;
  }

  function farmSpot() {
    const tryAt = (r, a) => {
      const cx = Math.cos(a) * r, cz = Math.sin(a) * r, th = Math.atan2(-Math.cos(a), -Math.sin(a)), v = new THREE.Vector3();
      for (let lx = -11; lx <= 11; lx += 1.5) for (let lz = -3; lz <= 4.5; lz += 1.5) {
        v.set(lx, 0, lz).applyAxisAngle(UP, th); const x = cx + v.x, z = cz + v.z;
        if (Math.hypot(x, z) > R - 3) return null;
        if (colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 1) + 0.6)) return null;
        if (interactables.some(o => o.pos && Math.hypot(o.pos.x - x, o.pos.z - z) < 1.5)) return null;
      }
      return {cx, cz, th};
    };
    for (const r of [40, 39, 41, 55, 25]) for (let i = 0; i < 48; i++) {
      const a = i / 48 * Math.PI * 2 + 0.07; if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.45) continue;
      const s = tryAt(r, a); if (s) return s;
    }
    for (let r = 57; r > 20; r--) for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.45) continue; const s = tryAt(r, a); if (s) return s; } /* île très remplie : on cherche partout */
    return null;
  }

  function buildFarm() {
    const sp = farmSpot(); if (!sp) { console.warn('ferme : pas de place sur la Base'); return; }
    const g = new THREE.Group(); g.position.set(sp.cx, hAt(sp.cx, sp.cz), sp.cz); g.rotation.y = sp.th; worldGroup.add(g);
    FM.g = g; FM.ani = []; FM.marks = {};
    const W2 = (lx, lz) => new THREE.Vector3(lx, 0, lz).applyAxisAngle(UP, sp.th).add(new THREE.Vector3(sp.cx, 0, sp.cz));
    Object.entries(PENS).forEach(([k, P]) => {
      fence(g, P);
      const s = k === 'poule' ? shed(g, P, 0xc0392b, 0x6b4a2e, 1.8, 1.2, 1.3) : k === 'vache' ? shed(g, P, 0xa8322a, 0x5b6282, 2.6, 1.9, 1.5) : shed(g, P, 0x8b5a2b, 0x3f6f4a, 2.4, 1.6, 1.4);
      addLabel(s, k === 'poule' ? 2.4 : 3.4, `${AN[k].ico} ${AN[k].pen}`, 'portal');
      /* abreuvoir + foin */
      put(g, B(1.2, 0.3, 0.4, 0x6b4a2e), P.ox + P.w / 2 - 1, 0.15, -P.d / 2 + 0.5); put(g, B(1.1, 0.06, 0.3, 0x4fa8e0, {basic: true}), P.ox + P.w / 2 - 1, 0.31, -P.d / 2 + 0.5);
      put(g, B(0.8, 0.5, 0.5, 0xe8c85a), P.ox - P.w / 2 + 0.8, 0.25, -P.d / 2 + 0.5);
      /* ce qui est prêt à ramasser se voit dans l'enclos */
      const marks = [];
      if (k === 'poule') { const nest = put(g, CYL(0.4, 0.3, 0.18, 0xd9b35a, 10), P.ox + 1.6, 0.09, -P.d / 2 + 1.7); nest.castShadow = false;
        for (let i = 0; i < 6; i++) { const e = put(g, SPH(0.08, 0xfff4dc, undefined, 6, 5), P.ox + 1.6 + Math.cos(i * 1.05) * 0.18, 0.22, -P.d / 2 + 1.7 + Math.sin(i * 1.05) * 0.18); e.scale.y = 1.3; marks.push(e); } }
      else if (k === 'vache') { const m = new THREE.Group(); put(m, CYL(0.18, 0.15, 0.36, 0xb8c0cc, 10), 0, 0.18, 0); put(m, CYL(0.15, 0.15, 0.02, 0xffffff, 10, {basic: true}), 0, 0.37, 0); put(g, m, P.ox + 2.3, 0, P.d / 2 - 0.5); marks.push(m); }
      else { [0, 1, 2].forEach(i => marks.push(put(g, SPH(0.16, [0xf4f1ea, 0xffd2e6, 0xbfe0ff][i], undefined, 7, 5), P.ox + 1.6 + i * 0.35, 0.16, P.d / 2 - 0.5))); }
      FM.marks[k] = marks;
      colliders.push({x: W2(P.ox - 1.5, 0).x, z: W2(P.ox - 1.5, 0).z, r: 2}, {x: W2(P.ox + 1.5, 0).x, z: W2(P.ox + 1.5, 0).z, r: 2});
      const ip = W2(P.ox, P.d / 2 + 1.1);
      interactables.push({pos: new THREE.Vector3(ip.x, 0, ip.z), r: 2.3, label: `${PROD[AN[k].prod].ico} ${AN[k].pen} : ramasser (touche E)`, action: () => { if (!cnt(k)) { openPanel('ferme'); return; } if (collect([k])) puff(ip.x, ip.z, 0xfff4dc); }});
      fillPen(k);
    });
    /* panneau de la ferme */
    const sign = new THREE.Group(); put(g, sign, -11.2, 0, 2.2);
    put(sign, B(0.12, 1.4, 0.12, 0x6b4a2e), 0, 0.7, 0); put(sign, B(1.3, 0.7, 0.1, 0xd9b35a), 0, 1.4, 0);
    addLabel(sign, 2.3, '🐔 Ferme', 'portal');
    const sp2 = W2(-11.2, 2.2); colliders.push({x: sp2.x, z: sp2.z, r: 0.5});
    interactables.push({pos: new THREE.Vector3(sp2.x, 0, sp2.z), r: 2.2, label: '🐔 Ta ferme : acheter, nourrir, vendre (touche E)', action: () => openPanel('ferme')});

    let last = -1;
    animated.push(t => {
      if (FM.g !== g) return; const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, t - last)); last = t;
      for (const a of FM.ani) {
        const A = area(a.kind);
        if (a.wait > 0) {
          a.wait -= dt;
          if (a.kind === 'poule') { a.head.rotation.z = -Math.max(0, Math.sin(t * 9 + a.ph)) * 0.9; }
          else { a.head.rotation.z += ((-0.55 + Math.sin(t * 1.6 + a.ph) * 0.12) - a.head.rotation.z) * Math.min(1, dt * 3); }
          a.legs.forEach(l => { l.rotation.z *= 0.8; });
          if (a.wait <= 0) pick(a, A);
          continue;
        }
        const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
        if (d < 0.08) { a.wait = 1.5 + Math.random() * 4; continue; }
        const st = Math.min(d, a.sp * dt); a.x += dx / d * st; a.z += dz / d * st; a.g.position.x = a.x; a.g.position.z = a.z;
        const want = Math.atan2(-dz, dx); let dr = want - a.g.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); a.g.rotation.y += dr * Math.min(1, dt * 6);
        a.head.rotation.z += (0 - a.head.rotation.z) * Math.min(1, dt * 5);
        const sw = Math.sin(t * (a.kind === 'poule' ? 16 : 8) + a.ph) * 0.45; a.legs.forEach((l, i) => { l.rotation.z = (i % 2 ? sw : -sw) * (i > 1 ? -1 : 1); });
        a.g.position.y = a.kind === 'poule' ? Math.abs(Math.sin(t * 16 + a.ph)) * 0.04 : 0;
      }
      if (S && S.ferme) for (const k of Object.keys(FM.marks)) { const n = Math.floor(+S.ferme.ready[k] || 0); FM.marks[k].forEach((m, i) => { m.visible = k === 'poule' ? i < n : n > i * 4; }); }
    });
  }

  HOOK.world.push(() => {
    FM.g = null; FM.ani = []; FM.marks = {};
    if (!S || !W || !W.baseIsle || (typeof MP !== 'undefined' && MP.visit)) return;
    try { accrue(); buildFarm(); } catch (e) { console.warn('ferme', e); }
  });
  let tickT = 0;
  HOOK.tick.push(dt => { if (!S || !S.ferme) return; tickT += dt; if (tickT < 3) return; tickT = 0; if (accrue() > 0) { persist(); if (panelOpen === 'ferme') renderPanel(); } });
  HOOK.start.push(() => {
    try {
      if (!S || !S.ferme) return; const before = Object.keys(AN).reduce((s, k) => s + ready(k), 0); accrue(); const after = Object.keys(AN).reduce((s, k) => s + ready(k), 0);
      if (after > before) toast(`🐔 Pendant ton absence, tes animaux ont produit ${after - before} produit(s) : va les ramasser à la ferme !`, '#7ee0a1');
      persist();
    } catch (e) {}
  });

  /* ================= Aide, activités, commandes ================= */
  ACT_INFO['/ferme'] = ['argent', '🐔 Ferme', 'Sur l’île Base, élève des poules, des vaches et des moutons : ils donnent des œufs, du lait et de la laine, même quand tu ne joues pas. Vends-les, cuisine-les au restaurant ou mets-les dans le chaudron !'];
  ACTIVITIES.push(['🐔 Ferme', '/ferme']);
  HELP_EXTRA.push(item('🐔 Ferme', `Sur l’île Base, achète des poules (${fmt(AN.poule.price)} $), des vaches (${fmt(AN.vache.price)} $) et des moutons (${fmt(AN.mouton.price)} $). Ils produisent des œufs, du lait et de la laine en temps réel. Nourris-les avec du grain ou tes légumes, ramasse avec E devant les enclos, puis vends, cuisine au restaurant, fais des potions ou tricote une écharpe. Parfois, une poule pond un œuf d’or ! (/ferme)`));
  AIDE_EXTRA.push('🐔 Ferme (/ferme) : élève des animaux sur l’île Base pour avoir des œufs, du lait et de la laine');
  CMD_EXTRA.push(['Ferme', '/ferme', false], ['Ferme : enclos pleins', '/fermeok', true], ['Ferme : +2 animaux de chaque', '/fermeanimaux', true]);
  TUTO_EXTRA.push({t: '🐔 Ta ferme', d: 'Sur l’île Base, achète des poules, des vaches et des moutons (/ferme). Ils produisent même quand tu ne joues pas : reviens ramasser les œufs, le lait et la laine !'});
  ACH.push({id: 'ferme', name: 'Fermier', what: 'produits de la ferme ramassés', t: [20, 200, 1000], title: 'Grand Fermier', get: () => (S.ferme && +S.ferme.total) || 0});
  GIFT_KINDS.ferme = {label: '🐔 Produits de la ferme', max: 100, list: () => Object.entries(PROD).map(([k, P]) => [k, P.ico + ' ' + P.name]), name: k => PROD[k] ? PROD[k].ico + ' ' + PROD[k].name : k, give: (k, n) => { if (!PROD[k]) return; const F = fm(); F.stock[k] = (+F.stock[k] || 0) + n; }};
})();
