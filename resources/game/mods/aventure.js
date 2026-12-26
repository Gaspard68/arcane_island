/* =========================================================
   Module « aventure » : donjons à plusieurs,
   tableau des primes, grottes secrètes, pluie de météorites
   ========================================================= */
(() => {
  'use strict';

  /* ---------- outils ---------- */
  const DAY = () => Math.floor(srvNow() / 86400000);
  const lvl = () => Math.max(1, (S && S.level) || 1);
  const adm = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const box = (k) => { if (!S[k] || typeof S[k] !== 'object' || Array.isArray(S[k])) S[k] = {}; return S[k]; };
  const pick = (arr, r) => arr[Math.floor((r || Math.random)() * arr.length)];
  const mmss = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  SAVE_MAPS.push('donjon', 'grottes', 'primes', 'meteo');

  /* place libre sur une île principale (on évite les objets déjà posés) */
  function freeNear(prefs) {
    for (const [x, z] of prefs) {
      if (colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + 3)) continue;
      if (interactables.some(it => Math.hypot(it.pos.x - x, it.pos.z - z) < 3.5)) continue;
      if (Math.hypot(x, z) > edgeAt(x, z) - 4) continue;
      return {x, z};
    }
    return {x: prefs[0][0], z: prefs[0][1]};
  }
  function dropLabel(L) { if (!L) return; L.el.remove(); const i = labels.indexOf(L); if (i >= 0) labels.splice(i, 1); }
  function dropIt(it) { const i = interactables.indexOf(it); if (i >= 0) interactables.splice(i, 1); }

  /* un monstre au niveau voulu (comme la Tour des épreuves) */
  function mob(kind, lv, boss, x, z, chase) {
    const e = spawnMonster(kind); if (!e) return null;
    e.pos.set(x, 0, z); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    e.spawned = true; e.aventure = true; e.chase = !!chase;
    if (boss) { e.def = Object.assign({}, e.def, {name: '👑 ' + e.def.name + ' géant', size: e.def.size * 1.9}); e.g.scale.setScalar(e.def.size); }
    const L = lv - 1; e.level = lv;
    e.maxHp = Math.round(e.def.hp * (1 + L * 0.35) * (boss ? 8 : 1)); e.hp = e.maxHp;
    e.dmg = Math.round(e.def.dmg * (1 + L * 0.25) * (boss ? 1.5 : 1)); e.aggro = true;
    updateEnemyLabel(e); puff(e.pos.x, e.pos.z, boss ? 0xffc933 : 0x8a5cff); return e;
  }
  function clearMobs(list) { list.forEach(e => { if (!e.dead) enemySilentDeath(e, 1e9); e.g.visible = false; if (e.label) e.label.el.style.display = 'none'; }); list.length = 0; }
  /* les monstres des événements marchent vers le joueur, même de loin */
  HOOK.enemyTick.push(e => { if (e.chase && !e.aggro && e.wander && player) { e.wander.set(player.pos.x, 0, player.pos.z); e.wanderT = 2; } });

  /* bandeau en haut de l'écran (donjon) */
  function hud(html, col) {
    let el = document.getElementById('aventureHud');
    if (!html) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'aventureHud'; el.style.cssText = 'position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;pointer-events:none;background:#1d2340e6;color:#fff;border:3px solid #b48cff;border-radius:14px;padding:5px 14px;font:800 14px system-ui,sans-serif;white-space:nowrap'; document.body.appendChild(el); }
    el.style.borderColor = col || '#b48cff'; el.innerHTML = html;
  }

  /* =========================================================
     1. DONJON DES OMBRES
     ========================================================= */
  const DJ_ID = 'donjon_ombres', DJ_TIME = 360, DJ_CD = 30 * 60 * 1000;
  WORLDS[DJ_ID] = {name: 'Donjon des Ombres', uni: 'origine', builder: 'aventure_donjon', theme: DJ_ID, R: 34, req: 1, souterrain: true, sub: '5 salles de monstres, puis un boss géant'};
  THEMES[DJ_ID] = {ground: 0x2b2733, sand: 0x1c1922, sea: 0x07060c, sky: 0x120f1a, dim: true, fog: [35, 120]};
  const DJ = {on: false, room: 0, t: 0, pause: 0, mobs: [], torches: [], chest: null, arch: {}};
  const djSave = () => { const D = box('donjon'); D.last = D.last || 0; D.clears = D.clears || 0; return D; };
  const djCdLeft = () => Math.max(0, djSave().last + DJ_CD - srvNow());
  const roomAng = i => -Math.PI / 2 + i * Math.PI * 2 / 5;
  function djMates() {
    if (!MP.on || !Array.isArray(MP.players)) return 0;
    return MP.players.filter(p => p && p.world === DJ_ID && p.id !== MP.me).length;
  }
  const djBonus = () => Math.min(0.75, 0.25 * djMates());

  WORLD_BUILDERS.aventure_donjon = rand => {
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; };
    DJ.torches = []; DJ.chest = null;
    const fl = add(CYL(R - 0.5, R - 0.5, 0.25, 0x34303c, 48), 0, 0.02, 0); fl.castShadow = false;
    for (let i = 0; i < 90; i++) { const a = rand() * 6.28, d = rand() * (R - 2), t = add(B(1.5, 0.05, 1.5, [0x2a2731, 0x3b3644, 0x24212b][i % 3]), Math.cos(a) * d, 0.16, Math.sin(a) * d); t.rotation.y = rand() * 3; t.castShadow = false; }
    /* cercle de runes au centre */
    const rune = add(new THREE.Mesh(new THREE.RingGeometry(3.6, 4.2, 40), new THREE.MeshBasicMaterial({color: 0x8a5cff, transparent: true, opacity: 0.6, side: THREE.DoubleSide})), 0, 0.2, 0); rune.rotation.x = -Math.PI / 2;
    animated.push(t => { rune.rotation.z = t * 0.25; rune.material.opacity = 0.4 + Math.sin(t * 2) * 0.2; });
    /* mur tout autour, qui suit le bord de l'île */
    for (let i = 0; i < 64; i++) {
      const a = i / 64 * Math.PI * 2, rr = edgeR(a) - 1, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const w = add(B(2 * Math.PI * rr / 64 + 0.5, 5, 1.2, i % 2 ? 0x2f2b36 : 0x3a3542), x, 2.5, z); w.rotation.y = -a + Math.PI / 2;
      colliders.push({x, z, r: 1.3});
    }
    /* 5 murs qui séparent les 5 salles */
    for (let k = 0; k < 5; k++) {
      const a = roomAng(k) + Math.PI / 5, r0 = 11, r1 = edgeR(a) - 1.5, L = r1 - r0, m = (r0 + r1) / 2;
      const w = add(B(L, 4.5, 1, 0x2c2833), Math.cos(a) * m, 2.25, Math.sin(a) * m); w.rotation.y = -a; markStruct(Math.cos(a) * m, Math.sin(a) * m, L, 1, -a);
      for (let d = r0; d <= r1; d += 1.3) colliders.push({x: Math.cos(a) * d, z: Math.sin(a) * d, r: 0.8});
      /* pilier + torche au bout du mur */
      const px = Math.cos(a) * r0, pz = Math.sin(a) * r0;
      add(CYL(0.8, 1, 5.5, 0x45404f, 8), px, 2.75, pz); colliders.push({x: px, z: pz, r: 1.1});
      const f = glowSprite(0xff8a3d, 2.6); f.position.set(px, 6, pz); worldGroup.add(f); animated.push(t => { f.scale.setScalar(2.3 + Math.sin(t * 9 + k) * 0.4); });
    }
    /* au milieu de chaque salle : un brasero qui devient vert quand la salle est finie */
    for (let k = 0; k < 5; k++) {
      const a = roomAng(k), d = R * 0.62, x = Math.cos(a) * d, z = Math.sin(a) * d;
      add(CYL(0.9, 0.6, 1.4, 0x45404f, 8), x, 0.7, z); colliders.push({x, z, r: 1});
      const g = glowSprite(0x8a5cff, 3.2); g.position.set(x, 2, z); worldGroup.add(g); DJ.torches.push(g);
      animated.push(t => { g.scale.setScalar(3 + Math.sin(t * 6 + k) * 0.4); });
      addLabel(add(new THREE.Group(), x, 0, z), 3.4, 'Salle ' + (k + 1), 'portal');
      for (let j = 0; j < 3; j++) { const b = rand() * 6.28, q = 3 + rand() * 4, bx = x + Math.cos(b) * q, bz = z + Math.sin(b) * q; const p = add(CYL(0.5, 0.6, 3 + rand() * 2, 0x3a3542, 6), bx, 1.6, bz); p.rotation.z = (rand() - 0.5) * 0.2; colliders.push({x: bx, z: bz, r: 0.7}); }
    }
    const pl = new THREE.PointLight(0xb48cff, 0.9, 80); pl.position.set(0, 10, 0); worldGroup.add(pl);
    /* autel de départ */
    add(B(2.4, 1, 1.4, 0x45404f), 0, 0.5, -4); const ag = glowSprite(0xb48cff, 2); ag.position.set(0, 1.5, -4); worldGroup.add(ag); colliders.push({x: 0, z: -4, r: 1.2});
    interactables.push({pos: new THREE.Vector3(0, 0, -2.6), r: 2.4, get label() { return DJ.on ? 'Donjon en cours : salle ' + Math.min(DJ.room, 5) + ' / 5' : 'Autel du donjon : commencer'; }, action: () => openPanel('aventure_donjon')});
    /* porte de sortie */
    const dz = 8; add(B(0.7, 4.2, 0.7, 0x1c1922), -2, 2.1, dz); add(B(0.7, 4.2, 0.7, 0x1c1922), 2, 2.1, dz); add(B(4.9, 0.7, 0.8, 0x1c1922), 0, 4.4, dz);
    const pf = add(B(3.3, 3.8, 0.1, 0x8a5cff, {basic: true, opacity: 0.45}), 0, 1.95, dz);
    colliders.push({x: -2, z: dz, r: 0.6}, {x: 2, z: dz, r: 0.6});
    addLabel(add(new THREE.Group(), 0, 0, dz), 5.2, 'Sortie', 'portal');
    interactables.push({pos: new THREE.Vector3(0, 0, dz + 1), r: 2.4, carte: 'Sortie', label: 'Sortir du donjon', action: djExit});
    void pf;
  };

  function djSpawnRoom(k) {
    const lv = lvl(), kinds = towerKinds(lv), a = roomAng(k - 1), d = R * 0.62, cx = Math.cos(a) * d, cz = Math.sin(a) * d, n = 3 + k;
    for (let i = 0; i < n; i++) { const b = Math.random() * 6.28, q = 2 + Math.random() * 5; const e = mob(pick(kinds), lv, false, cx + Math.cos(b) * q, cz + Math.sin(b) * q, true); if (e) DJ.mobs.push(e); }
    toast('🏰 Salle ' + k + ' / 5 : ' + DJ.mobs.length + ' monstres (niv ' + lv + ') arrivent !', '#c9bfff'); sfx('portal', 0.2);
  }
  function djSpawnBoss() {
    const lv = lvl() + 5, e = mob(pick(towerKinds(lvl())), lv, true, 0, -10, true); if (e) DJ.mobs.push(e);
    camShake = Math.max(camShake, 0.5); sfx('level', 0.25); toast('👑 Le boss du donjon se réveille !', '#ffc933');
  }
  function djStart() {
    closePanel();
    if (worldId !== DJ_ID) { djEnter(); return; }
    if (DJ.on) return;
    if (DJ.chest) { dropIt(DJ.chest.it); dropLabel(DJ.chest.L); if (DJ.chest.g.parent) DJ.chest.g.parent.remove(DJ.chest.g); DJ.chest = null; }
    DJ.torches.forEach(g => g.material.color.set(0x8a5cff));
    Object.assign(DJ, {on: true, room: 1, t: DJ_TIME, pause: 0}); DJ.mobs = [];
    djSpawnRoom(1); djHud();
  }
  function djEnd(why) {
    if (!DJ.on) return; DJ.on = false; clearMobs(DJ.mobs); hud(null);
    if (why === 'temps') toast('⏱️ Temps écoulé ! Le donjon se referme. Réessaie à l’autel.', '#ff9a8b');
    else if (why === 'sortie') toast('Tu sors du donjon.', '#c9bfff');
  }
  function djCleared() {
    const k = DJ.room;
    if (k <= 5 && DJ.torches[k - 1]) DJ.torches[k - 1].material.color.set(0x7ee0a1);
    if (k < 5) { toast('✅ Salle ' + k + ' finie ! Salle suivante dans 3 s…', '#7ee0a1'); DJ.pause = 3; }
    else if (k === 5) { toast('✅ Les 5 salles sont finies… quelque chose de gros arrive !', '#ffc933'); DJ.pause = 3; }
    else { DJ.on = false; hud(null); djChest(); }
  }
  function djChest() {
    const g = new THREE.Group(); g.position.set(0, hAt(0, -10), -10); worldGroup.add(g);
    const b = B(1.8, 1, 1.1, 0x6b3a1a); b.position.y = 0.5; g.add(b); const lid = B(1.9, 0.4, 1.2, 0xffc933); lid.position.y = 1.15; g.add(lid);
    const gl = glowSprite(0xffc933, 3); gl.position.y = 1.4; g.add(gl);
    const L = addLabel(g, 2.4, '🎁 Coffre du donjon', 'portal');
    const it = {pos: new THREE.Vector3(0, 0, -8.6), r: 2.6, label: 'Ouvrir le coffre du donjon', action: () => {
      dropIt(it); dropLabel(L); if (g.parent) g.parent.remove(g); DJ.chest = null;
      const D = djSave(); D.clears++;
      if (djCdLeft() > 0) { toast('Le coffre est vide… Il se remplit toutes les 30 min (encore ' + Math.ceil(djCdLeft() / 60000) + ' min).', '#ff9a8b'); persist(); achCheck(); return; }
      const bonus = djBonus(), gold = Math.round((3000 + lvl() * 150) * (1 + bonus));
      S.gold += gold; S.inv.potion = (S.inv.potion || 0) + 3; S.inv.mpotion = (S.inv.mpotion || 0) + 2; D.last = srvNow();
      gainXp(Math.round(40 * Math.pow(lvl(), 1.15)));
      toast('🏆 Donjon terminé ! +' + fmt(gold) + ' $' + (bonus ? ' (bonus de groupe +' + Math.round(bonus * 100) + ' %)' : '') + ' · 3 potions · 2 potions de mana', '#ffc933');
      sfx('chest', 0.3); sparks(new THREE.Vector3(0, 1, -10), 0xffc933, 20, 1);
      if (Math.random() < 0.3) { const us = Object.keys(PET_UNI); eggGive(pick(us), Math.random() < 0.1); }
      renderHotbar(); refreshHud(true); persist(); achCheck();
    }};
    interactables.push(it); DJ.chest = {g, L, it};
  }
  function djEnter() {
    closePanel();
    const D = djSave(); if (worldId !== DJ_ID && W && !W.interior) D.from = worldId; persist();
    travel(DJ_ID, 'center', '🏰 Donjon des Ombres', null, 'portal');
  }
  function djExit() {
    djEnd('sortie'); const back = djSave().from;
    const to = back && WORLDS[back] ? back : 'hub_origine';
    travel(to, 'center', 'Retour à ' + WORLDS[to].name, () => { const p = DJ.arch[to]; if (p) player.pos.set(p.x, 0, p.z); }, 'portal');
  }
  function djTick(dt) {
    if (!DJ.on) return;
    if (worldId !== DJ_ID) { djEnd(null); return; }
    if (player.dying) return;
    if (DJ.pause > 0) { DJ.pause -= dt; if (DJ.pause <= 0) { DJ.room++; if (DJ.room <= 5) djSpawnRoom(DJ.room); else djSpawnBoss(); } djHud(); return; }
    DJ.t -= dt; if (DJ.t <= 0) { djEnd('temps'); return; }
    DJ.mobs = DJ.mobs.filter(e => !e.dead && enemies.includes(e));
    if (!DJ.mobs.length) djCleared();
    djHud();
  }
  function djHud() {
    if (!DJ.on) return;
    const b = djBonus(), t = DJ.t;
    const what = DJ.pause > 0 ? 'Salle suivante dans ' + Math.ceil(DJ.pause) + ' s' : DJ.room > 5 ? '👑 Boss' : 'Salle ' + DJ.room + ' / 5';
    hud('🏰 ' + what + ' · <span style="color:' + (t <= 30 ? '#ff8a8a' : '#ffe27a') + '">⏱️ ' + mmss(t) + '</span> · ' + DJ.mobs.length + ' 👾' + (b ? ' · 👥 +' + Math.round(b * 100) + ' %' : ''), '#b48cff');
  }
  /* entrée du donjon sur l’Île de départ : une arche sombre */
  function djArch() {
    const p = (W.depart && depSpot('donjon')) || freeNear([[-21, -4], [-20, 7], [-23, -13], [-17, 15], [-25, 2], [-15, -20]]), x = p.x, z = p.z;
    const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.lookAt(0, g.position.y, 0); worldGroup.add(g);
    const st = 0x2c2833;
    const l = B(1, 5, 1, st); l.position.set(-2.2, 2.5, 0); g.add(l); const r = B(1, 5, 1, st); r.position.set(2.2, 2.5, 0); g.add(r);
    const top = B(5.6, 1, 1.2, 0x1f1c26); top.position.set(0, 5.3, 0); g.add(top);
    const sk = B(1.2, 0.8, 0.4, 0xd9d2c0); sk.position.set(0, 5.4, 0.6); g.add(sk);
    const hole = B(3.4, 4.6, 0.2, 0x05030a, {basic: true}); hole.position.set(0, 2.3, 0); g.add(hole);
    const gl = glowSprite(0x8a5cff, 4); gl.position.set(0, 2.3, 0.4); g.add(gl); animated.push(t => { gl.scale.setScalar(3.6 + Math.sin(t * 2.5) * 0.6); });
    [-2.2, 2.2].forEach(dx => { const f = glowSprite(0xff8a3d, 1.6); f.position.set(dx, 5.4, 0.7); g.add(f); });
    colliders.push({x, z, r: 2.4}); markStruct(x, z, 5, 1.5, g.rotation.y);
    addLabel(g, 6.6, '🏰 Donjon des Ombres', 'portal');
    const n = Math.hypot(x, z) || 1, fx = x - x / n * 2.6, fz = z - z / n * 2.6; DJ.arch[worldId] = {x: fx - x / n * 1.2, z: fz - z / n * 1.2};
    interactables.push({pos: new THREE.Vector3(fx, 0, fz), r: 2.6, label: 'Entrer dans le Donjon des Ombres', action: () => openPanel('aventure_donjon')});
  }
  PANELS.aventure_donjon = {title: () => '🏰 Donjon des Ombres', html: () => {
    const D = djSave(), cd = djCdLeft(), m = djMates();
    let h = '<small>5 salles remplies de monstres de <b>ton niveau</b>, puis un <b>boss géant</b>. Tu as <b>6 minutes</b>. Au bout : un coffre avec <b>' + fmt(3000 + lvl() * 150) + ' $</b>, des potions et parfois un <b>œuf</b> (30 %).</small>';
    h += '<div class="item"><b>👥 Viens à plusieurs !</b><small>Chaque ami en ligne dans le donjon en même temps que toi donne <b>+25 %</b> au coffre (jusqu’à +75 %). Chacun combat ses propres monstres. En ce moment : ' + m + ' ami' + (m > 1 ? 's' : '') + ' dans le donjon.</small></div>';
    h += '<div class="item"><b>🎁 Coffre</b><small>' + (cd > 0 ? 'Le coffre se remplit dans ' + Math.ceil(cd / 60000) + ' min (une fois toutes les 30 min). Tu peux quand même t’entraîner.' : 'Le coffre est plein : à toi de jouer !') + ' · Donjons finis : ' + D.clears + '</small></div>';
    h += '<div class="row" style="gap:6px;flex-wrap:wrap">';
    if (worldId !== DJ_ID) h += '<button class="btn green" data-act="aventure_djgo">Entrer dans le donjon</button>';
    else if (!DJ.on) h += '<button class="btn green" data-act="aventure_djgo">Commencer (salle 1)</button><button class="btn alt" data-act="aventure_djout">Sortir</button>';
    else h += '<button class="btn red" data-act="aventure_djout">Abandonner et sortir</button>';
    return h + '</div>';
  }};
  ACTS.aventure_djgo = () => djStart();
  ACTS.aventure_djout = () => { closePanel(); djExit(); };
  CMDS['/donjon'] = () => openPanel('aventure_donjon');
  CMDS['/donjonok'] = () => {
    if (!adm()) return; djSave().last = 0; persist();
    if (DJ.on) { DJ.mobs.forEach(e => { if (!e.dead) killEnemy(e); }); log('Donjon : salle actuelle vidée, coffre rechargé.', '#7ee0a1'); }
    else log('Donjon : coffre rechargé.', '#7ee0a1');
  };

  /* =========================================================
     8. TABLEAU DES PRIMES
     ========================================================= */
  function primesGet() {
    const P = box('primes'), d = DAY();
    if (P.day !== d || !Array.isArray(P.list)) {
      const r = rng(d * 1000 + lvl() + 17), pool = [];
      Object.values(WORLDS).filter(w => w.enemies && w.enemies.length && (w.req || 0) <= lvl() && !w.boss && !w.arena && !w.tower && !w.interior)
        .forEach(w => w.enemies.forEach(k => { if (ENEMIES[k] && !ENEMIES[k].boss && !pool.includes(k)) pool.push(k); }));
      if (!pool.length) pool.push('loup');
      const list = [];
      for (let i = 0; i < 3; i++) { let k = pick(pool, r); for (let j = 0; j < 6 && list.some(b => b.k === k); j++) k = pick(pool, r); list.push({k, n: 1 + Math.floor(r() * 10), got: 0, paid: false}); }
      P.day = d; P.list = list; persist();
    }
    return P;
  }
  const primeGold = () => Math.round((1500 + lvl() * 60) / 4); /* 2.169 : divisé par 4 */
  const kindName = k => (ENEMIES[k] && ENEMIES[k].name) || k;
  HOOK.kill.push(e => {
    if (!S || !e) return; const P = primesGet(), k = (e.def && e.def.baseKind) || e.kind;
    let ch = false;
    P.list.forEach(b => { if (b.k === k && b.got < b.n) { b.got++; ch = true; if (b.got >= b.n) toast('📜 Prime remplie : ' + kindName(k) + ' ! Va chercher ta récompense (/primes)', '#ffc933'); } });
    if (ch) { persist(); if (panelOpen === 'aventure_primes') renderPanel(); }
  });
  PANELS.aventure_primes = {title: () => '📜 Tableau des primes', html: () => {
    const P = primesGet();
    let h = '<small>3 primes nouvelles <b>chaque jour</b>. Bats les monstres recherchés (dans les mondes que tu as débloqués) puis récupère <b>' + fmt(primeGold()) + ' $</b> par prime.</small>';
    P.list.forEach((b, i) => {
      const ok = b.got >= b.n;
      h += '<div class="item"><b>' + (b.paid ? '✅' : '🎯') + ' Recherché : ' + esc(kindName(b.k)) + '</b><small>' + Math.min(b.got, b.n) + ' / ' + b.n + ' battu' + (b.n > 1 ? 's' : '') + ' · récompense ' + fmt(primeGold()) + ' $</small>'
        + (b.paid ? '<small>Déjà récupérée. Reviens demain !</small>' : ok ? '<button class="btn green" data-act="aventure_prime" data-i="' + i + '">Récupérer la récompense</button>' : '') + '</div>';
    });
    return h;
  }};
  ACTS.aventure_prime = b => {
    const P = primesGet(), x = P.list[+b.dataset.i]; if (!x || x.paid || x.got < x.n) return;
    x.paid = true; const g = primeGold(); S.gold += g; sfx('coin'); toast('📜 Prime payée : +' + fmt(g) + ' $', '#ffc933');
    refreshHud(true); persist(); renderPanel();
  };
  CMDS['/primes'] = () => openPanel('aventure_primes');
  CMDS['/primeok'] = () => { if (!adm()) return; primesGet().list.forEach(b => { b.got = b.n; }); persist(); log('Primes : toutes remplies, va les récupérer (/primes).', '#7ee0a1'); if (panelOpen === 'aventure_primes') renderPanel(); };
  function primeBoard() {
    const p = (W.depart && depSpot('primes')) || freeNear([[21, -4], [20, 7], [23, -13], [17, 15], [25, 2], [15, -20]]), x = p.x, z = p.z;
    const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.lookAt(0, g.position.y, 0); worldGroup.add(g);
    [-1.3, 1.3].forEach(dx => { const po = B(0.25, 2.8, 0.25, 0x5a3a22); po.position.set(dx, 1.4, 0); g.add(po); });
    const bd = B(3, 1.8, 0.15, 0x9a6a3a); bd.position.set(0, 1.9, 0); g.add(bd);
    const roof = B(3.4, 0.2, 0.6, 0x5a3a22); roof.position.set(0, 2.9, 0); g.add(roof);
    [[-0.8, 2.1], [0.1, 1.8], [0.9, 2.15]].forEach(([px, py], i) => { const pa = B(0.65, 0.8, 0.02, [0xf4ead0, 0xffe9b0, 0xf0dcc0][i]); pa.position.set(px, py, 0.09); pa.rotation.z = (i - 1) * 0.08; g.add(pa); });
    colliders.push({x, z, r: 1.5}); markStruct(x, z, 3, 0.6, g.rotation.y);
    addLabel(g, 3.6, '📜 Primes', 'portal');
    const n = Math.hypot(x, z) || 1;
    interactables.push({pos: new THREE.Vector3(x - x / n * 1.8, 0, z - z / n * 1.8), r: 2.4, get label() { const P = primesGet(), r = P.list.filter(b => b.got >= b.n && !b.paid).length; return 'Tableau des primes' + (r ? ' (' + r + ' à récupérer !)' : ''); }, action: () => openPanel('aventure_primes')});
  }

  /* =========================================================
     9. GROTTES SECRÈTES
     ========================================================= */
  const GR_ID = 'grotte_secrete';
  WORLDS[GR_ID] = {name: 'Grotte secrète', uni: 'origine', builder: 'aventure_grotte', theme: GR_ID, R: 26, req: 1, souterrain: true, sub: 'Des monstres plus forts… et un trésor caché'};
  THEMES[GR_ID] = {ground: 0x2a2a35, sand: 0x1a1a22, sea: 0x05050a, sky: 0x0a0912, dim: true, fog: [25, 90]};
  const GR = {pos: {}, mobs: [], from: null};
  const grOk = () => W && W.enemies && W.enemies.length && !W.boss && !W.arena && !W.tower && !W.interior && worldId !== GR_ID && worldId !== DJ_ID;
  const grFrom = () => { const o = GR.from || box('grottes').from; return o && WORLDS[o] ? o : null; };
  function grEntrance() {
    const r = rng(strHash(worldId) % 2147483000 + 5), p = freeSpot(r, R * 0.45, R - 6, [{x: 0, z: 0, r: 10}]), x = p.x, z = p.z;
    const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.lookAt(0, g.position.y, 0); worldGroup.add(g);
    for (let i = 0; i < 9; i++) { const a = Math.PI * i / 8, s = 1.1 + (i % 3) * 0.3, rk = mesh(new THREE.DodecahedronGeometry(s, 0), [0x6b6460, 0x7d7570, 0x5a544f][i % 3]); rk.position.set(Math.cos(a) * 2.4, Math.sin(a) * 2.6, -0.3); rk.rotation.set(i, i * 2, 0); g.add(rk); }
    const hole = new THREE.Mesh(new THREE.CircleGeometry(1.9, 16), new THREE.MeshBasicMaterial({color: 0x030206})); hole.position.set(0, 1.2, 0.2); hole.scale.y = 1.15; g.add(hole); nd(g, 'grottesecrete');
    const gl = glowSprite(0x5ff0ff, 2.2); gl.position.set(0, 1, 0.5); g.add(gl); animated.push(t => { gl.material.opacity = 0.5 + Math.sin(t * 2) * 0.3; });
    colliders.push({x, z, r: 2.2});
    addLabel(g, 4.4, '🕳️ Grotte secrète', 'portal');
    const n = Math.hypot(x, z) || 1, fx = x - x / n * 2.5, fz = z - z / n * 2.5;
    GR.pos[worldId] = {x: fx - x / n * 1.2, z: fz - z / n * 1.2};
    const origin = worldId;
    interactables.push({pos: new THREE.Vector3(fx, 0, fz), r: 2.4, get label() { return 'Entrer dans la grotte secrète' + (box('grottes')[origin] === DAY() ? ' (trésor déjà pris aujourd’hui)' : ''); }, action: () => grEnter(origin)});
  }
  function grEnter(origin) {
    GR.from = origin; box('grottes').from = origin; persist();
    travel(GR_ID, 'center', '🕳️ Grotte secrète de ' + WORLDS[origin].name, null, 'portal');
  }
  function grExit() {
    clearMobs(GR.mobs); const o = grFrom() || 'hub_origine';
    travel(o, 'center', 'Retour à ' + WORLDS[o].name, () => { const p = GR.pos[o]; if (p) player.pos.set(p.x, 0, p.z); }, 'portal');
  }
  WORLD_BUILDERS.aventure_grotte = rand => {
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; };
    /* parois de rochers tout autour */
    for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2, rr = edgeR(a) - 1, s = 2 + rand() * 1.6, rk = add(mesh(new THREE.DodecahedronGeometry(s, 0), [0x2e2c36, 0x3a3744, 0x25232c][i % 3]), Math.cos(a) * rr, s * 0.7, Math.sin(a) * rr); rk.rotation.set(rand() * 3, rand() * 3, 0); colliders.push({x: rk.position.x, z: rk.position.z, r: s * 0.8}); }
    /* stalagmites */
    for (let i = 0; i < 22; i++) { const p = freeSpot(rand, 6, R - 4, [{x: 0, z: 0, r: 5}, {x: 0, z: -10, r: 3}, {x: 0, z: 9, r: 3}]), h = 1.5 + rand() * 3, c = add(mesh(new THREE.ConeGeometry(0.4 + rand() * 0.6, h, 6), [0x4a4652, 0x3a3744][i % 2]), p.x, h / 2, p.z); c.rotation.y = rand() * 3; colliders.push({x: p.x, z: p.z, r: 0.7}); }
    /* cristaux qui brillent */
    const cols = [0x5ff0ff, 0xb48cff, 0x7ee0a1, 0xff7ae0];
    for (let i = 0; i < 16; i++) {
      const p = freeSpot(rand, 5, R - 3, [{x: 0, z: 0, r: 4}]), col = cols[i % 4], s = 0.4 + rand() * 0.6;
      const cr = add(mesh(new THREE.OctahedronGeometry(s, 0), col, {basic: true}), p.x, s * 1.2, p.z); cr.scale.y = 2; cr.rotation.z = (rand() - 0.5) * 0.6;
      const gl = glowSprite(col, 2.4); gl.position.set(p.x, s * 1.5, p.z); worldGroup.add(gl);
      animated.push(t => { gl.scale.setScalar(2 + Math.sin(t * 2 + i) * 0.5); });
    }
    const pl = new THREE.PointLight(0x5ff0ff, 0.7, 60); pl.position.set(0, 9, 0); worldGroup.add(pl);
    /* coffre au trésor */
    add(B(1.8, 1, 1.1, 0x6b3a1a), 0, 0.5, -10); add(B(1.9, 0.4, 1.2, 0xc9a23a), 0, 1.15, -10); colliders.push({x: 0, z: -10, r: 1.2});
    const cg = glowSprite(0xffc933, 2.6); cg.position.set(0, 1.4, -10); worldGroup.add(cg);
    addLabel(add(new THREE.Group(), 0, 0, -10), 2.4, '💰 Trésor', 'portal');
    interactables.push({pos: new THREE.Vector3(0, 0, -8.5), r: 2.4, carte: 'Trésor', get label() { const o = grFrom(); return o && box('grottes')[o] === DAY() ? 'Coffre vide (reviens demain)' : 'Ouvrir le trésor de la grotte'; }, action: grChest});
    /* sortie (tunnel lumineux) */
    const ex = add(new THREE.Mesh(new THREE.CircleGeometry(1.8, 16), new THREE.MeshBasicMaterial({color: 0xfff2c9, transparent: true, opacity: 0.7})), 0, 1.6, 10);
    for (let i = 0; i < 7; i++) { const a = Math.PI * i / 6, rk = add(mesh(new THREE.DodecahedronGeometry(1.1, 0), 0x3a3744), Math.cos(a) * 2.3, Math.sin(a) * 2.5, 10.2); rk.rotation.set(i, i, 0); }
    colliders.push({x: -2.3, z: 10, r: 1}, {x: 2.3, z: 10, r: 1});
    addLabel(add(new THREE.Group(), 0, 0, 10), 4.6, 'Sortie', 'portal');
    interactables.push({pos: new THREE.Vector3(0, 0, 8.6), r: 2.4, carte: 'Sortie', label: 'Sortir de la grotte', action: grExit});
    void ex;
  };
  function grSpawn() {
    GR.mobs = []; const o = grFrom(); if (!o) return;
    const w = WORLDS[o], kinds = (w.enemies || []).filter(k => ENEMIES[k] && !ENEMIES[k].boss); if (!kinds.length) return;
    const L = w.lvl || [lvl(), lvl()], n = 6 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n; i++) {
      const lv = Math.max(1, Math.round((L[0] + Math.random() * (L[1] - L[0])) * 1.2)), p = freeSpot(Math.random, 6, R - 4, [{x: 0, z: 2, r: 6}]);
      const e = mob(pick(kinds), lv, false, p.x, p.z, false); if (e) { e.aggro = false; GR.mobs.push(e); }
    }
    toast('🕳️ Grotte secrète : ' + GR.mobs.length + ' monstres plus forts que dehors gardent le trésor !', '#c9bfff');
  }
  function grChest() {
    const o = grFrom(); if (!o) { toast('Ce coffre est fermé.', '#ff9a8b'); return; }
    const G = box('grottes'), d = DAY();
    if (G[o] === d) { toast('Tu as déjà pris le trésor de cette grotte aujourd’hui. Reviens demain !', '#ff9a8b'); return; }
    GR.mobs = GR.mobs.filter(e => !e.dead && enemies.includes(e));
    if (GR.mobs.length) { toast('Bats d’abord les monstres de la grotte (encore ' + GR.mobs.length + ') !', '#ff9a8b'); return; }
    G[o] = d; const gold = 2000 + lvl() * 100; S.gold += gold;
    const ore = WORLDS[o].ore && ORES[WORLDS[o].ore] ? WORLDS[o].ore : null; if (ore) S.ores[ore] = (S.ores[ore] || 0) + 10;
    toast('💰 Trésor de la grotte : +' + fmt(gold) + ' $' + (ore ? ' · 10 ' + ORES[ore].name : ''), '#ffc933'); sfx('chest', 0.3);
    sparks(new THREE.Vector3(0, 1, -10), 0xffc933, 18, 1);
    if (Math.random() < 0.2) eggGive(WORLDS[o].uni, Math.random() < 0.1);
    refreshHud(true); persist();
  }
  CMDS['/grotte'] = () => {
    if (!adm()) return;
    if (worldId === GR_ID) { const o = grFrom(); if (o) delete box('grottes')[o]; clearMobs(GR.mobs); persist(); log('Grotte : monstres enlevés, trésor rechargé.', '#7ee0a1'); return; }
    if (!grOk()) { log('Va dans un monde avec des monstres.', '#ff9a8b'); return; }
    delete box('grottes')[worldId]; grEnter(worldId);
  };

  /* =========================================================
     14. PLUIE DE MÉTÉORITES
     ========================================================= */
  const MT_SLOT = 15 * 60 * 1000;
  const MT = {rock: null, fall: null, fired: {}};
  const mtOk = () => W && W.enemies && W.enemies.length && !W.boss && !W.arena && !W.tower && !W.interior;
  function mtInfo(id, slot) {
    const r = rng(strHash('meteo:' + id + ':' + slot) % 2147483000 + 3), at = slot * MT_SLOT + (0.1 + r() * 0.6) * MT_SLOT;
    let x = 0, z = R * 0.5;
    for (let i = 0; i < 30; i++) { const a = r() * 6.283, d = 8 + Math.sqrt(r()) * Math.max(4, R - 12), tx = Math.cos(a) * d, tz = Math.sin(a) * d; if (Math.hypot(tx, tz) < edgeAt(tx, tz) - 4 && !colliders.some(c => Math.hypot(c.x - tx, c.z - tz) < c.r + 1.5)) { x = tx; z = tz; break; } }
    return {at, x, z};
  }
  function mtRock(x, z, slot) {
    const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); worldGroup.add(g);
    const mat = new THREE.MeshLambertMaterial({color: 0x4a3a40, emissive: 0xff5a1a, emissiveIntensity: 0.5});
    const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), mat); rk.position.y = 0.7; rk.castShadow = true; g.add(rk);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.2, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x2a2028, transparent: true, opacity: 0.8})); ring.position.y = 0.05; g.add(ring);
    const gl = glowSprite(0xff9a4a, 3.5); gl.position.y = 1; g.add(gl);
    animated.push(t => { gl.scale.setScalar(3 + Math.sin(t * 3) * 0.6); mat.emissiveIntensity = 0.4 + Math.sin(t * 3) * 0.2; });
    colliders.push({x, z, r: 1.2}); const col = colliders[colliders.length - 1];
    const L = addLabel(g, 2.6, '☄️ Météorite', 'portal');
    const st = {g, L, slot, hits: 0, world: worldId, col};
    st.it = {pos: new THREE.Vector3(x, 0, z), r: 2.8, get label() { return 'Miner la météorite (' + (3 - st.hits) + ' coup' + (3 - st.hits > 1 ? 's' : '') + ')'; }, action: () => mtHit(st, rk)};
    interactables.push(st.it); MT.rock = st;
  }
  function mtRemove() {
    const st = MT.rock; if (!st) return; MT.rock = null;
    dropIt(st.it); dropLabel(st.L); if (st.g.parent) st.g.parent.remove(st.g);
    const i = colliders.indexOf(st.col); if (i >= 0) colliders.splice(i, 1);
  }
  function mtHit(st, rk) {
    st.hits++; sfx('hit', 0.2); sparks(new THREE.Vector3(st.g.position.x, st.g.position.y + 0.8, st.g.position.z), 0xffa24a, 10, 0.6);
    rk.scale.setScalar(1 - st.hits * 0.2); rk.rotation.y += 0.6;
    if (st.hits < 3) return;
    const gold = 1500 + lvl() * 50, ores = Object.keys(ORES), ore = pick(ores);
    S.gold += gold; S.ores[ore] = (S.ores[ore] || 0) + 15; gainXp(Math.round(20 * Math.pow(lvl(), 1.1)));
    if (st.slot !== 'admin') box('meteo')[st.world] = st.slot;
    puff(st.g.position.x, st.g.position.z, 0xff9a4a); mtRemove();
    toast('☄️ Météorite minée ! +' + fmt(gold) + ' $ · 15 ' + ORES[ore].name + ' · de l’expérience', '#ffc933'); sfx('chest', 0.3);
    refreshHud(true); persist();
  }
  function mtFall(x, z, slot) {
    const g = new THREE.Group(); worldGroup.add(g);
    const rk = mesh(new THREE.DodecahedronGeometry(0.9, 0), 0x5a4a52); g.add(rk);
    const head = glowSprite(0xff9a4a, 4); head.material.fog = false; g.add(head);
    const a = Math.random() * 6.28, from = new THREE.Vector3(x + Math.cos(a) * 40, 60, z + Math.sin(a) * 40), to = new THREE.Vector3(x, hAt(x, z), z);
    g.position.copy(from); MT.fall = {g, from, to, t: 0, dur: 1.8, slot, wg: worldGroup};
    sfx('meteor', 0.3);
  }
  function mtTick(dt) {
    if (MT.fall) {
      const f = MT.fall;
      if (f.wg !== worldGroup) { MT.fall = null; return; }
      f.t += dt; const p = Math.min(1, f.t / f.dur); f.g.position.lerpVectors(f.from, f.to, p * p); f.g.rotation.x += dt * 6;
      if (Math.random() < 0.5) sparks(f.g.position.clone(), 0xff8a3d, 2, 0);
      if (p >= 1) {
        if (f.g.parent) f.g.parent.remove(f.g); MT.fall = null;
        const x = f.to.x, z = f.to.z; camShake = Math.max(camShake, 0.6); puff(x, z, 0x3a302e); sparks(f.to.clone(), 0xffa24a, 24, 0.5); sfx('impact', 0.3);
        if (Math.hypot(player.pos.x - x, player.pos.z - z) < 2.5) hurtPlayer(Math.round(maxHp() * 0.1), null);
        mtRemove(); mtRock(x, z, f.slot);
        toast('☄️ Une météorite est tombée ! Va la miner (touche E).', '#ffb36b');
      }
      return;
    }
    if (!mtOk() || !S) return;
    const slot = Math.floor(srvNow() / MT_SLOT), key = worldId + ':' + slot;
    if (MT.fired[key] || box('meteo')[worldId] === slot) return;
    const inf = mtInfo(worldId, slot); if (srvNow() < inf.at) return;
    MT.fired[key] = true; mtFall(inf.x, inf.z, slot);
  }
  CMDS['/meteorite'] = () => {
    if (!adm()) return;
    if (!W || W.interior) { log('Pas de météorite ici : va dehors.', '#ff9a8b'); return; }
    const a = player.rot || 0, x = player.pos.x + Math.sin(a) * 7, z = player.pos.z + Math.cos(a) * 7, d = Math.hypot(x, z), e = edgeAt(x, z) - 3;
    MT.fall = null; mtFall(d > e ? x * e / d : x, d > e ? z * e / d : z, 'admin');
  };

  /* =========================================================
     Branchements au jeu
     ========================================================= */
  HOOK.world.push(id => {
    MT.rock = null; MT.fall = null;
    if (!W) return;
    if (attrHere(id)) { try { djArch(); } catch (e) { console.warn('aventure donjon', e); } try { primeBoard(); } catch (e) { console.warn('aventure primes', e); } }
    if (grOk()) { try { grEntrance(); } catch (e) { console.warn('aventure grotte', e); } }
    if (id === GR_ID) { const wg = worldGroup; GR.mobs = []; setTimeout(() => { if (worldId === GR_ID && worldGroup === wg) grSpawn(); }, 900); }
    if (mtOk() && S) {
      const slot = Math.floor(srvNow() / MT_SLOT);
      if (box('meteo')[id] !== slot) { const inf = mtInfo(id, slot); if (srvNow() >= inf.at) { MT.fired[id + ':' + slot] = true; mtRock(inf.x, inf.z, slot); } }
    }
  });
  HOOK.tick.push(dt => { if (!S) return; djTick(dt); mtTick(dt); });

  HELP_EXTRA.push('<div class="item"><b>🏰 Donjon des Ombres (/donjon)</b><small>Passe par l’arche sombre sur l’Île de départ. 5 salles de monstres de ton niveau puis un boss géant, en 6 minutes. Le coffre (toutes les 30 min) donne de l’argent, des potions et parfois un œuf. Chaque ami dans le donjon en même temps que toi : +25 % (max +75 %).</small></div>');
  HELP_EXTRA.push('<div class="item"><b>📜 Tableau des primes (/primes)</b><small>Chaque jour, 3 monstres sont recherchés. Bats-en le bon nombre, puis récupère ta récompense au tableau en bois de l’Île de départ.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🕳️ Grottes secrètes</b><small>Chaque monde avec des monstres cache une grotte (une arche de rochers). Dedans : des monstres 20 % plus forts et un trésor (une fois par jour et par grotte) avec de l’argent, des minerais du monde et parfois un œuf.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>☄️ Pluie de météorites</b><small>Dans les mondes avec des monstres, une météorite tombe environ tous les quarts d’heure. Va la miner (3 fois la touche E) : argent, 15 minerais et de l’expérience !</small></div>');
  AIDE_EXTRA.push('🏰 Donjon des Ombres (/donjon) : 5 salles, un boss et un coffre, plus riche à plusieurs');
  AIDE_EXTRA.push('📜 Primes (/primes) : 3 monstres recherchés par jour, une récompense pour chacun');
  AIDE_EXTRA.push('🕳️ Grottes secrètes : une grotte cachée dans chaque monde à monstres, avec un trésor par jour');
  AIDE_EXTRA.push('☄️ Météorites : une météorite tombe souvent dans les mondes à monstres, mine-la avec E');
  ACTIVITIES.push(['🏰 Donjon des Ombres', '/donjon'], ['📜 Tableau des primes', '/primes']);
  CMD_EXTRA.push(['Donjon des Ombres', '/donjon', false], ['Tableau des primes', '/primes', false],
    ['Donjon : vider la salle et recharger le coffre', '/donjonok', true],
    ['Remplir les primes', '/primeok', true], ['Aller dans la grotte secrète du monde', '/grotte', true], ['Faire tomber une météorite', '/meteorite', true]);
  TUTO_EXTRA.push({t: '🏰 Aventures', d: 'Sur l’Île de départ, entre dans le Donjon des Ombres (arche sombre) et regarde le tableau des primes. Dans les mondes, cherche les grottes secrètes et les météorites !'});
  ACH.push({id: 'aventure_donjon', name: 'Explorateur de donjons', what: 'donjons terminés', t: [1, 10, 50], title: 'Maître des donjons', get: () => (S && S.donjon && S.donjon.clears) || 0});
})();
