/* Brouillon 85 : Festival des lanternes (/lanternes)
   Le festival a lieu chaque samedi et dimanche (heure de Paris, d'après srvNow()). Pendant le festival, chaque soir du jeu
   (de 18 h à 23 h 30 à l'horloge du jeu, soit environ 27 minutes réelles toutes les 2 heures), le ciel des îles se remplit
   de lanternes (les mêmes pour tous : placées avec rng()), et chacun peut lâcher jusqu'à 5 lanternes par soir depuis /lanternes.
   Chaque lanterne lâchée donne un peu d'XP et d'argent ; la 5e exauce un vœu (gros bonus). */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const st = () => { S.b085 = Object.assign({n: 0, wishes: 0, eve: null, today: 0}, S.b085 || {}); return S.b085; };
  SAVE_MAPS.push('b085');
  const PER_EVE = 5, COLS = [0xffb347, 0xff7a5a, 0xffd84a, 0xff9ac0, 0xc9a0ff];
  const L = {force: 0, sky: null, mine: [], t: 0, warned: null};

  let pdF = null, pdK = -1, pdV = '';
  function parisDay(ms) { /* 2.237 : gardé en mémoire une minute (avant : recalculé à chaque image) */
    const k = Math.floor(ms / 60000); if (k === pdK) return pdV;
    try { pdF = pdF || new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Paris', weekday: 'short'}); const w = pdF.format(new Date(ms)); pdK = k; pdV = w; return w; } catch (e) { return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(ms).getDay()]; }
  }
  const festDay = () => L.force > srvNow() || /^(Sat|Sun)/.test(parisDay(srvNow()));
  const evening = () => { if (L.force > srvNow()) return true; const h = clockHour(); return h >= 18 && h < 23.5; };
  const on = () => festDay() && evening();
  /* numéro du soir (un par journée du jeu) */
  const eveId = () => (L.force > srvNow() ? 'test' + Math.floor(L.force / 1000) : 'e' + Math.floor((srvNow() + 6 * DAY_MS / 24) / DAY_MS));
  const outside = () => W && !W.interior && !voyage && typeof wxEnv === 'function' && wxEnv() === 'air';

  function lantern(col) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: 0.9, fog: false});
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.8, 8), mat); g.add(body);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.42, 0.12, 8), new THREE.MeshBasicMaterial({color: 0x6b3a1a})); top.position.y = 0.45; g.add(top);
    const glow = glowSprite(col, 2.6); g.add(glow);
    return g;
  }
  /* les lanternes du ciel : 40 lanternes posées au hasard, mais le même hasard pour tous (graine = monde + soir) */
  function skyBuild() {
    skyClear(); const r = rng(strHash('b085:' + worldId + ':' + eveId()) % 2147483000 + 3), g = new THREE.Group(), list = [];
    const n = IS_TOUCH ? 22 : 40, M0 = shapeMax() + 20;
    for (let i = 0; i < n; i++) {
      const m = lantern(COLS[Math.floor(r() * COLS.length)]), a = r() * Math.PI * 2, d = r() * M0;
      m.userData.b = {x: Math.cos(a) * d, z: Math.sin(a) * d, y: 14 + r() * 40, sp: 0.4 + r() * 0.6, ph: r() * 6.28};
      g.add(m); list.push(m);
    }
    g.userData.list = list; worldGroup.add(g); L.sky = g; L.skyFor = worldId + ':' + eveId();
  }
  function skyClear() { if (L.sky && L.sky.parent) L.sky.parent.remove(L.sky); L.sky = null; L.skyFor = null; }

  function release() {
    if (!on()) { toast(festDay() ? 'Attends le soir pour lâcher ta lanterne (de 18 h à 23 h 30 à l’horloge du jeu)' : 'Le festival des lanternes a lieu le samedi et le dimanche', '#ff9a8b'); return; }
    if (!outside()) { toast('Sors dehors pour lâcher ta lanterne !', '#ff9a8b'); return; }
    const o = st(), id = eveId(); if (o.eve !== id) { o.eve = id; o.today = 0; }
    if (o.today >= PER_EVE) { toast('Tu as déjà lâché tes 5 lanternes ce soir. Reviens au prochain soir !', '#ff9a8b'); return; }
    o.today++; o.n++;
    const m = lantern(COLS[o.n % COLS.length]); m.position.set(player.pos.x, (player.jy || 0) + 2.2, player.pos.z); worldGroup.add(m);
    L.mine.push({m, t: 0, x0: player.pos.x, z0: player.pos.z, ph: Math.random() * 6});
    const lv = S.level || 1, gold = 150 + lv * 15; S.gold += gold; gainXp(Math.round(xpNeed() * 0.02));
    let msg = `🏮 Ta lanterne s’envole… +${fmt(gold)} $ (${o.today}/${PER_EVE} ce soir)`;
    if (o.today === PER_EVE) { const g2 = 2000 + lv * 120; S.gold += g2; o.wishes++; gainXp(Math.round(xpNeed() * 0.1)); msg = `🌟 Ta 5e lanterne exauce un vœu ! +${fmt(gold + g2)} $ et de l’XP`; sfx('level', 0.3); }
    else sfx('magic', 0.25);
    toast(msg, '#ffb347'); refreshHud(true); persist(); achCheck(); if (panelOpen === 'b085') renderPanel();
  }
  ACTS.b085_release = () => release();

  HOOK.tick.push(dt => {
    if (!S || !W) return;
    const now = performance.now() / 1000, show = on() && outside();
    if (show && (!L.sky || L.sky.parent !== worldGroup || L.skyFor !== worldId + ':' + eveId())) skyBuild();
    if (!show && L.sky) skyClear();
    if (L.sky) L.sky.userData.list.forEach(m => { const b = m.userData.b; m.position.set(b.x + Math.sin(now * 0.2 + b.ph) * 2, b.y + ((now * b.sp) % 30), b.z + Math.cos(now * 0.17 + b.ph) * 2); });
    /* tes lanternes montent doucement en se balançant, puis disparaissent */
    L.mine = L.mine.filter(q => {
      q.t += dt; if (q.t > 30 || q.m.parent !== worldGroup) { if (q.m.parent) q.m.parent.remove(q.m); return false; }
      q.m.position.set(q.x0 + Math.sin(q.t * 0.7 + q.ph) * 0.8 + q.t * 0.3, 2.2 + q.t * 1.6, q.z0 + Math.cos(q.t * 0.6 + q.ph) * 0.8);
      return true;
    });
    L.t -= dt; if (L.t > 0) return; L.t = 2;
    const id = eveId();
    if (on() && L.warned !== id) { L.warned = id; toast('🏮 C’est le soir du festival des lanternes ! Lâche les tiennes dans le ciel (/lanternes)', '#ffb347'); }
  });
  HOOK.world.push(() => { L.sky = null; L.skyFor = null; L.mine = []; });

  PANELS.b085 = {
    title: () => '🏮 Festival des lanternes',
    html: () => {
      const o = st(), id = eveId(), done = o.eve === id ? o.today : 0;
      let h = item('Comment ça marche ?', 'Le samedi et le dimanche, c’est le festival des lanternes ! Chaque soir du jeu (de 18 h à 23 h 30 à l’horloge), le ciel se remplit de lanternes. Lâche les tiennes : 5 par soir. La 5e exauce un vœu et te donne un gros bonus !');
      if (!festDay()) h += item('Pas de festival aujourd’hui', 'Reviens samedi ou dimanche !');
      else if (!evening()) h += item('Le festival a lieu aujourd’hui', `Il est ${clockLabel()} dans le jeu : attends 18 h pour lâcher tes lanternes.`);
      else h += item('🏮 C’est le soir du festival !', `Lanternes lâchées ce soir : ${done}/${PER_EVE}`) + `<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn green" data-act="b085_release">🏮 Lâcher une lanterne</button></div>`;
      return h + item('Tes lanternes', `${o.n} lanterne${o.n > 1 ? 's' : ''} lâchée${o.n > 1 ? 's' : ''} · ${o.wishes} vœu${o.wishes > 1 ? 'x' : ''} exaucé${o.wishes > 1 ? 's' : ''}`);
    }
  };
  CMDS['/lanternes'] = () => openPanel('b085');
  CMDS['/lanternesvite'] = () => { if (!admin()) return; L.force = srvNow() + 10 * 60000; L.t = 0; log('Admin : soir du festival des lanternes pendant 10 minutes (pour toi seul).', '#c9bfff'); };

  ACT_INFO['/lanternes'] = ['jeux', '🏮 Festival des lanternes', 'Le samedi et le dimanche, le soir dans le jeu, lâche jusqu’à 5 lanternes dans le ciel : argent, XP et un vœu exaucé à la 5e.'];
  HELP_EXTRA.push('<div class="item"><b>🏮 Festival des lanternes</b><small>Chaque samedi et dimanche, quand le soir tombe dans le jeu (18 h à 23 h 30 à l’horloge), le ciel des îles se remplit de lanternes, les mêmes pour tous. Ouvre /lanternes et lâche les tiennes : 5 par soir, un peu d’argent et d’XP à chaque fois, et un vœu exaucé (gros bonus) à la 5e.</small></div>');
  AIDE_EXTRA.push('🏮 Festival des lanternes (/lanternes) : le week-end, le soir, lâche 5 lanternes dans le ciel');
  ACTIVITIES.push(['🏮 Festival des lanternes', '/lanternes']);
  CMD_EXTRA.push(['Festival des lanternes', '/lanternes', false], ['Lanternes : soir du festival tout de suite (test)', '/lanternesvite', true]);
  ACH.push({id: 'b085_voeux', name: 'Faiseur de vœux', what: 'vœux exaucés au festival des lanternes', t: [1, 5, 20], title: 'Faiseur de vœux', get: () => (S.b085 && S.b085.wishes) || 0});
})();
