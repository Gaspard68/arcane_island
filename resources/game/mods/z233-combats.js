/* ===== Liste 9, étape 3 : relever un ami, roue des armes, répétition de boss, cartes défi, rôles de groupe, duel de monstres ===== */
(() => {
  'use strict';
  const K = window.K2, NX = window.NX, {item, btn, row} = K, TAU = Math.PI * 2;
  const nomBoss = k => (ENEMIES[k] ? ENEMIES[k].name : k).replace('👑 ', '').replace(' (mini-boss)', '');
  const connu = k => !!((S.hunt && S.hunt[k] > 0) || (K.data('vus233', {})[k])), photo = (k, s) => { let u = ''; try { u = bestiShot(k); } catch (e) { void e; } return u ? `<img src="${u}" alt="" style="width:${s}px;height:${s}px;object-fit:contain;flex:none">` : ''; };

  /* ================= 17. relever un ami ================= */
  const T = {on: false, fin: 0, p: 0, skip: false, aide: null, ap: 0}, SECS = 6, ATTENTE = 30, PRES = 3;
  const etat = R => R && R.p && R.p.tr233;
  const interdit = () => !W || W.tower || W.jeu || W.pvp || SPEC.on || MP.arena;
  const amiPres = d => { let n = null, bd = d; MP.remotes.forEach((R, id) => { if (etat(R) || (R.p && R.p.hp != null && R.p.hp <= 0)) return; const q = Math.hypot(R.x - player.pos.x, R.z - player.pos.z); if (q < bd) { bd = q; n = id; } }); return n; };
  const die0 = die;
  die = function () {
    if (T.on) return;
    if (T.skip || player.dying || godOn() || interdit() || !MP.on || amiPres(45) == null) return die0.apply(this, arguments);
    T.on = true; T.fin = performance.now() + ATTENTE * 1000; T.p = 0; S.hp = 0; player.dying = true; sfx('die'); if (player.riding) setRiding(false); if (panelOpen) closePanel();
    toast('🆘 Tu es à terre ! Un ami peut te relever en restant près de toi.', '#ff9a8b'); refreshHud(); bouton(true);
  };
  function debout() { P.g.rotation.x = 0; P.g.position.y = 0; }
  function tomber() { if (!T.on) return; T.on = false; bouton(false); K.hud('k2terre', null); debout(); player.dying = false; T.skip = true; try { die(); } finally { T.skip = false; } }
  function relever(nom) { T.on = false; bouton(false); K.hud('k2terre', null); debout(); player.dying = false; S.hp = Math.max(1, Math.round(maxHp() * 0.3)); K.data('releve233', {fois: 0, aide: 0}).fois++; sfx('potion', 0.3); sparks(player.pos.clone(), 0x7ee0a1, 24, 1.5); toast(`💚 ${nom} t’a relevé !`, '#7ee0a1'); refreshHud(); persist(); }
  function bouton(on) { let b = document.getElementById('abandon233'); if (!on) { if (b) b.remove(); return; } if (b) return; b = document.createElement('button'); b.id = 'abandon233'; b.type = 'button'; b.className = 'btn red pe'; b.style.cssText = 'position:fixed;left:50%;top:calc(170px + env(safe-area-inset-top));transform:translateX(-50%);z-index:31;min-height:44px'; b.textContent = 'Retourner au village'; b.addEventListener('click', tomber); document.body.appendChild(b); }
  const travel0 = travel; travel = function () { if (T.on) { tomber(); return; } return travel0.apply(this, arguments); };
  HOOK.speed.push(() => T.on ? 0 : 1);
  HOOK.state.push(st => { if (T.on) st.tr233 = 1; });
  const barre = u => `<div style="height:8px;border-radius:4px;background:#ffffff33;margin-top:5px;overflow:hidden"><div style="height:100%;width:${Math.round(clamp(u, 0, 1) * 100)}%;background:#7ee0a1"></div></div>`;
  HOOK.tick.push(dt => {
    if (T.on) {
      const id = amiPres(PRES), reste = Math.ceil((T.fin - performance.now()) / 1000); T.p = id != null ? T.p + dt : Math.max(0, T.p - dt * 2);
      K.hud('k2terre', id != null ? `💚 ${esc(NX.name(id))} te relève…${barre(T.p / SECS)}` : `🆘 Tu es à terre · ${reste} s${barre(T.p / SECS)}`, '#ff8a8a');
      if (T.p >= SECS) relever(NX.name(id)); else if (reste <= 0 && id == null) tomber(); return;
    }
    /* celui qui aide : il voit la barre avancer */
    let n = null, bd = PRES; if (MP.on && S.hp > 0) MP.remotes.forEach((R, id) => { if (etat(R)) { const d = Math.hypot(R.x - player.pos.x, R.z - player.pos.z); if (d < bd) { bd = d; n = id; } } });
    if (n !== T.aide) { if (T.aide != null && T.ap > SECS - 0.7 && MP.remotes.get(T.aide) && !etat(MP.remotes.get(T.aide))) { K.data('releve233', {fois: 0, aide: 0}).aide++; toast(`💚 Tu as relevé ${NX.name(T.aide)} !`, '#7ee0a1'); achCheck(); K.save(); } T.aide = n; T.ap = 0; }
    if (n != null) { T.ap += dt; K.hud('k2terre', `💚 Reste près de ${esc(NX.name(n))} pour le relever${barre(T.ap / SECS)}`, '#7ee0a1'); } else K.hud('k2terre', null);
  });
  /* couché par terre, pour lui et pour les autres joueurs */
  HOOK.tick.push(() => {
    if (T.on) { S.hp = 0; P.g.rotation.x = -Math.PI / 2; P.g.position.y = 0.35; }
    MP.remotes.forEach(R => {
      const e = etat(R), g = R.h && R.h.g; if (!g) return;
      if (e) { g.rotation.x = -Math.PI / 2; g.position.y = 0.35; if (!R.sos) { R.sos = new THREE.Mesh(new THREE.RingGeometry(PRES - 0.25, PRES, 40), new THREE.MeshBasicMaterial({color: 0xff5a6a, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false})); R.sos.rotation.x = -Math.PI / 2; R.sos.position.y = 0.12; R.root.add(R.sos); } R.sos.material.opacity = 0.45 + Math.sin(time * 5) * 0.3; }
      else if (R.sos) { R.root.remove(R.sos); R.sos = null; g.rotation.x = 0; g.position.y = 0; }
    });
  });
  HOOK.start.push(() => { if (!(S.hp > 0)) S.hp = maxHp(); });

  /* ================= 19. roue des armes ================= */
  const RO = {el: null, i: 0, t: 0}, LENT = 0.18;
  const armes = () => S.weapons.slice(0, HAND_MAX);
  const lent = () => !(W && W.jeu && worldId !== ARENE) && !MP.arena;
  { const st = document.createElement('style'); st.textContent = /*fr*/'#roue233{position:fixed;inset:0;z-index:60;background:radial-gradient(circle,#0b102866,#0b1028cc);display:grid;place-items:center;touch-action:none;user-select:none;-webkit-user-select:none}#roue233 .r{position:relative;width:min(340px,86vw);aspect-ratio:1}#roue233 .a{position:absolute;width:30%;aspect-ratio:1;border-radius:50%;background:#fff;border:4px solid #c9bfff;display:grid;place-items:center;transform:translate(-50%,-50%);transition:transform .1s;color:#4b3b8f;overflow:hidden;padding:6px;box-sizing:border-box}#roue233 .a.on{border-color:#ffc933;transform:translate(-50%,-50%) scale(1.2);box-shadow:0 0 0 6px #ffc93355}#roue233 .a img,#roue233 .a svg{width:78%;height:78%;object-fit:contain;pointer-events:none}#roue233 .m{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:34%;text-align:center;color:#fff;font:800 15px system-ui,sans-serif;text-shadow:0 2px 4px #000}'; document.head.appendChild(st); }
  function ouvrirRoue() {
    if (RO.el || !running || !S || panelOpen || mgOpen || voyage || SPEC.on || player.dying || S.hp <= 0 || document.body.classList.contains('k2clean')) return; const L = armes(); if (L.length < 2) { toast('Mets au moins deux armes dans ta main pour ouvrir la roue.', '#ff9a8b'); return; }
    RO.i = S.slot; const e = document.createElement('div'); e.id = 'roue233';
    e.innerHTML = '<div class="r">' + L.map((id, i) => { const a = i / L.length * TAU - Math.PI / 2; return `<div class="a" data-i="${i}" style="left:${50 + Math.cos(a) * 36}%;top:${50 + Math.sin(a) * 36}%">${wThumb(id, svg(WEAPONS[id].icon))}</div>`; }).join('') + '<div class="m"></div></div>';
    document.body.appendChild(e); RO.el = e; if (lent()) window.ralenti233 = LENT; sfx('swish', 0.15); montrer();
  }
  function montrer() { if (!RO.el) return; RO.el.querySelectorAll('.a').forEach((q, i) => q.classList.toggle('on', i === RO.i)); const id = armes()[RO.i]; RO.el.querySelector('.m').textContent = id ? WEAPONS[id].name : ''; }
  function viser(x, y, min) { if (!RO.el || Math.hypot(x, y) < (min || 0)) return; const n = armes().length, a = (Math.atan2(y, x) + Math.PI / 2 + TAU) % TAU, i = Math.round(a / TAU * n) % n; if (i !== RO.i) { RO.i = i; tone(520 + i * 60, 0.04, {vol: 0.05}); montrer(); } }
  function fermerRoue(annule) { if (!RO.el) return; RO.el.remove(); RO.el = null; window.ralenti233 = 0; if (!annule && RO.i !== S.slot && armes()[RO.i]) { S.slot = RO.i; equip(); renderHotbar(); sfx('click', 0.08); const d = K.data('roue233', {n: 0}); d.n++; } }
  window.roue233 = {ouvrir: ouvrirRoue, fermer: fermerRoue, viser, get on() { return !!RO.el; }};
  const viserXY = e => viser(e.clientX - innerWidth / 2, e.clientY - innerHeight / 2, 26);
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && RO.el) { e.preventDefault(); e.stopImmediatePropagation(); fermerRoue(true); return; }
    if (e.key !== 'Tab' || e.shiftKey || e.ctrlKey || e.altKey || !running || panelOpen || mgOpen || chatOpen || (typeof mapOpen !== 'undefined' && mapOpen)) return; if (/*fr*/(/INPUT|TEXTAREA|SELECT/).test((document.activeElement || {}).tagName)) return;
    e.preventDefault(); if (!e.repeat) ouvrirRoue();
  }, true);
  addEventListener('keyup', e => { if (e.key === 'Tab' && RO.el) { e.preventDefault(); fermerRoue(); } }, true);
  addEventListener('blur', () => fermerRoue(true));
  addEventListener('pointermove', e => { if (RO.el) viserXY(e); }, true);
  /* au doigt : appui long sur une arme de la barre, puis on glisse vers l'arme voulue */
  { const hb = document.getElementById('hotbar'); let t = 0, x0 = 0, y0 = 0, ouvert = false; hb.style.touchAction = 'manipulation';
    hb.addEventListener('pointerdown', e => { if (!e.target.closest('.slot[data-i]')) return; x0 = e.clientX; y0 = e.clientY; ouvert = false; clearTimeout(t); t = setTimeout(() => { ouvrirRoue(); ouvert = !!RO.el; }, 320); });
    addEventListener('pointermove', e => { if (!RO.el && t && Math.hypot(e.clientX - x0, e.clientY - y0) > 14) { clearTimeout(t); t = 0; } }, true);
    addEventListener('pointerup', () => { clearTimeout(t); t = 0; if (ouvert) { fermerRoue(); setTimeout(() => { ouvert = false; }, 60); } }, true); addEventListener('pointercancel', () => { clearTimeout(t); t = 0; if (ouvert) { fermerRoue(true); ouvert = false; } }, true);
    hb.addEventListener('click', e => { if (ouvert) { e.stopImmediatePropagation(); e.preventDefault(); ouvert = false; } }, true); hb.addEventListener('contextmenu', e => e.preventDefault()); }
  HOOK.travel.push(() => fermerRoue(true)); HOOK.hurt.push(() => { if (S.hp <= 0) fermerRoue(true); return 1; });

  /* ================= 20 et 21. répétition et cartes défi ================= */
  const ARENE = 'k2_boss233', DOUBLE = 'ile_double', D = {mode: null, k: null, e: null, t: 0, lim: 0, touche: 0, degats: 0, lent: 1, cartes: [], battu: 0};
  const CARTES = [
    ['potion', '🧪', 'Sans potion', 'Tu ne peux boire aucune potion.', 0.5], ['vite', '⚡', 'Boss plus rapide', 'Il bouge et attaque beaucoup plus vite.', 0.8], ['temps', '⏱️', 'Temps limité', 'Tu as 2 minutes pour gagner.', 0.6],
    ['dur', '🪨', 'Boss costaud', 'Il a deux fois plus de vie.', 0.7], ['fort', '💥', 'Coups puissants', 'Ses coups font 60 % de dégâts en plus.', 0.8], ['seule', '🗡️', 'Une seule arme', 'Tu gardes l’arme du début.', 0.4], ['touche', '💎', 'Trois coups', 'Au troisième coup reçu, c’est perdu.', 1.2]
  ], MAXI = 2000000;
  const bossListe = () => Object.keys(ENEMIES).filter(k => (ENEMIES[k].boss || ENEMIES[k].miniboss) && k !== 'colosse_raid');
  const vus = () => bossListe().filter(connu);
  const force = k => (k === 'double' ? (WORLDS[DOUBLE].req || 1) : homeLvl(k)[1]);
  const prime = (k, c) => { const m = CARTES.filter(q => c.includes(q[0])).reduce((a, q) => a + q[4], 0), l = c.includes('temps') && c.includes('dur') ? 0.4 : 0; return Math.min(MAXI, Math.round((4000 + force(k) * 120) * (1 + m + l) * (1 + c.length * 0.12) / 100) * 100); };
  K.world(ARENE, 'L’arène des boss', 'Entraîne-toi, ou relève un défi', 46, {sansHerbe: true, ground: 0x6a5a7a, sand: 0x8b7a96, sea: 0x2a2f55, sky: 0x8f86c9}, () => {
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; }, sol = new THREE.Mesh(new THREE.CircleGeometry(31, 64), new THREE.MeshLambertMaterial({color: 0xd9c7a0})); sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; add(sol, 0, 0.04, 0);
    [[29.4, 30.6, 0x8b5cf6], [14, 14.4, 0xb79f6f], [4.6, 5, 0xb79f6f]].forEach(([a, b, c]) => { const r = new THREE.Mesh(new THREE.RingGeometry(a, b, 72), new THREE.MeshBasicMaterial({color: c})); r.rotation.x = -Math.PI / 2; add(r, 0, 0.07, 0); });
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; if (Math.abs(Math.sin(a)) < 0.2 && Math.cos(a) > 0) continue; const x = Math.sin(a) * 34, z = Math.cos(a) * 34; add(CYL(0.95, 1.15, 6.4, 0xcfc4d8, 14), x, 3.2, z); add(CYL(1.4, 1.2, 0.6, 0xe6dced, 14), x, 6.6, z); add(CYL(1.35, 1.5, 0.6, 0xa89bb5, 14), x, 0.3, z); colliders.push({x, z, r: 1.4});
      if (i % 2) { const f = add(SPH(0.42, 0xffa53a), x, 7.3, z); f.material = new THREE.MeshBasicMaterial({color: 0xffb14a}); f.scale.y = 1.7; animated.push(t => { f.scale.y = 1.6 + Math.sin(t * 9 + i) * 0.35; }); } else { const d = B(1.5, 3, 0.08, i % 4 ? 0x7c4bd1 : 0xe05a5a); d.rotation.y = a; add(d, Math.sin(a) * 32.8, 4.2, Math.cos(a) * 32.8); } }
    K.exit(0, 40, 0x8b5cf6);
  });
  function lancer(k, mode, cartes) {
    if (!K.data('vus233', {})[k] && !connu(k)) return; if (player.dying) return; const dbl = k === 'double', w = dbl ? DOUBLE : ARENE; if (dbl && S.level < WORLDS[DOUBLE].req) { K.bad(`Il faut le niveau ${WORLDS[DOUBLE].req} pour ce boss.`); return; }
    const prep = () => {
      fin(); D.mode = mode; D.k = k; D.cartes = cartes || []; D.t = 0; D.touche = 0; D.degats = 0; D.arme = S.slot; D.coup = 0;
      if (dbl) D.e = enemies.find(e => e.kind === 'double'); else { D.e = spawnMonster(k, false); D.e.pos.set(0, 0, -10); D.e.home.set(0, 0, -10); D.e.spawned = true; }
      const e = D.e; if (!e) { D.mode = null; return; } e.b233 = true; e.def0 = e.def; if (e.dead) { e.respawn = 0; resetEnemy(e); } if (k === 'titan') e.maxHp = e.hp = Math.max(e.maxHp, ENEMIES[k].fixedHp || 0);
      if (mode === 'defi') { if (D.cartes.includes('dur')) e.maxHp = e.hp = e.maxHp * 2; e.dmg *= D.cartes.includes('fort') ? 1.6 : 1; if (D.cartes.includes('vite')) e.def = Object.assign({}, e.def, {speed: (e.def.speed || 3) * 1.4}); } e.aggro = true; updateEnemyLabel(e); D.lim = D.cartes.includes('temps') ? 120 : 0;
      if (player.riding) setRiding(false); player.pos.set(0, 0, 12); player.rot = Math.PI; S.hp = maxHp(); S.mana = maxMana(); toast(mode === 'rep' ? '🎯 Répétition : ici, tu ne perds et tu ne gagnes rien.' : '🃏 Le défi commence !', '#c9bfff');
    };
    if (worldId === w) { closePanel(); prep(); } else { if (dbl) { closePanel(); travel(w, 'center', 'Le Double t’attend…', prep, 'portal'); } else K.go(w, 'L’arène des boss', prep); }
  }
  function fin() { const e = D.e; D.mode = null; D.e = null; window.lentBoss233 = 0; K.hud('k2boss233', null); if (e) { if (e.slamMesh) { worldGroup.remove(e.slamMesh); worldGroup.remove(e.slamFill); e.slamMesh = e.slamFill = null; e.slamT = 0; } if (e.D) drgCleanup(e); e.b233 = false; if (e.def0) e.def = e.def0; if (e.kind !== 'double') { e.dead = true; e.g.visible = false; e.label.el.style.display = 'none'; e.respawn = 1e9; } } }
  const kill0 = killEnemy;
  killEnemy = function (e) {
    if (!e || !e.b233 || !D.mode) return kill0.apply(this, arguments);
    if (D.mode === 'rep') { D.battu++; const t = Math.round(D.t); const d = K.data('rep233', {n: 0}); d.n++; K.save(); achCheck(); e.hp = e.maxHp; updateEnemyLabel(e); D.t = 0; toast(`🎯 Tu l’aurais battu en ${K.mmss(t)}, avec ${D.touche} coup(s) reçu(s) !`, '#7ee0a1'); D.touche = 0; return; }
    const k = D.k, c = D.cartes.slice(), t = Math.round(D.t); e.def = Object.assign({}, e.def0, {win: () => {}, boss: true, miniboss: false}); const or = S.gold; fin233 = true; let r; try { r = kill0.apply(this, arguments); } finally { fin233 = false; }
    S.gold = or; const plein = K.daily('defi233', 5), g = Math.min(MAXI, Math.round(prime(k, c) * (plein ? 1 : 0.2))); S.gold += g; const d = K.data('defi233', {n: 0, best: {}}); d.n++; if (!d.best[k] || c.length > d.best[k][0] || (c.length === d.best[k][0] && t < d.best[k][1])) d.best[k] = [c.length, t];
    e.respawn = 1e9; D.e = null; D.mode = null; e.b233 = false; K.hud('k2boss233', null); K.save(); achCheck(); sfx('level', 0.3); toast(`🃏 Défi gagné avec ${c.length} carte(s) en ${K.mmss(t)} ! +${fmt(g)} $`, '#ffc933'); for (let i = 0; i < 5; i++) setTimeout(() => sparks(new THREE.Vector3((Math.random() - 0.5) * 10, 3, (Math.random() - 0.5) * 10), [0xffc933, 0x8b5cf6, 0x7ee0a1][i % 3], 20, 2), i * 220);
    setTimeout(() => { if (worldId === ARENE || worldId === DOUBLE) openPanel('defi233'); }, 2600); return r;
  };
  let fin233 = false;
  const perdu = txt => { fin(); S.hp = maxHp(); player.dying = false; sfx('die', 0.2); toast(txt, '#ff9a8b'); refreshHud(); setTimeout(() => { if (worldId === ARENE || worldId === DOUBLE) openPanel('defi233'); }, 1200); };
  /* en répétition, un coup se compte mais n'enlève rien ; dans un défi, on ne perd pas d'argent */
  const hurt0 = hurtPlayer;
  hurtPlayer = function (dmg, src) {
    if (!D.mode) return hurt0.apply(this, arguments);
    const v = S.hp, dr = D.mode === 'rep'; if (dr) S.hp = 1e12; D.essai = true; try { hurt0.apply(this, arguments); } finally { D.essai = false; } const p = Math.max(0, (dr ? 1e12 : v) - S.hp); if (dr) S.hp = v;
    if (p > 0) { if (time - (D.coup || 0) > 0.6) D.touche++; D.coup = time; D.degats += p; if (!dr && D.cartes.includes('touche') && D.touche >= 3) perdu('💎 Trois coups reçus : le défi est perdu.'); else if (!dr && S.hp <= 0) perdu('Le boss a gagné ce défi. Tu ne perds rien : réessaie !'); }
  };
  const die1 = die; die = function () { if (D.essai || (D.mode && (worldId === ARENE || worldId === DOUBLE))) { if (!D.essai) perdu('Le boss a gagné ce défi. Tu ne perds rien : réessaie !'); return; } return die1.apply(this, arguments); };
  const sansPotion = () => D.mode === 'defi' && D.cartes.includes('potion') && (toast('🧪 Carte « Sans potion » : pas de potion dans ce défi.', '#ff9a8b'), true);
  const pot0 = usePotion; usePotion = function () { if (sansPotion()) return; return pot0.apply(this, arguments); }; const mpot0 = useManaPotion; useManaPotion = function () { if (sansPotion()) return; return mpot0.apply(this, arguments); };
  const boss0 = updateBoss; updateBoss = function (e, dt, d) { return boss0.call(this, e, e && e.b233 && D.cartes.includes('vite') && D.mode === 'defi' ? dt * 1.45 : dt, d); };
  HOOK.travel.push(() => { if (D.mode) fin(); }); HOOK.world.push(() => { if (D.mode && worldId !== ARENE && worldId !== DOUBLE) fin(); });
  HOOK.tick.push(dt => {
    /* un boss vu de près devient « connu » */
    D.v = (D.v || 0) - dt; if (D.v <= 0) { D.v = 1; for (const e of enemies) if (!e.dead && !e.b233 && (e.def.boss || e.def.miniboss) && ENEMIES[e.kind] && e.pos.distanceTo(player.pos) < 26) { const d = K.data('vus233', {}); if (!d[e.kind]) { d[e.kind] = 1; K.save(); } } }
    if (!D.mode || !D.e) return; const e = D.e; D.t += dt; e.aggro = true; if (D.mode === 'defi') { if (D.cartes.includes('seule') && S.slot !== D.arme) { S.slot = D.arme; equip(); renderHotbar(); } if (D.lim && D.t > D.lim) { perdu('⏱️ Temps écoulé : le défi est perdu.'); return; } }
    K.hud('k2boss233', D.mode === 'rep' ? `🎯 Répétition · ${esc(nomBoss(D.k))} · ${D.touche} coup(s) reçu(s)${D.lent < 1 ? ' · 🐌 au ralenti' : ''}` : `🃏 ${D.cartes.map(c => CARTES.find(q => q[0] === c)[1]).join(' ') || 'Sans carte'} · ${D.lim ? K.mmss(Math.max(0, D.lim - D.t)) : K.mmss(D.t)}${D.cartes.includes('touche') ? ` · 💎 ${3 - D.touche}` : ''}`, '#8b5cf6');
    window.lentBoss233 = D.mode === 'rep' && D.lent < 1 ? D.lent : 0;
  });
  const choix = {k: null, c: []};
  const menuBoss = (act, sel) => { const L = vus(); return L.length ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px">${L.map(k => `<button class="btn ${sel === k ? 'green' : 'alt'}" data-act="${act}" data-k="${k}" style="display:flex;flex-direction:column;align-items:center;gap:4px;height:auto;padding:8px 4px;white-space:normal">${photo(k, 64)}<span>${esc(nomBoss(k))}</span></button>`).join('')}</div>` : item('Aucun boss connu', 'Approche-toi d’un boss ou d’un mini-boss : il apparaîtra ici.'); };
  PANELS.repet233 = {title: () => '🎯 Répétition de boss', html: () => item('Apprends ses attaques sans risque', 'Tu ne perds rien, et tu ne gagnes rien. Le jeu compte les coups que tu reçois.') + row(btn('rep233v', '▶ Vitesse normale', ' data-v="1"', D.lent === 1 ? 'green' : 'alt') + btn('rep233v', '🐌 Au ralenti', ' data-v="0.5"', D.lent < 1 ? 'green' : 'alt')) + (D.mode === 'rep' ? row(btn('rep233fin', 'Arrêter la répétition', '', 'red')) : '') + menuBoss('rep233')};
  ACTS.rep233v = b => { D.lent = +b.dataset.v; renderPanel(); }; ACTS.rep233 = b => lancer(b.dataset.k, 'rep'); ACTS.rep233fin = () => { fin(); closePanel(); };
  PANELS.defi233 = {title: () => '🃏 Cartes défi des boss', html: () => {
    const k = choix.k && connu(choix.k) ? choix.k : null, d = K.data('defi233', {n: 0, best: {}}), b = k && d.best[k];
    return item('1. Choisis un boss que tu connais', '') + menuBoss('def233k', k) + item('2. Choisis tes cartes', 'Plus tu en prends, plus le butin est gros.') + `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px">${CARTES.map(([id, i, n, t]) => { const on = choix.c.includes(id); return `<button data-act="def233c" data-c="${id}" aria-pressed="${on}" style="text-align:left;border:3px solid ${on ? '#8b5cf6' : '#d8d0ee'};background:${on ? 'linear-gradient(160deg,#ece2ff,#fff4d1)' : '#fff'};color:#2b2350;border-radius:14px;padding:10px;font:inherit;cursor:pointer"><span style="font-size:26px">${i}</span><br><b>${n}</b><br><small>${t}</small></button>`; }).join('')}</div>` +
      (k ? item(`Butin : ${fmt(prime(k, choix.c))} $`, (b ? `Ton meilleur défi : ${b[0]} carte(s) en ${K.mmss(b[1])}. ` : '') + 'Cinq défis bien payés par jour. Si tu perds, tu ne perds pas d’argent.') + row(btn('def233go', '⚔️ Commencer le défi', '', 'green')) : '') + (D.mode === 'defi' ? row(btn('rep233fin', 'Abandonner le défi', '', 'red')) : ''); }};
  ACTS.def233k = b => { choix.k = b.dataset.k; renderPanel(); }; ACTS.def233c = b => { const c = b.dataset.c, i = choix.c.indexOf(c); if (i >= 0) choix.c.splice(i, 1); else choix.c.push(c); renderPanel(); }; ACTS.def233go = () => { if (choix.k) lancer(choix.k, 'defi', choix.c.slice()); };

  /* ================= 22. rôles de groupe ================= */
  const ROLES = {protecteur: ['🛡️', 'Protecteur', 'Bouclier de groupe : tout le monde près de toi reçoit deux fois moins de dégâts pendant 7 secondes.', 0x5ab4ff], soigneur: ['💚', 'Soigneur', 'Vague de soin : tout le monde près de toi récupère 30 % de sa vie.', 0x7ee0a1], attaquant: ['🔥', 'Attaquant', 'Cri de guerre : tout le monde près de toi fait 30 % de dégâts en plus pendant 8 secondes.', 0xff8a4a]};
  const RG = {cd: 0, bou: 0, att: 0, b: null}, role = () => { const r = K.data('role233', {r: ''}).r; return ROLES[r] ? r : ''; };
  const groupe = () => !!W && !W.pvp && !MP.arena && S.hp > 0 && (/*fr*/['donjon_ombres', 'raid_guilde'].includes(worldId) || (enemies.length > 0 && NX.near(35) != null));
  const cercle = (x, z, c) => spRing(x, z, 14, c, 0.7);
  function effet(r, nom) { const c = ROLES[r][3]; if (r === 'protecteur') RG.bou = 7; else if (r === 'attaquant') RG.att = 8; else if (S.hp > 0) { const g = Math.round(maxHp() * 0.3); S.hp = Math.min(maxHp(), S.hp + g); dmgNum(player.pos, `+${g}`, '#7ee0a1', 2.6); } sparks(player.pos.clone(), c, 16, 1.4); if (nom) toast(`${ROLES[r][0]} ${nom} t’aide : ${ROLES[r][1]}`, '#c9bfff'); refreshHud(); }
  function agir() { const r = role(); if (!r) { openPanel('role233'); return; } if (RG.cd > 0) { toast(`Ton action revient dans ${Math.ceil(RG.cd)} s`, '#ff9a8b'); return; } if (!groupe()) { toast('Ton action de groupe marche en donjon, en raid, ou près d’un autre joueur.', '#ff9a8b'); return; } RG.cd = 30; effet(r); cercle(player.pos.x, player.pos.z, ROLES[r][3]); sfx(r === 'soigneur' ? 'potion' : 'special', 0.3); NX.tx('role233', {r}); const d = K.data('role233', {r: ''}); d.n = (d.n || 0) + 1; K.save(); achCheck(); }
  NX.rx.role233 = (id, d, who) => { const R = MP.remotes.get(id); if (!R || !d || !ROLES[d.r] || !groupe()) return; if (performance.now() - (R.role233 || -1e9) < 25000) return; R.role233 = performance.now(); cercle(R.x, R.z, ROLES[d.r][3]); if (Math.hypot(R.x - player.pos.x, R.z - player.pos.z) < 14) effet(d.r, who); };
  HOOK.hurt.push(() => RG.bou > 0 ? 0.5 : 1); HOOK.hit.push(() => RG.att > 0 ? 1.3 : 1);
  HOOK.tick.push(dt => {
    RG.cd = Math.max(0, RG.cd - dt); RG.bou = Math.max(0, RG.bou - dt); RG.att = Math.max(0, RG.att - dt); const r = role(), v = !!r && groupe() && !panelOpen && !voyage && !document.body.classList.contains('k2clean');
    if (!v) { if (RG.b) { RG.b.remove(); RG.b = null; } return; } if (!RG.b) { const b = document.createElement('button'); b.id = 'role233b'; b.type = 'button'; b.className = 'pe'; b.style.cssText = 'position:fixed;' + (IS_TOUCH ? 'left:calc(12px + env(safe-area-inset-left));top:41%' : 'left:calc(50% + 242px);bottom:64px') + ';z-index:22;width:58px;height:58px;border-radius:50%;border:3px solid #fff;background:#3a2f7a;color:#fff;font:800 24px system-ui;box-shadow:0 3px 10px #0006;padding:0'; b.addEventListener('click', agir); document.body.appendChild(b); RG.b = b; }
    const t = RG.cd > 0 ? String(Math.ceil(RG.cd)) : ROLES[r][0]; if (RG.b.textContent !== t) { RG.b.textContent = t; RG.b.style.opacity = RG.cd > 0 ? 0.6 : 1; RG.b.setAttribute('aria-label', 'Action de groupe : ' + ROLES[r][1]); }
  });
  HOOK.key.push(k => { if (k === '6' && role() && !panelOpen) { agir(); return true; } return false; });
  window.agir233 = agir;
  PANELS.role233 = {title: () => '🛡️ Mon rôle de groupe', html: () => item('Un rôle pour aider les autres', 'En donjon, en raid, ou quand un joueur est près de toi, un bouton rond apparaît (touche 6). Il revient toutes les 30 secondes.') + Object.entries(ROLES).map(([k, r]) => item(`${r[0]} ${r[1]}`, r[2]) + row(btn('role233', role() === k ? '✅ Choisi' : 'Choisir', ` data-r="${k}"`, role() === k ? 'green' : 'alt'))).join('') + (role() ? row(btn('role233', 'Sans rôle', ' data-r=""', 'alt')) : '')};
  ACTS.role233 = b => { K.data('role233', {r: ''}).r = b.dataset.r; K.save(); sfx('click', 0.06); renderPanel(); };

  /* ================= 23. duel de monstres ================= */
  const PIT = 'k2_duel233', DM = {a: null, b: null, c: '', q: 0, x: null}, MONS = () => Object.keys(ENEMIES).filter(k => connu(k) && !ENEMIES[k].boss && !ENEMIES[k].miniboss);
  const note = k => { const e = ENEMIES[k]; return Math.pow(e.hp * Math.max(1, e.dmg), 0.5) * (1 + (e.speed || 3) * 0.03); };
  K.world(PIT, 'La fosse aux monstres', 'Deux monstres s’affrontent pour jouer', 30, {sansHerbe: true, ground: 0x8a6a4a, sand: 0xa98a62, sea: 0x3a5a7a, sky: 0xffcf9a}, () => {
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; }, c = new THREE.Mesh(new THREE.CircleGeometry(11, 48), new THREE.MeshLambertMaterial({color: 0xecd3a0})); c.rotation.x = -Math.PI / 2; c.receiveShadow = true; add(c, 0, 0.05, 0);
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, p = B(0.35, 1.5, 0.35, i % 2 ? 0x9a6a3a : 0x7a4f2a); p.rotation.y = a; add(p, Math.sin(a) * 11.6, 0.7, Math.cos(a) * 11.6); } [0.6, 1.15].forEach(y => { const r = mesh(new THREE.TorusGeometry(11.6, 0.1, 8, 64), 0xc99a5a); r.rotation.x = Math.PI / 2; add(r, 0, y, 0); });
    for (let i = 0; i < 24; i++) colliders.push({x: Math.sin(i / 24 * TAU) * 11.6, z: Math.cos(i / 24 * TAU) * 11.6, r: 1.5});
    const l = []; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + 0.14; if (Math.cos(a) < 0.8) l.push([Math.sin(a) * 15.5, Math.cos(a) * 15.5]); } NX.crowd(l, (x, z) => Math.atan2(-x, -z)); K.exit(0, 26, 0xff9a3c); DM.x = null;
  });
  function modele(k, x, s) { const cr = bestiMake(k), g = cr.g, bb = new THREE.Box3().setFromObject(g), h = Math.max(0.5, bb.max.y - bb.min.y), l = Math.max(h, bb.max.x - bb.min.x, bb.max.z - bb.min.z), z = 3.4 / l; g.scale.multiplyScalar(z); g.position.set(x, 0, 0); g.rotation.y = s; worldGroup.add(g); addLabel(g, (h + 0.5), ENEMIES[k].name, ''); return {k, g, anim: cr.anim, x, hp: 100, s}; }
  function combat(pari) {
    const a = DM.a, b = DM.b; K.go(PIT, 'La fosse aux monstres', () => {
      if (DM.x) DM.x.m.forEach(m => worldGroup.remove(m.g)); const pa = note(a) / (note(a) + note(b)), gagne = Math.random() < clamp(0.5 + (pa - 0.5) * 1.15, 0.12, 0.88) ? 0 : 1;
      const tot = [gagne ? 100 : 45 + Math.random() * 45, gagne ? 45 + Math.random() * 45 : 100], coups = []; [0, 1].forEach(i => { const n = 4 + Math.floor(Math.random() * 3); let p = []; for (let j = 0; j < n; j++) p.push(0.6 + Math.random()); const s = p.reduce((u, v) => u + v, 0); p.forEach(v => coups.push([i, v / s * tot[i]])); });
      coups.sort(() => Math.random() - 0.5); const der = coups.map(c => c[0]).lastIndexOf(1 - gagne); coups.push(coups.splice(der, 1)[0]);
      DM.x = {m: [modele(a, -4.5, Math.PI / 2), modele(b, 4.5, -Math.PI / 2)], coups, t: -2.6, i: 0, gagne, pari, fini: false}; player.pos.set(0, 0, 14); player.rot = Math.PI; K.clean(true, true); toast('⚔️ Le duel va commencer…', '#ffc933');
    });
  }
  const PAS = 1.05;
  HOOK.tick.push(dt => {
    const x = DM.x; if (worldId !== PIT || !x) { if (DM.x) DM.x = null; K.hud('k2duel233', null); return; } x.t += dt; const [A, C] = x.m, u = x.t / PAS - x.i, c = x.coups[x.i];
    x.m.forEach((m, i) => { const att = c && x.t > 0 && c[0] === 1 - i, d = i ? -1 : 1, el = att ? Math.sin(clamp(u, 0, 1) * Math.PI) : 0, rec = !att && c && x.t > 0 && u > 0.45 ? Math.sin(clamp((u - 0.45) / 0.55, 0, 1) * Math.PI) : 0, mort = m.hp <= 0; m.g.position.x = m.x * 0.62 + (x.t < 0 ? m.x * 0.38 * clamp(-x.t / 2, 0, 1) : 0) + d * el * 2.7 - d * rec * 0.9; m.g.position.y = el * 0.8 + (x.fini && !mort ? Math.abs(Math.sin(time * 6)) * 0.7 : 0); if (mort) m.g.rotation.z = lerp(m.g.rotation.z, i ? -1.45 : 1.45, Math.min(1, dt * 5)); else try { m.anim(time, x.t < 0 || att, false); } catch (e) { void e; } });
    if (c && x.t > 0 && u > 0.45 && !x.fait) { x.fait = true; const v = x.m[c[0]]; v.hp = Math.max(x.i === x.coups.length - 1 ? 0 : 1, v.hp - c[1]); dmgNum(v.g.position, `-${Math.round(c[1])}`, '#ff5a6a', 3.2); sparks(v.g.position.clone(), 0xffc933, 10, 1.6); sfx('hit', 0.2); camShake = Math.max(camShake, 0.15); }
    if (c && u >= 1 && x.t > 0) { x.i++; x.fait = false; }
    if (!x.coups[x.i] && !x.fini) { x.fini = true; const bon = x.pari === x.gagne, d = K.data('duelm233', {serie: 0, best: 0, n: 0, bon: 0}); d.n++; if (bon) { d.serie++; d.bon++; d.best = Math.max(d.best, d.serie); } else d.serie = 0; K.save(); achCheck(); NX.score('duelmonstres', Math.max(1, d.best)); sfx(bon ? 'level' : 'die', 0.2); toast(bon ? `✅ Bien vu ! ${ENEMIES[x.m[x.gagne].k].name} gagne. Série : ${d.serie}` : `❌ Raté : c’est ${ENEMIES[x.m[x.gagne].k].name} qui gagne. Ta série repart à zéro.`, bon ? '#7ee0a1' : '#ff9a8b'); setTimeout(() => { if (worldId === PIT && DM.x === x) { K.clean(false); openPanel('duelm233'); } }, 2600); }
    const vie = (m, c2) => `<div style="flex:1;min-width:0"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(ENEMIES[m.k].name)}</div><div style="height:9px;border-radius:5px;background:#ffffff33;overflow:hidden"><div style="height:100%;width:${Math.max(0, m.hp)}%;background:${c2}"></div></div></div>`; K.hud('k2duel233', `<div style="display:flex;gap:10px;align-items:center">${vie(A, '#5ab4ff')}<b>⚔️</b>${vie(C, '#ff8a4a')}</div>`, '#ffc933');
  });
  NX.cam(() => worldId === PIT && DM.x ? [0, innerHeight > innerWidth ? 7.5 : 4.6, innerHeight > innerWidth ? 15 : 10.4, 0, 1.5, 0] : null);
  const hasard = () => { const L = MONS(); if (L.length < 2) return; DM.a = L[Math.floor(Math.random() * L.length)]; const pr = L.filter(k => k !== DM.a).sort((p, q) => Math.abs(Math.log(note(p) / note(DM.a))) - Math.abs(Math.log(note(q) / note(DM.a)))).slice(0, 8); DM.b = pr[Math.floor(Math.random() * pr.length)]; };
  PANELS.duelm233 = {title: () => '🥊 Duel de monstres', html: () => {
    const L = MONS(), d = K.data('duelm233', {serie: 0, best: 0, n: 0, bon: 0}); if (L.length < 2) return item('Il te faut deux monstres connus', 'Bats au moins deux sortes de monstres, puis reviens.'); if (!L.includes(DM.a) || !L.includes(DM.b)) hasard();
    const f = (k, i) => `<div style="text-align:center;flex:1;min-width:0">${photo(k, 110)}<div><b>${esc(ENEMIES[k].name)}</b></div><small>❤️ ${ENEMIES[k].hp} · 💥 ${ENEMIES[k].dmg} · 👟 ${ENEMIES[k].speed || 3}</small><div style="margin-top:6px">${btn('dm233', 'Il va gagner !', ` data-i="${i}"`, 'green')}</div></div>`;
    return `<div class="item"><div style="display:flex;gap:8px;align-items:center">${f(DM.a, 0)}<b style="font-size:26px">⚔️</b>${f(DM.b, 1)}</div></div>` + row(btn('dm233h', '🎲 Deux autres monstres', '', 'alt')) + item(`Ta série : ${d.serie} · Ton record : ${d.best}`, `${d.bon} bonne(s) réponse(s) sur ${d.n}. On ne mise pas d’argent.`) +
      `<div class="item"><b>Choisir moi-même</b><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${['a', 'b'].map(q => `<select data-dm233="${q}" aria-label="Monstre" style="flex:1;min-width:140px;min-height:44px">${L.map(k => `<option value="${k}"${DM[q] === k ? ' selected' : ''}>${esc(ENEMIES[k].name)}</option>`).join('')}</select>`).join('')}</div></div>`; }};
  document.addEventListener('change', e => { const q = e.target && e.target.dataset && e.target.dataset.dm233; if (!q) return; DM[q] = e.target.value; if (DM.a === DM.b) hasard(); renderPanel(); });
  ACTS.dm233 = b => { if (!DM.a || !DM.b) return; closePanel(); combat(+b.dataset.i); }; ACTS.dm233h = () => { hasard(); renderPanel(); };

  /* ---------- commandes, succès, aide ---------- */
  K.add({cmd: '/repetition', alias: ['/repetitionboss'], cat: 'combat', title: '🎯 Répétition de boss', desc: 'entraîne-toi contre un boss déjà vu, sans rien perdre', help: 'choisis un boss déjà rencontré, à vitesse normale ou au ralenti. Tu ne perds rien et tu ne gagnes rien.', panel: 'repet233', test: ['/repetitionok', '🎯 Connaître tous les boss (admin)', () => { const d = K.data('vus233', {}); bossListe().forEach(k => { d[k] = 1; }); K.save(); openPanel('repet233'); }]});
  K.add({cmd: '/defiboss', alias: ['/cartesdefi'], cat: 'combat', title: '🃏 Cartes défi des boss', desc: 'choisis des cartes : plus c’est dur, plus le butin est gros', help: 'choisis un boss connu puis des cartes (sans potion, boss plus rapide, temps limité…). Cinq défis bien payés par jour.', panel: 'defi233'});
  K.add({cmd: '/role', alias: ['/monrole'], cat: 'combat', title: '🛡️ Mon rôle de groupe', desc: 'protecteur, soigneur ou attaquant, avec une action pour aider', help: 'choisis un rôle. En donjon, en raid ou près d’un joueur, le bouton rond (touche 6) aide tout le groupe.', panel: 'role233'});
  K.add({cmd: '/duelmonstres', alias: ['/fosse'], cat: 'combat', title: '🥊 Duel de monstres', desc: 'regarde deux monstres se battre et devine le gagnant', help: 'deux monstres que tu connais s’affrontent. Devine le gagnant et bats ton record de bonnes réponses. On ne mise pas d’argent.', panel: 'duelm233'});
  HELP_EXTRA.push('<div class="item"><b>🆘 Relever un ami</b><small>Si un joueur tombe près de toi, il reste à terre 30 secondes. Reste 6 secondes dans son cercle rouge et il se relève avec un peu de vie.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🗡️ Roue des armes</b><small>Garde la touche Tab enfoncée (ou garde le doigt sur une arme de ta barre), vise une arme, puis lâche. Le temps ralentit pendant que tu choisis.</small></div>');
  AIDE_EXTRA.push('Relever un ami : reste 6 secondes près d’un joueur à terre, il se relève avec un peu de vie.', 'Roue des armes : garde Tab (ou le doigt sur ta barre d’armes), vise une arme, puis lâche.');
  ACH.push({id: 'releve233', name: 'Main tendue', what: 'Relève un ami', t: [1], title: 'le Secouriste', get: () => (K.data('releve233', {fois: 0, aide: 0}).aide || 0)}, {id: 'defi233', name: 'Cartes sur table', what: 'Gagne 5 défis de boss', t: [5], title: 'le Défieur', get: () => K.data('defi233', {n: 0, best: {}}).n || 0}, {id: 'rep233', name: 'Bien préparé', what: 'Bats un boss en répétition', t: [1], title: 'le Studieux', get: () => K.data('rep233', {n: 0}).n || 0}, {id: 'duelm233', name: 'Œil de lynx', what: 'Devine 5 gagnants de suite au duel de monstres', t: [5], title: 'l’Œil de lynx', get: () => K.data('duelm233', {serie: 0, best: 0, n: 0, bon: 0}).best || 0});
  if (K.tests) K.tests.combat233 = () => ({T, RO, D, RG, DM, die: () => die(), relever, tomber, lancer, prime, CARTES, agir, combat, hasard, bossListe, vus, MAXI});
})();
