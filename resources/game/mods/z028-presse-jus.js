/* Brouillon 28 : Presse à jus — fais des jus avec tes récoltes (potager) et ton miel : un petit bonus à la fois */
(() => {
  'use strict';
  const MIN = 60000;
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const mins = ms => { const m = Math.max(0, Math.ceil(ms / MIN)); return `${m} min`; };
  SAVE_MAPS.push('b028');
  const JU = () => { S.b028 = Object.assign({stock: {}, on: null, made: 0}, obj(S.b028)); S.b028.stock = obj(S.b028.stock); return S.b028; };
  const crops = () => (gardenS() || {crops: {}}).crops;
  const miel = () => Math.floor((S.metiers && S.metiers.ruche && +S.metiers.ruche.miel) || 0);

  /* fx : bonus ; v : force du bonus ; un seul jus actif (un nouveau jus remplace l’ancien) */
  const ING = {carotte: '🥕 carotte', fraise: '🍓 fraise', citrouille: '🎃 citrouille', herbe: '🌿 herbe magique', lune: '🌸 fleur de lune', miel: '🍯 miel'};
  const JUICE = {
    carotte: {name: 'Jus de carotte', ico: '🥕', need: {carotte: 3}, fx: 'xp', v: 0.1, dur: 10 * MIN, d: '+10 % d’XP sur les monstres'},
    fraise: {name: 'Jus de fraise', ico: '🍓', need: {fraise: 2}, fx: 'vite', v: 0.1, dur: 10 * MIN, d: '+10 % de vitesse'},
    citrouille: {name: 'Jus de citrouille', ico: '🎃', need: {citrouille: 1}, fx: 'force', v: 0.1, dur: 10 * MIN, d: '+10 % de dégâts'},
    herbe: {name: 'Jus d’herbe magique', ico: '🌿', need: {herbe: 2}, fx: 'mana', v: 0.15, dur: 10 * MIN, d: '+15 % de mana max'},
    miel: {name: 'Jus de fraise au miel', ico: '🍯', need: {fraise: 1, miel: 1}, fx: 'or', v: 0.1, dur: 10 * MIN, d: '+10 % d’argent sur les monstres'},
    arcenciel: {name: 'Jus arc-en-ciel', ico: '🌈', need: {carotte: 1, fraise: 1, citrouille: 1, lune: 1}, fx: 'tout', v: 0.06, dur: 15 * MIN, d: '+6 % de tout (dégâts, vitesse, XP, argent, mana)'}
  };
  const have = k => k === 'miel' ? miel() : (crops()[k] || 0);
  function take(k, n) { if (k === 'miel') { S.metiers.ruche.miel -= n; return; } const C = crops(); C[k] = (C[k] || 0) - n; if (C[k] <= 0) delete C[k]; }
  const ok = J => Object.entries(J.need).every(([k, n]) => have(k) >= n);
  const active = () => { const o = S && S.b028 && S.b028.on; return o && JUICE[o.k] && o.until > srvNow() ? JUICE[o.k] : null; };
  const mult = fx => { const J = active(); return J && (J.fx === fx || J.fx === 'tout') ? 1 + J.v : 1; };
  HOOK.hit.push(() => mult('force'));
  HOOK.speed.push(() => mult('vite'));
  HOOK.xp.push(() => mult('xp'));
  HOOK.gold.push(() => mult('or'));
  HOOK.maxMana.push(() => mult('mana'));

  PANELS.b028 = {
    title: () => '🧃 Presse à jus',
    html: () => {
      const P = JU(), J = active();
      let h = item('Presse tes fruits et légumes !', 'Avec les récoltes de ton potager (et le miel de tes ruches), fais des jus. Bois-en un pour un petit bonus de 10 minutes. Un seul jus marche à la fois : boire un nouveau jus remplace l’ancien (boire le même rallonge le temps).');
      h += item('🧃 Jus en cours', J ? `${J.ico} ${J.name} : ${J.d}, encore ${mins(P.on.until - srvNow())}` : 'Aucun.');
      h += '<b>Presser</b><div class="bgrid">' + Object.entries(JUICE).map(([k, Jx]) => `<div class="item"><b>${Jx.ico} ${Jx.name}</b><small>${Jx.d} · ${Jx.dur / MIN} min<br>${Object.entries(Jx.need).map(([i, n]) => `${n} × ${ING[i]} (${have(i)})`).join(', ')}</small>${ok(Jx) ? btn('b028_make', 'Presser', ` data-k="${k}"`, 'green') : '<small style="color:#ff9a8b">Il te manque des fruits</small>'}</div>`).join('') + '</div>';
      const inv = Object.entries(P.stock).filter(([k, n]) => n > 0 && JUICE[k]);
      h += '<b>Tes bouteilles</b><div class="bgrid">' + (inv.map(([k, n]) => `<div class="item"><b>${JUICE[k].ico} ${JUICE[k].name} × ${n}</b>${row(btn('b028_drink', 'Boire', ` data-k="${k}"`, 'green'))}</div>`).join('') || '<small>Pas encore de jus.</small>') + '</div>';
      return h;
    }
  };
  ACTS.b028_make = b => {
    const k = b.dataset.k, J = JUICE[k]; if (!J) return;
    if (!ok(J)) { toast('Il te manque des fruits', '#ff9a8b'); sfx('error', 0.2); return; }
    Object.entries(J.need).forEach(([i, n]) => take(i, n)); const P = JU(); P.stock[k] = (+P.stock[k] || 0) + 1; P.made++;
    sfx('splash', 0.3); toast(`${J.ico} Tu as pressé un ${J.name} !`, '#7ee0a1'); persist(); renderPanel(); achCheck();
  };
  ACTS.b028_drink = b => {
    const k = b.dataset.k, J = JUICE[k], P = JU(); if (!J || !(P.stock[k] > 0)) return;
    P.stock[k]--; if (!P.stock[k]) delete P.stock[k];
    const now = srvNow(), base = P.on && P.on.k === k && P.on.until > now ? P.on.until : now; P.on = {k, until: base + J.dur};
    sfx('potion', 0.3); toast(`${J.ico} Glou glou ! ${J.d} pendant ${mins(P.on.until - now)}`, '#7ee0a1'); persist(); renderPanel(); refreshHud(true);
  };
  let tk = 0, was = false;
  HOOK.tick.push(dt => { tk += dt; if (tk < 1) return; tk = 0; if (!S || !S.b028) return; const on = !!active(); if (was && !on) { toast('🧃 Ton jus ne fait plus effet.', '#c9bfff'); S.mana = Math.min(S.mana, maxMana()); refreshHud(true); } was = on; });

  CMDS['/jus'] = () => openPanel('b028');
  CMDS['/jusok'] = () => { if (!admin()) return; const C = crops(); ['carotte', 'fraise', 'citrouille', 'herbe', 'lune'].forEach(k => { C[k] = (C[k] || 0) + 5; }); persist(); openPanel('b028'); log('Admin : +5 de chaque récolte pour la presse à jus.', '#c9bfff'); };

  ACT_INFO['/jus'] = ['argent', '🧃 Presse à jus', 'Presse les fruits et légumes de ton potager pour faire des jus. Chaque jus donne un petit bonus pendant 10 minutes.'];
  ACTIVITIES.push(['🧃 Presse à jus', '/jus']);
  HELP_EXTRA.push(item('🧃 Presse à jus', 'Avec tes carottes, fraises, citrouilles, herbes magiques, fleurs de lune et ton miel, fais 6 jus : +10 % d’XP, de vitesse, de dégâts, d’argent, +15 % de mana, ou le jus arc-en-ciel (+6 % de tout). Un seul jus à la fois. (/jus)'));
  AIDE_EXTRA.push('🧃 Presse à jus (/jus) : des jus de fruits qui donnent de petits bonus');
  CMD_EXTRA.push(['Presse à jus', '/jus', false], ['Presse à jus : +5 récoltes', '/jusok', true]);
  GIFT_KINDS.b028 = {label: '🧃 Jus de fruits', max: 100, list: () => Object.entries(JUICE).map(([k, J]) => [k, J.ico + ' ' + J.name]), name: k => JUICE[k] ? JUICE[k].name : k, give: (k, n) => { if (!JUICE[k]) return; const P = JU(); P.stock[k] = (+P.stock[k] || 0) + n; }};
})();
