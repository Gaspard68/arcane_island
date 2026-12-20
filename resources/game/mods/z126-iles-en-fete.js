/* =========================================================
   2.216 : ÉVÉNEMENTS SUR UNE ÎLE — invasion, boss géant, monstres dorés
   (choisis par les admins dans /evenementsprogrammes, ou tout de suite chez soi avec « Apparaître »)
   ========================================================= */
(function () {
  if (typeof HOOK === 'undefined' || typeof WORLDS === 'undefined') return;
  const X = {wid: null, inv: {}, boss: {}, local: [], at: 0};
  const doneKey = 'z126_boss_done';
  const done = () => { try { return JSON.parse(localStorage.getItem(doneKey) || '{}') || {}; } catch (e) { return {}; } };
  const setDone = k => { try { const d = done(); d[k] = Date.now(); Object.keys(d).forEach(x => { if (Date.now() - d[x] > 40 * 86400000) delete d[x]; }); localStorage.setItem(doneKey, JSON.stringify(d)); } catch (e) { void e; } };
  /* l'île est-elle concernée ? (« * » : toutes les îles où l'on combat) */
  const fits = w => w === worldId || (w === '*' && W && !W.interior && !W.arena && !W.tower && !W.race && !W.market && !W.baseIsle && !W.sanct && !W.depart && !W.boss);
  /* les choses en cours sur cette île : [{key, x, end, name}] */
  function current() {
    const out = [], now = srvNow();
    try {
      const ev = window.m124ev; if (ev) for (const e of ev.active()) (e.extras || []).forEach((x, i) => { if (fits(x.w)) out.push({key: `${e.id}:${e.start}:${i}`, x, end: e.end, name: e.name}); });
    } catch (e) { void e; }
    X.local = X.local.filter(l => l.end > now);
    X.local.forEach(l => { if (fits(l.x.w)) out.push(l); });
    return out;
  }
  const refMob = () => (typeof sbRefDef === 'function' ? sbRefDef() : {hp: 60, dmg: 6});
  function kindsOf(x, boss) {
    if (x.m && ENEMIES[x.m]) return [x.m];
    const ks = [...new Set([...(W.enemies || []), ...Object.keys(W.extra || {})])].filter(k => ENEMIES[k] && !ENEMIES[k].boss && !ENEMIES[k].miniboss);
    if (ks.length) return ks;
    const all = Object.keys(ENEMIES).filter(k => !/^mb_/.test(k) && !ENEMIES[k].boss && !ENEMIES[k].miniboss);
    return boss ? all : all.slice(0, 40);
  }
  function edgeSpot(r) { const a = r() * Math.PI * 2, d = Math.max(10, R - 7); return {x: Math.cos(a) * d, z: Math.sin(a) * d}; }
  function spawnInvader(it) {
    const ks = kindsOf(it.x), kind = ks[Math.floor(Math.random() * ks.length)], e = spawnMonster(kind); if (!e) return null;
    const p = edgeSpot(Math.random); e.pos.set(p.x, 0, p.z); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    e.def = Object.assign({}, e.def, {name: '👹 ' + ENEMIES[kind].name + __t(' envahisseur')});
    const R0 = refMob(), L = Math.max(0, (S.level || 1) - 1); e.level = S.level || 1;
    e.maxHp = Math.max(20, Math.round(R0.hp * (1 + L * 0.35))); e.hp = e.maxHp;
    e.dmg = Math.max(2, Math.min(Math.round(R0.dmg * (1 + L * 0.25)), Math.round(maxHp() * 0.05)));
    e.spawned = true; e.ev126 = it.key; e.aggro = true; updateEnemyLabel(e); puff(e.pos.x, e.pos.z, 0xff4a4a);
    return e;
  }
  function spawnBoss(it) {
    const ks = kindsOf(it.x, true), seed = typeof strHash === 'function' ? strHash(it.key) : 7, kind = ks[seed % ks.length], base = ENEMIES[kind], e = spawnMonster(kind); if (!e) return null;
    const r = typeof rng === 'function' ? rng(seed % 2147483000 + 5) : Math.random, p = freeSpot(r, 12, Math.max(14, R - 8), [{x: 0, z: R - 4, r: 10}]);
    e.pos.set(p.x, 0, p.z); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    e.def = Object.assign({}, base, {name: '💀 ' + base.name + __t(' géant'), size: Math.min(6, (base.size || 1) * 2.3)}); e.g.scale.setScalar(e.def.size);
    const R0 = refMob(), L = Math.max(0, (S.level || 1) - 1); e.level = (S.level || 1) + 2;
    e.maxHp = Math.max(300, Math.round(R0.hp * (1 + L * 0.35) * 20)); e.hp = e.maxHp; e.dmg = Math.max(3, Math.round(R0.dmg * (1 + L * 0.25) * 1.3));
    e.spawned = true; e.evBoss = true; e.ev126 = it.key; e.aggro = true; updateEnemyLabel(e);
    camShake = Math.max(camShake, 0.6); sfx('heavy', 0.3); puff(e.pos.x, e.pos.z, 0x8a7aff);
    toast(__tt`💀 Un boss géant est apparu : ${base.name} géant !`, '#c9bfff');
    return e;
  }
  function drop(e) { if (!e || e.dead) return; enemySilentDeath(e, 1e9); if (e.g) e.g.visible = false; if (e.label) e.label.el.style.display = 'none'; }
  function clearAll() { Object.values(X.inv).forEach(L => L.mobs.forEach(drop)); Object.values(X.boss).forEach(drop); X.inv = {}; X.boss = {}; }
  function hud(list) {
    const el0 = document.getElementById('ev126Hud');
    const show = list.filter(it => it.x.k !== 'dores');
    if (!show.length) { if (el0) el0.remove(); return; }
    let el = el0;
    if (!el) { el = document.createElement('div'); el.id = 'ev126Hud'; el.style.cssText = 'position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:19;pointer-events:none;width:min(440px,calc(100vw - 32px));background:#1d2340e6;color:#fff;border:3px solid #ff6b6b;border-radius:14px;padding:6px 12px;font:700 13px system-ui,sans-serif'; document.body.appendChild(el); }
    const now = srvNow();
    el.innerHTML = show.map(it => {
      const left = typeof fmtLeft === 'function' ? fmtLeft(it.end - now) : Math.ceil((it.end - now) / 60000) + ' min';
      if (it.x.k === 'inv') { const L = X.inv[it.key]; return `<div>👹 ${esc(__t('Invasion'))} · ${esc(it.name || '')} · ⏱️ ${left}<br><small>${__tt`${L ? L.kills : 0} envahisseurs repoussés`}</small></div>`; }
      const b = X.boss[it.key]; return `<div>💀 ${esc(__t('Boss géant'))} · ⏱️ ${left}${b && !b.dead ? `<br><small>${esc(b.def.name)} : ${Math.ceil(b.hp / b.maxHp * 100)} %</small>` : ''}</div>`;
    }).join('');
  }
  HOOK.tick.push(dt => {
    if (!running || !S || !W || voyage) return;
    if (X.wid !== worldId) { X.inv = {}; X.boss = {}; X.wid = worldId; } /* nouvelle île : ses monstres ont été effacés avec elle */
    const nowP = performance.now(); if (nowP - X.at < 1000) return; X.at = nowP; /* une fois par seconde (heure réelle) */
    if (typeof SPEC_ON !== 'undefined' && SPEC_ON) return;
    const list = current(), keys = new Set(list.map(it => it.key)), d = done();
    /* ce qui est fini : on enlève ses monstres */
    Object.keys(X.inv).forEach(k => { if (!keys.has(k)) { X.inv[k].mobs.forEach(drop); delete X.inv[k]; } });
    Object.keys(X.boss).forEach(k => { if (!keys.has(k)) { drop(X.boss[k]); delete X.boss[k]; } });
    for (const it of list) {
      if (it.x.k === 'dores') { S.goldBoost = Math.max(S.goldBoost || 0, srvNow() + 15000); continue; }
      if (it.x.k === 'inv') {
        const L = X.inv[it.key] = X.inv[it.key] || {mobs: [], kills: 0, next: 0};
        L.mobs = L.mobs.filter(e => { if (e.dead) { L.kills++; return false; } return enemies.includes(e); });
        if (!L.warned) { L.warned = 1; toast(__t('👹 Des monstres envahissent cette île ! Repousse-les.'), '#ff6b6b'); sfx('heavy', 0.4); }
        if (L.mobs.length < Math.min(30, it.x.n || 8) && nowP >= L.next) { L.next = nowP + 1800; const e = spawnInvader(it); if (e) L.mobs.push(e); }
      } else if (it.x.k === 'boss' && !d[it.key]) {
        const b = X.boss[it.key];
        if (!b || (!b.dead && !enemies.includes(b))) X.boss[it.key] = spawnBoss(it);
      }
    }
    hud(list);
  });
  /* boss vaincu : la récompense, une fois par événement */
  HOOK.kill.push(e => {
    if (!e || !e.evBoss || !e.ev126) return;
    setDone(e.ev126);
    const gold = 10000; S.gold += gold; try { gainXp(Math.round(xpNeed() * 0.5)); } catch (x) { void x; }
    S.inv.potion = (S.inv.potion || 0) + 3; try { renderHotbar(); } catch (x) { void x; }
    toast(__tt`💀 Boss géant vaincu ! +${fmt(gold)} $ · 3 potions`, '#ffc933'); sfx('chest', 0.4); persist();
  });
  /* admins : tout de suite, ici, seulement chez soi (10 minutes) */
  function localStart(k) {
    if (!IS_ADMIN) { toast(__t('Commande réservée aux admins du jeu.'), '#ff9a8b'); return; }
    if (!W || W.interior) { toast(__t('Va sur une île pour ça.'), '#ff9a8b'); return; }
    const it = {key: 'ici:' + k + ':' + Date.now(), x: {k, w: worldId, m: '', n: 8}, end: srvNow() + 600000, name: __t('Ici')};
    X.local.push(it); X.at = 0;
    if (k === 'inv') toast(__t('👹 Invasion lancée sur cette île pendant 10 minutes (seulement chez toi)'), '#ffd84a');
    if (panelOpen === 'spawn') closePanel();
  }
  CMDS['/invasionici'] = () => localStart('inv');
  CMDS['/bossgeantici'] = () => localStart('boss');
  window.m126 = {X, current, clearAll, localStart};

  if (typeof CMD_EXTRA !== 'undefined') CMD_EXTRA.push([__t('Invasion sur cette île (admins, chez toi)'), '/invasionici', true], [__t('Boss géant sur cette île (admins, chez toi)'), '/bossgeantici', true]);
  if (typeof HELP_EXTRA !== 'undefined') HELP_EXTRA.push(`<div class="item"><b>🏝️ ${__t('Événements sur une île')}</b><small>${__t('Pendant un événement des admins (/evenements), une île peut être envahie par des monstres, recevoir un boss géant ou avoir plus de monstres dorés. Va sur cette île : un bandeau en haut montre le temps qui reste. Le boss géant vaincu donne 10 000 $ et 3 potions.')}</small></div>`);
})();
