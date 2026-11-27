/* Brouillon 001 : combos de coups. 3 coups enchaînés vite = coup final puissant, compteur de combo à l’écran (/combos) */
(() => {
  'use strict';
  const adm = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  SAVE_MAPS.push('b001');
  const ST = () => { S.b001 = Object.assign({best: 0, finals: 0, off: false}, S.b001 || {}); return S.b001; };

  const FINAL_MULT = 2.2;
  /* temps maximum entre deux coups pour garder le combo (plus long pour les armes lentes) */
  const windowFor = w => Math.max(1.2, ((w && w.cd) || 0.5) * 1.8) * 1000;
  const C = {chain: 0, swing: null, lastAt: 0, final: false, win: 1200, el: null, showT: 0};

  /* ---------- compteur à l’écran ---------- */
  function hud() {
    if (!C.el) {
      C.el = document.createElement('div');
      C.el.style.cssText = 'position:fixed;right:18px;top:42%;z-index:25;font:900 26px system-ui,sans-serif;color:#ffe27a;text-shadow:0 2px 0 #7a3b00,0 0 10px #000a;pointer-events:none;transition:transform .12s,opacity .3s;opacity:0;text-align:right';
      document.body.appendChild(C.el);
    }
    return C.el;
  }
  function show(txt, big) {
    const el = hud(); el.textContent = txt; el.style.opacity = '1';
    el.style.transform = big ? 'scale(1.6)' : 'scale(1.15)';
    setTimeout(() => { el.style.transform = 'scale(1)'; }, 120);
    C.showT = 1.4;
  }

  /* ---------- chaque coup qui touche ---------- */
  HOOK.hit.push((e, wid, w) => {
    if (!S || ST().off || !e) return 1;
    const now = performance.now();
    /* un même coup peut toucher plusieurs monstres : on regroupe par coup (player.lastAtk change à chaque attaque) */
    if (player.lastAtk !== C.swing) {
      C.swing = player.lastAtk;
      C.chain = now - C.lastAt < C.win ? C.chain + 1 : 1;
      C.win = windowFor(w);
      C.final = C.chain % 3 === 0;
      if (C.chain > ST().best) { ST().best = C.chain; persist(); }
      if (C.final) {
        ST().finals++;
        show('💥 COUP FINAL ! ×' + C.chain, true);
        sfx('heavy', 0.1); camShake = Math.max(camShake, 0.35); hitStop = Math.max(hitStop, 0.09);
      } else if (C.chain >= 2) show('Combo ×' + C.chain, false);
    }
    C.lastAt = now;
    if (C.final) {
      sparks(e.pos, 0xffc933, 14, ((e.def && e.def.h) || 1.5) * ((e.def && e.def.size) || 1) * 0.5);
      return FINAL_MULT;
    }
    return 1;
  });

  HOOK.tick.push(dt => {
    if (C.showT > 0) { C.showT -= dt; if (C.showT <= 0 && C.el) C.el.style.opacity = '0'; }
    if (C.chain && performance.now() - C.lastAt > C.win) { C.chain = 0; C.final = false; }
  });
  HOOK.world.push(() => { C.chain = 0; C.final = false; if (C.el) C.el.style.opacity = '0'; });

  /* ---------- fenêtre ---------- */
  PANELS.b001_combos = {
    title: () => '💥 Combos de coups',
    html: () => {
      const s = ST();
      let h = item('Comment ça marche', 'Frappe vite, sans t’arrêter : chaque coup qui touche monte ton combo. Le 3e coup (puis le 6e, le 9e…) est un <b>coup final</b> qui fait ' + FINAL_MULT.toString().replace('.', ',') + ' fois plus de dégâts. Si tu attends trop entre deux coups, le combo repart de zéro.');
      h += item('🏆 Ton record', 'Plus long combo : ×' + fmt(s.best) + ' · coups finaux réussis : ' + fmt(s.finals));
      h += item('👀 Affichage', s.off ? 'Les combos sont <b>désactivés</b>.' : 'Les combos sont <b>activés</b>.');
      h += `<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn${s.off ? ' green' : ' alt'}" data-act="b001_toggle">${s.off ? 'Activer les combos' : 'Désactiver les combos'}</button></div>`;
      return h;
    }
  };
  ACTS.b001_toggle = () => { ST().off = !ST().off; persist(); renderPanel(); };

  CMDS['/combos'] = () => openPanel('b001_combos');
  CMDS['/combosok'] = () => {
    if (!adm()) return;
    C.chain = 2; C.lastAt = performance.now(); C.win = 5000; C.swing = null;
    log('Admin : combo ×2 prêt, ton prochain coup (dans les 5 s) est un coup final.', '#c9bfff');
  };

  HELP_EXTRA.push('<div class="item"><b>💥 Combos de coups (/combos)</b><small>Enchaîne tes coups vite : le compteur de combo monte à l’écran. Chaque 3e coup est un coup final qui fait ' + FINAL_MULT.toString().replace('.', ',') + ' fois plus de dégâts. Attends trop et le combo retombe à zéro.</small></div>');
  AIDE_EXTRA.push('💥 Combos de coups (/combos) : 3 coups rapides = un coup final puissant');
  ACT_INFO['/combos'] = ['combat', '💥 Combos de coups', 'Frappe vite sans t’arrêter : le 3e coup de chaque série est un coup final très puissant. Ton plus long combo est gardé.'];
  ACTIVITIES.push(['💥 Combos de coups', '/combos']);
  CMD_EXTRA.push(['Combos de coups', '/combos', false], ['Combos : prochain coup = coup final', '/combosok', true]);
  ACH.push({id: 'b001_combo', name: 'Roi du combo', what: 'coups dans un même combo', t: [6, 15, 30], title: 'Roi du combo', get: () => (S && S.b001 && S.b001.best) || 0});
})();
