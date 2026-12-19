/* ===== Module 113 : 🔒 Ce qu'un joueur a le droit de faire (fiche Infos du tableau des comptes, admins)
   Vendre, acheter, donner, miser en combat, échanger, écrire dans le tchat : autorisé ou interdit, joueur par joueur.
   C'est le serveur qui bloque : même avec un jeu modifié, le joueur ne peut pas le faire. ===== */
(() => {
  'use strict';
  const PERMS = [
    ['vendre', '💰 Vendre', 'marché, stand, enchères'],
    ['acheter', '🛒 Acheter', 'marché, stand, enchères'],
    ['donner', '🎁 Donner', 'argent et objets par courrier, banque de guilde'],
    ['miser', '⚔️ Miser en combat', 'mises dans l’arène'],
    ['echanger', '🤝 Échanger', 'échanges avec un joueur'],
    ['tchat', '💬 Tchat', 'écrire dans le tchat (les commandes restent permises)']
  ];
  const busy = new Set();

  window.admPermsHtml = (v, U) => {
    if (!v || U.admin) return '';
    const bl = v.blocked || [];
    const n = bl.length;
    return `<div class="item" style="gap:6px;${n ? 'background:#fff0f0' : ''}"><b>🔒 Ce qu’il a le droit de faire${n ? ` (${n} interdit${n > 1 ? 's' : ''})` : ''}</b><small>Touche un droit pour l’autoriser ou l’interdire. C’est le serveur qui bloque : s’il essaie quand même, un message lui dit qu’un admin le lui a retiré.</small>`
      + PERMS.map(([k, nm, d]) => {
        const off = bl.includes(k), items = ITEM_ACTS.includes(k), ni = ((v.blocked_items || {})[k] || []).length;
        let row = `<div class="row" style="justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap"><span><b>${nm}</b> <small>(${d})</small></span><span class="row" style="gap:6px">`
          + (items && !off ? `<button class="btn ${ni ? 'violet' : 'alt'}" data-act="admitemopen" data-k="${k}" style="min-width:110px">🎒 Objets${ni ? ` (${ni} interdit${ni > 1 ? 's' : ''})` : ''} ${OPEN === k ? '▲' : '▼'}</button>` : '')
          + `<button class="btn ${off ? 'red' : 'green'}" data-act="admperm" data-p="${esc(v.pseudo)}" data-k="${k}" data-on="${off ? 1 : 0}" ${busy.has(k) ? 'disabled' : ''} style="min-width:130px">${off ? '🚫 Interdit' : '✅ Autorisé'}</button></span></div>`;
        if (items && !off && OPEN === k) row += pickerHtml(v, k);
        return row;
      }).join('')
      + '</div>';
  };

  /* ---------- 2.197 : choisir les objets qu'il peut (ou pas) vendre, acheter, donner, miser, échanger ---------- */
  const ITEM_ACTS = ['vendre', 'acheter', 'donner', 'miser', 'echanger'];
  const VERB = {vendre: 'vendre', acheter: 'acheter', donner: 'donner', miser: 'miser', echanger: 'échanger'};
  let OPEN = null, Q = '', CAT = null;
  const KIND_NAMES = () => ({weapon: __t('⚔️ Armes'), ore: __t('⛏️ Minerais'), res: __t('🪵 Ressources'), potion: __t('🧪 Potions de soin'), mpotion: __t('🔮 Potions de mana'), mount: __t('🐾 Animaux'), pet: __t('🐶 Compagnons'), fish: __t('🐟 Poissons'), egg: __t('🥚 Œufs'), card: __t('🃏 Cartes')});
  function catalog() {
    if (CAT) return CAT;
    const out = [], add = (kind, key, name) => out.push({id: kind + ':' + key, kind, name: String(name || key)});
    const K = KIND_NAMES();
    Object.keys(K).forEach(kind => add(kind, '*', __tt`Tout le type : ${K[kind]}`));
    try { Object.entries(WEAPONS).forEach(([id, w]) => { if (w && w.type !== 'book' && !w.forged && !w.outfitWeapon) add('weapon', id, w.name); }); } catch (e) {}
    try { Object.entries(ORES).forEach(([id, o]) => add('ore', id, o.name)); } catch (e) {}
    try { ['bois', 'pierre', 'cristalmine'].concat(Object.keys(WOODS)).forEach(id => { const n = resName(id); add('res', id, n.charAt(0).toUpperCase() + n.slice(1)); }); } catch (e) {}
    add('potion', 'potion', __t('Potion de soin')); add('mpotion', 'mpotion', __t('Potion de mana'));
    try { Object.entries(MOUNTS).forEach(([id, m]) => add('mount', id, m.name)); } catch (e) {}
    try { Object.entries(PET_UNI).forEach(([id, p]) => add('pet', id, p[1])); } catch (e) {} /* 2.203 */
    try { Object.entries(FISH_DB).forEach(([id, f]) => add('fish', id, f.name)); } catch (e) {}
    try { Object.entries(UNIVERSES).forEach(([id, u]) => add('egg', id, __tt`Œuf (${u.name})`)); } catch (e) {}
    return (CAT = out);
  }
  const fit = (it, q) => !q || norm(it.name + ' ' + it.id).includes(q);
  function pickerHtml(v, act) {
    const bl = (v.blocked_items || {})[act] || [], K = KIND_NAMES(), q = norm(Q), all = catalog();
    const btn = it => { const off = bl.includes(it.id); return `<button class="btn ${off ? 'red' : 'alt'}" data-act="admitem" data-p="${esc(v.pseudo)}" data-a="${act}" data-i="${esc(it.id)}" data-on="${off ? 1 : 0}" data-n="${esc(norm(it.name + ' ' + it.id))}" style="font-size:12px;padding:4px 8px;${fit(it, q) ? '' : 'display:none'}">${off ? '🚫 ' : ''}${esc(it.name)}</button>`; };
    const banned = bl.map(id => all.find(x => x.id === id) || {id, name: id});
    let h = `<div style="border:2px dashed #c9bfff;border-radius:10px;padding:8px;margin:2px 0 6px;display:flex;flex-direction:column;gap:6px"><small>Touche un objet pour l’interdire (🚫) ou l’autoriser à nouveau. « Tout le type » bloque tous les objets de ce type. Il pourra toujours ${VERB[act]} les autres objets.</small>`;
    if (banned.length) h += `<b>🚫 Interdits pour « ${VERB[act]} » (${banned.length})</b><div class="row" style="flex-wrap:wrap;gap:4px">${banned.map(it => `<button class="btn red" data-act="admitem" data-p="${esc(v.pseudo)}" data-a="${act}" data-i="${esc(it.id)}" data-on="1" style="font-size:12px;padding:4px 8px">🚫 ${esc(it.name)} ✖</button>`).join('')}</div>`;
    h += `<input id="admItemQ" placeholder="🔍 Chercher un objet (ex. épée, fer, loup)…" value="${esc(Q)}" style="width:100%;box-sizing:border-box"><div id="admItemList" style="max-height:260px;overflow:auto;display:flex;flex-direction:column;gap:6px">`;
    Object.keys(K).forEach(kind => { const list = all.filter(it => it.kind === kind); h += `<div data-kind="${kind}"><b style="font-size:13px">${K[kind]}</b><div class="row" style="flex-wrap:wrap;gap:4px;margin-top:3px">${list.map(btn).join('')}</div></div>`; });
    return h + '</div></div>';
  }
  function filterDom() {
    const box = document.getElementById('admItemList'); if (!box) return; const q = norm(Q);
    box.querySelectorAll('[data-kind]').forEach(g => { let n = 0; g.querySelectorAll('button[data-n]').forEach(b => { const ok = !q || b.dataset.n.includes(q); b.style.display = ok ? '' : 'none'; if (ok) n++; }); g.style.display = n ? '' : 'none'; });
  }
  document.addEventListener('input', e => { if (e.target && e.target.id === 'admItemQ') { Q = e.target.value; filterDom(); } });
  ACTS.admitemopen = b => { const k = b.dataset.k; OPEN = OPEN === k ? null : k; Q = ''; if (panelOpen === 'accounts') renderPanel(); };
  const ibusy = new Set();
  ACTS.admitem = async b => {
    const p = b.dataset.p, act = b.dataset.a, id = b.dataset.i, allow = b.dataset.on === '1', key = act + '|' + id;
    if (ibusy.has(key)) return; ibusy.add(key); b.disabled = true;
    try {
      const r = await api('POST', `/admin/user/${encodeURIComponent(p)}/perms/items`, {act, item: id, allowed: allow});
      if (r.ok) {
        if (ADM.infoData && ADM.infoData.pseudo === r.data.pseudo) ADM.infoData.blocked_items = r.data.blocked_items || {};
        const it = catalog().find(x => x.id === id), nm = it ? it.name : id;
        toast(allow ? `✅ ${p} peut de nouveau ${VERB[act]} : ${nm}` : `🚫 ${p} ne peut plus ${VERB[act]} : ${nm}`, allow ? '#7ee0a1' : '#ff9a8b');
      } else toast(apiError(r.data), '#ff9a8b');
    } catch (e) { toast('Impossible de joindre le serveur.', '#ff9a8b'); }
    ibusy.delete(key);
    if (panelOpen === 'accounts') { const sc = document.getElementById('admItemList'), top = sc ? sc.scrollTop : 0; renderPanel(); const s2 = document.getElementById('admItemList'); if (s2) s2.scrollTop = top; }
  };

  ACTS.admperm = async b => {
    const k = b.dataset.k, p = b.dataset.p, allow = b.dataset.on === '1';
    if (busy.has(k)) return; busy.add(k); b.disabled = true;
    try {
      const r = await api('POST', `/admin/user/${encodeURIComponent(p)}/perms`, {key: k, allowed: allow});
      if (r.ok) {
        if (ADM.infoData && ADM.infoData.pseudo === r.data.pseudo) ADM.infoData.blocked = r.data.blocked || [];
        const nm = (PERMS.find(x => x[0] === k) || [k, k])[1];
        toast(allow ? `✅ ${p} peut de nouveau : ${nm}` : `🚫 ${p} ne peut plus : ${nm}`, allow ? '#7ee0a1' : '#ff9a8b');
      } else toast(apiError(r.data), '#ff9a8b');
    } catch (e) { toast('Impossible de joindre le serveur.', '#ff9a8b'); }
    busy.delete(k); if (panelOpen === 'accounts') renderPanel();
  };

  HELP_EXTRA.push('<div class="item"><b>🔒 Droits d’un joueur (admins)</b><small>Dans le tableau des comptes, ouvre « Infos » sur un joueur : la partie « Ce qu’il a le droit de faire » permet d’autoriser ou d’interdire, pour lui seul, de vendre, d’acheter, de donner, de miser dans les combats, d’échanger et d’écrire dans le tchat. Le bouton « 🎒 Objets » à côté de vendre, acheter, donner, miser et échanger permet aussi de choisir des objets précis (ou tout un type d’objets) qu’il n’a pas le droit d’utiliser pour ça, avec une recherche. C’est le serveur qui bloque.</small></div>');
})();
