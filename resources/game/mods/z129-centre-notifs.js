/* ===== Module 129 : 🔔 Centre des notifications (Menu → 🔔 Notifications, ou /notifs) =====
   Toutes les notifications reçues dans le jeu ces dernières 24 heures (demandes d'amis, invitations, courrier, annonces du jeu et des admins,
   prêts, duels, guilde, messages des admins…), avec un bouton pour y répondre. En haut : ce qui attend une réponse tout de suite
   (demandes d'amis à accepter, prêts à accepter, invitations). Gardé dans la partie : le même sur tous ses appareils. */
(() => {
  'use strict';

  const DAY = 864e5, MAX = 120;
  const $id = id => document.getElementById(id);
  const key = () => 'arcane_notifs_' + (typeof account !== 'undefined' && account ? account : 'invite');
  const ST = {list: null, seen: 0, live: null, busy: false, q: '', sort: 'recent'};

  /* les sortes de notifications : icône, nom, et où aller pour répondre */
  const CATS = {
    ami: ['👥', 'Demande d’ami', 'mp'],
    invite: ['🏠', 'Invitation', 'mp'],
    courrier: ['📬', 'Courrier', '/courrier'],
    annonce: ['📢', 'Annonce', ''],
    admin: ['🛡️', 'Message des admins', ''],
    pret: ['🤝', 'Prêt', '/prets'],
    duel: ['⚔️', 'Duel', '/duel'],
    guilde: ['🏳️', 'Guilde', '/guilde'],
    evenement: ['🎉', 'Événement', '/evenements'],
    cadeau: ['🎁', 'Cadeau', '/courrier'],
    rappel: ['⏰', 'À récupérer', ''],
    village: ['🏘️', 'Village', '/village']
  };
  /* 2.226 : « Ouvrir » mène à la page où l'on récupère la chose : la commande écrite dans le message (/calendrier, /prets, /incubateur…),
     sinon Multijoueur ou une fenêtre citée (« Menu → Compagnons »), sinon la page de cette sorte de notification */
  const MENU_GO = [[/Multijoueur|Multiplayer/i, 'mp'], [/Compagnons|Companions/i, 'panel:pets'], [/Écurie|Stable/i, 'panel:stable'], [/Sac\b|Bag\b/i, 'panel:bag']];
  function goOf(n) {
    for (const m of String(n.txt).matchAll(/\/[a-zà-ÿ0-9_]+/gi)) { const c = m[0].toLowerCase(); if (CMDS[c]) return c; }
    for (const [re, g] of MENU_GO) if (re.test(n.txt)) return g;
    return (CATS[n.cat] || [])[2] || '';
  }
  /* reconnaître une notification dans les messages qui s'affichent (en français ou en anglais) */
  const RULES = [
    [/envoyée? à|envoyé !|sent to|Tu as prêté|You lent|Défi envoyé|Challenge sent|déposés|retirés|posé sur|Acheté|deposited|withdrawn|placed on|Bought/i, null],
    [/être ton ami|demandes? d’ami|to be your friend|friend requests?/i, 'ami'],
    [/t’invite|invites you/i, 'invite'],
    [/prêt de |t’a prêté|de tes prêts|Prêt de .* en retard|loan/i, 'pret'],
    [/te défie|challenges you/i, 'duel'],
    [/un admin|an admin/i, 'admin'],
    [/courriers? non lus?|unread mail|ton courrier|your mail/i, 'courrier'],
    [/cadeau|gift/i, 'cadeau'],
    [/t’attend|waiting for you|prêt à éclore|ready to hatch|à récupérer|to collect/i, 'rappel'],
    [/village/i, 'village'],
    [/guilde|guild/i, 'guilde'],
    [/événement|\bevents?\b/i, 'evenement']
  ];
  const classify = t => { for (const [re, c] of RULES) if (re.test(t)) return c; return null; };

  /* 2.226 : la liste est rangée dans la partie (S.ncl), donc envoyée au serveur : on la retrouve sur tous ses appareils.
     Avant le début de la partie, les notifications attendent ici, puis elles y sont ajoutées. */
  const WAIT = {list: [], seen: 0};
  function load() {
    if (typeof S === 'undefined' || !S) { ST.list = WAIT.list; ST.seen = WAIT.seen; return ST.list; }
    if (!S.ncl || !Array.isArray(S.ncl.list)) {
      S.ncl = {list: [], seen: 0};
      try { const old = JSON.parse(localStorage.getItem(key()) || '{}'); if (Array.isArray(old.list)) { S.ncl.list = old.list; S.ncl.seen = +old.seen || 0; } localStorage.removeItem(key()); } catch (e) { void e; } // l'ancienne liste de cet appareil
    }
    if (WAIT.list.length) { WAIT.list.forEach(n => { if (!S.ncl.list.some(o => o.txt === n.txt && Math.abs(o.t - n.t) < 60000)) S.ncl.list.push(n); }); S.ncl.list.sort((a, b) => a.t - b.t); WAIT.list = []; }
    ST.list = S.ncl.list; ST.seen = +S.ncl.seen || 0;
    return ST.list;
  }
  function save() {
    if (typeof S === 'undefined' || !S) { WAIT.list = ST.list; WAIT.seen = ST.seen; return; }
    S.ncl = {list: ST.list, seen: ST.seen};
    try { persist(); } catch (e) { void e; }
  }
  function prune() { const lim = Date.now() - DAY; load(); const n = ST.list.length; ST.list = ST.list.filter(x => x.t > lim).slice(-MAX); if (ST.list.length !== n && typeof S !== 'undefined' && S) S.ncl.list = ST.list; }
  const unread = () => { prune(); return ST.list.filter(n => n.t > ST.seen).length + (ST.live ? ST.live.count : 0); };

  /* ajouter une notification (les autres modules l'appellent aussi : annonces, messages des admins…) */
  function push(cat, text) {
    if (!CATS[cat] || !text) return;
    prune();
    const t = Date.now(), txt = String(text).slice(0, 300);
    if (ST.list.some(n => n.txt === txt && t - n.t < 60000)) return; // le même message deux fois de suite
    ST.list.push({t, cat, txt}); save(); badge();
    if (typeof panelOpen !== 'undefined' && panelOpen === 'nc129') renderPanel();
  }

  /* les messages à l'écran : on garde ceux qui sont des notifications */
  const toast0 = window.toast;
  window.toast = function (text, color) {
    const r = toast0.apply(this, arguments);
    try { if (typeof REMOTE_EXEC === 'undefined' || !REMOTE_EXEC) { const c = classify(String(text || '')); if (c) push(c, text); } } catch (e) { void e; }
    return r;
  };

  /* bouton dans le menu (groupe Joueurs), avec le nombre de nouvelles */
  function badge() {
    let b = $id('bNotif129');
    if (!b) {
      const ref = $id('bMail'); if (!ref) return;
      ref.insertAdjacentHTML('afterend', `<button class="btn alt" id="bNotif129" title="${esc(__t('Toutes les notifications des dernières 24 heures'))}">🔔 ${esc(__t('Notifications'))}<span id="bNotif129n" style="display:none;margin-left:6px;background:#e8364a;color:#fff;border-radius:10px;padding:0 7px;font-size:12px"></span></button>`);
      b = $id('bNotif129'); b.addEventListener('click', () => open());
    }
    const n = unread(), sp = $id('bNotif129n'); if (!sp) return;
    sp.textContent = n > 99 ? '99+' : String(n); sp.style.display = n ? '' : 'none';
    const m = $id('bMenu'); if (m) m.classList.toggle('nc129dot', n > 0);
  }
  const css = document.createElement('style');
  css.textContent = '#bMenu.nc129dot{position:relative}#bMenu.nc129dot::after{content:"";position:absolute;top:-4px;right:-4px;width:12px;height:12px;border-radius:50%;background:#e8364a;border:2px solid #fff}';
  document.head.appendChild(css);

  /* ce qui attend une réponse tout de suite, lu sur le serveur */
  async function loadLive() {
    if (typeof online === 'undefined' || !online || ST.busy) return;
    ST.busy = true;
    const L = {friends: [], loans: [], count: 0};
    try { const r = await api('GET', '/mp/friends'); if (r.ok) L.friends = r.data.incoming || []; } catch (e) { void e; }
    try { const r = await api('GET', '/loans'); if (r.ok) L.loans = (r.data.loans || []).filter(l => l.role === 'lender' && l.status === 'asked'); } catch (e) { void e; }
    L.invites = (typeof MP !== 'undefined' && MP.invites) ? MP.invites.slice() : [];
    L.count = L.friends.length + L.loans.length + L.invites.length;
    ST.live = L; ST.busy = false; badge();
    if (panelOpen === 'nc129') renderPanel();
  }

  const ago = t => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? __t('à l’instant') : m < 60 ? __tt`il y a ${m} min` : __tt`il y a ${Math.floor(m / 60)} h`; };
  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || 'alt'}" data-act="${act}"${extra || ''}>${txt}</button>`;

  function html() {
    prune();
    let h = `<div class="item" style="background:#f3efff"><small>${__t('Toutes les notifications reçues dans le jeu ces dernières 24 heures. Touche un bouton pour répondre.')}</small></div>`;
    const L = ST.live;
    if (!online) h += `<div class="item"><small>${__t('Connecte-toi à un compte pour voir aussi les demandes d’amis et de prêts.')}</small></div>`;
    else if (!L) h += `<div class="item"><small>${__t('Chargement…')}</small></div>`;
    else if (L.count) {
      h += `<div class="item" style="gap:6px;background:#fff7d6;border-width:3px"><b>⏳ ${__t('À traiter maintenant')} (${L.count})</b>`;
      L.friends.forEach(f => { h += `<div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><small style="flex:1">👥 ${__tt`<b>${esc(f.pseudo)}</b> veut être ton ami`}</small>${btn('nc129fr', '✅ ' + __t('Accepter'), ` data-id="${+f.id}" data-ok="1"`, 'green')}${btn('nc129fr', '❌ ' + __t('Refuser'), ` data-id="${+f.id}"`)}</div>`; });
      L.loans.forEach(l => { h += `<div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><small style="flex:1">🤝 ${__tt`<b>${esc(l.other)}</b> te demande un prêt de ${fmtG(l.amount)} $`}</small>${btn('nc129go', __t('Répondre'), ' data-go="/prets"', 'green')}</div>`; });
      L.invites.forEach(iv => { h += `<div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><small style="flex:1">🏠 ${__tt`<b>${esc(iv.pseudo)}</b> t’invite dans sa base`}</small>${btn('nc129go', __t('Voir'), ' data-go="mp"', 'green')}</div>`; });
      h += '</div>';
    }
    /* 2.233.1 : chercher une notification et choisir comment les trier */
    const SORTS = [['recent', '🕒 ' + __t('Plus récentes')], ['old', '⏳ ' + __t('Plus anciennes')], ['new', '🆕 ' + __t('Nouvelles d’abord')], ['cat', '🗂️ ' + __t('Par sorte')]];
    const catName = n => __t((CATS[n.cat] || CATS.annonce)[1]);
    const list = ST.list.slice().sort((a, b) => ST.sort === 'old' ? a.t - b.t
      : ST.sort === 'new' ? ((b.t > ST.seen) - (a.t > ST.seen)) || b.t - a.t
      : ST.sort === 'cat' ? catName(a).localeCompare(catName(b)) || b.t - a.t
      : b.t - a.t), newTag = ` <span style="background:#e8364a;color:#fff;border-radius:8px;padding:0 6px;font-size:11px">${__t('Nouveau')}</span>`;
    if (!list.length) h += `<div class="item"><small>${__t('Aucune notification ces dernières 24 heures.')}</small></div>`;
    else {
      h += `<div class="item" style="gap:6px"><input id="nc129q" type="search" placeholder="🔎 ${esc(__t('Chercher une notification (mot, nom, sorte…)'))}" value="${esc(ST.q)}" style="width:100%;height:40px;border:3px solid var(--ink, #2b2350);border-radius:12px;padding:0 10px;font:inherit">`
        + `<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><small>${__t('Trier :')}</small>${SORTS.map(([k, t]) => btn('nc129sort', t, ` data-k="${k}"`, ST.sort === k ? 'green' : 'alt')).join('')}</div></div>`;
      h += `<div class="row" style="justify-content:flex-end">${btn('nc129clear', '🗑️ ' + __t('Tout effacer'))}</div>`;
      const shownN = ST.q ? list.filter(n => (n.txt + ' ' + __t((CATS[n.cat] || CATS.annonce)[1])).toLowerCase().includes(ST.q.toLowerCase())).length : 1;
      h += `<div class="item" id="nc129none" style="display:${shownN ? 'none' : ''}"><small>${__t('Aucune notification ne correspond à ta recherche.')}</small></div>`;
      h += list.map(n => {
        const c = CATS[n.cat] || CATS.annonce, isNew = n.t > ST.seen, go = goOf(n), hay = (n.txt + ' ' + __t(c[1])).toLowerCase(), hide = ST.q && !hay.includes(ST.q.toLowerCase());
        return `<div class="item nc129it" data-s="${esc(hay)}" style="gap:4px${isNew ? ';background:#eefaf2' : ''}${hide ? ';display:none' : ''}"><div class="row" style="gap:6px;align-items:center"><b style="flex:1">${c[0]} ${esc(__t(c[1]))}${isNew ? newTag : ''}</b><small>${ago(n.t)}</small></div>`
          + `<small>${esc(n.txt)}</small>`
          + `<div class="row" style="gap:6px;flex-wrap:wrap">${go && !n.o ? btn('nc129go', __t('Ouvrir'), ` data-go="${esc(go)}" data-t="${n.t}"`, 'green') : ''}${go && n.o ? `<small style="align-self:center;opacity:.7">✓ ${__t('Ouverte')}</small>` : ''}${btn('nc129del', '✖', ` data-t="${n.t}" title="${esc(__t('Effacer'))}"`)}</div></div>`;
      }).join('');
    }
    return h;
  }

  function open() {
    load(); loadLive(); openPanel('nc129');
    ST.seen = Date.now(); save(); setTimeout(badge, 50);
  }
  PANELS.nc129 = {title: () => '🔔 ' + __t('Notifications'), html: () => html()};
  ACTS.nc129go = b => {
    const g = b.dataset.go, t = +b.dataset.t;
    if (t) { const n = ST.list.find(x => x.t === t); if (n) { n.o = 1; save(); } } // déjà ouverte : plus de bouton « Ouvrir »
    if (g === 'mp') { closePanel(); const m = $id('bMp'); if (m) m.click(); return; }
    if (g.startsWith('panel:')) { openPanel(g.slice(6)); return; }
    const c = CMDS[g]; if (c) { closePanel(); c(''); }
  };
  ACTS.nc129fr = async b => {
    b.disabled = true;
    const r = await api('POST', `/mp/friends/${+b.dataset.id}/${b.dataset.ok ? 'accept' : 'remove'}`).catch(() => null);
    if (r && r.ok) toast(b.dataset.ok ? __t('👥 Ami ajouté !') : __t('Demande refusée'), '#7ee0a1'); else if (r) toast(apiError(r.data), '#ff9a8b');
    try { if (typeof mpLoadFriends === 'function') mpLoadFriends(); } catch (e) { void e; }
    loadLive();
  };
  ACTS.nc129del = b => { const t = +b.dataset.t; ST.list = ST.list.filter(n => n.t !== t); save(); badge(); renderPanel(); };
  ACTS.nc129sort = b => { ST.sort = b.dataset.k; renderPanel(); };
  /* la recherche filtre la liste pendant qu'on écrit, sans refaire la fenêtre (le curseur reste dans la case) */
  function filter() {
    const q = ST.q.toLowerCase(); let shown = 0;
    document.querySelectorAll('.nc129it').forEach(el => { const ok = !q || el.dataset.s.includes(q); el.style.display = ok ? '' : 'none'; if (ok) shown++; });
    const none = $id('nc129none'); if (none) none.style.display = shown ? 'none' : '';
  }
  document.addEventListener('input', e => { if (e.target && e.target.id === 'nc129q') { ST.q = e.target.value.trim(); filter(); } });
  ACTS.nc129clear = () => { ST.list = []; save(); badge(); renderPanel(); };

  window.nc129 = {push, classify, unread, open, list: () => (prune(), ST.list.slice())};
  CMDS['/notifs'] = () => open();
  CMDS['/centrenotifs'] = CMDS['/notifs'];
  CMD_EXTRA.push([__t('Toutes les notifications des dernières 24 heures'), '/notifs', false]);
  AIDE_EXTRA.push(__t('🔔 /notifs (ou Menu → Notifications) : toutes les notifications des dernières 24 heures, avec un bouton pour répondre'));
  ACTIVITIES.push([__t('🔔 Toutes mes notifications'), '/notifs']);
  ACT_INFO['/notifs'] = ['joueurs', __t('🔔 Toutes mes notifications'), __t('Demandes d’amis, invitations, courrier, annonces, prêts, duels, messages des admins… des dernières 24 heures, avec un bouton pour répondre.')];
  HELP_EXTRA.push(`<div class="item"><b>🔔 ${__t('Centre des notifications (/notifs)')}</b><small>${__t('Menu → 🔔 Notifications : toutes les notifications reçues dans le jeu ces dernières 24 heures (demandes d’amis, invitations, courrier, annonces du jeu et des admins, prêts, duels, guilde, messages des admins…). En haut, « À traiter maintenant » : accepte ou refuse les demandes d’amis, réponds aux demandes de prêt. « Ouvrir » mène à la page où tu la récupères. La liste est la même sur tous tes appareils. Un point rouge sur ☰ Menu montre qu’il y a du nouveau. ' + __t('Une barre de recherche filtre la liste, et des boutons la trient (plus récentes, plus anciennes, nouvelles d’abord, par sorte).')+'')}</small></div>`);

  HOOK.start.push(() => { load(); setTimeout(() => { badge(); loadLive(); }, 1500); });
  let t = 30;
  HOOK.tick.push(dt => { t -= dt; if (t > 0) return; t = 180; if (typeof running !== 'undefined' && running) loadLive(); });
})();
