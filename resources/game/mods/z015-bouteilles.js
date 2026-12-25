/* Brouillon 015 : Bouteilles à la mer — une bouteille échouée sur la plage, avec un message et un indice vers un trésor caché */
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
  const okWorld = id => { const w = WORLDS[id]; return !!w && !w.interior && !w.builder && !w.arena && !w.tower && !w.boss && (!!w.hub || !!w.depart || (Array.isArray(w.enemies) && !!w.lvl)); };
  const clearAt = (x, z, rad) => !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + rad)
    && !interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < rad + 2);

  SAVE_MAPS.push('b015');
  const X = () => {
    if (!S.b015 || typeof S.b015 !== 'object') S.b015 = {n: 0, read: {}};
    if (!S.b015.read || typeof S.b015.read !== 'object') S.b015.read = {};
    return S.b015;
  };
  /* état du jour pour une île : 0 = pas lue, 1 = lue (trésor à trouver), 2 = trésor trouvé */
  const st = id => { const v = X().read[id]; return v && v.day === today() ? v.s : 0; };
  const setSt = (id, s) => { X().read[id] = {day: today(), s}; };

  const FROM = ['un vieux pirate', 'une sirène', 'un naufragé', 'un capitaine perdu', 'une petite fille de l’Île de départ', 'un perroquet qui sait écrire'];
  const MSG = [
    'J’ai caché mon trésor ici avant que mon bateau coule. Je n’ai jamais pu revenir le chercher…',
    'Si tu lis ce message, tu as de la chance : j’ai enterré quelque chose de précieux sur cette île !',
    'Les monstres m’ont fait fuir, mais mon coffre est encore là. Il est à toi si tu le trouves.',
    'Mon grand-père m’a dit qu’un trésor dort sous le sable de cette île. Moi, je n’ai pas trouvé. Et toi ?',
    'Coucou ! J’ai laissé un cadeau pour la personne qui trouvera cette bouteille. Bonne chasse !'
  ];
  const DIRS = [['à l’est', 0], ['au sud-est', 1], ['au sud', 2], ['au sud-ouest', 3], ['à l’ouest', 4], ['au nord-ouest', 5], ['au nord', 6], ['au nord-est', 7]];
  /* dans le jeu : le nord est vers -z, l'est vers +x */
  const dirName = (x, z) => { const a = Math.atan2(z, x), k = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8; return DIRS[k][0]; };
  const distName = (x, z) => { const u = Math.hypot(x, z) / Math.max(1, edge(x, z)); return u < 0.35 ? 'pas loin du centre' : u < 0.7 ? 'à mi-chemin entre le centre et la plage' : 'près de la plage'; };

  const BT = {bottle: null, spot: null, it: null, hintT: 0, text: ''};
  HOOK.travel.push(() => { BT.bottle = null; BT.bit = null; BT.spot = null; BT.it = null; BT.text = ''; });

  HOOK.world.push(id => {
    if (!W || !okWorld(id) || !seaHere()) return;
    const r = rng(strHash('b015:' + id + ':' + today()) % 2147483000 + 13);
    /* la bouteille, sur la plage */
    let bx = 0, bz = 0;
    for (let k = 0; k < 20; k++) { const a = r() * Math.PI * 2, d = edge(Math.cos(a), Math.sin(a)) + 2; bx = Math.cos(a) * d; bz = Math.sin(a) * d; if (!(bz > R - 6 && Math.abs(bx) < 8) && clearAt(bx, bz, 1)) break; }
    /* le trésor caché, sur l'île */
    let tx = 0, tz = 0;
    for (let k = 0; k < 40; k++) { const a = r() * Math.PI * 2, d = 8 + r() * Math.max(4, R * 0.75); tx = Math.cos(a) * d; tz = Math.sin(a) * d; if (Math.hypot(tx, tz) < edge(tx, tz) - 5 && clearAt(tx, tz, 1.5)) break; }
    BT.spot = {x: tx, z: tz};
    BT.text = `<div class="item" style="background:#f4ecd8;color:#4a3a28"><small><i>Message de ${FROM[Math.floor(r() * FROM.length)]} :</i></small><br>« ${MSG[Math.floor(r() * MSG.length)]} »<br><br><b>Indice : le trésor est ${dirName(tx, tz)} de l’île, ${distName(tx, tz)}.</b><br><small>Cherche les étincelles sur le sol, puis creuse (E).</small></div>`;
    if (st(id) === 0) {
      const g = new THREE.Group(); g.position.set(bx, -0.05, bz); worldGroup.add(g);
      const b = add(CYL(0.18, 0.22, 0.8, 0x7fc8a9, 8), 0, 0.2, 0, g); b.rotation.z = Math.PI / 2; b.material.transparent = true; b.material.opacity = 0.8;
      add(CYL(0.09, 0.09, 0.2, 0x8b5a2b, 6), 0.5, 0.2, 0, g).rotation.z = Math.PI / 2;
      add(CYL(0.12, 0.12, 0.5, 0xf4ecd8, 6), 0, 0.2, 0, g).rotation.z = Math.PI / 2; nd(g, 'bouteille');
      const gl = add(glowSprite(0xbff6ff, 1.8), 0, 0.6, 0, g);
      animated.push(t => { g.rotation.y = Math.sin(t * 0.7) * 0.3; gl.scale.setScalar(1.5 + Math.sin(t * 3) * 0.4); });
      BT.bottle = g;
      BT.bit = {pos: V3(bx, 0, bz), r: 2.2, secret: true, done: () => st(id) !== 0, label: 'Ramasser la bouteille (E)', action: () => readBottle(id)};
      interactables.push(BT.bit);
    }
    if (st(id) === 1) addDig(id);
  });

  function addDig(id) {
    if (BT.it || !BT.spot) return;
    BT.it = {pos: V3(BT.spot.x, 0, BT.spot.z), r: 2.4, secret: true, done: () => st(id) === 2, label: 'Creuser ici : trésor de la bouteille (E)', action: () => dig(id)};
    interactables.push(BT.it);
  }
  function readBottle(id) {
    if (st(id) !== 0) return;
    setSt(id, 1); persist(); sfx('open');
    if (BT.bottle && BT.bottle.parent) BT.bottle.parent.remove(BT.bottle);
    const j = interactables.indexOf(BT.bit); if (j >= 0) interactables.splice(j, 1); BT.bit = null;
    addDig(id); openPanel('b015');
  }
  function dig(id) {
    if (st(id) !== 1) return;
    setSt(id, 2); const o = X(); o.n = (o.n || 0) + 1;
    const gold = 1500 + lvl() * 120, xp = 40 + lvl() * 15; giveGold(gold); gainXp(xp);
    let extra = ''; if (Math.random() < 0.4) { S.inv.potion = (S.inv.potion || 0) + 2; extra = ' · +2 potions'; }
    sfx('chest'); sparks(V3(BT.spot.x, hAt(BT.spot.x, BT.spot.z) + 0.5, BT.spot.z), 0xffd84a, 18, 0.3); puff(BT.spot.x, BT.spot.z, 0xcfc2a8);
    toast(`🍾 Trésor de la bouteille : +${fmt(gold)} $ · +${fmt(xp)} XP${extra}`, '#ffd84a');
    const j = interactables.indexOf(BT.it); if (j >= 0) interactables.splice(j, 1); BT.it = null;
    persist(); achCheck();
  }
  HOOK.tick.push(dt => {
    if (!S || !W || !BT.it || !BT.spot) return;
    BT.hintT -= dt || 0.016; if (BT.hintT > 0) return; BT.hintT = 0.6;
    if (Math.hypot(player.pos.x - BT.spot.x, player.pos.z - BT.spot.z) < 10) sparks(V3(BT.spot.x, hAt(BT.spot.x, BT.spot.z) + 0.3, BT.spot.z), 0xffe27a, 4, 0.6);
  });

  /* ---------- fenêtre ---------- */
  PANELS.b015 = {title: () => '🍾 Bouteilles à la mer', html: () => {
    const o = X(), s = st(worldId);
    let h = '<div class="item"><b>Des messages venus de la mer</b><small>Chaque jour, une bouteille s’échoue sur la plage de chaque île. Ramasse-la (E) pour lire son message : il y a un indice qui dit où un trésor est enterré. Va à cet endroit, cherche les étincelles et creuse (E).</small></div>';
    if (s === 1 && BT.text) h += BT.text;
    else if (s === 2) h += '<div class="item"><small>✅ Tu as déjà trouvé le trésor de la bouteille de cette île aujourd’hui.</small></div>';
    else if (BT.spot) h += '<div class="item"><small>🔎 Une bouteille t’attend quelque part sur la plage de cette île.</small></div>';
    else h += '<div class="item"><small>Pas de bouteille ici. Va sur une île entourée d’eau.</small></div>';
    h += `<div class="item"><small>Trésors de bouteilles trouvés : ${fmt(o.n || 0)}</small></div>`;
    return h;
  }};
  CMDS['/bouteilles'] = () => openPanel('b015');
  CMDS['/bouteillesok'] = () => {
    if (!admin()) return;
    if (!BT.spot) { log('Pas de bouteille ici.', '#ff9a8b'); return; }
    setSt(worldId, 1); persist();
    if (BT.bottle && BT.bottle.parent) BT.bottle.parent.remove(BT.bottle);
    { const j = interactables.indexOf(BT.bit); if (j >= 0) interactables.splice(j, 1); BT.bit = null; }
    addDig(worldId); player.pos.set(BT.spot.x + 1.5, 0, BT.spot.z); player.jy = hAt(player.pos.x, player.pos.z); player.vy = 0;
    log('Bouteille lue : tu es à côté du trésor.', '#9fdcff');
  };

  ACT_INFO['/bouteilles'] = ['aventure', '🍾 Bouteilles à la mer', 'Une bouteille s’échoue chaque jour sur la plage de chaque île. Son message dit où un trésor est enterré : va le creuser !'];
  ACTIVITIES.push(['🍾 Bouteilles à la mer', '/bouteilles']);
  HELP_EXTRA.push('<div class="item"><b>🍾 Bouteilles à la mer</b><small>Chaque jour, une bouteille s’échoue sur la plage de chaque île (îles principales et îles de combat). Ramasse-la avec E et lis le message : l’indice dit dans quelle direction est le trésor (nord, sud-est…) et s’il est près du centre ou de la plage. Le nord est en haut de la carte. Cherche les étincelles sur le sol et creuse (E).</small></div>');
  AIDE_EXTRA.push('🍾 Bouteilles à la mer (/bouteilles) : un message sur la plage, un indice, un trésor à creuser');
  CMD_EXTRA.push(['Bouteilles à la mer', '/bouteilles', false], ['Bouteille : lue + aller au trésor (test)', '/bouteillesok', true]);
  ACH.push({id: 'b015_bouteilles', name: 'Lecteur de bouteilles', what: 'trésors de bouteilles trouvés', t: [1, 15, 80], title: 'Chasseur d’épaves', get: () => (S && S.b015 ? S.b015.n || 0 : 0)});
})();
