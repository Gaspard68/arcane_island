/* Brouillon 016 : Ponts cassés — répare un pont avec du bois pour atteindre un petit îlot avec un coffre */
(() => {
  'use strict';

  /* ---------- outils ---------- */
  const today = () => Math.floor(srvNow() / 864e5);
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const add = (m, x, y, z, parent) => { m.position.set(x, y, z); (parent || worldGroup).add(m); return m; };
  const lvl = () => Math.max(1, Math.min(400, (S && S.level) || 1));
  const giveGold = n => { S.gold = (S.gold || 0) + n; refreshHud(true); };
  const edgeA = a => { try { return edgeR(a); } catch (e) { void e; } return R; };
  const seaHere = () => { try { return canSwim(); } catch (e) { void e; } return false; };
  const isle = id => { const w = WORLDS[id]; return !!w && Array.isArray(w.enemies) && w.enemies.length > 0 && !!w.lvl && !w.boss && !w.arena && !w.tower && !w.interior && !w.builder && !w.market && !w.race && !w.hub; };

  const COST = 25, TOP = 0.15, ISLE_R = 4.5, GAP0 = 6, GAP1 = 14, ISLE_D = 22;
  SAVE_MAPS.push('b016');
  const X = () => {
    if (!S.b016 || typeof S.b016 !== 'object') S.b016 = {fix: {}, d: {}, n: 0};
    if (!S.b016.fix || typeof S.b016.fix !== 'object') S.b016.fix = {};
    if (!S.b016.d || typeof S.b016.d !== 'object') S.b016.d = {};
    return S.b016;
  };
  const fixed = id => !!X().fix[id];
  const got = id => X().d[id] === today();

  const BR = {b: null};
  HOOK.travel.push(() => { BR.b = null; });

  /* une planche (et son collider « marche dessus ») à la distance d du centre, dans la direction a */
  let LK = null;
  function plank(a, d, list, broken) {
    const x = Math.cos(a) * d, z = Math.sin(a) * d, rot = Math.atan2(Math.cos(a), Math.sin(a));
    const m = add(B(2.4, 0.2, 0.9, broken ? new THREE.Color(LK ? LK.wood[0] : 0x5e4228).multiplyScalar(0.8).getHex() : (LK ? LK.wood[1] : 0x9a6b3c)), x, TOP - 0.1, z); m.rotation.y = rot;
    if (broken) { m.rotation.z = 0.25; m.position.y -= 0.35; return m; }
    const c = {x, z, r: 1.2, top: TOP}; colliders.push(c); if (list) list.push(c);
    return m;
  }
  function buildRepaired(b) {
    for (let d = b.e + GAP0; d < b.e + GAP1; d += 0.9) b.extra.push(plank(b.a, d, b.cols));
  }

  HOOK.world.push(id => {
    if (!W || !isle(id) || !seaHere()) return;
    const L = structLook(id); if (!L.pont) return; /* 2.229 : pas de pont sous l'eau ni dans l'espace ; ailleurs, il prend les matières du monde */
    LK = L;
    /* direction : jamais du côté du port (au sud, +z) */
    const h = strHash('b016:' + id); let a = (h % 628) / 100;
    if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.8) a += Math.PI;
    const e = edgeA(a), b = {a, e, cols: [], extra: [], id};
    /* le pont : planches depuis l'herbe jusqu'à l'îlot, avec un trou au milieu */
    for (let d = e - 2; d < e + ISLE_D - ISLE_R + 0.5; d += 0.9) {
      const mid = d >= e + GAP0 && d < e + GAP1;
      if (!mid) plank(a, d, null);
      else if (!fixed(id) && Math.floor(d) % 3 === 0) plank(a, d, null, true);
    }
    if (fixed(id)) buildRepaired(b);
    /* poteaux et cordes */
    const s = Math.cos(a), c = Math.sin(a), px = -c, pz = s;
    for (let d = e - 2; d < e + ISLE_D - ISLE_R; d += 4) {
      if (!fixed(id) && d >= e + GAP0 && d < e + GAP1) continue;
      for (const k of [-1.3, 1.3]) add(CYL(0.1, 0.12, 1.4, L.wood[0], 5), s * d + px * k, TOP + 0.5, c * d + pz * k);
    }
    /* l'îlot */
    const ix = s * (e + ISLE_D), iz = c * (e + ISLE_D);
    add(CYL(ISLE_R, ISLE_R + 2, 15, L.rock, 14), ix, TOP - 7.7, iz);
    add(CYL(ISLE_R, ISLE_R, 0.3, L.sand, 14), ix, TOP - 0.1, iz);
    if (L.arbre) add(CYL(0.25, 0.35, 5, L.wood[0], 6), ix + 1.8, TOP + 2.5, iz - 1);
    if (L.arbre) for (let k = 0; k < 5; k++) { const lf = add(B(2.6, 0.1, 0.7, L.leaf), ix + 1.8 + Math.cos(k * 1.26) * 1.1, TOP + 5, iz - 1 + Math.sin(k * 1.26) * 1.1); lf.rotation.y = -k * 1.26; lf.rotation.z = -0.3; }
    colliders.push({x: ix, z: iz, r: ISLE_R - 0.3, top: TOP});
    /* le coffre */
    const ch = new THREE.Group(); ch.position.set(ix - 0.8, TOP, iz + 0.5); worldGroup.add(ch);
    add(B(1.4, 0.9, 1, 0x8b5a2b), 0, 0.45, 0, ch);
    const lid = new THREE.Group(); lid.position.set(0, 0.9, -0.5); ch.add(lid); add(B(1.44, 0.3, 1.04, 0xffc933), 0, 0.15, 0.5, lid);
    const gl = add(glowSprite(0xffd84a, 3), 0, 1.5, 0, ch);
    animated.push(t => { gl.visible = !got(id); gl.scale.setScalar(2.4 + Math.sin(t * 3) * 0.5); });
    if (got(id)) lid.rotation.x = -1.1;
    b.lid = lid; b.ix = ix; b.iz = iz; b.ch = ch;
    addLabel(ch, 3, '🏝️ Îlot au trésor', 'portal');
    interactables.push({pos: V3(ix - 0.8, 0, iz + 0.5), r: 2.2, secret: true, done: () => got(id), get label() { return got(id) ? 'Coffre vide (reviens demain)' : 'Ouvrir le coffre de l’îlot (E)'; }, action: () => openChest(b)});
    /* le panneau de réparation, au début du pont */
    const sx = s * (e - 3.5) + px * 1.8, sz = c * (e - 3.5) + pz * 1.8, y0 = hAt(sx, sz);
    const sign = new THREE.Group(); sign.position.set(sx, y0, sz); worldGroup.add(sign);
    add(CYL(0.08, 0.08, 1.6, 0x6b4a2e, 5), 0, 0.8, 0, sign); add(B(1.2, 0.7, 0.1, 0xc9a06a), 0, 1.5, 0, sign); sign.rotation.y = Math.atan2(-s, -c);
    addLabel(sign, 2.4, '🌉 Pont', 'portal');
    interactables.push({pos: V3(sx, 0, sz), r: 2.4, get label() { return fixed(id) ? 'Le pont est réparé ✅' : `Réparer le pont (${COST} bois) (E)`; }, action: () => repair(b)});
    BR.b = b;
  });

  function repair(b) {
    if (fixed(b.id)) { toast('Le pont est déjà réparé : va jusqu’à l’îlot !', '#9fdcff'); return; }
    if (((S.res && S.res.bois) || 0) < COST) { sfx('error'); toast(`Il te faut ${COST} bois pour réparer le pont. Coupe des arbres !`, '#ff9a8b'); return; }
    S.res.bois -= COST; X().fix[b.id] = 1; persist();
    buildRepaired(b); sfx('item'); camShake = Math.max(camShake, 0.15);
    for (let d = b.e + GAP0; d < b.e + GAP1; d += 2) puff(Math.cos(b.a) * d, Math.sin(b.a) * d, 0xc9a06a);
    toast('🌉 Pont réparé ! Traverse jusqu’à l’îlot.', '#9fdcff'); achCheck();
  }
  function openChest(b) {
    if (got(b.id)) return;
    const o = X(); o.d[b.id] = today(); o.n = (o.n || 0) + 1;
    const gold = 2500 + lvl() * 150, xp = 50 + lvl() * 20, wood = 8; giveGold(gold); gainXp(xp); S.res.bois = (S.res.bois || 0) + wood;
    b.lid.rotation.x = -1.1; sfx('chest'); sparks(V3(b.ix, TOP + 1.2, b.iz), 0xffd84a, 16, 0.3);
    toast(`🏝️ Coffre de l’îlot : +${fmt(gold)} $ · +${fmt(xp)} XP · +${wood} bois`, '#ffd84a');
    persist(); achCheck();
  }

  /* ---------- fenêtre ---------- */
  PANELS.b016 = {title: () => '🌉 Ponts cassés', html: () => {
    const o = X(), b = BR.b, nFix = Object.keys(o.fix).length;
    let h = `<div class="item"><b>Répare les ponts !</b><small>Sur les îles de combat entourées d’eau (pas sous l’eau ni dans l’espace), un vieux pont mène à un petit îlot avec un coffre. Le milieu du pont est cassé : on ne peut pas monter sur l’îlot en nageant. Approche-toi du panneau 🌉 et répare le pont avec ${COST} bois (une seule fois par île). Ensuite, le coffre de l’îlot se remplit chaque jour.</small></div>`;
    if (b) h += `<div class="item"><b>${fixed(b.id) ? '✅ Pont réparé' : '🪵 Pont cassé'}</b><small>${fixed(b.id) ? (got(b.id) ? 'Coffre déjà ouvert aujourd’hui.' : 'Le coffre de l’îlot t’attend !') : `Il te faut ${COST} bois (tu en as ${fmt((S.res && S.res.bois) || 0)}).`}</small></div>`;
    else h += '<div class="item"><small>Pas de pont sur cette île. Va sur une île de combat entourée d’eau.</small></div>';
    h += `<div class="item"><small>Ponts réparés : ${fmt(nFix)} · Coffres d’îlots ouverts : ${fmt(o.n || 0)}</small></div>`;
    return h;
  }};
  CMDS['/ponts'] = () => openPanel('b016');
  CMDS['/pontsok'] = () => {
    if (!admin()) return;
    const b = BR.b; if (!b) { log('Pas de pont ici : va sur une île de combat.', '#ff9a8b'); return; }
    S.res.bois = (S.res.bois || 0) + COST; delete X().d[b.id]; b.lid.rotation.x = 0; persist();
    if (!fixed(b.id)) repair(b);
    player.pos.set(b.ix - 0.8, 0, b.iz + 2); player.jy = TOP; player.vy = 0;
    log('Pont réparé, coffre rempli, tu es sur l’îlot.', '#9fdcff');
  };

  ACT_INFO['/ponts'] = ['aventure', '🌉 Ponts cassés', 'Sur les îles de combat entourées d’eau, répare le vieux pont avec du bois pour atteindre l’îlot au trésor. Son coffre se remplit chaque jour.'];
  ACTIVITIES.push(['🌉 Ponts cassés', '/ponts']);
  HELP_EXTRA.push(`<div class="item"><b>🌉 Ponts cassés</b><small>Les îles de combat entourées d’eau (pas sous l’eau ni dans l’espace) ont un pont cassé vers un petit îlot. On ne peut pas grimper sur l’îlot depuis l’eau : il faut réparer le pont (${COST} bois, une seule fois par île) au panneau 🌉. Le coffre de l’îlot donne de l’argent, de l’XP et du bois, une fois par jour.</small></div>`);
  AIDE_EXTRA.push('🌉 Ponts cassés (/ponts) : répare le pont avec du bois et ouvre le coffre de l’îlot');
  CMD_EXTRA.push(['Ponts cassés', '/ponts', false], ['Pont : réparé + coffre rempli + aller sur l’îlot (test)', '/pontsok', true]);
  ACH.push({id: 'b016_ponts', name: 'Bâtisseur de ponts', what: 'ponts réparés', t: [1, 5, 12], title: 'Charpentier', get: () => (S && S.b016 && S.b016.fix ? Object.keys(S.b016.fix).length : 0)});
})();
