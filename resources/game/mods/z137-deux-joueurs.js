/* 2.243 : jouer à deux sur un seul écran (/deuxjoueurs)
   Le joueur 2 a son propre personnage, sa vie et son arme. Il joue avec une manette, ou au clavier (flèches).
   Le joueur 1 garde sa manière de jouer (clavier ZQSD ou WASD, souris, manette, écran tactile).
   La caméra garde les deux joueurs à l'écran (elle recule quand ils s'éloignent). Ce que gagne le joueur 2 va dans la partie du joueur 1. */
(() => {
  'use strict';
  SAVE_MAPS.push('coop137');
  const C = () => {
    if (!S.coop137 || typeof S.coop137 !== 'object' || Array.isArray(S.coop137)) S.coop137 = {};
    const c = S.coop137; if (!c.ctl) c.ctl = 'pad'; if (c.col == null) c.col = 0; if (!c.name) c.name = 'Joueur 2'; if (typeof c.slot !== 'number') c.slot = 0;
    return c;
  };
  const COLS = [['Bleu', 0x3f7fe0, 0x2a3a5c], ['Rouge', 0xe0493f, 0x4a2a2a], ['Vert', 0x3fbf6a, 0x2a4a33], ['Violet', 0x9a5ae0, 0x3a2a5c], ['Orange', 0xf08a2a, 0x5a3a1a]];
  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const T = {on: false, root: null, h: null, wm: null, wid: null, pos: new THREE.Vector3(), rot: 0, vy: 0, jy: 0, hp: 100, max: 100, atkT: 1, st: 'slashR', cd: 0, ko: 0, hurtT: 0, pend: null, prevB: [], lab: null, hud: null, padP2: null, keys: {}, flash: 0};
  window.coop137 = T;

  /* ---------- manettes : le joueur 1 garde la première, le joueur 2 prend la deuxième (ou la seule si le joueur 1 joue au clavier) ---------- */
  const padsOn = () => { try { return Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter(p => p && p.connected); } catch (e) { return []; } };
  function pickPad() {
    if (!T.on || C().ctl !== 'pad') { T.padP2 = null; return; }
    const L = padsOn(); T.padP2 = L.length >= 2 ? L[1].index : L.length === 1 ? L[0].index : null;
  }

  /* ---------- le personnage ---------- */
  function build() {
    destroy(true);
    const c = C(), col = COLS[c.col % COLS.length];
    T.h = makeHumanoid({skin: 0xf0c8a0, shirt: col[1], pants: col[2], hair: 0x3a2a1a});
    T.root = new THREE.Group(); T.root.add(T.h.g); scene.add(T.root);
    T.lab = document.createElement('div'); T.lab.className = 'coop137lab'; document.body.appendChild(T.lab);
    T.lab.textContent = '🎮 ' + c.name;
    setWeapon();
    T.max = Math.max(50, Math.round(maxHp() * 0.9)); T.hp = T.max; T.ko = 0; T.atkT = 1; T.cd = 0; T.pend = null;
    place();
  }
  function destroy(keep) {
    if (T.root && T.root.parent) T.root.parent.remove(T.root);
    if (T.lab) T.lab.remove();
    T.root = T.h = T.wm = T.lab = null; T.wid = null;
    if (!keep && T.hud) { T.hud.remove(); T.hud = null; }
  }
  const myWeapons = () => (S.weapons || []).filter(id => WEAPONS[id]);
  function setWeapon() {
    const L = myWeapons(); if (!L.length || !T.h) return;
    const c = C(); c.slot = ((c.slot % L.length) + L.length) % L.length;
    const id = L[c.slot]; if (id === T.wid && T.wm) return;
    if (T.wm && T.wm.parent) T.wm.parent.remove(T.wm);
    T.wm = holdForward(makeWeaponMesh(id)); (T.wm.userData.left ? T.h.handL : T.h.hand).add(T.wm); T.wm.rotation.x = T.wm.userData.rest; T.wid = id; T.wk = 0;
  }
  function place() {
    for (let n = 0; n < 12; n++) {
      const a = player.rot + Math.PI / 2 + n * 0.6, x = player.pos.x + Math.sin(a) * 2, z = player.pos.z + Math.cos(a) * 2;
      if (!colliders.some(k => Math.hypot(k.x - x, k.z - z) < (k.r || 0.6) + 0.5)) { T.pos.set(x, 0, z); break; }
      T.pos.set(player.pos.x + 1.5, 0, player.pos.z);
    }
    T.jy = groundY(T.pos.x, T.pos.z); T.vy = 0; T.rot = player.rot;
  }
  const groundY = (x, z) => { try { return typeof groundAt === 'function' ? Math.max(groundAt(x, z), -0.6) : hAt(x, z); } catch (e) { return 0; } };

  /* ---------- clavier du joueur 2 : flèches, Entrée (attaque), Maj droite (saut), Page↓ (arme), Page↑ (potion) ---------- */
  const P2KEYS = {ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'atk', NumpadEnter: 'atk', Numpad0: 'atk', ShiftRight: 'jump', ControlRight: 'jump', Numpad1: 'jump', PageDown: 'next', Numpad2: 'next', PageUp: 'pot', Numpad3: 'pot'};
  const kbOn = () => T.on && C().ctl === 'clavier' && running && !panelOpen && !chatOpen && !(document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName));
  window.addEventListener('keydown', e => {
    if (!kbOn()) return; const a = P2KEYS[e.code]; if (!a) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!T.keys[a]) { T.keys[a] = true; press(a); }
  }, true);
  window.addEventListener('keyup', e => { const a = P2KEYS[e.code]; if (!a || !T.on) return; if (C().ctl === 'clavier') { e.stopImmediatePropagation(); } T.keys[a] = false; }, true);

  /* ---------- actions ---------- */
  function press(a) {
    if (!T.on || !T.h || T.ko > 0) return;
    if (a === 'atk') attack();
    else if (a === 'jump') { if (T.jy <= groundY(T.pos.x, T.pos.z) + 0.05) { T.vy = 9; sfx('jump', 0.1); } }
    else if (a === 'next' || a === 'prev') { C().slot += a === 'next' ? 1 : -1; setWeapon(); hud(true); }
    else if (a === 'pot') { if ((S.inv.potion || 0) > 0 && T.hp < T.max) { S.inv.potion--; T.hp = Math.min(T.max, T.hp + T.max * 0.5); sfx('drink', 0.3); hud(true); try { renderHotbar(); } catch (e) { void e; } } }
  }
  function attack() {
    if (T.cd > 0 || !T.wid) return; const w = WEAPONS[T.wid]; if (!w) return;
    const style = atkStyle(w); T.st = style; T.atkT = 0; T.cd = Math.max(w.cd || 0.4, ATK_DUR[style] * 0.75);
    T.pend = {t: ATK_DUR[style] * ATK_HIT[style], id: T.wid, w, style};
  }
  /* le coup part de la place du joueur 2 : on prête sa position au jeu le temps du coup (comme un coup du joueur 1) */
  function release(p) {
    const sv = [player.pos, player.rot];
    player.pos = T.pos.clone(); player.rot = T.rot;
    try { releaseAttack(p.id, p.w, p.style); } catch (e) { void e; } finally { player.pos = sv[0]; player.rot = sv[1]; }
  }

  /* ---------- chaque image ---------- */
  const tmpV = new THREE.Vector3();
  function tick(dt) {
    if (!T.on) return;
    if (!S || !running || SPEC_ON || GEDIT) { if (T.root) T.root.visible = false; if (T.lab) T.lab.style.display = 'none'; return; }
    if (!T.root) build();
    if (fpv) fpv = false; /* à deux : pas de vue à la 1re personne */
    if (T.ko > 0) { T.ko -= dt; T.root.visible = false; T.lab.style.display = 'none'; if (T.ko <= 0) { T.hp = T.max; place(); toast(`🎮 ${C().name} revient dans la partie !`, '#7ee0a1'); } hud(); return; }
    T.root.visible = true;
    /* entrées */
    let mx = 0, mz = 0; const busy = panelOpen || chatOpen || mapOpen || mgOpen;
    if (C().ctl === 'pad') {
      const gp = T.padP2 != null ? (navigator.getGamepads ? navigator.getGamepads()[T.padP2] : null) : null;
      if (gp && gp.connected) {
        const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, m = Math.hypot(ax, ay);
        if (m > 0.2 && !busy) { const k = Math.min(1, (m - 0.2) / 0.8) / m; mx = ax * k; mz = ay * k; }
        const map = {0: 'jump', 2: 'atk', 7: 'atk', 4: 'pot', 15: 'next', 14: 'prev', 5: 'next'};
        gp.buttons.forEach((b, i) => { const p = !!(b && (b.pressed || b.value > 0.5)); if (p && !T.prevB[i] && map[i] && !busy) press(map[i]); T.prevB[i] = p; });
        if (gp.buttons[2] && gp.buttons[2].pressed && !busy) press('atk'); /* garder X appuyé : coups en continu */
      }
    } else if (!busy) {
      mx = (T.keys.right ? 1 : 0) - (T.keys.left ? 1 : 0); mz = (T.keys.down ? 1 : 0) - (T.keys.up ? 1 : 0);
      if (T.keys.atk) press('atk');
    }
    if (tpv && (mx || mz)) { const c = Math.cos(tpYaw), s2 = Math.sin(tpYaw), rx = mx * c + mz * s2, rz = -mx * s2 + mz * c; mx = rx; mz = rz; }
    const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    const moving = ml > 0.1;
    if (moving) {
      const spd = 7 * (T.atkT < 1 ? 0.6 : 1);
      let nx = T.pos.x + mx * spd * dt, nz = T.pos.z + mz * spd * dt;
      for (const k of colliders) { const dx = nx - k.x, dz = nz - k.z, d = Math.hypot(dx, dz), r = (k.r || 0.6) + 0.45; if (d < r && d > 0.001) { nx = k.x + dx / d * r; nz = k.z + dz / d * r; } }
      const out = W && !W.interior && typeof edgeAt === 'function' && Math.hypot(nx, nz) > edgeAt(nx, nz) - 1;
      if (!out) { T.pos.x = nx; T.pos.z = nz; }
      T.rot = Math.atan2(mx, mz);
    }
    /* on reste près du joueur 1 (la caméra doit voir les deux) */
    const dx = T.pos.x - player.pos.x, dz = T.pos.z - player.pos.z, d = Math.hypot(dx, dz), LIM = W && W.interior ? 9 : 20;
    if (d > 45) place(); else if (d > LIM) { T.pos.x = player.pos.x + dx / d * LIM; T.pos.z = player.pos.z + dz / d * LIM; }
    /* saut et sol */
    const gy = groundY(T.pos.x, T.pos.z);
    T.vy -= 25 * dt; T.jy += T.vy * dt; if (T.jy <= gy) { T.jy = gy; T.vy = 0; }
    T.root.position.set(T.pos.x, T.jy, T.pos.z); T.root.rotation.y = T.rot;
    /* animations : marche, coups */
    const h = T.h; walkAnim(h, time, moving ? 1 : 0); h.g.position.set(0, walkBob(h, time), 0); h.armL.rotation.z = h.armR.rotation.z = 0; h.legL.rotation.z = h.legR.rotation.z = 0;
    T.cd -= dt;
    if (T.pend) { T.pend.t -= dt; if (T.pend.t <= 0) { const p = T.pend; T.pend = null; release(p); } }
    const attacking = T.atkT < 1;
    if (attacking) { T.atkT = Math.min(1, T.atkT + dt / (ATK_DUR[T.st] || 0.3)); poseAttack(T.st, T.atkT, h, false); }
    else { h.armR.rotation.x = -0.3 + (moving ? Math.sin(time * 10) * 0.5 : 0); h.torso.rotation.y = 0; h.torso.rotation.x = 0; h.head.rotation.x = 0; }
    if (T.wm) { const ud = T.wm.userData; T.wk = (T.wk || 0) + (wristTarget(attacking, T.atkT, T.st) - (T.wk || 0)) * (attacking ? 0.6 : 0.25); T.wm.rotation.x = ud.rest + (ud.strike - ud.rest) * T.wk; }
    if (!T.wm || !myWeapons().includes(T.wid)) setWeapon();
    /* les monstres le blessent aussi (pas sur l'Île de départ) */
    T.hurtT -= dt;
    if (T.hurtT <= 0) {
      T.hurtT = 0.8; let dmg = 0;
      if (!(W && W.depart)) for (const e of enemies) { if (e.dead || e.tame || !e.tgt) continue; if (Math.hypot(e.pos.x - T.pos.x, e.pos.z - T.pos.z) < 1.3 + 0.6 * ((e.def && e.def.size) || 1)) dmg += (e.dmg || 5) * 0.6; }
      if (dmg > 0) { T.hp -= dmg; T.flash = 0.25; T.lastHurt = performance.now(); sfx('hurt', 0.15); if (T.hp <= 0) { T.hp = 0; T.ko = 5; toast(`💫 ${C().name} est K.O. : retour dans 5 secondes`, '#ff9a8b'); } }
      else if (performance.now() - (T.lastHurt || 0) > 4000 && T.hp < T.max) T.hp = Math.min(T.max, T.hp + T.max * 0.03);
    }
    if (T.flash > 0) { T.flash -= dt; h.g.visible = Math.floor(T.flash * 20) % 2 === 0; } else h.g.visible = true;
    /* nom au-dessus de sa tête */
    tmpV.set(T.pos.x, T.jy + 3.1, T.pos.z).project(camera);
    if (tmpV.z < 1) { T.lab.style.display = 'block'; T.lab.style.left = ((tmpV.x + 1) / 2 * innerWidth) + 'px'; T.lab.style.top = ((1 - tmpV.y) / 2 * innerHeight) + 'px'; } else T.lab.style.display = 'none';
    hud();
  }

  /* ---------- sa vie et son arme, en haut de l'écran ---------- */
  let hudSig = '';
  function hud(force) {
    if (!T.on) { if (T.hud) T.hud.style.display = 'none'; return; }
    if (!T.hud) { T.hud = document.createElement('div'); T.hud.id = 'coop137'; T.hud.className = 'pe'; document.body.appendChild(T.hud); T.hud.addEventListener('click', () => openPanel('coop137')); }
    T.hud.style.display = panelOpen ? 'none' : 'block';
    const w = T.wid && WEAPONS[T.wid], r = T.max ? T.hp / T.max : 0;
    const sig = [Math.round(T.hp), T.max, T.wid, T.ko > 0 ? Math.ceil(T.ko) : 0, C().name].join('|');
    if (sig === hudSig && !force) return; hudSig = sig;
    T.hud.innerHTML = `<b>🎮 ${esc(C().name)}</b> ${T.ko > 0 ? `<span>💫 K.O. (${Math.ceil(T.ko)} s)</span>` : `<span class="b"><i style="width:${Math.round(r * 100)}%"></i></span><small>❤️ ${fmt(Math.round(T.hp))}/${fmt(T.max)}</small>`}${w ? `<small> · ${esc(w.name)}</small>` : ''}`;
  }
  const css = document.createElement('style');
  css.textContent = '#coop137{position:fixed;left:12px;bottom:calc(118px + env(safe-area-inset-bottom));z-index:21;background:#fffdf5;border:3px solid #1d2340;border-radius:14px;padding:4px 10px;font-size:13px;display:none;cursor:pointer;white-space:nowrap;box-shadow:0 3px 0 #1d2340}'
    + '#coop137 .b{display:inline-block;width:90px;height:9px;border-radius:6px;background:#e8e3d4;overflow:hidden;vertical-align:middle;margin:0 6px}#coop137 .b i{display:block;height:100%;background:#e0493f}'
    + '.coop137lab{position:fixed;transform:translate(-50%,-100%);z-index:9;pointer-events:none;font-weight:800;font-size:13px;color:#fff;text-shadow:0 1px 2px #000,0 0 4px #000;white-space:nowrap}'
    + 'body.touch #coop137{left:50%;transform:translateX(-50%);bottom:calc(6px + env(safe-area-inset-bottom))}body.phone #coop137{font-size:11px;padding:3px 8px}body.phone #coop137 small{display:none}';
  document.head.appendChild(css);

  /* ---------- la caméra garde les deux joueurs à l'écran ---------- */
  { const r0 = renderer.render.bind(renderer), sp = new THREE.Vector3(), sq = new THREE.Quaternion(), mid = new THREE.Vector3(), off = new THREE.Vector3();
    renderer.render = function (sc, cam) {
      if (!(T.on && T.root && T.root.visible && cam === camera && running && !fpv)) return r0(sc, cam);
      sp.copy(camera.position); sq.copy(camera.quaternion);
      const look = P.g.getWorldPosition(mid).clone(); look.y += 1.2;
      off.copy(camera.position).sub(look);
      const d = Math.hypot(T.pos.x - player.pos.x, T.pos.z - player.pos.z), z = 1 + Math.min(0.9, Math.max(0, d - 7) / 16);
      mid.set((player.pos.x + T.pos.x) / 2, look.y, (player.pos.z + T.pos.z) / 2);
      camera.position.copy(mid).addScaledVector(off, z); camera.lookAt(mid);
      try { return r0(sc, cam); } finally { camera.position.copy(sp); camera.quaternion.copy(sq); }
    };
  }

  /* ---------- allumer, éteindre ---------- */
  function setOn(on) {
    T.on = !!on; C().on = T.on ? 1 : 0; pickPad();
    if (T.on) { build(); const c = C(); toast(c.ctl === 'pad' ? (T.padP2 == null ? '🎮 Branche une manette pour le joueur 2 (ou choisis « Clavier »)' : `🎮 ${c.name} joue avec la manette ${T.padP2 + 1} : stick gauche, A saut, X attaque, LB potion, croix ←/→ arme`) : `🎮 ${c.name} joue au clavier : flèches, Entrée attaque, Maj droite saut, Page↓ arme, Page↑ potion`, '#7ee0a1'); }
    else { destroy(); toast('🎮 Mode à deux arrêté', '#c9bfff'); }
    persist(); if (panelOpen === 'coop137') renderPanel();
  }
  window.addEventListener('gamepadconnected', () => { pickPad(); if (panelOpen === 'coop137') renderPanel(); });
  window.addEventListener('gamepaddisconnected', () => { pickPad(); if (panelOpen === 'coop137') renderPanel(); });
  HOOK.world.push(() => { if (T.on && T.root) setTimeout(() => { if (T.on) place(); }, 50); });
  HOOK.tick.push(dt => { try { tick(Math.min(0.1, dt || 0.016)); } catch (e) { void e; } });
  HOOK.start.push(() => { setTimeout(() => { if (S && S.coop137 && S.coop137.on) { T.on = true; pickPad(); } }, 1500); });

  PANELS.coop137 = {
    title: () => '🎮 Jouer à deux sur cet écran',
    html: () => {
      const c = C(), pads = padsOn();
      let h = `<div class="item"><b>${T.on ? '✅ Le mode à deux est allumé' : 'Jouer à deux sur le même écran'}</b><small>Le joueur 2 a son personnage, sa vie et son arme. La caméra garde les deux joueurs à l’écran. Ce qu’il gagne va dans ta partie. Le joueur 1 joue comme d’habitude (clavier ZQSD ou WASD, souris, manette ou écran tactile).</small><div class="row" style="gap:6px;margin-top:6px">${btn('coop137on', T.on ? '⏹️ Arrêter le mode à deux' : '▶️ Jouer à deux', '', T.on ? 'red' : 'green')}</div></div>`;
      h += `<div class="item"><b>Le joueur 2 joue avec…</b><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px">${btn('coop137ctl', '🎮 Une manette', ' data-k="pad"', c.ctl === 'pad' ? 'green' : 'alt')}${btn('coop137ctl', '⌨️ Le clavier (flèches)', ' data-k="clavier"', c.ctl === 'clavier' ? 'green' : 'alt')}</div>`
        + (c.ctl === 'pad' ? `<small>Manettes branchées : ${pads.length}. ${pads.length >= 2 ? 'Le joueur 1 prend la manette 1, le joueur 2 la manette 2.' : pads.length === 1 ? 'Une seule manette : elle va au joueur 2, le joueur 1 joue au clavier ou au tactile.' : 'Branche une manette (et appuie sur un bouton pour qu’elle soit vue).'}</small><small>Manette du joueur 2 : stick gauche pour bouger, A sauter, X ou RT attaquer, LB potion, croix ←/→ ou RB changer d’arme.</small>`
          : '<small>Clavier du joueur 2 : flèches pour bouger, Entrée attaquer, Maj droite sauter, Page↓ changer d’arme, Page↑ potion (ou le pavé numérique : 0 attaque, 1 saut, 2 arme, 3 potion). Le joueur 1 utilise ZQSD (ou WASD), la souris ou une manette.</small>') + '</div>';
      h += `<div class="item"><b>Sa couleur</b><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px">${COLS.map((k, i) => btn('coop137col', k[0], ` data-k="${i}" style="border-color:#${k[1].toString(16).padStart(6, '0')}"`, c.col === i ? 'green' : 'alt')).join('')}</div><div class="row" style="gap:6px;margin-top:6px">${btn('coop137name', '✏️ Changer son nom', '', 'alt')}<small style="align-self:center">${esc(c.name)}</small></div></div>`;
      h += '<div class="item"><small>Le joueur 2 suit le joueur 1 d’un monde à l’autre (il le rejoint quand vous voyagez). S’il est K.O., il revient au bout de 5 secondes. Les potions du joueur 2 sont prises dans ton sac. En multijoueur en ligne, les autres joueurs ne voient que le joueur 1.</small></div>';
      return h;
    }
  };
  ACTS.coop137on = () => setOn(!T.on);
  ACTS.coop137ctl = b => { C().ctl = b.dataset.k === 'clavier' ? 'clavier' : 'pad'; pickPad(); persist(); renderPanel(); };
  ACTS.coop137col = b => { C().col = +b.dataset.k || 0; persist(); if (T.on) build(); renderPanel(); };
  ACTS.coop137name = () => { const n = prompt('Nom du joueur 2 :', C().name); if (n == null) return; const v = n.replace(/[<>]/g, '').trim().slice(0, 16); if (v) { C().name = v; persist(); if (T.lab) T.lab.textContent = '🎮 ' + v; hud(true); } renderPanel(); };
  CMDS['/deuxjoueurs'] = CMDS['/2joueurs'] = CMDS['/duo'] = CMDS['/coop'] = () => openPanel('coop137');
  window.coop137t = {setOn, press, tick, T, C};

  HELP_EXTRA.push('<div class="item"><b>🎮 Jouer à deux sur un seul écran (/deuxjoueurs)</b><small>Un 2e joueur rejoint la partie sur le même écran, avec une manette ou au clavier (flèches, Entrée, Maj droite). Il a sa vie et son arme, et la caméra garde les deux joueurs à l’écran.</small></div>');
  AIDE_EXTRA.push('🎮 /deuxjoueurs : jouer à deux sur le même écran (manette ou clavier)');
  ACT_INFO['/deuxjoueurs'] = ['joueurs', '🎮 Jouer à deux sur cet écran', 'Un 2e joueur sur le même écran, avec une manette ou au clavier.'];
  CMD_EXTRA.push(['Jouer à deux sur le même écran', '/deuxjoueurs', false]);
  ACTIVITIES.push(['🎮 Jouer à deux sur cet écran', '/deuxjoueurs']);
})();
