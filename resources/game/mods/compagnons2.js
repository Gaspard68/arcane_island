/* ===== Module « compagnons2 » : dressage des compagnons, forme légendaire, parcours d'obstacles à monture, statistiques du joueur, peintures de guerre ===== */
(() => {
  'use strict';

  /* ---------- sauvegarde ---------- */
  SAVE_MAPS.push('compa2');
  function C() {
    if (!S) return null;
    if (!S.compa2 || typeof S.compa2 !== 'object' || Array.isArray(S.compa2)) S.compa2 = {};
    const c = S.compa2;
    ['st', 'paint', 'ob'].forEach(k => { if (!c[k] || typeof c[k] !== 'object' || Array.isArray(c[k])) c[k] = {}; });
    if (!c.paint.own || typeof c.paint.own !== 'object' || Array.isArray(c.paint.own)) c.paint.own = {};
    if (!c.ob.got || typeof c.ob.got !== 'object' || Array.isArray(c.ob.got)) c.ob.got = {};
    return c;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const pNow = () => { const n = srvNow(); return n + parisOff(n); };
  const today = () => Math.floor(pNow() / 864e5);
  const rer = name => { if (panelOpen === name) renderPanel(); };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const lvl = () => Math.max(1, (S && S.level) || 1);

  /* =========================================================
     1. DRESSAGE (/dressage) : tours appris en s'entraînant, joués par le compagnon
     ========================================================= */
  const TRICKS = {
    assis: {name: 'S’asseoir', ico: '🪑', need: 3, speed: 0.8, dur: 3, what: 'Il s’assoit bien sagement.'},
    beau: {name: 'Faire le beau', ico: '🐶', need: 5, speed: 1.0, dur: 3, what: 'Il se lève sur ses pattes arrière et se dandine.'},
    rapporter: {name: 'Rapporter', ico: '🪙', need: 8, speed: 1.25, dur: 3.5, what: 'Il part chercher et te rapporte parfois une pièce ou un minerai (même tout seul, de temps en temps).'},
    chapeau: {name: 'Porter un chapeau', ico: '🎩', need: 4, speed: 0.95, dur: 1.2, what: 'Il met (ou enlève) un joli chapeau.'}
  };
  const HATS = {haut: '🎩 Haut-de-forme', fete: '🥳 Chapeau de fête', paille: '👒 Chapeau de paille'};
  const DR = {sel: null, prac: null, msg: '', msgCol: '#555', cd: 0};
  const PET2 = {trick: null, fetchT: 90, fetchCd: 0, atk: {}, fx: []};
  const petBy = uid => (S && S.pets || []).find(p => p.uid === uid) || null;
  const petObj = uid => (PET.objs || []).find(o => o.uid === uid) || null;
  const tricksOf = pt => { if (!pt.c2tr || typeof pt.c2tr !== 'object' || Array.isArray(pt.c2tr)) pt.c2tr = {}; return pt.c2tr; };
  const knows = (pt, k) => !!pt && (tricksOf(pt)[k] || 0) >= TRICKS[k].need;
  const petWithMe = pt => !!pt && petOnList().includes(pt.uid);
  const petDmg = pt => Math.round((4 + pt.lvl * 2) * (petEvo(pt) ? 1.5 : 1) * (pt.gold ? 1.3 : 1));

  /* on glisse un groupe entre le compagnon et son modèle : on peut l'animer et lui mettre un chapeau sans gêner le jeu */
  function wrap(o) {
    if (o._c2) return o._c2;
    const holder = o.g, inner = o.inner; if (!holder || !inner || inner.parent !== holder) return null;
    const tg = new THREE.Group(); holder.remove(inner); tg.add(inner); holder.add(tg);
    holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inner), ct = new THREE.Vector3(), sz = new THREE.Vector3();
    if (box.isEmpty()) { box.set(V3(-0.3, 0, -0.3), V3(0.3, 0.6, 0.3)); box.translate(holder.position); }
    box.getCenter(ct); box.getSize(sz);
    const top = tg.worldToLocal(V3(ct.x, box.max.y, ct.z)), mid = tg.worldToLocal(ct.clone());
    o._c2 = {tg, top, mid, w: Math.max(0.2, sz.x, sz.z), hatK: null, hat: null, crown: null, glow: null, coin: null};
    return o._c2;
  }
  function makeHat(k, w) {
    const g = new THREE.Group(), s = Math.max(0.45, Math.min(1.6, w / 0.9));
    if (k === 'haut') { const br = CYL(0.22, 0.22, 0.03, 0x1d1d26, 14); g.add(br); const c = CYL(0.13, 0.13, 0.24, 0x1d1d26, 14); c.position.y = 0.13; g.add(c); const band = CYL(0.135, 0.135, 0.05, 0xc0392b, 14); band.position.y = 0.04; g.add(band); }
    else if (k === 'fete') { const c = mesh(new THREE.ConeGeometry(0.13, 0.34, 12), 0xff6b8a); c.position.y = 0.17; g.add(c); const r = CYL(0.135, 0.135, 0.04, 0xffe27a, 12); r.position.y = 0.04; g.add(r); const p = SPH(0.05, 0xffe27a); p.position.y = 0.36; g.add(p); }
    else { const br = CYL(0.27, 0.27, 0.025, 0xe8c66a, 14); g.add(br); const c = CYL(0.12, 0.14, 0.12, 0xe8c66a, 12); c.position.y = 0.07; g.add(c); const band = CYL(0.142, 0.142, 0.035, 0x3f8a5a, 12); band.position.y = 0.04; g.add(band); }
    g.scale.setScalar(s); g.traverse(m => { m.castShadow = false; }); return g;
  }
  function makeCrown(w) {
    const g = new THREE.Group(), s = Math.max(0.45, Math.min(1.6, w / 0.9));
    const base = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 16), new THREE.MeshBasicMaterial({color: 0xffd84a})); base.rotation.x = Math.PI / 2; g.add(base);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, sp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 5), new THREE.MeshBasicMaterial({color: 0xffd84a})); sp.position.set(Math.cos(a) * 0.14, 0.06, Math.sin(a) * 0.14); g.add(sp);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), new THREE.MeshBasicMaterial({color: [0xff4d6d, 0x5ff0ff, 0x7ee081][i % 3]})); gem.position.set(Math.cos(a) * 0.15, 0.0, Math.sin(a) * 0.15); g.add(gem); }
    g.scale.setScalar(s); return g;
  }
  /* forme légendaire : plus grand, couronne et lueur (mon compagnon ou celui d'un autre joueur) */
  function evoVis(w, evo, gold, ph) {
    const tg = w.tg, sc = evo ? 1.35 : 1; if (Math.abs(tg.scale.x - sc) > 0.001) tg.scale.setScalar(sc);
    if (evo && !w.crown) { w.crown = makeCrown(w.w); tg.add(w.crown); w.glow = glowSprite(gold ? 0xffd84a : 0xb48cff, w.w * 2.2); w.glow.position.copy(w.mid); tg.add(w.glow); }
    if (!evo && w.crown) { tg.remove(w.crown); tg.remove(w.glow); w.crown = w.glow = null; }
    if (w.crown) { w.crown.position.set(w.top.x, w.top.y + (w.hat ? 0.3 * w.hat.scale.x : 0.02), w.top.z); w.crown.rotation.y = time * 1.2; w.glow.material.opacity = 0.35 + Math.sin(time * 3 + (ph || 0)) * 0.15; }
  }
  function startTrick(uid, k) {
    const o = petObj(uid), pt = petBy(uid); if (!o || !pt) return false;
    PET2.trick = {uid, k, t: 0, dur: k === 'hop' ? 0.6 : TRICKS[k].dur, done: false, reward: false};
    return true;
  }
  /* ce que le compagnon rapporte : une petite pièce ou un minerai du monde où tu es */
  function fetchReward(pt, auto) {
    const ore = W && W.ore && ORES[W.ore] && !W.interior ? W.ore : null;
    if (ore && Math.random() < 0.3) { const n = 1 + Math.floor(Math.random() * 3); S.ores[ore] = (S.ores[ore] || 0) + n; toast(`🐾 ${pt.name} te rapporte ${n} ${ORES[ore].name} !`, '#c9bfff'); }
    else { const g = Math.round(10 + lvl() * 2); S.gold += g; toast(`🐾 ${pt.name} te rapporte une petite pièce : +${fmt(g)} $${auto ? '' : ' !'}`, '#ffc933'); }
    sfx('coin', 0.3); refreshHud(true); save();
  }
  function petTrickTick(dt) {
    const L = petsCur();
    /* tour en cours */
    const T = PET2.trick;
    if (T) { T.t += dt; if (T.t >= T.dur || !L.some(p => p.uid === T.uid)) { if (T.k === 'rapporter' && T.reward && L.some(p => p.uid === T.uid)) fetchReward(petBy(T.uid), T.auto); PET2.trick = null; } }
    (PET.objs || []).forEach(o => {
      const pt = L.find(p => p.uid === o.uid); if (!pt) return; const w = wrap(o); if (!w) return; const tg = w.tg;
      /* chapeau */
      const hk = knows(pt, 'chapeau') && HATS[pt.c2hat] ? pt.c2hat : null;
      if (w.hatK !== hk) { if (w.hat) tg.remove(w.hat); w.hat = null; w.hatK = hk; if (hk) { w.hat = makeHat(hk, w.w); w.hat.position.copy(w.top); tg.add(w.hat); } }
      evoVis(w, !!pt.c2evo, pt.gold, o.slot);
      /* animation du tour */
      const mine = T && T.uid === o.uid && PET2.trick === T;
      let rx = 0, rz = 0, ry = 0, py = 0, pz = 0;
      if (mine) { const t = T.t, e = Math.max(0, Math.min(1, t * 4, (T.dur - t) * 4));
        if (T.k === 'assis') { rx = -0.45 * e; py = -0.04 * e; }
        else if (T.k === 'beau') { rx = -0.95 * e; py = (0.12 + Math.abs(Math.sin(t * 8)) * 0.08) * e; rz = Math.sin(t * 10) * 0.15 * e; }
        else if (T.k === 'rapporter') { const p = t / T.dur; pz = Math.sin(p * Math.PI) * 3.2; py = Math.abs(Math.sin(t * 12)) * 0.12; ry = p > 0.5 ? Math.PI : 0;
          if (!w.coin) { w.coin = CYL(0.09, 0.09, 0.025, 0xffd84a, 12); w.coin.rotation.x = Math.PI / 2; tg.add(w.coin); }
          w.coin.visible = p > 0.5; w.coin.position.set(w.mid.x, w.mid.y, w.mid.z + w.w * 0.5 * (ry ? -1 : 1)); }
        else if (T.k === 'chapeau') ry = Math.min(1, t / T.dur) * Math.PI * 2;
        else if (T.k === 'hop') py = Math.sin(Math.min(1, t / T.dur) * Math.PI) * 0.35; }
      if (w.coin && (!mine || T.k !== 'rapporter')) w.coin.visible = false;
      tg.rotation.set(rx, ry, rz); tg.position.set(0, py, pz);
    });
    /* il rapporte tout seul de temps en temps (s'il connaît le tour) */
    const f = L.find(p => knows(p, 'rapporter'));
    PET2.fetchCd = Math.max(0, PET2.fetchCd - dt);
    if (f && !PET2.trick && player.combatT <= 0 && W && !W.interior) { PET2.fetchT -= dt; if (PET2.fetchT <= 0) { PET2.fetchT = 90 + Math.random() * 90; if (startTrick(f.uid, 'rapporter')) { PET2.trick.reward = true; PET2.trick.auto = true; } } }
  }
  /* forme légendaire : coups en plus (+50 %) et attaque de zone toutes les 10 s */
  function petEvoTick(dt) {
    const L = petsCur(); if (!L.length) return;
    PET2.fx = PET2.fx.filter(fx => { fx.t += dt; const k = fx.t / 0.6; fx.m.scale.setScalar(1 + k * fx.r); fx.m.material.opacity = Math.max(0, 0.8 * (1 - k)); if (k >= 1) { scene.remove(fx.m); fx.m.geometry.dispose(); fx.m.material.dispose(); return false; } return true; });
    (PET.objs || []).forEach(o => {
      const pt = L.find(p => p.uid === o.uid); if (!pt || !pt.c2evo) return;
      const A = PET2.atk[pt.uid] = PET2.atk[pt.uid] || {cd: 2.2, aoe: 10};
      A.cd -= dt; A.aoe -= dt;
      const ok = e => !e.dead && !e.tame && !e.released && (e.aggro || player.combatT > 0);
      if (A.cd <= 0) { A.cd = 2.2; let tgt = null, bd = 8; for (const e of enemies) { if (!ok(e)) continue; const d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z); if (d < bd) { bd = d; tgt = e; } }
        if (tgt) hitE(tgt, petDmg(pt), pt); }
      if (A.aoe <= 0) { const gp = o.g.position, near = enemies.filter(e => ok(e) && Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) < 9 && Math.hypot(e.pos.x - gp.x, e.pos.z - gp.z) < 7);
        if (near.length) { A.aoe = 10; const d = Math.round(petDmg(pt) * 2.5); near.forEach(e => hitE(e, d, pt, true));
          const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.2, 32), new THREE.MeshBasicMaterial({color: pt.gold ? 0xffd84a : 0xb48cff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false}));
          ring.rotation.x = -Math.PI / 2; ring.position.set(gp.x, gp.y + 0.2, gp.z); scene.add(ring); PET2.fx.push({m: ring, t: 0, r: 5});
          sparks(V3(gp.x, gp.y + 0.6, gp.z), pt.gold ? 0xffd84a : 0xb48cff, 16, 2); sfx('special', 0.15); camShake = Math.max(camShake || 0, 0.15); }
        else A.aoe = 1; }
    });
  }
  function hitE(e, dmg, pt, big) {
    if (e.dead) return; e.hp -= dmg; e.flash = 0.12; e.flashOn = true; e.aggro = true;
    dmgNum(e.pos, `${big ? '💥' : '👑'} ${dmg}`, pt.gold ? '#ffd84a' : '#e2b8ff', big ? 2.6 : 2);
    if (e.nmEl) updateEnemyLabel(e); if (e.hp <= 0) killEnemy(e);
  }

  /* mini-jeu de dressage : clique quand le curseur est dans la zone verte */
  const pracPos = () => { const P = DR.prac; if (!P) return 0; const t = (performance.now() - P.t0) / 1000; return (1 - Math.cos(t * Math.PI * P.speed)) / 2; };
  function pracNew(k) { const zw = Math.max(0.1, 0.22 - TRICKS[k].need * 0.012), a = 0.08 + Math.random() * (0.84 - zw); DR.prac = {k, a, b: a + zw, t0: performance.now(), speed: TRICKS[k].speed}; }
  setInterval(() => { if (panelOpen !== 'compa2_dr' || !DR.prac) return; const el = document.getElementById('compa2DrCur'); if (el) el.style.left = (pracPos() * 100).toFixed(1) + '%'; }, 40);
  function drSel() { const L = petsCur(); let pt = petBy(DR.sel); if (!pt) { pt = L[0] || (S.pets || [])[0] || null; DR.sel = pt ? pt.uid : null; } return pt; }
  function drHtml() {
    if (!S) return ''; const pets = S.pets || [];
    let h = '<small>Apprends des tours à tes compagnons ! Pour apprendre un tour, entraîne-toi : clique sur « Maintenant ! » quand le curseur est dans la zone verte. Chaque réussite compte ; quand la barre est pleine, ton compagnon connaît le tour pour toujours. Ensuite, demande-lui de le faire quand tu veux.</small>';
    if (!pets.length) return h + '<div class="item"><b>🐾 Pas encore de compagnon</b><small>Fais éclore un œuf (Menu → Compagnons) pour en avoir un.</small></div>';
    const pt = drSel();
    h += '<div class="item"><b>🐾 Quel compagnon ?</b><div class="row" style="gap:6px;flex-wrap:wrap">' + pets.map(p => `<button class="btn ${p.uid === pt.uid ? '' : 'alt'}" style="padding:4px 10px" data-act="compa2_drsel" data-k="${p.uid}">${p.gold ? '✨ ' : ''}${esc(p.name)}${petWithMe(p) ? ' 👣' : ''}</button>`).join('') + '</div><small>👣 = il te suit. Il doit te suivre pour s’entraîner et faire ses tours.</small></div>';
    const here = petWithMe(pt);
    h += '<div class="bgrid">' + Object.entries(TRICKS).map(([k, T]) => {
      const n = Math.min(T.need, tricksOf(pt)[k] || 0), ok = n >= T.need, pc = Math.round(n / T.need * 100);
      let b = `<div class="item" style="gap:4px;padding:8px${ok ? ';background:#eafbe9;border-color:#3f8a5a' : ''}"><b>${T.ico} ${T.name}</b><small>${T.what}</small><div style="height:8px;border-radius:5px;background:#e3e0f5;overflow:hidden"><i style="display:block;height:100%;width:${pc}%;background:${ok ? '#3fbf7a' : '#7b6cff'}"></i></div><small>${ok ? '✓ Appris !' : `Entraînement : ${n} / ${T.need} réussites`}</small>`;
      if (!here) b += '<small>Emmène-le avec toi pour ça.</small>';
      else if (ok && k === 'chapeau') b += '<div class="row" style="gap:4px;flex-wrap:wrap">' + Object.entries(HATS).map(([hk, hn]) => `<button class="btn ${pt.c2hat === hk ? 'green' : 'alt'}" style="padding:3px 8px;font-size:12px" data-act="compa2_drhat" data-k="${hk}">${hn}</button>`).join('') + `<button class="btn alt" style="padding:3px 8px;font-size:12px" data-act="compa2_drhat" data-k="">Sans chapeau</button></div>`;
      else if (ok) b += `<button class="btn green" data-act="compa2_drdo" data-k="${k}">Fais-le !</button>`;
      else b += `<button class="btn alt" data-act="compa2_drprac" data-k="${k}">S’entraîner</button>`;
      return b + '</div>'; }).join('') + '</div>';
    if (DR.prac && here) { const T = TRICKS[DR.prac.k];
      h += `<div class="item"><b>${T.ico} Entraînement : ${T.name}</b><div style="position:relative;height:26px;border-radius:8px;background:#e3e0f5;border:2px solid var(--ink);overflow:hidden"><i style="position:absolute;top:0;bottom:0;left:${(DR.prac.a * 100).toFixed(1)}%;width:${((DR.prac.b - DR.prac.a) * 100).toFixed(1)}%;background:#7ee0a1"></i><i id="compa2DrCur" style="position:absolute;top:-2px;bottom:-2px;width:6px;margin-left:-3px;background:#1d2340;border-radius:3px;left:${(pracPos() * 100).toFixed(1)}%"></i></div>`
        + `<div class="row" style="gap:6px"><button class="btn green" data-act="compa2_drnow">Maintenant !</button><button class="btn alt" data-act="compa2_drstop">Arrêter</button></div>${DR.msg ? `<small style="color:${DR.msgCol}">${esc(DR.msg)}</small>` : ''}</div>`; }
    return h;
  }
  PANELS.compa2_dr = {title: () => '🎓 Dressage', html: drHtml};
  ACTS.compa2_drsel = b => { DR.sel = +b.dataset.k; DR.prac = null; DR.msg = ''; renderPanel(); };
  ACTS.compa2_drprac = b => { const pt = drSel(); if (!petWithMe(pt)) { toast('Emmène ce compagnon avec toi pour l’entraîner', '#ff9a8b'); return; } pracNew(b.dataset.k); DR.msg = 'Clique quand le curseur est dans la zone verte !'; DR.msgCol = '#555'; renderPanel(); };
  ACTS.compa2_drstop = () => { DR.prac = null; DR.msg = ''; renderPanel(); };
  ACTS.compa2_drnow = () => {
    const P = DR.prac, pt = drSel(); if (!P || !pt) return; if (performance.now() < DR.cd) return; DR.cd = performance.now() + 350;
    const x = pracPos(), k = P.k, T = TRICKS[k];
    if (x >= P.a && x <= P.b) {
      const tr = tricksOf(pt); tr[k] = Math.min(T.need, (tr[k] || 0) + 1); startTrick(pt.uid, 'hop'); sfx('coin', 0.2);
      if (tr[k] >= T.need) { DR.prac = null; DR.msg = ''; toast(`🎓 ${pt.name} a appris : ${T.name} !`, '#7ee0a1'); sfx('level', 0.25); if (k === 'chapeau' && !pt.c2hat) pt.c2hat = 'haut'; }
      else { DR.msg = `Bravo ! ${tr[k]} / ${T.need}`; DR.msgCol = '#3f8a5a'; pracNew(k); }
      save();
    } else { DR.msg = 'Raté… réessaie !'; DR.msgCol = '#c0392b'; sfx('error', 0.2); pracNew(k); }
    renderPanel();
  };
  ACTS.compa2_drdo = b => {
    const pt = drSel(), k = b.dataset.k; if (!pt || !knows(pt, k)) return; if (!petWithMe(pt)) { toast('Ce compagnon ne te suit pas', '#ff9a8b'); return; }
    if (!startTrick(pt.uid, k)) return;
    if (k === 'rapporter') { if (PET2.fetchCd <= 0 && W && !W.interior) { PET2.trick.reward = true; PET2.fetchCd = 60; } else toast(`🐾 ${pt.name} rapporte… un petit bâton ! (une trouvaille par minute au plus)`, '#c9bfff'); }
    else toast(`🐾 ${pt.name} : ${TRICKS[k].name} !`, '#c9bfff');
  };
  ACTS.compa2_drhat = b => { const pt = drSel(); if (!pt || !knows(pt, 'chapeau')) return; pt.c2hat = b.dataset.k || null; if (petWithMe(pt)) startTrick(pt.uid, 'chapeau'); save(); renderPanel(); };
  CMDS['/dressage'] = () => openPanel('compa2_dr');
  CMDS['/dressageok'] = () => { if (!adminOk()) return; const pt = drSel(); if (!pt) { log('Pas de compagnon.', '#ff9a8b'); return; } Object.keys(TRICKS).forEach(k => { tricksOf(pt)[k] = TRICKS[k].need; }); if (!pt.c2hat) pt.c2hat = 'fete'; save(); rer('compa2_dr'); log(`🎓 ${pt.name} connaît tous les tours.`, '#7ee0a1'); };

  /* =========================================================
     2. FORME LÉGENDAIRE (/evolution) : au niveau 25, un bouton pour faire évoluer encore son compagnon
     ========================================================= */
  function evoHtml() {
    if (!S) return ''; const pets = S.pets || [];
    let h = '<small>Au niveau 25, ton compagnon évolue déjà tout seul. Ici, tu peux le faire passer en <b>forme légendaire</b> : il devient encore plus grand, porte une couronne qui brille, frappe <b>50 % plus fort</b> et lance une <b>attaque de zone</b> toutes les 10 secondes pendant les combats.</small>';
    if (!pets.length) return h + '<div class="item"><b>🐾 Pas encore de compagnon</b><small>Fais éclore un œuf pour en avoir un.</small></div>';
    h += '<div class="bgrid">' + pets.map(pt => {
      const ok = pt.lvl >= 25, d = petDmg(pt);
      return `<div class="item" style="gap:4px;padding:8px${pt.c2evo ? ';background:#fff1c4;border-color:#e0a800' : ''}"><b>${pt.c2evo ? '👑 ' : '🐾 '}${esc(pt.name)}</b><small>Niveau ${pt.lvl}${petWithMe(pt) ? ' · te suit' : ''}</small>`
        + (pt.c2evo ? `<small>✓ Forme légendaire : +50 % d’attaque · attaque de zone ${Math.round(d * 2.5)} toutes les 10 s</small>`
          : ok ? `<button class="btn green" data-act="compa2_evo" data-k="${pt.uid}">👑 Faire évoluer</button>` : `<small>🔒 Encore ${25 - pt.lvl} niveau${25 - pt.lvl > 1 ? 'x' : ''} (niveau 25)</small><div style="height:8px;border-radius:5px;background:#e3e0f5;overflow:hidden"><i style="display:block;height:100%;width:${Math.round(pt.lvl / 25 * 100)}%;background:#7b6cff"></i></div>`)
        + '</div>'; }).join('') + '</div>';
    h += '<small>Tes compagnons gagnent des niveaux quand tu bats des monstres avec eux.</small>';
    return h;
  }
  PANELS.compa2_evo = {title: () => '👑 Forme légendaire', html: evoHtml};
  function evolve(pt) {
    if (!pt || pt.c2evo || pt.lvl < 25) return; pt.c2evo = 1;
    sfx('level', 0.3); toast(`👑 ${pt.name} passe en forme légendaire ! Plus grand, plus fort, avec une attaque de zone.`, '#ffc933');
    const o = petObj(pt.uid); if (o) { const p = o.g.position; sparks(V3(p.x, p.y + 0.8, p.z), 0xffd84a, 24, 2); puff(p.x, p.z, 0xffd84a); }
    save(); rer('compa2_evo');
  }
  ACTS.compa2_evo = b => evolve(petBy(+b.dataset.k));
  CMDS['/evolution'] = () => openPanel('compa2_evo');
  CMDS['/evolutionok'] = () => { if (!adminOk()) return; const pt = petCur() || (S.pets || [])[0]; if (!pt) { log('Pas de compagnon.', '#ff9a8b'); return; } if (pt.lvl < 25) { pt.lvl = 25; pt.xp = 0; } evolve(pt); log(`👑 ${pt.name} est au niveau ${pt.lvl}, en forme légendaire.`, '#7ee0a1'); };

  /* =========================================================
     3. PARCOURS D'OBSTACLES (/obstacles) : haies, mares, tremplins et anneaux, à faire sur sa monture
     ========================================================= */
  const OB_ID = 'compa2_obstacles', OB_RX = 34, OB_RZ = 24, OB_N = 16;
  const OB_TYPES = ['cp', 'haie', 'haie', 'eau', 'cp', 'rampe', 'haie', 'eau', 'cp', 'haie', 'rampe', 'haie', 'cp', 'eau', 'haie', 'cp'];
  const MEDALS = [['bronze', '🥉', 'Bronze', 36, 400, 8], ['argent', '🥈', 'Argent', 25, 800, 15], ['or', '🥇', 'Or', 18, 1500, 30]];
  WORLDS[OB_ID] = {name: 'Parcours d’obstacles', uni: 'origine', builder: OB_ID, theme: OB_ID, R: 46, req: 1, sub: 'Haies, mares et tremplins : bats ton record sur ta monture'};
  THEMES[OB_ID] = {ground: 0x7cc45a, sand: 0xe8d6a0, sea: 0x3aa8e6, sky: 0xbfe6ff};
  const OB = {on: false, i: 0, go: 0, t0: 0, pen: 0, hit: {}, boostT: 0, wet: false, jumpCd: 0, from: null, st: []};
  const obPt = u => { const a = -Math.PI / 2 + u * Math.PI * 2; return {x: Math.cos(a) * OB_RX, z: Math.sin(a) * OB_RZ, tx: -Math.sin(a) * OB_RX, tz: Math.cos(a) * OB_RZ}; };
  function obStations() {
    return OB_TYPES.map((k, i) => { const p = obPt((i + 1) / OB_N), l = Math.hypot(p.tx, p.tz); return {k, x: p.x, z: p.z, dx: p.tx / l, dz: p.tz / l, last: i === OB_N - 1}; });
  }
  OB.st = obStations();
  WORLD_BUILDERS[OB_ID] = () => {
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; };
    const track = add(new THREE.Mesh(new THREE.RingGeometry(OB_RX - 4, OB_RX + 4, 72), new THREE.MeshLambertMaterial({color: 0xc9a26a})), 0, 0.04, 0); track.rotation.x = -Math.PI / 2; track.scale.set(1, OB_RZ / OB_RX, 1); track.receiveShadow = true;
    OB.rings = [];
    OB.st.forEach((s, i) => {
      const g = new THREE.Group(); g.position.set(s.x, 0, s.z); g.rotation.y = Math.atan2(s.dx, s.dz); worldGroup.add(g);
      if (s.k === 'cp') {
        const col = s.last ? 0xff6b6b : 0xffc933, ring = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.22, 8, 28), new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: 0.5})); ring.position.y = 2.9; g.add(ring);
        [-1, 1].forEach(k => { const po = CYL(0.14, 0.14, 2.9, 0x8a8478, 6); po.position.set(k * 3, 1.45, 0); g.add(po); });
        if (s.last) for (let j = 0; j < 8; j++) { const t = B(0.75, 0.05, 0.75, j % 2 ? 0xffffff : 0x1d1d26); t.position.set(-2.6 + j * 0.75, 0.08, 0); g.add(t); }
        OB.rings.push({ring, i});
      } else if (s.k === 'haie') {
        [-1, 1].forEach(k => { const po = B(0.22, 1.1, 0.22, 0xffffff); po.position.set(k * 3, 0.55, 0); g.add(po); });
        [0.45, 0.85].forEach(y => { const bar = B(6, 0.14, 0.14, 0xc0392b); bar.position.y = y; g.add(bar); for (let j = -2; j <= 2; j += 2) { const st = B(0.6, 0.15, 0.15, 0xffffff); st.position.set(j, y, 0); g.add(st); } });
      } else if (s.k === 'eau') {
        const w = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({color: 0x3aa8e6, transparent: true, opacity: 0.8})); w.rotation.x = -Math.PI / 2; w.scale.set(3.6, 5, 1); w.position.y = 0.07; g.add(wxEau(w));
        animated.push(t => { w.material.opacity = 0.7 + Math.sin(t * 2 + i) * 0.1; });
        for (let j = 0; j < 6; j++) { const r = B(0.5, 0.3, 0.5, 0x8a8478); const a = j / 6 * Math.PI * 2; r.position.set(Math.cos(a) * 3.8, 0.15, Math.sin(a) * 5.1); g.add(r); }
      } else if (s.k === 'rampe') {
        const ramp = B(4.6, 0.25, 3.4, 0xa0773f); ramp.position.set(0, 0.55, 0); ramp.rotation.x = -0.32; g.add(ramp);
        const side = B(4.6, 1.1, 0.25, 0x7a5a30); side.position.set(0, 0.55, 1.6); g.add(side);
        [-1, 1].forEach(k => { const ar = B(0.35, 0.05, 1.2, 0xffe27a, {basic: true}); ar.position.set(k * 1.2, 0.72, -0.2); ar.rotation.x = -0.32; g.add(ar); });
      }
    });
    animated.push(t => OB.rings.forEach(R2 => { const cur = OB.on && OB.i === R2.i; R2.ring.material.opacity = cur ? 0.95 : OB.on && R2.i < OB.i ? 0.15 : 0.5; R2.ring.scale.setScalar(cur ? 1.12 + Math.sin(t * 6) * 0.06 : 1); }));
    /* départ, guide et sortie */
    const s0 = obPt(0), startG = add(new THREE.Group(), s0.x, 0, s0.z); addLabel(startG, 3.4, 'Départ', 'portal');
    for (let j = 0; j < 8; j++) { const t = B(0.05, 0.05, 0.75, j % 2 ? 0xffffff : 0x1d1d26); t.scale.x = 15; t.position.set(s0.x, 0.08, s0.z - 2.6 + j * 0.75); worldGroup.add(t); }
    makeNPC(4, -10, {skin: 0xf5c99b, shirt: 0x3f8a5a, pants: 0x1d2340, hair: 0x5a3a22, hat: 0xffc933}, 'Maître du parcours', () => openPanel('compa2_ob'), 'Parcours d’obstacles');
    const ex = add(new THREE.Group(), -4, 0, -10); add(B(0.4, 3, 0.4, 0x6b4a2e), -5.4, 1.5, -10); add(B(0.4, 3, 0.4, 0x6b4a2e), -2.6, 1.5, -10); add(B(3.2, 0.4, 0.4, 0x6b4a2e), -4, 3.1, -10);
    const pf = add(B(2.4, 2.7, 0.08, 0x7ee0ff, {basic: true}), -4, 1.4, -10); pf.material.transparent = true; pf.material.opacity = 0.45; animated.push(t => { pf.material.opacity = 0.35 + Math.sin(t * 3) * 0.12; });
    addLabel(ex, 3.8, 'Sortie', 'portal'); colliders.push({x: -5.4, z: -10, r: 0.4}, {x: -2.6, z: -10, r: 0.4});
    interactables.push({pos: V3(-4, 0, -8.8), r: 2.4, label: 'Sortir du parcours', action: () => obExit()});
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, x = Math.cos(a) * (OB_RX + 7), z = Math.sin(a) * (OB_RZ + 7); const tr = CYL(0.2, 0.25, 1.4, 0x6b4a2e, 6); tr.position.set(x, 0.7, z); worldGroup.add(tr); const lf = SPH(1.1, 0x3f8a5a); lf.position.set(x, 2, z); worldGroup.add(lf); colliders.push({x, z, r: 0.6}); }
  };
  const fmtT = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${Math.floor(ms / 100) % 10}`;
  function obEnter(startAfter) {
    closePanel();
    if (worldId === OB_ID) { if (startAfter) obStart(); return; }
    if (player.dying) return;
    if (W && !W.interior) C().ob.from = worldId; save();
    travel(OB_ID, 'center', '🏇 Parcours d’obstacles', () => { if (startAfter) setTimeout(() => { if (worldId === OB_ID) obStart(); }, 900); }, 'portal');
  }
  function obExit() {
    obStop(); const back = C().ob.from, to = back && WORLDS[back] && back !== OB_ID ? back : 'hub_origine';
    travel(to, 'center', 'Retour à ' + WORLDS[to].name, null, 'portal');
  }
  function obStart() {
    closePanel();
    if (worldId !== OB_ID) { obEnter(true); return; }
    if (!S.selMount || !findMount(S.selMount)) { toast('Choisis d’abord une monture dans l’écurie (B)', '#ff9a8b'); return; }
    if (!player.riding) setRiding(true); if (!player.riding) return;
    if (player.soar) player.soar = false;
    const s0 = obPt(0); player.pos.set(s0.x - 3, 0, s0.z); player.rot = Math.PI / 2; player.vy = 0;
    Object.assign(OB, {on: true, i: 0, go: performance.now() + 3000, t0: 0, pen: 0, hit: {}, boostT: 0});
    toast('🏇 3… 2… 1… Saute les haies (Espace), évite les mares et passe dans les anneaux !', '#c9bfff'); sfx('item', 0.3);
  }
  function obStop(msg) { if (!OB.on) return; OB.on = false; obHud(); if (msg) toast(msg, '#ff9a8b'); }
  function obFinish(ms) {
    OB.on = false; obHud(); const c = C(), o = c.ob, d = today(); if (o.day !== d) { o.day = d; o.got = {}; }
    const old = o.best || 0, rec = !old || ms < old; if (rec) o.best = Math.round(ms); o.runs = (o.runs || 0) + 1;
    let gold = 0; const won = [];
    MEDALS.forEach(([k, ico, name, sec, base, per]) => { if (ms <= sec * 1000) { won.push(ico + ' ' + name); if (!o.got[k]) { o.got[k] = 1; gold += base + lvl() * per; } } });
    const best = MEDALS.filter(m => ms <= m[3] * 1000).pop();
    if (best && (!o.medal || MEDALS.findIndex(m => m[0] === best[0]) > MEDALS.findIndex(m => m[0] === o.medal))) o.medal = best[0];
    if (gold) S.gold += gold;
    toast(`🏁 Arrivée en ${fmtT(ms)}${OB.pen ? ` (dont +${OB.pen} s de haies touchées)` : ''} ${best ? best[1] + ' ' + best[2] : '(pas de médaille)'}${rec ? (old ? ' · Nouveau record !' : ' · Premier record !') : ` · record : ${fmtT(old)}`}${gold ? ` · +${fmt(gold)} $` : ''}`, '#ffc933');
    sfx('chest', 0.3); refreshHud(true); save(); achCheck();
  }
  function obHud() {
    let el = document.getElementById('compa2ObHud');
    if (!OB.on) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'compa2ObHud'; el.style.cssText = 'position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;pointer-events:none;background:#1d2340e6;color:#fff;border:3px solid #7ee0a1;border-radius:14px;padding:5px 14px;font:800 15px system-ui,sans-serif;white-space:nowrap'; document.body.appendChild(el); }
    const now = performance.now();
    el.textContent = now < OB.go ? `🏇 Départ dans ${Math.ceil((OB.go - now) / 1000)}…` : `🏇 Étape ${Math.min(OB_N, OB.i + 1)} / ${OB_N} · ⏱️ ${fmtT(now - OB.t0 + OB.pen * 1000)}${OB.pen ? ` (+${OB.pen} s)` : ''}`;
  }
  /* à chaque image dans le monde du parcours : haies, mares, tremplins et étapes */
  function obTick(dt) {
    OB.wet = false; OB.boostT = Math.max(0, OB.boostT - dt); OB.jumpCd = Math.max(0, OB.jumpCd - dt);
    if (worldId !== OB_ID) { if (OB.on) obStop(); return; }
    const px = player.pos.x, pz = player.pos.z, gh = typeof groundAt === 'function' ? groundAt(px, pz) : 0, up = (player.jy || 0) - gh;
    OB.st.forEach((s, i) => {
      const rx = px - s.x, rz = pz - s.z, along = rx * s.dx + rz * s.dz, lat = Math.abs(rx * s.dz - rz * s.dx);
      if (s.k === 'eau' && Math.hypot(along / 5, lat / 3.6) < 1 && up < 0.4) OB.wet = true;
      if (s.k === 'rampe' && Math.abs(along) < 1.6 && lat < 2.4 && up < 0.3 && !player.vy && OB.jumpCd <= 0) { player.vy = 13; OB.boostT = 1.2; OB.jumpCd = 0.8; sfx('heavy', 0.2); }
      if (s.k === 'haie' && OB.on && performance.now() >= OB.go && !OB.hit[i] && Math.abs(along) < 0.6 && lat < 3.1 && up < 0.75) { OB.hit[i] = 1; OB.pen += 2; player.slowT = Math.max(player.slowT || 0, 0.8); sfx('hit', 0.3); puff(s.x, s.z, 0xc0392b); dmgNum(player.pos, 'Haie touchée ! +2 s', '#ff9a8b', 3); }
    });
    if (OB.wet && Math.random() < dt * 8) sparks(V3(px, gh + 0.3, pz), 0x9fdcff, 3, 1);
    if (!OB.on) return;
    if (!player.riding) { obStop('Parcours annulé : tu es descendu de ta monture'); return; }
    if (player.soar) { player.soar = false; toast('Pas de vol pendant le parcours !', '#ff9a8b'); }
    const now = performance.now();
    if (now < OB.go) { obHud(); return; }
    if (!OB.t0) { OB.t0 = now; toast('🏇 C’est parti !', '#7ee0a1'); sfx('level', 0.25); }
    const el = now - OB.t0; if (el > 180000) { obStop('Parcours annulé : plus de 3 minutes'); return; }
    const s = OB.st[OB.i]; if (s && Math.hypot(px - s.x, pz - s.z) < (s.k === 'eau' ? 4.5 : 3.8)) {
      OB.i++; sfx('coin', 0.2); sparks(V3(s.x, gh + 1.5, s.z), 0x7ee0a1, 8, 1);
      if (OB.i >= OB_N) { obFinish(el + OB.pen * 1000); return; } }
    obHud();
  }
  HOOK.speed.push(() => worldId !== OB_ID ? 1 : (OB.wet ? 0.6 : 1) * (OB.boostT > 0 ? 1.3 : 1));
  function obHtml() {
    const o = C().ob, d = today(), got = o.day === d ? o.got : {}, sm = findMount(S.selMount), M = sm && MOUNTS[sm.type];
    let h = '<small>Fais le tour du parcours sur ta monture le plus vite possible : passe toutes les étapes dans l’ordre (l’anneau à passer brille). <b>Saute les haies</b> avec Espace (chaque haie touchée : +2 secondes), les <b>mares</b> te ralentissent et les <b>tremplins</b> te font décoller avec un petit coup de vitesse. Pas de vol pendant la course !</small>';
    h += `<div class="item"><b>Ta monture : ${M ? `${sm.gold ? '✨ ' : ''}${esc(M.name)} (vitesse ×${M.speed})` : 'aucune'}</b><small>Change-la dans l’écurie (B).</small></div>`;
    h += `<div class="item"><b>⏱️ Ton record : ${o.best ? fmtT(o.best) : 'aucun'}${o.medal ? ' · meilleure médaille : ' + MEDALS.find(m => m[0] === o.medal)[1] : ''}</b><small>Parcours terminés : ${o.runs || 0}</small></div>`;
    h += '<div class="item"><b>🏅 Médailles (récompense la première fois chaque jour)</b>' + MEDALS.map(([k, ico, name, sec, base, per]) => `<div class="row" style="justify-content:space-between"><span>${ico} ${name} : moins de ${sec} s</span><b>${got[k] ? '✓ gagnée aujourd’hui' : `+${fmt(base + lvl() * per)} $`}</b></div>`).join('') + '</div>';
    h += '<div class="row" style="gap:6px;flex-wrap:wrap">' + (worldId === OB_ID ? '<button class="btn green" data-act="compa2_obgo">Départ !</button><button class="btn alt" data-act="compa2_obexit">Sortir du parcours</button>' : '<button class="btn green" data-act="compa2_obgo">Aller au parcours et partir</button><button class="btn alt" data-act="compa2_obvisit">Juste visiter</button>') + (OB.on ? '<button class="btn red" data-act="compa2_obstop">Abandonner</button>' : '') + '</div>';
    return h;
  }
  PANELS.compa2_ob = {title: () => '🏇 Parcours d’obstacles', html: obHtml};
  ACTS.compa2_obgo = () => obStart();
  ACTS.compa2_obvisit = () => obEnter(false);
  ACTS.compa2_obexit = () => { closePanel(); obExit(); };
  ACTS.compa2_obstop = () => { obStop('Parcours abandonné'); renderPanel(); };
  CMDS['/obstacles'] = () => openPanel('compa2_ob');
  CMDS['/obstaclesok'] = () => { if (!adminOk()) return; OB.on = true; OB.pen = 0; obFinish(15000); log('🏁 Parcours fini en 15 s (test).', '#7ee0a1'); };

  /* =========================================================
     4. MES STATISTIQUES (/statistiques)
     ========================================================= */
  const ST = {S: null, x: null, z: null, gold: null, dying: false, eggs: 0, pets: 0, act: 0};
  function statTick(dt) {
    const st = C().st, now = performance.now();
    if (ST.S !== S) { ST.S = S; ST.x = player.pos.x; ST.z = player.pos.z; ST.gold = S.gold; ST.dying = !!player.dying; ST.eggs = (S.eggs || []).length; ST.pets = (S.pets || []).length; ST.act = now;
      if (st.hatch == null) st.hatch = (S.pets || []).filter(p => !p.k).length; }
    const d = Math.hypot(player.pos.x - ST.x, player.pos.z - ST.z); ST.x = player.pos.x; ST.z = player.pos.z;
    if (d > 0.002 && d < 3 && !player.dying) { if (player.riding) st.ride = (st.ride || 0) + d; else st.walk = (st.walk || 0) + d; ST.act = now; }
    if (player.combatT > 0) ST.act = now;
    if (now - ST.act < 60000 && !document.hidden) st.time = (st.time || 0) + Math.min(dt, 0.5);
    const g = S.gold || 0; if (ST.gold != null && g > ST.gold) st.gold = (st.gold || 0) + (g - ST.gold); ST.gold = g;
    if (player.dying && !ST.dying) st.deaths = (st.deaths || 0) + 1; ST.dying = !!player.dying;
    const ne = (S.eggs || []).length, np = (S.pets || []).length; if (ne < ST.eggs && np > ST.pets) st.hatch = (st.hatch || 0) + Math.min(ST.eggs - ne, np - ST.pets); ST.eggs = ne; ST.pets = np;
    if ((S.level || 1) > (st.maxLvl || 0)) st.maxLvl = S.level || 1;
  }
  const km = m => (m / 1000).toFixed(m < 10000 ? 2 : 1).replace('.', ',') + ' km';
  const dur = s => { s = Math.floor(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`; };
  const stv = k => (S && S.stats && S.stats[k]) || 0;
  function statsHtml() {
    if (!S) return ''; const st = C().st;
    let kills = 0; try { huntN('x'); kills = Object.values(S.hunt || {}).reduce((a, b) => a + (+b || 0), 0); } catch (e) { void e; }
    const fish = Object.values(S.fishLog || {}).reduce((a, l) => a + ((l && l.n) || 0), 0);
    const mounts = (S.boxes || []).reduce((a, b) => a + b.length, 0) + (S.sanct || []).length;
    let achs = 0; try { achs = ACH.filter(a => (S.ach && S.ach[a.id] || 0) >= 1).length; } catch (e) { void e; }
    const ob = C().ob;
    const rows = [
      ['⚔️', 'Monstres battus', fmt(kills)], ['💀', 'Boss géants vaincus', fmt(stv('sboss'))], ['🪦', 'Fois tombé au combat', fmt(st.deaths || 0)],
      ['👣', 'Distance à pied', km(st.walk || 0)], ['🐎', 'Distance sur une monture', km(st.ride || 0)], ['⏱️', 'Temps de jeu', dur(st.time)],
      ['🎣', 'Poissons attrapés', fmt(fish)], ['⛏️', 'Minerais récoltés', fmt(stv('ore'))], ['💰', 'Argent gagné en tout', fmt(Math.floor(st.gold || 0)) + ' $'],
      ['⭐', 'Plus haut niveau', fmt(Math.max(st.maxLvl || 0, S.level || 1))], ['🐣', 'Œufs éclos', fmt(st.hatch || 0)], ['🐾', 'Compagnons', fmt((S.pets || []).length)],
      ['🐴', 'Montures', fmt(mounts)], ['🗺️', 'Expéditions finies', fmt(stv('exped'))], ['🏁', 'Courses finies', fmt(stv('races') + (ob.runs || 0))],
      ['💎', 'Trésors trouvés', fmt(Math.max(stv('treasure'), Object.keys(S.treasures || {}).length))], ['🗼', 'Record de la tour', 'étage ' + fmt((S.tower && S.tower.best) || 0)], ['🏆', 'Succès débloqués', fmt(achs)]
    ];
    let h = '<small>Tous tes chiffres depuis le début de ton aventure. La distance, le temps de jeu, les chutes, les œufs éclos et l’argent gagné sont comptés depuis l’arrivée de cette page.</small>';
    h += '<div class="bgrid">' + rows.map(([ico, n, v]) => `<div class="item" style="gap:2px;padding:8px"><small>${ico} ${n}</small><b style="font-size:18px">${esc(String(v))}</b></div>`).join('') + '</div>';
    return h;
  }
  PANELS.compa2_stats = {title: () => '📊 Mes statistiques', html: statsHtml};
  CMDS['/statistiques'] = () => openPanel('compa2_stats');

  /* =========================================================
     5. PEINTURES DE GUERRE (/peintures) : motifs sur le visage et les bras
     ========================================================= */
  const DESIGNS = {
    eclairs: {name: '⚡ Éclairs', price: 2000}, tigre: {name: '🐯 Tigre', price: 3000}, runes: {name: '🔮 Runes', price: 4000},
    etoiles: {name: '⭐ Étoiles', price: 5000}, crane: {name: '💀 Crâne', price: 7500}, flammes: {name: '🔥 Flammes', price: 10000}
  };
  const PCOLS = {rouge: ['Rouge', '#d62828'], bleu: ['Bleu', '#2f6fd8'], noir: ['Noir', '#15151c'], blanc: ['Blanc', '#f4f4f4'], or: ['Or', '#e0a800'], vert: ['Vert', '#2f9e4f'], violet: ['Violet', '#8a3ad8']};
  const ZONES = {tout: 'Visage et bras', visage: 'Visage', bras: 'Bras'};
  const PT = {sig: null, meshes: []};
  function star(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); x.fill(); }
  function flame(x, cx, base, w, h) { x.beginPath(); x.moveTo(cx - w / 2, base); x.quadraticCurveTo(cx - w / 2, base - h * 0.5, cx - w * 0.1, base - h * 0.6); x.quadraticCurveTo(cx - w * 0.25, base - h * 0.85, cx, base - h); x.quadraticCurveTo(cx + w * 0.4, base - h * 0.6, cx + w * 0.15, base - h * 0.45); x.quadraticCurveTo(cx + w / 2, base - h * 0.35, cx + w / 2, base); x.closePath(); x.fill(); }
  function bolt(x, pts, lw) { x.lineWidth = lw; x.lineJoin = 'miter'; x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); }
  function skull(x, cx, cy, s) {
    x.beginPath(); x.arc(cx, cy, s, Math.PI, 0); x.lineTo(cx + s, cy + s * 0.5); x.lineTo(cx + s * 0.5, cy + s * 0.6); x.lineTo(cx + s * 0.5, cy + s * 1.1); x.lineTo(cx - s * 0.5, cy + s * 1.1); x.lineTo(cx - s * 0.5, cy + s * 0.6); x.lineTo(cx - s, cy + s * 0.5); x.closePath(); x.fill();
    x.globalCompositeOperation = 'destination-out'; [-1, 1].forEach(k => { x.beginPath(); x.arc(cx + k * s * 0.42, cy + s * 0.05, s * 0.28, 0, Math.PI * 2); x.fill(); });
    x.beginPath(); x.moveTo(cx, cy + s * 0.35); x.lineTo(cx - s * 0.12, cy + s * 0.6); x.lineTo(cx + s * 0.12, cy + s * 0.6); x.closePath(); x.fill(); x.globalCompositeOperation = 'source-over';
  }
  function rune(x, cx, cy, s, n) {
    x.lineWidth = Math.max(3, s * 0.18); x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, cy - s); x.lineTo(cx, cy + s);
    if (n % 3 === 0) { x.moveTo(cx, cy - s * 0.6); x.lineTo(cx + s * 0.6, cy - s); x.moveTo(cx, cy - s * 0.1); x.lineTo(cx + s * 0.6, cy - s * 0.5); }
    else if (n % 3 === 1) { x.moveTo(cx, cy); x.lineTo(cx - s * 0.6, cy - s * 0.6); x.moveTo(cx, cy); x.lineTo(cx + s * 0.6, cy - s * 0.6); }
    else { x.moveTo(cx - s * 0.5, cy - s * 0.5); x.lineTo(cx + s * 0.5, cy + s * 0.1); x.moveTo(cx + s * 0.5, cy - s * 0.5); x.lineTo(cx - s * 0.5, cy + s * 0.1); }
    x.stroke();
  }
  /* face = 128 × 128 (yeux vers y = 58, x = 34 et 94) ; bras = 64 × 192 */
  function paintTex(d, col, face) {
    const cv = document.createElement('canvas'), W2 = face ? 128 : 64, H2 = face ? 128 : 192; cv.width = W2; cv.height = H2;
    const x = cv.getContext('2d'); x.fillStyle = col; x.strokeStyle = col;
    if (d === 'eclairs') { if (face) { bolt(x, [[20, 30], [34, 64], [22, 66], [38, 104]], 7); bolt(x, [[108, 30], [94, 64], [106, 66], [90, 104]], 7); } else bolt(x, [[44, 10], [18, 70], [40, 76], [16, 130], [38, 134], [20, 182]], 9); }
    else if (d === 'tigre') { const str = (a, b, c, e) => { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + c) / 2, b - 8, c, e); x.quadraticCurveTo((a + c) / 2, b + 6, a, b + 12); x.closePath(); x.fill(); };
      if (face) { [[0, 30, 30, 44], [0, 70, 34, 80], [0, 96, 28, 104], [128, 30, 98, 44], [128, 70, 94, 80], [128, 96, 100, 104], [52, 0, 64, 22], [76, 0, 64, 22]].forEach(s => str(...s)); }
      else for (let i = 0; i < 6; i++) str(0, 14 + i * 30, 40 + (i % 2) * 10, 22 + i * 30); }
    else if (d === 'runes') { if (face) { rune(x, 64, 22, 12, 0); rune(x, 22, 96, 10, 1); rune(x, 106, 96, 10, 2); } else [0, 1, 2].forEach(i => rune(x, 32, 34 + i * 62, 18, i)); }
    else if (d === 'etoiles') { if (face) { star(x, 34, 58, 20); star(x, 98, 26, 9); star(x, 104, 100, 7); star(x, 22, 104, 6); } else [[32, 30, 14], [20, 84, 8], [40, 120, 12], [24, 168, 9]].forEach(([a, b, r]) => star(x, a, b, r)); }
    else if (d === 'crane') { if (face) { x.globalAlpha = 0.9; [-1, 1].forEach(k => { x.beginPath(); x.arc(64 + k * 30, 58, 19, 0, Math.PI * 2); x.lineWidth = 7; x.stroke(); }); x.beginPath(); x.moveTo(64, 74); x.lineTo(56, 88); x.lineTo(72, 88); x.closePath(); x.fill();
        x.lineWidth = 4; x.beginPath(); x.moveTo(34, 106); x.lineTo(94, 106); for (let i = 0; i < 7; i++) { x.moveTo(37 + i * 9, 98); x.lineTo(37 + i * 9, 114); } x.stroke(); }
      else { skull(x, 32, 40, 18); skull(x, 32, 128, 18); } }
    else if (d === 'flammes') { if (face) { flame(x, 16, 128, 30, 60); flame(x, 112, 128, 30, 60); flame(x, 44, 128, 22, 36); flame(x, 84, 128, 22, 36); } else { flame(x, 18, 192, 34, 120); flame(x, 46, 192, 34, 160); flame(x, 32, 192, 22, 80); } }
    return new THREE.CanvasTexture(cv);
  }
  /* textures partagées (moi et les autres joueurs) : une par motif, couleur et forme */
  const TEXC = {};
  const texFor = (d, col, face) => { const k = d + col + (face ? 'f' : 'a'); return TEXC[k] || (TEXC[k] = paintTex(d, PCOLS[col][1], face)); };
  const paintKey = p => { const d = p && DESIGNS[p.d] && p.own && p.own[p.d] ? p.d : ''; return d ? d + '.' + (PCOLS[p.c] ? p.c : 'rouge') + '.' + (ZONES[p.z] ? p.z : 'tout') : ''; };
  const paintParse = k => { const m = typeof k === 'string' ? k.split('.') : []; return m.length === 3 && DESIGNS[m[0]] && PCOLS[m[1]] && ZONES[m[2]] ? m : null; };
  /* pose les peintures sur une tête et deux bras (les miens ou ceux d'un autre joueur) ; rend la liste des morceaux posés */
  function paintBuild(head, arms, key) {
    const m = paintParse(key), out = []; if (!m) return out; const [d, col, z] = m;
    const mat = tex => new THREE.MeshPhongMaterial({map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, shininess: 10});
    const put = (par, w, h, tex, x, y, z2, ry) => { const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(tex)); me.position.set(x, y, z2); me.rotation.y = ry || 0; me.renderOrder = 2; par.add(me); out.push(me); };
    if (z !== 'bras' && head) put(head, 0.72, 0.72, texFor(d, col, true), 0, 0, 0.363);
    if (z !== 'visage' && arms) arms.forEach((a, i) => { if (!a) return; const k = i ? 1 : -1, at = texFor(d, col, false); put(a, 0.26, 0.78, at, k * 0.133, 0, 0, k * Math.PI / 2); put(a, 0.26, 0.78, at, 0, 0, 0.133); });
    return out;
  }
  const paintDrop = list => list.forEach(me => { if (me.parent) me.parent.remove(me); me.geometry.dispose(); me.material.dispose(); });
  function paintClear() { paintDrop(PT.meshes); PT.meshes = []; }
  function paintApply() {
    const sig = S ? paintKey(C().paint) : '';
    if (sig === PT.sig) return; PT.sig = sig; paintClear(); if (!sig) return;
    PT.meshes = paintBuild(PP.head, PP.arms, sig);
  }
  function paintHtml() {
    if (!S) return ''; const p = C().paint, z = ZONES[p.z] ? p.z : 'tout', col = PCOLS[p.c] ? p.c : 'rouge';
    let h = '<small>Des peintures de guerre pour ton personnage : achète un motif une seule fois, puis choisis sa couleur et où le mettre (visage, bras ou les deux). Les autres joueurs voient aussi tes peintures en multijoueur.</small>';
    h += '<div class="item"><b>🎨 Motifs</b><div class="bgrid">' + Object.entries(DESIGNS).map(([k, D]) => { const own = !!p.own[k], on = p.d === k && own;
      return `<div class="item" style="gap:4px;padding:8px${on ? ';border-width:3px;border-color:#7b6cff' : ''}"><b>${D.name}</b>${own ? `<button class="btn ${on ? 'green' : 'alt'}" data-act="compa2_pton" data-k="${k}">${on ? '✓ Portée' : 'Mettre'}</button>` : `<button class="btn" data-act="compa2_ptbuy" data-k="${k}">Acheter · ${fmt(D.price)} $</button>`}</div>`; }).join('') + '</div>'
      + `<button class="btn alt" style="align-self:flex-start" data-act="compa2_pton" data-k="">Sans peinture</button></div>`;
    h += '<div class="item"><b>🖌️ Couleur</b><div class="row" style="gap:6px;flex-wrap:wrap">' + Object.entries(PCOLS).map(([k, [n, c]]) => `<button class="btn ${col === k ? '' : 'alt'}" style="padding:4px 10px;${col === k ? 'outline:3px solid #1d2340' : ''}" data-act="compa2_ptcol" data-k="${k}"><span style="display:inline-block;width:14px;height:14px;border-radius:4px;border:2px solid #1d2340;background:${c};vertical-align:-2px"></span> ${n}</button>`).join('') + '</div></div>';
    h += '<div class="item"><b>📍 Où ?</b><div class="row" style="gap:6px;flex-wrap:wrap">' + Object.entries(ZONES).map(([k, n]) => `<button class="btn ${z === k ? '' : 'alt'}" style="padding:4px 10px" data-act="compa2_ptzone" data-k="${k}">${n}</button>`).join('') + '</div></div>';
    return h;
  }
  PANELS.compa2_paint = {title: () => '🎨 Peintures de guerre', html: paintHtml};
  ACTS.compa2_ptbuy = b => { const k = b.dataset.k, D = DESIGNS[k], p = C().paint; if (!D || p.own[k]) return;
    if (S.gold < D.price) { toast(`Il te faut ${fmt(D.price)} $`, '#ff9a8b'); sfx('error', 0.2); return; }
    S.gold -= D.price; p.own[k] = 1; p.d = k; sfx('coin', 0.3); toast(`🎨 Peinture ${D.name} achetée et mise !`, '#7ee0a1'); refreshHud(true); save(); paintApply(); renderPanel(); };
  ACTS.compa2_pton = b => { const p = C().paint, k = b.dataset.k; if (k && !p.own[k]) return; p.d = k || ''; save(); paintApply(); renderPanel(); };
  ACTS.compa2_ptcol = b => { if (!PCOLS[b.dataset.k]) return; C().paint.c = b.dataset.k; save(); paintApply(); renderPanel(); };
  ACTS.compa2_ptzone = b => { if (!ZONES[b.dataset.k]) return; C().paint.z = b.dataset.k; save(); paintApply(); renderPanel(); };
  CMDS['/peintures'] = () => openPanel('compa2_paint');
  CMDS['/peinturesok'] = () => { if (!adminOk()) return; const p = C().paint; Object.keys(DESIGNS).forEach(k => { p.own[k] = 1; }); if (!p.d) p.d = 'eclairs'; save(); paintApply(); rer('compa2_paint'); log('🎨 Toutes les peintures sont débloquées.', '#7ee0a1'); };

  /* ---------- multijoueur : les autres voient mes peintures et la forme légendaire de mes compagnons ---------- */
  MP_STATE.push(() => {
    if (!S) return {}; const o = {}, pk = paintKey(C().paint); if (pk) o.c2p = pk;
    let bits = 0; petsCur().forEach((pt, i) => { if (pt.c2evo) bits |= 1 << i; }); if (bits) o.c2e = bits;
    return o;
  });
  HOOK.remote.push((R, p) => {
    if (!R || !p) return;
    const pk = paintParse(p.c2p) ? p.c2p : '', cur = R._c2p;
    if (!cur || cur.h !== R.h || cur.k !== pk) { if (cur) paintDrop(cur.list); const h = R.h; R._c2p = {h, k: pk, list: h && pk ? paintBuild(h.head, [h.armL && h.armL.children[0], h.armR && h.armR.children[0]], pk) : []}; }
    R._c2e = (+p.c2e || 0) & 7;
  });
  function remoteEvoTick() {
    if (!MP.remotes || !MP.remotes.size) return;
    MP.remotes.forEach(R => { const L = R.pets || []; if (!L.length) return; const keys = String(R.ptKey || '').split(',');
      L.forEach((o, i) => { const evo = !!((R._c2e || 0) & (1 << i)); if (!evo && !o._c2) return; const w = wrap(o); if (w) evoVis(w, evo, /\*$/.test(keys[i] || ''), i); }); });
  }

  /* ---------- boucle du module ---------- */
  let paintT = 0;
  HOOK.tick.push(dt => {
    if (!S || !running) return;
    try { statTick(dt); } catch (e) { console.warn('compagnons2 stats', e); }
    try { petTrickTick(dt); petEvoTick(dt); remoteEvoTick(); } catch (e) { console.warn('compagnons2 pets', e); }
    try { obTick(dt); } catch (e) { console.warn('compagnons2 obstacles', e); }
    paintT -= dt; if (paintT <= 0) { paintT = 0.5; try { paintApply(); } catch (e) { console.warn('compagnons2 peintures', e); } }
  });
  HOOK.start.push(() => { PT.sig = null; ST.S = null; DR.sel = null; DR.prac = null; OB.on = false; obHud(); });
  HOOK.travel.push(() => { if (OB.on) obStop(); });

  /* ---------- aide, activités, commandes ---------- */
  const item = (t, d) => `<div class="item"><b>${t}</b><small>${d}</small></div>`;
  HELP_EXTRA.push(
    item('🎓 Dressage', 'Tape /dressage : entraîne ton compagnon (clique au bon moment) pour lui apprendre à s’asseoir, faire le beau, rapporter des pièces et porter un chapeau. Ensuite, demande-lui de faire ses tours quand tu veux.'),
    item('👑 Forme légendaire', 'Tape /evolution : au niveau 25, fais passer ton compagnon en forme légendaire. Il grandit, porte une couronne, frappe 50 % plus fort et lance une attaque de zone toutes les 10 secondes.'),
    item('🏇 Parcours d’obstacles', 'Tape /obstacles : fais le tour sur ta monture en sautant les haies (Espace), en évitant les mares et en prenant les tremplins. Médailles bronze, argent et or avec de l’argent la première fois chaque jour.'),
    item('📊 Mes statistiques', 'Tape /statistiques : monstres battus, kilomètres parcourus, poissons, temps de jeu, chutes, œufs éclos, argent gagné et plus encore.'),
    item('🎨 Peintures de guerre', 'Tape /peintures : achète des motifs (éclairs, tigre, runes, étoiles, crâne, flammes), choisis la couleur et mets-les sur ton visage ou tes bras.')
  );
  AIDE_EXTRA.push(
    '🎓 Dressage (/dressage) : apprends des tours à ton compagnon en t’entraînant, puis fais-les quand tu veux',
    '👑 Forme légendaire (/evolution) : au niveau 25, ton compagnon grandit, frappe plus fort et attaque en zone',
    '🏇 Parcours d’obstacles (/obstacles) : haies, mares et tremplins sur ta monture, médailles et record',
    '📊 Mes statistiques (/statistiques) : tous tes chiffres (monstres, km, poissons, temps de jeu…)',
    '🎨 Peintures de guerre (/peintures) : motifs et couleurs sur ton visage et tes bras'
  );
  ACTIVITIES.push(['🎓 Dressage', '/dressage'], ['👑 Forme légendaire', '/evolution'], ['🏇 Parcours d’obstacles', '/obstacles'], ['📊 Mes statistiques', '/statistiques'], ['🎨 Peintures de guerre', '/peintures']);
  ACT_INFO['/dressage'] = ['collection', '🎓 Dressage', 'Entraîne ton compagnon en cliquant au bon moment pour lui apprendre des tours : s’asseoir, faire le beau, rapporter des pièces, porter un chapeau.'];
  ACT_INFO['/evolution'] = ['combat', '👑 Forme légendaire', 'Au niveau 25, ton compagnon peut passer en forme légendaire : plus grand, plus fort, avec une attaque de zone.'];
  ACT_INFO['/obstacles'] = ['jeux', '🏇 Parcours d’obstacles', 'Fais le tour sur ta monture en sautant les haies et en évitant les mares. Gagne des médailles et bats ton record.'];
  ACT_INFO['/statistiques'] = ['aventure', '📊 Mes statistiques', 'Regarde tous tes chiffres : monstres battus, distance parcourue, poissons, temps de jeu, argent gagné…'];
  ACT_INFO['/peintures'] = ['collection', '🎨 Peintures de guerre', 'Achète des motifs de peinture, choisis leur couleur et mets-les sur ton visage ou tes bras.'];
  CMD_EXTRA.push(
    ['🎓 Dressage', '/dressage', false], ['👑 Forme légendaire', '/evolution', false], ['🏇 Parcours d’obstacles', '/obstacles', false], ['📊 Mes statistiques', '/statistiques', false], ['🎨 Peintures de guerre', '/peintures', false],
    ['🎓 Tous les tours au compagnon', '/dressageok', true], ['👑 Compagnon niveau 25 + forme légendaire', '/evolutionok', true], ['🏁 Finir le parcours en 15 s', '/obstaclesok', true], ['🎨 Débloquer toutes les peintures', '/peinturesok', true]
  );
  TUTO_EXTRA.push({t: '🎓 Ton compagnon et toi', d: 'Apprends des tours à ton compagnon avec /dressage, fais-le évoluer au niveau 25 avec /evolution, essaie le parcours d’obstacles à monture (/obstacles) et regarde tes chiffres avec /statistiques.'});
})();
