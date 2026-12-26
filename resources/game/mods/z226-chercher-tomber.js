/* ===== Liste 8 (étape 3) : la fenêtre quand tu perds, la potion toute seule, « Où trouver ça ? » (/outrouver) et la recherche sur la carte ===== */
(() => {
  'use strict';
  const K = K2, $id = i => document.getElementById(i);

  /* ---------------- 16 : potion toute seule (éteinte au départ, sous 20 % de vie) ---------------- */
  const POT = () => K.data('potauto', {on: 0}); let potT = 0;
  const potHtml = window.potAuto226 = () => `<button class="btn ${POT().on ? 'green' : 'alt'}" data-act="pot226" aria-pressed="${!!POT().on}">🧪 ${__t('Potion toute seule')} : ${POT().on ? __t('oui') : __t('non')}</button>`;
  const potToggle = () => { const d = POT(); d.on = d.on ? 0 : 1; K.save(); toast(d.on ? __t('🧪 Potion toute seule : oui. Tu en bois une quand ta vie passe sous 20 %.') : __t('🧪 Potion toute seule : non'), '#7ee0a1'); if (panelOpen) renderPanel(); };
  ACTS.pot226 = potToggle;
  HOOK.tick.push(dt => {
    potT -= dt; if (potT > 0 || !S || !POT().on || SPEC.on || player.dying || mgOpen || !(S.hp > 0) || S.hp >= maxHp() * 0.2 || !(S.inv.potion > 0) || (W && W.arena)) return;
    potT = 2.5; usePotion(); K.ok(__tt`🧪 Potion bue toute seule (il t’en reste ${S.inv.potion})`);
  });
  K.add({cmd: '/potionauto', alias: ['/autopotion', '/potiontouteseule'], cat: 'combat', title: __t('🧪 Potion toute seule'), desc: __t('bois une potion sans rien faire quand ta vie passe sous 20 %'),
    help: __t('ton personnage boit une potion de soin tout seul quand sa vie passe sous 20 %. C’est éteint au départ : allume-le ici ou dans le Sac (Objets). Pas dans l’Arène.'), run: potToggle});

  /* ---------------- 14 : une vraie fenêtre quand tu perds ---------------- */
  const D = {cur: null, log: [], show: null}, P = 'defaite226';
  const hp0 = hurtPlayer;
  hurtPlayer = function (dmg, src) {
    const was = S.hp, prev = D.cur; D.cur = {src, was};
    try { return hp0.apply(this, arguments); } finally { D.cur = prev; const n = Math.round(was - S.hp); if (n > 0) note(src, n); }
  };
  function note(src, n) { const t = Date.now(); D.log = D.log.filter(o => t - o.t < 15000).slice(-60); D.log.push({t, n, k: src && src.kind, name: src && src.def && src.def.name, lvl: src && src.level, boss: !!(src && src.def && src.def.boss)}); }
  const die0 = die;
  die = function () {
    const was = player.dying, gold = S.gold, tower = !!(W && W.tower), pots = S.inv.potion || 0, c = D.cur, air = player.air <= 0, w = W ? W.name : '';
    if (c) note(c.src, Math.round(c.was - Math.max(0, S.hp)));
    const r = die0.apply(this, arguments);
    if (was || !player.dying) { if (c) D.log.pop(); return r; }
    const src = c && c.src, by = {}; D.log.filter(o => Date.now() - o.t < 15000).forEach(o => { const id = o.name || __t('Le danger autour de toi'); by[id] = (by[id] || 0) + o.n; });
    D.show = {k: src && ENEMIES[src.kind] ? src.kind : '', name: src && src.def ? src.def.name : air ? __t('Le manque d’air') : __t('Un danger de l’île'), lvl: src ? src.level || 0 : 0, boss: !!(src && src.def && src.def.boss), by, lost: Math.max(0, Math.floor(gold - S.gold)), tower, pots, w, air, mob: !!src};
    D.log = []; if (c) c.was = S.hp;
    return r;
  };
  const DF = () => K.data('defaite', {off: 0});
  HOOK.tick.push(() => { if (!D.show || D.show.open || player.dying || voyage || panelOpen || mgOpen || !(S.hp > 0)) return; if (DF().off || SPEC.on) { D.show = null; return; } D.show.open = 1; openPanel(P); });
  function advice(d) {
    const L = [], lv = S.level || 1;
    if (d.air) L.push(__t('🫧 Remonte respirer à la surface avant que tes bulles soient finies.'));
    if (!d.mob && !d.air) L.push(__t('⚠️ Certains endroits blessent (lave, tornade, grêle, chute) : éloigne-toi dès que ta vie baisse.'));
    if (d.lvl > lv + 2) L.push(__tt`📈 Ce monstre est au niveau ${d.lvl} et toi au niveau ${lv} : gagne des niveaux sur une île plus facile, puis reviens.`);
    if (d.boss) L.push(__t('🤸 Contre un boss, fais une roulade (K) juste avant son coup, ou une parade (O).'));
    if (d.pots > 0) { if (!POT().on) L.push(__tt`🧪 Tu avais encore ${d.pots} potion(s). Allume « Potion toute seule » pour en boire une sans y penser.`); } else L.push(__t('🧪 Tu n’avais plus de potion : garde-en toujours quelques-unes.'));
    if (!(armorTotal() > 0)) L.push(__t('🛡️ Tu n’as pas d’armure : forge-en une à la forge de ta Base.'));
    const id = curWeaponId(); if (d.mob && L.length < 4 && WEAPONS[id] && WEAPONS[id].type !== 'book' && wLevel(id) < 3) L.push(__tt`⚔️ Ton arme (${WEAPONS[id].name}) est au niveau ${wLevel(id)} : à la forge, achète les exemplaires qui manquent pour la rendre plus forte.`);
    return L.slice(0, 4);
  }
  PANELS[P] = {title: () => __t('💫 Tu es tombé'), html: () => {
    const d = D.show; if (!d) return K.item(__t('Tout va bien'), __t('Tu n’es pas tombé récemment.'));
    const tot = Object.values(d.by).reduce((a, n) => a + n, 0) || 1, rows = Object.entries(d.by).sort((a, b) => b[1] - a[1]).slice(0, 5);
    return `<div class="item" style="flex-direction:row;align-items:center;gap:12px">${d.k ? `<div style="flex:none;width:96px">${K.monPic(d.k)}</div>` : ''}<div style="min-width:0"><b style="font-size:18px">${esc(d.name)}${d.lvl ? ` · ${__t('niv')} ${d.lvl}` : ''}</b><small style="display:block">${d.boss ? __t('Ce boss t’a battu') : d.mob ? __t('Ce monstre t’a battu') : __t('C’est ce qui t’a fait tomber')}${d.w ? ' · ' + esc(d.w) : ''}</small><small style="display:block">${d.tower ? __t('Tu gardes tout ton argent.') : __tt`Argent perdu : <b>${fmtG(d.lost)} $</b>`}</small></div></div>`
      + (rows.length ? `<div class="item"><b>${__t('💥 Ce qui t’a blessé (15 dernières secondes)')}</b>${rows.map(([n, v]) => `<div><small>${esc(n)} : <b>−${fmt(v)}</b></small><div class="bar" style="height:10px"><i style="width:${Math.round(100 * v / tot)}%;background:var(--hp)"></i></div></div>`).join('')}</div>` : '')
      + `<div class="item"><b>${__t('💡 Pour faire mieux')}</b><small>${advice(d).join('<br>')}</small></div>`
      + K.row(K.btn('def226ok', __t('Continuer'), '', 'green') + (d.pots > 0 && !POT().on ? potHtml() : '') + K.btn('cmd', __t('🧭 Que faire ?'), ' data-cmd="/perdu"', 'alt') + K.btn('def226off', DF().off ? __t('Montrer cette fenêtre') : __t('Ne plus montrer'), '', 'alt'));
  }};
  ACTS.def226ok = () => closePanel();
  ACTS.def226off = () => { const d = DF(); d.off = d.off ? 0 : 1; K.save(); K.ok(d.off ? __t('C’est noté. Tape /defaite pour la remettre.') : __t('La fenêtre reviendra quand tu tomberas.')); renderPanel(); };
  K.add({cmd: '/defaite', alias: ['/tombe'], panel: P, cat: 'combat', title: __t('💫 Ma dernière défaite'), desc: __t('qui t’a battu, les coups reçus et des conseils'), help: __t('quand tu tombes, une fenêtre te dit qui t’a battu, les coups que tu as reçus et comment faire mieux. Tu peux la cacher ou la remettre ici.')});

  /* ---------------- 19 et 20 : le guide (flèche au-dessus de ta tête + petite étiquette) ---------------- */
  const G = {q: null, near: null, msg: '', t: 0};
  const chip = document.createElement('button'); chip.id = 'gd226'; chip.className = 'card pe'; chip.type = 'button';
  const css = document.createElement('style');
  css.textContent = '#gd226{display:none;position:absolute;left:50%;top:92px;transform:translateX(-50%);max-width:min(440px,60vw);padding:5px 12px;font:inherit;font-weight:700;font-size:14px;line-height:1.3;background:#fff1c4;cursor:pointer;color:var(--ink)}#gd226.on{display:block}body.touch #tstack>#gd226{font-size:13px;order:-1}'
    + '.ou226{border:0;background:none;padding:0 2px;font:inherit;font-weight:700;color:#4a3bd6;text-decoration:underline;cursor:pointer;min-height:24px}';
  document.head.appendChild(css);
  chip.addEventListener('click', e => { e.stopPropagation(); stop(true); });
  function mount() { const to = document.body.classList.contains('touch') ? $id('tstack') : $id('hud'); if (to && chip.parentNode !== to) to.appendChild(chip); }
  function stop(say) { G.q = null; G.near = null; chip.classList.remove('on'); if (say) toast(__t('🧭 Guide arrêté'), '#c9bfff'); }
  function go(q) { G.q = q; G.near = null; G.t = 0; mount(); closePanel(); closeBigMap(); step(); if (S.fleche === false) { S.fleche = true; persist(); } sfx('click', 0.2); }
  const dist = p => Math.hypot(p.x - player.pos.x, p.z - player.pos.z);
  const nearest = L => { let b = null, bd = 1e9; for (const o of L) { const p = o.pos; if (!p) continue; const d = dist(p); if (d < bd) { bd = d; b = o; } } return b; };
  const labelOf = it => { try { return String(it.label || ''); } catch (e) { return ''; } };
  const spot = re => nearest(interactables.filter(it => re.test(norm(labelOf(it)))));
  /* ce qu'il faut viser maintenant : l'endroit cherché, le bon portail, ou le bateau */
  function aim() {
    const q = G.q; if (!q) return null;
    if (q.pos) { if (q.w !== worldId) { stop(); return null; } return {p: q.pos, end: true, msg: q.name}; }
    const w = WORLDS[q.w]; if (!w) return null;
    if (worldId === q.w) {
      let p = null, end = true;
      if (q.kind === 'ore') { const o = nearest(oreNodes.filter(o => !(o.respawn > 0) && o.ore === q.key)) || nearest(oreNodes.filter(o => o.ore === q.key)); p = o && o.pos; }
      else if (q.kind === 'mob') { const o = nearest(enemies.filter(e => !e.dead && e.kind === q.key)); p = o && o.pos; }
      else if (q.kind === 'weapon') { const o = spot(/forge/); p = o && o.pos; }
      else if (q.kind === 'fish') { const a = Math.atan2(player.pos.z, player.pos.x), r = Math.max(4, edgeR(a) - 1); p = {x: Math.cos(a) * r, z: Math.sin(a) * r}; }
      if (!p) return {p: null, msg: __tt`${q.name} : c’est sur cette île, attends qu’il revienne`}; return {p, end, msg: q.kind === 'fish' ? __tt`${q.name} : va au bord de l’eau et pêche` : q.name};
    }
    if (W.interior || W.arena) return {p: null, msg: __tt`${q.name} : sors d’abord d’ici, puis va à ${w.name}`};
    if ((w.req || 1) > S.level && !(S.unlockedCosmos && q.w === 'hub_cosmos')) return {p: null, msg: __tt`${q.name} : ${w.name} s’ouvre au niveau ${w.req}`};
    const door = portals.find(o => o.target === q.w); if (door) return {p: door.pos, msg: __tt`${q.name} : prends le portail ${w.name}`};
    const hub = (UNIVERSES[w.uni] || {}).hub, mine = (UNIVERSES[W.uni] || {}).hub;
    const back = portals.find(o => o.target === hub) || (worldId !== mine && portals.find(o => o.target === mine)); if (back) return {p: back.pos, msg: __tt`${q.name} : prends le portail ${WORLDS[back.target].name}`};
    const boat = spot(new RegExp(norm(__t('Prendre le bateau')))) || spot(/bateau|boat/), to = WORLDS[hub] && q.w !== hub ? WORLDS[hub].name : w.name;
    return {p: boat && boat.pos, msg: __tt`${q.name} : prends le bateau vers ${to}`};
  }
  function step() {
    const a = aim(); if (!a) { if (!G.q) chip.classList.remove('on'); G.near = null; return; }
    G.near = a.p;
    if (a.end && a.p && dist(a.p) < 3.2) { const n = G.q.name; stop(); K.ok(__tt`📍 Te voilà : ${n}`); return; }
    const t = `🧭 ${a.msg}${a.p ? ` · ${Math.round(dist(a.p))} m` : ''}  ✕`; if (chip.textContent !== t) { chip.textContent = t; chip.setAttribute('aria-label', a.msg + '. ' + __t('Touche pour arrêter le guide')); } chip.classList.add('on');
  }
  HOOK.tick.push(dt => { if (!G.q || !S || !W) return; G.t -= dt; if (G.t > 0) return; G.t = 0.4; if (voyage) { chip.classList.remove('on'); G.near = null; return; } step(); });
  /* lu par la flèche de quête (module exploration) */
  window.guide226 = () => (G.q ? G.near || false : null);
  window.guide226go = go;

  /* le point cherché clignote sur la carte */
  const FOUND = {pos: null}, dm0 = drawMap;
  drawMap = function (c, s, big) {
    dm0.apply(this, arguments);
    if (!G.near && !(FOUND.pos && big)) return; if (W && W.interior && W.interior !== 'mine') return;
    const pos = big && FOUND.pos ? FOUND.pos : G.near, k = (s / 2 - 6) / Math.max(shapeMax() + 6, Math.hypot(player.pos.x, player.pos.z) + 4), u = big ? Math.max(1.4, s / 260) : MINI_Z.u, x = s / 2 + pos.x * k, y = s / 2 + pos.z * k, t = performance.now() / 260;
    c.save(); c.globalAlpha = 0.55 + 0.45 * Math.sin(t); c.strokeStyle = '#ff2f6d'; c.lineWidth = 3 * u; c.beginPath(); c.arc(x, y, (9 + 3 * Math.sin(t)) * u, 0, 7); c.stroke(); c.fillStyle = '#ff2f6d'; c.beginPath(); c.arc(x, y, 3 * u, 0, 7); c.fill(); c.restore();
  };

  /* ---------------- 20 : chercher sur la carte ---------------- */
  function places() {
    const out = [], seen = new Set(), add = (name, pos) => { name = String(name || '').replace(/\s*\((?:touche )?E\)\s*$/i, '').trim(); const id = norm(name); if (!name || !pos || seen.has(id)) return; seen.add(id); out.push({name, pos}); };
    worldGroup.children.forEach(o => { if (o.visible && o.userData.npcName && !o.userData.remote) add(o.userData.npcName, o.position); });
    portals.forEach(p => { const w = WORLDS[p.target]; if (w) add(__tt`Portail : ${w.name}`, p.pos); });
    interactables.forEach(it => { if (!it.secret && !it.tr) add(labelOf(it), it.pos); });
    return out;
  }
  const x = $id('bigMapX'), box = $id('bigMapBox');
  if (x && box) {
    const wrap = document.createElement('div'); wrap.id = 'mq226'; wrap.innerHTML = `<input id="mq226i" type="search" autocomplete="off" placeholder="${esc(__t('🔎 Chercher : forge, banquier, bateau…'))}" aria-label="${esc(__t('Chercher sur la carte'))}" style="width:100%;box-sizing:border-box;height:40px;border:3px solid var(--ink);border-radius:12px;padding:0 12px;font:inherit;font-size:16px"><div id="mq226r" class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"></div>`;
    box.before(wrap); const inp = $id('mq226i'), res = $id('mq226r');
    const run = () => {
      const q = norm(inp.value.trim()); res.textContent = ''; FOUND.pos = null; if (q.length < 2) return;
      const L = places().filter(p => norm(p.name).includes(q)).sort((a, b) => norm(b.name).startsWith(q) - norm(a.name).startsWith(q) || dist(a.pos) - dist(b.pos)).slice(0, 5);
      if (!L.length) { const s = document.createElement('small'); s.textContent = __t('Rien de ce nom sur cette île. Pour un minerai, un poisson ou un monstre, essaie /outrouver.'); res.appendChild(s); return; }
      FOUND.pos = L[0].pos;
      L.forEach((p, i) => { const b = document.createElement('button'); b.className = 'btn ' + (i ? 'alt' : 'green'); b.type = 'button'; b.style.cssText = 'padding:4px 10px;font-size:13px'; b.textContent = `🧭 ${p.name} · ${Math.round(dist(p.pos))} m`; b.addEventListener('click', () => { FOUND.pos = null; inp.value = ''; res.textContent = ''; go({w: worldId, pos: p.pos, name: p.name}); }); res.appendChild(b); });
    };
    inp.addEventListener('input', run);
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { const b = res.querySelector('button'); if (b) b.click(); } else if (e.key === 'Escape') closeBigMap(); });
    const cb0 = closeBigMap; closeBigMap = function () { FOUND.pos = null; inp.value = ''; res.textContent = ''; inp.blur(); return cb0.apply(this, arguments); };
  }

  /* ---------------- 19 : où trouver ça ? ---------------- */
  const OU = {k: '', q: ''}, PO = 'ou226p';
  const isle = w => !w.interior && !w.arena && !w.sanct && !w.baseIsle && !w.dedans;
  const hasMob = (w, k) => (w.enemies || []).includes(k) || (w.extra && w.extra[k]) || w.boss === k;
  const sorted = ids => ids.sort((a, b) => (b === worldId) - (a === worldId) || ((WORLDS[a].req || 1) > S.level) - ((WORLDS[b].req || 1) > S.level) || (WORLDS[b].uni === W.uni) - (WORLDS[a].uni === W.uni) || (WORLDS[a].req || 1) - (WORLDS[b].req || 1));
  const worldsIf = f => sorted(Object.keys(WORLDS).filter(id => isle(WORLDS[id]) && f(WORLDS[id])));
  function info(full) {
    const i = full.indexOf(':'), kind = full.slice(0, i), key = full.slice(i + 1);
    if (kind === 'ore' && ORES[key]) return {kind, key, ico: '⛏️', name: ORES[key].name, how: __t('Casse les filons avec une pioche.'), ws: worldsIf(w => w.ore === key)};
    if (kind === 'mob' && ENEMIES[key]) return {kind, key, ico: '👾', name: ENEMIES[key].name, how: ENEMIES[key].boss ? __t('C’est un boss : viens bien équipé.') : __t('Tu peux le battre ou l’apprivoiser.'), ws: worldsIf(w => hasMob(w, key) || w.tame === key)};
    if (kind === 'fish' && FISH_DB[key]) { const F = FISH_DB[key]; return {kind, key, ico: '🎣', name: F.name, how: !F.uni ? __t('On le pêche partout, mais il est très rare. Va au bord de l’eau avec une canne à pêche.') : UNIVERSES[F.uni] ? __tt`On le pêche au bord de l’eau, sur les îles de ${UNIVERSES[F.uni].name}.` : WORLDS[F.uni] ? __tt`On le pêche ici : ${WORLDS[F.uni].name}.` : F.uni === 'volcan118' ? __t('On le pêche près d’un volcan sous-marin (🌋 sur la carte).') : esc(F.uni), ws: F.uni && UNIVERSES[F.uni] ? worldsIf(w => w.uni === F.uni) : WORLDS[F.uni] ? [F.uni] : []}; }
    if (kind === 'weapon' && WEAPONS[key]) {
      const w = WEAPONS[key], o = {kind, key, ico: '⚔️', name: w.name, how: '', ws: []};
      const qi = Object.values(QUESTS).find(q => q.reward === key);
      if (qi) { o.how = __tt`C’est la récompense de la quête « ${qi.name} » : ${qi.desc}`; if (qi.target) { o.kind = 'mob'; o.key = qi.target; o.ws = worldsIf(v => hasMob(v, qi.target)); } }
      else if (w.outfitWeapon || w.uni === 'tenue') o.how = __t('Elle vient avec une tenue : ouvre la garde-robe (/tenues).');
      else if (w.forged) o.how = __t('Elle se fabrique à la forge de ta Base.');
      else if (w.treasure || !(w.price > 0)) o.how = __t('Elle ne se vend pas : cherche dans les coffres au trésor et les donjons.');
      else { o.how = __tt`Elle s’achète à la forge (${fmt(w.price)} $).`; o.ws = sorted(Object.keys(UNIVERSES).filter(u => w.uni === 'all' || w.uni === u).map(u => UNIVERSES[u].hub).filter(h => WORLDS[h])); }
      return o;
    }
    return null;
  }
  const all = () => [].concat(Object.keys(ORES).map(k => ['ore:' + k, '⛏️', ORES[k].name]), Object.keys(FISH_DB).map(k => ['fish:' + k, '🎣', FISH_DB[k].name]), Object.keys(ENEMIES).filter(k => !k.startsWith('__') && !/^hyb_/.test(k)).map(k => ['mob:' + k, '👾', ENEMIES[k].name]), Object.keys(WEAPONS).filter(k => !WEAPONS[k].forged).map(k => ['weapon:' + k, '⚔️', WEAPONS[k].name]));
  const results = () => { const q = norm(OU.q.trim()); if (q.length < 2) return ''; const L = all().filter(o => o[2] && norm(o[2]).includes(q)).sort((a, b) => norm(b[2]).startsWith(q) - norm(a[2]).startsWith(q)).slice(0, 14); return L.length ? L.map(o => K.btn('ou226', `${o[1]} ${esc(o[2])}`, ` data-k="${esc(o[0])}"`, 'alt')).join('') : `<small>${__t('Rien trouvé avec ce nom.')}</small>`; };
  PANELS[PO] = {title: () => __t('📍 Où trouver ça ?'), html: () => {
    let h = `<input id="ou226q" type="search" autocomplete="off" placeholder="${esc(__t('🔎 Un minerai, un poisson, un monstre ou une arme'))}" aria-label="${esc(__t('Chercher'))}" value="${esc(OU.q)}" style="flex:none;width:100%;box-sizing:border-box;height:42px;border:3px solid var(--ink);border-radius:12px;padding:0 12px;font:inherit;font-size:16px"><div id="ou226r" class="row" style="gap:6px;flex-wrap:wrap">${results()}</div>`;
    const o = OU.k && info(OU.k); if (!o) return h + K.item(__t('Comment ça marche ?'), __t('Écris un nom, choisis dans la liste, puis touche « Me guider » : une flèche te montre le chemin.'));
    const pic = o.kind === 'mob' ? `<div style="flex:none;width:84px">${K.monPic(o.key)}</div>` : OU.k.startsWith('weapon:') ? `<div class="wtbig" style="flex:none">${wThumb(OU.k.slice(7), wIconSvg(OU.k.slice(7)))}</div>` : `<span style="font-size:44px">${o.ico}</span>`;
    h += `<div class="item" style="flex-direction:row;align-items:center;gap:12px">${pic}<div style="min-width:0"><b style="font-size:18px">${esc(o.name)}</b><small style="display:block">${o.how}</small></div></div>`;
    h += o.ws.slice(0, 8).map((id, i) => { const w = WORLDS[id], lock = (w.req || 1) > S.level && !(S.unlockedCosmos && id === 'hub_cosmos'); return `<div class="item" style="flex-direction:row;flex-wrap:wrap;align-items:center;gap:8px"><div style="flex:1;min-width:150px"><b>${id === worldId ? '📍 ' : ''}${esc(w.name)}</b><small style="display:block">${id === worldId ? __t('Tu es sur cette île') : esc((UNIVERSES[w.uni] || {}).name || '')}${lock ? ` · 🔒 ${__t('niveau')} ${w.req}` : ''}</small></div>${K.btn('ou226go', __t('🧭 Me guider'), ` data-w="${id}"${lock ? ' disabled' : ''}`, i ? 'alt' : 'green')}</div>`; }).join('');
    if (!o.ws.length && o.kind === 'mob') h += K.item(__t('🌍 Monstre rare'), __t('Il apparaît seulement pendant un événement, un donjon ou une quête.'));
    return h;
  }};
  document.addEventListener('input', e => { if (!e.target || e.target.id !== 'ou226q') return; OU.q = e.target.value; const r = $id('ou226r'); if (r) r.innerHTML = results(); });
  ACTS.ou226 = b => { if (!info(b.dataset.k)) return; OU.k = b.dataset.k; OU.q = ''; openPanel(PO); };
  ACTS.ou226go = b => { const o = info(OU.k); if (o && WORLDS[b.dataset.w]) go({w: b.dataset.w, kind: o.kind, key: o.key, name: o.name}); };
  window.ouBtn226 = (k, txt) => `<button class="ou226" data-act="ou226" data-k="${esc(k)}">${txt || __t('📍 Où ?')}</button>`;
  K.add({cmd: '/outrouver', alias: ['/ou', '/trouver'], panel: PO, cat: 'aventure', title: __t('📍 Où trouver ça ?'), desc: __t('cherche un minerai, un poisson, un monstre ou une arme : une flèche te guide'),
    help: __t('touche « 📍 Où ? » à côté d’un minerai, d’un poisson, d’un monstre ou d’une quête, ou cherche son nom ici. Touche « Me guider » : la flèche au-dessus de ta tête montre le portail ou le bateau à prendre, puis l’endroit exact. Sur la grande carte, la case 🔎 cherche un lieu ou un personnage de l’île.'),
    test: ['/finguide', __t('Arrêter le guide'), () => stop(true)]});
  CMDS['/stopguide'] = () => stop(true);
  /* le bestiaire : un bouton sous le monstre ouvert */
  const rp0 = window.renderPanel;
  window.renderPanel = function () { const r = rp0.apply(this, arguments); try { if (panelOpen === 'bestiaire' && BESTI.sel && ENEMIES[BESTI.sel] && !$id('ou226b')) { const pb = $id('panelBody'); pb.insertAdjacentHTML('afterbegin', `<div id="ou226b" class="row">${K.btn('ou226', __t('📍 Où le trouver ?'), ` data-k="mob:${esc(BESTI.sel)}"`, 'green')}</div>`); } } catch (e) { console.warn('z226', e); } return r; };
})();
