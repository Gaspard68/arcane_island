/* ===== Brouillon 033 : Sapin à décorer — en décembre, un sapin dans ton salon à décorer avec des boules et une étoile (/sapin) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b033');
  const BALLS = 24, STAR_MIN = 12;
  const COLORS = [[0xe8343a, 'Rouge'], [0xffc933, 'Doré'], [0x2f6fd8, 'Bleu'], [0xf2f2f2, 'Argent'], [0xb48cff, 'Violet'], [0xff9ac0, 'Rose'], [0x7ee081, 'Vert']];
  let FORCE = false;
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const pDate = () => { const n = now(); let off = 0; try { off = parisOff(n); } catch (e) { void e; } return new Date(n + off); };
  const isDecember = () => FORCE || pDate().getUTCMonth() === 11;
  const year = () => pDate().getUTCFullYear();
  const today = () => { const n = now(); let off = 0; try { off = parisOff(n); } catch (e) { void e; } return Math.floor((n + off) / 864e5); };
  function D() {
    if (!S.b033 || typeof S.b033 !== 'object' || Array.isArray(S.b033)) S.b033 = {};
    const d = S.b033;
    /* chaque année, le sapin repart tout nu */
    if (d.year !== year()) { d.year = year(); d.balls = []; d.star = 0; d.gift = 0; }
    if (!Array.isArray(d.balls)) d.balls = [];
    d.balls = d.balls.filter(c => COLORS.some(x => x[0] === c)).slice(0, BALLS);
    if (!COLORS.some(x => x[0] === d.col)) d.col = COLORS[0][0];
    d.trees = +d.trees || 0;
    return d;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const visiting = () => typeof MP !== 'undefined' && !!MP.visit && !window.__visitBuild; /* 2.239 : chez un ami, on dessine quand même ses objets */
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const btn = (act, k, txt, cls) => `<button class="btn ${cls || ''}" data-act="${act}" data-k="${k}">${txt}</button>`;
  const inSalon = () => !visiting() && worldId === 'chez_moi';
  const rebuild = () => { if (!inSalon()) return; const pos = player.pos.clone(), rot = player.rot; buildWorld(worldId); player.pos.copy(pos); player.rot = rot; };
  const done = () => { const d = D(); return d.balls.length >= BALLS && d.star; };
  const giftGold = () => 300 + S.level * 25;

  /* place libre dans le salon (meubles, portes, escalier…) */
  const clearIn = (x, z, rad) => Math.abs(x) < 6.5 - rad && Math.abs(z) < 5.6 - rad
    && !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + rad)
    && !interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < rad + 1.0);
  const pickSpot = () => [[2.4, -4.4], [-2.4, 4.3], [5.6, -0.6], [-5.6, 1.6], [0.6, -4.6], [5.4, 4.6], [-1.2, 4.5]].find(([x, z]) => clearIn(x, z, 0.9)) || null;

  /* branches : 3 étages de cônes ; les places des boules sont fixes */
  const SLOTS = []; for (let i = 0; i < BALLS; i++) { const lvl = i % 3, a = i * 2.4, rr = [0.95, 0.72, 0.48][lvl], y = [1.0, 1.75, 2.4][lvl] - 0.15; SLOTS.push([Math.cos(a) * rr, y, Math.sin(a) * rr]); }
  let TREE = null;
  function buildTree() {
    TREE = null;
    if (!inSalon() || !isDecember() || !S.house || !S.house.porte) return;
    const p = pickSpot(); if (!p) return;
    const d = D(), g = new THREE.Group(); g.position.set(p[0], 0, p[1]); worldGroup.add(g); /* 2.239 : la place est [x, z] (avant : le sapin partait hors de la pièce) */
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    add(CYL(0.45, 0.5, 0.5, 0xc0392b, 10), 0, 0.25, 0); add(CYL(0.12, 0.15, 0.5, 0x6b4a2e, 6), 0, 0.6, 0);
    add(mesh(new THREE.ConeGeometry(1.25, 1.3, 9), 0x2f7a3f), 0, 1.25, 0);
    add(mesh(new THREE.ConeGeometry(0.98, 1.1, 9), 0x3a8a48), 0, 1.95, 0);
    add(mesh(new THREE.ConeGeometry(0.68, 0.95, 9), 0x3f9a50), 0, 2.6, 0);
    const balls = d.balls.map((c, i) => { const s = SLOTS[i], b = add(SPH(0.11, c, {shininess: 120}), s[0], s[1], s[2]); return b; });
    let star = null;
    if (d.star) { star = add(mesh(new THREE.OctahedronGeometry(0.26, 0), 0xffd21f, {basic: true}), 0, 3.2, 0); const gl = glowSprite(0xffe27a, 1.8); gl.position.set(0, 3.2, 0); g.add(gl); }
    /* petite guirlande lumineuse qui clignote quand le sapin est fini */
    const lights = [];
    if (done()) for (let i = 0; i < 16; i++) { const a = i * 0.9, y = 0.85 + i * 0.12, rr = 1.1 - i * 0.045; lights.push(add(SPH(0.05, [0xffe27a, 0xff6b8a, 0x5ff0ff][i % 3], {basic: true}), Math.cos(a) * rr, y, Math.sin(a) * rr)); }
    if (done() && d.gift !== today()) [[-0.8, 0.7, 0xe8343a], [0.7, 0.8, 0x2f6fd8]].forEach(([x, z, c]) => { add(B(0.5, 0.4, 0.5, c), x, 0.2, z); add(B(0.52, 0.42, 0.1, 0xffc933), x, 0.2, z); });
    animated.push(t => { if (star) star.rotation.y = t * 1.2; lights.forEach((l, i) => { l.visible = Math.sin(t * 3 + i * 1.3) > -0.3; }); balls.forEach((b, i) => { b.rotation.y = t + i; }); });
    colliders.push({x: p.x, z: p.z, r: 1.0});
    addLabel(g, 3.7, done() ? 'Ton sapin de Noël ✨' : `Sapin à décorer<br><span style="font-size:11px">${d.balls.length} / ${BALLS} boules${d.star ? ' · étoile ✓' : ''}</span>`, 'portal');
    TREE = {x: p.x, z: p.z};
    interactables.push({pos: new THREE.Vector3(p.x, 0, p.z + 1.6), r: 1.6,
      get label() { const d2 = D(); if (done()) return d2.gift === today() ? 'Admirer ton sapin (déjà ouvert le cadeau du jour)' : 'Ouvrir le cadeau sous le sapin (E)'; if (d2.balls.length >= STAR_MIN && !d2.star && d2.balls.length >= BALLS) return 'Poser l’étoile en haut du sapin (E)'; return d2.balls.length < BALLS ? 'Accrocher une boule au sapin (E)' : 'Poser l’étoile en haut du sapin (E)'; },
      action: () => { const d2 = D(); if (done()) openGift(); else if (d2.balls.length < BALLS) addBall(); else putStar(); }});
  }
  function addBall() {
    if (!isDecember()) { toast('Le sapin n’est là qu’en décembre !', '#ff9a8b'); return; }
    if (visiting()) { toast('Ce n’est pas ton sapin !', '#ff9a8b'); return; }
    const d = D(); if (d.balls.length >= BALLS) { toast('Toutes les boules sont accrochées : pose l’étoile !', '#ffc933'); return; }
    d.balls.push(d.col); sfx('twinkle'); save();
    if (TREE) sparks(new THREE.Vector3(TREE.x, 1.8, TREE.z), d.col, 8, 0.4);
    if (d.balls.length === BALLS) toast('🎄 Toutes les boules sont accrochées ! Il ne manque plus que l’étoile.', '#7ee0a1');
    rebuild(); if (panelOpen === 'b033') renderPanel();
  }
  function putStar() {
    const d = D(); if (d.star) return;
    if (d.balls.length < STAR_MIN) { toast(`Accroche d’abord au moins ${STAR_MIN} boules`, '#ff9a8b'); return; }
    d.star = 1; if (d.balls.length >= BALLS) d.trees++; sfx('level'); save();
    toast(done() ? '⭐ L’étoile brille en haut de ton sapin ! Un cadeau t’attend dessous chaque jour de décembre.' : '⭐ L’étoile est posée ! Accroche toutes les boules pour finir le sapin.', '#7ee0a1');
    rebuild(); if (panelOpen === 'b033') renderPanel(); try { achCheck(); } catch (e) { void e; }
  }
  function openGift() {
    const d = D(); if (!done()) return;
    if (d.gift === today()) { toast('Tu as déjà ouvert le cadeau d’aujourd’hui. Reviens demain !', '#ffc933'); return; }
    d.gift = today(); const g = giftGold(); S.gold += g; S.inv.potion = (S.inv.potion || 0) + 2;
    sfx('chest'); toast(`🎁 Joyeux Noël ! +${fmt(g)} $ et 2 potions de soin`, '#7ee0a1');
    try { renderHotbar(); } catch (e) { void e; } refreshHud(true); save(); rebuild();
  }
  HOOK.world.push(() => { try { buildTree(); } catch (e) { console.warn('b033', e); } });

  PANELS.b033 = {
    title: () => '🎄 Sapin de Noël',
    html: () => {
      if (!isDecember()) return item('Le sapin revient en décembre', 'Chaque année en décembre, un sapin apparaît dans le salon de ta maison. Reviens à ce moment-là pour le décorer !');
      const d = D();
      let h = item('Décore ton sapin', `Dans ton salon, approche-toi du sapin et appuie sur E pour accrocher une boule de la couleur choisie. Après ${BALLS} boules, pose l’étoile tout en haut. Sapin fini = un cadeau à ouvrir chaque jour de décembre !`);
      h += item('Avancement', `${d.balls.length} / ${BALLS} boules · étoile ${d.star ? '✓' : '✗'}`);
      h += `<div class="item"><b>Couleur des prochaines boules</b><div class="row" style="gap:6px;flex-wrap:wrap">${COLORS.map(([c, n]) => btn('b033_col', c, `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:#${c.toString(16).padStart(6, '0')};border:1px solid #0004"></span> ${n}`, d.col === c ? 'green' : 'alt')).join('')}</div></div>`;
      if (d.balls.length) h += `<div class="item"><b>Changer d’avis</b>${btn('b033_undo', 0, '↩️ Décrocher la dernière boule', 'alt')}</div>`;
      if (!inSalon()) h += item('Où est le sapin ?', 'Dans le salon de ta maison (il faut que la maison ait sa porte).');
      return h;
    }
  };
  ACTS.b033_col = b => { const d = D(), c = +b.dataset.k; if (!COLORS.some(x => x[0] === c)) return; d.col = c; save(); renderPanel(); };
  ACTS.b033_undo = () => { const d = D(); if (!d.balls.length || visiting()) return; d.balls.pop(); if (d.balls.length < STAR_MIN) d.star = 0; save(); rebuild(); renderPanel(); };

  CMDS['/sapin'] = () => openPanel('b033');
  CMDS['/sapinok'] = () => { if (!adminOk()) return; FORCE = !FORCE; log(FORCE ? 'Sapin : mode décembre forcé (pour cette partie). Entre dans ton salon.' : 'Sapin : retour à la vraie date.', '#7ee0a1'); rebuild(); };
  CMDS['/sapinfini'] = () => { if (!adminOk()) return; FORCE = true; const d = D(); while (d.balls.length < BALLS) d.balls.push(COLORS[d.balls.length % COLORS.length][0]); d.star = 1; d.gift = 0; save(); log('Sapin : décoré entièrement, cadeau du jour disponible.', '#7ee0a1'); rebuild(); };
  ACT_INFO['/sapin'] = ['collection', '🎄 Sapin de Noël', 'En décembre, décore le sapin de ton salon avec des boules et une étoile (E) : un cadeau t’attend dessous chaque jour.'];
  ACTIVITIES.push(['🎄 Sapin de Noël', '/sapin']);
  HELP_EXTRA.push('<div class="item"><b>🎄 Sapin de Noël (/sapin)</b><small>En décembre, un sapin pousse dans ton salon. Choisis une couleur (/sapin), puis appuie sur E près du sapin pour accrocher les 24 boules et poser l’étoile. Sapin fini : un cadeau à ouvrir chaque jour de décembre.</small></div>');
  AIDE_EXTRA.push('🎄 Sapin de Noël (/sapin) : en décembre, décore le sapin de ton salon (boules, étoile, cadeaux)');
  CMD_EXTRA.push(['Sapin de Noël', '/sapin', false], ['Sapin : forcer décembre', '/sapinok', true], ['Sapin : tout décorer', '/sapinfini', true]);
  ACH.push({id: 'b033_sapin', name: 'Esprit de Noël', what: 'sapins décorés entièrement', t: [1, 2, 3], title: 'Lutin de Noël', get: () => (S && S.b033 ? +S.b033.trees || 0 : 0)});
})();
