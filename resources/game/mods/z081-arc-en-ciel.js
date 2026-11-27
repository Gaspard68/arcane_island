/* Brouillon 81 : Arc-en-ciel et pot d'or (/arcenciel)
   Quand le jeu affiche un arc-en-ciel (après une averse, ou une averse au soleil, ou la météo « arc-en-ciel »),
   un pot d'or apparaît sur la plage, du côté où l'arc-en-ciel touche la terre. Un rayon coloré aide à le trouver.
   La météo se calcule avec srvNow() : tous les joueurs du même monde voient l'arc-en-ciel au même moment.
   Un seul pot par arc-en-ciel (créneau météo de 6 minutes) et par monde. */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const st = () => { S.b081 = Object.assign({n: 0, gold: 0, done: {}}, S.b081 || {}); return S.b081; };
  SAVE_MAPS.push('b081');
  const SLOT = 360000;
  const P = {key: null, g: null, it: null, x: 0, z: 0, grace: 0, force: 0, t: 0};
  const slotKey = () => worldId + ':' + Math.floor(srvNow() / SLOT);

  function potRemove() {
    if (P.g && P.g.parent) P.g.parent.remove(P.g);
    if (P.it) { const i = interactables.indexOf(P.it); if (i >= 0) interactables.splice(i, 1); }
    P.g = null; P.it = null; P.key = null;
  }
  /* le pied de l'arc-en-ciel : l'arc est un demi-tore dont les deux pieds sont sur l'axe x local */
  function footAngle() {
    const rb = WX.rainbow;
    if (rb && rb.parent) {
      const a = rb.localToWorld(new THREE.Vector3(1, 0, 0)), b = rb.localToWorld(new THREE.Vector3(-1, 0, 0));
      const f = (strHash(slotKey()) % 2) ? a : b; return Math.atan2(f.z, f.x);
    }
    return (strHash('b081:' + slotKey()) % 628) / 100;
  }
  function potMake() {
    potRemove();
    const a = footAngle(), d = Math.max(6, edgeR(a) - 3), x = Math.cos(a) * d, z = Math.sin(a) * d, y = hAt(x, z);
    const g = new THREE.Group(); g.position.set(x, y, z);
    const pot = CYL(0.55, 0.42, 0.7, 0x1d1d28, 12); pot.position.y = 0.35; g.add(pot);
    const rim = CYL(0.6, 0.6, 0.12, 0x2a2a38, 12); rim.position.y = 0.72; g.add(rim);
    const gold = SPH(0.5, 0xffd84a, {emissive: 0x6a4a00}, 10, 6); gold.position.y = 0.78; gold.scale.y = 0.45; g.add(gold);
    for (let i = 0; i < 5; i++) { const c = CYL(0.14, 0.14, 0.04, 0xffe27a, 10); c.position.set(Math.cos(i * 1.3) * 0.8, 0.02, Math.sin(i * 1.3) * 0.8); g.add(c); }
    /* rayon arc-en-ciel au-dessus du pot, visible de loin */
    const cols = [0xff3b3b, 0xff9a2a, 0xffe14a, 0x5fdc5a, 0x3aa8ff, 0xa45aff], beam = [];
    cols.forEach((c, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 4, 8, 1, true), new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: 0.45, depthWrite: false, fog: false})); m.position.y = 3 + i * 4; g.add(m); beam.push(m); });
    const glow = glowSprite(0xffe27a, 3); glow.position.y = 1; g.add(glow);
    g.userData.beam = beam; worldGroup.add(g);
    P.g = g; P.x = x; P.z = z; P.key = slotKey();
    P.it = {pos: new THREE.Vector3(x, 0, z), r: 2.6, label: '🌈 Ouvrir le pot d’or (touche E)', action: potOpen};
    interactables.push(P.it);
    toast('🌈 Un arc-en-ciel ! Il paraît qu’un pot d’or attend à son pied… Suis le rayon coloré !', '#ffe27a'); sfx('magic', 0.3);
  }
  function potOpen() {
    const o = st(), k = P.key; if (!k || o.done[k]) { potRemove(); return; }
    o.done[k] = 1; const keys = Object.keys(o.done); if (keys.length > 40) keys.slice(0, keys.length - 40).forEach(q => delete o.done[q]);
    const lv = S.level || 1, gold = Math.round(800 + lv * 90 + Math.random() * lv * 30);
    S.gold += gold; o.n++; o.gold += gold; let extra = '';
    if (Math.random() < 0.08) { eggGive(Object.keys(PET_UNI)[Math.floor(Math.random() * Object.keys(PET_UNI).length)], true); extra = ' · un œuf doré !'; }
    sparks(new THREE.Vector3(P.x, 0, P.z), 0xffd84a, 16, 1); dmgNum(new THREE.Vector3(P.x, 0, P.z), `+${fmt(gold)} $`, '#ffc933', 2.4);
    toast(`🌈 Pot d’or trouvé ! +${fmt(gold)} $${extra}`, '#ffd84a'); sfx('chest', 0.4);
    potRemove(); refreshHud(true); persist(); achCheck();
  }
  function rainbowOn() {
    if (!W || W.interior || voyage || typeof WX === 'undefined') return false;
    if (P.force > srvNow()) return true;
    return (WX.rbA || 0) > 0.06 && !!WX.rainbow && WX.rainbow.parent === worldGroup;
  }
  HOOK.tick.push(dt => {
    if (!S || !W) return;
    if (P.g && P.g.userData.beam) P.g.userData.beam.forEach((m, i) => { m.material.opacity = 0.3 + 0.2 * Math.sin(performance.now() / 300 + i); });
    P.t -= dt; if (P.t > 0) return; P.t = 0.5;
    const on = rainbowOn(), k = slotKey();
    if (on) P.grace = 20;
    else P.grace -= 0.5;
    if (on && !P.g && !st().done[k]) potMake();
    if (P.g && (P.grace <= 0 || (P.key !== k && !on))) { potRemove(); }
  });
  HOOK.world.push(() => { P.g = null; P.it = null; P.key = null; P.grace = 0; });

  PANELS.b081 = {
    title: () => '🌈 Arc-en-ciel',
    html: () => {
      const o = st();
      return item('Comment ça marche ?', 'Après une averse, un arc-en-ciel apparaît parfois. Regarde où il touche la terre : un pot d’or t’y attend sur la plage, sous un rayon coloré. Approche-toi et appuie sur E avant que l’arc-en-ciel ne disparaisse !')
        + item('En ce moment', P.g ? '🌈 Un pot d’or attend ! Suis le rayon coloré.' : rainbowOn() ? 'Un arc-en-ciel brille… tu as déjà trouvé son pot.' : 'Pas d’arc-en-ciel ici. Attends la fin d’une averse !')
        + item('Tes trouvailles', `${o.n} pot${o.n > 1 ? 's' : ''} d’or · ${fmt(o.gold)} $ en tout`);
    }
  };
  CMDS['/arcenciel'] = () => openPanel('b081');
  CMDS['/arcencielok'] = () => {
    if (!admin()) return;
    P.force = srvNow() + 60000; delete st().done[slotKey()]; potRemove(); P.t = 0;
    log('Admin : pot d’or posé pour 1 minute (sans arc-en-ciel s’il ne pleut pas).', '#c9bfff');
  };

  ACT_INFO['/arcenciel'] = ['aventure', '🌈 Arc-en-ciel', 'Après la pluie, un arc-en-ciel apparaît parfois : trouve le pot d’or posé à son pied, sur la plage, avant qu’il disparaisse.'];
  HELP_EXTRA.push('<div class="item"><b>🌈 Arc-en-ciel et pot d’or</b><small>Quand un arc-en-ciel apparaît (après une averse), un pot d’or se cache sur la plage, du côté où l’arc touche la terre. Un rayon coloré montre où il est. Appuie sur E pour l’ouvrir : beaucoup d’argent, et parfois un œuf doré ! Un pot par arc-en-ciel (/arcenciel).</small></div>');
  AIDE_EXTRA.push('🌈 Arc-en-ciel (/arcenciel) : après la pluie, trouve le pot d’or au pied de l’arc-en-ciel');
  ACTIVITIES.push(['🌈 Arc-en-ciel', '/arcenciel']);
  CMD_EXTRA.push(['Arc-en-ciel et pot d’or', '/arcenciel', false], ['Arc-en-ciel : poser un pot d’or tout de suite (test)', '/arcencielok', true]);
  ACH.push({id: 'b081_pots', name: 'Chasseur d’arc-en-ciel', what: 'pots d’or trouvés', t: [1, 10, 50], title: 'Chasseur d’arc-en-ciel', get: () => (S.b081 && S.b081.n) || 0});
})();
