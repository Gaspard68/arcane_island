/* Module Exploration 3 : Monde miroir, Voyage dans le temps, Montgolfière, Grottes obscures */
(() => {
  'use strict';

  /* ---------- outils ---------- */
  const today = () => Math.floor(srvNow() / 864e5);
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const add = (m, x, y, z, parent) => { m.position.set(x, y, z); (parent || worldGroup).add(m); return m; };
  const giveGold = n => { S.gold = (S.gold || 0) + n; refreshHud(true); };
  const lvl = () => Math.max(1, Math.min(400, (S && S.level) || 1));
  const edge = (x, z) => { try { if (typeof edgeAt === 'function') return edgeAt(x, z); } catch (e) { void e; } return R; };
  const gAt = (x, z) => { try { return groundAt(x, z); } catch (e) { void e; } return 0; };
  const clearAt = (x, z, rad) => !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + rad)
    && !interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < 3)
    && !portals.some(p => p.pos && Math.hypot(p.pos.x - x, p.pos.z - z) < 4);
  const lambert = (color, emissive) => new THREE.MeshLambertMaterial(emissive ? {color, emissive} : {color});
  const invHue = hex => { const c = new THREE.Color(hex); c.offsetHSL(0.5, 0, 0); return c.getHex(); };

  SAVE_MAPS.push('explo3');
  const X = () => {
    if (!S.explo3 || typeof S.explo3 !== 'object') S.explo3 = {};
    const o = S.explo3;
    if (!o.ret || typeof o.ret !== 'object') o.ret = {};
    if (!o.mir || typeof o.mir !== 'object') o.mir = {};
    if (!o.bal || typeof o.bal !== 'object') o.bal = {};
    if (!o.tq || typeof o.tq !== 'object') o.tq = {q: 0, k: 0, st: [0, 0, 0], dr: 0};
    if (!Array.isArray(o.tq.st)) o.tq.st = [0, 0, 0];
    return o;
  };
  const bottomHud = (id, html) => {
    let el = document.getElementById(id);
    if (!html) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = id; el.style.cssText = 'position:fixed;left:50%;top:calc(128px + env(safe-area-inset-top));transform:translateX(-50%);z-index:24;background:rgba(29,35,64,.85);color:#fff;font:bold 15px system-ui,sans-serif;padding:6px 14px;border-radius:14px;pointer-events:none;white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis'; document.body.appendChild(el); }
    if (el.innerHTML !== html) el.innerHTML = html;
  };

  /* mes 4 mondes : îles rondes et plates (pas de relief), comme la Base */
  const OWN = new Set(['explo3_miroir', 'explo3_passe', 'explo3_ciel', 'explo3_grotte']);
  try {
    if (typeof makeShape === 'function') {
      const baseShape = makeShape;
      makeShape = function (id) { if (OWN.has(id)) return null; return baseShape.apply(this, arguments); };
    }
  } catch (e) { console.warn('exploration3 forme', e); }
  /* nuit éternelle dans le monde miroir, jamais de nuit (ni d'étoiles) dans les grottes */
  try {
    if (typeof nightAmount === 'function') {
      const baseNight = nightAmount;
      nightAmount = function () { if (worldId === 'explo3_miroir') return 1; if (worldId === 'explo3_grotte') return 0; return baseNight.apply(this, arguments); };
    }
  } catch (e) { console.warn('exploration3 nuit', e); }
  /* pas de pluie ni de neige sous terre */
  try {
    if (typeof wxKind === 'function') {
      const baseWx = wxKind;
      wxKind = function () { if (worldId === 'explo3_grotte') return null; return baseWx.apply(this, arguments); };
    }
  } catch (e) { console.warn('exploration3 météo', e); }

  /* retour : on revient là où on était avant d'entrer */
  function saveRet() { const o = X(); if (!OWN.has(worldId)) o.ret = {w: worldId, x: player.pos.x, z: player.pos.z}; persist(); }
  function goBack(msg) {
    const r = X().ret || {}, w = r.w && WORLDS[r.w] && !OWN.has(r.w) ? r.w : 'hub_origine';
    travel(w, 'center', msg || 'Retour…', () => { if (r.w === w && typeof r.x === 'number') { player.pos.set(r.x, 0, r.z); player.jy = gAt(r.x, r.z); player.vy = 0; } }, 'portal');
  }
  function backThing(x, z, label, ico, color, msg) {
    const g = new THREE.Group(); g.position.set(x, 0, z); worldGroup.add(g);
    add(B(0.7, 3.4, 0.7, 0x6b6470), -1.3, 1.7, 0, g); add(B(0.7, 3.4, 0.7, 0x6b6470), 1.3, 1.7, 0, g); add(B(3.4, 0.6, 0.8, 0x7a7480), 0, 3.6, 0, g);
    const sw = add(new THREE.Mesh(new THREE.CircleGeometry(1.05, 20), new THREE.MeshBasicMaterial({color, transparent: true, opacity: 0.7, side: THREE.DoubleSide})), 0, 1.7, 0, g);
    const gl = add(glowSprite(color, 4), 0, 1.8, 0, g);
    animated.push(t => { sw.rotation.z = t * 1.5; gl.scale.setScalar(3.6 + Math.sin(t * 2.5) * 0.5); });
    addLabel(g, 4.6, ico + ' ' + label, 'portal');
    colliders.push({x: x - 1.3, z, r: 0.5}, {x: x + 1.3, z, r: 0.5});
    interactables.push({carte: 'Sortie', pos: V3(x, 0, z + 1), r: 2.6, label: label + ' (E)', action: () => goBack(msg)});
  }

  /* un coffre simple (comme exploration2) */
  function chestAt(x, z, y, opened, parent) {
    const g = new THREE.Group(); g.position.set(x, y || 0, z); (parent || worldGroup).add(g);
    add(B(1.6, 1, 1.1, 0x8b5a2b), 0, 0.5, 0, g);
    const lid = new THREE.Group(); lid.position.set(0, 1, -0.55); g.add(lid);
    add(B(1.64, 0.35, 1.14, 0xffc933), 0, 0.17, 0.55, lid);
    const gl = add(glowSprite(0xffd84a, 3), 0, 1.6, 0, g);
    animated.push(t => { gl.visible = !g.userData.open; gl.scale.setScalar(2.6 + Math.sin(t * 3) * 0.5); });
    g.userData.lid = lid; if (opened) { lid.rotation.x = -1.1; g.userData.open = true; }
    return g;
  }
  const openChest = g => { if (g) { g.userData.open = true; g.userData.lid.rotation.x = -1.1; } };

  /* monstres : force calculée d'après un monstre normal de ton niveau, puis multipliée */
  const MOBS = {list: [], wait: [], pool: null, mult: 1, lv: 1, tag: ''};
  function boost(e, mult, lvAdd) {
    const R0 = (typeof sbRefDef === 'function' && sbRefDef()) || e.def, L = lvl() - 1;
    e.level = lvl() + lvAdd;
    e.maxHp = Math.max(20, Math.round(R0.hp * (1 + L * 0.35) * mult)); e.hp = e.maxHp;
    e.dmg = Math.max(2, Math.round(R0.dmg * (1 + L * 0.25) * mult));
    updateEnemyLabel(e);
  }
  function mob(kind, x, z) {
    if (!ENEMIES[kind]) return null;
    const e = spawnMonster(kind); if (!e) return null;
    e.pos.set(x, 0, z); if (e.home) e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    e.spawned = true; e.explo3 = worldId;
    if (MOBS.tag) e.def = Object.assign({}, e.def, {name: e.def.name + MOBS.tag});
    boost(e, MOBS.mult, MOBS.lv); MOBS.list.push(e); return e;
  }
  function mobPool(uni) {
    return [...new Set(Object.values(WORLDS).filter(w => w.uni === uni && w.enemies && !w.boss && !w.arena).flatMap(w => w.enemies))].filter(k => ENEMIES[k] && !ENEMIES[k].miniboss);
  }
  function mobSpawnAt(rnd, avoid) {
    const pool = MOBS.pool; if (!pool || !pool.length) return;
    const p = freeSpot(rnd, MOBS.rMin || 9, R - 4, avoid || MOBS.avoid || []), k = pool[Math.floor(rnd() * pool.length)];
    mob(k, p.x, p.z);
  }
  HOOK.travel.push(() => { MOBS.list = []; MOBS.wait = []; MOBS.pool = null; MOBS.tag = ''; MOBS.avoid = null; MOBS.rMin = 9; });
  function mobTick(dt) {
    if (!MOBS.wait.length) return;
    MOBS.wait.forEach(q => { q.t -= dt; });
    const ready = MOBS.wait.filter(q => q.t <= 0); MOBS.wait = MOBS.wait.filter(q => q.t > 0);
    ready.forEach(q => { if (q.w === worldId && MOBS.pool) mobSpawnAt(Math.random, (MOBS.avoid || []).concat([{x: player.pos.x, z: player.pos.z, r: 10}])); });
  }

  /* place libre sur une île (pour mes objets sur les îles principales et la Base) */
  const BAL_AIR = 7, noTree = (x, z) => !harvest.some(h => h.kind === 'bois' && Math.hypot(h.pos.x - x, h.pos.z - z) < BAL_AIR);
  function spotOn(seed, rMin, rMax, rad, ok) {
    const h = strHash(seed + ':' + worldId), span = Math.max(1, Math.round(rMax - rMin));
    for (let k = 0; k < 70; k++) {
      const a = (h % 628) / 100 + k * 0.83, d = rMin + ((h >>> 3) + k * 7) % span, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.hypot(x, z) > edge(x, z) - 4) continue;
      if (z > R - 14 && Math.abs(x) < 7) continue;
      if (!clearAt(x, z, rad) || (ok && !ok(x, z))) continue;
      return {x, z};
    }
    return null;
  }
  const faceCenter = (g, x, z) => { g.rotation.y = Math.atan2(-x, -z); };
  const frontOf = (x, z, off) => { const d = Math.hypot(x, z) || 1; return {x: x - x / d * off, z: z - z / d * off}; };

  /* =========================================================
     1. MONDE MIROIR
     ========================================================= */
  const TB = THEMES.base || {ground: 0x86cf5c, sand: 0xf2e2b0, sea: 0x3aa8e6, sky: 0xb4e2ff};
  WORLDS.explo3_miroir = {name: 'Monde miroir', uni: 'origine', builder: 'explo3_miroir', theme: 'explo3_miroir', R: (WORLDS.base && WORLDS.base.R) || 62, req: 1, sub: 'Ta Base à l’envers : nuit éternelle, monstres plus forts'};
  THEMES.explo3_miroir = {ground: invHue(TB.ground), sand: invHue(TB.sand), sea: invHue(TB.sea), sky: 0x241a3d, dim: true};
  const MI = {chests: []};
  const MIR_SPOTS = 4;
  function mirTint(objs) {
    const map = new Map();
    const conv = m => {
      if (!m || !m.color || !m.clone) return m;
      if (map.has(m)) return map.get(m);
      const c = m.clone(); c.color.offsetHSL(0.5, 0, -0.04); if (c.emissive && c.emissive.offsetHSL) c.emissive.offsetHSL(0.5, 0, 0);
      map.set(m, c); return c;
    };
    objs.forEach(o => o.traverse(n => { if (n.isMesh && n.material) n.material = Array.isArray(n.material) ? n.material.map(conv) : conv(n.material); }));
  }
  WORLD_BUILDERS.explo3_miroir = rand => {
    MI.chests = [];
    const it0 = interactables.length, p0 = portals.length, c0 = worldGroup.children.length;
    /* la copie de ta Base (maison, village, forge…) ; rien n'y fonctionne : ce n'est qu'un reflet */
    try { if (typeof buildBase === 'function') buildBase(rand); } catch (e) { console.warn('exploration3 miroir', e); }
    interactables.length = Math.min(interactables.length, it0); portals.length = Math.min(portals.length, p0);
    try { mirTint(worldGroup.children.slice(c0)); } catch (e) { void e; }
    /* lumière de nuit violette */
    hemi.intensity = 0.6; sun.intensity = 0.45; hemi.color.set(0xb0a0ff);
    /* les coffres rares (un par jour chacun) */
    const r2 = rng(7713), o = X(), got = o.mir.day === today() ? o.mir.got || [] : [];
    for (let i = 0; i < MIR_SPOTS; i++) {
      const a = i / MIR_SPOTS * Math.PI * 2 + 0.6 + r2() * 0.5, d = R * (0.55 + r2() * 0.3);
      let x = Math.cos(a) * d, z = Math.sin(a) * d;
      for (let t = 0; t < 12 && !clearAt(x, z, 1.5); t++) { x *= 0.94; z *= 0.94; }
      const g = chestAt(x, z, 0, got.includes(i)); MI.chests.push(g);
      const gl = add(glowSprite(0xc9a0ff, 5), x, 1.2, z); animated.push(t => { gl.visible = !g.userData.open; gl.material.opacity = 0.5 + Math.sin(t * 2 + i) * 0.3; });
      colliders.push({x, z, r: 0.9, top: 1.1});
      interactables.push({pos: V3(x, 0, z), r: 2.4, get label() { return mirGot(i) ? 'Coffre miroir (déjà ouvert aujourd’hui)' : 'Ouvrir le coffre miroir (E)'; }, action: () => mirChest(i)});
    }
    /* les monstres du miroir (plus forts et plus riches) */
    MOBS.pool = mobPool('origine'); MOBS.mult = 1.5; MOBS.lv = 3; MOBS.tag = ' du miroir'; MOBS.rMin = 26; MOBS.avoid = [{x: 0, z: 0, r: 24}, {x: 0, z: R - 4, r: 10}];
    for (let i = 0; i < 10; i++) mobSpawnAt(rand);
    /* le miroir du retour */
    mirrorObj(4.5, R - 9, 'Retour à travers le miroir', () => goBack('Tu ressors du miroir…'));
    addLabel(add(new THREE.Group(), 0, 0, R - 12), 3.4, '🪞 Monde miroir', 'portal');
  };
  const mirGot = i => { const m = X().mir; return m.day === today() && (m.got || []).includes(i); };
  function mirChest(i) {
    const o = X(); if (o.mir.day !== today()) o.mir = {day: today(), got: [], n: o.mir.n || 0};
    if (o.mir.got.includes(i)) { toast('Ce coffre est vide. Il se remplit de nouveau demain !', '#c9a0ff'); return; }
    o.mir.got.push(i); o.mir.n = (o.mir.n || 0) + 1;
    const gold = 4000 + lvl() * 220, xp = 80 + lvl() * 35;
    giveGold(gold); gainXp(xp); openChest(MI.chests[i]); sfx('chest');
    let extra = '';
    if (Math.random() < 0.35) { S.inv.potion = (S.inv.potion || 0) + 3; S.inv.mpotion = (S.inv.mpotion || 0) + 2; extra = ' · 3 potions de vie + 2 de mana'; renderHotbar(); }
    toast(`🪞 Coffre miroir : +${fmt(gold)} $ · +${fmt(xp)} XP${extra} (${o.mir.got.length}/${MIR_SPOTS} aujourd’hui)`, '#e0c9ff');
    persist(); achCheck();
  }
  function mirrorObj(x, z, label, action) {
    const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); faceCenter(g, x, z); worldGroup.add(g);
    add(B(2.3, 3.4, 0.3, 0xc9a14a), 0, 1.9, 0, g);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.0, 0.1), new THREE.MeshPhongMaterial({color: 0xbfe8ff, emissive: 0x3a4f8a, shininess: 160, specular: 0xffffff})), 0, 1.9, 0.12, g);
    add(B(0.5, 0.3, 0.8, 0xc9a14a), -0.8, 0.15, 0, g); add(B(0.5, 0.3, 0.8, 0xc9a14a), 0.8, 0.15, 0, g);
    const gl = add(glowSprite(0xc9bfff, 4.5), 0, 1.9, 0.3, g);
    animated.push(t => { gl.material.opacity = 0.45 + Math.sin(t * 2.2 + x) * 0.3; });
    addLabel(g, 4.2, '🪞 ' + label, 'portal');
    colliders.push({x, z, r: 1.0});
    const f = frontOf(x, z, 1.6);
    interactables.push({pos: V3(f.x, 0, f.z), r: 2.6, label: label + ' (E)', action});
  }
  function goMirror(after) {
    if (worldId === 'explo3_miroir') { log('Tu es déjà dans le Monde miroir. Trouve les 4 coffres rares !', '#c9bfff'); return; }
    saveRet();
    travel('explo3_miroir', 'dock', 'Tu traverses le miroir…', after, 'portal');
  }
  HOOK.world.push(id => {
    if (!S || !W) return;
    const visit = typeof MP !== 'undefined' && MP.visit;
    if ((W.baseIsle && !visit) || id === attrIsle('hub_origine')) {
      const p = (W.depart && depSpot('miroir')) || spotOn('miroir', W.baseIsle ? 12 : 17, R - 8, 2.2);
      if (p) mirrorObj(p.x, p.z, 'Miroir magique', () => goMirror());
    }
  });
  CMDS['/miroir'] = () => goMirror();
  CMDS['/miroirok'] = () => {
    if (!admin()) return;
    const o = X(); o.mir = {day: today(), got: [], n: o.mir.n || 0}; persist();
    const tp = () => { const c = MI.chests[0]; if (c) { player.pos.set(c.position.x + 2, 0, c.position.z); player.jy = gAt(player.pos.x, player.pos.z); } };
    toast('🪞 Test : coffres miroir remplis', '#c9bfff');
    if (worldId === 'explo3_miroir') { if (MI.chests.length) { MI.chests.forEach(g => { g.userData.open = false; g.userData.lid.rotation.x = 0; }); } tp(); } else goMirror(() => setTimeout(tp, 50));
  };

  /* =========================================================
     2. VOYAGE DANS LE TEMPS (il y a 1000 ans)
     ========================================================= */
  const TIME_PRICE = 20000;
  WORLDS.explo3_passe = {name: 'L’île il y a 1000 ans', uni: 'origine', builder: 'explo3_passe', theme: 'explo3_passe', R: 50, req: 1, sub: 'Château, village de bois, chevaliers… et le Dragon ancien'};
  THEMES.explo3_passe = {ground: 0x6aa84a, sand: 0xe2cf92, sea: 0x2f8fc8, sky: 0xf0dcb0};
  /* l'arme ancienne (on ne la trouve nulle part ailleurs : ni boutique, ni trésor) */
  WEAPONS.explo3_epee = {name: 'Épée du roi Arthème', type: 'melee', icon: 'sword', dmg: 260, range: 3.6, arc: 2.2, cd: 0.42, color: 0xd9b45f, glow: true, uni: 'origine', price: 0, treasure: true, special: {name: 'Flamme des 1000 ans', type: 'breath', r: 12, mult: 3.5, color: 0xffb347, fx: 'burn'}};
  const ARM_SET = {casque: 'Casque du chevalier ancien', plastron: 'Plastron du chevalier ancien', jambieres: 'Jambières du chevalier ancien', bottes: 'Bottes du chevalier ancien'};
  const QSTEPS = [
    'Parle au chevalier Aldric, devant le château',
    'Bats 5 monstres anciens, puis parle à Brunehilde (village de bois)',
    'Touche les 3 pierres de fondation, puis parle à la sage Mélisande',
    'Parle au roi Arthème, dans la cour du château',
    'Bats le Dragon ancien (repaire au sud-ouest), puis retourne voir le roi'
  ];
  const PS = {drag: null, stones: [], lair: {x: -27, z: 25}, dlg: null};
  const tq = () => X().tq;
  function qStatus() {
    const q = tq();
    if (q.q >= 5) return '✅ Quête terminée ! Tu peux revenir combattre le Dragon ancien (une récompense par jour).';
    if (q.q === 1) return `Étape 2/5 : ${QSTEPS[1]} (${Math.min(5, q.k || 0)}/5)`;
    if (q.q === 2) return `Étape 3/5 : ${QSTEPS[2]} (${q.st.filter(Boolean).length}/3)`;
    if (q.q === 4) return `Étape 5/5 : ${QSTEPS[4]}${q.dr ? ' (dragon battu : va voir le roi !)' : ''}`;
    return `Étape ${q.q + 1}/5 : ${QSTEPS[q.q]}`;
  }
  function questHtml() {
    const q = tq();
    return '<div class="item"><b>📜 L’histoire de l’île</b>' + QSTEPS.map((s, i) => `<small>${q.q > i ? '✅' : q.q === i ? '➡️' : '⬜'} ${i + 1}. ${esc(s)}</small>`).join('') + `<small><b>${esc(qStatus())}</b></small></div>`;
  }
  PANELS.explo3_quete = {
    title: () => PS.dlg ? PS.dlg.who : '📜 Il y a 1000 ans',
    html: () => (PS.dlg ? `<div class="item"><b>${esc(PS.dlg.who)}</b><small style="font-size:15px;line-height:1.45">${esc(PS.dlg.txt)}</small></div>` : '') + questHtml() + '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn green" data-act="explo3_qok">D’accord</button></div>'
  };
  ACTS.explo3_qok = () => closePanel();
  function say(who, txt) { PS.dlg = {who, txt}; sfx('click'); openPanel('explo3_quete'); }
  function qNext(n, msg) { const q = tq(); if (q.q >= n) return; q.q = n; persist(); sfx('level'); toast('📜 ' + (msg || 'Nouvelle étape') + ' : ' + qStatus(), '#ffe27a'); }
  function talkAldric() {
    const q = tq();
    if (q.q === 0) {
      say('🛡️ Chevalier Aldric', 'Bienvenue, voyageur du futur ! Ici, nous sommes il y a 1000 ans. Notre île n’a même pas encore de nom. Le roi Arthème a fait bâtir ce château de pierre pour protéger les familles venues par la mer. Mais les monstres anciens attaquent notre village de bois ! Aide-nous : bats 5 monstres anciens, puis va voir Brunehilde, la charpentière du village (à l’est).');
      q.k = 0; qNext(1, 'Quête commencée');
    } else say('🛡️ Chevalier Aldric', q.q >= 5 ? 'Grâce à toi, l’île est en paix. On racontera ton histoire pendant 1000 ans !' : 'Courage, voyageur ! ' + qStatus());
  }
  function talkBrune() {
    const q = tq();
    if (q.q < 1) { say('🪚 Brunehilde la charpentière', 'Bonjour ! Le chevalier Aldric, devant le château, cherche de l’aide. Va le voir !'); return; }
    if (q.q === 1 && (q.k || 0) < 5) { say('🪚 Brunehilde la charpentière', `Les monstres anciens rôdent encore autour du village ! Bats-en encore ${5 - (q.k || 0)}, s’il te plaît.`); return; }
    if (q.q === 1) {
      say('🪚 Brunehilde la charpentière', 'Merci, héros ! Toutes nos maisons sont faites avec le bois de la grande forêt. Plus tard, on construira un port, puis des maisons en pierre : c’est comme ça que naîtra ta ville ! Mais pour que l’île tienne bon, il faut réveiller les 3 pierres de fondation. Elles brillent : trouve-les et touche-les, puis va voir la sage Mélisande, au cercle de pierres (à l’ouest).');
      q.st = [0, 0, 0]; qNext(2, 'Étape suivante'); refreshStones(); return;
    }
    say('🪚 Brunehilde la charpentière', q.q >= 5 ? 'Regarde nos belles maisons ! Un jour, ce sera Havrebrume.' : 'Toc toc toc… je construis ! ' + qStatus());
  }
  function talkSage() {
    const q = tq(), n = q.st.filter(Boolean).length;
    if (q.q < 2) { say('🔮 Mélisande la sage', 'Les étoiles me disent que tu viens de très loin… Aide d’abord le village, et reviens me voir.'); return; }
    if (q.q === 2 && n < 3) { say('🔮 Mélisande la sage', `Touche les 3 pierres de fondation qui brillent sur l’île : ${n}/3.`); return; }
    if (q.q === 2) {
      say('🔮 Mélisande la sage', 'Tu as réveillé les 3 pierres de fondation ! Leur magie relie la terre, la mer et le ciel. Dans 1000 ans, c’est cette magie qui fera marcher les portails de Havrebrume. Mais le roi a un grave souci : va le voir dans la cour du château.');
      qNext(3, 'Étape suivante'); return;
    }
    say('🔮 Mélisande la sage', q.q >= 5 ? 'Le temps est une rivière… Tu peux revenir quand tu veux par le vieux portail.' : qStatus());
  }
  function talkKing() {
    const q = tq();
    if (q.q < 3) { say('👑 Roi Arthème', 'Bienvenue dans mon château, voyageur. Mes sujets ont besoin d’aide : parle-leur d’abord. ' + qStatus()); return; }
    if (q.q === 3) {
      say('👑 Roi Arthème', 'Voyageur, un Dragon ancien dormait dans une grotte au sud-ouest. Il s’est réveillé et veut brûler notre château et notre village ! Toi seul peux le battre. Si tu réussis, l’île sera enfin en paix.');
      q.dr = 0; qNext(4, 'Le Dragon ancien s’est réveillé'); dragonSpawn(); return;
    }
    if (q.q === 4 && !q.dr) { say('👑 Roi Arthème', 'Le Dragon ancien t’attend dans son repaire, au sud-ouest de l’île. Courage, héros !'); if (!PS.drag || PS.drag.dead) dragonSpawn(); return; }
    if (q.q === 4) {
      say('👑 Roi Arthème', 'Tu as sauvé l’île ! Nous l’appellerons Havrebrume, l’île de la brume du matin. Prends cette armure et cette épée : nos forgerons les ont faites rien que pour toi, il n’en existe pas d’autres au monde. Et dans 1000 ans, souviens-toi de nous !');
      questReward(); return;
    }
    say('👑 Roi Arthème', 'Merci encore, héros. Le château sera toujours ouvert pour toi. (Le Dragon ancien revient parfois : une récompense par jour si tu le bats.)');
  }
  function questReward() {
    const q = tq(); if (q.q >= 5) return;
    q.q = 5; q.done = today();
    giveWeapon('explo3_epee', 1, 1);
    const mat = typeof FORGE_MATS !== 'undefined' ? (FORGE_MATS.or ? 'or' : FORGE_MATS.ambre ? 'ambre' : 'fer') : 'fer';
    S.armors = S.armors || {}; S.armor = S.armor || {};
    Object.keys(ARM_SET).forEach(sl => {
      if (typeof ARMOR_SLOTS !== 'undefined' && !ARMOR_SLOTS[sl]) return;
      const id = 'arm_explo3_' + sl; S.armors[id] = {s: sl, m: mat, n: ARM_SET[sl] + ' ★', x: 1};
      try { const cur = S.armor[sl] && S.armors[S.armor[sl]]; if (!cur || armorRed(cur) <= armorRed(S.armors[id])) S.armor[sl] = id; } catch (e) { S.armor[sl] = id; }
    });
    try { applyArmor(); } catch (e) { void e; }
    const gold = 10000 + lvl() * 300; giveGold(gold); gainXp(300 + lvl() * 60);
    sfx('level'); camShake = Math.max(camShake, 0.4);
    toast(`👑 Quête terminée ! Épée du roi Arthème + armure du chevalier ancien (4 pièces) + ${fmt(gold)} $`, '#ffd84a');
    renderHotbar(); refreshHud(true); persist(); achCheck();
  }
  function touchStone(i) {
    const q = tq();
    if (q.q !== 2) { toast(q.q < 2 ? 'Une vieille pierre gravée… Elle dort encore.' : 'Cette pierre de fondation est déjà réveillée.', '#ffe27a'); return; }
    if (q.st[i]) { toast('Cette pierre est déjà réveillée', '#ffe27a'); return; }
    q.st[i] = 1; const n = q.st.filter(Boolean).length; persist(); sfx('magic');
    const s = PS.stones[i]; if (s) sparks(V3(s.x, 2, s.z), 0xffe27a, 18, 0.3);
    refreshStones();
    toast(n < 3 ? `✨ Pierre de fondation réveillée (${n}/3)` : '✨ Les 3 pierres sont réveillées ! Va voir la sage Mélisande, à l’ouest.', '#ffe27a');
  }
  function refreshStones() {
    const q = tq();
    PS.stones.forEach((s, i) => { const on = q.q === 2 && !q.st[i]; s.gl.visible = on || (q.q >= 2 && !!q.st[i]); s.gl.material.color.set(on ? 0xffe27a : 0x9fe8ff); });
  }
  function dragonSpawn() {
    if (worldId !== 'explo3_passe') return;
    if (PS.drag && !PS.drag.dead) return;
    const kind = ENEMIES.dragon ? 'dragon' : Object.keys(ENEMIES).find(k => ENEMIES[k].shape === 'dragon' && !ENEMIES[k].boss);
    if (!kind) return;
    const base = ENEMIES[kind], e = spawnMonster(kind); if (!e) return;
    e.pos.set(PS.lair.x, 0, PS.lair.z); if (e.home) e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    e.def = Object.assign({}, base, {name: '🐉 Dragon ancien', size: 4.2}); e.g.scale.setScalar(4.2);
    e.spawned = true; e.explo3 = worldId; e.explo3boss = true;
    boost(e, 1, 6); e.maxHp = Math.round(e.maxHp * 22); e.hp = e.maxHp; e.dmg = Math.round(e.dmg * 1.8); updateEnemyLabel(e);
    PS.drag = e; camShake = Math.max(camShake, 0.4); sfx('special');
  }
  function dragonDown() {
    const q = tq(), o = X();
    if (q.q === 4 && !q.dr) {
      q.dr = 1; const gold = 5000 + lvl() * 200; giveGold(gold); gainXp(200 + lvl() * 50);
      toast(`🐉 Tu as battu le Dragon ancien ! +${fmt(gold)} $. Retourne voir le roi Arthème au château.`, '#ffd84a');
    } else if (q.q >= 5 && o.drDay !== today()) {
      o.drDay = today(); const gold = 8000 + lvl() * 300; giveGold(gold); gainXp(250 + lvl() * 60);
      toast(`🐉 Revanche gagnée contre le Dragon ancien ! +${fmt(gold)} $ (récompense du jour)`, '#ffd84a');
    } else toast('🐉 Dragon ancien battu ! (récompense déjà prise aujourd’hui)', '#ffe27a');
    camShake = Math.max(camShake, 0.7); sfx('level'); persist(); achCheck();
  }
  WORLD_BUILDERS.explo3_passe = rand => {
    PS.stones = []; PS.drag = null;
    const stone = lambert(0x9a9488), stoneD = lambert(0x7a7468), wood = lambert(0x8b5a2b), woodD = lambert(0x6b4226), straw = lambert(0xd9b85a);
    const wallC = (x1, z1, x2, z2, skip) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(L / 0.9); for (let k = 0; k <= n; k++) { const x = x1 + (x2 - x1) * k / n, z = z1 + (z2 - z1) * k / n; if (skip && skip(x, z)) continue; colliders.push({x, z, r: 0.6}); } };
    /* le château (au nord) : murailles, 4 tours, donjon, porte au sud */
    const cx = 0, cz = -24, hw = 10, hd = 8, wh = 4.5;
    add(new THREE.Mesh(new THREE.BoxGeometry(hw * 2, wh, 0.9), stone), cx, wh / 2, cz - hd);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.9, wh, hd * 2), stone), cx - hw, wh / 2, cz); add(new THREE.Mesh(new THREE.BoxGeometry(0.9, wh, hd * 2), stone), cx + hw, wh / 2, cz);
    add(new THREE.Mesh(new THREE.BoxGeometry(hw - 2, wh, 0.9), stone), cx - hw / 2 - 1, wh / 2, cz + hd); add(new THREE.Mesh(new THREE.BoxGeometry(hw - 2, wh, 0.9), stone), cx + hw / 2 + 1, wh / 2, cz + hd);
    add(new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.2, 0.95), stone), cx, wh - 0.6, cz + hd);
    for (let k = -hw; k <= hw; k += 2) [cz - hd, cz + hd].forEach(z => add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 1), stoneD), cx + k, wh + 0.4, z));
    wallC(cx - hw, cz - hd, cx + hw, cz - hd); wallC(cx - hw, cz - hd, cx - hw, cz + hd); wallC(cx + hw, cz - hd, cx + hw, cz + hd); wallC(cx - hw, cz + hd, cx + hw, cz + hd, x => Math.abs(x - cx) < 2.1);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const x = cx + sx * hw, z = cz + sz * hd;
      add(new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 7, 10), stone), x, 3.5, z);
      add(new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.6, 10), lambert(0x3f5fa8)), x, 8.3, z);
      add(CYL(0.05, 0.05, 1.6, 0xffffff, 4), x, 10.2, z); add(B(0.05, 0.5, 0.8, 0xd9475b), x, 10.6, z + 0.4);
      colliders.push({x, z, r: 2});
    });
    add(new THREE.Mesh(new THREE.BoxGeometry(7, 8, 5), stoneD), cx, 4, cz - 4); add(new THREE.Mesh(new THREE.ConeGeometry(4.6, 3, 4), lambert(0x3f5fa8)), cx, 9.5, cz - 4).rotation.y = Math.PI / 4;
    add(B(1.8, 2.6, 0.2, 0x5a3a22), cx, 1.3, cz - 1.45);
    wallC(cx - 3.5, cz - 1.5, cx + 3.5, cz - 1.5); wallC(cx - 3.5, cz - 6.5, cx - 3.5, cz - 1.5); wallC(cx + 3.5, cz - 6.5, cx + 3.5, cz - 1.5);
    makeNPC(cx, cz + 2.5, {skin: 0xf5c99b, shirt: 0x8b1a1a, pants: 0x3a2a20, hair: 0xd9d9d9, hat: 0xffc933}, '👑 Roi Arthème', talkKing, 'Parler au roi Arthème');
    makeNPC(cx + 3.2, cz + hd + 2.2, {skin: 0xf0c090, shirt: 0x9aa3b5, pants: 0x5b6282, hair: 0x6b4a2e, hat: 0x7a8296}, '🛡️ Chevalier Aldric', talkAldric, 'Parler au chevalier Aldric');
    const KN = ['Halte ! Ah, c’est toi, le voyageur du futur. Passe !', 'Je garde la porte du château jour et nuit.', 'Mon épée est en fer : dans 1000 ans, vous aurez de meilleures armes, non ?', 'Le Dragon ancien… rien que d’y penser, mon armure tremble !'];
    makeNPC(cx - 3.2, cz + hd + 2.2, {skin: 0xe0b080, shirt: 0x9aa3b5, pants: 0x5b6282, hat: 0x7a8296}, '🛡️ Chevalier de garde', () => toast('🛡️ ' + KN[Math.floor(Math.random() * KN.length)], '#e0e6f0'), 'Parler au chevalier');
    makeNPC(cx - 6, cz + 3, {skin: 0xf5c99b, shirt: 0x9aa3b5, pants: 0x5b6282, hat: 0x7a8296}, '🛡️ Chevalier', () => toast('🛡️ ' + KN[Math.floor(Math.random() * KN.length)], '#e0e6f0'), 'Parler au chevalier');
    /* le village de bois (à l'est) */
    [[19, -2], [26, 5], [21, 13], [13, 9], [28, -7]].forEach(([hx, hz], i) => {
      const g = new THREE.Group(); g.position.set(hx, 0, hz); g.rotation.y = Math.atan2(-hx, -hz); worldGroup.add(g);
      add(new THREE.Mesh(new THREE.BoxGeometry(4, 2.6, 3.4), i % 2 ? wood : woodD), 0, 1.3, 0, g);
      add(new THREE.Mesh(new THREE.ConeGeometry(3.3, 2.2, 4), straw), 0, 3.7, 0, g).rotation.y = Math.PI / 4;
      add(B(0.9, 1.7, 0.1, 0x3a2a20), 0, 0.85, 1.72, g);
      colliders.push({x: hx, z: hz, r: 2.4});
    });
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, x = 20 + Math.cos(a) * 13, z = 3 + Math.sin(a) * 13; if (Math.abs(a - Math.PI) < 0.35) continue; add(B(0.25, 1.3, 0.25, 0x7a5232), x, 0.65, z); }
    makeNPC(16, 4, {skin: 0xf5c99b, shirt: 0x8b5a2b, pants: 0x4a3a2a, hair: 0xd98a2a}, '🪚 Brunehilde la charpentière', talkBrune, 'Parler à Brunehilde');
    const VIL = ['Le pain sort du four ! Il sent bon, hein ?', 'Mon grand-père a traversé la mer sur un radeau pour venir ici.', 'Un jour, il y aura un grand port ici, j’en suis sûr !', 'Attention aux monstres anciens, ils sont bien plus forts que ceux de ton époque !'];
    makeNPC(23, -0.5, {skin: 0xe8b890, shirt: 0x7a9a4a, pants: 0x5a4a3a, hair: 0x3a2a20}, '🧑‍🌾 Villageois', () => toast('🧑‍🌾 ' + VIL[Math.floor(Math.random() * VIL.length)], '#e8f5d0'), 'Parler au villageois');
    makeNPC(20, 9, {skin: 0xf5c99b, shirt: 0xc97a9a, pants: 0x5a4a6a, hair: 0x8b5a2b}, '👩‍🌾 Villageoise', () => toast('👩‍🌾 ' + VIL[Math.floor(Math.random() * VIL.length)], '#e8f5d0'), 'Parler à la villageoise');
    /* le cercle de pierres de la sage (à l'ouest) */
    const sx0 = -22, sz0 = 2;
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, x = sx0 + Math.cos(a) * 5, z = sz0 + Math.sin(a) * 5; add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.4 + (i % 2) * 0.6, 0.6), stoneD), x, 1.2, z).rotation.y = -a; colliders.push({x, z, r: 0.6}); }
    makeNPC(sx0, sz0, {skin: 0xf0d0b0, shirt: 0x5b4a9a, pants: 0x3a2f66, hair: 0xeeeeee, hat: 0x3a2f66}, '🔮 Mélisande la sage', talkSage, 'Parler à Mélisande');
    /* les 3 pierres de fondation */
    [[-33, -16], [9, 33], [35, -24]].forEach(([x, z], i) => {
      add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 3, 1), stone), x, 1.5, z).rotation.y = i;
      add(B(1.0, 0.12, 0.05, 0xffe27a, {basic: true}), x, 2.2, z + 0.53);
      const gl = add(glowSprite(0xffe27a, 4), x, 2.4, z); animated.push(t => { if (gl.visible) gl.scale.setScalar(3.4 + Math.sin(t * 3 + i) * 0.7); });
      colliders.push({x, z, r: 0.9}); PS.stones.push({x, z, gl});
      interactables.push({pos: V3(x, 0, z), r: 2.6, get label() { const q = tq(); return q.q === 2 && !q.st[i] ? 'Réveiller la pierre de fondation (E)' : 'Pierre de fondation'; }, action: () => touchStone(i)});
    });
    refreshStones();
    /* le repaire du dragon (au sud-ouest) */
    { const L = PS.lair;
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, x = L.x + Math.cos(a) * 9, z = L.z + Math.sin(a) * 9; if (Math.abs(a - 0.3) < 0.5) continue; const s = 1.2 + (i % 3) * 0.5; add(new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), stoneD), x, s * 0.5, z); colliders.push({x, z, r: s}); }
      for (let i = 0; i < 6; i++) { const b = add(CYL(0.12, 0.12, 1.4, 0xe8e0cc, 5), L.x + Math.cos(i * 2.1) * 4, 0.15, L.z + Math.sin(i * 2.1) * 4); b.rotation.z = Math.PI / 2; b.rotation.y = i; }
      addLabel(add(new THREE.Group(), L.x, 0, L.z), 3, '🐉 Repaire du Dragon ancien', 'portal'); }
    /* arbres de la grande forêt d'autrefois */
    const avoid = [{x: cx, z: cz, r: 14}, {x: 20, z: 3, r: 15}, {x: sx0, z: sz0, r: 8}, {x: PS.lair.x, z: PS.lair.z, r: 11}, {x: 0, z: R - 6, r: 8}];
    PS.stones.forEach(s => avoid.push({x: s.x, z: s.z, r: 3}));
    for (let i = 0; i < 26; i++) { const p = freeSpot(rand, 8, R - 3, avoid); try { tree(p.x, p.z, 0.9 + rand() * 0.6, rand() < 0.5 ? 'pine' : 'round', rand); } catch (e) { void e; } }
    /* monstres anciens (plus forts qu'aujourd'hui) */
    MOBS.pool = mobPool('origine'); MOBS.mult = 1.4; MOBS.lv = 4; MOBS.tag = ' ancien'; MOBS.rMin = 10; MOBS.avoid = avoid.slice(0, 4).concat([{x: 0, z: R - 6, r: 10}]);
    for (let i = 0; i < 8; i++) mobSpawnAt(rand);
    /* retour par le portail */
    backThing(0, R - 8, 'Portail du temps : retour au présent', '⏳', 0xffd27a, 'Retour au présent…');
    addLabel(add(new THREE.Group(), 0, 0, R - 13), 3, '⏳ Il y a 1000 ans', 'portal');
    const q = tq(); if ((q.q === 4 && !q.dr) || q.q >= 5) dragonSpawn();
  };
  /* le vieux portail de pierre sur l’Île de départ */
  const TP = {ask: false};
  PANELS.explo3_temps = {
    title: () => '⏳ Portail du temps',
    html: () => {
      const o = X();
      let h = '<div class="item"><b>⏳ Voyage dans le temps</b><small>Ce vieux portail de pierre t’emmène sur l’île… il y a 1000 ans ! Un château tout neuf, un village de bois, des chevaliers, des monstres anciens plus forts qu’aujourd’hui et le terrible Dragon ancien. Une quête en 5 étapes te raconte comment l’île a été construite. Récompense : une armure et une épée anciennes qu’on ne trouve nulle part ailleurs.</small></div>';
      if (o.tPaid) h += '<div class="item"><b>✅ Le portail est réveillé</b><small>Tu as déjà payé ton premier voyage : maintenant, c’est gratuit !</small><button class="btn green" data-act="explo3_tgo">Partir il y a 1000 ans</button></div>';
      else if (!TP.ask) h += `<div class="item"><b>💰 Premier voyage : ${fmt(TIME_PRICE)} $</b><small>Tu paies une seule fois. Ensuite, tous les voyages sont gratuits. Tu as ${fmt(S.gold || 0)} $.</small><button class="btn" data-act="explo3_tgo" ${(S.gold || 0) < TIME_PRICE ? 'disabled' : ''}>${(S.gold || 0) < TIME_PRICE ? 'Il te faut ' + fmt(TIME_PRICE) + ' $' : 'Voyager (' + fmt(TIME_PRICE) + ' $)'}</button></div>`;
      else h += `<div class="item" style="border-width:3px"><b>❓ Tu es sûr ?</b><small>Le premier voyage coûte <b>${fmt(TIME_PRICE)} $</b> (une seule fois, ensuite c’est gratuit). Tu as ${fmt(S.gold || 0)} $ : il te restera ${fmt(Math.max(0, (S.gold || 0) - TIME_PRICE))} $.</small><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn green" data-act="explo3_tpay">Oui, je paie ${fmt(TIME_PRICE)} $</button><button class="btn red" data-act="explo3_tno">Non, pas maintenant</button></div></div>`;
      return h + questHtml();
    }
  };
  ACTS.explo3_tgo = () => { const o = X(); if (o.tPaid) { timeGo(); return; } if ((S.gold || 0) < TIME_PRICE) { toast(`Il te faut ${fmt(TIME_PRICE)} $`, '#ff9a8b'); sfx('error'); return; } TP.ask = true; renderPanel(); };
  ACTS.explo3_tno = () => { TP.ask = false; closePanel(); };
  ACTS.explo3_tpay = () => {
    const o = X(); TP.ask = false; if (o.tPaid) { timeGo(); return; }
    if ((S.gold || 0) < TIME_PRICE) { toast(`Il te faut ${fmt(TIME_PRICE)} $`, '#ff9a8b'); sfx('error'); renderPanel(); return; }
    S.gold -= TIME_PRICE; o.tPaid = 1; refreshHud(true); persist(); sfx('coin');
    toast(`⏳ Payé : −${fmt(TIME_PRICE)} $. Le portail est réveillé pour toujours !`, '#ffd84a'); timeGo();
  };
  function timeGo(after) {
    if (worldId === 'explo3_passe') { closePanel(); return; }
    if (player.dying || (typeof voyage !== 'undefined' && voyage)) { toast('Pas maintenant !', '#ff9a8b'); return; }
    closePanel(); saveRet();
    travel('explo3_passe', 'dock', 'Le portail t’emmène 1000 ans en arrière…', after, 'portal');
  }
  HOOK.world.push(id => {
    if (id !== attrIsle('hub_origine') || !W) return;
    const p = (W.depart && depSpot('temps')) || spotOn('temps', 17, R - 7, 2.8); if (!p) return;
    const g = new THREE.Group(); g.position.set(p.x, hAt(p.x, p.z), p.z); faceCenter(g, p.x, p.z); worldGroup.add(g);
    const st = lambert(0x8a8478), moss = lambert(0x5f8a4a);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 4, 0.9), st), -1.6, 2, 0, g); add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 4, 0.9), st), 1.6, 2, 0, g);
    add(new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.8, 1.1), st), 0, 4.3, 0, g); add(new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 1), moss), -1.6, 4.05, 0.1, g);
    const sw = add(new THREE.Mesh(new THREE.CircleGeometry(1.35, 24), new THREE.MeshBasicMaterial({color: 0xffd27a, transparent: true, opacity: 0.55, side: THREE.DoubleSide})), 0, 2, 0, g); nd(g, 'portailpierre', {garde: [sw]});
    const gl = add(glowSprite(0xffd27a, 4.5), 0, 2, 0.2, g);
    animated.push(t => { sw.rotation.z = -t * 0.8; sw.material.opacity = 0.4 + Math.sin(t * 1.7) * 0.2; gl.scale.setScalar(4 + Math.sin(t * 2) * 0.6); });
    addLabel(g, 5.2, '⏳ Vieux portail de pierre', 'portal');
    const a = Math.atan2(-p.x, -p.z);
    colliders.push({x: p.x + Math.cos(a) * 1.6, z: p.z - Math.sin(a) * 1.6, r: 0.6}, {x: p.x - Math.cos(a) * 1.6, z: p.z + Math.sin(a) * 1.6, r: 0.6});
    const f = frontOf(p.x, p.z, 1.6);
    interactables.push({pos: V3(f.x, 0, f.z), r: 2.6, label: 'Toucher le vieux portail de pierre (E)', action: () => { TP.ask = false; openPanel('explo3_temps'); }});
  });
  CMDS['/voyagetemps'] = () => {
    if (worldId === 'explo3_passe') { PS.dlg = null; openPanel('explo3_quete'); return; }
    TP.ask = false; openPanel('explo3_temps');
  };
  CMDS['/tempsok'] = () => { if (!admin()) return; X().tPaid = 1; persist(); toast('⏳ Test : portail du temps payé (gratuit)', '#ffd27a'); timeGo(); };
  CMDS['/quetetempsok'] = () => {
    if (!admin()) return;
    const q = tq();
    if (q.q === 0) q.q = 1;
    else if (q.q === 1) { q.k = 5; q.q = 2; q.st = [0, 0, 0]; }
    else if (q.q === 2) { q.st = [1, 1, 1]; q.q = 3; }
    else if (q.q === 3) { q.q = 4; q.dr = 0; dragonSpawn(); }
    else if (q.q === 4 && !q.dr) { if (PS.drag && !PS.drag.dead) { PS.drag.hp = 1; updateEnemyLabel(PS.drag); toast('Test : le Dragon ancien n’a plus qu’1 point de vie', '#ffd27a'); return; } q.dr = 1; }
    else if (q.q === 4) { questReward(); return; }
    else { o3reset(); return; }
    persist(); refreshStones(); toast('📜 Test : ' + qStatus(), '#ffe27a');
  };
  function o3reset() { X().tq = {q: 0, k: 0, st: [0, 0, 0], dr: 0}; persist(); refreshStones(); toast('📜 Test : quête du temps remise à zéro', '#ffe27a'); }

  /* =========================================================
     3. MONTGOLFIÈRE (vol lent au-dessus de l'archipel)
     ========================================================= */
  WORLDS.explo3_ciel = {name: 'Ciel de l’archipel', uni: 'origine', builder: 'explo3_ciel', theme: 'explo3_ciel', R: 96, req: 1, surEau: true, sub: 'En montgolfière au-dessus des îles'};
  THEMES.explo3_ciel = {ground: 0x2f8fd0, sand: 0x3aa0dc, sea: 0x3aa8e6, sky: 0xbfe6ff};
  const BAL_N = 6, BAL_MIN = 2, BAL_MAX = 58, PAD_TOP = 1.1;
  const BAL = {on: false, alt: 6, t: 0, chests: [], g: null, flame: null, acc: 0, landing: false, isles: [], warnT: 0};
  /* 2.176 : la montgolfière emmène sur les autres îles : on atterrit sur l'île de son choix */
  const ISLE_TOP = 1.4;
  const isleOk = id => { const w = WORLDS[id]; return !!w && (S.level >= (w.req || 1) || (S.unlockedCosmos && id === 'hub_cosmos')); };
  const balGot = i => { const b = X().bal; return b.day === today() && (b.got || []).includes(i); };
  function balloonModel(scale) {
    const g = new THREE.Group();
    const bk = lambert(0x9b6a3e);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.15, 1.7), bk), 0, -0.25, 0, g);
    [[0, 0.82], [0, -0.82], [0.82, 0], [-0.82, 0]].forEach(([x, z]) => add(new THREE.Mesh(new THREE.BoxGeometry(x ? 0.12 : 1.7, 1.0, z ? 0.12 : 1.7), bk), x, 0.25, z, g));
    [[0.75, 0.75], [-0.75, 0.75], [0.75, -0.75], [-0.75, -0.75]].forEach(([x, z]) => add(CYL(0.03, 0.03, 3.6, 0x5a3a22, 4), x * 1.4, 2.4, z * 1.4, g).rotation.set(z * 0.35, 0, -x * 0.35));
    const cols = [0xd9475b, 0xffc933, 0x3f8fd9, 0x7ee081];
    for (let k = 0; k < 4; k++) { const s = add(new THREE.Mesh(new THREE.SphereGeometry(2.7, 12, 10, k * Math.PI / 2, Math.PI / 2), lambert(cols[k])), 0, 6, 0, g); s.scale.y = 1.2; }
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.5, 0.8, 12, 1, true), lambert(0xd9475b)), 0, 3.0, 0, g); nd(g, 'montgolfiere');
    const fl = add(glowSprite(0xff9a3d, 1.4), 0, 3.0, 0, g);
    g.scale.setScalar(scale || 1);
    return {g, fl};
  }
  /* la place de chaque île dans l'archipel : la même vue du ciel et dans la Grande Mer du sous-marin */
  const places = window.ILES_ARCHIPEL = () => {
    const l = ['ile_depart', 'base'].concat(Object.keys(UNIVERSES).map(u => UNIVERSES[u].hub)).filter((id, i, a) => WORLDS[id] && a.indexOf(id) === i), inner = Math.min(9, l.length);
    return l.map((id, i) => { const ring = i < inner ? 0 : 1, n = ring ? l.length - inner : inner, j = ring ? i - inner : i, a = j / n * Math.PI * 2 + 0.4 + ring * 0.2, d = ring ? 76 : 40; return {id, i, x: Math.cos(a) * d, z: Math.sin(a) * d, r: 6 + (i % 2) * 2.5}; });
  };
  WORLD_BUILDERS.explo3_ciel = rand => {
    BAL.chests = []; BAL.isles = []; BAL.on = true; BAL.t = 0; BAL.alt = PAD_TOP + 3; BAL.landing = false;
    /* plateforme de départ au centre */
    add(CYL(7, 8, 1.2, 0x7cc45a, 20), 0, 0.5, 0); add(CYL(4.2, 4.2, 0.25, 0xa0773f, 16), 0, PAD_TOP, 0);
    colliders.push({x: 0, z: 0, r: 4.2, top: PAD_TOP});
    addLabel(add(new THREE.Group(), 0, 0, 0), 2.2, '🎈 Plateforme : descends ici pour atterrir', 'portal');
    /* les îles de l'archipel, vues d'en haut */
    const PL = places();
    const trunk = lambert(0x7a5232);
    W.mapIsles = [{x: 0, z: 0, r: 5, ground: 0xa0773f, sand: 0x7cc45a, name: '🎈 Plateforme'}]; /* dessinées sur la carte (drawMap) */
    PL.forEach(({id, i, x, z, r}) => {
      const w = WORLDS[id], T = THEMES[w.theme] || THEMES.prairie || {ground: 0x7ccf5a, sand: 0xf2dc94};
      add(CYL(r + 2.4, r + 3.2, 0.6, T.sand || 0xf2dc94, 18), x, 0.2, z); add(CYL(r, r + 1.5, 1.5, T.ground || 0x7ccf5a, 18), x, 0.6, z);
      const leaf = lambert(new THREE.Color(T.ground || 0x7ccf5a).offsetHSL(0, 0, -0.12).getHex());
      for (let k = 0; k < 4; k++) { const tx = x + Math.cos(k * 1.7 + i) * r * 0.55, tz = z + Math.sin(k * 1.7 + i) * r * 0.55; add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.4, 5), trunk), tx, 2, tz); add(new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.2, 6), leaf), tx, 3.6, tz); }
      colliders.push({x, z, r: r + 1, top: ISLE_TOP});
      BAL.isles.push({id, x, z, r: r + 1});
      W.mapIsles.push({id, x, z, r, ground: T.ground || 0x7ccf5a, sand: T.sand || 0xf2dc94, name: w.name, lock: () => !isleOk(id)});
      addLabel(add(new THREE.Group(), x, 0, z), 5, '🏝️ ' + esc(w.name) + '<br><span style="font-size:11px">' + (isleOk(id) ? 'Descends dessus pour y aller' : '🔒 niveau ' + (w.req || 1)) + '</span>', 'portal');
    });
    /* nuages qui dérivent */
    const cm = lambert(0xffffff, 0x8890a0);
    const cloud = (x, y, z, s) => { const g = new THREE.Group(); g.position.set(x, y, z); worldGroup.add(g); for (let k = 0; k < 5; k++) { const m = add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), cm), (k - 2) * 1.5 * s, (k % 2) * 0.6 * s, ((k * 7) % 3 - 1) * 0.9 * s, g); m.scale.set(1.5 * s, 0.9 * s, 1.2 * s); m.castShadow = false; } return g; };
    for (let i = 0; i < 16; i++) {
      const a = rand() * Math.PI * 2, d = 12 + rand() * 62, c = cloud(Math.cos(a) * d, 14 + rand() * 34, Math.sin(a) * d, 1.2 + rand() * 1.4), sp = (0.15 + rand() * 0.25) * (i % 2 ? 1 : -1), x0 = c.position.x;
      animated.push(t => { c.position.x = x0 + Math.sin(t * 0.05 * sp + i) * 6; });
    }
    /* les coffres flottants du jour, chacun posé sur un petit nuage */
    const r2 = rng(strHash('montgolfiere:' + today()) % 2147483000 + 3);
    for (let i = 0; i < BAL_N; i++) {
      const a = i / BAL_N * Math.PI * 2 + r2() * 0.8, d = 18 + r2() * 52, x = Math.cos(a) * d, z = Math.sin(a) * d, y = 12 + r2() * 36;
      cloud(x, y - 1.3, z, 1);
      const g = chestAt(x, z, y, balGot(i)); const y0 = y;
      animated.push(t => { g.position.y = y0 + Math.sin(t * 1.2 + i) * 0.35; g.rotation.y = t * 0.3 + i; });
      BAL.chests.push({g, x, y, z, i});
    }
    /* la montgolfière du joueur */
    const m = balloonModel(1); BAL.g = m.g; BAL.flame = m.fl; worldGroup.add(m.g);
  };
  function balChest(c) {
    const o = X(); if (o.bal.day !== today()) o.bal = {day: today(), got: [], n: o.bal.n || 0};
    if (o.bal.got.includes(c.i)) return;
    o.bal.got.push(c.i); o.bal.n = (o.bal.n || 0) + 1;
    const gold = 1500 + lvl() * 120, xp = 40 + lvl() * 20; giveGold(gold); gainXp(xp); openChest(c.g); sfx('chest');
    sparks(V3(c.x, c.y + 1, c.z), 0xffd84a, 16, 0.3);
    toast(`☁️ Coffre des nuages : +${fmt(gold)} $ · +${fmt(xp)} XP (${o.bal.got.length}/${BAL_N} aujourd’hui)`, '#ffd84a');
    persist(); achCheck();
  }
  function balLand() {
    if (worldId !== 'explo3_ciel' || BAL.landing) return;
    BAL.landing = true; BAL.on = false; bottomHud('explo3_balHud', null); closePanel();
    toast('🎈 La montgolfière atterrit en douceur', '#9fdcff');
    goBack('La montgolfière atterrit…');
  }
  function balLandOn(id) {
    if (BAL.landing) return;
    BAL.landing = true; BAL.on = false; bottomHud('explo3_balHud', null); closePanel();
    const w = WORLDS[id]; toast(`🎈 La montgolfière se pose sur ${w.name}`, '#9fdcff'); sfx('portal');
    travel(id, 'center', `🎈 ${w.name}`, null, 'air');
  }
  function balTick(dt) {
    if (worldId !== 'explo3_ciel') { if (BAL.on) { BAL.on = false; bottomHud('explo3_balHud', null); } return; }
    if (BAL.landing) { player.jy = BAL.alt; player.vy = 0; return; }
    if (!BAL.on) { BAL.on = true; BAL.t = 0; BAL.alt = Math.max(BAL.alt || 0, PAD_TOP + 3); }
    BAL.t += dt;
    if (player.riding) { try { setRiding(false); } catch (e) { void e; } }
    if (player.soar) player.soar = false;
    const up = keys['shift'] || FLY_UP, dn = keys['alt'] || FLY_DOWN, gmin = gAt(player.pos.x, player.pos.z) + BAL_MIN;
    if (BAL.t < 2.5) BAL.alt += 4 * dt;
    else if (up) BAL.alt += 6 * dt;
    else if (dn) BAL.alt -= 6 * dt;
    BAL.alt = Math.max(gmin, Math.min(BAL_MAX, BAL.alt));
    player.jy = BAL.alt; player.vy = 0; player.glide = false;
    if (BAL.g) { BAL.g.position.set(player.pos.x, BAL.alt - 0.05, player.pos.z); BAL.g.rotation.y = Math.sin(BAL.t * 0.4) * 0.15; }
    if (BAL.flame) BAL.flame.scale.setScalar(up || BAL.t < 2.5 ? 2.2 + Math.random() * 0.6 : 1.1 + Math.sin(BAL.t * 6) * 0.15);
    for (const c of BAL.chests) { if (c.g.userData.open) continue; if (Math.hypot(player.pos.x - c.x, player.pos.z - c.z) < 3.4 && Math.abs(BAL.alt - c.g.position.y) < 3.2) balChest(c); }
    { const bu = document.getElementById('bUp'), bd = document.getElementById('bDown'); if (bu && bu.style.display !== 'block') bu.style.display = 'block'; if (bd && bd.style.display !== 'block') bd.style.display = 'block'; }
    if (BAL.t > 3 && Math.hypot(player.pos.x, player.pos.z) < 4 && BAL.alt <= PAD_TOP + BAL_MIN + 0.3) { balLand(); return; }
    BAL.warnT -= dt;
    if (BAL.t > 3) for (const is of BAL.isles) {
      if (Math.hypot(player.pos.x - is.x, player.pos.z - is.z) > is.r || BAL.alt > ISLE_TOP + BAL_MIN + 0.4) continue;
      if (!isleOk(is.id)) { if (BAL.warnT <= 0) { BAL.warnT = 3; toast(`🔒 ${WORLDS[is.id].name} : niveau ${WORLDS[is.id].req} requis`, '#ff9a8b'); } BAL.alt += 3; break; }
      balLandOn(is.id); return;
    }
    BAL.acc += dt; if (BAL.acc < 0.2) return; BAL.acc = 0;
    if (mapOpen) { bottomHud('explo3_balHud', null); return; } /* ne cache pas les îles de la grande carte */
    const left = BAL_N - BAL.chests.filter(c => c.g.userData.open).length, keysTxt = IS_TOUCH ? '▲ ▼' : 'Maj / Alt';
    bottomHud('explo3_balHud', `🎈 ${Math.round(BAL.alt)} m · ☁️ coffres : ${left} · ${keysTxt} monter/descendre · descends sur une île pour y aller`);
  }
  HOOK.speed.push(() => (worldId === 'explo3_ciel' ? 0.55 : 1));
  function balBoard() {
    if (worldId === 'explo3_ciel') { openPanel('explo3_bal'); return; }
    if (!W || !(attrHere() || W.baseIsle)) { toast('🎈 La montgolfière t’attend sur l’Île de départ et ta Base, près du port.', '#9fdcff'); return; }
    if (player.dying || (typeof voyage !== 'undefined' && voyage)) { toast('Pas maintenant !', '#ff9a8b'); return; }
    if (typeof WX !== 'undefined' && WX.tor && WX.tor.caught) { toast('🌪️ Impossible de décoller dans la tornade !', '#ff9a8b'); return; }
    saveRet(); BAL.alt = PAD_TOP + 3; BAL.t = 0;
    toast(IS_TOUCH ? '🎈 Décollage ! ▲ pour monter, ▼ pour descendre. Attrape les coffres dans les nuages !' : '🎈 Décollage ! Maj pour monter, Alt (Option) pour descendre. Attrape les coffres dans les nuages !', '#9fdcff');
    travel('explo3_ciel', 'center', 'Tu montes dans la montgolfière…', () => { player.pos.set(0, 0, 0); player.jy = PAD_TOP + 3; }, 'air');
  }
  PANELS.explo3_bal = {
    title: () => '🎈 Montgolfière',
    html: () => {
      const b = X().bal, n = b.day === today() ? (b.got || []).length : 0;
      let h = `<div class="item"><b>🎈 Montgolfière</b><small>Vole doucement au-dessus de l’archipel. Dirige-toi avec les flèches (ou le joystick), monte avec ${IS_TOUCH ? '▲' : 'Maj'} et descends avec ${IS_TOUCH ? '▼' : 'Alt (Option)'}. Des coffres flottent dans les nuages : touche-les pour les ouvrir (${n}/${BAL_N} aujourd’hui, de nouveaux chaque jour).</small></div>`;
      if (worldId === 'explo3_ciel') h += '<div class="item"><b>Atterrir</b><small>Descends sur une île pour y aller (il faut le bon niveau), descends sur la plateforme du centre pour revenir d’où tu viens, ou atterris tout de suite ici.</small><button class="btn green" data-act="explo3_balland">Atterrir maintenant</button></div>';
      else if (W && (attrHere() || W.baseIsle)) h += '<div class="item"><b>Décoller</b><small>La montgolfière est gratuite.</small><button class="btn green" data-act="explo3_balgo">Monter dans la montgolfière</button></div>';
      else h += '<div class="item"><b>Où la trouver ?</b><small>Sur l’Île de départ et ta Base, près du port.</small></div>';
      return h;
    }
  };
  ACTS.explo3_balland = () => balLand();
  ACTS.explo3_balgo = () => { closePanel(); balBoard(); };
  HOOK.world.push(id => {
    if (!S || !W || OWN.has(id) || !(attrHere(id) || W.baseIsle)) return;
    if (W.baseIsle && typeof MP !== 'undefined' && MP.visit) return;
    let c = W.depart ? DEP_SPOTS.ballon : [[-14, R - 10], [14, R - 10], [-17, R - 16], [17, R - 16], [-10, R - 18], [10, R - 18]].find(([x, z]) => Math.hypot(x, z) < edge(x, z) - 3 && clearAt(x, z, 2.6) && noTree(x, z));
    if (!c) { const p = spotOn('ballon', 14, R - 7, 2.6, noTree) || spotOn('ballon', 14, R - 7, 2.6); if (p) c = [p.x, p.z]; }
    if (!c) return;
    const [x, z] = c, y = hAt(x, z), m = balloonModel(0.9); m.g.position.set(x, y + 0.3, z); worldGroup.add(m.g);
    animated.push(t => { m.g.position.y = y + 0.3 + Math.sin(t * 1.1) * 0.08; m.fl.scale.setScalar(1 + Math.sin(t * 5) * 0.15); });
    addLabel(m.g, 9, '🎈 Montgolfière', 'portal');
    colliders.push({x, z, r: 1.3, air: BAL_AIR}); /* air : la toile est bien plus large que la nacelle, aucun arbre ne doit y pousser */
    interactables.push({pos: V3(x, 0, z), r: 2.8, label: 'Monter dans la montgolfière (E)', action: balBoard});
  });
  CMDS['/montgolfiere'] = () => { if (worldId === 'explo3_ciel' || !(W && (attrHere() || W.baseIsle))) openPanel('explo3_bal'); else balBoard(); };
  CMDS['/montgolfiereok'] = () => {
    if (!admin()) return;
    const o = X(); o.bal = {day: today(), got: [], n: o.bal.n || 0}; persist();
    toast('🎈 Test : coffres des nuages remplis', '#9fdcff');
    if (worldId === 'explo3_ciel') { BAL.chests.forEach(c => { c.g.userData.open = false; c.g.userData.lid.rotation.x = 0; }); const c = BAL.chests[0]; if (c) { player.pos.set(c.x + 4, 0, c.z); BAL.alt = c.y; } return; }
    saveRet(); BAL.t = 0; BAL.alt = PAD_TOP + 3;
    travel('explo3_ciel', 'center', 'Montgolfière (test)', () => { player.pos.set(0, 0, 0); }, 'air');
  };

  /* =========================================================
     4. GROTTES OBSCURES
     ========================================================= */
  WORLDS.explo3_grotte = {name: 'Grottes obscures', uni: 'origine', builder: 'explo3_grotte', theme: 'explo3_grotte', R: 44, req: 1, souterrain: true, sub: 'Sous les îles : torche, minerais lumineux, chauves-souris'};
  THEMES.explo3_grotte = {ground: 0x3b3640, sand: 0x2b2730, sea: 0x07070c, sky: 0x040406, fog: [6, 36], dim: true};
  const CV = {light: null, flame: null, uni: 'origine', t: 0};
  function caveOres(uni) {
    const ok = Object.values(WORLDS).filter(w => w.uni === uni && w.ore && ORES[w.ore]);
    let list = ok.filter(w => (w.req || 1) <= lvl()).map(w => w.ore);
    if (!list.length) list = ok.map(w => w.ore).slice(0, 1);
    if (!list.length) list = ['fer'].filter(k => ORES[k]);
    return [...new Set(list)];
  }
  WORLD_BUILDERS.explo3_grotte = rand => {
    const ret = X().ret || {}, from = WORLDS[ret.w], uni = from && UNIVERSES[from.uni] ? from.uni : 'origine'; CV.uni = uni;
    /* noir complet : pas de ciel ni de nuages */
    worldGroup.children.forEach(c => { if (c.position.y >= 25) c.visible = false; });
    hemi.intensity = 0.16; hemi.color.set(0x7a78a0); sun.intensity = 0.06;
    try { skyMat.uniforms.glowAmt.value = 0; skyMat.uniforms.top.value.set(0x020203); skyMat.uniforms.bottom.value.set(0x040406); skyDome.visible = false; } catch (e) { void e; }
    const rockM = lambert(0x4a4450), rockD = lambert(0x2f2a36);
    /* parois tout autour */
    for (let i = 0; i < 34; i++) { const a = i / 34 * Math.PI * 2, d = R + 1 + (i % 3), s = 4 + (i % 4) * 1.5; if (Math.abs(a - Math.PI / 2) < 0.12) continue; const m = add(new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), i % 2 ? rockM : rockD), Math.cos(a) * d, s * 0.6, Math.sin(a) * d); m.scale.y = 1.8; }
    /* stalagmites (par terre) et stalactites (au plafond) */
    const r = rng(strHash('grotte:' + (ret.w || 'x')) % 2147483000 + 9), avoid = [{x: 0, z: R - 5, r: 7}, {x: 0, z: 0, r: 5}];
    for (let i = 0; i < 26; i++) { const p = freeSpot(r, 6, R - 3, avoid), h = 1.5 + r() * 3; add(new THREE.Mesh(new THREE.ConeGeometry(0.5 + r() * 0.6, h, 6), i % 2 ? rockM : rockD), p.x, h / 2, p.z); colliders.push({x: p.x, z: p.z, r: 0.8}); }
    for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R, h = 2 + r() * 4, m = add(new THREE.Mesh(new THREE.ConeGeometry(0.4 + r() * 0.6, h, 6), rockD), Math.cos(a) * d, 13 - h / 2, Math.sin(a) * d); m.rotation.x = Math.PI; }
    /* champignons et cristaux qui brillent un peu (pour se repérer) */
    const glowCols = [0x5ff0ff, 0xb48cff, 0x7ee0a1];
    for (let i = 0; i < 12; i++) { const p = freeSpot(r, 6, R - 3, avoid), c = glowCols[i % 3]; add(new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), new THREE.MeshBasicMaterial({color: c})), p.x, 0.4, p.z).scale.y = 1.8; const gl = add(glowSprite(c, 1.6), p.x, 0.6, p.z); const ph = i; animated.push(t => { gl.material.opacity = 0.35 + Math.sin(t * 1.3 + ph) * 0.2; }); }
    /* minerais lumineux */
    const ores = caveOres(uni);
    for (let i = 0; i < 16; i++) {
      const p = freeSpot(r, 7, R - 4, avoid), ore = ores[i % ores.length];
      try {
        makeOreNode(p.x, p.z, ore); const node = oreNodes[oreNodes.length - 1];
        if (node && node.g) { const gl = glowSprite(ORES[ore].color, 3.2); gl.position.y = 1.1; node.g.add(gl); const ph = i; animated.push(t => { gl.scale.setScalar(2.8 + Math.sin(t * 2 + ph) * 0.5); }); }
      } catch (e) { void e; }
    }
    /* la torche du joueur (une lumière qui le suit) */
    CV.light = new THREE.PointLight(0xffa64a, 1.7, 18, 1.4); worldGroup.add(CV.light);
    CV.flame = glowSprite(0xffb347, 1.3); worldGroup.add(CV.flame);
    /* chauves-souris */
    MOBS.pool = ['chauvesouris', 'chauvegivre', 'chauvesourisor'].filter(k => ENEMIES[k]); if (!MOBS.pool.length) MOBS.pool = mobPool('origine');
    MOBS.mult = 1.2; MOBS.lv = 2; MOBS.tag = ' des grottes'; MOBS.rMin = 10; MOBS.avoid = [{x: 0, z: R - 5, r: 10}];
    for (let i = 0; i < 9; i++) mobSpawnAt(r);
    /* la sortie */
    backThing(0, R - 6, 'Sortie des grottes', '🕳️', 0x9fdcff, 'Tu remontes à la surface…');
    const pl = new THREE.PointLight(0x9fdcff, 0.8, 12); pl.position.set(0, 3, R - 6); worldGroup.add(pl);
    addLabel(add(new THREE.Group(), 0, 0, R - 11), 2.6, '🔦 Grottes obscures' + (UNIVERSES[uni] ? ' — ' + esc(UNIVERSES[uni].name) : ''), 'portal');
  };
  function caveTick(dt) {
    if (worldId !== 'explo3_grotte' || !CV.light) return;
    CV.t += dt; const hx = player.pos.x + Math.sin(player.rot || 0) * 0.5, hz = player.pos.z + Math.cos(player.rot || 0) * 0.5, y = (player.jy || 0) + 2.4;
    CV.light.position.set(hx, y, hz); CV.light.intensity = 1.6 + Math.sin(CV.t * 13) * 0.08 + Math.sin(CV.t * 7.3) * 0.1;
    if (CV.flame) { CV.flame.position.set(hx, y - 0.2, hz); CV.flame.scale.setScalar(1.2 + Math.sin(CV.t * 11) * 0.15); }
  }
  HOOK.travel.push(() => { CV.light = null; CV.flame = null; });
  HOOK.ore.push(() => (worldId === 'explo3_grotte' ? 1.5 : 1));
  function goCave(after) {
    if (worldId === 'explo3_grotte') { log('Tu es dans les Grottes obscures : mine les minerais qui brillent (×1,5) et fais attention aux chauves-souris !', '#9fdcff'); return; }
    if (player.dying || (typeof voyage !== 'undefined' && voyage)) { toast('Pas maintenant !', '#ff9a8b'); return; }
    saveRet(); travel('explo3_grotte', 'dock', 'Tu descends dans les grottes…', after, 'portal');
  }
  HOOK.world.push(id => {
    if (!W || !attrHere(id) || OWN.has(id)) return;
    const p = (W.depart && depSpot('grottes')) || spotOn('grotte', 17, R - 6, 3.2); if (!p) return;
    const g = new THREE.Group(); g.position.set(p.x, hAt(p.x, p.z), p.z); faceCenter(g, p.x, p.z); worldGroup.add(g);
    const mound = add(new THREE.Mesh(new THREE.DodecahedronGeometry(3, 0), lambert(0x7a7268)), 0, 1.2, -0.6, g); mound.scale.set(1.3, 0.95, 1.0);
    add(new THREE.Mesh(new THREE.CircleGeometry(1.4, 16), new THREE.MeshBasicMaterial({color: 0x050505})), 0, 1.2, 2.25, g);
    add(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 1.6), new THREE.MeshBasicMaterial({color: 0x15131a})), 0, 0.06, 2.4, g);
    const gl = add(glowSprite(0xffa64a, 1.6), 1.7, 2.2, 2.3, g); add(CYL(0.06, 0.08, 1.6, 0x6b4a2e, 5), 1.7, 1.2, 2.3, g); nd(g, 'grotte');
    animated.push(t => { gl.scale.setScalar(1.4 + Math.sin(t * 9) * 0.2); });
    addLabel(g, 4.6, '🕳️ Entrée des grottes', 'portal');
    colliders.push({x: p.x, z: p.z, r: 2.6});
    const f = frontOf(p.x, p.z, 3.6);
    interactables.push({pos: V3(f.x, 0, f.z), r: 2.6, label: 'Descendre dans les grottes obscures (E)', action: () => goCave()});
  });
  CMDS['/grottes'] = () => goCave();
  CMDS['/grottesok'] = () => {
    if (!admin()) return;
    const tp = () => { const o = oreNodes.find(n => n.respawn <= 0); if (o) { player.pos.set(o.pos.x + 2, 0, o.pos.z); player.jy = gAt(player.pos.x, player.pos.z); } };
    if (worldId === 'explo3_grotte') tp(); else goCave(() => setTimeout(tp, 50));
  };

  /* =========================================================
     RÉCOMPENSES, BOUCLE, AIDE, ACTIVITÉS
     ========================================================= */
  HOOK.kill.push(e => {
    if (!e || !e.explo3) return;
    if (e.explo3boss) { if (e === PS.drag) PS.drag = null; dragonDown(); return; }
    if (e.explo3 === worldId && MOBS.pool) MOBS.wait.push({t: 25, w: worldId});
    if (e.explo3 === 'explo3_passe') {
      const q = tq();
      if (q.q === 1 && (q.k || 0) < 5) { q.k = (q.k || 0) + 1; persist(); toast(q.k < 5 ? `⚔️ Monstre ancien battu (${q.k}/5)` : '⚔️ 5 monstres anciens battus ! Va voir Brunehilde, au village de bois (à l’est).', '#ffe27a'); }
    }
  });
  const RW = {explo3_miroir: [2, 1.5], explo3_passe: [1.5, 1.4], explo3_grotte: [1.3, 1.25]};
  HOOK.gold.push(e => (e && e.explo3 && !e.explo3boss && RW[e.explo3] ? RW[e.explo3][0] : 1));
  HOOK.xp.push(e => (e && e.explo3 && !e.explo3boss && RW[e.explo3] ? RW[e.explo3][1] : 1));
  HOOK.tick.push(dt => { if (!S || !W) return; const d = dt || 0.016; mobTick(d); balTick(d); caveTick(d); });

  ACT_INFO['/miroir'] = ['aventure', '🪞 Monde miroir', 'Un miroir magique (sur ta Base et sur l’Île de départ) t’emmène dans une copie de ta Base, aux couleurs inversées et en pleine nuit. Monstres plus forts, mais plus d’or, et 4 coffres rares par jour.'];
  ACT_INFO['/voyagetemps'] = ['aventure', '⏳ Voyage dans le temps', 'Le vieux portail de l’Île de départ t’emmène 1000 ans en arrière : château, chevaliers, quête en 5 étapes et Dragon ancien. Premier voyage 20 000 $, ensuite gratuit.'];
  ACT_INFO['/montgolfiere'] = ['aventure', '🎈 Montgolfière', 'Monte dans la montgolfière (Île de départ et Base) et vole doucement au-dessus de l’archipel. Descends sur une île pour y aller, et attrape les coffres cachés dans les nuages (nouveaux chaque jour).'];
  ACT_INFO['/grottes'] = ['aventure', '🔦 Grottes obscures', 'Une entrée de grotte sur l’Île de départ. Dans le noir, ta torche t’éclaire : mine les minerais lumineux (×1,5) et bats les chauves-souris.'];
  ACTIVITIES.push(['🪞 Monde miroir', '/miroir'], ['⏳ Voyage dans le temps', '/voyagetemps'], ['🎈 Montgolfière', '/montgolfiere'], ['🔦 Grottes obscures', '/grottes']);
  HELP_EXTRA.push(
    '<div class="item"><b>🪞 Monde miroir</b><small>Touche le miroir magique sur ta Base ou sur l’Île de départ (ou tape /miroir). Tu arrives dans une copie de ta Base : couleurs inversées, nuit éternelle. Les monstres du miroir sont 50 % plus forts mais donnent 2 fois plus d’or. 4 coffres rares à trouver, une fois par jour chacun. Pour revenir, reprends le miroir près du port.</small></div>',
    '<div class="item"><b>⏳ Voyage dans le temps</b><small>Sur l’Île de départ, touche le vieux portail de pierre (ou /voyagetemps). Le premier voyage coûte 20 000 $ (on te demande de confirmer), ensuite c’est gratuit. Il y a 1000 ans : château, village de bois, chevaliers, monstres anciens plus forts. Parle aux habitants pour suivre la quête en 5 étapes et bats le Dragon ancien. Récompense : l’Épée du roi Arthème et l’armure du chevalier ancien, uniques ! Retour par le portail au sud.</small></div>',
    '<div class="item"><b>🎈 Montgolfière</b><small>Sur l’Île de départ et ta Base, près du port, monte dans la montgolfière (gratuit). Elle vole doucement : dirige-toi, monte avec Maj (▲) et descends avec Alt (▼). Touche les coffres posés sur les nuages (de nouveaux chaque jour). Pose-toi sur une île pour y aller (il faut le bon niveau), ou sur la plateforme du centre pour revenir d’où tu viens.</small></div>',
    '<div class="item"><b>🔦 Grottes obscures</b><small>L’Île de départ a une entrée de grotte (ou /grottes). Il fait tout noir : ta torche éclaire autour de toi. Mine les minerais qui brillent (ils en donnent 1,5 fois plus) et attention aux chauves-souris ! Ressors par la sortie, au sud.</small></div>'
  );
  AIDE_EXTRA.push(
    '🪞 Monde miroir (/miroir) : ta Base à l’envers, la nuit, monstres plus forts et 4 coffres rares par jour',
    '⏳ Voyage dans le temps (/voyagetemps) : 1000 ans en arrière, quête en 5 étapes, Dragon ancien (1er voyage 20 000 $)',
    '🎈 Montgolfière (/montgolfiere) : vole au-dessus de l’archipel, descends sur une île pour y aller et attrape les coffres des nuages',
    '🔦 Grottes obscures (/grottes) : torche, minerais lumineux et chauves-souris'
  );
  CMD_EXTRA.push(
    ['Monde miroir', '/miroir', false], ['Voyage dans le temps', '/voyagetemps', false], ['Montgolfière', '/montgolfiere', false], ['Grottes obscures', '/grottes', false],
    ['Monde miroir : coffres remplis + aller au 1er coffre (test)', '/miroirok', true],
    ['Voyage dans le temps gratuit (test)', '/tempsok', true],
    ['Quête du temps : étape suivante (test)', '/quetetempsok', true],
    ['Montgolfière : coffres remplis + décoller (test)', '/montgolfiereok', true],
    ['Grottes : aller à un minerai (test)', '/grottesok', true]
  );
  TUTO_EXTRA.push({t: '🎈 Montgolfière et grottes', d: 'Près du port de l’Île de départ, une montgolfière t’attend pour voler jusqu’aux autres îles et attraper des coffres dans les nuages. Et cherche l’entrée des grottes obscures : ta torche t’y éclairera !'});
  ACH.push(
    {id: 'explo3_temps', name: 'Voyageur du temps', what: 'étapes de la quête d’il y a 1000 ans', t: [1, 3, 5], title: 'Héros d’autrefois', get: () => (S && S.explo3 && S.explo3.tq ? S.explo3.tq.q || 0 : 0)},
    {id: 'explo3_coffres', name: 'Chasseur de coffres', what: 'coffres du miroir et des nuages', t: [1, 15, 60], title: 'Pilleur de nuages', get: () => (S && S.explo3 ? ((S.explo3.mir && S.explo3.mir.n) || 0) + ((S.explo3.bal && S.explo3.bal.n) || 0) : 0)}
  );
})();
