/* Brouillon 63 : Sondage du jour (/sondage) — une question par jour (liste préparée sur le serveur), tout le monde vote,
   résultats en pourcentages après ton vote. Petit cadeau au premier vote du jour.
   Serveur : brouillons/serveur/063 (PollController). */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const logged = () => !!(online && account);
  const COLS = ['#7fd0ff', '#ffc933', '#7ee0a1', '#ff8fb0'];
  const st = () => { S.b063 = Object.assign({day: '', n: 0}, S.b063 || {}); return S.b063; };
  SAVE_MAPS.push('b063');
  const P = {d: null, busy: false, err: false, told: ''};
  const reward = () => 100 + Math.max(1, S.level || 1) * 5;

  function load() {
    if (!logged()) { P.err = true; if (panelOpen === 'b063') renderPanel(); return; }
    api('GET', '/sondage').then(r => { const d = r.ok && r.data; if (d && d.question && Array.isArray(d.answers) && Array.isArray(d.pct)) { P.d = d; P.err = false; } else P.err = r.ok && d && d.question === null ? 'rien' : true; }).catch(() => { P.err = true; })
      .finally(() => { if (panelOpen === 'b063') renderPanel(); remind(); });
  }
  /* une seule fois par jour : « nouvelle question du jour » dans le journal */
  function remind() {
    const d = P.d; if (!d || !d.question || d.mine != null || P.told === d.day) return; /* pas de question (pas encore choisie) : rien à annoncer */
    P.told = d.day; log(`🗳️ Sondage du jour : « ${d.question} » — tape /sondage pour voter !`, '#c9bfff');
  }
  const bar = (pct, col, me) => `<div style="height:16px;border-radius:8px;background:#e8e2d2;overflow:hidden;margin:3px 0;border:2px solid ${me ? '#1d2340' : 'transparent'}"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, pct))}%;background:${col}"></i></div>`;

  PANELS.b063 = {
    title: () => '🗳️ Sondage du jour',
    html: () => {
      if (!logged()) return item('Il faut un compte', 'Le sondage du jour réunit les votes de tous les joueurs : connecte-toi avec un compte en ligne.');
      const d = P.d;
      if (!d) return P.err === 'rien' ? item('Pas encore de question', 'La question du jour arrive bientôt : reviens un peu plus tard.') : P.err ? window.K2.panne('b063_reload') : item('Chargement…', 'Un instant.');
      let h = `<div class="item" style="background:#fff7d6"><b style="font-size:16px">❓ ${esc(d.question)}</b><small>Une nouvelle question chaque jour à minuit. ${d.mine == null ? `Vote pour voir ce que pensent les autres (et gagne ${fmt(reward())} $ !)` : `${fmt(d.total)} joueur${d.total > 1 ? 's ont' : ' a'} voté.`}</small></div>`;
      if (d.mine == null) {
        h += `<div class="bgrid">${d.answers.map((a, i) => btn('b063_vote', esc(a), ` data-k="${i}"`)).join('')}</div>`;
      } else {
        h += d.answers.map((a, i) => `<div class="item"><b>${i === d.mine ? '✅ ' : ''}${esc(a)} <span style="float:right">${d.pct[i]} %</span></b>${bar(d.pct[i], COLS[i % COLS.length], i === d.mine)}</div>`).join('');
        h += `<div class="row">${btn('b063_reload', '🔄 Voir les nouveaux votes', '', 'alt')}</div>`;
      }
      return h;
    }
  };
  ACTS.b063_reload = () => load();
  ACTS.b063_vote = b => {
    if (P.busy || !P.d) return; P.busy = true;
    api('POST', '/sondage', {choice: +b.dataset.k}).then(r => {
      if (r.data && r.data.question) P.d = Object.assign({}, r.data);
      if (!r.ok) { toast(apiError(r.data) || 'Oups', '#ff9a8b'); return; }
      const s = st();
      if (s.day !== r.data.day) {
        s.day = r.data.day; s.n++; const g = reward(); S.gold += g; persist(); refreshHud(true);
        toast(`🗳️ Merci pour ton vote ! +${fmt(g)} $`, '#7ee0a1'); sfx('coin', 0.2);
      }
    }).catch(() => toast('Pas de connexion au serveur', '#ff9a8b')).finally(() => { P.busy = false; if (panelOpen === 'b063') renderPanel(); });
  };
  CMDS['/sondage'] = () => { openPanel('b063'); load(); };
  /* admin : voir les résultats sans voter (affichage seulement) */
  CMDS['/sondagetest'] = () => {
    if (!admin()) return;
    if (!P.d) { log('Admin : ouvre d’abord /sondage (il faut le serveur).', '#c9bfff'); return; }
    if (P.d.mine == null) { const n = P.d.answers.length; P.d = Object.assign({}, P.d, {mine: 0, total: 0, pct: P.d.answers.map((a, i) => Math.round(100 / n) + (i === 0 ? 100 - Math.round(100 / n) * n : 0))}); }
    st().day = ''; openPanel('b063'); log('Admin : résultats de test affichés (rien envoyé) et cadeau du jour remis à zéro.', '#c9bfff');
  };
  HOOK.start.push(() => { P.d = null; setTimeout(() => { if (logged()) load(); }, 12000); });

  ACH.push({id: 'b063_votes', name: 'Voix du peuple', what: 'sondages du jour votés', t: [5, 30, 100], title: 'Voix du peuple', get: () => (S.b063 && S.b063.n) || 0});
  ACT_INFO['/sondage'] = ['joueurs', '🗳️ Sondage du jour', 'Une question par jour pour tous les joueurs : vote, puis regarde les résultats en pourcentages. Un petit cadeau à chaque premier vote du jour.'];
  HELP_EXTRA.push('<div class="item"><b>🗳️ Sondage du jour</b><small>Tape /sondage : une nouvelle question chaque jour à minuit. Choisis ta réponse, puis découvre ce qu’ont répondu les autres joueurs (en %). Tu gagnes un peu d’argent à chaque premier vote du jour.</small></div>');
  AIDE_EXTRA.push('🗳️ Sondage du jour (/sondage) : une question par jour, tout le monde vote, résultats en %');
  ACTIVITIES.push(['🗳️ Sondage du jour', '/sondage']);
  CMD_EXTRA.push(['Sondage du jour', '/sondage', false], ['Test : résultats du sondage', '/sondagetest', true]);
})();
