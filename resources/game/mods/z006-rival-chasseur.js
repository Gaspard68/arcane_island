/* Brouillon 006 : rival chasseur. Un PNJ te défie : qui bat le plus de monstres en 2 minutes ? Récompense si tu gagnes (/rival) */
(() => {
  'use strict';
  const adm = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const btn = (act, txt, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}">${txt}</button>`;
  SAVE_MAPS.push('b006');
  const ST = () => { S.b006 = Object.assign({wins: 0, losses: 0, best: 0, pace: 12, next: 0}, S.b006 || {}); return S.b006; };

  const NAME = 'Rok le Chasseur', DUR = 120, COOLDOWN = 5 * 60000;
  const lvl = () => Math.max(1, S.level || 1);
  const reward = () => Math.round(400 + lvl() * 35 + ST().pace * 20);
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  /* R0.me : tes monstres · R0.him : ceux du rival · R0.goal : combien il en battra en 2 min (il en « compte » un de temps en temps) */
  const R0 = {on: false, t: 0, me: 0, him: 0, goal: 12, nextHim: 0, el: null};

  function hud() {
    if (!R0.on) { if (R0.el) { R0.el.remove(); R0.el = null; } return; }
    if (!R0.el) {
      R0.el = document.createElement('div');
      R0.el.style.cssText = 'position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;background:#2a1d14e6;color:#fff;border:3px solid #ffb347;border-radius:14px;padding:6px 14px;font:800 14px system-ui,sans-serif;pointer-events:none;white-space:nowrap';
      document.body.appendChild(R0.el);
    }
    const lead = R0.me > R0.him ? '😃' : R0.me < R0.him ? '😬' : '🤝';
    R0.el.textContent = `🏹 Défi de ${NAME} · ⏱️ ${mmss(R0.t)} · Toi ${R0.me} ${lead} ${R0.him} Rok`;
  }

  function start() {
    const s = ST();
    if (R0.on) { toast('Le défi est déjà en cours !', '#ffb347'); return; }
    if (srvNow() < s.next) { toast(`${NAME} se repose. Reviens dans ${mmss((s.next - srvNow()) / 1000)}.`, '#ffb347'); return; }
    R0.on = true; R0.t = DUR; R0.me = 0; R0.him = 0; R0.goal = s.pace; R0.nextHim = DUR / R0.goal * (0.6 + Math.random() * 0.8);
    closePanel(); hud(); sfx('special', 0.3);
    toast(`🏹 ${NAME} : « Prêt ? Le premier à battre le plus de monstres en 2 minutes ! C’est parti ! »`, '#ffb347');
  }
  function end(why) {
    if (!R0.on) return;
    R0.on = false; hud();
    const s = ST(); s.next = srvNow() + COOLDOWN; s.best = Math.max(s.best, R0.me);
    if (why === 'stop') { log(`🏹 Défi abandonné. ${NAME} rit : « Une autre fois ! »`, '#ffb347'); persist(); return; }
    if (R0.me > R0.him) {
      const g = reward(); s.wins++; s.pace = Math.min(40, s.pace + 2); S.gold += g; gainXp(lvl() * 40);
      toast(`🏆 Tu as gagné ${R0.me} à ${R0.him} ! +${fmt(g)} $`, '#7ee0a1'); sfx('level');
      log(`🏹 ${NAME} : « Bien joué ! La prochaine fois, je serai plus rapide. »`, '#ffb347');
    } else if (R0.me === R0.him) {
      const g = Math.round(reward() / 3); S.gold += g;
      toast(`🤝 Égalité ${R0.me} à ${R0.him} ! +${fmt(g)} $`, '#ffc933');
    } else {
      s.losses++; s.pace = Math.max(8, s.pace - 2);
      toast(`😅 ${NAME} gagne ${R0.him} à ${R0.me}. Réessaie dans 5 minutes !`, '#ff9a8b');
    }
    persist(); refreshHud(true); achCheck();
  }

  HOOK.kill.push(e => {
    if (!R0.on || !e || e.tame || e.b008) return;
    R0.me++; hud();
  });
  HOOK.tick.push(dt => {
    if (!R0.on) return;
    R0.t -= dt; R0.nextHim -= dt;
    if (R0.nextHim <= 0) { R0.him++; R0.nextHim = DUR / R0.goal * (0.6 + Math.random() * 0.8); hud(); }
    if (Math.floor(R0.t) !== Math.floor(R0.t + dt)) hud();
    if (R0.t <= 0) end('time');
  });
  HOOK.start.push(() => { R0.on = false; hud(); });

  /* ---------- le PNJ, sur l’Île de départ ---------- */
  HOOK.world.push(id => {
    if (!W || !W.depart || W.interior) return; /* 2.197 : seulement sur l’Île de départ */
    const p = freeSpot(rng(strHash('b006:' + id) % 2147483000 + 3), 6, Math.max(8, R - 5), [{x: 0, z: 0, r: 5}, {x: 0, z: R - 4, r: 6}]);
    makeNPC(p.x, p.z, {skin: 0xd9a77a, shirt: 0x6b4a2e, pants: 0x3a3022, hair: 0x2a1a10, hat: 0x3f6b3a}, '🏹 ' + NAME, () => openPanel('b006_rival'), 'Parler au chasseur rival (touche E)');
  });

  /* ---------- fenêtre ---------- */
  PANELS.b006_rival = {
    title: () => '🏹 ' + NAME,
    html: () => {
      const s = ST(), wait = s.next - srvNow();
      let h = item('« Je parie que je chasse mieux que toi ! »', 'Défi : en <b>2 minutes</b>, bats plus de monstres que Rok (n’importe où, dans n’importe quel monde). Rok compte les siens de son côté, en haut de l’écran. Si tu gagnes : <b>' + fmt(reward()) + ' $</b> et de l’expérience. Chaque victoire le rend plus rapide.');
      h += item('📊 Vos duels', `Victoires : ${fmt(s.wins)} · défaites : ${fmt(s.losses)} · ton record : ${fmt(s.best)} monstres · Rok vise environ ${s.pace} monstres`);
      if (R0.on) h += item('⏱️ Défi en cours', `Toi ${R0.me} · Rok ${R0.him} · il reste ${mmss(R0.t)}`) + `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('b006_stop', 'Abandonner', 'red')}</div>`;
      else if (wait > 0) h += item('😴 Rok se repose', 'Reviens dans ' + mmss(wait / 1000) + '.');
      else h += `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('b006_go', 'Relever le défi !', 'green')}</div>`;
      return h;
    }
  };
  ACTS.b006_go = () => start();
  ACTS.b006_stop = () => { end('stop'); renderPanel(); };

  CMDS['/rival'] = () => openPanel('b006_rival');
  CMDS['/rivalok'] = () => { if (!adm()) return; if (!R0.on) { ST().next = 0; start(); } R0.me = R0.him + 1; R0.t = 0.01; log('Admin : défi du rival gagné.', '#c9bfff'); };
  CMDS['/rivalvite'] = () => { if (!adm()) return; ST().next = 0; persist(); log('Admin : Rok est de nouveau prêt.', '#c9bfff'); };

  HELP_EXTRA.push('<div class="item"><b>🏹 Rival chasseur (/rival)</b><small>Rok le Chasseur t’attend sur l’Île de départ. Défi : battre plus de monstres que lui en 2 minutes. Gagne pour une récompense ; il devient plus rapide à chaque victoire. Un défi toutes les 5 minutes.</small></div>');
  AIDE_EXTRA.push('🏹 Rival chasseur (/rival) : bats plus de monstres que Rok en 2 minutes');
  ACT_INFO['/rival'] = ['combat', '🏹 Rival chasseur', 'Rok te défie : qui bat le plus de monstres en 2 minutes ? Gagne pour de l’argent et de l’expérience.'];
  ACTIVITIES.push(['🏹 Rival chasseur', '/rival']);
  CMD_EXTRA.push(['Rival chasseur', '/rival', false], ['Rival : gagner le défi tout de suite', '/rivalok', true], ['Rival : Rok est prêt tout de suite', '/rivalvite', true]);
  ACH.push({id: 'b006_rival', name: 'Meilleur que Rok', what: 'défis gagnés contre Rok', t: [1, 10, 50], title: 'Chasseur d’élite', get: () => (S && S.b006 && S.b006.wins) || 0});
})();
