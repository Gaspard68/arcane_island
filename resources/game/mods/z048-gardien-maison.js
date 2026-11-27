/* ===== Brouillon 048 « Gardien de la maison » : ton compagnon chasse les petits voleurs qui viennent parfois chez toi (récompense) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b048');
  function G() {
    if (!S) return null;
    if (!S.b048 || typeof S.b048 !== 'object' || Array.isArray(S.b048)) S.b048 = {};
    const g = S.b048; ['caught', 'gold', 'last', 'live'].forEach(k => { if (!(g[k] >= 0)) g[k] = 0; });
    if (g.guard != null && !(S.pets || []).some(p => p.uid === g.guard)) g.guard = null;
    return g;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const lvl = () => Math.max(1, (S && S.level) || 1);
  const visiting = () => typeof MP !== 'undefined' && !!MP.visit;
  const inHouse = () => !!(W && W.interior === 'chez_moi');
  const reward = () => Math.round(100 + lvl() * 15);
  const petBy = uid => (S.pets || []).find(p => p.uid === uid) || null;
  const onList = () => { try { return petOnList(); } catch (e) { return []; } };
  const X = {thieves: [], guardObj: null, t: 0, w: null};

  /* ---------- le gardien travaille pendant ton absence ---------- */
  function awayReport() {
    const g = G(), n = now(); if (!g.last) { g.last = n; save(); return; }
    const h = (n - g.last) / 36e5; if (h < 2) return;
    const k = Math.min(3, Math.floor(h / 2)); g.last = k >= 3 ? n : g.last + k * 2 * 36e5;
    const pt = petBy(g.guard);
    if (!pt) { toast('👣 Des traces de petits pas… un voleur est passé ! Choisis un gardien : /gardien', '#ffc933'); save(); return; }
    const gold = k * reward();
    S.gold += gold; g.caught += k; g.gold += gold;
    toast(`🛡️ Pendant ton absence, ${pt.name} a chassé ${k} petit${k > 1 ? 's' : ''} voleur${k > 1 ? 's' : ''} ! Ils ont laissé tomber +${fmt(gold)} $`, '#7ee0a1'); sfx('coin');
    try { refreshHud(true); } catch (e) { void e; } save();
  }

  /* ---------- les petits voleurs en direct ---------- */
  function thiefMesh() {
    const g = new THREE.Group(), a = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    a(SPH(0.22, 0x5fa84a), 0, 0.35, 0).scale.set(1, 1.1, 0.9);
    a(SPH(0.17, 0x6fbf55), 0, 0.68, 0.02);
    a(B(0.36, 0.08, 0.06, 0x1d1d28), 0, 0.71, 0.15);
    [-1, 1].forEach(s => { const e = a(mesh(new THREE.ConeGeometry(0.06, 0.2, 4), 0x6fbf55), s * 0.17, 0.75, 0); e.rotation.z = -s * 1.1; });
    a(SPH(0.18, 0xc9a26a), 0, 0.45, -0.24);
    const legs = [-1, 1].map(s => a(CYL(0.04, 0.04, 0.18, 0x3a2a20, 5), s * 0.09, 0.09, 0));
    g.userData.legs = legs; return g;
  }
  function spawnThieves(n) {
    if (!inHouse() || visiting()) return;
    for (let i = 0; i < n; i++) {
      const g = thiefMesh(), x = (Math.random() - 0.5) * 9, z = (Math.random() - 0.5) * 7; g.position.set(x, 0, z); worldGroup.add(g);
      const L = addLabel(g, 1.1, '🦹 Petit voleur', 'tame');
      X.thieves.push({g, L, t: 0, tx: x, tz: z, ph: Math.random() * 6});
    }
    X.w = worldId; X.t = 25;
    const has = chasers().length;
    toast(has ? `🦹 ${n > 1 ? `${n} petits voleurs` : 'Un petit voleur'} chez toi ! Ton compagnon leur court après !` : '🦹 Un petit voleur chez toi ! Attrape-le en le touchant (ou emmène un compagnon)', '#ffc933'); sfx('special', 0.3);
  }
  function chasers() {
    const out = (PET.objs || []).filter(o => o.g && o.g.parent).map(o => ({g: o.g, uid: o.uid}));
    if (X.guardObj && X.guardObj.g.parent) out.push(X.guardObj);
    return out;
  }
  function catchThief(th, who) {
    const i = X.thieves.indexOf(th); if (i < 0) return; X.thieves.splice(i, 1);
    if (th.g.parent) th.g.parent.remove(th.g);
    try { th.L.el.remove(); const j = labels.indexOf(th.L); if (j >= 0) labels.splice(j, 1); } catch (e) { void e; }
    for (let k = 0; k < 3; k++) puff(th.g.position.x, th.g.position.z, 0xffffff);
    const g = G(), gold = who ? reward() : Math.round(reward() / 2); S.gold += gold; g.caught++; g.gold += gold;
    const pt = who ? petBy(who) : null; dmgNum(th.g.position.clone(), `+${fmt(gold)} $`, '#ffc933', 1.5);
    toast(pt ? `🛡️ ${pt.name} a attrapé un petit voleur ! +${fmt(gold)} $` : `✋ Tu as attrapé un petit voleur ! +${fmt(gold)} $`, '#7ee0a1'); sfx('coin');
    try { refreshHud(true); achCheck(); } catch (e) { void e; } save();
  }
  function frame(t) {
    const dt = X.lt != null ? clamp(t - X.lt, 0, 0.1) : 0; X.lt = t;
    if (!X.thieves.length || X.w !== worldId) return;
    const C = chasers(), clampXZ = p => { p.x = clamp(p.x, -6, 6); p.z = clamp(p.z, -5, 5); };
    X.t -= dt;
    X.thieves.slice().forEach(th => {
      const p = th.g.position; th.ph += dt * 14;
      let near = null, bd = 99; C.forEach(c => { const d = Math.hypot(c.g.position.x - p.x, c.g.position.z - p.z); if (d < bd) { bd = d; near = c; } });
      if (near && bd < 3) { const ax = p.x - near.g.position.x, az = p.z - near.g.position.z, d = Math.hypot(ax, az) || 1; th.tx = p.x + ax / d * 2 + (Math.random() - 0.5); th.tz = p.z + az / d * 2 + (Math.random() - 0.5); }
      else if (Math.hypot(th.tx - p.x, th.tz - p.z) < 0.3) { th.tx = (Math.random() - 0.5) * 11; th.tz = (Math.random() - 0.5) * 9; }
      const dx = th.tx - p.x, dz = th.tz - p.z, d = Math.hypot(dx, dz) || 1, sp = 3.1 * dt;
      p.x += dx / d * Math.min(d, sp); p.z += dz / d * Math.min(d, sp); clampXZ(p); th.g.rotation.y = Math.atan2(dx, dz);
      th.g.userData.legs.forEach((l, i) => { l.rotation.x = Math.sin(th.ph + i * Math.PI) * 0.7; });
      if (Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 0.8) { catchThief(th, null); return; }
      if (near && bd < 0.7) catchThief(th, near.uid);
    });
    /* les compagnons foncent sur le voleur le plus proche (après leur suivi normal) */
    C.forEach(c => {
      let tg = null, bd = 99; X.thieves.forEach(th => { const d = Math.hypot(th.g.position.x - c.g.position.x, th.g.position.z - c.g.position.z); if (d < bd) { bd = d; tg = th; } });
      if (!tg) return; const dx = tg.g.position.x - c.g.position.x, dz = tg.g.position.z - c.g.position.z, d = Math.hypot(dx, dz) || 1, sp = 4.4 * dt;
      c.g.position.x += dx / d * Math.min(d, sp); c.g.position.z += dz / d * Math.min(d, sp); c.g.rotation.y = Math.atan2(dx, dz);
    });
    if (X.t <= 0 && X.thieves.length) {
      X.thieves.forEach(th => { if (th.g.parent) th.g.parent.remove(th.g); try { th.L.el.remove(); } catch (e) { void e; } puff(th.g.position.x, th.g.position.z, 0xffffff); });
      X.thieves = []; toast('💨 Le petit voleur s’est enfui (il n’a rien pris). Choisis un gardien : /gardien', '#ff9a8b');
    }
  }
  function placeGuard() {
    X.guardObj = null; const g = G(), pt = petBy(g.guard); if (!pt || onList().includes(pt.uid)) return;
    let o = null; try { o = petMake(pt, petEvo(pt), pt.gold); } catch (e) { o = null; } if (!o) return;
    o.g.position.set(-1.5, 0, 3.2); worldGroup.add(o.g); addLabel(o.g, 1.2, '🛡️ ' + esc(pt.name), 'tame');
    X.guardObj = {g: o.g, uid: pt.uid};
  }

  HOOK.world.push(() => {
    X.thieves = []; X.guardObj = null;
    if (!S || !inHouse() || visiting()) return;
    try {
      awayReport(); placeGuard(); animated.push(frame);
      const g = G();
      if (worldId === 'chez_moi' && now() - g.live > 30 * 60000 && Math.random() < 0.35) { g.live = now(); save(); setTimeout(() => spawnThieves(1 + Math.floor(Math.random() * 3)), 3000); }
    } catch (e) { console.warn('b048', e); }
  });
  HOOK.start.push(() => { X.thieves = []; X.guardObj = null; });

  PANELS.b048 = {
    title: () => '🛡️ Gardien de la maison',
    html: () => {
      const g = G(), gp = petBy(g.guard);
      let h = `<div class="item"><b>Des petits voleurs !</b><small>De temps en temps, de petits voleurs verts entrent chez toi. Choisis un compagnon gardien : il reste à la maison, les chasse pendant ton absence (jusqu’à 3 à chaque retour) et leur court après quand ils arrivent. Les compagnons qui te suivent chassent aussi ! Chaque voleur attrapé laisse tomber ${fmt(reward())} $.</small></div>`;
      h += `<div class="item"><b>${gp ? `🛡️ Gardien : ${esc(gp.name)}` : 'Pas encore de gardien'}</b><small>Voleurs attrapés : ${fmt(g.caught)} · argent récupéré : ${fmt(g.gold)} $${gp && onList().includes(gp.uid) ? ' · il te suit en ce moment, il ne garde pas la maison pendant ton absence' : ''}</small></div>`;
      if (!(S.pets || []).length) return h + '<div class="item"><small>Il te faut un compagnon : fais éclore un œuf !</small></div>';
      h += '<div class="item"><b>Choisir le gardien</b><div class="row" style="gap:6px;flex-wrap:wrap">' + (S.pets || []).slice(0, 30).map(p => `<button class="btn ${p.uid === g.guard ? 'green' : 'alt'}" data-act="b048_guard" data-k="${p.uid}">${esc(p.name)} (niv. ${p.lvl || 1})</button>`).join('') + (gp ? '<button class="btn red" data-act="b048_guard" data-k="">Aucun</button>' : '') + '</div></div>';
      return h;
    }
  };
  ACTS.b048_guard = b => { const g = G(); g.guard = b.dataset.k === '' ? null : +b.dataset.k; if (!g.last) g.last = now(); save(); renderPanel(); if (g.guard != null) toast(`🛡️ ${petBy(g.guard).name} garde ta maison !`, '#7ee0a1'); };

  CMDS['/gardien'] = () => openPanel('b048');
  CMDS['/voleurok'] = () => { if (!adminOk()) return; if (!inHouse()) { log('Va dans ta maison pour tester.', '#ff9a8b'); return; } spawnThieves(2); };
  CMDS['/voleurabsence'] = () => { if (!adminOk()) return; const g = G(); g.last = now() - 7 * 36e5; save(); log('Absence de 7 h simulée : rentre dans ta maison.', '#7ee0a1'); };
  HELP_EXTRA.push('<div class="item"><b>🛡️ Gardien de la maison</b><small>Tape /gardien pour choisir un compagnon qui garde ta maison. Il chasse les petits voleurs pendant ton absence et quand ils arrivent chez toi. Chaque voleur attrapé laisse tomber de l’argent. Tu peux aussi les attraper toi-même en les touchant !</small></div>');
  AIDE_EXTRA.push('🛡️ Gardien (/gardien) : ton compagnon chasse les petits voleurs de ta maison');
  ACT_INFO['/gardien'] = ['collection', '🛡️ Gardien de la maison', 'Choisis un compagnon gardien : il chasse les petits voleurs qui viennent chez toi et tu gagnes de l’argent.'];
  ACTIVITIES.push(['🛡️ Gardien de la maison', '/gardien']);
  CMD_EXTRA.push(['Gardien de la maison', '/gardien', false]);
  CMD_EXTRA.push(['Faire venir 2 voleurs chez moi (test)', '/voleurok', true]);
  CMD_EXTRA.push(['Simuler 7 h d’absence (test)', '/voleurabsence', true]);
})();
