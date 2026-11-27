/* Brouillon 002 : esquive parfaite. Une roulade (K / bouton Roulade, module combat.js) juste avant un coup : le temps ralentit 2 secondes pour les monstres (/esquive) */
(() => {
  'use strict';
  const adm = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  SAVE_MAPS.push('b002');
  const ST = () => { S.b002 = Object.assign({n: 0}, S.b002 || {}); return S.b002; };

  const SLOW_T = 2, ROLL_WIN = 0.4, COOLDOWN = 4;
  const D = {roulSeen: null, rollT: -1, slowT: 0, cd: 0, el: null};

  /* la roulade est dans combat.js (fonction privée) : on la repère grâce à son compteur S.combat.roul,
     qui monte de 1 à chaque roulade (touche K ou bouton mobile) */
  const roulCount = () => (S && S.combat && +S.combat.roul) || 0;

  /* ---------- petit effet visuel : un voile bleu sur les bords de l’écran ---------- */
  function veil(on) {
    if (!D.el) {
      D.el = document.createElement('div');
      D.el.style.cssText = 'position:fixed;inset:0;z-index:20;pointer-events:none;opacity:0;transition:opacity .25s;box-shadow:inset 0 0 120px 40px #5fc8ffaa;background:radial-gradient(circle,transparent 55%,#1d4a8a44 100%)';
      document.body.appendChild(D.el);
    }
    D.el.style.opacity = on ? '1' : '0';
  }

  function perfect(src) {
    D.slowT = SLOW_T; D.cd = COOLDOWN;
    for (const e of enemies) {
      if (e.dead || e.b008) continue;
      if (Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) > 25) continue;
      e.slow = Math.max(e.slow || 0, SLOW_T);
      e.cd = Math.max(e.cd || 0, 0.6);
      e.b002 = true;
    }
    ST().n++; persist();
    dmgNum(player.pos, '✨ Esquive parfaite !', '#9fe6ff', 2.9);
    sparks(player.pos.clone(), 0x9fe6ff, 16, 1.1);
    if (src && src.pos) sparks(src.pos.clone(), 0x5fc8ff, 8, 1.2);
    sfx('magic', 0.1); veil(true);
  }

  /* un coup arrive pendant la roulade (combat.js l’annule déjà : on renvoie 1 et on déclenche le ralenti) */
  HOOK.hurt.push((dmg, src) => {
    if (!src || !src.pos || D.rollT < 0 || D.cd > 0) return 1;
    if (D.rollT <= ROLL_WIN) perfect(src);
    return 1;
  });

  HOOK.tick.push(dt => {
    if (!S) return;
    const r = roulCount();
    if (D.roulSeen === null) D.roulSeen = r;
    if (r > D.roulSeen) { D.rollT = 0; D.roulSeen = r; }
    else if (D.rollT >= 0) { D.rollT += dt; if (D.rollT > ROLL_WIN) D.rollT = -1; }
    if (D.cd > 0) D.cd -= dt;
    if (D.slowT > 0) {
      D.slowT -= dt;
      /* les monstres frappent aussi moins souvent pendant le ralenti */
      for (const e of enemies) if (e.b002 && !e.dead) e.cd += dt * 0.5;
      if (D.slowT <= 0) { veil(false); for (const e of enemies) e.b002 = false; }
    }
  });
  HOOK.world.push(() => { D.slowT = 0; D.rollT = -1; veil(false); });
  HOOK.start.push(() => { D.roulSeen = null; });

  /* ---------- fenêtre ---------- */
  PANELS.b002_esquive = {
    title: () => '✨ Esquive parfaite',
    html: () => {
      let h = item('Comment ça marche', 'Fais une roulade (touche K, ou le bouton Roulade sur mobile) <b>juste avant</b> qu’un monstre te frappe. Si le coup arrive pendant ta roulade, c’est une esquive parfaite : les monstres autour de toi sont ralentis pendant ' + SLOW_T + ' secondes et frappent moins vite. Profites-en pour contre-attaquer !');
      h += item('🏆 Tes esquives parfaites', fmt(ST().n) + ' esquive(s) parfaite(s)');
      return h;
    }
  };

  CMDS['/esquive'] = () => openPanel('b002_esquive');
  CMDS['/esquiveok'] = () => { if (!adm()) return; D.cd = 0; perfect(null); log('Admin : esquive parfaite déclenchée.', '#c9bfff'); };

  HELP_EXTRA.push('<div class="item"><b>✨ Esquive parfaite (/esquive)</b><small>Roulade (K ou bouton Roulade) juste avant un coup : le temps ralentit ' + SLOW_T + ' secondes pour les monstres autour de toi.</small></div>');
  AIDE_EXTRA.push('✨ Esquive parfaite (/esquive) : une roulade au bon moment ralentit les monstres 2 s');
  ACT_INFO['/esquive'] = ['combat', '✨ Esquive parfaite', 'Fais une roulade (K) juste avant un coup : les monstres sont ralentis pendant 2 secondes.'];
  ACTIVITIES.push(['✨ Esquive parfaite', '/esquive']);
  CMD_EXTRA.push(['Esquive parfaite', '/esquive', false], ['Esquive parfaite : déclencher le ralenti', '/esquiveok', true]);
  ACH.push({id: 'b002_esquive', name: 'Insaisissable', what: 'esquives parfaites', t: [10, 100, 500], title: 'Insaisissable', get: () => (S && S.b002 && S.b002.n) || 0});
})();
