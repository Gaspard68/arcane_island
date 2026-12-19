/* ===== Module 107 : page de statistiques (/stats) — tout ce que tu as fait depuis le début ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b107');
  const T = () => { if (!S.b107 || typeof S.b107 !== 'object') S.b107 = {}; const t = S.b107; t.kinds = t.kinds && typeof t.kinds === 'object' ? t.kinds : {}; return t; };
  const inc = (k, n) => { const t = T(); t[k] = (t[k] || 0) + (n || 1); };
  if (typeof SAVE_LABELS !== 'undefined') SAVE_LABELS.b107 = 'Statistiques (/stats)';

  /* ce qu'on compte : temps de jeu, distance, morts, argent gagné, dégâts reçus, monstres par espèce, boss, niveau max */
  let lastX = null, lastZ = null, lastGold = null, wasDying = false, acc = 0;
  HOOK.tick.push(dt => {
    if (!S || !running) return;
    const t = T();
    if (dt > 0 && dt < 1) { acc += dt; if (acc >= 1) { t.time = (t.time || 0) + Math.floor(acc); acc -= Math.floor(acc); } }
    if (lastX !== null) { const d = Math.hypot(player.pos.x - lastX, player.pos.z - lastZ); if (d > 0 && d < 6) t.dist = (t.dist || 0) + d; }
    lastX = player.pos.x; lastZ = player.pos.z;
    if (lastGold !== null && S.gold > lastGold && S.gold - lastGold < 1e12) t.goldIn = (t.goldIn || 0) + (S.gold - lastGold);
    lastGold = S.gold;
    if (player.dying && !wasDying) t.deaths = (t.deaths || 0) + 1;
    wasDying = !!player.dying;
    if ((S.level || 1) > (t.maxLvl || 0)) t.maxLvl = S.level || 1;
  });
  HOOK.world.push(() => { lastX = null; lastGold = null; inc('travels'); });
  HOOK.hurt.push(dmg => { if (dmg > 0 && isFinite(dmg)) inc('dmgIn', Math.round(dmg)); return 1; });
  HOOK.kill.push(e => {
    if (!e || e.tame) return false;
    inc('kills');
    const nm = (e.def && e.def.name) || e.name || '?'; const k = T().kinds; k[nm] = (k[nm] || 0) + 1;
    if (e.def && e.def.boss) inc('bosses');
    if (e.gold != null) inc('golden');
    return false;
  });

  const dur = s => { s = Math.floor(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${fmt(h)} h ${String(m).padStart(2, '0')} min` : `${m} min`; };
  const km = m => (m || 0) >= 1000 ? `${((m || 0) / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m || 0)} m`;
  const st = k => (S.stats && S.stats[k]) || 0;

  PANELS.b107 = {
    title: () => '📊 Mes statistiques',
    html: () => {
      if (!S) return '';
      const t = T();
      const L = (ico, k, v) => `<div style="display:flex;justify-content:space-between;gap:10px;border-top:1px dashed #d8d2f0;padding:4px 0"><small>${ico} ${k}</small><b style="text-align:right">${v}</b></div>`;
      const card = (title, rows) => `<div class="item" style="gap:2px"><b>${title}</b>${rows}</div>`;
      let h = '<small>Tout ce que tu as fait depuis le début. Le temps de jeu, la distance, les morts, l’argent gagné et les monstres par espèce sont comptés depuis la version 2.191.</small>';
      h += card('🎮 Ta partie', L('⏱️', 'Temps de jeu', dur(t.time)) + L('⭐', 'Niveau', `${fmt(S.level || 1)} (le plus haut : ${fmt(Math.max(t.maxLvl || 0, S.level || 1))})`) + L('👣', 'Distance parcourue', km(t.dist)) + L('⛵', 'Voyages vers une autre île', fmt(t.travels || 0)) + L('💀', 'Morts', fmt(t.deaths || 0)));
      h += card('⚔️ Combat', L('👾', 'Monstres vaincus', fmt(Math.max(t.kills || 0, st('kill')))) + L('🐉', 'Boss vaincus', fmt(t.bosses || 0)) + L('🟡', 'Monstres dorés vaincus', fmt(t.golden || 0)) + L('👹', 'Mini-boss vaincus', fmt(st('miniboss'))) + L('💥', 'Dégâts reçus', fmt(t.dmgIn || 0)) + L('🏟️', 'Combats d’arène', fmt(st('arena'))));
      h += card('💰 Argent', L('💵', 'Argent gagné au total', fmtG(t.goldIn || 0) + ' $') + L('👛', 'Argent sur toi', fmtG(S.gold || 0) + ' $') + L('🏦', 'Compte en banque', fmtG((S.banque && S.banque.solde) || 0) + ' $'));
      h += card('🌿 Activités', L('🎣', 'Poissons pêchés', fmt(st('fish'))) + L('✨', 'Poissons rares', fmt(st('fishrare'))) + L('⛏️', 'Minerais récoltés', fmt(st('ore'))) + L('🪵', 'Bois coupé', fmt(st('wood'))) + L('🐴', 'Monstres apprivoisés', fmt(st('tame'))) + L('💎', 'Trésors trouvés', fmt(st('treasure'))) + L('🎲', 'Mini-jeux joués', fmt(st('mg'))) + L('🧭', 'Lieux découverts', fmt(st('discover'))) + L('🔥', 'Meilleure série de jours', fmt(st('bestStreak'))));
      const kinds = Object.entries(t.kinds || {}).sort((a, b) => b[1] - a[1]).slice(0, 10);
      if (kinds.length) h += card('🏅 Monstres que tu as le plus vaincus', kinds.map(([n, c], i) => L(['🥇', '🥈', '🥉'][i] || '▫️', esc(n), fmt(c))).join(''));
      return h;
    }
  };
  CMDS['/stats'] = () => openPanel('b107');
  CMDS['/statistiques'] = CMDS['/stats'];
  CMDS['/messtats'] = CMDS['/stats'];

  HELP_EXTRA.push('<div class="item"><b>📊 Mes statistiques (/stats)</b><small>Temps de jeu, distance parcourue, morts, monstres et boss vaincus, argent gagné au total, poissons, minerais, trésors… et le classement des monstres que tu as le plus vaincus.</small></div>');
  AIDE_EXTRA.push('📊 /stats : toutes tes statistiques (temps de jeu, monstres, boss, argent gagné, distance…)');
  ACTIVITIES.push(['📊 Mes statistiques', '/stats']);
  ACT_INFO['/stats'] = ['joueurs', '📊 Mes statistiques', 'Temps de jeu, monstres et boss vaincus, argent gagné, distance parcourue, morts…'];
  CMD_EXTRA.push(['Mes statistiques', '/stats', false]);
})();
