/* Module Métiers : bûcheron, forge de création, plats à bonus, ruches et miel, bourse des minerais, ta boutique, livraisons */
(() => {
  'use strict';
  const HOUR = 3600000, DAY = 86400000, MIN = 60000;
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const refresh = () => { if (panelOpen) renderPanel(); refreshHud(true); };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const pay = n => { if (S.gold < n) { toast(`Il te manque ${fmt(n - S.gold)} $`, '#ff9a8b'); sfx('error', 0.2); return false; } S.gold -= n; return true; };
  const mins = ms => { const m = Math.max(0, Math.ceil(ms / MIN)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const arr = v => Array.isArray(v) ? v : Object.values(v || {});
  const dayKey = () => Math.floor(srvNow() / DAY);
  SAVE_MAPS.push('metiers');
  const MT = () => {
    if (!S.metiers || typeof S.metiers !== 'object') S.metiers = {}; const M = S.metiers;
    M.buch = Object.assign({xp: 0, niv: 1, hache: 0, arbres: 0}, obj(M.buch));
    M.buffs = obj(M.buffs);
    M.ruche = Object.assign({n: 0, ready: 0, acc: 0, t: 0, miel: 0, total: 0}, obj(M.ruche));
    M.bourse = Object.assign({ventes: 0}, obj(M.bourse));
    M.shop = Object.assign({orders: [], next: 0, served: 0, up: {}}, obj(M.shop)); M.shop.orders = arr(M.shop.orders); M.shop.up = obj(M.shop.up);
    M.liv = Object.assign({day: 0, n: 0, active: [], total: 0}, obj(M.liv)); M.liv.active = arr(M.liv.active);
    M.forge = Object.assign({made: 0}, obj(M.forge));
    return M;
  };
  const atBase = () => (W && W.baseIsle && !(typeof MP !== 'undefined' && MP.visit)) || (IS_ADMIN && S.cheats);
  const crops = () => (gardenS() || {crops: {}}).crops;
  const fStock = () => { if (!S.ferme || typeof S.ferme !== 'object') S.ferme = {}; S.ferme.stock = obj(S.ferme.stock); return S.ferme.stock; };

  /* ================= 25. BÛCHERON ================= */
  const BU_MAX = 50, HACHES = [null, {name: 'Hache solide', niv: 10, prix: 15000, bonus: 0.25}, {name: 'Hache d’acier', niv: 25, prix: 120000, bonus: 0.6}, {name: 'Hache dorée', niv: 40, prix: 700000, bonus: 1.2}];
  const buNeed = n => 25 + 12 * n;
  const buMult = () => { const B2 = MT().buch, h = HACHES[B2.hache]; return (1 + 0.03 * B2.niv) * (1 + (h ? h.bonus : 0)); };
  function buXp(x) {
    const B2 = MT().buch; if (B2.niv >= BU_MAX) return; B2.xp += x;
    while (B2.niv < BU_MAX && B2.xp >= buNeed(B2.niv)) { B2.xp -= buNeed(B2.niv); B2.niv++; sfx('level', 0.3); toast(`🪓 Bûcheron niveau ${B2.niv} ! (+${B2.niv * 3} % de bois)`, '#7ee0a1'); if (HACHES.some(h => h && h.niv === B2.niv)) log('🪓 Une nouvelle hache est disponible : tape /bucheron', '#ffe27a'); }
    if (B2.niv >= BU_MAX) B2.xp = 0;
  }
  try {
    if (typeof hitHarvest === 'function') {
      const oldHit = hitHarvest;
      window.hitHarvest = function (h) {
        const wood = h && h.kind === 'bois' && h.respawn <= 0, before = S && S.res ? (S.res.bois || 0) : 0;
        const r = oldHit.apply(this, arguments);
        try {
          if (wood && S && h.respawn > 0) {
            const got = (S.res.bois || 0) - before, m = buMult() - 1, extra = Math.floor(got * m) + (Math.random() < (got * m) % 1 ? 1 : 0);
            if (extra > 0) { S.res.bois = (S.res.bois || 0) + extra; dmgNum(h.pos, `+${extra} bois (bûcheron)`, '#ffd27a', 3.4); }
            MT().buch.arbres++; buXp(10); persist(); refreshHud(true);
          }
        } catch (e) { console.warn('bucheron', e); }
        return r;
      };
    }
  } catch (e) { console.warn('bucheron hook', e); }
  PANELS.metiers_bucheron = {
    title: () => '🪓 Métier de bûcheron',
    html: () => {
      const B2 = MT().buch, h0 = HACHES[B2.hache];
      let h = item(`Niveau ${B2.niv} / ${BU_MAX} · ${fmt(B2.arbres)} arbre(s) coupé(s)`, `${B2.niv >= BU_MAX ? 'Niveau maximum !' : `XP : ${fmt(B2.xp)} / ${fmt(buNeed(B2.niv))}`} · Coupe des arbres avec ta hache (ou n’importe quel outil qui coupe le bois) : chaque arbre abattu donne 10 XP de bûcheron. Bonus : +${B2.niv * 3} % de bois${h0 ? ` · ${h0.name} : +${Math.round(h0.bonus * 100)} %` : ''} (total ×${buMult().toFixed(2)}).`);
      h += item(`🪵 Ton bois : ${fmt(S.res.bois || 0)}`, 'Le bois sert à construire ta maison et à forger des armes à la Forge de création (/forge2).');
      HACHES.forEach((H, i) => { if (!H) return; const own = B2.hache >= i; h += `<div class="item"><b>🪓 ${H.name}</b><small>Niveau ${H.niv} · +${Math.round(H.bonus * 100)} % de bois · ${fmt(H.prix)} $</small>${own ? '<small style="color:#7ee0a1">Déjà à toi</small>' : B2.niv >= H.niv && B2.hache === i - 1 ? btn('metiers_hache', 'Acheter', ` data-k="${i}"`, 'green') : `<small>${B2.niv < H.niv ? `Il faut le niveau ${H.niv}` : 'Achète d’abord la hache d’avant'}</small>`}</div>`; });
      return h;
    }
  };
  ACTS.metiers_hache = b => { const B2 = MT().buch, i = +b.dataset.k, H = HACHES[i]; if (!H || B2.niv < H.niv || B2.hache !== i - 1) return; if (!pay(H.prix)) return; B2.hache = i; sfx('item', 0.3); toast(`🪓 Tu as la ${H.name} !`, '#7ee0a1'); persist(); refresh(); };
  CMDS['/bucheron'] = () => openPanel('metiers_bucheron');
  CMDS['/bucheron50'] = () => { if (!admin()) return; const B2 = MT().buch; B2.niv = BU_MAX; B2.xp = 0; persist(); openPanel('metiers_bucheron'); log('Admin : bûcheron niveau 50.', '#c9bfff'); };

  /* ================= 26. FORGE DE CRÉATION ================= */
  const F2 = {
    m2_dague_fer: {w: {name: 'Dague du bûcheron', type: 'melee', icon: 'sword', dmg: 18, range: 2.2, arc: 1.6, cd: 0.28, color: 0xb7b7c2, short: true}, ore: {fer: 10}, bois: 20, gold: 300},
    m2_arc_chene: {w: {name: 'Arc de chêne', type: 'bow', icon: 'bow', dmg: 24, cd: 0.5, speed: 26, color: 0x8b5a2b}, ore: {fer: 6}, bois: 60, gold: 500},
    m2_marteau_mithril: {w: {name: 'Marteau de mithril', type: 'melee', icon: 'club', dmg: 62, range: 2.9, arc: 2.0, cd: 0.8, color: 0x8fe3ff}, ore: {mithril: 10}, bois: 30, gold: 1200},
    m2_lance_ambre: {w: {name: 'Lance d’ambre', type: 'melee', icon: 'spear', dmg: 92, range: 4.0, arc: 1.0, cd: 0.5, color: 0xffa63d}, ore: {ambre: 10}, bois: 40, gold: 2500},
    m2_trident_perle: {w: {name: 'Trident de perle', type: 'melee', icon: 'spear', dmg: 100, range: 4.0, arc: 1.0, cd: 0.48, color: 0xe8f4ff}, ore: {perle: 12}, bois: 40, gold: 3500},
    m2_dague_rubis: {w: {name: 'Dague de rubis', type: 'melee', icon: 'sword', dmg: 110, range: 2.3, arc: 1.6, cd: 0.26, color: 0xe0115f, short: true}, ore: {rubis: 10}, bois: 20, gold: 4500},
    m2_hache_titane: {w: {name: 'Hache de titane', type: 'melee', icon: 'axe', dmg: 210, range: 2.9, arc: 2.0, cd: 0.65, color: 0xdfe6ff}, ore: {titane: 12}, bois: 60, gold: 8000},
    m2_arc_or: {w: {name: 'Arc des pharaons', type: 'bow', icon: 'bow', dmg: 215, cd: 0.45, speed: 32, color: 0xffd700}, ore: {or: 12}, bois: 80, gold: 9000},
    m2_baton_nebuleuse: {w: {name: 'Bâton de nébuleuse', type: 'staff', icon: 'staff', dmg: 240, mana: 14, cd: 0.5, speed: 24, effect: 'slow', color: 0xff7ad9}, ore: {cristal: 12}, bois: 60, gold: 12000},
    m2_epee_etherite: {w: {name: 'Épée d’éthérite', type: 'melee', icon: 'sword', dmg: 330, range: 3.2, arc: 2.1, cd: 0.4, color: 0xbfe8ff, glow: true}, ore: {etherite: 14}, bois: 50, gold: 18000},
    m2_faux_matiere: {w: {name: 'Faux de matière noire', type: 'melee', icon: 'axe', dmg: 400, range: 3.5, arc: 2.3, cd: 0.6, color: 0x4b3a86, glow: true}, ore: {matiere: 14}, bois: 100, gold: 26000},
    m2_lame_astrale: {w: {name: 'Lame astrale', type: 'melee', icon: 'sword', dmg: 540, range: 3.5, arc: 2.2, cd: 0.38, color: 0xfff27a, glow: true}, ore: {astralite: 16}, bois: 120, gold: 40000}
  };
  /* uni 'forge2' : n'existe pas dans les boutiques, donc ces armes ne se fabriquent qu'ici */
  Object.entries(F2).forEach(([id, R2]) => { if (!WEAPONS[id]) WEAPONS[id] = Object.assign({uni: 'forge2', price: R2.gold, forge2: true}, R2.w); });
  const f2Ok = R2 => S.gold >= R2.gold && (S.res.bois || 0) >= R2.bois && Object.entries(R2.ore).every(([k, n]) => (S.ores[k] || 0) >= n);
  const oreName = k => ORES[k] ? ORES[k].name : k;
  PANELS.metiers_forge2 = {
    title: () => '🔨 Forge de création',
    html: () => {
      let h = item('Crée tes propres armes', `Avec des minerais et du bois, fabrique 12 armes uniques (introuvables en boutique). Plus le minerai est rare, plus l’arme est forte. Tu as ${fmt(S.res.bois || 0)} 🪵 bois · ${fmt(MT().forge.made)} arme(s) créée(s).`);
      h += '<div class="bgrid">' + Object.entries(F2).map(([id, R2]) => {
        const w = WEAPONS[id], own = S.weapons.includes(id), ok = f2Ok(R2);
        const cost = Object.entries(R2.ore).map(([k, n]) => `${n} ${oreName(k)} (${fmt(S.ores[k] || 0)})`).concat([`${R2.bois} bois`, `${fmt(R2.gold)} $`]).join(' · ');
        const mat = Object.entries(R2.ore).map(([k, n]) => [`#${new THREE.Color(ORES[k] ? ORES[k].color : 0x9aa0ad).getHexString()}`, oreName(k), S.ores[k] || 0, n, 'pierre']).concat([['#a0713f', 'bois', S.res.bois || 0, R2.bois, 'bois']]);
        return `<div class="item forge249"><div class="arme249">${wThumb(id, wIconSvg(id))}</div><b>${esc(w.name)}</b><div class="mats249">${mat.map(m => window.materiau249 ? materiau249(...m) : '').join('')}</div><small>Dégâts ${w.dmg}${own ? ' · <span style="color:#7ee0a1">tu l’as</span>' : ''}<br>${cost}</small>${ok ? btn('metiers_forger', 'Forger', ` data-k="${id}"`, 'green') : '<small style="color:#ff9a8b">Il te manque des matériaux</small>'}</div>`;
      }).join('') + '</div>';
      return h;
    }
  };
  ACTS.metiers_forger = b => {
    const id = b.dataset.k, R2 = F2[id]; if (!R2 || !WEAPONS[id]) return;
    if (!f2Ok(R2)) { toast('Il te manque des matériaux', '#ff9a8b'); sfx('error', 0.2); return; }
    S.gold -= R2.gold; S.res.bois -= R2.bois; Object.entries(R2.ore).forEach(([k, n]) => { S.ores[k] -= n; });
    giveWeapon(id, 1, 1); MT().forge.made++; sfx('special', 0.3); camShake = Math.max(camShake || 0, 0.2);
    toast(`🔨 Tu as forgé : ${WEAPONS[id].name} !`, '#7ee0a1'); persist(); refresh(); achCheck();
  };
  CMDS['/forge2'] = () => openPanel('metiers_forge2');
  CMDS['/forge2ok'] = () => { if (!admin()) return; const ks = new Set(); Object.values(F2).forEach(R2 => Object.keys(R2.ore).forEach(k => ks.add(k))); ks.forEach(k => { S.ores[k] = (S.ores[k] || 0) + 20; }); S.res.bois = (S.res.bois || 0) + 300; persist(); openPanel('metiers_forge2'); log('Admin : +20 de chaque minerai de la forge et +300 bois.', '#c9bfff'); };

  /* ================= 27. PLATS À BONUS ================= */
  const BUFF_T = 10 * MIN;
  const BUFFS = {force: ['⚔️', '+20 % de dégâts'], vite: ['👟', '+20 % de vitesse'], vie: ['❤️', '+25 % de vie maximum'], xp: ['⭐', '+30 % d’XP sur les monstres']};
  const ING2 = {carotte: '🥕 carotte', fraise: '🍓 fraise', herbe: '🌿 herbe magique', citrouille: '🎃 citrouille', lune: '🌸 fleur de lune', poisson: '🐟 poisson', rare: '🐠 poisson rare', oeuf: '🥚 œuf', lait: '🥛 lait', miel: '🍯 miel'};
  const PLATS = {
    brochette: {name: 'Brochette du guerrier', ico: '🍢', need: {poisson: 1, carotte: 1}, fx: ['force']},
    smoothie: {name: 'Smoothie éclair', ico: '🥤', need: {fraise: 2, lait: 1}, fx: ['vite']},
    ragout: {name: 'Ragoût du géant', ico: '🍲', need: {carotte: 2, citrouille: 1}, fx: ['vie']},
    gaufre: {name: 'Gaufre au miel', ico: '🧇', need: {miel: 1, oeuf: 2}, fx: ['xp']},
    festin: {name: 'Festin royal', ico: '🍱', need: {lune: 1, rare: 1, miel: 2}, fx: ['force', 'vite', 'vie', 'xp']}
  };
  function fishPick(fish, rare) {
    let best = null, bp = Infinity;
    Object.keys(fish).forEach(k => { if (!(fish[k] > 0) || k.endsWith('*')) return; const F = FISH_DB[k]; if (!F || (rare && F.rar === 'c')) return; const p = fishPrice(k, false); if (p < bp) { bp = p; best = k; } });
    return best;
  }
  const ingHave = k => k === 'miel' ? Math.floor(MT().ruche.miel) : (k === 'oeuf' || k === 'lait') ? Math.floor(+fStock()[k] || 0) : k === 'poisson' || k === 'rare' ? Object.entries(S.fish || {}).filter(([f, n]) => n > 0 && !f.endsWith('*') && FISH_DB[f] && (k === 'poisson' || FISH_DB[f].rar !== 'c')).reduce((s, [, n]) => s + n, 0) : (crops()[k] || 0);
  const platOk = P => Object.entries(P.need).every(([k, n]) => ingHave(k) >= n);
  const buffOn = k => (+MT().buffs[k] || 0) > Date.now();
  ACTS.metiers_manger = b => {
    const P = PLATS[b.dataset.k]; if (!P) return;
    if (!platOk(P)) { toast('Il te manque des ingrédients', '#ff9a8b'); sfx('error', 0.2); return; }
    const C = crops(), st = fStock(), M = MT();
    for (const [k, n] of Object.entries(P.need)) {
      if (k === 'miel') M.ruche.miel -= n;
      else if (k === 'oeuf' || k === 'lait') st[k] = Math.max(0, (+st[k] || 0) - n);
      else if (k === 'poisson' || k === 'rare') for (let i = 0; i < n; i++) { const f = fishPick(S.fish || {}, k === 'rare'); if (f) { S.fish[f]--; if (!S.fish[f]) delete S.fish[f]; } }
      else { C[k] -= n; if (!C[k]) delete C[k]; }
    }
    const now = Date.now(); P.fx.forEach(f => { M.buffs[f] = Math.max(now, +M.buffs[f] || 0) + BUFF_T; });
    M.plats = (+M.plats || 0) + 1;
    sfx('potion', 0.3); toast(`${P.ico} Miam, ${P.name} ! ${P.fx.map(f => BUFFS[f].join(' ')).join(', ')} pendant 10 min`, '#7ee0a1');
    persist(); refresh(); buffHud(true); achCheck();
  };
  PANELS.metiers_manger = {
    title: () => '🍽️ Plats à bonus',
    html: () => {
      const M = MT(), now = Date.now();
      let h = item('Cuisine et mange !', 'Avec les ingrédients du restaurant (légumes du potager, poissons, œufs et lait de la ferme, miel de tes ruches), prépare un plat et mange-le : tu gagnes un bonus pendant 10 minutes. Manger le même plat ajoute 10 minutes de plus.');
      const act = Object.keys(BUFFS).filter(buffOn);
      h += item('Tes bonus en cours', act.length ? act.map(k => `${BUFFS[k][0]} ${BUFFS[k][1]} : encore ${mins(M.buffs[k] - now)}`).join('<br>') : 'Aucun pour l’instant.');
      h += '<div class="bgrid">' + Object.entries(PLATS).map(([k, P]) => `<div class="item"><b>${P.ico} ${P.name}</b><small>${P.fx.map(f => BUFFS[f].join(' ')).join(' · ')}<br>${Object.entries(P.need).map(([i, n]) => `${n} × ${ING2[i]} (${ingHave(i)})`).join(', ')}</small>${platOk(P) ? btn('metiers_manger', 'Cuisiner et manger', ` data-k="${k}"`, 'green') : '<small style="color:#ff9a8b">Il te manque des ingrédients</small>'}</div>`).join('') + '</div>';
      return h;
    }
  };
  HOOK.hit.push(() => (S && S.metiers && buffOn('force') ? 1.2 : 1));
  HOOK.speed.push(() => (S && S.metiers && buffOn('vite') ? 1.2 : 1));
  HOOK.maxHp.push(() => (S && S.metiers && buffOn('vie') ? 1.25 : 1));
  HOOK.xp.push(() => (S && S.metiers && buffOn('xp') ? 1.3 : 1));
  let hudEl = null, hudSig = '';
  function buffHud(force) {
    const M = S && S.metiers, now = Date.now(), act = M ? Object.keys(BUFFS).filter(k => (+M.buffs[k] || 0) > now) : [];
    if (!hudEl) {
      if (!act.length) return;
      hudEl = document.createElement('div'); hudEl.id = 'metiersBuffHud';
      /* 2.170 : dans le cadre des stats (en haut à gauche) pour ne rien cacher, sur téléphone comme sur ordinateur */
      hudEl.style.cssText = 'pointer-events:none;display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;font:bold 12px system-ui,sans-serif;color:#fff';
      (document.getElementById('stats') || document.body).appendChild(hudEl);
    }
    if (!hudEl.isConnected) { (document.getElementById('stats') || document.body).appendChild(hudEl); hudSig = ''; }
    const sig = act.map(k => k + Math.ceil((M.buffs[k] - now) / 1000)).join('|');
    if (!force && sig === hudSig) return; hudSig = sig;
    hudEl.style.display = act.length ? 'flex' : 'none';
    hudEl.innerHTML = act.map(k => { const s = Math.ceil((M.buffs[k] - now) / 1000); return `<div style="background:rgba(29,35,64,.8);border-radius:10px;padding:3px 8px" title="${BUFFS[k][1]}">${BUFFS[k][0]} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</div>`; }).join('');
  }
  CMDS['/manger'] = () => openPanel('metiers_manger');
  CMDS['/mangerok'] = () => { if (!admin()) return; const C = crops(); ['carotte', 'fraise', 'citrouille', 'lune'].forEach(k => C[k] = (C[k] || 0) + 5); const st = fStock(); st.oeuf = (+st.oeuf || 0) + 6; st.lait = (+st.lait || 0) + 3; MT().ruche.miel += 5; persist(); openPanel('metiers_manger'); log('Admin : ingrédients pour les plats à bonus (sans les poissons).', '#c9bfff'); };

  /* ================= 28. RUCHES ET MIEL ================= */
  const RU = {max: 5, price: 8000, per: 30 * MIN, cap: 10, sell: 500};
  function rucheAccrue() {
    if (!S) return 0; const Ru = MT().ruche, now = srvNow(), last = +Ru.t || 0; Ru.t = now;
    if (!last || Ru.n <= 0) return 0;
    const room = Ru.n * RU.cap - Ru.ready; if (room <= 0) { Ru.acc = 0; return 0; }
    Ru.acc += Math.min(room, Ru.n * Math.max(0, now - last) / RU.per);
    const whole = Math.min(room, Math.floor(Ru.acc + 1e-9)); if (whole > 0) { Ru.acc -= whole; Ru.ready += whole; }
    if (Ru.ready >= Ru.n * RU.cap) Ru.acc = 0;
    return whole;
  }
  function rucheCollect() {
    rucheAccrue(); const Ru = MT().ruche;
    if (Ru.ready <= 0) { toast(Ru.n ? 'Les abeilles travaillent encore : reviens plus tard !' : 'Achète d’abord une ruche', '#ff9a8b'); return 0; }
    const q = Ru.ready; Ru.ready = 0; Ru.miel += q; Ru.total += q; sfx('item', 0.3); toast(`🍯 Tu récoltes ${q} pot${q > 1 ? 's' : ''} de miel !`, '#ffc933'); persist(); refresh(); achCheck(); return q;
  }
  PANELS.metiers_ruches = {
    title: () => '🐝 Ruches et miel',
    html: () => {
      rucheAccrue(); const Ru = MT().ruche, nx = Ru.n && Ru.ready < Ru.n * RU.cap ? (1 - Ru.acc) * RU.per / Ru.n : 0;
      let h = item(`Ruches : ${Ru.n} / ${RU.max}`, `Chaque ruche fait 1 pot de miel 🍯 toutes les ${RU.per / MIN} min, même quand tu ne joues pas (jusqu’à ${RU.cap} pots par ruche). Les ruches sont à côté de ta ferme, sur l’île Base.${Ru.n ? `<br>Prêts à récolter : ${Ru.ready} / ${Ru.n * RU.cap}${nx ? ` · prochain dans ${mins(nx)}` : ' · c’est plein !'}` : ''}`);
      h += row((Ru.n < RU.max ? btn('metiers_ruche_buy', `🐝 Acheter une ruche (${fmt(RU.price)} $)`, '', 'green') : '') + btn('metiers_ruche_get', '🍯 Récolter le miel', '', 'green'));
      h += item(`🍯 Ton miel : ${fmt(Math.floor(Ru.miel))} pot(s)`, `Vends-le ${fmt(RU.sell)} $ le pot, ou garde-le pour les plats à bonus (/manger) : Gaufre au miel et Festin royal. Manger un pot tout seul te soigne de 30 % de ta vie.`);
      if (Ru.miel >= 1) h += row(btn('metiers_miel_sell', 'Vendre 1 🍯', ' data-n="1"', 'alt') + btn('metiers_miel_sell', 'Tout vendre 🍯', ' data-n="all"') + btn('metiers_miel_eat', 'Manger 1 🍯 (soin)', '', 'alt'));
      return h;
    }
  };
  ACTS.metiers_ruches_open = () => openPanel('metiers_ruches');
  ACTS.metiers_ruche_buy = () => { rucheAccrue(); const Ru = MT().ruche; if (Ru.n >= RU.max) return; if (!pay(RU.price)) return; Ru.n++; if (!Ru.t) Ru.t = srvNow(); sfx('tame', 0.3); toast(`🐝 Nouvelle ruche ! (${Ru.n} / ${RU.max})`, '#7ee0a1'); persist(); buildHives(); refresh(); };
  ACTS.metiers_ruche_get = () => rucheCollect();
  ACTS.metiers_miel_sell = b => { const Ru = MT().ruche, have = Math.floor(Ru.miel), n = b.dataset.n === 'all' ? have : Math.min(1, have); if (n <= 0) return; Ru.miel -= n; S.gold += n * RU.sell; sfx('coin', 0.3); toast(`🍯 Vendu : ${n} pot(s) = +${fmt(n * RU.sell)} $`, '#ffc933'); persist(); refresh(); };
  ACTS.metiers_miel_eat = () => { const Ru = MT().ruche; if (Ru.miel < 1) return; Ru.miel--; S.hp = Math.min(maxHp(), (S.hp || 0) + maxHp() * 0.3); sfx('potion', 0.3); toast('🍯 Miam ! +30 % de vie', '#7ee0a1'); persist(); refresh(); };
  CMDS['/ruches'] = () => openPanel('metiers_ruches');
  CMDS['/ruchesok'] = () => { if (!admin()) return; rucheAccrue(); const Ru = MT().ruche; if (!Ru.n) { Ru.n = 1; Ru.t = srvNow(); } Ru.ready = Ru.n * RU.cap; Ru.acc = 0; persist(); openPanel('metiers_ruches'); log('Admin : ruches pleines de miel.', '#c9bfff'); };
  const HV = {g: null};
  function buildHives() {
    if (!W || !W.baseIsle || (typeof MP !== 'undefined' && MP.visit) || !worldGroup) return;
    if (HV.g && HV.g.parent) HV.g.parent.remove(HV.g); HV.g = null;
    const Ru = MT().ruche; if (!HV.spot) { const rand = rng(strHash('base:ruches') || 11); HV.spot = freeSpot(rand, 14, Math.max(16, R - 6), [{x: 0, z: 0, r: 8}]); }
    const sp = HV.spot, g = new THREE.Group(); g.position.set(sp.x, hAt(sp.x, sp.z), sp.z); worldGroup.add(g); HV.g = g;
    const n = Math.max(1, Ru.n);
    for (let i = 0; i < n; i++) {
      const h = new THREE.Group(); h.position.set((i - (n - 1) / 2) * 1.2, 0, 0); g.add(h);
      const st = B(0.8, 0.3, 0.8, 0x6b4a2e); st.position.y = 0.15; h.add(st);
      [0, 1, 2].forEach(j => { const c = B(0.7 - j * 0.04, 0.32, 0.7 - j * 0.04, Ru.n ? (j % 2 ? 0xffc933 : 0xe8a92a) : 0x9a8a6a); c.position.y = 0.46 + j * 0.32; h.add(c); });
      const top = B(0.82, 0.08, 0.82, 0x8b5a2b); top.position.y = 1.32; h.add(top);
      if (Ru.n) { const bee = SPH(0.07, 0xffd700); bee.position.set(0.3, 1.5, 0.3); h.add(bee); const ph = i * 1.7; animated.push(t => { bee.position.set(Math.cos(t * 3 + ph) * 0.6, 1.4 + Math.sin(t * 5 + ph) * 0.2, Math.sin(t * 3 + ph) * 0.6); }); }
    }
    addLabel(g, 2.1, '🐝 Ruches', 'portal');
    if (!HV.col) { colliders.push({x: sp.x, z: sp.z, r: 0.9}); interactables.push({pos: new THREE.Vector3(sp.x, 0, sp.z + 1.4), r: 2.4, label: '🐝 Ruches : récolter le miel (touche E)', action: () => { if (!MT().ruche.n || !rucheCollect()) openPanel('metiers_ruches'); }}); HV.col = true; }
  }

  /* ================= 30. BOURSE DES MINERAIS ================= */
  const bourseOres = () => Object.keys(ORES).filter(k => typeof ORE_PRICE === 'object' && ORE_PRICE[k]);
  const hourNow = () => Math.floor(srvNow() / HOUR);
  /* cours du minerai k à l'heure h : le même pour tout le monde (aléatoire « graine »), entre ×0,4 et ×2,5 du prix normal */
  function factor(k, h) {
    const s = strHash('bourse:' + k) || 1, p1 = (s % 1000) / 159, p2 = ((s >> 10) % 1000) / 97, n1 = rng(strHash(k + ':' + h) || 3)(), n2 = rng(strHash(k + ':' + (h - 1)) || 5)();
    const v = 0.45 * Math.sin(h / 9 + p1) + 0.25 * Math.sin(h / 3.3 + p2) + 0.22 * (n1 - 0.5) + 0.12 * (n2 - 0.5);
    return Math.min(2.5, Math.max(0.4, Math.exp(v)));
  }
  const price = (k, h) => Math.max(1, Math.round(ORE_PRICE[k] * 3 * factor(k, h == null ? hourNow() : h)));
  const buyPrice = k => Math.ceil(price(k) * 1.1);
  let bSel = null, bQ = 0;
  /* la réglette : à gauche on vend (jusqu'à tout), à droite on achète (jusqu'à 200, selon ton argent) */
  const bMax = k => Math.min(200, Math.floor((S.gold || 0) / buyPrice(k)));
  const bTxt = k => (bQ < 0 ? `Vendre ${fmt(-bQ)} : +${fmt(-bQ * price(k))} $` : bQ > 0 ? `Acheter ${fmt(bQ)} : -${fmt(bQ * buyPrice(k))} $` : 'Bouge la réglette');
  function bourseReglette(k) {
    const have = S.ores[k] || 0, mx = bMax(k); bQ = Math.max(-have, Math.min(mx, bQ));
    return `<label class="brg232"><span>Vendre</span><input type="range" id="brg232" min="${-have}" max="${mx}" value="${bQ}" ${have + mx ? '' : 'disabled'} aria-label="Combien vendre ou acheter"><span>Acheter</span></label>` + row(btn('metiers_bourse_ok', bTxt(k), ` id="brk232"${bQ ? '' : ' disabled'}`, bQ < 0 ? 'green' : '') + (have ? btn('metiers_bourse_sell', `Tout vendre (${fmt(have)})`, ` data-k="${k}" data-n="${have}"`, 'alt') : ''));
  }
  document.addEventListener('input', e => { if (!e.target || e.target.id !== 'brg232' || !bSel) return; bQ = Math.round(+e.target.value) || 0; const b = document.getElementById('brk232'); if (b) { b.textContent = bTxt(bSel); b.disabled = !bQ; b.className = 'btn' + (bQ < 0 ? ' green' : ''); } });
  ACTS.metiers_bourse_ok = () => { const n = bQ, k = bSel; bQ = 0; if (n < 0) ACTS.metiers_bourse_sell({dataset: {k, n: -n}}); else if (n > 0) ACTS.metiers_bourse_buy({dataset: {k, n}}); };
  PANELS.metiers_bourse = {
    title: () => '📈 Bourse des minerais',
    html: () => {
      const ks = bourseOres(), hn = hourNow(), left = HOUR - (srvNow() % HOUR); if (!bSel || !ks.includes(bSel)) bSel = ks[0];
      let h = item('Les prix changent toutes les heures !', `Achète quand c’est pas cher, revends quand le prix monte (argent du jeu seulement). Acheter coûte 10 % de plus que vendre. Prochain changement dans ${mins(left)}.`);
      /* liste 9 : une ligne par minerai, sa courbe, et une seule réglette pour acheter ou vendre */
      h += ks.map(k => {
        const p = price(k), d = p - price(k, hn - 1), have = S.ores[k] || 0, vals = []; for (let i = 23; i >= 0; i--) vals.push(price(k, hn - i));
        const mx = Math.max(...vals), mn = Math.min(...vals), py = v => (30 - (v - mn) / Math.max(1, mx - mn) * 26).toFixed(1), pts = vals.map((v, i) => `${(i * 5.2 + 2).toFixed(1)},${py(v)}`).join(' '), haut = (p - mn) / Math.max(1, mx - mn), on = k === bSel;
        const avis = haut > 0.75 ? ['Bon moment pour vendre', '#1f8a4c'] : haut < 0.25 ? ['Bon moment pour acheter', '#2f6fd8'] : ['Prix moyen', '#6b6f80'];
        return `<div class="item brs232${on ? ' on' : ''}"><button type="button" class="brl232" data-act="metiers_bourse_sel" data-k="${k}" aria-expanded="${on}">${img231('minerai', {k, col: ORES[k].color}, 1)}<span class="bn232"><b>${esc(ORES[k].name)}</b><small>Tu en as ${fmt(have)}</small></span><svg viewBox="0 0 124 34" class="bc232" aria-hidden="true"><polyline points="2,33 ${pts} 121.6,33" fill="#8f7bff33" stroke="none"/><polyline points="${pts}" fill="none" stroke="#6a55e0" stroke-width="2.2" stroke-linejoin="round"/><circle cx="121.6" cy="${py(p)}" r="3" fill="#ff8a3d"/></svg><span class="bp232"><b>${fmt(p)} $ <span style="color:${d > 0 ? '#1f8a4c' : d < 0 ? '#c0392b' : '#6b6f80'}">${d > 0 ? '▲' : d < 0 ? '▼' : '='}</span></b><small style="color:${avis[1]}">${avis[0]}</small></span></button>`
          + (on ? `<small>Depuis 24 heures : de ${fmt(mn)} $ à ${fmt(mx)} $. Acheter coûte ${fmt(buyPrice(k))} $ pièce.</small>` + bourseReglette(k) : '') + '</div>';
      }).join('');
      return h;
    }
  };
  ACTS.metiers_bourse_sel = b => { bQ = 0; bSel = b.dataset.k; renderPanel(); };
  ACTS.metiers_bourse_sell = b => { const k = b.dataset.k; if (!ORES[k] || !ORE_PRICE[k]) return; const n = Math.min(+b.dataset.n || 1, S.ores[k] || 0); if (n <= 0) return; S.ores[k] -= n; const g = n * price(k); S.gold += g; MT().bourse.ventes += n; sfx('coin', 0.3); toast(`📈 Vendu ${n} ${ORES[k].name} : +${fmt(g)} $`, '#ffc933'); persist(); refresh(); achCheck(); };
  ACTS.metiers_bourse_buy = b => { const k = b.dataset.k; if (!ORES[k] || !ORE_PRICE[k]) return; const n = Math.max(1, Math.min(200, Math.floor(+b.dataset.n) || 1)), c = n * buyPrice(k); if (!pay(c)) return; S.ores[k] = (S.ores[k] || 0) + n; sfx('coin', 0.3); toast(`📉 Acheté ${n} ${ORES[k].name} : -${fmt(c)} $`, '#c9bfff'); persist(); refresh(); };
  CMDS['/bourse'] = () => openPanel('metiers_bourse');

  /* ================= 31. TA BOUTIQUE ================= */
  const SH_UP = {
    etagere: {name: '🗄️ Étagères', fx: '+1 client à la fois', prix: [5000, 25000, 100000]},
    vitrine: {name: '✨ Vitrine', fx: '+10 % de paye', prix: [8000, 40000, 150000]},
    enseigne: {name: '🪧 Enseigne', fx: 'les clients arrivent plus vite', prix: [6000, 30000, 120000]}
  };
  const upLv = k => Math.max(0, Math.min(3, +MT().shop.up[k] || 0));
  const shRep = () => Math.min(10, 1 + Math.floor(Math.sqrt(MT().shop.served / 4)));
  const shMax = () => 2 + upLv('etagere') + Math.floor(shRep() / 4);
  const shWait = () => Math.round(150000 * (1 - 0.2 * upLv('enseigne')));
  const SH_NAMES = ['Léo', 'Emma', 'Noé', 'Chloé', 'Liam', 'Rose', 'Adam', 'Alice', 'Gabin', 'Mila', 'Yanis', 'Lina'];
  /* ce que le joueur possède et que les clients peuvent demander */
  function shGoods() {
    const out = [];
    Object.keys(ORES).forEach(k => { if ((S.ores[k] || 0) > 0 && typeof ORE_PRICE === 'object' && ORE_PRICE[k]) out.push({t: 'ore', k, v: ORE_PRICE[k] * 3, have: S.ores[k], name: ORES[k].name, ico: '⛏️'}); });
    Object.entries(crops()).forEach(([k, n]) => { if (n > 0 && CROPS[k]) out.push({t: 'crop', k, v: CROPS[k].sell, have: n, name: CROPS[k].name, ico: CROPS[k].ico}); });
    Object.entries(S.fish || {}).forEach(([k, n]) => { if (n > 0 && !k.endsWith('*') && FISH_DB[k]) out.push({t: 'fish', k, v: fishPrice(k, false), have: n, name: FISH_DB[k].name, ico: '🐟'}); });
    const FP = {oeuf: ['Œuf', '🥚', 150], lait: ['Lait', '🥛', 400], laine: ['Laine', '🧶', 600]};
    Object.entries(FP).forEach(([k, [nm, ic, v]]) => { const n = Math.floor(+fStock()[k] || 0); if (n > 0) out.push({t: 'ferme', k, v, have: n, name: nm, ico: ic}); });
    if (MT().ruche.miel >= 1) out.push({t: 'miel', k: 'miel', v: RU.sell, have: Math.floor(MT().ruche.miel), name: 'Miel', ico: '🍯'});
    return out;
  }
  const goodHave = (t, k) => t === 'ore' ? (S.ores[k] || 0) : t === 'crop' ? (crops()[k] || 0) : t === 'fish' ? ((S.fish || {})[k] || 0) : t === 'ferme' ? Math.floor(+fStock()[k] || 0) : t === 'miel' ? Math.floor(MT().ruche.miel) : 0;
  function goodTake(t, k, n) {
    if (t === 'ore') S.ores[k] -= n; else if (t === 'crop') { const C = crops(); C[k] -= n; if (!C[k]) delete C[k]; }
    else if (t === 'fish') { S.fish[k] -= n; if (!S.fish[k]) delete S.fish[k]; } else if (t === 'ferme') fStock()[k] = Math.max(0, (+fStock()[k] || 0) - n); else if (t === 'miel') MT().ruche.miel -= n;
  }
  function shNew() {
    const G = shGoods(); if (!G.length) return null; const g = G[Math.floor(Math.random() * G.length)];
    const n = Math.max(1, Math.min(g.have, g.t === 'ore' ? 5 + Math.floor(Math.random() * 20) : 1 + Math.floor(Math.random() * 3)));
    return {t: g.t, k: g.k, n, name: g.name, ico: g.ico, pay: Math.round(g.v * n * (1.6 + Math.random() * 0.6)), who: SH_NAMES[Math.floor(Math.random() * SH_NAMES.length)]};
  }
  function shFill(force) {
    const Sh = MT().shop, now = Date.now(); let ch = false;
    while (Sh.orders.length < shMax() && (force || now >= Sh.next)) { const o = shNew(); if (!o) break; Sh.orders.push(o); Sh.next = Math.max(Sh.next, now) + shWait(); ch = true; }
    if (Sh.orders.length >= shMax() && now >= Sh.next) Sh.next = now + shWait();
    if (ch) persist();
  }
  const shGain = o => Math.round(o.pay * (1 + 0.1 * upLv('vitrine')) * (1 + shRep() * 0.03));
  PANELS.metiers_boutique = {
    title: () => '🏪 Ta boutique',
    html: () => {
      shFill(); const Sh = MT().shop, wait = Math.max(0, Sh.next - Date.now());
      let h = item(`Réputation : ${shRep()} / 10 · ${fmt(Sh.served)} client(s) servi(s)`, `Des clients viennent dans ta boutique de l’île Base et demandent des choses que tu as (minerais, légumes, poissons, produits de la ferme, miel). Sers-les pour gagner de l’argent et de la réputation ! ${Sh.orders.length < shMax() ? `Prochain client dans ${mins(wait)}.` : `Ta boutique est pleine (${shMax()} clients).`}`);
      if (!atBase()) h += item('📍 Ta boutique est sur l’île Base', 'Va sur ton île Base pour servir les clients.');
      h += '<div class="bgrid">' + (Sh.orders.map((o, i) => { const ok = goodHave(o.t, o.k) >= o.n; return `<div class="item"><b>${esc(o.who)} veut : ${o.n} × ${o.ico} ${esc(o.name)}</b><small>Tu en as ${fmt(goodHave(o.t, o.k))} · paye ${fmt(shGain(o))} $</small>${row((ok && atBase() ? btn('metiers_shop_serve', 'Servir', ` data-k="${i}"`, 'green') : `<small style="color:#ff9a8b">${ok ? 'Va sur l’île Base' : 'Tu n’en as plus assez'}</small>`) + btn('metiers_shop_no', 'Refuser', ` data-k="${i}"`, 'red'))}</div>`; }).join('') || '<small>Pas de client pour l’instant. Il faut avoir des choses à vendre (minerais, légumes, poissons…).</small>') + '</div>';
      h += '<b>Améliorations</b><div class="bgrid">' + Object.entries(SH_UP).map(([k, U]) => { const l = upLv(k); return `<div class="item"><b>${U.name} : ${l} / 3</b><small>${U.fx}</small>${l < 3 ? btn('metiers_shop_up', `Améliorer (${fmt(U.prix[l])} $)`, ` data-k="${k}"`, 'green') : '<small style="color:#7ee0a1">Au maximum !</small>'}</div>`; }).join('') + '</div>';
      return h;
    }
  };
  ACTS.metiers_shop_serve = b => {
    if (!atBase()) { toast('Va sur ton île Base', '#ff9a8b'); return; }
    const Sh = MT().shop, i = +b.dataset.k, o = Sh.orders[i]; if (!o) return;
    if (goodHave(o.t, o.k) < o.n) { toast('Tu n’en as plus assez', '#ff9a8b'); return; }
    const r0 = shRep(), g = shGain(o); goodTake(o.t, o.k, o.n); S.gold += g; Sh.served++; Sh.orders.splice(i, 1);
    sfx('coin', 0.3); toast(`🏪 ${o.who} est content ! +${fmt(g)} $`, '#ffc933');
    if (shRep() > r0) { sfx('level', 0.3); toast(`⭐ Ta boutique monte au niveau ${shRep()} de réputation !`, '#7ee0a1'); }
    persist(); refresh(); achCheck();
  };
  ACTS.metiers_shop_no = b => { const Sh = MT().shop, i = +b.dataset.k; if (!Sh.orders[i]) return; Sh.orders.splice(i, 1); persist(); renderPanel(); };
  ACTS.metiers_shop_up = b => { const k = b.dataset.k, U = SH_UP[k]; if (!U) return; const l = upLv(k); if (l >= 3) return; if (!pay(U.prix[l])) return; MT().shop.up[k] = l + 1; sfx('item', 0.3); toast(`${U.name} niveau ${l + 1} !`, '#7ee0a1'); persist(); refresh(); };
  CMDS['/boutique2'] = () => openPanel('metiers_boutique');
  CMDS['/boutiqueok'] = () => { if (!admin()) return; const Sh = MT().shop; Sh.orders = []; Sh.next = 0; S.ores.fer = (S.ores.fer || 0) + 30; const C = crops(); C.carotte = (C.carotte || 0) + 5; shFill(true); persist(); openPanel('metiers_boutique'); log('Admin : nouveaux clients dans ta boutique (+30 fer, +5 carottes).', '#c9bfff'); };
  function buildShop() {
    if (!W || !W.baseIsle || (typeof MP !== 'undefined' && MP.visit)) return;
    const rand = rng(strHash('base:boutique2') || 13), avoid = [{x: 0, z: 0, r: 8}]; if (HV.spot) avoid.push({x: HV.spot.x, z: HV.spot.z, r: 5});
    const sp = freeSpot(rand, 12, Math.max(14, R - 6), avoid);
    const g = new THREE.Group(); g.position.set(sp.x, hAt(sp.x, sp.z), sp.z); g.lookAt(0, g.position.y, 0); worldGroup.add(g);
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    add(B(2.8, 1.0, 1.0, 0xd9b35a), 0, 0.5, 0); add(B(3.0, 0.1, 1.2, 0x2f6fd8), 0, 1.05, 0);
    [-1, 1].forEach(s => add(B(0.12, 2.6, 0.12, 0x6b4a2e), s * 1.35, 1.3, -0.45));
    add(B(3.2, 0.08, 1.6, 0xe8344a), 0, 2.6, -0.1).rotation.x = 0.2;
    add(SPH(0.2, 0xff8a2a), -0.8, 1.25, 0); add(B(0.3, 0.3, 0.3, 0xb7b7c2), 0, 1.25, 0); add(SPH(0.18, 0xffc933), 0.8, 1.25, 0);
    colliders.push({x: sp.x, z: sp.z, r: 1.5});
    const back = new THREE.Vector3(0, 0, -1.5).applyQuaternion(g.quaternion).add(g.position);
    makeNPC(back.x, back.z, {skin: 0xf0c8a0, shirt: 0x2f6fd8, pants: 0x1d2340, hair: 0x6b4a2e}, '🏪 Ta boutique', () => openPanel('metiers_boutique'), 'Servir les clients de ta boutique');
    addLabel(g, 3.4, '🏪 Ta boutique', 'portal');
  }

  /* ================= 32. LIVRAISONS ================= */
  const LIV_DAY = 3;
  const hubs = () => Object.keys(WORLDS).filter(k => WORLDS[k] && WORLDS[k].hub).map(attrIsle); /* le postier de l’Univers Origine est sur l’Île de départ */
  const hubOk = k => (WORLDS[k].req || 1) <= (S.level || 1);
  const wName = k => WORLDS[k] ? WORLDS[k].name : k;
  const LIV_NPC = ['Mamie Rose', 'Papi Jules', 'Capitaine Lou', 'Docteur Zed', 'Madame Iris', 'Monsieur Pof', 'Petite Nina', 'Le vieux Sam'];
  const LIV_OBJ = ['un gâteau', 'une lettre', 'un cadeau', 'des fleurs', 'un livre', 'une boîte à musique', 'des chaussettes', 'un panier de fruits'];
  const livReset = () => { const L = MT().liv, d = dayKey(); if (L.day !== d) { L.day = d; L.n = 0; } return L; };
  function livOffers(from) {
    const hs = hubs().filter(k => k !== from && hubOk(k)), H = hubs(), i0 = H.indexOf(from), rand = rng(strHash('liv:' + from + ':' + dayKey()) || 9), out = [];
    for (let i = 0; i < 3 && hs.length; i++) {
      const to = hs[Math.floor(rand() * hs.length)], dist = Math.max(1, Math.abs(H.indexOf(to) - i0));
      out.push({id: i, from, to, dist, who: LIV_NPC[Math.floor(rand() * LIV_NPC.length)], what: LIV_OBJ[Math.floor(rand() * LIV_OBJ.length)], time: (8 + 4 * dist) * MIN, gold: Math.round((400 + (S.level || 1) * 35) * (1 + dist * 0.8))});
    }
    return out;
  }
  function livExpire() {
    const L = MT().liv, now = srvNow(); L.active.forEach(a => { a.from = attrIsle(a.from); a.to = attrIsle(a.to); }); /* anciens colis pour Havrebrume : livrés sur l’Île de départ */
    const late = L.active.filter(a => a.until < now);
    if (late.length) { L.active = L.active.filter(a => a.until >= now); late.forEach(a => toast(`📦 Trop tard ! Le colis pour ${a.who2} (${wName(a.to)}) est reparti à la poste.`, '#ff9a8b')); persist(); }
  }
  PANELS.metiers_livraisons = {
    title: () => '📦 Livraisons',
    html: () => {
      livExpire(); const L = livReset(), now = srvNow(), here = worldId, onHub = attrHere(here) || !!(WORLDS[here] && WORLDS[here].hub && attrIsle(here) === here); /* 2.197 : le postier reste sur chaque île principale (livraisons) */
      let h = item(`Livraisons aujourd’hui : ${L.n} / ${LIV_DAY} · ${fmt(L.total)} colis livré(s)`, 'Sur l’Île de départ et les autres îles principales, le postier te confie des colis à apporter sur une autre de ces îles avant la fin du temps. Plus l’île est loin, plus ça rapporte ! Va voir le postier de l’île d’arrivée pour livrer.');
      if (L.active.length) h += '<b>Tes colis</b><div class="bgrid">' + L.active.map((a, i) => `<div class="item"><b>📦 ${esc(a.what)} pour ${esc(a.who2)}</b><small>À livrer sur : ${esc(wName(a.to))} · encore ${mins(a.until - now)} · ${fmt(a.gold)} $</small>${a.to === here || (IS_ADMIN && S.cheats) ? btn('metiers_liv_give', 'Livrer', ` data-k="${i}"`, 'green') : ''}</div>`).join('') + '</div>';
      if (!onHub) h += item('📍 Va voir le postier', 'Le postier t’attend sur l’Île de départ et sur chaque autre île principale.');
      else if (L.n >= LIV_DAY) h += item('Fini pour aujourd’hui !', 'Tu as fait tes 3 livraisons du jour. Reviens demain !');
      else h += '<b>Colis à prendre ici</b><div class="bgrid">' + (livOffers(here).filter(o => !L.active.some(a => a.from === here && a.oid === o.id && a.day === L.day)).map(o => `<div class="item"><b>📦 ${esc(o.what)} → ${esc(wName(o.to))}</b><small>De ${esc(o.who)} · temps : ${mins(o.time)} · récompense : ${fmt(o.gold)} $ · distance ${o.dist}</small>${L.active.length < 3 ? btn('metiers_liv_take', 'Prendre le colis', ` data-k="${o.id}"`, 'green') : '<small>Tu portes déjà 3 colis</small>'}</div>`).join('') || '<small>Plus de colis ici aujourd’hui.</small>') + '</div>';
      return h;
    }
  };
  ACTS.metiers_liv_take = b => {
    const L = livReset(); if (L.n >= LIV_DAY || L.active.length >= 3) return; const o = livOffers(worldId).find(x => x.id === +b.dataset.k); if (!o) return;
    L.n++; L.active.push({oid: o.id, day: L.day, from: o.from, to: o.to, what: o.what, who2: LIV_NPC[(LIV_NPC.indexOf(o.who) + 3) % LIV_NPC.length], gold: o.gold, until: srvNow() + o.time});
    sfx('item', 0.3); toast(`📦 Colis pris ! Apporte-le sur ${wName(o.to)} en moins de ${mins(o.time)}.`, '#7ee0a1'); persist(); renderPanel();
  };
  ACTS.metiers_liv_give = b => {
    livExpire(); const L = MT().liv, i = +b.dataset.k, a = L.active[i]; if (!a) return;
    if (a.to !== worldId && !(IS_ADMIN && S.cheats)) { toast(`Ce colis va sur ${wName(a.to)}`, '#ff9a8b'); return; }
    L.active.splice(i, 1); L.total++; S.gold += a.gold; gainXp(Math.round(30 + (S.level || 1) * 3));
    sfx('chest', 0.3); toast(`📦 ${a.who2} te remercie ! +${fmt(a.gold)} $`, '#ffc933'); persist(); refresh(); achCheck();
  };
  CMDS['/livraisons'] = () => openPanel('metiers_livraisons');
  CMDS['/livraisonsok'] = () => { if (!admin()) return; const L = livReset(); L.n = 0; L.active.forEach(a => { a.to = worldId; }); persist(); openPanel('metiers_livraisons'); log('Admin : compteur du jour remis à 0, tes colis se livrent ici.', '#c9bfff'); };

  /* ================= Branchements ================= */
  HOOK.world.push(id => {
    HV.g = null; HV.col = false; HV.spot = null;
    try {
      const Wd = WORLDS[id]; if (!S || !Wd) return;
      if (Wd.baseIsle && !(typeof MP !== 'undefined' && MP.visit)) { rucheAccrue(); buildHives(); buildShop(); }
      if (attrHere(id) || (Wd.hub && attrIsle(id) === id)) {
        const rand = rng(strHash(id + ':postier') || 17), p = (Wd.depart && depSpot('postier')) || freeSpot(rand, 7, Math.max(9, R - 8), [{x: 0, z: R - 4, r: 7}, {x: 0, z: 0, r: 6}]);
        makeNPC(p.x, p.z, {skin: 0xf2c49b, shirt: 0xffc933, pants: 0x2f5fa8, hair: 0x5a3a22, hat: 0x2f5fa8}, '📦 Postier', () => openPanel('metiers_livraisons'), 'Prendre ou livrer un colis');
      }
    } catch (e) { console.warn('metiers monde', e); }
  });
  let tk = 0;
  HOOK.tick.push(dt => {
    if (!S) return; tk += dt; if (tk < 1) return; tk = 0;
    try {
      buffHud(false);
      if (S.metiers) { if (rucheAccrue() > 0) { persist(); if (panelOpen === 'metiers_ruches') renderPanel(); } livExpire(); }
    } catch (e) {}
  });
  HOOK.start.push(() => {
    try {
      if (!S || !S.metiers) return; const Ru = MT().ruche, b0 = Ru.ready; rucheAccrue();
      if (Ru.ready > b0) toast(`🐝 Pendant ton absence, tes abeilles ont fait ${Ru.ready - b0} pot(s) de miel !`, '#ffc933');
      persist(); buffHud(true);
    } catch (e) {}
  });

  /* ================= Aide, activités, commandes ================= */
  ACT_INFO['/bucheron'] = ['argent', '🪓 Bûcheron', 'Coupe des arbres pour monter ton métier de bûcheron (jusqu’au niveau 50) : tu gagnes plus de bois à chaque niveau, et tu peux acheter de meilleures haches.'];
  ACT_INFO['/forge2'] = ['argent', '🔨 Forge de création', 'Fabrique 12 armes uniques avec des minerais et du bois. Plus le minerai est rare, plus l’arme est forte.'];
  ACT_INFO['/manger'] = ['argent', '🍽️ Plats à bonus', 'Cuisine des plats avec tes légumes, poissons, œufs, lait et miel, puis mange-les : plus de force, de vitesse, de vie ou d’XP pendant 10 minutes.'];
  ACT_INFO['/ruches'] = ['argent', '🐝 Ruches et miel', 'Achète des ruches à côté de ta ferme sur l’île Base : les abeilles font du miel tout le temps. Vends-le ou cuisine-le.'];
  ACT_INFO['/bourse'] = ['argent', '📈 Bourse des minerais', 'Le prix des minerais change toutes les heures. Achète pas cher, revends cher (argent du jeu seulement) !'];
  ACT_INFO['/boutique2'] = ['argent', '🏪 Ta boutique', 'Sur l’île Base, des clients viennent acheter ce que tu as : minerais, légumes, poissons, produits de la ferme. Sers-les et améliore ta boutique.'];
  ACT_INFO['/livraisons'] = ['argent', '📦 Livraisons', 'Le postier de l’Île de départ et des autres îles principales te donne des colis à livrer sur une autre île avant la fin du temps. 3 livraisons par jour.'];
  ACTIVITIES.push(['🪓 Bûcheron', '/bucheron'], ['🔨 Forge de création', '/forge2'], ['🍽️ Plats à bonus', '/manger'], ['🐝 Ruches et miel', '/ruches'], ['📈 Bourse des minerais', '/bourse'], ['🏪 Ta boutique', '/boutique2'], ['📦 Livraisons', '/livraisons']);
  HELP_EXTRA.push(
    item('🪓 Bûcheron', `Chaque arbre abattu donne de l’XP de bûcheron : +3 % de bois par niveau (max 50). Achète des haches aux niveaux 10, 25 et 40 pour encore plus de bois. (/bucheron)`),
    item('🔨 Forge de création', 'Fabrique 12 armes uniques avec des minerais (du fer jusqu’à l’astralite) et du bois. Elles n’existent pas en boutique ! (/forge2)'),
    item('🍽️ Plats à bonus', 'Cuisine avec les ingrédients du restaurant et mange : ⚔️ +20 % de dégâts, 👟 +20 % de vitesse, ❤️ +25 % de vie ou ⭐ +30 % d’XP pendant 10 min. Une petite icône avec le temps restant s’affiche à gauche. (/manger)'),
    item('🐝 Ruches et miel', `Achète jusqu’à ${RU.max} ruches (${fmt(RU.price)} $) sur l’île Base, près de ta ferme. 1 pot de miel toutes les 30 min par ruche, même hors du jeu. Vends-le ${fmt(RU.sell)} $ ou cuisine-le. (/ruches ou depuis /ferme)`),
    item('📈 Bourse des minerais', 'Le prix de chaque minerai change toutes les heures (regarde le petit graphique des 24 dernières heures). Achète quand c’est bas, revends quand c’est haut. (/bourse)'),
    item('🏪 Ta boutique', 'À ta boutique de l’île Base, des clients demandent des choses que tu possèdes. Sers-les pour gagner de l’argent et de la réputation, et achète des améliorations. (/boutique2)'),
    item('📦 Livraisons', 'Parle au postier de l’Île de départ ou d’une île principale, prends un colis et apporte-le au postier d’une autre de ces îles avant la fin du temps. Plus c’est loin, plus ça paye. 3 par jour. (/livraisons)')
  );
  AIDE_EXTRA.push('🪓 Bûcheron (/bucheron) : coupe des arbres, monte de niveau, achète des haches',
    '🔨 Forge de création (/forge2) : fabrique des armes uniques avec minerais et bois',
    '🍽️ Plats à bonus (/manger) : mange un plat pour un bonus de 10 minutes',
    '🐝 Ruches (/ruches) : du miel en temps réel sur l’île Base',
    '📈 Bourse (/bourse) : achète et vends des minerais, les prix changent chaque heure',
    '🏪 Ta boutique (/boutique2) : sers les clients de ta boutique sur l’île Base',
    '📦 Livraisons (/livraisons) : livre des colis entre l’Île de départ et les îles principales');
  CMD_EXTRA.push(['Bûcheron', '/bucheron', false], ['Forge de création', '/forge2', false], ['Plats à bonus', '/manger', false], ['Ruches et miel', '/ruches', false], ['Bourse des minerais', '/bourse', false], ['Ta boutique', '/boutique2', false], ['Livraisons', '/livraisons', false]);
  CMD_EXTRA.push(['Bûcheron niveau 50', '/bucheron50', true], ['Forge 2 : minerais + bois', '/forge2ok', true], ['Plats : ingrédients', '/mangerok', true], ['Ruches pleines', '/ruchesok', true], ['Boutique : nouveaux clients', '/boutiqueok', true], ['Livraisons : remise à 0 + livrer ici', '/livraisonsok', true]);
  TUTO_EXTRA.push({t: '🪓 Des métiers pour gagner de l’argent', d: 'Coupe des arbres (/bucheron), forge des armes uniques (/forge2), installe des ruches et ta boutique sur l’île Base, joue à la bourse des minerais et livre des colis entre les îles (/livraisons) !'});
  ACH.push(
    {id: 'bucheron', name: 'Bûcheron', what: 'arbres coupés', t: [50, 500, 3000], title: 'Roi de la forêt', get: () => (S.metiers && S.metiers.buch && +S.metiers.buch.arbres) || 0},
    {id: 'forge2', name: 'Forgeron créateur', what: 'armes créées à la forge', t: [1, 6, 12], title: 'Maître forgeron', get: () => (S.metiers && S.metiers.forge && +S.metiers.forge.made) || 0},
    {id: 'miel', name: 'Apiculteur', what: 'pots de miel récoltés', t: [10, 100, 500], title: 'Ami des abeilles', get: () => (S.metiers && S.metiers.ruche && +S.metiers.ruche.total) || 0},
    {id: 'boutique2', name: 'Commerçant', what: 'clients servis dans ta boutique', t: [10, 100, 500], title: 'Grand marchand', get: () => (S.metiers && S.metiers.shop && +S.metiers.shop.served) || 0},
    {id: 'livraisons', name: 'Facteur', what: 'colis livrés', t: [5, 50, 200], title: 'Facteur des îles', get: () => (S.metiers && S.metiers.liv && +S.metiers.liv.total) || 0}
  );
  GIFT_KINDS.miel = {label: '🍯 Pots de miel', max: 100, list: () => [['miel', '🍯 Miel']], name: () => '🍯 Miel', give: (k, n) => { MT().ruche.miel += n; }};
})();
