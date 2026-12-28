/* Brouillon 89 : Marée basse (/maree)
   Toutes les 40 minutes, la mer descend pendant 6 minutes (minutes 25 à 31 du créneau, d'après srvNow() : pareil pour tous).
   Sur les îles entourées de mer, une langue de sable sort de l'eau vers un îlot secret avec un coffre (1 fois par marée).
   Pour marcher dessus sans nager, les fonctions de la page shapeExt(a) et buildWorld (remet T.on à false) sont enveloppées ; shapeExt(a) (le bord de l'île selon l'angle) est enveloppée :
   pendant la marée basse, le bord s'allonge dans la direction du chemin, donc inSea() devient faux sur le sable.
   Quand la mer remonte (prévenu 30 s avant), tout redevient normal : si tu es encore dessus, tu nages. */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const st = () => { S.b089 = Object.assign({n: 0, done: {}}, S.b089 || {}); return S.b089; };
  SAVE_MAPS.push('b089');
  const SLOT = 40 * 60000, OFF = 25 * 60000, DUR = 6 * 60000, GAP = 24, ISR = 5;
  const T = {force: 0, on: false, a0: 0, base: 0, half: 0, g: null, it: null, key: null, t: 0, warned: null, orig: null};

  const libre = s => !PHENO.pris(3, s, s + DUR); /* une éclipse ou la faible gravité au même moment : la mer attend la fois d'après */
  PHENO.add(3, (a, b) => { if (T.force > srvNow() && T.force - DUR < b && T.force > a) return true; const s = Math.floor(a / SLOT) * SLOT + OFF; return s < b && s + DUR > a && libre(s); });
  function win() {
    const now = srvNow(); if (T.force > now) return {start: T.force - DUR, end: T.force, id: 'test'};
    const s = Math.floor(now / SLOT) * SLOT + OFF; return now >= s && now < s + DUR && libre(s) ? {start: s, end: s + DUR, id: 'm' + s} : null;
  }
  const nextStart = () => { const now = srvNow(); let s = Math.floor(now / SLOT) * SLOT + OFF; if (s + DUR <= now) s += SLOT; while (!libre(s)) s += SLOT; return s; };
  const okWorld = () => W && !W.interior && !W.arena && !W.tower && !voyage && typeof canSwim === 'function' && canSwim();

  const SHAPE_OK = () => !!(W && !W.interior);
  /* le bord de l'île s'allonge dans la direction du chemin pendant la marée basse */
  try {
    if (typeof shapeExt === 'function') {
      T.orig = shapeExt;
      shapeExt = function (a) {
        const v = T.orig.apply(this, arguments);
        if (!T.on || T.w !== worldId || !SHAPE_OK()) return v;
        const da = Math.abs(Math.atan2(Math.sin(a - T.a0), Math.cos(a - T.a0)));
        if (da >= T.half) return v;
        return Math.max(v, T.base + GAP + ISR - R - 4.6);
      };
    }
    /* pendant la construction d'un monde, le bord reste normal (sinon le sol serait déformé) */
    if (typeof buildWorld === 'function') { const bw = buildWorld; buildWorld = function () { T.on = false; return bw.apply(this, arguments); }; }
  } catch (e) { console.warn('b089 shapeExt', e); }

  function layout() {
    /* au nord de l'île (loin du ponton qui est au sud), un angle différent pour chaque monde */
    const r = rng(strHash('b089:' + worldId) % 2147483000 + 4);
    T.a0 = -Math.PI / 2 + (r() - 0.5) * 2.2; T.base = R + (T.orig ? T.orig(T.a0) : 0);
    T.half = ISR / (T.base + GAP);
  }
  function remove() {
    T.on = false;
    if (T.g && T.g.parent) T.g.parent.remove(T.g);
    if (T.it) { const i = interactables.indexOf(T.it); if (i >= 0) interactables.splice(i, 1); }
    T.g = T.it = null; T.key = null;
  }
  function build(w) {
    remove(); layout();
    const g = new THREE.Group(), sandC = (THEMES[W.theme] && THEMES[W.theme].sand) || 0xe8d6a0;
    /* langue de sable : un trapèze qui s'élargit, puis l'îlot rond */
    const sh = new THREE.Shape(), b0 = T.base - 3, b1 = T.base + GAP, w0 = b0 * Math.tan(T.half), w1 = b1 * Math.tan(T.half);
    sh.moveTo(b0, -w0); sh.lineTo(b1, -w1); sh.lineTo(b1, w1); sh.lineTo(b0, w0); sh.lineTo(b0, -w0);
    const mat = new THREE.MeshPhongMaterial({color: sandC, flatShading: true, shininess: 4});
    const bar = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat); bar.rotation.x = -Math.PI / 2; bar.position.y = -0.12; bar.receiveShadow = true;
    const ar = new THREE.Group(); ar.rotation.y = -T.a0; ar.add(bar); g.add(ar);
    const cx = Math.cos(T.a0) * b1, cz = Math.sin(T.a0) * b1;
    const isle = new THREE.Mesh(new THREE.CylinderGeometry(ISR + 0.6, ISR + 1.4, 0.5, 20), mat); isle.position.set(cx, -0.3, cz); isle.receiveShadow = true; g.add(isle);
    /* un palmier, des coquillages et le coffre */
    const trunk = CYL(0.18, 0.25, 3.2, 0x8b6a3e); trunk.position.set(cx + 1.8, 1.5, cz - 1.2); trunk.rotation.z = 0.15; g.add(trunk);
    for (let i = 0; i < 5; i++) { const lf = B(2, 0.08, 0.5, 0x3f8a5a); lf.position.set(cx + 1.8 + Math.cos(i * 1.26) * 0.9, 3.1, cz - 1.2 + Math.sin(i * 1.26) * 0.9); lf.rotation.y = -i * 1.26; lf.rotation.z = -0.3; g.add(lf); }
    for (let i = 0; i < 6; i++) { const s = SPH(0.15, [0xffb3c6, 0xfff6e0, 0xffd8a0][i % 3]); s.position.set(cx + Math.cos(i) * 3.4, 0, cz + Math.sin(i) * 3.4); s.scale.y = 0.5; g.add(s); }
    const k = 'b089:' + worldId + ':' + w.id;
    if (!st().done[k]) {
      const chest = new THREE.Group(); chest.position.set(cx - 0.8, 0, cz + 0.6); chest.rotation.y = -T.a0;
      const box = B(1.2, 0.7, 0.8, 0x9b6a3e); box.position.y = 0.35; chest.add(box);
      const lid = B(1.25, 0.25, 0.85, 0xffc933); lid.position.y = 0.82; chest.add(lid);
      const gl = glowSprite(0xffe27a, 2.4); gl.position.y = 1; chest.add(gl); g.add(chest); g.userData.chest = chest;
      T.it = {pos: new THREE.Vector3(cx - 0.8, 0, cz + 0.6), r: 2.4, label: '🏝️ Ouvrir le coffre de l’îlot secret (touche E)', action: () => open(k)};
      interactables.push(T.it);
    }
    worldGroup.add(g); T.g = g; T.key = w.id; T.on = true; T.w = worldId; T.cx = cx; T.cz = cz;
  }
  function open(k) {
    const o = st(); if (o.done[k]) return; o.done[k] = 1; o.n++;
    const ks = Object.keys(o.done); if (ks.length > 40) ks.slice(0, ks.length - 40).forEach(q => delete o.done[q]);
    const lv = S.level || 1, gold = 2000 + lv * 110; S.gold += gold; S.inv.potion = (S.inv.potion || 0) + 2; renderHotbar();
    let extra = ''; if (Math.random() < 0.1) { const u = Object.keys(PET_UNI); eggGive(u[Math.floor(Math.random() * u.length)], false); extra = ' · un œuf'; }
    if (T.g && T.g.userData.chest) { T.g.remove(T.g.userData.chest); T.g.userData.chest = null; }
    if (T.it) { const i = interactables.indexOf(T.it); if (i >= 0) interactables.splice(i, 1); T.it = null; }
    sparks(new THREE.Vector3(T.cx, 0, T.cz), 0xffd84a, 16, 1);
    toast(`🏝️ Le coffre de l’îlot secret ! +${fmt(gold)} $ · 2 potions${extra}`, '#ffd84a'); sfx('chest', 0.4);
    refreshHud(true); persist(); achCheck();
  }

  HOOK.tick.push(dt => {
    if (!S || !W) return;
    T.t -= dt; if (T.t > 0) return; T.t = 0.5;
    const w = okWorld() ? win() : null;
    if (w && (!T.g || T.g.parent !== worldGroup || T.key !== w.id)) { build(w); toast('🌊 Marée basse ! Un chemin de sable mène à un îlot secret…', '#9fdcff'); sfx('splash', 0.3); }
    if (!w && T.g) { remove(); if (okWorld()) toast('🌊 La mer est remontée.', '#9fdcff'); }
    if (w && T.warned !== w.id && w.end - srvNow() < 30000) { T.warned = w.id; toast('⚠️ Vite ! La mer remonte dans 30 secondes !', '#ff9a8b'); }
  });
  HOOK.travel.push(() => { T.on = false; });
  HOOK.world.push(() => { T.on = false; T.g = T.it = null; T.key = null; T.t = 0; });

  PANELS.b089 = {
    title: () => '🌊 Marée basse',
    html: () => {
      const w = win(), now = srvNow(), o = st();
      return item('Comment ça marche ?', 'Toutes les 40 minutes, la mer descend pendant 6 minutes. Sur les îles entourées de mer, un chemin de sable sort de l’eau, au nord, vers un petit îlot secret. Cours-y : un coffre t’attend ! Mais attention, la mer remonte vite.')
        + item('En ce moment', w ? `🌊 Marée basse ! Encore ${mmss((w.end - now) / 1000)}${okWorld() ? '' : ' (pas de mer ici)'}` : `Prochaine marée basse dans ${mmss((nextStart() - now) / 1000)}`)
        + item('Tes trésors', `${o.n} coffre${o.n > 1 ? 's' : ''} de l’îlot secret ouvert${o.n > 1 ? 's' : ''}`);
    }
  };
  CMDS['/maree'] = () => openPanel('b089');
  CMDS['/mareevite'] = () => { if (!admin()) return; T.force = srvNow() + DUR; T.t = 0; log('Admin : marée basse ici pendant 6 minutes (pour toi seul).', '#c9bfff'); };

  ACT_INFO['/maree'] = ['aventure', '🌊 Marée basse', 'Toutes les 40 minutes, la mer descend 6 minutes : un chemin de sable mène à un îlot secret avec un coffre.'];
  HELP_EXTRA.push('<div class="item"><b>🌊 Marée basse</b><small>Toutes les 40 minutes, la mer descend pendant 6 minutes, pour tout le monde. Sur les îles entourées de mer, un chemin de sable apparaît au nord et mène à un îlot secret avec un coffre (argent, potions, parfois un œuf). Tu es prévenu 30 secondes avant que la mer remonte (/maree).</small></div>');
  AIDE_EXTRA.push('🌊 Marée basse (/maree) : un chemin de sable vers un îlot secret et son coffre');
  ACTIVITIES.push(['🌊 Marée basse', '/maree']);
  CMD_EXTRA.push(['Marée basse (quand ?)', '/maree', false], ['Marée basse : tout de suite ici (test)', '/mareevite', true]);
  ACH.push({id: 'b089_ilot', name: 'Pilleur d’îlot', what: 'coffres de l’îlot secret ouverts', t: [1, 10, 40], title: 'Pilleur d’îlot', get: () => (S.b089 && S.b089.n) || 0});
})();
