/* ===== Module 206 : pour les rois (liste 6, étape 7) —
   📈 joueurs connectés heure par heure sur 7 jours (/joueursparheure) ;
   ⏰ annonce programmée : écrite maintenant, affichée à l'heure choisie (dans la fenêtre des annonces) ;
   🔎 une partie du pseudo suffit dans les fenêtres des rois (le serveur trouve le joueur, ou cite ceux qui correspondent). ===== */
(() => {
  'use strict';
  const en = () => typeof __LANG_CODE !== 'undefined' && __LANG_CODE === 'en';
  const loc = () => (en() ? 'en-GB' : 'fr-FR');

  /* ================= 28. joueurs par heure ================= */
  const H = {rows: null, err: '', at: 0, busy: false, mode: 'total'};
  function load() {
    if (H.busy) return; H.busy = true;
    api('GET', '/admin/joueurs-par-heure').then(r => { H.busy = false; H.at = Date.now(); if (r.ok) { H.rows = r.data.hours || []; H.err = ''; } else H.err = apiError(r.data) || __t('Impossible de charger'); if (panelOpen === 'heures206') renderPanel(); })
      .catch(() => { H.busy = false; H.err = __t('Pas de connexion au serveur'); if (panelOpen === 'heures206') renderPanel(); });
  }
  const dayName = s => { const [y, m, d] = s.split(' ')[0].split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(loc(), {weekday: 'short', day: 'numeric'}); };
  function chart(rows, key) {
    const n = rows.length, bw = 4, gap = 1, W0 = n * (bw + gap), Hh = 150, top = 14, bot = 22, max = Math.max(1, ...rows.map(r => r[key]));
    const step = max <= 5 ? 1 : max <= 10 ? 2 : max <= 25 ? 5 : max <= 50 ? 10 : Math.ceil(max / 5 / 10) * 10;
    const y = v => top + (Hh - top - bot) * (1 - v / max);
    let s = `<svg viewBox="0 0 ${W0 + 30} ${Hh}" width="100%" role="img" aria-label="${esc(__t('Joueurs connectés heure par heure sur 7 jours'))}" style="display:block;max-height:240px;font:600 9px inherit;font-family:inherit">`;
    for (let v = 0; v <= max; v += step) s += `<line x1="0" x2="${W0}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" stroke-opacity=".12"/><text x="${W0 + 4}" y="${y(v) + 3}" fill="currentColor" fill-opacity=".6">${v}</text>`;
    rows.forEach((r, i) => {
      const x = i * (bw + gap), hr = r.hour.slice(11);
      if (hr === '00') s += `<line x1="${x - 0.5}" x2="${x - 0.5}" y1="${top - 6}" y2="${Hh - bot + 4}" stroke="currentColor" stroke-opacity=".25"/><text x="${x + 2}" y="${Hh - 6}" fill="currentColor" fill-opacity=".75">${esc(dayName(r.hour))}</text>`;
      const v = r[key], yy = y(v), h = Math.max(0, Hh - bot - yy);
      const tip = `${dayName(r.hour)} ${hr} h : ${r.total} (${__tt`${r.accounts} comptes, ${r.guests} invités`})`;
      s += `<g class="hb206"><rect x="${x - 0.5}" y="${top}" width="${bw + gap}" height="${Hh - bot - top}" fill="transparent"/>${v ? `<rect x="${x}" y="${yy}" width="${bw}" height="${h}" rx="1.5" fill="#4f7cff"/>` : ''}<title>${esc(tip)}</title></g>`;
    });
    return s + `<line x1="0" x2="${W0}" y1="${Hh - bot}" y2="${Hh - bot}" stroke="currentColor" stroke-opacity=".35"/></svg>`;
  }
  PANELS.heures206 = {title: () => '📈 ' + __t('Joueurs par heure'), html: () => {
    if (!IS_OWNER) return `<small>${__t('Réservé aux rois.')}</small>`;
    if (!H.rows && !H.err) { load(); return `<small>${__t('Chargement…')}</small>`; }
    if (H.err && !H.rows) return `<div class="item"><small>${esc(H.err)}</small><button class="btn" data-act="heures206r">${__t('Réessayer')}</button></div>`;
    if (Date.now() - H.at > 60000) load();
    const rows = H.rows, key = H.mode, tot = rows.map(r => r[key]), best = rows.reduce((a, r) => (r[key] > a[key] ? r : a), rows[0]);
    const byHour = Array.from({length: 24}, (_, h) => { const L = rows.filter(r => +r.hour.slice(11) === h).map(r => r[key]); return L.reduce((a, b) => a + b, 0) / Math.max(1, L.length); });
    const topH = byHour.map((v, h) => [h, v]).sort((a, b) => b[1] - a[1]).slice(0, 3).filter(x => x[1] > 0);
    const avg = tot.reduce((a, b) => a + b, 0) / Math.max(1, tot.length), now = rows[rows.length - 1];
    const tab = (k, l) => `<button class="btn ${H.mode === k ? 'green' : 'alt'}" data-act="heures206m" data-k="${k}" aria-pressed="${H.mode === k}" style="padding:4px 10px;font-size:13px">${l}</button>`;
    let h = `<div class="item"><div class="row" style="gap:6px;flex-wrap:wrap">${tab('total', __t('Tous'))}${tab('accounts', __t('Comptes'))}${tab('guests', __t('Invités'))}</div>`
      + `<small style="display:block;margin-top:4px">${__t('Le plus de joueurs connectés en même temps pendant chaque heure (heure de Paris). Passe sur une barre pour le détail.')}</small>`
      + `<div style="margin-top:6px;color:var(--ink)">${chart(rows, key)}</div></div>`;
    const tile = (l, v, d) => `<div class="item" style="flex:1;min-width:130px;margin:0"><small>${l}</small><b style="display:block;font-size:24px">${v}</b><small>${d || ''}</small></div>`;
    h += `<div class="row" style="gap:6px;flex-wrap:wrap">`
      + tile(__t('Cette heure-ci'), now[key], '')
      + tile(__t('Record sur 7 jours'), best[key], best[key] ? `${dayName(best.hour)} · ${best.hour.slice(11)} h` : '')
      + tile(__t('Moyenne par heure'), avg.toFixed(1).replace('.', en() ? '.' : ','), '')
      + `</div>`;
    h += `<div class="item"><b>${__t('Heures les plus fréquentées')}</b><small style="display:block">${topH.length ? topH.map(([hh, v]) => `${hh} h – ${hh + 1} h : ${v.toFixed(1).replace('.', en() ? '.' : ',')} ${__t('en moyenne')}`).join('<br>') : __t('Pas encore assez de données : le graphique se remplit heure après heure.')}</small></div>`;
    const tbl = rows.slice().reverse().filter(r => r.total).slice(0, 48);
    if (tbl.length) h += `<details class="item"><summary><b>${__t('Voir le tableau (48 dernières heures avec des joueurs)')}</b></summary><table style="width:100%;font-size:13px;border-collapse:collapse;margin-top:6px"><tr><th style="text-align:left">${__t('Heure')}</th><th>${__t('Tous')}</th><th>${__t('Comptes')}</th><th>${__t('Invités')}</th></tr>`
      + tbl.map(r => `<tr><td>${esc(dayName(r.hour))} ${r.hour.slice(11)} h</td><td style="text-align:center">${r.total}</td><td style="text-align:center">${r.accounts}</td><td style="text-align:center">${r.guests}</td></tr>`).join('') + '</table></details>';
    return h;
  }};
  ACTS.heures206m = b => { H.mode = b.dataset.k; renderPanel(); };
  ACTS.heures206r = () => { H.err = ''; H.rows = null; renderPanel(); };
  CMDS['/joueursparheure'] = () => { if (!IS_OWNER) { log(__t('Commande réservée à Gaspard et aux rois.'), '#ff9a8b'); return; } H.rows = null; H.err = ''; openPanel('heures206'); };
  CMDS['/frequentation'] = CMDS['/joueursparheure'];

  /* ================= 29. annonce programmée ================= */
  const A = {list: null, busy: false};
  function loadPlanned() {
    if (A.busy || !IS_ADMIN) return; A.busy = true;
    api('GET', '/admin/annonce/prevues').then(r => { A.busy = false; A.list = r.ok ? r.data.planned || [] : []; if (panelOpen === 'b106') { const e = document.getElementById('ap206list'); if (e) e.innerHTML = plannedHtml(); } }).catch(() => { A.busy = false; });
  }
  const when = iso => new Date(iso).toLocaleString(loc(), {weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'});
  function plannedHtml() {
    if (A.list == null) return `<small>${__t('Chargement…')}</small>`;
    if (!A.list.length) return `<small>${__t('Aucune annonce programmée.')}</small>`;
    return A.list.map(a => `<div class="row" style="gap:8px;align-items:center;border-top:2px dashed #d9dbe6;padding-top:6px;margin-top:6px"><div style="flex:1;min-width:0"><b>⏰ ${esc(when(a.starts_at))}</b><br><small>${esc(a.text)}</small><br><small style="opacity:.7">${a.sender === 'admins' ? __t('de la part des admins') : __t('de la part du jeu')} · ${__tt`${a.minutes} min`} · ${esc(a.by)}</small></div><button class="btn red" data-act="ap206del" data-id="${+a.id}" style="padding:6px 10px">${__t('Annuler')}</button></div>`).join('');
  }
  const pad = n => String(n).padStart(2, '0');
  const localVal = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (PANELS.b106) {
    const h0 = PANELS.b106.html;
    PANELS.b106.html = function () {
      const h = h0.apply(this, arguments);
      if (!IS_ADMIN) return h;
      A.list = null; setTimeout(loadPlanned, 0);
      const d = new Date(Date.now() + 3600000); d.setMinutes(0, 0, 0);
      return h + `<div class="item" id="ap206"><b>⏰ ${__t('Programmer pour plus tard')}</b><small style="display:block">${__t('Écris ton message au-dessus, choisis le jour et l’heure : il s’affichera tout seul à ce moment-là (jusqu’à 30 jours à l’avance).')}</small>`
        + `<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px"><input type="datetime-local" id="ap206at" value="${localVal(d)}" min="${localVal(new Date())}" style="height:40px;border:3px solid var(--ink);border-radius:10px;font:inherit;padding:0 8px">`
        + `<button class="btn" data-act="ap206go" data-s="jeu">⏰ ${__t('Programmer (le jeu)')}</button><button class="btn green" data-act="ap206go" data-s="admins">⏰ ${__t('Programmer (les admins)')}</button></div>`
        + `<b style="display:block;margin-top:10px">${__t('Annonces programmées')}</b><div id="ap206list">${plannedHtml()}</div></div>`;
    };
  }
  ACTS.ap206go = b => {
    const t = document.getElementById('b106txt'), m = document.getElementById('b106min'), at = document.getElementById('ap206at');
    const text = (t && t.value || '').trim(); if (text.length < 2) { toast(__t('Écris d’abord le message de l’annonce'), '#ff9a8b'); return; }
    const dt = at && at.value ? new Date(at.value) : null; if (!dt || isNaN(dt) || dt.getTime() < Date.now() + 30000) { toast(__t('Choisis une heure dans le futur'), '#ff9a8b'); return; }
    b.disabled = true;
    api('POST', '/admin/annonce', {text, sender: b.dataset.s, minutes: m ? +m.value : 5, at: dt.toISOString()}).then(r => {
      b.disabled = false;
      if (!r.ok) { toast(apiError(r.data) || __t('Impossible de programmer l’annonce'), '#ff9a8b'); return; }
      if (t) t.value = ''; toast(__tt`⏰ Annonce programmée pour ${when(dt.toISOString())}`, '#7ee0a1'); A.list = null; loadPlanned();
    }).catch(() => { b.disabled = false; toast(__t('Pas de connexion au serveur'), '#ff9a8b'); });
  };
  ACTS.ap206del = b => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = __t('Sûr ?'); setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = __t('Annuler'); } }, 3000); return; }
    api('POST', `/admin/annonce/${+b.dataset.id}/annuler`).then(r => { if (r.ok) toast(__t('Annonce programmée annulée'), '#c9bfff'); else toast(apiError(r.data), '#ff9a8b'); A.list = null; loadPlanned(); }).catch(() => toast(__t('Pas de connexion au serveur'), '#ff9a8b'));
  };
  CMDS['/annonceprogrammee'] = () => { if (!IS_ADMIN) { log(__t('Commande réservée aux admins du jeu.'), '#ff9a8b'); return; } openPanel('b106'); setTimeout(() => { const e = document.getElementById('ap206'); if (e) e.scrollIntoView({block: 'start'}); }, 80); };
  CMDS['/programmer'] = CMDS['/annonceprogrammee'];

  /* ================= aide ================= */
  const adminHelp = '<div class="item"><b>👑 Pour les rois</b><small>📈 /joueursparheure : le graphique des joueurs connectés heure par heure sur 7 jours, avec le record et les heures les plus fréquentées. ⏰ Dans la fenêtre des annonces (/annoncejeu), « Programmer pour plus tard » affiche l’annonce toute seule au jour et à l’heure choisis. 🔎 Dans les fenêtres et commandes des admins, une partie du pseudo suffit : s’il y a plusieurs joueurs, le jeu les cite. Pour supprimer ou réinitialiser un compte, et pour nommer un admin ou un roi, écris le pseudo en entier.</small></div>';
  HELP_EXTRA.push({toString: () => (IS_ADMIN ? adminHelp : '')}); /* seulement dans l’aide des admins */
  CMD_EXTRA.push(['Joueurs par heure (rois)', '/joueursparheure', true], ['Annonce programmée', '/annonceprogrammee', true]);
})();
