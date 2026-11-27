/* ===== Brouillon 057 : Taquin des boss (à copier dans resources/game/mods/ pour l'activer) ===== */
(() => {
  'use strict';

  /* ---------- outils communs (sauvegarde, record, récompense du jour) ---------- */
  const P = 'b057';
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

  /* ---------- fenêtre de jeu avec un canvas (même style que la Salle de jeux) ---------- */
  let OV = null;
  const rr = (x, X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };
  const txt = (x, s, X, Y, size, col, align) => { x.font = `bold ${size || 14}px system-ui,sans-serif`; x.textAlign = align || 'center'; x.textBaseline = 'middle'; x.fillStyle = col || '#fff'; x.fillText(s, X, Y); };
  function ovOpen(o) {
    if (OV || !S || (typeof mgOpen !== 'undefined' && mgOpen)) return;
    if (panelOpen) closePanel();
    if (typeof chatOpen !== 'undefined' && chatOpen && typeof closeChat === 'function') closeChat();
    mgOpen = true; atkHeld = false; Object.keys(keys).forEach(k => { keys[k] = false; });
    const wrap = document.createElement('div'); wrap.id = P + '_wrap';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(20,24,48,.72);padding:8px;box-sizing:border-box;touch-action:none';
    wrap.innerHTML = '<div class="card" style="padding:10px;max-width:100%;max-height:100%;display:flex;flex-direction:column;gap:6px;align-items:center;box-sizing:border-box;overflow:auto">'
      + `<div class="row" style="gap:8px;justify-content:space-between;align-items:center;width:100%;flex-wrap:wrap"><b style="font-size:19px">${o.title}</b><span class="row" style="gap:6px"><button class="btn alt" data-k="ov_again">Rejouer</button><button class="btn red" data-k="ov_quit">Quitter</button></span></div>`
      + `<small data-r="info" style="text-align:center;max-width:${o.w}px;min-height:2.4em"></small>`
      + `<canvas width="${o.w}" height="${o.h}" style="display:block;max-width:100%;max-height:calc(100vh - 175px);max-height:calc(100dvh - 175px);touch-action:none;border-radius:10px;border:3px solid #1d2340;background:#111;user-select:none;-webkit-user-select:none"></canvas>`
      + '<div data-r="btns" class="row" style="gap:6px;flex-wrap:wrap;justify-content:center"></div></div>';
    document.body.appendChild(wrap);
    const C = {o, wrap, cv: wrap.querySelector('canvas'), info: wrap.querySelector('[data-r="info"]'), btns: wrap.querySelector('[data-r="btns"]'), raf: 0, A: null};
    C.x = C.cv.getContext('2d');
    const pos = e => { const r = C.cv.getBoundingClientRect(); return {x: (e.clientX - r.left) * o.w / r.width, y: (e.clientY - r.top) * o.h / r.height}; };
    C.cv.addEventListener('pointerdown', e => { e.preventDefault(); const A = C.A; if (!A || A.done) return; try { C.cv.setPointerCapture(e.pointerId); } catch (er) { void er; } if (A.down) A.down(pos(e)); });
    C.cv.addEventListener('pointermove', e => { const A = C.A; if (A && !A.done && A.move) { e.preventDefault(); A.move(pos(e)); } });
    const up = e => { const A = C.A; if (A && !A.done && A.up) A.up(pos(e)); };
    C.cv.addEventListener('pointerup', up); C.cv.addEventListener('pointercancel', up);
    C.cv.addEventListener('contextmenu', e => e.preventDefault());
    wrap.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.k === 'ov_quit') ovClose(); else if (b.dataset.k === 'ov_again') ovStart(C); else if (C.A && C.A.btn) C.A.btn(b.dataset.k, b);
    });
    C.kd = e => {
      if (OV !== C) return; const k = (e.key || '').toLowerCase();
      if (k === 'escape') { e.preventDefault(); ovClose(); return; }
      if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
      const A = C.A; if (A && !A.done && A.key && !e.repeat) A.key(k, e);
      else if (A && A.done && performance.now() - (A.doneAt || 0) > 900 && (k === 'enter' || k === ' ') && !e.repeat) { e.preventDefault(); ovStart(C); }
    };
    C.ku = e => { const A = C.A; if (A && A.keyup) A.keyup((e.key || '').toLowerCase(), e); };
    document.addEventListener('keydown', C.kd, true); document.addEventListener('keyup', C.ku, true);
    OV = C; sfx('open', 0.1); ovStart(C);
  }
  function ovStop(A) { if (!A) return; A.dead = true; A.timers.forEach(t => clearTimeout(t)); A.timers = []; if (A.stop) try { A.stop(); } catch (e) { void e; } }
  function ovClose() {
    const C = OV; if (!C) return; OV = null;
    cancelAnimationFrame(C.raf); ovStop(C.A); C.A = null;
    document.removeEventListener('keydown', C.kd, true); document.removeEventListener('keyup', C.ku, true);
    C.wrap.remove(); mgOpen = false; sfx('close', 0.1); hud();
  }
  function ovStart(C) {
    cancelAnimationFrame(C.raf); ovStop(C.A);
    const A = {W: C.o.w, H: C.o.h, x: C.x, t: 0, done: false, dead: false, timers: []};
    A.info = h => { C.info.innerHTML = h; };
    A.buttons = h => { C.btns.innerHTML = h; };
    A.later = (ms, fn) => { const t = setTimeout(() => { if (!A.dead) fn(); }, ms); A.timers.push(t); };
    A.end = html => { if (A.done) return; A.done = true; A.doneAt = performance.now(); A.info(`${html}<br><small>Rejouer : bouton « Rejouer » ou Entrée.</small>`); persist(); hud(); };
    C.A = A; A.buttons('');
    C.o.run(A);
    let last = performance.now();
    const loop = now => {
      if (C.A !== A || A.dead) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now; A.t += dt;
      try { if (A.tick && !A.done) A.tick(dt); if (A.draw) A.draw(); } catch (e) { console.warn(e); }
      C.raf = requestAnimationFrame(loop);
    };
    C.raf = requestAnimationFrame(loop);
  }
  HOOK.travel.push(() => { if (OV) ovClose(); });

  /* =========================================================
     57. TAQUIN DES BOSS : remets l'image d'un boss dans l'ordre (3×3 ou 4×4)
     ========================================================= */
  const SZ = 420, TOP = 0, CWD = SZ, CHT = SZ;
  const hex = n => '#' + ((n >>> 0) & 0xffffff).toString(16).padStart(6, '0');
  const PAR = {3: 40, 4: 140};
  let size = 3;
  /* le portrait du boss, dessiné une fois dans une image cachée */
  function portrait(d) {
    const c = document.createElement('canvas'); c.width = c.height = SZ; const x = c.getContext('2d');
    const col = hex(d.color || 0x6b5a8a), acc = hex(d.accent || 0xffc933);
    const g = x.createRadialGradient(SZ / 2, SZ / 2, 30, SZ / 2, SZ / 2, SZ * 0.7); g.addColorStop(0, '#3a2a5a'); g.addColorStop(1, '#120c24'); x.fillStyle = g; x.fillRect(0, 0, SZ, SZ);
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,255,255,${0.2 + (i % 5) * 0.1})`; x.beginPath(); x.arc((i * 97) % SZ, (i * 53) % (SZ * 0.5), 1 + (i % 3), 0, 7); x.fill(); }
    x.fillStyle = '#2a1d40'; x.beginPath(); x.moveTo(0, SZ); x.lineTo(0, 320); x.lineTo(90, 280); x.lineTo(170, 330); x.lineTo(260, 270); x.lineTo(340, 320); x.lineTo(SZ, 290); x.lineTo(SZ, SZ); x.fill();
    /* corps */
    x.fillStyle = col; x.beginPath(); x.ellipse(SZ / 2, 300, 130, 110, 0, Math.PI, 0); x.fill(); x.fillRect(SZ / 2 - 130, 300, 260, 120);
    /* tête */
    x.beginPath(); x.arc(SZ / 2, 175, 92, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,255,255,.15)'; x.beginPath(); x.ellipse(SZ / 2 - 40, 140, 30, 18, -0.5, 0, 7); x.fill();
    /* cornes */
    x.fillStyle = acc; [-1, 1].forEach(s => { x.beginPath(); x.moveTo(SZ / 2 + s * 55, 110); x.quadraticCurveTo(SZ / 2 + s * 120, 70, SZ / 2 + s * 110, 20); x.quadraticCurveTo(SZ / 2 + s * 95, 70, SZ / 2 + s * 30, 100); x.fill(); });
    /* couronne */
    x.fillStyle = '#ffc933'; x.beginPath(); x.moveTo(SZ / 2 - 50, 95); for (let k = 0; k <= 4; k++) { x.lineTo(SZ / 2 - 50 + k * 25, k % 2 ? 80 : 50); } x.lineTo(SZ / 2 + 50, 95); x.fill();
    x.fillStyle = '#d9475b'; x.beginPath(); x.arc(SZ / 2, 80, 7, 0, 7); x.fill();
    /* yeux et bouche */
    [-1, 1].forEach(s => { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(SZ / 2 + s * 35, 170, 22, 16, s * 0.25, 0, 7); x.fill(); x.fillStyle = acc; x.beginPath(); x.arc(SZ / 2 + s * 32, 172, 9, 0, 7); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(SZ / 2 + s * 32, 172, 4, 0, 7); x.fill(); });
    x.fillStyle = '#1d1028'; x.beginPath(); x.ellipse(SZ / 2, 225, 40, 16, 0, 0, Math.PI); x.fill();
    x.fillStyle = '#fff'; [-24, -8, 8, 24].forEach(o => { x.beginPath(); x.moveTo(SZ / 2 + o - 6, 225); x.lineTo(SZ / 2 + o, 238); x.lineTo(SZ / 2 + o + 6, 225); x.fill(); });
    /* emblème sur la poitrine */
    x.fillStyle = acc; x.beginPath(); x.moveTo(SZ / 2, 300); x.lineTo(SZ / 2 + 26, 330); x.lineTo(SZ / 2, 360); x.lineTo(SZ / 2 - 26, 330); x.fill();
    x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, SZ - 40, SZ, 40);
    x.font = 'bold 20px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText('👑 ' + String(d.name || 'Boss'), SZ / 2, SZ - 20);
    return c;
  }
  function bossPick() {
    const ks = Object.keys(ENEMIES).filter(k => { const d = ENEMIES[k]; return d && d.name && !d.miniboss && (d.boss || d.size >= 2); });
    const k = ks.length ? ks[(Math.random() * ks.length) | 0] : null;
    return k ? ENEMIES[k] : {name: 'Roi Titan', color: 0x6b5a8a, accent: 0xffc933};
  }
  function run(A) {
    const n = size, tw = SZ / n, img = portrait(bossPick());
    let tiles = [], moves = 0, t = 0, started = false, show = false, anim = null, won = false;
    for (let i = 0; i < n * n; i++) tiles.push(i);
    const empty = () => tiles.indexOf(n * n - 1);
    const nb = e => { const r = Math.floor(e / n), c = e % n, a = []; if (r > 0) a.push(e - n); if (r < n - 1) a.push(e + n); if (c > 0) a.push(e - 1); if (c < n - 1) a.push(e + 1); return a; };
    /* mélange avec de vrais coups : le puzzle est toujours faisable */
    let prev = -1; for (let k = 0; k < (n === 3 ? 80 : 260); k++) { const e = empty(), opts = nb(e).filter(o => o !== prev), o = opts[(Math.random() * opts.length) | 0]; [tiles[e], tiles[o]] = [tiles[o], tiles[e]]; prev = e; }
    if (tiles.every((v, i) => v === i)) { const e = empty(), o = nb(e)[0]; [tiles[e], tiles[o]] = [tiles[o], tiles[e]]; }
    const info = () => A.info(`🧩 Taquin ${n}×${n} · coups : <b>${moves}</b> · temps : <b>${Math.floor(t)} s</b><br><small>Touche une pièce à côté de la case vide pour la glisser (ou utilise les flèches). Le bouton « Voir l’image » montre le modèle.</small>`);
    const slide = i => {
      if (won || anim) return; const e = empty(); if (!nb(e).includes(i)) return;
      anim = {from: i, to: e, v: tiles[i], k: 0}; [tiles[e], tiles[i]] = [tiles[i], tiles[e]]; moves++; started = true; sfx('click', 0.03);
      if (tiles.every((v, j) => v === j)) { won = true; A.later(350, finish); }
      info();
    };
    const finish = () => {
      const d = SD(); d.plays++; d.wins++;
      const rec = setBest(moves, true, 'best' + n), q = (n === 4 ? 1 : 0.55) * clamp(1.2 - (moves - PAR[n]) / (PAR[n] * 2), 0.3, 1);
      A.end(`<b>Bravo, l’image est reconstruite en ${moves} coups et ${Math.floor(t)} s !</b><br>${rec ? '🏆 Nouveau record en ' + n + '×' + n + ' !' : 'Record ' + n + '×' + n + ' : ' + d['best' + n] + ' coups'} · ${payDay(q)}`);
      sfx(rec ? 'level' : 'chest', 0.2);
    };
    A.down = p => { const c = Math.floor(p.x / tw), r = Math.floor((p.y - TOP) / tw); if (c >= 0 && c < n && r >= 0 && r < n) slide(r * n + c); };
    A.key = k => {
      const e = empty(), r = Math.floor(e / n), c = e % n;
      /* la flèche pousse la pièce dans la case vide */
      if (k === 'arrowup' && r < n - 1) slide(e + n); else if (k === 'arrowdown' && r > 0) slide(e - n);
      else if (k === 'arrowleft' && c < n - 1) slide(e + 1); else if (k === 'arrowright' && c > 0) slide(e - 1);
    };
    A.buttons('<button class="btn" data-k="voir">👁️ Voir l’image</button><button class="btn alt" data-k="s3">3×3</button><button class="btn alt" data-k="s4">4×4</button>');
    A.btn = k => {
      if (k === 'voir') { show = !show; return; }
      if (k === 's3' || k === 's4') { size = k === 's3' ? 3 : 4; if (OV) ovStart(OV); }
    };
    A.tick = dt => { if (started && !won) t += dt; if (anim) { anim.k += dt * 9; if (anim.k >= 1) anim = null; } };
    const drawTile = (x, v, X, Y) => { const sx = (v % n) * tw, sy = Math.floor(v / n) * tw; x.drawImage(img, sx, sy, tw, tw, X + 1, Y + 1, tw - 2, tw - 2); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 2; x.strokeRect(X + 1, Y + 1, tw - 2, tw - 2); };
    A.draw = () => {
      const x = A.x; x.fillStyle = '#120c24'; x.fillRect(0, 0, CWD, CHT);
      if (show || won) { x.drawImage(img, 0, TOP); if (!won) txt(x, 'Image du boss (appuie encore pour cacher)', CWD / 2, 20, 14, '#ffc933'); return; }
      tiles.forEach((v, i) => {
        if (v === n * n - 1) return;
        let X = (i % n) * tw, Y = TOP + Math.floor(i / n) * tw;
        if (anim && anim.to === i) { const fx = (anim.from % n) * tw, fy = TOP + Math.floor(anim.from / n) * tw, k = Math.min(1, anim.k); X = fx + (X - fx) * k; Y = fy + (Y - fy) * k; }
        drawTile(x, v, X, Y);
      });
    };
    info();
  }

  const go = () => setTimeout(() => ovOpen({title: '🧩 Taquin des boss', w: CWD, h: CHT, run}), 30);
  PANELS[P] = {title: () => '🧩 Taquin des boss', html: () => {
    const d = SD();
    return '<div class="item"><b>🧩 Taquin des boss</b><small>L’image d’un boss a été coupée en morceaux et mélangée ! Glisse les pièces dans la case vide pour la remettre dans l’ordre. Choisis 3×3 (facile) ou 4×4 (difficile, mieux récompensé).</small>'
      + `<small>🏆 Records : 3×3 <b>${d.best3 ? d.best3 + ' coups' : '—'}</b> · 4×4 <b>${d.best4 ? d.best4 + ' coups' : '—'}</b> · puzzles finis : ${d.wins} · 💰 récompense du jour : ${d.paid ? 'déjà prise' : 'disponible'}</small>`
      + '<div class="row" style="gap:6px"><button class="btn green" data-act="b057_go" data-k="3">Jouer en 3×3</button><button class="btn" data-act="b057_go" data-k="4">Jouer en 4×4</button></div></div>';
  }};
  ACTS.b057_go = b => { size = b.dataset.k === '4' ? 4 : 3; closePanel(); go(); };
  CMDS['/taquin'] = (rest) => { if (/4/.test(rest || '')) size = 4; else if (/3/.test(rest || '')) size = 3; go(); };
  CMDS['/taquinok'] = () => {
    if (!isAdm()) return;
    const d = SD(); d.paid = 0; delete d.best3; delete d.best4; persist(); log('Taquin des boss : records et récompense du jour remis à zéro.', '#7ee0a1');
  };

  HELP_EXTRA.push('<div class="item"><b>🧩 Taquin des boss</b><small>Tape /taquin (ou /taquin 4 pour le grand) : glisse les pièces pour reconstruire l’image d’un boss. Moins de coups = meilleur record. Petite récompense une fois par jour.</small></div>');
  AIDE_EXTRA.push('🧩 Taquin des boss (/taquin) : remets l’image d’un boss dans l’ordre en 3×3 ou 4×4');
  ACTIVITIES.push(['🧩 Taquin des boss', '/taquin']);
  if (typeof ACT_INFO !== 'undefined') ACT_INFO['/taquin'] = ['jeux', '🧩 Taquin des boss', 'Glisse les pièces dans la case vide pour reconstruire l’image d’un boss, en 3×3 ou en 4×4. Fais le moins de coups possible !'];
  CMD_EXTRA.push(['Taquin des boss', '/taquin', false], ['Taquin des boss : effacer records et récompense du jour (test)', '/taquinok', true]);
})();
