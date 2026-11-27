/* ===== Brouillon 97 : Résumé de session (/bilan) — ce que tu as gagné pendant ta session, montré quand tu quittes ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b097');
  /* S.b097 = {quit: 1 (montrer le résumé en quittant), last: {…dernier résumé…}, best: {…records d’une session…}} */
  const B = () => {
    if (!S.b097 || typeof S.b097 !== 'object' || Array.isArray(S.b097)) S.b097 = {};
    const c = S.b097; if (c.quit == null) c.quit = 1; if (!c.best || typeof c.best !== 'object') c.best = {};
    return c;
  };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const sum = o => Object.values(o || {}).reduce((a, v) => a + (typeof v === 'number' && isFinite(v) ? v : 0), 0);
  const mounts = () => { try { return allMounts().length; } catch (e) { return 0; } };

  function snap() {
    return {t: Date.now(), gold: +S.gold || 0, level: S.level || 1, power: +S.power || 0, ores: sum(S.ores), res: sum(S.res), weapons: (S.weapons || []).length, mounts: mounts(), pets: (S.pets || []).length};
  }
  /* compteurs de la session (remis à zéro à chaque début de partie) */
  let S0 = null, K = {kills: 0, boss: 0, fish: 0, fishKg: 0, bestFish: 0};
  HOOK.start.push(() => { S0 = snap(); K = {kills: 0, boss: 0, fish: 0, fishKg: 0, bestFish: 0}; });
  HOOK.kill.push(e => { if (!S0 || !e) return; K.kills++; if (e.def && (e.def.boss || e.def.miniboss)) K.boss++; });
  HOOK.fish.push((k, kg) => { if (!S0) return; K.fish++; const w = +kg || 0; K.fishKg += w; if (w > K.bestFish) K.bestFish = w; });

  const dur = ms => { const m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
  function now() {
    if (!S || !S0) return null;
    const a = snap();
    return {
      ms: a.t - S0.t, gold: a.gold - S0.gold, levels: a.level - S0.level, level: a.level, power: a.power - S0.power,
      ores: Math.max(0, a.ores - S0.ores), res: Math.max(0, a.res - S0.res), weapons: Math.max(0, a.weapons - S0.weapons),
      mounts: Math.max(0, a.mounts - S0.mounts), pets: Math.max(0, a.pets - S0.pets),
      kills: K.kills, boss: K.boss, fish: K.fish, fishKg: Math.round(K.fishKg * 10) / 10, bestFish: Math.round(K.bestFish * 10) / 10, end: a.t
    };
  }
  function keep(r) {
    if (!r || r.ms < 30000) return;
    const c = B(); c.last = r;
    ['gold', 'kills', 'levels', 'fish'].forEach(k => { if ((r[k] || 0) > (c.best[k] || 0)) c.best[k] = r[k]; });
    try { persist(); } catch (e) { void e; }
  }

  function html(r, quitting) {
    if (!r) return '<small>Pas encore de résumé : joue un peu, puis reviens ici !</small>';
    const c = B(), rec = k => (r[k] || 0) > 0 && (r[k] || 0) >= (c.best[k] || 0) ? ' <span title="Record de session">🏆</span>' : '';
    const L = [
      ['⏱️', 'Temps de jeu', dur(r.ms), ''],
      ['💰', 'Argent', (r.gold >= 0 ? '+' : '−') + fmt(Math.abs(r.gold)) + ' $', rec('gold')],
      ['⭐', 'Niveaux gagnés', r.levels > 0 ? `+${r.levels} (niveau ${r.level})` : `0 (niveau ${r.level})`, rec('levels')],
      ['⚔️', 'Monstres battus', fmt(r.kills) + (r.boss ? ` dont ${r.boss} boss` : ''), rec('kills')],
      ['🎣', 'Poissons pêchés', fmt(r.fish) + (r.bestFish ? ` (le plus gros : ${String(r.bestFish).replace('.', ',')} kg)` : ''), rec('fish')],
      ['💪', 'Force', (r.power >= 0 ? '+' : '−') + fmt(Math.abs(r.power)), ''],
      ['⛏️', 'Minerais trouvés', '+' + fmt(r.ores), ''],
      ['🪵', 'Bois et pierre', '+' + fmt(r.res), ''],
      ['🗡️', 'Nouvelles armes', '+' + fmt(r.weapons), ''],
      ['🐴', 'Nouvelles montures', '+' + fmt(r.mounts), ''],
      ['🐾', 'Nouveaux compagnons', '+' + fmt(r.pets), '']
    ].filter((x, i) => i < 4 || !/^\+0$|^0$|^−0$/.test(x[2]));
    let h = `<small>${quitting ? 'Voici ce que tu as fait pendant cette session. À bientôt sur Arcane Island !' : r.end && !S0 ? 'Le résumé de ta dernière session.' : 'Ce que tu as gagné depuis le début de cette session.'}</small>`;
    h += '<div class="bgrid">' + L.map(([ic, n, v, x]) => `<div class="item" style="flex-direction:row;align-items:center;gap:10px"><span style="font-size:26px">${ic}</span><div style="display:flex;flex-direction:column"><small>${n}</small><b>${esc(v)}${x}</b></div></div>`).join('') + '</div>';
    return h;
  }

  let mode = 'now';
  PANELS.b097 = {
    title: () => mode === 'quit' ? '👋 Fin de la session' : '📊 Résumé de session',
    html: () => {
      const c = B();
      if (mode === 'quit') return html(now(), true) + `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${btn('b097_quit', '🚪 Quitter', '', 'red')}${btn('b097_stay', '🎮 Continuer à jouer', '', 'green')}</div>`;
      const r = mode === 'last' ? c.last : now();
      let h = html(r, false);
      h += `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${mode === 'last' ? btn('b097_mode', '📊 Session en cours', ' data-k="now"', 'alt') : (c.last ? btn('b097_mode', '🕘 Session d’avant', ' data-k="last"', 'alt') : '')}`
        + btn('b097_tog', c.quit ? '✅ Résumé en quittant' : '⬜ Résumé en quittant', '', c.quit ? 'green' : 'alt') + '</div>';
      const bst = c.best;
      if (bst.gold || bst.kills) h += `<small>🏆 Records d’une session : ${fmt(bst.gold || 0)} $ · ${fmt(bst.kills || 0)} monstres · ${fmt(bst.levels || 0)} niveaux · ${fmt(bst.fish || 0)} poissons</small>`;
      return h;
    }
  };
  ACTS.b097_mode = b => { mode = b.dataset.k === 'last' ? 'last' : 'now'; renderPanel(); };
  ACTS.b097_tog = () => { const c = B(); c.quit = c.quit ? 0 : 1; persist(); renderPanel(); };
  ACTS.b097_stay = () => { mode = 'now'; closePanel(); };

  /* ---------- bouton Quitter du menu : on montre d’abord le résumé ---------- */
  const lo = document.getElementById('logout');
  const quit0 = lo && lo.onclick;
  ACTS.b097_quit = () => { keep(now()); S0 = null; mode = 'now'; closePanel(); if (typeof quit0 === 'function') quit0.call(lo); };
  if (lo && typeof quit0 === 'function') {
    lo.onclick = function (ev) {
      const r = S && running ? now() : null;
      if (!r || !B().quit || r.ms < 30000) { keep(r); S0 = null; return quit0.call(this, ev); }
      mode = 'quit'; openPanel('b097');
    };
  }
  /* si on ferme l’onglet, on garde quand même le résumé */
  addEventListener('pagehide', () => { try { if (S && S0) { const r = now(); if (r && r.ms >= 30000) { B().last = r; persist(); } } } catch (e) { void e; } });

  CMDS['/bilan'] = rest => { mode = norm(rest || '') === 'avant' ? 'last' : 'now'; openPanel('b097'); };
  CMDS['/resume'] = CMDS['/bilan'];
  CMDS['/bilantest'] = () => {
    if (!adminOk()) return;
    if (!S0) S0 = snap();
    S0.t -= 3600000; S0.gold -= 25000; S0.level = Math.max(1, S0.level - 2);
    K.kills += 42; K.boss += 1; K.fish += 7; K.fishKg += 31.4; K.bestFish = Math.max(K.bestFish, 9.8);
    log('Admin : faux gains ajoutés au résumé (1 h, 25 000 $, 2 niveaux, 42 monstres, 7 poissons). Clique Quitter dans le menu pour voir l’écran de fin.', '#c9bfff');
    mode = 'now'; openPanel('b097');
  };

  ACT_INFO['/bilan'] = ['jeux', '📊 Résumé de session', 'Ce que tu as gagné pendant ta session (argent, niveaux, monstres, poissons…). Il s’affiche aussi quand tu appuies sur Quitter.'];
  ACTIVITIES.push(['📊 Résumé de session', '/bilan']);
  HELP_EXTRA.push('<div class="item"><b>📊 Résumé de session</b><small>Tape /bilan : le temps de jeu, l’argent, les niveaux, les monstres battus, les poissons, les minerais et les nouvelles armes ou montures de ta session. Quand tu appuies sur Quitter, le résumé s’affiche (tu peux encore continuer à jouer). /bilan avant : ta session d’avant. 🏆 = record !</small></div>');
  AIDE_EXTRA.push('📊 Résumé de session (/bilan) : ce que tu as gagné pendant ta session');
  CMD_EXTRA.push(['Résumé de session', '/bilan', false], ['Résumé de la session d’avant', '/bilan avant', false], ['Test : faux gains dans le résumé', '/bilantest', true]);
})();
