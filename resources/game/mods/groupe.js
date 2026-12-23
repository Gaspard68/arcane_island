/* Module Groupe : raid de guilde de la semaine (/raid) et jeux de groupe en multijoueur (/jeux) */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const bar = (pct, col) => `<div style="height:12px;border-radius:7px;background:#3a2030;overflow:hidden;margin:4px 0"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, pct))}%;background:${col}"></i></div>`;
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const hasAccount = () => !!(online && account);
  const needAccount = () => { if (hasAccount()) return true; toast('Il faut un compte en ligne pour ça', '#ff9a8b'); sfx('error', 0.2); return false; };
  const fail = r => { toast(apiError(r.data) || 'Oups, ça n’a pas marché', '#ff9a8b'); sfx('error', 0.2); };
  const net = () => toast('Pas de connexion au serveur', '#ff9a8b');
  const refresh = name => { if (panelOpen === name) renderPanel(); };
  const gr = () => { S.groupe = Object.assign({raids: 0, wins: 0, paid: 0, from: null, games: 0}, S.groupe || {}); return S.groupe; };
  SAVE_MAPS.push('groupe');
  function topHud(id, html, col) {
    let el = document.getElementById(id);
    if (!html) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = id; el.style.cssText = 'position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;pointer-events:none;width:min(460px,calc(100vw - 32px));background:#1d2340e6;color:#fff;border:3px solid #b48cff;border-radius:14px;padding:6px 12px;font:700 13px system-ui,sans-serif'; document.body.appendChild(el); }
    el.style.borderColor = col || '#b48cff'; el.innerHTML = html;
  }

  /* =========================================================
     1. RAID DE GUILDE : un boss géant par semaine, vie commune à toute la guilde
     ========================================================= */
  const RAID_ID = 'raid_guilde';
  const RAID_KINDS = [['hydre', 'golemglace', 'wyverne'], ['golem', 'golemsable'], ['kraken', 'pieuvre', 'requin'], ['dragon', 'wyverne']];
  const RAID_NAMES = ['Hydre des glaces', 'Golem du volcan', 'Kraken des abysses', 'Dragon d’ombre'];
  const RAID_ICE = [true, false, true, false];
  const RD = {data: null, e: null, ref: 1, q: 0, lastHp: null, busy: false, t: 0, poll: 0, warned: false, auto: 0, loading: false};
  const raidKind = b => (RAID_KINDS[b] || RAID_KINDS[0]).find(k => ENEMIES[k]) || 'colosse';
  const bossName = b => (b && RAID_NAMES[b.boss]) || (b && b.name) || RAID_NAMES[0]; /* 2.169 : nom traduit côté jeu */
  const raidName = () => RD.data ? bossName(RD.data) : RAID_NAMES[0];

  WORLDS[RAID_ID] = {name: 'Arène du raid de guilde', uni: 'origine', builder: 'groupe_raid', theme: RAID_ID, R: 34, req: 1, sub: 'Le boss géant de ta guilde, cette semaine'};
  THEMES[RAID_ID] = {ground: 0x3a3f52, sand: 0x2a2e3c, sea: 0x0c1830, sky: 0x1a2238};
  WORLD_BUILDERS.groupe_raid = rand => {
    const ice = RAID_ICE[RD.data ? RD.data.boss : 0], c1 = ice ? 0x8fd8ff : 0xff6a2a, c2 = ice ? 0xd8f4ff : 0xffc933, stone = ice ? 0x9fb8d0 : 0x4a3530;
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; };
    const fl = add(CYL(R - 1, R - 1, 0.25, ice ? 0xcfe6f5 : 0x3a2a26, 48), 0, 0.02, 0); fl.castShadow = false;
    const ring = add(new THREE.Mesh(new THREE.RingGeometry(9, 10, 48), new THREE.MeshBasicMaterial({color: c1, transparent: true, opacity: 0.55, side: THREE.DoubleSide})), 0, 0.2, -10); ring.rotation.x = -Math.PI / 2;
    animated.push(t => { ring.rotation.z = t * 0.2; ring.material.opacity = 0.4 + Math.sin(t * 2) * 0.15; });
    /* piliers de glace ou de lave tout autour */
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, d = R - 4, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const p = add(CYL(0.9, 1.2, 5 + rand() * 3, stone, 7), x, 2.8, z); p.rotation.z = (rand() - 0.5) * 0.15; colliders.push({x, z, r: 1.3});
      const g = glowSprite(c1, 2.6); g.position.set(x, 7, z); worldGroup.add(g); animated.push(t => { g.scale.setScalar(2.3 + Math.sin(t * 5 + i) * 0.4); });
    }
    /* cristaux ou rochers de lave */
    for (let i = 0; i < 26; i++) {
      const a = rand() * 6.28, d = 14 + rand() * (R - 20), x = Math.cos(a) * d, z = Math.sin(a) * d;
      const m = add(mesh(new THREE.ConeGeometry(0.5 + rand() * 0.6, 1.5 + rand() * 2.5, 5), i % 3 ? c1 : c2), x, 1, z); m.rotation.z = (rand() - 0.5) * 0.5;
    }
    const pl = new THREE.PointLight(c1, 0.9, 80); pl.position.set(0, 12, -6); worldGroup.add(pl);
    /* portail de sortie */
    const ez = R - 7;
    add(B(0.7, 4.2, 0.7, 0x1c1922), -2, 2.1, ez); add(B(0.7, 4.2, 0.7, 0x1c1922), 2, 2.1, ez); add(B(4.9, 0.7, 0.8, 0x1c1922), 0, 4.4, ez);
    add(B(3.3, 3.8, 0.1, c1, {basic: true, opacity: 0.45}), 0, 1.95, ez);
    colliders.push({x: -2, z: ez, r: 0.6}, {x: 2, z: ez, r: 0.6});
    addLabel(add(new THREE.Group(), 0, 0, ez), 5.2, 'Sortie', 'portal');
    interactables.push({pos: new THREE.Vector3(0, 0, ez - 1), r: 2.4, label: 'Sortir du raid (retour)', action: raidExit});
    interactables.push({pos: new THREE.Vector3(0, 0, 3), r: 2, label: 'Raid de guilde (E)', action: () => { openPanel('groupe_raid'); raidLoad(); }});
  };

  function raidSet(d) {
    const was = RD.data; RD.data = d || null;
    if (d && d.status === 'won' && was && was.status === 'on' && was.week === d.week) { toast(`🏆 ${bossName(d)} est vaincu ! ${d.claimable ? 'Récupère ta récompense dans /raid' : 'Bravo à toute la guilde !'}`, '#ffc933'); sfx('level', 0.3); }
    refresh('groupe_raid');
  }
  function raidLoad() {
    if (!hasAccount() || RD.loading) return; RD.loading = true;
    api('GET', '/raid').then(r => { if (r.ok) raidSet(r.data.raid); }).catch(() => {}).finally(() => { RD.loading = false; });
  }
  function raidRemove() {
    const e = RD.e; RD.e = null; RD.lastHp = null; if (!e) return;
    if (!e.dead) enemySilentDeath(e, 1e9); e.g.visible = false; if (e.label) e.label.el.style.display = 'none';
  }
  function raidSpawn(b) {
    const kind = raidKind(b.boss), base = ENEMIES[kind], e = spawnMonster(kind); if (!e) return null;
    e.pos.set(0, 0, -12); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    e.def = Object.assign({}, base, {name: '⚔️ ' + bossName(b), size: Math.min(6, base.size * 2.6)}); e.g.scale.setScalar(e.def.size);
    if (b.boss === 3) e.g.traverse(o => { if (o.isMesh && o.material && o.material.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.3); if (o.material.emissive) o.material.emissive.setHex(0x3a1a5a); } });
    e.spawned = true; e.graid = true; e.aggro = true;
    /* comme le boss géant de session : sa vie vaut 30 monstres normaux de ton niveau */
    const R0 = sbRefDef(), L = Math.max(0, (S.level || 1) - 1); e.level = (S.level || 1) + 3;
    RD.ref = Math.max(300, Math.round(R0.hp * (1 + L * 0.35) * 30)); e.maxHp = RD.ref; e.hp = Math.max(1, RD.ref * b.hp / 100);
    /* 2.169 : un coup ne retire jamais plus de 6 % de ta vie max (sinon on tombait en quelques secondes à haut niveau) */
    e.dmg = Math.max(3, Math.min(Math.round(R0.dmg * (1 + L * 0.25) * 1.3), Math.round(maxHp() * 0.06)));
    updateEnemyLabel(e); camShake = Math.max(camShake, 0.6); sfx('heavy', 0.3); puff(e.pos.x, e.pos.z, RAID_ICE[b.boss] ? 0x8fd8ff : 0xff6a2a); RD.lastHp = e.hp; return e;
  }
  /* le boss du raid ne meurt que quand le serveur le dit (vie commune à la guilde) */
  const origKill = killEnemy;
  killEnemy = function (e) {
    if (e && e.graid) { if (RD.lastHp != null) RD.q += Math.max(0, RD.lastHp) / RD.ref * 100 + 0.05; e.hp = 1; RD.lastHp = 1; return; }
    return origKill.apply(this, arguments);
  };
  function raidSend() {
    if (RD.busy || RD.q < 0.01 || !hasAccount()) return;
    const h = Math.min(2, RD.q); RD.q -= h; RD.busy = true;
    api('POST', '/raid/hit', {pct: Math.round(h * 1000) / 1000}).then(r => {
      if (r.ok) raidSet(r.data.raid);
      else if (r.status === 429) RD.q += h;
      else if (r.data && r.data.raid) { RD.q = 0; raidSet(r.data.raid); }
    }).catch(() => { RD.q += h; }).finally(() => { RD.busy = false; });
  }
  function raidHud(b) {
    if (!b || worldId !== RAID_ID) { topHud('groupeRaidHud', null); return; }
    const hp = Math.max(0, b.hp - RD.q), left = (b.ends_at - srvNow()) / 1000;
    topHud('groupeRaidHud', `<div style="display:flex;justify-content:space-between;gap:8px"><b>⚔️ ${esc(bossName(b))}</b><span>${b.status === 'won' ? '🏆 Vaincu !' : '⏱️ ' + Math.floor(left / 86400) + ' j ' + Math.floor(left % 86400 / 3600) + ' h'}</span></div>`
      + bar(hp, RAID_ICE[b.boss] ? '#5fc8ff' : '#ff6a2a')
      + `<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px"><span>${Math.ceil(hp * 10) / 10} % de vie · ${b.fighters} membre${b.fighters > 1 ? 's' : ''}</span><span>Toi : ${Math.round((b.mine + RD.q) * 10) / 10} %</span></div>`, RAID_ICE[b.boss] ? '#5fc8ff' : '#ff6a2a');
  }
  function raidTick(dt) {
    const here = worldId === RAID_ID && !voyage, e = RD.e;
    if (e && RD.lastHp != null && e.hp < RD.lastHp) RD.q += (RD.lastHp - e.hp) / RD.ref * 100;
    if (e) RD.lastHp = e.hp;
    RD.t -= dt; if (RD.t > 0) return; RD.t = 0.35;
    if (RD.auto > 0 && here) { RD.auto--; RD.q += 2; }
    raidSend();
    RD.poll -= 0.35; if (here && RD.poll <= 0) { RD.poll = 5; raidLoad(); }
    const b = RD.data;
    if (!here || !b || b.status !== 'on') {
      if (RD.e) { if (here) sparks(new THREE.Vector3(RD.e.pos.x, 3, RD.e.pos.z), 0xffc933, 30, 3); raidRemove(); }
    } else {
      if (!RD.e || RD.e.dead || !enemies.includes(RD.e)) { raidRemove(); RD.e = raidSpawn(b); }
      const E = RD.e; if (E) { const want = RD.ref * Math.max(0, b.hp - RD.q) / 100; if (want < E.hp - 1) { E.hp = Math.max(1, want); RD.lastHp = E.hp; updateEnemyLabel(E); } }
    }
    raidHud(here ? b : null);
  }
  function raidEnter() {
    if (!needAccount()) return;
    const b = RD.data;
    if (!b) { toast('Rejoins une guilde pour combattre son boss de la semaine (/guilde)', '#ff9a8b'); return; }
    if (b.status !== 'on') { toast('Le boss de la semaine est déjà vaincu. Un nouveau arrive lundi !', '#c9bfff'); return; }
    closePanel();
    if (worldId === RAID_ID) return;
    if (W && !W.interior) gr().from = worldId; persist();
    raidRemove(); travel(RAID_ID, 'center', '⚔️ Raid de guilde : ' + bossName(b), null, 'portal');
  }
  function raidExit() {
    raidRemove(); const back = gr().from, to = back && WORLDS[back] && back !== RAID_ID ? back : 'hub_origine';
    travel(to, 'center', 'Retour à ' + WORLDS[to].name, null, 'portal');
  }
  function raidClaim() {
    if (!needAccount() || RD.busy) return;
    api('POST', '/raid/claim').then(r => {
      if (!r.ok) { fail(r); return; }
      const d = r.data; S.gold += d.gold; S.inv.potion = (S.inv.potion || 0) + d.potions;
      let extra = '';
      if (d.egg) { const us = Object.keys(PET_UNI); eggGive(us[Math.floor(Math.random() * us.length)], true); extra = ' · un œuf doré !'; }
      gr().raids++; renderHotbar(); refreshHud(true); persist(); achCheck();
      toast(`🏆 Récompense du raid : +${fmt(d.gold)} $ · ${d.potions} potions${extra}`, '#ffc933'); sfx('chest', 0.4);
      raidSet(d.raid);
    }).catch(net);
  }
  PANELS.groupe_raid = {
    title: () => '⚔️ Raid de guilde',
    html: () => {
      let h = item('Comment ça marche ?', 'Chaque semaine, ta guilde affronte un boss géant. Sa vie est commune : tout ce que chaque membre lui enlève compte pour tout le monde. Combats-le quand tu veux pendant la semaine. Quand il tombe, chaque membre qui lui a enlevé au moins 1 % gagne 50 000 $, 3 potions et peut-être un œuf doré.');
      if (!hasAccount()) return h + item('Il faut un compte', 'Le raid de guilde marche avec un compte en ligne.');
      const b = RD.data;
      if (!b) return h + item('Pas de guilde', 'Rejoins ou crée une guilde pour participer au raid.') + row(btn('groupe_guilde', '🛡️ Ma guilde', '', 'alt') + btn('groupe_rload', '🔄 Actualiser', '', 'alt'));
      const left = (b.ends_at - srvNow()) / 1000, hp = Math.max(0, b.hp - RD.q);
      h += `<div class="item"><b>${RAID_ICE[b.boss] ? '❄️' : '🔥'} ${esc(bossName(b))}</b>${bar(hp, RAID_ICE[b.boss] ? '#5fc8ff' : '#ff6a2a')}<small>${b.status === 'won' ? '🏆 Vaincu par la guilde !' : `${Math.ceil(hp * 10) / 10} % de vie`} · encore ${Math.floor(left / 86400)} j ${Math.floor(left % 86400 / 3600)} h ${Math.floor(left % 3600 / 60)} min cette semaine</small></div>`;
      h += item('Ta part', `${Math.round(b.mine * 100) / 100} % de sa vie${b.mine >= 1 ? ' ✅' : ' (il faut 1 % pour la récompense)'}`);
      const top = (b.top || []).map((t, i) => `${i + 1}. ${esc(t.pseudo)} : ${t.pct} %`).join('<br>');
      h += item('Meilleurs combattants', top || 'Personne ne l’a encore attaqué cette semaine.');
      let bt = '';
      if (b.status === 'on') bt += worldId === RAID_ID ? btn('groupe_rexit', '🚪 Sortir du raid', '', 'alt') : btn('groupe_rgo', '⚔️ Combattre', '', 'green');
      if (b.claimable) bt += btn('groupe_rclaim', `🎁 Récupérer (${fmt(b.reward.gold)} $)`, '', 'green');
      else if (b.claimed) bt += btn('groupe_rload', '✅ Récompense récupérée', '', 'alt');
      if (worldId === RAID_ID && b.status !== 'on') bt += btn('groupe_rexit', '🚪 Sortir du raid', '', 'alt');
      return h + row(bt + btn('groupe_rload', '🔄', '', 'alt'));
    }
  };
  ACTS.groupe_rgo = () => raidEnter();
  ACTS.groupe_rexit = () => { closePanel(); raidExit(); };
  ACTS.groupe_rclaim = () => raidClaim();
  ACTS.groupe_rload = () => raidLoad();
  ACTS.groupe_guilde = () => { if (CMDS['/guilde']) CMDS['/guilde']('', []); else openPanel('guilde'); };
  CMDS['/raid'] = () => { openPanel('groupe_raid'); raidLoad(); };
  CMDS['/raidtest'] = () => {
    if (!admin()) return;
    if (worldId !== RAID_ID) { log('Admin : va d’abord dans le raid (/raid → Combattre).', '#c9bfff'); return; }
    RD.auto = 60; log('Admin : le boss perd 2 % toutes les 0,35 s (environ 20 s pour le finir).', '#c9bfff');
  };

  /* =========================================================
     2. JEUX DE GROUPE : chat perché, cache-cache, roi de la colline
     ========================================================= */
  const TYPES = {
    chat: {name: '🐱 Chat perché', d: 'Un joueur est le chat. Touche quelqu’un (à 2 m) pour qu’il devienne le chat ! Au bout de 3 minutes, celui qui a été le chat le moins longtemps gagne.'},
    cache: {name: '🙈 Cache-cache', d: 'Un chercheur compte 30 secondes sans bouger pendant que les autres se cachent. Ensuite, il trouve les joueurs en s’approchant à 4 m. 3 minutes pour trouver tout le monde !'},
    roi: {name: '👑 Roi de la colline', d: 'Un cercle lumineux apparaît. Reste dedans le plus longtemps possible pendant 2 minutes : celui qui y est resté le plus gagne.'},
    corde: {name: '🪢 Tir à la corde', d: 'Deux équipes tirent sur la corde. Appuie sur « Tire ! » quand l’anneau touche le cercle : en rythme, ton équipe tire plus fort. Les perdants finissent dans la boue !'},
    imposteur: {name: '🕵️ Qui est l’imposteur ?', d: 'Tout le monde répare le bateau, mais un joueur le sabote en secret. Demandez un vote pour le démasquer avant la fin des 5 minutes ! (3 joueurs au moins)'}
  };
  const ROLE = {chat: '🐱 le chat', chercheur: '🔎 le chercheur', cache: '🙈 caché', trouve: '😅 trouvé', joueur: '🏃 joueur', rouge: '🔴 dans l’équipe rouge', bleu: '🔵 dans l’équipe bleue', imposteur: '🕵️ l’imposteur'};
  const PG = {g: null, open: [], seenOpen: new Set(), t: 0, poll: 0, busy: false, tagT: 0, itSince: 0, zoneAcc: 0, zoneT: 0, rings: new Map(), zone: null, zoneFor: null, lastRole: null};
  window.GROUPE = {PG, TYPES, ROLE, here: () => pgOn() && hereGame(), set: (g, o) => pgSet(g, o), run: (m, u, b, f) => pgDo(m, u, b, f), sub: {}, done: []}; /* z151 : corde et imposteur */
  const mpOn = () => typeof MP !== 'undefined' && MP.on;
  const pgActive = () => PG.g && (PG.g.status === 'lobby' || PG.g.status === 'on');
  const pgOn = () => PG.g && PG.g.status === 'on';
  const hereGame = () => PG.g && PG.g.world === mpWorldKey();

  function pgSet(g, open) {
    const was = PG.g; PG.g = g || null;
    if (open) {
      PG.open = open;
      open.forEach(o => { if (!PG.seenOpen.has(o.id) && (!PG.g || PG.g.id !== o.id)) { PG.seenOpen.add(o.id); if (!pgActive()) { toast(`🎲 ${o.host} lance une partie de ${TYPES[o.type] ? TYPES[o.type].name : 'jeu'} ! Tape /jeux pour jouer`, '#ffc933'); sfx('special', 0.2); } } });
    }
    if (g && g.status === 'on' && (!was || was.id !== g.id || was.status !== 'on')) { toast(`${TYPES[g.type].name} : c’est parti ! Tu es ${ROLE[g.role] || 'joueur'}`, '#ffc933'); sfx('special', 0.2); PG.zoneT = 0; PG.zoneAcc = 0; }
    if (g && g.role !== PG.lastRole) { if (g.role === 'chat' || g.role === 'chercheur') PG.itSince = performance.now(); if (was && was.id === g.id && g.status === 'on' && g.role === 'chat') toast('🐱 Tu es le chat ! Touche quelqu’un !', '#ff9a8b'); if (was && was.id === g.id && g.role === 'trouve') toast('😅 Tu as été trouvé !', '#c9bfff'); PG.lastRole = g.role; }
    if (g && g.status === 'done' && gr().paid !== g.id) {
      GROUPE.done.forEach(f => f(g));
      gr().paid = g.id; gr().games++;
      if (g.won) { S.gold += g.prize; gr().wins++; refreshHud(true); toast(`🏆 Tu as gagné la partie de ${TYPES[g.type].name} ! +${fmt(g.prize)} $`, '#ffd84a'); sfx('level', 0.25); }
      else toast(g.winners && g.winners.length ? `Partie finie ! Gagnant : ${g.winners.join(', ')}` : 'Partie finie : pas de gagnant cette fois', '#c9bfff');
      persist(); achCheck();
    }
    refresh('groupe_jeux'); pgHud();
  }
  function pgLoad() {
    if (!hasAccount() || PG.busy) return; PG.busy = true;
    api('GET', '/party').then(r => { if (r.ok) pgSet(r.data.game, r.data.open); }).catch(() => {}).finally(() => { PG.busy = false; });
  }
  function pgDo(method, url, body, after) {
    if (!needAccount()) return;
    api(method, url, body).then(r => { if (!r.ok) { fail(r); if (r.data && 'game' in r.data) pgSet(r.data.game); return; } pgSet(r.data.game); if (after) after(r.data); }).catch(net);
  }
  function pgHud() {
    const g = PG.g;
    if (!g || g.status === 'lobby') { topHud('groupeJeuHud', null); return; }
    if (g.status === 'done') { topHud('groupeJeuHud', `<div style="text-align:center">${TYPES[g.type].name} · ${g.won ? '🏆 Tu as gagné !' : g.winners.length ? 'Gagnant : ' + esc(g.winners.join(', ')) : 'Pas de gagnant'}</div>`, '#ffc933'); return; }
    const now = srvNow(), hide = g.hide_until && now < g.hide_until;
    const left = ((hide ? g.hide_until : g.ends_at) - now) / 1000, it = (g.players.find(p => p.id === g.it_id) || {}).pseudo;
    let sub = `Tu es ${ROLE[g.role] || 'joueur'}`;
    if (g.type === 'chat') sub += ` · ${Math.round(g.score)} s en chat${it ? ` · Le chat : ${esc(it)}` : ''}`;
    else if (g.type === 'cache') sub = hide ? (g.role === 'chercheur' ? '🔎 Compte jusqu’à 30… sans bouger !' : '🙈 Cache-toi vite !') : g.role === 'chercheur' ? `🔎 ${Math.round(g.score)} trouvé${g.score > 1 ? 's' : ''} · encore ${g.players.filter(p => p.role === 'cache').length} caché(s)` : sub;
    else if (GROUPE.sub[g.type]) sub = GROUPE.sub[g.type](g);
    else { const inZ = pgInZone(); sub = `${inZ ? '✅ Dans le cercle' : '⚠️ Va dans le cercle !'} · ${Math.round(g.score + PG.zoneAcc)} s`; }
    topHud('groupeJeuHud', `<div style="display:flex;justify-content:space-between;gap:8px"><b>${TYPES[g.type].name}</b><span>⏱️ ${hide ? 'cachette ' : ''}${mmss(left)}</span></div><div style="font-size:12px">${sub}</div>`, g.role === 'chat' || g.role === 'chercheur' ? '#ff6b6b' : '#7ee0a1');
  }
  const pgInZone = () => { const z = PG.g && PG.g.zone; return !!(z && hereGame() && Math.hypot(player.pos.x - z.x, player.pos.z - z.z) <= z.r); };

  /* anneaux de couleur sous le chat ou le chercheur, et le cercle du roi de la colline */
  function ringMesh(col) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.9, 32), new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false}));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.08; return m;
  }
  function pgRings() {
    const want = new Map(), g = PG.g;
    if (pgOn() && hereGame() && g.it_id) want.set(g.it_id, g.type === 'chat' ? 0xff4d4d : 0xff9a2a);
    PG.rings.forEach((m, id) => { if (!want.has(id) || m.userData.col !== want.get(id)) { if (m.parent) m.parent.remove(m); PG.rings.delete(id); } });
    want.forEach((col, id) => {
      const host = id === MP.me ? playerGroup : (MP.remotes.get(id) || {}).root; if (!host) return;
      let m = PG.rings.get(id); if (!m) { m = ringMesh(col); m.userData.col = col; PG.rings.set(id, m); }
      if (m.parent !== host) { if (m.parent) m.parent.remove(m); host.add(m); }
    });
    const z = g && g.type === 'roi' && pgActive() && hereGame() ? g.zone : null;
    if (!z || PG.zoneFor !== worldGroup) { if (PG.zone && PG.zone.parent) PG.zone.parent.remove(PG.zone); PG.zone = null; PG.zoneFor = null; }
    if (z && !PG.zone) {
      const grp = new THREE.Group(); grp.position.set(z.x, hAt(z.x, z.z) + 0.1, z.z);
      const r = new THREE.Mesh(new THREE.RingGeometry(z.r - 0.35, z.r, 48), new THREE.MeshBasicMaterial({color: 0xffd84a, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false})); r.rotation.x = -Math.PI / 2; grp.add(r);
      const f = new THREE.Mesh(new THREE.CircleGeometry(z.r - 0.35, 48), new THREE.MeshBasicMaterial({color: 0xffd84a, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false})); f.rotation.x = -Math.PI / 2; grp.add(f);
      const gl = glowSprite(0xffd84a, 3); gl.position.y = 3; grp.add(gl);
      worldGroup.add(grp); PG.zone = grp; PG.zoneFor = worldGroup;
      animated.push(t => { if (PG.zone === grp) { r.material.opacity = 0.55 + Math.sin(t * 4) * 0.25; gl.scale.setScalar(3 + Math.sin(t * 3) * 0.5); } });
    }
  }
  function pgTick(dt) {
    if (!hasAccount()) return;
    PG.poll -= dt; if (PG.poll <= 0) { PG.poll = pgActive() ? 1 : mpOn() ? 5 : 30; if (pgActive() || mpOn()) pgLoad(); }
    const g = PG.g; if (!pgOn() || !hereGame()) { PG.t -= dt; if (PG.t <= 0) { PG.t = 0.5; pgRings(); pgHud(); } return; }
    /* roi de la colline : on compte les secondes dans le cercle, envoyées chaque seconde */
    if (g.type === 'roi') {
      if (pgInZone() && !player.dying) PG.zoneAcc += dt;
      PG.zoneT -= dt; if (PG.zoneT <= 0) { PG.zoneT = 1; const s = Math.min(5, PG.zoneAcc); PG.zoneAcc = 0; api('POST', '/party/zone', {seconds: Math.round(s * 100) / 100}).then(r => { if (r.ok) pgSet(r.data.game); }).catch(() => {}); }
    }
    /* chat ou chercheur : on touche un joueur proche (le serveur vérifie la distance) */
    const it = g.it_id === MP.me, hide = g.hide_until && srvNow() < g.hide_until;
    PG.tagT -= dt;
    if (it && !hide && PG.tagT <= 0 && (g.type === 'cache' || performance.now() - PG.itSince > 2200)) {
      const want = g.type === 'chat' ? 'joueur' : 'cache', reach = g.type === 'chat' ? 2 : 4;
      const tgt = g.players.find(p => { if (p.role !== want || p.id === MP.me) return false; const R2 = MP.remotes.get(p.id); return R2 && Math.hypot(R2.x - player.pos.x, R2.z - player.pos.z) <= reach; });
      if (tgt) {
        PG.tagT = 0.7;
        api('POST', '/party/tag', {target: tgt.id}).then(r => {
          if (r.ok) { pgSet(r.data.game); const R2 = MP.remotes.get(tgt.id); if (R2) { sparks(R2.root.position.clone().setY(1.2), 0xffe27a, 14, 0); dmgNum(R2.root.position, g.type === 'chat' ? 'Touché !' : 'Trouvé !', '#ffe27a', 2.4); } sfx('hit', 0.1); }
        }).catch(() => {});
      }
    }
    PG.t -= dt; if (PG.t <= 0) { PG.t = 0.25; pgRings(); pgHud(); }
  }
  /* le chercheur ne bouge pas pendant qu'il compte */
  HOOK.speed.push(() => (pgOn() && hereGame() && PG.g.type === 'cache' && PG.g.it_id === MP.me && PG.g.hide_until && srvNow() < PG.g.hide_until ? 0 : 1));
  const origEv = mpEventIn;
  mpEventIn = function (e) {
    const dup = !!(e && e.id && MP.seenEv.has(e.id));
    origEv(e);
    if (e && !dup && e.type === 'party') { PG.poll = 0.1; }
  };
  PANELS.groupe_jeux = {
    title: () => '🎲 Jeux de groupe',
    html: () => {
      let h = item('Comment ça marche ?', 'Joue avec les autres joueurs de ta session multijoueur qui sont dans le même monde que toi (2 joueurs au moins). Le gagnant gagne ' + fmt(5000) + ' $ !');
      if (!hasAccount()) return h + item('Il faut un compte', 'Les jeux de groupe marchent en multijoueur, avec un compte en ligne.');
      if (!mpOn()) return h + item('Pas en multijoueur', 'Ouvre le multijoueur (P) et joue avec des amis dans la même session.');
      const g = PG.g;
      if (g && g.status === 'lobby') {
        h += item(`${TYPES[g.type].name} · en attente`, TYPES[g.type].d);
        h += item(`Joueurs (${g.players.length})`, g.players.map(p => esc(p.pseudo)).join(', '));
        return h + row((g.host ? btn('groupe_jstart', '▶️ Lancer la partie', '', g.players.length >= (g.type === 'imposteur' ? 3 : 2) ? 'green' : 'alt') : '<small>L’hôte va lancer la partie…</small>') + btn('groupe_jleave', 'Quitter', '', 'red'));
      }
      if (g && g.status === 'on') {
        const sc = p => g.type === 'corde' ? ROLE[p.role] : g.type === 'imposteur' ? (g.boat && g.boat.out.includes(p.id) ? '❌ éliminé' : 'à bord') : g.type === 'chat' ? `${Math.round(p.score)} s en chat` : g.type === 'roi' ? `${Math.round(p.score)} s dans le cercle` : p.role === 'chercheur' ? `${Math.round(p.score)} trouvé(s)` : ROLE[p.role];
        h += item(`${TYPES[g.type].name} · en cours`, `Tu es ${ROLE[g.role] || 'joueur'} · encore ${mmss((g.ends_at - srvNow()) / 1000)}${g.world !== mpWorldKey() ? ' · ⚠️ va dans le monde de la partie : ' + esc(mpWorldName(g.world)) : ''}`);
        h += item('Joueurs', g.players.map(p => `${p.id === g.it_id ? '🔴 ' : ''}${esc(p.pseudo)} : ${sc(p)}`).join('<br>'));
        return h + row(btn('groupe_jleave', '🏳️ Quitter la partie', '', 'red'));
      }
      if (g && g.status === 'done') h += item('Dernière partie', `${TYPES[g.type].name} · ${g.won ? '🏆 Tu as gagné !' : g.winners.length ? 'Gagnant : ' + esc(g.winners.join(', ')) : 'Pas de gagnant'}`);
      const here = PG.open || [];
      if (here.length) h += item('Parties ouvertes dans ton monde', 'Rejoins une partie, puis attends que l’hôte la lance.') + `<div class="bgrid">${here.map(o => btn('groupe_jjoin', `${TYPES[o.type] ? TYPES[o.type].name : o.type} de ${esc(o.host)} (${o.players})`, ` data-k="${o.id}"`, 'green')).join('')}</div>`;
      const n = MP.players.filter(p => p.world === mpWorldKey()).length;
      h += item('Lancer une partie ici', n ? `${n} autre${n > 1 ? 's' : ''} joueur${n > 1 ? 's' : ''} dans ton monde : ils seront invités.` : 'Personne d’autre dans ton monde pour l’instant : invite des amis ici !');
      h += Object.keys(TYPES).map(k => `<div class="item"><b>${TYPES[k].name}</b><small>${TYPES[k].d}</small>${btn('groupe_jnew', 'Lancer', ` data-k="${k}"`, 'alt')}</div>`).join('');
      return h;
    }
  };
  ACTS.groupe_jnew = b => pgDo('POST', '/party', {type: b.dataset.k}, () => toast('🎲 Partie créée : les joueurs de ton monde sont invités !', '#7ee0a1'));
  ACTS.groupe_jjoin = b => pgDo('POST', '/party/join', {id: +b.dataset.k}, () => toast('Tu as rejoint la partie !', '#7ee0a1'));
  ACTS.groupe_jstart = () => pgDo('POST', '/party/start', {}, () => closePanel());
  ACTS.groupe_jleave = () => pgDo('POST', '/party/leave', {}, () => { PG.g = null; pgRings(); pgHud(); refresh('groupe_jeux'); });
  CMDS['/jeux'] = () => { openPanel('groupe_jeux'); pgLoad(); };
  CMDS['/jeuxtest'] = () => {
    if (!admin()) return;
    const g = PG.g;
    log(g ? `Admin : partie ${g.id} (${g.type}, ${g.status}), monde ${g.world}, ${g.players.length} joueurs, toi : ${g.role} (${g.score}).` : `Admin : aucune partie. ${PG.open.length} partie(s) ouverte(s) dans ton monde. Il faut 2 comptes dans la même session pour tester.`, '#c9bfff');
  };

  /* ================= Boucle ================= */
  HOOK.tick.push(dt => { raidTick(dt); pgTick(dt); });
  HOOK.world.push(id => { if (id !== RAID_ID) { RD.e = null; RD.lastHp = null; } PG.rings.clear(); PG.zone = null; PG.zoneFor = null; });
  HOOK.start.push(() => { RD.data = null; RD.e = null; RD.q = 0; PG.g = null; PG.open = []; PG.poll = 3; topHud('groupeRaidHud', null); topHud('groupeJeuHud', null); setTimeout(raidLoad, 4000); });

  /* ================= Aide, activités, tutoriel, succès ================= */
  ACT_INFO['/raid'] = ['joueurs', '⚔️ Raid de guilde', 'Chaque semaine, ta guilde affronte un boss géant à la vie commune. Quand il tombe, chaque membre qui lui a enlevé au moins 1 % gagne 50 000 $, 3 potions et peut-être un œuf doré.'];
  ACT_INFO['/jeux'] = ['joueurs', '🎲 Jeux de groupe', 'En multijoueur, dans le même monde : chat perché, cache-cache, roi de la colline, tir à la corde ou « Qui est l’imposteur ? ». Le gagnant gagne 5 000 $.'];
  HELP_EXTRA.push(
    '<div class="item"><b>⚔️ Raid de guilde</b><small>Chaque semaine, un boss géant (Hydre des glaces, Golem du volcan, Kraken des abysses ou Dragon d’ombre) attaque ta guilde (/raid → Combattre). Sa vie est commune à tous les membres. Quand il tombe, chaque membre qui lui a enlevé au moins 1 % récupère 50 000 $, 3 potions et a 30 % de chance d’avoir un œuf doré.</small></div>',
    '<div class="item"><b>🎲 Jeux de groupe</b><small>En multijoueur, lance une partie dans ton monde (/jeux) : 🐱 Chat perché (touche quelqu’un pour qu’il devienne le chat), 🙈 Cache-cache (le chercheur trouve les autres à 4 m) , 👑 Roi de la colline (reste dans le cercle), 🪢 Tir à la corde (tire en rythme avec ton équipe) ou 🕵️ Qui est l’imposteur ? (répare le bateau et démasque le saboteur, 3 joueurs au moins). Le gagnant gagne 5 000 $.</small></div>'
  );
  AIDE_EXTRA.push(
    '⚔️ Raid de guilde (/raid) : le boss géant de ta guilde cette semaine, vie commune, grosse récompense',
    '🎲 Jeux de groupe (/jeux) : chat perché, cache-cache, roi de la colline, tir à la corde et imposteur avec les joueurs de ta session'
  );
  ACTIVITIES.push(['⚔️ Raid de guilde', '/raid'], ['🎲 Jeux de groupe', '/jeux']);
  CMD_EXTRA.push(['Raid de guilde', '/raid', false], ['Jeux de groupe', '/jeux', false],
    ['Raid : le boss perd 2 % toutes les 0,35 s', '/raidtest', true], ['Jeux de groupe : état de la partie', '/jeuxtest', true]);
  TUTO_EXTRA.push({t: '⚔️ Raid et jeux de groupe', d: 'Dans une guilde, combats le boss géant de la semaine avec tous les membres (/raid). En multijoueur, joue à chat perché, cache-cache ou roi de la colline avec tes amis (/jeux).'});
  ACH.push({id: 'raideur', name: 'Pilleur de raids', what: 'raids de guilde gagnés', t: [1, 5, 20], title: 'Pilleur de raids', get: () => (S.groupe && S.groupe.raids) || 0});
  ACH.push({id: 'joueur_groupe', name: 'Champion des jeux', what: 'jeux de groupe gagnés', t: [1, 10, 50], title: 'Champion des jeux', get: () => (S.groupe && S.groupe.wins) || 0});
})();
