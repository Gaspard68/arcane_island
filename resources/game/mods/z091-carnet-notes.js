/* ===== Brouillon 91 : Carnet de notes (/carnet) — tes propres notes, sauvegardées avec la partie ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b091');
  const MAXN = 8, MAXT = 1500, MAXTI = 30;
  const N = () => {
    if (!S.b091 || typeof S.b091 !== 'object' || Array.isArray(S.b091)) S.b091 = {};
    const c = S.b091;
    if (!Array.isArray(c.notes)) c.notes = [];
    c.notes = c.notes.filter(n => n && typeof n === 'object').slice(0, MAXN);
    c.notes.forEach(n => { n.t = String(n.t || '').slice(0, MAXTI); n.x = String(n.x || '').slice(0, MAXT); n.d = +n.d || 0; });
    if (typeof c.sel !== 'number' || c.sel < 0 || c.sel >= c.notes.length) c.sel = 0;
    return c;
  };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const when = ms => { if (!ms) return ''; const d = new Date(ms); return d.toLocaleDateString('fr-FR') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  let saveT = null;
  const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { persist(); } catch (e) { void e; } }, 800); };
  let delAsk = -1;

  function addNote(title, text) {
    const c = N();
    if (c.notes.length >= MAXN) { toast(`Ton carnet est plein (${MAXN} pages) : efface une page d’abord.`, '#ff9a8b'); sfx('error'); return false; }
    c.notes.push({t: String(title || 'Page ' + (c.notes.length + 1)).slice(0, MAXTI), x: String(text || '').slice(0, MAXT), d: Date.now()});
    c.sel = c.notes.length - 1; persist(); return true;
  }

  PANELS.b091 = {
    title: () => '📒 Carnet de notes',
    html: () => {
      const c = N();
      let h = '<small>Écris ce que tu veux retenir : où est un trésor, ce qu’il te faut pour une arme, tes idées… Ton carnet est sauvegardé avec ta partie (même en ligne).</small>';
      h += '<div class="row" style="gap:6px;flex-wrap:wrap">' + c.notes.map((n, i) => btn('b091_sel', esc(n.t || 'Page ' + (i + 1)), ` data-i="${i}"`, i === c.sel ? 'green' : 'alt')).join('')
        + (c.notes.length < MAXN ? btn('b091_new', '➕ Nouvelle page', '', 'violet') : '') + '</div>';
      if (!c.notes.length) { h += '<div class="item"><b>Ton carnet est vide</b><small>Appuie sur « Nouvelle page » pour écrire ta première note. Astuce : /note ton texte ajoute une note en vitesse depuis le tchat.</small></div>'; return h; }
      const n = c.notes[c.sel];
      h += '<div class="item">'
        + `<label for="b091_title"><b>Titre</b></label><input id="b091_title" maxlength="${MAXTI}" value="${esc(n.t)}" style="width:100%">`
        + `<label for="b091_txt"><b>Ta note</b> <small>(${n.x.length} / ${MAXT})</small></label>`
        + `<textarea id="b091_txt" maxlength="${MAXT}" rows="9" style="width:100%;box-sizing:border-box;font:inherit;font-size:15px;border:3px solid var(--ink);border-radius:12px;padding:8px;resize:vertical;user-select:text;-webkit-user-select:text">${esc(n.x)}</textarea>`
        + (n.d ? `<small>Modifiée le ${when(n.d)}</small>` : '')
        + '<div class="row" style="gap:6px;flex-wrap:wrap">'
        + btn('b091_pos', '📍 Ajouter ma position', '', 'alt')
        + (delAsk === c.sel ? btn('b091_delyes', 'Oui, effacer cette page', '', 'red') + btn('b091_delno', 'Annuler', '', 'alt') : btn('b091_del', '🗑️ Effacer la page', '', 'red'))
        + '</div></div>';
      return h;
    }
  };

  /* on garde le texte à chaque lettre tapée (sinon il serait perdu quand la fenêtre se redessine) */
  document.addEventListener('input', ev => {
    const t = ev.target; if (!t || !S || panelOpen !== 'b091') return;
    const c = N(), n = c.notes[c.sel]; if (!n) return;
    if (t.id === 'b091_txt') { n.x = String(t.value).slice(0, MAXT); n.d = Date.now(); saveSoon(); const lb = t.previousElementSibling && t.previousElementSibling.querySelector('small'); if (lb) lb.textContent = `(${n.x.length} / ${MAXT})`; }
    else if (t.id === 'b091_title') { n.t = String(t.value).slice(0, MAXTI); n.d = Date.now(); saveSoon(); }
  });
  /* Entrée et « / » ne doivent pas ouvrir le tchat pendant qu’on écrit dans le carnet */
  document.addEventListener('keydown', ev => {
    const t = ev.target; if (!t || (t.id !== 'b091_txt' && t.id !== 'b091_title')) return;
    if (ev.key === 'Escape') return;
    if (t.id === 'b091_title' && ev.key === 'Enter') { ev.preventDefault(); const ta = document.getElementById('b091_txt'); if (ta) ta.focus(); }
    ev.stopPropagation();
  });

  ACTS.b091_sel = b => { const c = N(); c.sel = Math.max(0, Math.min(c.notes.length - 1, +b.dataset.i || 0)); delAsk = -1; persist(); renderPanel(); };
  ACTS.b091_new = () => { delAsk = -1; if (addNote('', '')) { sfx('click', 0.1); renderPanel(); setTimeout(() => { const ta = document.getElementById('b091_title'); if (ta) { ta.focus(); ta.select(); } }, 30); } };
  ACTS.b091_del = () => { delAsk = N().sel; renderPanel(); };
  ACTS.b091_delno = () => { delAsk = -1; renderPanel(); };
  ACTS.b091_delyes = () => { const c = N(); if (delAsk === c.sel && c.notes[c.sel]) { c.notes.splice(c.sel, 1); c.sel = Math.max(0, c.sel - 1); persist(); toast('Page effacée', '#c9bfff'); } delAsk = -1; renderPanel(); };
  ACTS.b091_pos = () => {
    const c = N(), n = c.notes[c.sel]; if (!n) return;
    const line = `\n📍 ${(W && W.name) || worldId} (x ${Math.round(player.pos.x)}, z ${Math.round(player.pos.z)})`;
    if (n.x.length + line.length > MAXT) { toast('La page est pleine', '#ff9a8b'); return; }
    n.x = (n.x + line).replace(/^\n/, ''); n.d = Date.now(); persist(); renderPanel();
  };

  CMDS['/carnet'] = () => { delAsk = -1; openPanel('b091'); };
  CMDS['/notes'] = CMDS['/carnet'];
  CMDS['/note'] = rest => {
    const t = String(rest || '').trim();
    if (!t) { CMDS['/carnet'](); return; }
    if (addNote(t.slice(0, MAXTI), t)) { toast('📒 Note ajoutée au carnet (/carnet)', '#7ee0a1'); sfx('item', 0.15); }
  };
  CMDS['/carnettest'] = () => {
    if (!adminOk()) return;
    const c = N(); c.notes = []; c.sel = 0;
    for (let i = 1; i <= MAXN - 1; i++) c.notes.push({t: 'Test ' + i, x: 'Note de test numéro ' + i + '.', d: Date.now()});
    persist(); log(`Admin : carnet rempli avec ${MAXN - 1} pages de test (il reste 1 place).`, '#c9bfff'); openPanel('b091');
  };

  ACT_INFO['/carnet'] = ['aventure', '📒 Carnet de notes', 'Écris tes propres notes (trésors, idées, ce qu’il te faut…) dans un carnet de 8 pages, sauvegardé avec ta partie.'];
  ACTIVITIES.push(['📒 Carnet de notes', '/carnet']);
  HELP_EXTRA.push('<div class="item"><b>📒 Carnet de notes</b><small>Tape /carnet : un carnet de 8 pages pour écrire ce que tu veux (avec un titre). Le bouton « Ajouter ma position » note l’île et l’endroit où tu es. En vitesse : /note ton texte. Tout est sauvegardé avec ta partie.</small></div>');
  AIDE_EXTRA.push('📒 Carnet (/carnet ou /note texte) : tes propres notes, gardées avec ta partie');
  CMD_EXTRA.push(['Carnet de notes', '/carnet', false], ['Ajouter une note rapide', '/note ', false], ['Test : remplir le carnet', '/carnettest', true]);
})();
