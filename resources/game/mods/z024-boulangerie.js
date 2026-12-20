/* Brouillon 24 : Boulangerie — un four à pain : pain, croissants et tartes qui soignent (farine + œufs/lait de la ferme + récoltes du potager) */
(() => {
  'use strict';
  const MIN = 60000;
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const mins = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`; };
  const rer = () => { const pb = document.getElementById('panelBody'), sc = pb ? pb.scrollTop : 0; renderPanel(); if (pb) pb.scrollTop = sc; };
  SAVE_MAPS.push('b024');
  const BK = () => { S.b024 = Object.assign({farine: 0, stock: {}, four: null, baked: 0}, obj(S.b024)); S.b024.stock = obj(S.b024.stock); return S.b024; };
  const fStock = () => { if (!S.ferme || typeof S.ferme !== 'object') S.ferme = {}; S.ferme.stock = obj(S.ferme.stock); return S.ferme.stock; };
  const crops = () => (gardenS() || {crops: {}}).crops;
  const FARINE_PRICE = 60;

  /* need : farine (achetée), oeuf/lait (ferme), carotte/fraise/citrouille/herbe (potager). heal = part de la vie rendue ; t = temps de cuisson ; n = pièces par fournée */
  const ING = {farine: '🌾 farine', oeuf: '🥚 œuf', lait: '🥛 lait', fraise: '🍓 fraise', citrouille: '🎃 citrouille', carotte: '🥕 carotte'};
  const BREAD = {
    pain: {name: 'Pain croustillant', ico: '🥖', need: {farine: 2}, heal: 0.25, t: 2 * MIN, n: 3, sell: 120},
    croissant: {name: 'Croissant', ico: '🥐', need: {farine: 1, lait: 1, oeuf: 1}, heal: 0.45, t: 4 * MIN, n: 3, sell: 350},
    tartefraise: {name: 'Tarte aux fraises', ico: '🥧', need: {farine: 2, fraise: 2, oeuf: 1}, heal: 0.7, t: 6 * MIN, n: 2, sell: 900},
    tartecitrouille: {name: 'Tarte à la citrouille', ico: '🥧', need: {farine: 2, citrouille: 1, lait: 1, oeuf: 1}, heal: 1, mana: true, t: 8 * MIN, n: 2, sell: 1800}
  };
  const have = k => k === 'farine' ? BK().farine : (k === 'oeuf' || k === 'lait') ? Math.floor(+fStock()[k] || 0) : (crops()[k] || 0);
  function take(k, n) {
    if (k === 'farine') BK().farine -= n;
    else if (k === 'oeuf' || k === 'lait') fStock()[k] = Math.max(0, (+fStock()[k] || 0) - n);
    else { const C = crops(); C[k] = (C[k] || 0) - n; if (C[k] <= 0) delete C[k]; }
  }
  const ok = R2 => Object.entries(R2.need).every(([k, n]) => have(k) >= n);
  const ready = () => { const f = BK().four; return f && BREAD[f.k] && srvNow() >= f.until; };

  PANELS.b024 = {
    title: () => '🥖 Boulangerie',
    html: () => {
      const b = BK(), f = b.four;
      let h = item(`Ton four à pain · ${fmt(b.baked)} fournée(s) cuite(s)`, 'Mélange de la farine avec les œufs et le lait de ta ferme et les récoltes de ton potager, mets au four et attends un peu. Ensuite, mange tes pains et tes tartes pour te soigner, n’importe où !');
      if (f && BREAD[f.k]) {
        const R2 = BREAD[f.k];
        h += ready() ? `<div class="item"><b>🔥 ${R2.ico} ${R2.name} : c’est cuit !</b>${btn('b024_get', `Sortir du four (${R2.n})`, '', 'green')}</div>` : item(`🔥 Au four : ${R2.ico} ${R2.name}`, `Encore ${mins(f.until - srvNow())}. Tu peux jouer en attendant !`);
      } else h += item('🔥 Le four est libre', 'Choisis une recette ci-dessous.');
      h += row(btn('b024_farine', `🌾 Acheter 5 farines (${fmt(FARINE_PRICE * 5)} $) · tu en as ${fmt(b.farine)}`, '', 'alt'));
      h += '<b>Recettes</b><div class="bgrid">' + Object.entries(BREAD).map(([k, R2]) => `<div class="item"><b>${R2.ico} ${R2.name} × ${R2.n}</b><small>❤️ soigne ${Math.round(R2.heal * 100)} %${R2.mana ? ' + 💙 mana au max' : ''} · cuisson ${R2.t / MIN} min<br>${Object.entries(R2.need).map(([i, n]) => `${n} × ${ING[i]} (${have(i)})`).join(', ')}</small>${f ? '<small>Le four est occupé</small>' : ok(R2) ? btn('b024_bake', 'Mettre au four', ` data-k="${k}"`, 'green') : '<small style="color:#ff9a8b">Il te manque des ingrédients</small>'}</div>`).join('') + '</div>';
      const inv = Object.entries(b.stock).filter(([k, n]) => n > 0 && BREAD[k]);
      h += '<b>Ton panier</b><div class="bgrid">' + (inv.map(([k, n]) => `<div class="item"><b>${BREAD[k].ico} ${BREAD[k].name} × ${n}</b>${row(btn('b024_eat', 'Manger', ` data-k="${k}"`, 'green') + btn('b024_sell', `Vendre (${fmt(BREAD[k].sell)} $)`, ` data-k="${k}"`, 'alt'))}</div>`).join('') || '<small>Rien de cuit pour l’instant.</small>') + '</div>';
      return h;
    }
  };
  ACTS.b024_farine = () => { if (S.gold < FARINE_PRICE * 5) { toast(`Il te manque ${fmt(FARINE_PRICE * 5 - S.gold)} $`, '#ff9a8b'); return; } S.gold -= FARINE_PRICE * 5; BK().farine += 5; sfx('coin', 0.2); persist(); renderPanel(); refreshHud(true); };
  ACTS.b024_bake = b => {
    const k = b.dataset.k, R2 = BREAD[k], B2 = BK(); if (!R2 || B2.four) return;
    if (!ok(R2)) { toast('Il te manque des ingrédients', '#ff9a8b'); sfx('error', 0.2); return; }
    Object.entries(R2.need).forEach(([i, n]) => take(i, n)); B2.four = {k, until: srvNow() + R2.t};
    sfx('magic', 0.2); toast(`🔥 ${R2.name} au four : prêt dans ${R2.t / MIN} min !`, '#7ee0a1'); persist(); renderPanel();
  };
  ACTS.b024_get = () => {
    const B2 = BK(); if (!ready()) return; const R2 = BREAD[B2.four.k];
    B2.stock[B2.four.k] = (+B2.stock[B2.four.k] || 0) + R2.n; B2.four = null; B2.baked++;
    sfx('item', 0.3); toast(`${R2.ico} Miam, ça sent bon ! +${R2.n} ${R2.name}`, '#7ee0a1'); persist(); renderPanel(); achCheck();
  };
  ACTS.b024_eat = b => {
    const k = b.dataset.k, R2 = BREAD[k], B2 = BK(); if (!R2 || !(B2.stock[k] > 0)) return;
    if (S.hp >= maxHp() && !R2.mana) { toast('Tu as déjà toute ta vie !', '#c9bfff'); return; }
    B2.stock[k]--; if (!B2.stock[k]) delete B2.stock[k];
    S.hp = Math.min(maxHp(), (S.hp || 0) + maxHp() * R2.heal); if (R2.mana) S.mana = maxMana();
    sfx('potion', 0.3); toast(`${R2.ico} ${R2.name} : +${Math.round(R2.heal * 100)} % de vie !`, '#7ee0a1'); persist(); renderPanel(); refreshHud(true);
  };
  ACTS.b024_sell = b => { const k = b.dataset.k, R2 = BREAD[k], B2 = BK(); if (!R2 || !(B2.stock[k] > 0)) return; B2.stock[k]--; if (!B2.stock[k]) delete B2.stock[k]; S.gold += R2.sell; sfx('coin', 0.3); persist(); renderPanel(); refreshHud(true); };

  /* le joueur est prévenu quand c’est cuit */
  let tk = 0, told = false;
  HOOK.tick.push(dt => {
    tk += dt; if (tk < 1) return; tk = 0; if (!S || !S.b024) return;
    const r = ready(); if (r && !told) { told = true; sfx('chest', 0.2); toast('🥖 Ta fournée est cuite ! Sors-la du four (/boulangerie)', '#ffc933'); if (panelOpen === 'b024') rer(); }
    if (!r) { told = false; if (panelOpen === 'b024' && BK().four) rer(); }
  });

  CMDS['/boulangerie'] = () => openPanel('b024');
  CMDS['/boulangerieok'] = () => {
    if (!admin()) return; const B2 = BK(); B2.farine += 20; if (B2.four) B2.four.until = srvNow();
    const F = fStock(); F.oeuf = (+F.oeuf || 0) + 6; F.lait = (+F.lait || 0) + 4; const C = crops(); C.fraise = (C.fraise || 0) + 4; C.citrouille = (C.citrouille || 0) + 2;
    persist(); openPanel('b024'); log('Admin : +20 farines, œufs, lait, fraises, citrouilles ; le four a fini.', '#c9bfff');
  };

  ACT_INFO['/boulangerie'] = ['argent', '🥖 Boulangerie', 'Dans ton four à pain, cuis du pain, des croissants et des tartes avec de la farine, les œufs et le lait de ta ferme et tes récoltes. Mange-les pour te soigner !'];
  ACTIVITIES.push(['🥖 Boulangerie', '/boulangerie']);
  HELP_EXTRA.push(item('🥖 Boulangerie', 'Achète de la farine, ajoute des œufs, du lait (ferme) et des fraises ou une citrouille (potager), puis mets au four quelques minutes. Pain : +25 % de vie, croissant : +45 %, tarte aux fraises : +70 %, tarte à la citrouille : toute ta vie et ton mana ! (/boulangerie)'));
  AIDE_EXTRA.push('🥖 Boulangerie (/boulangerie) : cuis du pain et des tartes qui soignent');
  CMD_EXTRA.push(['Boulangerie', '/boulangerie', false], ['Boulangerie : ingrédients + four fini', '/boulangerieok', true]);
  GIFT_KINDS.b024 = {label: '🥖 Pains et tartes', max: 100, list: () => Object.entries(BREAD).map(([k, R2]) => [k, R2.ico + ' ' + R2.name]), name: k => BREAD[k] ? BREAD[k].name : k, give: (k, n) => { if (!BREAD[k]) return; const B2 = BK(); B2.stock[k] = (+B2.stock[k] || 0) + n; }};
})();
