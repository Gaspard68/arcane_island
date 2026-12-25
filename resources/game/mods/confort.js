/* ===== Module « confort » : roue des emotes, feux d’artifice, touches au choix, mode daltonien, alertes du boss, garde-robe, journal des nouveautés ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('confort');
  const C = () => {
    if (!S.confort || typeof S.confort !== 'object' || Array.isArray(S.confort)) S.confort = {};
    const c = S.confort;
    ['feux', 'tires', 'emotes'].forEach(k => { if (typeof c[k] !== 'number' || !isFinite(c[k])) c[k] = 0; });
    if (!Array.isArray(c.garde)) c.garde = [];
    if (c.alertes == null) c.alertes = 1;
    return c;
  };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, d) => `<div class="item"><b>${t}</b><small>${d}</small></div>`;
  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { void e; } };
  const rer = name => { if (panelOpen === name) renderPanel(); };
  const typing = ev => { const t = ev.target; return !!(t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable)); };

  /* =========================================================
     19. ROUE DES EMOTES (touche 0 ou bouton 😀, /emotes)
     ========================================================= */
  /* nouvelles emotes : vues par les autres joueurs grâce au champ « em » de l’état multijoueur */
  EMOTES.coeur = {name: 'Cœur', alias: ['coeur', 'love']};
  EMOTES.joie = {name: 'Joie (sauts)', alias: ['joie', 'youpi']};
  EMOTES.pense = {name: 'Je réfléchis', alias: ['pense', 'reflechir']};
  ['coeur', 'joie', 'pense'].forEach(k => { EMOTE_ALIAS[k] = k; EMOTES[k].alias.forEach(a => { EMOTE_ALIAS[a] = k; }); });
  /* 2.173 : poses plus vivantes, avec l’arrivée en douceur des autres emotes (EMOTE_EXTRA) */
  Object.assign(EMOTE_EXTRA, {
    /* 2.174 : avec coudes et genoux : cœur avec les mains au-dessus de la tête, saut de joie avec élan, main au menton */
    coeur: (t, s, P) => { const sw = s(t * 2), pulse = Math.max(0, s(t * 4.5)) * 0.06; P.aL.x = P.aR.x = -2.35 - pulse; P.aL.z = 0.55; P.aR.z = -0.55; P.eL.z = -1.25; P.eR.z = 1.25; P.eL.x = P.eR.x = -0.3; P.T.z = sw * 0.06; P.H.z = sw * 0.08; P.H.x = -0.15; P.gz = sw * 0.03; },
    joie: (t, s, P) => { const ph = (t * 1.3) % 1, air = ph < 0.5 ? Math.sin(ph / 0.5 * Math.PI) : 0, crouch = ph >= 0.5 ? Math.sin((ph - 0.5) / 0.5 * Math.PI) : 0; P.free = true; P.aL.z = 0.4 + air * 2.3 + crouch * 0.2; P.aR.z = -0.4 - air * 2.3 - crouch * 0.2; P.aL.x = P.aR.x = -0.3 * crouch; P.eL.z = P.eR.z = 0; P.lL.x = P.lR.x = -0.75 * crouch + air * 0.15; P.kL.x = P.kR.x = 1.3 * crouch + air * 0.35; P.y = air * 0.55 - crouch * 0.3; P.T.x = crouch * 0.3 - air * 0.06; P.H.x = -0.2 * air; },
    pense: (t, s, P) => { const tap = Math.max(0, s(t * 4.5)) * 0.2; P.aR.x = -0.85; P.aR.z = 0.1; P.eR.x = -2.25; P.eR.z = 0.25; P.aL.x = -0.35; P.aL.z = -0.15; P.eL.x = -1.45; P.eL.z = -0.6; P.H.x = 0.2 + s(t * 1.4) * 0.04; P.H.y = s(t * 0.7) * 0.22; P.H.z = 0.1; P.T.x = 0.05; P.lR.x = -tap * 0.3; P.kR.x = tap * 0.5; }
  });
  const WHEEL = [['wave', '👋', 'Saluer'], ['dance', '💃', 'Danser'], ['laugh', '😂', 'Rire'], ['clap', '👏', 'Applaudir'], ['sit', '🪑', 'S’asseoir'], ['coeur', '❤️', 'Cœur'],
    ['joie', '🥳', 'Joie'], ['dance3', '🌀', 'Toupie'], ['flex', '💪', 'Muscles'], ['pense', '🤔', 'Réfléchir'], ['salute', '🫡', 'Salut'], ['lie', '😴', 'Dodo']];
  let wheelEl = null;
  function wheelClose() { if (wheelEl) { wheelEl.remove(); wheelEl = null; } }
  function wheelOpen() {
    if (!S || !running) return;
    if (wheelEl) { wheelClose(); return; }
    if (panelOpen) closePanel();
    const w = document.createElement('div'); wheelEl = w;
    w.style.cssText = 'position:fixed;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;background:rgba(20,24,48,.35)';
    const couche = innerHeight <= 500 && innerWidth > innerHeight; /* 2.271 : téléphone couché : la roue tient en hauteur et les messages rapides passent à côté */
    const R0 = couche ? Math.min(150, (innerHeight - 98) / 2) : Math.min(150, Math.min(innerWidth, innerHeight) * 0.36);
    let h = `<div style="position:relative;flex:none;width:${R0 * 2 + 90}px;height:${R0 * 2 + 90}px">`;
    h += `<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:${R0 * 2 + 70}px;height:${R0 * 2 + 70}px;border-radius:50%;background:rgba(255,255,255,.75);border:3px solid #1d2340"></div>`;
    h += `<button class="btn alt" data-em="stop" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);min-width:70px">✋ Stop</button>`;
    WHEEL.forEach(([k, ic, nm], i) => {
      const a = i / WHEEL.length * Math.PI * 2 - Math.PI / 2, x = Math.cos(a) * R0, y = Math.sin(a) * R0;
      h += `<button class="btn" data-em="${k}" title="${nm}" style="position:absolute;left:50%;top:50%;transform:translate(calc(-50% + ${x.toFixed(0)}px),calc(-50% + ${y.toFixed(0)}px));width:66px;height:66px;border-radius:50%;padding:2px;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1"><span style="font-size:24px">${ic}</span><span style="font-size:10px">${nm}</span></button>`;
    });
    h += '</div>';
    if (typeof window.qm41Html === 'function') { if (couche) { w.style.gap = '10px'; h += `<div style="flex:0 1 auto;min-width:0">${window.qm41Html()}</div>`; } else { w.style.flexDirection = 'column'; w.style.overflow = 'auto'; w.style.justifyContent = 'safe center'; h += window.qm41Html(); } } /* 2.209 : messages rapides sous la roue */
    w.innerHTML = h;
    w.addEventListener('click', e => {
      const q = e.target.closest && e.target.closest('[data-qm]'); if (q) { wheelClose(); window.qm41Say(+q.dataset.qm); return; }
      const b = e.target.closest && e.target.closest('[data-em]');
      if (!b) { wheelClose(); return; }
      const k = b.dataset.em; wheelClose();
      if (k === 'stop') { if (player.emote) { player.emote = null; P.g.rotation.set(0, 0, 0); P.g.position.y = 0; } return; }
      if (!EMOTES[k]) return;
      startEmote(k);
      if (player.emote && player.emote.k === k) { C().emotes++; persist(); try { achCheck(); } catch (er) { void er; } }
    });
    document.body.appendChild(w);
  }
  /* bouton 😀 à gauche de l’écran */
  const wheelBtn = document.createElement('button');
  wheelBtn.id = 'confortWheel'; /* 2.172 : caché quand le menu est ouvert */
  wheelBtn.className = 'btn alt'; wheelBtn.textContent = '😀'; wheelBtn.title = 'Roue des emotes';
  wheelBtn.setAttribute('aria-label', 'Roue des emotes');
  wheelBtn.style.cssText = 'position:fixed;left:10px;top:44%;z-index:6;width:44px;height:44px;border-radius:50%;padding:0;font-size:22px;display:none';
  wheelBtn.addEventListener('click', e => { e.stopPropagation(); wheelOpen(); });
  document.body.appendChild(wheelBtn);
  /* cœurs qui montent au-dessus des joueurs qui font l’emote « Cœur » */
  let heartTex = null;
  const heartMat = () => {
    if (!heartTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.font = '48px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ff3b6b'; x.fillText('❤', 32, 36); heartTex = new THREE.CanvasTexture(c); }
    return new THREE.SpriteMaterial({map: heartTex, transparent: true, depthWrite: false});
  };
  const HEARTS = []; let heartT = 0;
  function heartAt(x, y, z) { const sp = new THREE.Sprite(heartMat()); sp.scale.setScalar(0.6); sp.position.set(x + (Math.random() - 0.5) * 0.6, y, z + (Math.random() - 0.5) * 0.6); scene.add(sp); HEARTS.push({sp, t: 0}); }
  function heartsTick(dt) {
    heartT -= dt;
    if (heartT <= 0) {
      heartT = 0.35;
      if (player.emote && player.emote.k === 'coeur') heartAt(player.pos.x, (player.jy || 0) + 2.6, player.pos.z);
      if (MP.on && MP.remotes) MP.remotes.forEach(R => { if (R.p && R.p.em === 'coeur' && R.root && R.root.visible !== false) heartAt(R.root.position.x, 2.6, R.root.position.z); });
    }
    for (let i = HEARTS.length - 1; i >= 0; i--) {
      const o = HEARTS[i]; o.t += dt; o.sp.position.y += dt * 1.3; o.sp.material.opacity = Math.max(0, 1 - o.t / 1.5);
      if (o.t >= 1.5) { scene.remove(o.sp); o.sp.material.dispose(); HEARTS.splice(i, 1); }
    }
  }
  CMDS['/emotes'] = () => wheelOpen();
  CMDS['/roue'] = () => wheelOpen();

  /* =========================================================
     54. TOUCHES AU CHOIX (/touches) — enregistrées dans le navigateur
     ========================================================= */
  const ACTIONS = [
    ['avancer', 'Avancer', 'z'], ['reculer', 'Reculer', 's'], ['gauche', 'Aller à gauche', 'q'], ['droite', 'Aller à droite', 'd'],
    ['attaque', 'Attaquer', 'x'], ['saut', 'Sauter', ' '], ['interagir', 'Parler / ouvrir (E)', 'e'], ['monture', 'Monture', 'r'],
    ['voler', 'Voler', 'f'], ['special', 'Attaque spéciale', 'g'], ['transfo', 'Transformation', 't'], ['potion', 'Potion de vie', 'h'],
    ['mana', 'Potion de mana', 'u'], ['sac', 'Sac', 'i'], ['quetes', 'Quêtes', 'j'], ['ecurie', 'Écurie', 'b'],
    ['commandes', 'Commandes', 'c'], ['vue', 'Changer de vue', 'v'], ['joueurs', 'Multijoueur', 'p'], ['son', 'Couper le son', 'm'],
    ['roue', 'Roue des emotes', '0']
  ];
  const DEF = {}; ACTIONS.forEach(([a, , d]) => { DEF[a] = d; });
  let BIND = {}; try { BIND = JSON.parse(lsGet('confort_touches', '{}')) || {}; } catch (e) { BIND = {}; }
  const keyOf = a => (BIND[a] != null ? BIND[a] : DEF[a]);
  window.confortKeyOf = keyOf; /* 2.217 : la manette appuie sur la touche choisie pour chaque action */
  let TR = {};
  const BLOCK = '__block';
  function buildTR() {
    TR = {};
    ACTIONS.forEach(([a]) => { if (a !== 'roue' && keyOf(a) !== DEF[a]) TR[DEF[a]] = BLOCK; });
    ACTIONS.forEach(([a]) => { const b = keyOf(a); if (a === 'roue') TR[b] = 'roue'; else if (b !== DEF[a]) TR[b] = a; });
  }
  buildTR();
  const keyName = k => k === ' ' ? 'Espace' : k === 'shift' ? 'Maj' : k.length === 1 ? k.toUpperCase() : k;
  let waitKey = null, FAKE = false;
  function fakeKey(type, key, rep) {
    FAKE = true;
    try { (document.body || document).dispatchEvent(new KeyboardEvent(type, {key, bubbles: true, cancelable: true, repeat: !!rep})); } catch (e) { void e; } finally { FAKE = false; }
  }
  window.addEventListener('keydown', ev => {
    if (FAKE) return;
    const k = (ev.key || '').toLowerCase();
    if (waitKey) {
      if (typing(ev)) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      const a = waitKey; waitKey = null;
      if (k === 'escape') { rer('confort_touches'); return; }
      if (k.length !== 1 || k === '/') { toast('Choisis une lettre, un chiffre ou Espace', '#ff9a8b'); rer('confort_touches'); return; }
      const other = ACTIONS.find(([b]) => b !== a && keyOf(b) === k);
      if (other) { toast(`La touche ${keyName(k)} sert déjà à : ${other[1]}`, '#ff9a8b'); rer('confort_touches'); return; }
      if (k === DEF[a]) delete BIND[a]; else BIND[a] = k;
      lsSet('confort_touches', JSON.stringify(BIND)); buildTR(); sfx('click', 0.05);
      toast(`⌨️ ${ACTIONS.find(x => x[0] === a)[1]} : touche ${keyName(k)}`, '#7ee0a1');
      rer('confort_touches'); return;
    }
    if (wheelEl && k === 'escape') { ev.preventDefault(); ev.stopImmediatePropagation(); wheelClose(); return; }
    if (!running || !S || typing(ev) || ev.ctrlKey || ev.metaKey) return;
    if (panelOpen || mgOpen || chatOpen || (typeof mapOpen !== 'undefined' && mapOpen) || voyage) return;
    const to = TR[k];
    if (to == null) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    if (to === BLOCK) return;
    if (to === 'roue') { if (!ev.repeat) wheelOpen(); return; }
    fakeKey('keydown', DEF[to], ev.repeat);
  }, true);
  window.addEventListener('keyup', ev => {
    if (FAKE || typing(ev)) return;
    const to = TR[(ev.key || '').toLowerCase()];
    if (to == null || to === 'roue') return;
    ev.stopImmediatePropagation();
    if (to !== BLOCK) fakeKey('keyup', DEF[to]);
  }, true);
  PANELS.confort_touches = {
    title: () => '⌨️ Touches au choix',
    html: () => {
      let h = item('Change les touches du clavier', 'Clique sur « Changer » puis appuie sur la nouvelle touche (Échap pour annuler). Tes touches sont gardées sur cet appareil. Les flèches marchent toujours pour bouger.');
      h += '<div class="bgrid">' + ACTIONS.map(([a, nm]) => {
        const k = keyOf(a), mod = k !== DEF[a];
        return `<div class="item"${mod ? ' style="background:#fff7d6"' : ''}><b>${nm} : <span style="font-size:18px">${waitKey === a ? '…' : esc(keyName(k))}</span></b>`
          + `<div class="row" style="gap:6px;flex-wrap:wrap">${waitKey === a ? '<small>Appuie sur une touche…</small>' : btn('confort_bind', 'Changer', ` data-k="${a}"`)}${mod ? btn('confort_unbind', `Remettre ${esc(keyName(DEF[a]))}`, ` data-k="${a}"`, 'alt') : ''}</div></div>`;
      }).join('') + '</div>';
      h += `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${btn('confort_bindreset', '↺ Toutes les touches d’origine', '', 'red')}</div>`;
      return h;
    }
  };
  ACTS.confort_bind = b => { waitKey = b.dataset.k; renderPanel(); };
  ACTS.confort_unbind = b => { delete BIND[b.dataset.k]; lsSet('confort_touches', JSON.stringify(BIND)); buildTR(); renderPanel(); };
  ACTS.confort_bindreset = () => { BIND = {}; lsSet('confort_touches', '{}'); buildTR(); toast('Touches d’origine remises', '#c9bfff'); renderPanel(); };
  CMDS['/touches'] = () => { waitKey = null; openPanel('confort_touches'); };

  /* =========================================================
     21. FEUX D’ARTIFICE (/feux)
     ========================================================= */
  const FW = [];
  const PALETTE = [0xff3b5c, 0xffd23f, 0x3bd6ff, 0x7eff6a, 0xc46bff, 0xff8a2a, 0xffffff, 0xff6bd6];
  const packPrice = n => Math.round((150 + (S.level || 1) * 15) * n * (n >= 20 ? 0.8 : 1) / 5) * 5;
  function fwSound(boom, vol) {
    try {
      if (typeof actx === 'undefined' || !actx || AU.mute || !(AU.sfx > 0)) return;
      const ctx = actx, t = ctx.currentTime, out = (typeof sfxBus !== 'undefined' && sfxBus) || ctx.destination, v = Math.max(0.001, vol * (AU.sfx || 1));
      if (boom) {
        const len = Math.floor(ctx.sampleRate * 1.2), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
        const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        src.buffer = buf; f.type = 'lowpass'; f.frequency.value = 1100; g.gain.setValueAtTime(v * 0.5, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 1.2);
        src.connect(f); f.connect(g); g.connect(out); src.start(t);
      } else {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(700, t); o.frequency.exponentialRampToValueAtTime(2200, t + 1);
        g.gain.setValueAtTime(v * 0.05, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 1.05);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 1.1);
      }
    } catch (e) { void e; }
  }
  function fwLaunch(x, z, seed) {
    const r = rng(seed || 1), y0 = (typeof hAt === 'function' ? hAt(x, z) : 0) + 1;
    const col = PALETTE[Math.floor(r() * PALETTE.length)], col2 = PALETTE[Math.floor(r() * PALETTE.length)];
    const rk = glowSprite(col, 1.3); rk.position.set(x, y0, z); scene.add(rk);
    const dist = Math.hypot(x - player.pos.x, z - player.pos.z), vol = Math.max(0, 1 - dist / 80);
    if (vol > 0) fwSound(false, vol);
    FW.push({rk, t: 0, dur: 1 + r() * 0.3, x: x + (r() - 0.5) * 6, z: z + (r() - 0.5) * 6, x0: x, z0: z, y0, top: y0 + 16 + r() * 10, col, col2, shape: Math.floor(r() * 4), r, vol});
  }
  function fwBurst(f) {
    const N = 150, pos = new Float32Array(N * 3), cols = new Float32Array(N * 3), vel = [], c1 = new THREE.Color(f.col), c2 = new THREE.Color(f.col2), r = f.r;
    for (let i = 0; i < N; i++) {
      pos[i * 3] = f.x; pos[i * 3 + 1] = f.top; pos[i * 3 + 2] = f.z;
      let vx, vy, vz;
      if (f.shape === 1) { const a = i / N * Math.PI * 2; vx = Math.cos(a) * 9; vy = Math.sin(a) * 9; vz = (r() - 0.5) * 1.5; }
      else if (f.shape === 2) { const a = i / N * Math.PI * 2, hx = 16 * Math.pow(Math.sin(a), 3), hy = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); vx = hx * 0.55; vy = hy * 0.55; vz = (r() - 0.5) * 1.2; }
      else { const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u), sp = (f.shape === 3 ? 6 + r() * 6 : 9 + r() * 2); vx = s * Math.cos(a) * sp; vy = u * sp; vz = s * Math.sin(a) * sp; }
      vel.push([vx, vy, vz]);
      const c = (f.shape === 3 ? r() < 0.5 : i % 2) ? c1 : c2; cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const mat = new THREE.PointsMaterial({size: 1.1, map: glowTex, vertexColors: true, transparent: true, blending: ADD, depthWrite: false, sizeAttenuation: true});
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
    const fl = glowSprite(f.col, 9); fl.position.set(f.x, f.top, f.z); scene.add(fl);
    if (f.vol > 0) fwSound(true, f.vol);
    return {pts, vel, fl, t: 0};
  }
  function fwTick(dt) {
    for (let i = FW.length - 1; i >= 0; i--) {
      const f = FW[i];
      if (!f.b) {
        f.t += dt; const p = Math.min(1, f.t / f.dur), e = 1 - (1 - p) * (1 - p);
        f.rk.position.set(f.x0 + (f.x - f.x0) * p, f.y0 + (f.top - f.y0) * e, f.z0 + (f.z - f.z0) * p);
        if (p >= 1) { scene.remove(f.rk); f.rk.material.dispose(); f.b = fwBurst(f); }
        continue;
      }
      const b = f.b; b.t += dt;
      const a = b.pts.geometry.attributes.position, arr = a.array, drag = Math.pow(0.35, dt);
      for (let j = 0; j < b.vel.length; j++) { const v = b.vel[j]; v[0] *= drag; v[1] = v[1] * drag - 4 * dt; v[2] *= drag; arr[j * 3] += v[0] * dt; arr[j * 3 + 1] += v[1] * dt; arr[j * 3 + 2] += v[2] * dt; }
      a.needsUpdate = true;
      b.pts.material.opacity = Math.max(0, 1 - b.t / 2.4); b.pts.material.size = 1.1 * (1 - b.t / 4);
      b.fl.material.opacity = Math.max(0, 1 - b.t * 3);
      if (b.t >= 2.4) { scene.remove(b.pts); scene.remove(b.fl); b.pts.geometry.dispose(); b.pts.material.dispose(); b.fl.material.dispose(); FW.splice(i, 1); }
    }
  }
  window.fwLaunch = fwLaunch; /* 2.211 : le Nouvel An s'en sert pour son feu d'artifice */
  function fwFire(n) {
    const c = C(); n = Math.min(n, c.feux);
    if (n <= 0) { toast('Tu n’as plus de feux d’artifice : achètes-en (/feux)', '#ff9a8b'); return; }
    if (W && W.underwater) { toast('Pas de feux d’artifice sous l’eau !', '#ff9a8b'); return; }
    c.feux -= n; c.tires += n; persist();
    for (let i = 0; i < n; i++) setTimeout(() => {
      if (!running) return;
      const seed = (Math.floor(Math.random() * 1e9) + 1), x = player.pos.x, z = player.pos.z;
      fwLaunch(x, z, seed);
      try { if (typeof mpFx === 'function') mpFx({k: 'confort_feux', s: seed}); } catch (e) { void e; }
    }, i * 380);
    toast(n > 1 ? `🎆 Bouquet de ${n} feux d’artifice !` : '🎆 Feu d’artifice lancé !', '#ffd23f');
    try { achCheck(); } catch (e) { void e; }
    rer('confort_feux');
  }
  /* les feux des autres joueurs arrivent par le canal « client-fx » (k = 'confort_feux') */
  const mpFxIn0 = window.mpFxIn;
  if (typeof mpFxIn0 === 'function') {
    window.mpFxIn = function (id, d) {
      if (d && d.k === 'confort_feux') {
        const R = MP.remotes.get(id); if (!R || !d.i || d.i <= (R.fxSeen || 0)) return;
        R.fxSeen = d.i;
        if (running && d.x != null && d.z != null) fwLaunch(+d.x, +d.z, +d.s || 1);
        return;
      }
      return mpFxIn0.apply(this, arguments);
    };
  }
  PANELS.confort_feux = {
    title: () => '🎆 Feux d’artifice',
    html: () => {
      const c = C(), p5 = packPrice(5), p20 = packPrice(20);
      let h = item(`Tu as ${fmt(c.feux)} feu${c.feux > 1 ? 'x' : ''} d’artifice`, 'Lance-les où tu veux : ils explosent en couleurs dans le ciel (encore plus beau la nuit !). Les joueurs de ta session les voient aussi.');
      h += `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('confort_fire', '🚀 Lancer 1', ' data-n="1"', 'green')}${btn('confort_fire', '🎇 Bouquet de 5', ' data-n="5"', 'green')}</div>`;
      h += '<b>Acheter</b><div class="bgrid">';
      h += `<div class="item"><b>📦 Paquet de 5</b><small>${fmt(p5)} $</small>${btn('confort_buy', 'Acheter', ' data-n="5"')}</div>`;
      h += `<div class="item"><b>🎁 Grand paquet de 20</b><small>${fmt(p20)} $ (−20 %)</small>${btn('confort_buy', 'Acheter', ' data-n="20"')}</div></div>`;
      h += `<small>Feux lancés en tout : ${fmt(c.tires)}</small>`;
      return h;
    }
  };
  ACTS.confort_buy = b => {
    const n = +b.dataset.n === 20 ? 20 : 5, p = packPrice(n);
    if (S.gold < p) { toast(`Il te faut ${fmt(p)} $`, '#ff9a8b'); sfx('error'); return; }
    S.gold -= p; C().feux += n; sfx('coin', 0.2); persist(); try { refreshHud(true); } catch (e) { void e; }
    toast(`🎆 +${n} feux d’artifice !`, '#7ee0a1'); renderPanel();
  };
  ACTS.confort_fire = b => { const n = +b.dataset.n || 1; closePanel(); fwFire(n); };
  CMDS['/feux'] = () => openPanel('confort_feux');
  CMDS['/feu'] = () => fwFire(1);
  CMDS['/feuxtest'] = () => { if (!adminOk()) return; C().feux += 20; persist(); log('Admin : +20 feux d’artifice.', '#c9bfff'); openPanel('confort_feux'); };
  GIFT_KINDS.feux = {label: '🎆 Feux d’artifice', max: 100, list: () => [['feu', 'Feu d’artifice']], name: () => 'Feu d’artifice', give: (k, n) => { C().feux += Math.max(0, Math.floor(+n || 0)); persist(); }};

  /* =========================================================
     55. MODE DALTONIEN (Compte → Mode daltonien)
     ========================================================= */
  const DALTO = {'': 'Désactivé', deut: 'Deutéranopie (vert)', prot: 'Protanopie (rouge)', trit: 'Tritanopie (bleu)', achro: 'Achromatopsie (aucune couleur)'}; /* 2.212 : 4e réglage */
  const SIM = {
    prot: [[0.567, 0.433, 0], [0.558, 0.442, 0], [0, 0.242, 0.758]],
    deut: [[0.625, 0.375, 0], [0.7, 0.3, 0], [0, 0.3, 0.7]],
    trit: [[0.95, 0.05, 0], [0, 0.433, 0.567], [0, 0.475, 0.525]]
  };
  /* « daltonisation » : les différences de couleurs invisibles sont renvoyées vers des couleurs visibles */
  function daltoMatrix(kind) {
    /* 2.212 : achromatopsie = noir et blanc bien contrasté ; force réglable (S.confort.daltoI, 30 à 100 %) */
    if (kind === 'achro') { const L = [0.299, 0.587, 0.114]; return [L, L, L].map(r => r.concat([0, 0]).join(' ')).join(' ') + ' 0 0 0 1 0'; }
    const s = SIM[kind], sh = kind === 'trit' ? [[1, 0, 0.7], [0, 1, 0.7], [0, 0, 0]] : [[0, 0, 0], [0.7, 1, 0], [0.7, 0, 1]], M = [];
    for (let i = 0; i < 3; i++) {
      M.push([]);
      for (let j = 0; j < 3; j++) { let v = i === j ? 1 : 0; for (let k = 0; k < 3; k++) v += sh[i][k] * ((k === j ? 1 : 0) - s[k][j]); M[i].push(+v.toFixed(4)); }
    }
    const k = daltoK();
    return M.map((r, i) => r.map((v, j) => +((i === j ? 1 : 0) + k * (v - (i === j ? 1 : 0))).toFixed(4)).concat([0, 0]).join(' ')).join(' ') + ' 0 0 0 1 0';
  }
  const DALTO_SEL = ['#c', '#mini', '#hpBar', '#mpBar', '#xpBar', '#bossBar', '#hotbar', '#panel', '#bigMap'];
  function daltoK() { const v = +lsGet('confort_daltoI', '100'); return Math.max(0.3, Math.min(1, (isFinite(v) ? v : 100) / 100)); }
  function daltoApply(kind) {
    if (!SIM[kind] && kind !== 'achro') kind = '';
    let svg = document.getElementById('confort_dsvg');
    if (kind && !svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.id = 'confort_dsvg';
      svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden'); svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML = '<filter id="confort_dfilt" color-interpolation-filters="linearRGB"><feColorMatrix id="confort_dmat" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0"/></filter>';
      document.body.appendChild(svg);
    }
    if (kind) { const m = document.getElementById('confort_dmat'); if (m) m.setAttribute('values', daltoMatrix(kind)); }
    /* 2.212 : tout l’écran (monde, boutons, fenêtres, textes, icônes) au lieu de quelques morceaux */
    DALTO_SEL.forEach(sel => { const el = document.querySelector(sel); if (el) el.style.filter = ''; });
    document.documentElement.style.filter = kind ? `url(#confort_dfilt) contrast(${kind === 'achro' ? 1.25 : 1.08})` : '';
    document.documentElement.classList.toggle('confort_dalto', !!kind);
  }
  daltoApply(lsGet('confort_dalto', ''));
  ACTS.confort_dalto = b => {
    const k = SIM[b.dataset.k] || b.dataset.k === 'achro' ? b.dataset.k : '';
    C().dalto = k; persist(); lsSet('confort_dalto', k); daltoApply(k);
    toast(k ? `👁️ Mode daltonien : ${DALTO[k]}` : 'Mode daltonien désactivé', '#c9bfff'); renderPanel();
  };
  CMDS['/daltonien'] = () => openPanel('account');
  document.addEventListener('input', e => {
    if (!e.target || e.target.id !== 'confort_daltoI') return;
    lsSet('confort_daltoI', e.target.value); if (S) { C().daltoI = +e.target.value; persist(); }
    const v = document.getElementById('confort_daltoIv'); if (v) v.textContent = e.target.value + ' %';
    daltoApply((S && S.confort && S.confort.dalto) || lsGet('confort_dalto', ''));
  });
  /* section ajoutée dans la fenêtre Compte, juste après la langue */
  const accountHtml = () => {
    const cur = (S && S.confort && S.confort.dalto) || '';
    return `<div class="item" id="confort_acc"><b>👁️ Mode daltonien</b><small>Change toutes les couleurs de l’écran (monde, boutons, fenêtres, carte, barres de vie, raretés) pour mieux les distinguer. Tu peux régler la force.</small>`
      + `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">${Object.entries(DALTO).map(([k, nm]) => `<button class="btn ${cur === k ? 'green' : 'alt'}" data-act="confort_dalto" data-k="${k}" aria-pressed="${cur === k}">${nm}</button>`).join('')}</div>`
      + (cur && cur !== 'achro' ? `<label class="row" style="gap:8px;align-items:center;margin-top:6px"><small>${__t('Force')}</small><input type="range" id="confort_daltoI" min="30" max="100" step="5" value="${Math.round(daltoK() * 100)}" style="flex:1"><b id="confort_daltoIv">${Math.round(daltoK() * 100)} %</b></label>` : '')
      + `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px"><button class="btn alt" data-act="cmd" data-cmd="/touches">⌨️ Touches</button><button class="btn alt" data-act="cmd" data-cmd="/alertes">🔔 Alertes</button><button class="btn alt" data-act="cmd" data-cmd="/garderobe">👗 Garde-robe</button><button class="btn alt" data-act="cmd" data-cmd="/nouveautes">📰 Nouveautés</button></div></div>`;
  };
  const renderPanel0 = window.renderPanel;
  if (typeof renderPanel0 === 'function') {
    window.renderPanel = function () {
      const r = renderPanel0.apply(this, arguments);
      try {
        if (panelOpen === 'account' && S) {
          const body = document.getElementById('panelBody');
          if (body && !document.getElementById('confort_acc')) { const first = body.firstElementChild; if (first) first.insertAdjacentHTML('afterend', accountHtml()); else body.insertAdjacentHTML('afterbegin', accountHtml()); }
        }
      } catch (e) { void e; }
      return r;
    };
  }

  /* =========================================================
     56. ALERTES DU BOSS (/alertes)
     ========================================================= */
  const fired = new Set(); let alertT = 0;
  function alertNow(txt) {
    toast(txt, '#ffd23f'); log(txt, '#ffd23f'); sfx('special', 0.5);
    const c = C();
    try { if (c.notif && typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) new Notification('Arcane Island', {body: txt}); } catch (e) { void e; }
  }
  function alertsTick(dt) {
    alertT -= dt; if (alertT > 0) return; alertT = 1;
    const c = C(); if (!c.alertes || typeof sbNextIn !== 'function') return;
    const now = srvNow(), toBoss = sbNextIn(now), toInv = (toBoss + 3600000) % 7200000;
    [['boss', toBoss], ['inv', toInv]].forEach(([type, rem]) => {
      [300000, 60000].forEach(th => {
        if (rem > th || rem <= th - 20000) return;
        const key = type + ':' + Math.round((now + rem) / 60000) + ':' + th;
        if (fired.has(key)) return; fired.add(key);
        const m = th / 60000;
        alertNow(type === 'boss' ? `💀 Le boss géant arrive dans ${m} minute${m > 1 ? 's' : ''} sur les îles principales !` : `⚔️ L’invasion de l’Île du Commerce commence dans ${m} minute${m > 1 ? 's' : ''} !`);
      });
    });
  }
  PANELS.confort_alertes = {
    title: () => '🔔 Alertes du boss',
    html: () => {
      const c = C(), perm = typeof Notification === 'undefined' ? 'none' : Notification.permission;
      const nb = typeof sbNextIn === 'function' ? Math.ceil(sbNextIn(srvNow()) / 60000) : 0;
      let h = item('Ne rate plus le boss géant', `Un message et un son 5 minutes puis 1 minute avant le boss géant (toutes les 2 heures, heures paires de Paris) et avant l’invasion de l’Île du Commerce (heures impaires). Prochain boss dans environ ${nb} min.`);
      h += `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('confort_alert', c.alertes ? '🔔 Alertes activées' : '🔕 Alertes coupées', ' data-k="on"', c.alertes ? 'green' : 'alt')}</div>`;
      h += item('Notifications du navigateur', perm === 'none' ? 'Ton navigateur ne sait pas faire de notifications.' : 'Une notification même quand le jeu est dans un autre onglet.' + (perm === 'denied' ? ' Elles sont bloquées : autorise-les dans les réglages du navigateur.' : ''));
      if (perm !== 'none') h += `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('confort_alert', c.notif && perm === 'granted' ? '✅ Notifications activées' : 'Activer les notifications', ' data-k="notif"', c.notif && perm === 'granted' ? 'green' : 'alt')}</div>`;
      return h;
    }
  };
  ACTS.confort_alert = b => {
    const c = C();
    if (b.dataset.k === 'on') { c.alertes = c.alertes ? 0 : 1; persist(); renderPanel(); return; }
    if (c.notif) { c.notif = 0; persist(); renderPanel(); return; }
    try {
      Notification.requestPermission().then(p => { c.notif = p === 'granted' ? 1 : 0; persist(); if (p !== 'granted') toast('Notifications refusées par le navigateur', '#ff9a8b'); rer('confort_alertes'); });
    } catch (e) { toast('Notifications impossibles ici', '#ff9a8b'); }
  };
  CMDS['/alertes'] = () => openPanel('confort_alertes');
  CMDS['/alertetest'] = () => { if (!adminOk()) return; alertNow('💀 (test) Le boss géant arrive dans 5 minutes sur les îles principales !'); };

  /* =========================================================
     57. GARDE-ROBE (/garderobe) : 6 tenues enregistrées
     ========================================================= */
  const GMAX = 6;
  const hx = v => '#' + ((+v || 0) & 0xffffff).toString(16).padStart(6, '0');
  function gSnap(name) {
    const T = S.teintures || {};
    return {n: String(name || '').slice(0, 20), custom: S.custom || null, look: JSON.parse(JSON.stringify(S.look || {})), keepLook: !!S.keepLook, title: S.title || '', armure: T.armure || null};
  }
  function gWear(p) {
    if (!p) return;
    let miss = false;
    if (p.custom && !(OUTFITS[p.custom] && hasOutfit(p.custom))) miss = true;
    S.custom = p.custom && OUTFITS[p.custom] && hasOutfit(p.custom) ? p.custom : null;
    S.look = JSON.parse(JSON.stringify(p.look || {})); S.keepLook = !!p.keepLook; S.ssj = 0;
    S.title = p.title || '';
    if (S.teintures) { if (p.armure && S.teintures.owned && S.teintures.owned[p.armure]) S.teintures.armure = p.armure; else if (!p.armure) S.teintures.armure = null; }
    try { lookApply(true); } catch (e) { persist(); }
    try { if (typeof updateSsjBtn === 'function') updateSsjBtn(); } catch (e) { void e; }
    sfx('magic', 0.2); toast(`👗 Tenue « ${p.n || 'sans nom'} » mise !${miss ? ' (tu n’as plus la tenue spéciale)' : ''}`, '#7ee0a1');
  }
  PANELS.confort_garde = {
    title: () => '👗 Garde-robe',
    html: () => {
      const c = C(), G = c.garde;
      let h = item('Tes tenues préférées', `Enregistre jusqu’à ${GMAX} looks (tenue, couleurs, coiffure, teinture d’armure et titre) et remets-les d’un seul clic. Change ton look dans Profil, puis enregistre-le ici.`);
      if (G.length < GMAX) h += `<div class="item"><b>Enregistrer mon look actuel</b><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px"><input id="confort_gname" maxlength="20" placeholder="Nom (ex : Combat)" style="flex:1;min-width:120px">${btn('confort_gsave', '💾 Enregistrer', '', 'green')}</div></div>`;
      else h += '<small>Garde-robe pleine : remplace ou supprime une tenue.</small>';
      h += '<div class="bgrid">' + G.map((p, i) => {
        const L = p.look || {}, dots = ['shirt', 'pants', 'hair', 'skin'].filter(k => L[k] != null).map(k => `<i style="display:inline-block;width:14px;height:14px;border-radius:50%;border:2px solid #1d2340;background:${hx(L[k])}"></i>`).join(' ');
        const on = p.custom ? (OUTFITS[p.custom] ? OUTFITS[p.custom].name : p.custom) : 'Tenue de base';
        return `<div class="item"><b>${esc(p.n || 'Tenue ' + (i + 1))}</b><small>${esc(on)}${p.title ? ' · « ' + esc(p.title) + ' »' : ''}</small><div>${dots}</div>`
          + `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('confort_gwear', 'Mettre', ` data-i="${i}"`, 'green')}${btn('confort_gover', 'Remplacer', ` data-i="${i}"`, 'alt')}${btn('confort_gdel', '✕', ` data-i="${i}"`, 'red')}</div></div>`;
      }).join('') + '</div>';
      return h;
    }
  };
  ACTS.confort_gsave = () => {
    const c = C(); if (c.garde.length >= GMAX) return;
    const inp = document.getElementById('confort_gname'), n = (inp && inp.value.trim()) || 'Tenue ' + (c.garde.length + 1);
    c.garde.push(gSnap(n)); persist(); sfx('item', 0.2); toast(`💾 Tenue « ${n} » enregistrée`, '#7ee0a1'); renderPanel();
  };
  ACTS.confort_gwear = b => { const p = C().garde[+b.dataset.i]; gWear(p); renderPanel(); };
  ACTS.confort_gover = b => { const c = C(), i = +b.dataset.i; if (!c.garde[i]) return; c.garde[i] = gSnap(c.garde[i].n); persist(); toast('Tenue remplacée par ton look actuel', '#7ee0a1'); renderPanel(); };
  ACTS.confort_gdel = b => { const c = C(); c.garde.splice(+b.dataset.i, 1); persist(); renderPanel(); };
  CMDS['/garderobe'] = () => openPanel('confort_garde');

  /* =========================================================
     58. JOURNAL DES NOUVEAUTÉS (/nouveautes)
     ========================================================= */
  const ICONS = [[/boss/i, '💀'], [/montur|écurie|elevage|élevage/i, '🐴'], [/guilde/i, '🏳️'], [/pêch|poisson/i, '🎣'], [/arme|épée|forge/i, '⚔️'], [/langue|anglais|tradu/i, '🌐'],
    [/île|monde/i, '🏝️'], [/quête|histoire/i, '📜'], [/donjon|tour/i, '🏰'], [/ferme|potager|récolte/i, '🌾'], [/saison|passe/i, '🎟️'], [/compagnon/i, '🐾'], [/carte|trésor/i, '🗺️'],
    [/alchimie|potion/i, '🧪'], [/son|musique|pas /i, '🔊'], [/admin/i, '🛡️'], [/joueur|multijoueur|session|tchat/i, '👥'], [/argent|\$|banque/i, '💰'], [/mini-jeu|jeu/i, '🎮'], [/corrig|bug|répar/i, '🔧']];
  const iconOf = t => { for (const [re, ic] of ICONS) if (re.test(t)) return ic; return '✨'; };
  function splitTop(t) {
    const out = []; let depth = 0, cur = '';
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (ch === '(') depth++; else if (ch === ')') depth = Math.max(0, depth - 1);
      if (depth === 0 && (ch === ';' || (ch === ',' && t[i + 1] === ' ' && !/\d/.test(t[i - 1] || '')))) { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  const tr = t => { try { return __t(t); } catch (e) { return t; } };
  PANELS.confort_news = {
    title: () => '📰 Journal des nouveautés',
    html: () => {
      const L = (typeof VERSIONS !== 'undefined' ? VERSIONS : []).slice(-12).reverse();
      let h = `<small>Version actuelle : <b>${esc(String(typeof GAME_VERSION !== 'undefined' ? GAME_VERSION : '?'))}</b>. Voici ce qui a changé dans les dernières mises à jour.</small>`;
      h += L.map(([v, t], i) => {
        const parts = splitTop(tr(String(t)));
        return `<div class="item" style="${i === 0 ? 'border-width:3px;background:#fff7d6' : ''}"><b>${i === 0 ? '🆕 ' : '📦 '}Version ${esc(v)}${i === 0 ? ' — la plus récente' : ''}</b>`
          + `<div style="display:flex;flex-direction:column;gap:3px;margin-top:4px">${parts.map(p => `<small><span style="font-size:16px">${iconOf(p)}</span> ${esc(p.charAt(0).toUpperCase() + p.slice(1))}</small>`).join('')}</div></div>`;
      }).join('');
      h += `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('versions', 'Toutes les versions', '', 'alt')}</div>`;
      return h;
    }
  };
  CMDS['/nouveautes'] = () => openPanel('confort_news');
  CMDS['/news'] = () => openPanel('confort_news');
  CMDS['/nouveautestest'] = () => { if (!adminOk()) return; lsSet('confort_ver', '0'); log('Admin : le journal s’ouvrira au prochain lancement.', '#c9bfff'); openPanel('confort_news'); };
  function newsCheck() {
    if (typeof GAME_VERSION === 'undefined') return;
    const seen = lsGet('confort_ver', '');
    lsSet('confort_ver', GAME_VERSION);
    if (!seen || seen === GAME_VERSION) return;
    setTimeout(() => { if (running && S && !panelOpen && !mgOpen) openPanel('confort_news'); }, 4000);
  }

  /* ---------- crochets du jeu ---------- */
  HOOK.start.push(() => {
    try { const c = C(); if (c.daltoI) lsSet('confort_daltoI', String(c.daltoI)); const d = c.dalto != null ? c.dalto : lsGet('confort_dalto', ''); lsSet('confort_dalto', d || ''); daltoApply(d); } catch (e) { void e; }
    newsCheck();
  });
  HOOK.tick.push(dt => {
    wheelBtn.style.display = running && S && !panelOpen && !mgOpen ? '' : 'none';
    if (!running) wheelClose();
    heartsTick(dt); fwTick(dt); alertsTick(dt);
  });

  /* ---------- aide, activités, commandes, tutoriel, succès ---------- */
  ACT_INFO['/emotes'] = ['joueurs', '😀 Roue des emotes', 'Touche 0 ou bouton 😀 à gauche : choisis une emote (saluer, danser, rire, cœur…). Les autres joueurs la voient.'];
  ACT_INFO['/feux'] = ['jeux', '🎆 Feux d’artifice', 'Achète des paquets de feux d’artifice et lance-les : ils explosent en couleurs dans le ciel, pour toute ta session.'];
  ACT_INFO['/touches'] = ['jeux', '⌨️ Touches au choix', 'Change les touches du clavier (attaquer, sauter, monture, sac…). Elles sont gardées sur cet appareil.'];
  ACT_INFO['/alertes'] = ['combat', '🔔 Alertes du boss', 'Un message et un son 5 minutes et 1 minute avant le boss géant et l’invasion du Commerce. Notifications possibles.'];
  ACT_INFO['/garderobe'] = ['collection', '👗 Garde-robe', 'Enregistre jusqu’à 6 looks (tenue, couleurs, teinture, titre) et change de look d’un clic.'];
  ACT_INFO['/nouveautes'] = ['jeux', '📰 Journal des nouveautés', 'Ce qui a changé dans les dernières versions du jeu. Il s’ouvre tout seul après une mise à jour.'];
  ACTIVITIES.push(['😀 Emotes', '/emotes'], ['🎆 Feux d’artifice', '/feux'], ['⌨️ Touches', '/touches'], ['🔔 Alertes du boss', '/alertes'], ['👗 Garde-robe', '/garderobe'], ['📰 Nouveautés', '/nouveautes']);
  HELP_EXTRA.push(
    item('😀 Roue des emotes', 'Touche 0 (ou le bouton 😀 à gauche de l’écran, ou /emotes) : une roue avec 12 emotes (saluer, danser, rire, applaudir, s’asseoir, cœur, joie…). Bouge pour arrêter. Les autres joueurs te voient faire.'),
    item('🎆 Feux d’artifice', 'Tape /feux : achète des paquets de 5 ou 20 feux, puis lance-les un par un ou en bouquet. Ils explosent en couleurs (boules, anneaux, cœurs) et toute ta session les voit.'),
    item('⌨️ Touches au choix', 'Tape /touches : change la touche de chaque action (avancer, attaquer, sauter, monture, sac, potion…). Échap annule. Bouton pour tout remettre comme avant. Touches de départ : ZQSD pour bouger, Espace sauter, X attaquer, E interagir, K roulade, O parade, G spécial, L sort, T transformation, N auto-clic, H et U potions, R monture, F voler, I sac, J quêtes, B écurie, C commandes, P multijoueur, V vue, Y photo, M son, 0 emotes, 1 à 5 armes. La liste complète est dans le tutoriel complet.'),
    item('👁️ Mode daltonien', 'Compte → Mode daltonien : choisis Deutéranopie, Protanopie ou Tritanopie et les couleurs du jeu changent pour être plus faciles à distinguer.'),
    item('🔔 Alertes du boss', 'Tape /alertes : le jeu te prévient 5 minutes puis 1 minute avant le boss géant (heures paires) et avant l’invasion du Commerce (heures impaires). Tu peux aussi activer les notifications du navigateur.'),
    item('👗 Garde-robe', 'Tape /garderobe : enregistre jusqu’à 6 looks (tenue, couleurs, coiffure, teinture d’armure, titre) et remets-en un d’un seul clic.'),
    item('📰 Journal des nouveautés', 'Tape /nouveautes : ce qui a changé dans les dernières versions, avec des icônes. Il s’ouvre tout seul la première fois après une mise à jour.')
  );
  AIDE_EXTRA.push(
    '😀 Roue des emotes (touche 0 ou /emotes) : 12 emotes vues par les autres joueurs',
    '🎆 Feux d’artifice (/feux) : achète-les et lance-les dans le ciel',
    '⌨️ Touches au choix (/touches) : change les touches du clavier',
    '👁️ Mode daltonien (Compte) : couleurs adaptées au daltonisme',
    '🔔 Alertes du boss (/alertes) : prévenu 5 min et 1 min avant le boss géant',
    '👗 Garde-robe (/garderobe) : 6 looks enregistrés, à changer d’un clic',
    '📰 Nouveautés (/nouveautes) : le journal des dernières mises à jour'
  );
  CMD_EXTRA.push(['Roue des emotes', '/emotes', false], ['Feux d’artifice', '/feux', false], ['Lancer un feu d’artifice', '/feu', false], ['Touches au choix', '/touches', false],
    ['Alertes du boss', '/alertes', false], ['Garde-robe', '/garderobe', false], ['Journal des nouveautés', '/nouveautes', false], ['Mode daltonien (Compte)', '/daltonien', false]);
  CMD_EXTRA.push(['+20 feux d’artifice', '/feuxtest', true], ['Tester une alerte du boss', '/alertetest', true], ['Rouvrir le journal des nouveautés', '/nouveautestest', true]);
  TUTO_EXTRA.push({t: '😀 Confort', d: 'Touche 0 (ou le bouton 😀) pour la roue des emotes, /feux pour les feux d’artifice, /touches pour changer tes touches et /garderobe pour tes looks. Dans Compte : le mode daltonien.'});
  ACH.push({id: 'confort_feux', name: 'Artificier', what: 'feux d’artifice lancés', t: [10, 100, 500], title: 'Maître Artificier', get: () => (S && S.confort && S.confort.tires) || 0});
  ACH.push({id: 'confort_emotes', name: 'Star de la piste', what: 'emotes faites avec la roue', t: [20, 200, 1000], title: 'Star de la piste', get: () => (S && S.confort && S.confort.emotes) || 0});
})();
