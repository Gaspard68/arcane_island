/* Brouillon 66 : Feu de camp (/feudecamp) — un feu de camp sur l’Île de départ, avec des bûches pour s’asseoir ensemble.
   Assis près du feu : tu reprends vite ta vie et ton mana, et après 30 s tu es « bien reposé » (+5 % d’XP pendant 10 min,
   +2 % de plus par autre joueur assis avec toi, jusqu’à +15 %). Pas de serveur : les autres joueurs assis se voient grâce à l’emote « sit ». */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const NEED = 30, BUFF_MS = 10 * 60000, SEATS = 6, SEAT_R = 3.2, NEAR = 5;
  const st = () => { S.b066 = Object.assign({until: 0, pct: 0, sits: 0, secs: 0}, S.b066 || {}); return S.b066; };
  SAVE_MAPS.push('b066');
  const F = {c: null, sitT: 0, tick: 0, told: false, light: null};
  /* une place libre sur l'Île de départ (loin des autres attractions) */
  const SPOTS = [[-26, -2], [30, -6], [-28, 34], [28, 42], [0, 18]];
  const freeAt = (x, z, r) => !colliders.some(c => Math.hypot(c.x - x, c.z - z) < r + (c.r || 0));
  const isDep = () => !!(W && W.depart);
  const buffOn = () => S && S.b066 && S.b066.until > srvNow();

  function build() {
    const p = SPOTS.find(([x, z]) => freeAt(x, z, SEAT_R + 1.5)) || SPOTS[0], [cx, cz] = p, y0 = hAt(cx, cz);
    const g = new THREE.Group(); g.position.set(cx, y0, cz); worldGroup.add(g);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, s = SPH(0.22, 0x8a8478); s.position.set(Math.cos(a) * 0.75, 0.12, Math.sin(a) * 0.75); s.scale.y = 0.6; g.add(s); }
    for (let i = 0; i < 4; i++) { const l = CYL(0.09, 0.09, 1.1, 0x6b4a2e, 6); l.rotation.z = Math.PI / 2 - 0.35; l.rotation.y = i * Math.PI / 4; l.position.y = 0.25; g.add(l); }
    const fl = [glowSprite(0xff7a1a, 1.6), glowSprite(0xffc933, 1.0), glowSprite(0xfff2a0, 0.5)];
    fl.forEach((f, i) => { f.position.y = 0.55 + i * 0.25; g.add(f); });
    const light = new THREE.PointLight(0xff9a3a, 1.2, 16); light.position.y = 1.5; g.add(light); F.light = light;
    animated.push(t => {
      const n = typeof nightAmount === 'function' ? nightAmount() : 0;
      fl.forEach((f, i) => { f.scale.setScalar((1.5 - i * 0.45) * (0.9 + Math.sin(t * (9 + i * 3)) * 0.12)); f.position.y = 0.55 + i * 0.25 + Math.sin(t * 7 + i) * 0.05; });
      light.intensity = (0.8 + n * 1.6) * (0.9 + Math.sin(t * 11) * 0.1);
    });
    colliders.push({x: cx, z: cz, r: 0.9});
    /* les bûches pour s'asseoir, face au feu */
    for (let i = 0; i < SEATS; i++) {
      const a = i / SEATS * Math.PI * 2 + 0.3, sx = cx + Math.cos(a) * SEAT_R, sz = cz + Math.sin(a) * SEAT_R;
      const bk = CYL(0.25, 0.25, 1.3, 0x8b5a2b, 8); bk.rotation.z = Math.PI / 2; bk.rotation.y = -a; bk.position.set(sx, hAt(sx, sz) + 0.25, sz); worldGroup.add(bk);
      const rot = Math.atan2(cx - sx, cz - sz);
      interactables.push({pos: new THREE.Vector3(sx, 0, sz), r: 1.6, label: 'S’asseoir près du feu (touche E)', action: () => { sitAt(sx, sz, rot, true); st().sits++; persist(); }});
    }
    addLabel(g, 2.6, '🔥 Feu de camp', 'portal');
    F.c = {x: cx, z: cz};
  }
  /* combien d'autres joueurs sont assis près du feu ? */
  const others = () => {
    if (!F.c || typeof MP === 'undefined' || !MP.on || !MP.remotes) return 0;
    let n = 0; MP.remotes.forEach(R => { if (R.p && R.p.em === 'sit' && Math.hypot(R.x - F.c.x, R.z - F.c.z) < NEAR) n++; });
    return n;
  };
  const sittingHere = () => F.c && isDep() && player.emote && player.emote.k === 'sit' && Math.hypot(player.pos.x - F.c.x, player.pos.z - F.c.z) < NEAR;
  function tick(dt) {
    if (!sittingHere()) { F.sitT = 0; F.told = false; return; }
    F.sitT += dt; F.tick -= dt; if (F.tick > 0) return; F.tick = 1;
    const n = others(), mult = Math.min(3, 1 + n * 0.5), s = st();
    s.secs++;
    if (typeof S.hp === 'number') S.hp = Math.min(maxHp(), S.hp + maxHp() * 0.02 * mult);
    if (typeof S.mana === 'number') S.mana = Math.min(maxMana(), S.mana + maxMana() * 0.02 * mult);
    if (Math.random() < 0.3) sparks(new THREE.Vector3(F.c.x, 1.4, F.c.z), 0xffb347, 3, 0.4);
    if (!F.told) { F.told = true; toast(n ? `🔥 Tu te réchauffes avec ${n} autre${n > 1 ? 's' : ''} joueur${n > 1 ? 's' : ''} : repos ×${mult.toFixed(1)} !` : '🔥 Tu te réchauffes près du feu… Reste assis 30 secondes.', '#ffc933'); }
    if (F.sitT >= NEED) {
      const pct = Math.min(15, 5 + n * 2), was = buffOn();
      if (!was || pct > s.pct || s.until - srvNow() < BUFF_MS - 60000) {
        s.until = srvNow() + BUFF_MS; s.pct = Math.max(pct, was ? s.pct : 0); persist();
        if (!was) { toast(`😌 Bien reposé ! +${s.pct} % d’XP pendant 10 minutes`, '#7ee0a1'); sfx('magic', 0.2); }
      }
    }
    refreshHud();
  }
  HOOK.xp.push(() => (buffOn() ? 1 + S.b066.pct / 100 : 1));
  HOOK.tick.push(tick);
  HOOK.world.push(id => { F.c = null; if (WORLDS[id] && WORLDS[id].depart) { try { build(); } catch (e) { console.warn('feu de camp', e); } } });
  function go(cb) {
    const tp = () => { if (!F.c) return; player.pos.set(F.c.x + SEAT_R + 1.5, 0, F.c.z); if (cb) cb(); };
    if (isDep() && F.c) { tp(); return; }
    if (!WORLDS.ile_depart) return;
    travel('ile_depart', 'center', '🔥 Le feu de camp de l’Île de départ', () => setTimeout(tp, 600));
  }

  PANELS.b066 = {
    title: () => '🔥 Feu de camp',
    html: () => {
      const s = st(), left = Math.max(0, s.until - srvNow());
      let h = item('Comment ça marche ?', 'Sur l’Île de départ, assieds-toi sur une bûche près du feu (touche E). Tu reprends vite ta vie et ton mana. Après 30 secondes : « bien reposé », +5 % d’XP pendant 10 minutes. Avec d’autres joueurs assis, le repos va plus vite et le bonus monte (jusqu’à +15 %).');
      h += item(left ? `😌 Bien reposé : +${s.pct} % d’XP` : '😴 Pas encore reposé', left ? `Encore ${Math.ceil(left / 60000)} min.` : 'Va t’asseoir près du feu !');
      if (sittingHere()) h += item('🔥 Tu es assis près du feu', `${others()} autre(s) joueur(s) assis avec toi.`);
      return h + `<div class="row">${btn('b066_go', '🔥 Aller au feu de camp', '', 'green')}</div>`;
    }
  };
  ACTS.b066_go = () => { closePanel(); go(); };
  CMDS['/feudecamp'] = () => openPanel('b066');
  CMDS['/feudecamptest'] = () => {
    if (!admin()) return;
    const s = st(); s.until = srvNow() + BUFF_MS; s.pct = 15; persist();
    go(); log('Admin : téléporté au feu de camp et bonus « bien reposé » (+15 %) donné.', '#c9bfff');
  };

  ACT_INFO['/feudecamp'] = ['aventure', '🔥 Feu de camp', 'Assieds-toi près du feu de l’Île de départ : tu te reposes vite et gagnes un bonus d’XP, encore plus avec d’autres joueurs.'];
  HELP_EXTRA.push('<div class="item"><b>🔥 Feu de camp</b><small>Sur l’Île de départ, un feu de camp entouré de bûches. Assieds-toi (touche E) : ta vie et ton mana remontent vite. Reste 30 secondes pour être « bien reposé » (+5 % d’XP pendant 10 minutes, jusqu’à +15 % si d’autres joueurs sont assis avec toi).</small></div>');
  AIDE_EXTRA.push('🔥 Feu de camp (/feudecamp) : assieds-toi près du feu de l’Île de départ, repos et bonus d’XP partagé');
  ACTIVITIES.push(['🔥 Feu de camp', '/feudecamp']);
  CMD_EXTRA.push(['Feu de camp', '/feudecamp', false], ['Test : bonus du feu de camp', '/feudecamptest', true]);
})();
