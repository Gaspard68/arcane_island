/* Module Défense de la Base (/defense) : place des tours, des pièges et des murs, puis protège le cristal pendant 10 vagues de monstres */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const bar = (pct, col) => `<div style="height:12px;border-radius:7px;background:#3a2030;overflow:hidden;margin:4px 0"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, pct))}%;background:${col}"></i></div>`;
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const refresh = () => { if (panelOpen === 'defense') renderPanel(); };
  const dfs = () => { S.defense = Object.assign({next: 0, best: 0, wins: 0, games: 0}, S.defense || {}); return S.defense; };
  SAVE_MAPS.push('defense');

  const WAVES = 10, PREP = 20, COOLDOWN = 3600000, CRISTAL_HP = 20, MAX_DEF = 14, MAX_ALIVE = 14;
  const visiting = () => typeof MP !== 'undefined' && !!MP.visit;
  const inBase = () => worldId === 'base' && !visiting();
  const lvl = () => Math.max(1, S.level || 1);
  /* les prix et les récompenses grandissent avec ton niveau */
  const pm = () => 1 + (lvl() - 1) * 0.25;
  const KINDS = {
    fleche: {name: 'Tour à flèches', ico: '🏹', base: 40, what: 'tire sur le monstre le plus proche'},
    feu: {name: 'Tour de feu', ico: '🔥', base: 70, what: 'brûle tous les monstres autour d’elle'},
    pics: {name: 'Piège à pics', ico: '📌', base: 25, what: 'blesse et ralentit les monstres qui marchent dessus'},
    mur: {name: 'Mur', ico: '🧱', base: 15, what: 'bloque les monstres : ils doivent le casser avant de passer'}
  };
  const price = k => Math.round(KINDS[k].base * pm());
  const rewardFor = (w, win) => Math.round((w * (w + 1) / 2 * 60 + (win ? 1500 : 0)) * pm());

  /* état de la partie en cours (rien n'est gardé dans la sauvegarde : tout disparaît à la fin) */
  const D = {on: false, phase: '', wave: 0, cleared: 0, t: 0, toSpawn: 0, spawnT: 0, spawnI: 0, mobs: [], defs: [], fx: [], cr: null, crPos: null, entries: [], objs: [], cols: [], lbls: [], refHp: 100, hudT: 0, bossOut: false};
  let stonePos = null;

  /* ---------- placement libre sur la Base ---------- */
  function freeAt(cands, avoid) {
    for (const c of cands) {
      if (colliders.some(o => Math.hypot(o.x - c[0], o.z - c[1]) < (o.r || 1) + 1.8)) continue;
      if ((avoid || []).some(a => Math.hypot(a.x - c[0], a.z - c[1]) < 3)) continue;
      return {x: c[0], z: c[1]};
    }
    return {x: cands[0][0], z: cands[0][1]};
  }
  function addObj(o) { worldGroup.add(o); D.objs.push(o); return o; }
  function addCol(c) { colliders.push(c); D.cols.push(c); return c; }
  function addLbl(obj, y, html, cls) { const L = addLabel(obj, y, html, cls); D.lbls.push(L); return L; }
  function dropLbl(L) { if (!L) return; const i = labels.indexOf(L); if (i >= 0) labels.splice(i, 1); L.el.remove(); }
  function dropCol(c) { const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); }
  function dropObj(o) { if (o && o.parent) o.parent.remove(o); }

  /* ---------- la pierre de défense (toujours dans ta Base) ---------- */
  function buildStone() {
    const p = freeAt([[3.5, 5], [-3.5, 5], [5.5, 2], [-4.5, 3], [2, 7], [-2, 7], [6, 7]], [{x: 0, z: 1}]);
    stonePos = p;
    const g = new THREE.Group(); g.position.set(p.x, 0, p.z); worldGroup.add(g);
    const st = B(1.1, 1.8, 0.6, 0x8d93a8); st.position.y = 0.9; st.rotation.y = 0.3; g.add(st);
    const top = B(1.3, 0.25, 0.75, 0x6f7590); top.position.y = 1.9; top.rotation.y = 0.3; g.add(top);
    const rune = SPH(0.22, 0x7be8ff, {basic: true}); rune.position.set(0, 1.3, 0); g.add(rune);
    const gl = glowSprite(0x7be8ff, 1.6); gl.position.copy(rune.position); g.add(gl);
    animated.push(t => { gl.scale.setScalar(1.4 + Math.sin(t * 3) * 0.3); });
    colliders.push({x: p.x, z: p.z, r: 0.8});
    addLabel(g, 2.6, 'Pierre de défense', 'portal');
    interactables.push({pos: new THREE.Vector3(p.x, 0, p.z), r: 2.6, label: 'Défendre la Base (pierre de défense)', action: () => openPanel('defense')});
  }

  /* ---------- le cristal et les portes d'entrée ---------- */
  function buildCristal() {
    const p = freeAt([[0, 1], [0, 3], [2, 1], [-2, 1], [0, -1], [3, 3], [-3, 3]], stonePos ? [stonePos] : []);
    D.crPos = p;
    const g = addObj(new THREE.Group()); g.position.set(p.x, 0, p.z);
    const ped = CYL(1.1, 1.3, 0.5, 0x6f7590, 10); ped.position.y = 0.25; g.add(ped);
    const cr = mesh(new THREE.OctahedronGeometry(0.9), 0x7be8ff, {emissive: 0x2a8fb0}); cr.scale.y = 1.5; cr.position.y = 2; g.add(cr);
    const gl = glowSprite(0x7be8ff, 4); gl.position.y = 2; g.add(gl);
    D.cr = {g, m: cr, gl, hp: CRISTAL_HP, max: CRISTAL_HP, hitT: 0};
    addCol({x: p.x, z: p.z, r: 1.3});
    addLbl(g, 4, '💎 Cristal', 'portal');
    /* 3 entrées au bord de l'île (jamais du côté du ponton) */
    D.entries = [-Math.PI / 2, Math.PI / 6 - 0.15, Math.PI * 5 / 6 + 0.15].map(a => {
      const d = Math.max(14, R - 6), x = Math.cos(a) * d, z = Math.sin(a) * d;
      const e = addObj(new THREE.Group()); e.position.set(x, 0, z);
      const ring = CYL(1.8, 1.8, 0.08, 0xff4a4a, 18, {basic: true}); ring.position.y = 0.05; e.add(ring);
      const s = glowSprite(0xff4a4a, 3.5); s.position.y = 1.2; e.add(s);
      addLbl(e, 2.6, '👹 Entrée des monstres', 'tame');
      return {x, z};
    });
  }

  /* ---------- poser une défense là où tu es ---------- */
  function place(k) {
    const K = KINDS[k]; if (!K || !D.on) return;
    if (D.phase !== 'prep') { toast('Tu ne peux poser des défenses que pendant la préparation', '#ff9a8b'); sfx('error', 0.2); return; }
    if (D.defs.length >= MAX_DEF) { toast(`Pas plus de ${MAX_DEF} défenses à la fois`, '#ff9a8b'); sfx('error', 0.2); return; }
    const x = player.pos.x, z = player.pos.z, c = D.crPos;
    if (Math.hypot(x - c.x, z - c.z) < 2.8) { toast('Trop près du cristal : recule un peu', '#ff9a8b'); sfx('error', 0.2); return; }
    if (D.defs.some(d => Math.hypot(d.x - x, d.z - z) < 1.8)) { toast('Il y a déjà une défense ici : avance un peu', '#ff9a8b'); sfx('error', 0.2); return; }
    const cost = price(k);
    if ((S.gold || 0) < cost) { toast(`Il te faut ${fmt(cost)} $ pour ça`, '#ff9a8b'); sfx('error', 0.2); return; }
    S.gold -= cost; refreshHud(true); persist();
    const g = addObj(new THREE.Group()); g.position.set(x, 0, z);
    const d = {k, x, z, g, cd: 0.5, hp: 0, col: null};
    if (k === 'fleche') {
      const b0 = CYL(0.55, 0.7, 2.4, 0x8b5a2b, 8); b0.position.y = 1.2; g.add(b0);
      const pl = CYL(0.85, 0.85, 0.2, 0x6b4a2e, 8); pl.position.y = 2.5; g.add(pl);
      const roof = CYL(0.05, 1, 0.9, 0xc0392b, 8); roof.position.y = 3.1; g.add(roof);
      d.col = addCol({x, z, r: 0.7});
    } else if (k === 'feu') {
      const b0 = CYL(0.6, 0.75, 2, 0x5a5650, 8); b0.position.y = 1; g.add(b0);
      const bowl = CYL(0.8, 0.5, 0.4, 0x3a3a42, 10); bowl.position.y = 2.2; g.add(bowl);
      const fl = glowSprite(0xff7a2a, 2.2); fl.position.y = 2.7; g.add(fl); d.fl = fl;
      d.col = addCol({x, z, r: 0.7});
    } else if (k === 'pics') {
      const pl = B(1.6, 0.08, 1.6, 0x5a5650); pl.position.y = 0.04; pl.castShadow = false; g.add(pl);
      [[-0.45, -0.45], [0.45, -0.45], [0, 0], [-0.45, 0.45], [0.45, 0.45]].forEach(([a, b]) => { const sp = CYL(0.01, 0.12, 0.45, 0xc8ccd8, 6); sp.position.set(a, 0.28, b); g.add(sp); });
    } else {
      const w = B(2.2, 1.3, 0.55, 0x9a9aa6); w.position.y = 0.65; g.add(w);
      const cap = B(2.3, 0.15, 0.65, 0x7a7a86); cap.position.y = 1.35; g.add(cap);
      g.rotation.y = Math.atan2(x - c.x, z - c.z);
      d.hp = 6; d.max = 6; d.col = addCol({x, z, r: 0.9});
    }
    d.lbl = addLbl(g, k === 'pics' ? 0.9 : k === 'mur' ? 2 : 3.6, K.ico, 'tame');
    D.defs.push(d); puff(x, z, 0xe8e0d0); sfx('item', 0.2);
    toast(`${K.ico} ${K.name} posé(e) · -${fmt(cost)} $`, '#7ee0a1');
    hud(true);
  }
  function removeDef(d) {
    D.defs = D.defs.filter(x => x !== d); dropObj(d.g); if (d.col) dropCol(d.col); dropLbl(d.lbl);
    D.objs = D.objs.filter(o => o !== d.g); D.cols = D.cols.filter(o => o !== d.col); D.lbls = D.lbls.filter(o => o !== d.lbl);
  }

  /* ---------- monstres ---------- */
  function kinds() {
    const ws = Object.values(WORLDS).filter(w => w.enemies && w.enemies.length && w.lvl && !w.arena && !w.boss), lv = lvl();
    const w = ws.filter(w2 => w2.lvl[0] <= lv).sort((a, b) => b.lvl[0] - a.lvl[0])[0] || ws.sort((a, b) => a.lvl[0] - b.lvl[0])[0];
    const ks = (w ? w.enemies : []).filter(k => ENEMIES[k] && !ENEMIES[k].boss);
    return ks.length ? ks : ['slime'];
  }
  const waveCount = w => w >= WAVES ? 8 : 3 + w;
  function spawnOne(boss) {
    const ks = kinds(), kind = ks[Math.floor(Math.random() * ks.length)], e = spawnMonster(kind); if (!e) return;
    const en = D.entries[D.spawnI++ % D.entries.length];
    e.pos.set(en.x + (Math.random() - 0.5) * 2, 0, en.z + (Math.random() - 0.5) * 2); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    const R0 = sbRefDef(), L = lvl() - 1, wm = 1 + (D.wave - 1) * 0.1; e.level = lvl();
    const hp0 = Math.max(20, Math.round(R0.hp * (1 + L * 0.35) * wm));
    e.def = Object.assign({}, e.def, {name: (boss ? '👑 ' : '👹 ') + ENEMIES[kind].name + (boss ? ' géant' : ' assaillant'), speed: (e.def.speed || 3) * (boss ? 0.9 : 1.25)});
    if (boss) e.def.size = (e.def.size || 1) * 1.9;
    e.maxHp = boss ? hp0 * 14 : hp0; e.hp = e.maxHp;
    e.dmg = Math.max(2, Math.min(Math.round(R0.dmg * (1 + L * 0.25) * (boss ? 2 : 1)), Math.round(maxHp() * (boss ? 0.12 : 0.05))));
    e.spawned = true; e.dfMob = true; e.dfBoss = !!boss; e.aggro = false; e.wanderT = 5;
    updateEnemyLabel(e); puff(e.pos.x, e.pos.z, 0xff4a4a); D.mobs.push(e);
    if (boss) { toast(`👑 Le ${e.def.name} arrive !`, '#ff6b6b'); sfx('special', 0.4); camShake = Math.max(camShake, 0.5); }
  }
  function clearMobs() {
    D.mobs.forEach(e => { if (!e.dead) { enemySilentDeath(e, 1e9); if (e.g) e.g.visible = false; if (e.label) e.label.el.style.display = 'none'; } });
    D.mobs = [];
  }
  /* les tours font mal en proportion de la vie des monstres de la vague (équilibré à tous les niveaux) */
  function hurtMob(e, n, col) {
    if (!e || e.dead) return;
    n = Math.max(1, Math.round(n)); e.hp -= n; e.flash = 0.12;
    dmgNum(e.pos, fmt(n), col, ((e.def.h || 1.5) * (e.def.size || 1)) * 0.6 + 0.8);
    if (e.hp <= 0) killEnemy(e); else updateEnemyLabel(e);
  }
  HOOK.enemyTick.push((e, dt) => {
    if (!e.dfMob || !D.on || !D.crPos) return;
    const dP = Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
    if (dP > 9 || S.hp <= 0) e.aggro = false;
    if (e.aggro) return;
    /* un mur proche : ils l'attaquent d'abord */
    let wall = null, wd = 7;
    for (const d of D.defs) if (d.k === 'mur') { const q = Math.hypot(d.x - e.pos.x, d.z - e.pos.z); if (q < wd) { wd = q; wall = d; } }
    if (wall && wd < 1.5 + 0.4 * (e.def.size || 1)) {
      e.root = 0.12; e.g.rotation.y = Math.atan2(wall.x - e.pos.x, wall.z - e.pos.z);
      e.dfAtk = (e.dfAtk || 0) - dt;
      if (e.dfAtk <= 0) { e.dfAtk = 1.2; e.lunge = 0.2; wall.hp -= e.dfBoss ? 3 : 1; sparks(new THREE.Vector3(wall.x, 0, wall.z), 0xb0b0b8, 6, 1); sfx('hit', 0.05);
        if (wall.hp <= 0) { puff(wall.x, wall.z, 0x9a9aa6); toast('🧱 Un mur est tombé !', '#ff9a8b'); removeDef(wall); } }
      return;
    }
    const tx = wall ? wall.x : D.crPos.x, tz = wall ? wall.z : D.crPos.z;
    if (e.wander) e.wander.set(tx, 0, tz); e.wanderT = 3;
  });

  /* ---------- HUD (avec les boutons pour poser les défenses) ---------- */
  function hud(force) {
    let el = document.getElementById('defenseHud');
    if (!D.on) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'defenseHud';
      el.style.cssText = 'position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;width:min(480px,calc(100vw - 32px));background:#1d2340e6;color:#fff;border:3px solid #7be8ff;border-radius:14px;padding:6px 12px;font:700 13px system-ui,sans-serif;pointer-events:none';
      el.addEventListener('click', ev => {
        const b = ev.target.closest('button[data-dfk]'); if (!b) return; ev.stopPropagation(); ev.preventDefault(); b.blur();
        const k = b.dataset.dfk; if (k === 'go') { if (D.phase === 'prep') D.t = 0; } else place(k);
      });
      document.body.appendChild(el);
    }
    if (!force && (D.hudT -= 0.25) > 0) return; D.hudT = 1;
    const c = D.cr, pct = c ? c.hp / c.max * 100 : 0, alive = D.mobs.filter(e => !e.dead).length;
    let h = `<div style="display:flex;justify-content:space-between;gap:8px"><b>🛡️ Vague ${D.wave}/${WAVES}${D.wave >= WAVES ? ' · 👑 boss' : ''}</b><span>${D.phase === 'prep' ? '⏱️ ' + mmss(D.t) : '👹 ' + (alive + D.toSpawn) + ' monstre(s)'}</span></div>`;
    h += bar(pct, pct > 50 ? '#7be8ff' : pct > 25 ? '#ffc933' : '#ff6b6b');
    h += `<div style="font-size:12px">💎 Cristal : ${c ? c.hp : 0} / ${c ? c.max : 0} · 💰 ${fmt(Math.floor(S.gold || 0))} $</div>`;
    if (D.phase === 'prep') {
      h += '<div style="font-size:12px;margin-top:3px">Va où tu veux et pose tes défenses à tes pieds :</div><div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;pointer-events:auto">'
        + Object.keys(KINDS).map(k => `<button class="btn" style="padding:4px 7px;font-size:12px" data-dfk="${k}">${KINDS[k].ico} ${fmt(price(k))} $</button>`).join('')
        + '<button class="btn green" style="padding:4px 7px;font-size:12px" data-dfk="go">▶ Go !</button></div>';
    }
    if (el.innerHTML !== h) el.innerHTML = h;
  }

  /* ---------- déroulement ---------- */
  function canStart() {
    const s = dfs(), now = srvNow();
    if (D.on) return 'Une défense est déjà en cours !';
    if (!inBase()) return visiting() ? 'La défense se joue seulement dans ta propre Base.' : 'Va dans ta Base pour lancer la défense (/base).';
    if (now < s.next) return `La pierre se recharge : reviens dans ${mmss((s.next - now) / 1000)}.`;
    return null;
  }
  function start() {
    const why = canStart(); if (why) { toast(why, '#ff9a8b'); sfx('error', 0.2); return; }
    const s = dfs(); s.next = srvNow() + COOLDOWN; s.games++; persist();
    Object.assign(D, {on: true, phase: 'prep', wave: 1, cleared: 0, t: PREP, toSpawn: 0, spawnT: 0, spawnI: 0, mobs: [], defs: [], fx: [], objs: [], cols: [], lbls: [], hudT: 0, bossOut: false});
    buildCristal(); closePanel();
    toast(`🛡️ Défense de la Base ! Tu as ${PREP} secondes pour poser tes défenses.`, '#7be8ff'); sfx('special', 0.3);
    log('Pose des tours, des pièges et des murs avec les boutons en haut de l’écran, puis protège le cristal !', '#7be8ff');
    hud(true);
  }
  function startWave() {
    D.phase = 'wave'; D.toSpawn = waveCount(D.wave); D.spawnT = 0.5; D.bossOut = false;
    toast(D.wave >= WAVES ? '👑 Dernière vague : le boss arrive !' : `👹 Vague ${D.wave} : les monstres attaquent !`, '#ff6b6b'); sfx('heavy', 0.3);
    hud(true);
  }
  function waveDone() {
    D.cleared = D.wave;
    if (D.wave >= WAVES) { end('win'); return; }
    D.wave++; D.phase = 'prep'; D.t = PREP;
    toast(`✅ Vague ${D.cleared} repoussée ! Prépare-toi pour la vague ${D.wave} (${PREP} s).`, '#7ee0a1'); sfx('coin', 0.3);
    hud(true);
  }
  function cleanup() {
    clearMobs();
    D.objs.forEach(dropObj); D.cols.forEach(dropCol); D.lbls.forEach(dropLbl); D.fx.forEach(f => dropObj(f.m));
    D.objs = []; D.cols = []; D.lbls = []; D.fx = []; D.defs = []; D.cr = null; D.crPos = null; D.entries = [];
    D.on = false; D.phase = ''; hud();
  }
  function end(how) {
    if (!D.on) return;
    const n = how === 'win' ? WAVES : D.cleared, win = how === 'win', g = n > 0 ? rewardFor(n, win) : 0, s = dfs();
    cleanup();
    const rec = n > s.best; if (rec) s.best = n;
    if (win) s.wins++;
    if (g) { S.gold += g; refreshHud(true); }
    persist(); achCheck();
    const tail = (g ? ` · +${fmt(g)} $` : '') + (rec ? ' · 🏅 nouveau record !' : '');
    if (win) { toast(`🏆 Base défendue ! Les 10 vagues sont repoussées${tail}`, '#ffc933'); sfx('level', 0.4); }
    else if (how === 'lose') { toast(`💥 Le cristal est cassé… ${n} vague(s) repoussée(s)${tail}`, '#ff9a8b'); sfx('error', 0.3); }
    else toast(`🛡️ Défense arrêtée : ${n} vague(s) repoussée(s)${tail}`, '#c9bfff');
    log(`Défense de la Base : reviens à la pierre de défense dans 1 heure pour rejouer. Record : vague ${s.best}.`, '#7be8ff');
    refresh();
  }

  function towers(dt) {
    const live = D.mobs.filter(e => !e.dead);
    const near = (x, z, r) => { let b = null, bd = r; for (const e of live) { const q = Math.hypot(e.pos.x - x, e.pos.z - z); if (q < bd) { bd = q; b = e; } } return b; };
    const ref = D.refHp;
    for (const d of D.defs.slice()) {
      d.cd -= dt;
      if (d.k === 'fleche' && d.cd <= 0) {
        const e = near(d.x, d.z, 13); if (!e) continue; d.cd = 0.9;
        const m = B(0.08, 0.08, 0.7, 0xfff2d6, {basic: true}); m.position.set(d.x, 2.8, d.z); worldGroup.add(m);
        D.fx.push({m, e, t: 0, from: m.position.clone(), dmg: ref * 0.14});
      } else if (d.k === 'feu') {
        if (d.fl) d.fl.scale.setScalar(2 + Math.sin(performance.now() / 120 + d.x) * 0.4);
        if (d.cd > 0) continue; const hit = live.filter(e => Math.hypot(e.pos.x - d.x, e.pos.z - d.z) < 5); if (!hit.length) continue; d.cd = 2;
        sparks(new THREE.Vector3(d.x, 0, d.z), 0xff7a2a, 14, 2.5);
        hit.forEach(e => { e.burn = Math.max(e.burn || 0, 2.5); hurtMob(e, ref * 0.06, '#ff8a3d'); });
      } else if (d.k === 'pics' && d.cd <= 0) {
        const hit = live.filter(e => Math.hypot(e.pos.x - d.x, e.pos.z - d.z) < 1.3 + 0.3 * (e.def.size || 1)); if (!hit.length) continue; d.cd = 0.6;
        hit.forEach(e => { e.slow = Math.max(e.slow || 0, 0.8); hurtMob(e, ref * 0.08, '#d8dce8'); });
      }
    }
    /* les flèches volent vers leur cible */
    for (let i = D.fx.length - 1; i >= 0; i--) {
      const f = D.fx[i]; f.t += dt * 5; const tgt = f.e.pos.clone(); tgt.y = 1;
      f.m.position.lerpVectors(f.from, tgt, Math.min(1, f.t)); f.m.lookAt(tgt);
      if (f.t >= 1) { dropObj(f.m); D.fx.splice(i, 1); if (!f.e.dead) hurtMob(f.e, f.dmg, '#fff2d6'); }
    }
  }
  function tick(dt) {
    if (!D.on) return;
    if (!inBase() || voyage) { end('leave'); return; }
    const c = D.cr;
    if (c) { c.m.rotation.y += dt * 1.2; c.m.position.y = 2 + Math.sin(performance.now() / 500) * 0.15; if (c.hitT > 0) { c.hitT -= dt; c.gl.scale.setScalar(4 + c.hitT * 6); } }
    D.mobs = D.mobs.filter(e => enemies.includes(e) && !(e.dead && !(e.deathT > 0)));
    if (D.phase === 'prep') { D.t -= dt; if (D.t <= 0) startWave(); hud(); return; }
    D.refHp = Math.max(20, Math.round(sbRefDef().hp * (1 + (lvl() - 1) * 0.35) * (1 + (D.wave - 1) * 0.1)));
    if (D.toSpawn > 0) {
      D.spawnT -= dt;
      if (D.spawnT <= 0 && D.mobs.filter(e => !e.dead).length < MAX_ALIVE) {
        D.spawnT = 1.3;
        if (D.wave >= WAVES && !D.bossOut && D.toSpawn <= 4) { D.bossOut = true; spawnOne(true); }
        else spawnOne(false);
        D.toSpawn--;
      }
    }
    towers(dt);
    /* un monstre touche le cristal : le cristal perd de la vie */
    for (const e of D.mobs) {
      if (e.dead || !c) continue;
      if (Math.hypot(e.pos.x - D.crPos.x, e.pos.z - D.crPos.z) < 2 + 0.5 * (e.def.size || 1)) {
        c.hp = Math.max(0, c.hp - (e.dfBoss ? 8 : 1)); c.hitT = 0.4;
        enemySilentDeath(e, 1e9); if (e.g) e.g.visible = false; if (e.label) e.label.el.style.display = 'none';
        sparks(new THREE.Vector3(D.crPos.x, 0, D.crPos.z), 0x7be8ff, 16, 2); sfx('hit', 0.2); camShake = Math.max(camShake, 0.25);
        toast(`💎 Le cristal est touché ! (${c.hp}/${c.max})`, '#ff9a8b'); hud(true);
        if (c.hp <= 0) { end('lose'); return; }
      }
    }
    if (D.toSpawn <= 0 && !D.mobs.some(e => !e.dead)) waveDone();
    hud();
  }
  HOOK.tick.push(dt => { try { tick(dt); } catch (err) { console.warn('defense', err); } });
  HOOK.travel.push(() => { if (D.on) end('leave'); });
  HOOK.world.push(id => {
    if (D.on) { D.objs = []; D.cols = []; D.lbls = []; D.fx = []; end('leave'); }
    D.mobs = []; stonePos = null;
    if (id === 'base' && !visiting()) buildStone();
  });
  HOOK.start.push(() => { D.on = false; D.mobs = []; D.defs = []; hud(); });

  /* ---------- panneau ---------- */
  PANELS.defense = {
    title: () => '🛡️ Défense de la Base',
    html: () => {
      const s = dfs(), now = srvNow(); let h = '';
      h += item('Comment ça marche', `Avant chaque vague, tu as ${PREP} secondes pour poser des défenses avec ton argent (là où tu te tiens). Ensuite, les monstres sortent de 3 entrées au bord de l’île et marchent vers le cristal. Bats-les aussi avec tes armes ! S’ils touchent trop le cristal, c’est perdu. 10 vagues, avec un boss à la dernière.`);
      if (D.on) {
        h += item(`🛡️ Défense en cours : vague ${D.wave}/${WAVES}`, `💎 Cristal : ${D.cr ? D.cr.hp : 0}/${CRISTAL_HP} · ${D.cleared} vague(s) repoussée(s) · récompense actuelle : ${fmt(D.cleared ? rewardFor(D.cleared, false) : 0)} $`);
        h += row(btn('defense_stop', '🏳️ Arrêter (tu gardes la récompense)', '', 'red'));
      } else {
        const wait = s.next - now;
        if (wait > 0) h += item('⏳ La pierre se recharge', `Tu peux défendre ta Base une fois par heure. Reviens dans ${mmss(wait / 1000)}.`);
        else if (!inBase()) h += item('📍 Va dans ta Base', visiting() ? 'La défense se joue seulement dans ta propre Base, pas chez un ami.' : 'La pierre de défense est dans ta Base, près de la place.');
        else h += item('✅ Prêt !', 'Le cristal apparaîtra au centre de ta Base. Tout disparaît à la fin : ta Base reste comme avant.');
        h += row((inBase() && wait <= 0 ? btn('defense_start', '🛡️ Commencer la défense', '', 'green') : '') + (!inBase() && !visiting() ? btn('defense_base', '🏠 Aller à la Base', '', 'alt') : ''));
      }
      h += '<div class="bgrid">' + Object.keys(KINDS).map(k => item(`${KINDS[k].ico} ${KINDS[k].name} · ${fmt(price(k))} $`, KINDS[k].what)).join('') + '</div>';
      h += item('🎁 Récompenses', `Plus tu tiens de vagues, plus tu gagnes : 1 vague = ${fmt(rewardFor(1, false))} $, 5 vagues = ${fmt(rewardFor(5, false))} $, les 10 vagues = ${fmt(rewardFor(10, true))} $. Les prix et les récompenses grandissent avec ton niveau.`);
      h += item('🏅 Ton record', `Vague ${s.best}/${WAVES} · ${s.wins} victoire(s) sur ${s.games} partie(s)`);
      return h;
    }
  };
  ACTS.defense_start = () => start();
  ACTS.defense_stop = () => { end('leave'); };
  ACTS.defense_base = () => { closePanel(); if (worldId !== 'base') travel('base', 'dock', 'Base'); };
  CMDS['/defense'] = () => openPanel('defense');
  CMDS['/defenseok'] = () => {
    if (!admin()) return;
    if (D.on) { D.cleared = WAVES; end('win'); }
    else { const s = dfs(), g = rewardFor(WAVES, true); s.best = WAVES; s.wins++; s.games++; s.next = srvNow() + COOLDOWN; S.gold += g; refreshHud(true); persist(); achCheck(); toast(`🏆 Admin : Base défendue · +${fmt(g)} $`, '#ffc933'); }
    log('Admin : défense de la Base gagnée tout de suite.', '#c9bfff'); refresh();
  };
  CMDS['/defensevite'] = () => { if (!admin()) return; dfs().next = 0; persist(); log('Admin : la pierre de défense est rechargée.', '#c9bfff'); refresh(); };

  /* ---------- aide, activités, tutoriel, succès ---------- */
  HELP_EXTRA.push('<div class="item"><b>🛡️ Défense de la Base</b><small>Dans ta Base, touche la pierre de défense (/defense), une fois par heure. Avant chaque vague, tu as 20 secondes pour poser avec ton argent des tours à flèches, des tours de feu, des pièges à pics et des murs, là où tu te tiens. Puis les monstres arrivent par 3 entrées et marchent vers le cristal au centre : bats-les aussi ! 10 vagues avec un boss à la fin. Plus tu tiens de vagues, plus tu gagnes d’argent. À la fin, tout disparaît.</small></div>');
  AIDE_EXTRA.push('🛡️ Défense de la Base (/defense) : pose des tours, des pièges et des murs, et protège le cristal pendant 10 vagues (une fois par heure)');
  ACTIVITIES.push(['🛡️ Défense de la Base', '/defense']);
  ACT_INFO['/defense'] = ['combat', '🛡️ Défense de la Base', 'Dans ta Base, pose des tours, des pièges et des murs, puis protège le cristal contre 10 vagues de monstres (boss à la fin). Une fois par heure, plus tu tiens, plus tu gagnes.'];
  CMD_EXTRA.push(['Défense de la Base', '/defense', false], ['Défense de la Base : gagner tout de suite', '/defenseok', true], ['Défense de la Base : recharger la pierre', '/defensevite', true]);
  TUTO_EXTRA.push({t: '🛡️ Défense de la Base', d: 'Dans ta Base, la pierre de défense lance 10 vagues de monstres. Pose des tours, des pièges et des murs, puis protège le cristal (/defense) !'});
  ACH.push({id: 'defense_base', name: 'Gardien de la Base', what: 'défenses de la Base gagnées', t: [1, 10, 50], title: 'Gardien de la Base', get: () => (S.defense && S.defense.wins) || 0});
})();
