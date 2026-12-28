/* =========================================================
   Module « combat2 » : donjon infini, boss secrets, armes qui grandissent,
   sorts combinés, mode survie, monstre nomade, marathon des boss
   ========================================================= */
(() => {
  'use strict';

  /* ---------- outils et sauvegarde ---------- */
  SAVE_MAPS.push('combat2');
  const C = () => {
    if (!S.combat2 || typeof S.combat2 !== 'object' || Array.isArray(S.combat2)) S.combat2 = {};
    const c = S.combat2;
    ['wxp', 'cl', 'sb', 'titles'].forEach(k => { if (!c[k] || typeof c[k] !== 'object' || Array.isArray(c[k])) c[k] = {}; });
    return c;
  };
  const lvl = () => Math.max(1, (S && S.level) || 1);
  const DAY = () => Math.floor(srvNow() / 86400000);
  const HOUR = () => Math.floor(srvNow() / 3600000);
  const pick = (arr, r) => arr[Math.floor((r || Math.random)() * arr.length)];
  const mmss = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const adm = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const addGold = g => { S.gold = Math.round((S.gold + g) * 100) / 100; };
  const potions = (p, m) => { S.inv.potion = (S.inv.potion || 0) + p; S.inv.mpotion = (S.inv.mpotion || 0) + m; renderHotbar(); };
  const anyEgg = gold => { const us = Object.keys(PET_UNI); eggGive(pick(us), !!gold); };
  const rerender = () => { if (panelOpen && /^combat2_/.test(panelOpen)) { const pb = $('#panelBody'), sc = pb ? pb.scrollTop : 0; renderPanel(); if (pb) pb.scrollTop = sc; } };
  const giveT = t => { const c = C(); if (!c.titles[t]) { c.titles[t] = 1; if (!S.title) S.title = t; return true; } return false; };
  const titlesHtml = () => {
    const L = Object.keys(C().titles); if (!L.length) return '';
    return '<div class="item"><b>🏅 Tes titres de combat</b><div class="row" style="gap:6px;flex-wrap:wrap">' + L.map(t => '<button class="btn ' + (S.title === t ? '' : 'alt') + '" style="padding:4px 10px" data-act="achtitle" data-t="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div></div>';
  };

  /* bandeau en haut de l'écran */
  function hud(html, col) {
    let el = document.getElementById('combat2Hud');
    if (!html) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'combat2Hud'; el.style.cssText = 'position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;pointer-events:none;background:#1d2340e6;color:#fff;border:3px solid #ff8a3d;border-radius:14px;padding:5px 14px;font:800 14px system-ui,sans-serif;white-space:nowrap'; document.body.appendChild(el); }
    el.style.borderColor = col || '#ff8a3d'; el.innerHTML = html;
  }

  /* monstre au niveau voulu (comme la Tour des épreuves) */
  function mob(kind, lv, bossMul, x, z) {
    const e = spawnMonster(kind); if (!e) return null;
    e.pos.set(x, 0, z); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    e.spawned = true; e.c2chase = true;
    if (bossMul) { e.def = Object.assign({}, e.def, {name: '👑 ' + e.def.name + ' chef', size: e.def.size * 1.7}); e.g.scale.setScalar(e.def.size); }
    const L = lv - 1; e.level = lv;
    e.maxHp = Math.round(e.def.hp * (1 + L * 0.35) * (bossMul ? 6 : 1)); e.hp = e.maxHp;
    e.dmg = Math.round(e.def.dmg * (1 + L * 0.25) * (bossMul ? 1.4 : 1)); e.aggro = true;
    updateEnemyLabel(e); puff(e.pos.x, e.pos.z, bossMul ? 0xffc933 : 0xff8a3d); return e;
  }
  /* gros boss : sa force vient d'un monstre normal de TON niveau (comme le boss géant) */
  function bigBoss(kind, name, hpMul, dmgMul, x, z, sizeMul) {
    const base = ENEMIES[kind]; if (!base) return null;
    const e = spawnMonster(kind); if (!e) return null;
    e.pos.set(x, 0, z); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    e.def = Object.assign({}, base, {name, size: Math.min(5, base.size * (sizeMul || 1.9))}); e.g.scale.setScalar(e.def.size);
    const R0 = sbRefDef(), L = lvl() - 1; e.spawned = true; e.level = lvl() + 2;
    e.maxHp = Math.max(200, Math.round(R0.hp * (1 + L * 0.35) * hpMul)); e.hp = e.maxHp;
    e.dmg = Math.max(3, Math.round(R0.dmg * (1 + L * 0.25) * dmgMul));
    updateEnemyLabel(e); puff(e.pos.x, e.pos.z, 0xffc933); return e;
  }
  function clearMobs(list) { list.forEach(e => { if (!e.dead) enemySilentDeath(e, 1e9); e.g.visible = false; if (e.label) e.label.el.style.display = 'none'; }); list.length = 0; }
  HOOK.enemyTick.push(e => { if (e.c2chase && !e.aggro && e.wander && player) { e.wander.set(player.pos.x, 0, player.pos.z); e.wanderT = 2; } });
  const kindsFor = lv => (typeof towerKinds === 'function' ? towerKinds(lv) : ['loup']);

  /* =========================================================
     ARÈNE : donjon infini, survie et marathon des boss
     ========================================================= */
  const AR_ID = 'combat2_arene';
  WORLDS[AR_ID] = {name: 'Arène des Champions', uni: 'origine', builder: 'combat2_arene', theme: AR_ID, R: 32, req: 1, sub: 'Donjon infini, survie et marathon des boss'};
  THEMES[AR_ID] = {ground: 0x4a3b30, sand: 0x3a2e25, sea: 0x120a08, sky: 0x2a1a22, dim: true, fog: [35, 120]};
  const A = {on: false, mode: null, floor: 0, wave: 0, kills: 0, t: 0, pause: 0, mobs: [], list: [], idx: 0, next: 0};
  const MODES = {infini: '🌀 Donjon infini', survie: '🛡️ Mode survie', marathon: '🏃 Marathon des boss'};

  WORLD_BUILDERS.combat2_arene = rand => {
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; };
    const fl = add(CYL(R - 0.5, R - 0.5, 0.25, 0x5a4636, 48), 0, 0.02, 0); fl.castShadow = false;
    for (let i = 0; i < 80; i++) { const a = rand() * 6.28, d = rand() * (R - 2), t = add(B(1.4, 0.05, 1.4, [0x4d3c2f, 0x6a5442, 0x3f3127][i % 3]), Math.cos(a) * d, 0.16, Math.sin(a) * d); t.rotation.y = rand() * 3; t.castShadow = false; }
    const rune = add(new THREE.Mesh(new THREE.RingGeometry(3.6, 4.2, 40), new THREE.MeshBasicMaterial({color: 0xff8a3d, transparent: true, opacity: 0.6, side: THREE.DoubleSide})), 0, 0.2, 0); rune.rotation.x = -Math.PI / 2;
    animated.push(t => { rune.rotation.z = t * 0.3; rune.material.opacity = 0.4 + Math.sin(t * 2) * 0.2; });
    for (let i = 0; i < 44; i++) {
      const a = i / 44 * Math.PI * 2, x = Math.cos(a) * (R - 0.6), z = Math.sin(a) * (R - 0.6);
      if (z > R - 8 && Math.abs(x) < 4) continue;
      const hh = i % 2 ? 2 : 3.2, c = add(B(2.4, hh, 1, 0x6b5240), x, hh / 2, z); c.rotation.y = -a + Math.PI / 2; colliders.push({x, z, r: 1.3});
    }
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + 0.3, x = Math.cos(a) * (R - 5), z = Math.sin(a) * (R - 5);
      add(CYL(0.7, 0.9, 5, 0x8a6e58, 10), x, 2.5, z); colliders.push({x, z, r: 1.1});
      const f = glowSprite(i % 2 ? 0xff8a3d : 0xffc933, 3); f.position.set(x, 5.6, z); worldGroup.add(f); animated.push(t => { f.scale.setScalar(2.6 + Math.sin(t * 7 + i) * 0.4); });
    }
    const pl = new THREE.PointLight(0xffb070, 0.9, 80); pl.position.set(0, 10, 0); worldGroup.add(pl);
    /* autel au centre */
    add(B(2.4, 1, 1.4, 0x8a6e58), 0, 0.5, -3); const ag = glowSprite(0xffc933, 2); ag.position.set(0, 1.5, -3); worldGroup.add(ag); colliders.push({x: 0, z: -3, r: 1.2});
    addLabel(add(new THREE.Group(), 0, 0, -3), 2.6, '⚔️ Autel des champions', 'portal');
    interactables.push({pos: new THREE.Vector3(0, 0, -1.6), r: 2.4, get label() { return A.on ? MODES[A.mode] + ' en cours' : 'Autel : choisir un défi'; }, action: () => openPanel('combat2_arene')});
    /* porte de sortie */
    const dz = R - 4; add(B(0.6, 4.2, 0.6, 0x3a2e25), -2, 2.1, dz); add(B(0.6, 4.2, 0.6, 0x3a2e25), 2, 2.1, dz); add(B(4.8, 0.7, 0.7, 0x3a2e25), 0, 4.4, dz);
    const pf = add(B(3.4, 3.8, 0.1, 0xff8a3d, {basic: true}), 0, 1.95, dz); pf.material.transparent = true; pf.material.opacity = 0.45; animated.push(t => { pf.material.opacity = 0.35 + Math.sin(t * 3) * 0.12; });
    colliders.push({x: -2, z: dz, r: 0.6}, {x: 2, z: dz, r: 0.6});
    addLabel(add(new THREE.Group(), 0, 0, dz), 5.2, 'Sortie', 'portal');
    interactables.push({pos: new THREE.Vector3(0, 0, dz - 1.2), r: 2.6, label: 'Sortir de l’arène', action: () => arExit()});
  };

  const spot = () => { const a = Math.random() * Math.PI * 2, d = 8 + Math.random() * (R - 14); return [Math.cos(a) * d, Math.sin(a) * d]; };
  function arEnter(mode) {
    closePanel();
    if (worldId === AR_ID) { arStart(mode); return; }
    if (player.dying) return;
    const c = C(); if (W && !W.interior && worldId !== AR_ID) c.from = worldId; persist();
    travel(AR_ID, 'center', '⚔️ Arène des Champions', () => { setTimeout(() => { if (worldId === AR_ID) arStart(mode); }, 1200); }, 'portal');
  }
  function arExit() {
    arEnd('sortie');
    const back = C().from, to = back && WORLDS[back] ? back : 'hub_origine';
    travel(to, 'center', 'Retour à ' + WORLDS[to].name, null, 'portal');
  }
  function arStart(mode) {
    if (!MODES[mode] || A.on) return;
    clearMobs(A.mobs);
    Object.assign(A, {on: true, mode, floor: 0, wave: 0, kills: 0, t: 0, pause: 0, idx: 0, next: 0});
    if (mode === 'infini') { A.floor = 1; infFloor(); }
    if (mode === 'survie') { A.wave = 1; survWave(); }
    if (mode === 'marathon') { A.list = maraList(); A.idx = 0; maraNext(); }
    sfx('portal', 0.2); arHud();
  }
  /* fin d'une partie : on enregistre et on donne les récompenses */
  function arEnd(why) {
    if (!A.on) return;
    const c = C(), mode = A.mode; A.on = false; clearMobs(A.mobs); hud(null);
    if (mode === 'infini') {
      const best = A.floor - 1;
      if (best > (c.infBest || 0)) { c.infBest = best; toast('🌀 Nouveau record : étage ' + best + ' !', '#ffc933'); }
      if (why === 'mort') toast('🌀 Tu es tombé à l’étage ' + A.floor + '. Tes récompenses sont gardées !', '#ff9a8b');
    }
    if (mode === 'survie') {
      const score = (A.wave - 1) + A.kills; c.survRuns = (c.survRuns || 0) + 1;
      const rec = score > (c.survBest || 0); if (rec) c.survBest = score;
      const g = Math.round(Math.min(4000 + lvl() * 150, score * (15 + lvl() * 1.5)));
      if (g > 0) { addGold(g); gainXp(Math.round(xpNeed() * Math.min(0.3, score * 0.005))); }
      if (score >= 40) potions(2, 1);
      toast('🛡️ Survie finie : ' + (A.wave - 1) + ' vagues + ' + A.kills + ' monstres = ' + score + ' points' + (rec ? ' (record !)' : '') + ' · +' + fmt(g) + ' $', '#ffc933');
    }
    if (mode === 'marathon' && why !== 'fini') toast('🏃 Marathon arrêté au boss ' + (A.idx + 1) + ' / ' + A.list.length + '.', '#ff9a8b');
    persist(); refreshHud(true); achCheck();
  }
  /* au lieu de mourir dans l'arène : on sort sans rien perdre */
  HOOK.hurt.push(dmg => {
    if (!A.on || worldId !== AR_ID || !(dmg >= S.hp) || player.dying) return 1;
    arEnd('mort'); S.hp = maxHp(); S.mana = maxMana();
    const back = C().from, to = back && WORLDS[back] ? back : 'hub_origine';
    travel(to, 'center', 'Tu es sorti de l’arène juste à temps (tu ne perds rien)', null, 'portal');
    return 0;
  });

  /* ---------- donjon infini ---------- */
  const infLv = f => Math.max(1, lvl() - 2 + Math.floor(f * 0.7));
  const infGold = f => Math.round((100 + lvl() * 8) * (1 + f * 0.08) * (f % 5 === 0 ? 3 : 1));
  function infFloor() {
    const f = A.floor, lv = infLv(f), kinds = kindsFor(lv); A.mobs = [];
    if (f % 5 === 0) {
      const [x, z] = spot(), b = mob(pick(kinds), lv + 3, true, x, z); if (b) A.mobs.push(b);
      for (let i = 0; i < 2; i++) { const [x2, z2] = spot(), e = mob(pick(kinds), lv, false, x2, z2); if (e) A.mobs.push(e); }
      camShake = Math.max(camShake, 0.4); sfx('level', 0.25); toast('👑 Étage ' + f + ' : un mini-boss t’attend !', '#ffc933');
    } else {
      const n = Math.min(10, 2 + Math.ceil(f / 2));
      for (let i = 0; i < n; i++) { const [x, z] = spot(), e = mob(pick(kinds), lv, false, x, z); if (e) A.mobs.push(e); }
      toast('🌀 Étage ' + f + ' : ' + A.mobs.length + ' monstres (niv ' + lv + ')', '#ffb070');
    }
  }
  function infCleared() {
    const f = A.floor, c = C(), g = infGold(f);
    addGold(g); gainXp(Math.round(xpNeed() * 0.02 * (f % 5 === 0 ? 3 : 1)));
    if (f % 5 === 0) { potions(1, 1); if (Math.random() < 0.08) anyEgg(false); }
    c.floors = (c.floors || 0) + 1; if (f > (c.infBest || 0)) c.infBest = f;
    toast('✅ Étage ' + f + ' fini ! +' + fmt(g) + ' $' + (f % 5 === 0 ? ' · 1 potion · 1 potion de mana' : '') + ' · étage suivant dans 3 s', '#7ee0a1');
    sfx('coin'); A.floor++; A.pause = 3; persist(); refreshHud(true); achCheck();
  }

  /* ---------- survie ---------- */
  function survWave() {
    const w = A.wave, lv = Math.max(1, lvl() - 3 + Math.floor(w * 0.6)), kinds = kindsFor(lv), n = Math.min(12, 2 + w);
    for (let i = 0; i < n; i++) { const [x, z] = spot(), e = mob(pick(kinds), lv, w % 10 === 0 && i === 0, x, z); if (e) A.mobs.push(e); }
    A.next = 30; toast('🛡️ Vague ' + w + ' : ' + n + ' monstres (niv ' + lv + ')', '#ffb070'); sfx('portal', 0.15);
  }

  /* ---------- marathon des boss : un champion par univers ---------- */
  function maraList() {
    const L = [];
    for (const u of Object.keys(UNIVERSES)) {
      const U = UNIVERSES[u], ws = (U.portals || []).map(k => WORLDS[k]).filter(w => w && w.enemies && w.enemies.length);
      if (!ws.length) continue;
      const w = ws[ws.length - 1], kind = w.enemies.find(k => ENEMIES[k] && !ENEMIES[k].boss);
      if (kind) L.push({u, kind, uname: U.name});
    }
    return L.length ? L : [{u: 'origine', kind: 'loup', uname: 'Univers Origine'}];
  }
  function maraNext() {
    const b = A.list[A.idx]; if (!b) return;
    const e = bigBoss(b.kind, '🏆 Champion · ' + ENEMIES[b.kind].name, 8, 1.2, 0, -12);
    if (e) { e.aggro = true; e.c2chase = true; A.mobs = [e]; }
    camShake = Math.max(camShake, 0.4); sfx('heavy', 0.25);
    toast('🏃 Boss ' + (A.idx + 1) + ' / ' + A.list.length + ' : champion de l’' + b.uname + ' !', '#ffc933');
  }
  function maraCleared() {
    A.idx++;
    if (A.idx < A.list.length) { toast('✅ Champion vaincu ! Le suivant arrive dans 3 s…', '#7ee0a1'); A.pause = 3; S.hp = Math.min(maxHp(), S.hp + maxHp() * 0.25); return; }
    const c = C(), time = Math.round(A.t), rec = !c.maraBest || time < c.maraBest, daily = c.maraDay !== DAY();
    if (rec) c.maraBest = time; c.maraWins = (c.maraWins || 0) + 1;
    let g = 4000 + lvl() * 150; if (!daily) g = Math.round(g * 0.25); else c.maraDay = DAY();
    addGold(g); gainXp(Math.round(xpNeed() * (daily ? 0.4 : 0.1))); if (daily) potions(3, 2);
    let extra = ''; if (daily && Math.random() < 0.15) { anyEgg(false); extra = ' · un œuf'; }
    A.on = false; clearMobs(A.mobs); hud(null); arEnd('fini');
    toast('🏆 Marathon fini en ' + mmss(time) + (rec ? ' (record !)' : '') + ' · +' + fmt(g) + ' $' + (daily ? ' · 3 potions · 2 potions de mana' : ' (prime du jour déjà prise)') + extra, '#ffc933');
    sfx('chest', 0.3); persist(); refreshHud(true); achCheck();
  }

  function arTick(dt) {
    if (!A.on) return;
    if (worldId !== AR_ID) { arEnd(null); return; }
    if (player.dying) return;
    if (A.mode === 'marathon') A.t += dt;
    if (A.pause > 0) {
      A.pause -= dt;
      if (A.pause <= 0) { if (A.mode === 'infini') infFloor(); else if (A.mode === 'survie') survWave(); else maraNext(); }
      arHud(); return;
    }
    A.mobs = A.mobs.filter(e => !e.dead && enemies.includes(e));
    if (A.mode === 'survie') {
      A.next -= dt;
      if (!A.mobs.length || A.next <= 0) { A.wave++; if (!A.mobs.length) { A.pause = 2; toast('✅ Vague finie ! La suivante arrive…', '#7ee0a1'); } else survWave(); }
    } else if (!A.mobs.length) { if (A.mode === 'infini') infCleared(); else maraCleared(); }
    arHud();
  }
  function arHud() {
    if (!A.on) return;
    let h = '';
    if (A.mode === 'infini') h = '🌀 Étage ' + A.floor + (A.floor % 5 === 0 ? ' 👑' : '') + ' · record ' + (C().infBest || 0);
    if (A.mode === 'survie') h = '🛡️ Vague ' + A.wave + ' · ' + A.kills + ' monstres · score ' + ((A.wave - 1) + A.kills) + ' · prochaine vague ' + Math.max(0, Math.ceil(A.next)) + ' s';
    if (A.mode === 'marathon') h = '🏃 Boss ' + Math.min(A.idx + 1, A.list.length) + ' / ' + A.list.length + ' · ⏱️ ' + mmss(A.t) + (C().maraBest ? ' · record ' + mmss(C().maraBest) : '');
    if (A.pause > 0) h += ' · suite dans ' + Math.ceil(A.pause) + ' s';
    hud(h + ' · ' + A.mobs.length + ' 👾', '#ff8a3d');
  }

  PANELS.combat2_arene = {title: () => '⚔️ Arène des Champions', html: () => {
    const c = C();
    let h = '<small>Trois défis pour les vrais guerriers. Les monstres sont à <b>ton niveau</b>. Si ta vie tombe à zéro ici, tu sors de l’arène <b>sans rien perdre</b>.</small>';
    h += '<div class="item"><b>🌀 Donjon infini (/infini)</b><small>Des étages sans fin, de plus en plus durs. Un mini-boss tous les 5 étages. Chaque étage fini donne de l’argent (étage 1 : ' + fmt(infGold(1)) + ' $). Record : étage ' + (c.infBest || 0) + ' · étages finis : ' + (c.floors || 0) + '</small></div>';
    h += '<div class="item"><b>🛡️ Mode survie (/survie)</b><small>Des vagues sans fin jusqu’à ce que tu tombes (une nouvelle vague arrive toutes les 30 s au plus tard). Score = vagues + monstres vaincus. Récompense selon ton score. Record : ' + (c.survBest || 0) + ' points</small></div>';
    h += '<div class="item"><b>🏃 Marathon des boss (/marathon)</b><small>Le champion de chaque univers, l’un après l’autre (' + maraList().length + ' boss). Va le plus vite possible ! Une grosse prime par jour (' + fmt(4000 + lvl() * 150) + ' $). Meilleur temps : ' + (c.maraBest ? mmss(c.maraBest) : 'aucun') + ' · ' + (c.maraDay === DAY() ? 'prime du jour prise' : 'prime du jour disponible') + '</small></div>';
    h += '<div class="row" style="gap:6px;flex-wrap:wrap">';
    if (A.on && worldId === AR_ID) h += '<button class="btn red" data-act="combat2_stop">Arrêter ' + MODES[A.mode] + '</button>';
    else Object.keys(MODES).forEach(k => { h += '<button class="btn green" data-act="combat2_go" data-k="' + k + '">' + MODES[k] + '</button>'; });
    if (worldId === AR_ID) h += '<button class="btn alt" data-act="combat2_out">Sortir de l’arène</button>';
    return h + '</div>';
  }};
  ACTS.combat2_go = b => arEnter(b.dataset.k);
  ACTS.combat2_stop = () => { closePanel(); arEnd('sortie'); };
  ACTS.combat2_out = () => { closePanel(); arExit(); };

  /* =========================================================
     BOSS SECRETS : 3 pierres-indices par univers
     ========================================================= */
  const SB_TITLES = {origine: 'Gardien des Origines', abyssal: 'Seigneur des Abysses', sable: 'Roi des Sables', celeste: 'Prince du Ciel', cosmos: 'Voyageur des Étoiles', info: 'Maître du Code', arcane: 'Archimage secret'};
  const sbTitle = u => SB_TITLES[u] || ('Vainqueur secret · ' + (UNIVERSES[u] ? UNIVERSES[u].name : u));
  const uWorlds = u => { const U = UNIVERSES[u]; if (!U) return []; return [attrIsle(U.hub)].concat(U.portals || []).filter(k => WORLDS[k] && !WORLDS[k].interior); };
  function sbBossWorld(u) {
    const U = UNIVERSES[u]; if (!U) return null;
    const ws = (U.portals || []).filter(k => WORLDS[k] && WORLDS[k].enemies && WORLDS[k].enemies.length);
    if (!ws.length) return null;
    return ws[strHash('c2boss' + u) % ws.length];
  }
  function sbClueWorld(u, i) {
    const bw = sbBossWorld(u), ws = uWorlds(u).filter(k => k !== bw);
    if (!ws.length) return bw;
    return ws[(strHash('c2clue' + u) + i) % ws.length];
  }
  const sbKind = u => { const w = WORLDS[sbBossWorld(u)]; return w.enemies[strHash('c2k' + u) % w.enemies.length]; };
  const sbUnis = () => Object.keys(UNIVERSES).filter(u => sbBossWorld(u));
  const clues = u => { const c = C(); if (!Array.isArray(c.cl[u])) c.cl[u] = []; return c.cl[u]; };
  const sbRec = u => { const c = C(); if (!c.sb[u] || typeof c.sb[u] !== 'object') c.sb[u] = {n: 0, day: -1}; return c.sb[u]; };
  const sbReady = u => clues(u).length >= 3 && sbRec(u).day !== DAY();
  const SB = {e: null};

  function placeClue(u, i) {
    const r = rng(strHash('c2pos' + u + i)), d0 = W.depart && depSpot('indice'), p = d0 || freeSpot(r, 8, Math.max(10, R - 6), [{x: 0, z: 0, r: 7}]);
    const g = new THREE.Group(); g.position.set(p.x, hAt(p.x, p.z), p.z); worldGroup.add(g);
    const st = B(0.9, 1.3, 0.7, 0x6a7dbf); st.position.y = 0.65; st.rotation.y = 0.4; g.add(st);
    const gl = glowSprite(0x7fe7ff, 2.6); gl.position.y = 1.2; g.add(gl);
    animated.push(t => { gl.scale.setScalar(2.2 + Math.sin(t * 3 + i) * 0.6); st.rotation.y = 0.4 + Math.sin(t + i) * 0.1; });
    colliders.push({x: p.x, z: p.z, r: 0.8});
    const L = addLabel(g, 2.2, '✨ Pierre-indice', 'portal');
    const it = {pos: new THREE.Vector3(p.x, 0, p.z), r: 2.4, label: 'Lire la pierre-indice (E)', action: () => {
      const cl = clues(u); if (cl.includes(i)) return;
      cl.push(i); persist();
      const ix = interactables.indexOf(it); if (ix >= 0) interactables.splice(ix, 1);
      L.el.remove(); const li = labels.indexOf(L); if (li >= 0) labels.splice(li, 1); if (g.parent) g.parent.remove(g);
      sparks(new THREE.Vector3(p.x, 1, p.z), 0x7fe7ff, 18, 0.5); sfx('magic');
      const left = 3 - cl.length;
      if (left > 0) toast('✨ Pierre-indice ' + cl.length + ' / 3 (' + UNIVERSES[u].name + ') : « Un gardien secret dort dans cet univers… encore ' + left + ' pierre' + (left > 1 ? 's' : '') + ' ! »', '#7fe7ff');
      else toast('✨ Les 3 pierres brillent ! Le boss secret t’attend dans : ' + WORLDS[sbBossWorld(u)].name + ' !', '#ffc933');
      achCheck(); rerender();
    }};
    interactables.push(it);
  }
  function sbSpawn(u) {
    if (SB.e && !SB.e.dead && enemies.includes(SB.e)) return;
    const kind = sbKind(u);
    const r = rng(strHash('c2b' + u + DAY())), p = freeSpot(r, 12, Math.max(14, R - 8), [{x: 0, z: 0, r: 10}]);
    const e = bigBoss(kind, '🌟 Boss secret · ' + (ENEMIES[kind] ? ENEMIES[kind].name : kind), 15, 1.3, p.x, p.z, 2.1);
    if (!e) return; e.c2secret = u; SB.e = e; camShake = Math.max(camShake, 0.5); sfx('heavy', 0.3);
    toast('🌟 Le boss secret de l’' + UNIVERSES[u].name + ' est apparu dans ce monde !', '#ffc933');
  }
  function sbWin(u) {
    const R0 = sbRec(u), first = !R0.n; R0.n++; R0.day = DAY();
    const g = (first ? 8000 : 4000) + lvl() * (first ? 250 : 120); addGold(g); potions(3, 2); gainXp(Math.round(xpNeed() * 0.5));
    let extra = '';
    if (giveT(sbTitle(u))) extra += ' · titre « ' + sbTitle(u) + ' »';
    if (Math.random() < (first ? 0.4 : 0.1)) { eggGive(PET_UNI[u] ? u : 'origine', true); extra += ' · un œuf doré !'; }
    C().sbKills = (C().sbKills || 0) + 1;
    toast('🌟 Boss secret vaincu ! +' + fmt(g) + ' $ · 3 potions · 2 potions de mana' + extra + ' (il reviendra demain)', '#ffc933');
    sfx('chest', 0.3); persist(); refreshHud(true); achCheck();
  }
  PANELS.combat2_secrets = {title: () => '🌟 Boss secrets', html: () => {
    let h = '<small>Chaque univers cache un <b>boss secret</b>. Trouve les <b>3 pierres-indices</b> qui brillent en bleu dans les mondes de cet univers : le boss apparaît alors dans un de ses mondes (une fois par jour). Récompense : de l’argent, un <b>titre unique</b> et peut-être un <b>œuf doré</b> !</small>';
    const parts = {ici: '', reste: '', faits: ''}, ici = W && W.uni; for (const u of sbUnis()) {
      const cl = clues(u), r = sbRec(u), bw = WORLDS[sbBossWorld(u)];
      let where = '';
      if (cl.length >= 3) where = 'Le boss t’attend dans : <b>' + esc(bw.name) + '</b>' + (r.day === DAY() ? ' (déjà vaincu aujourd’hui, reviens demain)' : '');
      else { const miss = [0, 1, 2].filter(i => !cl.includes(i)).map(i => WORLDS[sbClueWorld(u, i)].name); where = 'Pierres à trouver dans : ' + esc([...new Set(miss)].join(', ')); }
      parts[u === ici ? 'ici' : r.n ? 'faits' : 'reste'] += '<div class="item boss249' + (r.n ? '' : ' non') + '">' + K2.monPic(sbKind(u)) + '<b>' + (r.n ? '✅ ' : '❓ ') + esc(UNIVERSES[u].name) + '</b><span class="pi249">' + [0, 1, 2].map(i => '<i class="' + (cl.includes(i) ? 'ok' : '') + '"></i>').join('') + '</span><b>' + (r.n ? esc(ENEMIES[sbKind(u)].name) + ' · ' : '') + 'pierres ' + Math.min(3, cl.length) + ' / 3</b><small>' + where + ' · Victoires : ' + r.n + (r.n ? ' · titre « ' + esc(sbTitle(u)) + ' »' : '') + '</small></div>';
    }
    const nb = t => t.split('boss249').length - 1; if (parts.ici) h += '<b>📍 Dans l’univers où tu es</b>' + parts.ici; if (parts.reste) h += K2.fold('secrets:reste', '❓ À trouver (' + nb(parts.reste) + ')', parts.reste, !parts.ici); if (parts.faits) h += K2.fold('secrets:faits', '✅ Déjà battus (' + nb(parts.faits) + ')', parts.faits, false);
    return h + K2.fold('secrets:titres', '🏅 Tes titres', titlesHtml(), false);
  }};
  HOOK.kill.push(e => { if (e && e.c2secret) { const u = e.c2secret; e.c2secret = null; sbWin(u); } });

  /* =========================================================
     MONSTRE NOMADE : change de monde toutes les heures
     ========================================================= */
  const NOM = {e: null, slot: -1};
  function nomWorlds() {
    return Object.keys(WORLDS).filter(k => { const w = WORLDS[k]; return w.enemies && w.enemies.length && w.lvl && !w.arena && !w.boss && !w.tower && !w.interior && UNIVERSES[w.uni] && (w.req || 1) <= lvl(); }).sort();
  }
  function nomWorld(slot) { const L = nomWorlds(); if (!L.length) return null; return L[Math.floor(rng(slot * 7331 + 17)() * L.length)]; }
  function nomSpawn(slot) {
    if (NOM.e && !NOM.e.dead && enemies.includes(NOM.e)) return;
    const kinds = W.enemies.filter(k => ENEMIES[k] && !ENEMIES[k].boss); if (!kinds.length) return;
    const r = rng(slot * 3119 + 5), p = freeSpot(r, 10, Math.max(12, R - 6), [{x: 0, z: 0, r: 8}]);
    const e = bigBoss(pick(kinds, r), '✨ Nomade doré', 6, 1.1, p.x, p.z, 1.5); if (!e) return;
    try { goldify(e.g); } catch (er) { /* pas grave */ }
    e.c2nomade = slot; NOM.e = e; NOM.slot = slot;
    toast('✨ Le Nomade doré se promène dans ce monde ! Trouve-le avant qu’il reparte…', '#ffd84a');
  }
  function nomRemove() { const e = NOM.e; NOM.e = null; if (!e || e.dead) return; enemySilentDeath(e, 1e9); e.g.visible = false; if (e.label) e.label.el.style.display = 'none'; }
  let nomT = 0;
  function nomTick(dt) {
    nomT -= dt; if (nomT > 0) return; nomT = 3;
    const slot = HOUR();
    if (NOM.e && NOM.slot !== slot) { nomRemove(); if (!NOM.e) toast('✨ Le Nomade doré est parti vers un autre monde…', '#ffd84a'); }
    if (C().nom !== slot && nomWorld(slot) === worldId && !player.dying) nomSpawn(slot);
  }
  function nomHint() {
    const slot = HOUR(), k = nomWorld(slot);
    if (!k) return 'Le Nomade se cache dans un monde que tu ne peux pas encore visiter. Monte de niveau !';
    const w = WORLDS[k], nm = String(w.name), first = nm.replace(/^(Les |Le |La |L’|L')/, '').charAt(0).toUpperCase();
    let h = 'Il se promène dans l’<b>' + esc(UNIVERSES[w.uni].name) + '</b>, dans un monde dont le nom commence par « <b>' + esc(first) + '</b> »';
    if (w.ore && ORES[w.ore]) h += ', où l’on trouve du <b>' + esc(ORES[w.ore].name) + '</b>';
    if (w.lvl) h += ' (monstres niveau ' + w.lvl[0] + ' à ' + w.lvl[1] + ')';
    return h + '.';
  }
  PANELS.combat2_nomade = {title: () => '✨ Monstre nomade', html: () => {
    const slot = HOUR(), done = C().nom === slot, left = 60 - Math.floor((srvNow() % 3600000) / 60000);
    let h = '<small>Le <b>Nomade doré</b> change de monde <b>toutes les heures</b>. Il n’apparaît que dans ce monde-là. Bats-le pour gagner une belle récompense (une fois par heure).</small>';
    h += '<div class="item"><b>🔎 Devinette</b><small>' + nomHint() + '</small></div>';
    h += '<div class="item"><b>⏱️ Il part dans ' + left + ' min</b><small>' + (done ? '✅ Tu l’as déjà battu cette heure-ci. Reviens à la prochaine heure !' : 'Récompense : ' + fmt(1500 + lvl() * 60) + ' $, des potions et parfois un œuf.') + ' · Nomades battus : ' + (C().nomKills || 0) + '</small></div>';
    return h;
  }};
  HOOK.kill.push(e => {
    if (!e || e.c2nomade == null) return;
    const slot = e.c2nomade; e.c2nomade = null; NOM.e = null;
    const c = C(); if (c.nom === slot) return; c.nom = slot; c.nomKills = (c.nomKills || 0) + 1;
    const g = 1500 + lvl() * 60; addGold(g); potions(2, 1); gainXp(Math.round(xpNeed() * 0.15));
    let extra = ''; if (Math.random() < 0.15) { anyEgg(Math.random() < 0.2); extra = ' · un œuf'; }
    toast('✨ Nomade doré vaincu ! +' + fmt(g) + ' $ · 2 potions · 1 potion de mana' + extra, '#ffd84a');
    sfx('chest', 0.3); persist(); refreshHud(true); achCheck();
  });

  /* =========================================================
     ARMES QUI GRANDISSENT
     ========================================================= */
  const STAGES = [['Normale', 0, '#c8d0e0'], ['Aguerrie', 50, '#7ee0a1'], ['Héroïque', 200, '#7fb8ff'], ['Épique', 600, '#c48cff'], ['Légendaire', 1500, '#ffc933']];
  const wxp = id => Math.max(0, +C().wxp[id] || 0);
  const stageOf = id => { const x = wxp(id); let s = 0; STAGES.forEach((st, i) => { if (x >= st[1]) s = i; }); return s; };
  window.stageArme = stageOf; /* l'allure de l'arme suit son étape (z218) */
  function addWxp(id, n) {
    if (!id || !WEAPONS[id]) return;
    const before = stageOf(id); C().wxp[id] = wxp(id) + n; const after = stageOf(id);
    if (after > before) {
      const st = STAGES[after]; toast('⚔️ Ton arme ' + WEAPONS[id].name + ' devient ' + st[0] + ' ! (+' + after * 6 + ' % de dégâts)', st[2]);
      sfx('level', 0.2); sparks(player.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffc933, 16, 0.4); if (id === curWeaponId()) equip(); achCheck();
    }
  }
  HOOK.hit.push((e, wid) => (wid && WEAPONS[wid] ? 1 + stageOf(wid) * 0.06 : 1));
  HOOK.kill.push(e => {
    if (!e) return;
    const big = e.c2secret || e.c2nomade != null || (e.def && (e.def.boss || e.def.miniboss));
    addWxp(curWeaponId(), big ? 10 : 1);
  });
  PANELS.combat2_armes = {title: () => '⚔️ Armes qui grandissent', html: () => {
    let h = '<small>Ton arme en main gagne de l’expérience à chaque monstre vaincu (10 pour un boss). Elle passe par 5 étapes : ' + STAGES.map(s => s[0]).join(' → ') + '. Chaque étape donne <b>+6 % de dégâts</b>.</small>';
    const ids = [...new Set((S.weapons || []).filter(id => WEAPONS[id]))];
    ids.sort((a, b) => wxp(b) - wxp(a));
    for (const id of ids) {
      const s = stageOf(id), st = STAGES[s], nx = STAGES[s + 1], x = wxp(id), cur = id === curWeaponId();
      h += '<div class="item"><b>' + (cur ? '✋ ' : '') + esc(WEAPONS[id].name) + ' · <span style="color:' + st[2] + '">' + st[0] + '</span></b><small>+' + s * 6 + ' % de dégâts · ' + fmt(x) + ' XP' + (nx ? ' · prochaine étape (' + nx[0] + ') à ' + fmt(nx[1]) + ' XP' : ' · étape maximale !') + '</small></div>';
    }
    if (!ids.length) h += '<div class="item"><small>Tu n’as pas encore d’arme.</small></div>';
    return h;
  }};

  /* =========================================================
     SORTS COMBINÉS
     ========================================================= */
  const ELEM = {feu: ['🔥', 'Feu', 0xff6a2a], glace: ['❄️', 'Glace', 0x9fe8ff], foudre: ['⚡', 'Foudre', 0xfff06a], vent: ['🌪️', 'Vent', 0xc8ffd8], terre: ['🪨', 'Terre', 0xb08050]};
  const EK = Object.keys(ELEM);
  const SPELLS = {
    'feu+glace': {n: 'Vapeur brûlante', fx: ['burn', 'slow'], m: 1.5, r: 6},
    'feu+foudre': {n: 'Plasma', fx: ['burn'], m: 1.9, r: 5, beam: 5},
    'feu+vent': {n: 'Tornade de feu', fx: ['burn', 'push'], m: 1.5, r: 7},
    'feu+terre': {n: 'Pluie de météores', fx: ['burn', 'root'], m: 1.8, r: 6, rocks: 1},
    'foudre+glace': {n: 'Orage de grêle', fx: ['slow', 'blind'], m: 1.6, r: 7, beam: 3},
    'glace+vent': {n: 'Blizzard', fx: ['slow'], m: 1.4, r: 9},
    'glace+terre': {n: 'Prison de glace', fx: ['root'], m: 1.5, r: 6},
    'foudre+vent': {n: 'Tempête électrique', fx: ['blind', 'push'], m: 1.6, r: 8, beam: 4},
    'foudre+terre': {n: 'Séisme électrique', fx: ['root', 'blind'], m: 1.6, r: 7, beam: 2, rocks: 1},
    'terre+vent': {n: 'Tempête de sable', fx: ['blind', 'push'], m: 1.4, r: 8, rocks: 1}
  };
  const FXN = {burn: 'brûle', slow: 'ralentit', root: 'immobilise', blind: 'aveugle', push: 'repousse'};
  const spKey = (a, b) => [a, b].sort().join('+');
  const curSpell = () => { const s = C().sort; return Array.isArray(s) && s.length === 2 && SPELLS[spKey(s[0], s[1])] ? spKey(s[0], s[1]) : null; };
  const spCost = () => Math.round((50 + lvl() * 6) * 0.25);
  const SPC = {cd: 0};
  const SP_CD = 6;
  function castSpell() {
    if (!running || voyage || player.dying || S.hp <= 0 || panelOpen || mgOpen) return;
    const key = curSpell();
    if (!key) { openPanel('combat2_sorts'); toast('Choisis d’abord 2 éléments pour ton sort combiné', '#c9bfff'); return; }
    if (SPC.cd > 0) { dmgNum(player.pos, 'Sort : encore ' + Math.ceil(SPC.cd) + ' s', '#c8d0e0', 2.4); return; }
    const cost = spCost(), inf = typeof manaOn === 'function' && manaOn();
    if (!inf && S.mana < cost) { toast('Pas assez de mana (' + cost + ' nécessaires) : prends une potion de mana (U)', '#7b9bff'); sfx('error'); return; }
    if (!inf) S.mana -= cost;
    SPC.cd = SP_CD;
    const sp = SPELLS[key], [a, b] = key.split('+'), c1 = ELEM[a][2], c2 = ELEM[b][2];
    const rot = player.rot || 0, cx = player.pos.x + Math.sin(rot) * 4, cz = player.pos.z + Math.cos(rot) * 4;
    /* effets visuels */
    spRing(cx, cz, sp.r, c1, 0.5); spRing(cx, cz, sp.r * 0.6, c2, 0.4);
    for (let i = 0; i < 10; i++) { const q = Math.random() * 6.28, d = Math.random() * sp.r; puff(cx + Math.cos(q) * d, cz + Math.sin(q) * d, i % 2 ? c1 : c2); }
    sparks(new THREE.Vector3(cx, 1, cz), c1, 18, 0.6); sparks(new THREE.Vector3(cx, 1, cz), c2, 14, 1.2);
    for (let i = 0; i < (sp.beam || 0); i++) { const q = Math.random() * 6.28, d = Math.random() * sp.r; spBeam(cx + Math.cos(q) * d, cz + Math.sin(q) * d, ELEM.foudre[2]); }
    if (sp.rocks) for (let i = 0; i < 5; i++) { const q = Math.random() * 6.28, d = Math.random() * sp.r; sparks(new THREE.Vector3(cx + Math.cos(q) * d, 0.3, cz + Math.sin(q) * d), ELEM.terre[2], 6, 0.2); }
    const fl = glowSprite(c1, sp.r * 1.2); fl.position.set(cx, 1, cz); scene.add(fl);
    fxs.push({mesh: fl, mat: fl.material, life: 0.4, max: 0.4, upd: q => { fl.material.opacity = 1 - q; fl.scale.setScalar(sp.r * (1 + q)); }});
    if (sp.fx.includes('push')) shockPush(cx, cz, sp.r, {force: 16});
    camShake = Math.max(camShake, 0.25); sfx('magic', 0.15);
    dmgNum(player.pos, ELEM[a][0] + ELEM[b][0] + ' ' + sp.n, '#ffe27a', 2.8);
    /* dégâts de zone */
    const dmg = (typeof spBase === 'function' ? spBase() : 25 + lvl() * 9) * sp.m;
    let n = 0;
    for (const e of enemies.slice()) {
      if (e.dead || e.tame) continue;
      const dx = e.pos.x - cx, dz = e.pos.z - cz, d = Math.hypot(dx, dz);
      if (d > sp.r + 0.6 * (e.def.size || 1)) continue;
      const dir = new THREE.Vector3(dx, 0, dz); if (dir.lengthSq() < 0.001) dir.set(Math.sin(rot), 0, Math.cos(rot)); dir.normalize();
      spHit(e, dmg, sp.fx[0] === 'push' ? 'push' : sp.fx[0], dir);
      if (!e.dead) sp.fx.forEach(f => { if (f === 'burn') e.burn = 3; if (f === 'slow') e.slow = 3; if (f === 'root') e.root = 2; if (f === 'blind') e.blind = 4; });
      n++;
    }
    const c = C(); c.casts = (c.casts || 0) + 1;
    refreshHud(); if (n) achCheck();
  }
  PANELS.combat2_sorts = {title: () => '🔮 Sorts combinés', html: () => {
    const s = Array.isArray(C().sort) ? C().sort : [], key = curSpell();
    let h = '<small>Choisis <b>2 éléments</b> : ils se combinent en un sort de zone. Lance-le avec la touche <b>L</b> (ou le bouton Sort sur mobile). Coût : <b>' + spCost() + ' mana</b>, recharge ' + SP_CD + ' s. Les dégâts grandissent avec ton niveau.</small>';
    h += '<div class="item"><b>Ton sort : ' + (key ? SPELLS[key].n + ' (' + key.split('+').map(k => ELEM[k][0] + ' ' + ELEM[k][1]).join(' + ') + ')' : 'aucun') + '</b><small>' + (key ? 'Il ' + SPELLS[key].fx.map(f => FXN[f]).join(' et ') + ' les monstres dans un rayon de ' + SPELLS[key].r + ' m.' : 'Clique sur deux éléments.') + '</small></div>';
    h += '<div class="row" style="gap:6px;flex-wrap:wrap">';
    EK.forEach(k => { h += '<button class="btn ' + (s.includes(k) ? 'green' : 'alt') + '" data-act="combat2_elem" data-k="' + k + '">' + ELEM[k][0] + ' ' + ELEM[k][1] + '</button>'; });
    h += '</div><div class="bgrid">';
    for (const k of Object.keys(SPELLS)) {
      const sp = SPELLS[k];
      h += '<div class="item"><b>' + k.split('+').map(x => ELEM[x][0]).join('') + ' ' + sp.n + (k === key ? ' ✅' : '') + '</b><small>×' + sp.m + ' dégâts · rayon ' + sp.r + ' m · ' + sp.fx.map(f => FXN[f]).join(', ') + '</small></div>';
    }
    return h + '</div><div class="item"><small>Sorts lancés : ' + (C().casts || 0) + '</small></div>';
  }};
  ACTS.combat2_elem = b => {
    const k = b.dataset.k; if (!ELEM[k]) return;
    const c = C(); let s = Array.isArray(c.sort) ? c.sort.filter(x => ELEM[x]) : [];
    if (s.includes(k)) s = s.filter(x => x !== k); else { s.push(k); if (s.length > 2) s.shift(); }
    c.sort = s; persist(); sfx('click');
    if (curSpell()) toast('🔮 Nouveau sort : ' + SPELLS[curSpell()].n + ' (touche L)', '#c9bfff');
    rerender();
  };
  HOOK.key.push(k => { if (k === 'l') { castSpell(); return true; } return false; });

  /* bouton mobile (comme la roulade et la parade) */
  let mob2 = null, mobT = 0;
  function makeMobile() {
    if (!IS_TOUCH || mob2) return;
    mob2 = document.createElement('button');
    mob2.className = 'pe'; mob2.textContent = 'Sort';
    mob2.style.cssText = 'position:fixed;right:212px;bottom:310px;display:none;width:56px;height:56px;border-radius:50%;border:3px solid var(--ink,#222);box-shadow:0 4px 0 var(--ink,#222);background:#e4c8ff;font-family:inherit;font-weight:700;font-size:11px;color:var(--ink,#222);padding:0;touch-action:none;z-index:7;pointer-events:auto';
    mob2.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); castSpell(); });
    mob2.addEventListener('touchstart', ev => ev.stopPropagation(), {passive: true});
    document.body.appendChild(mob2);
  }
  function mobTick(dt) {
    if (!IS_TOUCH) return;
    makeMobile(); if (!mob2) return;
    const show = running && !voyage && !panelOpen && !document.body.classList.contains('chatting') && !!curSpell();
    mob2.style.display = show ? 'block' : 'none';
    if (!show) return;
    mob2.style.opacity = SPC.cd > 0 ? '0.5' : '1';
    mobT -= dt; if (mobT > 0) return; mobT = 1;
    const mb = document.getElementById('mbtns');
    if (mb) { const r = mb.getBoundingClientRect(); if (r.height > 0) mob2.style.bottom = Math.max(100, Math.round(innerHeight - r.top + 8)) + 'px'; }
  }

  /* =========================================================
     Branchements au jeu
     ========================================================= */
  HOOK.kill.push(e => { if (e && A.on && A.mobs.includes(e)) A.kills++; });
  HOOK.world.push(id => {
    SB.e = null; NOM.e = null;
    if (!S || !W) return;
    try {
      for (const u of sbUnis()) {
        const cl = clues(u);
        for (let i = 0; i < 3; i++) if (!cl.includes(i) && sbClueWorld(u, i) === id) placeClue(u, i);
        if (sbBossWorld(u) === id && sbReady(u)) { const wg = worldGroup; setTimeout(() => { if (worldId === id && worldGroup === wg) sbSpawn(u); }, 1200); }
      }
    } catch (er) { console.warn('combat2 boss secrets', er); }
    nomT = 1.5;
  });
  HOOK.tick.push(dt => {
    if (!S) return;
    SPC.cd -= dt; arTick(dt); nomTick(dt); mobTick(dt);
  });

  /* ---------- commandes ---------- */
  CMDS['/infini'] = () => openPanel('combat2_arene');
  CMDS['/survie'] = () => openPanel('combat2_arene');
  CMDS['/marathon'] = () => openPanel('combat2_arene');
  CMDS['/arene2'] = () => openPanel('combat2_arene');
  CMDS['/bosssecrets'] = () => openPanel('combat2_secrets');
  CMDS['/bosssecret'] = CMDS['/bosssecrets'];
  CMDS['/armes'] = () => openPanel('combat2_armes');
  CMDS['/sorts'] = () => openPanel('combat2_sorts');
  CMDS['/sort'] = CMDS['/sorts'];
  CMDS['/nomade'] = () => openPanel('combat2_nomade');
  CMDS['/areneok'] = () => {
    if (!adm()) return;
    if (!A.on) { log('Aucun défi en cours dans l’arène.', '#ff9a8b'); return; }
    A.mobs.slice().forEach(e => { if (!e.dead) killEnemy(e); }); log('Arène : monstres de la vague vaincus.', '#7ee0a1');
  };
  CMDS['/indicesok'] = () => {
    if (!adm()) return;
    const u = W && W.uni && sbBossWorld(W.uni) ? W.uni : 'origine';
    clues(u).splice(0, 3, 0, 1, 2); sbRec(u).day = -1; persist();
    log('Boss secret : 3 pierres trouvées pour ' + UNIVERSES[u].name + '. Va dans ' + WORLDS[sbBossWorld(u)].name + '.', '#7ee0a1');
    if (worldId === sbBossWorld(u)) sbSpawn(u);
  };
  CMDS['/nomadeici'] = () => {
    if (!adm()) return;
    if (!W || !W.enemies || !W.enemies.length) { log('Il faut un monde avec des monstres.', '#ff9a8b'); return; }
    C().nom = -1; nomSpawn(HOUR()); log('Nomade doré placé ici (test).', '#7ee0a1');
  };
  CMDS['/armexp'] = rest => {
    if (!adm()) return;
    const n = Math.max(1, Math.min(5000, parseInt(rest, 10) || 500));
    addWxp(curWeaponId(), n); persist(); log('+' + n + ' XP pour ton arme en main (test).', '#7ee0a1');
  };
  CMDS['/sortok'] = () => { if (!adm()) return; SPC.cd = 0; S.mana = maxMana(); refreshHud(true); log('Sort rechargé, mana plein (test).', '#7ee0a1'); };

  /* ---------- objets à donner (admin) ---------- */
  GIFT_KINDS.combat2_armexp = {label: '⚔️ XP d’arme (par 10)', max: 100, list: () => [...new Set((S.weapons || []).filter(id => WEAPONS[id]))].map(id => [id, WEAPONS[id].name]), name: id => '⚔️ 10 XP d’arme : ' + (WEAPONS[id] ? WEAPONS[id].name : id), give: (id, n) => { if (!WEAPONS[id]) return; C().wxp[id] = wxp(id) + n * 10; }};

  /* ---------- aide, activités, tutoriel, succès ---------- */
  HELP_EXTRA.push('<div class="item"><b>🌀 Donjon infini (/infini)</b><small>Dans l’Arène des Champions : des étages sans fin, de plus en plus durs, un mini-boss tous les 5 étages et de l’argent à chaque étage. Ton meilleur étage est gardé. Sors par la porte, ou si ta vie tombe à zéro (tu ne perds rien).</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🌟 Boss secrets (/bosssecrets)</b><small>Chaque univers cache 3 pierres-indices bleues dans ses mondes. Trouve-les toutes : un boss secret apparaît dans un monde de cet univers (une fois par jour). Il donne de l’argent, un titre unique et peut-être un œuf doré.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>⚔️ Armes qui grandissent (/armes)</b><small>L’arme que tu tiens gagne de l’expérience à chaque monstre vaincu. 5 étapes : Normale, Aguerrie, Héroïque, Épique, Légendaire. Chaque étape : +6 % de dégâts.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🔮 Sorts combinés (/sorts)</b><small>Choisis 2 éléments parmi feu, glace, foudre, vent et terre : 10 sorts possibles ! Touche L (ou bouton Sort sur mobile) : un sort de zone qui brûle, ralentit, immobilise, aveugle ou repousse. Il coûte du mana et se recharge en 6 s.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🛡️ Mode survie (/survie)</b><small>Des vagues de monstres sans fin jusqu’à ce que tu tombes. Score = vagues + monstres vaincus. Plus ton score est grand, plus la récompense est belle.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>✨ Monstre nomade (/nomade)</b><small>Le Nomade doré change de monde toutes les heures. Tape /nomade pour une devinette qui t’aide à le trouver. Une récompense par heure.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🏃 Marathon des boss (/marathon)</b><small>Le champion de chaque univers, l’un après l’autre, le plus vite possible. Ton meilleur temps est gardé et une grosse prime t’attend chaque jour.</small></div>');
  AIDE_EXTRA.push('🌀 Donjon infini (/infini) : des étages sans fin, un mini-boss tous les 5 étages');
  AIDE_EXTRA.push('🌟 Boss secrets (/bosssecrets) : 3 pierres-indices par univers réveillent un boss caché');
  AIDE_EXTRA.push('⚔️ Armes qui grandissent (/armes) : ton arme monte de Normale à Légendaire en battant des monstres');
  AIDE_EXTRA.push('🔮 Sorts combinés (/sorts) : 2 éléments = 1 sort de zone, touche L');
  AIDE_EXTRA.push('🛡️ Mode survie (/survie) : tiens le plus longtemps possible contre des vagues sans fin');
  AIDE_EXTRA.push('✨ Monstre nomade (/nomade) : un monstre doré qui change de monde toutes les heures');
  AIDE_EXTRA.push('🏃 Marathon des boss (/marathon) : un boss par univers, bats ton meilleur temps');
  ACT_INFO['/infini'] = ['combat', '🌀 Donjon infini', 'Des étages de monstres sans fin, de plus en plus durs, avec un mini-boss tous les 5 étages. Chaque étage fini rapporte de l’argent et ton record est gardé.'];
  ACT_INFO['/bosssecrets'] = ['combat', '🌟 Boss secrets', 'Trouve les 3 pierres-indices bleues d’un univers pour réveiller son boss secret. Il donne un titre unique et parfois un œuf doré.'];
  ACT_INFO['/armes'] = ['combat', '⚔️ Armes qui grandissent', 'Ton arme gagne de l’expérience quand tu bats des monstres et devient Aguerrie, Héroïque, Épique puis Légendaire : +6 % de dégâts à chaque étape.'];
  ACT_INFO['/sorts'] = ['combat', '🔮 Sorts combinés', 'Mélange 2 éléments (feu, glace, foudre, vent, terre) pour créer un sort de zone. Lance-le avec la touche L.'];
  ACT_INFO['/survie'] = ['combat', '🛡️ Mode survie', 'Des vagues de monstres sans fin. Tiens le plus longtemps possible : ton score donne ta récompense.'];
  ACT_INFO['/nomade'] = ['combat', '✨ Monstre nomade', 'Un monstre doré change de monde toutes les heures. Une devinette t’aide à le trouver. Une récompense par heure.'];
  ACT_INFO['/marathon'] = ['combat', '🏃 Marathon des boss', 'Bats le champion de chaque univers l’un après l’autre, le plus vite possible. Une prime par jour.'];
  ACTIVITIES.push(['🌀 Donjon infini', '/infini'], ['🌟 Boss secrets', '/bosssecrets'], ['⚔️ Armes qui grandissent', '/armes'], ['🔮 Sorts combinés', '/sorts'], ['🛡️ Mode survie', '/survie'], ['✨ Monstre nomade', '/nomade'], ['🏃 Marathon des boss', '/marathon']);
  CMD_EXTRA.push(['Donjon infini', '/infini', false], ['Boss secrets', '/bosssecrets', false], ['Armes qui grandissent', '/armes', false], ['Sorts combinés', '/sorts', false],
    ['Mode survie', '/survie', false], ['Monstre nomade', '/nomade', false], ['Marathon des boss', '/marathon', false],
    ['Arène : vaincre la vague en cours', '/areneok', true], ['Boss secret : trouver les 3 pierres de l’univers', '/indicesok', true],
    ['Faire venir le Nomade doré ici', '/nomadeici', true], ['+500 XP à l’arme en main', '/armexp', true], ['Recharger le sort et le mana', '/sortok', true]);
  TUTO_EXTRA.push({t: '🔮 Sorts et défis de combat', d: 'Tape /sorts pour mélanger 2 éléments et lance ton sort avec L. Ton arme grandit à chaque monstre vaincu (/armes). Pour les grands défis : /infini, /survie et /marathon dans l’Arène des Champions !'});
  ACH.push({id: 'combat2_infini', name: 'Grimpeur sans fin', what: 'étage record du donjon infini', t: [10, 30, 60], title: 'Sans fin', get: () => +(S && S.combat2 && S.combat2.infBest) || 0});
  ACH.push({id: 'combat2_secrets', name: 'Chasseur de secrets', what: 'boss secrets vaincus', t: [1, 5, 25], title: 'Chasseur de l’ombre', get: () => +(S && S.combat2 && S.combat2.sbKills) || 0});
  ACH.push({id: 'combat2_survie', name: 'Survivant', what: 'points au mode survie (record)', t: [30, 100, 250], title: 'Increvable', get: () => +(S && S.combat2 && S.combat2.survBest) || 0});
  ACH.push({id: 'combat2_sorts', name: 'Apprenti sorcier', what: 'sorts combinés lancés', t: [25, 250, 2500], title: 'Maître des éléments', get: () => +(S && S.combat2 && S.combat2.casts) || 0});
  ACH.push({id: 'combat2_nomade', name: 'Pisteur', what: 'Nomades dorés vaincus', t: [1, 10, 50], title: 'Pisteur doré', get: () => +(S && S.combat2 && S.combat2.nomKills) || 0});
  ACH.push({id: 'combat2_legende', name: 'Arme de légende', what: 'armes Légendaires', t: [1, 3, 10], title: 'Forgeur de légendes', get: () => { const w = S && S.combat2 && S.combat2.wxp; return w ? Object.keys(w).filter(k => +w[k] >= 1500).length : 0; }});
})();
