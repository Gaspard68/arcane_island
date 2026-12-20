/* ===== Module 106 : annonce à tous les joueurs (/annonce), journal des actions admin (/journaladmin, rois seulement)
   et historique des combats d'arène (/historiquearene) ===== */
(() => {
  'use strict';

  /* ---------- annonce en grand sur l'écran de tout le monde ---------- */
  const SEEN_KEY = 'b106_annonce_vue';
  let seen = 0; try { seen = +localStorage.getItem(SEEN_KEY) || 0; } catch (e) { void e; }
  let box = null, hideT = 0;
  function showAnnounce(a) {
    if (!box) {
      box = document.createElement('div'); box.id = 'b106box'; box.className = 'card';
      box.style.cssText = 'position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:60;width:min(560px,calc(100vw - 24px));padding:12px 16px;background:#fff7d6;border:4px solid #1d2340;border-radius:16px;box-shadow:0 5px 0 #1d2340;text-align:center;display:none';
      box.addEventListener('click', () => { box.style.display = 'none'; });
      document.body.appendChild(box);
    }
    const admins = a.sender === 'admins';
    box.style.background = admins ? '#efeaff' : '#fff7d6';
    box.innerHTML = `<div style="font-weight:800;font-size:13px;opacity:.75">📢 ${admins ? 'Message des admins' : 'Message d’Arcane Island'}</div><div style="font-weight:800;font-size:19px;margin-top:4px">${esc(a.text)}</div><small style="opacity:.6">(touche pour fermer)</small>`;
    box.style.display = '';
    clearTimeout(hideT); hideT = setTimeout(() => { if (box) box.style.display = 'none'; }, 15000);
    log(`📢 ${admins ? 'Les admins' : 'Arcane Island'} : ${a.text}`, admins ? '#c9bfff' : '#ffc933');
    try { if (window.nc129) window.nc129.push('annonce', `${admins ? __t('Les admins') : 'Arcane Island'} : ${a.text}`); } catch (e) { void e; } /* 2.225 : gardée dans Menu → Notifications */
    try { sfx('level', 0.35); } catch (e) { void e; }
  }
  async function poll() {
    try {
      const r = await api('GET', '/annonce');
      const a = r.ok && r.data && r.data.announcement;
      if (a && a.id > seen) { seen = a.id; try { localStorage.setItem(SEEN_KEY, String(seen)); } catch (e) { void e; } if (running) showAnnounce(a); }
    } catch (e) { void e; }
  }
  setTimeout(poll, 4000); setInterval(() => { if (!document.hidden) poll(); }, 20000);

  async function send(text, sender, minutes) {
    if (!IS_ADMIN) { log('Commande réservée aux admins du jeu.', '#ff9a8b'); return; }
    text = String(text || '').trim();
    if (text.length < 2) { log('Écris ton message : /annoncejeu Ton message (de la part du jeu) ou /annonceadmins Ton message (de la part des admins).', '#ffc933'); return; }
    try {
      const r = await api('POST', '/admin/annonce', {text: text.slice(0, 200), sender, minutes: minutes || 5});
      if (r.ok) { log(`📢 Annonce envoyée à tous les joueurs (de la part ${sender === 'admins' ? 'des admins' : 'du jeu'}).`, '#7ee0a1'); seen = 0; poll(); } else log(apiError(r.data), '#ff9a8b');
    } catch (e) { log('Impossible de joindre le serveur.', '#ff9a8b'); }
  }
  async function stopAnnounce() {
    if (!IS_ADMIN) return;
    try { const r = await api('POST', '/admin/annonce/stop'); log(r.ok ? 'Annonce arrêtée.' : apiError(r.data), r.ok ? '#7ee0a1' : '#ff9a8b'); } catch (e) { log('Impossible de joindre le serveur.', '#ff9a8b'); }
  }

  PANELS.b106 = {
    title: () => '📢 Annonce à tous les joueurs',
    html: () => {
      if (!IS_ADMIN) return '<small>Réservé aux admins du jeu.</small>';
      return '<div class="item"><small>Ton message s’affiche en grand sur l’écran de tous les joueurs (invités compris) pendant quelques secondes, et dans leur chat. Choisis s’il vient du jeu ou des admins.</small>'
        + '<textarea id="b106txt" maxlength="200" rows="3" style="width:100%;box-sizing:border-box;margin-top:6px;font:inherit;padding:6px;border:3px solid #1d2340;border-radius:10px" placeholder="Ton message (200 lettres au plus)"></textarea>'
        + '<label style="margin-top:6px"><small>Reste visible pour ceux qui se connectent pendant </small><select id="b106min"><option value="2">2 minutes</option><option value="5" selected>5 minutes</option><option value="15">15 minutes</option><option value="60">1 heure</option></select></label>'
        + '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn" data-act="b106_send" data-s="jeu">📢 Envoyer (de la part du jeu)</button><button class="btn green" data-act="b106_send" data-s="admins">🛡️ Envoyer (de la part des admins)</button><button class="btn alt" data-act="b106_stop">Arrêter l’annonce en cours</button></div></div>';
    }
  };
  ACTS.b106_send = b => { const t = document.getElementById('b106txt'), m = document.getElementById('b106min'); send(t && t.value, b.dataset.s, m ? +m.value : 5); if (t) t.value = ''; };
  ACTS.b106_stop = () => stopAnnounce();
  /* /annonce et /annonces ouvrent déjà les petites annonces (z067) : ici, /annoncejeu et /annonceadmins */
  CMDS['/annoncejeu'] = rest => { if (!IS_ADMIN) { log('Commande réservée aux admins du jeu.', '#ff9a8b'); return; } if (!rest.trim()) { openPanel('b106'); return; } send(rest, 'jeu'); };
  CMDS['/annonceadmins'] = rest => { if (!IS_ADMIN) { log('Commande réservée aux admins du jeu.', '#ff9a8b'); return; } if (!rest.trim()) { openPanel('b106'); return; } send(rest, 'admins'); };
  CMDS['/annonceadmin'] = CMDS['/annonceadmins'];
  CMDS['/annoncestop'] = () => stopAnnounce();
  CMDS['/annoncetous'] = () => { if (!IS_ADMIN) { log('Commande réservée aux admins du jeu.', '#ff9a8b'); return; } openPanel('b106'); };

  /* ---------- journal des actions admin (Gaspard et les rois) ---------- */
  const ACTIONS = {
    giveMoney: '💰 a donné ou retiré', giveGuest: '🎁 a donné ou retiré (invité)', ban: '⛔ a banni', unban: '✅ a débanni', kick: '👢 a déconnecté',
    setAdmin: '🛡️ a changé les droits admin de', setKing: '👑 a changé le titre de roi de', destroyAccount: '🗑️ a supprimé le compte de', resetPlayer: '🔄 a réinitialisé',
    guestReset: '🔄 a réinitialisé', guestSetSave: '💾 a modifié la partie de', loginAs: '🔑 s’est connecté au compte de', setBoards: '🏆 a changé les classements de', setPerms: '🔒 a changé les droits de', setItemPerms: '🎒 a changé les objets interdits de', setLoginNotice: '✉️ a écrit un message de connexion pour',
    abdicate: '👋 a renoncé à ses pouvoirs', rejoindre: '🚪 a rejoint la session de', teleporter: '✨ s’est téléporté sur', annonce: '📢 a envoyé une annonce', annonce_stop: '📢 a arrêté l’annonce'
  };
  const DETAIL = {key: 'droit', allowed: 'autorisé', act: 'action', item: 'objet', gold: 'argent', power: 'force', take: 'retirer', note: 'note', minutes: 'minutes', seconds: 'secondes', reason: 'raison', admin: 'admin', king: 'roi', texte: 'texte', de: 'de la part', items: 'objets', boards: 'classements'};
  function detailTxt(d) {
    if (!d) return '';
    if (typeof d !== 'object') return esc(String(d));
    return Object.entries(d).filter(([, v]) => v !== null && v !== '' && v !== undefined).map(([k, v]) => {
      const val = typeof v === 'boolean' ? (v ? 'oui' : 'non') : typeof v === 'number' ? fmt(v) : typeof v === 'object' ? (Array.isArray(v) ? `${v.length} élément(s)` : '…') : String(v);
      return `${esc(DETAIL[k] || k)} : ${esc(val)}`;
    }).join(' · ');
  }
  const J = {logs: null, err: ''};
  async function loadJournal() {
    J.err = ''; J.logs = null; if (panelOpen === 'b106j') renderPanel();
    try { const r = await api('GET', '/admin/journal'); if (r.ok) J.logs = r.data.logs || []; else J.err = apiError(r.data); } catch (e) { J.err = 'Impossible de joindre le serveur.'; }
    if (panelOpen === 'b106j') renderPanel();
  }
  PANELS.b106j = {
    title: () => '📜 Journal des actions admin',
    html: () => {
      if (!IS_OWNER) return '<small>Réservé aux rois.</small>';
      let h = '<div class="row" style="gap:8px"><button class="btn alt" data-act="b106_jload">Actualiser</button></div><small>Tout ce que les admins ont fait sur les comptes : donner, retirer, bannir, débannir, déconnecter, réinitialiser, supprimer, annonces… (les 300 dernières actions). Seuls les rois voient ce journal.</small>';
      if (J.err) return h + `<small style="color:#c22a3a">${esc(J.err)}</small>`;
      if (!J.logs) return h + '<small>Chargement…</small>';
      if (!J.logs.length) return h + '<div class="item"><small>Aucune action pour le moment.</small></div>';
      return h + J.logs.map(l => `<div class="item" style="gap:2px"><b>${esc(l.actor)} ${esc(ACTIONS[l.action] || l.action)}${l.target ? ' ' + esc(l.target) : ''}</b><small>${l.at ? fmtDate(String(l.at).replace(' ', 'T') + (String(l.at).includes('Z') || String(l.at).includes('+') ? '' : 'Z')) : ''}${l.details ? ' · ' + detailTxt(l.details) : ''}</small></div>`).join('');
    }
  };
  ACTS.b106_jload = () => loadJournal();
  CMDS['/journaladmin'] = () => { if (!IS_OWNER) { log('Le journal des actions admin est réservé aux rois.', '#ff9a8b'); return; } openPanel('b106j'); loadJournal(); };
  CMDS['/journaladmins'] = CMDS['/journaladmin'];

  /* ---------- historique des combats d'arène ---------- */
  const H = {list: null, err: ''};
  async function loadHist() {
    H.err = ''; H.list = null; if (panelOpen === 'b106h') renderPanel();
    if (!account) { H.err = 'L’historique des combats demande un compte en ligne.'; if (panelOpen === 'b106h') renderPanel(); return; }
    try { const r = await api('GET', '/mp/arena/history'); if (r.ok) H.list = r.data.fights || []; else H.err = apiError(r.data); } catch (e) { H.err = 'Impossible de joindre le serveur.'; }
    if (panelOpen === 'b106h') renderPanel();
  }
  const potTxt = p => [p.gold ? fmt(p.gold) + ' $' : '', p.power ? fmt(p.power) + ' de force' : '', p.items ? `${p.items} objet(s) ou animal(aux)` : ''].filter(Boolean).join(' + ') || 'rien';
  PANELS.b106h = {
    title: () => '⚔️ Mes combats d’arène',
    html: () => {
      let h = '<div class="row" style="gap:8px"><button class="btn alt" data-act="b106_hload">Actualiser</button></div><small>Tes 30 derniers combats entre joueurs dans les arènes : contre qui, gagné ou perdu, et ce qui était en jeu.</small>';
      if (H.err) return h + `<div class="item"><small>${esc(H.err)}</small></div>`;
      if (!H.list) return h + '<small>Chargement…</small>';
      if (!H.list.length) return h + '<div class="item"><small>Aucun combat terminé pour le moment. Va sur une île Arène et mise pour combattre !</small></div>';
      const win = H.list.filter(f => f.result === 'win').length, lose = H.list.filter(f => f.result === 'lose').length;
      h += `<div class="item" style="background:#f7f4ff"><b>🏆 ${win} victoire${win > 1 ? 's' : ''} · 💀 ${lose} défaite${lose > 1 ? 's' : ''}</b></div>`;
      return h + H.list.map(f => {
        const st = f.result === 'win' ? '<b style="color:#1f8a4c">🏆 Gagné</b>' : f.result === 'refund' ? '<b style="color:#6a5acd">↩️ Annulé (mise rendue)</b>' : '<b style="color:#c22a3a">💀 Perdu</b>';
        const opp = (f.opponents || []).length ? f.opponents.map(esc).join(', ') : 'personne';
        const mine = potTxt({gold: f.stake.gold, power: f.stake.power, items: f.stake.item ? 1 : 0});
        return `<div class="item" style="gap:2px">${st}<small>Contre : ${opp}${f.winner && f.result === 'lose' ? ' · vainqueur : ' + esc(f.winner) : ''}</small><small>Ta mise : ${mine} · ${f.result === 'win' ? 'tu as gagné' : 'à gagner'} : ${potTxt(f.pot)}</small><small style="opacity:.6">${f.at ? fmtDate(String(f.at).replace(' ', 'T') + 'Z') : ''}</small></div>`;
      }).join('');
    }
  };
  ACTS.b106_hload = () => loadHist();
  CMDS['/historiquearene'] = () => { openPanel('b106h'); loadHist(); };
  CMDS['/combatsarene'] = CMDS['/historiquearene'];
  CMDS['/mescombats'] = CMDS['/historiquearene'];

  HELP_EXTRA.push('<div class="item"><b>⚔️ Mes combats d’arène (/historiquearene)</b><small>Tes 30 derniers combats entre joueurs dans les arènes : contre qui, gagné ou perdu, ta mise et ce qui était en jeu, avec ton total de victoires et de défaites.</small></div>');
  AIDE_EXTRA.push('⚔️ /historiquearene : tes derniers combats d’arène (gagnés, perdus, mises)');
  ACTIVITIES.push(['⚔️ Mes combats d’arène', '/historiquearene']);
  ACT_INFO['/historiquearene'] = ['combat', '⚔️ Mes combats d’arène', 'Tes 30 derniers combats entre joueurs : contre qui, gagné ou perdu, et ce qui était en jeu.'];
  CMD_EXTRA.push(['Mes derniers combats d’arène', '/historiquearene', false]);
  CMD_EXTRA.push(['Annonce à tous les joueurs (de la part du jeu)', '/annoncejeu', true]);
  CMD_EXTRA.push(['Annonce à tous les joueurs (de la part des admins)', '/annonceadmins', true]);
  CMD_EXTRA.push(['Journal des actions admin (rois)', '/journaladmin', true]);
  AIDE_EXTRA.push('📢 Admins : /annoncejeu message (de la part du jeu), /annonceadmins message (de la part des admins), /annoncetous (fenêtre), /annoncestop · 📜 Rois : /journaladmin (tout ce que les admins ont fait)');
})();
