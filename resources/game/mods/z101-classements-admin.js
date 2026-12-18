/* ===== 2.179 : tableau des comptes (admins) → « 🏆 Classements » : choisir sur quels panneaux de classement un compte apparaît ===== */
(() => {
  'use strict';

  /* les panneaux de classement (et les statues des légendes) : mêmes noms que LeaderboardController::BOARDS côté serveur */
  const BOARDS = [
    ['power', '💪 Les plus forts (Île de départ)'],
    ['gold', '💰 Les plus riches (Île de départ)'],
    ['level', '⭐ Les plus hauts niveaux (Île de départ)'],
    ['legends', '🗿 Statues des légendes'],
    ['tower', '🗼 Tour des épreuves'],
    ['race_sol', '🏇 Course de montures au sol'],
    ['race_ciel', '🦅 Course de montures dans le ciel'],
    ['race_bateau', '🚤 Régate'],
    ['fish_week', '🎣 Concours de pêche de la semaine']
  ];
  const ST = {who: '', hidden: [], busy: false};
  const user = p => (ADM.users || []).find(u => u.pseudo === p);

  PANELS.admboards = {title: () => `🏆 Classements de ${ST.who}`, html: () => {
    const u = user(ST.who);
    let h = `<small>Coche les panneaux où <b>${esc(ST.who)}</b> apparaît. Décoche ceux où il ne doit pas apparaître, puis « Enregistrer ».</small>`;
    if (u && u.banned) h += '<small style="color:#c22a3a">Ce compte est banni : il n’apparaît nulle part tant qu’il est banni.</small>';
    h += '<div style="display:flex;flex-direction:column;gap:6px">' + BOARDS.map(([k, label]) => {
      const on = !ST.hidden.includes(k);
      return `<label class="item" style="flex-direction:row;align-items:center;gap:10px;padding:8px 12px;cursor:pointer;background:${on ? '#eafbe9' : '#fff0f0'}"><input type="checkbox" data-act="admboards_tog" data-k="${k}" ${on ? 'checked' : ''} style="width:22px;height:22px"><span style="flex:1">${label}</span><small>${on ? 'affiché' : 'caché'}</small></label>`;
    }).join('') + '</div>';
    h += `<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn alt" data-act="admboards_all" data-k="1">Tout afficher</button><button class="btn alt" data-act="admboards_all" data-k="0">Tout cacher</button></div>`;
    h += `<div class="row" style="gap:8px"><button class="btn green" data-act="admboards_save" ${ST.busy ? 'disabled' : ''} style="flex:1">💾 Enregistrer</button><button class="btn alt" data-act="admboards_back">Retour</button></div>`;
    return h;
  }};

  function edit(u) {
    ST.who = u.pseudo; ST.hidden = Array.isArray(u.boards_hidden) ? u.boards_hidden.slice() : []; ST.busy = false;
    openPanel('admboards');
  }
  ACTS.admboards = b => { const u = user(b.dataset.p); if (u) edit(u); };
  /* /classements Pseudo : ouvre directement la fenêtre pour ce compte (sans pseudo : le tableau des comptes) */
  CMDS['/classements'] = (rest, parts) => {
    if (!online || !IS_ADMIN) { log('Commande réservée aux admins du jeu.', '#ff9a8b'); return; }
    const p = (parts[1] || '').trim(); if (!p) { openAccounts(); return; }
    const go = () => {
      const u = (ADM.users || []).find(x => x.pseudo.toLowerCase() === p.toLowerCase());
      if (!u) { log(`Aucun joueur avec le pseudo « ${p} ».`, '#ff9a8b'); return; }
      if (u.root || u.king) { log('Le propriétaire et les rois ne sont jamais dans les classements.', '#ff9a8b'); return; }
      edit(u);
    };
    if (ADM.users) go(); else admLoad().then(go);
  };
  HELP_EXTRA.push('<div class="item"><b>🏆 Classements des comptes (admins)</b><small>Dans le tableau des comptes (/comptes), le bouton « Infos » d’un joueur puis « 🏆 Choisir ses classements » choisit sur quels panneaux il apparaît : les plus forts, les plus riches, les plus hauts niveaux, les statues des légendes, la Tour des épreuves, les courses, la régate et le concours de pêche. Raccourci : /classements Pseudo. Le propriétaire et les rois n’apparaissent jamais.</small></div>');
  CMD_EXTRA.push(['Choisir les panneaux de classement d’un joueur', '/classements Pseudo', true]);
  ACTS.admboards_tog = b => {
    const k = b.dataset.k; ST.hidden = b.checked ? ST.hidden.filter(x => x !== k) : ST.hidden.concat(k); renderPanel();
  };
  ACTS.admboards_all = b => { ST.hidden = b.dataset.k === '1' ? [] : BOARDS.map(x => x[0]); renderPanel(); };
  ACTS.admboards_back = () => openPanel('accounts');
  ACTS.admboards_save = async () => {
    if (ST.busy) return; ST.busy = true; renderPanel();
    try {
      const r = await api('POST', '/admin/user/' + encodeURIComponent(ST.who) + '/boards', {hidden: ST.hidden});
      if (!r.ok) { toast(apiError(r.data), '#ff9a8b'); ST.busy = false; renderPanel(); return; }
      const u = user(ST.who); if (u) u.boards_hidden = r.data.boards_hidden;
      const n = r.data.boards_hidden.length;
      toast(n ? `${r.data.pseudo} est caché de ${n} panneau(x) de classement` : `${r.data.pseudo} apparaît sur tous les panneaux de classement`, '#7ee0a1');
      ST.busy = false; openPanel('accounts');
    } catch (e) { toast('Impossible de joindre le serveur.', '#ff9a8b'); ST.busy = false; renderPanel(); }
  };
})();
