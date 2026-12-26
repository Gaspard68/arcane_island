/* ===== Module 108 : livre de recettes (/cuisine) — mélange poissons et récoltes du potager pour des plats plus forts et plus longs ===== */
(() => {
  'use strict';

  /* ingrédients : récoltes du potager (S.garden.crops) et poissons (S.fish) par rareté : c commun, r rare, e épique, l légendaire */
  const FISHN = {c: 'poisson commun', r: 'poisson rare', e: 'poisson épique', l: 'poisson légendaire'};
  const RECIPES = [
    {k: 'soupe', ico: '🍲', name: 'Soupe de carottes', need: {carotte: 3}, kind: 'regen', min: 10, txt: '❤️ toute ta vie tout de suite, puis +1 % de vie par seconde pendant 10 min'},
    {k: 'salade', ico: '🥗', name: 'Salade de fraises', need: {fraise: 3}, kind: 'vite', min: 15, txt: '👟 +20 % de vitesse pendant 15 min'},
    {k: 'grille', ico: '🐟', name: 'Poisson grillé aux herbes', need: {f_c: 1, herbe: 1}, kind: 'xp', min: 10, txt: '⭐ +30 % d’expérience pendant 10 min'},
    {k: 'tarte', ico: '🥧', name: 'Tarte à la citrouille', need: {citrouille: 2, fraise: 1}, kind: 'force', min: 15, txt: '⚔️ +25 % de dégâts pendant 15 min'},
    {k: 'sushi', ico: '🍣', name: 'Plateau de sushis', need: {f_r: 2}, kind: 'armure', min: 10, txt: '🛡️ −30 % de dégâts reçus pendant 10 min'},
    {k: 'bento', ico: '🍱', name: 'Bento du pêcheur', need: {f_c: 3, carotte: 1}, kind: 'minerai', min: 10, txt: '⛏️ minerais en double pendant 10 min'},
    {k: 'festin', ico: '🌸', name: 'Festin de lune', need: {lune: 1, f_r: 1, citrouille: 1}, kind: 'or', min: 10, txt: '💰 +50 % d’argent sur les monstres pendant 10 min'},
    {k: 'royal', ico: '👑', name: 'Plat du roi', need: {f_e: 1, lune: 1, herbe: 2}, kind: 'royal', min: 10, txt: '👑 +25 % de dégâts, +30 % d’expérience et −20 % de dégâts reçus pendant 10 min'}
  ];
  const on = k => !!(S && S.cook && S.cook.until > srvNow() && (S.cook.k === k || (S.cook.k === 'royal' && ['force', 'xp', 'armure'].includes(k))));
  /* les effets des nouveaux plats (vitesse, dégâts et minerais passent déjà par le jeu : cookOn) */
  HOOK.xp.push(() => on('xp') ? 1.3 : 1);
  HOOK.gold.push(() => on('or') ? 1.5 : 1);
  HOOK.hurt.push(() => on('armure') ? (S.cook.k === 'royal' ? 0.8 : 0.7) : 1);
  HOOK.hit.push(() => S && S.cook && S.cook.k === 'royal' && S.cook.until > srvNow() ? 1.25 : 1); /* le Plat du roi : dégâts (cookOn('force') ne le voit pas) */
  let rt = 0;
  HOOK.tick.push(dt => { if (!S || !on('regen') || player.dying) return; rt += dt; if (rt >= 1) { rt = 0; if (S.hp < maxHp()) { S.hp = Math.min(maxHp(), S.hp + maxHp() * 0.01); refreshHud(); } } });

  const crops = () => { try { return gardenS().crops; } catch (e) { return {}; } };
  const fishOf = r => Object.keys(S.fish || {}).filter(k => { const F = FISH_DB[k.replace('*', '')]; return F && F.rar === r && S.fish[k] > 0; }).sort((a, b) => (a.endsWith('*') ? 1 : 0) - (b.endsWith('*') ? 1 : 0)); /* les poissons dorés en dernier */
  const have = ing => ing.startsWith('f_') ? fishOf(ing.slice(2)).reduce((n, k) => n + S.fish[k], 0) : (crops()[ing] || 0);
  const ingName = ing => ing.startsWith('f_') ? FISHN[ing.slice(2)] : (CROPS[ing] ? `${CROPS[ing].ico} ${CROPS[ing].name}` : ing);
  const canCook = R => Object.entries(R.need).every(([i, n]) => have(i) >= n);
  const placeOk = () => !!(W && (W.market || W.baseIsle || W.hub || W.depart));

  function cook(k) {
    const R = RECIPES.find(r => r.k === k); if (!R || !S) return;
    if (!placeOk()) { toast('On cuisine au feu de camp : Île du Commerce, île Base ou île principale', '#ff9a8b'); return; }
    if (!canCook(R)) { toast('Il te manque des ingrédients', '#ff9a8b'); return; }
    Object.entries(R.need).forEach(([i, n]) => {
      if (i.startsWith('f_')) { let left = n; for (const fk of fishOf(i.slice(2))) { const t = Math.min(left, S.fish[fk]); S.fish[fk] -= t; if (!S.fish[fk]) delete S.fish[fk]; left -= t; if (!left) break; } }
      else { const C = crops(); C[i] -= n; if (!C[i]) delete C[i]; }
    });
    if (R.kind === 'regen') S.hp = maxHp();
    S.cook = {k: R.kind, until: srvNow() + R.min * 60000, txt: `${R.ico} ${R.name} : ${R.txt}`};
    S.b108 = S.b108 || {}; S.b108[k] = (S.b108[k] || 0) + 1;
    toast(`${R.ico} ${R.name} cuisiné : ${R.txt}`, '#7ee0a1'); sfx('level', 0.25);
    refreshHud(true); persist(); renderPanel();
  }
  SAVE_MAPS.push('b108');
  if (typeof SAVE_LABELS !== 'undefined') SAVE_LABELS.b108 = 'Recettes cuisinées';

  PANELS.b108 = {
    title: () => '🍳 Livre de recettes',
    html: () => {
      if (!S) return '';
      let h = '<small>Mélange tes <b>récoltes du potager</b> (/jardin) et tes <b>poissons</b> (/poissons) pour des plats plus forts et plus longs que les ingrédients seuls. Un seul plat marche à la fois : le nouveau remplace l’ancien. On cuisine au feu de camp : Île du Commerce, île Base ou île principale.</small>';
      if (S.cook && S.cook.until > srvNow()) h += `<div class="item" style="background:#eafbe9"><b>🍽️ Plat actif : ${esc(S.cook.txt || S.cook.k)}</b><small>Encore ${Math.ceil((S.cook.until - srvNow()) / 60000)} min</small></div>`;
      if (!placeOk()) h += '<div class="item" style="background:#fff3e0"><small>🔥 Ici, il n’y a pas de feu de camp : va sur l’Île du Commerce, l’île Base ou une île principale pour cuisiner.</small></div>';
      h += RECIPES.map(R => {
        const ok = canCook(R), made = (S.b108 && S.b108[R.k]) || 0;
        const ings = Object.entries(R.need).map(([i, n]) => { const hv = have(i); return `<span style="color:${hv >= n ? '#1f8a4c' : '#c22a3a'}">${n} × ${esc(ingName(i))} (${fmt(hv)})</span>`; }).join(' · ');
        return `<div class="item plat249" style="gap:3px">${window.dessinPlat ? dessinPlat(R.k) : ''}<b>${window.dessinPlat ? '' : R.ico} ${esc(R.name)}${made ? ` <small style="opacity:.6">· cuisiné ${fmt(made)} fois</small>` : ''}</b><small>${esc(R.txt)}</small><small>${ings}</small><div><button class="btn ${ok ? 'green' : 'alt'}" data-act="b108_cook" data-k="${R.k}"${ok ? '' : ' disabled'}>🍳 Cuisiner</button></div></div>`;
      }).join('');
      return h + '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn alt" data-act="cmd" data-cmd="/jardin">🥕 Potager</button><button class="btn alt" data-act="cmd" data-cmd="/poissons">🐟 Poissons</button><button class="btn alt" data-act="cmd" data-cmd="/livrecuisine">📖 Livre de cuisine</button></div>';
    }
  };
  ACTS.b108_cook = b => cook(b.dataset.k);
  CMDS['/cuisine'] = () => openPanel('b108');
  CMDS['/cuisiner'] = CMDS['/cuisine'];

  HELP_EXTRA.push('<div class="item"><b>🍳 Livre de recettes (/cuisine)</b><small>Mélange tes récoltes du potager et tes poissons pour des plats plus forts et plus longs : soupe de carottes (vie qui remonte toute seule), salade de fraises (vitesse), poisson grillé (expérience), tarte à la citrouille (dégâts), sushis (moins de dégâts reçus), bento (minerais en double), festin de lune (plus d’argent) et le Plat du roi (un peu de tout). Un seul plat à la fois, au feu de camp.</small></div>');
  AIDE_EXTRA.push('🍳 /cuisine : livre de recettes (poissons + récoltes = plats à bonus de 10 à 15 minutes)');
  ACTIVITIES.push(['🍳 Livre de recettes', '/cuisine']);
  ACT_INFO['/cuisine'] = ['combat', '🍳 Livre de recettes', 'Mélange poissons et récoltes du potager pour des plats à bonus : vie, vitesse, expérience, dégâts, protection, argent.'];
  CMD_EXTRA.push(['Livre de recettes (cuisine)', '/cuisine', false]);
})();
