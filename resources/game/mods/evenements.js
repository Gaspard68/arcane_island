/* Module Événements : invasion de l'Île du Commerce (/invasion), île de guilde (/ileguilde), tournoi de la semaine (/tournoi) */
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
  const ev = () => { S.evenements = Object.assign({inv: 0, invKills: 0, deco: 0, tWins: 0, tFinals: 0, from: null}, S.evenements || {}); return S.evenements; };
  SAVE_MAPS.push('evenements');
  function topHud(id, html, col) {
    let el = document.getElementById(id);
    if (!html) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = id; el.style.cssText = 'position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;pointer-events:none;width:min(460px,calc(100vw - 32px));background:#1d2340e6;color:#fff;border:3px solid #ff6b6b;border-radius:14px;padding:6px 12px;font:700 13px system-ui,sans-serif'; document.body.appendChild(el); }
    el.style.borderColor = col || '#ff6b6b'; el.innerHTML = html;
  }
  /* heure de Paris [heure, minute] d'un instant (ms) */
  let hmF = null, hmK = -1, hmV = null;
  function parisHM(ms) { /* 2.237 : gardé en mémoire une minute */
    const k = Math.floor(ms / 60000); if (k === hmK) return hmV.slice();
    try {
      hmF = hmF || new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
      const p = hmF.formatToParts(new Date(ms));
      hmK = k; hmV = [+p.find(x => x.type === 'hour').value, +p.find(x => x.type === 'minute').value]; return hmV.slice();
    } catch (e) { const d = new Date(ms); return [d.getHours(), d.getMinutes()]; }
  }

  /* =========================================================
     1. INVASION DE L'ÎLE DU COMMERCE : toutes les 2 h aux heures impaires de Paris, 15 minutes
     ========================================================= */
  const INV_WORLD = 'commerce', INV_MAX = 6;
  const INV = {data: null, q: 0, busy: false, t: 0, poll: 0, spawnT: 0, mobs: [], warned: null, started: null, loading: false, claiming: false};
  /* d'après l'horloge : invasion en cours (heure impaire, minutes 0 à 14) ou bientôt (heure paire, minutes 55 à 59) */
  function invClock() { const [h, m] = parisHM(srvNow()); return {on: h % 2 === 1 && m < 15, soon: h % 2 === 0 && m >= 55, h, m}; }
  const invActive = () => { const d = INV.data; if (d && d.id && d.active && srvNow() < d.ends_ms) return d.status === 'on'; return invClock().on; };
  const invPct = () => Math.min(100, (INV.data && INV.data.pct) || 0); /* au tout début, le serveur n’a pas encore créé l’invasion : 0 % */
  function invSet(d) {
    const was = INV.data, inv = d ? d.invasion : null; INV.data = inv ? Object.assign({next_ms: d.next_ms}, inv) : (d ? {next_ms: d.next_ms, none: true} : null);
    if (inv && inv.status === 'won' && was && was.status === 'on' && was.id === inv.id) { toast('🛡️ L’invasion est repoussée ! Bravo à tous les défenseurs !', '#ffc933'); sfx('level', 0.3); }
    if (inv && inv.claimable && !INV.claiming) invClaim();
    refresh('evenements_invasion');
  }
  function invLoad() {
    if (!hasAccount() || INV.loading) return; INV.loading = true;
    api('GET', '/invasion').then(r => { if (r.ok) invSet(r.data); }).catch(() => {}).finally(() => { INV.loading = false; });
  }
  function invSend() {
    if (INV.busy || INV.q < 1 || !hasAccount()) return;
    const n = Math.min(3, INV.q); INV.q -= n; INV.busy = true;
    api('POST', '/invasion/kill', {n}).then(r => {
      if (r.ok) invSet(r.data);
      else if (r.status === 429) INV.q += n;
      else if (r.data && 'invasion' in r.data) { INV.q = 0; invSet(r.data); }
    }).catch(() => { INV.q += n; }).finally(() => { INV.busy = false; });
  }
  function invClaim() {
    if (!hasAccount() || INV.claiming) return; INV.claiming = true;
    api('POST', '/invasion/claim').then(r => {
      if (!r.ok) return;
      const d = r.data; S.gold += d.gold; S.inv.potion = (S.inv.potion || 0) + d.potions; ev().inv++;
      renderHotbar(); refreshHud(true); persist(); achCheck();
      toast(`🛡️ Récompense de l’invasion : +${fmt(d.gold)} $ · ${d.potions} potions`, '#ffc933'); sfx('chest', 0.4);
      INV.data = Object.assign({}, INV.data, {claimable: false, claimed: true}); refresh('evenements_invasion');
    }).catch(() => {}).finally(() => { INV.claiming = false; });
  }
  /* les monstres de l'invasion : ceux du monde le plus difficile que ton niveau ouvre, à ta force (comme le boss géant) */
  function invKinds() {
    const ws = Object.values(WORLDS).filter(w => w.enemies && w.enemies.length && w.lvl && !w.arena && !w.boss), lv = S.level || 1;
    const w = ws.filter(w2 => w2.lvl[0] <= lv).sort((a, b) => b.lvl[0] - a.lvl[0])[0] || ws.sort((a, b) => a.lvl[0] - b.lvl[0])[0];
    const ks = (w ? w.enemies : []).filter(k => ENEMIES[k] && !ENEMIES[k].boss);
    return ks.length ? ks : ['slime'];
  }
  function invSpawnOne() {
    const ks = invKinds(), kind = ks[Math.floor(Math.random() * ks.length)], e = spawnMonster(kind); if (!e) return;
    const a = Math.random() * Math.PI * 2, d = Math.max(10, R - 7); e.pos.set(Math.cos(a) * d, 0, Math.sin(a) * d); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    e.def = Object.assign({}, e.def, {name: '👹 ' + ENEMIES[kind].name + ' envahisseur'});
    const R0 = sbRefDef(), L = Math.max(0, (S.level || 1) - 1); e.level = S.level || 1;
    e.maxHp = Math.max(20, Math.round(R0.hp * (1 + L * 0.35))); e.hp = e.maxHp;
    e.dmg = Math.max(2, Math.min(Math.round(R0.dmg * (1 + L * 0.25)), Math.round(maxHp() * 0.05)));
    e.spawned = true; e.evInv = true; e.aggro = true; updateEnemyLabel(e); puff(e.pos.x, e.pos.z, 0xff4a4a); INV.mobs.push(e);
  }
  function invClear() {
    INV.mobs.forEach(e => { if (!e.dead) { enemySilentDeath(e, 1e9); if (e.g) e.g.visible = false; if (e.label) e.label.el.style.display = 'none'; } });
    INV.mobs = [];
  }
  function invHud(on) {
    if (!on) { topHud('evInvHud', null); return; }
    const d = INV.data, pct = invPct(), left = d && d.ends_ms ? (d.ends_ms - srvNow()) / 1000 : (15 - invClock().m) * 60;
    topHud('evInvHud', `<div style="display:flex;justify-content:space-between;gap:8px"><b>👹 Invasion de l’Île du Commerce</b><span>⏱️ ${mmss(left)}</span></div>`
      + bar(pct, '#ff6b6b')
      + `<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px"><span>${Math.floor(pct)} % repoussé${d && d.fighters ? ' · ' + d.fighters + ' défenseur' + (d.fighters > 1 ? 's' : '') : ''}</span><span>${hasAccount() ? 'Toi : ' + (((d && d.mine) || 0) + INV.q) + ' monstre(s)' : 'Crée un compte pour compter !'}</span></div>`);
  }
  function invTick(dt) {
    INV.t -= dt; if (INV.t > 0) return; INV.t = 1.1;
    const clk = invClock(), now = srvNow(), slot = Math.floor(now / 3600000);
    if (clk.soon && INV.warned !== slot) { INV.warned = slot; toast('⚠️ Dans 5 minutes, les monstres attaquent l’Île du Commerce ! Viens la défendre (/invasion)', '#ff9a8b'); sfx('special', 0.3); }
    const on = invActive();
    if (on && INV.started !== slot && (clk.on || (INV.data && INV.data.active))) { INV.started = slot; toast('👹 Les monstres attaquent l’Île du Commerce !', '#ff6b6b'); sfx('heavy', 0.4); INV.poll = 0; }
    const here = worldId === INV_WORLD && !voyage;
    invSend();
    INV.poll -= 1.1;
    if (INV.poll <= 0) { INV.poll = on && here ? 4 : on || clk.soon ? 20 : 60; invLoad(); }
    INV.mobs = INV.mobs.filter(e => !e.dead && enemies.includes(e));
    if (on && here) {
      INV.spawnT -= 1.1;
      if (INV.spawnT <= 0 && INV.mobs.length < INV_MAX) { INV.spawnT = 2.5; invSpawnOne(); }
    } else if (INV.mobs.length) invClear();
    invHud(on && here);
  }
  HOOK.kill.push(e => { if (e && e.evInv) { ev().invKills++; if (invActive()) INV.q++; } });
  function invGo() {
    if ((S.level || 1) < (WORLDS[INV_WORLD].req || 1)) { toast(`L’Île du Commerce s’ouvre au niveau ${WORLDS[INV_WORLD].req}`, '#ff9a8b'); return; }
    closePanel(); if (worldId === INV_WORLD) return;
    travel(INV_WORLD, 'center', '👹 Défends l’Île du Commerce !', null, 'portal');
  }
  PANELS.evenements_invasion = {
    title: () => '👹 Invasion de l’Île du Commerce',
    html: () => {
      let h = item('Comment ça marche ?', 'Toutes les 2 heures, aux heures impaires (1 h, 3 h, 5 h… 23 h), des monstres attaquent l’Île du Commerce pendant 15 minutes. Tous les joueurs la défendent ensemble : chaque monstre battu fait monter la barre. À 100 % avant la fin, chaque défenseur gagne 15 000 $ et 3 potions !');
      const d = INV.data, on = invActive();
      if (on) h += item('👹 Invasion en cours !', `${Math.floor(invPct())} % repoussé${d && d.ends_ms ? ' · encore ' + mmss((d.ends_ms - srvNow()) / 1000) : ''}`) + bar(invPct(), '#ff6b6b');
      else if (d && d.status === 'won' && d.id) h += item('🛡️ Dernière invasion repoussée', d.claimed ? 'Tu as eu ta récompense. Bravo !' : d.mine ? 'Ta récompense arrive…' : 'Tu n’as pas défendu cette fois-ci.');
      else {
        const nx = d && d.next_ms ? d.next_ms : null;
        h += item('Prochaine invasion', nx ? `dans ${mmss((nx - srvNow()) / 1000)}` : 'à la prochaine heure impaire');
      }
      if (!hasAccount()) h += item('Il faut un compte', 'Sans compte, tu peux combattre mais tes monstres ne comptent pas pour la barre commune.');
      return h + row(btn('evenements_invgo', on ? '⚔️ Aller défendre' : '🧭 Aller à l’Île du Commerce', '', on ? 'green' : 'alt'));
    }
  };
  ACTS.evenements_invgo = () => invGo();
  CMDS['/invasion'] = () => { openPanel('evenements_invasion'); invLoad(); };
  CMDS['/invasionvite'] = () => {
    if (!admin() || !needAccount()) return;
    api('POST', '/invasion/admin', {}).then(r => { if (!r.ok) return fail(r); invSet(r.data); log('Admin : invasion lancée pour 15 minutes.', '#c9bfff'); }).catch(net);
  };
  CMDS['/invasionok'] = () => {
    if (!admin() || !needAccount()) return;
    api('POST', '/invasion/admin', {win: true}).then(r => { if (!r.ok) return fail(r); invSet(r.data); log('Admin : invasion repoussée à 100 %.', '#c9bfff'); }).catch(net);
  };

  /* =========================================================
     2. ÎLE DE GUILDE : chaque guilde a son île, les membres y posent des décorations
     ========================================================= */
  const IG_ID = 'ileguilde';
  const DECOS = {
    fleurs: ['🌸 Fleurs', 1000], rocher: ['🪨 Rocher', 1500], arbre: ['🌳 Arbre', 2000], banc: ['🪑 Banc', 2500], lanterne: ['🏮 Lanterne', 3000], feu: ['🔥 Feu de camp', 4000],
    drapeau: ['🚩 Drapeau de guilde', 5000], fontaine: ['⛲ Fontaine', 15000], arche: ['⛩️ Arche', 20000], statue: ['🗿 Statue', 25000], cristal: ['💎 Cristal magique', 30000], tour: ['🏰 Petite tour', 40000]
  };
  const IG = {data: null, slot: null, grp: null, busy: false};
  const IG_COLS = 6, IG_ROWS = 4, IG_GAP = 6;
  const slotPos = i => [((i % IG_COLS) - (IG_COLS - 1) / 2) * IG_GAP, (Math.floor(i / IG_COLS) - (IG_ROWS - 1) / 2) * IG_GAP - 3];
  const gColor = () => { const c = IG.data && IG.data.guild && IG.data.guild.color; return /^#[0-9a-f]{6}$/i.test(c || '') ? parseInt(c.slice(1), 16) : 0x7b6cff; };
  WORLDS[IG_ID] = {name: 'Île de guilde', uni: 'origine', builder: 'evenements_ileguilde', theme: IG_ID, R: 32, req: 1, sub: 'L’île de ta guilde, décorée par ses membres'};
  THEMES[IG_ID] = {ground: 0x5fa85a, sand: 0xe8d9a0, sea: 0x2f7fc0, sky: 0x9fd4ff};
  function decoMesh(k) {
    const g = new THREE.Group(), at = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; }, col = gColor();
    if (k === 'fleurs') for (let i = 0; i < 6; i++) { at(SPH(0.25, [0xff6b9a, 0xffd84a, 0xb48cff][i % 3]), Math.cos(i) * 0.8, 0.3, Math.sin(i) * 0.8); }
    else if (k === 'rocher') at(SPH(1, 0x8a8a8a), 0, 0.6, 0).scale.set(1.2, 0.7, 1);
    else if (k === 'arbre') { at(CYL(0.25, 0.35, 2, 0x7a5230, 6), 0, 1, 0); at(SPH(1.3, 0x3f8a3a), 0, 2.7, 0); }
    else if (k === 'banc') { at(B(2, 0.2, 0.7, 0x9a6a3a), 0, 0.6, 0); at(B(0.2, 0.6, 0.6, 0x5a3a20), -0.8, 0.3, 0); at(B(0.2, 0.6, 0.6, 0x5a3a20), 0.8, 0.3, 0); }
    else if (k === 'lanterne') { at(CYL(0.08, 0.1, 2.4, 0x333333, 6), 0, 1.2, 0); at(B(0.5, 0.6, 0.5, 0xffc933), 0, 2.6, 0); const s = glowSprite(0xffc933, 2); s.position.set(0, 2.6, 0); g.add(s); }
    else if (k === 'feu') { for (let i = 0; i < 5; i++) at(CYL(0.1, 0.1, 1.2, 0x5a3a20, 5), Math.cos(i * 1.3) * 0.4, 0.1, Math.sin(i * 1.3) * 0.4).rotation.z = Math.PI / 2.3; at(mesh(new THREE.ConeGeometry(0.5, 1.2, 6), 0xff7a2a), 0, 0.7, 0); const s = glowSprite(0xff8a3d, 2.6); s.position.set(0, 1, 0); g.add(s); }
    else if (k === 'drapeau') { at(CYL(0.08, 0.08, 4, 0xdddddd, 6), 0, 2, 0); at(B(1.6, 1, 0.08, col), 0.8, 3.4, 0); }
    else if (k === 'fontaine') { at(CYL(1.6, 1.8, 0.6, 0xbfc6cc, 16), 0, 0.3, 0); at(CYL(1.3, 1.3, 0.1, 0x5fc8ff, 16), 0, 0.62, 0); at(CYL(0.25, 0.3, 1.6, 0xbfc6cc, 8), 0, 1.2, 0); const s = glowSprite(0x8fd8ff, 1.6); s.position.set(0, 2.1, 0); g.add(s); }
    else if (k === 'arche') { at(B(0.6, 3.4, 0.6, 0xc0392b), -1.4, 1.7, 0); at(B(0.6, 3.4, 0.6, 0xc0392b), 1.4, 1.7, 0); at(B(4, 0.4, 0.8, 0x1d1d1d), 0, 3.5, 0); at(B(3.4, 0.3, 0.6, 0xc0392b), 0, 3, 0); }
    else if (k === 'statue') { at(B(1.4, 0.8, 1.4, 0x9a9a9a), 0, 0.4, 0); at(CYL(0.4, 0.5, 1.6, 0xb8b8b8, 8), 0, 1.6, 0); at(SPH(0.45, 0xb8b8b8), 0, 2.7, 0); }
    else if (k === 'cristal') { at(mesh(new THREE.ConeGeometry(0.6, 2.6, 5), 0x8fd8ff), 0, 1.3, 0); const s = glowSprite(0x8fd8ff, 3); s.position.set(0, 1.6, 0); g.add(s); }
    else if (k === 'tour') { at(CYL(1.1, 1.3, 4.5, 0xa89a8a, 10), 0, 2.25, 0); at(mesh(new THREE.ConeGeometry(1.5, 1.8, 10), col), 0, 5.4, 0); }
    return g;
  }
  function igDraw() {
    if (worldId !== IG_ID || !worldGroup) return;
    if (IG.grp) worldGroup.remove(IG.grp);
    IG.grp = new THREE.Group(); worldGroup.add(IG.grp);
    const lay = (IG.data && IG.data.layout) || {};
    for (let i = 0; i < 24; i++) {
      const [x, z] = slotPos(i), v = lay[i];
      if (v && DECOS[v.d]) { const m = decoMesh(v.d); m.position.set(x, hAt(x, z), z); IG.grp.add(m); }
    }
  }
  WORLD_BUILDERS.evenements_ileguilde = () => {
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; };
    for (let i = 0; i < 24; i++) {
      const [x, z] = slotPos(i);
      add(CYL(1.9, 1.9, 0.12, 0xd8c8a0, 16), x, 0.06, z).castShadow = false;
      interactables.push({pos: new THREE.Vector3(x, 0, z), r: 2.2, label: `Emplacement ${i + 1} (E)`, action: () => { IG.slot = i; openPanel('evenements_ile'); igLoad(); }});
    }
    /* portail de retour */
    const ez = R - 6, c = gColor();
    add(B(0.7, 4.2, 0.7, 0x1c1922), -2, 2.1, ez); add(B(0.7, 4.2, 0.7, 0x1c1922), 2, 2.1, ez); add(B(4.9, 0.7, 0.8, 0x1c1922), 0, 4.4, ez);
    add(B(3.3, 3.8, 0.1, c, {basic: true, opacity: 0.45}), 0, 1.95, ez);
    colliders.push({x: -2, z: ez, r: 0.6}, {x: 2, z: ez, r: 0.6});
    addLabel(add(new THREE.Group(), 0, 0, ez), 5.2, 'Sortie', 'portal');
    interactables.push({pos: new THREE.Vector3(0, 0, ez - 1), r: 2.4, label: 'Quitter l’île de guilde (retour)', action: igExit});
    const name = IG.data && IG.data.guild ? `[${esc(IG.data.guild.tag)}] ${esc(IG.data.guild.name)}` : 'Île de guilde';
    addLabel(add(new THREE.Group(), 0, 0, -R + 8), 3, name, 'portal');
    IG.grp = null; setTimeout(igDraw, 0);
  };
  function igSet(d) { IG.data = d && d.island ? d.island : null; igDraw(); refresh('evenements_ile'); }
  function igLoad(after) {
    if (!hasAccount()) return;
    api('GET', '/ileguilde').then(r => { if (r.ok) { igSet(r.data); if (after) after(); } }).catch(() => {});
  }
  function igGo() {
    if (!needAccount()) return;
    igLoad(() => {
      if (!IG.data) { toast('Rejoins d’abord une guilde (/guilde)', '#ff9a8b'); return; }
      closePanel(); if (worldId === IG_ID) return;
      if (W && !W.interior) ev().from = worldId; persist();
      travel(IG_ID, 'center', `🏝️ L’île de ta guilde [${IG.data.guild.tag}]`, null, 'portal');
    });
  }
  window.guilde290 = () => ({c: gColor(), sortir: igExit});
  function igExit() { const back = ev().from, to = back && WORLDS[back] && back !== IG_ID ? back : 'hub_origine'; travel(to, 'center', 'Retour à ' + WORLDS[to].name, null, 'portal'); }
  PANELS.evenements_ile = {
    title: () => '🏝️ Île de guilde',
    html: () => {
      let h = item('Comment ça marche ?', 'Ta guilde a sa propre île ! Chaque membre peut y poser des décorations sur les 24 emplacements, avec son propre argent. Tous les membres voient la même île.');
      if (!hasAccount()) return h + item('Il faut un compte', 'L’île de guilde marche avec un compte en ligne.');
      if (!IG.data) return h + item('Pas de guilde', 'Rejoins ou crée une guilde (/guilde) pour avoir ton île.') + row(btn('evenements_guilde', '🏳️ Ouvrir les guildes', '', 'alt'));
      const lay = IG.data.layout || {}, n = Object.keys(lay).length;
      h += item(`[${esc(IG.data.guild.tag)}] ${esc(IG.data.guild.name)}`, `${n} / 24 emplacements décorés`);
      if (worldId !== IG_ID) return h + row(btn('evenements_igo', '🏝️ Aller sur l’île', '', 'green'));
      if (IG.slot == null) return h + item('Choisis un emplacement', 'Approche-toi d’un rond de sable sur l’île et appuie sur E.');
      const v = lay[IG.slot];
      if (v) {
        const can = v.by === account || IG.data.chef;
        return h + item(`Emplacement ${IG.slot + 1}`, `${DECOS[v.d] ? DECOS[v.d][0] : v.d} posé par ${esc(v.by || '?')}`) + (can ? row(btn('evenements_igdel', '🗑️ Enlever (sans remboursement)', '', 'red')) : '');
      }
      h += item(`Emplacement ${IG.slot + 1} : libre`, `Choisis une décoration (tu as ${fmt(S.gold)} $).`);
      return h + `<div class="bgrid">${Object.keys(DECOS).map(k => btn('evenements_igput', `${DECOS[k][0]}<br><small>${fmt(DECOS[k][1])} $</small>`, ` data-k="${k}"`, S.gold >= DECOS[k][1] ? 'green' : 'alt')).join('')}</div>`;
    }
  };
  ACTS.evenements_igo = () => igGo();
  ACTS.evenements_guilde = () => openPanel('guilde');
  ACTS.evenements_igput = b => {
    const k = b.dataset.k, D = DECOS[k]; if (!D || IG.busy || IG.slot == null || !needAccount()) return;
    if (S.gold < D[1]) { toast(`Il te faut ${fmt(D[1])} $`, '#ff9a8b'); sfx('error', 0.2); return; }
    IG.busy = true;
    api('POST', '/ileguilde/place', {slot: IG.slot, deco: k}).then(r => {
      if (!r.ok) { fail(r); if (r.data && 'island' in r.data) igSet(r.data); return; }
      S.gold = Math.max(0, S.gold - r.data.price); ev().deco++; refreshHud(true); persist(); achCheck();
      igSet(r.data); sfx('item', 0.4); toast(`${D[0]} posé sur l’île de ta guilde (−${fmt(r.data.price)} $)`, '#7ee0a1');
    }).catch(net).finally(() => { IG.busy = false; });
  };
  ACTS.evenements_igdel = () => {
    if (IG.busy || IG.slot == null || !needAccount()) return; IG.busy = true;
    api('POST', '/ileguilde/remove', {slot: IG.slot}).then(r => { if (!r.ok) return fail(r); igSet(r.data); sfx('click', 0.3); }).catch(net).finally(() => { IG.busy = false; });
  };
  CMDS['/ileguilde'] = () => { IG.slot = null; openPanel('evenements_ile'); igLoad(); };
  /* bouton « Île de guilde » en bas de la fenêtre des guildes */
  const origGuildHtml = guildHtml;
  guildHtml = function () {
    const h = origGuildHtml.apply(this, arguments);
    return GUILD.data && GUILD.data.guild ? h + `<div class="row" style="gap:6px;margin-top:8px">${btn('evenements_igo', '🏝️ Aller sur l’île de la guilde', '', 'green')}</div>` : h;
  };
  /* tous les membres voient la même île : on relit le plan de temps en temps */
  let igPoll = 0;

  /* =========================================================
     3. TOURNOI DE LA SEMAINE : inscription du lundi au vendredi, tableau le samedi
     ========================================================= */
  const TN = {data: null, busy: false, seenDone: null};
  const ROUND_NAME = (r, n) => r === n - 1 ? 'Finale' : r === n - 2 ? 'Demi-finales' : r === n - 3 ? 'Quarts de finale' : `Tour ${r + 1}`;
  function tnSet(d) { TN.data = d && d.tournament ? d.tournament : null; refresh('evenements_tournoi'); }
  function tnLoad() { if (!hasAccount()) return; api('GET', '/tournoi').then(r => { if (r.ok) tnSet(r.data); }).catch(() => {}); }
  function tnDo(url, after) {
    if (!needAccount() || TN.busy) return; TN.busy = true;
    api('POST', url, {}).then(r => { if (!r.ok) { fail(r); if (r.data && r.data.tournament) tnSet(r.data); return; } tnSet(r.data); if (after) after(r.data); }).catch(net).finally(() => { TN.busy = false; });
  }
  const pName = p => p ? `${esc(p.pseudo)} <small>(niv. ${p.level})</small>` : '…';
  PANELS.evenements_tournoi = {
    title: () => '🏆 Tournoi de la semaine',
    html: () => {
      let h = item('Comment ça marche ?', 'Inscris-toi du lundi au vendredi. Samedi matin, le tableau est tiré : chaque match se joue tout seul, le plus haut niveau a plus de chances de gagner (mais pas toujours !). Les résultats se dévoilent tour par tour tout le week-end. Le champion gagne 50 000 $ et le titre « Champion du tournoi », le finaliste 20 000 $.');
      if (!hasAccount()) return h + item('Il faut un compte', 'Le tournoi marche avec un compte en ligne.');
      const t = TN.data; if (!t) return h + '<small>Chargement…</small>';
      h += item(`${t.count} inscrit${t.count > 1 ? 's' : ''}`, t.names.length ? t.names.map(esc).join(', ') + (t.count > t.names.length ? '…' : '') : 'Personne pour l’instant. Sois le premier !');
      if (t.open) h += t.registered ? item('✅ Tu es inscrit', 'Rendez-vous samedi pour le tableau !') : row(btn('evenements_tjoin', '✍️ M’inscrire au tournoi', '', 'green'));
      const b = t.bracket;
      if (!b) return h + (t.open ? '' : item('Pas de tournoi', 'Il faut au moins 2 inscrits. Les inscriptions rouvrent lundi !'));
      if (b.done) h += item(`🏆 Champion : ${esc(b.champion)}`, b.place === 'champion' ? 'C’est toi ! Bravo !' : b.place === 'finaliste' ? 'Tu es finaliste, bravo !' : 'Bravo au champion !');
      else h += item('Prochain tour dévoilé', b.next_ms ? `dans ${mmss((b.next_ms - srvNow()) / 1000)}` : 'bientôt');
      if (b.claimable) h += row(btn('evenements_tclaim', '🎁 Récupérer mon prix', '', 'green'));
      b.rounds.forEach((ms, r) => {
        if (r > b.shown) return;
        h += `<div class="item"><b>${ROUND_NAME(r, b.total)}</b><small>${ms.map(m => {
          if (m.bye) return `${pName(m.a)} passe au tour suivant`;
          const A = m.w === 0 ? `<b>🏅 ${pName(m.a)}</b>` : pName(m.a), Bb = m.w === 1 ? `<b>🏅 ${pName(m.b)}</b>` : pName(m.b);
          return `${A} contre ${Bb}${m.w == null ? ' · ⏳' : ''}`;
        }).join('<br>')}</small></div>`;
      });
      return h;
    }
  };
  ACTS.evenements_tjoin = () => tnDo('/tournoi/join', () => { toast('✍️ Tu es inscrit au tournoi de la semaine !', '#7ee0a1'); sfx('click', 0.3); });
  ACTS.evenements_tclaim = () => tnDo('/tournoi/claim', d => {
    S.gold += d.gold; const e = ev();
    if (d.title) { e.tWins++; S.title = 'Champion du tournoi'; } else e.tFinals++;
    refreshHud(true); persist(); achCheck(); sfx('chest', 0.4);
    toast(d.title ? `🏆 Champion du tournoi ! +${fmt(d.gold)} $ et le titre « Champion du tournoi »` : `🥈 Finaliste du tournoi : +${fmt(d.gold)} $`, '#ffc933');
  });
  CMDS['/tournoi'] = () => { openPanel('evenements_tournoi'); tnLoad(); };
  CMDS['/tournoivite'] = () => { if (!admin()) return; tnDo('/tournoi/admin', () => { openPanel('evenements_tournoi'); log('Admin : tableau tiré tout de suite, tous les tours dévoilés.', '#c9bfff'); }); };

  /* ================= Boucle ================= */
  let tnPoll = 30;
  HOOK.tick.push(dt => {
    invTick(dt);
    igPoll -= dt; if (igPoll <= 0) { igPoll = 15; if (worldId === IG_ID && hasAccount()) igLoad(); }
    tnPoll -= dt; if (tnPoll <= 0) {
      tnPoll = 300;
      if (hasAccount()) api('GET', '/tournoi').then(r => {
        if (!r.ok) return; tnSet(r.data); const b = TN.data && TN.data.bracket;
        if (b && b.claimable && TN.seenDone !== TN.data.week) { TN.seenDone = TN.data.week; toast('🏆 Le tournoi est fini et tu as gagné un prix ! Ouvre /tournoi', '#ffc933'); }
      }).catch(() => {});
    }
  });
  HOOK.world.push(id => { INV.mobs = []; if (id === IG_ID) { IG.grp = null; igDraw(); } else IG.slot = null; });
  HOOK.start.push(() => { INV.data = null; INV.q = 0; INV.mobs = []; INV.poll = 3; IG.data = null; TN.data = null; tnPoll = 20; topHud('evInvHud', null); });

  /* ================= Aide, activités, tutoriel, succès ================= */
  ACT_INFO['/invasion'] = ['combat', '👹 Invasion de l’Île du Commerce', 'Toutes les 2 heures (heures impaires), des monstres attaquent l’Île du Commerce pendant 15 minutes. Repoussez-les tous ensemble : 15 000 $ et 3 potions pour chaque défenseur.'];
  ACT_INFO['/ileguilde'] = ['joueurs', '🏝️ Île de guilde', 'Ta guilde a son île : chaque membre y pose des décorations avec son argent, et tout le monde voit la même île.'];
  ACT_INFO['/tournoi'] = ['joueurs', '🏆 Tournoi de la semaine', 'Inscris-toi du lundi au vendredi. Le samedi, un tableau se joue tout seul, dévoilé tour par tour : 50 000 $ et un titre au champion, 20 000 $ au finaliste.'];
  HELP_EXTRA.push(
    '<div class="item"><b>👹 Invasion de l’Île du Commerce</b><small>Toutes les 2 heures, aux heures impaires (1 h, 3 h… 23 h), des monstres attaquent l’Île du Commerce pendant 15 minutes (tu es prévenu 5 minutes avant). Tous les joueurs se battent ensemble : chaque monstre battu fait monter la barre commune. À 100 % avant la fin, chaque défenseur gagne 15 000 $ et 3 potions (/invasion).</small></div>',
    '<div class="item"><b>🏝️ Île de guilde</b><small>Depuis la fenêtre de ta guilde (ou /ileguilde), va sur l’île de ta guilde. Approche-toi d’un emplacement et appuie sur E pour y poser une décoration (arbre, fontaine, statue, tour…) payée avec ton argent. Tous les membres voient la même île.</small></div>',
    '<div class="item"><b>🏆 Tournoi de la semaine</b><small>Inscris-toi du lundi au vendredi (/tournoi). Samedi matin, le tableau est tiré : les matchs se jouent tout seuls avec le niveau de chacun et un peu de chance, et se dévoilent tour par tour pendant le week-end. Champion : 50 000 $ et un titre. Finaliste : 20 000 $.</small></div>'
  );
  AIDE_EXTRA.push(
    '👹 Invasion (/invasion) : aux heures impaires, défends l’Île du Commerce avec tous les joueurs',
    '🏝️ Île de guilde (/ileguilde) : décore l’île de ta guilde avec les autres membres',
    '🏆 Tournoi de la semaine (/tournoi) : inscription en semaine, tableau dévoilé le week-end'
  );
  ACTIVITIES.push(['👹 Invasion du Commerce', '/invasion'], ['🏝️ Île de guilde', '/ileguilde'], ['🏆 Tournoi de la semaine', '/tournoi']);
  CMD_EXTRA.push(['Invasion de l’Île du Commerce', '/invasion', false], ['Île de guilde', '/ileguilde', false], ['Tournoi de la semaine', '/tournoi', false],
    ['Invasion : la lancer tout de suite', '/invasionvite', true], ['Invasion : la repousser à 100 %', '/invasionok', true], ['Tournoi : tirer le tableau tout de suite', '/tournoivite', true]);
  TUTO_EXTRA.push({t: '👹 Invasions, île de guilde et tournoi', d: 'Aux heures impaires, défends l’Île du Commerce contre les monstres avec tous les joueurs (/invasion). Décore l’île de ta guilde (/ileguilde) et inscris-toi au tournoi de la semaine (/tournoi) !'});
  ACH.push({id: 'defenseur', name: 'Défenseur du Commerce', what: 'invasions repoussées', t: [1, 10, 50], title: 'Défenseur du Commerce', get: () => (S.evenements && S.evenements.inv) || 0});
  ACH.push({id: 'decorateur', name: 'Décorateur de guilde', what: 'décorations posées sur l’île de guilde', t: [1, 10, 40], title: 'Décorateur', get: () => (S.evenements && S.evenements.deco) || 0});
  ACH.push({id: 'tournoi', name: 'As du tournoi', what: 'finales du tournoi jouées', t: [1, 5, 20], title: 'As du tournoi', get: () => (S.evenements ? (S.evenements.tWins || 0) + (S.evenements.tFinals || 0) : 0)});
})();
