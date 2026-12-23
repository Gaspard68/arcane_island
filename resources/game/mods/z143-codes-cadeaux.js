/* ===== Codes cadeaux : les joueurs tapent un code (/code NOEL2026) ; un admin crée les codes, choisit ce qu'ils donnent et la date limite (/codes) ===== */
(() => {
  'use strict';
  const K = window.K2, {item, btn, row} = K;
  const A = {list: null, busy: false};

  async function use(code) {
    if (!K.needAccount()) return; if (!code) { K.bad('Écris d’abord le code'); return; }
    if (A.busy) return; A.busy = true; const d = await K.call('POST', '/codes', {code}); A.busy = false; if (!d) return;
    sfx('chest', 0.4); toast(`🎁 Code ${d.code} accepté : ton cadeau arrive !`, '#7ee0a1'); giftClaim(); closePanel();
  }
  PANELS.k2_code = {
    title: () => '🎟️ Code cadeau',
    html: () => item('Tu as un code ?', 'Tape-le ici pour recevoir ton cadeau. Chaque code marche une seule fois par joueur, et seulement jusqu’à sa date limite.')
      + (K.online() ? `<div class="item">${row(K.input('k2code', 'Ton code (ex. NOEL2026)', 40) + btn('k2_code', '🎁 Recevoir', '', 'green'))}</div>` : item('Il faut un compte', 'Les codes cadeaux marchent avec un compte en ligne.'))
      + (IS_ADMIN && S.cheats ? row(btn('k2_codelist', '🛠️ Créer et voir les codes (admin)', '', 'alt')) : '')
  };
  ACTS.k2_code = () => use(K.val('k2code'));
  K.add({cmd: '/code', run: rest => { const c = String(rest || '').trim(); if (c) use(c); else openPanel('k2_code'); }, cat: 'argent', title: '🎟️ Code cadeau', desc: 'Tape un code donné par un admin pour recevoir un cadeau (une seule fois, avant la date limite).'});

  /* ---------- côté admin ---------- */
  const when = ms => new Date(ms).toLocaleString(window.__LANG ? 'en-GB' : 'fr-FR', {day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'});
  const what = c => [c.gold ? bkName({kind: 'gold', key: 'gold', qty: c.gold}) : '', c.power ? bkName({kind: 'power', key: 'power', qty: c.power}) : ''].concat(c.items.map(bkName)).filter(Boolean).join(', ');
  const load = async () => { const d = await K.call('GET', '/admin/codes'); if (d) { A.list = d.codes; K.refresh('k2_codes'); } };
  PANELS.k2_codes = {
    title: () => '🎟️ Codes cadeaux (admin)',
    html: () => {
      let h = item('Créer un code', 'Tu choisis le code, ce qu’il donne et la date limite. Chaque joueur peut le prendre une seule fois.') + row(btn('k2_codenew', '➕ Nouveau code', '', 'green'));
      if (!A.list) return h + item('Chargement…', 'Un instant.');
      if (!A.list.length) h += item('Aucun code', 'Tu n’en as pas encore créé.');
      A.list.forEach(c => { h += `<div class="item"><b>${c.on ? '🟢' : '⚪'} ${esc(c.code)}</b><small>${esc(what(c))}<br>${c.on ? 'Jusqu’au' : 'Terminé · date limite :'} ${when(c.ends_at)}<br>Pris ${c.uses} fois${c.max_uses ? ` sur ${c.max_uses}` : ''} · créé par ${esc(c.by)}${c.note ? `<br>« ${esc(c.note)} »` : ''}</small>${c.on ? btn('k2_codestop', '⛔ Arrêter', ` data-k="${c.id}"`, 'red') : ''}</div>`; });
      return h;
    }
  };
  ACTS.k2_codelist = () => { if (!K.admin()) return; openPanel('k2_codes'); load(); };
  ACTS.k2_codestop = async b => { const d = await K.call('POST', `/admin/codes/${+b.dataset.k}/stop`); if (d) { A.list = d.codes; renderPanel(); } };
  /* la même liste que « Donner », avec le code et la date limite en plus */
  const pad = n => String(n).padStart(2, '0'), local = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  ACTS.k2_codenew = () => {
    if (!K.admin()) return; const end = new Date(srvNow() + 7 * 864e5); end.setHours(23, 59, 0, 0);
    ADM.bk = {who: 'ceux qui tapent le code', take: false, list: [], kind: 'gold', key: '', lvl: 1, qty: '', msg: '', code: '', end: local(end), max: ''}; openPanel('k2_codenew');
  };
  PANELS.k2_codenew = {
    title: () => '🎟️ Nouveau code cadeau',
    html: () => {
      const B1 = ADM.bk; if (!B1 || B1.end === undefined) return btn('k2_codelist', '← Les codes', '', 'alt');
      const ip = 'height:40px;border:3px solid var(--ink);border-radius:10px;font:inherit;padding:0 8px;width:100%;box-sizing:border-box', f = (l, h) => `<label style="display:flex;flex-direction:column;gap:3px;flex:1;min-width:170px"><small>${l}</small>${h}</label>`;
      const top = `<div class="item" style="border-width:3px"><div class="row" style="gap:8px;flex-wrap:wrap">`
        + f('1. Le code à taper', `<input id="k2cC" maxlength="24" placeholder="NOEL2026" value="${esc(B1.code)}" oninput="ADM.bk.code = this.value" style="${ip};text-transform:uppercase">`)
        + f('2. Date limite', `<input id="k2cE" type="datetime-local" value="${esc(B1.end)}" oninput="ADM.bk.end = this.value" style="${ip}">`)
        + f('Nombre de joueurs au plus (vide : tout le monde)', `<input id="k2cM" type="number" min="1" value="${esc(B1.max)}" oninput="ADM.bk.max = this.value" style="${ip}">`) + '</div></div><b>3. Ce que le code donne</b>';
      let h = admBasketHtml().replace(/data-act="admopen">[^<]*</, 'data-act="k2_codelist">' + '← Les codes' + '<').replace(/data-act="admbksend"/, 'data-act="k2_codemk"');
      h = h.replace(/(data-act="k2_codemk"[^>]*>)[^<]*</, (m, a) => a + '🎟️ Créer le code' + ` (${B1.list.length})<`);
      const cut = h.indexOf('</div>') + 6; return h.slice(0, cut) + top + h.slice(cut).replace(/^<small>[\s\S]*?<\/small>/, '');
    }
  };
  ACTS.k2_codemk = async b => {
    const B1 = ADM.bk; if (!B1 || !K.admin()) return; const end = new Date(B1.end).getTime();
    if (!B1.code.trim()) { K.bad('Écris le code à taper'); return; } if (!end) { K.bad('Choisis une date limite'); return; }
    const sum = k => B1.list.filter(x => x.kind === k).reduce((a, x) => a + x.qty, 0);
    const items = B1.list.filter(x => x.kind !== 'gold' && x.kind !== 'power').map(x => Object.assign({kind: x.kind, key: x.key, qty: Math.min(100, x.qty)}, x.level ? {level: x.level} : {}));
    b.disabled = true; const d = await K.call('POST', '/admin/codes', {code: B1.code, ends_at: end, max_uses: +B1.max || undefined, gold: Math.round(sum('gold') * 100) / 100 || undefined, power: sum('power') || undefined, items: items.length ? items : undefined, note: B1.msg.trim() || undefined});
    b.disabled = false; if (!d) return; A.list = d.codes; ADM.bk = null; K.ok(`🎟️ Code ${d.codes[0].code} créé ! Les joueurs peuvent taper /code ${d.codes[0].code}`); openPanel('k2_codes');
  };
  CMDS['/codes'] = () => ACTS.k2_codelist();
  CMD_EXTRA.push(['Codes cadeaux : créer, voir, arrêter', '/codes', true]);
  TUTO_EXTRA.push({t: '🎟️ Codes cadeaux', d: 'Un admin t’a donné un code ? Tape /code suivi du code pour recevoir ton cadeau, avant la date limite.'});
})();
