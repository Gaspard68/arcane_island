/* Brouillon 29 : Bijouterie — bagues et colliers avec tes gemmes (S.gemmes.stock du module Économie) à porter pour un bonus */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  SAVE_MAPS.push('b029');
  const BJ = () => { S.b029 = Object.assign({inv: {}, bague: null, collier: null, made: 0}, obj(S.b029)); S.b029.inv = obj(S.b029.inv); return S.b029; };
  /* mêmes gemmes que /gemmes (économie.js) : on lit et on retire dans S.gemmes.stock */
  const gstock = () => { S.gemmes = Object.assign({stock: {}, sertie: {}}, obj(S.gemmes)); S.gemmes.stock = obj(S.gemmes.stock); return S.gemmes.stock; };
  const GEM = {
    rubis: {de: 'au rubis', name: 'Rubis', ico: '🔴', fx: 'force', d: 'de dégâts'},
    saphir: {de: 'au saphir', name: 'Saphir', ico: '🔵', fx: 'vie', d: 'de vie max'},
    emeraude: {de: 'à l’émeraude', name: 'Émeraude', ico: '🟢', fx: 'vite', d: 'de vitesse'},
    topaze: {de: 'à la topaze', name: 'Topaze', ico: '🟡', fx: 'or', d: 'd’argent sur les monstres'},
    amethyste: {de: 'à l’améthyste', name: 'Améthyste', ico: '🟣', fx: 'mana', d: 'de mana max'}
  };
  /* bague : 1 gemme ; collier : 2 gemmes pareilles, plus fort. La vitesse compte moitié (sinon trop rapide) */
  const KIND = {
    bague: {name: 'Bague', ico: '💍', gems: 1, ore: {fer: 5}, gold: 2000, v: 0.08},
    collier: {name: 'Collier', ico: '📿', gems: 2, ore: {or: 4, perle: 2}, gold: 8000, v: 0.15}
  };
  const key = (kind, g) => kind + '_' + g;
  const parse = k => { const [kind, g] = String(k).split('_'); return KIND[kind] && GEM[g] ? {kind, g} : null; };
  const jName = k => { const p = parse(k); return p ? `${KIND[p.kind].name} ${GEM[p.g].de}` : k; };
  const jIco = k => { const p = parse(k); return p ? KIND[p.kind].ico : '💎'; };
  const pct = (kind, g) => Math.round(KIND[kind].v * (GEM[g].fx === 'vite' ? 0.5 : 1) * 100);
  const jFx = k => { const p = parse(k); return p ? `+${pct(p.kind, p.g)} % ${GEM[p.g].d}` : ''; };
  const oreName = k => ORES[k] ? ORES[k].name : k;
  const canMake = (kind, g) => { const K = KIND[kind]; return (+gstock()[g] || 0) >= K.gems && S.gold >= K.gold && Object.entries(K.ore).every(([o, n]) => (S.ores[o] || 0) >= n); };

  function mult(fx) {
    if (!S || !S.b029) return 1; let m = 1;
    ['bague', 'collier'].forEach(slot => { const k = S.b029[slot], p = k && parse(k); if (p && p.kind === slot && GEM[p.g].fx === fx) m *= 1 + pct(p.kind, p.g) / 100; });
    return m;
  }
  HOOK.hit.push(() => mult('force'));
  HOOK.maxHp.push(() => mult('vie'));
  HOOK.speed.push(() => mult('vite'));
  HOOK.gold.push(() => mult('or'));
  HOOK.maxMana.push(() => mult('mana'));

  PANELS.b029 = {
    title: () => '💍 Bijouterie',
    html: () => {
      const J = BJ(), G2 = gstock();
      let h = item('Tes bijoux portés', `💍 Bague : ${J.bague ? jName(J.bague) + ' (' + jFx(J.bague) + ')' : 'aucune'}<br>📿 Collier : ${J.collier ? jName(J.collier) + ' (' + jFx(J.collier) + ')' : 'aucun'}<br>Tu peux porter 1 bague et 1 collier en même temps. Les gemmes se trouvent en minant ou sur les boss (/gemmes).`);
      h += row((J.bague ? btn('b029_off', 'Enlever la bague', ' data-k="bague"', 'alt') : '') + (J.collier ? btn('b029_off', 'Enlever le collier', ' data-k="collier"', 'alt') : ''));
      h += item('💎 Tes gemmes', Object.entries(GEM).map(([g, x]) => `${x.ico} ${x.name} : ${+G2[g] || 0}`).join(' · '));
      Object.entries(KIND).forEach(([kind, K]) => {
        h += `<b>${K.ico} Fabriquer un${kind === 'bague' ? 'e' : ''} ${K.name.toLowerCase()} : ${K.gems} gemme(s) + ${Object.entries(K.ore).map(([o, n]) => `${n} ${oreName(o)} (${fmt(S.ores[o] || 0)})`).join(' + ')} + ${fmt(K.gold)} $</b><div class="bgrid">`
          + Object.entries(GEM).map(([g, x]) => `<div class="item"><b>${x.ico} ${jName(key(kind, g))}</b><small>+${pct(kind, g)} % ${x.d}</small>${window.essayer249 ? `<button class="btn alt" data-act="essai249" data-t="bijou" data-k="${key(kind, g)}">👀 Essayer</button>` : ''}${canMake(kind, g) ? btn('b029_make', 'Fabriquer', ` data-k="${key(kind, g)}"`, 'green') : '<small style="color:#ff9a8b">Il te manque quelque chose</small>'}</div>`).join('') + '</div>';
      });
      const inv = Object.entries(J.inv).filter(([k, n]) => n > 0 && parse(k));
      h += '<b>Ta boîte à bijoux</b><div class="bgrid">' + (inv.map(([k, n]) => `<div class="item"><b>${jIco(k)} ${jName(k)} × ${n}</b><small>${jFx(k)}</small>${btn('b029_wear', 'Porter', ` data-k="${k}"`, 'green')}</div>`).join('') || '<small>Ta boîte est vide.</small>') + '</div>';
      return h;
    }
  };
  ACTS.b029_make = b => {
    const p = parse(b.dataset.k); if (!p) return; const K = KIND[p.kind];
    if (!canMake(p.kind, p.g)) { toast('Il te manque des gemmes, des minerais ou de l’argent', '#ff9a8b'); sfx('error', 0.2); return; }
    const G2 = gstock(); G2[p.g] -= K.gems; S.gold -= K.gold; Object.entries(K.ore).forEach(([o, n]) => { S.ores[o] -= n; });
    const J = BJ(), k = key(p.kind, p.g); J.inv[k] = (+J.inv[k] || 0) + 1; J.made++;
    sfx('magic', 0.3); toast(`${K.ico} Tu as fabriqué : ${jName(k)} !`, '#7ee0a1'); persist(); renderPanel(); refreshHud(true); achCheck();
  };
  ACTS.b029_wear = b => {
    const k = b.dataset.k, p = parse(k), J = BJ(); if (!p || !(J.inv[k] > 0)) return;
    const old = J[p.kind]; if (old) J.inv[old] = (+J.inv[old] || 0) + 1;
    J.inv[k]--; if (!J.inv[k]) delete J.inv[k]; J[p.kind] = k;
    sfx('item', 0.3); toast(`${jIco(k)} Tu portes : ${jName(k)} (${jFx(k)})`, '#7ee0a1'); persist(); renderPanel(); refreshHud(true);
  };
  ACTS.b029_off = b => {
    const slot = b.dataset.k, J = BJ(); if (!KIND[slot] || !J[slot]) return;
    J.inv[J[slot]] = (+J.inv[J[slot]] || 0) + 1; J[slot] = null; S.hp = Math.min(S.hp, maxHp()); S.mana = Math.min(S.mana, maxMana());
    persist(); renderPanel(); refreshHud(true);
  };

  CMDS['/bijoux'] = () => openPanel('b029');
  CMDS['/bijouxok'] = () => { if (!admin()) return; const G2 = gstock(); Object.keys(GEM).forEach(g => { G2[g] = (+G2[g] || 0) + 2; }); S.ores.fer = (S.ores.fer || 0) + 20; S.ores.or = (S.ores.or || 0) + 10; S.ores.perle = (S.ores.perle || 0) + 6; S.gold += 30000; persist(); openPanel('b029'); log('Admin : +2 de chaque gemme, fer, or, perles et 30 000 $.', '#c9bfff'); };

  ACT_INFO['/bijoux'] = ['collection', '💍 Bijouterie', 'Avec tes gemmes et des minerais, fabrique des bagues et des colliers. Porte 1 bague et 1 collier pour un bonus : dégâts, vie, vitesse, argent ou mana.'];
  ACTIVITIES.push(['💍 Bijouterie', '/bijoux']);
  HELP_EXTRA.push(item('💍 Bijouterie', 'Une bague = 1 gemme + 5 fer + 2 000 $ (+8 %). Un collier = 2 gemmes pareilles + 4 or + 2 perles + 8 000 $ (+15 %). Rubis : dégâts, saphir : vie, émeraude : vitesse (moitié moins), topaze : argent, améthyste : mana. Porte 1 bague et 1 collier. (/bijoux)'));
  AIDE_EXTRA.push('💍 Bijouterie (/bijoux) : bagues et colliers avec tes gemmes, pour un bonus');
  CMD_EXTRA.push(['Bijouterie', '/bijoux', false], ['Bijouterie : gemmes + minerais', '/bijouxok', true]);
  GIFT_KINDS.b029 = {label: '💍 Bijoux', max: 20, list: () => Object.keys(KIND).flatMap(kind => Object.keys(GEM).map(g => [key(kind, g), jName(key(kind, g))])), name: k => jName(k), give: (k, n) => { if (!parse(k)) return; const J = BJ(); J.inv[k] = (+J.inv[k] || 0) + n; }};
})();
