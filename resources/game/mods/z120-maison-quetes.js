/* 2.210 : maison et quêtes
   60 : tes compagnons qui ne te suivent pas se promènent dans ta maison (« Caresser » : un peu d'expérience, une fois par jour) ;
   63 : atelier de peinture (/peinture) : peins un tableau de 16 × 16 cases, puis accroche-le au mur de ta maison ;
   67 : quête du jour personnalisée (/quetedujour) : faite pour ton niveau et ce que tu aimes faire (combattre, pêcher, miner) ;
   69 : les habitants se souviennent de toi (ils t'appellent par ton pseudo, comptent tes visites, et un cadeau à la 10e). */
(() => {
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const myName = () => (typeof session !== 'undefined' && session && session.pseudo && online) ? session.pseudo : __t('voyageur');
  SAVE_MAPS.push('npc69');

  /* ---------------- 60 : les compagnons dans la maison ---------------- */
  const HP = {objs: []};
  function housePets() {
    HP.objs = [];
    const on = petOnList(), L = window.__housePets ? window.__housePets.slice(0, 6) : (S.pets || []).filter(p => !on.includes(p.uid)).slice(0, 6); /* 2.238 : chez un ami, ses animaux */
    L.forEach((pt, i) => {
      const o = petMake(pt, petEvo(pt), pt.gold); const a = i / Math.max(1, L.length) * Math.PI * 2;
      o.g.position.set(Math.cos(a) * 3, 0, Math.sin(a) * 2.5); worldGroup.add(o.g);
      o.pt = pt; o.tx = o.g.position.x; o.tz = o.g.position.z; o.wait = Math.random() * 3; HP.objs.push(o);
      interactables.push({pos: o.g.position, r: 1.8, get label() { return __tt`🐾 Caresser ${pt.name || petSpecies(pt).name}`; }, action: () => petPat(o)});
    });
  }
  function petPat(o) {
    const pt = o.pt, d = dayNow(), nm = pt.name || petSpecies(pt).name; sfx('tame', 0.3);
    try { wxKick(o.g.position.x, 1.2, o.g.position.z, 0xff6b8a, 6, 2, 0.5, 2); } catch (e) { void e; }
    if (pt.pat60 === d) { toast(__tt`🐾 ${nm} est tout content !`, '#ffb3c8'); return; }
    pt.pat60 = d; pt.xp = (pt.xp || 0) + 20; try { petLevelUp(pt); } catch (e) { void e; } persist();
    toast(__tt`🐾 ${nm} adore les câlins ! +20 XP de compagnon`, '#ffb3c8');
  }
  function housePetsTick(dt) {
    HP.objs.forEach(o => {
      const g = o.g; if (!g.parent) return;
      const dx = o.tx - g.position.x, dz = o.tz - g.position.z, d = Math.hypot(dx, dz);
      if (d < 0.2) { o.wait -= dt; if (o.wait <= 0) { o.tx = (Math.random() - 0.5) * 10; o.tz = (Math.random() - 0.5) * 8; o.wait = 2 + Math.random() * 4; } }
      else { const k = Math.min(1, dt * 1.2 / d); g.position.x += dx * k; g.position.z += dz * k; g.rotation.y = Math.atan2(dx, dz); }
      g.position.y = o.fly ? 1.2 + Math.sin(time * 2 + o.tx) * 0.2 : 0;
      try { o.anim(time, d >= 0.2, o.fly); } catch (e) { void e; }
    });
  }

  /* ---------------- 63 : atelier de peinture ---------------- */
  const PAL = ['#ffffff', '#1d2340', '#ff5a5f', '#ff9a3d', '#ffd84a', '#7ee081', '#2f8a3a', '#9fdcff', '#3a8dff', '#b48cff', '#ff9ac0', '#8b5a2b'];
  const N = 16, CH = '0123456789ab';
  const PT = {cur: null, col: 2, slot: 0, down: false};
  const paints = () => { if (!Array.isArray(S.paint63)) S.paint63 = []; return S.paint63; };
  const blank = () => '0'.repeat(N * N);
  function paintCanvas(str, size) {
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), s = size / N;
    for (let i = 0; i < N * N; i++) { x.fillStyle = PAL[CH.indexOf(str[i])] || PAL[0]; x.fillRect((i % N) * s, Math.floor(i / N) * s, Math.ceil(s), Math.ceil(s)); }
    return c;
  }
  PANELS.paint63 = {
    title: () => __t('🎨 Atelier de peinture'),
    html: () => {
      const L = paints(); if (PT.cur == null) PT.cur = L[PT.slot] || blank();
      let h = item(__t('Comment ça marche'), __t('Choisis une couleur, puis touche (ou glisse sur) les cases pour peindre. Enregistre ton tableau, puis choisis la pièce de ta maison où l’accrocher : il s’affiche sur un mur libre de cette pièce. 6 tableaux au plus, chacun dans une seule pièce.'));
      h += `<div class="row" style="gap:6px;flex-wrap:wrap">${[0, 1, 2, 3, 4, 5].map(i => btn('pt63slot', `${L[i] ? '🖼️' : '⬜'} ${i + 1}${hungAt()[i] ? ' 📌' : ''}`, ` data-i="${i}"`, PT.slot === i ? '' : 'alt')).join('')}</div>`;
      h += `<div class="row" style="gap:4px;flex-wrap:wrap;margin:6px 0">${PAL.map((c, i) => `<button class="btn" data-act="pt63col" data-i="${i}" aria-label="${__tt`Couleur ${i + 1}`}" style="width:34px;height:34px;padding:0;background:${c};${PT.col === i ? 'outline:4px solid #1d2340;outline-offset:2px' : ''}"></button>`).join('')}</div>`;
      h += `<div id="pt63grid" style="display:grid;grid-template-columns:repeat(${N},1fr);width:min(100%,384px);aspect-ratio:1;border:3px solid var(--ink);border-radius:8px;overflow:hidden;touch-action:none;user-select:none">${[...PT.cur].map((ch, i) => `<div data-px="${i}" style="background:${PAL[CH.indexOf(ch)] || PAL[0]};border:1px solid rgba(29,35,64,.08)"></div>`).join('')}</div>`;
      h += `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${btn('pt63save', __t('💾 Enregistrer'), '', 'green')}${btn('pt63fill', __t('🪣 Tout remplir'), '', 'alt')}${btn('pt63clear', __t('🧽 Effacer'), '', 'alt')}</div>`;
      /* 2.229 : chaque tableau va dans une seule pièce, que tu choisis ; le jeu lui trouve une place libre sur un mur (jamais devant un meuble) */
      const at = hungAt()[PT.slot];
      h += `<div class="item"><b>${__t('📌 Accrocher ce tableau dans :')}</b><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px">${roomsShown().map(r => btn('pt63hang', `${at === r ? '✓ ' : ''}${ROOMS[r].name}`, ` data-r="${r}"`, at === r ? 'green' : 'alt')).join('')}${at ? btn('pt63unhang', __t('Décrocher'), '', 'red') : ''}</div><small>${at ? __tt`Il est accroché : ${ROOMS[at] ? ROOMS[at].name : at}.` : __t('Il n’est accroché nulle part.')} ${__t('Chaque tableau va dans une seule pièce, à sa propre place sur un mur, jamais devant un meuble.')}</small></div>`;
      return h;
    }
  };
  function px(i) { if (i == null || isNaN(i) || PT.cur == null) return; const ch = CH[PT.col]; if (PT.cur[i] === ch) return; PT.cur = PT.cur.slice(0, i) + ch + PT.cur.slice(i + 1); const el = document.querySelector(`#pt63grid [data-px="${i}"]`); if (el) el.style.background = PAL[PT.col]; }
  const cellAt = e => { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.dataset && el.dataset.px != null && el.closest('#pt63grid') ? +el.dataset.px : null; };
  document.addEventListener('pointerdown', e => { if (panelOpen !== 'paint63' || !e.target.closest || !e.target.closest('#pt63grid')) return; PT.down = true; e.preventDefault(); px(cellAt(e)); });
  document.addEventListener('pointermove', e => { if (PT.down && panelOpen === 'paint63') px(cellAt(e)); });
  document.addEventListener('pointerup', () => { PT.down = false; });
  ACTS.pt63col = b => { PT.col = +b.dataset.i; renderPanel(); };
  ACTS.pt63slot = b => { PT.slot = +b.dataset.i; PT.cur = paints()[PT.slot] || blank(); renderPanel(); };
  ACTS.pt63save = () => { paints()[PT.slot] = PT.cur; persist(); toast(__t('🎨 Tableau enregistré'), '#7ee0a1'); if (inMyHouse()) buildWorld(worldId); else renderPanel(); };
  ACTS.pt63hang = b => { const r = b.dataset.r; if (!ROOMS[r]) return; paints()[PT.slot] = PT.cur; hungAt()[PT.slot] = r; persist(); toast(__tt`📌 Ton tableau est accroché : ${ROOMS[r].name}`, '#7ee0a1'); if (inMyHouse()) buildWorld(worldId); else renderPanel(); };
  ACTS.pt63unhang = () => { hungAt()[PT.slot] = null; persist(); if (inMyHouse()) buildWorld(worldId); else renderPanel(); };
  ACTS.pt63fill = () => { PT.cur = CH[PT.col].repeat(N * N); renderPanel(); };
  ACTS.pt63clear = () => { PT.cur = blank(); renderPanel(); };
  CMDS['/peinture'] = () => { PT.cur = null; openPanel('paint63'); };
  /* 2.229 : où est accroché chaque tableau (une pièce par tableau, ou rien) ; l'ancien tableau accroché unique va au salon */
  function hungAt() {
    if (!Array.isArray(S.paint63at)) { S.paint63at = [null, null, null, null, null, null]; if (S.paint63on != null && S.paint63at[S.paint63on] === null) S.paint63at[S.paint63on] = 'salon'; }
    if (S.paint63on != null) S.paint63on = null;
    return S.paint63at;
  }
  /* les places possibles sur les murs (mur du fond, puis murs de côté), loin des portes */
  /* les places possibles sur les murs de la pièce (agrandie), le plus près possible du milieu de chaque mur d'abord */
  function spots() {
    const K = typeof HOUSE_K === 'number' ? HOUSE_K : 1, hx = 7 * K - 0.28, hz = 6 * K - 0.28, out = [];
    const xs = []; for (let x = -(hx - 1.2); x <= hx - 1.2 + 0.01; x += 0.5) xs.push(+x.toFixed(2));
    xs.sort((a, b) => Math.abs(a) - Math.abs(b)).forEach(x => out.push([x, -hz, 0]));
    const zs = []; for (let z = -(hz - 1.2); z <= 6 * K * 0.45; z += 0.5) zs.push(+z.toFixed(2));
    zs.sort((a, b) => Math.abs(a + hz * 0.3) - Math.abs(b + hz * 0.3)).forEach(z => out.push([-hx, z, 1], [hx, z, -1]));
    return out;
  }
  const tmpB = new THREE.Box3();
  function freeSpot() {
    /* les meubles, fenêtres, portes et autres tableaux déjà là (pas le sol ni les grands murs) */
    const obst = [];
    worldGroup.children.forEach(o => {
      if (o.userData.ghost) return;
      tmpB.makeEmpty(); o.updateMatrixWorld(true); tmpB.setFromObject(o); if (tmpB.isEmpty()) return;
      const sx = tmpB.max.x - tmpB.min.x, sz = tmpB.max.z - tmpB.min.z;
      if (((sx >= 4.5 || sz >= 4.5) && tmpB.max.y - tmpB.min.y > 3) || tmpB.max.y < 0.15) return; // les murs et le sol (une longue étagère, elle, gêne)
      obst.push(tmpB.clone());
    });
    for (const [x, z, side] of spots()) {
      /* la place du tableau et ce qu'il y a devant lui, du sol au plafond */
      /* (un meuble bas, plus bas que le cadre, ne gêne pas : le tableau est au-dessus) */
      const zone = side ? new THREE.Box3(new THREE.Vector3(side > 0 ? x - 0.3 : x - 1, 1.5, z - 0.85), new THREE.Vector3(side > 0 ? x + 1 : x + 0.3, 3.15, z + 0.85)) : new THREE.Box3(new THREE.Vector3(x - 0.85, 1.5, z - 0.3), new THREE.Vector3(x + 0.85, 3.15, z + 1));
      if (!obst.some(b => b.intersectsBox(zone))) return [x, z, side];
    }
    return null;
  }
  function hangPainting() {
    const room = (W && W.room) || 'salon', L = paints(), at = hungAt();
    at.forEach((r, i) => {
      if (r !== room || !L[i]) return;
      const sp = freeSpot(); if (!sp) { toast(__tt`🖼️ Plus de place libre sur les murs (${ROOMS[room].name}) pour ton tableau ${i + 1} : enlève un meuble ou choisis une autre pièce (/peinture).`, '#ff9a8b'); return; }
      const [x, z, side] = sp;
      const tex = new THREE.CanvasTexture(paintCanvas(L[i], 128)); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
      const g = new THREE.Group(), fr = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.1), new THREE.MeshLambertMaterial({color: 0xc9933a})), pic = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 1.26), new THREE.MeshBasicMaterial({map: tex}));
      pic.position.z = 0.07; g.add(fr, pic); g.userData.k130 = {dx: 0, dz: 0}; g.position.set(x, 2.32, z); g.rotation.y = side ? side * Math.PI / 2 : 0; worldGroup.add(g);
      interactables.push({k130: 1, pos: new THREE.Vector3(x + (side || 0) * 1.3, 0, z + (side ? 0 : 1.3)), r: 1.6, label: __t('🎨 Regarder ton tableau (atelier de peinture)'), action: () => { PT.cur = null; PT.slot = i; openPanel('paint63'); }});
    });
  }

  /* ---------------- 67 : quête du jour personnalisée ---------------- */
  const Q = () => { S.q67 = S.q67 || {}; S.q67.like = S.q67.like || {kill: 0, fish: 0, ore: 0}; return S.q67; };
  function pickMonster() {
    const ok = Object.keys(WORLDS).filter(id => { const w = WORLDS[id]; return w.lvl && w.enemies && w.enemies.length && !w.interior && S.level >= (w.req || 1); });
    if (!ok.length) return null;
    const fit = ok.filter(id => S.level >= WORLDS[id].lvl[0] && S.level <= WORLDS[id].lvl[1] + 5);
    const L = fit.length ? fit : ok.sort((a, b) => (WORLDS[b].req || 1) - (WORLDS[a].req || 1)).slice(0, 3);
    const wid = L[Math.floor(Math.random() * L.length)], w = WORLDS[wid], k = w.enemies[Math.floor(Math.random() * w.enemies.length)];
    return ENEMIES[k] ? {k, wid} : null;
  }
  function newQuest() {
    const q = Q(), lk = q.like, tot = lk.kill + lk.fish + lk.ore + 3;
    const r = Math.random() * tot, kind = r < lk.kill + 1 ? 'kill' : r < lk.kill + lk.fish + 2 ? 'fish' : 'ore';
    q.day = dayNow(); q.n = 0; q.done = false; q.claimed = false; q.kind = kind; q.gold = Math.round(500 + S.level * 150); q.xp = Math.round(xpNeed() * 0.25);
    if (kind === 'kill') { const m = pickMonster(); if (m) { q.k = m.k; q.wid = m.wid; q.need = 10 + Math.floor(Math.random() * 11); } else { q.kind = 'ore'; } }
    if (q.kind === 'fish') q.need = 4 + Math.floor(Math.random() * 5);
    if (q.kind === 'ore') q.need = 12 + Math.floor(Math.random() * 13);
    persist();
  }
  const qOk = () => { const q = Q(); if (q.day !== dayNow() || !q.kind) newQuest(); return Q(); };
  const qText = q => q.kind === 'kill' ? __tt`Bats ${q.need} × ${ENEMIES[q.k] ? ENEMIES[q.k].name : q.k} (${WORLDS[q.wid] ? WORLDS[q.wid].name : ''})` : q.kind === 'fish' ? __tt`Pêche ${q.need} poissons` : __tt`Mine ${q.need} minerais`;
  function qAdd(kind, n, k) {
    if (!S) return; const q = Q(); q.like[kind] = (q.like[kind] || 0) + n;
    const c = qOk(); if (c.done || c.kind !== kind || (kind === 'kill' && k !== c.k)) return;
    c.n = Math.min(c.need, c.n + n);
    if (c.n >= c.need) { c.done = true; sfx('level', 0.3); toast(__tt`📜 Quête du jour réussie : ${qText(c)} ! Récupère ta récompense (/quetedujour)`, '#7ee0a1'); }
    persist();
  }
  HOOK.kill.push(e => qAdd('kill', 1, huntKey(e)));
  HOOK.fish.push(() => qAdd('fish', 1));
  HOOK.ore.push(() => { qAdd('ore', 1); return 1; });
  PANELS.q67 = {
    title: () => __t('📜 Ta quête du jour'),
    html: () => {
      const q = qOk(), pct = Math.round(100 * q.n / q.need);
      let h = item(__t('Rien que pour toi'), __t('Chaque jour, une nouvelle quête faite pour ton niveau et pour ce que tu fais le plus (combattre, pêcher ou miner). Elle change à minuit.'));
      h += `<div class="item"><b>📜 ${esc(qText(q))}</b><small>${__tt`${q.n} / ${q.need}`} · ${__tt`Récompense : ${fmt(q.gold)} $ et ${fmt(q.xp)} XP`}</small><div class="hp" style="width:100%"><i style="width:${pct}%"></i></div>`
        + (q.claimed ? `<small><b>${__t('✅ Récompense reçue. Reviens demain !')}</b></small>` : q.done ? `<div class="row">${btn('q67claim', __t('🎁 Récupérer la récompense'), '', 'green')}</div>` : '') + '</div>';
      return h;
    }
  };
  ACTS.q67claim = () => { const q = qOk(); if (!q.done || q.claimed) return; q.claimed = true; S.gold += q.gold; gainXp(q.xp); persist(); refreshHud(true); sfx('coin', 0.4); toast(__tt`🎁 +${fmt(q.gold)} $ et +${fmt(q.xp)} XP`, '#ffc933'); renderPanel(); };
  CMDS['/quetedujour'] = () => openPanel('q67');
  HOOK.start.push(() => setTimeout(() => { if (!S) return; const q = qOk(); if (q.shown !== q.day && !q.done) { q.shown = q.day; persist(); toast(__tt`📜 Ta quête du jour : ${qText(q)} (/quetedujour)`, '#fff7d6'); } }, 9000));

  /* ---------------- 69 : les habitants se souviennent de toi ---------------- */
  const hearts = n => '❤️'.repeat(Math.min(5, Math.floor(n / 3))) + '🤍'.repeat(5 - Math.min(5, Math.floor(n / 3)));
  function npcMemo(name) {
    if (!S || !name) return; const key = String(name).replace(/<[^>]*>/g, '').split(' — ')[0].slice(0, 40); if (!key) return;
    S.npc69 = S.npc69 || {}; const m = S.npc69[key] = S.npc69[key] || {n: 0, t: 0};
    const now = Date.now(); if (now - m.t < 10 * 60000) return; /* une visite compte au plus toutes les 10 minutes */
    m.n++; m.t = now; const who = myName(), first = key.split(' ')[0];
    let msg = m.n === 1 ? __tt`« Enchanté, ${who} ! Je me souviendrai de toi. »` : m.n < 5 ? __tt`« Re-bonjour ${who} ! Ça me fait plaisir de te revoir. »` : __tt`« ${who}, mon ami ! C’est la ${m.n}e fois que tu passes me voir. »`;
    if (m.n === 10 && !m.gift) { m.gift = 1; const g = Math.round(200 + S.level * 50); S.gold += g; msg += ' ' + __tt`Tiens, un petit cadeau : ${fmt(g)} $ !`; sfx('coin', 0.3); try { refreshHud(true); } catch (e) { void e; } }
    toast(`💬 ${first} : ${msg}`, '#c9f7d8'); persist();
  }
  const makeNPC0 = makeNPC;
  makeNPC = function (x, z, colors, name, action, label) { return makeNPC0(x, z, colors, name, function () { try { npcMemo(name); } catch (e) { void e; } return action.apply(this, arguments); }, label); };
  PANELS.npc69 = {
    title: () => __t('❤️ Tes amis habitants'),
    html: () => {
      const L = Object.entries(S.npc69 || {}).sort((a, b) => b[1].n - a[1].n);
      if (!L.length) return item(__t('Personne pour l’instant'), __t('Parle aux habitants (touche E près d’eux) : ils se souviendront de toi. Un cœur toutes les 3 visites, et un cadeau à la 10e.'));
      return item(__t('Comment ça marche'), __t('Chaque visite (au plus une toutes les 10 minutes) les rapproche de toi : un cœur toutes les 3 visites, et un cadeau à la 10e.'))
        + L.map(([k, m]) => `<div class="item"><b>${esc(k)}</b><small>${hearts(m.n)} · ${__tt`${m.n} visite(s)`}${m.gift ? ' · 🎁' : ''}</small></div>`).join('');
    }
  };
  CMDS['/habitants'] = () => openPanel('npc69');

  /* ---------------- dans le monde ---------------- */
  HOOK.world.push(id => {
    HP.objs = [];
    if (!WORLDS[id] || WORLDS[id].interior !== 'chez_moi' || (typeof MP !== 'undefined' && MP.visit && !window.__visitBuild)) return;
    try { housePets(); } catch (e) { void e; }
    /* 2.229 : après l'agrandissement de la pièce (module 130), là où les meubles sont déjà à leur place */
    const wg = worldGroup; setTimeout(() => { if (worldGroup !== wg || worldId !== id) return; try { hangPainting(); } catch (e) { void e; } }, 0);
  });
  HOOK.tick.push(dt => { if (HP.objs.length) housePetsTick(dt); });
  if (typeof ACTIVITIES !== 'undefined') ACTIVITIES.push(['🎨 Atelier de peinture', '/peinture'], ['📜 Quête du jour', '/quetedujour'], ['❤️ Amis habitants', '/habitants']);
  window.m120 = {npcMemo, HP, qOk, newQuest};
})();
