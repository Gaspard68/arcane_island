/* ===== Brouillon 073 « Figurines de boss » : une petite figurine de chaque boss battu, sur une étagère du salon (/figurines) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b073');
  function F() {
    if (!S) return null;
    if (!S.b073 || typeof S.b073 !== 'object' || Array.isArray(S.b073)) S.b073 = {};
    const f = S.b073;
    ['got', 'titles'].forEach(k => { if (!f[k] || typeof f[k] !== 'object' || Array.isArray(f[k])) f[k] = {}; });
    return f;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const hud = () => { try { refreshHud(true); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const lv = () => Math.max(1, (S && S.level) || 1);
  const rer = () => { if (panelOpen === 'b073') renderPanel(); };
  const NEW_RW = () => 2000 + lv() * 20, ALL_RW = 100000;
  const bar = (pc, col) => `<div style="height:12px;border-radius:6px;background:#e3e0f5;overflow:hidden;border:2px solid var(--ink)"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, pc))}%;background:${col}"></i></div>`;

  /* ---------- la liste des boss : le Titan, le Dragon Ancien et le mini-boss du dernier monde de chaque univers ---------- */
  let LIST = null;
  function bosses() {
    if (LIST) return LIST;
    const out = [], titan = WORLDS.ile_boss && WORLDS.ile_boss.boss;
    if (titan && ENEMIES[titan]) out.push({k: titan, how: 'Bats le boss de l’Île du boss', old: () => (S.bossKills || 0) > 0});
    if (ENEMIES.dragon_ancien) out.push({k: 'dragon_ancien', how: 'Bats le Dragon Ancien', old: () => (S.dragonKills || 0) > 0});
    Object.keys(WORLDS).forEach(id => {
      let ok = false; try { ok = isLastWorld(id); } catch (e) { void e; } if (!ok) return;
      let k = null; try { k = miniBossKey(id); } catch (e) { void e; } if (!k || !ENEMIES[k]) return;
      out.push({k, id, how: `Bats le mini-boss du monde « ${WORLDS[id].name} »`, old: () => !!(S.miniKills && S.miniKills[id] > 0)});
    });
    LIST = out; return out;
  }
  const nameOf = b => String((ENEMIES[b.k] || {}).name || b.k).replace(/^👑\s*/, '').replace(/\s*\(mini-boss\)$/, '');
  /* les anciens joueurs ont déjà battu des boss : on les compte aussi */
  const has = b => !!(F().got[b.k] || (b.old && !window.__visitBuild && b.old()));
  const owned = () => bosses().filter(has);
  window.m073owned = () => owned().map(b => b.k); /* 2.239 : envoyé avec la maison, pour que tes amis voient tes figurines */

  HOOK.kill.push(e => {
    if (!S || !e || !e.def || !(e.def.boss || e.def.miniboss)) return;
    const b = bosses().find(x => x.k === e.kind), f = F(); if (!b || f.got[b.k]) return;
    f.got[b.k] = 1; S.gold += NEW_RW(); hud();
    toast(`🗿 Nouvelle figurine : ${nameOf(b)} ! +${fmt(NEW_RW())} $ · elle t’attend sur l’étagère de ton salon`, '#ffd84a');
    if (!f.all && bosses().every(has)) { f.all = 1; S.gold += ALL_RW; if (!f.titles['Chasseur de boss']) { f.titles['Chasseur de boss'] = 1; if (!S.title) S.title = 'Chasseur de boss'; } toast(`🗿 Toutes les figurines ! +${fmt(ALL_RW)} $ · titre « Chasseur de boss »`, '#ffd84a'); }
    save(); rer();
  });

  /* ---------- la figurine : le vrai modèle du monstre, en tout petit, sur un socle doré ---------- */
  function figurine(b) {
    const g = new THREE.Group();
    const base = CYL(0.2, 0.24, 0.08, 0xffc933, 10, {shininess: 120}); base.position.y = 0.04; g.add(base);
    let model = null;
    try {
      const cr = bestiMake(b.k.startsWith('mb_') && ENEMIES[b.k].baseKind ? ENEMIES[b.k].baseKind : b.k); model = cr.g;
      try { cr.anim(0.5, false, false); } catch (e) { void e; }
      model.updateMatrixWorld(true);
      const box = new THREE.Box3();
      model.traverse(o => { if (!o.isMesh || !o.geometry) return; for (let p = o; p; p = p.parent) if (!p.visible) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); });
      if (box.isEmpty()) box.setFromObject(model);
      const sz = box.getSize(new THREE.Vector3()), s = 0.48 / Math.max(0.01, sz.x, sz.y, sz.z);
      const holder = new THREE.Group(); holder.add(model); model.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
      holder.scale.setScalar(s); holder.position.y = 0.08; g.add(holder); model = holder;
      model.traverse(o => { if (o.isSprite) o.visible = false; o.castShadow = false; });
    } catch (e) {
      model = mesh(new THREE.ConeGeometry(0.15, 0.4, 6), (ENEMIES[b.k] || {}).color || 0x9a8fb0); model.position.y = 0.28; g.add(model);
    }
    g.userData.spin = model;
    return g;
  }
  /* étagère haute sur le mur de droite du salon (et sur le mur de gauche s'il y a beaucoup de figurines) */
  function buildShelf() {
    const L = owned(), y = 3.3, per = 16, step = 0.62;
    const shelf = (x) => { const s = B(0.42, 0.08, 10.2, 0x6b4a2e); s.position.set(x, y, 0); worldGroup.add(s); [-4.6, 0, 4.6].forEach(z => { const br = B(0.3, 0.25, 0.08, 0x5b3a22); br.position.set(x + Math.sign(x) * 0.05, y - 0.16, z); worldGroup.add(br); }); };
    shelf(6.55); if (L.length > per) shelf(-6.55);
    const spins = [];
    L.forEach((b, i) => {
      const right = i < per, j = right ? i : i - per, x = right ? 6.55 : -6.55, z = -4.65 + j * step;
      const m = figurine(b); m.position.set(x, y + 0.04, z); m.rotation.y = right ? -Math.PI / 2 : Math.PI / 2; worldGroup.add(m); spins.push(m.userData.spin);
    });
    const anchor = new THREE.Object3D(); anchor.position.set(6.55, y, 0); worldGroup.add(anchor);
    addLabel(anchor, 0.95, `🗿 Figurines de boss ${L.length} / ${bosses().length}`, 'portal');
    if (spins.length) animated.push(t => spins.forEach((o, i) => { o.rotation.y = Math.sin(t * 0.6 + i) * 0.6; }));
    interactables.push({pos: new THREE.Vector3(5.3, 0, -2.9), r: 1.4, label: 'Regarder tes figurines de boss (touche E)', action: () => openPanel('b073')});
  }
  HOOK.world.push(() => {
    if (!S || !W || W.interior !== 'chez_moi' || (typeof MP !== 'undefined' && MP.visit && !window.__visitBuild)) return;
    try { if (curRoom() === 'salon') buildShelf(); } catch (e) { console.warn('b073 figurines', e); }
  });

  /* ---------- panneau ---------- */
  PANELS.b073 = {
    title: () => '🗿 Figurines de boss',
    html: () => {
      const L = bosses(), n = L.filter(has).length;
      let h = `<div class="item"><b>Figurines : ${n} / ${L.length}</b>${bar(n / Math.max(1, L.length) * 100, '#ffc933')}<small>Chaque boss que tu bats pour la première fois devient une petite figurine sur l’étagère du salon de ta maison. Nouvelle figurine : ${fmt(NEW_RW())} $. Toutes : ${fmt(ALL_RW)} $ et le titre « Chasseur de boss ».</small></div><div class="bgrid">`;
      L.forEach(b => { const ok = has(b); h += `<div class="item" style="gap:4px;padding:8px${ok ? ';background:#fff1c4;border-color:#e0a800' : ';opacity:.75'}">${boss231(b.k, ok)}<b>${ok ? '🗿' : '🔒'} ${ok ? esc(nameOf(b)) : '???'}</b><small>${esc(b.how)}</small><small>${ok ? '✓ Sur ton étagère' : 'Pas encore battu'}</small></div>`; });
      return h + '</div>';
    }
  };
  CMDS['/figurines'] = () => openPanel('b073');
  CMDS['/figurinesok'] = () => { if (!adminOk()) return; const f = F(); bosses().forEach(b => { f.got[b.k] = 1; }); save(); log('🗿 Toutes les figurines débloquées (test). Va dans ton salon pour les voir.', '#7ee0a1'); rer(); try { if (W && W.interior === 'chez_moi') { const pos = player.pos.clone(); buildWorld(worldId); player.pos.copy(pos); } } catch (e) { void e; } };

  HELP_EXTRA.push('<div class="item"><b>🗿 Figurines de boss</b><small>Chaque boss battu (le Titan, le Dragon Ancien et le mini-boss du dernier monde de chaque univers) te donne une petite figurine, posée sur l’étagère haute du salon de ta maison. Liste avec /figurines.</small></div>');
  AIDE_EXTRA.push('🗿 Figurines (/figurines) : une figurine de chaque boss battu sur l’étagère de ton salon');
  ACT_INFO['/figurines'] = ['collection', '🗿 Figurines de boss', 'Bats un boss pour la première fois : sa figurine apparaît sur l’étagère du salon de ta maison.'];
  ACTIVITIES.push(['🗿 Figurines de boss', '/figurines']);
  CMD_EXTRA.push(['Figurines de boss', '/figurines', false], ['Test : toutes les figurines', '/figurinesok', true]);
})();
