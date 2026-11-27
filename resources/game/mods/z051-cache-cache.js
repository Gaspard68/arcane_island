/* ===== Brouillon 051 : Cache-cache sur l'île (à copier dans resources/game/mods/ pour l'activer) ===== */
(() => {
  'use strict';

  /* ---------- outils communs (sauvegarde, record, récompense du jour) ---------- */
  const P = 'b051';
  const isAdm = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const today = () => { try { return new Date(typeof srvNow === 'function' ? srvNow() : Date.now()).toISOString().slice(0, 10); } catch (e) { return ''; } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  SAVE_MAPS.push(P);
  function SD() {
    if (!S[P] || typeof S[P] !== 'object' || Array.isArray(S[P])) S[P] = {};
    const d = S[P]; d.plays = d.plays | 0; d.wins = d.wins | 0;
    if (d.day !== today()) { d.day = today(); d.paid = 0; }
    return d;
  }
  const hud = () => { try { refreshHud(true); achCheck(); } catch (e) { void e; } };
  /* une seule récompense par jour ; q (0 à 1) dépend du score */
  function payDay(q) {
    const d = SD(); q = clamp(q || 0, 0, 1);
    if (q <= 0) return 'Pas de récompense cette fois : réessaie !';
    if (d.paid) return 'Récompense du jour déjà prise : reviens demain !';
    const gold = Math.max(10, Math.round((60 + (S.level || 1) * 12) * q));
    d.paid = 1; S.gold += gold; sfx('coin', 0.1);
    return `Récompense du jour : <b>+${fmt(gold)} $</b>`;
  }
  /* record (low = plus petit est meilleur) ; renvoie true si c'est un nouveau record */
  function setBest(v, low, key) {
    const d = SD(), k = key || 'best', old = d[k];
    const rec = v > 0 && (old == null || (low ? v < old : v > old));
    if (rec) d[k] = v;
    return rec;
  }

  /* =========================================================
     51. CACHE-CACHE : des enfants se cachent sur l'île, trouve-les avant la fin du temps
     ========================================================= */
  const N = 5, TIME = 120;
  const CC = {on: false, t: 0, kids: [], found: 0, hintT: 0, wid: null};
  const KID_COLS = [0xff6b8a, 0x5fc8ff, 0x7ee0a1, 0xffc933, 0xb48cff, 0xff9a3d];
  const NAMES = ['Lili', 'Tom', 'Zoé', 'Malo', 'Nina', 'Léo', 'Jade', 'Hugo'];
  const okHere = () => !!(W && !W.interior && !W.arena && !W.tower && !W.boss && !W.race && !W.underwater && (W.depart || attrHere()));
  const hudSet = html => {
    let el = document.getElementById(P + '_hud');
    if (!html) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = P + '_hud'; el.style.cssText = 'position:fixed;left:50%;top:calc(128px + env(safe-area-inset-top));transform:translateX(-50%);z-index:24;background:rgba(29,35,64,.85);color:#fff;font:bold 15px system-ui,sans-serif;padding:6px 14px;border-radius:14px;pointer-events:none;white-space:nowrap'; document.body.appendChild(el); }
    if (el.innerHTML !== html) el.innerHTML = html;
  };
  function hideKid(i, x, z) {
    const h = makeHumanoid({skin: [0xf5c99b, 0xd9a06b, 0x8d5a3b][i % 3], shirt: KID_COLS[i % KID_COLS.length], pants: 0x3b4a7a, hair: [0x3a2a1a, 0xffd84a, 0x8b4a2b, 0x1d1d28][i % 4]});
    h.g.userData.isHuman = false; /* pas sur la mini-carte : ce serait de la triche ! */
    h.g.scale.setScalar(0.62); h.g.position.set(x, hAt(x, z), z); h.g.rotation.y = Math.random() * 6;
    h.armL.rotation.x = h.armR.rotation.x = -2.5; /* les mains devant les yeux */
    worldGroup.add(h.g);
    /* une cachette à côté : buisson, tonneau ou botte de foin */
    const kind = i % 3, hid = new THREE.Group(); hid.position.set(x + 0.9, hAt(x, z), z + 0.4); worldGroup.add(hid);
    if (kind === 0) { [[0, 0.6, 0, 1], [0.6, 0.45, 0.3, 0.75], [-0.5, 0.45, -0.2, 0.7]].forEach(([a, b, c, r]) => { const s = SPH(r, 0x3f8f45, undefined, 8, 6); s.position.set(a, b, c); hid.add(s); }); }
    else if (kind === 1) { const t = CYL(0.55, 0.5, 1.2, 0x9b6a3e, 10); t.position.y = 0.6; hid.add(t); const c = CYL(0.57, 0.57, 0.08, 0x4a4a52, 10); c.position.y = 0.95; hid.add(c); }
    else { const t = CYL(0.7, 0.7, 1.3, 0xe8c96a, 10); t.rotation.z = Math.PI / 2; t.position.y = 0.7; hid.add(t); }
    const k = {i, x, z, h, hid, got: false, name: NAMES[(i + CC.seed) % NAMES.length]};
    k.it = {pos: new THREE.Vector3(x, 0, z), r: 2.2, label: 'Je t’ai trouvé ! (E)', action: () => foundKid(k)};
    interactables.push(k.it);
    return k;
  }
  function start() {
    if (CC.on) { toast('🙈 Une partie de cache-cache est déjà en cours !', '#ff9a8b'); return; }
    if (!okHere()) { toast('🙈 Le cache-cache se joue sur l’Île de départ ou une île principale.', '#ff9a8b'); return; }
    closePanel();
    CC.on = true; CC.t = TIME; CC.found = 0; CC.hintT = 25; CC.wid = worldId; CC.kids = []; CC.seed = (Math.random() * 8) | 0;
    const rand = rng((Math.random() * 1e9) | 0), avoid = [{x: player.pos.x, z: player.pos.z, r: 14}, {x: 0, z: R - 4, r: 7}];
    for (let i = 0; i < N; i++) {
      const p = freeSpot(rand, 8, Math.max(12, R - 5), avoid.concat(CC.kids.map(k => ({x: k.x, z: k.z, r: 10}))));
      if (p) CC.kids.push(hideKid(i, p.x, p.z));
    }
    SD().plays++;
    toast(`🙈 ${CC.kids.length} enfants se cachent ! Trouve-les en ${TIME} secondes (approche-toi et appuie sur E).`, '#7ee0a1');
    sfx('open');
  }
  function foundKid(k) {
    if (!CC.on || k.got) return;
    k.got = true; CC.found++;
    const i = interactables.indexOf(k.it); if (i >= 0) interactables.splice(i, 1);
    k.h.armL.rotation.x = k.h.armR.rotation.x = -3; k.jump = 0.01;
    sparks(new THREE.Vector3(k.x, 1.6, k.z), 0xffd84a, 14, 0.25); sfx('coin');
    toast(`🙈 ${k.name} : « Oh non, tu m’as trouvé ! » (${CC.found} / ${CC.kids.length})`, '#ffd84a');
    if (CC.found >= CC.kids.length) end('all');
  }
  function cleanup() {
    CC.kids.forEach(k => {
      const i = interactables.indexOf(k.it); if (i >= 0) interactables.splice(i, 1);
      if (k.h.g.parent) k.h.g.parent.remove(k.h.g); if (k.hid.parent) k.hid.parent.remove(k.hid);
    });
    CC.kids = []; hudSet(null);
  }
  function end(why) {
    if (!CC.on) return;
    CC.on = false;
    const left = Math.max(0, Math.ceil(CC.t)), n = CC.found, all = n >= CC.kids.length;
    const score = n * 100 + (all ? left * 5 : 0);
    if (why !== 'travel') {
      CC.kids.forEach(k => { if (!k.got) puff(k.x, k.z, 0xffffff); });
      const d = SD(); if (all) d.wins++;
      const rec = setBest(score);
      const pay = payDay(n >= 2 ? n / CC.kids.length * (all ? 1 : 0.7) : 0).replace(/<[^>]*>/g, '');
      const msg = all ? `🙈 Bravo, tu as trouvé tout le monde avec ${left} s d’avance ! Score ${score}.` : `⏱️ Temps écoulé ! Tu as trouvé ${n} enfant${n > 1 ? 's' : ''} sur ${CC.kids.length}. Score ${score}.`;
      toast(msg + (rec ? ' 🏆 Nouveau record !' : ''), all ? '#7ee0a1' : '#ffc933'); log(msg + ' ' + pay, '#c9bfff');
      sfx(all ? 'level' : 'chest'); persist(); hud();
    }
    cleanup();
  }
  HOOK.tick.push(dt => {
    if (!CC.on) return;
    if (worldId !== CC.wid) { end('travel'); return; }
    CC.t -= dt;
    CC.kids.forEach(k => {
      if (k.got) { if (k.jump != null) { k.jump += dt; k.h.g.position.y = hAt(k.x, k.z) + Math.abs(Math.sin(k.jump * 8)) * 0.5; } }
      else k.h.head.rotation.y = Math.sin(performance.now() / 500 + k.i) * 0.4;
    });
    CC.hintT -= dt;
    if (CC.hintT <= 0) {
      CC.hintT = 20;
      const rest = CC.kids.filter(k => !k.got);
      if (rest.length) {
        const k = rest[(Math.random() * rest.length) | 0], dist = Math.round(Math.hypot(k.x - player.pos.x, k.z - player.pos.z));
        sparks(new THREE.Vector3(k.x, 2.4, k.z), 0xffffff, 8, 0.2);
        toast(dist < 15 ? '🤭 Hi hi ! Un rire tout près de toi…' : `🤭 Tu entends un petit rire, à environ ${dist} m…`, '#c9bfff');
      }
    }
    if (CC.t <= 0) { end('time'); return; }
    hudSet(`🙈 Cache-cache · ⏱️ ${Math.ceil(CC.t)} s · trouvés : ${CC.found} / ${CC.kids.length}`);
  });
  HOOK.travel.push(() => { if (CC.on) end('travel'); });

  /* la meneuse du jeu sur l'Île de départ */
  HOOK.world.push(id => {
    const w = WORLDS[id]; if (!w || !w.depart) return;
    try {
      const c = [[-16, 40], [16, 44], [-16, 30], [18, 34]].find(([x, z]) => !colliders.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 2.5)) || [-16, 40];
      makeNPC(c[0], c[1], {skin: 0xf5c99b, shirt: 0x7ee0a1, pants: 0x2f5fa8, hair: 0xffd84a}, '🙈 Lou, reine du cache-cache', () => openPanel(P), 'Jouer à cache-cache');
    } catch (e) { console.warn(e); }
  });

  PANELS[P] = {title: () => '🙈 Cache-cache', html: () => {
    const d = SD();
    return `<div class="item"><b>🙈 Cache-cache</b><small>${N} enfants se cachent sur l’île (derrière des buissons, des tonneaux et des bottes de foin). Tu as <b>${TIME} secondes</b> pour tous les trouver : approche-toi et appuie sur E. De temps en temps, tu entends un petit rire qui t’aide !</small>`
      + `<small>🏆 Record : <b>${d.best ? fmt(d.best) + ' points' : '—'}</b> · parties : ${d.plays} · 💰 récompense du jour : ${d.paid ? 'déjà prise' : 'disponible'}</small>`
      + `<div class="row" style="gap:6px;flex-wrap:wrap">${CC.on ? '<button class="btn red" data-act="b051_stop">Arrêter la partie</button>' : '<button class="btn green" data-act="b051_go">Jouer !</button>'}</div></div>`;
  }};
  ACTS.b051_go = () => start();
  ACTS.b051_stop = () => { end('time'); closePanel(); };
  CMDS['/cachecache'] = () => openPanel(P);
  CMDS['/cachecacheok'] = () => {
    if (!isAdm()) return;
    if (CC.on) { CC.kids.filter(k => !k.got).forEach(foundKid); return; }
    const d = SD(); d.paid = 0; persist(); log('Cache-cache : récompense du jour remise à zéro.', '#7ee0a1');
  };

  HELP_EXTRA.push('<div class="item"><b>🙈 Cache-cache</b><small>Parle à Lou sur l’Île de départ (ou tape /cachecache sur une île principale) : 5 enfants se cachent, trouve-les en 2 minutes en appuyant sur E près d’eux. Record et petite récompense une fois par jour.</small></div>');
  AIDE_EXTRA.push('🙈 Cache-cache (/cachecache) : trouve les 5 enfants cachés sur l’île avant la fin du temps');
  ACTIVITIES.push(['🙈 Cache-cache', '/cachecache']);
  if (typeof ACT_INFO !== 'undefined') ACT_INFO['/cachecache'] = ['jeux', '🙈 Cache-cache', 'Des enfants se cachent sur l’île : trouve-les tous en 2 minutes. Écoute bien les petits rires pour t’aider !'];
  CMD_EXTRA.push(['Cache-cache', '/cachecache', false], ['Cache-cache : tout trouver / remettre la récompense du jour (test)', '/cachecacheok', true]);
})();
