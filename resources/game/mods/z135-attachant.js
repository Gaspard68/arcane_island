/* 2.241 : un jeu plus attachant
   1. le prochain objectif, toujours visible : ce qu'il y a de plus proche à finir (quête, succès, passe de saison, niveau), avec une barre ;
   2. coffres de session : un coffre toutes les 15 minutes de jeu actif, jusqu'à 6 par jour (de plus en plus beaux) ;
   3. « Presque fini ! » : un message quand une quête, un succès ou le palier de saison passe 80 % ;
   4. moments surprise : toutes les 15 minutes de jeu actif dehors, un coffre doré, un monstre brillant ou un marchand ambulant apparaît près de toi ;
   5. jouer avec des amis rapporte plus : +5 % d'XP et d'argent avec un ami près de toi, +10 % à partir de 3 amis ;
   6. fin de session (ce qui t'attend demain, dans le résumé quand tu quittes) et retour après une absence (« Bon retour ! »). */
(() => {
  'use strict';
  SAVE_MAPS.push('att135');
  const A = () => {
    if (!S.att135 || typeof S.att135 !== 'object' || Array.isArray(S.att135)) S.att135 = {};
    const a = S.att135;
    if (!a.near || typeof a.near !== 'object') a.near = {};
    ['play', 'got', 'ready', 'surp'].forEach(k => { if (typeof a[k] !== 'number' || !isFinite(a[k])) a[k] = 0; });
    if (a.show == null) a.show = 1;
    const d = dayNow(); if (a.day !== d) { a.day = d; a.got = 0; a.ready = 0; a.play = 0; }
    return a;
  };
  const CHEST_MAX = 6, CHEST_S = 900, SURP_S = 900;
  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const outdoors = () => W && !W.jeu && !W.interior && !voyage && !W.arena && !W.tower && !W.space;

  /* ---------- jeu actif : une touche, un clic ou la manette depuis moins de 90 secondes ---------- */
  let lastIn = 0;
  const inp = () => { lastIn = performance.now(); };
  ['keydown', 'pointerdown', 'touchstart'].forEach(ev => window.addEventListener(ev, inp, {capture: true, passive: true}));
  { const p0 = window.inp134; window.inp134 = function () { inp(); if (typeof p0 === 'function') return p0.apply(this, arguments); }; }
  const active = () => running && S && !SPEC_ON && !document.hidden && performance.now() - lastIn < 90000;

  /* ---------- la session en cours (pour le résumé de fin) ---------- */
  const SES = {t0: 0, chests: 0, surp: 0, near: 0};
  /* annonce importante : elle s'affiche même avec l'écran simple (qui cache les annonces automatiques) */
  const big = (txt, col) => { try { if (typeof window.inp134 === 'function') window.inp134(); } catch (e) { void e; } toast(txt, col); };

  /* ---------- 2. coffres de session ---------- */
  const uniNow = () => (W && PET_UNI[W.uni] ? W.uni : 'origine');
  function egg(gold) {
    S.eggs = S.eggs || [];
    if (S.eggs.length >= 9) { const g = gold ? 4000 + S.level * 200 : 1200 + S.level * 60; S.gold += g; return `+${fmt(g)} $ (tu as déjà 9 œufs)`; }
    eggGive(uniNow(), !!gold); return gold ? '✨ un œuf doré' : '🥚 un œuf';
  }
  function chestReward(k) {
    const g = Math.round((150 + S.level * 40) * k), x = Math.round(xpNeed() * 0.04 * k), pot = k;
    S.gold += g; gainXp(x); S.inv.potion = (S.inv.potion || 0) + pot;
    const out = [`+${fmt(g)} $`, `+${fmt(x)} XP`, `+${pot} potion${pot > 1 ? 's' : ''}`];
    if (k >= 3) { S.inv.mpotion = (S.inv.mpotion || 0) + k - 2; out.push(`+${k - 2} potion${k > 3 ? 's' : ''} de mana`); }
    if (k === 4 || k === 5) out.push(egg(false));
    if (k === 6) out.push(egg(true));
    return out;
  }
  function openChest() {
    const a = A(); if (a.ready <= 0) { toast('Pas de coffre prêt pour l’instant', '#ff9a8b'); return; }
    a.ready--; a.got++; SES.chests++;
    const k = Math.min(CHEST_MAX, a.got), out = chestReward(k);
    sfx('chest', 0.4); try { sparks(player.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xffd84a, 24); } catch (e) { void e; }
    toast(`🎁 Coffre de session ${k}/${CHEST_MAX} : ${out.join(' · ')}`, '#ffd84a');
    persist(); try { refreshHud(true); renderHotbar(); } catch (e) { void e; }
    card(true); if (panelOpen === 'att135') renderPanel();
  }

  /* ---------- 4. moments surprise ---------- */
  const SP = {o: null};
  function spotNear(minD, maxD) {
    const R = W && W.R ? W.R - 4 : 40;
    for (let n = 0; n < 40; n++) {
      const a = Math.random() * Math.PI * 2, d = minD + Math.random() * (maxD - minD), x = player.pos.x + Math.cos(a) * d, z = player.pos.z + Math.sin(a) * d;
      if (Math.hypot(x, z) > R) continue;
      if (colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0.6) + 1.5)) continue;
      return [x, z];
    }
    return null;
  }
  function clearSurprise(silent) {
    const o = SP.o; if (!o) return; SP.o = null;
    if (o.g && o.g.parent) o.g.parent.remove(o.g);
    if (o.L) { o.L.el.remove(); const j = labels.indexOf(o.L); if (j >= 0) labels.splice(j, 1); }
    if (o.it) { const j = interactables.indexOf(o.it); if (j >= 0) interactables.splice(j, 1); }
    if (o.e) { o.e.shiny135 = 0; if (o.glow && o.glow.parent) o.glow.parent.remove(o.glow); }
    if (o.fn) { const j = animated.indexOf(o.fn); if (j >= 0) animated.splice(j, 1); }
    if (!silent && o.left) toast(o.left, '#c9bfff');
  }
  function goldChest() {
    const p = spotNear(6, 11); if (!p) return false;
    const [x, z] = p, g = new THREE.Group(), wood = new THREE.MeshLambertMaterial({color: 0x8a5a2b}), gold = new THREE.MeshLambertMaterial({color: 0xffd84a, emissive: 0x6b4a00});
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.8), wood); base.position.y = 0.35; g.add(base);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.3, 0.86), gold); lid.position.y = 0.85; g.add(lid);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.84), gold); band.position.y = 0.36; g.add(band);
    const gl = glowSprite(0xffd84a, 3); gl.position.y = 0.9; g.add(gl);
    g.position.set(x, hAt(x, z), z); worldGroup.add(g);
    const fn = t => { g.rotation.y = Math.sin(t * 1.5) * 0.25; gl.material.opacity = 0.55 + Math.sin(t * 4) * 0.3; }; animated.push(fn);
    const L = addLabel(g, 1.8, '✨ Coffre doré', 'portal');
    const it = {pos: new THREE.Vector3(x, 0, z), r: 2.4, label: 'Ouvrir le coffre doré', action: () => {
      const gg = Math.round((300 + S.level * 80) * 2); S.gold += gg; S.inv.potion = (S.inv.potion || 0) + 2;
      const out = [`+${fmt(gg)} $`, '+2 potions']; if (Math.random() < 0.25) out.push(egg(false));
      sfx('chest', 0.5); try { sparks(new THREE.Vector3(x, 1, z), 0xffd84a, 30); } catch (e) { void e; }
      toast(`✨ Coffre doré : ${out.join(' · ')}`, '#ffd84a'); SP.o.left = ''; clearSurprise(true); persist(); try { refreshHud(true); renderHotbar(); } catch (e) { void e; }
    }};
    interactables.push(it);
    SP.o = {kind: 'chest', g, L, it, fn, until: performance.now() + 180000, left: '✨ Le coffre doré a disparu… Le prochain moment surprise viendra plus tard.'};
    big('✨ Moment surprise : un coffre doré est apparu près de toi ! (3 minutes pour l’ouvrir)', '#ffd84a'); sfx('magic', 0.4);
    return true;
  }
  function shinyMonster() {
    const L = enemies.filter(e => !e.dead && !e.tame && !e.elite && !e.net && !e.spawned && !e.released && e.gold == null && e.def && !e.def.boss && !e.def.miniboss && !e.sboss && e.pos.distanceTo(player.pos) < 45);
    if (!L.length) return false;
    L.sort((p, q) => p.pos.distanceTo(player.pos) - q.pos.distanceTo(player.pos));
    const e = L[Math.min(L.length - 1, Math.floor(Math.random() * 3))];
    e.shiny135 = 1;
    const glow = glowSprite(0xffd84a, (e.def.size || 1) * 3.2); glow.position.y = (e.def.h || 1.5) * 0.5; e.g.add(glow);
    const fn = t => { glow.material.opacity = 0.5 + Math.sin(t * 5) * 0.35; }; animated.push(fn);
    SP.o = {kind: 'shiny', e, glow, fn, until: performance.now() + 180000, left: `✨ Le ${e.def.name} brillant s’est enfui…`};
    big(`✨ Moment surprise : un ${e.def.name} brillant est près de toi ! Bats-le vite (3 minutes) pour un gros butin`, '#ffd84a'); sfx('magic', 0.4);
    return true;
  }
  HOOK.kill.push(e => {
    if (!e || !e.shiny135) return;
    e.shiny135 = 0;
    const g = Math.round((500 + S.level * 100) * 2), x = Math.round(xpNeed() * 0.15); S.gold += g; gainXp(x);
    const out = [`+${fmt(g)} $`, `+${fmt(x)} XP`]; if (Math.random() < 0.5) out.push(egg(false));
    toast(`✨ Monstre brillant battu : ${out.join(' · ')}`, '#ffd84a'); sfx('level');
    if (SP.o && SP.o.e === e) { SP.o.left = ''; clearSurprise(true); }
    persist();
  });
  const OFFERS = () => [
    {k: 'gegg', n: '✨ Œuf doré', p: 5000 + S.level * 300},
    {k: 'egg', n: '🥚 Œuf', p: 1500 + S.level * 100},
    {k: 'pot', n: '🧪 10 potions de soin', p: 300 + S.level * 20}
  ];
  function merchant() {
    const p = spotNear(5, 9); if (!p) return false;
    const [x, z] = p, h = makeHumanoid({skin: 0xe8b98a, shirt: 0x7a4cff, pants: 0x3a3f5c, hat: 0xffd84a}); h.g.position.set(x, hAt(x, z), z); worldGroup.add(h.g);
    h.g.lookAt(player.pos.x, h.g.position.y, player.pos.z);
    const L = addLabel(h.g, 3.1, '🧳 Marchand ambulant', 'npc');
    const it = {pos: new THREE.Vector3(x, 0, z), r: 3, label: 'Parler au marchand ambulant', action: () => openPanel('att135m')};
    interactables.push(it);
    SP.o = {kind: 'merchant', g: h.g, L, it, until: performance.now() + 180000, sold: {}, left: '🧳 Le marchand ambulant est reparti.'};
    big('🧳 Moment surprise : un marchand ambulant s’arrête près de toi pendant 3 minutes, avec des objets rares !', '#ffd84a'); sfx('magic', 0.4);
    return true;
  }
  PANELS.att135m = {
    title: () => '🧳 Marchand ambulant',
    html: () => {
      const o = SP.o; if (!o || o.kind !== 'merchant') return '<div class="item"><small>Le marchand est reparti.</small></div>';
      return `<div class="item"><small>« Je ne reste que ${mmss((o.until - performance.now()) / 1000)}, et chaque objet une seule fois ! »</small></div><div class="grid">`
        + OFFERS().map(f => `<div class="item"><b>${f.n}</b><small>${fmt(f.p)} $</small>${o.sold[f.k] ? '<small>✅ Acheté</small>' : btn('att135buy', 'Acheter', ` data-k="${f.k}"${S.gold < f.p ? ' disabled' : ''}`, 'green')}</div>`).join('') + '</div>';
    }
  };
  ACTS.att135buy = b => {
    const o = SP.o, f = OFFERS().find(q => q.k === b.dataset.k); if (!o || o.kind !== 'merchant' || !f || o.sold[f.k]) return;
    if (S.gold < f.p) { toast('Pas assez d’argent', '#ff9a8b'); return; }
    S.gold -= f.p; o.sold[f.k] = 1;
    const got = f.k === 'gegg' ? egg(true) : f.k === 'egg' ? egg(false) : (S.inv.potion = (S.inv.potion || 0) + 10, '🧪 10 potions');
    toast(`🧳 Acheté : ${got}`, '#7ee0a1'); sfx('coin', 0.3); persist(); try { refreshHud(true); renderHotbar(); } catch (e) { void e; } renderPanel();
  };
  window.att135t = {goldChest: () => goldChest(), shiny: () => shinyMonster(), merchant: () => merchant(), clear: () => clearSurprise(true)}; /* pour les tests */
  function surprise() {
    if (!outdoors() || SP.o) return false;
    const order = [goldChest, shinyMonster, merchant].map(f => [f, Math.random()]).sort((p, q) => p[1] - q[1]).map(p => p[0]);
    for (const f of order) { if (f()) { SES.surp++; return true; } }
    return false;
  }
  HOOK.world.push(() => { if (SP.o) { SP.o.left = ''; clearSurprise(true); } });

  /* ---------- 1 et 3. le prochain objectif, et « Presque fini ! » ---------- */
  function goals() {
    const out = [];
    try {
      for (const id of Object.keys(QUESTS)) {
        if (S.done[id]) continue; const q = QUESTS[id], p = q.minigames ? mgQuestProg() : (S.quests[id] || 0);
        if (q.count > 0 && p > 0) out.push({k: 'q:' + id, n: q.name, p, c: q.count, open: () => openPanel('quests')});
      }
    } catch (e) { void e; }
    try {
      S.ach = S.ach || {};
      for (const a of ACH) {
        const t = S.ach[a.id] || 0; if (t >= a.t.length) continue; const v = +a.get() || 0, c = a.t[t];
        if (v > 0) out.push({k: 'a:' + a.id + ':' + t, n: `🏆 ${a.name} (${a.what})`, p: v, c, open: () => openPanel('succes')});
      }
    } catch (e) { void e; }
    try { const s = window.saison135 && window.saison135(); if (s && s.ps < s.per * s.tiers) out.push({k: 'sa:' + Math.floor(s.ps / s.per), n: `🎟️ Passe de saison : palier ${Math.floor(s.ps / s.per) + 1}`, p: s.ps % s.per, c: s.per, open: () => CMDS['/saison'] && CMDS['/saison']('')}); } catch (e) { void e; }
    try { out.push({k: 'lv', n: `⭐ Niveau ${S.level + 1}`, p: S.xp, c: xpNeed(), lv: 1}); } catch (e) { void e; }
    out.forEach(g => { g.r = Math.max(0, Math.min(0.999, g.p / g.c)); });
    return out.filter(g => g.p < g.c);
  }
  function best() { const L = goals(); if (!L.length) return null; L.sort((p, q) => q.r - p.r); return L.find(g => !g.lv && g.r >= 0.05) || L[0]; }
  function nearCheck() {
    const a = A(); let n = 0;
    for (const g of goals()) {
      if (g.lv || g.r < 0.8 || a.near[g.k] || g.c < 3) continue;
      a.near[g.k] = 1; n++;
      if (n === 1) { toast(`🔥 Presque fini ! ${g.n} : ${fmt(g.p)} / ${fmt(g.c)}`, '#ffb36b'); SES.near++; }
    }
    const ks = Object.keys(a.near); if (ks.length > 300) ks.slice(0, ks.length - 300).forEach(k => delete a.near[k]);
  }

  /* ---------- 5. bonus entre amis ---------- */
  function friendsHere() {
    try {
      if (typeof MP === 'undefined' || !MP.on || !MP.friends || !MP.remotes) return 0;
      const F = new Set((MP.friends.friends || []).map(f => f.pseudo)); let n = 0;
      MP.remotes.forEach(R => { if (R.p && F.has(R.p.pseudo) && R.root && player.pos.distanceTo(R.root.position) < 60) n++; });
      return n;
    } catch (e) { return 0; }
  }
  let FR = 0;
  const frMult = () => (FR >= 3 ? 1.1 : FR >= 1 ? 1.05 : 1);
  HOOK.gold.push(() => frMult());
  HOOK.xp.push(() => frMult());

  /* ---------- la petite carte ---------- */
  const css = document.createElement('style');
  css.textContent = 'body.menuOpen:not(.att135off):not(.chatting) #att135.m135{display:block!important;order:0}body.menuOpen #b105chip,body.menuOpen #b086Hud,body.menuOpen #b088Hud{visibility:hidden!important}body:not(.menuOpen) #att135.m135{display:none!important}#att135.m135{position:static!important;grid-column:1/-1;width:auto!important;max-width:none!important;margin:0 0 6px;transform:none!important;translate:none!important}' + '#att135{position:fixed;left:12px;z-index:18;width:min(230px,46vw);background:#fffdf4;border:3px solid #1d2340;border-radius:14px;box-shadow:0 3px 0 #1d2340;padding:6px 9px;font:700 12px system-ui,sans-serif;color:#1d2340;cursor:pointer;display:none}'
    + '#att135 .b{height:7px;border-radius:5px;background:#e4e6ee;overflow:hidden;margin:3px 0}#att135 .b i{display:block;height:100%;background:#7ee081}'
    + '#att135 .r{display:flex;justify-content:space-between;gap:6px;align-items:center}#att135 .c{background:#ffd84a;border:2px solid #1d2340;border-radius:999px;padding:1px 8px;font-size:12px}'
    + '#att135.in{position:static!important;width:auto!important;grid-column:1 / -1;margin-top:5px;box-shadow:none;border-width:2px;padding:4px 7px}'
    + 'body.phone #att135{font-size:11px;padding:4px 7px;width:min(200px,44vw)}body.att135off #att135,body.chatting #att135{display:none!important}';
  document.head.appendChild(css);
  let el = null, sig = '';
  /* le jeu peut être en pause quand le menu est ouvert (téléphone) : la carte se met à jour quand même */
  setInterval(() => { try { card(); } catch (e) { void e; } }, 500);
  function card(force) {
    if (!S || !running) { if (el) el.style.display = 'none'; return; }
    const a = A();
    if (!el) {
      el = document.createElement('div'); el.id = 'att135'; el.setAttribute('role', 'button'); document.body.appendChild(el);
      el.addEventListener('click', ev => { ev.stopPropagation(); inp(); if (ev.target.closest('[data-c135]')) { openChest(); return; } const g = el._g; if (g && g.open) g.open(); else openPanel('att135'); });
    }
    document.body.classList.toggle('att135off', !a.show);
    const g = best(); el._g = g;
    const nx = a.got + a.ready >= CHEST_MAX ? '' : `🎁 ${mmss(CHEST_S - a.play)}`;
    const h = (g ? `<div class="r"><span>🎯 ${esc(g.n)}</span><span>${fmt(g.p)}/${fmt(g.c)}</span></div><div class="b"><i style="width:${Math.round(g.r * 100)}%"></i></div>` : '')
      + `<div class="r"><span>${a.ready > 0 ? `<span class="c" data-c135="1">🎁 Ouvrir (${a.ready})</span>` : nx ? `<small>Coffre de session dans ${nx.slice(3)}</small>` : '<small>🎁 6/6 coffres aujourd’hui</small>'}</span>${FR ? `<small>👥 +${FR >= 3 ? 10 : 5} %</small>` : ''}${window.att136s && window.att136s() ? `<small>${window.att136s()}</small>` : ''}</div>`;
    const simple = document.body.classList.contains('simple134');
    const h2 = h; void simple;
    if (h2 !== sig || force) { sig = h2; el.innerHTML = h2; }
    /* la carte vit dans le menu : elle ne passe plus devant la roue des émotes ni les autres boutons */
    const mb = document.getElementById('menuBtns'), open = document.body.classList.contains('menuOpen') && mb;
    if (open && el.parentNode !== mb) { mb.insertBefore(el, mb.firstChild); el.classList.add('in', 'm135'); el.style.top = ''; el.style.left = ''; }
    const want = open && a.show && h2 ? 'block' : 'none'; if (el.style.display !== want) el.style.display = want;
  }

  /* ---------- le panneau ---------- */
  let mode = 'main';
  PANELS.att135 = {
    title: () => mode === 'back' ? '👋 Bon retour !' : '🎯 Objectifs et coffres',
    html: () => {
      const a = A(); let h = '';
      if (mode === 'back' && a.away) h += `<div class="item"><b>Ça fait ${a.away} qu’on ne t’a pas vu sur l’archipel !</b><small>Voilà ce qui t’attend :</small></div>`;
      h += `<div class="item"><b>🎁 Coffres de session : ${a.got}/${CHEST_MAX} aujourd’hui</b><small>Un coffre toutes les 15 minutes de jeu (il faut jouer, pas seulement laisser le jeu ouvert). Ils sont de plus en plus beaux : œuf au 4e et au 5e, œuf doré au 6e. Tout repart à zéro chaque jour.</small>`
        + (a.ready > 0 ? btn('att135open', `🎁 Ouvrir le coffre ${a.got + 1}`, '', 'green') : a.got + a.ready < CHEST_MAX ? `<small>Prochain coffre dans <b>${mmss(CHEST_S - a.play)}</b> de jeu.</small>` : '<small>Tu as tous les coffres d’aujourd’hui. Reviens demain pour 6 nouveaux coffres !</small>') + '</div>';
      const L = goals().sort((p, q) => q.r - p.r).slice(0, 6);
      if (L.length) h += '<div class="item"><b>🎯 Le plus proche à finir</b>' + L.map(g => `<small>${esc(g.n)} : ${fmt(g.p)} / ${fmt(g.c)} (${Math.round(g.r * 100)} %)</small>`).join('') + '</div>';
      try { const s = window.saison135 && window.saison135(); if (s) h += `<div class="item"><b>🎟️ ${esc(s.name)}</b><small>Palier ${Math.floor(s.ps / s.per)} / ${s.tiers} · encore ${s.days} jour${s.days > 1 ? 's' : ''} (/saison)</small></div>`; } catch (e) { void e; }
      h += `<div class="item"><b>✨ Moments surprise</b><small>Toutes les 15 minutes de jeu dehors : un coffre doré, un monstre brillant ou un marchand ambulant apparaît près de toi, pendant 3 minutes.${SP.o ? ' <b>Il y en a un en ce moment !</b>' : ` Prochain dans ${mmss(SURP_S - a.surp)}.`}</small></div>`;
      h += `<div class="item"><b>👥 Jouer avec des amis</b><small>+5 % d’XP et d’argent avec un ami près de toi, +10 % avec 3 amis ou plus.${FR ? ` En ce moment : ${FR} ami${FR > 1 ? 's' : ''} près de toi.` : ''}</small></div>`;
      h += `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('att135show', a.show ? '✅ Carte « objectif » à l’écran' : '⬜ Carte « objectif » à l’écran', '', a.show ? 'green' : 'alt')}</div>`;
      return h;
    }
  };
  ACTS.att135open = () => openChest();
  ACTS.att135show = () => { const a = A(); a.show = a.show ? 0 : 1; persist(); card(true); renderPanel(); };
  CMDS['/objectifs'] = CMDS['/objectif'] = CMDS['/coffres'] = () => { mode = 'main'; openPanel('att135'); };
  CMDS['/coffre'] = () => { if (A().ready > 0) openChest(); else { mode = 'main'; openPanel('att135'); } };
  CMDS['/surpriseok'] = () => { if (!(typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S.cheats)) { log('Commande réservée aux admins du jeu.', '#ff9a8b'); return; } if (SP.o) clearSurprise(true); if (!surprise()) log('Pas de place pour une surprise ici.', '#ff9a8b'); };
  CMDS['/coffreok'] = () => { if (!(typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S.cheats)) { log('Commande réservée aux admins du jeu.', '#ff9a8b'); return; } const a = A(); if (a.got + a.ready < CHEST_MAX) a.ready++; card(true); };

  /* ---------- 6. fin de session : ce qui t'attend demain (dans le résumé quand tu quittes) ---------- */
  if (PANELS.b097) {
    const h0 = PANELS.b097.html, t0 = PANELS.b097.title;
    PANELS.b097.html = function () {
      const h = h0.apply(this, arguments);
      try {
        if (!/Fin de la session/.test(String(t0()))) return h;
        const a = A(), L = goals().filter(g => !g.lv && g.r >= 0.5).sort((p, q) => q.r - p.r).slice(0, 3);
        let x = `<div class="item"><b>🌅 Ce qui t’attend</b>`;
        if (SES.chests) x += `<small>🎁 ${SES.chests} coffre${SES.chests > 1 ? 's' : ''} de session ouvert${SES.chests > 1 ? 's' : ''} pendant cette partie.</small>`;
        x += a.ready > 0 ? `<small>🎁 Tu as encore <b>${a.ready} coffre${a.ready > 1 ? 's' : ''}</b> à ouvrir !</small>` : a.got + a.ready < CHEST_MAX ? `<small>🎁 Encore ${CHEST_MAX - a.got - a.ready} coffre${CHEST_MAX - a.got - a.ready > 1 ? 's' : ''} de session à gagner aujourd’hui (prochain dans ${mmss(CHEST_S - a.play)} de jeu).</small>` : '<small>🎁 Demain : 6 nouveaux coffres de session, et ton cadeau du jour.</small>';
        L.forEach(g => { x += `<small>🔥 Presque fini : ${esc(g.n)} (${fmt(g.p)} / ${fmt(g.c)})</small>`; });
        try { const s = window.saison135 && window.saison135(); if (s && s.days <= 7) x += `<small>🎟️ Plus que ${s.days} jour${s.days > 1 ? 's' : ''} pour le passe de saison (palier ${Math.floor(s.ps / s.per)}).</small>`; } catch (e) { void e; }
        x += '</div>';
        return h.replace(/(<div class="row"[^>]*>(?:(?!<div class="row").)*data-act="b097_quit")/s, x + '$1');
      } catch (e) { return h; }
    };
  }

  /* ---------- le temps qui passe ---------- */
  let tAcc = 0, slow = 0, frT = 0, lastSave = 0;
  HOOK.tick.push(dt => {
    if (!S || !running || SPEC_ON) return;
    tAcc += dt; if (tAcc < 1) return; const s = tAcc; tAcc = 0;
    const a = A();
    if (active()) {
      if (a.got + a.ready < CHEST_MAX) { a.play += s; if (a.play >= CHEST_S) { a.play = 0; a.ready++; big('🎁 Coffre de session prêt ! Ouvre le menu et touche la carte objectif, ou tape /coffre', '#ffd84a'); sfx('chest', 0.25); } }
      if (outdoors() && !SP.o) { a.surp += s; if (a.surp >= SURP_S && surprise()) a.surp = 0; else if (a.surp >= SURP_S) a.surp = SURP_S - 20; }
    }
    if (SP.o && performance.now() > SP.o.until) clearSurprise(false);
    if (SP.o && SP.o.kind === 'shiny' && (SP.o.e.dead || !SP.o.e.shiny135)) { if (SP.o.e.dead) { SP.o.left = ''; } clearSurprise(true); }
    if (panelOpen === 'att135m' && (!SP.o || SP.o.kind !== 'merchant')) closePanel();
    slow += s; if (slow >= 5) { slow = 0; nearCheck(); FR = friendsHere(); }
    frT += s; if (frT >= 120) { frT = 0; try { if (typeof MP !== 'undefined' && MP.on && typeof mpLoadFriends === 'function') mpLoadFriends(); } catch (e) { void e; } }
    const now = Date.now(); if (now - lastSave > 30000) { lastSave = now; a.last = now; }
    card();
  });

  /* ---------- 6. retour après une absence ---------- */
  function ago(ms) {
    const h = Math.floor(ms / 3600000), d = Math.floor(h / 24);
    return d >= 2 ? `${d} jours` : d === 1 ? '1 jour' : h >= 2 ? `${h} heures` : '1 heure';
  }
  HOOK.start.push(() => {
    SES.t0 = Date.now(); SES.chests = 0; SES.surp = 0; SES.near = 0; SP.o = null; sig = '';
    try {
      const a = A(), was = +a.last || 0; a.last = Date.now(); a.away = '';
      if (was && Date.now() - was > 3 * 3600000) {
        a.away = ago(Date.now() - was);
        setTimeout(() => { if (running && !panelOpen) { mode = 'back'; openPanel('att135'); setTimeout(() => { mode = 'main'; }, 500); } }, 4500);
      }
    } catch (e) { void e; }
  });

  /* ---------- aide, tuto, commandes ---------- */
  HELP_EXTRA.push(`<div class="item"><b>🎯 Objectifs, coffres et surprises (/objectifs)</b><small>La carte en haut du menu montre ce qu’il y a de plus proche à finir : touche-la pour y aller. Un coffre de session toutes les 15 minutes de jeu (6 par jour, de plus en plus beaux). Toutes les 15 minutes dehors, un moment surprise : coffre doré, monstre brillant ou marchand ambulant. +5 % d’XP et d’argent avec un ami près de toi, +10 % avec 3 amis.</small></div>`);
  AIDE_EXTRA.push('🎯 /objectifs : le prochain objectif, les coffres de session et les moments surprise · /coffre : ouvrir un coffre de session');
  ACT_INFO['/objectifs'] = ['jeux', '🎯 Objectifs et coffres', 'Le plus proche à finir, les coffres de session (toutes les 15 minutes de jeu) et les moments surprise.'];
  CMD_EXTRA.push(['Objectifs, coffres de session et surprises', '/objectifs', false], ['Ouvrir un coffre de session', '/coffre', false]);
  ACTIVITIES.push(['🎯 Objectifs et coffres de session', '/objectifs']);
})();
