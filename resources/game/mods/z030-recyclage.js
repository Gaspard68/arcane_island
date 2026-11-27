/* Brouillon 30 : Recyclage — transforme les vieilles armes (coffre, doubles) en minerais + un peu d’argent, et les petits poissons en nourriture pour la ferme */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  SAVE_MAPS.push('b030');
  const RC = () => { S.b030 = Object.assign({n: 0, gold: 0, ores: 0, feed: 0}, obj(S.b030)); return S.b030; };
  const here = () => (typeof canSell === 'function' && canSell()) || (IS_ADMIN && S.cheats);

  /* une arme qu’on ne recycle jamais : quête, arme de tenue, forgée à la main, canne à pêche */
  const keep = id => { const w = WEAPONS[id]; return !w || w.quest || w.outfitWeapon || w.forged || id === 'canne'; };
  /* le minerai dépend de la force de l’arme */
  const oreOf = w => { const d = +w.dmg || 10; return d < 60 ? 'fer' : d < 150 ? 'mithril' : d < 300 ? 'titane' : 'astralite'; };
  const value = (id, L) => {
    const w = WEAPONS[id], ore = oreOf(w), n = Math.max(1, Math.round(L * 1.5 + (+w.dmg || 10) / 80));
    const gold = typeof sellValue === 'function' ? Math.round(sellValue(id, L).gold * 0.25) : 10 * L;
    return {ore, n, gold, bois: L, pierre: L};
  };
  /* ce qu’on peut recycler : les armes du coffre, et les exemplaires en double dans le sac (on garde le meilleur niveau) */
  function list() {
    const out = [];
    Object.entries(obj(S.chest)).forEach(([id, st]) => { if (keep(id)) return; Object.entries(obj(st)).forEach(([L, n]) => { if (+n > 0) out.push({src: 'chest', id, L: +L, n: +n}); }); });
    (S.weapons || []).forEach(id => {
      if (keep(id) || typeof wStock !== 'function') return; const st = wStock(id), Ls = Object.keys(st).map(Number).filter(L => st[L] > 0).sort((a, b) => b - a);
      Ls.forEach((L, i) => { const extra = i === 0 ? st[L] - 1 : st[L]; if (extra > 0) out.push({src: 'bag', id, L, n: extra}); });
    });
    return out;
  }
  const fishList = () => Object.entries(S.fish || {}).filter(([k, n]) => n > 0 && !k.endsWith('*') && FISH_DB[k] && FISH_DB[k].rar === 'c');
  const FEED_PER_FISH = 2;

  function recycle(e, n) {
    const v = value(e.id, e.L);
    if (e.src === 'chest') { const st = S.chest[e.id]; st[e.L] -= n; if (!(st[e.L] > 0)) delete st[e.L]; if (!Object.keys(st).length) delete S.chest[e.id]; }
    else { const st = wStock(e.id); st[e.L] -= n; if (!(st[e.L] > 0)) delete st[e.L]; }
    S.ores[v.ore] = (S.ores[v.ore] || 0) + v.n * n; S.gold += v.gold * n; S.res.bois = (S.res.bois || 0) + v.bois * n; S.res.pierre = (S.res.pierre || 0) + v.pierre * n;
    const R2 = RC(); R2.n += n; R2.gold += v.gold * n; R2.ores += v.n * n;
    return v;
  }

  PANELS.b030 = {
    title: () => '♻️ Recyclage',
    html: () => {
      const R2 = RC(), L = list(), F = fishList();
      let h = item(`♻️ ${fmt(R2.n)} objet(s) recyclé(s) · ${fmt(R2.ores)} minerai(s) récupéré(s)`, 'Tes vieilles armes rangées dans le coffre et tes armes en double (on garde toujours la meilleure) deviennent des minerais, du bois, de la pierre et un peu d’argent. C’est moins d’argent qu’à la vente, mais tu récupères des minerais pour la forge ! Les armes de quête et de tenue ne se recyclent pas.');
      if (!here()) h += item('📍 Où recycler ?', 'Va sur ton île Base ou sur une île principale (là où il y a un marchand).');
      h += '<b>Armes à recycler</b><div class="bgrid">' + (L.map((e, i) => { const v = value(e.id, e.L); return `<div class="item"><b>⚔️ ${esc(WEAPONS[e.id].name)} niv ${e.L} × ${e.n}</b><small>${e.src === 'chest' ? 'Dans le coffre' : 'En double dans ton sac'}<br>Chacune : ${v.n} ${ORES[v.ore] ? ORES[v.ore].name : v.ore} + ${v.bois} bois + ${v.pierre} pierre + ${fmt(v.gold)} $</small>${here() ? row(btn('b030_go', 'Recycler 1', ` data-k="${i}" data-n="1"`, 'alt') + (e.n > 1 ? btn('b030_go', 'Tout', ` data-k="${i}" data-n="all"`, 'green') : '')) : ''}</div>`; }).join('') || '<small>Rien à recycler : ton coffre n’a pas de vieilles armes et tu n’as pas de doubles.</small>') + '</div>';
      const nf = F.reduce((s, [, n]) => s + n, 0);
      h += item(`🐟 Composteur : ${nf} petit(s) poisson(s) commun(s)`, `Chaque poisson commun donne ${FEED_PER_FISH} portions de nourriture pour les animaux de ta ferme. Les poissons rares et dorés ne vont jamais au composteur.`);
      if (nf && here()) h += row(btn('b030_fish', `Tout composter (+${nf * FEED_PER_FISH} portions)`, '', 'green'));
      return h;
    }
  };
  ACTS.b030_go = b => {
    if (!here()) { toast('Va sur ton île Base ou une île principale', '#ff9a8b'); return; }
    const e = list()[+b.dataset.k]; if (!e) return; const n = b.dataset.n === 'all' ? e.n : 1;
    const v = recycle(e, n); if (e.src === 'bag' && typeof renderHotbar === 'function') renderHotbar();
    sfx('heavy', 0.3); toast(`♻️ Recyclé : ${n} × ${WEAPONS[e.id].name} → +${v.n * n} ${ORES[v.ore] ? ORES[v.ore].name : v.ore}, +${fmt(v.gold * n)} $`, '#7ee0a1');
    persist(); renderPanel(); refreshHud(true); achCheck();
  };
  ACTS.b030_fish = () => {
    if (!here()) return; let n = 0; fishList().forEach(([k, c]) => { n += c; delete S.fish[k]; }); if (!n) return;
    if (!S.ferme || typeof S.ferme !== 'object') S.ferme = {}; S.ferme.feed = Math.max(0, +S.ferme.feed || 0) + n * FEED_PER_FISH; RC().feed += n * FEED_PER_FISH;
    sfx('splash', 0.3); toast(`🌱 ${n} poisson(s) compostés : +${n * FEED_PER_FISH} portions pour ta ferme`, '#7ee0a1'); persist(); renderPanel();
  };

  CMDS['/recyclage'] = () => openPanel('b030');
  CMDS['/recyclageok'] = () => {
    if (!admin()) return; S.chest = S.chest || {};
    const ids = Object.keys(WEAPONS).filter(id => !keep(id) && WEAPONS[id].price > 0).slice(0, 3);
    ids.forEach((id, i) => { const st = S.chest[id] = obj(S.chest[id]); st[i + 1] = (+st[i + 1] || 0) + 2; });
    persist(); openPanel('b030'); log('Admin : 3 vieilles armes (×2) mises dans ton coffre pour tester le recyclage.', '#c9bfff');
  };

  ACT_INFO['/recyclage'] = ['argent', '♻️ Recyclage', 'Transforme tes vieilles armes du coffre et tes armes en double en minerais, bois, pierre et un peu d’argent. Les petits poissons deviennent de la nourriture pour ta ferme.'];
  ACTIVITIES.push(['♻️ Recyclage', '/recyclage']);
  HELP_EXTRA.push(item('♻️ Recyclage', 'À la Base ou sur une île principale, recycle les armes rangées dans ton coffre et tes armes en double : tu récupères du fer, du mithril, du titane ou de l’astralite (selon la force de l’arme), du bois, de la pierre et un peu d’argent. Le composteur change tes poissons communs en nourriture pour la ferme. (/recyclage)'));
  AIDE_EXTRA.push('♻️ Recyclage (/recyclage) : vieilles armes → minerais, poissons communs → nourriture de la ferme');
  CMD_EXTRA.push(['Recyclage', '/recyclage', false], ['Recyclage : vieilles armes au coffre', '/recyclageok', true]);
  ACH.push({id: 'b030', name: 'Recycleur', what: 'objets recyclés', t: [10, 100, 500], title: 'Ami de la planète', get: () => (S.b030 && +S.b030.n) || 0});
})();
