/* 2.242 : un jeu encore plus attachant
   1. série de jours 🔥 : une flamme qui grandit chaque jour où tu joues, avec des paliers (3, 7, 14, 30, 60, 100 jours) ; 2 boucliers par mois protègent la série ;
   2. maîtrise des armes : les « armes qui grandissent » laissent une traînée lumineuse de la couleur de leur étape ;
   3. compagnon qui s'attache à toi : une barre d'amitié par compagnon, des tours (assis, danse, saut), un cadeau de temps en temps, des cœurs quand tu reviens ;
   4. rivalités entre amis : « Léo t'a dépassé ! » (niveau, force, série), et un défi d'une semaine contre un ami ;
   5. rendez-vous du soir : un boss du soir apparaît près de toi entre 19 h et 20 h (une fois par jour) ;
   6. le mystère de l'île : une histoire en chapitres, un nouveau chapitre chaque semaine ;
   7. gros lots rares : un JACKPOT très rare à la pêche, à la mine et sur les monstres, annoncé aux joueurs du même monde. */
(() => {
  'use strict';
  SAVE_MAPS.push('att136');
  const A = () => {
    if (!S.att136 || typeof S.att136 !== 'object' || Array.isArray(S.att136)) S.att136 = {};
    const a = S.att136;
    ['st', 'pf', 'rv', 'duel', 'boss', 'ch', 'jp'].forEach(k => { if (!a[k] || typeof a[k] !== 'object' || Array.isArray(a[k])) a[k] = {}; });
    if (!a.ch.prog || typeof a.ch.prog !== 'object') a.ch.prog = {};
    return a;
  };
  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const bar = (r, col) => `<div style="height:8px;border-radius:6px;background:#e8e3d4;overflow:hidden;margin-top:4px"><div style="height:100%;width:${Math.round(Math.max(0, Math.min(1, r)) * 100)}%;background:${col || '#ffb84a'}"></div></div>`;
  const outdoors = () => W && !W.jeu && !W.interior && !voyage && !W.arena && !W.tower && !W.space;
  const big = (txt, col) => { try { if (typeof window.inp134 === 'function') window.inp134(); } catch (e) { void e; } toast(txt, col); };
  const refresh = () => { try { refreshHud(true); renderHotbar(); } catch (e) { void e; } };
  const uniNow = () => (W && PET_UNI[W.uni] ? W.uni : 'origine');
  function egg(gold) {
    S.eggs = S.eggs || [];
    if (S.eggs.length >= 9) { const g = gold ? 4000 + S.level * 200 : 1200 + S.level * 60; S.gold += g; return `+${fmt(g)} $ (tu as déjà 9 œufs)`; }
    eggGive(uniNow(), !!gold); return gold ? '✨ un œuf doré' : '🥚 un œuf';
  }
  let lastIn = 0;
  ['keydown', 'pointerdown', 'touchstart'].forEach(ev => window.addEventListener(ev, () => { lastIn = performance.now(); }, {capture: true, passive: true}));
  const active = () => running && S && !SPEC_ON && !document.hidden && performance.now() - lastIn < 90000;

  /* =========================================================
     1. SÉRIE DE JOURS 🔥
     ========================================================= */
  const MILES = [[3, 'Petite flamme'], [7, 'Flamme d’une semaine'], [14, 'Grand feu'], [30, 'Feu d’un mois'], [60, 'Brasier'], [100, 'Flamme éternelle']];
  const SHIELDS = 2;
  const monthKey = () => { const d = new Date(srvNow()); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
  const shieldsLeft = () => { const s = A().st; if (s.m !== monthKey()) { s.m = monthKey(); s.used = 0; } return Math.max(0, SHIELDS - (s.used || 0)); };
  function streakDay() {
    const s = A().st, d = dayNow();
    if (s.last === d) return;
    let msg = '';
    if (s.last === d - 1) s.n = (s.n || 0) + 1;
    else if (s.n && d - s.last >= 2 && d - s.last - 1 <= shieldsLeft()) { const miss = d - s.last - 1; s.used = (s.used || 0) + miss; s.n += 1; msg = `🛡️ Bouclier utilisé pour ${miss} jour(s) manqué(s) : ta série est protégée. `; }
    else { if ((s.n || 0) >= 3) msg = `💨 Ta série de ${s.n} jours s’est éteinte… Une nouvelle commence ! `; s.n = 1; }
    s.last = d; s.best = Math.max(s.best || 0, s.n);
    const g = Math.min(3000, 100 + s.n * 25 + S.level * 5); S.gold += g;
    const out = [`+${fmt(g)} $`];
    const mi = MILES.find(m => m[0] === s.n);
    if (mi) { const k = MILES.indexOf(mi) + 1; const g2 = 1000 * k * k; S.gold += g2; out.push(`+${fmt(g2)} $`); out.push(egg(k >= 3)); S.inv.potion = (S.inv.potion || 0) + 3 * k; out.push(`+${3 * k} potions`); }
    big(`${msg}🔥 Série de ${s.n} jour${s.n > 1 ? 's' : ''} !${mi ? ` Palier « ${mi[1]} » !` : ''} ${out.join(' · ')}`, mi ? '#ffd84a' : '#ffb84a');
    sfx(mi ? 'level' : 'coin', 0.3); persist(); refresh();
  }
  window.att136s = () => { try { const n = S && S.att136 && S.att136.st && S.att136.st.n; return n ? `🔥 ${n}` : ''; } catch (e) { return ''; } };

  /* =========================================================
     2. TRAÎNÉES DES ARMES (maîtrise : « armes qui grandissent »)
     ========================================================= */
  const ST_XP = [0, 50, 200, 600, 1500], ST_COL = [0xc8d0e0, 0x7ee0a1, 0x7fb8ff, 0xc48cff, 0xffc933];
  const stageOf = id => { const x = Math.max(0, +(S.combat2 && S.combat2.wxp && S.combat2.wxp[id]) || 0); let s = 0; ST_XP.forEach((v, i) => { if (x >= v) s = i; }); return s; };
  window.stage136 = stageOf;
  const TR = {left: 0, col: 0, n: 0};
  { const a0 = window.attack; if (typeof a0 === 'function') window.attack = function () { const t0 = player.atkT; const r = a0.apply(this, arguments); try { if (player.atkT === 0 && t0 !== 0 && A().trail !== 0) { const st = stageOf(curWeaponId()); if (st >= 1) { TR.left = (player.atkDur || 0.3) * 1.1; TR.col = ST_COL[st]; TR.n = st; } } } catch (e) { void e; } return r; }; }
  const tipV = new THREE.Vector3();
  function trailTick(dt) {
    if (TR.left <= 0 || !weaponMesh) return; TR.left -= dt;
    try { weaponMesh.getWorldPosition(tipV); sparks(tipV.clone(), TR.col, 2 + TR.n, 0.18); } catch (e) { void e; }
  }

  /* =========================================================
     3. COMPAGNON QUI S'ATTACHE À TOI
     ========================================================= */
  const FR_LV = [[20, 'assis', '🐾 S’asseoir'], [40, 'danse', '💃 Danser'], [60, 'cadeau', '🎁 Te rapporte des cadeaux'], [80, 'coeurs', '💕 Fête ton retour'], [100, 'ami', '🏅 Meilleur ami : +5 % d’XP']];
  const petsOut = () => { try { return (typeof petsCur === 'function' ? petsCur() : []) || []; } catch (e) { return []; } };
  const pf = uid => { const P2 = A().pf; if (!P2[uid] || typeof P2[uid] !== 'object') P2[uid] = {f: 0, g: 0}; return P2[uid]; };
  const pName = pt => esc(pt.name || 'ton compagnon');
  function friendAdd(n) {
    petsOut().forEach(pt => {
      const p = pf(pt.uid), b = p.f; p.f = Math.min(100, p.f + n);
      const L = FR_LV.find(l => b < l[0] && p.f >= l[0]);
      if (L) { big(`💞 ${pName(pt)} t’aime encore plus (amitié ${L[0]}) : ${L[2]} !${L[1] === 'assis' || L[1] === 'danse' ? ' (/tours)' : ''}`, '#ffb0d0'); hearts(pt.uid); sfx('level', 0.2); }
    });
  }
  const objOf = uid => ((typeof PET !== 'undefined' && PET.objs) || []).find(o => o.uid === uid);
  function hearts(uid) { const o = objOf(uid); if (!o) return; try { sparks(o.g.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xff6fa8, 14, 0.5); } catch (e) { void e; } }
  const TRICK = {o: null, k: '', t: 0, s0: null};
  function trick(k) {
    const L = petsOut(); if (!L.length) { toast('Sors d’abord un compagnon (Compagnons)', '#ff9a8b'); return; }
    const pt = L[0], p = pf(pt.uid), need = k === 'assis' ? 20 : k === 'danse' ? 40 : 0;
    if (p.f < need) { toast(`${pName(pt)} n’est pas encore assez ton ami pour ça (amitié ${Math.floor(p.f)}/${need})`, '#ff9a8b'); return; }
    const o = objOf(pt.uid); if (!o) return;
    trickEnd(); TRICK.o = o; TRICK.k = k; TRICK.t = 0; TRICK.s0 = o.g.scale.clone();
    friendAdd(0.3); hearts(pt.uid); sfx('magic', 0.15);
  }
  function trickEnd() { const o = TRICK.o; if (o && TRICK.s0) { o.g.scale.copy(TRICK.s0); o.g.rotation.z = 0; } TRICK.o = null; }
  function trickTick(dt) {
    const o = TRICK.o; if (!o) return; TRICK.t += dt; const t = TRICK.t, s0 = TRICK.s0;
    if (!o.g.parent || t > 2.4) { trickEnd(); return; }
    if (TRICK.k === 'assis') o.g.scale.set(s0.x * 1.08, s0.y * 0.72, s0.z * 1.08);
    else if (TRICK.k === 'danse') { o.g.rotation.z = Math.sin(t * 9) * 0.35; const b = 1 + Math.abs(Math.sin(t * 9)) * 0.12; o.g.scale.set(s0.x * b, s0.y * (2 - b), s0.z * b); }
    else { const b = 1 + Math.abs(Math.sin(t * 6)) * 0.3; o.g.scale.set(s0.x / b, s0.y * b, s0.z / b); }
  }
  let petMin = 0, giftT = 0;
  function petTick136(dt) {
    if (!active() || !petsOut().length) return;
    petMin += dt; if (petMin >= 60) { petMin = 0; friendAdd(0.6); }
    giftT += dt; if (giftT >= 1200) { giftT = 0; const pt = petsOut().find(x => pf(x.uid).f >= 60); if (pt) petGift(pt); }
  }
  function petGift(pt) {
    const r = Math.random(), out = [];
    if (r < 0.45) { const g = 300 + S.level * 40; S.gold += g; out.push(`${fmt(g)} $`); }
    else if (r < 0.8) { S.inv.potion = (S.inv.potion || 0) + 3; out.push('3 potions'); }
    else if (r < 0.97) { S.inv.mpotion = (S.inv.mpotion || 0) + 2; out.push('2 potions de mana'); }
    else out.push(egg(false));
    big(`🐾 ${pName(pt)} te rapporte un cadeau : ${out.join(' · ')} !`, '#ffb0d0'); hearts(pt.uid); sfx('coin', 0.3); persist(); refresh();
  }
  HOOK.xp.push(() => (petsOut().some(pt => pf(pt.uid).f >= 100) ? 1.05 : 1));
  HOOK.kill.push(e => { if (e && petsOut().length) friendAdd(0.15); });
  function petWelcome() { setTimeout(() => { petsOut().forEach(pt => { if (pf(pt.uid).f >= 80) { hearts(pt.uid); setTimeout(() => hearts(pt.uid), 600); toast(`💕 ${pName(pt)} est tout content de te revoir !`, '#ffb0d0'); } }); }, 2500); }

  /* =========================================================
     4. RIVALITÉS ENTRE AMIS
     ========================================================= */
  const RSTAT = {lvl: ['niveau', () => S.level || 1], pow: ['force', () => Math.floor(S.power || 0)], streak: ['série de jours', () => (A().st.n || 0)]};
  const friendsWith = () => ((typeof MP !== 'undefined' && MP.friends && MP.friends.friends) || []).filter(f => f && f.stats);
  const weekNow = () => Math.floor((dayNow() + 3) / 7); /* semaine qui commence le lundi */
  function rivalCheck() {
    const rv = A().rv;
    friendsWith().forEach(f => Object.keys(RSTAT).forEach(k => {
      const his = +f.stats[k] || 0, mine = RSTAT[k][1](), key = f.pseudo + '|' + k, was = rv[key];
      const ahead = his > mine ? 1 : 0;
      if (was === 0 && ahead === 1) { big(`🏁 ${esc(f.pseudo)} t’a dépassé en ${RSTAT[k][0]} (${fmt(his)} contre ${fmt(mine)}) ! Relève le défi : /rivaux`, '#ffd84a'); sfx('magic', 0.2); }
      rv[key] = ahead;
    }));
    duelCheck();
  }
  function duelCheck() {
    const d = A().duel; if (!d.who) return;
    if (weekNow() <= d.w) return;
    const f = friendsWith().find(x => x.pseudo === d.who); if (!f) return;
    const mine = RSTAT[d.k][1]() - d.m0, his = (+f.stats[d.k] || 0) - d.h0, won = mine > his;
    if (won) { const g = 3000 + S.level * 150; S.gold += g; big(`🏆 Défi de la semaine gagné contre ${esc(d.who)} (${RSTAT[d.k][0]} : +${fmt(mine)} contre +${fmt(his)}) ! +${fmt(g)} $ · ${egg(false)}`, '#ffd84a'); sfx('level'); }
    else big(`🤝 Défi de la semaine contre ${esc(d.who)} : +${fmt(mine)} pour toi, +${fmt(his)} pour lui ou elle. Retente ta chance ! (/rivaux)`, '#c9bfff');
    A().duel = {}; persist(); refresh();
  }
  function duelStart(who, k) {
    const f = friendsWith().find(x => x.pseudo === who); if (!f || !RSTAT[k]) return;
    A().duel = {who, k, w: weekNow(), m0: RSTAT[k][1](), h0: +f.stats[k] || 0};
    toast(`⚔️ Défi lancé contre ${esc(who)} : qui gagnera le plus de ${RSTAT[k][0]} d’ici lundi ?`, '#ffd84a'); persist();
  }

  /* =========================================================
     5. RENDEZ-VOUS DU SOIR : le boss du soir (19 h – 20 h, heure de ton appareil)
     ========================================================= */
  const BOSS = {e: null, glow: null, fn: null, tried: 0, warned: -1, told: -1};
  const localDay = () => { const d = new Date(); return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate(); };
  const bossHour = () => new Date().getHours() === 19;
  function bossSpawn() {
    const L = enemies.filter(e => !e.dead && !e.tame && !e.elite && !e.net && !e.spawned && !e.released && e.gold == null && e.def && !e.def.boss && !e.def.miniboss && !e.sboss && !e.shiny135 && e.pos.distanceTo(player.pos) < 50);
    if (!L.length) return false;
    L.sort((p, q) => p.pos.distanceTo(player.pos) - q.pos.distanceTo(player.pos));
    const e = L[0]; e.boss136 = 1; e.maxHp = Math.round(e.maxHp * 12); e.hp = e.maxHp; e.lastHp = e.hp; e.dmg = Math.round((e.dmg || 1) * 1.8);
    e.g.scale.multiplyScalar(1.8);
    const glow = glowSprite(0xff5a3a, (e.def.size || 1) * 4); glow.position.y = (e.def.h || 1.5) * 0.5; e.g.add(glow);
    const fn = t => { glow.material.opacity = 0.45 + Math.sin(t * 4) * 0.3; }; animated.push(fn);
    BOSS.e = e; BOSS.glow = glow; BOSS.fn = fn;
    big(`👑 Rendez-vous du soir : le boss du soir (${e.def.name} géant) est près de toi jusqu’à 20 h ! Gros butin et œuf doré`, '#ff9a6a'); sfx('magic', 0.5);
    return true;
  }
  function bossClear() { if (BOSS.fn) { const j = animated.indexOf(BOSS.fn); if (j >= 0) animated.splice(j, 1); } if (BOSS.glow && BOSS.glow.parent) BOSS.glow.parent.remove(BOSS.glow); BOSS.e = null; BOSS.fn = null; BOSS.glow = null; }
  HOOK.kill.push(e => {
    if (!e || !e.boss136) return; e.boss136 = 0; bossClear();
    A().boss.day = localDay(); A().boss.n = (A().boss.n || 0) + 1;
    const g = 6000 + S.level * 300, x = Math.round(xpNeed() * 0.4); S.gold += g; gainXp(x);
    big(`👑 Boss du soir vaincu ! +${fmt(g)} $ · +${fmt(x)} XP · ${egg(true)} · Reviens demain à 19 h !`, '#ffd84a'); sfx('level'); persist(); refresh();
  });
  function bossTick() {
    const d = new Date(), h = d.getHours(), m = d.getMinutes(), today = localDay();
    if (h === 18 && m >= 55 && BOSS.warned !== today && running && S) { BOSS.warned = today; if (A().boss.day !== today) big('👑 Le boss du soir arrive dans 5 minutes (19 h) : sois dans un monde avec des monstres !', '#ff9a6a'); }
    if (BOSS.e && (BOSS.e.dead || !enemies.includes(BOSS.e) || !bossHour())) { if (!bossHour() && BOSS.e && !BOSS.e.dead) toast('👑 Le boss du soir est reparti… Rendez-vous demain à 19 h !', '#c9bfff'); bossClear(); }
    if (!bossHour() || BOSS.e || A().boss.day === today || !active() || !outdoors()) return;
    if (performance.now() - BOSS.tried < 30000) return; BOSS.tried = performance.now();
    if (!bossSpawn() && BOSS.told !== today) { BOSS.told = today; toast('👑 Le boss du soir t’attend jusqu’à 20 h dans un monde avec des monstres !', '#ff9a6a'); }
  }

  /* =========================================================
     6. LE MYSTÈRE DE L'ÎLE : un chapitre par semaine
     ========================================================= */
  const D0 = 20808; /* lundi 21 décembre 2026 (jour du jeu) : la semaine du chapitre 1 */
  const CHAPS = [
    ['Les lueurs de la falaise', 'Chaque nuit, des lueurs bleues dansent au bord de l’Île de départ. Le Vieux Sage dit qu’il n’en a jamais vu.', 'Au fond d’une souche, tu trouves une carte déchirée. Une croix rouge… et un nom effacé : « …dre ». La suite la semaine prochaine.'],
    ['La carte déchirée', 'La croix rouge de la carte montre un autre monde. Quelqu’un y est passé avant toi.', 'Sous une pierre plate, une lettre : « S’ils trouvent la clé, tout recommencera. » Qui a peur d’une clé ?'],
    ['La lettre sans nom', 'L’écriture de la lettre ressemble à celle des vieux panneaux de l’île. Les monstres semblent plus nerveux.', 'Un médaillon fendu brille dans l’herbe. Une moitié seulement… L’autre est quelque part.'],
    ['La moitié du médaillon', 'Le médaillon chauffe quand tu t’approches de certains endroits. Il veut te montrer quelque chose.', 'La moitié du médaillon dessine une porte. Le Vieux Sage pâlit : « Cette porte n’aurait jamais dû exister. »'],
    ['La porte oubliée', 'Une porte dans les livres anciens, une porte que personne n’a jamais ouverte. Il faut des preuves.', 'Une plume noire, encore chaude, est posée là. Quelqu’un te suit… et il vole.'],
    ['La plume noire', 'Des corbeaux tournent au-dessus de toi. La plume vibre quand ils approchent.', 'Un corbeau dépose un message : « Arrête de chercher, aventurier. » Tu es sur la bonne piste.'],
    ['Le gardien des corbeaux', 'Les corbeaux obéissent à quelqu’un. Ce quelqu’un connaît la porte.', 'Tu trouves l’autre moitié du médaillon ! Assemblé, il forme une clé… et le ciel devient rouge un instant.'],
    ['La clé assemblée', 'La clé brille. La lettre disait : « S’ils trouvent la clé, tout recommencera. » Recommencer quoi ?', 'Un vieux journal raconte que l’archipel est né d’une seule île, cassée en mille morceaux. Par une clé.'],
    ['L’île d’avant', 'Si la clé a cassé l’île, elle peut peut-être la réparer. Ou tout casser une seconde fois.', 'Le gardien des corbeaux se montre enfin : c’est un ancien aventurier. « Je protège l’archipel de ceux qui veulent la clé. »'],
    ['Le choix', 'Le gardien te demande de lui rendre la clé. Le Vieux Sage te demande de la garder.', 'Tu gardes la clé… pour l’instant. Le gardien sourit : « Alors tu es le nouveau gardien. » À suivre…']
  ];
  const chapAvail = () => Math.max(1, Math.min(CHAPS.length, Math.floor((dayNow() - D0) / 7) + 1));
  const chNow = () => { const c = A().ch; c.done = c.done || 0; return c.done < CHAPS.length && c.done < chapAvail() ? c.done : -1; };
  const KILLS = i => 15 + i * 5;
  function chWorld(i) {
    const vis = Object.keys((S.visites) || {}).filter(id => WORLDS[id] && !WORLDS[id].interior && id !== 'ile_depart' && !/voyage|base|village|maison/.test(id)).sort();
    if (!vis.length) return 'ile_depart';
    return vis[(i * 7 + 3) % vis.length];
  }
  const chP = () => { const c = A().ch, i = chNow(); if (i < 0) return null; if (c.prog.i !== i) c.prog = {i, k: 0, step: 0}; return c.prog; };
  HOOK.kill.push(e => { const p = chP(); if (!e || !p || p.step !== 0) return; p.k++; if (p.k >= KILLS(p.i)) { p.step = 1; big(`🔍 Le mystère de l’île : va dans « ${WORLDS[chWorld(p.i)] ? WORLDS[chWorld(p.i)].name : '?'} » et trouve l’indice qui brille (/mystere)`, '#c9bfff'); persist(); } });
  const CL = {g: null, L: null, it: null, fn: null};
  function clueClear() { if (CL.g && CL.g.parent) CL.g.parent.remove(CL.g); if (CL.L) { CL.L.el.remove(); const j = labels.indexOf(CL.L); if (j >= 0) labels.splice(j, 1); } if (CL.it) { const j = interactables.indexOf(CL.it); if (j >= 0) interactables.splice(j, 1); } if (CL.fn) { const j = animated.indexOf(CL.fn); if (j >= 0) animated.splice(j, 1); } CL.g = CL.L = CL.it = CL.fn = null; }
  function clueBuild() {
    clueClear(); const p = chP(); if (!p || !S || !W) return;
    const want = p.step === 1 ? chWorld(p.i) : p.step === 2 ? 'ile_depart' : null; if (!want || worldId !== want) return;
    const a = (p.i * 2.3 + (p.step === 2 ? 1.1 : 0)) % (Math.PI * 2), r = p.step === 2 ? 7 : Math.min(14, (W.R || 30) * 0.3);
    let x = Math.cos(a) * r, z = Math.sin(a) * r;
    for (let n = 0; n < 12 && colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0.6) + 1.2); n++) { x += 1.5; z -= 1; }
    const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({color: 0x7fb8ff, emissive: 0x204a8a});
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), mat); gem.position.y = 1.1; g.add(gem);
    const gl = glowSprite(0x7fb8ff, 3.2); gl.position.y = 1.1; g.add(gl);
    g.position.set(x, hAt(x, z), z); worldGroup.add(g);
    const fn = t => { gem.rotation.y = t * 1.5; gem.position.y = 1.1 + Math.sin(t * 2) * 0.15; gl.material.opacity = 0.5 + Math.sin(t * 3) * 0.3; }; animated.push(fn);
    const L = addLabel(g, 2.2, p.step === 2 ? '🔍 Pierre du mystère' : '🔍 Indice du mystère', 'portal');
    const it = {pos: new THREE.Vector3(x, 0, z), r: 2.4, label: p.step === 2 ? 'Raconter ta découverte' : 'Examiner l’indice', action: () => clueUse()};
    interactables.push(it); Object.assign(CL, {g, L, it, fn});
  }
  function clueUse() {
    const p = chP(); if (!p) return; const C2 = CHAPS[p.i];
    if (p.step === 1) { p.step = 2; big('🔍 Tu as trouvé un indice ! Retourne sur l’Île de départ, à la pierre du mystère, pour comprendre (/mystere)', '#c9bfff'); sfx('magic', 0.4); persist(); clueBuild(); return; }
    if (p.step === 2) {
      const c = A().ch; c.done = p.i + 1; c.prog = {};
      const g = 2000 + p.i * 800 + S.level * 100, x = Math.round(xpNeed() * 0.25); S.gold += g; gainXp(x);
      const out = [`+${fmt(g)} $`, `+${fmt(x)} XP`]; if (p.i % 3 === 2) out.push(egg(p.i >= 8));
      sfx('level'); persist(); refresh(); clueClear(); mysMode = {end: p.i}; tab = 'mys'; openPanel('att136');
      toast(`📖 Chapitre ${p.i + 1} « ${C2[0]} » terminé ! ${out.join(' · ')}`, '#ffd84a');
    }
  }
  HOOK.world.push(() => { CL.g = CL.L = CL.it = CL.fn = null; setTimeout(clueBuild, 300); });

  /* =========================================================
     7. GROS LOTS RARES : JACKPOT
     ========================================================= */
  function jackpot(src) {
    const a = A().jp; a.n = (a.n || 0) + 1;
    const g = 15000 + S.level * 800; S.gold += g; S.inv.potion = (S.inv.potion || 0) + 10;
    const out = [`+${fmt(g)} $`, '+10 potions', egg(true)];
    big(`💰💰 JACKPOT ${src} ! ${out.join(' · ')}`, '#ffd84a'); sfx('level'); setTimeout(() => sfx('chest', 0.5), 300);
    try { for (let i = 0; i < 4; i++) setTimeout(() => sparks(player.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), i % 2 ? 0xffd84a : 0xffffff, 30, 0.6), i * 200); } catch (e) { void e; }
    try { mpFx({k: 'jp136', s: src.slice(0, 30)}); } catch (e) { void e; }
    persist(); refresh();
  }
  const JP_FISH = 1 / 250, JP_ORE = 1 / 400, JP_KILL = 1 / 1500;
  HOOK.fish.push(() => { if (Math.random() < JP_FISH) setTimeout(() => jackpot('à la pêche'), 400); });
  HOOK.ore.push(() => { if (Math.random() < JP_ORE) setTimeout(() => jackpot('à la mine'), 300); return 1; });
  HOOK.kill.push(e => { if (e && !e.tame && Math.random() < JP_KILL) setTimeout(() => jackpot('sur un monstre'), 300); });
  { const f0 = window.mpFxIn; if (typeof f0 === 'function') window.mpFxIn = function (id, d) { if (d && d.k === 'jp136') { const R = MP.remotes.get(id); if (R && d.i > (R.fxSeen || 0)) { R.fxSeen = d.i; const who = R.p && R.p.pseudo ? R.p.pseudo : 'Un joueur'; toast(`💰 ${esc(who)} vient de gagner un JACKPOT ${esc(String(d.s || ''))} !`, '#ffd84a'); try { sparks(new THREE.Vector3(R.x, 1.5, R.z), 0xffd84a, 30, 0.6); } catch (e) { void e; } } return; } return f0.apply(this, arguments); }; }

  /* =========================================================
     LA FENÊTRE (/serie, /rivaux, /mystere, /tours)
     ========================================================= */
  let tab = 'serie', mysMode = null;
  const TABS = [['serie', '🔥 Série'], ['pets', '🐾 Compagnons'], ['riv', '🏁 Rivaux'], ['mys', '📖 Mystère'], ['soir', '👑 Soir et gros lots']];
  PANELS.att136 = {
    title: () => '🔥 Série, compagnons, rivaux et mystère',
    html: () => {
      const a = A(); let h = `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px">${TABS.map(t => btn('att136tab', t[1], ` data-k="${t[0]}"`, tab === t[0] ? 'green' : 'alt')).join('')}</div>`;
      if (tab === 'serie') {
        const s = a.st, n = s.n || 0, nx = MILES.find(m => m[0] > n);
        h += `<div class="item"><b>🔥 Série de ${n} jour${n > 1 ? 's' : ''}</b><small>Joue chaque jour : ta flamme grandit et chaque jour rapporte de l’argent. Record : ${s.best || 0} jours.</small>${nx ? bar(n / nx[0], '#ff8a3a') + `<small>Prochain palier : « ${nx[1]} » à ${nx[0]} jours (gros cadeau, potions et œuf).</small>` : '<small>Tu as tous les paliers !</small>'}</div>`;
        h += `<div class="item"><b>🛡️ Boucliers : ${shieldsLeft()} / ${SHIELDS} ce mois-ci</b><small>Si tu rates un jour, un bouclier protège ta série tout seul. 2 boucliers par mois.</small></div>`;
        h += '<div class="item"><b>Paliers</b>' + MILES.map(m => `<small>${n >= m[0] ? '✅' : '⬜'} ${m[0]} jours : ${m[1]}</small>`).join('') + '</div>';
      } else if (tab === 'pets') {
        const L = petsOut();
        if (!L.length) h += '<div class="item"><small>Sors un compagnon (Compagnons) : il gagne de l’amitié quand vous jouez ensemble (chaque minute et chaque monstre battu).</small></div>';
        L.forEach(pt => { const p = pf(pt.uid); h += `<div class="item"><b>🐾 ${pName(pt)} · amitié ${Math.floor(p.f)} / 100</b>${bar(p.f / 100, '#ff6fa8')}` + FR_LV.map(l => `<small>${p.f >= l[0] ? '✅' : '⬜'} ${l[0]} : ${l[2]}</small>`).join('') + '</div>'; });
        if (L.length) h += `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('att136trick', '🐾 Assis', ' data-k="assis"', 'alt')}${btn('att136trick', '💃 Danse', ' data-k="danse"', 'alt')}${btn('att136trick', '⭐ Saut', ' data-k="saut"', 'alt')}</div>`;
      } else if (tab === 'riv') {
        const F = friendsWith();
        if (!F.length) h += '<div class="item"><small>Ajoute des amis (Multijoueur → Amis) avec un compte en ligne : tu sauras quand l’un d’eux te dépasse en niveau, en force ou en série de jours.</small></div>';
        F.forEach(f => { h += `<div class="item"><b>${f.online ? '🟢' : '⚪'} ${esc(f.pseudo)}</b>` + Object.keys(RSTAT).map(k => { const his = +f.stats[k] || 0, mine = RSTAT[k][1](); return `<small>${RSTAT[k][0]} : ${fmt(his)} · toi ${fmt(mine)} ${his > mine ? '😬' : his < mine ? '😎' : '🤝'}</small>`; }).join('') + (a.duel.who ? '' : `<div class="row" style="gap:4px;flex-wrap:wrap;margin-top:4px">${Object.keys(RSTAT).filter(k => k !== 'streak').map(k => btn('att136duel', `⚔️ Défi ${RSTAT[k][0]}`, ` data-p="${esc(f.pseudo)}" data-k="${k}"`, 'alt')).join('')}</div>`) + '</div>'; });
        if (a.duel.who) { const f = F.find(x => x.pseudo === a.duel.who); const mine = RSTAT[a.duel.k][1]() - a.duel.m0, his = f ? (+f.stats[a.duel.k] || 0) - a.duel.h0 : 0; h += `<div class="item"><b>⚔️ Défi de la semaine contre ${esc(a.duel.who)}</b><small>Qui gagne le plus de ${RSTAT[a.duel.k][0]} d’ici lundi ? Toi : +${fmt(mine)} · ${esc(a.duel.who)} : +${fmt(his)}</small></div>`; }
      } else if (tab === 'mys') {
        const c = a.ch, done = c.done || 0, i = chNow();
        if (mysMode && mysMode.end != null) { const C2 = CHAPS[mysMode.end]; h += `<div class="item"><b>📖 Chapitre ${mysMode.end + 1} : ${C2[0]}</b><small>${C2[2]}</small></div>`; mysMode = null; }
        if (i >= 0) {
          const p = chP(), C2 = CHAPS[i], wn = WORLDS[chWorld(i)] ? WORLDS[chWorld(i)].name : '?';
          h += `<div class="item"><b>📖 Chapitre ${i + 1} : ${C2[0]}</b><small>${C2[1]}</small>`
            + `<small>${p.step > 0 ? '✅' : '⬜'} Bats ${KILLS(i)} monstres (${Math.min(p.k, KILLS(i))} / ${KILLS(i)})</small>`
            + `<small>${p.step > 1 ? '✅' : '⬜'} Trouve l’indice qui brille dans « ${esc(wn)} »</small>`
            + `<small>⬜ Rapporte-le à la pierre du mystère, sur l’Île de départ</small></div>`;
        } else h += `<div class="item"><b>📖 ${done >= CHAPS.length ? 'Tu as lu toute l’histoire… pour l’instant !' : 'Chapitre suivant lundi prochain'}</b><small>Un nouveau chapitre arrive chaque semaine.</small></div>`;
        if (done) h += '<div class="item"><b>Chapitres lus</b>' + CHAPS.slice(0, done).map((C2, k) => `<small>✅ ${k + 1}. ${C2[0]}</small>`).join('') + '</div>';
      } else {
        const today = localDay();
        h += `<div class="item"><b>👑 Rendez-vous du soir</b><small>Tous les soirs entre 19 h et 20 h (heure de ton appareil), un boss du soir apparaît près de toi dans un monde avec des monstres : gros butin et œuf doré. ${a.boss.day === today ? '✅ Battu aujourd’hui.' : bossHour() ? '<b>C’est maintenant !</b>' : 'Pas encore battu aujourd’hui.'} Boss battus : ${a.boss.n || 0}.</small></div>`;
        h += `<div class="item"><b>💰 Gros lots rares</b><small>Très rarement, à la pêche, à la mine ou en battant un monstre : un JACKPOT (beaucoup d’argent, 10 potions et un œuf doré), annoncé aux joueurs du même monde. Jackpots gagnés : ${a.jp.n || 0}.</small></div>`;
        h += `<div class="item"><b>⚔️ Traînées des armes</b><small>Tes armes qui grandissent (/armes) laissent une traînée de la couleur de leur étape : verte, bleue, violette, puis dorée.</small><div class="row" style="margin-top:4px">${btn('att136trail', a.trail === 0 ? '⬜ Traînées des armes' : '✅ Traînées des armes', '', a.trail === 0 ? 'alt' : 'green')}</div></div>`;
      }
      return h;
    }
  };
  ACTS.att136tab = b => { tab = b.dataset.k; renderPanel(); };
  ACTS.att136trick = b => { closePanel(); trick(b.dataset.k); };
  ACTS.att136duel = b => { duelStart(b.dataset.p, b.dataset.k); renderPanel(); };
  ACTS.att136trail = () => { const a = A(); a.trail = a.trail === 0 ? 1 : 0; persist(); renderPanel(); };
  const open = t => () => { tab = t; openPanel('att136'); };
  CMDS['/serie'] = CMDS['/flamme'] = open('serie');
  CMDS['/rivaux'] = CMDS['/rivalites'] = open('riv');
  CMDS['/mystere'] = CMDS['/mystère'] = open('mys');
  CMDS['/bossdusoir'] = CMDS['/jackpot'] = open('soir');
  CMDS['/tours'] = CMDS['/amitie'] = open('pets');
  CMDS['/compagnonassis'] = () => trick('assis'); CMDS['/compagnondanse'] = () => trick('danse'); CMDS['/compagnonsaut'] = () => trick('saut'); /* 2.248 : /danse ouvre de nouveau la piste de danse et /assis fait asseoir le joueur */

  /* ---------- tests (admins) ---------- */
  window.att136t = {streakDay, jackpot, bossSpawn, petGift, friendAdd, rivalCheck, duelCheck, clueBuild, clueUse, trick, chP, chWorld, A};

  /* ---------- démarrage et boucle ---------- */
  let slow = 0, frT = 0;
  HOOK.start.push(() => { setTimeout(() => { try { streakDay(); petWelcome(); } catch (e) { void e; } }, 4000); });
  HOOK.tick.push(dt => {
    if (!S || !running) return; const s = dt || 0.016;
    trailTick(s); trickTick(s); petTick136(s);
    slow += s; if (slow >= 5) { slow = 0; bossTick(); if (A().st.last !== dayNow() && active()) streakDay(); }
    frT += s; if (frT >= 125) { frT = 0; try { rivalCheck(); } catch (e) { void e; } }
  });

  /* ---------- aide, activités, commandes ---------- */
  HELP_EXTRA.push('<div class="item"><b>🔥 Série, compagnons, rivaux et mystère (/serie)</b><small>Joue chaque jour : ta flamme 🔥 grandit, avec des paliers à 3, 7, 14, 30, 60 et 100 jours (2 boucliers par mois si tu rates un jour). Ton compagnon gagne de l’amitié et apprend des tours (/tours). Tes amis te défient (/rivaux). Un chapitre du mystère de l’île chaque semaine (/mystere). Boss du soir à 19 h, et de rares JACKPOTS.</small></div>');
  AIDE_EXTRA.push('🔥 /serie : ta série de jours · /tours : tours de ton compagnon · /rivaux : tes amis et les défis · /mystere : le mystère de l’île · /bossdusoir : le boss du soir et les jackpots');
  ACT_INFO['/serie'] = ['jeux', '🔥 Série de jours', 'Joue chaque jour : ta flamme grandit, avec de gros cadeaux aux paliers (2 boucliers par mois).'];
  ACT_INFO['/mystere'] = ['jeux', '📖 Le mystère de l’île', 'Une histoire en chapitres : un nouveau chaque semaine.'];
  ACT_INFO['/rivaux'] = ['joueurs', '🏁 Rivaux et défis', 'Sache quand un ami te dépasse, et lance-lui un défi d’une semaine.'];
  CMD_EXTRA.push(['Série de jours', '/serie', false], ['Tours et amitié des compagnons', '/tours', false], ['Rivaux et défis entre amis', '/rivaux', false], ['Le mystère de l’île', '/mystere', false], ['Boss du soir et jackpots', '/bossdusoir', false]);
  ACTIVITIES.push(['🔥 Série de jours', '/serie'], ['📖 Le mystère de l’île', '/mystere'], ['🏁 Rivaux et défis', '/rivaux']);
})();
