/* Module Social : courrier, hôtel des ventes, concours de maisons et de compagnons, duels amicaux */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const field = (id, label, attrs, val) => `<div class="field"><label for="${id}">${label}</label><input id="${id}" ${attrs || ''} value="${esc(val == null ? '' : val)}"></div>`;
  const val = id => { const el = document.getElementById(id); return el ? el.value : ''; };
  const needAccount = () => { if (online && account) return true; toast('Il faut un compte en ligne pour ça', '#ff9a8b'); sfx('error', 0.2); return false; };
  const fail = r => { toast(apiError(r.data) || 'Oups, ça n’a pas marché', '#ff9a8b'); sfx('error', 0.2); };
  const net = () => toast('Pas de connexion au serveur', '#ff9a8b');
  const refresh = name => { if (panelOpen === name) renderPanel(); };
  const so = () => { S.social = Object.assign({lastMail: 0, duelSeen: 0}, S.social || {}); return S.social; };
  SAVE_MAPS.push('social');

  /* ================= Objets qu'on peut envoyer ou vendre (un autre module peut en ajouter : window.SOCIAL_KINDS.card = {...}) ================= */
  const gk = k => String(k || '').replace(/_dore$/, '');
  const KINDS = window.SOCIAL_KINDS = window.SOCIAL_KINDS || {};
  KINDS.potion = {ico: '🧪', list: () => [{key: 'potion', n: S.inv.potion || 0}], take: (k, n) => { S.inv.potion -= n; }};
  KINDS.mpotion = {ico: '🔷', list: () => [{key: 'mpotion', n: S.inv.mpotion || 0}], take: (k, n) => { S.inv.mpotion -= n; }};
  KINDS.ore = {ico: '⛏️', list: () => Object.keys(S.ores || {}).map(key => ({key, n: S.ores[key] || 0})), take: (k, n) => { S.ores[k] -= n; }};
  KINDS.fish = {ico: '🐟', list: () => Object.keys(S.fish || {}).map(fk => ({key: fk.endsWith('*') ? fk.slice(0, -1) + '_dore' : fk, n: S.fish[fk] || 0})),
    take: (k, n) => { const fk = /_dore$/.test(k) ? gk(k) + '*' : k; S.fish[fk] -= n; if (S.fish[fk] <= 0) delete S.fish[fk]; }};
  KINDS.egg = {ico: '🥚', list: () => { const c = {}; (S.eggs || []).forEach(e => { const k = e.u + (e.gold ? '_dore' : ''); c[k] = (c[k] || 0) + 1; }); return Object.keys(c).map(key => ({key, n: c[key]})); },
    take: (k, n) => { for (let i = 0; i < n; i++) { const j = S.eggs.findIndex(e => e.u + (e.gold ? '_dore' : '') === k); if (j >= 0) S.eggs.splice(j, 1); } }};
  /* 2.203 : montures et compagnons, avec leur niveau : clé « espèce(_dore)(_nuit)*niveau » */
  const splitLv = k => { const i = String(k).lastIndexOf('*'); return i < 0 ? [String(k), 1] : [String(k).slice(0, i), Math.max(1, +String(k).slice(i + 1) || 1)]; };
  const groupLv = (list, keyOf, lvOf) => { const c = {}; list.forEach(x => { const k = keyOf(x) + '*' + lvOf(x); c[k] = (c[k] || 0) + 1; }); return Object.keys(c).map(key => ({key, n: c[key]})); };
  KINDS.mount = {ico: '🐾', list: () => groupLv(allMounts().filter(o => MOUNTS[o.m.type]).map(o => o.m), mountKey, mountNiv),
    take: (k, n) => { const [vk, lv] = splitLv(k); mkTake('mount', vk, lv, n); }, give: (k, n) => { const [vk, lv] = splitLv(k); mkGive('mount', vk, lv, n); }, name: k => { const [vk, lv] = splitLv(k); return mkName('mount', vk, lv); }};
  KINDS.pet = {ico: '🐶', list: () => groupLv(S.pets || [], petKey, petLv),
    take: (k, n) => { const [vk, lv] = splitLv(k); mkTake('pet', vk, lv, n); }, give: (k, n) => { const [vk, lv] = splitLv(k); mkGive('pet', vk, lv, n); }, name: k => { const [vk, lv] = splitLv(k); return mkName('pet', vk, lv); }};
  const kindOf = kind => KINDS[kind];
  const itName = (kind, key) => { const K = kindOf(kind); return K && K.name ? K.name(key) : mkName(kind, key, 1); };
  /* le vrai nom de l'objet, jamais celui écrit par le vendeur (sinon il vendrait du bois sous le nom d'une épée) */
  const itReal = it => { let n = ''; try { n = itName(it.kind, it.key); } catch (e) { void e; } return n && n !== it.key ? n : it.label || it.key; };
  const itIco = kind => (kindOf(kind) || {}).ico || '🎁';
  const have = (kind, key) => { const K = kindOf(kind); if (!K) return 0; const f = K.list().find(x => x.key === key); return f ? f.n : 0; };
  const takeItem = (kind, key, n) => { const K = kindOf(kind); if (!K || have(kind, key) < n) return false; K.take(key, n); return true; };
  const giveItem = (kind, key, n) => { const K = kindOf(kind); if (K && K.give) K.give(key, n); else mkGive(kind, key, 1, n); };
  const myItems = () => Object.keys(KINDS).flatMap(kind => KINDS[kind].list().filter(x => x.n > 0).map(x => ({kind, key: x.key, n: x.n})));
  const itemTxt = it => `${itIco(it.kind)} ${esc(itReal(it))} ×${fmt(it.qty)}`;
  /* une grille pour choisir un objet : data-k = kind|key */
  const pickGrid = (act, chosen) => {
    const L = myItems(); if (!L.length) return item('Rien à choisir', 'Tu n’as pas de potions, minerais, poissons, œufs, montures ou compagnons.');
    return `<div class="bgrid">${L.map(x => btn(act, `${itIco(x.kind)} ${esc(itName(x.kind, x.key))} (${fmt(x.n)})`, ` data-k="${x.kind}|${esc(x.key)}"`, chosen === x.kind + '|' + x.key ? 'green' : 'alt')).join('')}</div>`;
  };

  /* ================= 16. COURRIER ================= */
  const M = {mails: [], unread: 0, loaded: false, busy: false, tab: 'boite', draft: {to: '', text: '', gold: '', items: [], wrap: null}, known: -1, open: 0};
  const mailBtn = () => { const b = document.getElementById('bMail'); if (b) b.textContent = '📬 ' + __t('Courrier') + (M.unread ? ` (${M.unread})` : ''); }; /* 2.200 : le bouton du menu montre les lettres non lues */
  const mailSet = d => { M.mails = d.mails || []; M.unread = d.unread || 0; M.loaded = true; if (d.last > so().lastMail) so().lastMail = d.last; mailBtn(); };
  function mailLoad(quiet) {
    if (!(online && account)) return;
    api('GET', '/mail').then(r => {
      if (!r.ok) return; const last = r.data.last || 0;
      if (quiet && M.known >= 0 && last > M.known) { toast('📬 Nouveau courrier ! Tape /courrier', '#ffc933'); sfx('item', 0.15); }
      else if (quiet && M.known < 0 && r.data.unread > 0) toast(`📬 Tu as ${r.data.unread} courrier${r.data.unread > 1 ? 's' : ''} non lu${r.data.unread > 1 ? 's' : ''} (/courrier)`, '#ffc933');
      M.known = last; mailSet(r.data); refresh('social_courrier');
    }).catch(() => {});
  }
  const keepDraft = () => { if (M.tab !== 'ecrire' || panelOpen !== 'social_courrier') return; const D = M.draft; D.to = val('socTo') || D.to; D.text = val('socText'); D.gold = val('socGold'); };
  PANELS.social_courrier = {
    title: () => `📬 Courrier${M.unread ? ` (${M.unread})` : ''}`,
    html: () => {
      if (!(online && account)) return item('Il faut un compte', 'Le courrier marche avec un compte en ligne : connecte-toi pour écrire à tes amis.');
      let h = row(btn('social_mtab', '📥 Ma boîte', ' data-k="boite"', M.tab === 'boite' ? '' : 'alt') + btn('social_mtab', '📤 Envoyés', ' data-k="envoyes"', M.tab === 'envoyes' ? '' : 'alt') + btn('social_mtab', '✏️ Écrire', ' data-k="ecrire"', M.tab === 'ecrire' ? '' : 'alt'));
      if (M.tab === 'envoyes') return h + sentHtml();
      if (M.tab === 'ecrire') {
        const D = M.draft;
        h += item('Écrire une lettre', 'Ton ami la recevra même s’il n’est pas connecté. Tu peux ajouter de l’argent et des objets (5 au maximum).');
        h += field('socTo', 'Pseudo de ton ami', 'maxlength="40"', D.to);
        h += `<div class="field"><label for="socText">Ta lettre (200 lettres au maximum)</label><textarea id="socText" maxlength="200" rows="3" style="width:100%;border:3px solid var(--ink);border-radius:10px;font:inherit;padding:6px">${esc(D.text)}</textarea></div>`;
        h += field('socGold', `Argent à envoyer (tu as ${fmt(S.gold)} $)`, 'type="number" min="0" step="1"', D.gold);
        h += item('Objets joints', D.items.length ? D.items.map((it, i) => `${itemTxt(it)} ${btn('social_munpick', '✖', ` data-k="${i}"`, 'red')}`).join('<br>') : 'Aucun. Clique sur un objet ci-dessous pour en ajouter un.');
        if (D.items.length < 5) h += `<div class="field"><label for="socQty">Combien ?</label><input id="socQty" type="number" min="1" value="1"></div>` + pickGrid('social_mpick');
        /* 2.249 : cadeau surprise emballé : papier et ruban au choix, ton ami secoue la boîte pour deviner */
        if (D.items.length || D.wrap || +D.gold > 0) h += item('🎁 Cadeau surprise', D.wrap ? 'Le contenu reste secret : ton ami peut secouer la boîte et deviner avant de l’ouvrir.' : 'Emballe ton cadeau : ton ami ne verra pas ce qu’il y a dedans.') + (D.wrap ? `<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">${boxSvg(D.wrap, 90)}<div style="flex:1;min-width:200px"><small>Papier</small>${window.NX.swatch('social_mpaper', D.wrap.paper)}<small>Ruban</small>${window.NX.swatch('social_mribbon', D.wrap.ribbon)}</div></div>` : '') + row(btn('social_mwrap', D.wrap ? 'Ne pas emballer' : '🎀 Emballer', '', D.wrap ? 'alt' : 'green'));
        return h + row(btn('social_msend', D.wrap ? '🎁 Envoyer le cadeau' : '📨 Envoyer', '', 'green'));
      }
      if (!M.loaded) return h + item('Chargement…', 'Un instant.');
      if (!M.mails.length) return h + item('Ta boîte est vide', 'Personne ne t’a encore écrit. Écris le premier !');
      return h + M.mails.map(m => {
        const stuff = (m.gold ? `💰 ${fmt(m.gold)} $` : '') + (m.items || []).map(it => ' · ' + itemTxt(it)).join('');
        const full = m.gold > 0 || (m.items || []).length > 0;
        const opened = M.open === m.id;
        if (m.wrap && m.wrap.shut) { const w = m.wrap; return `<div class="item" style="background:#fff0fb"><b>🎁 Cadeau surprise de ${esc(m.from)}</b><small>${esc(m.text || '')}</small><div id="socbox${m.id}" style="width:120px;margin:4px auto">${boxSvg(w, 120)}</div>${w.guess ? `<small>${w.right ? '🎉 Bien deviné !' : '🙈 Raté, ce n’est pas ça !'} Tu as dit : ${GUESS[w.guess] || ''}</small>` : SHOOK[m.id] ? `<small>${HINT[w.sound] || HINT.leger}<br>À ton avis, c’est quoi ?</small>` + row(Object.entries(GUESS).map(([k, n]) => btn('social_mguess', n, ` data-k="${m.id}" data-n="${k}"`, 'alt')).join('')) : ''}` + row(btn('social_mshake', '📦 Secouer', ` data-k="${m.id}" data-n="${esc(w.sound || '')}"`) + btn('social_mclaim', '🎀 Ouvrir', ` data-k="${m.id}"`, 'green')) + '</div>'; }
        return `<div class="item" style="${m.read ? '' : 'background:#fff7d6'}"><b>${m.read ? '' : '🆕 '}${m.system ? '🏛️ ' : '✉️ '}${esc(m.from)}</b><small>${opened || m.text.length < 60 ? esc(m.text) : esc(m.text.slice(0, 60)) + '…'}${stuff ? '<br>' + stuff : ''}${m.claimed ? ' (récupéré)' : ''}</small>`
          + row((!m.read || (!opened && m.text.length >= 60) ? btn('social_mread', '📖 Lire', ` data-k="${m.id}"`, 'alt') : '') + (full && !m.claimed ? btn('social_mclaim', '🎁 Récupérer', ` data-k="${m.id}"`, 'green') : '')
            + (!m.system ? btn('social_mreply', '↩️ Répondre', ` data-k="${esc(m.from)}"`, 'alt') : '') + (!full || m.claimed ? btn('social_mdel', '🗑️', ` data-k="${m.id}"`, 'red') : '')) + '</div>';
      }).join('');
    }
  };
  const GUESS = {gold: '💰 De l’argent', potion: '🧪 Une potion', mpotion: '🔷 Du mana', ore: '⛏️ Un minerai', fish: '🐟 Un poisson', egg: '🥚 Un œuf', card: '🃏 Une carte', mount: '🐾 Une monture', pet: '🐶 Un compagnon'}, HINT = {tinte: '🔔 Ça tinte : cling, cling !', glouglou: '💧 Ça fait glou-glou…', vivant: '👀 Oh ! Quelque chose a bougé dedans !', leger: '🍃 C’est tout léger, on n’entend presque rien.'}, SHOOK = {};
  const boxSvg = (w, s) => { const p = window.K2.pal[w.paper] || '#e53935', r = window.K2.pal[w.ribbon] || '#ffc933'; return `<svg viewBox="0 0 100 100" width="${s}" height="${s}" aria-hidden="true"><rect x="12" y="38" width="76" height="54" rx="5" fill="${p}" stroke="#1d2340" stroke-width="3"/><rect x="7" y="26" width="86" height="17" rx="4" fill="${p}" stroke="#1d2340" stroke-width="3"/><rect x="43" y="26" width="14" height="66" fill="${r}"/><path d="M50 26C30 2 14 14 24 24c6 5 18 3 26 2 8 1 20 3 26-2C86 14 70 2 50 26z" fill="${r}" stroke="#1d2340" stroke-width="3"/></svg>`; };
  ACTS.social_mwrap = () => { keepDraft(); M.draft.wrap = M.draft.wrap ? null : {paper: 3, ribbon: 5}; renderPanel(); }; ACTS.social_mpaper = b => { keepDraft(); if (M.draft.wrap) M.draft.wrap.paper = +b.dataset.k; renderPanel(); }; ACTS.social_mribbon = b => { keepDraft(); if (M.draft.wrap) M.draft.wrap.ribbon = +b.dataset.k; renderPanel(); };
  ACTS.social_mshake = b => { const id = +b.dataset.k, k = b.dataset.n; SHOOK[id] = 1; renderPanel(); const el = document.getElementById('socbox' + id); if (el && el.animate) el.animate([0, -14, 13, -11, 9, -5, 0].map(a => ({transform: `rotate(${a}deg) translateX(${a / 2}px)`})), {duration: 700}); [0, 0.14, 0.3, 0.44].forEach((t, i) => { if (k === 'tinte') tone(1500 + i * 190, 0.12, {type: 'triangle', vol: 0.08, at: t}); else if (k === 'glouglou') tone(240 - i * 25, 0.13, {type: 'sine', slide: 420, vol: 0.12, at: t}); else if (k === 'vivant') tone(520 + (i % 2) * 260, 0.09, {type: 'square', slide: 700, vol: 0.05, at: t}); else noise(0.05, {type: 'highpass', freq: 3000, vol: 0.05, at: t}); }); };
  ACTS.social_mguess = b => { if (M.busy) return; M.busy = true; api('POST', `/mail/${+b.dataset.k}/guess`, {kind: b.dataset.n}).then(r => { if (!r.ok) { fail(r); return; } toast(r.data.right ? '🎉 Bien deviné !' : '🙈 Raté ! Ouvre-le pour savoir', r.data.right ? '#7ee0a1' : '#ff9a8b'); if (r.data.right) sfx('level', 0.2); mailLoad(); }).catch(net).finally(() => { M.busy = false; }); };
  ACTS.social_mtab = b => { keepDraft(); M.tab = b.dataset.k; if (M.tab === 'boite') mailLoad(); if (M.tab === 'envoyes') sentLoad(); renderPanel(); };
  /* 2.201 : « Envoyés » : mes lettres déjà envoyées et leur état (pas encore lue, lue, cadeau récupéré, jetée) */
  const SENT = {list: [], loaded: false};
  const when = s => { const d = new Date(String(s || '').replace(' ', 'T') + (/[zZ+]/.test(String(s || '').slice(10)) ? '' : 'Z')); return isNaN(d) ? '' : d.toLocaleString(undefined, {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}); };
  function sentLoad() { if (!(online && account)) return; api('GET', '/mail/sent').then(r => { if (!r.ok) return; SENT.list = r.data.sent || []; SENT.loaded = true; refresh('social_courrier'); }).catch(() => {}); }
  function sentState(m) {
    const full = m.gold > 0 || (m.items || []).length > 0, out = [];
    out.push(m.read ? `👁️ Lue${m.read_at ? ' le ' + when(m.read_at) : ''}` : '📪 Pas encore lue');
    if (full) out.push(m.claimed ? `🎁 Cadeau récupéré${m.claimed_at ? ' le ' + when(m.claimed_at) : ''}` : '🎁 Cadeau pas encore récupéré');
    if (m.deleted) out.push('🗑️ Jetée par ' + m.to);
    return out.join(' · ');
  }
  function sentHtml() {
    if (!SENT.loaded) return item('Chargement…', 'Un instant.');
    if (!SENT.list.length) return item('Tu n’as encore rien envoyé', 'Tes lettres envoyées s’affichent ici, avec leur état : pas encore lue, lue, cadeau récupéré…');
    return SENT.list.map(m => {
      const stuff = (m.gold ? `💰 ${fmt(m.gold)} $` : '') + (m.items || []).map(it => ' · ' + itemTxt(it)).join('');
      const bg = m.deleted ? '#f1f1f1' : m.read ? '#eafbe9' : '#fff7d6';
      return `<div class="item" style="background:${bg}"><b>📤 À ${esc(m.to)}</b><small>${esc(m.text || '(sans texte)')}${stuff ? '<br>' + stuff : ''}<br>Envoyée le ${when(m.at)}<br><b>${sentState(m)}</b></small>`
        + row(btn('social_mreply', '✏️ Réécrire', ` data-k="${esc(m.to)}"`, 'alt') + btn('social_mhide', '🗑️ Effacer', ` data-k="${m.id}"`, 'red')) + '</div>';
    }).join('');
  }
  ACTS.social_mhide = b => api('POST', `/mail/${+b.dataset.k}/hide`).then(r => { if (r.ok) { SENT.list = r.data.sent || []; renderPanel(); } else fail(r); }).catch(net);
  ACTS.social_mpick = b => {
    keepDraft(); const [kind, key] = b.dataset.k.split('|'), q = Math.max(1, Math.floor(+val('socQty') || 1)), D = M.draft;
    const already = D.items.filter(x => x.kind === kind && x.key === key).reduce((a, x) => a + x.qty, 0);
    if (have(kind, key) < already + q) { toast('Tu n’en as pas assez', '#ff9a8b'); return; }
    D.items.push({kind, key, qty: q, label: itName(kind, key)}); sfx('click', 0.1); renderPanel();
  };
  ACTS.social_munpick = b => { keepDraft(); M.draft.items.splice(+b.dataset.k, 1); renderPanel(); };
  ACTS.social_mreply = b => { M.tab = 'ecrire'; M.draft.to = b.dataset.k; renderPanel(); };
  ACTS.social_msend = () => {
    if (!needAccount() || M.busy) return; keepDraft(); const D = M.draft, gold = Math.max(0, Math.floor(+D.gold || 0));
    if (!D.to.trim()) { toast('Écris le pseudo de ton ami', '#ff9a8b'); return; }
    if (gold > S.gold) { toast(`Tu n’as que ${fmt(S.gold)} $`, '#ff9a8b'); return; }
    if (D.wrap && !gold && !D.items.length) { toast('Mets quelque chose dans le cadeau', '#ff9a8b'); return; }
    if (D.items.some(it => have(it.kind, it.key) < D.items.filter(x => x.kind === it.kind && x.key === it.key).reduce((a, x) => a + x.qty, 0))) { toast('Tu n’as plus certains objets', '#ff9a8b'); return; }
    M.busy = true;
    api('POST', '/mail', Object.assign({to: D.to.trim(), text: D.text, gold, items: D.items}, D.wrap ? {wrap: D.wrap} : {})).then(r => {
      if (!r.ok) { fail(r); return; }
      S.gold -= gold; if (!D.items.map(it => takeItem(it.kind, it.key, it.qty)).every(Boolean)) payLost();
      persist(); refreshHud(true); sfx('coin', 0.2); toast(D.wrap ? `🎁 Cadeau envoyé à ${r.data.to} !` : `📨 Lettre envoyée à ${r.data.to} !`, '#7ee0a1');
      M.draft = {to: '', text: '', gold: '', items: [], wrap: null}; M.tab = 'envoyes'; mailLoad(); sentLoad(); renderPanel(); /* 2.201 : on voit tout de suite la lettre dans « Envoyés » */
    }).catch(net).finally(() => { M.busy = false; });
  };
  ACTS.social_mread = b => { const id = +b.dataset.k; M.open = id; api('POST', `/mail/${id}/read`).then(r => { if (r.ok) { mailSet(r.data); renderPanel(); } }).catch(net); };
  ACTS.social_mdel = b => api('POST', `/mail/${+b.dataset.k}/delete`).then(r => { if (r.ok) { mailSet(r.data); renderPanel(); } else fail(r); }).catch(net);
  ACTS.social_mclaim = b => {
    if (M.busy) return; M.busy = true;
    api('POST', `/mail/${+b.dataset.k}/claim`).then(r => {
      if (!r.ok) { fail(r); return; }
      const g = r.data.gold || 0; S.gold += g; (r.data.items || []).forEach(it => giveItem(it.kind, it.key, it.qty));
      persist(); refreshHud(true); renderHotbar(); sfx('chest', 0.2);
      toast(`🎁 Récupéré : ${[g ? fmt(g) + ' $' : '', ...(r.data.items || []).map(it => `${itReal(it)} ×${it.qty}`)].filter(Boolean).join(', ')}`, '#7ee0a1');
      mailSet(r.data); renderPanel();
    }).catch(net).finally(() => { M.busy = false; });
  };
  const openMail = to => { if (!needAccount()) return; if (to) { M.tab = 'ecrire'; M.draft.to = to; } openPanel('social_courrier'); mailLoad(); };
  CMDS['/courrier'] = rest => openMail((rest || '').trim());
  window.K2_CADEAU = (to, it) => { if (!needAccount()) return; if (it) M.draft.items = [it]; M.draft.wrap = M.draft.wrap || {paper: 3, ribbon: 5}; openMail(to || ' '); };
  CMDS['/lettre'] = rest => openMail((rest || '').trim());
  CMDS['/envoyes'] = () => { if (!needAccount()) return; M.tab = 'envoyes'; openPanel('social_courrier'); sentLoad(); mailLoad(); }; /* 2.201 */

  /* ================= 22. HÔTEL DES VENTES ================= */
  const A = {auctions: [], mine: [], bids: [], tab: 'tout', q: '', busy: false, sel: '', loaded: false, hours: 6};
  const left = ms => { const s = Math.max(0, Math.floor((ms - srvNow()) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return s <= 0 ? 'finie' : h ? `${h} h ${m} min` : `${m} min ${s % 60} s`; };
  const aSet = d => { A.auctions = d.auctions || []; A.mine = d.mine || []; A.bids = d.bids || []; A.loaded = true; };
  function aucLoad() { if (!(online && account)) return; api('GET', '/auctions' + (A.q ? '?q=' + encodeURIComponent(A.q) : '')).then(r => { if (r.ok) { aSet(r.data); refresh('social_encheres'); } }).catch(() => {}); }
  const aucRow = a => {
    const cur = a.bid ? `Meilleure offre : <b>${fmt(a.bid)} $</b> (${esc(a.bidder)}${a.leading ? ', c’est toi !' : ''})` : `Prix de départ : <b>${fmt(a.start)} $</b>`;
    const state = a.done ? (a.bid ? 'Vendu' : 'Pas d’offre : rendu au vendeur') : `Fin dans ${left(a.ends_at)}`;
    const can = !a.done && !a.mine && !a.leading && a.ends_at > srvNow();
    return `<div class="item"><b>${itIco(a.kind)} ${esc(itReal(a))} ×${fmt(a.qty)}</b><small>Vendu par ${esc(a.seller)} · ${cur} · ${state}</small>${can ? row(btn('social_abid', `🔨 Enchérir ${fmt(a.min)} $`, ` data-k="${a.id}" data-n="${a.min}"`, 'green')) : ''}</div>`;
  };
  PANELS.social_encheres = {
    title: () => '🔨 Hôtel des ventes',
    html: () => {
      if (!(online && account)) return item('Il faut un compte', 'L’hôtel des ventes marche avec un compte en ligne.');
      const tabs = [['tout', '🔎 Tout'], ['mine', '📦 Mes ventes'], ['bids', '🔨 Mes offres'], ['vendre', '➕ Vendre']];
      let h = row(tabs.map(([k, t]) => btn('social_atab', t, ` data-k="${k}"`, A.tab === k ? '' : 'alt')).join(''));
      if (A.tab === 'vendre') {
        h += item('Mettre un objet aux enchères', 'Choisis un objet, son prix de départ et la durée. Chaque offre doit être au moins 5 % plus haute que la précédente. À la fin, tu reçois l’argent par courrier ; sans offre, l’objet te revient.');
        h += pickGrid('social_apick', A.sel);
        h += field('socAQty', 'Combien ?', 'type="number" min="1"', 1) + field('socAPrice', 'Prix de départ ($)', 'type="number" min="1"', 100);
        h += row([1, 6, 24].map(n => btn('social_ahours', `⏱️ ${n} h`, ` data-k="${n}"`, A.hours === n ? '' : 'alt')).join(''));
        return h + row(btn('social_asell', '🔨 Mettre en vente', '', 'green'));
      }
      if (!A.loaded) return h + item('Chargement…', 'Un instant.');
      if (A.tab === 'tout') {
        h += `<div class="row" style="gap:6px"><input id="socAQ" placeholder="Chercher (fer, potion, pseudo…)" value="${esc(A.q)}" style="flex:1;height:38px;border:3px solid var(--ink);border-radius:10px;font:inherit;padding:0 8px">${btn('social_asearch', '🔎')}</div>`;
        const L = A.auctions.filter(a => !a.mine);
        return h + (L.length ? L.map(aucRow).join('') : item('Rien en vente', 'Personne ne vend ça pour l’instant. Reviens plus tard !'));
      }
      const L = A.tab === 'mine' ? A.mine : A.bids;
      return h + (L.length ? L.map(aucRow).join('') : item('Rien ici', A.tab === 'mine' ? 'Tu n’as encore rien mis en vente.' : 'Tu n’as encore fait aucune offre.'));
    }
  };
  ACTS.social_atab = b => { A.tab = b.dataset.k; aucLoad(); renderPanel(); };
  ACTS.social_asearch = () => { A.q = val('socAQ').trim(); aucLoad(); };
  ACTS.social_apick = b => { A.sel = b.dataset.k; renderPanel(); };
  ACTS.social_ahours = b => { const q = val('socAQty'), p = val('socAPrice'); A.hours = +b.dataset.k; renderPanel(); const eq = document.getElementById('socAQty'), ep = document.getElementById('socAPrice'); if (eq) eq.value = q; if (ep) ep.value = p; };
  ACTS.social_asell = () => {
    if (!needAccount() || A.busy) return;
    if (!A.sel) { toast('Choisis d’abord un objet', '#ff9a8b'); return; }
    const [kind, key] = A.sel.split('|'), qty = Math.max(1, Math.floor(+val('socAQty') || 1)), price = Math.max(1, Math.floor(+val('socAPrice') || 1));
    if (have(kind, key) < qty) { toast('Tu n’en as pas assez', '#ff9a8b'); return; }
    A.busy = true;
    api('POST', '/auctions', {kind, key, qty, label: itName(kind, key), price, hours: A.hours}).then(r => {
      if (!r.ok) { fail(r); return; }
      if (!takeItem(kind, key, qty)) payLost(); persist(); renderHotbar(); sfx('coin', 0.2);
      toast(`🔨 ${itName(kind, key)} ×${qty} est en vente pour ${A.hours} h !`, '#7ee0a1');
      aSet(r.data); A.sel = ''; A.tab = 'mine'; renderPanel();
    }).catch(net).finally(() => { A.busy = false; });
  };
  ACTS.social_abid = b => {
    if (!needAccount() || A.busy) return; const n = +b.dataset.n;
    if (S.gold < n) { toast(`Il te manque ${fmt(n - S.gold)} $`, '#ff9a8b'); sfx('error', 0.2); return; }
    A.busy = true;
    api('POST', `/auctions/${+b.dataset.k}/bid`, {amount: n}).then(r => {
      if (!r.ok) { fail(r); aucLoad(); return; }
      S.gold -= r.data.paid; persist(); refreshHud(true); sfx('coin', 0.2);
      toast(`🔨 Offre de ${fmt(r.data.paid)} $ faite ! Si quelqu’un propose plus, ton argent revient par courrier.`, '#7ee0a1');
      aSet(r.data); renderPanel();
    }).catch(net).finally(() => { A.busy = false; });
  };
  CMDS['/encheres'] = () => { if (!needAccount()) return; openPanel('social_encheres'); aucLoad(); };
  CMDS['/hoteldesventes'] = CMDS['/encheres'];

  /* ================= 17 + 19. CONCOURS DE MAISONS ET DE COMPAGNONS ================= */
  const C = {d: null, busy: false};
  const CAT = {maison: '🏠 maisons', compagnon: '🐾 compagnons'};
  function conLoad() { if (!(online && account)) return; api('GET', '/contest').then(r => { if (r.ok) { C.d = r.data; refresh('social_concours'); } }).catch(() => {}); }
  const visiting = () => typeof MP !== 'undefined' && MP.visit && isBasePlace(worldId) && !(MP.visit.vguest && !(W && W.interior)) ? MP.visit : null; /* 2.239 : pas de vote pour « la maison » sur l'île d'un village visité */
  const myPet = () => { const L = petsCur(); return L[0] || (S.pets || [])[0] || null; };
  PANELS.social_concours = {
    title: () => '🏆 Concours de la semaine',
    html: () => {
      if (!(online && account)) return item('Il faut un compte', 'Les concours marchent avec un compte en ligne.');
      const d = C.d; if (!d) return item('Chargement…', 'Un instant.');
      let h = item('Comment ça marche ?', 'Chaque semaine, vote pour la plus belle maison (en visitant la base d’un ami en multijoueur) et pour le plus beau compagnon. 1 vote par concours et par semaine. Les 3 premiers de la semaine gagnent 25 000, 15 000 et 10 000 $ !');
      (d.prizes || []).forEach(p => { h += `<div class="item" style="background:#fff7d6"><b>🎉 Tu es ${p.rank === 1 ? '1er' : p.rank + 'e'} du concours des ${CAT[p.category]} la semaine dernière !</b>${btn('social_cclaim', `🎁 Récupérer ${fmt(p.prize)} $`, ` data-k="${p.category}"`, 'green')}</div>`; });
      const v = visiting();
      h += `<div class="item"><b>🏠 Concours de maisons</b><small>${d.my_votes.maison ? `Tu as voté pour la maison de ${esc(d.my_votes.maison)} cette semaine.` : v ? `Tu es chez ${esc(v.pseudo)} : sa maison te plaît ?` : 'Visite la base d’un ami en multijoueur pour voter pour sa maison.'}</small>${v && !d.my_votes.maison ? btn('social_cvhouse', `❤️ Voter pour la maison de ${esc(v.pseudo)}`, '', 'green') : ''}</div>`;
      h += item('Classement des maisons', d.houses.length ? d.houses.map((x, i) => `${i + 1}. ${esc(x.pseudo)} : ${x.votes} vote${x.votes > 1 ? 's' : ''}`).join('<br>') : 'Pas encore de vote cette semaine.');
      const pt = myPet();
      h += `<div class="item"><b>🐾 Concours de compagnons</b><small>${d.entered ? 'Ton compagnon est inscrit cette semaine.' : 'Présente ton compagnon : les autres joueurs pourront voter pour lui.'}</small>${pt ? btn('social_center', d.entered ? `🔁 Présenter ${esc(pt.name)} à la place` : `🐾 Présenter ${esc(pt.name)}`, '', 'green') : '<small> Tu n’as pas encore de compagnon.</small>'}</div>`;
      h += (d.pets || []).map(e => `<div class="item"><b>${e.pet.gold ? '✨ ' : ''}${esc(e.pet.name)} (${esc(e.pet.species || '')}, niv ${e.pet.lvl})</b><small>À ${esc(e.pseudo)} · ${e.votes} vote${e.votes > 1 ? 's' : ''}</small>${!e.mine && !d.my_votes.compagnon ? btn('social_cvpet', '❤️ Voter', ` data-k="${esc(e.pseudo)}"`, 'green') : ''}${d.my_votes.compagnon === e.pseudo ? '<small> ❤️ ton vote</small>' : ''}</div>`).join('') || item('Aucun compagnon inscrit', 'Sois le premier à présenter le tien !');
      const lw = d.last_week || {};
      if ((lw.maison || []).length || (lw.compagnon || []).length) h += item('🏅 Gagnants de la semaine dernière', ['maison', 'compagnon'].map(c => `${CAT[c]} : ${(lw[c] || []).map((x, i) => `${['🥇', '🥈', '🥉'][i]} ${esc(x.pseudo)}`).join(' ') || '—'}`).join('<br>'));
      return h;
    }
  };
  const conVote = (category, target) => {
    if (!needAccount() || C.busy) return; C.busy = true;
    api('POST', '/contest/vote', {category, target}).then(r => { if (!r.ok) { fail(r); return; } C.d = r.data; sfx('magic', 0.15); toast(`❤️ Merci pour ton vote pour ${target} !`, '#7ee0a1'); refresh('social_concours'); }).catch(net).finally(() => { C.busy = false; });
  };
  ACTS.social_cvhouse = () => { const v = visiting(); if (v) conVote('maison', v.pseudo); };
  ACTS.social_cvpet = b => conVote('compagnon', b.dataset.k);
  ACTS.social_center = () => {
    const pt = myPet(); if (!pt || !needAccount()) return;
    api('POST', '/contest/pet', {name: String(pt.name || '').slice(0, 24) || petSpecies(pt).name, u: pt.u, species: PET_UNI[pt.u] ? PET_UNI[pt.u][1] : '', gold: !!pt.gold, lvl: Math.max(1, Math.floor(pt.lvl || 1))})
      .then(r => { if (!r.ok) { fail(r); return; } C.d = r.data; sfx('tame', 0.15); toast(`🐾 ${pt.name} participe au concours de la semaine !`, '#7ee0a1'); refresh('social_concours'); }).catch(net);
  };
  ACTS.social_cclaim = b => {
    if (C.busy) return; C.busy = true;
    api('POST', '/contest/claim', {category: b.dataset.k}).then(r => {
      if (!r.ok) { fail(r); return; }
      if (r.data.gold) { S.gold += r.data.gold; persist(); refreshHud(true); sfx('coin', 0.3); toast(`🏆 Prix du concours : +${fmt(r.data.gold)} $ !`, '#ffd84a'); }
      C.d = r.data; refresh('social_concours');
    }).catch(net).finally(() => { C.busy = false; });
  };
  CMDS['/concours'] = () => { if (!needAccount()) return; openPanel('social_concours'); conLoad(); };
  CMDS['/votemaison'] = () => {
    const v = visiting(); if (!v) { toast('Va d’abord visiter la base d’un ami (multijoueur)', '#ff9a8b'); return; }
    conVote('maison', v.pseudo);
  };
  /* chez un ami : un panneau « Voter pour cette maison » près de l'arrivée */
  HOOK.world.push(() => {
    setTimeout(() => {
      const v = visiting(); if (!v || !player) return;
      /* 2.238 : dans une maison, le panneau est posé dans la pièce, entre la porte et le centre (avant : parfois derrière le mur) */
      let x = player.pos.x + 2.5, z = player.pos.z + 1.5;
      if (W && W.interior) { const d = Math.max(1, Math.hypot(player.pos.x, player.pos.z)), ux = -player.pos.x / d, uz = -player.pos.z / d, m = Math.min(2.2, d * 0.6); x = player.pos.x + ux * m - uz * 1.3; z = player.pos.z + uz * m + ux * 1.3; }
      const sign = new THREE.Group();
      const post = B(0.15, 1.4, 0.15, 0x8a5a2b); post.position.y = 0.7; sign.add(post);
      const board = B(1.1, 0.6, 0.1, 0xffd84a); board.position.y = 1.5; sign.add(board);
      sign.position.set(x, hAt(x, z), z); worldGroup.add(sign); addLabel(sign, 2.2, '🏆 Concours', 'portal');
      interactables.push({pos: new THREE.Vector3(x, 0, z), r: 2.5, label: `Voter pour la maison de ${v.pseudo} (touche E)`, action: () => { openPanel('social_concours'); conLoad(); }});
    }, 1200);
  });

  /* ================= 15. DUELS AMICAUX ================= */
  /* Comment ça marche : on réutilise la détection des coups de l'arène (mêmes portées et angles que contre les autres joueurs).
     Chaque coup sur ton adversaire envoie au serveur un pourcentage de sa vie (dégâts / sa vie max, 25 % au plus).
     Le serveur garde la vie des deux joueurs et refuse plus de 4 coups par seconde. Personne ne perd de vraie vie. */
  const D = {d: null, t: 0, lastHit: 0, poll: 0, hud: null, busy: false};
  const duelOn = () => D.d && D.d.status === 'fighting';
  function duelHud() {
    let el = D.hud;
    const show = D.d && (D.d.status === 'fighting' || D.d.status === 'done');
    if (!show) { if (el) el.style.display = 'none'; return; }
    if (!el) { el = D.hud = document.createElement('div'); el.style.cssText = 'position:fixed;top:70px;left:50%;transform:translateX(-50%);z-index:40;background:rgba(20,16,40,.85);color:#fff;border-radius:12px;padding:8px 12px;font:600 13px system-ui;min-width:240px;pointer-events:none'; document.body.appendChild(el); }
    const d = D.d, bar = (name, hp, col) => `<div style="display:flex;align-items:center;gap:6px;margin:2px 0"><span style="width:90px;overflow:hidden;white-space:nowrap">${esc(name)}</span><div style="flex:1;height:10px;background:#443;border-radius:6px;overflow:hidden"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, hp))}%;background:${col}"></i></div><span>${Math.round(hp)} %</span></div>`;
    const end = d.status === 'done' ? `<div style="text-align:center">${d.winner === 'me' ? '🏆 Tu as gagné le duel !' : d.winner === 'foe' ? `${esc(d.foe)} a gagné` : 'Égalité !'}</div>` : `<div style="text-align:center">⚔️ ${'Duel amical'}${d.ends_at ? ' · ' + Math.max(0, Math.ceil((d.ends_at - srvNow()) / 1000)) + ' s' : ''}</div>`;
    el.innerHTML = end + bar('Toi', d.me_hp, '#7ee0a1') + bar(d.foe, d.foe_hp, '#ff6b6b'); el.style.display = 'block';
  }
  function duelSet(d) {
    const was = D.d; D.d = d || null;
    if (d && d.status === 'pending' && !d.challenger && (!was || was.id !== d.id)) {
      toast(`⚔️ ${d.foe} te défie en duel amical ! (/duel pour répondre)`, '#ffc933'); sfx('special', 0.2);
      if (!panelOpen) openPanel('social_duel');
    }
    if (d && d.status === 'fighting' && (!was || was.status !== 'fighting')) { toast(`⚔️ Duel contre ${d.foe} : tape-le ! Personne ne perd rien.`, '#ffc933'); sfx('special', 0.2); }
    if (d && d.status === 'done' && so().duelSeen !== d.id) {
      so().duelSeen = d.id;
      if (d.winner === 'me') { S.duels = (S.duels || 0) + 1; toast(`🏆 Tu as gagné le duel contre ${d.foe} ! (${S.duels} victoire${S.duels > 1 ? 's' : ''})`, '#ffd84a'); sfx('level', 0.2); achCheck(); }
      else if (d.winner === 'foe') toast(`${d.foe} a gagné le duel. Bien joué quand même !`, '#c9bfff');
      else toast('Le duel est fini : égalité !', '#c9bfff');
      persist();
    }
    if (d && (d.status === 'refused' || d.status === 'expired') && was && was.id === d.id && was.status === 'pending') toast(d.challenger ? `${d.foe} ne veut pas se battre maintenant` : 'Le défi est annulé', '#c9bfff');
    duelHud(); refresh('social_duel');
  }
  const duelLoad = () => { if (!(online && account)) return; api('GET', '/duel').then(r => { if (r.ok) duelSet(r.data.duel); }).catch(() => {}); };
  function duelSendHit(R, dmg) {
    const now = performance.now(); if (now - D.lastHit < 260 || D.busy) return; D.lastHit = now;
    const pct = Math.max(0.1, Math.min(25, 100 * (dmg === Infinity ? 1e9 : dmg) / Math.max(1, R.p.max || 100)));
    dmgNum(R.root.position, Math.round(pct) + ' %', '#ffe27a', 2.4); sparks(R.root.position.clone().setY(1.2), 0xffe27a, 8, 0); sfx('hit', 0.05);
    D.busy = true;
    api('POST', '/duel/hit', {pct: +pct.toFixed(1)}).then(r => { if (r.ok) duelSet(r.data.duel); }).catch(() => {}).finally(() => { D.busy = false; });
  }
  const foeRemote = () => duelOn() && typeof MP !== 'undefined' && MP.remotes ? MP.remotes.get(D.d.foe_id) : null;
  /* on enveloppe les fonctions de l'arène : mêmes règles de portée que les coups contre les joueurs */
  const origMelee = mpMeleeHits;
  mpMeleeHits = function (w, id, style) {
    origMelee(w, id, style);
    const R = foeRemote(); if (!R || mpInFight()) return;
    const dx = R.x - player.pos.x, dz = R.z - player.pos.z, dd = Math.hypot(dx, dz);
    if (dd > w.range + 0.6) return;
    let da = Math.atan2(dx, dz) - player.rot; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) > (style === 'thrust' ? Math.max(w.arc, 0.7) : w.arc) / 2 && dd > 1.4) return;
    duelSendHit(R, effDmg(id));
  };
  const origProj = mpProjHit;
  mpProjHit = function (p) {
    origProj(p);
    const R = foeRemote(); if (!R || p.sp || p.life <= 0 || p.duelHit || mpInFight()) return;
    if (Math.hypot(R.x - p.mesh.position.x, R.z - p.mesh.position.z) < 0.9) { p.duelHit = true; duelSendHit(R, effDmg(p.id)); if (!(p.w && p.w.effect === 'pierce')) p.life = 0; }
  };
  const origEv = mpEventIn;
  mpEventIn = function (e) {
    const dup = !!(e && e.id && MP.seenEv.has(e.id));
    origEv(e);
    if (e && !dup && e.type === 'duel') duelLoad();
  };
  PANELS.social_duel = {
    title: () => '⚔️ Duel amical',
    html: () => {
      if (!(online && account)) return item('Il faut un compte', 'Les duels marchent en multijoueur, avec un compte en ligne.');
      const d = D.d;
      let h = item('Comment ça marche ?', 'Défie un joueur de ta session (/duel Pseudo). Pendant le duel, chaque coup que tu lui donnes enlève une partie de sa barre de vie (25 % au plus par coup). Le premier à 0 % perd. Personne ne perd rien : le gagnant gagne une victoire de duel.');
      h += item('Tes victoires', `${fmt(S.duels || 0)} duel${(S.duels || 0) > 1 ? 's' : ''} gagné${(S.duels || 0) > 1 ? 's' : ''}`);
      if (d && d.status === 'pending') {
        if (d.challenger) return h + item(`En attente de ${esc(d.foe)}…`, 'Il a une minute pour accepter.') + row(btn('social_dleave', 'Annuler', '', 'red'));
        return h + `<div class="item" style="background:#fff7d6"><b>⚔️ ${esc(d.foe)} te défie !</b><small>Un duel amical : personne ne perd rien.</small></div>` + row(btn('social_danswer', '✅ Accepter', ' data-k="1"', 'green') + btn('social_danswer', '❌ Refuser', ' data-k="0"', 'red'));
      }
      if (d && d.status === 'fighting') return h + item(`Duel contre ${esc(d.foe)}`, `Toi : ${Math.round(d.me_hp)} % · ${esc(d.foe)} : ${Math.round(d.foe_hp)} %`) + row(btn('social_dleave', '🏳️ Abandonner', '', 'red'));
      const L = typeof MP !== 'undefined' && MP.on ? MP.players : [];
      if (!L.length) return h + item('Personne à défier', 'Joue en multijoueur avec des amis dans ta session pour les défier.');
      return h + item('Défier un joueur de ta session', 'Il doit être dans le même monde que toi pour que tes coups le touchent.') + `<div class="bgrid">${L.map(p => btn('social_dask', `⚔️ ${esc(p.pseudo)}${p.world === mpWorldKey() ? '' : ' (ailleurs)'}`, ` data-k="${p.id}"`, 'alt')).join('')}</div>`;
    }
  };
  const duelAsk = id => {
    if (!needAccount() || D.busy) return;
    api('POST', '/duel', {to: id}).then(r => { if (!r.ok) { fail(r); return; } duelSet(r.data.duel); toast(`⚔️ Défi envoyé à ${r.data.duel.foe}`, '#7ee0a1'); }).catch(net);
  };
  ACTS.social_dask = b => duelAsk(+b.dataset.k);
  ACTS.social_danswer = b => api('POST', '/duel/answer', {accept: b.dataset.k === '1'}).then(r => { if (r.ok) { duelSet(r.data.duel); if (r.data.duel && r.data.duel.status === 'fighting') closePanel(); } else fail(r); }).catch(net);
  ACTS.social_dleave = () => api('POST', '/duel/leave').then(r => { if (r.ok) duelSet(r.data.duel); }).catch(net);
  CMDS['/duel'] = rest => {
    if (!needAccount()) return;
    const name = (rest || '').trim().toLowerCase();
    if (!name) { openPanel('social_duel'); duelLoad(); return; }
    const p = (typeof MP !== 'undefined' && MP.on ? MP.players : []).find(x => String(x.pseudo).toLowerCase() === name);
    if (!p) { toast('Ce joueur n’est pas dans ta session multijoueur', '#ff9a8b'); return; }
    duelAsk(p.id);
  };

  /* ================= Boucle : courrier toutes les 60 s, duel chaque seconde pendant un duel ================= */
  let mailT = 5, duelT = 3, hudT = 0;
  HOOK.tick.push(dt => {
    if (!(online && account)) return;
    mailT -= dt; if (mailT <= 0) { mailT = 60; mailLoad(true); }
    const active = D.d && (D.d.status === 'pending' || D.d.status === 'fighting');
    duelT -= dt; if (duelT <= 0) { duelT = active ? 1 : 20; if (active || (typeof MP !== 'undefined' && MP.on)) duelLoad(); }
    hudT -= dt; if (hudT <= 0 && D.d) { hudT = 0.5; duelHud(); }
  });
  HOOK.start.push(() => { M.known = -1; mailT = 5; D.d = null; duelHud(); });

  /* ================= Test (admins) ================= */
  CMDS['/socialtest'] = () => {
    if (!admin()) return;
    S.inv.potion = (S.inv.potion || 0) + 5; S.inv.mpotion = (S.inv.mpotion || 0) + 5; S.ores.fer = (S.ores.fer || 0) + 10; eggGive('origine', false);
    persist(); renderHotbar(); log('Admin : +5 potions, +5 potions de mana, +10 fer et 1 œuf pour tester le courrier et les enchères.', '#c9bfff');
  };

  /* ================= Aide, activités, tutoriel ================= */
  HELP_EXTRA.push(
    '<div class="item"><b>📬 Courrier</b><small>Écris une lettre à n’importe quel joueur, même s’il n’est pas connecté (/courrier). Tu peux joindre de l’argent, des potions, des minerais, des poissons, des œufs, des montures ou des compagnons (ils gardent leur niveau). Il clique sur « Récupérer » pour les recevoir. L’onglet « 📤 Envoyés » (/envoyes) montre tes lettres déjà envoyées et leur état : pas encore lue, lue, cadeau récupéré ou jetée.</small></div>',
    '<div class="item"><b>🔨 Hôtel des ventes</b><small>Mets un objet aux enchères pour 1 h, 6 h ou 24 h (/encheres). Chaque offre doit être au moins 5 % plus haute. Si on te dépasse, ton argent revient par courrier. À la fin, l’objet et l’argent arrivent par courrier.</small></div>',
    '<div class="item"><b>🏆 Concours de la semaine</b><small>Vote pour la plus belle maison quand tu visites la base d’un ami, et pour le plus beau compagnon (/concours). Les 3 premiers gagnent 25 000, 15 000 et 10 000 $ la semaine suivante.</small></div>',
    '<div class="item"><b>⚔️ Duels amicaux</b><small>Défie un joueur de ta session (/duel Pseudo). Tapez-vous dessus : une barre de vie spéciale descend. Le premier à 0 % perd, mais personne ne perd rien !</small></div>'
  );
  AIDE_EXTRA.push(
    '📬 Courrier (/courrier Pseudo) : envoie une lettre, de l’argent et des objets à un joueur',
    '📤 Envoyés (/envoyes) : tes lettres déjà envoyées et leur état (lue, pas lue, cadeau récupéré, jetée)',
    '🔨 Hôtel des ventes (/encheres) : vends et achète des objets aux enchères',
    '🏆 Concours (/concours, /votemaison) : vote pour les plus belles maisons et les plus beaux compagnons',
    '⚔️ Duel amical (/duel Pseudo) : défie un joueur de ta session, sans rien perdre'
  );
  ACTIVITIES.push(['📬 Courrier', '/courrier'], ['🔨 Hôtel des ventes', '/encheres'], ['🏆 Concours', '/concours'], ['⚔️ Duel amical', '/duel']);
  CMD_EXTRA.push(['Courrier', '/courrier', false], ['Lettres envoyées', '/envoyes', false], ['Hôtel des ventes', '/encheres', false], ['Concours de la semaine', '/concours', false], ['Voter pour la maison visitée', '/votemaison', false], ['Duel amical', '/duel Pseudo', false],
    ['Objets de test (courrier, enchères)', '/socialtest', true]);
  TUTO_EXTRA.push({t: '📬 Courrier et enchères', d: 'Avec un compte, tu peux écrire à tes amis (/courrier), vendre aux enchères (/encheres), voter aux concours (/concours) et faire des duels amicaux (/duel).'});
  ACH.push({id: 'duelliste', name: 'Duelliste', what: 'duels amicaux gagnés', t: [1, 10, 50], title: 'Duelliste', get: () => S.duels || 0});
})();
