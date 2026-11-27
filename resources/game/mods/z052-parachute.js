/* ===== Brouillon 052 : Saut en parachute depuis la montgolfière (à copier dans resources/game/mods/ pour l'activer) ===== */
(() => {
  'use strict';

  /* ---------- outils communs (sauvegarde, record, récompense du jour) ---------- */
  const P = 'b052';
  const isAdm = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const today = () => { try { return new Date(typeof srvNow === 'function' ? srvNow() : Date.now()).toISOString().slice(0, 10); } catch (e) { return ''; } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  SAVE_MAPS.push(P);
  function SD() {
    if (!S[P] || typeof S[P] !== 'object' || Array.isArray(S[P])) S[P] = {};
    const d = S[P]; d.plays = d.plays | 0; d.wins = d.wins | 0;
    if (d.day !== today()) { d.day = today(); d.paid = 0; }
    return d;
  }
  const hud = () => { try { refreshHud(true); achCheck(); } catch (e) { void e; } };
  /* une seule récompense par jour ; q (0 à 1) dépend du score */
  function payDay(q) {
    const d = SD(); q = clamp(q || 0, 0, 1);
    if (q <= 0) return 'Pas de récompense cette fois : réessaie !';
    if (d.paid) return 'Récompense du jour déjà prise : reviens demain !';
    const gold = Math.max(10, Math.round((60 + (S.level || 1) * 12) * q));
    d.paid = 1; S.gold += gold; sfx('coin', 0.1);
    return `Récompense du jour : <b>+${fmt(gold)} $</b>`;
  }
  /* record (low = plus petit est meilleur) ; renvoie true si c'est un nouveau record */
  function setBest(v, low, key) {
    const d = SD(), k = key || 'best', old = d[k];
    const rec = v > 0 && (old == null || (low ? v < old : v > old));
    if (rec) d[k] = v;
    return rec;
  }

  /* =========================================================
     52. PARACHUTE : saute de la montgolfière et atterris sur la cible
     ========================================================= */
  const WID = 'b052_saut', BALLOON = 'explo3_ciel', START_Y = 70, MIN_ALT = 15;
  WORLDS[WID] = {name: 'Saut en parachute', uni: 'origine', builder: WID, theme: WID, R: 46, req: 1, sub: 'Atterris au milieu de la cible !'};
  THEMES[WID] = {ground: 0x7cc95a, sand: 0xf2dc94, sea: 0x3aa8e6, sky: 0x9fd4ff};
  const J = {on: false, open: false, landed: false, t: 0, tx: 0, tz: 0, openAlt: 0, wx: 0, wz: 0, chute: null, hint: false};
  const hudSet = html => {
    let el = document.getElementById(P + '_hud');
    if (!html) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = P + '_hud'; el.style.cssText = 'position:fixed;left:50%;top:calc(128px + env(safe-area-inset-top));transform:translateX(-50%);z-index:24;background:rgba(29,35,64,.85);color:#fff;font:bold 15px system-ui,sans-serif;padding:6px 14px;border-radius:14px;pointer-events:none;white-space:nowrap'; document.body.appendChild(el); }
    if (el.innerHTML !== html) el.innerHTML = html;
  };
  /* l'île d'arrivée : la cible change à chaque saut */
  WORLD_BUILDERS[WID] = rand => {
    const a = Math.random() * Math.PI * 2, d = Math.random() * 14;
    J.tx = Math.cos(a) * d; J.tz = Math.sin(a) * d;
    colliders.push({x: J.tx, z: J.tz, r: 10.5, top: 0.02}); /* garde le sol plat sous la cible */
    for (let i = 0; i < 18; i++) {
      const p = freeSpot(rand, 16, R - 3, [{x: J.tx, z: J.tz, r: 13}]); if (!p) continue;
      const tr = CYL(0.25, 0.35, 1.6, 0x7a5232, 6); tr.position.set(p.x, 0.8, p.z); worldGroup.add(tr);
      const lf = mesh(new THREE.ConeGeometry(1.3, 2.8, 7), 0x2f7a45); lf.position.set(p.x, 2.9, p.z); worldGroup.add(lf);
      colliders.push({x: p.x, z: p.z, r: 0.7});
    }
  };
  HOOK.world.push(id => {
    if (id !== WID) { J.on = false; hudSet(null); return; }
    const y = hAt(J.tx, J.tz) + 0.03;
    [[10, 0xffffff], [6.5, 0xd9475b], [3.5, 0xffffff], [1.5, 0xffc933]].forEach(([r, c], i) => { const m = CYL(r, r, 0.06, c, 32); m.position.set(J.tx, y + i * 0.02, J.tz); m.castShadow = false; worldGroup.add(m); });
    const beam = glowSprite(0xffc933, 6); beam.position.set(J.tx, y + 3, J.tz); worldGroup.add(beam);
    addLabel(beam, 2, '🎯 Cible', 'portal');
    /* panneau de retour, à côté de la cible */
    const bx = J.tx + 12 * Math.sign(J.tx || 1) * -1, bz = J.tz;
    const post = B(0.2, 2, 0.2, 0x6b4a2e); post.position.set(bx, hAt(bx, bz) + 1, bz); worldGroup.add(post);
    const board = B(2.2, 0.9, 0.12, 0xd8b98a); board.position.set(bx, hAt(bx, bz) + 2, bz); worldGroup.add(board);
    addLabel(board, 1, '🎈 Retour', 'portal');
    interactables.push({pos: new THREE.Vector3(bx, 0, bz), r: 2.8, label: 'Remonter dans la montgolfière (E)', action: () => back(true)});
    interactables.push({pos: new THREE.Vector3(bx, 0, bz + 3), r: 2.2, label: 'Rentrer à l’Île de départ (E)', action: () => back(false)});
    /* le parachute du joueur (une coupole au-dessus de lui) */
    const g = new THREE.Group(), cols = [0xd9475b, 0xffffff, 0x3f8fd9, 0xffc933];
    for (let k = 0; k < 4; k++) g.add(mesh(new THREE.SphereGeometry(2.2, 10, 6, k * Math.PI / 2, Math.PI / 2, 0, Math.PI / 2.4), cols[k], {side: THREE.DoubleSide}));
    g.visible = false; worldGroup.add(g); J.chute = g;
    J.on = true; J.open = false; J.landed = false; J.t = 0; J.openAlt = 0;
    const wa = Math.random() * Math.PI * 2, ws = 0.6 + Math.random() * 1.6; J.wx = Math.cos(wa) * ws; J.wz = Math.sin(wa) * ws;
  });
  function jump() {
    if (worldId !== BALLOON && !(IS_ADMIN && S.cheats)) { toast('🪂 Il faut d’abord monter dans la montgolfière (/montgolfiere) !', '#ff9a8b'); return; }
    if (worldId === BALLOON && (player.jy || 0) < MIN_ALT) { toast(`🪂 Monte plus haut pour sauter : au moins ${MIN_ALT} m !`, '#ff9a8b'); return; }
    closePanel(); SD().plays++; persist();
    travel(WID, 'center', '🪂 Tu sautes de la montgolfière !', () => {
      const a = Math.random() * Math.PI * 2; player.pos.set(J.tx + Math.cos(a) * 26, 0, J.tz + Math.sin(a) * 26); player.jy = START_Y; player.vy = 0;
      toast(IS_TOUCH ? '🪂 Chute libre ! Touche Saut pour ouvrir ton parachute, puis dirige-toi vers la cible.' : '🪂 Chute libre ! Appuie sur Espace pour ouvrir ton parachute, puis dirige-toi vers la cible.', '#9fdcff');
    }, 'air');
  }
  function openChute() {
    if (!J.on || J.open || J.landed || J.t < 0.6) return false;
    J.open = true; J.openAlt = Math.max(0, (player.jy || 0) - groundAt(player.pos.x, player.pos.z));
    sfx('swish'); toast('🪂 Parachute ouvert !', '#9fdcff'); return true;
  }
  function land(water) {
    J.landed = true; if (J.chute) J.chute.visible = false;
    const d = Math.hypot(player.pos.x - J.tx, player.pos.z - J.tz);
    let pts = 0, what;
    if (water) what = 'Plouf ! Tu es tombé dans l’eau.';
    else if (!J.open) what = 'Aïe ! Tu as oublié d’ouvrir ton parachute…';
    else { pts = d < 1.5 ? 100 : d < 3.5 ? 70 : d < 6.5 ? 40 : d < 10 ? 15 : 0; what = pts >= 100 ? 'En plein dans le mille !' : pts ? `Atterrissage à ${d.toFixed(1)} m du centre.` : 'Raté, tu es loin de la cible.'; }
    const late = J.open && pts > 0 && J.openAlt < 20 ? 10 : 0; pts += late;
    const rec = setBest(pts), pay = payDay(pts / 100).replace(/<[^>]*>/g, '');
    if (pts >= 100) SD().wins++;
    const msg = `🪂 ${what} ${pts} points${late ? ' (+10 : ouverture tardive, quel courage !)' : ''}.${rec ? ' 🏆 Nouveau record !' : ''}`;
    toast(msg, pts ? '#7ee0a1' : '#ffc933'); log(msg + ' ' + pay, '#c9bfff'); sfx(pts >= 70 ? 'level' : pts ? 'chest' : 'error');
    if (pts) sparks(new THREE.Vector3(player.pos.x, 1, player.pos.z), 0xffd84a, 16, 0.3);
    persist(); hud();
  }
  function back(balloon) {
    J.on = false; hudSet(null);
    if (balloon) travel(BALLOON, 'center', 'Tu remontes dans la montgolfière…', () => { player.pos.set(0, 0, 0); player.jy = 4; }, 'air');
    else travel('ile_depart', 'dock', 'Retour à l’Île de départ');
  }
  HOOK.key.push(k => (k === ' ' && worldId === WID ? openChute() : false));
  HOOK.speed.push(() => (worldId === WID && J.on && !J.landed ? (J.open ? 0.8 : 1.3) : 1));
  HOOK.hurt.push(() => (worldId === WID ? 0 : 1));
  HOOK.tick.push(dt => {
    /* rappel dans la montgolfière */
    if (worldId === BALLOON) { if (!J.hint && (player.jy || 0) > MIN_ALT + 5) { J.hint = true; toast('🪂 Envie de sauter ? Tape /parachute !', '#9fdcff'); } return; }
    J.hint = false;
    if (worldId !== WID || !J.on) return;
    J.t += dt;
    if (J.landed) { hudSet('🪂 Bien joué ! Va au panneau 🎈 Retour pour ressauter.'); return; }
    if (!J.open && typeof jumpHeld !== 'undefined' && jumpHeld) openChute();
    const g = groundAt(player.pos.x, player.pos.z), alt = Math.max(0, (player.jy || 0) - g);
    if (J.open) {
      player.glide = true; player.vy = -3.2 + GRAVITY * dt; /* descente douce (la gravité du jeu est retirée juste après) */
      player.pos.x += J.wx * dt; player.pos.z += J.wz * dt;
      if (J.chute) { J.chute.visible = true; J.chute.position.set(player.pos.x, (player.jy || 0) + 3.6, player.pos.z); J.chute.rotation.y += dt * 0.3; }
    } else {
      player.vy = Math.max(player.vy || 0, -18);
      player.glide = alt < 1.5; /* pas de dégâts de chute : on garde le jeu gentil */
    }
    const water = inSea(player.pos.x, player.pos.z);
    if (J.t > 0.8 && (alt < 0.08 || (water && (player.jy || 0) < 0.5))) { land(water); return; }
    const d = Math.hypot(player.pos.x - J.tx, player.pos.z - J.tz);
    hudSet(`🪂 ${Math.round(alt)} m · 🎯 ${Math.round(d)} m de la cible · ${J.open ? '💨 vent ' + Math.hypot(J.wx, J.wz).toFixed(1) : (IS_TOUCH ? 'Saut' : 'Espace') + ' : ouvrir le parachute'}`);
  });

  PANELS[P] = {title: () => '🪂 Parachute', html: () => {
    const d = SD();
    let h = `<div class="item"><b>🪂 Saut en parachute</b><small>Dans la montgolfière, monte à au moins ${MIN_ALT} m puis saute (/parachute). En chute libre, ouvre ton parachute (${IS_TOUCH ? 'bouton Saut' : 'Espace'}), dirige-toi vers la cible et attention au vent ! Centre = 100 points, et +10 si tu ouvres ton parachute tard (sous 20 m).</small>`
      + `<small>🏆 Record : <b>${d.best ? d.best + ' points' : '—'}</b> · sauts : ${d.plays} · dans le mille : ${d.wins} · 💰 récompense du jour : ${d.paid ? 'déjà prise' : 'disponible'}</small>`;
    if (worldId === BALLOON) h += '<div class="row" style="gap:6px"><button class="btn green" data-act="b052_go">Sauter !</button></div>';
    else h += '<div class="row" style="gap:6px"><button class="btn" data-act="b052_bal">🎈 Aller à la montgolfière</button></div>';
    return h + '</div>';
  }};
  ACTS.b052_go = () => jump();
  ACTS.b052_bal = () => { closePanel(); if (CMDS['/montgolfiere']) CMDS['/montgolfiere']('', []); };
  CMDS['/parachute'] = () => { if (worldId === BALLOON) jump(); else openPanel(P); };
  CMDS['/parachuteok'] = () => { if (!isAdm()) return; SD().paid = 0; persist(); jump(); };

  HELP_EXTRA.push('<div class="item"><b>🪂 Parachute</b><small>Dans la montgolfière, monte haut puis tape /parachute : tu sautes ! Ouvre ton parachute avec Espace (ou Saut), vise la cible au sol et attention au vent. Record et petite récompense une fois par jour.</small></div>');
  AIDE_EXTRA.push('🪂 Parachute (/parachute) : saute de la montgolfière et atterris au centre de la cible');
  ACTIVITIES.push(['🪂 Parachute', '/parachute']);
  if (typeof ACT_INFO !== 'undefined') ACT_INFO['/parachute'] = ['jeux', '🪂 Parachute', 'Saute de la montgolfière, ouvre ton parachute et atterris au centre de la cible. Plus tu ouvres tard, plus tu gagnes de points !'];
  CMD_EXTRA.push(['Parachute', '/parachute', false], ['Parachute : sauter tout de suite, d’où tu veux (test)', '/parachuteok', true]);
})();
