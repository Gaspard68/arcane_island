/* Brouillon 83 : Marchand ambulant (/ambulant)
   Toutes les 50 minutes, le marchand ambulant s'installe 7 minutes sur une île (la même pour tous : calculé avec srvNow()).
   Il vend 3 objets rares tirés au sort pour sa visite (les mêmes pour tous), chacun achetable une fois par visite.
   Pas besoin du serveur : chaque joueur achète pour lui. */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const st = () => { S.b083 = Object.assign({buys: 0, bought: {}, xpUntil: 0, goldUntil: 0, luckUntil: 0}, S.b083 || {}); return S.b083; };
  SAVE_MAPS.push('b083');
  const SLOT = 50 * 60000, DUR = 7 * 60000, OFF = 20 * 60000;
  const ISLES = ['ile_depart', 'hub_origine', 'commerce', 'hub_desert', 'hub_glace', 'hub_jungle', 'hub_sucre'];
  const M = {force: null, npc: null, it: null, label: null, vid: null, t: 0, warned: null};
  const price = base => Math.round(base * (1 + (S.level || 1) * 0.06) / 100) * 100;

  /* objets : chacun a un prix de base (ajusté à ton niveau) et une fonction qui le donne */
  const GOODS = {
    oeuf: {n: '🥚 Œuf doré mystère', d: 'Un œuf doré d’un univers au hasard', p: 6000, give: () => { const u = Object.keys(PET_UNI); eggGive(u[Math.floor(Math.random() * u.length)], true); }},
    potions: {n: '🧪 Grand sac de potions', d: '15 potions de vie et 8 de mana', p: 2500, give: () => { S.inv.potion = (S.inv.potion || 0) + 15; S.inv.mpotion = (S.inv.mpotion || 0) + 8; renderHotbar(); }},
    sablier: {n: '⏳ Sablier du savoir', d: 'XP des monstres ×2 pendant 15 minutes', p: 4000, give: () => { st().xpUntil = srvNow() + 15 * 60000; }},
    trefle: {n: '🍀 Trèfle à quatre feuilles', d: 'Or des monstres +60 % pendant 15 minutes', p: 4000, give: () => { st().goldUntil = srvNow() + 15 * 60000; }},
    plume: {n: '🪶 Plume de chance', d: 'Minerais récoltés ×2 pendant 15 minutes', p: 3500, give: () => { st().luckUntil = srvNow() + 15 * 60000; }},
    coffre: {n: '🎁 Coffre surprise', d: 'Entre 0,5 et 3 fois son prix en argent !', p: 5000, give: () => { const g = Math.round(price(5000) * (0.5 + Math.random() * 2.5)); S.gold += g; toast(`🎁 Le coffre contenait ${fmt(g)} $ !`, '#ffd84a'); }}
  };
  HOOK.xp.push(() => (S && S.b083 && S.b083.xpUntil > srvNow() ? 2 : 1));
  HOOK.gold.push(() => (S && S.b083 && S.b083.goldUntil > srvNow() ? 1.6 : 1));
  HOOK.ore.push(() => (S && S.b083 && S.b083.luckUntil > srvNow() ? 2 : 1));

  function visit(n) {
    const h = strHash('b083:' + n), isles = ISLES.filter(id => WORLDS[id]), ks = Object.keys(GOODS), r = rng(h % 2147483000 + 7), pick = [];
    while (pick.length < 3 && pick.length < ks.length) { const k = ks[Math.floor(r() * ks.length)]; if (!pick.includes(k)) pick.push(k); }
    return {id: 'v' + n, w: isles[h % isles.length], start: n * SLOT + OFF, goods: pick};
  }
  function current() {
    const now = srvNow(); if (M.force && now < M.force.start + DUR) return M.force;
    const v = visit(Math.floor(now / SLOT)); return now >= v.start && now < v.start + DUR ? v : null;
  }
  function next() { const now = srvNow(), n = Math.floor(now / SLOT), v = visit(n); return v.start + DUR > now ? v : visit(n + 1); }

  function npcRemove() {
    if (M.npc && M.npc.parent) M.npc.parent.remove(M.npc);
    if (M.it) { const i = interactables.indexOf(M.it); if (i >= 0) interactables.splice(i, 1); }
    if (M.col) { const i = colliders.indexOf(M.col); if (i >= 0) colliders.splice(i, 1); }
    if (M.label) { M.label.el.remove(); const i = labels.indexOf(M.label); if (i >= 0) labels.splice(i, 1); }
    M.npc = M.it = M.label = M.col = null; M.vid = null;
  }
  function npcMake(v) {
    npcRemove();
    const a = (strHash('b083pos:' + v.id) % 628) / 100, d = Math.min(R * 0.55, 18), x = Math.cos(a) * d, z = Math.sin(a) * d;
    const h = makeHumanoid({skin: 0xe0b48a, shirt: 0x7b3fbf, pants: 0x3a2a20, hair: 0x2a1a10, hat: 0x5a2a8a});
    const g = new THREE.Group(); g.add(h.g); g.position.set(x, hAt(x, z), z); g.lookAt(0, g.position.y, 0);
    const cart = B(2.2, 0.9, 1.3, 0x9b6a3e); cart.position.set(-1.8, 0.7, 0); g.add(cart);
    const roof = B(2.5, 0.12, 1.6, 0xffc933); roof.position.set(-1.8, 2.2, 0); g.add(roof);
    [-1, 1].forEach(s => { const pole = B(0.1, 1.4, 0.1, 0x6b4a2e); pole.position.set(-1.8 + s * 1.1, 1.5, 0.7); g.add(pole); });
    [-1, 1].forEach(s => { const wh = CYL(0.45, 0.45, 0.15, 0x3a2a20, 12); wh.rotation.x = Math.PI / 2; wh.position.set(-1.8 + s * 0.7, 0.4, 0.72); g.add(wh); });
    const glow = glowSprite(0xc9a0ff, 3); glow.position.y = 2.2; g.add(glow);
    worldGroup.add(g); M.npc = g; M.vid = v.id;
    M.col = {x, z, r: 0.7}; colliders.push(M.col);
    M.label = addLabel(h.g, 3.4, '🧳 Marchand ambulant', 'npc');
    M.it = {pos: new THREE.Vector3(x, 0, z), r: 3.4, label: '🧳 Parler au marchand ambulant (touche E)', action: () => openPanel('b083')};
    interactables.push(M.it);
  }
  function buy(k) {
    const v = current(), o = st(), G = GOODS[k];
    if (!v || !G || !v.goods.includes(k)) { toast('Le marchand est parti…', '#ff9a8b'); return; }
    if (v.w !== worldId || !M.npc || Math.hypot(player.pos.x - M.it.pos.x, player.pos.z - M.it.pos.z) > 8) { toast('Approche-toi du marchand pour acheter', '#ff9a8b'); return; }
    if (o.bought[v.id + ':' + k]) { toast('Tu as déjà acheté cet objet à cette visite', '#ff9a8b'); return; }
    const p = price(G.p); if (S.gold < p) { toast(`Il te faut ${fmt(p)} $`, '#ff9a8b'); sfx('error', 0.2); return; }
    S.gold -= p; o.bought[v.id + ':' + k] = 1; o.buys++;
    const ks = Object.keys(o.bought); if (ks.length > 30) ks.slice(0, ks.length - 30).forEach(q => delete o.bought[q]);
    G.give(); toast(`🧳 Acheté : ${G.n}`, '#c9a0ff'); sfx('coin', 0.3);
    refreshHud(true); persist(); achCheck(); renderPanel();
  }
  ACTS.b083_buy = b => buy(b.dataset.k);

  HOOK.tick.push(dt => {
    if (!S || !W) return;
    M.t -= dt; if (M.t > 0) return; M.t = 1;
    const v = current(), here = v && v.w === worldId && !voyage;
    if (here && (!M.npc || M.npc.parent !== worldGroup || M.vid !== v.id)) { npcMake(v); toast('🧳 Le marchand ambulant est ici ! Va vite le voir (/ambulant)', '#c9a0ff'); sfx('open', 0.3); }
    if (!here && M.npc) { if (M.npc.parent === worldGroup) toast('🧳 Le marchand ambulant remballe et s’en va…', '#c9a0ff'); npcRemove(); }
    if (v && M.warned !== v.id && !here) { M.warned = v.id; toast(`🧳 Le marchand ambulant vient d’arriver : ${WORLDS[v.w].name}, pendant 7 minutes !`, '#c9a0ff'); }
    if (panelOpen === 'b083') renderPanel();
  });
  HOOK.world.push(() => { M.npc = M.it = M.label = M.col = null; M.vid = null; M.t = 0; });

  PANELS.b083 = {
    title: () => '🧳 Marchand ambulant',
    html: () => {
      const v = current(), now = srvNow(), o = st();
      let h = item('Comment ça marche ?', 'Le marchand ambulant passe toutes les 50 minutes sur une île, pendant 7 minutes seulement. Il vend 3 objets rares, différents à chaque visite. Va le voir et appuie sur E !');
      if (!v) { const n = next(); return h + item('Prochaine visite', `${WORLDS[n.w].name} · dans ${mmss((n.start - now) / 1000)}`); }
      h += item(`Il est sur : ${WORLDS[v.w].name}`, `Il repart dans ${mmss((v.start + DUR - now) / 1000)}${v.w === worldId ? '' : ' · va sur cette île pour acheter'}`);
      v.goods.forEach(k => {
        const G = GOODS[k], done = o.bought[v.id + ':' + k];
        h += `<div class="item"><b>${G.n} · ${fmt(price(G.p))} $</b><small>${G.d}</small>${done ? '<small>✅ Acheté</small>' : `<button class="btn green" data-act="b083_buy" data-k="${k}">Acheter</button>`}</div>`;
      });
      const bf = [];
      if (o.xpUntil > now) bf.push(`⏳ XP ×2 (${mmss((o.xpUntil - now) / 1000)})`);
      if (o.goldUntil > now) bf.push(`🍀 Or +60 % (${mmss((o.goldUntil - now) / 1000)})`);
      if (o.luckUntil > now) bf.push(`🪶 Minerais ×2 (${mmss((o.luckUntil - now) / 1000)})`);
      return h + (bf.length ? item('Tes bonus', bf.join(' · ')) : '');
    }
  };
  CMDS['/ambulant'] = () => openPanel('b083');
  CMDS['/ambulantvite'] = () => {
    if (!admin()) return;
    const v = visit(Math.floor(Math.random() * 1e6)); v.w = worldId; v.start = srvNow(); v.id = 'test' + Date.now(); M.force = v; M.t = 0;
    log('Admin : le marchand ambulant arrive ici pour 7 minutes (pour toi seul).', '#c9bfff');
  };

  ACT_INFO['/ambulant'] = ['argent', '🧳 Marchand ambulant', 'Toutes les 50 minutes, un marchand rare passe 7 minutes sur une île avec 3 objets uniques (œuf doré, bonus d’XP, trèfle…).'];
  HELP_EXTRA.push('<div class="item"><b>🧳 Marchand ambulant</b><small>Toutes les 50 minutes, le marchand ambulant s’installe 7 minutes sur une île (un message te dit laquelle). Il vend 3 objets rares, différents à chaque visite : œuf doré, sablier (XP ×2), trèfle (plus d’or), plume (plus de minerais), coffre surprise… Chacun s’achète une fois par visite. /ambulant dit où et quand il passe.</small></div>');
  AIDE_EXTRA.push('🧳 Marchand ambulant (/ambulant) : 7 minutes toutes les 50 minutes, objets rares');
  ACTIVITIES.push(['🧳 Marchand ambulant', '/ambulant']);
  CMD_EXTRA.push(['Marchand ambulant (où et quand)', '/ambulant', false], ['Marchand ambulant : le faire venir ici (test)', '/ambulantvite', true]);
  ACH.push({id: 'b083_client', name: 'Client du marchand', what: 'objets achetés au marchand ambulant', t: [1, 10, 40], title: 'Ami du marchand', get: () => (S.b083 && S.b083.buys) || 0});
})();
