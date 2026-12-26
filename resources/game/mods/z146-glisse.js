/* ===== Se déplacer autrement : planeur (/planeur), skateboard et planche des neiges (/skate), traîneau (/traineau), louer une monture (/louermonture) ===== */
(() => {
  'use strict';
  const K = window.K2, {item, btn, row} = K;
  const add = (g, m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
  const outside = () => W && !W.interior && !voyage && !(UW && UW.on);
  const snow = () => { const t = W && THEMES[W.theme]; return !!t && (t.fam === 'glace' || seasonTarget() >= 3); };

  /* ---------- modèles, aussi montrés sur les autres joueurs ---------- */
  const MODELS = {
    planeur: () => {
      if (window.K3D && K3D.planeur) return K3D.planeur();
      const g = new THREE.Group(), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.5, 1.5, -3.2, 0, -1.2, 0, 0.35, -0.7, 0, 0.5, 1.5, 0, 0.35, -0.7, 3.2, 0, -1.2], 3)); geo.computeVertexNormals();
      const wing = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({color: 0xff8a3d, side: THREE.DoubleSide})); wing.position.y = 2.9; g.add(wing);
      const b = add(g, CYL(0.05, 0.05, 1.6, 0x3a3a42, 6), 0, 2.35, 0.5); b.rotation.z = Math.PI / 2; [-1, 1].forEach(s => { const r = add(g, CYL(0.03, 0.03, 0.9, 0x3a3a42, 5), s * 0.5, 2.8, 0.4); r.rotation.z = s * 0.7; }); return g;
    },
    skate: () => { const g = new THREE.Group(); add(g, B(0.62, 0.09, 1.7, 0x3a8dff), 0, 0.26, 0); add(g, B(0.56, 0.03, 1.5, 0x1d1d28), 0, 0.32, 0); [-1, 1].forEach(s => { const e = add(g, B(0.6, 0.08, 0.35, 0x3a8dff), 0, 0.33, s * 0.95); e.rotation.x = -s * 0.5; [-1, 1].forEach(q => { const w = add(g, CYL(0.11, 0.11, 0.12, 0xffe27a, 10), q * 0.24, 0.12, s * 0.55); w.rotation.z = Math.PI / 2; }); }); return g; },
    neige: () => { const g = new THREE.Group(); add(g, B(0.6, 0.08, 2.1, 0xe53935), 0, 0.14, 0); add(g, B(0.4, 0.03, 1.5, 0xffc933), 0, 0.19, 0); [-1, 1].forEach(s => { const e = add(g, B(0.58, 0.07, 0.4, 0xe53935), 0, 0.22, s * 1.18); e.rotation.x = -s * 0.5; }); return g; },
    traineau: () => { if (window.K3D && K3D.traineau) return K3D.traineau(); const g = new THREE.Group(); add(g, B(1.7, 0.18, 2.6, 0x8b5a2b), 0, 0.5, -0.2); add(g, B(1.7, 0.9, 0.16, 0xc0392b), 0, 0.95, -1.45); [-1, 1].forEach(s => { add(g, B(0.12, 0.5, 2.2, 0xc0392b), s * 0.84, 0.75, -0.3); add(g, B(0.1, 0.1, 3.4, 0xc9cfda), s * 0.7, 0.08, 0); add(g, B(0.08, 0.4, 0.08, 0xc9cfda), s * 0.7, 0.28, 0.7); add(g, B(0.08, 0.4, 0.08, 0xc9cfda), s * 0.7, 0.28, -0.9); }); return g; }
  };
  let mine = null, mineK = null; /* le modèle porté en ce moment */
  function wear(k) { if (k === mineK && (!mine || mine.parent)) return; if (mine && mine.parent) mine.parent.remove(mine); mine = k ? MODELS[k]() : null; mineK = k; if (mine) playerGroup.add(mine); }
  HOOK.state.push(st => { if (mineK) st.k2v = mineK; });
  HOOK.remote.push((Rm, p) => { if (!Rm || !Rm.root) return; const w = MODELS[p.k2v] ? p.k2v : null; if ((Rm.k2v || null) === w) return; if (Rm.k2m && Rm.k2m.parent) Rm.k2m.parent.remove(Rm.k2m); Rm.k2v = w; Rm.k2m = w ? MODELS[w]() : null; if (Rm.k2m) Rm.root.add(Rm.k2m); });

  /* ================= Planeur ================= */
  const PRICE = 2000, PL = () => K.data('planeur', {own: 0, best: 0}), F = {on: false, held: false, t: 0, top: 0, cols: []};
  PANELS.k2_planeur = {
    title: () => '🪂 Planeur',
    html: () => item('Vole comme un oiseau', 'Saute (d’une colline, c’est mieux), puis appuie encore sur Saut en l’air pour ouvrir le planeur. Passe dans les colonnes d’air chaud 🌀 pour remonter très haut ! Appuie encore sur Saut pour le refermer.')
      + (PL().own ? item('Ton planeur est prêt', `Ton plus long vol : ${PL().best} s`) : `<div class="item"><b>Acheter le planeur</b>${btn('k2_plbuy', `Acheter (${fmt(PRICE)} $)`, '', 'green')}</div>`)
  };
  ACTS.k2_plbuy = () => { if (PL().own) return; if (S.gold < PRICE) { K.bad(`Il te faut ${fmt(PRICE)} $`); return; } S.gold -= PRICE; PL().own = 1; sfx('coin'); K.ok('🪂 Planeur acheté ! Saute, puis appuie encore sur Saut.'); K.save(); renderPanel(); };
  const stopGlide = () => { if (!F.on) return; F.on = false; wear(null); if (F.t > PL().best) { PL().best = Math.round(F.t); if (F.t > 5) toast(`🪂 Record : ${Math.round(F.t)} s de vol !`, '#ffc933'); K.save(); } };
  HOOK.tick.push(dt => {
    const held = !!jumpHeld, press = held && !F.held; F.held = held; const jy = player.jy || 0, h = jy - groundAt(player.pos.x, player.pos.z);
    if (F.on && (h < 0.15 && player.vy <= 0 || player.swim || player.riding || player.soar || player.dying || !outside())) { stopGlide(); return; }
    if (press && F.on && F.t > 0.4) { stopGlide(); return; }
    if (press && !F.on && S.k2 && PL().own && h > 0.9 && !player.riding && !player.soar && !player.swim && outside() && !busy() && !SK.on && !TR.on && String(worldId) !== 'k2_parcours') { F.on = true; F.t = 0; wear('planeur'); sfx('swish', 0.2); }
    if (!F.on) return; F.t += dt;
    const up = F.cols.some(c => Math.hypot(c.x - player.pos.x, c.z - player.pos.z) < 3.4) && jy < 26; player.glide = true;
    const want = up ? 6.5 : -1.7; player.vy = (player.vy || 0) + (want - (player.vy || 0)) * Math.min(1, dt * (up ? 3 : 5)) + GRAVITY * dt;
    if (up && !F.up) { sfx('swish', 0.4); toast('🌀 Air chaud : tu montes !', '#ff9a6b'); } F.up = up;
    const sp = 5.5 * dt; player.pos.x += Math.sin(player.rot) * sp; player.pos.z += Math.cos(player.rot) * sp;
  });
  HOOK.speed.push(() => F.on ? 1.15 : 1);
  HOOK.world.push(id => {
    stopGlide(); F.cols = []; wear(null);
    if (outside() && !W.arena && R > 26 && !String(id).startsWith('k2')) { const r = rng(strHash('airchaud' + id) % 2147483000 + 5); for (let i = 0; i < 3; i++) { const a = i * 2.1 + r() * 1.4, d = R * (0.35 + r() * 0.35), x = Math.cos(a) * d, z = Math.sin(a) * d; F.cols.push({x, z}); if (!PL().own) continue; const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); worldGroup.add(g); const rings = [0, 1, 2, 3, 4].map(k => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.6 + k * 0.25, 0.06, 5, 26), new THREE.MeshBasicMaterial({color: 0xffb27a, transparent: true, opacity: 0.4, depthWrite: false})); m.rotation.x = Math.PI / 2; g.add(m); return m; }); animated.push(t => rings.forEach((m, k) => { const u = (t * 0.25 + k / 5) % 1; m.position.y = u * 18; m.material.opacity = 0.45 * (1 - u); })); } }
    /* les poses, après l'animation normale du personnage */
    animated.push(() => {
      if (F.on) { P.armL.rotation.x = P.armR.rotation.x = -2.9; P.armL.rotation.z = -0.25; P.armR.rotation.z = 0.25; P.legL.rotation.x = P.legR.rotation.x = 0.5 + Math.sin(time * 2) * 0.08; P.g.rotation.x = 0.35; F.tilt = true; } else if (F.tilt) { F.tilt = false; P.g.rotation.x = 0; }
      if (SK.on) boardPose(); if (TR.on) sledPose();
    });
  });
  K.add({cmd: '/planeur', panel: 'k2_planeur', cat: 'aventure', title: '🪂 Planeur', desc: 'Saute d’une colline et plane ! Les colonnes d’air chaud te font remonter.', test: ['/planeurok', 'J’ai le planeur', () => { PL().own = 1; K.save(); buildWorld(worldId); log('Planeur donné.', '#7ee0a1'); }]});

  /* ================= Skateboard et planche des neiges ================= */
  const TRICKS = [['Kickflip', 100, 'flip'], ['Tour complet', 150, 'spin'], ['Salto arrière', 250, 'back'], ['Attrapé de planche', 120, 'grab']], SK = {on: false, held: false, tr: null, sum: 0, n: 0, air: false}, SD = () => K.data('skate', {best: 0, n: 0});
  function skate(on) {
    if (on && (!outside() || player.swim || player.soar)) { K.bad('Pas ici : il faut être dehors, sur la terre'); return; }
    if (on && player.riding) setRiding(false); if (on && TR.on) sled(false); stopGlide(); SK.on = on; SK.tr = null; SK.sum = SK.n = 0; wear(on ? (snow() ? 'neige' : 'skate') : null); sfx('step', 0.1);
    if (on) toast(snow() ? '🏂 Planche des neiges ! En l’air, appuie sur Saut pour faire des figures.' : '🛹 Skateboard ! En l’air, appuie sur Saut pour faire des figures.', '#7ee0a1'); else { P.g.rotation.set(0, 0, 0); K.hud('k2sk', null); }
  }
  function boardPose() {
    P.g.position.y += 0.3; P.g.rotation.y = 1.1; P.legL.rotation.x = 0.25; P.legR.rotation.x = -0.25; P.legL.rotation.z = -0.25; P.legR.rotation.z = 0.25; limbJoints(P, 0.35, 0.35, -0.3); P.armL.rotation.z = -0.7; P.head.rotation.y = -1; if (!mine) return;
    mine.rotation.set(0, 0, 0); mine.position.y = 0; const q = SK.tr; if (!q) { P.g.rotation.x = 0; P.g.rotation.z = 0; return; } const u = Math.min(1, q.t / 0.55), a = u * Math.PI * 2;
    if (q.k === 'flip') { mine.rotation.z = a; mine.position.y = 0.2; } else if (q.k === 'spin') { mine.rotation.y = a; P.g.rotation.y = 1.1 + a; } else if (q.k === 'back') { P.g.rotation.x = -a; P.g.position.y += 0.9 - 0.9 * Math.cos(a); mine.rotation.x = -a; mine.position.y = 0.9 - 0.9 * Math.cos(a); } else { P.armR.rotation.x = -0.4; P.armR.rotation.z = -0.5; P.torso.rotation.x = 0.5; mine.rotation.x = -0.35 * Math.sin(u * Math.PI); }
  }
  HOOK.tick.push(dt => {
    const held = !!jumpHeld, press = held && !SK.held; SK.held = held; if (!SK.on) return;
    if (player.riding || player.swim || player.soar || player.dying || !outside()) { skate(false); return; }
    const air = (player.jy || 0) > groundAt(player.pos.x, player.pos.z) + 0.1;
    if (air && !SK.air && player.vy > 8) player.vy *= 1.22; /* la planche saute plus haut */
    if (air && press && !SK.tr && SK.air) { const T1 = TRICKS[Math.floor(Math.random() * TRICKS.length)]; SK.tr = {k: T1[2], n: T1[0], p: T1[1], t: 0}; sfx('swish', 0.1); }
    if (SK.tr) { SK.tr.t += dt; if (SK.tr.t >= 0.55) { SK.n++; SK.sum += SK.tr.p * SK.n; SD().n++; dmgNum(player.pos, `${SK.tr.n} +${SK.tr.p * SK.n}`, '#ffe27a', 3); SK.tr = null; } }
    if (!air && SK.air) { if (SK.tr) { SK.tr = null; SK.sum = SK.n = 0; toast('😵 Raté : la figure n’était pas finie !', '#ff9a8b'); sfx('hit', 0.1); } else if (SK.sum) { let m = `🛹 ${SK.sum} points !`; if (SK.sum > SD().best) { SD().best = SK.sum; m += ' Nouveau record !'; } if (K.daily('skate', 15)) { const g = Math.round(SK.sum / 2); S.gold += g; m += ` +${fmt(g)} $`; } toast(m, '#ffc933'); SK.sum = SK.n = 0; K.save(); } }
    SK.air = air;
  });
  HOOK.speed.push(() => SK.on ? (snow() ? 2.1 : 1.8) : 1);
  K.add({cmd: '/skate', alias: ['/planche'], run: () => skate(!SK.on), cat: 'aventure', title: '🛹 Skateboard et planche des neiges', desc: 'Une planche rapide (planche des neiges sur les îles de glace). En l’air, appuie sur Saut pour faire des figures notées. Retape la commande pour descendre.'});

  /* ================= Traîneau tiré par ses montures ================= */
  const TR = {on: false, cr: [], sp: 1}, TD = () => K.data('traineau', {u: []});
  const lentOut = () => LO.list.filter(r => r.mine && r.renter && r.ends_at > srvNow()).map(r => String(r.uid));
  const team = () => TD().u.map(u => findMount(u)).filter(m => m && MOUNTS[m.type] && !lentOut().includes(String(m.uid))).slice(0, 4);
  const force = m => (MOUNTS[m.type].speed || 1) * (1 + (mountNiv(m) - 1) * 0.02) * (m.gold ? 1.1 : 1);
  const sledSpeed = L => Math.min(4, 0.9 + L.reduce((a, m) => a + force(m), 0) * 0.35);
  PANELS.k2_traineau = {
    title: () => '🛷 Traîneau',
    html: () => {
      const L = team(), all = allMounts().map(o => o.m).filter(m => MOUNTS[m.type] || mountResolve(m.type)).sort((a, b) => force(b) - force(a)).slice(0, 40);
      let h = item('Tiré par tes montures', 'Attache 2 à 4 montures. Plus elles sont fortes et rapides, plus le traîneau va vite !') + item(`Attelage : ${L.length} / 4`, L.length ? `${L.map(m => esc(MOUNTS[m.type].name)).join(', ')}<br>Vitesse : ×${sledSpeed(L).toFixed(1)}` : 'Choisis tes montures ci-dessous.');
      h += row(btn('k2_sled', TR.on ? 'Descendre du traîneau' : '🛷 En route !', L.length < 2 && !TR.on ? ' disabled' : '', TR.on ? 'red' : 'green'));
      return h + `<div class="bgrid">${all.map(m => btn('k2_sledp', `${L.includes(m) ? '✅ ' : ''}${m.gold ? '✨ ' : ''}${esc(MOUNTS[m.type].name)} · niv. ${mountNiv(m)}`, ` data-k="${esc(m.uid)}"`, L.includes(m) ? 'green' : 'alt')).join('')}</div>`;
    }
  };
  ACTS.k2_sledp = b => { const u = b.dataset.k, L = team().map(m => String(m.uid)); const i = L.indexOf(u); if (i >= 0) L.splice(i, 1); else if (L.length >= 4) { K.bad('4 montures au plus'); return; } else L.push(u); TD().u = allMounts().map(o => o.m.uid).filter(x => L.includes(String(x))); if (TR.on) sled(false); persist(); renderPanel(); };
  /* la vraie place que prend une monture qui marche (ailes, cornes et queue comprises), mesurée sur plusieurs images de son animation */
  function gabarit(c) {
    const g = c.g, b = new THREE.Box3(), v = new THREE.Vector3(), q = new THREE.Vector3(), w = new THREE.Vector3(), M = new THREE.Matrix4(), dad = g.parent, p0 = g.position.clone(); if (dad) dad.remove(g); g.position.set(0, 0, 0);
    for (let n = 0; n < 6; n++) {
      try { c.anim(time + n * 0.23, true); } catch (e) { void e; } g.updateMatrixWorld(true);
      g.traverseVisible(o => {
        if (!o.isMesh || o.userData.trait || !o.geometry.attributes.position) return; const A = o.geometry.attributes, sk = o.isSkinnedMesh && o.skeleton, step = Math.max(1, Math.floor(A.position.count / 700));
        for (let i = 0; i < A.position.count; i += step) {
          v.fromBufferAttribute(A.position, i);
          if (sk) { v.applyMatrix4(o.bindMatrix); w.set(0, 0, 0); let sum = 0; for (const ax of ['getX', 'getY', 'getZ', 'getW']) { const k = A.skinWeight[ax](i), j = A.skinIndex[ax](i); if (!k || !sk.bones[j]) continue; w.addScaledVector(q.copy(v).applyMatrix4(M.multiplyMatrices(sk.bones[j].matrixWorld, sk.boneInverses[j])), k); sum += k; } if (!sum) continue; v.copy(w).divideScalar(sum).applyMatrix4(o.bindMatrixInverse); }
          b.expandByPoint(v.applyMatrix4(o.matrixWorld));
        }
      });
    }
    g.position.copy(p0); if (dad) dad.add(g); return b;
  }
  const mesure = o => { o.kid = o.c.g.children[0]; o.c.g.scale.copy(o.s); o.b = gabarit(o.c); };
  /* place l'attelage : deux par deux de chaque côté du timon, chaque rang devant le précédent ; les géants sont réduits pour tenir dans leur case */
  const CASE = {w: 4, l: 5, gap: 0.3, z0: 2.4};
  function harness() {
    if (TR.rope) { playerGroup.remove(TR.rope); TR.rope.traverse(o => { if (o.geometry) o.geometry.dispose(); }); TR.rope = null; } if (!TR.cr.length) return;
    const rope = TR.rope = new THREE.Group(), from = new THREE.Vector3(), to = new THREE.Vector3(), beam = (r, x0, z0, x1, z1) => { from.set(x0, 0.7, z0); to.set(x1, 0.7, z1); const m = CYL(r, r, from.distanceTo(to), 0x6b4a2e, 5); m.position.copy(from).add(to).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize()); rope.add(m); };
    let z = CASE.z0, end = z;
    for (let i = 0; i < TR.cr.length; i += 2) {
      const rang = TR.cr.slice(i, i + 2), seul = rang.length === 1; let len = 0;
      rang.forEach(o => { const w = o.b.max.x - o.b.min.x, l = o.b.max.z - o.b.min.z; o.k = Math.min(1, CASE.w / w, CASE.l / l); len = Math.max(len, l * o.k); });
      rang.forEach((o, j) => {
        const b = o.b, k = o.k, x = seul ? -(b.min.x + b.max.x) / 2 * k : j ? CASE.gap - b.min.x * k : -CASE.gap - b.max.x * k, zc = z + len / 2 - (b.min.z + b.max.z) / 2 * k;
        o.c.g.scale.copy(o.s).multiplyScalar(k); o.c.g.position.set(x, 0, zc); beam(0.03, 0, z, x, zc); end = seul ? z : z + len / 2;
      });
      z += len + CASE.gap;
    }
    beam(0.05, 0, 1.4, 0, end); playerGroup.add(rope);
  }
  function sled(on) {
    if (on) {
      const L = team(); if (L.length < 2) { K.bad('Attache au moins 2 montures'); return; } if (!outside() || player.swim || player.soar) { K.bad('Pas ici : il faut être dehors, sur la terre'); return; }
      if (player.riding) setRiding(false); if (SK.on) skate(false); stopGlide(); wear('traineau'); TR.sp = sledSpeed(L);
      TR.cr = L.map(m => { mountResolve(m.type); const c = makeCreature(lookDef(m.type, m.lk)), k = Math.min(1, 1.3 / (ENEMIES[m.type].size || 1)); c.g.scale.multiplyScalar(k); const o = {c, s: c.g.scale.clone(), kid: null, b: null}; mesure(o); if (m.gold) goldify(c.g); playerGroup.add(c.g); return o; });
      harness(); const cr = TR.cr; [700, 2000, 5000].forEach(ms => setTimeout(() => { if (TR.cr !== cr) return; if (cr.filter(o => !o.kid.parent).map(mesure).length) harness(); }, ms)); /* les modèles d'animaux arrivent un peu après, avec une autre taille */
      sfx('mount', 0.3);
    } else { TR.cr.forEach(o => playerGroup.remove(o.c.g)); TR.cr = []; harness(); if (TR.on) wear(null); }
    TR.on = on;
  }
  ACTS.k2_sled = () => { const go = !TR.on; sled(go); if (go && TR.on) closePanel(); else renderPanel(); };
  let sx = 0, sz = 0;
  function sledPose() { const mv = Math.hypot(player.pos.x - sx, player.pos.z - sz) > 0.02; sx = player.pos.x; sz = player.pos.z; TR.cr.forEach(o => { try { o.c.anim(time, mv); } catch (e) { void e; } }); P.g.position.y = 0.25; P.g.position.z = -0.4; P.legL.rotation.x = P.legR.rotation.x = -1.5; limbJoints(P, 1.3, 1.3, -0.6); P.armL.rotation.x = P.armR.rotation.x = -1; if (mv && snow() && Math.random() < 0.3) puff(player.pos.x, player.pos.z, 0xffffff); }
  HOOK.tick.push(() => { if (TR.on && (player.riding || player.swim || player.soar || player.dying || !outside())) { sled(false); P.g.position.z = 0; } });
  HOOK.speed.push(() => TR.on ? TR.sp : 1);
  HOOK.travel.push(() => { if (SK.on) skate(false); if (TR.on) sled(false); });
  K.add({cmd: '/traineau', panel: 'k2_traineau', cat: 'aventure', title: '🛷 Traîneau', desc: 'Attache 2 à 4 de tes montures à un traîneau : plus elles sont fortes, plus il va vite.'});

  /* ================= Louer sa monture ================= */
  const LO = {list: [], loaded: false, prev: null, was: false}, LU = 'k2loc';
  const mineRent = () => LO.list.find(r => r.renting && r.ends_at > srvNow());
  const setList = d => { LO.list = d.rentals || []; LO.loaded = true; K.refresh('k2_louer'); };
  const loadR = async () => { if (!K.online()) return; let r; try { r = await api('GET', '/rentals'); } catch (e) { return; } if (r.ok) setList(r.data); };
  const origFind = findMount, origBox = mountBoxIndex, origRide = setRiding;
  findMount = uid => { if (uid !== LU) return origFind(uid); const r = mineRent(); return r ? Object.assign({}, r.mount, {uid: LU}) : null; };
  mountBoxIndex = uid => uid === LU ? 0 : origBox(uid);
  setRiding = function (on) {
    if (on && lentOut().includes(String(S.selMount))) { K.bad('Cette monture est louée : elle revient bientôt !'); return origRide(false); }
    if (on && S.selMount === LU && !mineRent()) unrent(); return origRide(on);
  };
  const unrent = () => { if (S.selMount === LU) S.selMount = findMount(LO.prev) ? LO.prev : (allMounts()[0] || {m: {}}).m.uid || null; };
  const mname = m => (m.gold ? '✨ ' : '') + (MOUNTS[m.type] ? MOUNTS[m.type].name : m.type), left = r => K.mmss((r.ends_at - srvNow()) / 1000);
  PANELS.k2_louer = {
    title: () => '🐎 Louer une monture',
    html: () => {
      if (!K.online()) return item('Il faut un compte', 'La location marche avec un compte en ligne.');
      let h = item('Une heure, puis elle rentre toute seule', 'Prête une de tes montures à un joueur contre de l’argent, ou loue celle d’un autre pendant 1 heure. Pendant ce temps, son propriétaire ne peut pas la monter. Elle ne peut jamais être perdue.');
      if (!LO.loaded) return h + item('Chargement…', 'Un instant.'); const r0 = mineRent();
      if (r0) h += `<div class="item" style="background:#eafbe9;border-width:3px"><b>Tu loues : ${esc(mname(r0.mount))} de ${esc(r0.owner)}</b><small>Encore ${left(r0)}</small>${btn('k2_lride', '🐎 La monter', '', 'green')}</div>`;
      const o = LO.list.filter(r => !r.mine && !r.renter); h += '<b>À louer</b>' + (o.length ? o.map(r => `<div class="item"><b>${esc(mname(r.mount))}</b><small>« ${esc(r.name)} » · de ${esc(r.owner)} · vitesse ×${((MOUNTS[r.mount.type] || {}).speed || 1).toFixed(1)}</small>${r0 ? '' : btn('k2_lrent', `Louer 1 h (${fmt(r.price)} $)`, ` data-k="${r.id}"`, 'green')}</div>`).join('') : item('Rien à louer', 'Personne ne propose de monture pour l’instant.'));
      const m = LO.list.filter(r => r.mine); h += '<b>Mes montures proposées</b>' + m.map(r => `<div class="item"><b>${esc(r.name)}</b><small>${fmt(r.price)} $ · ${r.renter ? `louée par ${esc(r.renter)}, revient dans ${left(r)}` : 'attend un joueur'}</small>${r.renter ? '' : btn('k2_lcancel', 'Retirer', ` data-k="${r.id}"`, 'red')}</div>`).join('');
      if (m.length < 3) h += `<div class="item"><b>Proposer une monture</b>${row(K.select('k2lm', allMounts().map(x => x.m).filter(x => MOUNTS[x.type] && !m.some(r => String(r.uid) === String(x.uid))).map(x => [x.uid, `${mname(x)} · niv. ${mountNiv(x)}`])) + K.input('k2lp', 'Prix (1 h)', 9, '500') + btn('k2_loffer', 'Proposer', '', 'green'))}</div>`;
      return h;
    }
  };
  ACTS.k2_loffer = async b => { const uid = K.val('k2lm'), x = findMount(uid) || (allMounts().find(o => String(o.m.uid) === uid) || {}).m, price = Math.floor(+K.val('k2lp')) || 0; if (!x || price < 1) { K.bad('Choisis une monture et un prix'); return; } b.disabled = true; persist(); await syncNow(true); const d = await K.call('POST', '/rentals', {uid: String(x.uid), name: mname(x).slice(0, 60), price}); b.disabled = false; if (d) { if (player.riding && S.selMount === x.uid) setRiding(false); K.ok('🐎 Ta monture est proposée !'); setList(d); } };
  ACTS.k2_lrent = async b => { const r = LO.list.find(x => x.id === +b.dataset.k); if (!r) return; if (S.gold < r.price) { K.bad(`Il te faut ${fmt(r.price)} $`); return; } b.disabled = true; const d = await K.call('POST', `/rentals/${r.id}/rent`); b.disabled = false; if (!d) return; S.gold -= d.paid; setList(d); K.save(); K.ok('🐎 Elle est à toi pour 1 heure !'); ACTS.k2_lride(); };
  ACTS.k2_lride = () => { const r = mineRent(); if (!r) return; mountResolve(r.mount.type); if (S.selMount !== LU) LO.prev = S.selMount; S.selMount = LU; setRiding(true); LO.was = true; closePanel(); };
  ACTS.k2_lcancel = async b => { const d = await K.call('POST', `/rentals/${+b.dataset.k}/cancel`); if (d) setList(d); };
  let lt = 0, lp = 60; HOOK.tick.push(dt => { lt -= dt; if (lt > 0) return; lt = 1; if (--lp <= 0) { lp = 60; if (LO.list.some(r => r.mine || r.renting)) loadR(); } if (S.selMount === LU && LO.loaded && !mineRent()) { if (player.riding) origRide(false); unrent(); toast('🐎 L’heure est finie : la monture louée est rentrée chez elle.', '#c9bfff'); persist(); } });
  K.poke.location = () => { toast('🐎 Un joueur a loué ta monture ! L’argent arrive.', '#ffc933'); loadR(); };
  HOOK.start.push(() => { LO.list = []; LO.loaded = false; if (S.selMount === LU) unrent(); setTimeout(() => { if (S) loadR(); }, 7000); });
  K.add({cmd: '/louermonture', cat: 'argent', title: '🐎 Louer une monture', desc: 'Prête une monture 1 heure contre de l’argent, ou loue celle d’un autre joueur. Elle revient toute seule.', run: () => { openPanel('k2_louer'); loadR(); }});
  TUTO_EXTRA.push({t: '🪂 Glisse et vole', d: 'Ouvre ton planeur en l’air (/planeur), fais des figures en skateboard (/skate), ou attelle tes montures à un traîneau (/traineau). Tu peux aussi louer une monture à un ami (/louermonture).'});
})();
