/* ===== Brouillon 038 : Visiteurs — de temps en temps, un PNJ frappe à ta porte avec une petite demande ou un cadeau (/visiteurs) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b038');
  const MIN = 60 * 1000, STAY = 10 * MIN, GAP = [15 * MIN, 30 * MIN];
  const PEOPLE = [
    {name: 'Mamie Rose', c: {skin: 0xf5c99b, shirt: 0xd17a9a, pants: 0x5b4636, hair: 0xe8e8e8}},
    {name: 'Lili la petite voisine', c: {skin: 0xf5c99b, shirt: 0xffc933, pants: 0x2f5fa8, hair: 0x8b4a22}},
    {name: 'Gaston le pêcheur', c: {skin: 0xd9a066, shirt: 0x2f5fa8, pants: 0x3a3a42, hat: 0xe8c86a}},
    {name: 'Le facteur Paulo', c: {skin: 0xf5c99b, shirt: 0x5b8ac0, pants: 0x1d2340, hat: 0x1d2340}},
    {name: 'Bruno le bûcheron', c: {skin: 0xd9a066, shirt: 0xc0392b, pants: 0x3a3a42, hair: 0x3a2a20}},
    {name: 'Zélie la magicienne', c: {skin: 0xf5c99b, shirt: 0x7b3fbf, pants: 0x3a2a5a, hat: 0x7b3fbf}}
  ];
  /* demandes : ce qu'il faut donner ; cadeaux : ce qu'on reçoit sans rien donner */
  const fishCount = () => Object.values(S.fish || {}).reduce((a, b) => a + (+b || 0), 0);
  const ASKS = [
    {txt: 'Il me faudrait {n} bois pour réparer ma barrière. Tu en as ?', what: n => `${n} bois`, n: [8, 15], have: () => (S.res.bois || 0), take: n => { S.res.bois -= n; }},
    {txt: 'Je construis un petit muret… tu aurais {n} pierres ?', what: n => `${n} pierres`, n: [6, 12], have: () => (S.res.pierre || 0), take: n => { S.res.pierre -= n; }},
    {txt: 'Je me suis égratigné le genou en cueillant des mûres. Tu as {n} potions de soin ?', what: n => `${n} potions de soin`, n: [1, 3], have: () => (S.inv.potion || 0), take: n => { S.inv.potion -= n; try { renderHotbar(); } catch (e) { void e; } }},
    {txt: 'Ce soir, c’est soupe de poisson ! Tu me donnerais {n} poissons ?', what: n => `${n} poissons`, n: [2, 4], have: fishCount, take: n => { for (const k of Object.keys(S.fish)) { while (n > 0 && S.fish[k] > 0) { S.fish[k]--; n--; } if (!S.fish[k]) delete S.fish[k]; if (!n) break; } }},
    {txt: 'Ma vieille casserole est trouée. Tu aurais {n} lingots de fer ?', what: n => `${n} fer`, n: [2, 5], have: () => (S.ores.fer || 0), take: n => { S.ores.fer -= n; }}
  ];
  const GIFTS = [
    {txt: 'J’ai vendu plein de gâteaux au marché ! Tiens, un peu d’argent pour toi.', give: () => { const g = 80 + S.level * 8; S.gold += g; return `${fmt(g)} $`; }},
    {txt: 'J’ai trouvé ça en me promenant sur la plage. Ça te plaira !', give: () => { S.ores.perle = (S.ores.perle || 0) + 2; return '2 perles'; }},
    {txt: 'Pour te remercier de protéger le hameau des monstres !', give: () => { S.inv.potion = (S.inv.potion || 0) + 2; try { renderHotbar(); } catch (e) { void e; } return '2 potions de soin'; }},
    {txt: 'Il me restait du bois de l’hiver, il te servira pour ta maison.', give: () => { S.res.bois = (S.res.bois || 0) + 15; return '15 bois'; }}
  ];
  function D() {
    if (!S.b038 || typeof S.b038 !== 'object' || Array.isArray(S.b038)) S.b038 = {};
    const d = S.b038; d.helped = +d.helped || 0; d.gifts = +d.gifts || 0; d.next = +d.next || 0;
    if (d.cur && (typeof d.cur !== 'object' || !PEOPLE[d.cur.p])) d.cur = null;
    return d;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const visiting = () => typeof MP !== 'undefined' && !!MP.visit;
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const rewardGold = () => 150 + S.level * 12;
  const homeOk = () => !visiting() && S.house && S.house.porte && W && (W.baseIsle || W.interior === 'chez_moi');

  /* ---------- arrivée et départ ---------- */
  function newVisitor() {
    const d = D(), r = Math.random;
    const p = Math.floor(r() * PEOPLE.length), gift = r() < 0.35;
    const cur = {p, until: now() + STAY};
    if (gift) cur.g = Math.floor(r() * GIFTS.length);
    else { cur.a = Math.floor(r() * ASKS.length); const A = ASKS[cur.a]; cur.n = A.n[0] + Math.floor(r() * (A.n[1] - A.n[0] + 1)); }
    d.cur = cur; d.next = now() + GAP[0] + r() * (GAP[1] - GAP[0]); save();
    sfx('click'); setTimeout(() => sfx('click'), 260); setTimeout(() => sfx('click'), 520);
    toast(`🚪 Toc toc toc ! ${PEOPLE[p].name} frappe à ta porte${W && W.interior === 'chez_moi' ? ' : sors pour l’accueillir !' : ' !'}`, '#ffc933');
    if (W && W.baseIsle) placeVisitor();
  }
  function leave(msg) {
    const d = D(); d.cur = null; save(); removeVisitor();
    if (msg) toast(msg, '#c9bfff');
    if (panelOpen === 'b038') closePanel();
  }
  let VIS = null;
  function removeVisitor() {
    if (!VIS) return;
    if (VIS.g.parent) VIS.g.parent.remove(VIS.g);
    const i = interactables.indexOf(VIS.it); if (i >= 0) interactables.splice(i, 1);
    const j = colliders.indexOf(VIS.col); if (j >= 0) colliders.splice(j, 1);
    if (VIS.lbl) { const k = labels.indexOf(VIS.lbl); if (k >= 0) labels.splice(k, 1); VIS.lbl.el.remove(); }
    VIS = null;
  }
  function placeVisitor() {
    removeVisitor();
    const d = D(); if (!d.cur || !W || !W.baseIsle || visiting()) return;
    /* au village (2.231), il va devant ta maison, autour de l'île */
    const xf = typeof window.vilHomeXf === 'function' ? window.vilHomeXf : () => null, door = xf(1.5, 4.4), from = xf(3.5, 12.4);
    const Pp = PEOPLE[d.cur.p], h = makeHumanoid(Pp.c), x = door ? door[0] : 1.5, z = door ? door[1] : -11 + 4.4;
    /* il arrive en marchant depuis la place du hameau jusqu'à ta porte */
    if (from) h.g.position.set(from[0], 0, from[1]); else h.g.position.set(x + 2, 0, z + 8);
    worldGroup.add(h.g);
    const col = {x, z, r: 0.5}; colliders.push(col);
    const lbl = addLabel(h.g, 3.4, `${esc(Pp.name)}<br><span style="font-size:11px">${d.cur.g != null ? '🎁 a un cadeau pour toi' : '💬 a besoin d’aide'}</span>`, 'npc');
    const it = {pos: new THREE.Vector3(x, 0, z + 0.4), r: 2.4, label: `Parler à ${Pp.name}`, action: () => openPanel('b038')};
    interactables.push(it);
    VIS = {g: h.g, h, it, col, lbl, walk: 1};
    animated.push(t => {
      if (!VIS || VIS.h !== h) return;
      const g = h.g, tx = x, tz = z, dx = tx - g.position.x, dz = tz - g.position.z, dist = Math.hypot(dx, dz);
      if (dist > 0.05) { const s = Math.min(dist, 0.045); g.position.x += dx / dist * s; g.position.z += dz / dist * s; g.rotation.y = Math.atan2(dx, dz); try { walkAnim(h, t, 1); } catch (e) { void e; } }
      else { g.rotation.y = Math.atan2(player.pos.x - g.position.x, player.pos.z - g.position.z); try { walkAnim(h, t, 0); } catch (e) { void e; } h.head.rotation.y = Math.sin(t * 0.8) * 0.25; }
    });
  }
  HOOK.world.push(() => { VIS = null; try { if (S && W && W.baseIsle && !visiting()) placeVisitor(); } catch (e) { console.warn('b038', e); } });
  let acc = 0;
  HOOK.tick.push(dt => {
    acc += dt; if (acc < 2) return; acc = 0;
    if (!S || !homeOk()) return;
    const d = D(), t = now();
    if (d.cur && t > d.cur.until) { leave(`${PEOPLE[d.cur.p].name} n’a pas pu t’attendre et est reparti. Il reviendra peut-être !`); return; }
    if (!d.cur) { if (!d.next) { d.next = t + 3 * MIN; save(); } else if (t >= d.next) newVisitor(); }
  });

  /* ---------- la conversation ---------- */
  PANELS.b038 = {
    title: () => '🚪 Un visiteur',
    html: () => {
      const d = D(), c = d.cur;
      if (!c) return item('Personne à la porte', 'De temps en temps (toutes les 15 à 30 minutes quand tu es chez toi ou sur la Base), quelqu’un du hameau frappe à ta porte : une petite demande à rendre, ou un cadeau !') + item('Tes visites', `${d.helped} service${d.helped > 1 ? 's' : ''} rendu${d.helped > 1 ? 's' : ''} · ${d.gifts} cadeau${d.gifts > 1 ? 'x' : ''} reçu${d.gifts > 1 ? 's' : ''}`);
      const Pp = PEOPLE[c.p], left = Math.max(0, Math.ceil((c.until - now()) / MIN));
      if (c.g != null) return item(`🎁 ${esc(Pp.name)}`, `« ${GIFTS[c.g].txt} »`) + '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn green" data-act="b038_gift">🎁 Prendre le cadeau</button><button class="btn alt" data-act="b038_bye">Au revoir</button></div>';
      const A = ASKS[c.a], ok = A.have() >= c.n;
      return item(`💬 ${esc(Pp.name)}`, `« ${A.txt.replace('{n}', c.n)} »`)
        + item('Ta récompense', `${fmt(rewardGold())} $ et son amitié ! Tu as ${fmt(Math.floor(A.have()))} / ${c.n}. Il attend encore ${left} min.`)
        + `<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn green" data-act="b038_give" ${ok ? '' : 'disabled'}>${ok ? `Donner ${A.what(c.n)}` : `Il te manque des ${A.what(c.n).replace(/^\d+ /, '')}`}</button><button class="btn alt" data-act="b038_bye">Désolé, pas aujourd’hui</button></div>`;
    }
  };
  ACTS.b038_give = () => {
    const d = D(), c = d.cur; if (!c || c.a == null || !homeOk()) return;
    const A = ASKS[c.a]; if (A.have() < c.n) { toast('Il te manque des choses', '#ff9a8b'); return; }
    A.take(c.n); const g = rewardGold(); S.gold += g; d.helped++; sfx('coin'); refreshHud(true);
    leave(`💛 ${PEOPLE[c.p].name} te remercie ! +${fmt(g)} $`); try { achCheck(); } catch (e) { void e; }
  };
  ACTS.b038_gift = () => {
    const d = D(), c = d.cur; if (!c || c.g == null || !homeOk()) return;
    const got = GIFTS[c.g].give(); d.gifts++; sfx('chest'); refreshHud(true);
    leave(`🎁 ${PEOPLE[c.p].name} t’a offert : ${got}`); try { achCheck(); } catch (e) { void e; }
  };
  ACTS.b038_bye = () => { const d = D(); if (!d.cur) return; leave(`${PEOPLE[d.cur.p].name} te fait un signe de la main et repart.`); };

  CMDS['/visiteurs'] = () => openPanel('b038');
  CMDS['/visiteurok'] = () => { if (!adminOk()) return; const d = D(); d.cur = null; save(); removeVisitor(); if (!homeOk()) { log('Va sur la Base (maison avec porte) pour tester.', '#ff9a8b'); return; } newVisitor(); log('Un visiteur frappe à ta porte (test).', '#7ee0a1'); };
  ACT_INFO['/visiteurs'] = ['aventure', '🚪 Visiteurs', 'Quand tu es chez toi, des habitants du hameau frappent parfois à ta porte : rends-leur un petit service ou accepte leur cadeau.'];
  ACTIVITIES.push(['🚪 Visiteurs', '/visiteurs']);
  HELP_EXTRA.push('<div class="item"><b>🚪 Visiteurs (/visiteurs)</b><small>Quand tu es sur la Base ou dans ta maison, quelqu’un frappe parfois à ta porte (toutes les 15 à 30 minutes). Va le voir devant ta porte et appuie sur E : il a une petite demande (bois, pierres, poissons…) contre de l’argent, ou un cadeau. Il attend 10 minutes.</small></div>');
  AIDE_EXTRA.push('🚪 Visiteurs (/visiteurs) : des habitants frappent à ta porte avec une demande ou un cadeau');
  CMD_EXTRA.push(['Visiteurs', '/visiteurs', false], ['Visiteur : faire frapper quelqu’un', '/visiteurok', true]);
  ACH.push({id: 'b038_aide', name: 'Bon voisin', what: 'services rendus aux visiteurs', t: [3, 25, 100], title: 'Bon Voisin', get: () => (S && S.b038 ? +S.b038.helped || 0 : 0)});
})();
