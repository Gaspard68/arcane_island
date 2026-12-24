/* ===== Module 197 (liste 5, 2.261) : 🐞 les erreurs du jeu chez les joueurs —
   quand le jeu plante un peu chez quelqu’un, l’erreur part au serveur (sans rien de personnel : le message, le fichier, la ligne, la version).
   Les rois les lisent dans /erreursjeu (tableau de bord admin), la plus récente en haut, avec combien de fois elle est arrivée. ===== */
(() => {
  'use strict';

  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const seen = new Set();
  let sent = 0, queue = [], timer = null;
  const MAX = 15; /* au plus 15 erreurs différentes envoyées par partie ouverte */

  function push(message, source, line, stack) {
    message = String(message || '').trim();
    source = String(source || '');
    if (!message || message === 'Script error.' || /^(chrome|moz|safari|ms-browser)-extension:/.test(source)) return; /* une extension du navigateur, pas le jeu */
    if (source && !source.startsWith(location.origin) && !source.startsWith('/')) return; /* un autre site (pub, extension) */
    const k = message + '|' + source + '|' + (line || 0);
    if (seen.has(k) || sent >= MAX) return;
    seen.add(k); sent++;
    queue.push({message: message.slice(0, 2000), source: source.slice(0, 2000) || null, line: +line || null, stack: stack ? String(stack).slice(0, 4000) : null, version: typeof GAME_VERSION !== 'undefined' ? GAME_VERSION : null});
    if (!timer) timer = setTimeout(flush, 3000); /* regroupées : pas de rafale de requêtes */
  }
  function flush() {
    timer = null;
    const L = queue; queue = [];
    L.forEach(e => {
      const h = {'Content-Type': 'application/json', Accept: 'application/json'};
      try { if (typeof session !== 'undefined' && session && session.token) h.Authorization = /*fr*/'Bearer ' + session.token; } catch (er) { void er; }
      fetch('/api/erreurs', {method: 'POST', headers: h, body: JSON.stringify(e), keepalive: true}).catch(() => {});
    });
  }
  /* les erreurs notées avant ce module (au tout début de la page) */
  const early = Array.isArray(window.__ERRQ) ? window.__ERRQ : [];
  window.__errPush = push;
  early.forEach(a => push.apply(null, a));
  window.__ERRQ = null;
  /* une erreur dans un module est attrapée (le reste du jeu continue) et écrite avec console.error : on la récupère aussi */
  const ce0 = console.error;
  console.error = function () {
    try { const e = [].find.call(arguments, a => a instanceof Error); if (e) { const m = String(e.stack || '').match(/(\/jeu\/[0-9a-f]+\.js|index\.html|\/):(\d+)/); push(e.message, m ? m[1] : '', m ? m[2] : 0, e.stack); } } catch (er) { void er; }
    return ce0.apply(this, arguments);
  };

  /* ---------- les rois ---------- */
  const E = {list: null, total: 0, open: {}};
  const load = () => api('GET', '/admin/erreurs').then(r => { E.list = r && r.ok ? r.data.errors : []; E.total = r && r.ok ? r.data.total : 0; if (panelOpen === 'err197') renderPanel(); }).catch(() => { E.list = []; });
  const when = t => new Date(t).toLocaleString();
  PANELS.err197 = {title: () => __t('🐞 Erreurs des joueurs'), html: () => {
    if (!IS_OWNER) return `<div class="item"><b>${__t('Réservé aux rois')}</b></div>`;
    if (E.list === null) { load(); return `<small>${__t('Chargement…')}</small>`; }
    let h = `<small>${__t('Les erreurs du jeu sur les appareils des joueurs. Une même erreur n’apparaît qu’une fois, avec le nombre de fois où elle est arrivée. Efface-la quand elle est réparée.')}</small>`;
    if (!E.list.length) return h + `<div class="item"><b>✅ ${__t('Aucune erreur')}</b><small>${__t('Rien n’a planté chez les joueurs depuis le dernier nettoyage.')}</small></div>`;
    h += `<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><small><b>${fmt(E.list.length)}</b> ${__t('erreurs différentes')} · <b>${fmt(E.total)}</b> ${__t('fois en tout')}</small>${btn('err197load', __t('🔄 Actualiser'), '', 'alt')}${btn('err197clear', __t('🗑️ Tout effacer'), '', 'red')}</div>`;
    h += E.list.map(e => `<div class="item" style="gap:4px"><b style="word-break:break-word">🐞 ${esc(e.message)} <small style="opacity:.75">× ${fmt(e.count)}</small></b>`
      + `<small>${e.source ? esc(e.source) + (e.line ? ' : ' + e.line : '') + ' · ' : ''}${e.version ? 'v' + esc(e.version) + ' · ' : ''}${e.pseudo ? esc(e.pseudo) : __t('un invité')}</small>`
      + `<small>${__tt`La première fois : ${when(e.first)} · la dernière : ${when(e.last)}`}</small>`
      + (E.open[e.id] ? `<pre style="white-space:pre-wrap;font-size:11px;background:#f4f2ff;border-radius:8px;padding:6px;max-height:180px;overflow:auto;margin:0">${esc(e.stack || '')}${e.ua ? '\n\n' + esc(e.ua) : ''}</pre>` : '')
      + `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('err197more', E.open[e.id] ? __t('Cacher le détail') : __t('Voir le détail'), ` data-id="${e.id}"`, 'alt')}${btn('err197del', __t('✅ Réparée, effacer'), ` data-id="${e.id}"`, 'green')}</div></div>`).join('');
    return h;
  }};
  ACTS.err197load = () => { E.list = null; renderPanel(); };
  ACTS.err197more = b => { E.open[b.dataset.id] = !E.open[b.dataset.id]; renderPanel(); };
  ACTS.err197del = b => api('POST', '/admin/erreurs/effacer', {id: +b.dataset.id}).then(() => { E.list = null; renderPanel(); }).catch(() => {});
  ACTS.err197clear = () => api('POST', '/admin/erreurs/effacer', {}).then(() => { E.list = null; renderPanel(); toast(__t('🐞 Toutes les erreurs sont effacées'), '#7ee0a1'); }).catch(() => {});
  const open = () => { if (!IS_OWNER) { toast(__t('Réservé aux rois'), '#ff9a8b'); return; } E.list = null; openPanel('err197'); };
  if (window.AX && AX.cmd) AX.cmd('/erreursjeu', __t('🐞 Erreurs des joueurs'), __t('Les erreurs du jeu sur les appareils des joueurs, pour les réparer vite (rois).'), () => open(), 'Outils');
  else { CMDS['/erreursjeu'] = () => open(); CMD_EXTRA.push([__t('🐞 Erreurs des joueurs'), '/erreursjeu', true]); }
})();
