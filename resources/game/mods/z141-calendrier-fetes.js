/* ===== Fêtes du calendrier : calendrier de l'Avent (/avent), poisson d'avril (1er avril), 14 juillet (bal et feu d'artifice à 22 h) ===== */
(() => {
  'use strict';
  const K = window.K2, {item, btn, row} = K;

  /* ================= Calendrier de l'Avent : 24 portes en décembre, une par jour, la grande surprise le 24 ================= */
  const AV = () => { const d = K.data('avent', {y: 0, open: {}}), y = K.paris().getUTCFullYear(); if (d.y !== y) { d.y = y; d.open = {}; } return d; };
  const lvGold = k => Math.round((500 + (S.level || 1) * 60) * k);
  const potions = n => { S.inv.potion = (S.inv.potion || 0) + n; renderHotbar(); return `${n} 🧪 potions`; };
  const mpotions = n => { S.inv.mpotion = (S.inv.mpotion || 0) + n; renderHotbar(); return `${n} 🔷 potions de mana`; };
  const gold = k => { const g = lvGold(k); S.gold += g; return `${fmt(g)} $`; };
  const ore = n => { const L = Object.keys(ORES), k = L[strHash('avent' + K.ymd()) % L.length]; S.ores[k] = (S.ores[k] || 0) + n; return `${n} ${ORES[k].name}`; };
  const elixir = n => { const L = Object.keys(ELIXIRS), k = L[strHash('elx' + K.ymd()) % L.length]; GIFT_KINDS.elixir.give(k, n); return `${n} × ${ELIXIRS[k].name}`; };
  const xp = k => { const x = Math.round(xpNeed() * k); gainXp(x); return `${fmt(x)} points d’expérience`; };
  const egg = g => { const us = Object.keys(PET_UNI); if ((S.eggs || []).length >= 9) return gold(g ? 20 : 6); eggGive(us[strHash('oeuf' + K.ymd()) % us.length], g); return g ? '🥚 un œuf doré' : '🥚 un œuf'; };
  const GIFTS = [() => gold(1), () => potions(3), () => ore(10), () => mpotions(3), () => xp(0.3), () => egg(false), () => gold(2), () => elixir(1), () => potions(5), () => ore(20), () => gold(3), () => egg(false),
    () => xp(0.5), () => mpotions(6), () => elixir(2), () => gold(4), () => ore(30), () => potions(8), () => egg(false), () => gold(5), () => xp(0.8), () => elixir(3), () => gold(6),
    () => [gold(25), potions(10), egg(true), xp(1)].join(' · ')];
  const inAvent = () => { const p = K.paris(); return p.getUTCMonth() === 11 ? p.getUTCDate() : 0; };
  PANELS.k2_avent = {
    title: () => '🎄 Calendrier de l’Avent',
    html: () => {
      const day = inAvent(), d = AV(), n = Object.keys(d.open).length;
      let h = item('24 portes en décembre', 'Chaque jour de décembre, une nouvelle porte s’ouvre avec un cadeau. Tu as raté un jour ? Tu peux encore ouvrir la porte jusqu’au 31 décembre. Et le 24, c’est la <b>grande surprise</b> !');
      if (!day) return h + item('Rendez-vous en décembre', 'Le calendrier commence le 1er décembre.');
      h += '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(72px,1fr));gap:8px;margin-top:6px">';
      for (let k = 0; k < 24; k++) { const i = (k * 7 + 3) % 24 + 1, op = d.open[i], can = !op && i <= day; h += `<button class="btn ${op ? 'alt' : can ? 'green' : ''}" data-act="k2_avent" data-k="${i}" ${can ? '' : 'disabled'} style="min-height:${i === 24 ? 84 : 64}px;font-size:20px;flex-direction:column">${op ? '✅' : can ? '🎁' : i === 24 ? '🌟' : '🚪'}<br>${i}</button>`; }
      return h + `</div><small>${n} / 24 portes ouvertes</small>`;
    }
  };
  ACTS.k2_avent = b => {
    const i = +b.dataset.k, d = AV(), day = inAvent(); if (!day || i > day || d.open[i] || !GIFTS[i - 1]) return;
    d.open[i] = 1; const t = GIFTS[i - 1](); sfx(i === 24 ? 'level' : 'chest', 0.3); toast(`🎁 Porte ${i} : ${t} !`, '#ffc933'); if (i === 24) { for (let k = 0; k < 5; k++) setTimeout(() => { if (window.fwLaunch && W && !W.interior) window.fwLaunch(player.pos.x + (k - 2) * 5, player.pos.z - 10, k * 991 + 7); }, k * 500); }
    K.save(); renderPanel();
  };
  let avToldAt = '';
  const aventTell = () => { const i = inAvent(); if (i && i <= 24 && !AV().open[i] && avToldAt !== K.ymd()) { avToldAt = K.ymd(); toast(`🎄 La porte ${i} du calendrier de l’Avent t’attend ! (/avent)`, '#7ee0a1'); } };
  K.add({cmd: '/avent', panel: 'k2_avent', cat: 'aventure', title: '🎄 Calendrier de l’Avent', desc: 'En décembre, une porte à ouvrir chaque jour, et une grande surprise le 24.'});

  /* ================= Poisson d'avril ================= */
  const april = () => { const p = K.paris(); return p.getUTCMonth() === 3 && p.getUTCDate() === 1; };
  const FI = {on: null, until: 0, mobs: new Map()};
  const fishMesh = () => { const g = new THREE.Group(), b = B(0.5, 0.75, 0.06, 0x6fc3ff), t = B(0.42, 0.22, 0.06, 0x3a8dff), e = B(0.09, 0.09, 0.08, 0x1d1d28); t.position.y = -0.46; e.position.set(0.1, 0.2, 0.01); g.add(b, t, e); g.position.set(0, 1.25, -0.36); g.rotation.z = 0.25; return g; };
  const stick = (host, scale) => { const m = fishMesh(); if (scale) { m.scale.setScalar(scale); } host.add(m); return m; };
  function gotFish(from) { if (!FI.on) FI.on = stick(P.g); FI.until = performance.now() + 120000; toast(`🐟 Poisson d’avril ! ${from} t’a collé un poisson dans le dos !`, '#6fc3ff'); sfx('splash', 0.2); }
  function putFish() {
    if (!april()) { K.bad('Les poissons d’avril, c’est le 1er avril !'); return; }
    let R1 = null, bd = 3.2; if (MP.on) MP.remotes.forEach((r, id) => { const d = Math.hypot(r.x - player.pos.x, r.z - player.pos.z); if (d < bd) { bd = d; R1 = {id, r}; } });
    if (R1) { mpFx({k: 'k2fish', to: R1.id}); fishDone(R1.r.p ? R1.r.p.pseudo : 'un joueur'); return; }
    let e1 = null; bd = 4.5; for (const e of enemies) { if (e.dead || FI.mobs.has(e)) continue; const d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z); if (d < bd) { bd = d; e1 = e; } }
    if (!e1) { K.bad('Approche-toi (dans le dos) d’un joueur ou d’un monstre'); return; }
    const m = stick(e1.g, 0.9); m.position.set(0, e1.def.h * 0.55, -0.55); FI.mobs.set(e1, m); fishDone(e1.def.name);
  }
  function fishDone(who) { const d = K.data('poisson', {n: 0}); d.n++; toast(`🐟 Poisson collé dans le dos : ${who} !`, '#6fc3ff'); sfx('item', 0.2); if (K.daily('poisson', 10)) S.gold += 200; K.save(); }
  const origFx = mpFxIn;
  mpFxIn = function (id, d) { if (d && d.k === 'k2fish' && d.to === MP.me) { const r = MP.remotes.get(id); if (r && d.i > (r.fxSeen || 0)) { r.fxSeen = d.i; if (april()) gotFish(r.p ? r.p.pseudo : 'Quelqu’un'); } return; } origFx(id, d); };
  HOOK.state.push(st => { if (FI.on) st.k2f = 1; });
  HOOK.remote.push((Rm, p) => { if (!Rm || !Rm.h) return; const want = !!p.k2f; if (want && (!Rm.k2f || Rm.k2f.parent !== Rm.h.g)) Rm.k2f = stick(Rm.h.g); else if (!want && Rm.k2f) { if (Rm.k2f.parent) Rm.k2f.parent.remove(Rm.k2f); Rm.k2f = null; } });
  /* les monstres marchent à l'envers : on les retourne pour l'image, et on les remet avant le prochain calcul */
  const turned = [];
  HOOK.tick.push(() => { for (const [e, y] of turned) e.g.rotation.y = y; turned.length = 0; if (FI.on && performance.now() > FI.until) { P.g.remove(FI.on); FI.on = null; } });
  K.add({cmd: '/poisson', run: putFish, cat: 'joueurs', title: '🐟 Poisson d’avril', desc: 'Le 1er avril, les monstres marchent à l’envers ! Colle un poisson dans le dos d’un joueur ou d’un monstre tout près.'});

  /* ================= 14 juillet ================= */
  const july = () => { const p = K.paris(); return p.getUTCMonth() === 6 && p.getUTCDate() === 14; };
  const show22 = () => { const p = K.paris(); return july() && p.getUTCHours() === 22 && p.getUTCMinutes() < 15; };
  let fwT = 0, soon = false;
  function ball() {
    const cx = -26, cz = 26, y = hAt(cx, cz), add = (m, x, yy, z) => { m.position.set(cx + x, y + yy, cz + z); worldGroup.add(m); return m; };
    const fl = add(CYL(7, 7.2, 0.16, 0xc9a26a, 28), 0, 0.06, 0); fl.castShadow = false;
    const cols = [0x27408b, 0xffffff, 0xe53935];
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, x = Math.cos(a) * 7.4, z = Math.sin(a) * 7.4; add(CYL(0.07, 0.07, 3.6, 0xf2f2f2, 5), x, 1.8, z); const l = add(SPH(0.36, cols[i % 3], {basic: true}), x, 3.6, z); animated.push(t => { l.position.y = y + 3.6 + Math.sin(t * 2 + i) * 0.1; }); if (i % 3 === 2) { const g = glowSprite(0xffd27a, 2); g.position.copy(l.position); worldGroup.add(g); } }
    for (let i = 0; i < 6; i++) {
      const h = makeHumanoid({skin: [0xf5c99b, 0xc98a5a, 0x8b5a3a][i % 3], shirt: cols[i % 3], pants: i % 2 ? 0x27408b : 0x3a3a42, hair: [0x4a2f1b, 0x1d1d28, 0xc9a26a][i % 3]}), pair = Math.floor(i / 2) / 3 * Math.PI * 2, s = i % 2 ? 1 : -1; worldGroup.add(h.g);
      animated.push(t => { const c = t * 0.5 + pair, x = cx + Math.cos(c) * 4, z = cz + Math.sin(c) * 4, w = t * 1.6; h.g.position.set(x + Math.cos(w) * 0.55 * s, y + 0.14 + Math.abs(Math.sin(t * 5 + i)) * 0.12, z + Math.sin(w) * 0.55 * s); h.g.rotation.y = Math.atan2(-Math.cos(w) * s, -Math.sin(w) * s); h.armL.rotation.x = h.armR.rotation.x = -1.4; h.legL.rotation.x = Math.sin(t * 5) * 0.4; h.legR.rotation.x = -h.legL.rotation.x; });
    }
    const L = new THREE.Group(); L.position.set(cx, y, cz); worldGroup.add(L); addLabel(L, 5, '🎆 Bal du 14 juillet · feu d’artifice à 22 h', 'portal');
    interactables.push({pos: new THREE.Vector3(cx, 0, cz + 8), r: 3, label: 'Danser au bal (E)', action: () => { closePanel(); player.pos.set(cx, 0, cz + 1.5); runCommand('/dance'); if (K.daily('bal', 1)) { S.gold += 1400; toast('🎉 Bonne fête ! +1 400 $ pour ta première danse', '#ffc933'); K.save(); } }});
  }
  HOOK.world.push(() => {
    FI.mobs.clear(); turned.length = 0;
    if (W && W.depart && july()) ball();
    if (april()) animated.push(() => { for (const e of enemies) if (!e.dead && e.yawW !== undefined) { turned.push([e, e.g.rotation.y]); e.g.rotation.y += Math.PI; } });
  });
  let checkT = 5;
  HOOK.tick.push(dt => {
    checkT -= dt; if (checkT <= 0) { checkT = 60; aventTell(); if (july() && !soon) { soon = true; toast('🎆 C’est le 14 juillet ! Bal sur l’Île de départ, et grand feu d’artifice à 22 h partout.', '#ffc933'); } }
    if (!show22()) return;
    fwT -= dt; if (fwT <= 0 && window.fwLaunch && W && !W.interior) { fwT = 0.7 + Math.random() * 0.8; const a = Math.random() * 6.28, d = 10 + Math.random() * 16; window.fwLaunch(player.pos.x + Math.cos(a) * d, player.pos.z + Math.sin(a) * d, Math.floor(Math.random() * 1e9) + 1); }
  });
  K.add({cmd: '/14juillet', cat: 'aventure', title: '🎆 14 juillet', desc: 'Le 14 juillet : bal et lampions sur l’Île de départ, et grand feu d’artifice à 22 h pour tout le serveur.',
    run: () => { if (july()) { if (worldId !== 'ile_depart') travel('ile_depart', 'center', WORLDS.ile_depart.name, null, 'portal'); else toast('🎆 Le bal est au nord-ouest de la place : va danser !', '#ffc933'); } else toast('🎆 Rendez-vous le 14 juillet : bal sur l’Île de départ et feu d’artifice à 22 h !', '#ffc933'); }});

  /* un admin peut essayer une date (seulement chez lui, jusqu'à ce qu'il recharge la page) */
  CMDS['/essaidate'] = rest => {
    if (!K.admin()) return; const m = /^(\d{1,2})[/-](\d{1,2})(?:\s+(\d{1,2}))?$/.exec(String(rest || '').trim());
    if (!m) { K.fake = null; log('Vraie date remise. Pour essayer une fête : /essaidate 24/12 · /essaidate 1/4 · /essaidate 14/7 22 (jour/mois heure)', '#c9bfff'); }
    else { K.fake = Date.UTC(K.paris().getUTCFullYear(), +m[2] - 1, +m[1], +(m[3] || 12), 1); log(`Date d’essai : ${m[1]}/${m[2]} (chez toi seulement). Tape /essaidate pour revenir à la vraie date.`, '#7ee0a1'); }
    soon = false; avToldAt = ''; buildWorld(worldId);
  };
  CMD_EXTRA.push(['Essayer une fête (chez toi) : 24 décembre', '/essaidate 24/12', true], ['Essayer le 1er avril', '/essaidate 1/4', true], ['Essayer le 14 juillet à 22 h', '/essaidate 14/7 22', true], ['Revenir à la vraie date', '/essaidate', true]);
  TUTO_EXTRA.push({t: '🎄 Les fêtes de l’année', d: 'En décembre, ouvre une porte par jour dans le calendrier de l’Avent (/avent). Le 1er avril, gare aux poissons dans le dos ! Le 14 juillet, viens au bal et au feu d’artifice de 22 h.'});
})();
