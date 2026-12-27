/* ===== Module « maison » : aquarium, étages, jardin de fleurs, animaux de maison, juke-box, styles de maison ===== */
(() => {
  'use strict';

  /* ---------- sauvegarde ---------- */
  SAVE_MAPS.push('maison');
  function MS() {
    if (!S) return null;
    if (!S.maison || typeof S.maison !== 'object' || Array.isArray(S.maison)) S.maison = {};
    const m = S.maison;
    ['aqua', 'seeds', 'herb', 'styles', 'deco'].forEach(k => { if (!m[k] || typeof m[k] !== 'object' || Array.isArray(m[k])) m[k] = {}; });
    if (!Array.isArray(m.plots)) m.plots = [];
    while (m.plots.length < PLOTS.length) m.plots.push(null);
    if (!Array.isArray(m.pets)) m.pets = [];
    m.floors = Math.max(0, Math.min(2, +m.floors || 0));
    m.aquaLvl = Math.max(0, Math.min(2, +m.aquaLvl || 0));
    return m;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const hud = () => { try { refreshHud(true); } catch (e) { void e; } };
  const rer = name => { if (panelOpen === name) { const pb = document.getElementById('panelBody'), sc = pb ? pb.scrollTop : 0; renderPanel(); if (pb) pb.scrollTop = sc; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const visiting = () => typeof MP !== 'undefined' && !!MP.visit && !window.__visitBuild; /* 2.239 : chez un ami, on dessine quand même ses objets */
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const today = () => { const n = now(); let off = 0; try { off = parisOff(n); } catch (e) { void e; } return Math.floor((n + off) / 864e5); };
  const pay = (n, what) => {
    if (S.gold < n) { toast(`Il te faut ${fmt(n)} $ pour ${what} (tu as ${fmt(Math.floor(S.gold))} $)`, '#ff9a8b'); sfx('error'); return false; }
    S.gold = Math.round((S.gold - n) * 100) / 100; sfx('coin'); hud(); return true;
  };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const btn = (act, k, txt, cls, extra) => `<button class="btn ${cls || ''}" data-act="${act}" data-k="${k}" ${extra || ''}>${txt}</button>`;
  const inHouse = () => { try { return inMyHouse(); } catch (e) { return false; } };
  const room = () => { try { return curRoom(); } catch (e) { return 'salon'; } };
  const inSalon = () => inHouse() && worldId === 'chez_moi';
  const rebuild = () => { if (!W) return; const pos = player.pos.clone(), rot = player.rot; buildWorld(worldId); player.pos.copy(pos); player.rot = rot; };
  const addAt = (par, m, x, y, z) => { m.position.set(x, y, z); par.add(m); return m; };
  const lamb = c => new THREE.MeshLambertMaterial({color: c});

  /* =========================================================
     29. AQUARIUM (/aquarium)
     ========================================================= */
  const AQ_PRICE = [0, 2500, 12000], AQ_CAP = [0, 12, 24];
  const AQ_POS = {x: -4.4, z: 5.25};
  const fishName = k => { const F = FISH_DB[k.replace('*', '')]; return F ? (k.endsWith('*') ? 'Doré : ' : '') + F.name : k; };
  const fishRar = k => { const F = FISH_DB[k.replace('*', '')]; return k.endsWith('*') ? 'doré' : F && F.rar === 'r' ? 'rare' : 'commun'; };
  const aquaCount = () => { const m = MS(); return m ? Object.values(m.aqua).reduce((a, b) => a + (+b || 0), 0) : 0; };
  function fishColor(k) {
    if (k.endsWith('*')) return 0xffc933;
    const F = FISH_DB[k] || {}, c = new THREE.Color(); c.setHSL((strHash(String(F.uni || k)) % 360) / 360, F.rar === 'r' ? 0.95 : 0.7, F.rar === 'r' ? 0.6 : 0.55); return c.getHex();
  }
  PANELS.maison_aquarium = {
    title: () => '🐠 Ton aquarium',
    html: () => {
      const m = MS(), lv = m.aquaLvl, cap = AQ_CAP[lv], n = aquaCount();
      let h = item('Aquarium de ta maison', 'Mets dans l’aquarium les poissons que tu as pêchés : ils nagent dans le salon de ta maison ! Tu peux les reprendre quand tu veux.');
      if (!lv) return h + `<div class="item"><b>Acheter un aquarium</b><small>Il se place dans le salon, près de la sortie. ${AQ_CAP[1]} poissons maximum.</small>${btn('maison_aqbuy', 1, `Acheter (${fmt(AQ_PRICE[1])} $)`, 'green')}</div>`;
      const rare = Object.entries(m.aqua).filter(([k]) => fishRar(k) !== 'commun').reduce((a, [, v]) => a + v, 0);
      h += item(`🐟 ${n} / ${cap} poissons`, `Dont ${rare} rare${rare > 1 ? 's' : ''} ou doré${rare > 1 ? 's' : ''} · ${Object.keys(m.aqua).length} espèce${Object.keys(m.aqua).length > 1 ? 's' : ''} différentes`);
      if (lv < 2) h += `<div class="item"><b>Agrandir l’aquarium</b><small>Un grand aquarium pour ${AQ_CAP[2]} poissons.</small>${btn('maison_aqbuy', 2, `Agrandir (${fmt(AQ_PRICE[2])} $)`, 'alt')}</div>`;
      const inA = Object.entries(m.aqua).filter(([, v]) => v > 0);
      h += `<div class="item"><b>Dans l’aquarium</b>` + (inA.length ? `<div class="row" style="gap:6px;flex-wrap:wrap">` + inA.map(([k, v]) => btn('maison_aqout', esc(k), `↩️ ${esc(fishName(k))} ×${v} <small>(${fishRar(k)})</small>`, 'alt')).join('') + '</div>' : '<small>Vide pour l’instant.</small>') + '</div>';
      const bag = Object.entries(S.fish || {}).filter(([k, v]) => v > 0 && FISH_DB[k.replace('*', '')]);
      h += `<div class="item"><b>Tes poissons pêchés</b>` + (bag.length ? `<div class="row" style="gap:6px;flex-wrap:wrap">` + bag.map(([k, v]) => btn('maison_aqin', esc(k), `🐟 ${esc(fishName(k))} ×${v}`, n >= cap ? 'alt' : 'green')).join('') + '</div>' : '<small>Va pêcher (touche F près de l’eau) pour remplir ton aquarium !</small>') + '</div>';
      return h;
    }
  };
  ACTS.maison_aqbuy = b => {
    if (visiting()) return toast('Tu es chez quelqu’un : retourne chez toi', '#ff9a8b');
    const m = MS(), lv = +b.dataset.k; if (lv !== m.aquaLvl + 1) return;
    if (!pay(AQ_PRICE[lv], lv === 1 ? 'un aquarium' : 'le grand aquarium')) return;
    m.aquaLvl = lv; save(); toast(lv === 1 ? '🐠 Aquarium installé dans ton salon !' : '🐠 Ton aquarium est maintenant très grand !', '#7ee0a1'); if (inSalon()) rebuild(); renderPanel();
  };
  ACTS.maison_aqin = b => {
    const m = MS(), k = b.dataset.k; if (!m.aquaLvl) return;
    if (aquaCount() >= AQ_CAP[m.aquaLvl]) return toast('L’aquarium est plein !', '#ff9a8b');
    if (!S.fish || !(S.fish[k] > 0)) return;
    S.fish[k]--; if (!S.fish[k]) delete S.fish[k]; m.aqua[k] = (m.aqua[k] || 0) + 1; sfx('splash'); save();
    try { achCheck(); } catch (e) { void e; }
    if (inSalon()) rebuild(); rer('maison_aquarium');
  };
  ACTS.maison_aqout = b => {
    const m = MS(), k = b.dataset.k; if (!(m.aqua[k] > 0)) return;
    m.aqua[k]--; if (!m.aqua[k]) delete m.aqua[k]; S.fish = S.fish || {}; S.fish[k] = (S.fish[k] || 0) + 1; sfx('splash'); save();
    if (inSalon()) rebuild(); rer('maison_aquarium');
  };
  function buildAquarium() {
    const m = MS(); if (!m.aquaLvl) return;
    const big = m.aquaLvl >= 2, w = big ? 3.0 : 2.3, g = new THREE.Group(); g.position.set(AQ_POS.x, 0, AQ_POS.z); worldGroup.add(g);
    addAt(g, B(w + 0.2, 0.6, 0.9, 0x6b4a2e), 0, 0.3, 0);
    addAt(g, B(w, 0.06, 0.8, 0xe8d8a0), 0, 0.63, 0);
    addAt(g, B(w, 1.1, 0.8, 0x7fd8ff, {transparent: true, opacity: 0.35}), 0, 1.2, 0);
    addAt(g, B(w + 0.1, 0.08, 0.9, 0x3a3a42), 0, 1.79, 0);
    for (let i = 0; i < 4; i++) { const p = addAt(g, CYL(0.03, 0.05, 0.5 + (i % 2) * 0.3, 0x3f9a45, 4), -w / 2 + 0.3 + i * (w - 0.6) / 3, 0.9, -0.2 + (i % 2) * 0.3); p.castShadow = false; }
    const bub = []; for (let i = 0; i < 5; i++) { const s = addAt(g, SPH(0.04, 0xffffff, {transparent: true, opacity: 0.7}, 5, 4), w / 2 - 0.3, 0.7, 0); s.castShadow = false; bub.push(s); }
    const list = []; Object.entries(m.aqua).forEach(([k, v]) => { for (let i = 0; i < v; i++) list.push(k); });
    const fish = list.slice(0, AQ_CAP[m.aquaLvl]).map((k, i) => {
      const f = new THREE.Group(), col = fishColor(k), rare = fishRar(k) !== 'commun', sz = rare ? 1.35 : 1;
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), lamb(col)); body.scale.set(1.7, 1, 0.6); f.add(body);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.12, 4), lamb(col)); tail.rotation.z = Math.PI / 2; tail.position.x = -0.18; f.add(tail);
      if (rare) { const gl = glowSprite(col, 0.5); f.add(gl); }
      f.scale.setScalar(sz); g.add(f);
      return {f, tail, sp: 0.4 + (strHash(k + i) % 50) / 100, ph: i * 1.7, y: 0.85 + (i % 5) * 0.17, z: -0.25 + (i % 3) * 0.25};
    });
    animated.push(t => {
      fish.forEach(o => { const a = t * o.sp + o.ph, x = Math.sin(a) * (w / 2 - 0.3); o.f.position.set(x, o.y + Math.sin(a * 2.3) * 0.06, o.z); o.f.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI; o.tail.rotation.y = Math.sin(t * 9 + o.ph) * 0.5; });
      bub.forEach((s, i) => { const f = (t * 0.5 + i / 5) % 1; s.position.y = 0.7 + f * 1.0; s.position.x = w / 2 - 0.3 + Math.sin(t * 3 + i) * 0.05; });
    });
    colliders.push({x: AQ_POS.x - w / 4, z: AQ_POS.z, r: 0.6}, {x: AQ_POS.x + w / 4, z: AQ_POS.z, r: 0.6});
    addLabel(g, 2.3, `Aquarium<br><span style="font-size:11px">${aquaCount()} / ${AQ_CAP[m.aquaLvl]} poissons</span>`, 'portal');
    interactables.push({pos: new THREE.Vector3(AQ_POS.x + w / 2 + 0.7, 0, AQ_POS.z - 0.4), r: 1.6, label: 'Voir ton aquarium', action: () => openPanel('maison_aquarium')});
  }

  /* =========================================================
     33. MAISON À ÉTAGES (/etages)
     ========================================================= */
  const FLOORS = [
    {id: 'chez_moi_mansarde', name: 'Mansarde', price: 30000, wall: 0xf6e3c8, floor: 0x9b6a3b, rug: 0x3f8a5a},
    {id: 'chez_moi_observatoire', name: 'Observatoire', price: 100000, wall: 0x2a3060, floor: 0x3a3a52, rug: 0x7b3fbf, stars: true}
  ];
  FLOORS.forEach((f, i) => { WORLDS[f.id] = {name: 'Ta maison · ' + f.name, uni: 'origine', theme: 'base', interior: 'chez_moi', room: 'chambre_amis', R: 6.6, req: 1, maisonFloor: i + 1}; });
  const STAIR = {x: 5.4, z: -2.4};
  const SLOTS = [[-4.8, -4.6], [-1.6, -4.8], [1.8, -4.8], [-5.4, 0], [-4.6, 3.6], [2.2, 3.4]];
  const DECOS = {
    vide: 'Rien', plante: 'Grande plante', lampe: 'Lampe', canape: 'Canapé', bibli: 'Bibliothèque', arcade: 'Borne d’arcade',
    telescope: 'Télescope', statue: 'Statue dorée', lit: 'Lit', piano: 'Piano', sapin: 'Petit sapin', cristal: 'Cristal magique'
  };
  const DECO_KEYS = Object.keys(DECOS);
  const floorDeco = (fi, si) => { const d = MS().deco[fi] || []; return DECOS[d[si]] ? d[si] : 'vide'; };
  function decoMesh(k) {
    const g = new THREE.Group(), a = (m, x, y, z) => addAt(g, m, x, y, z);
    if (k === 'plante') { a(CYL(0.35, 0.28, 0.6, 0xc9774a, 8), 0, 0.3, 0); a(mesh(new THREE.IcosahedronGeometry(0.7, 0), 0x3f9a45), 0, 1.2, 0); }
    else if (k === 'lampe') { a(CYL(0.05, 0.1, 1.8, 0x3a3a42, 6), 0, 0.9, 0); a(CYL(0.25, 0.4, 0.4, 0xfff2c9, 10, {basic: true}), 0, 1.9, 0); const gl = glowSprite(0xffd27a, 2.2); gl.position.y = 1.9; g.add(gl); }
    else if (k === 'canape') { a(B(2.4, 0.6, 1, 0x7b3fbf), 0, 0.4, 0); a(B(2.4, 0.9, 0.25, 0x7b3fbf), 0, 0.8, -0.45); [-1, 1].forEach(s => a(B(0.25, 0.8, 1, 0x6a2faf), s * 1.2, 0.5, 0)); }
    else if (k === 'bibli') { a(B(2.2, 3, 0.6, 0x6b4a2e), 0, 1.5, 0); for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) a(B(0.25, 0.5, 0.3, [0xc0392b, 0x2f5fa8, 0x3f8a5a, 0xffc933, 0x7b3fbf][(r + i) % 5]), -0.8 + i * 0.32, 0.4 + r * 0.72, 0.2); }
    else if (k === 'arcade') { a(B(1.1, 2.2, 0.9, 0xc0392b), 0, 1.1, 0); a(B(0.8, 0.6, 0.05, 0x5ff0ff, {basic: true}), 0, 1.6, 0.46).userData.borne234 = 1; a(SPH(0.07, 0xffe27a, {basic: true}), -0.2, 1.05, 0.5); a(SPH(0.07, 0x7ee081, {basic: true}), 0.2, 1.05, 0.5); }
    else if (k === 'telescope') { [-1, 0, 1].forEach(s => { const l = a(CYL(0.03, 0.03, 1.3, 0x3a3a42, 5), s * 0.22, 0.6, s ? 0 : 0.22); l.rotation.z = s * 0.25; }); const tb = a(CYL(0.12, 0.16, 1.3, 0xc9cfda, 10), 0, 1.45, 0); tb.rotation.x = 0.9; }
    else if (k === 'statue') { a(B(1, 0.5, 1, 0x9a9aa6), 0, 0.25, 0); a(B(0.5, 1.1, 0.35, 0xffc933, {shininess: 120}), 0, 1.05, 0); a(SPH(0.25, 0xffc933, {shininess: 120}), 0, 1.85, 0); }
    else if (k === 'lit') { a(B(1.8, 0.5, 2.6, 0x8b5a2b), 0, 0.25, 0); a(B(1.7, 0.25, 2.4, 0xf2ead2), 0, 0.6, 0); a(B(1.7, 0.3, 1.4, 0x2f5fa8), 0, 0.72, 0.4); a(B(0.9, 0.2, 0.4, 0xffffff), 0, 0.82, -0.9); }
    else if (k === 'piano') { a(B(2, 1.2, 0.7, 0x1d1d28, {shininess: 120}), 0, 0.6, 0); a(B(1.8, 0.06, 0.3, 0xffffff), 0, 1.1, 0.45); }
    else if (k === 'sapin') { a(CYL(0.15, 0.2, 0.5, 0x6b4a2e, 6), 0, 0.25, 0); a(mesh(new THREE.ConeGeometry(0.9, 1.4, 8), 0x2f7a3f), 0, 1.1, 0); a(mesh(new THREE.ConeGeometry(0.6, 1, 8), 0x3f9a45), 0, 1.8, 0); a(SPH(0.15, 0xffe27a, {basic: true}), 0, 2.35, 0); }
    else if (k === 'cristal') { a(CYL(0.4, 0.5, 0.8, 0x8a8a96, 8), 0, 0.4, 0); const c = a(mesh(new THREE.OctahedronGeometry(0.45, 0), 0x5ff0ff, {basic: true}), 0, 1.5, 0); const gl = glowSprite(0x5ff0ff, 2.4); gl.position.y = 1.5; g.add(gl); animated.push(t => { c.rotation.y = t; c.position.y = 1.5 + Math.sin(t * 2) * 0.1; }); }
    return g;
  }
  function spiralStairs(x, z, label, action) {
    const g = new THREE.Group(); g.position.set(x, 0, z); worldGroup.add(g);
    addAt(g, CYL(0.12, 0.12, 4.2, 0x5a3a20, 8), 0, 2.1, 0);
    for (let i = 0; i < 10; i++) { const s = new THREE.Group(); s.position.y = 0.2 + i * 0.4; s.rotation.y = i * 0.62; g.add(s); addAt(s, B(0.9, 0.1, 0.4, i % 2 ? 0x8b5a2b : 0x9b6a3b), 0.5, 0, 0); addAt(s, CYL(0.025, 0.025, 0.8, 0xffc933, 4), 0.92, 0.4, 0); }
    const hole = B(2, 0.05, 2, 0x1a120c); hole.position.set(0, 4.15, 0); g.add(hole);
    colliders.push({x, z, r: 0.9});
    addLabel(g, 3.4, 'Escalier', 'portal');
    interactables.push({pos: new THREE.Vector3(x - 1.3, 0, z - 0.2), r: 1.5, label, action});
  }
  function goFloor(n) {
    const lbl = n ? 'Ta maison · ' + FLOORS[n - 1].name : 'Ta maison · Salon';
    travel(n ? FLOORS[n - 1].id : 'chez_moi', 'center', lbl, () => { player.pos.set(STAIR.x - 1.4, 0, STAIR.z + 0.4); player.rot = -Math.PI / 2; }, 'door');
  }
  function buildFloorRoom(fi) {
    const F = FLOORS[fi], add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; };
    clearWorld();
    try { interiorLight(F.stars ? 0x10122a : 0x2a2018, F.stars ? 0.75 : 0.85); } catch (e) { void e; }
    add(B(14, 0.3, 12, F.floor), 0, -0.15, 0).receiveShadow = true;
    for (let i = -6; i <= 6; i += 1.5) add(B(0.05, 0.02, 12, 0x3a2a20), i, 0.01, 0);
    add(B(14, 4.2, 0.4, F.wall), 0, 2.1, -6); [-1, 1].forEach(k => add(B(0.4, 4.2, 12, F.wall), k * 7, 2.1, 0));
    [-1, 1].forEach(k => add(B(5.6, 0.9, 0.4, F.wall), k * 4.2, 0.45, 6)); add(B(2.8, 0.9, 0.4, F.wall), 0, 0.45, 6);
    [-1, 1].forEach(k => { add(B(0.4, 4.4, 0.5, 0x6b4a2e), k * 7, 2.2, -6); add(B(0.4, 4.4, 0.5, 0x6b4a2e), k * 7, 2.2, 6); });
    const rug = add(CYL(2.4, 2.4, 0.04, F.rug, 20), 0, 0.03, 0.5); rug.scale.z = 0.7; rug.castShadow = false;
    const pl = new THREE.PointLight(F.stars ? 0xc9bfff : 0xffd2a0, 0.8, 16); pl.position.set(0, 3.4, 0); worldGroup.add(pl);
    add(SPH(0.25, 0xffd27a, {basic: true}), 0, 3.6, 0); const lg = glowSprite(0xffd27a, 3); lg.position.set(0, 3.6, 0); worldGroup.add(lg);
    if (F.stars) {
      for (let i = 0; i < 40; i++) { const s = add(SPH(0.04 + (i % 3) * 0.02, 0xffffff, {basic: true}, 4, 3), -6.5 + (strHash('st' + i) % 130) / 10, 2.2 + (strHash('sy' + i) % 18) / 10, -5.75); s.castShadow = false; }
      const moon = add(SPH(0.5, 0xfff2c9, {basic: true}), 4, 3.2, -5.7); void moon;
    } else { add(B(2.2, 1.4, 0.1, 0xffe9a8, {basic: true}), -3.5, 2.7, -5.78); add(B(2.4, 0.15, 0.2, 0x6b4a2e), -3.5, 1.95, -5.72); }
    SLOTS.forEach(([x, z], si) => {
      const k = floorDeco(fi + 1, si); if (k === 'vide') { const mk = add(CYL(0.5, 0.5, 0.03, 0xffffff, 14, {transparent: true, opacity: 0.18}), x, 0.03, z); mk.castShadow = false; return; }
      const g = decoMesh(k); g.position.set(x, 0, z); g.rotation.y = Math.atan2(-x, -z) + Math.PI; worldGroup.add(g); colliders.push({x, z, r: 0.8});
    });
    const n = MS().floors;
    spiralStairs(STAIR.x, STAIR.z, fi === 0 && n >= 2 ? 'Escalier : monter ou descendre' : 'Descendre l’escalier', () => {
      if (fi === 0 && n >= 2) openPanel('maison_escalier'); else goFloor(fi);
    });
    const easel = new THREE.Group(); easel.position.set(-1.6, 0, 4.4); worldGroup.add(easel);
    const bd = B(1.2, 0.9, 0.08, 0xf2ead2); bd.position.y = 1.4; easel.add(bd); [-0.4, 0.4].forEach(x => { const l = B(0.08, 1.6, 0.08, 0x6b4a2e); l.position.set(x, 0.8, 0); easel.add(l); });
    addLabel(easel, 2.4, 'Décorer', 'portal');
    interactables.push({pos: new THREE.Vector3(-1.6, 0, 3.6), r: 1.4, label: 'Décorer cet étage', action: () => openPanel('maison_etages')});
    addLabel(add(new THREE.Group(), 0, 0, 0), 4.2, F.name, 'portal');
  }
  PANELS.maison_escalier = {
    title: () => '🪜 Escalier',
    html: () => item('Où veux-tu aller ?', 'Choisis un étage.') + `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('maison_go', 0, '⬇️ Salon', 'alt')}${btn('maison_go', 2, '⬆️ ' + FLOORS[1].name, 'green')}</div>`
  };
  ACTS.maison_go = b => { closePanel(); goFloor(+b.dataset.k); };
  PANELS.maison_etages = {
    title: () => '🏠 Maison à étages',
    html: () => {
      const m = MS(); let h = item('Agrandis ta maison', 'Achète jusqu’à 2 étages en plus : un escalier en colimaçon apparaît dans ton salon. Chaque étage a 6 places pour poser des meubles gratuits.');
      FLOORS.forEach((F, i) => {
        const own = m.floors > i;
        h += `<div class="item"><b>${own ? '✅' : '🔒'} Étage ${i + 1} : ${F.name}</b><small>${own ? 'Clique sur une place pour changer le meuble.' : `Prix : ${fmt(F.price)} $${i && m.floors < 1 ? ' (achète d’abord la Mansarde)' : ''}`}</small>`;
        if (!own) h += m.floors === i ? btn('maison_flbuy', i + 1, `Construire (${fmt(F.price)} $)`, 'green') : '';
        else {
          h += `<div class="row" style="gap:6px;flex-wrap:wrap">` + SLOTS.map((s, si) => btn('maison_slot', (i + 1) + ':' + si, `${si + 1}. ${DECOS[floorDeco(i + 1, si)]}`, 'alt')).join('') + '</div>';
          h += `<div class="row" style="gap:6px;margin-top:6px">${btn('maison_go', i + 1, 'Y aller', '')}</div>`;
        }
        h += '</div>';
      });
      return h;
    }
  };
  ACTS.maison_flbuy = b => {
    if (visiting()) return toast('Tu es chez quelqu’un : retourne chez toi', '#ff9a8b');
    const m = MS(), n = +b.dataset.k; if (n !== m.floors + 1 || !FLOORS[n - 1]) return;
    if (!S.house || !S.house.porte) return toast('Construis d’abord ta maison avec une porte (chantier sur la Base)', '#ff9a8b');
    if (!pay(FLOORS[n - 1].price, 'cet étage')) return;
    m.floors = n; S.house.mFloors = n; save(); sfx('level'); toast(`🏠 ${FLOORS[n - 1].name} construite ! Prends l’escalier en colimaçon de ton salon.`, '#7ee0a1');
    try { achCheck(); } catch (e) { void e; }
    if (inHouse() || (W && W.baseIsle)) rebuild(); renderPanel();
  };
  ACTS.maison_slot = b => {
    const [fi, si] = b.dataset.k.split(':').map(Number), m = MS(); if (m.floors < fi) return;
    const d = m.deco[fi] = Array.isArray(m.deco[fi]) ? m.deco[fi] : [];
    const cur = DECO_KEYS.indexOf(floorDeco(fi, si)); d[si] = DECO_KEYS[(cur + 1) % DECO_KEYS.length]; save();
    if (W && W.maisonFloor === fi) rebuild(); rer('maison_etages');
  };

  /* =========================================================
     35. ANIMAUX DE MAISON (/animaux)
     ========================================================= */
  const PET_PRICE = 3000, PET_MAX = 3;
  const PET_COLS = {
    chat: {roux: ['Roux', 0xe08a3a], noir: ['Noir', 0x2a2a30], blanc: ['Blanc', 0xf2f2f2], gris: ['Gris', 0x8a8a96], tigre: ['Tigré', 0xc98a4a]},
    chien: {brun: ['Brun', 0x8b5a2b], noir: ['Noir', 0x2a2a30], blanc: ['Blanc', 0xf2f2f2], dore: ['Doré', 0xe0b050], dalmatien: ['Dalmatien', 0xffffff]}
  };
  const PET_NAMES = {chat: ['Minou', 'Caramel', 'Pompon', 'Moustache', 'Luna'], chien: ['Rex', 'Biscuit', 'Filou', 'Médor', 'Praline']};
  const CUSHION = {x: 1.6, z: 2.6};
  let PETS = [];
  const petBonus = () => Math.round(150 + (S.level || 1) * 15);
  function petMesh(p) {
    const g = new THREE.Group(), [, col] = (PET_COLS[p.kind] || PET_COLS.chat)[p.col] || ['', 0xe08a3a], dog = p.kind === 'chien', a = (m, x, y, z) => addAt(g, m, x, y, z);
    const dark = new THREE.Color(col).multiplyScalar(0.6).getHex(), body = new THREE.Group(); g.add(body);
    const tb = addAt(body, SPH(0.22, col, null, 10, 8), 0, 0.32, 0); tb.scale.set(0.9, 0.85, dog ? 1.7 : 1.5);
    const head = new THREE.Group(); head.position.set(0, 0.5, dog ? 0.36 : 0.3); body.add(head);
    addAt(head, SPH(dog ? 0.17 : 0.15, col, null, 10, 8), 0, 0, 0);
    if (dog) { addAt(head, B(0.12, 0.1, 0.16, col), 0, -0.04, 0.15); addAt(head, SPH(0.035, 0x1d1d28), 0, -0.01, 0.24); [-1, 1].forEach(s => { const e = addAt(head, B(0.06, 0.16, 0.1, dark), s * 0.15, -0.02, -0.02); e.rotation.z = s * 0.25; }); }
    else { [-1, 1].forEach(s => addAt(head, mesh(new THREE.ConeGeometry(0.05, 0.11, 4), col), s * 0.08, 0.14, 0)); addAt(head, SPH(0.02, 0xff9ac0), 0, -0.02, 0.15); }
    [-1, 1].forEach(s => addAt(head, SPH(0.025, 0x1d1d28), s * 0.06, 0.04, dog ? 0.15 : 0.13));
    if (p.col === 'tigre') for (let i = 0; i < 3; i++) addAt(body, B(0.4, 0.04, 0.05, dark), 0, 0.5, -0.15 + i * 0.13);
    if (p.col === 'dalmatien') [[0.12, 0.4, 0.05], [-0.1, 0.45, -0.15], [0.05, 0.5, 0.18]].forEach(([x, y, z]) => addAt(body, SPH(0.05, 0x1d1d28), x, y, z));
    const legs = [[-0.1, 0.2], [0.1, 0.2], [-0.1, -0.2], [0.1, -0.2]].map(([x, z]) => a(CYL(0.035, 0.035, 0.2, col, 5), x, 0.1, z));
    const tail = new THREE.Group(); tail.position.set(0, 0.4, dog ? -0.35 : -0.3); body.add(tail);
    const tm = addAt(tail, CYL(0.025, 0.02, dog ? 0.22 : 0.34, col, 5), 0, dog ? 0.08 : 0.15, -0.05); tm.rotation.x = -0.5;
    g.userData = {legs, tail, body, head};
    return g;
  }
  function buildPets() {
    PETS = [];
    const m = MS(); if (!m.pets.length || visiting()) return;
    const salon = worldId === 'chez_moi';
    if (salon) {
      const c = addAt(worldGroup, CYL(0.55, 0.6, 0.18, 0xc0392b, 14), CUSHION.x, 0.09, CUSHION.z); c.castShadow = false;
      addAt(worldGroup, CYL(0.45, 0.45, 0.06, 0xff9ac0, 14), CUSHION.x, 0.2, CUSHION.z).castShadow = false;
      const bowl = addAt(worldGroup, CYL(0.18, 0.13, 0.1, 0x2f5fa8, 10), CUSHION.x + 0.9, 0.05, CUSHION.z + 0.2); void bowl;
    }
    m.pets.forEach((p, i) => {
      const g = petMesh(p), sx = CUSHION.x - 0.6 + i * 0.6, sz = CUSHION.z + 0.6; g.position.set(sx, 0, sz); worldGroup.add(g);
      const L = addLabel(g, 1.0, esc(p.name), 'tame');
      const o = {p, g, L, mode: 'suivre', t: 3 + i * 2, tx: sx, tz: sz, ph: i * 2, sleepX: salon ? CUSHION.x + (i - 1) * 0.35 : -1 + i * 0.8, sleepZ: salon ? CUSHION.z : 2.5, lab: ''};
      interactables.push({pos: g.position, r: 1.4, label: `Caresser ${p.name}`, action: () => petPet(o)});
      PETS.push(o);
    });
  }
  function petPet(o) {
    const m = MS(), p = o.p; p.love = (+p.love || 0) + 1; m.pats = (+m.pats || 0) + 1;
    sparks(o.g.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xff6b8a, 10, 0.6); sfx('tame');
    if (o.mode === 'dodo') { o.mode = 'suivre'; o.t = 8; }
    if (p.day !== today()) {
      p.day = today(); const g = petBonus(); S.gold += g; try { gainXp(Math.round(30 + (S.level || 1) * 3)); } catch (e) { void e; }
      dmgNum(player.pos, `+${fmt(g)} $`, '#ffc933', 2.6); toast(`💖 ${p.name} ronronne de bonheur ! Bonus du jour : +${fmt(g)} $`, '#ff9ac0'); hud();
    } else toast(`💖 ${p.name} est content${p.kind === 'chat' ? ' et ronronne' : ' et remue la queue'} (bonus déjà reçu aujourd’hui)`, '#ff9ac0');
    save(); try { achCheck(); } catch (e) { void e; }
  }
  function petsTick(dt) {
    if (!PETS.length || !inHouse()) return;
    const night = (() => { try { return nightAmount() > 0.6; } catch (e) { return false; } })();
    PETS.forEach(o => {
      const g = o.g, U = g.userData; o.t -= dt; o.ph += dt;
      if (o.t <= 0) { const r = Math.random(); o.mode = night ? (r < 0.6 ? 'dodo' : 'suivre') : (r < 0.5 ? 'suivre' : r < 0.8 ? 'balade' : 'dodo'); o.t = o.mode === 'dodo' ? 14 + Math.random() * 10 : 8 + Math.random() * 8; if (o.mode === 'balade') { o.tx = (Math.random() - 0.5) * 10; o.tz = (Math.random() - 0.5) * 8; } }
      let tx = o.tx, tz = o.tz, sp = 1.4, stop = 0.15;
      if (o.mode === 'suivre') { const f = Math.atan2(player.pos.x - g.position.x, player.pos.z - g.position.z); tx = player.pos.x - Math.sin(f) * 1.2; tz = player.pos.z - Math.cos(f) * 1.2; sp = 3.4; stop = 0.6; }
      if (o.mode === 'dodo') { tx = o.sleepX; tz = o.sleepZ; sp = 1.6; }
      tx = Math.max(-6.2, Math.min(6.2, tx)); tz = Math.max(-5.2, Math.min(5.2, tz));
      const dx = tx - g.position.x, dz = tz - g.position.z, d = Math.hypot(dx, dz), moving = d > stop;
      if (moving) { const st = Math.min(d, sp * dt); g.position.x += dx / d * st; g.position.z += dz / d * st; const want = Math.atan2(dx, dz); let dr = want - g.rotation.y; while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2; g.rotation.y += dr * Math.min(1, dt * 8); }
      const asleep = o.mode === 'dodo' && !moving;
      U.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(o.ph * 14 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.6 : 0; l.visible = !asleep; });
      U.body.position.y = asleep ? -0.15 : moving ? Math.abs(Math.sin(o.ph * 14)) * 0.03 : 0;
      U.body.scale.y = asleep ? 0.75 : 1;
      U.tail.rotation.y = Math.sin(o.ph * (o.p.kind === 'chien' ? 12 : 3)) * (asleep ? 0.1 : 0.6);
      U.head.rotation.x = asleep ? 0.5 : 0;
      const lab = esc(o.p.name) + (asleep ? ' 💤' : '');
      if (lab !== o.lab && o.L && o.L.el) { o.lab = lab; o.L.el.innerHTML = lab; }
    });
  }
  PANELS.maison_animaux = {
    title: () => '🐾 Animaux de maison',
    html: () => {
      const m = MS(); let h = item('Ton chat ou ton chien', `Adopte jusqu’à ${PET_MAX} animaux (${fmt(PET_PRICE)} $ chacun). Ils vivent dans ta maison : ils dorment sur leur coussin, se baladent et te suivent de pièce en pièce. Caresse-les (touche E) une fois par jour pour un petit bonus !`);
      m.pets.forEach((p, i) => { const C = (PET_COLS[p.kind] || {})[p.col] || ['?']; h += `<div class="item"><b>${p.kind === 'chien' ? '🐶' : '🐱'} ${esc(p.name)}</b><small>${p.kind === 'chien' ? 'Chien' : 'Chat'} ${C[0].toLowerCase()} · ${fmt(+p.love || 0)} câlin${(+p.love || 0) > 1 ? 's' : ''} · ${p.day === today() ? 'bonus reçu aujourd’hui ✓' : 'bonus du jour à prendre : caresse-le !'}</small>${btn('maison_petname', i, '✏️ Renommer', 'alt')}</div>`; });
      if (m.pets.length < PET_MAX) {
        ['chat', 'chien'].forEach(kind => {
          h += `<div class="item"><b>Adopter un ${kind === 'chat' ? '🐱 chat' : '🐶 chien'}</b><div class="row" style="gap:6px;flex-wrap:wrap">` + Object.entries(PET_COLS[kind]).map(([c, [n, hex]]) => btn('maison_adopt', kind + ':' + c, `<span style="display:inline-block;width:12px;height:12px;border-radius:6px;border:2px solid var(--ink);background:#${hex.toString(16).padStart(6, '0')}"></span> ${n}`, 'green')).join('') + '</div></div>';
        });
      } else h += item('Maison pleine', `Tu as déjà ${PET_MAX} animaux : ils sont très heureux !`);
      return h;
    }
  };
  ACTS.maison_adopt = b => {
    if (visiting()) return toast('Tu es chez quelqu’un : retourne chez toi', '#ff9a8b');
    const m = MS(), [kind, col] = b.dataset.k.split(':'); if (!PET_COLS[kind] || !PET_COLS[kind][col] || m.pets.length >= PET_MAX) return;
    if (!pay(PET_PRICE, 'adopter un animal')) return;
    const used = m.pets.map(p => p.name), name = PET_NAMES[kind].find(n => !used.includes(n)) || PET_NAMES[kind][0];
    m.pets.push({kind, col, name, love: 0, day: 0}); save(); sfx('tame');
    toast(`🐾 Bienvenue à ${name} ! Il t’attend dans ta maison.`, '#7ee0a1'); if (inHouse()) rebuild(); renderPanel();
  };
  ACTS.maison_petname = b => {
    const m = MS(), p = m.pets[+b.dataset.k]; if (!p) return;
    const n = (window.prompt('Nouveau nom de ton animal :', p.name) || '').trim().slice(0, 16); if (!n) return;
    p.name = n; save(); if (inHouse()) rebuild(); renderPanel();
  };

  /* =========================================================
     36. JUKE-BOX (/jukebox)
     ========================================================= */
  const JUKE_PRICE = 4000, JUKE_POS = {x: 1.3, z: -5.3};
  const FREE_TRACKS = ['village', 'hub', 'forest', 'voyage'];
  function musicKeyOf(w) {
    if (!w) return null;
    if (w.boss) return 'boss'; if (w.arena) return 'shadow'; if (w.tower) return 'sanct'; if (w.race) return 'pirate'; if (w.sanct) return 'sanct';
    if (w.market || w.baseIsle || w.interior) return 'village';
    const T = THEMES[w.theme] || {}, u = w.uni;
    if (T.water) return 'water'; if (u === 'arcane') return 'magic'; if (u === 'info') return 'chip';
    if (STYLES[u] && typeof OUTFIT_OF_UNI !== 'undefined' && OUTFIT_OF_UNI[u]) return u;
    if (T.space || u === 'cosmos') return 'space'; if (u === 'sucre') return 'candy'; if (u === 'pirate') return 'pirate';
    if (T.fam === 'glace') return 'ice'; if (T.lava || u === 'enfer') return 'fire'; if (u === 'sable' || w.theme === 'desert') return 'desert';
    if (u === 'ombre') return 'shadow'; if (u === 'meca') return 'meca'; if (u === 'jungle' || u === 'dino') return 'jungle';
    if (u === 'celeste' || u === 'fee' || T.sky2) return 'sky';
    return w.hub ? 'hub' : 'forest';
  }
  function tracksOwned() {
    const m = MS(), got = new Set(FREE_TRACKS);
    if (m.allTracks) Object.keys(STYLES).forEach(k => got.add(k));
    const seen = Object.assign({}, S.visites || {}); if (S.world) seen[S.world] = 1; if (worldId) seen[worldId] = 1;
    Object.keys(seen).forEach(id => { try { const k = musicKeyOf(WORLDS[id]); if (k && STYLES[k]) got.add(k); } catch (e) { void e; } });
    if (S.mgWins && Object.keys(S.mgWins).length) got.add('minigame');
    if (S.tower && S.tower.best > 0) got.add('boss');
    if (S.race && Object.keys(S.race).length) got.add('pirate');
    return got;
  }
  const jukeOn = () => { const m = S && S.maison; return !!(m && m.juke && m.track && STYLES[m.track] && inHouse() && !visiting()); };
  try {
    if (typeof musicFor === 'function') {
      const orig = musicFor;
      /* le juke-box ne change la musique que pour toi, et seulement dans ta maison : la musique commune ailleurs ne bouge pas */
      musicFor = function () { try { if (running && !voyage && !mgOpen && jukeOn()) return S.maison.track; } catch (e) { void e; } return orig.apply(this, arguments); };
    }
  } catch (e) { console.warn('maison: juke-box', e); }
  PANELS.maison_jukebox = {
    title: () => '🎵 Juke-box',
    html: () => {
      const m = MS();
      if (!m.juke) return item('Juke-box', 'Un juke-box pour ton salon : il joue les musiques que tu as débloquées en visitant les univers et en faisant des activités (tour des épreuves, courses, mini-jeux…). La musique ne change que pour toi, dans ta maison.') + `<div class="item">${btn('maison_jkbuy', 1, `Acheter le juke-box (${fmt(JUKE_PRICE)} $)`, 'green')}</div>`;
      const got = tracksOwned(), all = Object.keys(STYLES);
      let h = item(`🎶 ${got.size} / ${all.length} musiques`, m.track && STYLES[m.track] ? `En ce moment : ${esc(STYLES[m.track].name)}${inHouse() ? '' : ' (seulement quand tu es dans ta maison)'}` : 'En ce moment : musique normale de la maison');
      h += `<div class="item"><b>Choisis une musique</b><div class="row" style="gap:6px;flex-wrap:wrap">${btn('maison_track', '', '⏹️ Musique normale', m.track ? 'alt' : '')}` + all.map(k => got.has(k) ? btn('maison_track', k, '🎵 ' + esc(STYLES[k].name), m.track === k ? '' : 'alt') : `<button class="btn alt" style="opacity:.45" data-act="maison_track" data-k="" disabled>🔒 ???</button>`).join('') + '</div><small>Les musiques 🔒 se débloquent en visitant de nouvelles îles et univers.</small></div>';
      return h;
    }
  };
  ACTS.maison_jkbuy = () => {
    if (visiting()) return toast('Tu es chez quelqu’un : retourne chez toi', '#ff9a8b');
    const m = MS(); if (m.juke) return; if (!pay(JUKE_PRICE, 'le juke-box')) return;
    m.juke = 1; save(); sfx('level'); toast('🎵 Juke-box installé dans ton salon !', '#7ee0a1'); if (inSalon()) rebuild(); renderPanel();
  };
  ACTS.maison_track = b => {
    const m = MS(), k = b.dataset.k || ''; if (k && !tracksOwned().has(k)) return;
    m.track = k; save(); toast(k ? `🎵 Le juke-box joue : ${STYLES[k].name}` : '⏹️ Musique normale', '#c9bfff'); renderPanel();
  };
  function buildJukebox() {
    const m = MS(); if (!m.juke) return;
    const g = new THREE.Group(); g.position.set(JUKE_POS.x, 0, JUKE_POS.z); worldGroup.add(g);
    addAt(g, B(1.3, 1.7, 0.8, 0x8b1a1a), 0, 0.85, 0);
    const top = addAt(g, CYL(0.65, 0.65, 0.8, 0xffc933, 16), 0, 1.7, 0); top.rotation.x = Math.PI / 2; top.scale.z = 0.6;
    addAt(g, B(0.9, 0.5, 0.05, 0xfff2c9, {basic: true}), 0, 1.2, 0.42);
    const lights = [0, 1, 2, 3, 4].map(i => { const mm = new THREE.MeshBasicMaterial({color: 0xff6b8a}); const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), mm); s.position.set(-0.5 + i * 0.25, 0.4, 0.42); g.add(s); return s; });
    const note = glowSprite(0xffd27a, 0.9); note.position.set(0, 2.4, 0); g.add(note);
    animated.push(t => { const on = jukeOn(); lights.forEach((s, i) => s.material.color.setHSL(((t * (on ? 0.4 : 0.05)) + i / 5) % 1, 0.9, on ? 0.6 : 0.35)); note.visible = on; note.position.y = 2.4 + Math.sin(t * 3) * 0.15; });
    colliders.push({x: JUKE_POS.x, z: JUKE_POS.z, r: 0.8});
    addLabel(g, 2.7, 'Juke-box', 'portal');
    interactables.push({pos: new THREE.Vector3(JUKE_POS.x, 0, JUKE_POS.z + 1.1), r: 1.5, label: 'Choisir une musique au juke-box', action: () => openPanel('maison_jukebox')});
  }

  /* =========================================================
     34. JARDIN DE FLEURS (/fleurs)
     ========================================================= */
  const MIN = 60000;
  const FLOWERS = {
    paquerette: {name: 'Pâquerette', r: 'c', col: 0xffffff, mid: 0xffd21f, ms: 5 * MIN},
    tulipe: {name: 'Tulipe rouge', r: 'c', col: 0xe8343a, mid: 0xffc933, ms: 6 * MIN},
    tournesol: {name: 'Tournesol', r: 'c', col: 0xffc933, mid: 0x6b3a1e, ms: 8 * MIN},
    coquelicot: {name: 'Coquelicot', r: 'c', col: 0xff4d2a, mid: 0x1d1d28, ms: 7 * MIN},
    bleuet: {name: 'Bleuet', r: 'c', col: 0x4a7aff, mid: 0xffffff, ms: 6 * MIN},
    lys: {name: 'Lys doré', r: 'r', col: 0xffe27a, mid: 0xff8a3d, ms: 30 * MIN},
    orchidee: {name: 'Orchidée', r: 'r', col: 0xd77aff, mid: 0xffffff, ms: 35 * MIN},
    roseb: {name: 'Rose bleue', r: 'r', col: 0x2f6fd8, mid: 0x9fdcff, ms: 40 * MIN},
    lavande: {name: 'Lavande magique', r: 'r', col: 0xa99bff, mid: 0xffffff, ms: 30 * MIN},
    lune: {name: 'Fleur de lune', r: 'e', col: 0xdff4ff, mid: 0x9fdcff, ms: 120 * MIN, glow: 0x9fdcff},
    lotus: {name: 'Lotus de cristal', r: 'e', col: 0x9ff0ff, mid: 0xffffff, ms: 150 * MIN, glow: 0x5ff0ff},
    rosef: {name: 'Rose de feu', r: 'e', col: 0xff6a1a, mid: 0xffe27a, ms: 120 * MIN, glow: 0xff8a3d},
    arcenciel: {name: 'Fleur arc-en-ciel', r: 'l', col: 0xff6b8a, mid: 0xffffff, ms: 360 * MIN, glow: 0xffffff, rainbow: true},
    etoile: {name: 'Fleur étoile', r: 'l', col: 0xfff2a0, mid: 0xffc933, ms: 360 * MIN, glow: 0xffe27a},
    dragon: {name: 'Cœur de dragon', r: 'l', col: 0xc0102a, mid: 0xffc933, ms: 480 * MIN, glow: 0xff4d4d}
  };
  window.FLEURS276 = {FLOWERS, MS: () => MS()}; /* le fleuriste (z276) compose des bouquets avec ces fleurs */
  const FL_RAR = {c: {name: 'Commune', col: '#7a8aa8', price: 200, pick: 60}, r: {name: 'Rare', col: '#2f6fd8', price: 1500, pick: 400}, e: {name: 'Épique', col: '#8a3ad8', price: 6000, pick: 1800}, l: {name: 'Légendaire', col: '#d98a00', price: 0, pick: 6000}};
  const FL_REWARD = 50000;
  const PLOTS = []; [-1, 1].forEach(s => [4.8, 5.7, 6.6, 7.5].forEach(x => PLOTS.push({x: s * x, z: -6.8})));
  const flStage = pl => pl ? Math.min(1, Math.max(0, (now() - pl.t0) / ((FLOWERS[pl.k] || {}).ms || MIN))) : 0;
  const herbCount = () => { const m = MS(); return Object.keys(FLOWERS).filter(k => (m.herb[k] || 0) > 0).length; };
  function randomSeed(rare) {
    const x = Math.random(), r = rare ? (x < 0.08 ? 'l' : x < 0.35 ? 'e' : 'r') : (x < 0.01 ? 'l' : x < 0.06 ? 'e' : x < 0.3 ? 'r' : 'c');
    const L = Object.keys(FLOWERS).filter(k => FLOWERS[k].r === r); return L[Math.floor(Math.random() * L.length)];
  }
  function giveSeed(k, n, why) { const m = MS(); if (!FLOWERS[k]) return; m.seeds[k] = (m.seeds[k] || 0) + (n || 1); if (why) toast(`🌱 Graine trouvée (${why}) : ${FLOWERS[k].name} ! Plante-la devant ta maison (/fleurs)`, '#7ee081'); save(); }
  HOOK.kill.push(e => { if (!S || !e) return; const boss = e.def && (e.def.boss || e.def.miniboss); if (Math.random() < (boss ? 0.25 : 0.012)) giveSeed(randomSeed(boss), 1, boss ? 'boss' : 'monstre'); });
  HOOK.fish.push(() => { if (S && Math.random() < 0.04) giveSeed(randomSeed(false), 1, 'pêche'); });
  PANELS.maison_fleurs = {
    title: () => '🌸 Jardin de fleurs',
    html: () => {
      const m = MS(), got = herbCount(), total = Object.keys(FLOWERS).length;
      let h = item('Ton jardin de fleurs', `Plante des graines dans les ${PLOTS.length} carrés de fleurs devant ta maison (sur la Base). Elles poussent même quand tu ne joues pas ! Quand une fleur est épanouie, cueille-la pour la mettre dans ton herbier. Herbier complet (${total} fleurs) : +${fmt(FL_REWARD)} $ et un titre !`);
      h += item(`📖 Herbier : ${got} / ${total}`, m.flDone ? 'Herbier complet ✓ Bravo, grand jardinier !' : 'Les graines légendaires se trouvent seulement en battant des monstres (surtout des boss) ou en pêchant.');
      h += `<div class="item"><b>Tes carrés de fleurs</b><div class="bgrid">` + m.plots.slice(0, PLOTS.length).map((pl, i) => {
        if (!pl || !FLOWERS[pl.k]) return `<div class="item"><b>Carré ${i + 1}</b><small>Vide</small></div>`;
        const F = FLOWERS[pl.k], st = flStage(pl), left = Math.max(0, Math.ceil(((F.ms) - (now() - pl.t0)) / MIN));
        return `<div class="item"><b>${st >= 1 ? '🌸' : '🌱'} ${F.name}</b><small>${st >= 1 ? 'Épanouie !' : `Encore ${left >= 60 ? Math.floor(left / 60) + ' h ' + (left % 60) + ' min' : left + ' min'} (${Math.floor(st * 100)} %)`}</small>${st >= 1 ? btn('maison_flpick', i, 'Cueillir', 'green') : ''}</div>`;
      }).join('') + '</div></div>';
      const seeds = Object.entries(m.seeds).filter(([k, n]) => n > 0 && FLOWERS[k]);
      h += `<div class="item"><b>🌱 Tes graines</b>` + (seeds.length ? `<div class="row" style="gap:6px;flex-wrap:wrap">` + seeds.map(([k, n]) => btn('maison_flplant', k, `Planter ${FLOWERS[k].name} ×${n}`, 'green')).join('') + '</div>' : '<small>Aucune graine : achètes-en ci-dessous.</small>') + '</div>';
      h += `<div class="item"><b>🛒 Acheter des graines</b><div class="row" style="gap:6px;flex-wrap:wrap">` + Object.entries(FLOWERS).filter(([, F]) => FL_RAR[F.r].price > 0).map(([k, F]) => btn('maison_seedbuy', k, `<span style="color:${FL_RAR[F.r].col}">●</span> ${F.name} (${fmt(FL_RAR[F.r].price)} $)`, 'alt')).join('') + '</div></div>';
      h += `<div class="item"><b>📖 Herbier</b><div class="row" style="gap:6px;flex-wrap:wrap">` + Object.entries(FLOWERS).map(([k, F]) => `<span class="btn ${m.herb[k] ? '' : 'alt'}" style="cursor:default;${m.herb[k] ? '' : 'opacity:.5'}"><span style="color:${FL_RAR[F.r].col}">●</span> ${m.herb[k] ? F.name + ' ×' + m.herb[k] : '???'}</span>`).join('') + '</div></div>';
      return h;
    }
  };
  ACTS.maison_seedbuy = b => { /* 2.192 : avant, ce nom écrasait le bouton « Construire » des étages */
    const k = b.dataset.k, F = FLOWERS[k]; if (!F || !FL_RAR[F.r].price) return;
    if (!pay(FL_RAR[F.r].price, 'cette graine')) return; giveSeed(k, 1); toast(`🌱 Graine achetée : ${F.name}`, '#7ee081'); renderPanel();
  };
  ACTS.maison_flplant = b => {
    if (visiting()) return toast('Tu es chez quelqu’un : retourne chez toi', '#ff9a8b');
    const m = MS(), k = b.dataset.k; if (!(m.seeds[k] > 0)) return;
    const i = m.plots.findIndex((p, j) => j < PLOTS.length && !p); if (i < 0) return toast('Tous tes carrés de fleurs sont occupés : cueille une fleur épanouie d’abord', '#ff9a8b');
    m.seeds[k]--; if (!m.seeds[k]) delete m.seeds[k]; m.plots[i] = {k, t0: now()}; save(); sfx('item');
    toast(`🌱 ${FLOWERS[k].name} plantée dans le carré ${i + 1}`, '#7ee081'); if (W && W.baseIsle) rebuild(); renderPanel();
  };
  function pickFlower(i) {
    const m = MS(), pl = m.plots[i]; if (!pl || flStage(pl) < 1) return;
    const F = FLOWERS[pl.k], g = FL_RAR[F.r].pick, first = !m.herb[pl.k];
    m.herb[pl.k] = (m.herb[pl.k] || 0) + 1; m.plots[i] = null; S.gold += g; sfx(first ? 'chest' : 'coin');
    toast(`🌸 ${F.name} cueillie : +${fmt(g)} $${first ? ' · nouvelle fleur dans ton herbier !' : ''}`, '#ff9ac0');
    if (!m.flDone && herbCount() >= Object.keys(FLOWERS).length) { m.flDone = 1; S.gold += FL_REWARD; if (!S.title) S.title = 'Grand Jardinier'; sfx('level'); setTimeout(() => toast(`🏆 Herbier complet ! +${fmt(FL_REWARD)} $ et le titre « Grand Jardinier »`, '#ffd84a'), 900); }
    save(); hud(); try { achCheck(); } catch (e) { void e; }
    if (W && W.baseIsle) rebuild();
  }
  ACTS.maison_flpick = b => { pickFlower(+b.dataset.k); renderPanel(); };
  function flowerMesh(F) {
    const g = new THREE.Group(), stem = addAt(g, CYL(0.025, 0.03, 0.6, 0x3f8a3f, 5), 0, 0.3, 0); void stem;
    const lf = addAt(g, SPH(0.08, 0x4faa4f, null, 5, 4), 0.08, 0.2, 0); lf.scale.set(1.4, 0.3, 0.7);
    const head = new THREE.Group(); head.position.y = 0.62; g.add(head);
    const pm = lamb(F.col), n = F.r === 'c' ? 6 : 8;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, p = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), pm); p.position.set(Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09); p.scale.set(1.2, 0.4, 0.8); p.rotation.y = -a; head.add(p); }
    addAt(head, SPH(0.05, F.mid, {basic: true}), 0, 0.02, 0);
    if (F.glow) { const gl = glowSprite(F.glow, F.r === 'l' ? 1.1 : 0.7); head.add(gl); }
    g.userData = {head, pm};
    return g;
  }
  function buildFlowers() {
    const m = MS(), vis = [];
    const H = (visiting() ? (MP.visit.house || {}) : S.house) || {};
    if (!H.murs) return;
    [-1, 1].forEach(s => { const bed = addAt(worldGroup, B(3.6, 0.15, 1.0, 0x6b4a2e), s * 6.15, 0.07, -6.8); bed.castShadow = false; addAt(worldGroup, B(3.4, 0.05, 0.85, 0x4a3020), s * 6.15, 0.16, -6.8).castShadow = false; });
    if (visiting()) return;
    PLOTS.forEach((P, i) => {
      const pl = m.plots[i]; if (!pl || !FLOWERS[pl.k]) return;
      const F = FLOWERS[pl.k], g = flowerMesh(F); g.position.set(P.x, 0.15, P.z); worldGroup.add(g); vis.push({g, pl, F});
    });
    let acc = 1;
    animated.push(t => {
      acc += 0.016; const upd = acc > 1; if (upd) acc = 0;
      vis.forEach((v, i) => {
        if (upd) { const st = flStage(v.pl); v.st = st; v.g.scale.setScalar(0.25 + 0.75 * st); v.g.userData.head.scale.setScalar(st >= 1 ? 1 : 0.35 + st * 0.4); }
        v.g.rotation.z = Math.sin(t * 1.5 + i) * 0.06;
        if (v.F.rainbow) v.g.userData.pm.color.setHSL((t * 0.15 + i * 0.1) % 1, 0.9, 0.6);
      });
    });
    [-1, 1].forEach(s => interactables.push({pos: new THREE.Vector3(s * 6.15, 0, -5.8), r: 1.9, label: 'Ton jardin de fleurs', action: () => {
      const ready = m.plots.findIndex((p, j) => j < PLOTS.length && p && flStage(p) >= 1);
      if (ready >= 0) pickFlower(ready); else openPanel('maison_fleurs');
    }}));
  }

  /* =========================================================
     37. STYLES DE MAISON (/styles)
     ========================================================= */
  const HSTYLES = {
    classique: {name: 'Classique', price: 0, desc: 'La maison en bois de départ.'},
    cabane: {name: 'Cabane des bois', price: 5000, desc: 'Murs en planches et toit couvert de feuillage.', wall: 0x8b5a2b, log: 0x5a3a20, upper: 0x9b6a3b, roof: 0x3f8a3f},
    bonbon: {name: 'Maison en bonbons', price: 15000, desc: 'Murs roses, toit en chocolat et sucettes géantes.', wall: 0xff9ac0, log: 0xffffff, upper: 0xffd6e0, roof: 0x6b3a1e},
    futuriste: {name: 'Maison futuriste', price: 40000, desc: 'Murs blancs, néons bleus et anneau qui flotte au-dessus du toit.', wall: 0xf2f2f2, log: 0x5ff0ff, upper: 0xdff4ff, roof: 0x8a8a96},
    chateau: {name: 'Château', price: 80000, desc: 'Murs en pierre, tours aux 4 coins et drapeaux.', wall: 0x9a9aa6, log: 0x6a6a76, upper: 0xb0b0bc, roof: 0x2f3f8a}
  };
  PANELS.maison_styles = {
    title: () => '🏰 Styles de maison',
    html: () => {
      const m = MS(), cur = (S.house && S.house.mStyle) || 'classique';
      let h = item('Change le style de ta maison', 'Chaque style s’achète une seule fois, ensuite tu peux changer quand tu veux. Tes amis voient ton style quand ils visitent ta Base !');
      Object.entries(HSTYLES).forEach(([k, St]) => {
        const own = !St.price || m.styles[k];
        h += `<div class="item"><b>${cur === k ? '✅ ' : ''}${St.name}</b><img class="ph289" src="/images/maisons/${k}.webp" alt="${St.name}" loading="lazy"><small>${St.desc}</small>${cur === k ? '' : btn('maison_style', k, own ? 'Choisir' : `Acheter (${fmt(St.price)} $)`, own ? 'alt' : 'green')}</div>`;
      });
      return h;
    }
  };
  ACTS.maison_style = b => {
    if (visiting()) return toast('Tu es chez quelqu’un : tu ne peux pas modifier sa maison', '#ff9a8b');
    const m = MS(), k = b.dataset.k, St = HSTYLES[k]; if (!St || !S.house) return;
    if (St.price && !m.styles[k]) { if (!pay(St.price, 'ce style')) return; m.styles[k] = 1; }
    S.house.mStyle = k; save(); toast(`🏠 Style choisi : ${St.name}`, '#7ee0a1'); try { achCheck(); } catch (e) { void e; }
    if (W && W.baseIsle) rebuild(); renderPanel();
  };
  function houseRoot() { return worldGroup.children.find(c => c.isGroup && Math.abs(c.position.x) < 0.01 && Math.abs(c.position.z + 11) < 0.01 && c.position.y === 0 && c.children.length > 3); }
  /* 2.231 : le module des villages habille aussi les maisons des habitants (H donné) */
  window.__styleHouse = H0 => styleHouse(H0);
  function styleHouse(H0) {
    const H = H0 || (visiting() ? (MP.visit.house || {}) : S.house) || {}, k = H.mStyle, St = HSTYLES[k], fl = Math.max(0, Math.min(2, +H.mFloors || 0));
    if (!H.murs) return; const root = houseRoot(); if (!root) return;
    let ST = {}; try { ST = Object.assign({}, HOUSE_STYLE_DEF, H.style || {}); } catch (e) { void e; }
    const baseY = H.fond ? 0.4 : 0, up = H.etage ? 3.0 : 0, top = baseY + 3 + up, roofTop = top + 3.1, a = (m, x, y, z) => addAt(root, m, x, y, z);
    if (St && k !== 'classique') {
      const swap = {}; ['wall', 'log', 'upper', 'roof'].forEach(p => { if (ST[p] != null && St[p] != null) swap[ST[p]] = St[p]; });
      root.children.forEach(o => { if (!o.isMesh || !o.material || !o.material.color || o.material.transparent) return; const hex = o.material.color.getHex(); if (swap[hex] != null) o.material = M(swap[hex], k === 'futuriste' && St.log === swap[hex] ? {basic: true} : undefined); });
      if (k === 'chateau') {
        [[-3.9, -2.9], [3.9, -2.9], [-3.9, 2.9], [3.9, 2.9]].forEach(([x, z], i) => {
          a(CYL(0.85, 0.95, top + 1.4, 0x8a8a96, 10), x, (top + 1.4) / 2, z);
          for (let j = 0; j < 6; j++) { const an = j / 6 * Math.PI * 2; a(B(0.35, 0.4, 0.35, 0x8a8a96), x + Math.cos(an) * 0.75, top + 1.6, z + Math.sin(an) * 0.75); }
          a(mesh(new THREE.ConeGeometry(1.05, 1.8, 10), 0x2f3f8a), x, top + 2.7, z);
          if (i < 2) { a(CYL(0.04, 0.04, 1.2, 0x3a3a42, 5), x, top + 4.1, z); const f = a(B(0.7, 0.4, 0.04, 0xc0392b), x + 0.37, top + 4.4, z); animated.push(t => { f.rotation.y = Math.sin(t * 2.5 + i) * 0.35; }); }
        });
      } else if (k === 'cabane') {
        if (H.toit) for (let i = 0; i < 7; i++) a(mesh(new THREE.IcosahedronGeometry(0.7 + (i % 3) * 0.2, 0), [0x3f8a3f, 0x4faa4f, 0x2f7a3f][i % 3]), -3.2 + i * 1.07, top + 1.4 + (i % 2) * 0.5, (i % 2 ? 0.8 : -0.8));
        for (let i = 0; i < 5; i++) a(CYL(0.04, 0.04, 1.6, 0x3f8a3f, 4), -3.55, top - 0.8 - i * 0.15, 2.3 - i * 1.1);
        [-0.5, 0.5].forEach(x => a(CYL(0.02, 0.02, 1.8, 0xc9a26a, 4), 4.6 + x, 1.6, 1)); a(B(1.1, 0.08, 0.35, 0x8b5a2b), 4.6, 0.7, 1);
      } else if (k === 'futuriste') {
        [baseY + 0.05, top - 0.05].forEach(y => a(B(7.3, 0.08, 5.3, 0x5ff0ff, {basic: true}), 0, y, 0));
        const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.12, 8, 28), new THREE.MeshBasicMaterial({color: 0x5ff0ff})); ring.rotation.x = Math.PI / 2; a(ring, 0, roofTop + 1.4, 0);
        a(CYL(0.05, 0.05, 2, 0xb7b7c2, 5), 2.6, roofTop + 0.6, 0); const bl = a(SPH(0.15, 0xff4d4d, {basic: true}), 2.6, roofTop + 1.7, 0);
        const gl = glowSprite(0x5ff0ff, 3); gl.position.set(0, roofTop + 1.4, 0); root.add(gl);
        animated.push(t => { ring.position.y = roofTop + 1.4 + Math.sin(t * 1.5) * 0.25; ring.rotation.z = t * 0.6; bl.visible = Math.sin(t * 5) > 0; gl.position.y = ring.position.y; });
      } else if (k === 'bonbon') {
        for (let i = 0; i < 14; i++) { const d = a(SPH(0.22, 0xfff7f0), -3.6 + i * 0.55, top + 0.05, 2.75); d.scale.y = 0.6 + (i % 3) * 0.35; }
        [[-2.2, 4.0, 0xff4d8a], [2.2, 4.0, 0x7ee081], [-4.4, 3.2, 0xffc933]].forEach(([x, z, c]) => { a(CYL(0.05, 0.05, 1.6, 0xffffff, 5), x, 0.8, z); const lp = a(CYL(0.45, 0.45, 0.12, c, 16), x, 1.75, z); lp.rotation.x = Math.PI / 2; a(CYL(0.25, 0.25, 0.13, 0xffffff, 12), x, 1.75, z).rotation.x = Math.PI / 2; });
        if (H.toit) for (let i = 0; i < 6; i++) a(SPH(0.18, [0xff4d8a, 0x7ee081, 0xffc933, 0x5ff0ff][i % 4], {basic: true}), -2.5 + i, roofTop - 0.1, 0);
      }
    }
    /* étages achetés : une lucarne (Mansarde) et une coupole (Observatoire) sur le toit */
    if (H.toit && fl >= 1) { a(B(1.6, 1.2, 1.2, St && St.upper ? St.upper : 0xe8dcc0), -1.8, top + 1.3, 1.6); a(B(1, 0.7, 0.06, 0x9fdcff, {basic: true, opacity: 0.85}), -1.8, top + 1.35, 2.22); const rf = a(mesh(new THREE.ConeGeometry(1.2, 0.8, 4), St && St.roof ? St.roof : 0xc0392b), -1.8, top + 2.3, 1.6); rf.rotation.y = Math.PI / 4; }
    if (H.toit && fl >= 2) { a(CYL(1.1, 1.1, 0.6, 0x8a8a96, 14), 1.2, roofTop + 0.1, 0); const dome = a(SPH(1.05, 0x9fdcff, {transparent: true, opacity: 0.6}, 14, 8), 1.2, roofTop + 0.4, 0); dome.scale.y = 0.8; const ts = a(CYL(0.12, 0.16, 1.3, 0xc9cfda, 8), 1.6, roofTop + 1.1, 0); ts.rotation.z = -0.7; }
  }

  /* ---------- construction dans les mondes ---------- */
  HOOK.world.push(id => {
    PETS = [];
    if (!S || !W) return;
    try {
      if (W.maisonFloor) {
        if (visiting() || MS().floors < W.maisonFloor) { setTimeout(() => goFloor(0), 50); return; }
        buildFloorRoom(W.maisonFloor - 1); buildPets(); return;
      }
      if (W.baseIsle) { styleHouse(); buildFlowers(); return; }
      if (inHouse() && !visiting()) {
        if (id === 'chez_moi') {
          buildAquarium(); buildJukebox();
          if (MS().floors >= 1) spiralStairs(STAIR.x, STAIR.z, 'Monter à la ' + FLOORS[0].name, () => goFloor(1));
        }
        buildPets();
      }
    } catch (e) { console.warn('maison', e); }
  });
  HOOK.tick.push(dt => { try { petsTick(Math.min(dt, 0.1)); } catch (e) { void e; } });

  /* ---------- commandes ---------- */
  CMDS['/aquarium'] = () => openPanel('maison_aquarium');
  CMDS['/etages'] = () => openPanel('maison_etages');
  CMDS['/fleurs'] = () => openPanel('maison_fleurs');
  CMDS['/animaux'] = () => openPanel('maison_animaux');
  CMDS['/jukebox'] = () => openPanel('maison_jukebox');
  CMDS['/styles'] = () => openPanel('maison_styles');
  CMDS['/maisonok'] = () => {
    if (!adminOk()) return; const m = MS();
    m.aquaLvl = 2; m.juke = 1; m.floors = 2; m.allTracks = 1; Object.keys(HSTYLES).forEach(k => { m.styles[k] = 1; }); if (S.house) S.house.mFloors = 2;
    save(); log('Maison : aquarium, juke-box (toutes les musiques), 2 étages et tous les styles donnés.', '#7ee0a1'); if (inHouse() || (W && W.baseIsle)) rebuild();
  };
  CMDS['/graines'] = () => { if (!adminOk()) return; Object.keys(FLOWERS).forEach(k => giveSeed(k, 3)); log('+3 graines de chaque fleur.', '#7ee0a1'); };
  CMDS['/fleursok'] = () => { if (!adminOk()) return; const m = MS(); m.plots.forEach(p => { if (p) p.t0 = now() - 1e9; }); save(); log('Toutes les fleurs plantées sont épanouies.', '#7ee0a1'); if (W && W.baseIsle) rebuild(); };
  CMDS['/animalok'] = () => { if (!adminOk()) return; MS().pets.forEach(p => { p.day = 0; }); save(); log('Bonus du jour des animaux remis à zéro.', '#7ee0a1'); };

  /* ---------- menus, aide, tutoriel, succès ---------- */
  ACT_INFO['/aquarium'] = ['collection', '🐠 Aquarium', 'Achète un aquarium pour ton salon et mets-y les poissons que tu as pêchés : ils nagent dedans !'];
  ACT_INFO['/etages'] = ['collection', '🏠 Maison à étages', 'Achète jusqu’à 2 étages en plus (Mansarde, Observatoire) avec un escalier en colimaçon et 6 places de meubles gratuits.'];
  ACT_INFO['/fleurs'] = ['collection', '🌸 Jardin de fleurs', 'Plante des graines devant ta maison : elles poussent même quand tu ne joues pas. Complète l’herbier de 15 fleurs pour une grosse récompense.'];
  ACT_INFO['/animaux'] = ['collection', '🐾 Animaux de maison', 'Adopte un chat ou un chien qui vit dans ta maison et te suit. Caresse-le (E) chaque jour pour un petit bonus.'];
  ACT_INFO['/jukebox'] = ['collection', '🎵 Juke-box', 'Un juke-box dans ton salon qui joue les musiques débloquées en visitant les îles. La musique ne change que pour toi, chez toi.'];
  ACT_INFO['/styles'] = ['collection', '🏰 Styles de maison', 'Change l’allure de ta maison : cabane, bonbons, futuriste ou château. Chaque style s’achète une fois.'];
  ACTIVITIES.push(['🐠 Aquarium', '/aquarium'], ['🏠 Maison à étages', '/etages'], ['🌸 Jardin de fleurs', '/fleurs'], ['🐾 Animaux de maison', '/animaux'], ['🎵 Juke-box', '/jukebox'], ['🏰 Styles de maison', '/styles']);
  HELP_EXTRA.push(
    '<div class="item"><b>🐠 Aquarium (/aquarium)</b><small>Achète un aquarium (salon de ta maison) et mets-y tes poissons pêchés. Les rares et les dorés brillent !</small></div>',
    '<div class="item"><b>🏠 Maison à étages (/etages)</b><small>Achète la Mansarde puis l’Observatoire : un escalier en colimaçon apparaît dans ton salon. Décore chaque étage avec 6 meubles gratuits.</small></div>',
    '<div class="item"><b>🌸 Jardin de fleurs (/fleurs)</b><small>Achète ou trouve des graines (monstres, pêche), plante-les dans les carrés devant ta maison, attends qu’elles fleurissent, puis cueille-les (E) pour ton herbier.</small></div>',
    '<div class="item"><b>🐾 Animaux de maison (/animaux)</b><small>Adopte un chat ou un chien (plusieurs couleurs). Il dort sur son coussin, se balade et te suit. Caresse-le avec E pour un bonus chaque jour.</small></div>',
    '<div class="item"><b>🎵 Juke-box (/jukebox)</b><small>Dans ton salon : choisis une musique parmi celles que tu as débloquées en voyageant. Ailleurs, la musique commune reprend.</small></div>',
    '<div class="item"><b>🏰 Styles de maison (/styles)</b><small>Cabane, bonbons, futuriste ou château : ta maison change de forme et de couleurs. Tes amis la voient aussi !</small></div>'
  );
  AIDE_EXTRA.push(
    '🐠 Aquarium (/aquarium) : mets tes poissons pêchés dans un aquarium du salon',
    '🏠 Maison à étages (/etages) : 2 étages en plus avec escalier et meubles gratuits',
    '🌸 Jardin de fleurs (/fleurs) : plante 15 fleurs rares devant ta maison et complète l’herbier',
    '🐾 Animaux de maison (/animaux) : un chat ou un chien chez toi, à caresser (E) chaque jour',
    '🎵 Juke-box (/jukebox) : choisis la musique de ta maison',
    '🏰 Styles de maison (/styles) : cabane, bonbons, futuriste ou château'
  );
  CMD_EXTRA.push(['Aquarium', '/aquarium', false], ['Maison à étages', '/etages', false], ['Jardin de fleurs', '/fleurs', false], ['Animaux de maison', '/animaux', false], ['Juke-box', '/jukebox', false], ['Styles de maison', '/styles', false],
    ['Maison : tout débloquer', '/maisonok', true], ['Fleurs : +3 graines de chaque', '/graines', true], ['Fleurs : tout épanouir', '/fleursok', true], ['Animaux : bonus du jour à nouveau', '/animalok', true]);
  TUTO_EXTRA.push({t: '🏡 Ta maison vivante', d: 'Décore ta maison : un aquarium pour tes poissons (/aquarium), un chat ou un chien (/animaux), des fleurs rares devant la porte (/fleurs), un juke-box, des étages et des styles (château, bonbons…).'});
  ACH.push(
    {id: 'maison_aqua', name: 'Aquariophile', what: 'poissons dans ton aquarium', t: [3, 12, 24], title: 'Gardien des Poissons', get: () => (S && S.maison ? aquaCount() : 0)},
    {id: 'maison_fleurs', name: 'Jardinier', what: 'fleurs différentes dans l’herbier', t: [3, 8, 15], title: 'Grand Jardinier', get: () => (S && S.maison ? herbCount() : 0)},
    {id: 'maison_calins', name: 'Ami des bêtes', what: 'câlins à tes animaux', t: [10, 100, 500], title: 'Ami des Bêtes', get: () => (S && S.maison ? +S.maison.pats || 0 : 0)}
  );
  GIFT_KINDS.graine = {label: '🌱 Graines de fleurs', max: 50, list: () => Object.entries(FLOWERS).map(([k, F]) => [k, '🌱 ' + F.name]), name: k => FLOWERS[k] ? '🌱 ' + FLOWERS[k].name : k, give: (k, n) => giveSeed(k, n)};
})();
