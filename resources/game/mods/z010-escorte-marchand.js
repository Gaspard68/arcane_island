/* Brouillon 010 : escorte de marchand. Protège un marchand qui marche jusqu’au port, contre des vagues de monstres (/escorte) */
(() => {
  'use strict';
  const adm = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const btn = (act, txt, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}">${txt}</button>`;
  const bar = (pct, col) => `<div style="height:10px;border-radius:6px;background:#3a2030;overflow:hidden;margin:4px 0"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, pct))}%;background:${col}"></i></div>`;
  SAVE_MAPS.push('b010');
  const ST = () => { S.b010 = Object.assign({wins: 0, fails: 0, next: 0}, S.b010 || {}); return S.b010; };

  const HP = 30, WALK = 2.2, WAVE_T = 12, COOLDOWN = 20 * 60000, MAX_ALIVE = 10;
  const lvl = () => Math.max(1, S.level || 1);
  const pm = () => 1 + (lvl() - 1) * 0.25;
  const reward = w => Math.round((900 + w * 150) * pm());
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const okWorld = () => !!(W && W.enemies && W.enemies.length && W.lvl && !W.depart && !W.hub && !W.interior && !W.race && !W.arena && !W.tower && !W.boss && worldId !== 'base' && THEMES[W.theme] && !THEMES[W.theme].water);

  /* E.h : le marchand (humanoïde du jeu) · E.to : le port (le ponton, côté +z) */
  const E = {on: false, h: null, lbl: null, hp: HP, from: null, to: null, u: 0, len: 1, wave: 0, waveT: 0, mobs: [], el: null, hudT: 0, stopT: 0};

  function kinds() {
    const ks = (W.enemies || []).filter(k => ENEMIES[k] && !ENEMIES[k].boss && !ENEMIES[k].miniboss);
    return ks.length ? ks : ['slime'];
  }
  /* monstres à la force de ton niveau (comme la Défense de la Base) */
  function spawnOne() {
    const ks = kinds(), kind = ks[Math.floor(Math.random() * ks.length)], e = spawnMonster(kind); if (!e) return;
    const mp = E.h.g.position, a = Math.random() * Math.PI * 2, x0 = mp.x + Math.cos(a) * 14, z0 = mp.z + Math.sin(a) * 14;
    const lim = (typeof edgeAt === 'function' ? edgeAt(x0, z0) : R) - 2, dd = Math.hypot(x0, z0), k = dd > lim ? lim / dd : 1;
    e.pos.set(x0 * k, 0, z0 * k); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    const R0 = sbRefDef(), L = lvl() - 1, wm = 1 + (E.wave - 1) * 0.1;
    e.level = lvl(); e.maxHp = Math.max(20, Math.round(R0.hp * (1 + L * 0.35) * wm)); e.hp = e.maxHp;
    e.dmg = Math.max(2, Math.min(Math.round(R0.dmg * (1 + L * 0.25)), Math.round(maxHp() * 0.05)));
    e.def = Object.assign({}, e.def, {name: '👹 ' + ENEMIES[kind].name + ' pillard'});
    e.spawned = true; e.b010 = true; e.aggro = false; e.wanderT = 3;
    updateEnemyLabel(e); puff(e.pos.x, e.pos.z, 0xff4a4a); E.mobs.push(e);
  }
  function wave() {
    E.wave++; E.waveT = WAVE_T;
    const alive = E.mobs.filter(e => !e.dead).length, n = Math.min(MAX_ALIVE - alive, 2 + E.wave);
    for (let i = 0; i < n; i++) spawnOne();
    if (n > 0) { toast('👹 Vague ' + E.wave + ' : des pillards attaquent le marchand !', '#ff9a8b'); sfx('special', 0.3); }
  }

  function hud(force) {
    if (!E.on) { if (E.el) { E.el.remove(); E.el = null; } return; }
    if (!E.el) {
      E.el = document.createElement('div');
      E.el.style.cssText = 'position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;width:min(360px,calc(100vw - 32px));background:#2a2214e6;color:#fff;border:3px solid #ffc933;border-radius:14px;padding:6px 12px;font:700 13px system-ui,sans-serif;pointer-events:none';
      document.body.appendChild(E.el);
    }
    if (!force && (E.hudT -= 1) > 0) return; E.hudT = 15;
    const pct = E.hp / HP * 100, alive = E.mobs.filter(e => !e.dead).length;
    E.el.innerHTML = `<b>🧳 Escorte du marchand · vague ${E.wave}</b> · 👹 ${alive}` + bar(pct, pct > 50 ? '#7ee0a1' : pct > 25 ? '#ffc933' : '#ff6b6b')
      + `<div style="font-size:12px">❤️ ${E.hp} / ${HP} · ⚓ port : ${Math.round((1 - E.u) * 100)} % du chemin restant</div>`;
  }

  function build() {
    const h = makeHumanoid({skin: 0xf0c8a0, shirt: 0xc8862a, pants: 0x5a3a22, hair: 0x8a5a2e, hat: 0x7b3fbf});
    const pack = B(0.7, 0.8, 0.45, 0x8a5a2e); pack.position.set(0, 1.3, -0.45); h.g.add(pack);
    h.g.position.set(E.from.x, hAt(E.from.x, E.from.z), E.from.z); worldGroup.add(h.g);
    E.h = h; E.lbl = addLabel(h.g, 3.4, '🧳 Marchand', 'npc');
  }
  function cleanup() {
    E.mobs.forEach(e => { if (!e.dead) { enemySilentDeath(e, 1e9); if (e.g) e.g.visible = false; if (e.label) e.label.el.style.display = 'none'; } });
    E.mobs = [];
    if (E.lbl) { E.lbl.el.remove(); const i = labels.indexOf(E.lbl); if (i >= 0) labels.splice(i, 1); E.lbl = null; }
    if (E.h) { worldGroup.remove(E.h.g); E.h = null; }
  }

  function start() {
    const s = ST();
    if (E.on) { toast('L’escorte est déjà en cours !', '#ffc933'); return; }
    if (!okWorld()) { toast('Va dans un monde de combat pour escorter un marchand.', '#ff9a8b'); return; }
    if (srvNow() < s.next) { toast('Le prochain marchand part dans ' + mmss((s.next - srvNow()) / 1000) + '.', '#ffc933'); return; }
    /* départ de l’autre côté de l’île, arrivée au ponton (le port) */
    const far = Math.min(R * 0.7, ((typeof edgeAt === 'function' ? edgeAt(0, -R) : R) - 4));
    E.from = {x: 0, z: -far}; E.to = {x: 0, z: R - 4};
    E.len = Math.hypot(E.to.x - E.from.x, E.to.z - E.from.z); E.u = 0; E.hp = HP; E.wave = 0; E.waveT = 4; E.mobs = []; E.on = true; E.stopT = 0;
    build(); closePanel(); hud(true);
    s.next = srvNow() + COOLDOWN; persist();
    toast('🧳 Le marchand part vers le port ! Protège-le des pillards.', '#ffc933');
    log('🧳 Le marchand est de l’autre côté de l’île. Rejoins-le vite !', '#ffc933');
  }
  function end(win, why) {
    if (!E.on) return;
    E.on = false;
    const s = ST(), w = E.wave;
    if (win) {
      const g = reward(w); s.wins++; S.gold += g; gainXp(lvl() * 60); S.inv.potion = (S.inv.potion || 0) + 2;
      toast(`⚓ Le marchand est arrivé au port ! Merci ! +${fmt(g)} $ · 2 potions`, '#7ee0a1'); sfx('level');
      if (E.h) sparks(E.h.g.position.clone(), 0xffc933, 20, 1.5);
    } else { s.fails++; toast('😢 ' + (why || 'Le marchand a dû s’enfuir…') + ' Réessaie plus tard (/escorte).', '#ff9a8b'); sfx('error'); }
    persist(); refreshHud(true); renderHotbar(); achCheck();
    cleanup(); hud();
  }

  /* ---------- les pillards visent le marchand (sauf si tu es tout près d’eux) ---------- */
  HOOK.enemyTick.push((e, dt) => {
    if (!e.b010 || !E.on || !E.h) return;
    const dP = Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
    if (dP > 9 || S.hp <= 0) e.aggro = false;
    if (e.aggro) return;
    const mp = E.h.g.position, dM = Math.hypot(mp.x - e.pos.x, mp.z - e.pos.z);
    if (dM < 1.4 + 0.5 * (e.def.size || 1)) {
      e.root = Math.max(e.root || 0, 0.12); e.g.rotation.y = Math.atan2(mp.x - e.pos.x, mp.z - e.pos.z);
      e.b010a = (e.b010a || 0) - dt;
      if (e.b010a <= 0) {
        e.b010a = 1.2; e.lunge = 0.2; E.hp--; E.stopT = 1.5; sfx('hit', 0.05);
        sparks(mp.clone(), 0xff6b6b, 6, 1.4); dmgNum(mp, '-1', '#ff6b6b', 3);
        hud(true);
        if (E.hp <= 0) end(false, 'Les pillards ont eu le marchand !');
      }
      return;
    }
    e.wander.set(mp.x, 0, mp.z); e.wanderT = 3;
  });

  HOOK.tick.push(dt => {
    if (!E.on || !E.h) return;
    const d = Math.min(dt, 0.05), g = E.h.g;
    E.waveT -= d; if (E.waveT <= 0) wave();
    /* il s’arrête quand un pillard le frappe ou est tout près, et il attend un peu si tu es trop loin */
    E.stopT -= d;
    const near = E.mobs.some(e => !e.dead && Math.hypot(e.pos.x - g.position.x, e.pos.z - g.position.z) < 4);
    const far = Math.hypot(player.pos.x - g.position.x, player.pos.z - g.position.z) > 25;
    const walking = E.stopT <= 0 && !near && !far;
    if (walking) {
      E.u = Math.min(1, E.u + WALK * d / E.len);
      const x = E.from.x + (E.to.x - E.from.x) * E.u, z = E.from.z + (E.to.z - E.from.z) * E.u;
      g.position.set(x, hAt(x, z), z); g.rotation.y = Math.atan2(E.to.x - E.from.x, E.to.z - E.from.z);
    }
    walkAnim(E.h, time, walking ? 1 : 0);
    if (E.lbl) E.lbl.el.innerHTML = '🧳 Marchand<br><small>❤️ ' + E.hp + ' / ' + HP + (far ? ' · attends-moi !' : near ? ' · au secours !' : '') + '</small>';
    hud(false);
    if (E.u >= 1) end(true);
  });
  HOOK.world.push(() => { if (E.on) { E.h = null; E.lbl = null; E.mobs = []; end(false, 'Tu as laissé le marchand tout seul.'); } });
  HOOK.start.push(() => { E.on = false; E.h = null; E.lbl = null; E.mobs = []; hud(); });

  /* ---------- fenêtre ---------- */
  PANELS.b010_escorte = {
    title: () => '🧳 Escorte de marchand',
    html: () => {
      const s = ST(), wait = s.next - srvNow();
      let h = item('Comment ça marche', 'Un marchand traverse l’île à pied jusqu’au <b>port</b> (le ponton). Toutes les ' + WAVE_T + ' secondes, des <b>pillards</b> arrivent et l’attaquent. Bats-les ! Il a ' + HP + ' points de vie, il s’arrête quand on l’attaque et il t’attend si tu es trop loin. Arrivé au port : <b>' + fmt(reward(4)) + ' $</b> ou plus, selon les vagues. Un marchand toutes les 20 minutes.');
      h += item('📊 Tes escortes', `Réussies : ${fmt(s.wins)} · ratées : ${fmt(s.fails)}`);
      if (E.on) h += item('🧳 En route', `Vague ${E.wave} · ❤️ ${E.hp} / ${HP}`) + `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('b010_stop', 'Abandonner', 'red')}</div>`;
      else if (wait > 0) h += item('⏱️ Prochain marchand', 'Il part dans ' + mmss(wait / 1000) + '.');
      else if (!okWorld()) h += item('🌍 Pas ici', 'Va dans un monde de combat pour lancer une escorte.');
      else h += `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('b010_go', 'Escorter un marchand ici', 'green')}</div>`;
      return h;
    }
  };
  ACTS.b010_go = () => start();
  ACTS.b010_stop = () => { end(false, 'Tu as abandonné l’escorte.'); renderPanel(); };

  CMDS['/escorte'] = () => openPanel('b010_escorte');
  CMDS['/escorteok'] = () => { if (!adm()) return; if (!E.on) { ST().next = 0; start(); } if (E.on) { E.u = 1; log('Admin : le marchand arrive au port.', '#c9bfff'); } };
  CMDS['/escortevite'] = () => { if (!adm()) return; ST().next = 0; persist(); log('Admin : un nouveau marchand est prêt.', '#c9bfff'); };

  HELP_EXTRA.push('<div class="item"><b>🧳 Escorte de marchand (/escorte)</b><small>Dans un monde de combat, protège un marchand qui marche jusqu’au port. Des vagues de pillards l’attaquent : bats-les avant qu’il perde toute sa vie. Belle récompense à l’arrivée, une fois toutes les 20 minutes.</small></div>');
  AIDE_EXTRA.push('🧳 Escorte de marchand (/escorte) : protège un marchand jusqu’au port');
  ACT_INFO['/escorte'] = ['aventure', '🧳 Escorte de marchand', 'Protège un marchand qui marche jusqu’au port contre des vagues de pillards. Récompense à l’arrivée.'];
  ACTIVITIES.push(['🧳 Escorte de marchand', '/escorte']);
  CMD_EXTRA.push(['Escorte de marchand', '/escorte', false], ['Escorte : arriver au port tout de suite', '/escorteok', true], ['Escorte : nouveau marchand prêt', '/escortevite', true]);
  ACH.push({id: 'b010_escorte', name: 'Garde du corps', what: 'marchands escortés', t: [1, 10, 50], title: 'Garde du corps', get: () => (S && S.b010 && S.b010.wins) || 0});
})();
