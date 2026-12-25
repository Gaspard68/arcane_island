/* ===== Module 203 : carnet d'argent (aussi dans la fiche Infos des admins) et tableau pour comparer les montures (liste 6, étape 4) ===== */
(() => {
  'use strict';

  /* ---------- 16. Carnet d'argent : ce qui entre et sort chaque jour, et d'où ça vient ---------- */
  SAVE_MAPS.push('gold203');
  const KEEP = 7;
  const G = () => { if (!S.gold203 || typeof S.gold203 !== 'object' || Array.isArray(S.gold203)) S.gold203 = {}; const g = S.gold203; if (!g.d || typeof g.d !== 'object' || Array.isArray(g.d)) g.d = {}; return g; };
  const dayKey = t => { const d = new Date(t || Date.now()); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  /* d'où vient l'argent : le dernier événement de jeu juste avant le changement, ou la fenêtre ouverte */
  const SRC = {
    monstres: '⚔️ ' + __t('Monstres'), peche: '🎣 ' + __t('Pêche'), mine: '⛏️ ' + __t('Mine'), ventes: '💰 ' + __t('Ventes'), achats: '🛒 ' + __t('Achats'), forge: '🔨 ' + __t('Forge'),
    maison: '🏠 ' + __t('Maison'), quetes: '📜 ' + __t('Quêtes et défis'), montures: '🐴 ' + __t('Montures'), jeux: '🎲 ' + __t('Mini-jeux'), joueurs: '🤝 ' + __t('Échanges et marché'),
    banque: '🏦 ' + __t('Banque'), cadeaux: '🎁 ' + __t('Cadeaux et récompenses'), roi: '👑 ' + __t('Donné ou retiré par un admin'), autre: '✨ ' + __t('Autre')
  };
  const PANEL_SRC = [[/^sell$/, 'ventes'], [/shop|merch|boutique|marchand|achat|vip/, 'achats'], [/forge|ench|craft|atelier/, 'forge'], [/build|house|maison|deco|meuble/, 'maison'], [/quest|quete|daily|defi|tableau|prime|bounty|ach|succes|serie|calend|avent|cadeau|passe|saison/, 'quetes'],
    [/stable|ecurie|mount|monture|sanct|expedi/, 'montures'], [/casino|jeu|game|mg|loto|bingo|course|run199/, 'jeux'], [/market|marche|trade|echange|amis|mp/, 'joueurs'], [/bank|banque/, 'banque'], [/accounts|adm/, 'roi']];
  let ev = null, evT = 0;
  const mark = k => { ev = k; evT = performance.now(); };
  HOOK.kill.push(() => mark('monstres'));
  HOOK.fish.push(() => mark('peche'));
  if (HOOK.ore) HOOK.ore.push(() => mark('mine'));
  { const sw = sellWeapon; sellWeapon = function () { mark('ventes'); return sw.apply(this, arguments); }; }
  function source() {
    if (ev && performance.now() - evT < 2500) return ev;
    if (typeof panelOpen === 'string' && panelOpen) { const p = panelOpen.toLowerCase(); for (const [re, k] of PANEL_SRC) if (re.test(p)) return k; }
    if (typeof S !== 'undefined' && S && S.cheats) return 'roi';
    return 'autre';
  }
  let last = null, acc = 0;
  HOOK.tick.push(dt => {
    if (!S || typeof S.gold !== 'number' || !isFinite(S.gold)) { last = null; return; }
    acc += dt; if (acc < 0.4) return; acc = 0;
    if (last == null) { last = S.gold; return; }
    const d = S.gold - last; last = S.gold; if (Math.abs(d) < 0.5) return;
    if (Math.abs(d) > 1e15) return; /* commande d'admin qui met un nombre énorme : pas compté */
    const g = G(), k = dayKey(), day = g.d[k] || (g.d[k] = {i: {}, o: {}}), src = source(), side = d > 0 ? day.i : day.o;
    side[src] = Math.round(((side[src] || 0) + Math.abs(d)) * 100) / 100;
    const ks = Object.keys(g.d).sort(); while (ks.length > KEEP) delete g.d[ks.shift()];
  });
  HOOK.start.push(() => { last = null; });
  /* le carnet, lisible depuis une sauvegarde (la sienne, ou celle d'un joueur dans la fiche Infos des admins) */
  function bookHtml(g, who) {
    const d = g && g.d && typeof g.d === 'object' ? g.d : {}, days = Object.keys(d).filter(k => /^\d{4}-\d\d-\d\d$/.test(k)).sort().reverse().slice(0, KEEP);
    if (!days.length) return `<div class="item"><b>📒 ${__t('Carnet d’argent')}</b><small>${who ? __t('Rien de noté pour l’instant : le carnet se remplit quand ce joueur gagne ou dépense de l’argent.') : __t('Rien de noté pour l’instant : gagne ou dépense de l’argent et ça s’écrit ici.')}</small></div>`;
    const sum = o => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0);
    let tin = 0, tout = 0; const allI = {}, allO = {};
    days.forEach(k => { const x = d[k] || {}; Object.entries(x.i || {}).forEach(([s, v]) => { allI[s] = (allI[s] || 0) + (+v || 0); }); Object.entries(x.o || {}).forEach(([s, v]) => { allO[s] = (allO[s] || 0) + (+v || 0); }); tin += sum(x.i); tout += sum(x.o); });
    const nm = s => esc(SRC[s] || s);
    const rows = (o, col) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([s, v]) => { const pc = Math.max(3, Math.round(100 * v / Math.max(1, Math.max(tin, tout)))); return `<div style="display:grid;grid-template-columns:minmax(120px,190px) 1fr auto;gap:8px;align-items:center"><small>${nm(s)}</small><div style="height:10px;border-radius:6px;background:#eceaf6;overflow:hidden"><i style="display:block;height:100%;width:${pc}%;background:${col}"></i></div><b style="font-size:13px">${fmtG(Math.round(v))} $</b></div>`; }).join('');
    let h = `<div class="item" style="gap:6px"><b>📒 ${__t('Carnet d’argent')} · ${__tt`${days.length} derniers jours`}</b>`;
    h += `<div class="row" style="gap:14px;flex-wrap:wrap"><b style="color:#2f9a5a">+${fmtG(Math.round(tin))} $ ${__t('gagnés')}</b><b style="color:#c22a3a">−${fmtG(Math.round(tout))} $ ${__t('dépensés')}</b><b>${__t('Bilan')} : ${tin - tout >= 0 ? '+' : '−'}${fmtG(Math.round(Math.abs(tin - tout)))} $</b></div>`;
    if (Object.keys(allI).length) h += `<small><b>${__t('D’où vient l’argent')}</b></small>` + rows(allI, '#4cc97a');
    if (Object.keys(allO).length) h += `<small><b>${__t('Où part l’argent')}</b></small>` + rows(allO, '#ff7a7a');
    h += `<small><b>${__t('Jour par jour')}</b></small><div style="display:grid;grid-template-columns:auto auto auto;gap:2px 14px;justify-content:start">` + days.map(k => { const x = d[k] || {}, a = sum(x.i), b = sum(x.o); const dt = new Date(k + 'T12:00:00'); return `<small>${esc(dt.toLocaleDateString(__LANG_CODE === 'en' ? 'en-GB' : 'fr-FR', {weekday: 'short', day: 'numeric', month: 'short'}))}</small><small style="color:#2f9a5a">+${fmtG(Math.round(a))} $</small><small style="color:#c22a3a">−${fmtG(Math.round(b))} $</small>`; }).join('') + '</div>';
    return h + `<small>${__t('Le jeu devine d’où vient chaque somme d’après ce que tu faisais à ce moment-là (combat, pêche, fenêtre ouverte…).')}</small></div>`;
  }
  window.goldBook203 = bookHtml;
  PANELS.gold203 = {title: () => '📒 ' + __t('Carnet d’argent'), html: () => `<div class="row" style="gap:16px;font-weight:700"><span>${__t('Argent')} : ${fmtG(S.gold)} $</span></div>` + bookHtml(G(), false)};
  CMDS['/carnetargent'] = () => openPanel('gold203');
  CMDS['/monargent'] = CMDS['/carnetargent'];
  /* fiche Infos des admins : le carnet du joueur, lu dans sa sauvegarde */
  if (typeof admInfoHtml === 'function') {
    const ai0 = admInfoHtml;
    admInfoHtml = function () {
      let h = ai0.apply(this, arguments);
      try {
        const v = ADM.infoData, data = v && v.save && v.save.data;
        if (data && typeof data === 'object') {
          const part = bookHtml(data.gold203, true), mk = '<b style="display:block;margin-top:8px;font-size:17px">';
          const i = h.indexOf(mk); h = i >= 0 ? h.slice(0, i) + part + h.slice(i) : h + part;
        }
      } catch (e) { void e; }
      return h;
    };
  }

  /* ---------- 19. Comparer les montures ---------- */
  const CS = {sort: 'speed'};
  function mountsHtml() {
    const list = allMounts().filter(o => o && o.m && MOUNTS[o.m.type]);
    if (!list.length) return `<div class="item"><b>${__t('Pas encore de monture')}</b><small>${__t('Fais un câlin à un monstre déjà vaincu (touche E sans bouger) pour l’apprivoiser.')}</small></div>`;
    const sp = o => MOUNTS[o.m.type].speed || 1, fly = o => !!MOUNTS[o.m.type].fly, swim = o => !!MOUNTS[o.m.type].swim;
    const by = {speed: (a, b) => sp(b) - sp(a), niv: (a, b) => mountNiv(b.m) - mountNiv(a.m), fly: (a, b) => (fly(b) - fly(a)) || sp(b) - sp(a), name: (a, b) => MOUNTS[a.m.type].name.localeCompare(MOUNTS[b.m.type].name)};
    list.sort(by[CS.sort] || by.speed);
    const best = Math.max(...list.map(sp));
    const sb = (k, l) => `<button class="btn ${CS.sort === k ? '' : 'alt'}" data-act="cmp203" data-k="${k}" aria-pressed="${CS.sort === k}" style="padding:4px 10px;font-size:13px">${l}</button>`;
    let h = `<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><small>${__t('Trier par')} :</small>${sb('speed', __t('Vitesse'))}${sb('niv', __t('Niveau'))}${sb('fly', __t('Vol'))}${sb('name', __t('Nom'))}</div>`;
    h += `<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="text-align:left;border-bottom:3px solid var(--ink)"><th style="padding:6px">${__t('Monture')}</th><th style="padding:6px">${__t('Vitesse')}</th><th style="padding:6px">${__t('Vol')}</th><th style="padding:6px">${__t('Nage')}</th><th style="padding:6px">${__t('Pouvoir')}</th><th style="padding:6px">${__t('Attaque spéciale (G)')}</th><th></th></tr></thead><tbody>`;
    h += list.map(o => {
      const m = o.m, M = MOUNTS[m.type], s = sp(o), on = S.selMount === m.uid;
      return `<tr style="border-bottom:1px dashed #d8d2f0;${on ? 'background:#eafbe9' : ''}"><td style="padding:6px"><b>${esc(mountNm(m))}</b><br><small>${__tt`niv ${mountNiv(m)}`}${on ? ' · ' + __t('choisie') : ''}</small></td>`
        + `<td style="padding:6px;white-space:nowrap"><b>×${s}</b><div style="height:6px;width:70px;border-radius:4px;background:#eceaf6;overflow:hidden"><i style="display:block;height:100%;width:${Math.round(100 * s / best)}%;background:${s === best ? '#2f9a5a' : '#8f7bff'}"></i></div></td>`
        + `<td style="padding:6px">${fly(o) ? '🕊️ ' + __t('oui') : '—'}</td><td style="padding:6px">${swim(o) ? '🌊 ' + __t('oui') : '—'}</td>`
        + `<td style="padding:6px"><small>${esc(M.perk || '—')}</small></td><td style="padding:6px"><small>${esc(spDesc(m.type) || '—')}</small></td>`
        + `<td style="padding:6px">${on ? '' : `<button class="btn alt" data-act="sel203" data-uid="${m.uid}" style="padding:4px 10px;font-size:13px">${__t('Choisir')}</button>`}</td></tr>`;
    }).join('');
    return h + '</tbody></table></div>' + `<small>${__tt`${list.length} montures dans tes boîtes. Vitesse ×1,5 = une fois et demie plus vite qu’à pied.`}</small>`;
  }
  PANELS.cmp203 = {title: () => '🐴 ' + __t('Comparer mes montures'), html: mountsHtml};
  ACTS.cmp203 = b => { CS.sort = b.dataset.k || 'speed'; renderPanel(); };
  ACTS.sel203 = b => { const uid = +b.dataset.uid; if (!allMounts().some(o => o.m.uid === uid)) return; S.selMount = uid; if (player.riding) setRiding(true); persist(); sfx('click', 0.2); renderPanel(); };
  CMDS['/comparermontures'] = () => openPanel('cmp203');
  CMDS['/comparer'] = CMDS['/comparermontures'];
  const rp0 = window.renderPanel;
  window.renderPanel = function () {
    const r = rp0.apply(this, arguments);
    try {
      if (panelOpen === 'stable' && !document.getElementById('cmp203b')) {
        const body = document.getElementById('panelBody'), first = body && body.querySelector('.monbig');
        const b = document.createElement('button'); b.id = 'cmp203b'; b.className = 'btn'; b.dataset.act = 'cmd'; b.dataset.cmd = '/comparermontures'; b.textContent = '📊 ' + __t('Comparer mes montures'); b.style.alignSelf = 'flex-start';
        if (first) first.insertAdjacentElement('beforebegin', b); else if (body) body.prepend(b);
      }
    } catch (e) { void e; }
    return r;
  };

  HELP_EXTRA.push('<div class="item"><b>📒 Carnet d’argent (/carnetargent)</b><small>Ce que tu as gagné et dépensé ces 7 derniers jours, et d’où ça vient : monstres, pêche, mine, ventes, achats, forge, maison, quêtes… Les admins le voient aussi dans la fiche Infos du joueur.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>📊 Comparer les montures (/comparermontures)</b><small>Toutes tes montures dans un tableau : vitesse, vol, nage, pouvoir et attaque spéciale. Trie-les et choisis la meilleure en un clic. Aussi dans l’écurie.</small></div>');
  AIDE_EXTRA.push('📒 /carnetargent : l’argent gagné et dépensé ces 7 derniers jours');
  AIDE_EXTRA.push('📊 /comparermontures : tes montures côte à côte (vitesse, vol, pouvoir)');
  ACT_INFO['/carnetargent'] = ['argent', '📒 Carnet d’argent', 'Ce que tu as gagné et dépensé ces 7 derniers jours, et d’où ça vient.'];
  ACT_INFO['/comparermontures'] = ['aventure', '📊 Comparer mes montures', 'Vitesse, vol, nage, pouvoir et attaque spéciale de toutes tes montures.'];
  ACTIVITIES.push(['📒 Carnet d’argent', '/carnetargent'], ['📊 Comparer mes montures', '/comparermontures']);
  CMD_EXTRA.push(['Carnet d’argent (7 jours)', '/carnetargent', false], ['Comparer mes montures', '/comparermontures', false]);
})();
