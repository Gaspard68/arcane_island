/* ===== Brouillon 92 : Tableau du jour (/tableau) — tout ce que tu peux faire aujourd’hui, et ce qui est déjà fait ===== */
(() => {
  'use strict';

  /* lit seulement les sauvegardes des autres fonctions (aucune nouvelle donnée dans S) */
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  /* chaque module compte ses jours à sa façon : on refait le même calcul */
  const dayUtc = () => Math.floor(srvNow() / 864e5);
  const dayParis = () => { const n = srvNow(); let off = 3600000; try { off = parisOff(n); } catch (e) { void e; } return Math.floor((n + off) / 864e5); };
  const has = c => typeof CMDS[c] === 'function';
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null;

  /* une ligne : {ico, name, got, n, txt, cmd, info} — n = 0 : simple info (pas « à faire ») */
  function rows() {
    const L = [];
    try {
      const D = typeof dailyEnsure === 'function' ? dailyEnsure() : null;
      if (D && Array.isArray(D.list)) L.push({ico: '🎯', name: 'Défis du jour', got: D.list.filter(c => c.done).length, n: D.list.length, txt: `Série : ${D.streak || 0} jour${(D.streak || 0) > 1 ? 's' : ''}`, cmd: '/defis'});
    } catch (e) { void e; }
    if (has('/calendrier')) { const c = obj(S.c2), cal = c && obj(c.cal); L.push({ico: '🎁', name: 'Cadeau du calendrier', got: cal && cal.last === dayParis() ? 1 : 0, n: 1, txt: 'Un cadeau par jour où tu joues', cmd: '/calendrier'}); }
    if (has('/primes')) {
      const P = obj(S.primes), ok = P && P.day === dayUtc() && Array.isArray(P.list);
      L.push({ico: '📜', name: 'Tableau des primes', got: ok ? P.list.filter(b => b && b.paid).length : 0, n: ok ? P.list.length : 3, txt: ok ? `${P.list.filter(b => b && b.got >= b.n && !b.paid).length} prime(s) à récupérer` : 'Nouvelles primes aujourd’hui', cmd: '/primes'});
    }
    if (has('/defisphoto')) { const c = obj(S.c2), ph = c && obj(c.ph), ok = ph && ph.d === dayParis(); L.push({ico: '📸', name: 'Défis photo', got: ok ? Object.keys(obj(ph.done) || {}).length : 0, n: 3, txt: 'Avec le mode photo (Y)', cmd: '/defisphoto'}); }
    if (has('/quiz')) { const c = obj(S.collec), q = c && obj(c.quiz), ok = q && q.day === dayParis(); L.push({ico: '🧙', name: 'Quiz du Sage', got: ok ? Math.min(5, q.i || 0) : 0, n: 5, txt: ok && q.i >= 5 ? `${q.good || 0} / 5 bonnes réponses` : '5 questions par jour', cmd: '/quiz'}); }
    { const E = obj(S.epaves); if (E || has('/temple')) { const k = E ? Object.values(E).filter(v => v === dayUtc()).length : 0; L.push({ico: '🏴‍☠️', name: 'Coffres des épaves', got: k, n: 0, txt: `${k} ouvert${k > 1 ? 's' : ''} aujourd’hui (un par monde avec la mer, au fond de l’eau)`}); } }
    { const G = obj(S.grottes); if (G || has('/grotte')) { const k = G ? Object.entries(G).filter(([w, v]) => w !== 'from' && v === dayUtc()).length : 0; L.push({ico: '🕳️', name: 'Trésors des grottes secrètes', got: k, n: 0, txt: `${k} pris aujourd’hui (une grotte cachée dans chaque monde à monstres)`}); } }
    try {
      if (typeof sbNextIn === 'function') { const m = Math.ceil(sbNextIn(srvNow()) / 60000); L.push({ico: '💀', name: 'Boss géant', got: 0, n: 0, txt: m <= 120 ? `Prochain boss dans ${m} min` : 'Toutes les 2 heures', cmd: has('/alertes') ? '/alertes' : null}); }
    } catch (e) { void e; }
    return L;
  }
  const todo = () => rows().filter(r => r.n > 0);

  PANELS.b092 = {
    title: () => '📋 Tableau du jour',
    html: () => {
      const L = rows(), T = L.filter(r => r.n > 0), done = T.filter(r => r.got >= r.n).length;
      const pc = T.length ? Math.round(100 * done / T.length) : 100;
      let h = `<div class="item"><b>${done === T.length ? '🌟 Tout est fait aujourd’hui, bravo !' : `Aujourd’hui : ${done} / ${T.length} terminé${done > 1 ? 's' : ''}`}</b>`
        + `<div style="height:12px;border-radius:6px;background:#e3e0f5;overflow:hidden;border:2px solid var(--ink)"><i style="display:block;height:100%;width:${pc}%;background:#3fbf7a"></i></div>`
        + '<small>Tout recommence chaque jour à minuit. Appuie sur « Ouvrir » pour y aller directement.</small></div>';
      h += L.map(r => {
        const ok = r.n > 0 && r.got >= r.n;
        const st = r.n > 0 ? (ok ? '✅ Fait' : `${r.got} / ${r.n}`) : 'ℹ️';
        return `<div class="item" style="flex-direction:row;align-items:center;gap:10px;flex-wrap:wrap${ok ? ';background:#eafbe9;border-color:#2f9a5a' : ''}">`
          + `<span style="font-size:26px">${r.ico}</span><div style="flex:1;min-width:150px;display:flex;flex-direction:column"><b>${esc(r.name)}</b><small>${esc(r.txt || '')}</small></div>`
          + `<b style="white-space:nowrap">${st}</b>${r.cmd ? btn('b092_go', 'Ouvrir', ` data-c="${esc(r.cmd)}"`, ok ? 'alt' : 'green') : ''}</div>`;
      }).join('');
      return h;
    }
  };
  ACTS.b092_go = b => { const c = b.dataset.c; if (!c) return; closePanel(); runCommand(c); };

  /* petit rappel au début de la partie */
  HOOK.start.push(() => {
    setTimeout(() => {
      try { if (!running || !S) return; const left = todo().filter(r => r.got < r.n).length; if (left > 0) toast(`📋 ${left} chose${left > 1 ? 's' : ''} à faire aujourd’hui : tape /tableau`, '#c9bfff'); } catch (e) { void e; }
    }, 9000);
  });

  CMDS['/tableau'] = () => openPanel('b092');
  CMDS['/tableautest'] = () => {
    if (!adminOk()) return;
    rows().forEach(r => log(`${r.ico} ${r.name} : ${r.n > 0 ? r.got + ' / ' + r.n : r.txt}`, '#c9bfff'));
    openPanel('b092');
  };

  ACT_INFO['/tableau'] = ['aventure', '📋 Tableau du jour', 'Tout ce que tu peux faire aujourd’hui (défis, calendrier, primes, photos, quiz, coffres, boss) avec ce qui est déjà fait.'];
  ACTIVITIES.push(['📋 Tableau du jour', '/tableau']);
  HELP_EXTRA.push('<div class="item"><b>📋 Tableau du jour</b><small>Tape /tableau : la liste de ce que tu peux faire aujourd’hui (défis du jour, cadeau du calendrier, primes, défis photo, quiz, coffres des épaves et des grottes, prochain boss) avec ce qui est déjà fait. Un bouton t’emmène directement à chaque activité.</small></div>');
  AIDE_EXTRA.push('📋 Tableau du jour (/tableau) : ce qu’il reste à faire aujourd’hui');
  CMD_EXTRA.push(['Tableau du jour', '/tableau', false], ['Test : détail du tableau du jour', '/tableautest', true]);
})();
