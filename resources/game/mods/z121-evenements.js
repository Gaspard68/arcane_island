/* 2.211 : événements (heure de Paris, vraies dates)
   76 : Fête des îles — 2.229 : chaque île principale a sa fête UNE fois par an (toujours le même jour, réparti sur l'année) : +50 % d'expérience et d'argent dans tout son univers, et des guirlandes sur l'île ;
   77 : Carnaval — la semaine qui finit le jour de Mardi gras : les monstres portent des chapeaux et des masques, des confettis, +25 % d'argent ;
   78 : Nouvel An — compte à rebours le 31 décembre à partir de 23 h, feu d'artifice à minuit (15 minutes) et un cadeau ;
   79 : Pluie d'étoiles filantes — la nuit, de temps en temps : des étoiles tombent près de toi, attrape-les pour faire un vœu. */
(() => {
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const paris = () => new Date(srvNow() + parisOff(srvNow())); /* lire avec getUTC… */
  const adm = () => IS_ADMIN && S && S.cheats;
  const V = {force: {}, deco: null, ny: null, nyFw: 0, shower: 0, streakT: 0, stars: [], landAt: [], checkT: 30, fast: 0, luck: 0, confT: 0};
  const DAY = 86400000;

  /* ---------------- 76 : Fête des îles ---------------- */
  const HUBS = () => Object.keys(UNIVERSES).filter(u => UNIVERSES[u].hub && WORLDS[UNIVERSES[u].hub]);
  /* 2.229 : une fête par île principale et par vraie année : chaque île a son jour, toujours le même, réparti sur l'année */
  const hubsYear = () => HUBS().sort((a, b) => (strHash('fete:' + a) - strHash('fete:' + b)) || (a < b ? -1 : 1));
  const doyOf = d => { const y = new Date(d * DAY).getUTCFullYear(); return d - Math.round(Date.UTC(y, 0, 1) / DAY); };
  const slotOf = (i, n) => Math.floor((i + 0.5) * 365 / n);
  const feteUni = (d) => { const L = hubsYear(), n = L.length; if (!n) return null; const doy = doyOf(d == null ? dayNow() : d); for (let i = 0; i < n; i++) if (slotOf(i, n) === doy) return L[i]; return null; };
  const nextFetes = (from, count) => { const out = []; for (let k = 0; k < 400 && out.length < count; k++) { const u = feteUni(from + k); if (u) out.push([from + k, u]); } return out; };
  const dateTxt = d => new Date(d * DAY).toLocaleDateString(window.__LANG ? 'en-GB' : 'fr-FR', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
  const feteHere = () => W && !W.arena && WORLDS[worldId] && WORLDS[worldId].uni === feteUni();
  HOOK.xp.push(() => (feteHere() ? 1.5 : 1));
  HOOK.gold.push(() => (feteHere() ? 1.5 : 1) * (carnaval() ? 1.25 : 1) * (V.luck > performance.now() ? 2 : 1));
  function feteDeco(id) {
    const u = feteUni(); if (!u || UNIVERSES[u].hub !== id) return;
    const n = 14, r = Math.min(R - 4, 20), cols = [0xff5a5f, 0xffd84a, 0x7ee081, 0x3a8dff, 0xb48cff, 0xff9ac0];
    const pole = new THREE.MeshLambertMaterial({color: 0xf2f2f2});
    const pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, y = hAt(x, z); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.4, 5), pole); p.position.set(x, y + 1.7, z); worldGroup.add(p); pts.push(new THREE.Vector3(x, y + 3.3, z)); }
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      for (let k = 1; k < 6; k++) { const t = k / 6, f = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 3), new THREE.MeshBasicMaterial({color: cols[(i * 5 + k) % cols.length]})); f.position.lerpVectors(a, b, t); f.position.y -= Math.sin(t * Math.PI) * 0.6 + 0.2; f.rotation.x = Math.PI; worldGroup.add(f); }
    }
    addLabel(pts[0] && (() => { const o = new THREE.Object3D(); o.position.set(0, hAt(0, 0) + 0.5, 0); worldGroup.add(o); return o; })(), 5, __tt`🎉 Fête de ${WORLDS[id].name} !`, 'portal');
  }
  PANELS.fete76 = {
    title: () => __t('🎉 Fête des îles'),
    html: () => {
      const d = dayNow(), u = feteUni(d);
      let h = item(__t('Comment ça marche'), __t('Chaque île principale a <b>sa fête une fois par an</b>, toujours le même jour (de minuit à minuit, heure de Paris). Ce jour-là : <b>+50 % d’expérience et d’argent</b> sur elle et sur toutes les îles de son univers, avec des guirlandes. Les fêtes sont réparties sur toute l’année.'));
      h += u ? item(__tt`🎉 Aujourd’hui : ${WORLDS[UNIVERSES[u].hub].name}`, esc(UNIVERSES[u].name)) : item(__t('Aujourd’hui'), __t('Pas de fête aujourd’hui.'));
      h += `<div class="item"><b>${__t('Les prochaines fêtes')}</b><small>${nextFetes(d + 1, 6).map(([dd, uu]) => `${dateTxt(dd)} : <b>${esc(WORLDS[UNIVERSES[uu].hub].name)}</b>`).join('<br>')}</small></div>`;
      return h;
    }
  };
  CMDS['/fetedesiles'] = () => openPanel('fete76');

  /* ---------------- 77 : Carnaval ---------------- */
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
    return Date.UTC(y, mo - 1, da);
  }
  const mardiGras = y => easter(y) - 47 * DAY;
  function carnaval() {
    if (V.force.carnaval) return true;
    const p = paris(), t = Date.UTC(p.getUTCFullYear(), p.getUTCMonth(), p.getUTCDate()), mg = mardiGras(p.getUTCFullYear());
    return t >= mg - 6 * DAY && t <= mg;
  }
  const HATC = [0xff5a5f, 0xffd84a, 0x7ee081, 0x3a8dff, 0xb48cff, 0xff9ac0];
  function costume(e) {
    if (!e || !e.g || e.c77 || e.tame) return; e.c77 = 1;
    const h = (e.def && e.def.h) || 2, s = Math.max(0.6, Math.min(2.2, h / 2)), col = HATC[(e.gIdx || 0) % HATC.length];
    const g = new THREE.Group(); g.position.y = h * 0.92 / (e.g.scale.y || 1);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.32 * s, 0.8 * s, 10), new THREE.MeshLambertMaterial({color: col})); hat.position.y = 0.4 * s; g.add(hat);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.1 * s, 6, 5), new THREE.MeshLambertMaterial({color: 0xffffff})); pom.position.y = 0.82 * s; g.add(pom);
    if ((e.gIdx || 0) % 3 === 0) { const mask = new THREE.Mesh(new THREE.TorusGeometry(0.28 * s, 0.07 * s, 5, 12), new THREE.MeshLambertMaterial({color: 0x1d2340})); mask.position.set(0, -0.25 * s, 0.3 * s); mask.scale.y = 0.5; g.add(mask); }
    g.rotation.z = 0.15; e.g.add(g);
  }
  HOOK.spawn.push(e => { if (carnaval()) costume(e); });
  function confetti(dt) {
    V.confT -= dt; if (V.confT > 0) return; V.confT = 0.35;
    const x = player.pos.x + (Math.random() - 0.5) * 14, z = player.pos.z + (Math.random() - 0.5) * 14;
    try { wxKick(x, (player.jy || 0) + 6, z, HATC[Math.floor(Math.random() * HATC.length)], 4, 0.5, 1.2, 3); } catch (e) { void e; }
  }

  /* ---------------- 78 : Nouvel An ---------------- */
  let nyChip = null;
  function chip(txt) {
    if (!nyChip) { nyChip = document.createElement('div'); nyChip.id = 'ny78'; nyChip.style.cssText = 'position:fixed;left:50%;top:calc(var(--st-top, 64px) + 4px);transform:translateX(-50%);z-index:8;background:#1d2340;color:#ffd84a;border:3px solid #ffd84a;border-radius:14px;padding:4px 14px;font-weight:700;font-size:18px;pointer-events:none;text-align:center'; document.body.appendChild(nyChip); }
    nyChip.textContent = txt; nyChip.style.display = txt ? 'block' : 'none';
  }
  /* temps avant minuit le 31 décembre (ms, ou null), et depuis minuit le 1er janvier (ms, ou null) */
  function nyState() {
    if (V.ny) { const now = performance.now(); return now < V.ny ? {left: V.ny - now, year: paris().getUTCFullYear() + 1} : now < V.ny + 60000 ? {since: now - V.ny, year: paris().getUTCFullYear() + 1, test: true} : null; }
    const p = paris(), mo = p.getUTCMonth(), d = p.getUTCDate(), y = p.getUTCFullYear();
    const ms = p.getUTCHours() * 3600000 + p.getUTCMinutes() * 60000 + p.getUTCSeconds() * 1000 + p.getUTCMilliseconds();
    if (mo === 11 && d === 31 && ms >= 23 * 3600000) return {left: DAY - ms, year: y + 1};
    if (mo === 0 && d === 1 && ms < 15 * 60000) return {since: ms, year: y};
    return null;
  }
  function nyTick(dt) {
    const st = nyState();
    if (!st) { if (nyChip && nyChip.style.display !== 'none') chip(''); return; }
    if (st.left != null) { const s = Math.ceil(st.left / 1000), mm = Math.floor(s / 60), ss = s % 60; chip(s <= 10 ? `🎆 ${s} !` : __tt`🎆 Nouvel An dans ${mm}:${String(ss).padStart(2, '0')}`); return; }
    chip(''); /* après minuit, le message suffit (le bandeau cachait les messages) */
    if (S.ny78 !== st.year && !st.test) { S.ny78 = st.year; S.gold += st.year; persist(); try { refreshHud(true); } catch (e) { void e; } toast(__tt`🎉 Bonne année ${st.year} ! Cadeau : ${fmt(st.year)} $`, '#ffd84a'); sfx('level', 0.5); }
    else if (st.test && !V.nyToast) { V.nyToast = 1; toast(__tt`🎉 Bonne année ${st.year} ! (essai)`, '#ffd84a'); }
    V.nyFw -= dt; if (V.nyFw <= 0 && typeof window.fwLaunch === 'function' && W && !W.interior && !UW.on) { V.nyFw = 1.2 + Math.random(); const a = Math.random() * Math.PI * 2, d = 8 + Math.random() * 14; window.fwLaunch(player.pos.x + Math.cos(a) * d, player.pos.z + Math.sin(a) * d, Math.floor(Math.random() * 1e9) + 1); }
  }

  /* ---------------- 79 : étoiles filantes ---------------- */
  const night = () => NIGHT && NIGHT.lastN > 0.6;
  function startShower(force) {
    if (!W || W.interior || (UW && UW.on)) { if (force) toast(__t('Pas d’étoiles filantes ici'), '#ff9a8b'); return; }
    V.shower = performance.now() + 60000; V.landAt = [performance.now() + 6000, performance.now() + 25000, performance.now() + 45000];
    toast(__t('🌠 Pluie d’étoiles filantes ! Quand une étoile tombe près de toi, attrape-la pour faire un vœu'), '#c9d7ff'); sfx('level', 0.2);
  }
  function streak() {
    const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 30, x = player.pos.x + Math.cos(a) * d, z = player.pos.z + Math.sin(a) * d, y = 28 + Math.random() * 12;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.01, 6, 4), new THREE.MeshBasicMaterial({color: 0xeaf2ff, transparent: true, opacity: 0.95}));
    const dir = new THREE.Vector3(Math.random() - 0.5, -0.45, Math.random() - 0.5).normalize(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate());
    m.position.set(x, y, z); scene.add(m); V.stars.push({m, dir, t: 0, sky: true});
  }
  function landStar() {
    for (let t = 0; t < 15; t++) {
      const a = Math.random() * Math.PI * 2, d = 5 + Math.random() * 9, x = player.pos.x + Math.cos(a) * d, z = player.pos.z + Math.sin(a) * d;
      if (Math.hypot(x, z) > edgeAt(x, z) - 2) continue;
      const g = new THREE.Group(), st = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshBasicMaterial({color: 0xffe27a})); st.position.y = 0.8; g.add(st);
      const gl = glowSprite(0xffe27a, 4); gl.position.y = 0.8; g.add(gl); g.position.set(x, hAt(x, z), z); worldGroup.add(g);
      addLabel(g, 1.8, __t('🌠 Étoile filante'), 'portal'); puff(x, z, 0xffe27a); sfx('item', 0.2);
      V.stars.push({ground: true, g, st, x, z, until: performance.now() + 90000});
      return;
    }
  }
  const WISHES = [
    () => { const g = Math.round(300 + S.level * 80); S.gold += g; return __tt`💰 Vœu exaucé : +${fmt(g)} $`; },
    () => { const x = Math.round(xpNeed() * 0.12); gainXp(x); return __tt`⭐ Vœu exaucé : +${fmt(x)} XP`; },
    () => { S.inv.potion = (S.inv.potion || 0) + 3; return __t('🧪 Vœu exaucé : 3 potions de vie'); },
    () => { V.fast = performance.now() + 180000; return __t('💨 Vœu exaucé : tu cours plus vite pendant 3 minutes'); },
    () => { V.luck = performance.now() + 180000; return __t('🍀 Vœu exaucé : argent des monstres doublé pendant 3 minutes'); }
  ];
  HOOK.speed.push(() => (V.fast > performance.now() ? 1.3 : 1));
  function wish(s) {
    const i = V.stars.indexOf(s); if (i >= 0) V.stars.splice(i, 1); if (s.g.parent) s.g.parent.remove(s.g);
    const msg = WISHES[Math.floor(Math.random() * WISHES.length)](); persist(); try { refreshHud(true); } catch (e) { void e; }
    sfx('level', 0.4); try { wxKick(s.x, 1.5, s.z, 0xffe27a, 14, 3, 1, 2); } catch (e) { void e; } toast(msg, '#ffe27a');
    S.wish79 = (S.wish79 || 0) + 1;
  }
  const findInteract0 = findInteract;
  findInteract = function () {
    const best = findInteract0(); if (best) return best;
    for (const s of V.stars) if (s.ground && Math.hypot(s.x - player.pos.x, s.z - player.pos.z) < 2.2) return {label: __t('🌠 Attraper l’étoile et faire un vœu'), action: () => wish(s)};
    return null;
  };
  function starsTick(dt) {
    const now = performance.now();
    if (V.shower > now) {
      V.streakT -= dt; if (V.streakT <= 0) { V.streakT = 0.5 + Math.random() * 0.7; streak(); }
      while (V.landAt.length && now > V.landAt[0]) { V.landAt.shift(); landStar(); }
    } else {
      V.checkT -= dt; if (V.checkT <= 0) { V.checkT = 60; if (night() && W && !W.interior && !(UW && UW.on) && Math.random() < 0.08) startShower(false); }
    }
    for (let i = V.stars.length - 1; i >= 0; i--) {
      const s = V.stars[i];
      if (s.sky) { s.t += dt; s.m.position.addScaledVector(s.dir, dt * 40); s.m.material.opacity = Math.max(0, 0.95 - s.t / 1.2); if (s.t > 1.2) { scene.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); V.stars.splice(i, 1); } continue; }
      s.st.rotation.y += dt * 2; s.st.position.y = 0.8 + Math.sin(time * 3) * 0.15;
      if (now > s.until || !s.g.parent) { if (s.g.parent) s.g.parent.remove(s.g); V.stars.splice(i, 1); }
    }
  }

  /* ---------------- admins : essayer ---------------- */
  CMDS['/carnaval'] = () => { if (!adm()) { toast(__t('Commande réservée aux admins (mode triche)'), '#ff9a8b'); return; } V.force.carnaval = !V.force.carnaval; toast(V.force.carnaval ? __t('🎭 Carnaval forcé (essai) : change d’île pour voir les déguisements') : __t('🎭 Carnaval : retour aux vraies dates'), '#ffd84a'); };
  CMDS['/nouvelan'] = () => { if (!adm()) { toast(__t('Commande réservée aux admins (mode triche)'), '#ff9a8b'); return; } V.ny = performance.now() + 15000; V.nyToast = 0; toast(__t('🎆 Essai : minuit dans 15 secondes'), '#ffd84a'); };
  CMDS['/etoilesfilantes'] = () => { if (!adm()) { toast(__t('Commande réservée aux admins (mode triche)'), '#ff9a8b'); return; } startShower(true); };

  /* ---------------- boucle ---------------- */
  let announced = false;
  HOOK.world.push(id => { V.stars = V.stars.filter(s => s.sky); try { feteDeco(id); } catch (e) { void e; } });
  HOOK.tick.push(dt => {
    if (!S || !running) return;
    if (!announced) { announced = true; setTimeout(() => { const u = feteUni(); if (u) toast(__tt`🎉 Aujourd’hui, c’est la fête annuelle de ${WORLDS[UNIVERSES[u].hub].name} : +50 % d’expérience et d’argent dans tout son univers (/fetedesiles)`, '#ffd84a'); if (carnaval()) toast(__t('🎭 C’est le Carnaval ! Les monstres sont déguisés et donnent 25 % d’argent en plus'), '#ff9ac0'); }, 12000); }
    if (carnaval() && W && !W.interior) confetti(dt);
    nyTick(dt);
    starsTick(dt);
  });
  if (typeof ACTIVITIES !== 'undefined') ACTIVITIES.push(['🎉 Fête des îles', '/fetedesiles']);
  window.m121 = {V, feteUni, carnaval, mardiGras, easter, nyState, startShower};
})();
