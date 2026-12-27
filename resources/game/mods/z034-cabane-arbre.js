/* ===== Brouillon 034 : Cabane dans l’arbre — sur la Base, une cabane perchée avec une échelle et une longue-vue (/cabane) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b034');
  const PRICE = 15000, TOP = 4.2, PR = 2.3;
  function D() { if (!S.b034 || typeof S.b034 !== 'object' || Array.isArray(S.b034)) S.b034 = {}; const d = S.b034; d.looks = +d.looks || 0; return d; }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const visiting = () => typeof MP !== 'undefined' && !!MP.visit;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const rebuild = () => { if (!W || !W.baseIsle) return; const pos = player.pos.clone(), rot = player.rot; buildWorld(worldId); player.pos.copy(pos); player.rot = rot; };
  const clearAt = (x, z, rad) => Math.hypot(x, z) < edgeAt(x, z) - rad - 3 && !(Math.abs(x) < 7 && z > R - 16)
    && !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + rad)
    && !interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < rad + 1.2)
    && !portals.some(p => p.pos && Math.hypot(p.pos.x - x, p.pos.z - z) < rad + 2.5);
  function spotNear(seed, cands, rad) {
    for (const [x, z] of cands) if (clearAt(x, z, rad)) return {x, z};
    const h = strHash(seed);
    for (let k = 0; k < 200; k++) { const a = (h % 628) / 100 + k * 0.77, d = 9 + (k * 1.7) % 26, x = Math.cos(a) * d, z = -11 + Math.sin(a) * d; if (clearAt(x, z, rad)) return {x, z}; }
    return null;
  }

  /* ---------- la cabane ---------- */
  let HUT = null;
  const onTop = () => HUT && Math.hypot(player.pos.x - HUT.x, player.pos.z - HUT.z) < PR + 0.3 && (player.jy || 0) > HUT.top - 0.5;
  function buildHut() {
    HUT = null;
    if (!D().bought || visiting()) return;
    const p = spotNear('b034', [[-8, -19.5], [8, -20], [0, -20.5], [-11, -15.5], [12, -13]], 3.4); if (!p) return;
    const y0 = hAt(p.x, p.z), top = y0 + TOP, g = new THREE.Group(); g.position.set(p.x, y0, p.z); worldGroup.add(g);
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    /* l'arbre : un gros tronc et un feuillage au-dessus de la cabane */
    add(CYL(0.55, 0.75, TOP + 3.5, 0x6b4a2e, 9), 0, (TOP + 3.5) / 2, 0);
    [[0, TOP + 4.6, 0, 2.6], [1.6, TOP + 3.8, 0.8, 1.7], [-1.5, TOP + 3.9, -0.6, 1.8], [0.4, TOP + 4.2, -1.6, 1.6]].forEach(([x, y, z, r], i) => add(mesh(new THREE.IcosahedronGeometry(r, 0), [0x3f9a45, 0x4faa4f, 0x2f7a3f][i % 3]), x, y, z));
    /* le plancher, la rambarde et la petite maison */
    add(CYL(PR, PR, 0.25, 0x8b5a2b, 12), 0, TOP - 0.12, 0);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; if (Math.abs(a - Math.PI / 2) < 0.3) continue; add(B(0.08, 0.8, 0.08, 0x6b4a2e), Math.cos(a) * (PR - 0.1), TOP + 0.4, Math.sin(a) * (PR - 0.1)); }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(PR - 0.1, 0.05, 5, 24), M(0x6b4a2e)); rail.rotation.x = Math.PI / 2; add(rail, 0, TOP + 0.8, 0);
    add(B(1.8, 1.5, 1.4, 0xc9a26a), -0.6, TOP + 0.75, -1.0); const rf = add(mesh(new THREE.ConeGeometry(1.45, 0.9, 4), 0xc0392b), -0.6, TOP + 1.95, -1.0); rf.rotation.y = Math.PI / 4;
    add(B(0.6, 0.5, 0.05, 0xffe9a8, {basic: true}), -0.6, TOP + 0.9, -0.28);
    /* la longue-vue en laiton sur son trépied */
    [-1, 0, 1].forEach(k => { const l = add(CYL(0.03, 0.03, 1.1, 0x3a3a42, 5), 1.0 + k * 0.18, TOP + 0.5, 0.4 + (k ? 0 : 0.18)); l.rotation.z = k * 0.25; });
    const tube = add(CYL(0.08, 0.13, 1.0, 0xd9a640, 10, {shininess: 120}), 1.0, TOP + 1.15, 0.4); tube.rotation.x = 1.2;
    /* l'échelle, côté sud (vers le centre de l'île) */
    const ladZ = PR + 0.15;
    [-0.35, 0.35].forEach(x => add(B(0.08, TOP + 0.4, 0.08, 0x8b5a2b), x, (TOP + 0.4) / 2, ladZ));
    for (let i = 0; i < 9; i++) add(B(0.7, 0.07, 0.07, 0x9b6a3b), 0, 0.35 + i * (TOP / 9), ladZ);
    /* collisions : le plancher sert de sol tout en haut */
    colliders.push({x: p.x, z: p.z, r: PR - 0.2, top});
    colliders.push({x: p.x, z: p.z, r: 0.8});
    addLabel(g, TOP + 2.8, 'Cabane dans l’arbre', 'portal');
    HUT = {x: p.x, z: p.z, top, ladZ: p.z + ladZ};
    interactables.push({pos: new THREE.Vector3(p.x, 0, p.z + ladZ + 0.6), r: 1.6,
      get label() { return onTop() ? 'Descendre l’échelle (E)' : 'Monter à l’échelle de la cabane (E)'; },
      action: () => climb(!onTop())});
    interactables.push({pos: new THREE.Vector3(p.x + 1.0, 0, p.z + 0.9), r: 1.0,
      get label() { return onTop() ? 'Regarder dans la longue-vue (E)' : 'La longue-vue est en haut de la cabane'; },
      action: () => { if (onTop()) scopeSet(true); else toast('Monte d’abord à l’échelle !', '#ffc933'); }});
  }
  function climb(up) {
    if (!HUT) return;
    if (player.riding) { try { setRiding(false); } catch (e) { void e; } }
    if (up) { player.pos.set(HUT.x, 0, HUT.z + 1.2); player.jy = HUT.top; player.vy = 0; player.rot = 0; sfx('step'); toast('🌳 Tu es dans la cabane ! Regarde au loin avec la longue-vue.', '#7ee0a1'); }
    else { player.pos.set(HUT.x, 0, HUT.ladZ + 1.2); player.jy = hAt(HUT.x, HUT.ladZ + 1.2); player.vy = 0; player.rot = 0; sfx('step'); }
  }

  /* ---------- la longue-vue : vue lointaine (flèches ou glisser pour tourner, +/− pour zoomer) ---------- */
  const SC = {on: false, yaw: 0, pitch: 0.05, fov: 20, keys: {}, drag: null, fov0: null, el: null};
  {
    const st = document.createElement('style');
    st.textContent = '#b034Scope{position:fixed;inset:0;z-index:9998;pointer-events:none;background:radial-gradient(circle at 50% 50%,transparent 0 36vmin,#000 37vmin)}'
      + '#b034Bar{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9999;display:flex;gap:6px;flex-wrap:wrap;justify-content:center}'
      + '#b034Bar button{font:700 14px system-ui,sans-serif;border-radius:10px;border:2px solid #ffc933;background:#2f3a6a;color:#fff;padding:6px 11px;cursor:pointer}';
    document.head.appendChild(st);
  }
  function scopeSet(on) {
    if (on === SC.on) return;
    if (on) {
      if (!HUT) return;
      closePanel(); SC.on = true; SC.yaw = player.rot; SC.pitch = 0.02; SC.fov = 20; SC.fov0 = camera.fov; D().looks++; save();
      const ov = document.createElement('div'); ov.id = 'b034Scope'; document.body.appendChild(ov);
      const bar = document.createElement('div'); bar.id = 'b034Bar';
      bar.innerHTML = '<button data-a="l">⟲</button><button data-a="r">⟳</button><button data-a="u">⤒</button><button data-a="d">⤓</button><button data-a="zi">➕</button><button data-a="zo">➖</button><button data-a="q">✖ Quitter</button>';
      bar.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.a;
        if (a === 'l') SC.yaw += 0.3; else if (a === 'r') SC.yaw -= 0.3; else if (a === 'u') SC.pitch = Math.min(0.6, SC.pitch + 0.08); else if (a === 'd') SC.pitch = Math.max(-0.5, SC.pitch - 0.08);
        else if (a === 'zi') SC.fov = Math.max(6, SC.fov * 0.8); else if (a === 'zo') SC.fov = Math.min(45, SC.fov / 0.8); else if (a === 'q') scopeSet(false); });
      document.body.appendChild(bar); SC.el = [ov, bar];
      sfx('open'); toast('🔭 Longue-vue : flèches ou glisser pour tourner, +/− pour zoomer, Échap pour sortir', '#c9bfff');
    } else {
      SC.on = false; SC.keys = {}; SC.drag = null; (SC.el || []).forEach(e => e.remove()); SC.el = null;
      if (SC.fov0 != null) { camera.fov = SC.fov0; camera.updateProjectionMatrix(); }
      sfx('close');
    }
  }
  {
    const prev = renderer.render;
    renderer.render = function (sc, cam) {
      if (SC.on && cam === camera && HUT) {
        const k = SC.keys, dt = 1 / 60;
        SC.yaw += ((k.arrowleft || k.q || k.a ? 1 : 0) - (k.arrowright || k.d ? 1 : 0)) * 0.9 * dt * (SC.fov / 20);
        SC.pitch = Math.max(-0.5, Math.min(0.6, SC.pitch + ((k.arrowup || k.z || k.w ? 1 : 0) - (k.arrowdown || k.s ? 1 : 0)) * 0.5 * dt));
        if (k['+'] || k['=']) SC.fov = Math.max(6, SC.fov * (1 - dt)); if (k['-'] || k['_']) SC.fov = Math.min(45, SC.fov * (1 + dt));
        const ex = HUT.x + 1.0, ey = HUT.top + 1.6, ez = HUT.z + 0.4;
        camera.position.set(ex, ey, ez);
        camera.lookAt(ex + Math.sin(SC.yaw) * Math.cos(SC.pitch) * 50, ey + Math.sin(SC.pitch) * 50, ez + Math.cos(SC.yaw) * Math.cos(SC.pitch) * 50);
        if (camera.fov !== SC.fov) { camera.fov = SC.fov; camera.updateProjectionMatrix(); }
        if (typeof skyDome !== 'undefined' && skyDome) skyDome.position.copy(camera.position);
      }
      return prev.apply(this, arguments);
    };
  }
  window.addEventListener('keydown', ev => {
    if (!SC.on) return; if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
    const k = ev.key.toLowerCase(); ev.preventDefault(); ev.stopImmediatePropagation();
    if (k === 'escape' || k === 'e') { if (!ev.repeat) scopeSet(false); return; }
    SC.keys[k] = true;
  }, true);
  window.addEventListener('keyup', ev => { if (SC.on) { SC.keys[ev.key.toLowerCase()] = false; ev.stopImmediatePropagation(); } }, true);
  window.addEventListener('pointerdown', ev => { if (!SC.on || ev.target !== renderer.domElement) return; ev.stopImmediatePropagation(); SC.drag = {x: ev.clientX, y: ev.clientY, id: ev.pointerId}; }, true);
  window.addEventListener('pointermove', ev => { if (!SC.on || !SC.drag || SC.drag.id !== ev.pointerId) return; ev.stopImmediatePropagation(); SC.yaw += (ev.clientX - SC.drag.x) * 0.003 * (SC.fov / 20); SC.pitch = Math.max(-0.5, Math.min(0.6, SC.pitch + (ev.clientY - SC.drag.y) * 0.002)); SC.drag.x = ev.clientX; SC.drag.y = ev.clientY; }, true);
  window.addEventListener('pointerup', ev => { if (SC.drag && SC.drag.id === ev.pointerId) SC.drag = null; }, true);
  window.addEventListener('wheel', ev => { if (!SC.on || ev.target !== renderer.domElement) return; ev.stopImmediatePropagation(); SC.fov = Math.max(6, Math.min(45, SC.fov * (ev.deltaY > 0 ? 1.1 : 0.9))); }, {capture: true, passive: true});
  HOOK.speed.push(() => (SC.on ? 0 : 1));
  HOOK.hurt.push(() => { if (SC.on) scopeSet(false); return 1; });
  HOOK.travel.push(() => { if (SC.on) scopeSet(false); });
  HOOK.world.push(() => { try { if (SC.on) scopeSet(false); if (S && W && W.baseIsle) buildHut(); else HUT = null; } catch (e) { console.warn('b034', e); } });

  /* ---------- menu et commandes ---------- */
  (window.APERCU = window.APERCU || {}).b034 = {D, build: buildHut, prix: PRICE};
  PANELS.b034 = {
    title: () => '🌳 Cabane dans l’arbre',
    html: () => {
      const d = D();
      let h = item('Une cabane perchée', 'Sur la Base, une cabane tout en haut d’un grand arbre. Monte à l’échelle (E), puis regarde au loin avec la longue-vue : tu vois toute l’île, la mer et les bateaux !');
      if (!d.bought) return h + `<div class="item"><b>Construire la cabane</b><small>Elle apparaît sur la Base, près de ta maison.</small><button class="btn green" data-act="b034_buy">Construire (${fmt(PRICE)} $)</button></div>`;
      h += item('✓ Ta cabane est construite', `Coups d’œil dans la longue-vue : ${d.looks}`);
      if (W && W.baseIsle && HUT) h += '<button class="btn" data-act="b034_go">🪜 Aller à l’échelle</button>';
      return h;
    }
  };
  ACTS.b034_buy = () => {
    const d = D(); if (d.bought || visiting()) return;
    if (S.gold < PRICE) { toast(`Il te faut ${fmt(PRICE)} $ (tu as ${fmt(Math.floor(S.gold))} $)`, '#ff9a8b'); sfx('error'); return; }
    S.gold = Math.round((S.gold - PRICE) * 100) / 100; d.bought = 1; sfx('coin'); refreshHud(true); save();
    toast('🌳 Ta cabane dans l’arbre est construite sur la Base !', '#7ee0a1'); rebuild(); renderPanel();
  };
  ACTS.b034_go = () => { if (!HUT) return; closePanel(); player.pos.set(HUT.x, 0, HUT.ladZ + 1.2); player.jy = hAt(HUT.x, HUT.ladZ + 1.2); player.vy = 0; player.rot = 0; };
  CMDS['/cabane'] = () => openPanel('b034');
  CMDS['/longuevue'] = () => { if (onTop()) scopeSet(true); else toast('La longue-vue est en haut de ta cabane dans l’arbre (Base).', '#ffc933'); };
  CMDS['/cabaneok'] = () => { if (!adminOk()) return; D().bought = 1; save(); log('Cabane dans l’arbre construite (test).', '#7ee0a1'); rebuild(); if (W && W.baseIsle) setTimeout(() => { climb(true); scopeSet(true); }, 300); };
  ACT_INFO['/cabane'] = ['collection', '🌳 Cabane dans l’arbre', 'Construis une cabane perchée sur la Base : monte à l’échelle et regarde très loin avec la longue-vue.'];
  ACTIVITIES.push(['🌳 Cabane dans l’arbre', '/cabane']);
  HELP_EXTRA.push('<div class="item"><b>🌳 Cabane dans l’arbre (/cabane)</b><small>Achète une cabane perchée sur la Base. Appuie sur E au pied de l’échelle pour monter. En haut, la longue-vue (E ou /longuevue) te montre l’horizon : flèches ou glisser pour tourner, +/− pour zoomer, Échap pour sortir.</small></div>');
  AIDE_EXTRA.push('🌳 Cabane dans l’arbre (/cabane) : une cabane perchée avec une échelle et une longue-vue');
  CMD_EXTRA.push(['Cabane dans l’arbre', '/cabane', false], ['Longue-vue', '/longuevue', false], ['Cabane : construire et regarder', '/cabaneok', true]);
})();
