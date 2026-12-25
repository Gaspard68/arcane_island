/* ===== Liste 8 (étape 4) : chercher et trier au marché, alertes du marché (/alertes) et mes derniers échanges (/echanges) ===== */
(() => {
  'use strict';
  const K = K2, $id = i => document.getElementById(i), inp = 'box-sizing:border-box;height:40px;border:3px solid var(--ink);border-radius:10px;padding:0 10px;font:inherit;font-size:16px;min-width:0';
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const needAcc = () => K.item(__t('Il faut un compte'), __t('Crée un compte (bouton Compte) pour acheter et vendre avec les autres joueurs.'));
  const online = () => mkOnline();
  const say = r => toast(apiError(r && r.data), '#ff9a8b'), lost = () => toast(__t('Impossible de joindre le serveur. Réessaie.'), '#ff9a8b');

  /* ---------------- 22 : chercher et trier ---------------- */
  const F = {q: '', sort: 'new', can: false};
  const cmp = (a, b) => (F.sort === 'up' ? a - b : F.sort === 'down' ? b - a : 0);
  mkShown = l => (!F.can || (S.gold >= l.gold && S.power >= l.power)) && (!F.q || norm(mkName(l.kind, l.key, l.level) + ' ' + (MKT_KINDS[l.kind] || '') + ' ' + (l.seller || '')).includes(norm(F.q.trim())));
  mkOrder = (a, b) => cmp(a.gold / a.qty, b.gold / b.qty) || (F.sort === 'new' ? 0 : cmp(a.power, b.power));
  const bar = () => `<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><select id="mk227s" aria-label="${esc(__t('Trier les objets'))}" style="${inp}">${[['new', __t('Les plus récents')], ['up', __t('Du moins cher au plus cher')], ['down', __t('Du plus cher au moins cher')]].map(([k, n]) => `<option value="${k}"${F.sort === k ? ' selected' : ''}>${n}</option>`).join('')}</select>`
    + `<button class="btn ${F.can ? 'green' : 'alt'}" data-act="mk227c" aria-pressed="${F.can}">💰 ${__t('Seulement ce que je peux acheter')}</button></div>`;
  const links = () => K.row(K.btn('cmd', '🔔 ' + __t('Alertes'), ' data-cmd="/alertesmarche"', 'alt') + K.btn('cmd', '🔁 ' + __t('Mes échanges'), ' data-cmd="/echanges"', 'alt'));
  mkTools = n => links() + `<input id="mk227q" type="search" autocomplete="off" value="${esc(F.q)}" placeholder="${esc(__t('🔎 Chercher : fer, katana, un vendeur…'))}" aria-label="${esc(__t('Chercher au marché'))}" style="${inp};width:100%;flex:none">` + bar()
    + (F.q || F.can ? `<small>${__tt`${n} objet(s) sur ${MKT.listings.length}`}</small>` : '');
  /* les stands de vente (/stand) se trient avec les mêmes boutons */
  window.sort227 = {bar: () => bar() + links(), on: () => F.can || F.sort !== 'new', ok: price => !F.can || S.gold >= price, cmp};
  ACTS.mk227c = () => { F.can = !F.can; renderPanel(); };
  const keep = id => { const e = $id(id), at = e && e.selectionStart; renderPanel(); const n = $id(id); if (n) { n.focus(); try { n.setSelectionRange(at, at); } catch (x) { void x; } } };
  let typing = 0;
  document.addEventListener('input', e => {
    const id = e.target && e.target.id;
    if (id === 'mk227q') F.q = e.target.value; else if (id === 'al227q') A.q = e.target.value; else return;
    clearTimeout(typing); typing = setTimeout(() => { if ($id(id)) keep(id); }, 180);
  });
  document.addEventListener('change', e => { if (e.target && e.target.id === 'mk227s') { F.sort = e.target.value; keep('mk227s'); } });

  /* ---------------- 23 : alertes ---------------- */
  const A = {list: null, max: 10, q: '', pick: null, busy: false}, PA = 'alertes227';
  let cat = null;
  /* tout ce qui peut se vendre : au marché ou sur un stand */
  function catalog() {
    if (cat) return cat; const out = [], add = (kind, key, name) => { if (name && name !== key) out.push({kind, key, name: String(name)}); };
    Object.keys(WEAPONS).forEach(k => { const w = WEAPONS[k]; if (w.type !== 'book' && !w.forged && !w.outfitWeapon) add('weapon', k, w.name); });
    Object.keys(ORES).forEach(k => add('ore', k, ORES[k].name));
    ['bois', 'pierre', 'cristalmine', ...Object.keys(WOODS)].forEach(k => add('res', k, mkName('res', k)));
    add('potion', 'potion', mkName('potion')); add('mpotion', 'mpotion', mkName('mpotion'));
    Object.keys(FISH_DB).forEach(k => add('fish', k, FISH_DB[k].name));
    Object.keys(MOUNTS).forEach(k => add('mount', k, __tt`Monture : ${MOUNTS[k].name}`));
    Object.keys(PET_UNI).forEach(k => add('pet', k, __tt`Compagnon : ${PET_UNI[k][1]}`));
    Object.keys(UNIVERSES).forEach(k => add('egg', k, __tt`Œuf : ${UNIVERSES[k].name}`));
    return cat = out.filter(o => /^[a-z0-9_]{1,40}$/.test(o.key));
  }
  const nameOf = a => { const i = a.item.indexOf(':'), o = catalog().find(c => c.kind === a.item.slice(0, i) && c.key === a.item.slice(i + 1)); return o ? o.name : a.label; };
  const set = r => { if (!r.ok) { say(r); return false; } A.list = r.data.alerts || []; A.max = r.data.max || 10; if (panelOpen === PA) renderPanel(); return true; };
  const loadA = () => api('GET', '/market/alerts').then(set).catch(lost);
  PANELS[PA] = {title: () => __t('🔔 Alertes du marché'), html: () => {
    if (!online()) return needAcc(); if (!A.list) return `<small>${__t('Chargement…')}</small>`;
    let h = K.item(__t('Comment ça marche'), __t('Choisis un objet et ton prix. Dès qu’un joueur le vend à ce prix ou moins (au marché de ta session ou sur un stand), tu reçois un message, même sur ton téléphone si tu as permis les notifications.'));
    h += `<div class="item"><b>${__tt`Mes alertes (${A.list.length}/${A.max})`}</b>${A.list.length ? A.list.map(a => `<div class="row" style="align-items:center;gap:8px"><span style="flex:1;min-width:0">${esc(nameOf(a))} · <b>${fmt(a.max)} $</b> ${__t('ou moins')}</span>${K.btn('al227d', '🗑️ ' + __t('Enlever'), ` data-id="${a.id}"`, 'alt')}</div>`).join('') : `<small>${__t('Tu n’as pas encore d’alerte.')}</small>`}</div>`;
    h += `<div class="item"><b>${__t('➕ Nouvelle alerte')}</b>`;
    if (A.pick) h += `<div>${esc(A.pick.name)}</div><label for="al227p"><small>${__t('Prix le plus haut pour un seul ($)')}</small></label><div class="row" style="gap:8px;flex-wrap:wrap"><input id="al227p" type="number" inputmode="numeric" min="1" value="${A.price || 100}" style="${inp};width:150px">${K.btn('al227ok', __t('Me prévenir'), A.busy ? ' disabled' : '', 'green')}${K.btn('al227x', __t('Changer d’objet'), '', 'alt')}</div>`;
    else {
      const q = norm(A.q.trim()), L = q.length < 2 ? [] : catalog().filter(o => norm(o.name).includes(q)).sort((a, b) => norm(b.name).startsWith(q) - norm(a.name).startsWith(q)).slice(0, 12);
      h += `<input id="al227q" type="search" autocomplete="off" value="${esc(A.q)}" placeholder="${esc(__t('🔎 Quel objet ? (fer, katana, saumon…)'))}" aria-label="${esc(__t('Chercher un objet'))}" style="${inp};width:100%">`
        + (L.length ? K.row(L.map(o => K.btn('al227k', esc(o.name), ` data-k="${o.kind}|${esc(o.key)}"`, 'alt')).join('')) : q.length > 1 ? `<small>${__t('Aucun objet de ce nom.')}</small>` : '');
    }
    return h + '</div>' + K.row(K.btn('cmd', __t('🏪 Stands de vente'), ' data-cmd="/stand"', 'alt'));
  }};
  ACTS.al227k = b => { const [kind, key] = b.dataset.k.split('|'); A.pick = catalog().find(o => o.kind === kind && o.key === key) || null; renderPanel(); const p = $id('al227p'); if (p) { p.focus(); p.select(); } };
  ACTS.al227x = () => { A.pick = null; renderPanel(); };
  ACTS.al227ok = () => {
    const max = Math.floor(+(($id('al227p') || {}).value) || 0); if (!A.pick || A.busy) return; if (!(max >= 1)) return toast(__t('Prix invalide'), '#ff9a8b');
    A.busy = true; A.price = max; const p = A.pick;
    api('POST', '/market/alerts', {kind: p.kind, key: p.key, label: p.name.slice(0, 60), max}).then(r => { A.busy = false; if (r.ok) { A.pick = null; A.q = ''; K.ok(__tt`🔔 C’est noté : ${p.name} à ${fmt(max)} $ ou moins`); } set(r); }).catch(() => { A.busy = false; lost(); });
  };
  ACTS.al227d = b => { api('DELETE', '/market/alerts/' + (+b.dataset.id)).then(set).catch(lost); };
  K.add({cmd: '/alertesmarche', alias: ['/alertemarche', '/alerteprix'], cat: 'joueurs', title: __t('🔔 Alertes du marché'), desc: __t('sois prévenu quand un objet est en vente à ton prix'),
    help: __t('choisis un objet et un prix : tu reçois un message dès qu’un joueur le vend à ce prix ou moins, au marché ou sur un stand.'), run: () => { openPanel(PA); if (online()) loadA(); }});

  /* ---------------- 24 : mes derniers échanges ---------------- */
  const E = {list: null, f: 'tout'}, PE = 'echanges227';
  const itemTxt = i => { if (i.level == null && /\*/.test(i.key)) { const [k, l] = i.key.split('*'); return mkName(i.kind, k, +l); } return mkName(i.kind, i.key, i.level || 1); };
  const pack = o => { const L = []; if (o && o.gold > 0) L.push(`${fmt(o.gold)} $`); if (o && o.power > 0) L.push(__tt`${fmt(o.power)} de force`); ((o && o.items) || []).forEach(i => L.push(`${i.qty > 1 ? fmt(i.qty) + ' × ' : ''}${itemTxt(i)}`)); return L.length ? esc(L.join(', ')) : __t('rien'); };
  const KIND = {echange: ['🤝', __t('Table d’échange')], vente: ['💰', __t('Vente')], achat: ['🛒', __t('Achat')], envoi: ['📤', __t('Courrier envoyé')], courrier: ['📥', __t('Courrier reçu')]};
  const sides = t => (t.k === 'echange' ? [t.gave, t.got] : t.k === 'vente' ? [{items: [t.item]}, t] : t.k === 'achat' ? [t, {items: [t.item]}] : t.k === 'envoi' ? [t, null] : [null, t]);
  const when = at => { const d = new Date(/Z|[+-]\d\d:?\d\d$/.test(at) ? at : String(at).replace(' ', 'T') + 'Z'); return d.toLocaleDateString(window.__LANG ? 'en-GB' : 'fr-FR', {day: 'numeric', month: 'long'}) + ' · ' + d.toLocaleTimeString(window.__LANG ? 'en-GB' : 'fr-FR', {hour: '2-digit', minute: '2-digit'}); };
  PANELS[PE] = {title: () => __t('🔁 Mes derniers échanges'), html: () => {
    if (!online()) return needAcc(); if (!E.list) return `<small>${__t('Chargement…')}</small>`;
    const T = [['tout', __t('Tout')], ['echange', __t('Tables')], ['vente', __t('Ventes')], ['achat', __t('Achats')], ['mail', __t('Courrier')]];
    const L = E.list.filter(t => E.f === 'tout' || t.k === E.f || (E.f === 'mail' && (t.k === 'envoi' || t.k === 'courrier')));
    return K.row(T.map(([k, n]) => K.btn('ec227', n, ` data-k="${k}" aria-pressed="${E.f === k}"`, E.f === k ? '' : 'alt')).join(''))
      + (L.length ? L.map(t => { const [gave, got] = sides(t), k = KIND[t.k] || ['🔁', '']; return `<div class="item"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${k[0]} ${k[1]} · ${esc(t.who || '?')}</b><small>${when(t.at)}</small></div>`
        + (t.undone ? `<small>↩️ ${__t('Échange annulé par un admin')}</small>` : '') + (gave ? `<div>➖ ${__t('Donné :')} <b>${pack(gave)}</b></div>` : '') + (got ? `<div>➕ ${__t('Reçu :')} <b>${t.shut ? '🎁 ' + __t('un cadeau à déballer') : pack(got)}</b></div>` : '') + '</div>'; }).join('')
        : K.item(__t('Rien ici'), __t('Tes échanges avec les autres joueurs s’afficheront ici : tables, marché, stands, enchères et courrier.')));
  }};
  ACTS.ec227 = b => { E.f = b.dataset.k; renderPanel(); };
  K.add({cmd: '/echanges', alias: ['/mesechanges', '/dernierechanges'], cat: 'joueurs', title: __t('🔁 Mes derniers échanges'), desc: __t('ce que tu as donné et reçu, avec qui et quand'),
    help: __t('la liste de tes échanges, ventes, achats et cadeaux par courrier : ce que tu as donné, ce que tu as reçu, avec qui et quand.'), run: () => { openPanel(PE); if (online()) api('GET', '/market/echanges').then(r => { if (!r.ok) return say(r); E.list = r.data.list || []; if (panelOpen === PE) renderPanel(); }).catch(lost); }});
})();
