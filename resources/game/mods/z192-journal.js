/* ===== Module 192 (liste 5, 2.255) : 📒 Mon suivi (/monsuivi) — quêtes spéciales, défis du jour et primes réunis dans une seule fenêtre,
   ce qui est presque fini en haut, avec un bouton pour aller à la bonne fenêtre ===== */
(() => {
  'use strict';

  const P = 'journal192';
  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;

  function entries() {
    const out = [];
    /* quêtes spéciales */
    for (const [id, q] of Object.entries(QUESTS)) {
      if (S.done[id]) continue;
      let p = 0; try { p = q.minigames ? mgQuestProg() : (S.quests[id] || 0); } catch (e) { p = 0; }
      out.push({kind: __t('Quête spéciale'), ico: '📜', name: q.name, desc: q.desc, got: Math.min(p, q.count), n: q.count, open: 'quests'});
    }
    /* défis du jour */
    try {
      const D = dailyEnsure();
      if (D && Array.isArray(D.list)) D.list.forEach(c => out.push({kind: __t('Défi du jour'), ico: '🎯', name: dailyTxt(c), desc: __t('Récompense : ') + dailyRewardTxt(c), got: Math.min(c.got, c.n), n: c.n, done: !!c.done, open: 'defis'}));
    } catch (e) { void e; }
    /* primes */
    const Pr = S.primes;
    if (Pr && Array.isArray(Pr.list)) Pr.list.forEach(b => { if (!b || b.paid) return; const nm = (ENEMIES[b.k] && ENEMIES[b.k].name) || b.k; out.push({kind: __t('Prime'), ico: '🎯', name: __tt`Recherché : ${nm}`, desc: b.got >= b.n ? __t('Remplie ! Va chercher ta récompense.') : '', got: Math.min(b.got, b.n), n: b.n, cmd: '/primes'}); });
    return out.map(e => Object.assign(e, {pc: e.n ? e.got / e.n : 0})).sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || b.pc - a.pc);
  }

  PANELS[P] = {title: () => __t('📒 Mon suivi'), html: () => {
    const L = entries(), open = L.filter(e => !e.done);
    let h = `<small>${__t('Tout ce que tu as en cours, au même endroit. Ce qui est presque fini est en haut.')}</small>`;
    if (!L.length) return h + `<div class="item"><b>${__t('Rien en cours pour l’instant !')}</b><small>${__t('Les défis du jour reviennent chaque jour à minuit.')}</small></div>`;
    h += `<div class="row" style="gap:6px;flex-wrap:wrap"><small><b>${fmt(open.length)}</b> ${__t('en cours')}${open.length && open[0].pc >= 0.75 ? ' · ' + __t('🔥 presque fini : ') + esc(open[0].name) : ''}</small></div>`;
    const carte = e => {
      const pc = Math.round(100 * e.pc);
      return `<div class="item" style="gap:5px${e.done ? ';background:#eafbe9;border-color:#2f9a5a' : ''}"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><b style="flex:1">${e.done ? '✅' : e.ico} ${esc(e.name)} <small style="opacity:.7;font-weight:600">· ${esc(e.kind)}</small></b>${e.done ? '' : btn('j192go', __t('Y aller'), (e.open ? ` data-o="${e.open}"` : ` data-c="${esc(e.cmd)}"`) + ' style="padding:3px 12px;min-height:30px"', 'alt')}</div>`
        + (e.desc ? `<small>${esc(e.desc)}</small>` : '')
        + `<div class="bar"><i style="width:${pc}%;background:${e.done ? '#3fbf7a' : pc >= 75 ? '#ffb020' : 'var(--mana)'}"></i><span>${fmt(e.got)} / ${fmt(e.n)}</span></div>`
        + '</div>';
    }, faits = L.filter(e => e.done);
    h += open.slice(0, 6).map(carte).join('') + (open.length > 6 ? K2.fold('suivi:suite', __tt`Voir la suite (${open.length - 6})`, open.slice(6).map(carte).join(''), false) : '') + (faits.length ? K2.fold('suivi:faits', __tt`✅ Finis aujourd’hui (${faits.length})`, faits.map(carte).join(''), false) : '');
    h += `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('j192go', __t('🎟️ Passe de saison'), ' data-o="saison"', 'alt')}${btn('j192go', __t('🎯 Défis du jour'), ' data-o="defis"', 'alt')}${btn('j192go', __t('📜 Quêtes spéciales'), ' data-o="quests"', 'alt')}</div>`;
    return h;
  }};
  window.entries192 = entries; /* 2.259 : utilisé par « Je suis perdu » */
  ACTS.j192go = b => { if (b.dataset.o) openPanel(b.dataset.o); else if (b.dataset.c) { closePanel(); runCommand(b.dataset.c); } };
  const open = () => openPanel(P);
  CMDS['/monsuivi'] = open;
  CMDS['/encours'] = open;

  /* bouton dans le menu, à côté des Quêtes */
  function addBtn() {
    if (document.getElementById('b192')) return;
    const q = document.querySelector('#menuBtns [data-open="quests"]'); if (!q) return;
    const b = document.createElement('button'); b.className = 'btn alt'; b.id = 'b192'; b.textContent = __t('📒 Mon suivi'); b.title = __t('Quêtes, défis du jour et primes au même endroit');
    b.addEventListener('click', () => open()); q.parentNode.insertBefore(b, q.nextSibling);
  }
  addBtn(); HOOK.start.push(addBtn);

  HELP_EXTRA.push(__t('<div class="item"><b>📒 Mon suivi</b><small>Menu → 📒 Mon suivi (ou /monsuivi) : tes quêtes spéciales, tes défis du jour et tes primes dans une seule fenêtre, avec une barre de progression. Ce qui est presque fini est en haut, et « Y aller » ouvre la bonne fenêtre.</small></div>'));
  AIDE_EXTRA.push(__t('📒 Mon suivi (/monsuivi) : quêtes, défis du jour et primes au même endroit'));
  ACT_INFO['/monsuivi'] = ['aventure', __t('📒 Mon suivi'), __t('Quêtes, défis du jour et primes réunis dans une seule fenêtre, ce qui est presque fini en haut.')];
  CMD_EXTRA.push([__t('Mon suivi : quêtes, défis et primes'), '/monsuivi', false]);
})();
