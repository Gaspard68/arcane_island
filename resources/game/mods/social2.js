/* Module Social 2 : boss de la semaine (/bossmonde), meilleurs amis (/meilleursamis), journal du serveur (/nouvelles), galerie de photos (/galerie) */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const bar = (pct, col) => `<div style="height:12px;border-radius:7px;background:#3a2030;overflow:hidden;margin:4px 0"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, pct))}%;background:${col}"></i></div>`;
  const hasAccount = () => !!(online && account);
  const needAccount = () => { if (hasAccount()) return true; toast('Il faut un compte en ligne pour ça', '#ff9a8b'); sfx('error', 0.2); return false; };
  const fail = r => { toast(apiError(r.data) || 'Oups, ça n’a pas marché', '#ff9a8b'); sfx('error', 0.2); };
  const net = () => toast('Pas de connexion au serveur', '#ff9a8b');
  const refresh = name => { if (panelOpen === name) { const pb = document.getElementById('panelBody'), sc = pb ? pb.scrollTop : 0; renderPanel(); if (pb) pb.scrollTop = sc; } };
  const mpOn = () => typeof MP !== 'undefined' && MP.on;
  const s2 = () => { S.social2 = Object.assign({from: null, wb: 0, shared: 0, votes: 0, lvlPosted: null, ren: null}, S.social2 || {}); return S.social2; };
  SAVE_MAPS.push('social2');
  function topHud(id, html, col) {
    let el = document.getElementById(id);
    if (!html) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = id; el.style.cssText = 'position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;pointer-events:none;width:min(460px,calc(100vw - 32px));box-sizing:border-box;background:#1d2340e6;color:#fff;border:3px solid #b48cff;border-radius:14px;padding:6px 12px;font:700 13px system-ui,sans-serif'; document.body.appendChild(el); }
    el.style.borderColor = col || '#b48cff'; el.innerHTML = html;
  }
  const ago = ms => { const s = Math.max(0, (srvNow() - ms) / 1000); if (s < 60) return 'à l’instant'; if (s < 3600) return `il y a ${Math.floor(s / 60)} min`; if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`; return `il y a ${Math.floor(s / 86400)} j`; };

  /* =========================================================
     1. BOSS DE LA SEMAINE : une seule barre de vie pour tout le serveur
     ========================================================= */
  const WB_ID = 'social2_boss';
  const WB_NAMES = ['Titan des tempêtes', 'Léviathan de lave', 'Reine des ombres', 'Colosse de cristal'];
  const WB_KINDS = [['titan', 'colosse'], ['golem', 'golemsable'], ['spectre', 'colosse'], ['golemcristal', 'golem']];
  const WB_COLS = [0x7fd0ff, 0xff6a2a, 0xb48cff, 0x9ff5e8];
  const WB_HEX = ['#7fd0ff', '#ff6a2a', '#b48cff', '#9ff5e8'];
  const PTS_BAR = 10000; /* une barre de vie de ton boss à toi = 10 000 points (le même pour tous les niveaux) */
  const WB = {data: null, e: null, ref: 1, q: 0, lastHp: null, busy: false, t: 0, send: 0, poll: 0, auto: 0, loading: false, warned: false};
  const wbKind = b => (WB_KINDS[b] || WB_KINDS[0]).find(k => ENEMIES[k]) || 'slime';
  const wbName = b => (b && WB_NAMES[b.boss]) || (b && b.name) || WB_NAMES[0];
  const wbCol = b => WB_HEX[(b && b.boss) || 0] || '#b48cff';

  WORLDS[WB_ID] = {name: 'Arène du boss de la semaine', uni: 'origine', builder: 'social2_boss', theme: WB_ID, R: 36, req: 1, sub: 'Tout le serveur contre un seul boss géant'};
  THEMES[WB_ID] = {ground: 0x2e3350, sand: 0x23263a, sea: 0x0b1028, sky: 0x141a33};
  WORLD_BUILDERS.social2_boss = rand => {
    const bi = WB.data ? WB.data.boss : 0, c1 = WB_COLS[bi] || 0xb48cff, stone = 0x3a3d55;
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; };
    const fl = add(CYL(R - 1, R - 1, 0.25, 0x2a2d44, 48), 0, 0.02, 0); fl.castShadow = false;
    const ring = add(new THREE.Mesh(new THREE.RingGeometry(10, 11, 48), new THREE.MeshBasicMaterial({color: c1, transparent: true, opacity: 0.5, side: THREE.DoubleSide})), 0, 0.2, -10); ring.rotation.x = -Math.PI / 2;
    animated.push(t => { ring.rotation.z = -t * 0.15; ring.material.opacity = 0.35 + Math.sin(t * 1.7) * 0.15; });
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * Math.PI * 2, d = R - 4, x = Math.cos(a) * d, z = Math.sin(a) * d;
      add(CYL(1, 1.3, 6 + rand() * 3, stone, 7), x, 3.2, z); colliders.push({x, z, r: 1.4});
      const g = glowSprite(c1, 2.6); g.position.set(x, 8, z); worldGroup.add(g); animated.push(t => { g.scale.setScalar(2.2 + Math.sin(t * 4 + i) * 0.4); });
    }
    /* gradins pour les spectateurs */
    for (let i = 0; i < 30; i++) { const a = rand() * 6.28, d = 15 + rand() * (R - 21), x = Math.cos(a) * d, z = Math.sin(a) * d; add(mesh(new THREE.OctahedronGeometry(0.4 + rand() * 0.5), c1), x, 0.6, z); }
    const pl = new THREE.PointLight(c1, 1, 90); pl.position.set(0, 14, -8); worldGroup.add(pl);
    const ez = R - 7;
    add(B(0.7, 4.2, 0.7, 0x1c1922), -2, 2.1, ez); add(B(0.7, 4.2, 0.7, 0x1c1922), 2, 2.1, ez); add(B(4.9, 0.7, 0.8, 0x1c1922), 0, 4.4, ez);
    add(B(3.3, 3.8, 0.1, c1, {basic: true, opacity: 0.45}), 0, 1.95, ez);
    colliders.push({x: -2, z: ez, r: 0.6}, {x: 2, z: ez, r: 0.6});
    addLabel(add(new THREE.Group(), 0, 0, ez), 5.2, 'Sortie', 'portal');
    interactables.push({pos: new THREE.Vector3(0, 0, ez - 1), r: 2.4, label: 'Sortir de l’arène (retour)', action: wbExit});
    interactables.push({pos: new THREE.Vector3(0, 0, 4), r: 2, label: 'Boss de la semaine (E)', action: () => { openPanel('social2_boss'); wbLoad(); }});
  };

  function wbSet(d) {
    const was = WB.data; WB.data = d || null;
    if (d && d.status === 'won' && was && was.status === 'on' && was.week === d.week) { toast(`🏆 ${wbName(d)} est vaincu par tout le serveur ! ${d.claimable ? 'Récupère ta récompense dans /bossmonde' : 'Bravo à tout le monde !'}`, '#ffc933'); sfx('level', 0.3); }
    refresh('social2_boss');
  }
  function wbLoad() {
    if (!hasAccount() || WB.loading) return; WB.loading = true;
    api('GET', '/bossmonde').then(r => { if (r.ok) wbSet(r.data.boss); }).catch(() => {}).finally(() => { WB.loading = false; });
  }
  function wbRemove() {
    const e = WB.e; WB.e = null; WB.lastHp = null; if (!e) return;
    if (!e.dead) enemySilentDeath(e, 1e9); e.g.visible = false; if (e.label) e.label.el.style.display = 'none';
  }
  function wbSpawn(b) {
    const kind = wbKind(b.boss), base = ENEMIES[kind], e = spawnMonster(kind); if (!e) return null;
    e.pos.set(0, 0, -12); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    e.def = Object.assign({}, base, {name: '🐉 ' + wbName(b), size: Math.min(7, (base.size || 1) * 3)}); e.g.scale.setScalar(e.def.size);
    if (b.boss === 2) e.g.traverse(o => { if (o.isMesh && o.material && o.material.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.35); if (o.material.emissive) o.material.emissive.setHex(0x3a1a5a); } });
    e.spawned = true; e.s2boss = true; e.aggro = true;
    /* sa barre de vie (à toi) vaut 30 monstres normaux de ton niveau : la vider = 10 000 points */
    const R0 = sbRefDef(), L = Math.max(0, (S.level || 1) - 1); e.level = (S.level || 1) + 5;
    WB.ref = Math.max(300, Math.round(R0.hp * (1 + L * 0.35) * 30)); e.maxHp = WB.ref; e.hp = WB.ref;
    e.dmg = Math.max(3, Math.min(Math.round(R0.dmg * (1 + L * 0.25) * 1.4), Math.round(maxHp() * 0.07)));
    updateEnemyLabel(e); camShake = Math.max(camShake, 0.7); sfx('heavy', 0.3); puff(e.pos.x, e.pos.z, WB_COLS[b.boss] || 0xb48cff); WB.lastHp = e.hp; return e;
  }
  /* le boss de la semaine ne meurt jamais tout seul : sa barre repart à neuf, et le serveur dit quand il tombe */
  const origKill = killEnemy;
  killEnemy = function (e) {
    if (e && e.s2boss) {
      if (WB.lastHp != null) WB.q += Math.max(0, WB.lastHp) / WB.ref * PTS_BAR;
      e.hp = e.maxHp; WB.lastHp = e.hp; updateEnemyLabel(e);
      sparks(new THREE.Vector3(e.pos.x, 3, e.pos.z), 0xffc933, 30, 3); toast('💥 Tu as vidé une barre de vie du boss ! Elle revient : continue !', '#ffc933'); return;
    }
    return origKill.apply(this, arguments);
  };
  function wbSend() {
    if (WB.busy || WB.q < 1 || !hasAccount()) return;
    const h = Math.min(2000, Math.floor(WB.q)); WB.q -= h; WB.busy = true;
    api('POST', '/bossmonde/hit', {dmg: h}).then(r => {
      if (r.ok) wbSet(r.data.boss);
      else if (r.status === 429 && r.data && r.data.boss && r.data.boss.today >= r.data.boss.day_max) {
        WB.q = 0; wbSet(r.data.boss);
        if (!WB.warned) { WB.warned = true; toast('😴 Tu as fait le maximum de dégâts pour aujourd’hui. Reviens demain !', '#c9bfff'); }
      } else if (r.status === 429) WB.q += h;
      else if (r.data && r.data.boss) { WB.q = 0; wbSet(r.data.boss); }
    }).catch(() => { WB.q += h; }).finally(() => { WB.busy = false; });
  }
  function wbHud(b) {
    if (!b || worldId !== WB_ID) { topHud('social2BossHud', null); return; }
    const hp = Math.max(0, b.hp - WB.q), pct = hp / Math.max(1, b.max_hp) * 100;
    topHud('social2BossHud', `<div style="display:flex;justify-content:space-between;gap:8px"><b>🐉 ${esc(wbName(b))}</b><span>${b.status === 'won' ? '🏆 Vaincu !' : `${b.fighters} combattant${b.fighters > 1 ? 's' : ''}`}</span></div>`
      + bar(pct, wbCol(b))
      + `<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px"><span>${fmt(Math.ceil(hp))} / ${fmt(b.max_hp)} PV</span><span>Toi : ${fmt(Math.floor(b.mine + WB.q))} pts${b.rank ? ` (n°${b.rank})` : ''}</span></div>`, wbCol(b));
  }
  function wbTick(dt) {
    const here = worldId === WB_ID && !voyage, e = WB.e;
    if (e && WB.lastHp != null && e.hp < WB.lastHp) WB.q += (WB.lastHp - e.hp) / WB.ref * PTS_BAR;
    if (e) WB.lastHp = e.hp;
    WB.t -= dt; if (WB.t > 0) return; WB.t = 0.5;
    if (WB.auto > 0 && here) { WB.auto--; WB.q += 1000; }
    WB.send -= 0.5; if (WB.send <= 0 && WB.q >= 1) { WB.send = 3; wbSend(); }
    WB.poll -= 0.5; if (here && WB.poll <= 0) { WB.poll = 6; wbLoad(); }
    const b = WB.data;
    if (!here || !b || b.status !== 'on' || b.today >= b.day_max) {
      if (WB.e) { if (here) sparks(new THREE.Vector3(WB.e.pos.x, 3, WB.e.pos.z), 0xffc933, 30, 3); wbRemove(); }
    } else if (!WB.e || WB.e.dead || !enemies.includes(WB.e)) { wbRemove(); WB.e = wbSpawn(b); }
    wbHud(here ? b : null);
  }
  function wbEnter() {
    if (!needAccount()) return;
    const b = WB.data;
    if (!b) { wbLoad(); toast('Un instant, je regarde où en est le boss…', '#c9bfff'); return; }
    if (b.status !== 'on') { toast('Le boss de la semaine est déjà vaincu. Un nouveau arrive lundi !', '#c9bfff'); return; }
    if (b.today >= b.day_max) { toast('Tu as fait le maximum de dégâts pour aujourd’hui. Reviens demain !', '#c9bfff'); return; }
    closePanel(); if (worldId === WB_ID) return;
    if (W && !W.interior) s2().from = worldId; persist();
    wbRemove(); WB.warned = false; travel(WB_ID, 'center', '🐉 Boss de la semaine : ' + wbName(b), null, 'portal');
  }
  function wbExit() {
    wbRemove(); const back = s2().from, to = back && WORLDS[back] && back !== WB_ID ? back : 'hub_origine';
    travel(to, 'center', 'Retour à ' + WORLDS[to].name, null, 'portal');
  }
  function wbClaim() {
    if (!needAccount() || WB.busy) return;
    api('POST', '/bossmonde/claim').then(r => {
      if (!r.ok) { fail(r); return; }
      const d = r.data; S.gold += d.gold; S.inv.potion = (S.inv.potion || 0) + d.potions;
      let extra = '';
      if (d.egg) { const us = Object.keys(PET_UNI); eggGive(us[Math.floor(Math.random() * us.length)], true); extra = ' · un œuf doré !'; }
      s2().wb++; renderHotbar(); refreshHud(true); persist(); achCheck();
      toast(`🏆 Boss de la semaine (n°${d.rank}) : +${fmt(d.gold)} $ · ${d.potions} potions${extra}`, '#ffc933'); sfx('chest', 0.4);
      wbSet(d.boss);
    }).catch(net);
  }
  PANELS.social2_boss = {
    title: () => '🐉 Boss de la semaine',
    html: () => {
      let h = item('Comment ça marche ?', 'Chaque semaine, un boss géant attaque le serveur. Sa vie est la même pour TOUS les joueurs : chaque coup compte pour tout le monde. Quand il tombe, chaque joueur qui a fait au moins 500 points gagne de l’argent et des potions. Les 3 meilleurs gagnent aussi un œuf doré !');
      if (!hasAccount()) return h + item('Il faut un compte', 'Le boss de la semaine marche avec un compte en ligne.');
      const b = WB.data;
      if (!b) return h + item('Chargement…', 'Un instant.') + row(btn('social2_bload', '🔄 Actualiser', '', 'alt'));
      const left = (b.ends_at - srvNow()) / 1000, hp = Math.max(0, b.hp - WB.q);
      h += `<div class="item"><b>🐉 ${esc(wbName(b))}</b>${bar(hp / Math.max(1, b.max_hp) * 100, wbCol(b))}<small>${b.status === 'won' ? '🏆 Vaincu par tout le serveur !' : `${fmt(Math.ceil(hp))} / ${fmt(b.max_hp)} PV`} · ${b.fighters} combattant${b.fighters > 1 ? 's' : ''} · encore ${Math.max(0, Math.floor(left / 86400))} j ${Math.max(0, Math.floor(left % 86400 / 3600))} h</small></div>`;
      h += item('Tes dégâts', `${fmt(b.mine)} points${b.rank ? ` · tu es n°${b.rank}` : ''}${b.mine >= b.reward.min ? ' ✅' : ` (il en faut ${fmt(b.reward.min)} pour la récompense)`}<br>Aujourd’hui : ${fmt(b.today)} / ${fmt(b.day_max)} points (le maximum par jour)`);
      const g = b.reward.gold;
      h += item('Récompenses', `1er : ${fmt(g[0])} $ · 2e et 3e : ${fmt(g[1])} $ · 4e à 10e : ${fmt(g[2])} $ · les autres : ${fmt(g[3])} $<br>+ ${fmt(b.reward.per_level)} $ par niveau et ${b.reward.potions} potions pour tout le monde.`);
      const top = (b.top || []).map((t, i) => `${['🥇', '🥈', '🥉'][i] || (i + 1) + '.'} ${esc(t.pseudo)} : ${fmt(t.dmg)} pts`).join('<br>');
      h += item('🏅 Top 10', top || 'Personne ne l’a encore attaqué cette semaine.');
      let bt = '';
      if (b.status === 'on') bt += worldId === WB_ID ? btn('social2_bexit', '🚪 Sortir de l’arène', '', 'alt') : btn('social2_bgo', '⚔️ Combattre', '', 'green');
      if (b.claimable) bt += btn('social2_bclaim', '🎁 Récupérer ma récompense', '', 'green');
      else if (b.claimed) bt += btn('social2_bload', '✅ Récompense récupérée', '', 'alt');
      if (worldId === WB_ID && b.status !== 'on') bt += btn('social2_bexit', '🚪 Sortir de l’arène', '', 'alt');
      return h + row(bt + btn('social2_bload', '🔄', '', 'alt'));
    }
  };
  ACTS.social2_bgo = () => wbEnter();
  ACTS.social2_bexit = () => { closePanel(); wbExit(); };
  ACTS.social2_bclaim = () => wbClaim();
  ACTS.social2_bload = () => wbLoad();
  CMDS['/bossmonde'] = () => { openPanel('social2_boss'); wbLoad(); };
  CMDS['/bossmondetest'] = rest => {
    if (!admin() || !needAccount()) return;
    const a = (rest || '').trim().toLowerCase();
    if (a === 'auto') {
      if (worldId !== WB_ID) { log('Admin : va d’abord dans l’arène (/bossmonde → Combattre).', '#c9bfff'); return; }
      WB.auto = 40; log('Admin : +1 000 points toutes les 0,5 s pendant 20 s (le serveur garde ses limites).', '#c9bfff'); return;
    }
    const body = a === 'reset' ? {reset: true} : {pct: Math.max(0, Math.min(100, +a || 100))};
    api('POST', '/bossmonde/admin', body).then(r => { if (r.ok) { wbSet(r.data.boss); log(a === 'reset' ? 'Admin : boss remis à neuf (dégâts effacés).' : `Admin : le boss perd ${body.pct} % de sa vie.`, '#c9bfff'); } else fail(r); }).catch(net);
  };

  /* =========================================================
     2. MEILLEURS AMIS : un ami choisi, réciproque ; +10 % d'XP ensemble, téléportation
     ========================================================= */
  const BF = {data: null, t: 5, together: false, loading: false, force: false};
  const bfBest = () => BF.data && BF.data.best;
  const bfMutual = () => { const b = bfBest(); return !!(b && b.mutual); };
  const bfHere = () => { const b = bfBest(); if (!b || !mpOn()) return null; return (MP.players || []).find(p => p.id === b.user) || null; };
  const bfTogether = () => { if (BF.force && IS_ADMIN && S.cheats) return true; if (!bfMutual()) return false; const p = bfHere(); return !!(p && p.world === mpWorldKey()); };
  function bfLoad() {
    if (!hasAccount() || BF.loading) return; BF.loading = true;
    api('GET', '/meilleurami').then(r => { if (r.ok) { BF.data = r.data; refresh('social2_bf'); } }).catch(() => {}).finally(() => { BF.loading = false; });
  }
  function bfChoose(user) {
    if (!needAccount()) return;
    api('POST', '/meilleurami', {user}).then(r => {
      if (!r.ok) { fail(r); return; }
      BF.data = r.data; const b = r.data.best;
      if (!b) toast('Tu n’as plus de meilleur ami choisi', '#c9bfff');
      else if (b.mutual) { toast(`💞 ${b.pseudo} et toi êtes meilleurs amis !`, '#ff9ad5'); sfx('special', 0.3); }
      else toast(`💌 Tu as choisi ${b.pseudo}. Il faut qu’il te choisisse aussi !`, '#ffc933');
      refresh('social2_bf');
    }).catch(net);
  }
  function bfGo() {
    const b = bfBest(); if (!b || !b.mutual) return;
    if (!b.online) { toast(`${b.pseudo} n’est pas en ligne en ce moment`, '#ff9a8b'); return; }
    const p = bfHere();
    if (p) { closePanel(); mpGoTo(p.id); return; }
    if (!b.session) { toast(`${b.pseudo} ne joue pas en multijoueur en ce moment`, '#ff9a8b'); return; }
    api('POST', `/mp/friends/${b.friendship}/join`).then(r => {
      if (!r.ok) { fail(r); return; }
      closePanel(); mpAfterSwitch(r.data); toast(`Session de ${b.pseudo} rejointe : téléportation…`, '#7ee0a1');
      let tries = 0;
      const go = () => { const q = (MP.players || []).find(x => x.id === b.user); if (q) mpGoTo(q.id); else if (++tries < 16) setTimeout(go, 500); };
      setTimeout(go, 800);
    }).catch(net);
  }
  PANELS.social2_bf = {
    title: () => '💞 Meilleurs amis',
    html: () => {
      let h = item('Comment ça marche ?', 'Choisis UN de tes amis comme meilleur ami. S’il te choisit aussi, vous êtes meilleurs amis : +10 % d’XP quand vous êtes dans le même monde, et tu peux te téléporter vers lui quand il joue.');
      if (!hasAccount()) return h + item('Il faut un compte', 'Les meilleurs amis marchent avec un compte en ligne.');
      if (!BF.data) return h + item('Chargement…', 'Un instant.');
      const b = BF.data.best;
      if (b) {
        const where = b.online ? `🟢 En ligne · ${esc(mpWorldName(b.world))}${b.same_session ? ' · dans ta session' : b.session ? ` · session « ${esc(b.session)} »` : ''}` : '⚪ Hors ligne';
        h += `<div class="item" style="background:${b.mutual ? '#ffe3f3' : '#fff7d6'}"><b>${b.mutual ? '💞' : '💌'} ${esc(b.pseudo)}</b><small>${b.mutual ? 'Vous êtes meilleurs amis !' : 'En attente : il doit te choisir aussi.'} · ${where}${bfTogether() ? '<br>✨ Ensemble dans ce monde : +10 % d’XP !' : ''}</small>`
          + row((b.mutual && b.online ? btn('social2_bfgo', '🚀 Me téléporter vers lui', '', 'green') : '') + btn('social2_bfdel', '💔 Ne plus le choisir', '', 'alt')) + '</div>';
      } else h += item('Pas encore de meilleur ami', 'Choisis-le dans la liste de tes amis ci-dessous.');
      const by = BF.data.chosen_by || [];
      if (by.length) h += `<div class="item"><b>💌 Ils t’ont choisi</b>` + by.map(u => row(`<span style="flex:1;min-width:120px"><b>${esc(u.pseudo)}</b></span>` + (b && b.user === u.user ? '<small>💞 réciproque</small>' : btn('social2_bfpick', '💞 Le choisir aussi', ` data-k="${u.user}"`, 'green')))).join('') + '</div>';
      const fr = typeof MP !== 'undefined' && MP.friends ? MP.friends.friends : null;
      if (!fr) h += item('Tes amis', 'Chargement de ta liste d’amis…');
      else if (!fr.length) h += item('Tes amis', 'Tu n’as pas encore d’amis : ajoute-les avec /amis.');
      else h += `<div class="item"><b>👫 Choisir parmi tes amis</b>` + fr.map(f => row(`<span style="flex:1;min-width:120px">${f.online ? '🟢' : '⚪'} <b>${esc(f.pseudo)}</b></span>` + (b && b.user === f.user ? '<small>✅ choisi</small>' : btn('social2_bfpick', 'Choisir', ` data-k="${f.user}"`, 'alt')))).join('') + '</div>';
      return h + row(btn('social2_bfload', '🔄 Actualiser', '', 'alt'));
    }
  };
  const bfOpen = () => { if (!needAccount()) return; openPanel('social2_bf'); bfLoad(); if (typeof mpLoadFriends === 'function') mpLoadFriends().then(() => refresh('social2_bf')); };
  ACTS.social2_bfpick = b => bfChoose(+b.dataset.k);
  ACTS.social2_bfdel = () => bfChoose(null);
  ACTS.social2_bfgo = () => bfGo();
  ACTS.social2_bfload = () => bfOpen();
  CMDS['/meilleursamis'] = () => bfOpen();
  CMDS['/meilleurami'] = () => bfOpen();
  CMDS['/meilleuramitest'] = () => { if (!admin()) return; BF.force = !BF.force; log(`Admin : bonus « meilleur ami ensemble » (+10 % d’XP) forcé ${BF.force ? 'ACTIVÉ' : 'désactivé'}.`, '#c9bfff'); };
  HOOK.xp.push(() => (bfTogether() ? 1.1 : 1));
  function bfTick(dt) {
    BF.t -= dt; if (BF.t > 0) return; BF.t = 2;
    if (!hasAccount()) return;
    BF.poll = (BF.poll || 0) - 2; if (BF.poll <= 0) { BF.poll = 45; bfLoad(); }
    const tog = bfTogether();
    if (tog && !BF.together) { const b = bfBest(); toast(`💞 ${b ? b.pseudo : 'Ton meilleur ami'} est avec toi : +10 % d’XP !`, '#ff9ad5'); }
    BF.together = tog;
  }

  /* =========================================================
     3. JOURNAL DU SERVEUR : les exploits de tout le monde
     ========================================================= */
  const NW = {list: null, q: [], sent: new Set(), t: 0, gap: 0, poll: 0, busy: false, loading: false};
  function nwLoad() {
    if (NW.loading || typeof online === 'undefined') return; NW.loading = true;
    api('GET', '/nouvelles').then(r => { if (r.ok) { NW.list = r.data.news || []; refresh('social2_news'); } }).catch(() => {}).finally(() => { NW.loading = false; });
  }
  /* pour les autres modules : journalPost('boss', {name: 'Dragon'}) ; types : oeuf, boss, niveau, renaissance, record, poisson, succes, monture */
  window.journalPost = (type, params) => {
    try {
      if (!hasAccount() || !type) return false;
      const p = params || {}, body = {type: String(type)};
      if (p.name != null) body.name = String(p.name).replace(/[^\p{L}\p{N} '’\-.!]/gu, '').trim().slice(0, 40);
      if (p.n != null && isFinite(+p.n)) body.n = Math.round(+p.n);
      const key = body.type + '|' + (body.name || '') + '|' + (body.n == null ? '' : body.n);
      if (NW.sent.has(key) || NW.q.length >= 6) return false;
      NW.sent.add(key); NW.q.push(body); return true;
    } catch (e) { return false; }
  };
  function nwSend() {
    if (NW.busy || !NW.q.length || !hasAccount()) return;
    const body = NW.q.shift(); NW.busy = true;
    api('POST', '/nouvelles', body).then(r => {
      if (r.ok) { NW.list = r.data.news || NW.list; refresh('social2_news'); }
      else if (r.status === 429 && NW.q.length < 6) NW.q.unshift(body);
    }).catch(() => { NW.q.unshift(body); }).finally(() => { NW.busy = false; NW.gap = 17; });
  }
  PANELS.social2_news = {
    title: () => '📰 Journal du serveur',
    html: () => {
      let h = item('Les exploits de tout le monde', 'Œufs rares, boss vaincus, niveaux 50, 100, 150…, renaissances, meilleurs amis : tout ce qui se passe sur le serveur, en direct.');
      if (!NW.list) return h + item('Chargement…', 'Un instant.');
      if (!NW.list.length) h += item('Rien pour l’instant', 'Le journal est encore vide. Sois le premier à faire un exploit !');
      else h += NW.list.map(n => `<div class="item"><small>${esc(n.text)} <span style="opacity:.6">· ${ago(n.at)}</span></small></div>`).join('');
      return h + row(btn('social2_nload', '🔄 Actualiser', '', 'alt'));
    }
  };
  ACTS.social2_nload = () => nwLoad();
  CMDS['/nouvelles'] = () => { openPanel('social2_news'); nwLoad(); };
  CMDS['/nouvelletest'] = () => {
    if (!admin() || !needAccount()) return;
    const ok = window.journalPost('succes', {name: 'Test admin ' + Math.floor(Math.random() * 1000)});
    log(ok ? 'Admin : nouvelle de test envoyée (dans ~2 s). Ouvre /nouvelles.' : 'Admin : la file des nouvelles est pleine, réessaie.', '#c9bfff');
  };
  /* ce que le jeu publie tout seul */
  HOOK.kill.push(e => {
    if (!e || !e.def || e.s2boss || e.graid || e.sboss || e.evInv) return;
    if (e.D || e.def.boss) window.journalPost('boss', {name: e.def.name});
  });
  const NWW = {t: 3, pets: null};
  function nwWatch(dt) {
    if (!S) return;
    NWW.t -= dt; if (NWW.t > 0) return; NWW.t = 2;
    const st = s2();
    const m = Math.floor((S.level || 1) / 50) * 50;
    if (st.lvlPosted == null) st.lvlPosted = m;
    else if (m >= 50 && m > st.lvlPosted) { st.lvlPosted = m; persist(); window.journalPost('niveau', {n: m}); }
    const ren = Math.floor(+S.renaissance || 0);
    if (st.ren == null) st.ren = ren;
    else if (ren > st.ren) { st.ren = ren; persist(); window.journalPost('renaissance', {n: ren}); }
    const pets = S.pets || [];
    if (NWW.pets == null) NWW.pets = pets.length;
    else if (pets.length > NWW.pets) { pets.slice(NWW.pets).forEach(pt => { if (pt && pt.gold) window.journalPost('oeuf', {name: pt.name}); }); NWW.pets = pets.length; }
    else NWW.pets = pets.length;
  }
  function nwTick(dt) {
    nwWatch(dt);
    NW.t -= dt; if (NW.t > 0) return; NW.t = 1;
    NW.gap -= 1; if (NW.gap <= 0) nwSend();
    NW.poll -= 1; if (panelOpen === 'social2_news' && NW.poll <= 0) { NW.poll = 30; nwLoad(); }
  }

  /* =========================================================
     4. GALERIE DE PHOTOS : partager une photo du mode photo, voter
     ========================================================= */
  const GL = {want: false, pending: null, tri: 'top', page: 1, data: null, loading: false, busy: false, caption: ''};
  const MAX_LEN = 105000; /* le serveur accepte 80 Ko au plus */
  function glCapture() {
    depPhoto();
    const src = renderer.domElement; if (!src.width || !src.height) return null;
    let w = Math.min(480, src.width);
    for (let tries = 0; tries < 4; tries++) {
      const hgt = Math.max(1, Math.round(src.height * w / src.width)), c = document.createElement('canvas'); c.width = w; c.height = hgt;
      const x = c.getContext('2d'), f = src.style.filter || 'none';
      x.fillStyle = '#000'; x.fillRect(0, 0, w, hgt);
      if (f !== 'none' && 'filter' in x) x.filter = f;
      x.drawImage(src, 0, 0, w, hgt); x.filter = 'none';
      const fs = Math.max(10, Math.round(hgt / 30)); x.font = `800 ${fs}px system-ui,sans-serif`; x.textAlign = 'right'; x.fillStyle = '#ffffffcc'; x.shadowColor = '#000a'; x.shadowBlur = 3;
      x.fillText('Arcane Island', w - fs * 0.6, hgt - fs * 0.6);
      for (let q = 0.6; q >= 0.25; q -= 0.1) { const url = c.toDataURL('image/jpeg', q); if (url.startsWith('data:image/jpeg;base64,') && url.length <= MAX_LEN) return url; }
      w = Math.round(w * 0.75);
    }
    return null;
  }
  /* la photo se prend juste après le rendu (sinon l'image est vide) : on ne touche pas à la photo du jeu */
  {
    const prev = renderer.render;
    renderer.render = function (sc, cam) {
      const out = prev.apply(this, arguments);
      if (GL.want && cam === camera) {
        GL.want = false;
        try { GL.pending = glCapture(); } catch (e) { GL.pending = null; }
        setTimeout(glAfterShot, 30);
      }
      return out;
    };
  }
  function glAfterShot() {
    if (!GL.pending) { toast('La photo n’a pas pu être préparée', '#ff9a8b'); return; }
    const q = document.querySelector('#mj_photoBar [data-a="quit"]');
    if (document.body.classList.contains('mj-photo') && q) q.click();
    sfx('click', 0.4); setTimeout(() => openPanel('social2_share'), 60);
  }
  /* un bouton « Partager » dans la barre du mode photo */
  function glBarButton() {
    const bar0 = document.getElementById('mj_photoBar');
    if (!bar0 || !document.body.classList.contains('mj-photo') || bar0.querySelector('[data-a="social2share"]')) return;
    const b = document.createElement('button'); b.dataset.a = 'social2share'; b.textContent = '🖼️ Partager dans la galerie'; b.style.background = '#7a4fb8'; b.style.borderColor = '#c9bfff';
    bar0.appendChild(b);
  }
  document.addEventListener('click', ev => {
    const t = ev.target; if (!t || !t.closest || !t.closest('#mj_photoBar [data-a="social2share"]')) return;
    if (!hasAccount()) { toast('Il faut un compte en ligne pour partager une photo', '#ff9a8b'); return; }
    GL.want = true;
  }, true);
  function glLoad() {
    if (!hasAccount() || GL.loading) return; GL.loading = true;
    api('GET', `/galerie?tri=${GL.tri}&page=${GL.page}`).then(r => { if (r.ok) { GL.data = r.data; refresh('social2_galerie'); } }).catch(() => {}).finally(() => { GL.loading = false; });
  }
  function glShare() {
    if (!needAccount() || GL.busy || !GL.pending) return;
    const el = document.getElementById('social2Cap'), cap = (el ? el.value : '').trim().slice(0, 60);
    GL.busy = true;
    api('POST', '/galerie?tri=mine', {data: GL.pending, caption: cap}).then(r => {
      if (!r.ok) { fail(r); return; }
      GL.pending = null; s2().shared++; persist(); achCheck();
      toast('🖼️ Ta photo est dans la galerie ! Les autres joueurs peuvent voter.', '#7ee0a1'); sfx('coin', 0.3);
      GL.tri = 'mine'; GL.page = 1; GL.data = r.data; openPanel('social2_galerie');
    }).catch(net).finally(() => { GL.busy = false; refresh('social2_share'); });
  }
  const glQuery = () => `?tri=${GL.tri}&page=${GL.page}`;
  function glVote(id) {
    if (!needAccount()) return;
    api('POST', `/galerie/${id}/vote${glQuery()}`).then(r => { if (!r.ok) { fail(r); return; } GL.data = r.data; s2().votes++; persist(); sfx('coin', 0.2); refresh('social2_galerie'); }).catch(net);
  }
  function glDelete(id) {
    if (!needAccount()) return;
    api('POST', `/galerie/${id}/delete${glQuery()}`).then(r => { if (!r.ok) { fail(r); return; } GL.data = r.data; toast('Photo effacée', '#c9bfff'); refresh('social2_galerie'); }).catch(net);
  }
  PANELS.social2_share = {
    title: () => '🖼️ Partager ma photo',
    html: () => {
      if (!GL.pending) return item('Pas de photo', 'Ouvre le mode photo (touche Y), puis appuie sur « 🖼️ Partager dans la galerie ».');
      return `<div class="item"><img src="${esc(GL.pending)}" alt="" style="width:100%;max-width:480px;border-radius:10px;display:block;margin:0 auto 6px"><small>Tu peux partager 3 photos : si tu en as déjà 3, la plus vieille est remplacée.</small>`
        + row(`<input id="social2Cap" maxlength="60" placeholder="Un petit titre (pas obligatoire)" style="flex:1;min-width:140px;height:40px;border:3px solid var(--ink);border-radius:10px;font:inherit;padding:0 8px">`)
        + row(btn('social2_gdeco', '🎨 Décorer', '', 'alt') + btn('social2_gshare', GL.busy ? '⏳ Envoi…' : '🖼️ Partager', '', 'green') + btn('social2_gcancel', '🗑️ Oublier cette photo', '', 'alt')) + '</div>';
    }
  };
  PANELS.social2_galerie = {
    title: () => '🖼️ Galerie de photos',
    html: () => {
      let h = item('Comment ça marche ?', 'Dans le mode photo (touche Y), appuie sur « 🖼️ Partager dans la galerie ». Tu peux avoir 3 photos dans la galerie. Vote pour les photos des autres (une fois par photo) : les plus aimées de la semaine sont en haut !');
      if (!hasAccount()) return h + item('Il faut un compte', 'La galerie marche avec un compte en ligne.');
      h += row(btn('social2_gtri', '⭐ Les plus aimées', ' data-k="top"', GL.tri === 'top' ? '' : 'alt') + btn('social2_gtri', '🆕 Les nouvelles', ' data-k="new"', GL.tri === 'new' ? '' : 'alt') + btn('social2_gtri', '📷 Mes photos', ' data-k="mine"', GL.tri === 'mine' ? '' : 'alt'));
      const d = GL.data;
      if (!d) return h + item('Chargement…', 'Un instant.');
      if (!d.photos.length) h += item('Aucune photo ici', GL.tri === 'mine' ? 'Tu n’as pas encore partagé de photo. Ouvre le mode photo avec la touche Y !' : 'Personne n’a encore partagé de photo.');
      else h += '<div class="bgrid">' + d.photos.map(p => `<div class="item"><img src="${esc(p.data)}" alt="" loading="lazy" style="width:100%;border-radius:8px;display:block">`
        + `<b>${p.caption ? esc(p.caption) : '📷'}</b><small>par ${esc(p.pseudo)} · ${ago(p.at)} · ❤️ ${p.votes}${p.week_votes !== p.votes ? ` (${p.week_votes} cette semaine)` : ''}</small>`
        + row((p.mine ? '<small>✨ Ta photo</small>' : p.voted ? '<small>❤️ Tu as voté</small>' : btn('social2_gvote', '❤️ J’aime', ` data-k="${p.id}"`, 'green'))
          + (p.can_delete ? btn('social2_gdel', '🗑️', ` data-k="${p.id}" title="Effacer"`, 'red') : '')) + '</div>').join('') + '</div>';
      let nav = '';
      if (d.page > 1) nav += btn('social2_gpage', '⬅️ Avant', ` data-k="${d.page - 1}"`, 'alt');
      nav += `<small>Page ${d.page} / ${d.pages}</small>`;
      if (d.page < d.pages) nav += btn('social2_gpage', 'Après ➡️', ` data-k="${d.page + 1}"`, 'alt');
      return h + row(nav + btn('social2_gload', '🔄', '', 'alt'));
    }
  };
  ACTS.social2_gshare = () => glShare();
  ACTS.social2_gdeco = () => { if (GL.pending && !GL.busy) window.decore244(GL.pending, u => { GL.pending = u; openPanel('social2_share'); }); }; /* liste 9 : cadres et autocollants */
  ACTS.social2_gcancel = () => { GL.pending = null; closePanel(); };
  ACTS.social2_gtri = b => { GL.tri = b.dataset.k; GL.page = 1; GL.data = null; renderPanel(); glLoad(); };
  ACTS.social2_gpage = b => { GL.page = Math.max(1, +b.dataset.k || 1); glLoad(); };
  ACTS.social2_gload = () => glLoad();
  ACTS.social2_gvote = b => glVote(+b.dataset.k);
  ACTS.social2_gdel = b => { if (confirm('Effacer cette photo de la galerie ?')) glDelete(+b.dataset.k); };
  CMDS['/galerie'] = () => { if (!needAccount()) return; openPanel('social2_galerie'); glLoad(); };
  CMDS['/galerietest'] = () => { if (!admin() || !needAccount()) return; log('Admin : photo de l’écran (sans le mode photo) prête à partager.', '#c9bfff'); GL.want = true; };

  /* =========================================================
     BRANCHEMENTS
     ========================================================= */
  HOOK.tick.push(dt => { wbTick(dt); bfTick(dt); nwTick(dt); glBarButton(); });
  HOOK.world.push(id => { if (id !== WB_ID) { WB.e = null; WB.lastHp = null; } });
  HOOK.start.push(() => { WB.data = null; WB.e = null; WB.q = 0; BF.data = null; BF.poll = 0; BF.together = false; NW.q = []; NWW.pets = null; NWW.t = 3; GL.data = null; topHud('social2BossHud', null); setTimeout(wbLoad, 5000); });

  ACH.push({id: 'social2_boss', name: 'Chasseur de géants', what: 'boss de la semaine vaincus', t: [1, 5, 20], title: '🐉 Tueur de géants', get: () => (S && S.social2 && S.social2.wb) || 0});
  ACT_INFO['/bossmonde'] = ['combat', '🐉 Boss de la semaine', 'Un boss géant par semaine, avec une seule barre de vie pour tout le serveur. Quand il tombe, chaque joueur qui a aidé gagne de l’argent et des potions (encore plus pour le top 10).'];
  ACT_INFO['/meilleursamis'] = ['joueurs', '💞 Meilleurs amis', 'Choisis un ami comme meilleur ami. S’il te choisit aussi : +10 % d’XP quand vous êtes dans le même monde, et tu peux te téléporter vers lui.'];
  ACT_INFO['/nouvelles'] = ['joueurs', '📰 Journal du serveur', 'Les exploits de tous les joueurs en direct : œufs rares, boss vaincus, gros niveaux, meilleurs amis…'];
  ACT_INFO['/galerie'] = ['joueurs', '🖼️ Galerie de photos', 'Partage tes plus belles photos du mode photo (touche Y) et vote pour celles des autres.'];
  HELP_EXTRA.push(
    '<div class="item"><b>🐉 Boss de la semaine</b><small>Tape /bossmonde. Un boss géant par semaine, sa vie est commune à TOUS les joueurs. Va dans son arène et tape-le : tes dégâts comptent pour tout le serveur (40 000 points par jour au plus). Quand il tombe, tu gagnes de l’argent et des potions si tu as fait au moins 500 points. Les 3 meilleurs gagnent un œuf doré.</small></div>',
    '<div class="item"><b>💞 Meilleurs amis</b><small>Tape /meilleursamis et choisis un de tes amis. S’il te choisit aussi, vous êtes meilleurs amis : +10 % d’XP quand vous êtes dans le même monde, et un bouton pour te téléporter vers lui.</small></div>',
    '<div class="item"><b>📰 Journal du serveur</b><small>Tape /nouvelles pour voir les exploits de tout le monde : œufs dorés, boss vaincus, niveaux 50, 100, 150…</small></div>',
    '<div class="item"><b>🖼️ Galerie de photos</b><small>Dans le mode photo (touche Y), appuie sur « 🖼️ Partager dans la galerie ». Tape /galerie pour voir les photos des autres et voter pour tes préférées.</small></div>'
  );
  AIDE_EXTRA.push(
    '🐉 Boss de la semaine (/bossmonde) : un boss géant à la vie commune à tout le serveur, récompense pour tous quand il tombe',
    '💞 Meilleurs amis (/meilleursamis) : choisissez-vous l’un l’autre pour +10 % d’XP ensemble et la téléportation',
    '📰 Journal du serveur (/nouvelles) : les exploits de tous les joueurs en direct',
    '🖼️ Galerie de photos (/galerie) : partage tes photos du mode photo et vote pour les autres'
  );
  ACTIVITIES.push(['🐉 Boss de la semaine', '/bossmonde'], ['💞 Meilleurs amis', '/meilleursamis'], ['📰 Journal du serveur', '/nouvelles'], ['🖼️ Galerie de photos', '/galerie']);
  CMD_EXTRA.push(['Boss de la semaine', '/bossmonde', false], ['Meilleurs amis', '/meilleursamis', false], ['Journal du serveur', '/nouvelles', false], ['Galerie de photos', '/galerie', false],
    ['Boss de la semaine : vie en moins (/bossmondetest 10), vaincu (/bossmondetest), remis à neuf (reset), dégâts auto dans l’arène (auto)', '/bossmondetest', true],
    ['Bonus meilleur ami forcé (+10 % d’XP)', '/meilleuramitest', true], ['Envoyer une nouvelle de test au journal', '/nouvelletest', true], ['Photo de l’écran à partager dans la galerie', '/galerietest', true]);
  TUTO_EXTRA.push({t: '🐉 Boss de la semaine et galerie', d: 'Chaque semaine, tout le serveur combat le même boss géant (/bossmonde). Choisis ton meilleur ami (/meilleursamis), lis les exploits des autres (/nouvelles) et partage tes photos (/galerie).'});
})();
