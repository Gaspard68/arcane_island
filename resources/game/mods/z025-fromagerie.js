/* Brouillon 25 : Fromagerie — le lait de la ferme devient du fromage ; le manger donne un bonus de vie max pendant un moment */
(() => {
  'use strict';
  const MIN = 60000;
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const arr = v => Array.isArray(v) ? v : Object.values(v || {});
  const mins = ms => { const m = Math.max(0, Math.ceil(ms / MIN)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
  SAVE_MAPS.push('b025');
  const FR = () => {
    S.b025 = Object.assign({stock: {}, cave: [], buff: null, made: 0}, obj(S.b025));
    S.b025.stock = obj(S.b025.stock); S.b025.cave = arr(S.b025.cave); return S.b025;
  };
  const fStock = () => { if (!S.ferme || typeof S.ferme !== 'object') S.ferme = {}; S.ferme.stock = obj(S.ferme.stock); return S.ferme.stock; };
  const lait = () => Math.floor(+fStock().lait || 0);

  /* lait = bouteilles de lait ; age = temps dans la cave ; hp = bonus de vie max ; dur = durée du bonus */
  const CHEESE = {
    frais: {name: 'Fromage frais', ico: '🧀', lait: 2, age: 0, hp: 0.1, dur: 10 * MIN, sell: 1000},
    tomme: {name: 'Tomme de l’île', ico: '🧀', lait: 3, age: 30 * MIN, hp: 0.2, dur: 15 * MIN, sell: 1900},
    bleu: {name: 'Bleu des grottes', ico: '🧀', lait: 4, age: 2 * 60 * MIN, hp: 0.3, dur: 20 * MIN, sell: 3500},
    meule: {name: 'Grande meule dorée', ico: '🟡', lait: 6, age: 6 * 60 * MIN, hp: 0.4, dur: 30 * MIN, sell: 7000}
  };
  const CAVE_MAX = 4;
  const buffOn = () => { const b = S && S.b025 && S.b025.buff; return b && CHEESE[b.k] && b.until > srvNow() ? b : null; };
  HOOK.maxHp.push(() => { const b = buffOn(); return b ? 1 + CHEESE[b.k].hp : 1; });

  PANELS.b025 = {
    title: () => '🧀 Fromagerie',
    html: () => {
      const F = FR(), now = srvNow(), b = buffOn();
      let h = item(`🥛 Ton lait : ${fmt(lait())} bouteille(s) · ${fmt(F.made)} fromage(s) fait(s)`, 'Avec le lait de tes vaches (/ferme), fais du fromage ! Le fromage frais est prêt tout de suite ; les autres vieillissent dans ta cave (même quand tu ne joues pas). Plus il est vieux, plus il donne de vie maximum quand tu le manges.');
      h += item('💪 Bonus en cours', b ? `${CHEESE[b.k].ico} ${CHEESE[b.k].name} : +${Math.round(CHEESE[b.k].hp * 100)} % de vie max, encore ${mins(b.until - now)}` : 'Aucun. Mange un fromage pour avoir plus de vie maximum !');
      h += '<b>Faire un fromage</b><div class="bgrid">' + Object.entries(CHEESE).map(([k, C]) => `<div class="item"><b>${C.ico} ${C.name}</b><small>${C.lait} 🥛 · ${C.age ? 'cave : ' + mins(C.age) : 'prêt tout de suite'}<br>❤️ +${Math.round(C.hp * 100)} % de vie max pendant ${C.dur / MIN} min</small>${lait() < C.lait ? '<small style="color:#ff9a8b">Pas assez de lait</small>' : C.age && F.cave.length >= CAVE_MAX ? '<small>Ta cave est pleine</small>' : btn('b025_make', 'Fabriquer', ` data-k="${k}"`, 'green')}</div>`).join('') + '</div>';
      h += `<b>🕳️ Ta cave (${F.cave.length} / ${CAVE_MAX})</b><div class="bgrid">` + (F.cave.map((c, i) => { const C = CHEESE[c.k]; if (!C) return ''; const done = now >= c.until; return `<div class="item"><b>${C.ico} ${C.name}</b><small>${done ? 'Il est prêt !' : 'Encore ' + mins(c.until - now)}</small>${done ? btn('b025_out', 'Sortir de la cave', ` data-k="${i}"`, 'green') : ''}</div>`; }).join('') || '<small>Ta cave est vide.</small>') + '</div>';
      const inv = Object.entries(F.stock).filter(([k, n]) => n > 0 && CHEESE[k]);
      h += '<b>Tes fromages</b><div class="bgrid">' + (inv.map(([k, n]) => `<div class="item"><b>${CHEESE[k].ico} ${CHEESE[k].name} × ${n}</b>${row(btn('b025_eat', 'Manger', ` data-k="${k}"`, 'green') + btn('b025_sell', `Vendre (${fmt(CHEESE[k].sell)} $)`, ` data-k="${k}"`, 'alt'))}</div>`).join('') || '<small>Pas encore de fromage.</small>') + '</div>';
      return h;
    }
  };
  ACTS.b025_make = b => {
    const k = b.dataset.k, C = CHEESE[k], F = FR(); if (!C) return;
    if (lait() < C.lait) { toast(`Il te faut ${C.lait} 🥛 laits`, '#ff9a8b'); sfx('error', 0.2); return; }
    if (C.age && F.cave.length >= CAVE_MAX) { toast('Ta cave est pleine', '#ff9a8b'); return; }
    fStock().lait = lait() - C.lait; F.made++;
    if (C.age) { F.cave.push({k, until: srvNow() + C.age}); toast(`🕳️ ${C.name} dans la cave : prêt dans ${mins(C.age)}`, '#7ee0a1'); }
    else { F.stock[k] = (+F.stock[k] || 0) + 1; toast(`${C.ico} Tu as fait un ${C.name} !`, '#7ee0a1'); }
    sfx('item', 0.3); persist(); renderPanel(); achCheck();
  };
  ACTS.b025_out = b => {
    const F = FR(), i = +b.dataset.k, c = F.cave[i]; if (!c || srvNow() < c.until || !CHEESE[c.k]) return;
    F.cave.splice(i, 1); F.stock[c.k] = (+F.stock[c.k] || 0) + 1; sfx('chest', 0.3); toast(`${CHEESE[c.k].ico} ${CHEESE[c.k].name} est prêt !`, '#ffc933'); persist(); renderPanel();
  };
  ACTS.b025_eat = b => {
    const k = b.dataset.k, C = CHEESE[k], F = FR(); if (!C || !(F.stock[k] > 0)) return;
    const cur = buffOn();
    if (cur && CHEESE[cur.k].hp > C.hp) { toast(`Ton bonus actuel (${CHEESE[cur.k].name}) est plus fort : garde ce fromage pour plus tard !`, '#c9bfff'); return; }
    F.stock[k]--; if (!F.stock[k]) delete F.stock[k];
    const base = cur && cur.k === k ? cur.until : srvNow(); F.buff = {k, until: base + C.dur};
    S.hp = Math.min(maxHp(), (S.hp || 0) + maxHp() * 0.1);
    sfx('potion', 0.3); toast(`${C.ico} Miam ! +${Math.round(C.hp * 100)} % de vie maximum pendant ${C.dur / MIN} min`, '#7ee0a1'); persist(); renderPanel(); refreshHud(true);
  };
  ACTS.b025_sell = b => { const k = b.dataset.k, C = CHEESE[k], F = FR(); if (!C || !(F.stock[k] > 0)) return; F.stock[k]--; if (!F.stock[k]) delete F.stock[k]; S.gold += C.sell; sfx('coin', 0.3); persist(); renderPanel(); refreshHud(true); };

  /* fin du bonus : on remet la vie dans la nouvelle limite */
  let tk = 0, was = false;
  HOOK.tick.push(dt => {
    tk += dt; if (tk < 1) return; tk = 0; if (!S || !S.b025) return;
    const on = !!buffOn();
    if (was && !on) { S.hp = Math.min(S.hp, maxHp()); refreshHud(true); toast('🧀 Ton bonus de fromage est fini.', '#c9bfff'); }
    was = on;
  });

  CMDS['/fromagerie'] = () => openPanel('b025');
  CMDS['/fromagerieok'] = () => { if (!admin()) return; const F = FR(); fStock().lait = lait() + 20; F.cave.forEach(c => { c.until = srvNow(); }); persist(); openPanel('b025'); log('Admin : +20 laits, la cave a fini.', '#c9bfff'); };

  ACT_INFO['/fromagerie'] = ['argent', '🧀 Fromagerie', 'Transforme le lait de ta ferme en fromage. Laisse-le vieillir dans ta cave : mangé, il te donne plus de vie maximum pendant un moment.'];
  ACTIVITIES.push(['🧀 Fromagerie', '/fromagerie']);
  HELP_EXTRA.push(item('🧀 Fromagerie', `Avec le lait de tes vaches, fais du fromage frais (tout de suite) ou mets une tomme, un bleu ou une grande meule dans ta cave (${CAVE_MAX} places, de 30 min à 6 h). Mange-le : de +10 % à +40 % de vie maximum pendant 10 à 30 min. (/fromagerie)`));
  AIDE_EXTRA.push('🧀 Fromagerie (/fromagerie) : le lait devient du fromage qui donne plus de vie max');
  CMD_EXTRA.push(['Fromagerie', '/fromagerie', false], ['Fromagerie : +20 laits, cave finie', '/fromagerieok', true]);
  GIFT_KINDS.b025 = {label: '🧀 Fromages', max: 100, list: () => Object.entries(CHEESE).map(([k, C]) => [k, C.ico + ' ' + C.name]), name: k => CHEESE[k] ? CHEESE[k].name : k, give: (k, n) => { if (!CHEESE[k]) return; const F = FR(); F.stock[k] = (+F.stock[k] || 0) + n; }};
})();
