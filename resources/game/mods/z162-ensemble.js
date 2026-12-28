/* ===== Outils des idées de Noël 2026 (z163 et suivants) : messages entre joueurs de la même île, demandes « veux-tu ? », courses à plusieurs, records en ligne ===== */
(() => {
  'use strict';
  const K = window.K2, {item, btn, row} = K;
  const NX = window.NX = {rx: {}, boards: {}, races: {}};

  /* ---------- messages entre joueurs de la même île (to : un seul joueur) ---------- */
  NX.humans = () => MP.on && MP.remotes.size > 0;
  NX.name = id => { const r = MP.remotes.get(id); return r ? (r.p && r.p.pseudo) || r.pseudo || '?' : '?'; };
  NX.tx = (kind, d, to) => mpFx(Object.assign({k: 'nx', q: kind}, d ? {p: d} : {}, to ? {to} : {})); /* p : le message à part, car mpFx écrit i, x, z et r */
  const fx0 = mpFxIn;
  mpFxIn = function (id, d) {
    if (!d || d.k !== 'nx') return fx0.apply(this, arguments);
    const r = MP.remotes.get(id); if (!r || !d.i || d.i <= (r.fxSeen || 0)) return; r.fxSeen = d.i; r.fxAt = performance.now();
    if (d.to && d.to !== MP.me) return; const f = NX.rx[d.q]; if (f && S) try { f(id, d.p && typeof d.p === 'object' ? Object.assign({}, d, d.p) : d, NX.name(id)); } catch (e) { console.warn('nx ' + d.q, e); }
  };
  /* le joueur le plus proche (à moins de dist mètres) */
  NX.near = (dist = 6) => { let b = null, bd = dist; if (MP.on) MP.remotes.forEach((r, id) => { const d = Math.hypot(r.x - player.pos.x, r.z - player.pos.z); if (d < bd) { bd = d; b = id; } }); return b; };
  /* une liste de boutons : les joueurs de l'île, du plus proche au plus loin */
  NX.pick = (act, cls) => { if (!MP.on) return '<small>Joue en ligne (P) pour défier un autre joueur.</small>'; const l = [...MP.remotes.entries()].map(([id, r]) => [id, Math.hypot(r.x - player.pos.x, r.z - player.pos.z)]).sort((a, b) => a[1] - b[1]).slice(0, 12); return l.length ? row(l.map(([id]) => btn(act, '👤 ' + esc(NX.name(id)), ` data-k="${id}"`, cls || '')).join('')) : '<small>Aucun autre joueur sur cette île pour l’instant.</small>'; };

  /* ---------- une demande à un joueur : « veux-tu ? » (il répond oui ou non, la demande dure 30 secondes) ---------- */
  const ASK = {}; let wait = null, askN = 0; NX.asks = ASK; /* ASK[sorte] = {text(pseudo, d), yes(id, d), start(id, d)} */
  NX.ask = (kind, id, d) => { if (!MP.remotes.get(id)) { K.bad('Ce joueur n’est plus là'); return; } wait = {n: ++askN, kind, id, d: d || {}, t: performance.now()}; NX.tx('ask', {s: kind, n: wait.n, v: d || {}}, id); toast(`📨 Demande envoyée à ${NX.name(id)}…`, '#c9bfff'); };
  NX.rx.ask = (id, d, who) => {
    const a = ASK[d.s]; if (!a) return; const old = document.getElementById('nxask'); if (old || (S.st39 === 'dnd')) { NX.tx('ans', {n: d.n, ok: 0}, id); return; }
    const el = document.createElement('div'); el.id = 'nxask'; el.className = 'card pe'; el.style.cssText = 'position:fixed;left:50%;top:calc(96px + env(safe-area-inset-top));transform:translateX(-50%);z-index:45;padding:12px;width:min(380px,calc(100vw - 28px));box-sizing:border-box;text-align:center';
    el.innerHTML = `<b>${a.text(esc(who), d.v || {})}</b><div class="row" style="gap:8px;justify-content:center;margin-top:8px"><button class="btn green" data-y>✅ Oui</button><button class="btn red" data-n>Non merci</button></div>`; document.body.appendChild(el); sfx('item', 0.2);
    const end = ok => { if (!el.parentNode) return; el.remove(); NX.tx('ans', {n: d.n, ok: ok ? 1 : 0}, id); if (ok) a.yes(id, d.v || {}); }; NX.answer = end; el.querySelector('[data-y]').addEventListener('click', () => end(true)); el.querySelector('[data-n]').addEventListener('click', () => end(false)); setTimeout(() => end(false), 25000);
  };
  NX.rx.ans = (id, d, who) => { const w = wait; if (!w || w.id !== id || w.n !== d.n) return; wait = null; if (!d.ok) { toast(`${who} ne veut pas pour l’instant`, '#ff9a8b'); return; } ASK[w.kind].start(id, w.d); };

  /* ---------- records en ligne ---------- */
  NX.load = async g => { if (!K.online()) return; let r; try { r = await api('GET', '/scores/' + g); } catch (e) { return; } if (r.ok) { NX.boards[g] = r.data; if (panelOpen) renderPanel(); } };
  NX.score = async (g, v) => { const d = K.data('records', {}), low = ['sac', 'bouee', 'ninja', 'mines', 'jetski', 'wagonnet', 'slalom'].includes(g); v = Math.max(1, Math.round(v)); if (g !== 'ninja' && (!d[g] || (low ? v < d[g] : v > d[g]))) { d[g] = v; const et = K.data('recetoile', {}); if (NX.niv() === 2) et[g] = 1; else delete et[g]; K.save(); } if (!K.online()) return; let r; try { r = await api('POST', '/scores/' + g, {score: v}); } catch (e) { return; } if (r.ok) { NX.boards[g] = r.data; if (r.data.best && r.data.rank) toast(`🏆 Ton record ! Tu es ${r.data.rank === 1 ? 'premier' : r.data.rank + 'e'} du classement`, '#ffc933'); if (panelOpen) renderPanel(); } };
  NX.mine = g => K.data('records', {})[g] || 0;
  NX.board = (g, show) => { const b = NX.boards[g]; if (b && !Array.isArray(b.top)) b.top = []; /* réponse incomplète du serveur : classement vide plutôt qu’une fenêtre cassée */ if (!K.online()) return NX.mine(g) ? item('🏆 Ton record', show(NX.mine(g)) + (K.data('recetoile', {})[g] ? ' ⭐' : '')) : ''; if (!b) { NX.boards[g] = {top: []}; NX.load(g); return item('🏆 Classement', 'Chargement…'); } return item(b.weekly ? '🏆 Classement de la semaine' : '🏆 Classement', (b.top.length ? b.top.map((t, i) => `${['🥇', '🥈', '🥉'][i] || i + 1 + '.'} ${t.mine ? `<b>${esc(t.pseudo)}</b>` : esc(t.pseudo)} · ${show(t.score)}`).join('<br>') : 'Personne encore : sois le premier !') + (b.mine && b.rank > 10 ? `<br>Toi : ${b.rank}e · ${show(b.mine)}` : '')); };
  /* une récompense, au plus max fois par jour */
  /* ---------- le niveau des robots (/robots) : facile, normal ou fort, quand on joue seul. nv(robot, facile, normal, fort) donne la valeur pour ce robot ; un coéquipier robot reste normal ---------- */
  NX.avecNiv = new Set(['k2_chaises', 'k2_prison', 'k2_hockey', 'k2_babyfoot', 'k2_petanque', 'k2_relais', 'k2_joute', 'k2_escrime', 'k2_tourblocs', 'k2_ciel', 'k2_mur', 'k2_gendarmes', 'k2_glace', 'k2_toupies', 'k2_soleil', 'k2_lave', 'k2_patate', 'k2_objet', 'k2_soiree', 'k2_pistolets', 'k2_maquette', 'k2_sac', 'k2_foot']);
  NX.PRIX = [0.6, 1, 1.6]; const NIV = () => K.data('robots', {n: 1, f: {}});
  NX.niv = () => NX.humans() || !NX.avecNiv.has(worldId) ? 1 : clamp(NIV().n | 0, 0, 2); NX.nivVoulu = v => { const d = NIV(); if (v != null) { d.n = clamp(v | 0, 0, 2); K.save(); } return clamp(d.n | 0, 0, 2); };
  NX.nv = (e, a, b, c) => !e || !e.adv ? b : [a, b, c][NX.niv()];
  /* ce que rapporte la partie selon le niveau, et l'étoile d'une victoire contre des robots forts */
  NX.prix = (id, win) => { const n = NX.niv(); if (n === 2 && win) { const f = NIV().f = NIV().f || {}; f[id] = (f[id] || 0) + 1; toast(__t('⭐ Victoire contre des robots forts !'), '#ffc933'); } return n === 2 && !win ? 1 : NX.PRIX[n]; };
  NX.etoiles = id => (NIV().f || {})[id] || 0;
  NX.pay = (key, max, k) => { if (!K.daily(key, max)) return 0; const g = Math.round((400 + (S.level || 1) * 25) * k); S.gold += g; K.save(); return g; };

  /* ---------- une petite barre de boutons en bas de l'écran ---------- */
  NX.bar = (id, html, on) => {
    let el = document.getElementById(id); if (!html) { if (el) el.remove(); return null; }
    if (!el) { el = document.createElement('div'); el.id = id; el.className = 'nxbar'; el.style.cssText = 'position:fixed;left:50%;bottom:calc(22px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center;width:max-content;max-width:calc(100vw - 24px)'; el.addEventListener('pointerdown', ev => { const b = ev.target.closest('[data-b]'); if (b) { ev.preventDefault(); el._on(b.dataset.b); } }); /* clavier et manette */ el.addEventListener('click', ev => { const b = ev.detail === 0 && ev.target.closest('[data-b]'); if (b) el._on(b.dataset.b); }); document.body.appendChild(el); }
    el._on = on; if (el._h !== html) { el._h = html; el.innerHTML = html; } return el;
  };
  { const st = document.createElement('style'); st.textContent = 'body.k2clean :is(#nxsacH,#nxthH,#nxbo,#nxni,#nxfb,#nxrl,#nxlu,#nxbq,#nxkv,#nxcq){top:calc(8px + env(safe-area-inset-top))!important}body.k2pan .nxbar{display:none!important}.nxbar .btn{touch-action:none}'; document.head.appendChild(st); }

  /* ---------- une course ou un match dans un monde à part : quelqu'un lance, tous ceux qui sont là partent en même temps ----------
     c = {id, name, ready(at, solo), go(), tick(dt), stop()} ; r.phase : null, 'pret', 'on', 'fini' */
  NX.race = c => {
    const r = Object.assign({phase: null, at: 0, res: new Map()}, c); NX.races[c.id] = r;
    r.solo = () => !NX.humans();
    r.launch = () => { if (worldId !== c.id) return; const at = srvNow() + (r.solo() ? 3500 : 6000), sd0 = Math.floor(Math.random() * 1e6), seed = r.graine ? r.graine(sd0) : sd0; r.begin(at, seed); if (!r.solo()) NX.tx('go', {w: c.id, at, sd: seed}); };
    r.begin = (at, seed) => { closePanel(); r.phase = 'pret'; r.at = at; r.seed = seed; r.beep = 9; r.res.clear(); if (player.riding) setRiding(false); if (player.soar) soarSet(false); c.ready(r, r.solo()); };
    r.end = v => { if (r.phase !== 'on') return; r.phase = 'fini'; r.mine = v; NX.tx('res', {w: c.id, v}); };
    r.time = () => (srvNow() - r.at) / 1000;
    r.rank = low => { const l = [{n: 'Toi', v: r.mine, me: 1}]; r.res.forEach((v, n) => l.push({n, v})); return l.filter(x => x.v != null).sort((a, b) => low ? a.v - b.v : b.v - a.v); };
    r.go2 = (msg, after) => { closePanel(); if (worldId === c.id) { if (after) after(); return; } K.go(c.id, msg, () => { if (after) after(); else if (NX.humans()) openPanel(c.panel); }); };
    HOOK.tick.push(dt => {
      if (worldId !== c.id) { if (r.phase) { r.phase = null; c.stop(r); } return; }
      if (r.phase === 'pret') { const left = (r.at - srvNow()) / 1000, n = Math.ceil(left); if (n < r.beep && n <= 3) { r.beep = n; tone(n > 0 ? 440 : 880, n > 0 ? 0.15 : 0.5, {type: 'square', vol: 0.06}); if (n > 0) dmgNum(player.pos, String(n), '#ffc933', 3); } if (left <= 0) { r.phase = 'on'; toast('🟢 C’est parti !', '#7ee0a1'); c.go(r); } }
      c.tick(r, dt);
    });
    HOOK.travel.push(() => { if (r.phase) { r.phase = null; c.stop(r); } });
    HOOK.hurt.push(() => worldId === c.id ? 0 : 1); WORLDS[c.id].dedans = true;
    return r;
  };
  NX.rx.go = (id, d) => { const r = NX.races[d.w]; if (r && worldId === d.w && r.phase !== 'on' && r.phase !== 'pret' && +d.at > srvNow() - 1500 && +d.at < srvNow() + 12000) r.begin(+d.at, +d.sd || 1); };
  NX.rx.res = (id, d, who) => { const r = NX.races[d.w]; if (r && isFinite(+d.v)) { r.res.set(who, +d.v); if (r.onres) r.onres(who, +d.v); } };

  /* une grande zone à toucher ou une touche : le bouton d'action d'un jeu en 3D (Espace, clic, A de la manette) */
  const TAP = []; NX.tap = (when, f) => TAP.push([when, f]); const tapGo = () => { for (const [w, f] of TAP) if (w()) { f(); return true; } return false; };
  const at0 = attack; attack = function () { if (tapGo()) return; return at0.apply(this, arguments); };
  const ju0 = tryJump; tryJump = function () { if (tapGo()) return; return ju0.apply(this, arguments); };
  K.pad.push((i, p) => { if (![0, 2, 7].includes(i) || !TAP.some(([w]) => w())) return false; if (p) tapGo(); return true; });
  /* les commandes de déplacement, pour les jeux qui bougent le joueur eux-mêmes : gauche/droite et avant/arrière, de -1 à 1 */
  NX.stick = () => { if (busy()) return {x: 0, y: 0}; let x = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['q'] || keys['a'] || keys['arrowleft'] ? 1 : 0), y = (keys['z'] || keys['w'] || keys['arrowup'] ? 1 : 0) - (keys['s'] || keys['arrowdown'] ? 1 : 0); if (joy.active) { x += joy.x * 1.2; y -= joy.y * 1.2; } return {x: clamp(x, -1, 1), y: clamp(y, -1, 1)}; };
  /* une caméra choisie par le jeu en cours : f() renvoie [position, regard] ou null.
     NX.cam(f, true) : un lieu où on se promène. La vue libre et la vue tournante y marchent aussi : elles partent de la caméra du lieu et tournent autour du joueur. */
  const CAMS = []; NX.cam = (f, libre) => CAMS.push([f, !!libre]); const up0 = update, lk = new THREE.Vector3();
  function tourne(c, dt) {
    P.g.getWorldPosition(lk); lk.y += 1.2; const x = c[0] - lk.x, y = c[1] - lk.y, z = c[2] - lk.z, d = Math.hypot(x, y, z) || 1;
    const k = Math.min(1, (Math.abs(Math.atan2(Math.sin(orbYaw), Math.cos(orbYaw))) + Math.abs(orbPitch - ORB_PITCH)) / 0.5); /* 0 : exactement la caméra du lieu ; 1 : autour du joueur */
    const o = orbPose(lk, d * camZoom, clamp(Math.asin(y / d) + orbPitch - ORB_PITCH, ORB_MIN, ORB_MAX), dt), m = (a, b) => a + (b - a) * k;
    return [m(c[0], lk.x + o.x), m(c[1], lk.y + o.y), m(c[2], lk.z + o.z), m(c[3], lk.x), m(c[4], lk.y), m(c[5], lk.z)];
  }
  NX.camGo = dt => { const avant = NX.libre; NX.camOn = NX.libre = false; if (!voyage) for (const [f, libre] of CAMS) { let c = f(dt); if (c) { if (libre && orb) { c = tourne(c, dt); NX.libre = true; } camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]); camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert(); camPos.copy(camera.position); NX.camOn = !NX.libre; break; } }
    if (avant && orb && !NX.libre && !NX.camOn && !voyage) { P.g.getWorldPosition(lk); lk.y += 1.2; camera.position.copy(lk).add(orbPose(lk, ORB_DIST * camZoom, orbPitch, 0)); camera.lookAt(lk); camPos.copy(camera.position); } }; /* on quitte le lieu : pas une image de travers */
  update = function (dt) { const r = up0(dt); NX.camGo(dt); return r; };
  /* direction « en avant » quand la caméra du jeu tourne : f() renvoie un angle ou null */
  const TURN = []; NX.turns = TURN; NX.turn = () => { for (const f of TURN) { const a = f(); if (a != null) return a; } return null; };
  NX.sit = h => { h.legL.rotation.x = h.legR.rotation.x = -1.45; limbJoints(h, 0.5, 0.5, -0.5); };
  /* un monde à l'intérieur, ou un jeu où il faut bien voir (WORLDS[id].dedans) : ni nuit, ni pluie, ni neige */
  const inside = () => !!(W && W.dedans), na0 = nightAmount, we0 = wxEnv; nightAmount = function () { return inside() ? 0 : na0.apply(this, arguments); }; wxEnv = function () { return inside() ? null : we0.apply(this, arguments); };
  NX.sec = ms => (ms / 1000).toFixed(1) + ' s';
})();
