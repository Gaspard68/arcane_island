/* Brouillon 013 : Radeau — construis un radeau avec du bois et navigue librement sur la mer autour de l'île */
(() => {
  'use strict';

  /* ---------- outils ---------- */
  const today = () => Math.floor(srvNow() / 864e5);
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const add = (m, x, y, z, parent) => { m.position.set(x, y, z); (parent || worldGroup).add(m); return m; };
  const lvl = () => Math.max(1, Math.min(400, (S && S.level) || 1));
  const giveGold = n => { S.gold = (S.gold || 0) + n; refreshHud(true); };
  const edge = (x, z) => { try { return edgeAt(x, z); } catch (e) { void e; } return R; };
  const seaHere = () => { try { return canSwim(); } catch (e) { void e; } return false; };
  const inWater = () => { try { return inSea(player.pos.x, player.pos.z); } catch (e) { void e; } return false; };

  const COST = 40, RAFT_TOP = -0.35, CRATES = 4;
  SAVE_MAPS.push('b013');
  const X = () => {
    if (!S.b013 || typeof S.b013 !== 'object') S.b013 = {built: false, n: 0};
    if (!S.b013.cr || typeof S.b013.cr !== 'object' || S.b013.cr.day !== today()) S.b013.cr = {day: today(), got: []};
    return S.b013;
  };

  /* ---------- le radeau ---------- */
  const RF = {on: false, col: null, g: null, offT: 0, it: null, crates: []};
  function raftModel() {
    const g = new THREE.Group();
    for (let i = -2; i <= 2; i++) { const l = add(CYL(0.28, 0.28, 3.2, 0x8a5a32, 7), i * 0.56, 0, 0, g); l.rotation.x = Math.PI / 2; }
    add(B(3, 0.12, 0.3, 0x6b4a2e), 0, 0.25, 1.1, g); add(B(3, 0.12, 0.3, 0x6b4a2e), 0, 0.25, -1.1, g);
    add(CYL(0.06, 0.06, 2.6, 0x6b4a2e, 5), 0, 1.5, -0.6, g);
    const sail = add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshLambertMaterial({color: 0xf4ecd8, side: THREE.DoubleSide})), 0, 1.8, -0.62, g);
    g.userData.sail = sail;
    return g;
  }
  function raftOn() {
    const o = X();
    if (!o.built) { toast(`Construis d’abord ton radeau (${COST} bois) : /radeau`, '#ff9a8b'); return; }
    if (!seaHere()) { toast('Pas de mer ici pour ton radeau.', '#ff9a8b'); return; }
    if (!inWater()) { toast('Va dans l’eau (au-delà de la plage) pour mettre ton radeau à l’eau.', '#ff9a8b'); return; }
    if (player.riding) { toast('Descends de ta monture d’abord !', '#ff9a8b'); return; }
    if (RF.on) return;
    RF.on = true; RF.offT = 0;
    RF.col = {x: player.pos.x, z: player.pos.z, r: 1.7, top: RAFT_TOP}; colliders.push(RF.col);
    RF.g = raftModel(); worldGroup.add(RF.g);
    player.jy = RAFT_TOP; player.vy = 0; player.diveY = null;
    sfx('splash'); toast('🛶 Ton radeau est à l’eau ! Navigue autour de l’île. (Alt ou ▼ pour plonger)', '#9fdcff');
    o.n = (o.n || 0) + 1; persist(); closePanel();
  }
  function raftOff(msg) {
    if (!RF.on) return;
    RF.on = false;
    const i = colliders.indexOf(RF.col); if (i >= 0) colliders.splice(i, 1); RF.col = null;
    if (RF.g && RF.g.parent) RF.g.parent.remove(RF.g); RF.g = null;
    if (msg) toast(msg, '#9fdcff');
  }
  HOOK.travel.push(() => { RF.on = false; RF.col = null; RF.g = null; RF.it = null; RF.crates = []; });
  HOOK.speed.push(() => (RF.on ? 1.5 : 1));

  /* E dans l'eau : monter sur le radeau / le ranger (l'action suit le joueur) */
  function setIt(want, label, action) {
    if (!want) { if (RF.it) { const j = interactables.indexOf(RF.it); if (j >= 0) interactables.splice(j, 1); RF.it = null; } return; }
    if (!RF.it || !interactables.includes(RF.it)) { RF.it = {pos: player.pos, r: 3, label, action}; interactables.push(RF.it); }
    RF.it.label = label; RF.it.action = action;
  }

  /* ---------- caisses flottantes du jour ---------- */
  HOOK.world.push(id => {
    if (!W || W.interior || !seaHere()) return;
    const o = X(), r = rng(strHash('b013:' + id + ':' + today()) % 2147483000 + 5);
    for (let i = 0; i < CRATES; i++) {
      const a = r() * Math.PI * 2, d = edge(Math.cos(a), Math.sin(a)) + 12 + r() * 20, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (o.cr.got.includes(id + ':' + i)) continue;
      const g = new THREE.Group(); g.position.set(x, -0.75, z); worldGroup.add(g);
      add(B(1.1, 0.8, 1.1, 0xa0703c), 0, 0, 0, g); add(B(1.15, 0.12, 1.15, 0x6b4a2e), 0, 0.3, 0, g);
      const gl = add(glowSprite(0xffe27a, 2.2), 0, 0.9, 0, g);
      animated.push(t => { g.position.y = -0.75 + Math.sin(t * 1.6 + i) * 0.12; g.rotation.y = Math.sin(t * 0.4 + i) * 0.4; gl.scale.setScalar(2 + Math.sin(t * 3 + i) * 0.4); });
      RF.crates.push({g, x, z, key: id + ':' + i});
    }
  });
  function crateTick() {
    if (!RF.crates.length) return;
    for (const c of RF.crates) {
      if (!c.g.parent || Math.hypot(player.pos.x - c.x, player.pos.z - c.z) > 2.4) continue;
      const o = X(); c.g.parent.remove(c.g); o.cr.got.push(c.key);
      const wood = 3 + Math.floor(Math.random() * 4), gold = 400 + lvl() * 40;
      S.res.bois = (S.res.bois || 0) + wood; giveGold(gold); sfx('chest');
      toast(`📦 Caisse repêchée : +${wood} bois · +${fmt(gold)} $`, '#ffd84a');
      o.crN = (o.crN || 0) + 1; persist(); achCheck();
    }
  }

  function raftTick(dt) {
    const o = X();
    if (RF.on) {
      if (!inWater()) { RF.offT += dt; if (RF.offT > 0.3) raftOff('🛶 Tu arrives sur la plage : ton radeau est rangé.'); }
      else RF.offT = 0;
      const dn = (typeof keys !== 'undefined' && keys['alt']) || (typeof FLY_DOWN !== 'undefined' && FLY_DOWN);
      if (dn && RF.on) { raftOff('🛶 Tu plonges du radeau ! (il est rangé)'); return; }
      if (player.riding || player.soar) { raftOff(); return; }
      if (RF.on) {
        RF.col.x = player.pos.x; RF.col.z = player.pos.z; player.diveY = null;
        if (RF.g) { RF.g.position.set(player.pos.x, -0.72 + Math.sin(time * 1.8) * 0.06, player.pos.z); RF.g.rotation.y += (player.rot - RF.g.rotation.y) * Math.min(1, dt * 3); RF.g.rotation.z = Math.sin(time * 1.3) * 0.04; }
        setIt(true, 'Ranger le radeau et nager (E)', () => raftOff('🛶 Radeau rangé.'));
      }
    } else setIt(o.built && player.swim && !player.riding && seaHere(), 'Monter sur ton radeau (E)', raftOn);
    crateTick();
  }
  HOOK.tick.push(dt => { if (S && W) raftTick(dt || 0.016); });

  /* ---------- fenêtre ---------- */
  PANELS.b013 = {title: () => '🛶 Radeau', html: () => {
    const o = X(), bois = (S.res && S.res.bois) || 0;
    let h = '<div class="item"><b>Ton radeau</b><small>Construis un radeau avec du bois, puis va dans l’eau et appuie sur E pour monter dessus. Tu navigues plus vite qu’en nageant, tout autour de l’île. Arrive sur la plage pour le ranger. Repêche les caisses flottantes (4 par île et par jour) : du bois et de l’argent !</small></div>';
    if (!o.built) h += `<div class="item"><b>🪵 Construire le radeau</b><small>Il faut ${COST} bois (tu en as ${fmt(bois)}).</small><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn green" data-act="b013_build">Construire (${COST} bois)</button></div></div>`;
    else h += `<div class="item"><b>✅ Radeau construit</b><small>Sorties en mer : ${fmt(o.n || 0)} · Caisses repêchées : ${fmt(o.crN || 0)}</small><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn" data-act="b013_go">${RF.on ? 'Ranger le radeau' : 'Mettre à l’eau'}</button></div></div>`;
    return h;
  }};
  ACTS.b013_build = () => {
    const o = X(); if (o.built) return;
    if (((S.res && S.res.bois) || 0) < COST) { sfx('error'); toast(`Il te faut ${COST} bois. Coupe des arbres !`, '#ff9a8b'); return; }
    S.res.bois -= COST; o.built = true; sfx('item'); toast('🛶 Ton radeau est prêt ! Va dans l’eau et appuie sur E.', '#9fdcff');
    persist(); renderPanel();
  };
  ACTS.b013_go = () => { if (RF.on) { raftOff('🛶 Radeau rangé.'); renderPanel(); } else raftOn(); };
  CMDS['/radeau'] = () => openPanel('b013');
  CMDS['/radeauok'] = () => {
    if (!admin()) return;
    const o = X(); o.built = true; o.cr = {day: today(), got: []}; persist();
    if (!seaHere()) { log('Radeau donné. Va sur une île avec de la mer pour le tester.', '#9fdcff'); return; }
    const a = Math.atan2(player.pos.z, player.pos.x), d = edge(player.pos.x, player.pos.z) + 8;
    player.pos.set(Math.cos(a) * d, 0, Math.sin(a) * d); player.jy = RAFT_TOP; player.vy = 0;
    setTimeout(raftOn, 60);
  };

  ACT_INFO['/radeau'] = ['aventure', '🛶 Radeau', 'Construis un radeau avec 40 bois et navigue sur la mer autour des îles, plus vite qu’à la nage. Repêche les caisses flottantes du jour.'];
  ACTIVITIES.push(['🛶 Radeau', '/radeau']);
  HELP_EXTRA.push('<div class="item"><b>🛶 Radeau</b><small>Tape /radeau et construis ton radeau avec 40 bois. Ensuite, va dans la mer et appuie sur E : tu montes dessus et tu navigues plus vite qu’en nageant. Alt (▼) pour plonger, E pour le ranger, et il se range tout seul quand tu arrives sur la plage. Chaque jour, 4 caisses flottent autour de chaque île : bois et argent.</small></div>');
  AIDE_EXTRA.push('🛶 Radeau (/radeau) : 40 bois pour naviguer autour des îles et repêcher des caisses');
  CMD_EXTRA.push(['Radeau', '/radeau', false], ['Radeau : donné + mis à l’eau (test)', '/radeauok', true]);
  ACH.push({id: 'b013_caisses', name: 'Marin', what: 'caisses repêchées', t: [1, 20, 100], title: 'Capitaine du radeau', get: () => (S && S.b013 ? S.b013.crN || 0 : 0)});
})();
