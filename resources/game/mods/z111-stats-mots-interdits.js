/* ===== Module 111 : statistiques des joueurs (onglet « 📊 Stats » du tableau des comptes, admins)
   et mots interdits du tchat (/motsinterdits, rois) ===== */
(() => {
  'use strict';

  /* ---------- 📊 Stats (admins) ---------- */
  const ST = {d: null, err: '', at: 0};
  window.admStatsLoad = async () => {
    ST.err = ''; if (panelOpen === 'accounts') renderPanel();
    try { const r = await api('GET', '/admin/stats'); if (r.ok) { ST.d = r.data; ST.at = Date.now(); } else ST.err = apiError(r.data); } catch (e) { ST.err = 'Impossible de joindre le serveur.'; }
    if (panelOpen === 'accounts' && ADM.tab === 'stats') renderPanel();
  };
  const hhmm = iso => { if (!iso) return ''; try { return new Date(String(iso).replace(' ', 'T') + (/Z|\+/.test(String(iso)) ? '' : 'Z')).toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'}); } catch (e) { return ''; } };
  const dayTxt = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', {weekday: 'short', day: 'numeric', month: 'short'}); } catch (e) { return d; } };
  window.admStatsHtml = () => {
    let h = '<div class="row" style="gap:8px"><button class="btn alt" data-act="b111_sload">🔄 Actualiser les stats</button></div>';
    if (ST.err) return h + `<small style="color:#c22a3a">${esc(ST.err)}</small>`;
    const d = ST.d; if (!d) return h + '<small>Chargement…</small>';
    const L = (k, v) => `<div style="display:flex;justify-content:space-between;gap:10px;border-top:1px dashed #d8d2f0;padding:4px 0"><small>${k}</small><b style="text-align:right">${v}</b></div>`;
    const card = (t, rows) => `<div class="item" style="gap:2px"><b>${t}</b>${rows}</div>`;
    const big = (n, t, col) => `<div style="flex:1;min-width:110px;text-align:center;padding:8px;border:3px solid #1d2340;border-radius:12px;background:${col}"><div style="font-size:26px;font-weight:900">${fmt(n)}</div><small>${t}</small></div>`;
    h += `<div class="row" style="gap:8px;flex-wrap:wrap">${big(d.now.accounts, '👤 comptes connectés', '#eafbe9')}${big(d.now.guests, '👥 invités connectés', '#eef6ff')}${big(d.now.total, '🌍 joueurs en tout', '#fff7d6')}</div>`;
    const t = d.today || {}, b = d.best || {}, ba = d.best_accounts || {};
    h += card('🏆 Records de joueurs connectés en même temps',
      L('Aujourd’hui (comptes + invités)', `${fmt(t.total || 0)}${t.total_at ? ' à ' + hhmm(t.total_at) : ''}`)
      + L('Aujourd’hui (comptes seulement)', `${fmt(t.accounts || 0)}${t.accounts_at ? ' à ' + hhmm(t.accounts_at) : ''}`)
      + L('Record de tous les temps (comptes + invités)', b.day ? `${fmt(b.total)} · ${dayTxt(b.day)}` : '—')
      + L('Record de tous les temps (comptes seulement)', ba.day ? `${fmt(ba.accounts)} · ${dayTxt(ba.day)}` : '—'));
    const days = (d.days || []).slice().reverse(), mx = Math.max(1, ...days.map(x => +x.total || 0));
    if (days.length) h += `<div class="item" style="gap:4px"><b>📈 Record de chaque jour (14 derniers jours)</b><div style="display:flex;align-items:flex-end;gap:4px;height:120px;padding-top:6px">${days.map(x => `<div title="${esc(dayTxt(x.day))} : ${fmt(x.total)} joueurs (${fmt(x.accounts)} comptes)" style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%"><small style="font-size:10px">${fmt(x.total)}</small><div style="width:100%;height:${Math.max(3, Math.round((+x.total || 0) / mx * 90))}px;background:#7b6cff;border-radius:4px 4px 0 0"></div><small style="font-size:9px;white-space:nowrap">${esc(String(x.day).slice(8, 10) + '/' + String(x.day).slice(5, 7))}</small></div>`).join('')}</div></div>`;
    const a = d.accounts || {};
    h += card('👤 Comptes', L('Comptes en tout', fmt(a.total)) + L('Nouveaux aujourd’hui', fmt(a.new_today)) + L('Nouveaux sur 7 jours', fmt(a.new_7)) + L('Nouveaux sur 30 jours', fmt(a.new_30))
      + L('Ont joué aujourd’hui', fmt(a.active_today)) + L('Ont joué sur 7 jours', fmt(a.active_7)) + L('Ont joué sur 30 jours', fmt(a.active_30)) + L('Bannis en ce moment', fmt(a.banned)) + L('Admins et rois', fmt(a.admins)));
    const g = d.guests || {};
    h += card('👥 Invités', L('Invités en tout', fmt(g.total)) + L('Ont joué aujourd’hui', fmt(g.active_today)));
    const ws = Object.entries(d.worlds || {});
    h += card('🌍 En ce moment', L('Sessions multijoueur occupées', fmt(d.sessions || 0)) + L('Messages du tchat aujourd’hui', fmt(d.chat_today || 0)) + L('Mots interdits actifs', fmt(d.words || 0))
      + (ws.length ? ws.map(([w, n]) => L(`📍 ${esc(WORLDS[w.split('@')[0]] ? WORLDS[w.split('@')[0]].name : w)}`, `${fmt(n)} joueur${n > 1 ? 's' : ''}`)).join('') : ''));
    return h + `<small style="opacity:.6">Mis à jour à ${new Date(ST.at).toLocaleTimeString('fr-FR')}. Le record est noté toutes les minutes par le serveur.</small>`;
  };
  ACTS.b111_sload = () => window.admStatsLoad();
  CMDS['/statsjoueurs'] = () => { if (!IS_ADMIN) { log('Commande réservée aux admins du jeu.', '#ff9a8b'); return; } ADM.info = null; ADM.tab = 'stats'; openAccounts(); window.admStatsLoad(); };

  /* ---------- 🚫 Mots interdits (rois) ---------- */
  /* durée libre : un nombre + une unité (secondes … années), ou définitif ; le serveur la garde en secondes */
  const UNITS = [[1, 'seconde(s)', 's'], [60, 'minute(s)', 'min'], [3600, 'heure(s)', 'h'], [86400, 'jour(s)', 'j'], [604800, 'semaine(s)', 'sem'], [2592000, 'mois', 'mois'], [31557600, 'année(s)', 'an']];
  const split = s => { if (s == null) return [1, 0]; for (let i = UNITS.length - 1; i >= 0; i--) if (s % UNITS[i][0] === 0) return [s / UNITS[i][0], UNITS[i][0]]; return [s, 1]; };
  const durTxt = s => { if (s == null) return 'définitif'; const [n, u] = split(s); const U = UNITS.find(x => x[0] === u); return `${fmt(n)} ${U[2]}`; };
  const M = {list: null, err: ''};
  async function call(method, url, body) {
    M.err = '';
    try { const r = await api(method, url, body); if (r.ok) M.list = r.data.words || []; else M.err = apiError(r.data); } catch (e) { M.err = 'Impossible de joindre le serveur.'; }
    if (panelOpen === 'b111') renderPanel();
  }
  const sel = (id, cur) => { const [n, u] = split(cur); return `<input id="${id}n" type="number" min="1" step="1" value="${n}" title="Durée" style="width:70px;height:34px;border:2px solid var(--ink);border-radius:8px;padding:0 6px"><select id="${id}" style="height:34px;border:2px solid var(--ink);border-radius:8px">${UNITS.map(([v, l]) => `<option value="${v}"${cur != null && u === v ? ' selected' : ''}>${l}</option>`).join('')}<option value=""${cur == null ? ' selected' : ''}>Définitif</option></select>`; };
  PANELS.b111 = {
    title: () => '🚫 Mots interdits (tchat et courrier)',
    html: () => {
      if (!IS_OWNER) return '<small>Réservé aux rois.</small>';
      let h = '<div class="item"><small>Écris un mot ou une phrase, choisis la durée du ban (n’importe laquelle : 10 secondes, 30 secondes, 5 mois, 2 ans… ou « Définitif »), puis « Interdire ». Si un joueur l’écrit dans le tchat, le tchat de guilde ou une lettre du courrier, son message <b>ne s’affiche pas</b> (la lettre n’est pas envoyée) et il est <b>banni</b> pour cette durée. Les majuscules et les accents ne comptent pas, et seul le mot entier compte (« chat » n’interdit pas « château »). Dans le tchat, les commandes (qui commencent par /) ne sont pas vérifiées. Un admin qui l’écrit est seulement bloqué, sans ban.</small>'
        + `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><input id="b111w" maxlength="100" placeholder="Mot ou phrase à interdire" style="flex:1;min-width:160px;height:34px;border:2px solid var(--ink);border-radius:8px;padding:0 8px">${sel('b111d', 3600)}<button class="btn red" data-act="b111_add">🚫 Interdire</button></div></div>`;
      if (M.err) h += `<small style="color:#c22a3a">${esc(M.err)}</small>`;
      if (!M.list) return h + '<small>Chargement…</small>';
      if (!M.list.length) return h + '<div class="item"><small>Aucun mot dans la liste pour le moment.</small></div>';
      const on = M.list.filter(w => w.active).length;
      h += `<small><b>${on}</b> interdit${on > 1 ? 's' : ''} · <b>${M.list.length - on}</b> autorisé${M.list.length - on > 1 ? 's' : ''} pour le moment</small>`;
      return h + M.list.map(w => `<div class="item" style="gap:4px;${w.active ? 'background:#fff0f0' : 'opacity:.75'}"><b>${w.active ? '🚫' : '✅'} « ${esc(w.word)} »</b><small>${w.active ? 'Interdit' : 'Autorisé pour le moment'} · ban : <b>${durTxt(w.seconds)}</b> · bloqué ${fmt(w.hits)} fois · ajouté par ${esc(w.by)}</small>`
        + `<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">${sel('b111d' + w.id, w.seconds)}<button class="btn alt" data-act="b111_dur" data-k="${w.id}">Changer la durée</button><button class="btn ${w.active ? 'green' : 'red'}" data-act="b111_tog" data-k="${w.id}" data-on="${w.active ? 0 : 1}">${w.active ? '✅ Autoriser' : '🚫 Interdire'}</button><button class="btn alt" data-act="b111_del" data-k="${w.id}">🗑️ Enlever</button></div></div>`).join('');
    }
  };
  /* undefined = durée pas valide (le message est déjà affiché) */
  const secOf = id => { const s = document.getElementById(id), n = document.getElementById(id + 'n'); const u = s ? s.value : ''; if (u === '') return null; const k = n ? Math.floor(+n.value) : 0; if (!(k >= 1)) { toast('Écris une durée d’au moins 1', '#ff9a8b'); return undefined; } const v = k * +u; if (v > 3155760000) { toast('100 ans au maximum (ou choisis « Définitif »)', '#ff9a8b'); return undefined; } return v; };
  ACTS.b111_add = () => { const i = document.getElementById('b111w'); const w = i ? i.value.trim() : ''; if (!w) { toast('Écris un mot ou une phrase', '#ff9a8b'); return; } const sec = secOf('b111d'); if (sec === undefined) return; call('POST', '/admin/mots', {word: w, seconds: sec}).then(() => { if (!M.err) toast(`🚫 « ${w} » est interdit`, '#7ee0a1'); }); if (i) i.value = ''; };
  ACTS.b111_dur = b => { const sec = secOf('b111d' + b.dataset.k); if (sec !== undefined) call('POST', `/admin/mots/${+b.dataset.k}`, {seconds: sec}); };
  ACTS.b111_tog = b => call('POST', `/admin/mots/${+b.dataset.k}`, {active: b.dataset.on === '1'});
  ACTS.b111_del = b => call('POST', `/admin/mots/${+b.dataset.k}/delete`);
  CMDS['/motsinterdits'] = () => { if (!IS_OWNER) { log('Les mots interdits sont réservés aux rois.', '#ff9a8b'); return; } M.list = null; openPanel('b111'); call('GET', '/admin/mots'); };
  CMDS['/motinterdit'] = CMDS['/motsinterdits'];

  CMD_EXTRA.push(['Statistiques des joueurs (admins)', '/statsjoueurs', true]);
  CMD_EXTRA.push(['Mots interdits du tchat et du courrier (rois)', '/motsinterdits', true]);
  AIDE_EXTRA.push('📊 Admins : /statsjoueurs (ou l’onglet « Stats » du tableau des comptes) : joueurs connectés en même temps, records, comptes · 🚫 Rois : /motsinterdits (mots du tchat et du courrier qui font bannir)');
})();
