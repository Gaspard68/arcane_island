/* ===== Module 130 : une maison plus grande et vraiment utile =====
   - les pièces de ta maison (salon, cuisine, chambre…) sont 1,5 fois plus grandes : quand une pièce se charge, les murs et le sol
     s'allongent et les meubles s'écartent (ils gardent leur taille) ;
   - chaque étape construite au chantier donne un bonus pour toujours (vie, mana, expérience, argent, vitesse) ;
   - chez toi, tu te reposes : la vie et le mana remontent vite. */
(() => {
  'use strict';

  const K = typeof HOUSE_K === 'number' ? HOUSE_K : 1.5;
  const mine = () => !!(W && W.interior === 'chez_moi');

  /* toutes les pièces de la maison (et les étages) sont plus grandes : on peut aller plus loin */
  Object.values(WORLDS).forEach(w => { if (w && w.interior === 'chez_moi' && !w.k130) { w.R = Math.round(w.R * K * 10 - 4) / 10; w.k130 = 1; } });

  /* une pièce vient d'être construite : on l'agrandit (et encore pendant 2 secondes, pour attraper ce que les autres modules ajoutent).
     2.229 : chaque meuble se déplace d'un seul bloc (avant, chaque morceau s'écartait : canapé, piano, tables… se cassaient en morceaux).
     Les meubles collés à un mur restent collés au mur ; les autres s'écartent du centre. */
  const STRETCH = 4.5, HX = 7, HZ = 6, NEAR = 2.5;
  const spot1 = (v, h) => { const a = Math.abs(v); return Math.sign(v) * (a > h - NEAR ? a + h * (K - 1) : a * (h * K - NEAR) / (h - NEAR)); };
  const spot = (x, z) => [spot1(x, HX), spot1(z, HZ)];
  window.houseSpot = spot;
  const box = new THREE.Box3(), tmp = new THREE.Vector3();
  function localBox(o, root) {
    box.makeEmpty(); o.updateMatrixWorld(true); box.setFromObject(o);
    if (box.isEmpty()) return null;
    root.getWorldPosition(tmp);
    return {x0: box.min.x - tmp.x, x1: box.max.x - tmp.x, y0: box.min.y - tmp.y, y1: box.max.y - tmp.y, z0: box.min.z - tmp.z, z1: box.max.z - tmp.z};
  }
  const near = (a, b, e) => a.x0 - e <= b.x1 && b.x0 - e <= a.x1 && a.z0 - e <= b.z1 && b.z0 - e <= a.z1 && a.y0 - e <= b.y1 && b.y0 - e <= a.y1;
  const dist2 = (bb, x, z) => { const dx = Math.max(bb.x0 - x, 0, x - bb.x1), dz = Math.max(bb.z0 - z, 0, z - bb.z1); return dx * dx + dz * dz; };
  /* sol, murs, poutres : ils s'allongent avec la pièce */
  function structure(o) {
    if (!o.isMesh || !o.geometry) return false;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox; if (!bb) return false;
    const sx = (bb.max.x - bb.min.x) * Math.abs(o.scale.x), sy = (bb.max.y - bb.min.y) * Math.abs(o.scale.y), sz = (bb.max.z - bb.min.z) * Math.abs(o.scale.z);
    const flat = sy < 0.12 && o.position.y < 0.15, turned = Math.abs(Math.sin(o.rotation.y)) > 0.5;
    const lx = turned ? sz : sx, lz = turned ? sx : sz;
    if (!flat && lx < STRETCH && lz < STRETCH) return false;
    if (flat) { o.position.x *= K; o.position.z *= K; o.scale.x *= K; o.scale.z *= K; return true; } // sol, carrelage, tapis : tout grandit pareil
    /* murs et poutres : leurs deux bouts vont là où vont les bords de la pièce */
    const fit1 = (c, l, h) => { if (l < STRETCH) return [spot1(c, h), 1]; const a0 = spot1(c - l / 2, h), a1 = spot1(c + l / 2, h); return [(a0 + a1) / 2, (a1 - a0) / l]; };
    const [x, fx] = fit1(o.position.x, lx, HX), [z, fz] = fit1(o.position.z, lz, HZ);
    o.position.x = x; o.position.z = z;
    o.scale[turned ? 'z' : 'x'] *= fx; o.scale[turned ? 'x' : 'z'] *= fz;
    return true;
  }
  /* range une pièce (le monde, ou une pièce grisée d'à côté) : renvoie les blocs de meubles déplacés */
  function layout(root) {
    const items = [], pts = [], clusters = [];
    root.children.forEach(o => {
      if (o.userData.k130) return;
      if (o.userData.ghost) return;
      o.userData.k130 = {dx: 0, dz: 0};
      if (structure(o)) return;
      const bb = localBox(o, root);
      if (bb) items.push({o, bb}); else pts.push(o);
    });
    /* les morceaux qui se touchent forment un seul meuble */
    const par = items.map((_, i) => i), find = i => (par[i] === i ? i : (par[i] = find(par[i])));
    /* 2.239 : deux objets déjà complets (un groupe : coffre, sapin, meuble de la menuiserie…) ne sont jamais réunis entre eux,
       sinon un meuble posé à côté d'un autre changeait de place selon ce qu'il y avait autour (et pas pareil chez un ami) */
    const whole = o => !o.isMesh && o.children && o.children.length > 0;
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) if (!(whole(items[i].o) && whole(items[j].o)) && near(items[i].bb, items[j].bb, 0.6)) par[find(i)] = find(j);
    const by = new Map();
    items.forEach((it, i) => { const r = find(i); if (!by.has(r)) by.set(r, []); by.get(r).push(it); });
    by.forEach(list => {
      const bb = {x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity};
      list.forEach(({bb: b}) => { bb.x0 = Math.min(bb.x0, b.x0); bb.x1 = Math.max(bb.x1, b.x1); bb.z0 = Math.min(bb.z0, b.z0); bb.z1 = Math.max(bb.z1, b.z1); bb.y0 = Math.min(bb.y0, b.y0); bb.y1 = Math.max(bb.y1, b.y1); });
      const cx = (bb.x0 + bb.x1) / 2, cz = (bb.z0 + bb.z1) / 2, [tx, tz] = spot(cx, cz), dx = tx - cx, dz = tz - cz;
      list.forEach(({o}) => { o.position.x += dx; o.position.z += dz; o.userData.k130 = {dx, dz}; moved.add(o.position); });
      clusters.push({bb, dx, dz, list});
    });
    pts.forEach(o => { const c = clusters.find(k => dist2(k.bb, o.position.x, o.position.z) < 0.25); if (c) (c.pts = c.pts || []).push(o); const [tx, tz] = spot(o.position.x, o.position.z); const dx = c ? c.dx : tx - o.position.x, dz = c ? c.dz : tz - o.position.z; o.position.x += dx; o.position.z += dz; o.userData.k130 = {dx, dz}; moved.add(o.position); });
    /* les meubles que le joueur a déplacés ou tournés (module 220) */
    if (root === worldGroup && window.meubles29) clusters.forEach(c => { c.tr = window.meubles29(c); });
    return clusters;
  }
  /* ce qui va avec les meubles (là où l'on appuie sur E, les obstacles, les marques de la carte) se déplace avec eux */
  function follow(e, x, z, clusters, reach) {
    let best = null, bd = reach * reach;
    clusters.forEach(c => { const d = dist2(c.bb, x, z); if (d < bd) { bd = d; best = c; } });
    if (best) { if (!best.tr) return [best.dx, best.dz]; const [a, b] = best.tr(x + best.dx, z + best.dz); return [a - x, b - z, best.tr.r]; }
    const [tx, tz] = spot(x, z); return [tx - x, tz - z];
  }
  const tagged = new WeakSet();
  let moved = new WeakSet(), all = [];
  const each = (arr, f) => { if (Array.isArray(arr)) arr.forEach(e => { if (e && typeof e === 'object' && !tagged.has(e)) { tagged.add(e); f(e); } }); };
  function sweep() {
    const clusters = all; layout(worldGroup).forEach(c => all.push(c));
    /* les pièces grisées d'à côté : elles s'agrandissent aussi et s'écartent */
    worldGroup.children.forEach(g => {
      if (!g.userData.ghost || g.userData.k130) return;
      g.userData.k130 = {dx: 0, dz: 0};
      layout(g);
      const room = (W && W.room) || 'salon';
      (ROOM_DOORS[room] || []).forEach(d => {
        const back = (ROOM_DOORS[d.to] || []).find(b => b.to === room); if (!back) return;
        const gap = 0.4, ox = d.x - back.x + (d.side === 'W' ? -gap : d.side === 'E' ? gap : 0), oz = d.z - back.z + (d.side === 'N' ? -gap : d.side === 'S' ? gap : 0);
        if (Math.abs(g.position.x - ox) > 0.01 || Math.abs(g.position.z - oz) > 0.01) return;
        const [ax, az] = spot(d.x, d.z), [bx, bz] = spot(back.x, back.z);
        g.position.x = ax - bx + (d.side === 'W' ? -gap : d.side === 'E' ? gap : 0); g.position.z = az - bz + (d.side === 'N' ? -gap : d.side === 'S' ? gap : 0);
      });
    });
    each(typeof interactables !== 'undefined' ? interactables : null, e => { if (!e.pos || e.k130 || moved.has(e.pos)) return; const [dx, dz, r] = e.spotOnly ? (([tx, tz]) => [tx - e.pos.x, tz - e.pos.z])(spot(e.pos.x, e.pos.z)) : e.sx != null ? follow(e, e.sx, e.sz, clusters, 1.2) : follow(e, e.pos.x, e.pos.z, clusters, 2.2); /* une chaise, un lit : on suit le meuble lui-même */ if (e.sx != null && r) { /* chaise ou lit tourné : la place devant et le sens où l'on s'assoit tournent aussi */ const c = clusters.reduce((m, q) => (dist2(q.bb, e.sx, e.sz) < dist2(m.bb, e.sx, e.sz) ? q : m)), [a, b] = c.tr(e.pos.x + c.dx, e.pos.z + c.dz), act = e.action; e.pos.x = a; e.pos.z = b; e.action = () => { act(); player.rot += r; }; } else { e.pos.x += dx; e.pos.z += dz; } e.dx = dx; e.dz = dz; moved.add(e.pos); });
    each(typeof colliders !== 'undefined' ? colliders : null, e => { if (typeof e.x !== 'number') return; const [dx, dz] = follow(e, e.x, e.z, clusters, 1.2); e.x += dx; e.z += dz; });
    each(typeof mapStructs !== 'undefined' ? mapStructs : null, e => { if (typeof e.x !== 'number') return; const [dx, dz] = follow(e, e.x, e.z, clusters, 1.2); e.x += dx; e.z += dz; });
  }
  let inst = null, t0 = 0, lastId = null;
  HOOK.world.push(() => { if (mine() && typeof worldGroup !== 'undefined' && worldGroup) { inst = worldGroup; t0 = performance.now(); moved = new WeakSet(); all = []; sweep(); } });
  HOOK.tick.push(() => {
    if (!mine() || typeof worldGroup === 'undefined' || !worldGroup) { inst = null; lastId = typeof worldId !== 'undefined' ? worldId : null; return; }
    /* on vient d'arriver dans cette pièce (pas une simple reconstruction) : la place où l'on arrive s'écarte aussi */
    if (lastId !== worldId) { lastId = worldId; if (player && player.pos) { const [x, z] = spot(player.pos.x, player.pos.z); player.pos.x = x; player.pos.z = z; } }
    if (inst !== worldGroup) { inst = worldGroup; t0 = performance.now(); moved = new WeakSet(); all = []; }
    if (performance.now() - t0 < 2000) sweep();
  });

  /* ---------- un vrai intérêt à construire la maison : un bonus pour chaque étape, pour toujours ---------- */
  const BONUS = {
    fond: {hp: 0.05, t: '+5 % de vie max'},
    murs: {hp: 0.05, t: '+5 % de vie max'},
    toit: {mana: 0.1, t: '+10 % de mana max'},
    porte: {mana: 0.1, t: '+10 % de mana max'},
    chem: {xp: 0.1, t: '+10 % d’expérience'},
    etage: {gold: 0.1, t: '+10 % d’argent'},
    balcon: {speed: 0.05, t: '+5 % de vitesse'},
    jardin: {xp: 0.1, gold: 0.1, t: '+10 % d’expérience et d’argent'}
  };
  const built = () => (S && S.house ? Object.keys(BONUS).filter(k => S.house[k]) : []);
  const sum = k => built().reduce((a, id) => a + (BONUS[id][k] || 0), 0);
  HOOK.maxHp.push(() => 1 + sum('hp'));
  HOOK.maxMana.push(() => 1 + sum('mana'));
  HOOK.xp.push(() => 1 + sum('xp'));
  HOOK.gold.push(() => 1 + sum('gold'));
  HOOK.speed.push(() => 1 + sum('speed'));
  /* le bonus s'affiche sur chaque étape du chantier */
  try { HOUSE_PARTS.forEach(p => { const b = BONUS[p.id]; if (b) p.bonus = (p.bonus ? p.bonus + ' · ' : '') + __t('Bonus pour toujours : ') + __t(b.t); }); } catch (e) { void e; }

  function summary() {
    const L = built();
    const tot = [['hp', 'vie max'], ['mana', 'mana max'], ['xp', 'expérience'], ['gold', 'argent'], ['speed', 'vitesse']].filter(([k]) => sum(k) > 0).map(([k, n]) => `+${Math.round(sum(k) * 100)} % ${__t(n)}`);
    return `<div class="item" style="background:#eefaf2;border-width:3px"><b>🏠 ${__t('Bonus de ta maison')} (${L.length} / ${Object.keys(BONUS).length})</b>`
      + `<small>${tot.length ? tot.join(' · ') : __t('Construis la première étape pour gagner ton premier bonus.')}</small>`
      + `<small>${__t('Chaque étape construite donne un bonus pour toujours, partout dans le jeu. Chez toi, tu te reposes : ta vie et ton mana remontent vite (plus vite avec la cheminée).')}</small></div>`;
  }
  const rp0 = window.renderPanel;
  window.renderPanel = function () {
    const r = rp0.apply(this, arguments);
    try { if (panelOpen === 'build' && S) { const body = document.getElementById('panelBody'); if (body && !document.getElementById('h130sum')) { const d = document.createElement('div'); d.id = 'h130sum'; d.innerHTML = summary(); body.insertBefore(d, body.children[1] || null); } } } catch (e) { void e; }
    return r;
  };

  /* chez toi, on se repose : +4 % de vie et de mana par seconde (+8 % avec la cheminée) */
  let rest = 0;
  HOOK.tick.push(dt => {
    if (!S || !mine() || (typeof MP !== 'undefined' && MP.visit)) return;
    rest += dt; if (rest < 1) return; rest = 0;
    const k = S.house && S.house.chem ? 0.08 : 0.04;
    try { if (S.hp < maxHp()) S.hp = Math.min(maxHp(), S.hp + maxHp() * k); if (S.mana < maxMana()) S.mana = Math.min(maxMana(), S.mana + maxMana() * k); } catch (e) { void e; }
  });

  window.h130 = {sum, built, K};
  HELP_EXTRA.push(`<div class="item"><b>🏠 ${__t('Bonus de la maison')}</b><small>${__t('Chaque étape construite au chantier de la Base donne un bonus pour toujours : fondations et murs +5 % de vie max chacun, toit et porte +10 % de mana max chacun, cheminée +10 % d’expérience, étage +10 % d’argent, balcon +5 % de vitesse, jardin +10 % d’expérience et d’argent. Chez toi, ta vie et ton mana remontent vite (plus vite avec la cheminée). Les pièces sont grandes : place pour tous tes meubles.')}</small></div>`);
})();
