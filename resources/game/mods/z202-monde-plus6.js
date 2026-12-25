/* ===== Module 202 : voyage rapide depuis la carte, météo sur 5 jours, « ! » des personnages et ce que tu débloques ensuite (liste 6, étape 3) ===== */
(() => {
  'use strict';

  /* ---------- 12. Voyage rapide depuis la grande carte ---------- */
  SAVE_MAPS.push('vis202');
  const VIS = () => { if (!S.vis202 || typeof S.vis202 !== 'object' || Array.isArray(S.vis202)) S.vis202 = {}; return S.vis202; };
  const isHub = id => BOAT_DESTS.includes(id);
  const okWorld = id => { const w = WORLDS[id]; if (!w) return false; if (isHub(id)) return !w.boss && !w.arena && !w.sanct; return !!(w.lvl && (w.enemies || []).length && !w.boss && !w.interior && !w.arena && !w.sanct && !w.race && !w.ax); };
  HOOK.world.push(id => { try { if (S && okWorld(id)) { const v = VIS(); if (!v[id]) { v[id] = Date.now(); persist(); } } } catch (e) { void e; } });
  function fastList() {
    const v = VIS(); if (S && okWorld(worldId) && !v[worldId]) v[worldId] = Date.now();
    return Object.keys(v).filter(id => okWorld(id) && id !== worldId);
  }
  function fastHtml() {
    const ids = fastList();
    const dot = id => { const d = typeof window.danger201 === 'function' ? window.danger201(id) : null; return d ? d[1] + ' ' : ''; };
    const isles = voyageOrder(BOAT_DESTS.filter(id => ids.includes(id))), hubs = isles.filter(id => voyageRank(id) < 3), specials = isles.filter(id => voyageRank(id) === 3), worlds = ids.filter(id => !isHub(id)).sort((a, b) => (WORLDS[a].lvl[0] - WORLDS[b].lvl[0]));
    const chip = id => { const w = WORLDS[id], lock = S.level < (w.req || 1); return `<button class="btn alt" data-act="fast202" data-id="${esc(id)}" style="padding:4px 10px;font-size:13px" ${lock ? 'disabled' : ''}>${dot(id)}${esc(w.name)}${!isHub(id) && w.lvl ? ` <small style="display:inline">Nv ${w.lvl[0]}–${w.lvl[1]}</small>` : ''}</button>`; };
    let h = `<b style="font-size:14px">🧭 ${__t('Voyage rapide')}</b> <small style="display:inline">${__t('Touche une île ou un monde déjà visité pour y aller tout de suite.')}</small>`;
    if (!ids.length) return h + `<div><small>${__t('Les îles et les mondes que tu visites apparaîtront ici.')}</small></div>`;
    if (hubs.length) h += `<div class="row" style="gap:5px;flex-wrap:wrap;margin-top:4px">${hubs.map(chip).join('')}</div>`;
    if (worlds.length) h += `<div class="row" style="gap:5px;flex-wrap:wrap;margin-top:4px">${worlds.map(chip).join('')}</div>`;
    if (specials.length) h += `<div class="row" style="gap:5px;flex-wrap:wrap;margin-top:4px">${specials.map(chip).join('')}</div>`; /* tout en bas */
    return h;
  }
  function paintFast() {
    const card = document.getElementById('bigMapCard'); if (!card) return;
    let el = document.getElementById('fast202');
    if (!el) { el = document.createElement('div'); el.id = 'fast202'; el.style.cssText = 'max-height:22vh;overflow:auto;flex:none'; const leg = document.getElementById('bigMapLeg'); if (leg) leg.insertAdjacentElement('beforebegin', el); else card.appendChild(el); el.addEventListener('click', e => e.stopPropagation()); }
    el.innerHTML = fastHtml();
  }
  const obm0 = openBigMap;
  openBigMap = function () { const r = obm0.apply(this, arguments); try { if (mapOpen) paintFast(); } catch (e) { void e; } return r; };
  ACTS.fast202 = b => {
    const id = b.dataset.id, w = WORLDS[id]; if (!w || !okWorld(id)) return;
    if (S.level < (w.req || 1)) { toast(__tt`${w.name} : niveau ${w.req} requis`, '#ff9a8b'); return; }
    try { closeBigMap(); } catch (e) { void e; }
    if (isHub(id)) travel(id, 'dock', __t('Le bateau prend la mer…'), null, 'voyage');
    else travel(id, 'center', w.name, null, 'portal');
  };
  CMDS['/voyagerapide'] = () => { openBigMap(); };

  /* ---------- 13. Météo des 5 prochains jours du jeu ---------- */
  /* la météo automatique change toutes les 6 minutes réelles ; un jour du jeu dure 2 heures réelles */
  const SLOT = 360000;
  function wxAt(t) {
    const env = wxEnv(); if (!env) return null;
    const cl = wxClimate(env), r = rng(strHash(worldId + ':' + Math.floor(t / SLOT)) % 2147483000 + 5); r();
    let sum = 0; for (const k in cl) sum += cl[k]; let x = r() * sum; for (const k in cl) { x -= cl[k]; if (x <= 0) return k; } return Object.keys(cl)[0];
  }
  function period(t0, t1) {
    const n = {}; for (let t = t0; t < t1; t += SLOT) { const k = wxAt(t); if (k) n[k] = (n[k] || 0) + 1; }
    const ks = Object.keys(n).sort((a, b) => n[b] - n[a]); return ks.length ? ks : null;
  }
  const PER = () => [[__t('Matin'), 0], [__t('Après-midi'), 0.25], [__t('Soir'), 0.5], [__t('Nuit'), 0.75]];
  const dayName = i => i === 0 ? __t('Aujourd’hui') : i === 1 ? __t('Demain') : __tt`Dans ${i} jours`;
  PANELS.meteo202 = {
    title: () => '🌦️ ' + __t('Météo des 5 prochains jours'),
    html: () => {
      if (!W || !wxEnv()) return `<div class="item"><b>${__t('Pas de météo ici')}</b><small>${__t('À l’intérieur, il ne pleut jamais. Sors sur une île pour voir sa météo.')}</small></div>`;
      const now = srvNow(), d0 = Math.floor(now / DAY_MS);
      let h = `<small>${__tt`Prévisions pour ${esc(W.name)}. Un jour du jeu dure 2 heures réelles : le matin commence à 6 h sur l’horloge du jeu.`}${WX.global ? ' ' + __t('Un admin a choisi la météo de ta session : les prévisions reviendront quand il remettra « Automatique ».') : ''}</small>`;
      h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px">';
      for (let i = 0; i < 5; i++) {
        const t0 = (d0 + i) * DAY_MS;
        h += `<div class="item" style="${i === 0 ? 'background:#eaf6ff;border-width:3px' : ''}"><b>${dayName(i)}</b>`;
        PER().forEach(([nm, f]) => {
          const a = t0 + f * DAY_MS, b = a + DAY_MS / 4; if (b <= now) { h += `<small style="opacity:.45">${nm} : ${__t('passé')}</small>`; return; }
          const ks = period(Math.max(a, Math.floor(now / SLOT) * SLOT), b); if (!ks) return;
          const main = ks[0], alt = ks.find(k => !wxCalm(k) && k !== main);
          h += `<small><b style="font-size:16px">${wxIcon(main)}</b> ${nm} : ${esc(wxName(main))}${alt ? __tt`, parfois ${esc(wxName(alt))}` : ''}</small>`;
        });
        h += '</div>';
      }
      return h + '</div>' + `<small>${__t('Les mondes ont chacun leur climat : un désert n’aura pas de neige, une île glacée pas d’orage. Change de monde pour voir sa météo.')}</small>`;
    }
  };
  CMDS['/previsions'] = () => openPanel('meteo202');
  CMDS['/meteodujour'] = CMDS['/previsions'];
  setTimeout(() => { try { const c = document.getElementById('clock'); if (c && !c.onclick) { c.style.cursor = 'pointer'; c.title = __t('Météo des 5 prochains jours'); c.addEventListener('click', () => openPanel('meteo202')); } } catch (e) { void e; } }, 3000);

  /* ---------- 14. Personnages qui t'appellent ---------- */
  SAVE_MAPS.push('talk202');
  const TK = () => { if (!S.talk202 || typeof S.talk202 !== 'object' || Array.isArray(S.talk202)) S.talk202 = {}; return S.talk202; };
  const today = () => Math.floor(srvNow() / 86400000);
  const DAILY = /quête|sage|tableau|prime|mission|défi/i;
  const NPCS = [];
  const plain = s => String(s || '').replace(/<[^>]*>/g, '').split(' — ')[0].trim();
  const want = o => {
    if (!S || lsOff()) return false;
    const t = TK()[o.key];
    if (t == null) return S.level < 15 || DAILY.test(o.name); /* jamais rencontré : il a quelque chose à te dire (pour les nouveaux joueurs) */
    return DAILY.test(o.name) && t < today(); /* quête du jour pas encore demandée */
  };
  const lsOff = () => { try { return localStorage.getItem('npc202_off') === '1'; } catch (e) { return false; } };
  function paintOne(o) {
    if (!o.L || !o.L.el || !o.L.el.isConnected) return;
    let m = o.L.el.querySelector('.ex202'); const on = want(o);
    if (on && !m) { o.L.el.insertAdjacentHTML('afterbegin', '<span class="ex202" aria-hidden="true">!</span>'); }
    else if (!on && m) m.remove();
  }
  const mk0 = makeNPC;
  makeNPC = function (x, z, colors, name) {
    const nL = labels.length, nI = interactables.length;
    const r = mk0.apply(this, arguments);
    try {
      const L = labels[nL], it = interactables[nI], nm = plain(name);
      if (L && it && nm) {
        const o = {L, key: worldId + ':' + nm, name: nm}; NPCS.push(o);
        const a0 = it.action; it.action = function () { try { TK()[o.key] = today(); persist(); paintOne(o); } catch (e) { void e; } return a0.apply(this, arguments); };
        paintOne(o);
      }
    } catch (e) { void e; }
    return r;
  };
  HOOK.world.push(() => { for (let i = NPCS.length - 1; i >= 0; i--) if (!NPCS[i].L.el.isConnected) NPCS.splice(i, 1); });
  let pt = 0;
  HOOK.tick.push(dt => { pt += dt; if (pt < 5) return; pt = 0; NPCS.forEach(paintOne); });
  { const st = document.createElement('style'); st.textContent = '.lbl .ex202{display:inline-block;margin-right:4px;min-width:22px;height:22px;line-height:19px;font-size:16px;text-align:center;border-radius:50%;background:#ffc933;color:#1d2340;font-weight:900;border:2px solid #1d2340;animation:ex202 1s ease-in-out infinite alternate}@keyframes ex202{to{transform:translateY(-3px)}}@media (prefers-reduced-motion:reduce){.lbl .ex202{animation:none}}'; document.head.appendChild(st); }
  CMDS['/pnj'] = rest => { const a = norm(rest || ''); try { localStorage.setItem('npc202_off', a === 'non' || a === 'off' ? '1' : a === 'oui' || a === 'on' ? '0' : lsOff() ? '0' : '1'); } catch (e) { void e; } NPCS.forEach(paintOne); toast(lsOff() ? __t('Les « ! » des personnages sont cachés') : __t('Un « ! » doré montre les personnages qui ont quelque chose pour toi'), '#7ee0a1'); };

  /* ---------- 15. Ce que tu débloques ensuite ---------- */
  function nextHtml() {
    const L = S.level;
    const hubs = BOAT_DESTS.filter(id => (WORLDS[id].req || 1) > L).sort((a, b) => WORLDS[a].req - WORLDS[b].req).slice(0, 6);
    const worlds = Object.keys(WORLDS).filter(id => { const w = WORLDS[id]; return w.lvl && (w.enemies || []).length && !w.boss && !w.interior && !w.arena && !w.ax && (w.req || w.lvl[0]) > L; }).sort((a, b) => (WORLDS[a].req || WORLDS[a].lvl[0]) - (WORLDS[b].req || WORLDS[b].lvl[0])).slice(0, 8);
    const wOf = uni => Object.keys(WEAPONS).filter(k => WEAPONS[k].uni === uni && WEAPONS[k].price && !WEAPONS[k].quest);
    let h = `<small>${__tt`Tu es niveau ${L}. Voici ce qui t’attend aux prochains niveaux.`}</small>`;
    if (!hubs.length && !worlds.length) return h + `<div class="item"><b>${__t('🎉 Tout est débloqué !')}</b><small>${__t('Toutes les îles et tous les mondes te sont ouverts. Les boss et les donjons t’attendent.')}</small></div>`;
    if (hubs.length) {
      h += `<b>⛵ ${__t('Nouvelles îles (bateau)')}</b><div class="grid">` + hubs.map(id => { const w = WORLDS[id], ws = wOf(w.uni), best = ws.sort((a, b) => WEAPONS[b].dmg - WEAPONS[a].dmg)[0], left = w.req - L;
        return `<div class="item"><b>${esc(w.name)}</b><small>${__tt`Niveau ${w.req}`} (${left > 1 ? __tt`encore ${left} niveaux` : __t('encore 1 niveau')})</small>${ws.length ? `<small>⚔️ ${__tt`${ws.length} armes à sa forge, jusqu’à ${esc(WEAPONS[best].name)} (${fmt(WEAPONS[best].dmg)} dégâts)`}</small>` : ''}<div class="bar" style="height:10px;margin-top:4px"><i style="width:${Math.max(4, Math.min(100, 100 * L / w.req))}%;background:#7ee0a1"></i></div></div>`; }).join('') + '</div>';
    }
    if (worlds.length) h += `<b>🌀 ${__t('Nouveaux mondes (portails)')}</b><div class="grid">` + worlds.map(id => { const w = WORLDS[id], q = w.req || w.lvl[0], mons = (w.enemies || []).map(k => ENEMIES[k] && ENEMIES[k].name).filter(Boolean).slice(0, 3).join(', ');
      return `<div class="item"><b>${esc(w.name)}</b><small>${__tt`Niveau ${q} · monstres Nv ${w.lvl[0]}–${w.lvl[1]}`}</small>${mons ? `<small>👾 ${esc(mons)}</small>` : ''}</div>`; }).join('') + '</div>';
    return h;
  }
  PANELS.next202 = {title: () => '🔓 ' + __t('Ce que tu débloques ensuite'), html: nextHtml};
  CMDS['/adebloquer'] = () => openPanel('next202');
  CMDS['/prochainsniveaux'] = CMDS['/adebloquer'];
  /* au passage d'un niveau qui ouvre une île, un petit message */
  let lastL = null;
  HOOK.tick.push(() => { if (!S) return; if (lastL == null) { lastL = S.level; return; } if (S.level > lastL) { const opened = BOAT_DESTS.filter(id => (WORLDS[id].req || 1) > lastL && (WORLDS[id].req || 1) <= S.level); lastL = S.level; if (opened.length) setTimeout(() => toast(__tt`🔓 Nouvelle île débloquée : ${opened.map(id => WORLDS[id].name).join(', ')} ! (/adebloquer)`, '#7ee0a1'), 2500); } else lastL = S.level; });

  HELP_EXTRA.push('<div class="item"><b>🧭 Voyage rapide (grande carte)</b><small>Sous la grande carte (touche M), touche une île ou un monde déjà visité pour y aller tout de suite. La pastille 🟢🟠🔴 dit s’il est facile, à ta mesure ou trop fort.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🌦️ Météo des 5 prochains jours (/previsions)</b><small>Touche l’heure en haut à droite, ou tape /previsions : le temps du matin, de l’après-midi, du soir et de la nuit pour les 5 prochains jours du jeu, sur l’île où tu es.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>❗ Personnages qui t’appellent</b><small>Un « ! » doré au-dessus d’un personnage veut dire qu’il a quelque chose pour toi : il a une quête du jour, ou (avant le niveau 15) tu ne lui as encore jamais parlé. /pnj pour les cacher.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🔓 Ce que tu débloques ensuite (/adebloquer)</b><small>Les prochaines îles et les prochains mondes, à quel niveau, avec les armes de leur forge et leurs monstres.</small></div>');
  AIDE_EXTRA.push('🧭 Voyage rapide : sous la grande carte (M), touche une île déjà visitée');
  AIDE_EXTRA.push('🌦️ /previsions : la météo des 5 prochains jours du jeu (ou touche l’heure)');
  AIDE_EXTRA.push('❗ /pnj : montrer ou cacher les « ! » des personnages');
  AIDE_EXTRA.push('🔓 /adebloquer : les îles et les mondes des prochains niveaux');
  ACT_INFO['/previsions'] = ['aventure', '🌦️ Météo des 5 jours', 'Le temps qu’il fera sur ton île : matin, après-midi, soir et nuit, pour les 5 prochains jours du jeu.'];
  ACT_INFO['/adebloquer'] = ['aventure', '🔓 Ce que tu débloques', 'Les prochaines îles et les prochains mondes, avec leurs armes et leurs monstres.'];
  ACTIVITIES.push(['🌦️ Météo des 5 jours', '/previsions'], ['🔓 Ce que tu débloques', '/adebloquer']);
  CMD_EXTRA.push(['Météo des 5 prochains jours', '/previsions', false], ['Ce que tu débloques aux prochains niveaux', '/adebloquer', false], ['Voyage rapide (grande carte)', '/voyagerapide', false], ['« ! » des personnages (oui / non)', '/pnj', false]);
})();
