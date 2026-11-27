/* Brouillon 009 : défi sans égratignure. Bats tous les monstres d’un monde sans être touché une seule fois : bonus et médaille (/egratignure) */
(() => {
  'use strict';
  const adm = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const btn = (act, txt, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}">${txt}</button>`;
  SAVE_MAPS.push('b009');
  const ST = () => { S.b009 = Object.assign({medals: {}, tries: 0}, S.b009 || {}); if (!S.b009.medals || typeof S.b009.medals !== 'object') S.b009.medals = {}; return S.b009; };

  const lvl = () => Math.max(1, S.level || 1);
  const mmss = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const okWorld = () => !!(W && W.enemies && W.enemies.length && W.lvl && !W.depart && !W.hub && !W.interior && !W.race && !W.arena && !W.tower && !W.boss && worldId !== 'base');
  /* les monstres « du monde » : ceux qui y vivent (pas les boss, ni ceux apparus grâce à un module ou un admin) */
  const native = e => e && !e.dead && !e.spawned && !e.tame && !e.released && !e.b008 && !(e.def && (e.def.boss || e.def.miniboss)) && e.gold == null && !e.sboss;
  const reward = n => Math.round((300 + n * 40) * (1 + (lvl() - 1) * 0.08));

  /* G.set : les monstres à battre (chacun une fois) · G.done : ceux déjà battus */
  const G = {on: false, w: null, set: new Set(), done: new Set(), t: 0, hookF: -9, el: null};

  function hud() {
    if (!G.on) { if (G.el) { G.el.remove(); G.el = null; } return; }
    if (!G.el) {
      G.el = document.createElement('div');
      G.el.style.cssText = 'position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;background:#14283ae6;color:#fff;border:3px solid #9fe6ff;border-radius:14px;padding:6px 14px;font:800 14px system-ui,sans-serif;pointer-events:none;white-space:nowrap';
      document.body.appendChild(G.el);
    }
    G.el.textContent = `🛡️ Sans égratignure · 👹 ${G.done.size} / ${G.set.size} · ⏱️ ${mmss(G.t)}`;
  }
  function start() {
    if (G.on) { toast('Le défi est déjà en cours !', '#9fe6ff'); return; }
    if (!okWorld()) { toast('Va dans un monde de combat (avec des monstres) pour ce défi.', '#ff9a8b'); return; }
    const list = enemies.filter(native);
    if (list.length < 3) { toast('Il n’y a pas assez de monstres ici en ce moment. Attends qu’ils reviennent !', '#ff9a8b'); return; }
    G.on = true; G.w = worldId; G.set = new Set(list); G.done = new Set(); G.t = 0; player.hurtFlash = 0;
    ST().tries++; persist();
    closePanel(); hud(); sfx('special', 0.3);
    toast(`🛡️ Défi lancé : bats les ${list.length} monstres de ${W.name} sans te faire toucher !`, '#9fe6ff');
  }
  function fail(why) {
    if (!G.on) return;
    G.on = false; hud();
    toast('💥 ' + why + ' Le défi sans égratignure est raté. Tape /egratignure pour réessayer.', '#ff9a8b'); sfx('error');
  }
  function win() {
    const n = G.set.size, g = reward(n), s = ST(), old = s.medals[G.w];
    G.on = false; hud();
    s.medals[G.w] = old ? Math.min(old, Math.round(G.t)) : Math.round(G.t);
    S.gold += g; gainXp(lvl() * 25 * Math.max(1, Math.round(n / 4)));
    S.inv.potion = (S.inv.potion || 0) + 2;
    persist(); refreshHud(true); renderHotbar(); achCheck();
    toast(`🏅 Sans égratignure ! ${W.name} terminé en ${mmss(G.t)}. +${fmt(g)} $ · 2 potions${old ? '' : ' · nouvelle médaille !'}`, '#ffd84a');
    sfx('level'); sparks(player.pos.clone(), 0xffd84a, 20, 1.4);
  }

  /* un coup qui touche vraiment : hurtPlayer appelle les modules (hookF), puis met player.hurtFlash à 0,2 si le coup passe
     (une roulade ou une parade l’annule avant). Le jeu ne remet jamais hurtFlash à 0 : on le fait ici. */
  HOOK.hurt.push(() => { G.hookF = frame; return 1; });
  HOOK.tick.push(dt => {
    if (player.hurtFlash > 0) {
      const byHit = frame - G.hookF <= 1;
      player.hurtFlash = 0;
      if (G.on && byHit) { fail('Aïe, tu as été touché !'); return; }
    }
    if (!G.on) return;
    G.t += dt;
    if (Math.floor(G.t) !== Math.floor(G.t - dt)) hud();
  });
  HOOK.kill.push(e => {
    if (!G.on || !G.set.has(e) || G.done.has(e)) return;
    G.done.add(e); hud();
    if (G.done.size >= G.set.size) win();
  });
  HOOK.world.push(() => { if (G.on) fail('Tu as quitté le monde.'); });
  HOOK.start.push(() => { G.on = false; hud(); });

  /* ---------- fenêtre ---------- */
  PANELS.b009_egratignure = {
    title: () => '🛡️ Défi sans égratignure',
    html: () => {
      const s = ST(), m = Object.entries(s.medals).filter(([w]) => WORLDS[w]);
      let h = item('Comment ça marche', 'Dans un monde de combat, lance le défi : tu dois battre <b>tous les monstres</b> présents (chacun une fois) <b>sans être touché une seule fois</b>. Roulade (K) et parade (O) sont tes amies ! Réussis pour gagner de l’argent, des potions et la <b>médaille</b> de ce monde.');
      if (G.on) h += item('⏱️ Défi en cours', `${G.done.size} / ${G.set.size} monstres · ${mmss(G.t)}`) + `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('b009_stop', 'Abandonner', 'red')}</div>`;
      else if (okWorld()) h += item('🎯 Ici : ' + esc(W.name), 'Monstres à battre : ' + enemies.filter(native).length + ' · récompense : ' + fmt(reward(enemies.filter(native).length)) + ' $' + (s.medals[worldId] ? ' · 🏅 ta médaille : ' + mmss(s.medals[worldId]) : '')) + `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('b009_go', 'Lancer le défi', 'green')}</div>`;
      else h += item('🌍 Pas ici', 'Va dans un monde avec des monstres pour lancer le défi.');
      h += item('🏅 Tes médailles (' + m.length + ')', m.length ? m.map(([w, t]) => esc(WORLDS[w].name) + ' (' + mmss(t) + ')').join(' · ') : 'Aucune pour l’instant.');
      return h;
    }
  };
  ACTS.b009_go = () => start();
  ACTS.b009_stop = () => { fail('Abandon.'); renderPanel(); };

  CMDS['/egratignure'] = () => openPanel('b009_egratignure');
  CMDS['/egratignureok'] = () => {
    if (!adm()) return;
    if (!G.on) start();
    if (!G.on) return;
    G.set.forEach(e => G.done.add(e)); win();
    log('Admin : défi sans égratignure réussi dans ce monde.', '#c9bfff');
  };

  HELP_EXTRA.push('<div class="item"><b>🛡️ Défi sans égratignure (/egratignure)</b><small>Bats tous les monstres d’un monde sans être touché une seule fois. Réussis pour un bonus et la médaille de ce monde, avec ton meilleur temps.</small></div>');
  AIDE_EXTRA.push('🛡️ Sans égratignure (/egratignure) : tous les monstres d’un monde sans être touché = médaille');
  ACT_INFO['/egratignure'] = ['combat', '🛡️ Défi sans égratignure', 'Bats tous les monstres d’un monde sans être touché une seule fois. Gagne un bonus et une médaille pour ce monde.'];
  ACTIVITIES.push(['🛡️ Sans égratignure', '/egratignure']);
  CMD_EXTRA.push(['Défi sans égratignure', '/egratignure', false], ['Sans égratignure : réussir ici', '/egratignureok', true]);
  ACH.push({id: 'b009_medailles', name: 'Intouchable', what: 'médailles sans égratignure', t: [1, 10, 30], title: 'Intouchable', get: () => Object.keys((S && S.b009 && S.b009.medals) || {}).length});
})();
