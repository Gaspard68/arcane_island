/* Module Économie : banque, restaurant, élevage de montures, gemmes, métier de mineur, teintures */
(() => {
  'use strict';
  const DAY = 86400000;
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const refresh = () => { if (panelOpen) renderPanel(); refreshHud(true); };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const pay = n => { if (S.gold < n) { toast(`Il te manque ${fmt(n - S.gold)} $`, '#ff9a8b'); sfx('error', 0.2); return false; } S.gold -= n; return true; };
  ['banque', 'resto', 'elevage', 'gemmes', 'mineur', 'teintures', 'especes'].forEach(k => SAVE_MAPS.push(k));

  /* ================= 21. BANQUE À INTÉRÊTS ================= */
  const bk = () => { S.banque = Object.assign({solde: 0, last: srvNow()}, S.banque || {}); return S.banque; };
  function bankAccrue() {
    const b = bk(), now = srvNow(), days = Math.floor((now - b.last) / DAY);
    if (days <= 0) return 0;
    let gain = 0;
    for (let i = 0; i < Math.min(days, 3650); i++) { const g = Math.min(Math.floor(b.solde * 0.01), 1000000); b.solde += g; gain += g; }
    b.last += days * DAY; persist();
    if (gain > 0) toast(`🏦 Intérêts : +${fmt(gain)} $ (${days} jour${days > 1 ? 's' : ''})`, '#ffc933');
    return gain;
  }
  PANELS.banque = {
    title: () => '🏦 Banque',
    html: () => {
      const b = bk(), next = Math.max(0, b.last + DAY - srvNow()), h = Math.floor(next / 3600000), m = Math.floor(next / 60000) % 60;
      const amts = [[1000, '1 000'], [10000, '10 000'], [100000, '100 000'], ['tout', 'Tout']];
      return item(`Ton compte : ${fmt(b.solde)} $`, `Ton argent en banque gagne <b>1 % par jour</b> (jours réels, maximum +1 000 000 $ par jour). Prochains intérêts dans ${h} h ${m} min : environ +${fmt(Math.min(Math.floor(b.solde * 0.01), 1000000))} $. L'argent en banque est à l'abri !`)
        + item('Déposer', `Tu as ${fmt(S.gold)} $ sur toi.`) + `<div class="row" style="gap:6px;flex-wrap:wrap">${amts.map(([v, t]) => btn('banque_dep', t, ` data-k="${v}"`, 'green')).join('')}</div>`
        + item('Retirer', 'Reprends ton argent quand tu veux.') + `<div class="row" style="gap:6px;flex-wrap:wrap">${amts.map(([v, t]) => btn('banque_ret', t, ` data-k="${v}"`, 'alt')).join('')}</div>`;
    }
  };
  ACTS.banque_dep = b => { bankAccrue(); const B = bk(), n = b.dataset.k === 'tout' ? Math.floor(S.gold) : Math.min(+b.dataset.k, Math.floor(S.gold)); if (n <= 0) { toast('Tu n’as pas d’argent à déposer', '#ff9a8b'); return; } S.gold -= n; B.solde += n; sfx('coin', 0.2); toast(`🏦 Déposé : ${fmt(n)} $`, '#7ee0a1'); persist(); refresh(); };
  ACTS.banque_ret = b => { bankAccrue(); const B = bk(), n = b.dataset.k === 'tout' ? B.solde : Math.min(+b.dataset.k, B.solde); if (n <= 0) { toast('Ton compte est vide', '#ff9a8b'); return; } B.solde -= n; S.gold += n; sfx('coin', 0.2); toast(`🏦 Retiré : ${fmt(n)} $`, '#7ee0a1'); persist(); refresh(); };
  const openBank = () => { bankAccrue(); openPanel('banque'); };
  CMDS['/banque'] = () => openBank();
  CMDS['/banquejour'] = () => { if (!admin()) return; bk().last -= DAY; openBank(); log('Admin : un jour de plus est passé pour la banque.', '#c9bfff'); };

  /* ================= 23. RESTAURANT ================= */
  const DISHES = {
    soupe: {name: 'Soupe de carottes', ico: '🥣', need: {carotte: 2}, rep: 1},
    salade: {name: 'Salade magique', ico: '🥗', need: {herbe: 1, carotte: 1}, rep: 1},
    grille: {name: 'Poisson grillé', ico: '🐟', need: {poisson: 1}, rep: 1},
    tarte: {name: 'Tarte aux fraises', ico: '🥧', need: {fraise: 2, carotte: 1}, rep: 2},
    potion: {name: 'Potion-citrouille', ico: '🎃', need: {citrouille: 1, herbe: 1}, rep: 3},
    lune: {name: 'Plat de la lune', ico: '🌙', need: {lune: 1, rare: 1}, rep: 4},
    omelette: {name: 'Omelette', ico: '🍳', need: {oeuf: 2}, rep: 1, ferme: true},
    crepes: {name: 'Crêpes', ico: '🥞', need: {lait: 1, oeuf: 1}, rep: 2, ferme: true},
    gateau: {name: 'Gâteau au lait', ico: '🎂', need: {lait: 1, oeuf: 2, fraise: 1}, rep: 3, ferme: true}
  };
  /* produits de la ferme (module Ferme : S.ferme.stock) */
  const FERME_PRIX = {oeuf: 150, lait: 400};
  const fStock = () => (S.ferme && S.ferme.stock) || {};
  const fermeOn = () => !!(S.ferme && S.ferme.an && Object.values(S.ferme.an).some(n => +n > 0)) || Object.keys(FERME_PRIX).some(k => +fStock()[k] > 0);
  const ING = {carotte: '🥕 carotte', fraise: '🍓 fraise', herbe: '🌿 herbe magique', citrouille: '🎃 citrouille', lune: '🌸 fleur de lune', poisson: '🐟 poisson', rare: '🐠 poisson rare', oeuf: '🥚 œuf', lait: '🥛 lait'};
  const rs = () => { S.resto = Object.assign({orders: [], served: 0, next: 0}, S.resto || {}); if (!Array.isArray(S.resto.orders)) S.resto.orders = Object.values(S.resto.orders || {}); return S.resto; };
  const repLvl = () => Math.min(10, 1 + Math.floor(Math.sqrt(rs().served / 3)));
  const maxOrders = () => 3 + Math.floor((repLvl() - 1) / 3);
  function newOrder() {
    const lv = repLvl(), ks = Object.keys(DISHES).filter(k => DISHES[k].rep <= lv && (!DISHES[k].ferme || fermeOn())), names = ['Léa', 'Tom', 'Zoé', 'Hugo', 'Inès', 'Nino', 'Jade', 'Max', 'Lou', 'Sami'];
    return {d: ks[Math.floor(Math.random() * ks.length)], m: +(2 + Math.random()).toFixed(2), who: names[Math.floor(Math.random() * names.length)]};
  }
  function restoFill(force) {
    const r = rs(), now = Date.now();
    if (!r.orders.length && !r.next) { while (r.orders.length < 3) r.orders.push(newOrder()); r.next = now + 120000; persist(); return; }
    let ch = false;
    while (r.orders.length < maxOrders() && (force || now >= r.next)) { r.orders.push(newOrder()); r.next = Math.max(r.next, now) + 120000; ch = true; if (force && r.orders.length >= maxOrders()) break; }
    if (r.orders.length >= maxOrders() && now >= r.next) r.next = now + 120000;
    if (ch) persist();
  }
  const crops = () => (gardenS() || {crops: {}}).crops;
  function fishPick(fish, rare) {
    let best = null, bp = Infinity;
    Object.keys(fish).forEach(k => { if (!(fish[k] > 0) || k.endsWith('*')) return; const F = FISH_DB[k]; if (!F || (rare && F.rar === 'c')) return; const p = fishPrice(k, false); if (p < bp) { bp = p; best = k; } });
    return best;
  }
  function plan(dk) {
    const D = DISHES[dk], C = crops(), fish = Object.assign({}, S.fish || {}), P = {crops: {}, fish: [], raw: 0};
    for (const [k, n] of Object.entries(D.need)) {
      if (k === 'poisson' || k === 'rare') { for (let i = 0; i < n; i++) { const f = fishPick(fish, k === 'rare'); if (!f) return null; fish[f]--; P.fish.push(f); P.raw += fishPrice(f, false); } }
      else if (FERME_PRIX[k]) { if ((+fStock()[k] || 0) < n) return null; P.ferme = P.ferme || {}; P.ferme[k] = n; P.raw += FERME_PRIX[k] * n; }
      else { if ((C[k] || 0) < n) return null; P.crops[k] = n; P.raw += CROPS[k].sell * n; }
    }
    return P;
  }
  const dishRaw = dk => Object.entries(DISHES[dk].need).reduce((s, [k, n]) => s + n * (k === 'poisson' ? fishPrice(Object.keys(FISH_DB).find(x => FISH_DB[x].rar === 'c'), false) : k === 'rare' ? fishPrice(Object.keys(FISH_DB).find(x => FISH_DB[x].rar === 'r'), false) : FERME_PRIX[k] || CROPS[k].sell), 0);
  const atResto = () => worldId === 'commerce' || (IS_ADMIN && S.cheats);
  PANELS.resto = {
    title: () => '🍽️ Restaurant',
    html: () => {
      restoFill(); const r = rs(), lv = repLvl(), wait = Math.max(0, Math.ceil((r.next - Date.now()) / 1000));
      let h = item(`Réputation : niveau ${lv} / 10 · ${fmt(r.served)} plat(s) servi(s)`, `Cuisine avec les légumes de ton potager et tes poissons. Chaque plat rapporte 2 à 3 fois le prix des ingrédients, plus un pourboire (+${lv * 5} %). Plus ta réputation monte, plus il y a de clients (${maxOrders()} max) et de nouveaux plats. ${r.orders.length < maxOrders() ? `Prochain client dans ${Math.floor(wait / 60)} min ${wait % 60} s.` : 'Toutes les tables sont prises !'}`);
      if (!atResto()) h += item('📍 Le restaurant est sur l’Île du Commerce', 'Va voir le chef là-bas pour servir les clients.');
      h += '<div class="bgrid">' + r.orders.map((o, i) => {
        const D = DISHES[o.d]; if (!D) return ''; const P = plan(o.d), raw = P ? P.raw : dishRaw(o.d), gain = Math.round(raw * o.m * (1 + lv * 0.05));
        return `<div class="item"><b>${D.ico} ${esc(o.who)} veut : ${D.name}</b><small>Ingrédients : ${Object.entries(D.need).map(([k, n]) => `${n} × ${ING[k]}`).join(', ')}<br>Paye environ ${fmt(gain)} $</small>${P && atResto() ? btn('resto_serve', 'Servir', ` data-k="${i}"`, 'green') : `<small style="color:#ff9a8b">${P ? 'Va au restaurant' : 'Il te manque des ingrédients'}</small>`}</div>`;
      }).join('') + '</div>';
      const C = crops(); h += item('Ton garde-manger', ['carotte', 'fraise', 'herbe', 'citrouille', 'lune'].map(k => `${ING[k]} : ${C[k] || 0}`).join(' · ') + ` · 🐟 poissons : ${Object.entries(S.fish || {}).filter(([k]) => !k.endsWith('*')).reduce((s, [, n]) => s + n, 0)}` + (fermeOn() ? ` · ${ING.oeuf} : ${Math.floor(+fStock().oeuf || 0)} · ${ING.lait} : ${Math.floor(+fStock().lait || 0)}` : ''));
      return h;
    }
  };
  ACTS.resto_serve = b => {
    if (!atResto()) { toast('Va au restaurant de l’Île du Commerce', '#ff9a8b'); return; }
    const r = rs(), i = +b.dataset.k, o = r.orders[i]; if (!o) return; const P = plan(o.d); if (!P) { toast('Il te manque des ingrédients', '#ff9a8b'); return; }
    const C = crops(); Object.entries(P.crops).forEach(([k, n]) => { C[k] -= n; if (!C[k]) delete C[k]; });
    P.fish.forEach(f => { S.fish[f]--; if (!S.fish[f]) delete S.fish[f]; });
    if (P.ferme) { const st = fStock(); Object.entries(P.ferme).forEach(([k, n]) => { st[k] = Math.max(0, (+st[k] || 0) - n); }); }
    const lv0 = repLvl(), base = Math.round(P.raw * o.m), tip = Math.round(P.raw * lv0 * 0.05);
    S.gold += base + tip; r.served++; r.orders.splice(i, 1);
    sfx('coin', 0.3); toast(`🍽️ ${o.who} adore ton ${DISHES[o.d].name} ! +${fmt(base)} $ + ${fmt(tip)} $ de pourboire`, '#ffc933');
    if (repLvl() > lv0) { sfx('level', 0.3); toast(`⭐ Ton restaurant monte au niveau ${repLvl()} de réputation !`, '#7ee0a1'); }
    persist(); refresh();
  };
  CMDS['/restaurant'] = () => openPanel('resto');
  CMDS['/restook'] = () => { if (!admin()) return; const r = rs(); r.next = 0; r.orders = []; restoFill(true); const C = crops(); ['carotte', 'fraise', 'herbe', 'citrouille', 'lune'].forEach(k => C[k] = (C[k] || 0) + 5); persist(); openPanel('resto'); log('Admin : nouveaux clients + 5 de chaque légume.', '#c9bfff'); };
  function buildResto() {
    const spots = [[-13, 24], [13, -23], [-20, 15], [-8, -24], [24, 14]], x0z = spots.find(([x, z]) => !colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + 3)) || spots[0], [x, z] = x0z;
    const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.lookAt(0, g.position.y, 0); worldGroup.add(g);
    const add = (m, px, py, pz) => { m.position.set(px, py, pz); g.add(m); return m; };
    add(B(3.2, 1.05, 1.0, 0xf2ead2), 0, 0.52, 0); add(B(3.4, 0.1, 1.2, 0xc0392b), 0, 1.08, 0);
    [-1, 1].forEach(s => add(B(0.12, 2.8, 0.12, 0x6b4a2e), s * 1.55, 1.4, -0.5));
    add(B(3.6, 0.08, 1.8, 0xffffff), 0, 2.8, -0.1).rotation.x = 0.22;
    add(CYL(0.35, 0.35, 0.3, 0x3a3a52, 12), -0.8, 1.28, 0); add(SPH(0.22, 0xff8a2a), 0.7, 1.3, 0); nd(g, 'resto');
    colliders.push({x, z, r: 1.7});
    const back = new THREE.Vector3(0, 0, -1.6).applyQuaternion(g.quaternion).add(g.position);
    makeNPC(back.x, back.z, {skin: 0xf5c99b, shirt: 0xffffff, pants: 0x1d2340, hat: 0xffffff}, 'Chef — Restaurant', () => openPanel('resto'), 'Servir les clients du restaurant');
    addLabel(g, 3.6, '🍽️ Restaurant', 'portal');
  }

  /* ================= 24. ÉLEVAGE DE MONTURES ================= */
  const ELEV_COST = 5000, ELEV_T = 30 * 60000;
  /* 2.169 : plusieurs élevages en même temps : 1 place, 3 places pour les VIP. S.elevage = {sa, sb, slots: [{a, b, until}]}
     (l'ancien format {a, b, until} est repris tout seul) */
  const ELEV_MAX = () => S.vip ? 3 : 1;
  const el = () => { const E = Object.assign({}, S.elevage || {}); if (!Array.isArray(E.slots)) E.slots = []; if (E.until) { E.slots.push({a: E.a, b: E.b, until: E.until}); delete E.a; delete E.b; delete E.until; } S.elevage = E; return E; };
  /* 2.168 : l'élevage crée une NOUVELLE ESPÈCE : 'hyb_<parent1>__<parent2>' — la forme du parent 1, les couleurs du parent 2,
     un nom fait des deux noms, les pouvoirs des deux réunis et un peu plus de vitesse. La définition se reconstruit à partir
     du nom de l'espèce : les autres joueurs la voient aussi, sans rien télécharger. */
  const HYB = /^hyb_(.+?)__(.+)$/;
  const hybParts = t => { const m = HYB.exec(t || ''); return m ? [m[1], m[2]] : null; };
  const word = n => (String(n || '').match(/[\p{L}]+/u) || ['Bête'])[0];
  function hybName(a, b) {
    const wa = word(a), wb = word(b), pa = wa.slice(0, Math.max(2, Math.ceil(wa.length * 0.6))), pb = wb.slice(Math.floor(wb.length / 2));
    const n = (pa + pb).toLowerCase(); return n.charAt(0).toUpperCase() + n.slice(1);
  }
  function hybFx(fa, fb) {
    const o = {}; [fa || {}, fb || {}].forEach(f => Object.entries(f).forEach(([k, v]) => {
      if (typeof v === 'boolean') o[k] = o[k] || v;
      else if (k === 'armor') o[k] = Math.min(o[k] == null ? 1 : o[k], v);
      else if (typeof v === 'number') o[k] = Math.max(o[k] == null ? v : o[k], v);
    })); return o;
  }
  function hybRegister(t) {
    if (MOUNTS[t]) return true; const pp = hybParts(t); if (!pp) return false; const [a, b] = pp;
    const A = ENEMIES[a], Bd = ENEMIES[b], MA = MOUNTS[a], MB = MOUNTS[b]; if (!A || !Bd || !MA || !MB) return false;
    const name = hybName(MA.name, MB.name);
    ENEMIES[t] = Object.assign({}, A, {name, color: Bd.color, accent: Bd.accent != null ? Bd.accent : A.accent, size: Math.min(2.2, (A.size + Bd.size) / 2), boss: false, miniboss: false, fixedHp: undefined, hybrid: [a, b], baseDef: A.baseDef || A}); /* 2.218.1 : le nouveau modèle 3D du parent qui donne la forme (et pas l'ancien) */
    const fly = MA.fly === 'all' || MB.fly === 'all' ? 'all' : (MA.fly || MB.fly || undefined);
    MOUNTS[t] = {name, speed: +(Math.max(MA.speed || 1, MB.speed || 1) + 0.1).toFixed(2), seat: MA.seat, fly, perk: `Nouvelle espèce (${MA.name} × ${MB.name}) : ${MA.perk || ''}${MB.perk ? ' · ' + MB.perk : ''}`, fx: hybFx(MA.fx, MB.fx), hybrid: [a, b]};
    if (typeof SPECIALS !== 'undefined' && !SPECIALS[t] && (SPECIALS[a] || SPECIALS[b])) SPECIALS[t] = SPECIALS[a] || SPECIALS[b];
    return true;
  }
  MOUNT_RESOLVERS.push(hybRegister);
  /* toutes les espèces de la partie sont prêtes dès le début (boîtes, Sanctuaire, coffre) */
  function hybAll() { if (!S) return; const L = [].concat(...(S.boxes || []), S.sanct || [], S.chestMounts || []); L.forEach(m => m && m.type && hybRegister(m.type)); Object.keys(S.especes || {}).forEach(hybRegister); }
  HOOK.start.push(hybAll);
  const baseOf = (t, first) => { const pp = hybParts(t); return pp ? pp[first ? 0 : 1] : t; };
  /* 2.204 : on choisit à quoi ressemble le bébé : forme et couleurs de l'un ou l'autre parent */
  const LOOKS = {ab: ['Forme du parent 1, couleurs du parent 2', '🧬'], ba: ['Forme du parent 2, couleurs du parent 1', '🧬'], aa: ['Tout comme le parent 1', '1️⃣'], bb: ['Tout comme le parent 2', '2️⃣']};
  function babyType(a, b, look) {
    if (!a && !b) return null; if (!a) a = b; if (!b) b = a;
    if (look === 'aa') return a.type; if (look === 'bb') return b.type;
    const [x, y] = look === 'ba' ? [b, a] : [a, b], s = baseOf(x.type, true), c = baseOf(y.type, false);
    return s === c ? s : 'hyb_' + s + '__' + c;
  }
  const lookPic = t => { try { return (typeof BESTI !== 'undefined' && BESTI.img[t]) || (typeof bestiShot === 'function' && ENEMIES[t] ? bestiShot(t) : ''); } catch (e) { return ''; } };
  const mName = m => m ? (hybRegister(m.type), `${(MOUNTS[m.type] || {}).name || m.type}${m.gold ? ' ✨doré' : ''}${m.mix ? ` (hybride ${(MOUNTS[m.mix] || {}).name || m.mix})` : ''}${hybParts(m.type) ? ' 🧬' : ''}`) : '?';
  /* 2.218 : encore plus de choix : couleur du corps, couleur des détails et taille du bébé (m.lk, 3 caractères, voir lookDef) */
  const cust = () => { const E = el(); return typeof E.cust === 'string' && (E.cust === '000' || lookOk(E.cust)) ? E.cust : '000'; };
  const setCust = (i, ch) => { const c = cust().split(''); c[i] = ch; el().cust = c.join(''); };
  /* 2.219 : couleur de chaque partie : paires (partie, couleur) après les 3 premiers caractères */
  const fl = lk => 3 + (lookFeat(lk).len || 0);
  const partsOf = lk => { const o = {}; for (let i = fl(lk); i + 1 < lk.length; i += 2) o[parseInt(lk[i], 16)] = lk[i + 1]; return o; };
  const setPart = (pi, ch) => { const lk = cust(), o = partsOf(lk); if (ch === '0') delete o[pi]; else o[pi] = ch; el().cust = lk.slice(0, fl(lk)) + Object.keys(o).map(Number).sort((x, y) => x - y).map(k => k.toString(16) + o[k]).join(''); };
  const PART_N = {}, PART_PIC = {};
  function partCount(t) {
    if (PART_N[t] != null) return PART_N[t];
    try { const cr = t === 'dragon_ancien' && typeof bestiMake === 'function' ? bestiMake(t) : makeCreature(ENEMIES[t]); const n = Math.min(16, paintIdx(cr.g, {})); cr.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); return n; } catch (e) { return 0; }
  }
  function partPic(t, i) {
    const k = t + '|' + i; if (PART_PIC[k]) return PART_PIC[k];
    const K = t === 'dragon_ancien' ? t : '__elevpart'; try { if (K !== t) ENEMIES[K] = ENEMIES[t]; const u = bestiShot(K, g => { const sel = {}; for (let j = 0; j < 16; j++) sel[j] = j === i ? 0xff2bd6 : 0xd9d9d9; paintIdx(g, sel); }); return (PART_PIC[k] = u); } catch (e) { return ''; } finally { if (K !== t) delete ENEMIES[K]; }
  }
  /* les modèles d'animaux arrivent un peu après : on recompte les parties une fois */
  const partWait = {};
  function partsReady(t) {
    const n = partCount(t); if (PART_N[t] != null) return n;
    if (!partWait[t]) { partWait[t] = 1; setTimeout(() => { PART_N[t] = partCount(t); Object.keys(PART_PIC).forEach(k => { if (k.startsWith(t + '|')) delete PART_PIC[k]; }); if (panelOpen === 'elevage') keepScroll(); }, 2500); }
    return n;
  }
  function partsHtml(t) {
    const n = partsReady(t); if (!n) return ''; const lk = cust(), o = partsOf(lk), E = el(), cur = Math.max(0, Math.min(n - 1, +E.part || 0));
    let h = `<div class="item"><b>🎨 Couleur de chaque partie du corps</b><small>Touche une partie : elle est en rose sur la petite photo (tête, yeux, dents, cornes, pattes, queue…). Choisis ensuite sa couleur. ↺ = sa couleur normale. ${n} parties.</small><div class="row" style="flex-wrap:wrap;gap:5px;margin:6px 0">`;
    for (let i = 0; i < n; i++) { const pic = partPic(t, i), c = o[i] ? hex(LOOK_PAL[parseInt(o[i], 36)]) : null;
      h += `<button class="btn ${i === cur ? 'green' : 'alt'}" data-act="elevage_part" data-i="${i}" style="min-width:0;padding:3px;display:flex;flex-direction:column;align-items:center;gap:2px">${pic ? `<img src="${pic}" alt="" style="width:56px;height:56px">` : ''}<small>${i + 1}${c ? ` <span style="display:inline-block;width:12px;height:12px;border:2px solid var(--ink);border-radius:4px;background:${c};vertical-align:middle"></span>` : ''}</small></button>`; }
    h += `</div><small><b>Couleur de la partie ${cur + 1}</b></small><div class="row" style="flex-wrap:wrap;gap:5px;margin:4px 0 8px">`;
    h += LOOK_PAL.map((_, k) => { const col = k ? hex(LOOK_PAL[k]) : null, on = (o[cur] || '0') === k.toString(36);
      return `<button class="btn alt" data-act="elevage_pcol" data-v="${k.toString(36)}" title="${col || 'Couleur normale'}" style="min-width:0;width:34px;height:34px;padding:0;background:${col || '#fff'};${on ? 'outline:4px solid #ffc933;outline-offset:1px;' : ''}">${k ? '' : '↺'}</button>`; }).join('');
    return h + `</div>${Object.keys(o).length ? btn('elevage_p0', '↺ Toutes les parties normales', '', 'alt') : ''}</div>`;
  }
  ACTS.elevage_part = b => { el().part = Math.max(0, Math.min(15, +b.dataset.i || 0)); persist(); keepScroll(); };
  ACTS.elevage_pcol = b => { const v = String(b.dataset.v || '0'); if (!/^[0-9a-z]$/.test(v) || parseInt(v, 36) >= LOOK_PAL.length) return; setPart(Math.max(0, Math.min(15, +el().part || 0)), v); persist(); keepScroll(); };
  ACTS.elevage_p0 = () => { el().cust = cust().slice(0, fl(cust())); persist(); keepScroll(); };
  /* 2.219 : bébé en forme de dragon : nombre de têtes, ailes et cornes au choix */
  const setFeat = (k, v) => { const lk = cust(), f = lookFeat(lk); if (v == null) delete f[k]; else f[k] = v; const s = ['h', 'w', 'k'].filter(x => f[x] != null).map(x => x + f[x]).join(''); el().cust = lk.slice(0, 3) + s + lk.slice(fl(lk)); };
  const dragonForm = t => t === 'dragon_ancien' || (ENEMIES[t] && ENEMIES[t].shape === 'dragon' && !ENEMIES[t].boss);
  const hydraOf = (a, b) => [a, b].some(m => m && /hydre/.test(m.type || '')); /* plusieurs têtes : seulement si un parent est une hydre */
  function featHtml(t, hyd) {
    if (!dragonForm(t)) return '';
    const f = lookFeat(cust()), b = (k, v, label) => `<button class="btn ${(f[k] == null ? 'd' : String(f[k])) === String(v) ? 'green' : 'alt'}" data-act="elevage_feat" data-k="${k}" data-v="${v}">${label}</button>`;
    const lv = k => [b(k, 'd', 'Comme l’espèce'), b(k, 0, 'Aucune'), b(k, 1, 'Petites'), b(k, 2, 'Normales'), b(k, 3, 'Grandes')].join('');
    return `<div class="item"><b>🐉 Corps du bébé dragon</b><small>Choisis les ailes et les cornes${hyd ? ', et le nombre de têtes (un parent est une hydre)' : ''}. La photo change en direct.</small>`
      + (hyd ? `<small style="margin-top:6px"><b>Têtes</b></small><div class="row" style="gap:5px;flex-wrap:wrap">${b('h', 'd', 'Comme l’espèce')}${b('h', 1, '1 tête')}${b('h', 2, '2 têtes')}${b('h', 3, '3 têtes')}</div>` : `<small style="margin-top:6px">🐲 Plusieurs têtes : seulement si un des parents est une hydre.</small>`)
      + `<small style="margin-top:6px"><b>Ailes</b></small><div class="row" style="gap:5px;flex-wrap:wrap">${lv('w')}</div>`
      + `<small style="margin-top:6px"><b>Cornes</b></small><div class="row" style="gap:5px;flex-wrap:wrap">${lv('k')}</div></div>`;
  }
  ACTS.elevage_feat = b => { const k = b.dataset.k, v = b.dataset.v; if (!['h', 'w', 'k'].includes(k)) return; if (v === 'd') setFeat(k, null); else { const n = +v; if (!(n >= 0 && n <= 3) || (k === 'h' && n < 1)) return; setFeat(k, n); } persist(); keepScroll(); };
  /* 2.219 : pouvoirs au choix (seulement pour une nouvelle espèce 🧬, qui a les deux parents dans son nom) */
  const pw = () => { const E = el(); return typeof E.pw === 'string' && /^[d012][d01][d12][d0123]$/.test(E.pw) ? E.pw : 'dddd'; };
  const setPw = (i, ch) => { const c = pw().split(''); c[i] = ch; el().pw = c.join(''); };
  function powersHtml(t) {
    const B = MOUNTS[t]; if (!B || !B.hybrid) return item('⚡ Pouvoirs du bébé', 'Le bébé a les pouvoirs de son espèce. Pour choisir ses pouvoirs (attaque spéciale, vol, vitesse, bonus), choisis un modèle 🧬 qui mélange les deux parents.');
    const [a, b] = B.hybrid, MA = MOUNTS[a] || {}, MB = MOUNTS[b] || {}, p = pw(), nA = esc(MA.name || a), nB = esc(MB.name || b);
    const ch = (i, v, label) => `<button class="btn ${p[i] === v ? 'green' : 'alt'}" data-act="elevage_pw" data-i="${i}" data-v="${v}">${label}</button>`;
    const sA = SPECIALS[a], sB = SPECIALS[b], flyAny = MA.fly || MB.fly;
    const D = mountDefOf({type: t, pw: p}), sp = D.spOv !== undefined ? D.spOv : SPECIALS[t];
    let h = `<div class="item"><b>⚡ Pouvoirs du bébé</b><small>Choisis ce que le bébé aura. « Les deux » = comme l’espèce (tout réuni).</small>`;
    h += `<small style="margin-top:6px"><b>Attaque spéciale</b></small><div class="row" style="gap:5px;flex-wrap:wrap">${ch(0, 'd', 'Comme l’espèce')}${sA ? ch(0, '1', `${nA} : ${esc(sA.name || '')}`) : ''}${sB ? ch(0, '2', `${nB} : ${esc(sB.name || '')}`) : ''}${ch(0, '0', 'Aucune')}</div>`;
    h += `<small style="margin-top:6px"><b>Vol</b></small><div class="row" style="gap:5px;flex-wrap:wrap">${ch(1, 'd', 'Comme l’espèce')}${flyAny ? ch(1, '1', '🪽 Vole') : ''}${ch(1, '0', 'Ne vole pas')}</div>`;
    h += `<small style="margin-top:6px"><b>Vitesse</b></small><div class="row" style="gap:5px;flex-wrap:wrap">${ch(2, 'd', `La plus rapide +0,1 (×${B.speed})`)}${ch(2, '1', `${nA} (×${MA.speed || 1})`)}${ch(2, '2', `${nB} (×${MB.speed || 1})`)}</div>`;
    h += `<small style="margin-top:6px"><b>Bonus</b></small><div class="row" style="gap:5px;flex-wrap:wrap">${ch(3, 'd', 'Les deux')}${ch(3, '1', nA)}${ch(3, '2', nB)}${ch(3, '0', 'Aucun')}</div>`;
    h += `<small style="margin-top:8px">➡️ <b>Le bébé aura</b> : vitesse ×${D.speed}${D.fly ? ' · vole' : ' · ne vole pas'} · attaque spéciale : ${sp ? esc(sp.name || '') : 'aucune'} · bonus : ${esc(D.perk || 'aucun')}</small></div>`;
    return h;
  }
  ACTS.elevage_pw = b => { const i = +b.dataset.i, v = String(b.dataset.v || 'd'); if (!(i >= 0 && i <= 3) || !/^[d0123]$/.test(v)) return; setPw(i, v); persist(); keepScroll(); };
  const hex = n => '#' + (n >>> 0).toString(16).padStart(6, '0');
  function custPic(t, lk) {
    if (typeof bestiShot !== 'function' || !ENEMIES[t]) return '';
    if (!lookOk(lk)) return lookPic(t);
    if (t === 'dragon_ancien') { try { BESTI.feat = drgFeatO(lk); return bestiShot(t, g => paintIdx(g, lookPartsSel(lk))); } catch (e) { return ''; } finally { BESTI.feat = null; } } /* son propre modèle */
    const K = '__elevprev'; try { ENEMIES[K] = lookDef(t, lk); return bestiShot(K, lk.length > fl(lk) ? g => paintIdx(g, lookPartsSel(lk)) : null); } catch (e) { return ''; } finally { delete ENEMIES[K]; }
  }
  function custHtml(t) {
    if (!t || !(hybRegister(t) || MOUNTS[t]) || !ENEMIES[t]) return '';
    const lk = cust(), d = ENEMIES[t], pic = custPic(t, lk), sz = lookSize(lk);
    const sw = (i, k) => { const cur = lk[i] === k.toString(36), col = k ? hex(LOOK_PAL[k]) : null;
      return `<button class="btn alt" data-act="elevage_cust" data-i="${i}" data-v="${k.toString(36)}" title="${k ? col : 'Comme l’espèce'}" style="min-width:0;width:34px;height:34px;padding:0;${col ? `background:${col};` : `background:linear-gradient(135deg,${hex(i ? (d.accent != null ? d.accent : d.color) : d.color)} 50%,#fff 50%);`}${cur ? 'outline:4px solid #ffc933;outline-offset:1px;' : ''}">${k ? '' : '↺'}</button>`; };
    const row = i => `<div class="row" style="flex-wrap:wrap;gap:5px;margin:4px 0 8px">${LOOK_PAL.map((_, k) => sw(i, k)).join('')}</div>`;
    return `<div class="item"><b>🖌️ Encore plus de choix</b><small>Choisis toi-même la couleur du corps, la couleur des détails et la taille. ↺ = comme l’espèce. Ça se voit sur ta monture, par les autres joueurs, et ça reste si tu la vends ou la donnes.</small>`
      + `<div style="text-align:center;margin:6px 0">${pic ? `<img src="${pic}" alt="" style="width:${Math.round(130 * sz)}px;height:${Math.round(130 * sz)}px;border:3px solid var(--ink);border-radius:14px;background:#f4f1ff">` : ''}</div>`
      + `<small><b>Couleur du corps</b></small>${row(0)}<small><b>Couleur des détails</b> (cornes, pattes, crête…)</small>${row(1)}`
      + `<small><b>Taille : ×${sz.toFixed(2).replace('.', ',')}</b> (de ×0,60 à ×1,50)</small><input id="elevSz" type="range" min="0" max="19" step="1" value="${parseInt(lk[2], 36)}" style="width:100%">`
      + `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${btn('elevage_cust0', '↺ Tout comme l’espèce', '', 'alt')}</div></div>`;
  }
  const keepScroll = () => { const sc = $('#panelBody').scrollTop; renderPanel(); $('#panelBody').scrollTop = sc; };
  ACTS.elevage_cust = b => { const i = +b.dataset.i, v = String(b.dataset.v || '0'); if (!(i === 0 || i === 1) || !/^[0-9a-z]$/.test(v) || parseInt(v, 36) >= LOOK_PAL.length) return; setCust(i, v); persist(); keepScroll(); };
  ACTS.elevage_cust0 = () => { el().cust = '000' + cust().slice(3); persist(); keepScroll(); };
  document.addEventListener('change', ev => { if (!ev.target || ev.target.id !== 'elevSz' || panelOpen !== 'elevage') return; const n = Math.max(0, Math.min(19, Math.round(+ev.target.value) || 0)); setCust(2, n.toString(36)); persist(); keepScroll(); });
  PANELS.elevage = {
    title: () => '🐣 Élevage de montures',
    html: () => {
      const E = el(), now = Date.now();
      let h = item('Comment ça marche', `Choisis deux montures d’espèces différentes, paye ${fmt(ELEV_COST)} $ et attends 30 minutes : un bébé d’une <b>toute nouvelle espèce</b> 🧬 naît ! Tu choisis à quoi il ressemble : un mélange (la forme d’un parent et les couleurs de l’autre), avec un nom fait des deux, <b>les pouvoirs des deux parents</b> réunis et un peu plus de vitesse, ou tout comme l’un des deux parents. Si un parent est doré : 25 % de chance d’avoir un bébé doré. Les parents restent avec toi.`);
      const max = ELEV_MAX(), used = E.slots.length;
      h += item(`🏠 Places d’élevage : ${used} / ${max}`, S.vip ? 'VIP : tu peux faire 3 élevages en même temps.' : 'Tu peux faire 1 élevage à la fois (3 en même temps avec le VIP).');
      E.slots.forEach((sl, i) => {
        const left = sl.until - now;
        if (left > 0) h += item(`🥚 Élevage ${i + 1} : le bébé grandit…`, `${esc(mName(findMount(sl.a)))} + ${esc(mName(findMount(sl.b)))} · encore ${Math.floor(left / 60000)} min ${Math.floor(left / 1000) % 60} s`);
        else h += item(`🐣 Élevage ${i + 1} : le bébé est prêt !`, `${esc(mName(findMount(sl.a)))} + ${esc(mName(findMount(sl.b)))}`) + btn('elevage_get', 'Récupérer le bébé', ` data-i="${i}"`, 'green');
      });
      if (used) h += btn('elevage_ref', 'Actualiser', '', 'alt');
      if (used >= max) return h;
      const all = allMounts();
      if (all.length < 2) return h + item('Il te faut au moins 2 montures', 'Apprivoise des montures dans les îles.');
      { const sp = Object.keys(S.especes || {}).filter(hybRegister); h += item(`🧬 Espèces créées : ${sp.length}`, sp.length ? sp.map(t => esc(MOUNTS[t].name) + ' (' + esc(MOUNTS[t].hybrid.map(k => (MOUNTS[k] || {}).name || k).join(' × ')) + ')').join(' · ') : 'Aucune pour l’instant : lance ton premier élevage !'); }
      { const a0 = findMount(E.sa), b0 = findMount(E.sb); if (a0 && b0) {
        const look = LOOKS[E.look] ? E.look : 'ab';
        h += `<div class="item"><b>🎨 À quoi ressemblera le bébé ?</b><small>Touche le modèle que tu veux.</small><div class="bgrid" style="margin-top:6px">` + (() => { const seen = new Set(); return Object.keys(LOOKS).map(k => { const tt = babyType(a0, b0, k); if (!tt || seen.has(tt) || !(hybRegister(tt) || MOUNTS[tt])) return ''; seen.add(tt); const pic = lookPic(tt);
          return `<button class="btn ${k === look ? 'green' : 'alt'}" data-act="elevage_look" data-k="${k}" style="display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px">${pic ? `<img src="${pic}" alt="" style="width:84px;height:84px">` : `<span style="font-size:30px">${LOOKS[k][1]}</span>`}<b>${esc((MOUNTS[tt] || {}).name || tt)}</b><small>${LOOKS[k][0]}</small></button>`; }).join(''); })() + '</div></div>';
        h += custHtml(babyType(a0, b0, look)) + featHtml(babyType(a0, b0, look), hydraOf(a0, b0)) + partsHtml(babyType(a0, b0, look)) + powersHtml(babyType(a0, b0, look));
      } }
      { const a0 = findMount(E.sa), b0 = findMount(E.sb); if (a0 && b0) { const t = babyType(a0, b0, LOOKS[E.look] ? E.look : 'ab'); if (t && (hybRegister(t) || MOUNTS[t])) { const D = mountDefOf({type: t, pw: pw()}); h += item('🔮 Le bébé sera…', `<b>${esc(MOUNTS[t].name)}</b>${hybParts(t) ? ' 🧬' : ''} · vitesse ×${D.speed}${D.fly ? ' · vole' : ''}<br>${esc(D.perk || '')}`); } } }
      h += item(`Parents choisis`, `1 : ${E.sa != null && findMount(E.sa) ? esc(mName(findMount(E.sa))) : '—'} · 2 : ${E.sb != null && findMount(E.sb) ? esc(mName(findMount(E.sb))) : '—'}`);
      if (E.sa != null && E.sb != null && E.sa !== E.sb && findMount(E.sa) && findMount(E.sb)) h += btn('elevage_go', `Lancer l’élevage (${fmt(ELEV_COST)} $)`, '', 'green');
      h += '<div class="bgrid">' + all.slice(0, 60).map(({m}) => `<div class="item"><b>${esc(mName(m))}</b><div class="row" style="gap:6px;flex-wrap:wrap">${btn('elevage_sel', 'Parent 1', ` data-k="a" data-u="${m.uid}"`, E.sa === m.uid ? 'green' : 'alt')}${btn('elevage_sel', 'Parent 2', ` data-k="b" data-u="${m.uid}"`, E.sb === m.uid ? 'green' : 'alt')}</div></div>`).join('') + '</div>';
      return h;
    }
  };
  ACTS.elevage_ref = () => renderPanel();
  ACTS.elevage_look = b => { const E = el(); if (!LOOKS[b.dataset.k]) return; E.look = b.dataset.k; persist(); const sc = $('#panelBody').scrollTop; renderPanel(); $('#panelBody').scrollTop = sc; };
  ACTS.elevage_sel = b => { const E = el(), u = +b.dataset.u; if (b.dataset.k === 'a') { E.sa = u; if (E.sb === u) E.sb = null; } else { E.sb = u; if (E.sa === u) E.sa = null; } persist(); renderPanel(); };
  ACTS.elevage_go = () => {
    const E = el(); if (E.slots.length >= ELEV_MAX()) { toast(S.vip ? 'Tes 3 places d’élevage sont prises' : 'Ta place d’élevage est prise (3 places avec le VIP)', '#ff9a8b'); return; } const a = findMount(E.sa), b = findMount(E.sb);
    if (!a || !b || a.uid === b.uid) { toast('Choisis deux montures différentes', '#ff9a8b'); return; }
    if (!pay(ELEV_COST)) return;
    let cu = typeof E.cust === 'string' && lookOk(E.cust) ? E.cust : '000';
    if (lookFeat(cu).h && !(hydraOf(a, b) && dragonForm(babyType(a, b, LOOKS[E.look] ? E.look : 'ab')))) cu = cu.slice(0, 3) + cu.slice(3).replace(/^h[123]/, ''); /* têtes : seulement avec une hydre */
    const lk0 = lookOk(cu) ? cu : undefined, tt = babyType(a, b, LOOKS[E.look] ? E.look : 'ab'), pw0 = MOUNTS[tt] && MOUNTS[tt].hybrid && pwOk(E.pw) ? E.pw : undefined;
    E.slots.push({a: a.uid, b: b.uid, look: LOOKS[E.look] ? E.look : 'ab', lk: lk0, pw: pw0, ta: a.type, tb: b.type, until: Date.now() + ELEV_T}); E.cust = '000'; E.pw = 'dddd'; E.part = 0; E.sa = E.sb = null;
    sfx('tame', 0.3); toast('🥚 L’élevage commence ! Reviens dans 30 minutes.', '#7ee0a1'); persist(); refresh();
  };
  ACTS.elevage_get = bt => {
    const E = el(), i = bt && bt.dataset && bt.dataset.i != null ? +bt.dataset.i : E.slots.findIndex(x => x.until <= Date.now()), sl = E.slots[i]; if (!sl || sl.until > Date.now()) return;
    const drop = () => { E.slots.splice(i, 1); };
    const a = findMount(sl.a), b = findMount(sl.b);
    /* 2.204 : le modèle choisi au départ ; si un parent est parti entre-temps, on se sert de son espèce gardée */
    const pa = a || (sl.ta ? {type: sl.ta} : null), pb = b || (sl.tb ? {type: sl.tb} : null);
    const type = babyType(pa, pb, sl.look || 'ab'); if (!type) { drop(); persist(); renderPanel(); return; }
    const gold = ((a && a.gold) || (b && b.gold)) && Math.random() < 0.25;
    if (!hybRegister(type) && !MOUNTS[type]) { toast('Cet élevage n’a pas marché : essaie deux autres montures', '#ff9a8b'); drop(); persist(); refresh(); return; }
    const bi = addMount(type, gold); if (bi < 0) { toast('Ton écurie est pleine : fais de la place d’abord', '#ff9a8b'); return; }
    const box = S.boxes[bi], baby = box[box.length - 1]; if (lookOk(sl.lk)) baby.lk = sl.lk; /* 2.218 */ if (pwOk(sl.pw) && MOUNTS[type] && MOUNTS[type].hybrid) baby.pw = sl.pw; /* 2.219 */
    if (typeof babyFamily === 'function') babyFamily(baby, a, b); /* 2.206 : arbre de famille et bébé arc-en-ciel */
    drop(); sfx('special', 0.3);
    if (hybParts(type)) { S.especes = S.especes || {}; const fresh = !S.especes[type]; S.especes[type] = 1; toast(`🧬 ${fresh ? 'Nouvelle espèce créée' : 'Bébé né'} : ${mName(baby)} ! Elle a les pouvoirs de ses deux parents.`, '#ffc933'); camShake = Math.max(camShake, 0.2); }
    else toast(`🐣 Bébé né : ${mName(baby)} !`, '#ffc933');
    persist(); refresh(); achCheck();
  };
  CMDS['/elevage'] = () => openPanel('elevage');
  CMDS['/elevageok'] = () => { if (!admin()) return; const E = el(); E.slots.forEach(x => { x.until = Date.now() - 1; }); persist(); openPanel('elevage'); log('Admin : les élevages sont terminés.', '#c9bfff'); };
  const ridingHybrid = () => { if (!S || !player.riding || !mountObj) return false; const m = findMount(S.selMount); return !!(m && m.mix); };
  HOOK.speed.push(() => ridingHybrid() ? 1.1 : 1);

  /* ================= 25. GEMMES À SERTIR ================= */
  const GEMS = {
    rubis: {name: 'Rubis', ico: '🔴', d: 'feu : 15 % de chance de brûler'},
    saphir: {name: 'Saphir', ico: '🔵', d: 'gel : ralentit les monstres'},
    emeraude: {name: 'Émeraude', ico: '🟢', d: '+15 % de dégâts'},
    topaze: {name: 'Topaze', ico: '🟡', d: '+15 % d’argent'},
    amethyste: {name: 'Améthyste', ico: '🟣', d: '+25 % de mana max'}
  };
  const gm = () => { S.gemmes = Object.assign({stock: {}, sertie: {}}, S.gemmes || {}); S.gemmes.stock = S.gemmes.stock || {}; S.gemmes.sertie = S.gemmes.sertie || {}; return S.gemmes; };
  const curGem = () => { if (!S || !S.weapons) return null; const w = curWeaponId(); return w ? gm().sertie[w] || null : null; };
  function gemDrop(why) {
    const ks = Object.keys(GEMS), k = ks[Math.floor(Math.random() * ks.length)], G = gm();
    G.stock[k] = (G.stock[k] || 0) + 1; sfx('item', 0.2); toast(`💎 ${GEMS[k].ico} ${GEMS[k].name} trouvé ${why} ! (/gemmes)`, '#c9bfff'); persist();
  }
  PANELS.gemmes = {
    title: () => '💎 Gemmes',
    html: () => {
      const G = gm(), wid = curWeaponId(), w = WEAPONS[wid], cur = wid && G.sertie[wid];
      let h = item('Comment ça marche', 'Trouve des gemmes en minant (4 % par filon) ou en battant des boss et des monstres dorés (30 %). Sertis une gemme dans l’arme que tu tiens : une seule par arme. Si tu l’enlèves, elle se casse !');
      h += item(`Arme en main : ${w ? esc(w.name) : 'aucune'}`, cur ? `Gemme sertie : ${GEMS[cur].ico} ${GEMS[cur].name} (${GEMS[cur].d})` : 'Pas de gemme sertie.');
      if (cur) h += btn('gemmes_off', 'Enlever la gemme (elle se casse)', '', 'red');
      h += '<div class="bgrid">' + Object.entries(GEMS).map(([k, g]) => `<div class="item"><b>${g.ico} ${g.name} × ${G.stock[k] || 0}</b><small>${g.d}</small>${(G.stock[k] || 0) > 0 && w && !cur ? btn('gemmes_set', 'Sertir', ` data-k="${k}"`, 'green') : ''}</div>`).join('') + '</div>';
      return h;
    }
  };
  ACTS.gemmes_set = b => { const G = gm(), k = b.dataset.k, wid = curWeaponId(); if (!GEMS[k] || !wid || G.sertie[wid] || !(G.stock[k] > 0)) return; G.stock[k]--; G.sertie[wid] = k; sfx('magic', 0.3); toast(`💎 ${GEMS[k].name} serti sur ${WEAPONS[wid].name} !`, '#7ee0a1'); persist(); refresh(); };
  ACTS.gemmes_off = () => { const G = gm(), wid = curWeaponId(); if (!G.sertie[wid]) return; delete G.sertie[wid]; sfx('error', 0.2); toast('La gemme s’est cassée en l’enlevant…', '#ff9a8b'); persist(); refresh(); };
  CMDS['/gemmes'] = () => openPanel('gemmes');
  CMDS['/gemmestout'] = () => { if (!admin()) return; const G = gm(); Object.keys(GEMS).forEach(k => G.stock[k] = (G.stock[k] || 0) + 3); persist(); openPanel('gemmes'); log('Admin : +3 de chaque gemme.', '#c9bfff'); };
  HOOK.hit.push((e, wid) => {
    let m = ridingHybrid() ? 1.1 : 1; const g = S && gm().sertie[wid];
    if (g === 'emeraude') m *= 1.15;
    else if (g === 'rubis' && Math.random() < 0.15) e.burn = 3;
    else if (g === 'saphir') e.slow = Math.max(e.slow || 0, 2);
    return m;
  });
  HOOK.gold.push(() => curGem() === 'topaze' ? 1.15 : 1);
  HOOK.maxMana.push(() => curGem() === 'amethyste' ? 1.25 : 1);
  HOOK.kill.push(e => { if ((e.def && (e.def.boss || e.def.miniboss)) || e.sboss || e.gold != null) { if (Math.random() < 0.3) gemDrop('sur le monstre'); } });

  /* ================= 26. MÉTIER DE MINEUR ================= */
  const MIN_MAX = 50, PIOCHES = [null, {name: 'Pioche de fer', niv: 10, prix: 20000, bonus: 0.25}, {name: 'Pioche de cristal', niv: 25, prix: 150000, bonus: 0.5}, {name: 'Pioche d’étoile', niv: 40, prix: 900000, bonus: 1}];
  const mn = () => { S.mineur = Object.assign({xp: 0, niv: 1, pioche: 0}, S.mineur || {}); return S.mineur; };
  const needXp = n => 30 + 15 * n;
  const mineMult = () => { const M = mn(), p = PIOCHES[M.pioche]; return (1 + 0.02 * M.niv) * (1 + (p ? p.bonus : 0)); };
  function mineXp(x) {
    const M = mn(); if (M.niv >= MIN_MAX) return; M.xp += x;
    while (M.niv < MIN_MAX && M.xp >= needXp(M.niv)) { M.xp -= needXp(M.niv); M.niv++; sfx('level', 0.3); toast(`⛏️ Mineur niveau ${M.niv} ! (+${M.niv * 2} % de minerais)`, '#7ee0a1'); if (PIOCHES.some(p => p && p.niv === M.niv)) log('⛏️ Une nouvelle pioche est disponible : tape /mineur', '#ffe27a'); }
    if (M.niv >= MIN_MAX) M.xp = 0;
  }
  HOOK.ore.push(o => {
    if (!S) return 1; const ks = Object.keys(ORES), i = Math.max(0, ks.indexOf(o && o.ore));
    mineXp(6 + 3 * i);
    if (Math.random() < 0.04) gemDrop('dans la roche');
    persist();
    const M = mineMult(); return Math.floor(M) + (Math.random() < M % 1 ? 1 : 0);
  });
  PANELS.mineur = {
    title: () => '⛏️ Métier de mineur',
    html: () => {
      const M = mn(), p = PIOCHES[M.pioche];
      let h = item(`Niveau ${M.niv} / ${MIN_MAX}`, `${M.niv >= MIN_MAX ? 'Niveau maximum !' : `XP : ${fmt(M.xp)} / ${fmt(needXp(M.niv))}`} · Chaque filon miné donne de l’XP (plus pour les minerais rares). Bonus : +${M.niv * 2} % de minerais${p ? ` · ${p.name} : +${p.bonus * 100} %` : ''} (total ×${mineMult().toFixed(2)}).`);
      PIOCHES.forEach((P, i) => { if (!P) return; const own = M.pioche >= i; h += `<div class="item"><b>${P.name}</b><small>Niveau ${P.niv} · +${P.bonus * 100} % de minerais · ${fmt(P.prix)} $</small>${own ? '<small style="color:#7ee0a1">Déjà à toi</small>' : M.niv >= P.niv && M.pioche === i - 1 ? btn('mineur_buy', 'Acheter', ` data-k="${i}"`, 'green') : `<small>${M.niv < P.niv ? `Il faut le niveau ${P.niv}` : 'Achète d’abord la pioche d’avant'}</small>`}</div>`; });
      return h;
    }
  };
  ACTS.mineur_buy = b => { const M = mn(), i = +b.dataset.k, P = PIOCHES[i]; if (!P || M.niv < P.niv || M.pioche !== i - 1) return; if (!pay(P.prix)) return; M.pioche = i; sfx('item', 0.3); toast(`⛏️ Tu as la ${P.name} !`, '#7ee0a1'); persist(); refresh(); };
  CMDS['/mineur'] = () => openPanel('mineur');
  CMDS['/mineur50'] = () => { if (!admin()) return; const M = mn(); M.niv = MIN_MAX; M.xp = 0; persist(); openPanel('mineur'); log('Admin : mineur niveau 50.', '#c9bfff'); };

  /* ================= 30. TEINTURES ================= */
  const DYE_PRICE = 2000, DYES = {rouge: ['Rouge', 0xe8344a], bleu: ['Bleu', 0x2f6fd8], vert: ['Vert', 0x3fbf5a], or: ['Or', 0xffc933], noir: ['Noir', 0x1d1d28], blanc: ['Blanc', 0xf4f4f4], violet: ['Violet', 0x8a3ad8], arc: ['Arc-en-ciel animé', null]};
  window.TEINTES = DYES; /* la tenue accordée à l'armure (z223) prend la même teinture */
  const tn = () => { S.teintures = Object.assign({owned: {}, arme: {}, armure: null}, S.teintures || {}); S.teintures.owned = S.teintures.owned || {}; S.teintures.arme = S.teintures.arme || {}; return S.teintures; };
  const dot = k => DYES[k][1] == null ? '🌈' : `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:#${DYES[k][1].toString(16).padStart(6, '0')};border:1px solid #0006"></span>`;
  PANELS.teintures = {
    title: () => '🎨 Teintures',
    html: () => {
      const T = tn(), wid = curWeaponId(), w = WEAPONS[wid], ca = wid && T.arme[wid], cr = T.armure;
      let h = item('Change la couleur de ton équipement', `Achète une teinture (${fmt(DYE_PRICE)} $ chacune, à garder pour toujours), puis colore l’arme que tu tiens ou ton armure.`);
      h += item(`Arme en main : ${w ? esc(w.name) : 'aucune'}`, ca ? `Teinture : ${DYES[ca][0]}` : 'Couleur d’origine') + item('Armure', cr && DYES[cr] ? `Teinture : ${DYES[cr][0]}` : 'Couleur d’origine');
      h += `<div class="row" style="gap:6px;flex-wrap:wrap">${ca ? btn('teint_off', 'Enlever (arme)', ' data-k="arme"', 'red') : ''}${cr ? btn('teint_off', 'Enlever (armure)', ' data-k="armure"', 'red') : ''}</div>`;
      h += '<div class="bgrid">' + Object.keys(DYES).map(k => `<div class="item"><b>${dot(k)} ${DYES[k][0]}</b>${T.owned[k] ? `<div class="row" style="gap:6px;flex-wrap:wrap">${w ? btn('teint_use', 'Arme', ` data-k="${k}" data-s="arme"`, 'green') : ''}${btn('teint_use', 'Armure', ` data-k="${k}" data-s="armure"`, 'green')}</div>` : btn('teint_buy', `Acheter ${fmt(DYE_PRICE)} $`, ` data-k="${k}"`)}${btn('ess289', '👀 Essayer', ` data-t="te" data-k="${k}"`, 'alt')}</div>`).join('') + '</div>';
      return h;
    }
  };
  ACTS.teint_buy = b => { const T = tn(), k = b.dataset.k; if (!DYES[k] || T.owned[k]) return; if (!pay(DYE_PRICE)) return; T.owned[k] = 1; sfx('coin', 0.3); toast(`🎨 Teinture ${DYES[k][0]} achetée !`, '#7ee0a1'); persist(); refresh(); };
  ACTS.teint_use = b => { const T = tn(), k = b.dataset.k; if (!T.owned[k]) return; if (b.dataset.s === 'arme') { const wid = curWeaponId(); if (!wid) return; T.arme[wid] = k; } else T.armure = k; sfx('magic', 0.2); persist(); renderPanel(); };
  ACTS.teint_off = b => { const T = tn(); if (b.dataset.k === 'arme') delete T.arme[curWeaponId()]; else T.armure = null; persist(); renderPanel(); };
  CMDS['/teintures'] = () => openPanel('teintures');
  CMDS['/teinturestout'] = () => { if (!admin()) return; const T = tn(); Object.keys(DYES).forEach(k => T.owned[k] = 1); persist(); openPanel('teintures'); log('Admin : toutes les teintures.', '#c9bfff'); };
  const ORIG = new WeakMap(), DYED = new WeakSet(), tmpC = new THREE.Color(), dyeC = new THREE.Color();
  const DS = {wm: null, wc: null, arr: null, an: 0, ac: null, rainbow: []};
  const meshesOf = root => { const out = []; if (root) root.traverse(o => { if (o.isMesh && !o.userData.trait && o.material && !Array.isArray(o.material) && o.material.color) out.push(o); }); return out; }; /* le trait noir du contour ne se teint pas */
  /* toutes les formes de l'armure portée : chaque pièce en relief est un groupe de plusieurs formes */
  const formesArmure = () => (typeof armorAcc !== 'undefined' ? armorAcc : []).flatMap(meshesOf);
  function undye(list) { list.forEach(o => { if (!DYED.has(o)) return; const om = ORIG.get(o); if (om) { if (o.material !== om && o.material.dispose) o.material.dispose(); o.material = om; } DYED.delete(o); }); }
  /* la lueur des cristaux prend aussi la couleur, sinon un cristal bleu teint en vert reste bleu */
  const teindre = (m, om) => { m.color.copy(om.color).lerp(dyeC, 0.8); if (om.emissive && om.emissive.getHex()) { const f = Math.max(om.emissive.r, om.emissive.g, om.emissive.b); m.emissive.copy(dyeC).multiplyScalar(f).lerp(om.emissive, 0.2); } };
  function dye(list, k) {
    const out = [];
    list.forEach(o => {
      if (!DYED.has(o)) { ORIG.set(o, o.material); o.material = o.material.clone(); DYED.add(o); }
      const om = ORIG.get(o); if (DYES[k][1] != null) { dyeC.setHex(DYES[k][1]); teindre(o.material, om); }
      out.push(o);
    });
    return out;
  }
  HOOK.tick.push(() => {
    if (!S || !S.teintures) { if (DS.rainbow.length) DS.rainbow = []; return; }
    const T = tn(), wid = curWeaponId(), wc = (wid && T.arme[wid] && T.owned[T.arme[wid]]) ? T.arme[wid] : null, ac = T.armure && T.owned[T.armure] ? T.armure : null;
    let ch = false;
    if (weaponMesh !== DS.wm || wc !== DS.wc) { const L = meshesOf(weaponMesh); undye(L); if (wc) dye(L, wc); DS.wm = weaponMesh; DS.wc = wc; ch = true; }
    const arr = typeof armorAcc !== 'undefined' ? armorAcc : [];
    if (arr !== DS.arr || arr.length !== DS.an || ac !== DS.ac) { const L = arr.flatMap(meshesOf); undye(L); if (ac) dye(L, ac); DS.arr = arr; DS.an = arr.length; DS.ac = ac; ch = true; }
    if (ch) DS.rainbow = (wc === 'arc' ? meshesOf(weaponMesh) : []).concat(ac === 'arc' ? formesArmure() : []);
    if (DS.rainbow.length) { const h = (performance.now() / 4000) % 1; DS.rainbow.forEach((o, i) => { if (DYED.has(o)) { tmpC.setHSL((h + i * 0.03) % 1, 0.85, 0.55); o.material.color.copy(tmpC); } }); }
  });
  /* 2.238 : les autres joueurs voient aussi tes teintures (arme et armure, même l'arc-en-ciel) */
  const dyeOk = k => (k && DYES[k]) ? k : '';
  HOOK.state.push(st => {
    if (!S || !S.teintures) return; const T = tn(), wid = curWeaponId();
    const wc = wid && T.arme[wid] && T.owned[T.arme[wid]] ? T.arme[wid] : '', ac = T.armure && T.owned[T.armure] ? T.armure : '';
    if (wc) st.dw = wc; if (ac) st.da = ac;
  });
  /* la copie du personnage pour un autre joueur ne doit pas garder TES couleurs : on enlève tes teintures le temps de la copie */
  if (typeof mpMakeHero === 'function') {
    const mk0 = mpMakeHero;
    mpMakeHero = function (...a) {
      undye(formesArmure()); DS.arr = null;
      return mk0.apply(this, a);
    };
  }
  /* liste 12, n° 11 : essayer une teinture sur la copie de ton personnage, sans l'acheter */
  window.teinte289 = {liste: DYES, prix: DYE_PRICE, a: tn, met: (objs, k) => { const l = objs.flatMap(meshesOf).filter(o => !o.isSprite); if (k) remoteDye(l, k); else remoteUndye(l); return l; }};
  const RDY = new WeakMap(), RBOW = new Set();
  const remoteDye = (list, k) => { list.forEach(o => { if (!ORIG.has(o)) { ORIG.set(o, o.material); o.material = o.material.clone(); } const om = ORIG.get(o); if (DYES[k][1] != null) { dyeC.setHex(DYES[k][1]); teindre(o.material, om); } }); };
  const remoteUndye = list => { list.forEach(o => { const om = ORIG.get(o); if (om && o.material !== om) { o.material.color.copy(om.color); if (om.emissive) o.material.emissive.copy(om.emissive); } }); };
  HOOK.remote.push((R, p) => {
    if (!R || !R.h) return;
    const dw = dyeOk(p.dw), da = dyeOk(p.da), sig = dw + '|' + da + '|' + (R.wm ? R.wm.uuid : '') + '|' + R.h.g.uuid, old = RDY.get(R);
    if (old && old.sig === sig) return;
    const wl = meshesOf(R.wm), al = []; R.h.g.traverse(o => { if (o.isMesh && o.userData.armorPiece && o.material && o.material.color) al.push(o); });
    remoteUndye(wl); remoteUndye(al);
    if (dw) remoteDye(wl, dw); if (da) remoteDye(al, da);
    const bow = (dw === 'arc' ? wl : []).concat(da === 'arc' ? al : []);
    if (old && old.bow) RBOW.delete(old.bow);
    const rec = {sig, bow: bow.length ? {R, list: bow} : null}; if (rec.bow) RBOW.add(rec.bow); RDY.set(R, rec);
  });
  HOOK.tick.push(() => {
    if (!RBOW.size) return; const h = (performance.now() / 4000) % 1;
    RBOW.forEach(b => { if (!b.R.root || !b.R.root.parent) { RBOW.delete(b); return; } b.list.forEach((o, i) => { tmpC.setHSL((h + i * 0.03) % 1, 0.85, 0.55); o.material.color.copy(tmpC); }); });
  });

  /* ================= PNJ dans les mondes ================= */
  HOOK.world.push(id => {
    const Wd = WORLDS[id]; if (!Wd) return;
    if (id === 'commerce') buildResto();
    if (attrHere(id)) {
      const rand = rng(strHash(id + ':eco') || 7), avoid = [{x: 0, z: R - 4, r: 7}, {x: 0, z: 0, r: 6}];
      const p1 = (Wd.depart && depSpot('banquier')) || freeSpot(rand, 8, Math.max(10, R - 9), avoid); avoid.push({x: p1.x, z: p1.z, r: 4});
      makeNPC(p1.x, p1.z, {skin: 0xf0c8a0, shirt: 0x1d2340, pants: 0x1d2340, hair: 0x3a2a20, hat: 0x111111}, 'Banquier', openBank, 'Ouvrir la banque (1 % par jour)');
      const p2 = (Wd.depart && depSpot('teinturier')) || freeSpot(rand, 8, Math.max(10, R - 9), avoid);
      makeNPC(p2.x, p2.z, {skin: 0xd9a066, shirt: 0x8a3ad8, pants: 0x2f6fd8, hair: 0xe8344a}, 'Teinturier — couleurs', () => openPanel('teintures'), 'Teindre ton arme et ton armure');
    }
  });
  HOOK.start.push(() => { try { bankAccrue(); } catch (e) {} });

  /* ================= Aide, activités, commandes ================= */
  HELP_EXTRA.push(item('🏦 Banque', 'Dépose ton argent chez le banquier de l’Île de départ (ou /banque) : il gagne 1 % par jour réel, jusqu’à +1 000 000 $ par jour.'));
  HELP_EXTRA.push(item('🍽️ Restaurant', 'Sur l’Île du Commerce, le chef te donne des commandes de clients. Cuisine avec ton potager et tes poissons : ça rapporte 2 à 3 fois plus que les vendre ! (/restaurant)'));
  HELP_EXTRA.push(item('🐣 Élevage de montures', 'Choisis deux montures d’espèces différentes, paye 5 000 $ et attends 30 minutes : une toute nouvelle espèce 🧬 naît, avec un nom fait des deux parents, la forme de l’un et les couleurs de l’autre, et les pouvoirs des deux réunis. Tu choisis à quoi il ressemblera (forme et couleurs de l’un ou l’autre parent, ou tout comme l’un des deux), avec une photo de chaque modèle. Tu peux aussi choisir la couleur du corps, des détails et de chaque partie (tête, dents, cornes…), sa taille (×0,60 à ×1,50), ses pouvoirs (attaque spéciale, vol, vitesse, bonus) et, pour un bébé dragon, ses ailes, ses cornes et 1 à 3 têtes si un parent est une hydre. Les autres joueurs la voient aussi. 1 élevage à la fois, 3 en même temps pour les VIP. (/elevage)'));
  HELP_EXTRA.push(item('💎 Gemmes', 'Trouve des gemmes en minant ou sur les boss et monstres dorés, puis sertis-en une sur ton arme : feu, gel, dégâts, argent ou mana. (/gemmes)'));
  HELP_EXTRA.push(item('⛏️ Métier de mineur', 'Chaque filon miné te donne de l’XP de mineur : +2 % de minerais par niveau (max 50), et des pioches à acheter aux niveaux 10, 25 et 40. (/mineur)'));
  HELP_EXTRA.push(item('🎨 Teintures', 'Achète des teintures chez le Teinturier de l’Île de départ (ou /teintures) pour changer la couleur de ton arme et de ton armure, même en arc-en-ciel ! Les autres joueurs voient aussi tes couleurs.'));
  AIDE_EXTRA.push('🏦 Banque (/banque) : dépose ton argent, il gagne 1 % par jour');
  AIDE_EXTRA.push('🍽️ Restaurant (/restaurant) : cuisine pour les clients de l’Île du Commerce');
  AIDE_EXTRA.push('🐣 Élevage (/elevage) : deux montures d’espèces différentes donnent une toute nouvelle espèce ; choisis ses couleurs, sa taille, ses pouvoirs et son corps');
  ACH.push({id: 'especes', name: 'Créateur d’espèces', what: 'espèces créées par l’élevage', t: [1, 5, 20], title: 'Créateur d’Espèces', get: () => Object.keys(S.especes || {}).length});
  AIDE_EXTRA.push('💎 Gemmes (/gemmes) : sertis une gemme sur ton arme');
  AIDE_EXTRA.push('⛏️ Mineur (/mineur) : monte de niveau en minant, achète des pioches');
  AIDE_EXTRA.push('🎨 Teintures (/teintures) : change la couleur de ton arme et de ton armure');
  ACTIVITIES.push(['🏦 Banque', '/banque'], ['🍽️ Restaurant', '/restaurant'], ['🐣 Élevage', '/elevage'], ['💎 Gemmes', '/gemmes'], ['⛏️ Mineur', '/mineur'], ['🎨 Teintures', '/teintures']);
  CMD_EXTRA.push(['Banque', '/banque', false], ['Restaurant', '/restaurant', false], ['Élevage de montures', '/elevage', false], ['Gemmes', '/gemmes', false], ['Métier de mineur', '/mineur', false], ['Teintures', '/teintures', false]);
  CMD_EXTRA.push(['Banque : +1 jour d’intérêts', '/banquejour', true], ['Restaurant : clients + légumes', '/restook', true], ['Élevage fini tout de suite', '/elevageok', true], ['+3 de chaque gemme', '/gemmestout', true], ['Mineur niveau 50', '/mineur50', true], ['Toutes les teintures', '/teinturestout', true]);
  TUTO_EXTRA.push({t: '💰 Fais fructifier ton argent', d: 'Dépose ton argent à la banque (/banque), cuisine au restaurant de l’Île du Commerce (/restaurant) et monte ton métier de mineur (/mineur) pour gagner plus !'});

  /* 2.167 : les admins peuvent offrir des gemmes (panneau Donner) */
  GIFT_KINDS.gem = {label: '💎 Gemme', max: 50, list: () => Object.entries(GEMS).map(([k, g]) => [k, g.ico + ' ' + g.name]), name: k => GEMS[k] ? GEMS[k].name : k, give: (k, n) => { if (!GEMS[k]) return; const G = gm(); G.stock[k] = (G.stock[k] || 0) + n; }};
})();
