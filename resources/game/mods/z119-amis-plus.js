/* 2.209 : entre joueurs
   39 statut : en ligne 🟢 / occupé 🟠 / ne pas déranger ⛔ (/statut), vu par les autres à côté du pseudo et dans la liste d'amis ;
   41 messages rapides : en bas de la roue 😀, 8 phrases à choisir (/messagesrapides), une bulle au-dessus de soi et dans le tchat ;
   48 signaler un joueur aux admins (/signaler Pseudo, ou 🚩 dans la liste des joueurs) ; les admins traitent les signalements (/signalements) ;
   50 prix moyen au marché sur 30 jours ;
   56 prêts entre joueurs (/prets) : 0,5 % de la somme prêtée pris chaque jour sur le compte de l'emprunteur à partir de la date limite, jusqu'à ce qu'il ait tout rendu ;
   57 coffre partagé avec un ami (bouton 📦 dans la liste d'amis). */
(() => {
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const inp = 'height:38px;border:3px solid var(--ink);border-radius:10px;font:inherit;padding:0 8px';
  const online = () => typeof mkOnline === 'function' && mkOnline();
  const needAcc = () => item(__t('Compte en ligne'), __t('Il faut un <b>compte en ligne</b> (bouton Compte) pour ça.'));
  const err = r => { const m = apiError(r.data); toast(m, '#ff9a8b'); return m; };
  const money = () => { persist(); try { refreshHud(true); } catch (e) { void e; } };

  /* ---------------- 39 : statut ---------------- */
  const ST = [['on', '🟢', 'En ligne', 'Tout le monde peut t’inviter, comme d’habitude.'], ['busy', '🟠', 'Occupé', 'Les autres voient 🟠 à côté de ton pseudo : tu es là, mais occupé.'], ['dnd', '⛔', 'Ne pas déranger', 'Les autres voient ⛔ ; les invitations n’affichent plus de message (tu les retrouves dans Multijoueur).']];
  HOOK.state.push(st => { if (S && S.st39 && S.st39 !== 'on') st.st = S.st39; });
  PANELS.st39 = {
    title: () => __t('🟢 Mon statut'),
    html: () => ST.map(([k, ic, nm, d]) => `<div class="item"${(S.st39 || 'on') === k ? ' style="border-width:3px;background:#eafff1"' : ''}><b>${ic} ${__t(nm)}</b><small>${__t(d)}</small>${(S.st39 || 'on') === k ? `<small><b>${__t('✓ Ton statut')}</b></small>` : btn('st39', __t('Choisir'), ` data-k="${k}"`, 'green')}</div>`).join('')
  };
  ACTS.st39 = b => { const k = b.dataset.k; if (!ST.some(s => s[0] === k)) return; S.st39 = k; persist(); try { MP.forceHttp = true; } catch (e) { void e; } toast(__tt`Statut : ${ST.find(s => s[0] === k)[1]} ${__t(ST.find(s => s[0] === k)[2])}`, '#7ee0a1'); renderPanel(); };
  CMDS['/statut'] = () => openPanel('st39');

  /* ---------------- 41 : messages rapides ---------------- */
  const QM_DEF = ['Viens ici !', 'Merci !', 'Attention !', 'Aide-moi !', 'Suis-moi', 'Bien joué !', 'J’arrive', 'Au revoir'];
  const QM_ICO = ['👋', '🙏', '⚠️', '🆘', '👉', '👏', '🏃', '👋'];
  const qmList = () => { const L = Array.isArray(S.qm41) ? S.qm41 : []; return QM_DEF.map((d, i) => (typeof L[i] === 'string' && L[i].trim()) ? L[i] : __t(d)); };
  let myBubble = null;
  function sayBubble(text) {
    if (myBubble) { myBubble.el.remove(); const i = labels.indexOf(myBubble); if (i >= 0) labels.splice(i, 1); myBubble = null; }
    myBubble = addLabel(P.g, 4.3, '', 'npc'); myBubble.el.innerHTML = '';
    const d = document.createElement('div'); d.style.cssText = 'background:#fff;color:#1d2340;border:2px solid #1d2340;border-radius:10px;padding:2px 8px;max-width:220px;white-space:normal;font-size:13px;font-weight:700'; d.textContent = text; myBubble.el.appendChild(d);
    const me = myBubble; setTimeout(() => { if (myBubble === me) { me.el.remove(); const i = labels.indexOf(me); if (i >= 0) labels.splice(i, 1); myBubble = null; } }, 5000);
  }
  window.qm41Html = () => `<div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;max-width:min(560px,94vw);margin-top:10px">${qmList().map((t, i) => `<button class="btn" data-qm="${i}" style="padding:6px 10px;font-size:14px">${QM_ICO[i]} ${esc(t)}</button>`).join('')}</div>`;
  window.qm41Say = i => {
    const t = qmList()[i]; if (!t) return;
    sayBubble(t); sfx('click', 0.2);
    if (MP.on && typeof mpSay === 'function') mpSay(t); else log(`💬 ${t}`, '#9fdcff');
  };
  PANELS.qm41 = {
    title: () => __t('💬 Messages rapides'),
    html: () => item(__t('Comment ça marche'), __t('Ouvre la roue 😀 (touche 0) : tes 8 messages sont en bas. Un toucher, et ton message s’affiche dans une bulle au-dessus de toi et dans le tchat. Change-les ici (40 lettres au plus).'))
      + qmList().map((t, i) => `<div class="row" style="gap:6px;align-items:center;margin:4px 0"><span style="width:26px">${QM_ICO[i]}</span><input id="qm41_${i}" maxlength="40" value="${esc(t)}" aria-label="${__tt`Message ${i + 1}`}" style="${inp};flex:1;min-width:0"></div>`).join('')
      + `<div class="row" style="gap:6px;margin-top:8px">${btn('qm41save', __t('Enregistrer'), '', 'green')}${btn('qm41reset', __t('Remettre ceux de base'), '', 'alt')}</div>`
  };
  ACTS.qm41save = () => { S.qm41 = QM_DEF.map((d, i) => { const el = document.getElementById('qm41_' + i); return el ? String(el.value).replace(/[<>]/g, '').trim().slice(0, 40) : ''; }); persist(); toast(__t('💬 Messages rapides enregistrés'), '#7ee0a1'); renderPanel(); };
  ACTS.qm41reset = () => { delete S.qm41; persist(); renderPanel(); };
  CMDS['/messagesrapides'] = () => openPanel('qm41');

  /* ---------------- 48 : signaler ---------------- */
  const REASONS = [['insultes', 'Insultes ou méchanceté'], ['triche', 'Triche'], ['arnaque', 'Arnaque (vente, échange, prêt)'], ['spam', 'Spam ou pub'], ['autre', 'Autre chose']];
  const RP = {who: '', list: null, busy: false};
  PANELS.rp48 = {
    title: () => __t('🚩 Signaler un joueur'),
    html: () => {
      if (!online()) return needAcc();
      return item(__t('Signaler aux admins'), __t('Les admins verront ton signalement et s’en occuperont. Un faux signalement peut te valoir une sanction.'))
        + `<div class="item"><label for="rp48who"><small>${__t('Pseudo du joueur')}</small></label><input id="rp48who" maxlength="32" value="${esc(RP.who)}" style="${inp}">`
        + `<label for="rp48why"><small>${__t('Raison')}</small></label><select id="rp48why" style="${inp}">${REASONS.map(([k, n]) => `<option value="${k}">${__t(n)}</option>`).join('')}</select>`
        + `<label for="rp48txt"><small>${__t('Ce qui s’est passé (facultatif)')}</small></label><textarea id="rp48txt" maxlength="300" rows="3" style="border:3px solid var(--ink);border-radius:10px;font:inherit;padding:6px 8px"></textarea>`
        + `<div class="row" style="margin-top:8px">${btn('rp48send', __t('🚩 Envoyer le signalement'), RP.busy ? ' disabled' : '', 'red')}</div></div>`;
    }
  };
  ACTS.rp48open = b => { RP.who = b.dataset.k || ''; openPanel('rp48'); };
  ACTS.rp48send = async () => {
    const who = String(document.getElementById('rp48who').value || '').trim(), reason = document.getElementById('rp48why').value, details = String(document.getElementById('rp48txt').value || '').trim();
    if (!who) { toast(__t('Écris le pseudo du joueur'), '#ff9a8b'); return; }
    RP.busy = true; renderPanel();
    const r = await api('POST', '/report', {pseudo: who, reason, details}).catch(() => null); RP.busy = false;
    if (r && r.ok) { toast(r.data.updated ? __t('🚩 Ton signalement a été mis à jour') : __t('🚩 Signalement envoyé aux admins. Merci !'), '#7ee0a1'); RP.who = ''; closePanel(); return; }
    if (r) err(r); renderPanel();
  };
  CMDS['/signaler'] = (a) => { RP.who = String(a || '').trim(); openPanel('rp48'); };
  /* les admins */
  const RN = Object.fromEntries(REASONS);
  async function rpLoad() { const r = await api('GET', '/admin/reports').catch(() => null); RP.list = r && r.ok ? r.data : {reports: [], open: 0}; if (panelOpen === 'rp48admin') renderPanel(); return RP.list; }
  PANELS.rp48admin = {
    title: () => __t('🚩 Signalements'),
    html: () => {
      if (!IS_ADMIN) return item(__t('Réservé aux admins'), '');
      if (!RP.list) { rpLoad(); return `<small>${__t('Chargement…')}</small>`; }
      const L = RP.list.reports || [];
      if (!L.length) return item(__t('Aucun signalement'), __t('Personne n’a été signalé pour le moment.'));
      return `<small>${__tt`${RP.list.open} à traiter`}</small>` + L.map(x => `<div class="item"${x.status === 'open' ? ' style="background:#fff3f3"' : ''}><b>🚩 ${esc(x.target)} · ${__t(RN[x.reason] || x.reason)}</b><small>${__tt`Par ${esc(x.reporter)} · ${new Date(x.at).toLocaleString()}`}${x.details ? `<br>« ${esc(x.details)} »` : ''}${x.status === 'open' && x.against > 1 ? `<br><b style="color:#c22a3a">${__tt`${x.against} signalements ouverts sur ce joueur`}</b>` : ''}</small>`
        + (x.chat && x.chat.length ? `<details><summary><small><b>${__tt`💬 Son tchat joint (${x.chat.length})`}</b></small></summary><div style="font-size:13px;background:#f4f2ff;border-radius:8px;padding:4px 8px;margin-top:4px">${x.chat.map(l => esc(l)).join('<br>')}</div></details>` : '')
        + (x.status === 'open' ? `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('rp48info', __t('👤 Voir sa fiche'), ` data-k="${esc(x.target)}"`, 'alt')}${btn('rp48close', __t('✅ Traité'), ` data-id="${x.id}"`, 'green')}</div>` : `<small>${__tt`✅ Traité par ${esc(x.handled_by || '?')}`}</small>`) + '</div>').join('');
    }
  };
  ACTS.rp48close = async b => { const r = await api('POST', `/admin/reports/${+b.dataset.id}/close`).catch(() => null); if (r && !r.ok) err(r); rpLoad(); };
  ACTS.rp48info = b => { const k = b.dataset.k; try { runCommand('/comptes'); setTimeout(() => { try { admInfoLoad(k); } catch (e) { void e; } }, 300); } catch (e) { void e; } };
  CMDS['/signalements'] = () => { if (!IS_ADMIN) { toast(__t('Réservé aux admins'), '#ff9a8b'); return; } RP.list = null; openPanel('rp48admin'); };
  HOOK.start.push(() => { if (!IS_ADMIN || !online()) return; setTimeout(async () => { const d = await rpLoad(); if (d && d.open > 0) toast(__tt`🚩 ${d.open} signalement(s) de joueurs à traiter : /signalements`, '#ffb37a'); }, 8000); });

  /* ---------------- 50 : prix moyens du marché ---------------- */
  const PX = {at: -1e9, map: {}, busy: false};
  async function pxLoad() {
    if (PX.busy || performance.now() - PX.at < 60000 || !online()) return; PX.busy = true;
    const r = await api('GET', '/market/prices').catch(() => null); PX.busy = false; PX.at = performance.now();
    if (r && r.ok) { PX.map = {}; (r.data.prices || []).forEach(p => { PX.map[p.kind + '|' + p.key] = p; }); if (panelOpen === 'market') try { renderPanel(); } catch (e) { void e; } }
  }
  const pxOf = (kind, key) => PX.map[kind + '|' + key] || PX.map[kind + '|' + String(key).split('|')[0]];
  const pxTxt = (kind, key) => { const p = pxOf(kind, key); return p ? __tt`📊 Prix moyen : <b>${fmtG(p.avg)} $</b> l’unité (${p.n} vente(s) en 30 jours)` : __t('📊 Pas encore vendu ces 30 derniers jours'); };
  const mkPanel0 = mkPanel;
  mkPanel = function () {
    let h = mkPanel0(); if (!online()) return h; pxLoad();
    try {
      if (MKT.tab === 'sell' && h.includes('id="mkItem"')) {
        const sel = (document.getElementById('mkItem') || {}).value, first = (mkSellable()[0] || {}), [k, key] = sel ? sel.split('|') : [first.kind, first.key];
        h += `<div class="item"><small id="mk50">${k ? pxTxt(k, key) : ''}</small></div>`;
      } else if (MKT.tab === 'buy') {
        const seen = new Set(), rows = [];
        (MKT.listings || []).forEach(l => { const id = l.kind + '|' + l.key; if (seen.has(id)) return; seen.add(id); const p = pxOf(l.kind, l.key); if (p) rows.push(`${esc(mkName(l.kind, l.key, l.level))} : <b>${fmtG(p.avg)} $</b>`); });
        if (rows.length) h += item(__t('📊 Prix moyens (30 derniers jours, à l’unité)'), rows.join(' · '));
      }
    } catch (e) { void e; }
    return h;
  };
  document.addEventListener('change', e => { if (e.target && e.target.id === 'mkItem') { const el = document.getElementById('mk50'); const [k, key] = String(e.target.value).split('|'); if (el) el.innerHTML = pxTxt(k, key); } });

  /* ---------------- 56 : prêts ---------------- */
  const LN = {list: null, rate: 0.5, busy: false, who: '', told: new Set()};
  async function lnLoad(quiet) {
    if (!online()) return null;
    const r = await api('GET', '/loans').catch(() => null); if (!r || !r.ok) return null;
    LN.list = r.data.loans || []; LN.rate = r.data.rate || 0.5;
    /* l'argent prêté arrive chez l'emprunteur */
    for (const l of LN.list) if (l.role === 'borrower' && l.to_take > 0) { const t = await api('POST', `/loans/${l.id}/take`).catch(() => null); if (t && t.ok) { S.gold += t.data.gold; money(); toast(__tt`🤝 ${l.other} t’a prêté ${fmtG(t.data.gold)} $ ! À rendre avant le ${new Date(l.due_at).toLocaleDateString()}`, '#7ee0a1'); l.to_take = 0; } }
    /* les intérêts de retard sont pris sur le compte de l'emprunteur */
    for (const l of LN.list) if (l.role === 'borrower' && l.interest_due > 0) { const n = Math.min(l.interest_due, Math.floor(S.gold)); if (n <= 0) continue; const t = await api('POST', `/loans/${l.id}/interest`, {amount: n}).catch(() => null); if (t && t.ok && t.data.paid > 0) { S.gold -= t.data.paid; money(); toast(__tt`⏰ Prêt de ${l.other} en retard : ${fmtG(t.data.paid)} $ d’intérêts pris sur ton compte`, '#ff9a8b'); l.interest_due -= t.data.paid; } }
    /* le prêteur reçoit les remboursements et les intérêts */
    if (LN.list.some(l => l.role === 'lender' && l.pending > 0)) { const t = await api('POST', '/loans/claim').catch(() => null); if (t && t.ok && t.data.gold > 0) { S.gold += t.data.gold; money(); toast(__tt`💰 +${fmtG(t.data.gold)} $ de tes prêts (remboursements et intérêts)`, '#ffc933'); LN.list.forEach(l => { l.pending = 0; }); } }
    LN.list.forEach(l => { if (l.role === 'lender' && l.status === 'asked' && !LN.told.has(l.id)) { LN.told.add(l.id); if (!quiet) toast(__tt`🤝 ${l.other} te demande un prêt de ${fmtG(l.amount)} $ : /prets`, '#ffc933'); } });
    if (panelOpen === 'l56') renderPanel();
    return LN.list;
  }
  /* 2.224 : le prêteur choisit la date limite (champ date et heure, à l'heure de l'appareil) */
  const dtLocal = ms => { const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
  const dueTxt = l => l.due_at ? new Date(l.due_at).toLocaleString() : '';
  PANELS.l56 = {
    title: () => __t('🤝 Prêts entre joueurs'),
    html: () => {
      if (!online()) return needAcc();
      if (!LN.list) { lnLoad(); return `<small>${__t('Chargement…')}</small>`; }
      let h = item(__t('Comment ça marche'), __tt`Demande de l’argent à un joueur. S’il accepte, c’est lui qui choisit la <b>date limite</b> pour le rendre, et l’argent arrive sur ton compte. Rends-le avant cette date : après, <b>${LN.rate} %</b> de la somme prêtée est pris chaque jour sur ton compte et donné au prêteur, jusqu’à ce que tu aies tout rendu.`);
      h += `<div class="item"><b>${__t('Demander un prêt')}</b><div class="row" style="gap:6px;flex-wrap:wrap;align-items:flex-end">`
        + `<label style="display:flex;flex-direction:column"><small>${__t('À qui')}</small><input id="l56who" maxlength="32" value="${esc(LN.who)}" style="${inp};width:140px"></label>`
        + `<label style="display:flex;flex-direction:column"><small>${__t('Combien ($)')}</small><input id="l56amt" type="number" min="1" value="1000" style="${inp};width:120px"></label>`
        + btn('l56ask2', __t('Demander'), LN.busy ? ' disabled' : '', 'green') + '</div></div>';
      const L = LN.list;
      if (!L.length) return h + item(__t('Aucun prêt'), __t('Tu n’as ni prêté ni emprunté pour le moment.'));
      L.forEach(l => {
        const late = l.due_at && Date.now() > l.due_at && l.status === 'active';
        const st = {asked: __t('en attente'), active: late ? __t('⏰ en retard') : __t('en cours'), done: __t('✅ remboursé'), refused: __t('refusé'), cancelled: __t('annulé')}[l.status] || l.status;
        let s = `${__tt`Somme : <b>${fmtG(l.amount)} $</b>`}${l.status !== 'asked' && l.days ? ' · ' + __tt`${l.days} jour(s)` : ''} · ${st}`;
        if (l.status === 'active' || l.status === 'done') s += `<br>${__tt`Rendu : ${fmtG(l.repaid)} $ · reste ${fmtG(l.owed)} $`}${l.due_at ? ' · ' + __tt`date limite : ${dueTxt(l)}` : ''}`;
        if (l.interest_total > 0) s += `<br>${__tt`Intérêts de retard : ${fmtG(l.interest_total)} $ (${fmtG(l.per_day)} $ par jour)`}`;
        let act = '';
        if (l.role === 'lender' && l.status === 'asked') act = `<label style="display:flex;flex-direction:column"><small>${__t('Date limite pour te rendre l’argent')}</small><input id="l56due${l.id}" type="datetime-local" value="${dtLocal(Date.now() + 7 * 864e5)}" min="${dtLocal(Date.now() + 3600e3)}" max="${dtLocal(Date.now() + 60 * 864e5)}" style="${inp}"></label>` + btn('l56yes', __tt`✅ Prêter ${fmtG(l.amount)} $`, ` data-id="${l.id}" data-n="${l.amount}"`, 'green') + btn('l56no', __t('❌ Refuser'), ` data-id="${l.id}"`, 'alt');
        if (l.role === 'borrower' && l.status === 'asked') act = btn('l56cancel', __t('Annuler la demande'), ` data-id="${l.id}"`, 'alt');
        if (l.role === 'borrower' && l.status === 'active') act = `<input id="l56pay${l.id}" type="number" min="1" value="${Math.min(l.owed, Math.max(1, Math.floor(S.gold)))}" style="${inp};width:120px" aria-label="${__t('Somme à rendre')}">` + btn('l56pay', __t('Rendre'), ` data-id="${l.id}"`, 'green');
        h += `<div class="item"><b>${l.role === 'lender' ? __tt`🤝 Prêté à ${esc(l.other)}` : __tt`🤝 Emprunté à ${esc(l.other)}`}</b><small>${s}</small>${act ? `<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">${act}</div>` : ''}</div>`;
      });
      return h;
    }
  };
  ACTS.l56ask = b => { LN.who = b.dataset.k || ''; LN.list = null; openPanel('l56'); };
  ACTS.l56ask2 = async () => {
    const who = String(document.getElementById('l56who').value || '').trim(), amount = Math.floor(+document.getElementById('l56amt').value || 0);
    if (!who || amount < 1) { toast(__t('Écris un pseudo et une somme'), '#ff9a8b'); return; }
    LN.busy = true; renderPanel(); const r = await api('POST', '/loans', {pseudo: who, amount}).catch(() => null); LN.busy = false;
    if (r && r.ok) { toast(__tt`🤝 Demande envoyée à ${who}`, '#7ee0a1'); LN.who = ''; } else if (r) err(r);
    lnLoad(true);
  };
  ACTS.l56yes = async b => {
    const n = +b.dataset.n; if (S.gold < n) { toast(__t('Pas assez d’argent'), '#ff9a8b'); return; }
    const el = document.getElementById('l56due' + b.dataset.id), due = el && el.value ? new Date(el.value).getTime() : 0;
    if (!due || due < Date.now() + 3540e3 || due > Date.now() + 60 * 864e5 + 6e4) { toast(__t('Choisis la date limite de remboursement : entre 1 heure et 60 jours.'), '#ff9a8b'); return; }
    const r = await api('POST', `/loans/${+b.dataset.id}/answer`, {accept: true, due}).catch(() => null);
    if (r && r.ok) { S.gold -= r.data.pay; money(); sfx('coin', 0.3); toast(__tt`🤝 Tu as prêté ${fmtG(r.data.pay)} $`, '#7ee0a1'); } else if (r) err(r);
    lnLoad(true);
  };
  ACTS.l56no = async b => { const r = await api('POST', `/loans/${+b.dataset.id}/answer`, {accept: false}).catch(() => null); if (r && !r.ok) err(r); lnLoad(true); };
  ACTS.l56cancel = async b => { const r = await api('POST', `/loans/${+b.dataset.id}/cancel`).catch(() => null); if (r && !r.ok) err(r); lnLoad(true); };
  ACTS.l56pay = async b => {
    const id = +b.dataset.id, el = document.getElementById('l56pay' + id), n = Math.floor(+(el && el.value) || 0);
    if (n < 1) return; if (S.gold < n) { toast(__t('Pas assez d’argent'), '#ff9a8b'); return; }
    const r = await api('POST', `/loans/${id}/repay`, {amount: n}).catch(() => null);
    if (r && r.ok) { S.gold -= r.data.paid; money(); sfx('coin', 0.3); toast(r.data.done ? __t('✅ Prêt entièrement remboursé !') : __tt`Tu as rendu ${fmtG(r.data.paid)} $`, '#7ee0a1'); } else if (r) err(r);
    lnLoad(true);
  };
  CMDS['/prets'] = () => { LN.list = null; openPanel('l56'); };
  CMDS['/pret'] = CMDS['/prets'];
  let lnT = 20;
  HOOK.tick.push(dt => { lnT -= dt; if (lnT > 0) return; lnT = 120; if (S && running && online()) lnLoad(false); });

  /* ---------------- 57 : coffre partagé ---------------- */
  const C = {who: '', items: null, busy: false};
  async function cLoad() { const r = await api('GET', '/coffre/' + encodeURIComponent(C.who)).catch(() => null); if (r && r.ok) C.items = r.data.items || []; else { C.items = []; if (r) C.err = apiError(r.data); } if (panelOpen === 'c57') renderPanel(); }
  PANELS.c57 = {
    title: () => __tt`📦 Coffre partagé avec ${esc(C.who)}`,
    html: () => {
      if (!online()) return needAcc();
      if (C.items == null) { cLoad(); return `<small>${__t('Chargement…')}</small>`; }
      if (C.err) return item(__t('Coffre fermé'), esc(C.err));
      let h = item(__t('Comment ça marche'), __tt`Ce coffre est à toi et à ${esc(C.who)} : ce que l’un y met, l’autre peut le prendre. 40 sortes d’objets au plus.`);
      h += C.items.length ? C.items.map(it => `<div class="item"><b>${it.qty > 1 ? fmt(it.qty) + ' × ' : ''}${esc(mkName(it.kind, it.key, it.level || 1))}</b><small>${__tt`Mis par ${esc(it.by || '?')}`}</small><div class="row" style="gap:6px;align-items:center"><input id="c57q_${esc(it.kind)}_${esc(it.key)}_${it.level}" type="number" min="1" max="${it.qty}" value="${it.qty}" style="${inp};width:90px" aria-label="${__t('Quantité')}">${btn('c57take', __t('Prendre'), ` data-k="${esc(it.kind)}" data-key="${esc(it.key)}" data-l="${it.level || 1}"`, 'green')}</div></div>`).join('')
        : item(__t('Le coffre est vide'), __t('Mets-y un objet ci-dessous.'));
      const mine = mkSellable();
      if (mine.length) h += `<div class="item"><b>${__t('Mettre dans le coffre')}</b><select id="c57it" style="${inp}">${mine.map(it => `<option value="${it.kind}|${esc(it.key)}|${it.lvl}">${esc(mkName(it.kind, it.key, it.lvl))} (${it.have})</option>`).join('')}</select><div class="row" style="gap:6px;align-items:center;margin-top:6px"><input id="c57n" type="number" min="1" value="1" style="${inp};width:90px" aria-label="${__t('Quantité')}">${btn('c57put', __t('Mettre'), C.busy ? ' disabled' : '', 'green')}</div></div>`;
      return h;
    }
  };
  ACTS.c57open = b => { C.who = b.dataset.k || ''; C.items = null; C.err = null; openPanel('c57'); };
  ACTS.c57put = async () => {
    const [kind, key, l] = String(document.getElementById('c57it').value).split('|'), lvl = +l || 1, n = Math.max(1, Math.floor(+document.getElementById('c57n').value || 1));
    if (mkHave(kind, key, lvl) < n) { toast(__t('Tu n’en as pas assez'), '#ff9a8b'); return; }
    if (!mkTake(kind, key, lvl, n)) return;
    C.busy = true; renderPanel();
    const r = await api('POST', '/coffre/' + encodeURIComponent(C.who) + '/put', {kind, key, level: lvl, qty: n, label: mkName(kind, key, lvl)}).catch(() => null); C.busy = false;
    if (r && r.ok) { C.items = r.data.items; persist(); sfx('item', 0.3); toast(__t('📦 Mis dans le coffre partagé'), '#7ee0a1'); }
    else { mkGive(kind, key, lvl, n); if (r) err(r); }
    persist(); renderPanel();
  };
  ACTS.c57take = async b => {
    const kind = b.dataset.k, key = b.dataset.key, lvl = +b.dataset.l || 1, el = document.getElementById(`c57q_${kind}_${key}_${lvl}`), n = Math.max(1, Math.floor(+(el && el.value) || 1));
    const r = await api('POST', '/coffre/' + encodeURIComponent(C.who) + '/take', {kind, key, level: lvl, qty: n}).catch(() => null);
    if (r && r.ok) { if (r.data.taken > 0) { mkGive(kind, key, lvl, r.data.taken); persist(); sfx('item', 0.3); toast(__tt`📦 Tu as pris ${r.data.taken} × ${mkName(kind, key, lvl)}`, '#7ee0a1'); } C.items = r.data.items; } else if (r) err(r);
    renderPanel();
  };
  CMDS['/coffrepartage'] = a => { if (!a) { toast(__t('Écris : /coffrepartage Pseudo (un ami)'), '#ff9a8b'); return; } C.who = String(a).trim(); C.items = null; C.err = null; openPanel('c57'); };

  if (typeof ACTIVITIES !== 'undefined') ACTIVITIES.push(['🟢 Mon statut', '/statut'], ['💬 Messages rapides', '/messagesrapides'], ['🤝 Prêts', '/prets'], ['🚩 Signaler un joueur', '/signaler']);
})();
