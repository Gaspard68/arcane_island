/* =========================================================
   Module minijeux2 : la Salle de jeux du Maître des jeux
   44 Golf d'Arcane · 45 Bowling de slimes · 46 Puzzle de cristaux · 47 Memory des monstres
   48 Tir à l'arc · 49 Jeu de rythme · 50 Dames d'Arcane · 51 Glissade sur la glace
   Chaque jeu s'ouvre dans une fenêtre avec un canvas (souris, doigt ou clavier).
   Record gardé dans S.minijeux2.best, récompense limitée à 3 parties par jeu et par jour.
   ========================================================= */
(() => {
  'use strict';

  const isAdm = () => { if (IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const CAP = 3;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const today = () => { try { return new Date(typeof srvNow === 'function' ? srvNow() : Date.now()).toISOString().slice(0, 10); } catch (e) { return ''; } };
  SAVE_MAPS.push('minijeux2');
  function M() {
    if (!S.minijeux2 || typeof S.minijeux2 !== 'object') S.minijeux2 = {};
    const D = S.minijeux2;
    D.best = D.best || {}; D.paid = D.paid || {}; D.plays = D.plays || {};
    D.total = D.total | 0; D.damesWins = D.damesWins | 0; D.golfPar = D.golfPar | 0;
    const d = today(); if (D.day !== d) { D.day = d; D.paid = {}; }
    return D;
  }
  const hex = n => '#' + ((n >>> 0) & 0xffffff).toString(16).padStart(6, '0');
  const rr = (x, X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };
  function slime(x, X, Y, r, col, tilt) {
    x.save(); x.translate(X, Y); if (tilt) x.rotate(tilt);
    x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.ellipse(0, r * 0.75, r, r * 0.3, 0, 0, 7); x.fill();
    x.fillStyle = col; x.beginPath(); x.ellipse(0, 0, r, r * 0.85, 0, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,255,255,.45)'; x.beginPath(); x.ellipse(-r * 0.35, -r * 0.4, r * 0.25, r * 0.15, -0.5, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(-r * 0.3, -r * 0.05, r * 0.22, 0, 7); x.arc(r * 0.3, -r * 0.05, r * 0.22, 0, 7); x.fill();
    x.fillStyle = '#1d2340'; x.beginPath(); x.arc(-r * 0.27, -r * 0.02, r * 0.11, 0, 7); x.arc(r * 0.33, -r * 0.02, r * 0.11, 0, 7); x.fill();
    x.restore();
  }
  function txt(x, s, X, Y, size, col, align) { x.font = `bold ${size || 14}px system-ui,sans-serif`; x.textAlign = align || 'center'; x.textBaseline = 'middle'; x.fillStyle = col || '#fff'; x.fillText(s, X, Y); }

  /* =========================================================
     Fenêtre commune des jeux
     ========================================================= */
  let CUR = null;
  function openGame(id) {
    const g = GAMES[id]; if (!g || !S) return;
    if (typeof mgOpen !== 'undefined' && mgOpen) return;
    if (panelOpen) closePanel();
    if (typeof chatOpen !== 'undefined' && chatOpen && typeof closeChat === 'function') closeChat();
    mgOpen = true; atkHeld = false; Object.keys(keys).forEach(k => keys[k] = false);
    const wrap = document.createElement('div'); wrap.id = 'mj2Wrap'; wrap.dataset.g = id;
    wrap.style.cssText = 'position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(20,24,48,.72);padding:8px;box-sizing:border-box;touch-action:none';
    wrap.innerHTML = `<div class="card" style="padding:10px;max-width:100%;max-height:100%;display:flex;flex-direction:column;gap:6px;align-items:center;box-sizing:border-box;overflow:auto">`
      + `<div class="row" style="gap:8px;justify-content:space-between;align-items:center;width:100%;flex-wrap:wrap"><b style="font-size:19px">${g.name}</b><span class="row" style="gap:6px"><button class="btn alt" id="mj2Again">Rejouer</button><button class="btn red" id="mj2Quit">Quitter</button></span></div>`
      + `<small id="mj2Info" style="text-align:center;max-width:${g.w}px;min-height:2.4em"></small>`
      + `<canvas id="mj2Cv" width="${g.w}" height="${g.h}" style="display:block;max-width:100%;max-height:calc(100vh - 175px);max-height:calc(100dvh - 175px);touch-action:none;border-radius:10px;border:3px solid #1d2340;background:#111;user-select:none;-webkit-user-select:none"></canvas>`
      + `<div id="mj2Btns" class="row" style="gap:6px;flex-wrap:wrap;justify-content:center"></div></div>`;
    document.body.appendChild(wrap);
    const C = {id, g, wrap, cv: wrap.querySelector('#mj2Cv'), info: wrap.querySelector('#mj2Info'), btns: wrap.querySelector('#mj2Btns'), raf: 0, A: null};
    C.x = C.cv.getContext('2d');
    const pos = e => { const r = C.cv.getBoundingClientRect(); return {x: (e.clientX - r.left) * g.w / r.width, y: (e.clientY - r.top) * g.h / r.height, id: e.pointerId}; };
    C.cv.addEventListener('pointerdown', e => { e.preventDefault(); const A = C.A; if (!A || A.done) return; try { C.cv.setPointerCapture(e.pointerId); } catch (er) { /* rien */ } if (A.down) A.down(pos(e)); });
    C.cv.addEventListener('pointermove', e => { const A = C.A; if (A && !A.done && A.move) { e.preventDefault(); A.move(pos(e)); } });
    const up = e => { const A = C.A; if (A && !A.done && A.up) A.up(pos(e)); };
    C.cv.addEventListener('pointerup', up); C.cv.addEventListener('pointercancel', up);
    C.cv.addEventListener('contextmenu', e => e.preventDefault());
    C.btns.addEventListener('click', e => { const b = e.target.closest('button'); if (b && C.A && C.A.btn) C.A.btn(b.dataset.k, b); });
    C.kd = e => {
      if (!CUR) return; const k = (e.key || '').toLowerCase();
      if (k === 'escape') { e.preventDefault(); closeGame(); return; }
      if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
      const A = C.A; if (A && !A.done && A.key && !e.repeat) A.key(k, e);
      else if (A && A.done && performance.now() - (A.doneAt || 0) > 900 && (k === 'enter' || k === ' ') && !e.repeat) { e.preventDefault(); startGame(C); }
    };
    C.ku = e => { const A = C.A; if (A && A.keyup) A.keyup((e.key || '').toLowerCase(), e); };
    document.addEventListener('keydown', C.kd, true); document.addEventListener('keyup', C.ku, true);
    wrap.querySelector('#mj2Quit').onclick = closeGame;
    wrap.querySelector('#mj2Again').onclick = () => startGame(C);
    CUR = C; sfx('open', 0.1); startGame(C);
  }
  /* fond peint : ciel, collines et mer, une couleur par jeu */
  function backdrop(x, w, h, id, t) {
    const hue = Array.from(id).reduce((a, c) => a + c.charCodeAt(0) * 37, 0) % 360, g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `hsl(${hue},55%,38%)`); g.addColorStop(1, `hsl(${(hue + 40) % 360},75%,74%)`); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,244,205,.9)'; x.beginPath(); x.arc(w * 0.76, h * 0.3, h * 0.1, 0, 7); x.fill();
    for (let k = 0; k < 3; k++) { x.fillStyle = `hsl(${(hue + 20 * k) % 360},45%,${46 - k * 10}%)`; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= 24; i++) x.lineTo(i / 24 * w, h * (0.62 + k * 0.12) - Math.sin(i * 0.5 + k * 2 + (t || 0) * 0.15 * (k + 1)) * h * 0.06); x.lineTo(w, h); x.fill(); }
  }
  /* écran de fin : le résultat en grand, le record, rejouer ou quitter */
  function endCard(C, detail, res) {
    const el = document.createElement('div'); el.className = 'mj2fin'; el.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(20,24,48,.55);padding:12px;box-sizing:border-box;z-index:2';
    el.innerHTML = `<div class="card" style="padding:18px;max-width:min(400px,100%);text-align:center;display:grid;gap:10px;box-sizing:border-box"><h2 style="margin:0;font-size:24px">${detail}</h2><div>${res}</div><div class="row" style="gap:8px;justify-content:center"><button class="btn green" data-k="re">Rejouer</button><button class="btn alt" data-k="no">Fermer</button></div></div>`;
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.k === 're') startGame(C); else closeGame(); });
    C.wrap.appendChild(el); if (window.nxFete) nxFete();
  }
  function stopA(A) { if (!A) return; A.dead = true; A.timers.forEach(t => clearTimeout(t)); A.timers = []; if (A.stop) try { A.stop(); } catch (e) { /* rien */ } }
  function closeGame() {
    const C = CUR; if (!C) return; CUR = null;
    cancelAnimationFrame(C.raf); stopA(C.A); C.A = null;
    document.removeEventListener('keydown', C.kd, true); document.removeEventListener('keyup', C.ku, true);
    C.wrap.remove(); mgOpen = false; sfx('close', 0.1);
    if (typeof refreshHud === 'function') refreshHud(true);
  }
  function startGame(C) {
    cancelAnimationFrame(C.raf); stopA(C.A);
    const g = C.g;
    const A = {W: g.w, H: g.h, x: C.x, t: 0, done: false, dead: false, timers: []};
    A.info = h => { C.info.innerHTML = h; };
    A.buttons = h => { C.btns.innerHTML = h; };
    A.later = (ms, fn) => { const t = setTimeout(() => { if (!A.dead) fn(); }, ms); A.timers.push(t); };
    A.end = (score, detail) => { if (A.done) return; A.done = true; A.doneAt = performance.now(); const res = finish(C.id, score); A.info(`<b>${detail}</b><br><small>Rejouer : bouton « Rejouer » ou Entrée.</small>`); endCard(C, detail, res); };
    A.endFree = detail => { if (A.done) return; A.done = true; A.doneAt = performance.now(); A.info(`<b>${detail}</b><br><small>Partie à deux : pas de récompense.</small>`); };
    C.A = A; A.buttons(''); A.wait = 2.4; C.wrap.querySelectorAll('.mj2fin').forEach(e => e.remove());
    let last = performance.now(), said = 4;
    const loop = now => {
      if (C.A !== A || A.dead) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now; A.t += dt;
      if (A.wait > 0) { /* compte à rebours sur un fond peint, puis le jeu commence */
        A.wait -= dt; const n = Math.max(1, Math.ceil(A.wait / 0.8)); if (n !== said) { said = n; sfx('mgstart', 0.08); }
        backdrop(A.x, A.W, A.H, C.id, A.t); const u = 1 - (A.wait / 0.8) % 1, r = Math.min(A.W, A.H) * 0.2 * (1.25 - 0.25 * u);
        A.x.fillStyle = '#1d2340'; A.x.beginPath(); A.x.arc(A.W / 2, A.H / 2, r + 6, 0, 7); A.x.fill(); A.x.fillStyle = '#ffc933'; A.x.beginPath(); A.x.arc(A.W / 2, A.H / 2, r, 0, 7); A.x.fill();
        txt(A.x, String(n), A.W / 2, A.H / 2 + 4, Math.round(r * 1.3), '#1d2340');
        if (A.wait <= 0) { A.t = 0; try { g.run(A); } catch (e) { console.warn(e); } }
        C.raf = requestAnimationFrame(loop); return;
      }
      try { if (A.tick && !A.done) A.tick(dt); if (A.draw) A.draw(); } catch (e) { console.warn(e); }
      C.raf = requestAnimationFrame(loop);
    };
    C.raf = requestAnimationFrame(loop);
  }
  const fmtScore = (g, v) => v == null ? '—' : g.fmt ? g.fmt(v) : `${fmt(v)} ${g.unit}`;
  function finish(id, score) {
    const g = GAMES[id], D = M();
    D.plays[id] = (D.plays[id] | 0) + 1; D.total++;
    const old = D.best[id], ok = g.low ? score > 0 : score > 0;
    const rec = ok && (old == null || (g.low ? score < old : score > old));
    if (rec) D.best[id] = score;
    let h = rec ? (old == null ? '🏆 Premier record !' : '🏆 Nouveau record !') : `Record : ${fmtScore(g, old)}`;
    const q = clamp(ok ? g.q(score) : 0, 0, 1), paid = D.paid[id] | 0;
    if (q > 0 && paid < CAP) {
      const gold = Math.max(1, Math.round((120 + S.level * 22) * q));
      D.paid[id] = paid + 1; S.gold += gold;
      h += ` · <b>+${fmt(gold)} $</b> (récompense ${paid + 1} / ${CAP} aujourd’hui)`;
      sfx('coin', 0.1);
    } else if (q > 0) h += ` · récompense du jour déjà prise (${CAP} / ${CAP}), reviens demain !`;
    sfx(rec ? 'level' : q > 0 ? 'chest' : 'error', 0.2);
    persist(); try { achCheck(); refreshHud(true); } catch (e) { /* rien */ }
    return h;
  }

  /* =========================================================
     44. GOLF D'ARCANE : 9 trous, vue de dessus, tire en arrière pour viser
     ========================================================= */
  const GOLF = [
    {par: 2, tee: [240, 570], hole: [240, 100]},
    {par: 3, tee: [90, 570], hole: [390, 100], walls: [[120, 300, 360, 18]]},
    {par: 3, tee: [240, 580], hole: [240, 90], water: [[110, 250, 260, 120]]},
    {par: 4, tee: [60, 580], hole: [420, 90], walls: [[0, 380, 330, 18], [160, 220, 320, 18]], sand: [[340, 450, 140, 80]]},
    {par: 2, tee: [240, 580], hole: [240, 90], walls: [[200, 300, 80, 80]]},
    {par: 3, tee: [240, 590], hole: [240, 80], water: [[0, 260, 200, 130], [280, 260, 200, 130]]},
    {par: 3, tee: [60, 580], hole: [240, 120], walls: [[100, 380, 380, 18]], sand: [[150, 60, 180, 30], [150, 150, 180, 30]]},
    {par: 5, tee: [60, 590], hole: [420, 60], walls: [[0, 440, 340, 18], [140, 290, 340, 18], [0, 140, 330, 18]]},
    {par: 3, tee: [240, 600], hole: [240, 90], water: [[130, 190, 220, 180]], sand: [[0, 470, 480, 40]]}
  ];
  const GOLF_PAR = GOLF.reduce((a, h) => a + h.par, 0);
  const inR = (r, px, py) => px >= r[0] && px <= r[0] + r[2] && py >= r[1] && py <= r[1] + r[3];
  function golfRun(A) {
    const BR = 7; let i = 0, s = 0, tot = 0, ball, safe, aim = null, sink = 0, msg = '';
    const H = () => GOLF[i];
    const setHole = () => { const h = H(); ball = {x: h.tee[0], y: h.tee[1], vx: 0, vy: 0}; safe = {x: ball.x, y: ball.y}; s = 0; sink = 0; info(); };
    const info = () => A.info(`⛳ Trou <b>${i + 1} / 9</b> · par ${H().par} · coups : <b>${s}</b> · total : <b>${tot + s}</b> (par du parcours ${GOLF_PAR})<br><small>${msg || 'Tire en arrière (souris ou doigt) puis lâche pour frapper la balle. Évite l’eau !'}</small>`);
    const moving = () => Math.hypot(ball.vx, ball.vy) > 0;
    const holed = () => {
      tot += s; sfx('coin', 0.1);
      const d = s - H().par; msg = s === 1 ? 'Trou en un !' : d <= -2 ? 'Eagle !' : d === -1 ? 'Birdie !' : d === 0 ? 'Par !' : `+${d} au-dessus du par`;
      if (i >= GOLF.length - 1) {
        if (tot <= GOLF_PAR) { const D = M(); D.golfPar++; }
        A.end(tot, `Parcours fini en ${tot} coups (par ${GOLF_PAR}).`); return;
      }
      A.later(1100, () => { i++; setHole(); });
      info();
    };
    A.down = p => { if (moving() || sink) return; aim = {sx: p.x, sy: p.y, cx: p.x, cy: p.y}; };
    A.move = p => { if (aim) { aim.cx = p.x; aim.cy = p.y; } };
    A.up = () => {
      if (!aim) return; const dx = aim.sx - aim.cx, dy = aim.sy - aim.cy, d = Math.hypot(dx, dy); aim = null;
      if (d < 6) return; const len = Math.min(d, 150), sp = len * 6.5;
      ball.vx = dx / d * sp; ball.vy = dy / d * sp; s++; msg = ''; sfx('swing', 0.05); info();
    };
    const step = dt => {
      const h = H();
      ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      const sand = (h.sand || []).some(r => inR(r, ball.x, ball.y)), f = Math.pow(sand ? 0.04 : 0.45, dt);
      ball.vx *= f; ball.vy *= f;
      if (ball.x < BR) { ball.x = BR; ball.vx = Math.abs(ball.vx) * 0.8; } if (ball.x > A.W - BR) { ball.x = A.W - BR; ball.vx = -Math.abs(ball.vx) * 0.8; }
      if (ball.y < BR) { ball.y = BR; ball.vy = Math.abs(ball.vy) * 0.8; } if (ball.y > A.H - BR) { ball.y = A.H - BR; ball.vy = -Math.abs(ball.vy) * 0.8; }
      for (const r of h.walls || []) {
        const cx = clamp(ball.x, r[0], r[0] + r[2]), cy = clamp(ball.y, r[1], r[1] + r[3]), dx = ball.x - cx, dy = ball.y - cy, d = Math.hypot(dx, dy);
        if (d >= BR) continue;
        if (d === 0) { ball.y = r[1] - BR; ball.vy = -Math.abs(ball.vy) * 0.8; continue; }
        const nx = dx / d, ny = dy / d; ball.x = cx + nx * BR; ball.y = cy + ny * BR;
        const vn = ball.vx * nx + ball.vy * ny; if (vn < 0) { ball.vx -= 1.8 * vn * nx; ball.vy -= 1.8 * vn * ny; if (vn < -80) sfx('step', 0.05); }
      }
      if ((h.water || []).some(r => inR(r, ball.x, ball.y))) {
        sfx('splash', 0.1); s++; msg = 'Plouf ! Balle dans l’eau : +1 coup, elle revient.';
        ball.x = safe.x; ball.y = safe.y; ball.vx = ball.vy = 0; info(); return;
      }
      const hx = h.hole[0] - ball.x, hy = h.hole[1] - ball.y, hd = Math.hypot(hx, hy), sp = Math.hypot(ball.vx, ball.vy);
      if (hd < 10 && sp < 430) { sink = 1; ball.vx = ball.vy = 0; ball.x = h.hole[0]; ball.y = h.hole[1]; holed(); return; }
      if (hd < 20 && sp < 220 && hd > 0) { ball.vx += hx / hd * 260 * dt; ball.vy += hy / hd * 260 * dt; }
      if (sp < 7) {
        ball.vx = ball.vy = 0; safe = {x: ball.x, y: ball.y};
        if (s >= 10) { msg = '10 coups : on passe au trou suivant.'; sink = 1; holed(); }
      }
    };
    A.tick = dt => { if (sink || !moving()) return; for (let k = 0; k < 4; k++) { step(dt / 4); if (sink || !moving()) break; } };
    A.draw = () => {
      const x = A.x, h = H();
      for (let k = 0; k < 16; k++) { x.fillStyle = k % 2 ? '#5cbf5a' : '#52b350'; x.fillRect(0, k * 40, A.W, 40); }
      (h.sand || []).forEach(r => { x.fillStyle = '#ecd9a0'; rr(x, r[0], r[1], r[2], r[3], 12); x.fill(); });
      (h.water || []).forEach(r => { x.fillStyle = '#3d9be0'; rr(x, r[0], r[1], r[2], r[3], 14); x.fill(); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 2; for (let k = 0; k < 3; k++) { const yy = r[1] + r[3] * (k + 1) / 4 + Math.sin(A.t * 2 + k) * 3; x.beginPath(); x.moveTo(r[0] + 14, yy); x.lineTo(r[0] + r[2] - 14, yy); x.stroke(); } });
      (h.walls || []).forEach(r => { x.fillStyle = '#7a4e2a'; x.fillRect(r[0], r[1], r[2], r[3]); x.fillStyle = '#a8703e'; x.fillRect(r[0], r[1], r[2], 5); });
      x.fillStyle = '#e8f7e0'; x.beginPath(); x.arc(h.tee[0], h.tee[1], 12, 0, 7); x.fill();
      x.fillStyle = '#111'; x.beginPath(); x.arc(h.hole[0], h.hole[1], 11, 0, 7); x.fill();
      x.strokeStyle = '#eee'; x.lineWidth = 3; x.beginPath(); x.moveTo(h.hole[0], h.hole[1]); x.lineTo(h.hole[0], h.hole[1] - 42); x.stroke();
      x.fillStyle = '#ff4d5e'; x.beginPath(); x.moveTo(h.hole[0], h.hole[1] - 42); x.lineTo(h.hole[0] + 22 + Math.sin(A.t * 4) * 3, h.hole[1] - 35); x.lineTo(h.hole[0], h.hole[1] - 28); x.fill();
      if (!sink) {
        x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.arc(ball.x + 2, ball.y + 3, BR, 0, 7); x.fill();
        x.fillStyle = '#fff'; x.beginPath(); x.arc(ball.x, ball.y, BR, 0, 7); x.fill(); x.strokeStyle = '#bbb'; x.lineWidth = 1; x.stroke();
      }
      if (aim) {
        const dx = aim.sx - aim.cx, dy = aim.sy - aim.cy, d = Math.hypot(dx, dy) || 1, pw = Math.min(d, 150) / 150;
        x.setLineDash([6, 7]); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 3; x.beginPath(); x.moveTo(ball.x, ball.y); x.lineTo(ball.x + dx / d * (30 + pw * 170), ball.y + dy / d * (30 + pw * 170)); x.stroke(); x.setLineDash([]);
        x.fillStyle = `hsl(${120 - pw * 120},85%,50%)`; x.fillRect(10, 10, 150 * pw, 12); x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(10, 10, 150, 12);
      }
      txt(x, `Trou ${i + 1}  ·  par ${h.par}  ·  coups ${s}`, A.W - 10, 18, 15, '#fff', 'right');
    };
    setHole();
  }

  /* =========================================================
     45. BOWLING DE SLIMES : 5 manches, 10 slimes-quilles
     ========================================================= */
  function bowlRun(A) {
    const L0 = 50, L1 = 310, BR = 15, PR = 10;
    let pins, ball, phase, frame = 0, thr = 0, k1 = 0, frames = [], timer = 0, passed = 0;
    const COLS = ['#6fe08a', '#5fc8ff', '#ff8ad8', '#ffc933'];
    const rack = () => { pins = []; for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) pins.push({x: 180 + (k - r / 2) * 36, y: 150 - r * 30, vx: 0, vy: 0, down: false, gone: false, c: COLS[r], tilt: 0}); };
    const newBall = () => { ball = {x: 180, y: 590, vx: 0, vy: 0, a: 0, gut: false}; phase = 'pos'; timer = 0; passed = 0; info(); };
    const total = () => frames.reduce((a, f) => a + f.s, 0);
    const info = () => A.info(`🎳 Manche <b>${Math.min(5, frame + 1)} / 5</b> · lancer ${thr + 1} · score : <b>${total()}</b><br><small>${phase === 'pos' ? 'Touche l’écran (ou Espace) pour choisir ta place.' : phase === 'aim' ? 'Touche encore pour lancer dans la direction de la flèche !' : 'La boule roule…'} Abat-tout = +10, réserve = +5.</small>`);
    const tap = () => {
      if (phase === 'pos') { phase = 'aim'; timer = 0; sfx('click', 0.05); info(); }
      else if (phase === 'aim') { phase = 'roll'; ball.vx = Math.sin(ball.a) * 640; ball.vy = -Math.cos(ball.a) * 640; sfx('swing', 0.05); info(); }
    };
    A.down = () => tap();
    A.key = k => { if (k === ' ' || k === 'enter') tap(); };
    const endThrow = () => {
      const kn = pins.filter(p => p.down && !p.gone).length;
      pins.forEach(p => { if (p.down) p.gone = true; });
      if (thr === 0) {
        if (kn === 10) { frames.push({a: 10, b: null, s: 20, t: 'X'}); toast('🎳 Abat-tout ! +10 bonus', '#ffc933'); sfx('chest', 0.2); return nextFrame(); }
        k1 = kn; thr = 1; newBall(); return;
      }
      const sum = k1 + kn, spare = sum === 10;
      frames.push({a: k1, b: kn, s: spare ? 15 : sum, t: spare ? '/' : ''}); if (spare) { toast('🎳 Réserve ! +5 bonus', '#9fdcff'); sfx('coin', 0.2); }
      nextFrame();
    };
    const nextFrame = () => {
      frame++; thr = 0;
      if (frame >= 5) { A.end(total(), `Partie finie : ${total()} points en 5 manches.`); info(); return; }
      rack(); newBall();
    };
    A.tick = dt => {
      timer += dt;
      if (phase === 'pos') ball.x = 180 + Math.sin(timer * 2.2) * 110;
      else if (phase === 'aim') ball.a = Math.sin(timer * 2.6) * 0.32;
      if (phase !== 'roll') return;
      const n = 4, h = dt / n;
      for (let s = 0; s < n; s++) {
        if (ball.y > -40) {
          ball.x += ball.vx * h; ball.y += ball.vy * h;
          if (!ball.gut && (ball.x < L0 || ball.x > L1)) { ball.gut = true; ball.vx = 0; ball.x = ball.x < L0 ? 36 : 324; sfx('error', 0.1); }
        }
        for (const p of pins) {
          if (p.gone) continue;
          p.x += p.vx * h; p.y += p.vy * h; const f = Math.pow(0.08, h); p.vx *= f; p.vy *= f;
          if (p.down) p.tilt += h * 8;
          if (!ball.gut && ball.y > -40) {
            const dx = p.x - ball.x, dy = p.y - ball.y, d = Math.hypot(dx, dy);
            if (d < BR + PR && d > 0) {
              const nx = dx / d, ny = dy / d; p.x = ball.x + nx * (BR + PR);
              p.y = ball.y + ny * (BR + PR);
              const vn = ball.vx * nx + ball.vy * ny;
              p.vx += nx * (Math.abs(vn) * 1.25 + 90); p.vy += ny * (Math.abs(vn) * 1.25 + 90);
              ball.vx -= nx * 25; ball.vx *= 0.99; ball.vy *= 0.97;
              if (!p.down) { p.down = true; sfx('hit', 0.03); }
            }
          }
        }
        for (let a = 0; a < pins.length; a++) for (let b = a + 1; b < pins.length; b++) {
          const P = pins[a], Q = pins[b]; if (P.gone || Q.gone) continue;
          const dx = Q.x - P.x, dy = Q.y - P.y, d = Math.hypot(dx, dy); if (d >= PR * 2 || d === 0) continue;
          const nx = dx / d, ny = dy / d, ov = PR * 2 - d; P.x -= nx * ov / 2; P.y -= ny * ov / 2; Q.x += nx * ov / 2; Q.y += ny * ov / 2;
          const rv = (P.vx - Q.vx) * nx + (P.vy - Q.vy) * ny;
          if (rv > 0) { P.vx -= rv * nx * 0.9; P.vy -= rv * ny * 0.9; Q.vx += rv * nx * 0.9; Q.vy += rv * ny * 0.9; if (rv > 25) { P.down = P.down || Math.hypot(P.vx, P.vy) > 20; Q.down = true; } }
        }
      }
      if (ball.y <= -40 || (ball.gut && ball.y < 60)) {
        ball.y = -60; passed += dt;
        const still = pins.every(p => p.gone || Math.hypot(p.vx, p.vy) < 12);
        if ((still && passed > 0.6) || passed > 2.2) { phase = 'wait'; endThrow(); }
      }
    };
    A.draw = () => {
      const x = A.x;
      x.fillStyle = '#2a2140'; x.fillRect(0, 0, A.W, A.H);
      x.fillStyle = '#4a3c66'; x.fillRect(L0 - 22, 0, 22, A.H); x.fillRect(L1, 0, 22, A.H);
      const gr = x.createLinearGradient(L0, 0, L1, 0); gr.addColorStop(0, '#d9a866'); gr.addColorStop(0.5, '#f0c88a'); gr.addColorStop(1, '#d9a866');
      x.fillStyle = gr; x.fillRect(L0, 0, L1 - L0, A.H);
      x.strokeStyle = 'rgba(120,70,30,.25)'; x.lineWidth = 1; for (let k = 1; k < 10; k++) { x.beginPath(); x.moveTo(L0 + k * 26, 0); x.lineTo(L0 + k * 26, A.H); x.stroke(); }
      x.fillStyle = '#7b3fbf'; for (let k = 0; k < 7; k++) { x.beginPath(); x.moveTo(83 + k * 32, 420); x.lineTo(77 + k * 32, 432); x.lineTo(89 + k * 32, 432); x.fill(); }
      x.fillStyle = '#c0392b'; x.fillRect(L0, 540, L1 - L0, 3);
      pins.forEach(p => { if (!p.gone) slime(x, p.x, p.y, PR + 2, p.c, p.down ? p.tilt : 0); });
      if (ball.y > -40) {
        if (phase === 'aim') { x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(ball.x, ball.y); x.lineTo(ball.x + Math.sin(ball.a) * 90, ball.y - Math.cos(ball.a) * 90); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); const ex = ball.x + Math.sin(ball.a) * 100, ey = ball.y - Math.cos(ball.a) * 100; x.arc(ex, ey, 6, 0, 7); x.fill(); }
        const bg = x.createRadialGradient(ball.x - 5, ball.y - 5, 2, ball.x, ball.y, BR); bg.addColorStop(0, '#9b8cff'); bg.addColorStop(1, '#2f1f7a');
        x.fillStyle = bg; x.beginPath(); x.arc(ball.x, ball.y, BR, 0, 7); x.fill();
      }
      x.fillStyle = 'rgba(29,35,64,.85)'; x.fillRect(0, A.H - 34, A.W, 34);
      for (let f = 0; f < 5; f++) {
        const F = frames[f], X = 8 + f * 70; x.strokeStyle = '#fff'; x.lineWidth = 1; x.strokeRect(X, A.H - 30, 64, 26);
        if (F) txt(x, `${F.t === 'X' ? 'X' : F.a + (F.t === '/' ? ' /' : ' ' + F.b)}  ${F.s}`, X + 32, A.H - 17, 12);
      }
    };
    rack(); newBall();
  }

  /* =========================================================
     46. PUZZLE DE CRISTAUX : aligne 3 cristaux ou plus, 60 secondes
     ========================================================= */
  function cristRun(A) {
    const N = 8, CS = 56, TOP = 52, COLS = ['#ff4d5e', '#ffc933', '#7ee0a1', '#5fc8ff', '#b07cff', '#ff9a3d'];
    const G = [], off = [], fx = []; let sel = null, dn = null, lastSec = 60, busy = false, score = 0, combo = 1, time = 60, timeUp = false;
    for (let r = 0; r < N; r++) { G.push([]); off.push([]); for (let c = 0; c < N; c++) { let v; do v = Math.random() * 6 | 0; while ((c >= 2 && G[r][c - 1] === v && G[r][c - 2] === v) || (r >= 2 && G[r - 1][c] === v && G[r - 2][c] === v)); G[r].push(v); off[r].push(-(N - r) * CS - 60); } }
    const matches = () => {
      const m = new Set();
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const v = G[r][c]; if (v < 0) continue;
        if (c <= N - 3 && G[r][c + 1] === v && G[r][c + 2] === v) { let k = c; while (k < N && G[r][k] === v) m.add(r * N + k++); }
        if (r <= N - 3 && G[r + 1][c] === v && G[r + 2][c] === v) { let k = r; while (k < N && G[k][c] === v) m.add(k++ * N + c); }
      }
      return m;
    };
    const swap = (a, b) => { const t = G[a.r][a.c]; G[a.r][a.c] = G[b.r][b.c]; G[b.r][b.c] = t; };
    const hasMove = () => {
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const b = {r: r + dr, c: c + dc}; if (b.r >= N || b.c >= N) continue;
        swap({r, c}, b); const ok = matches().size > 0; swap({r, c}, b); if (ok) return true;
      }
      return false;
    };
    const shuffle = () => { let n = 0; do { const all = G.flat(); for (let i = all.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [all[i], all[j]] = [all[j], all[i]]; } for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) G[r][c] = all[r * N + c]; n++; } while ((matches().size || !hasMove()) && n < 50); A.info('🔀 Plus de coup possible : les cristaux sont mélangés !'); };
    const info = () => A.info(`💎 Score : <b>${fmt(score)}</b> · temps : <b>${Math.ceil(time)} s</b>${combo > 2 ? ` · combo x${combo - 1}` : ''}<br><small>Échange deux cristaux voisins (glisse ou touche l’un puis l’autre) pour en aligner 3 ou plus.</small>`);
    const resolve = () => {
      const m = matches();
      if (!m.size) { busy = false; combo = 1; if (!hasMove()) shuffle(); if (timeUp) A.end(score, `Temps écoulé : ${fmt(score)} points !`); return; }
      busy = true; score += m.size * 10 * combo; if (m.size >= 5) score += 50;
      sfx(combo > 1 ? 'magic' : 'coin', 0.05); combo++;
      m.forEach(k => { const r = k / N | 0, c = k % N; fx.push({x: c * CS + CS / 2, y: TOP + r * CS + CS / 2, t: 0, c: COLS[G[r][c]]}); G[r][c] = -1; });
      info();
      A.later(160, () => {
        for (let c = 0; c < N; c++) {
          let w = N - 1;
          for (let r = N - 1; r >= 0; r--) if (G[r][c] >= 0) { if (w !== r) { G[w][c] = G[r][c]; off[w][c] = (off[r][c] || 0) - (w - r) * CS; G[r][c] = -1; } w--; }
          for (let r = w; r >= 0; r--) { G[r][c] = Math.random() * 6 | 0; off[r][c] = -(w + 1) * CS - 20; }
        }
        A.later(260, resolve);
      });
    };
    const trySwap = (a, b) => {
      if (busy || Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return;
      swap(a, b);
      if (!matches().size) { swap(a, b); sfx('error', 0.1); return; }
      sel = null; resolve();
    };
    const cell = p => { const c = Math.floor(p.x / CS), r = Math.floor((p.y - TOP) / CS); return r >= 0 && r < N && c >= 0 && c < N ? {r, c} : null; };
    A.down = p => { dn = cell(p); if (dn) { dn.x = p.x; dn.y = p.y; } };
    A.up = p => {
      if (!dn || busy) { dn = null; return; }
      const dx = p.x - dn.x, dy = p.y - dn.y, a = {r: dn.r, c: dn.c}; dn = null;
      if (Math.hypot(dx, dy) > 18) { const b = Math.abs(dx) > Math.abs(dy) ? {r: a.r, c: a.c + Math.sign(dx)} : {r: a.r + Math.sign(dy), c: a.c}; if (b.r >= 0 && b.r < N && b.c >= 0 && b.c < N) trySwap(a, b); return; }
      if (sel && Math.abs(sel.r - a.r) + Math.abs(sel.c - a.c) === 1) trySwap(sel, a); else { sel = sel && sel.r === a.r && sel.c === a.c ? null : a; sfx('click', 0.04); }
    };
    A.tick = dt => {
      time -= dt; if (time <= 0 && !timeUp) { time = 0; timeUp = true; if (!busy) A.end(score, `Temps écoulé : ${fmt(score)} points !`); }
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (off[r][c]) { off[r][c] = Math.min(0, off[r][c] + dt * 900); }
      if (Math.ceil(time) !== lastSec) { lastSec = Math.ceil(time); info(); }
    };
    const gem = (x, X, Y, v, s) => {
      x.save(); x.translate(X, Y); x.scale(s, s); x.fillStyle = COLS[v];
      x.beginPath();
      if (v === 0) { x.moveTo(0, -20); x.lineTo(18, 0); x.lineTo(0, 20); x.lineTo(-18, 0); }
      else if (v === 1) { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr2 = k % 2 ? 9 : 20; x.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } }
      else if (v === 2) { for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; x.lineTo(Math.cos(a) * 19, Math.sin(a) * 19); } }
      else if (v === 3) x.arc(0, 0, 18, 0, 7);
      else if (v === 4) { x.moveTo(0, -20); x.lineTo(19, 15); x.lineTo(-19, 15); }
      else { x.moveTo(-15, -15); x.lineTo(15, -15); x.lineTo(15, 15); x.lineTo(-15, 15); }
      x.closePath(); x.fill(); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 2; x.stroke();
      x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.arc(-6, -7, 4, 0, 7); x.fill(); x.restore();
    };
    A.draw = () => {
      const x = A.x; x.fillStyle = '#1d2340'; x.fillRect(0, 0, A.W, A.H);
      txt(x, `💎 ${fmt(score)}`, 12, 26, 20, '#ffc933', 'left'); txt(x, `⏱️ ${Math.ceil(time)} s`, A.W - 12, 26, 20, time < 10 ? '#ff6b6b' : '#fff', 'right');
      x.fillStyle = '#ffc933'; x.fillRect(150, 20, 150 * time / 60, 10); x.strokeStyle = '#fff'; x.lineWidth = 1; x.strokeRect(150, 20, 150, 10);
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        x.fillStyle = (r + c) % 2 ? '#2a3360' : '#323c70'; x.fillRect(c * CS, TOP + r * CS, CS, CS);
        if (sel && sel.r === r && sel.c === c) { x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(c * CS, TOP + r * CS, CS, CS); }
      }
      x.save(); x.beginPath(); x.rect(0, TOP, A.W, N * CS); x.clip();
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const v = G[r][c]; if (v < 0) continue; gem(x, c * CS + CS / 2, TOP + r * CS + CS / 2 + (off[r][c] || 0), v, sel && sel.r === r && sel.c === c ? 1.1 + Math.sin(A.t * 8) * 0.06 : 1); }
      x.restore();
      for (let k = fx.length - 1; k >= 0; k--) { const f = fx[k]; f.t += 1 / 60; if (f.t > 0.4) { fx.splice(k, 1); continue; } x.globalAlpha = 1 - f.t / 0.4; x.strokeStyle = f.c; x.lineWidth = 4; x.beginPath(); x.arc(f.x, f.y, 10 + f.t * 70, 0, 7); x.stroke(); x.globalAlpha = 1; }
    };
    info();
  }

  /* =========================================================
     47. MEMORY DES MONSTRES : retrouve les 10 paires
     ========================================================= */
  function memoRun(A) {
    const pool = Object.keys(ENEMIES).filter(k => { const d = ENEMIES[k]; return d && !d.boss && !d.miniboss && d.name; });
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const pick = pool.slice(0, 10);
    while (pick.length < 10) pick.push('slime');
    const deck = [];
    pick.forEach((k, i) => { const d = ENEMIES[k] || {name: 'Slime', color: 0x6fe08a}; for (let n = 0; n < 2; n++) deck.push({k: i, name: d.name, col: hex(d.color || 0x6fe08a), f: 0, open: false, ok: false}); });
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const COLN = 5, CW = 92, CH = 100, GX = 8, GY = 8;
    deck.forEach((c, i) => { c.x = GX + (i % COLN) * (CW + GX); c.y = GY + Math.floor(i / COLN) * (CH + GY); });
    let tries = 0, opened = [], lock = false, found = 0;
    const info = () => A.info(`🃏 Essais : <b>${tries}</b> · paires : <b>${found} / 10</b><br><small>Retourne deux cartes : si c’est le même monstre, elles restent ouvertes. Trouve tout en un minimum d’essais !</small>`);
    A.down = p => {
      if (lock) return; const c = deck.find(d => p.x >= d.x && p.x <= d.x + CW && p.y >= d.y && p.y <= d.y + CH);
      if (!c || c.open || c.ok) return;
      c.open = true; opened.push(c); sfx('click', 0.04);
      if (opened.length < 2) return;
      tries++; const [a, b] = opened; opened = [];
      if (a.k === b.k) { a.ok = b.ok = true; found++; sfx('coin', 0.1); if (found >= 10) A.later(500, () => A.end(tries, `Toutes les paires trouvées en ${tries} essais !`)); }
      else { lock = true; A.later(850, () => { a.open = b.open = false; lock = false; }); }
      info();
    };
    const wrapName = (x, s, X, Y, maxW) => {
      x.font = 'bold 11px system-ui,sans-serif'; const words = String(s).split(' '); const lines = []; let cur = '';
      words.forEach(w => { const t2 = cur ? cur + ' ' + w : w; if (x.measureText(t2).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t2; });
      if (cur) lines.push(cur); lines.slice(0, 2).forEach((l, i) => txt(x, l, X, Y + i * 12, 11, '#1d2340'));
    };
    A.draw = () => {
      const x = A.x; x.fillStyle = '#3a2a5a'; x.fillRect(0, 0, A.W, A.H);
      deck.forEach(c => {
        const tg = c.open || c.ok ? 1 : 0; c.f += (tg - c.f) * 0.25;
        const w = CW * Math.abs(2 * c.f - 1), cx = c.x + CW / 2;
        x.save(); x.translate(cx, c.y);
        if (c.f > 0.5) {
          x.fillStyle = c.ok ? '#d9f7e2' : '#fff8e6'; rr(x, -w / 2, 0, w, CH, 10); x.fill(); x.strokeStyle = c.ok ? '#3f8a5a' : '#ffc933'; x.lineWidth = 3; x.stroke();
          if (w > 30) { x.scale(w / CW, 1); slime(x, 0, 36, 22, c.col); wrapName(x, c.name, 0, 74, CW - 10); }
        } else {
          x.fillStyle = '#7b3fbf'; rr(x, -w / 2, 0, w, CH, 10); x.fill(); x.strokeStyle = '#ffc933'; x.lineWidth = 3; x.stroke();
          if (w > 30) { x.scale(w / CW, 1); txt(x, '✦', 0, CH / 2, 34, '#ffc933'); }
        }
        x.restore();
      });
    };
    info();
  }

  /* =========================================================
     48. TIR À L'ARC : 10 flèches, cibles qui bougent, vent
     ========================================================= */
  function arcRun(A) {
    const BX = 70, BY = 290, GRAV = 420;
    const targets = [{x: 360, y0: 200, amp: 60, sp: 1.1, ph: 0, r: 30}, {x: 470, y0: 170, amp: 90, sp: 1.6, ph: 2, r: 25}, {x: 585, y0: 210, amp: 120, sp: 2.1, ph: 4, r: 20}];
    let left = 10, score = 0, wind = 0, aim = null, arrow = null, stuck = [], msg = '';
    const newWind = () => { wind = Math.round((Math.random() * 2 - 1) * 4); };
    const info = () => A.info(`🏹 Flèches : <b>${left}</b> · score : <b>${score}</b> · vent : <b>${wind === 0 ? 'aucun' : (wind > 0 ? '→ ' : '← ') + Math.abs(wind)}</b><br><small>${msg || 'Tire en arrière (souris ou doigt) puis lâche. Le centre de la cible vaut 10 points. Attention au vent !'}</small>`);
    const ty = (T, t) => T.y0 + Math.sin(t * T.sp + T.ph) * T.amp;
    A.down = p => { if (arrow || left <= 0) return; aim = {sx: p.x, sy: p.y, cx: p.x, cy: p.y}; };
    A.move = p => { if (aim) { aim.cx = p.x; aim.cy = p.y; } };
    const vel = () => { const dx = aim.sx - aim.cx, dy = aim.sy - aim.cy, d = Math.hypot(dx, dy) || 1, l = Math.min(d, 130); return {vx: dx / d * l * 5.6, vy: dy / d * l * 5.6, d}; };
    A.up = () => {
      if (!aim) return; const v = vel(); aim = null; if (v.d < 10) return;
      arrow = {x: BX, y: BY - 20, vx: v.vx, vy: v.vy}; left--; sfx('swing', 0.05); msg = ''; info();
    };
    const next = () => { arrow = null; if (left <= 0) { A.later(400, () => A.end(score, `10 flèches tirées : ${score} points !`)); return; } newWind(); info(); };
    A.tick = dt => {
      if (!arrow) return;
      for (let s = 0; s < 4; s++) {
        const h = dt / 4; arrow.vx += wind * 30 * h; arrow.vy += GRAV * h; arrow.x += arrow.vx * h; arrow.y += arrow.vy * h;
        const ang = Math.atan2(arrow.vy, arrow.vx), tx = arrow.x + Math.cos(ang) * 22, tyy = arrow.y + Math.sin(ang) * 22;
        for (const T of targets) {
          const cy = ty(T, A.t), d = Math.hypot(tx - T.x, tyy - cy);
          if (d < T.r) {
            const pts = d < T.r * 0.33 ? 10 : d < T.r * 0.66 ? 6 : 3; score += pts; msg = pts === 10 ? '🎯 En plein centre ! +10' : `Touché ! +${pts}`;
            sfx(pts === 10 ? 'level' : 'hit', 0.05); stuck.push({T, dx: tx - T.x, dy: tyy - cy, ang}); next(); return;
          }
        }
        if (arrow.x > A.W + 30 || arrow.y > A.H + 30 || arrow.x < -30) { msg = 'Raté…'; sfx('error', 0.05); next(); return; }
      }
    };
    const drawArrow = (x, X, Y, ang) => { x.save(); x.translate(X, Y); x.rotate(ang); x.strokeStyle = '#6b4a2e'; x.lineWidth = 3; x.beginPath(); x.moveTo(-22, 0); x.lineTo(22, 0); x.stroke(); x.fillStyle = '#ccc'; x.beginPath(); x.moveTo(26, 0); x.lineTo(18, -4); x.lineTo(18, 4); x.fill(); x.fillStyle = '#ff4d5e'; x.fillRect(-24, -4, 8, 8); x.restore(); };
    A.draw = () => {
      const x = A.x, g = x.createLinearGradient(0, 0, 0, A.H); g.addColorStop(0, '#9fdcff'); g.addColorStop(1, '#e8f7ff');
      x.fillStyle = g; x.fillRect(0, 0, A.W, A.H);
      x.fillStyle = '#86d36a'; x.fillRect(0, 320, A.W, 80); x.fillStyle = '#6fbf55'; x.fillRect(0, 320, A.W, 6);
      for (let k = 0; k < 4; k++) { const cx2 = ((k * 190 + A.t * (10 + wind * 8)) % (A.W + 160) + A.W + 160) % (A.W + 160) - 80; x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.ellipse(cx2, 50 + k * 18, 40, 14, 0, 0, 7); x.fill(); }
      x.fillStyle = '#1d2340'; x.fillRect(A.W / 2 - 1, 8, 2, 30); x.fillStyle = '#ff4d5e'; x.beginPath(); const fl = wind * 6; x.moveTo(A.W / 2, 8); x.lineTo(A.W / 2 + (fl || 3), 14 + Math.sin(A.t * 6) * 2); x.lineTo(A.W / 2, 20); x.fill();
      txt(x, wind === 0 ? 'Vent : aucun' : `Vent ${wind > 0 ? '→' : '←'} ${Math.abs(wind)}`, A.W / 2, 50, 13, '#1d2340');
      targets.forEach(T => {
        const cy = ty(T, A.t); x.strokeStyle = '#6b4a2e'; x.lineWidth = 4; x.beginPath(); x.moveTo(T.x, cy + T.r); x.lineTo(T.x, 330); x.stroke();
        [[1, '#fff'], [0.8, '#ff4d5e'], [0.66, '#fff'], [0.45, '#ff4d5e'], [0.33, '#ffc933']].forEach(([f, c]) => { x.fillStyle = c; x.beginPath(); x.arc(T.x, cy, T.r * f, 0, 7); x.fill(); });
      });
      stuck.forEach(s2 => drawArrow(x, s2.T.x + s2.dx - Math.cos(s2.ang) * 18, ty(s2.T, A.t) + s2.dy - Math.sin(s2.ang) * 18, s2.ang));
      x.fillStyle = '#2f5fa8'; x.fillRect(BX - 22, BY - 30, 16, 40); x.fillStyle = '#f5c99b'; x.beginPath(); x.arc(BX - 14, BY - 42, 10, 0, 7); x.fill(); x.fillStyle = '#1d6b3a'; x.fillRect(BX - 26, BY - 54, 24, 8);
      x.fillStyle = '#6b4a2e'; x.fillRect(BX - 20, BY + 10, 5, 22); x.fillRect(BX - 13, BY + 10, 5, 22);
      let ang = -0.4;
      if (aim) { const v = vel(); ang = Math.atan2(v.vy, v.vx);
        x.fillStyle = 'rgba(29,35,64,.6)'; let px = BX, py = BY - 20, vx = v.vx, vy = v.vy; for (let k = 0; k < 14; k++) { const h = 0.035; vy += GRAV * h; px += vx * h; py += vy * h; x.beginPath(); x.arc(px, py, 3, 0, 7); x.fill(); }
        const pw = Math.min(v.d, 130) / 130; x.fillStyle = `hsl(${120 - pw * 120},85%,50%)`; x.fillRect(10, 10, 140 * pw, 12); x.strokeStyle = '#1d2340'; x.lineWidth = 2; x.strokeRect(10, 10, 140, 12); }
      x.save(); x.translate(BX, BY - 20); x.rotate(ang); x.strokeStyle = '#8b5a2b'; x.lineWidth = 4; x.beginPath(); x.arc(0, 0, 26, -1.2, 1.2); x.stroke(); x.strokeStyle = '#eee'; x.lineWidth = 1; x.beginPath(); x.moveTo(Math.cos(-1.2) * 26, Math.sin(-1.2) * 26); x.lineTo(aim ? -12 : Math.cos(1.2) * 26 - 9, 0); x.lineTo(Math.cos(1.2) * 26, Math.sin(1.2) * 26); x.stroke(); x.restore();
      if (arrow) drawArrow(x, arrow.x, arrow.y, Math.atan2(arrow.vy, arrow.vx)); else if (left > 0) drawArrow(x, BX + Math.cos(ang) * 6, BY - 20 + Math.sin(ang) * 6, ang);
      txt(x, `🏹 ${left}   ⭐ ${score}`, A.W - 10, 18, 16, '#1d2340', 'right');
    };
    newWind(); info();
  }

  /* =========================================================
     49. JEU DE RYTHME : 4 couloirs, touches D F J K (ou toucher l'écran)
     ========================================================= */
  function rythRun(A) {
    const LN = 4, LW = A.W / LN, HY = 480, SPD = 330, BPM = 112, E = 60 / BPM / 2, KEYS = ['d', 'f', 'j', 'k'], LCOL = ['#ff4d5e', '#ffc933', '#7ee0a1', '#5fc8ff'];
    let ctx = null, out = null, own = false;
    try { if (typeof audioInit === 'function') audioInit(); } catch (e) { /* rien */ }
    try { if (typeof actx !== 'undefined' && actx) { ctx = actx; out = typeof sfxBus !== 'undefined' && sfxBus ? sfxBus : actx.destination; } } catch (e) { ctx = null; }
    if (!ctx) { try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { ctx = new AC(); own = true; out = ctx.destination; } } catch (e) { ctx = null; } }
    try { if (ctx && ctx.state === 'suspended') ctx.resume(); } catch (e) { /* rien */ }
    let nb = null;
    if (ctx) { try { nb = (typeof noiseBuf !== 'undefined' && noiseBuf && ctx === actx) ? noiseBuf : null; if (!nb) { nb = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } } catch (e) { nb = null; } }
    const clock = () => ctx ? ctx.currentTime : performance.now() / 1000;
    const t0 = clock() + 2.2;
    const notes = []; const STEPS = 8 + 96;
    for (let i = 8; i < STEPS; i++) {
      const on = i % 2 === 0, p = on ? 0.6 : 0.22; if (Math.random() > p) continue;
      let ln = Math.random() * LN | 0; if (notes.length && notes[notes.length - 1].ln === ln && Math.random() < 0.6) ln = (ln + 1 + (Math.random() * 3 | 0)) % LN;
      notes.push({t: i * E, ln, hit: false, miss: false});
    }
    const lastT = notes.length ? notes[notes.length - 1].t : 10;
    let score = 0, combo = 0, bestCombo = 0, perfect = 0, good = 0, miss = 0, nextStep = 0, flash = [0, 0, 0, 0], judge = '', judgeT = 0;
    const BASS = [45, 45, 41, 43];
    const tone = (when, freq, dur, type, vol, slide) => {
      if (!ctx) return; try {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(freq, when); if (slide) o.frequency.exponentialRampToValueAtTime(slide, when + dur);
        g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.001, when + dur); o.connect(g); g.connect(out); o.start(when); o.stop(when + dur + 0.02);
      } catch (e) { /* rien */ }
    };
    const noise = (when, dur, vol, freq) => {
      if (!ctx || !nb) return; try {
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nb; f.type = 'highpass'; f.frequency.value = freq;
        g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.001, when + dur); s.connect(f); f.connect(g); g.connect(out); s.start(when); s.stop(when + dur + 0.02);
      } catch (e) { /* rien */ }
    };
    const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    const schedule = () => {
      if (!ctx) return;
      const now = clock() - t0;
      while (nextStep * E < now + 0.25 && nextStep * E < lastT + 1) {
        const w = t0 + nextStep * E;
        if (w >= clock() - 0.01) {
          if (nextStep % 2 === 0) { tone(w, 150, 0.14, 'sine', 0.5, 45); tone(w, mtof(BASS[(nextStep / 16 | 0) % 4]), E * 1.6, 'triangle', 0.16); }
          if (nextStep % 4 === 2) noise(w, 0.12, 0.22, 1200);
          noise(w, 0.04, 0.07, 7000);
        }
        nextStep++;
      }
    };
    const info = () => A.info(`🎵 Score : <b>${fmt(score)}</b> · combo : <b>${combo}</b> · parfait ${perfect} · bien ${good} · raté ${miss}<br><small>Appuie sur <b>D F J K</b> (ou touche le couloir) quand la note arrive sur la ligne.${ctx ? '' : ' (pas de son sur cet appareil)'}</small>`);
    const press = ln => {
      if (ln < 0 || ln >= LN) return; flash[ln] = 0.15;
      const now = clock() - t0; let best = null, bd = 1;
      for (const n of notes) { if (n.hit || n.miss || n.ln !== ln) continue; const d = Math.abs(n.t - now); if (d < bd) { bd = d; best = n; } if (n.t > now + 0.3) break; }
      if (!best || bd > 0.16) return;
      best.hit = true; combo++; bestCombo = Math.max(bestCombo, combo);
      if (bd < 0.07) { perfect++; score += 100 + Math.min(combo, 50) * 2; judge = 'Parfait !'; } else { good++; score += 50 + Math.min(combo, 50); judge = 'Bien'; }
      judgeT = 0.5; tone(clock(), mtof([72, 76, 79, 84][ln]), 0.12, 'square', 0.06);
      info();
    };
    A.down = p => press(Math.floor(p.x / LW));
    A.key = k => { const i = KEYS.indexOf(k); if (i >= 0) press(i); };
    A.stop = () => { if (own && ctx) try { ctx.close(); } catch (e) { /* rien */ } };
    A.tick = dt => {
      schedule(); const now = clock() - t0;
      for (const n of notes) if (!n.hit && !n.miss && now - n.t > 0.16) { n.miss = true; miss++; combo = 0; judge = 'Raté'; judgeT = 0.4; info(); }
      flash = flash.map(f => Math.max(0, f - dt)); judgeT = Math.max(0, judgeT - dt);
      if (now > lastT + 1.2) A.end(score, `Morceau fini : ${fmt(score)} points, meilleur combo ${bestCombo} !`);
    };
    A.draw = () => {
      const x = A.x, now = clock() - t0; x.fillStyle = '#140f2a'; x.fillRect(0, 0, A.W, A.H);
      for (let i = 0; i < LN; i++) {
        x.fillStyle = i % 2 ? '#1d1840' : '#221c4a'; x.fillRect(i * LW, 0, LW, A.H);
        if (flash[i] > 0) { x.fillStyle = LCOL[i] + '55'; x.fillRect(i * LW, 0, LW, A.H); }
      }
      const beat = ((now / (E * 2)) % 1 + 1) % 1;
      x.fillStyle = `rgba(255,255,255,${0.25 + (1 - beat) * 0.35})`; x.fillRect(0, HY - 3, A.W, 6);
      for (let i = 0; i < LN; i++) { x.strokeStyle = LCOL[i]; x.lineWidth = 3; x.beginPath(); x.arc(i * LW + LW / 2, HY, 24, 0, 7); x.stroke(); txt(x, KEYS[i].toUpperCase(), i * LW + LW / 2, HY + 50, 20, LCOL[i]); }
      for (const n of notes) {
        if (n.hit) continue; const y = HY - (n.t - now) * SPD; if (y < -30) break; if (y > A.H + 30) continue;
        x.globalAlpha = n.miss ? 0.3 : 1; x.fillStyle = LCOL[n.ln]; x.beginPath(); x.arc(n.ln * LW + LW / 2, y, 20, 0, 7); x.fill();
        x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.arc(n.ln * LW + LW / 2 - 6, y - 6, 6, 0, 7); x.fill(); x.globalAlpha = 1;
      }
      if (now < 0) txt(x, now < -1.4 ? 'Prêt ?' : now < -0.7 ? '2…' : '1…', A.W / 2, 220, 44, '#ffc933');
      if (judgeT > 0) txt(x, judge, A.W / 2, 300, 30, judge === 'Raté' ? '#ff6b6b' : '#7ee0a1');
      txt(x, `${fmt(score)}`, A.W - 10, 22, 18, '#fff', 'right'); if (combo > 2) txt(x, `combo ${combo}`, 10, 22, 16, '#ffc933', 'left');
      const pr = clamp(now / (lastT + 1), 0, 1); x.fillStyle = '#ffc933'; x.fillRect(0, A.H - 4, A.W * pr, 4);
    };
    info();
    rythMax = Math.max(1, notes.length * 120);
  }
  let rythMax = 4000;

  /* =========================================================
     50. DAMES D'ARCANE : contre le Vieux Sage (ou à deux)
     ========================================================= */
  let damesDuo = false;
  const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const inB = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  function dMoves(b, side) {
    const caps = [], simple = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const v = b[r][c]; if (Math.sign(v) !== side) continue;
      const king = Math.abs(v) === 2;
      const dfs = (cr, cc, path, capd) => {
        let ext = false;
        for (const [dr, dc] of DIRS) {
          const mr = cr + dr, mc = cc + dc, lr = cr + 2 * dr, lc = cc + 2 * dc; if (!inB(lr, lc)) continue;
          const m = b[mr][mc]; if (m === 0 || Math.sign(m) === side) continue;
          if (capd.some(q => q[0] === mr && q[1] === mc)) continue;
          if (b[lr][lc] !== 0 && !(lr === r && lc === c)) continue;
          ext = true; dfs(lr, lc, path.concat([[lr, lc]]), capd.concat([[mr, mc]]));
        }
        if (!ext && capd.length) caps.push({path, caps: capd});
      };
      dfs(r, c, [[r, c]], []);
      for (const [dr, dc] of DIRS) { if (!king && dr !== -side) continue; const nr = r + dr, nc = c + dc; if (inB(nr, nc) && b[nr][nc] === 0) simple.push({path: [[r, c], [nr, nc]], caps: []}); }
    }
    if (caps.length) { const mx = Math.max(...caps.map(m => m.caps.length)); return caps.filter(m => m.caps.length === mx); }
    return simple;
  }
  function dApply(b, mv) {
    const nb = b.map(row => row.slice()), [sr, sc] = mv.path[0], [er, ec] = mv.path[mv.path.length - 1];
    let v = nb[sr][sc]; nb[sr][sc] = 0; mv.caps.forEach(([r, c]) => { nb[r][c] = 0; });
    if (Math.abs(v) === 1 && ((v > 0 && er === 0) || (v < 0 && er === 7))) v *= 2;
    nb[er][ec] = v; return nb;
  }
  function dEval(b) {
    let s = 0;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const v = b[r][c]; if (v === 1) s += 1 + (7 - r) * 0.04; else if (v === 2) s += 1.7; else if (v === -1) s -= 1 + r * 0.04; else if (v === -2) s -= 1.7; }
    return s;
  }
  function dAI(b) {
    const ms = dMoves(b, -1); let best = null, bs = Infinity;
    for (const m of ms) {
      const nb = dApply(b, m), rep = dMoves(nb, 1); let worst;
      if (!rep.length) worst = -100;
      else { worst = -Infinity; for (const r2 of rep) { const nb2 = dApply(nb, r2), rep2 = dMoves(nb2, -1); let e = rep2.length ? dEval(nb2) : 100; if (rep2.length) { let mn = Infinity; for (const r3 of rep2) mn = Math.min(mn, dEval(dApply(nb2, r3))); e = mn; } worst = Math.max(worst, e); } }
      worst += Math.random() * 0.05;
      if (worst < bs) { bs = worst; best = m; }
    }
    return best;
  }
  function damesRun(A) {
    const CS = A.W / 8; let b = [], turn = 1, part = [], legal = [], plies = 0, think = false, last = null;
    for (let r = 0; r < 8; r++) { b.push([]); for (let c = 0; c < 8; c++) b[r].push((r + c) % 2 === 1 ? (r < 3 ? -1 : r > 4 ? 1 : 0) : 0); }
    const count = s => b.flat().filter(v => Math.sign(v) === s).length;
    const who = () => turn === 1 ? 'Blancs (toi)' : damesDuo ? 'Noirs (ton ami)' : 'le Vieux Sage';
    const info = () => A.info(`♟️ ${damesDuo ? 'Partie à deux' : 'Contre le Vieux Sage'} · à <b>${who()}</b> de jouer · pions : blancs ${count(1)} · noirs ${count(-1)}<br><small>Touche un de tes pions puis la case où aller. Prendre est obligatoire (on saute par-dessus un pion ennemi). Arrivé au bout, ton pion devient une dame 👑 qui recule aussi.</small>`);
    A.buttons(`<button class="btn ${damesDuo ? 'green' : 'alt'}" data-k="duo">${damesDuo ? '👥 À deux : oui' : '👥 Jouer à deux sur cet écran'}</button>`);
    A.btn = k => { if (k === 'duo') { damesDuo = !damesDuo; if (CUR) startGame(CUR); } };
    const over = () => {
      legal = dMoves(b, turn);
      if (legal.length && plies < 200) return false;
      if (plies >= 200) { if (damesDuo) A.endFree('Match nul : trop de coups !'); else A.end(0, 'Match nul : trop de coups. Le Sage te salue.'); return true; }
      const winW = turn === -1;
      if (damesDuo) A.endFree(winW ? 'Les blancs gagnent !' : 'Les noirs gagnent !');
      else if (winW) { const left = count(1); const D = M(); D.damesWins++; A.end(left, `Bravo, tu as battu le Vieux Sage avec ${left} pion${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''} !`); }
      else A.end(0, 'Le Vieux Sage a gagné cette fois. « Réessaie, jeune élève ! »');
      return true;
    };
    const play = mv => {
      b = dApply(b, mv); last = mv; part = []; plies++; sfx(mv.caps.length ? 'hit' : 'click', 0.05);
      turn = -turn; if (over()) { info(); return; } info();
      if (turn === -1 && !damesDuo) { think = true; A.later(550, () => { const m = dAI(b); think = false; if (m) play(m); }); }
    };
    A.down = p => {
      if (think || (turn === -1 && !damesDuo)) return;
      const r = Math.floor(p.y / CS), c = Math.floor(p.x / CS); if (!inB(r, c)) return;
      if (Math.sign(b[r][c]) === turn && legal.some(m => m.path[0][0] === r && m.path[0][1] === c)) { part = [[r, c]]; sfx('click', 0.03); return; }
      if (!part.length) { if (Math.sign(b[r][c]) === turn) { A.info('Ce pion ne peut pas bouger' + (legal[0] && legal[0].caps.length ? ' : un autre pion doit prendre !' : '.')); sfx('error', 0.05); } return; }
      const cand = legal.filter(m => part.every((q, i) => m.path[i] && m.path[i][0] === q[0] && m.path[i][1] === q[1]) && m.path[part.length] && m.path[part.length][0] === r && m.path[part.length][1] === c);
      if (!cand.length) return;
      part.push([r, c]);
      const full = cand.find(m => m.path.length === part.length);
      if (full) play(full);
    };
    A.draw = () => {
      const x = A.x;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { x.fillStyle = (r + c) % 2 ? '#7a4e2a' : '#f0dca0'; x.fillRect(c * CS, r * CS, CS, CS); }
      if (last) last.path.forEach(([r, c]) => { x.fillStyle = 'rgba(255,201,51,.3)'; x.fillRect(c * CS, r * CS, CS, CS); });
      const mine = turn === 1 || damesDuo;
      if (mine && !A.done) {
        const starts = new Set(legal.map(m => m.path[0][0] * 8 + m.path[0][1]));
        if (!part.length) starts.forEach(k => { x.strokeStyle = legal[0] && legal[0].caps.length ? '#ff4d5e' : 'rgba(126,224,161,.9)'; x.lineWidth = 3; x.strokeRect((k % 8) * CS + 2, (k / 8 | 0) * CS + 2, CS - 4, CS - 4); });
        else {
          part.forEach(([r, c]) => { x.fillStyle = 'rgba(95,200,255,.45)'; x.fillRect(c * CS, r * CS, CS, CS); });
          legal.filter(m => part.every((q, i) => m.path[i] && m.path[i][0] === q[0] && m.path[i][1] === q[1]) && m.path[part.length]).forEach(m => { const [r, c] = m.path[part.length]; x.fillStyle = 'rgba(126,224,161,.85)'; x.beginPath(); x.arc(c * CS + CS / 2, r * CS + CS / 2, 10, 0, 7); x.fill(); });
        }
      }
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const v = b[r][c]; if (!v) continue; const X = c * CS + CS / 2, Y = r * CS + CS / 2;
        x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.arc(X + 2, Y + 4, CS * 0.38, 0, 7); x.fill();
        x.fillStyle = v > 0 ? '#fdf6e3' : '#2a2140'; x.beginPath(); x.arc(X, Y, CS * 0.38, 0, 7); x.fill();
        x.strokeStyle = v > 0 ? '#c9a26a' : '#7b3fbf'; x.lineWidth = 3; x.beginPath(); x.arc(X, Y, CS * 0.28, 0, 7); x.stroke();
        if (Math.abs(v) === 2) txt(x, '👑', X, Y + 1, 22);
      }
      if (think) { x.fillStyle = 'rgba(29,35,64,.75)'; x.fillRect(A.W / 2 - 110, A.H / 2 - 20, 220, 40); txt(x, '🧙 Le Sage réfléchit…', A.W / 2, A.H / 2, 16); }
    };
    over(); info();
  }

  /* =========================================================
     51. GLISSADE SUR LA GLACE : luge, saute les obstacles
     ========================================================= */
  function lugeRun(A) {
    const GY = 290, PX = 120;
    let y = 0, vy = 0, jumps = 0, dist = 0, sp = 260, obs = [], flakes = [], gap = 1.2, bonus = 0, started = false, trail = [];
    const info = () => A.info(`🛷 Distance : <b>${Math.floor(dist + bonus)} m</b> · flocons : ${bonus / 10 | 0}<br><small>Touche l’écran ou Espace (ou ↑) pour sauter, encore une fois en l’air pour un double saut. Saute par-dessus les rochers et les sapins, mais reste en bas quand un oiseau de glace arrive !</small>`);
    const jump = () => { if (!started) started = true; if (jumps < 2) { vy = jumps ? -480 : -560; jumps++; sfx('click', 0.04); } };
    A.down = () => jump();
    A.key = k => { if (k === ' ' || k === 'arrowup' || k === 'z' || k === 'w') jump(); };
    A.tick = dt => {
      if (!started) return;
      sp = Math.min(720, 260 + dist * 0.25); dist += sp * dt / 40;
      vy += 1600 * dt; y += vy * dt; if (y > 0) { y = 0; vy = 0; jumps = 0; }
      gap -= dt;
      if (gap <= 0) {
        const r = Math.random(), lvl = Math.min(1, dist / 1200);
        if (r < 0.4) obs.push({x: A.W + 30, w: 30, h: 22, y: GY - 22, k: 'rock'});
        else if (r < 0.72) obs.push({x: A.W + 30, w: 26, h: 52, y: GY - 52, k: 'tree'});
        else if (dist > 80) obs.push({x: A.W + 30, w: 34, h: 18, y: GY - 74, k: 'bird'});
        else obs.push({x: A.W + 30, w: 30, h: 22, y: GY - 22, k: 'rock'});
        if (Math.random() < 0.5) flakes.push({x: A.W + 120, y: GY - 60 - Math.random() * 90});
        gap = (0.75 + Math.random() * 0.9) * (1.1 - lvl * 0.35);
      }
      obs.forEach(o => { o.x -= sp * dt; }); obs = obs.filter(o => o.x > -60);
      flakes.forEach(f => { f.x -= sp * dt; }); flakes = flakes.filter(f => f.x > -30 && !f.got);
      const py = GY + y, box = {x0: PX - 22, x1: PX + 22, y0: py - 24, y1: py};
      for (const o of obs) if (box.x1 - 6 > o.x && box.x0 + 6 < o.x + o.w && box.y1 - 4 > o.y && box.y0 + 4 < o.y + o.h) { sfx('heavy', 0.1); A.end(Math.floor(dist + bonus), `Boum ! Tu as glissé ${Math.floor(dist + bonus)} m.`); return; }
      flakes.forEach(f => { if (Math.hypot(f.x - PX, f.y - (py - 12)) < 26) { f.got = true; bonus += 10; sfx('coin', 0.05); } });
      trail.push({x: PX - 20, y: py}); if (trail.length > 30) trail.shift(); trail.forEach(t => { t.x -= sp * dt; });
      if (Math.random() < dt * 4) info();
    };
    A.draw = () => {
      const x = A.x, g = x.createLinearGradient(0, 0, 0, A.H); g.addColorStop(0, '#5f86c8'); g.addColorStop(1, '#cfe6ff');
      x.fillStyle = g; x.fillRect(0, 0, A.W, A.H);
      const off1 = (dist * 4) % 320, off2 = (dist * 10) % 220;
      x.fillStyle = '#a9c4e8'; for (let k = -1; k < 4; k++) { const bx = k * 320 - off1; x.beginPath(); x.moveTo(bx, 250); x.lineTo(bx + 160, 90); x.lineTo(bx + 320, 250); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(bx + 125, 130); x.lineTo(bx + 160, 90); x.lineTo(bx + 195, 130); x.fill(); x.fillStyle = '#a9c4e8'; }
      x.fillStyle = '#2f6a5a'; for (let k = -1; k < 5; k++) { const tx = k * 220 - off2 + 60; x.beginPath(); x.moveTo(tx, 262); x.lineTo(tx + 18, 215); x.lineTo(tx + 36, 262); x.fill(); }
      x.fillStyle = '#f4faff'; x.fillRect(0, GY, A.W, A.H - GY); x.fillStyle = '#d6e8fb'; x.fillRect(0, GY, A.W, 4);
      x.strokeStyle = 'rgba(150,190,230,.6)'; x.lineWidth = 2; x.beginPath(); trail.forEach((t, i) => { if (i) x.lineTo(t.x, t.y); else x.moveTo(t.x, t.y); }); x.stroke();
      flakes.forEach(f => txt(x, '❄️', f.x, f.y + Math.sin(A.t * 5 + f.x) * 3, 22));
      obs.forEach(o => {
        if (o.k === 'rock') { x.fillStyle = '#7d8a99'; x.beginPath(); x.ellipse(o.x + o.w / 2, o.y + o.h, o.w / 2 + 2, o.h, 0, Math.PI, 0); x.fill(); x.fillStyle = '#fff'; x.fillRect(o.x + 6, o.y + 2, o.w - 12, 4); }
        else if (o.k === 'tree') { x.fillStyle = '#6b4a2e'; x.fillRect(o.x + o.w / 2 - 3, o.y + o.h - 10, 6, 10); x.fillStyle = '#1f6b4a'; x.beginPath(); x.moveTo(o.x, o.y + o.h - 8); x.lineTo(o.x + o.w / 2, o.y); x.lineTo(o.x + o.w, o.y + o.h - 8); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(o.x + o.w / 2 - 6, o.y + 12); x.lineTo(o.x + o.w / 2, o.y); x.lineTo(o.x + o.w / 2 + 6, o.y + 12); x.fill(); }
        else { const fl = Math.sin(A.t * 14) * 8; x.fillStyle = '#9fdcff'; x.beginPath(); x.ellipse(o.x + o.w / 2, o.y + o.h / 2, o.w / 2, o.h / 2.4, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(o.x + 10, o.y + 8); x.lineTo(o.x + 17, o.y - 6 + fl); x.lineTo(o.x + 24, o.y + 8); x.fill(); x.fillStyle = '#1d2340'; x.beginPath(); x.arc(o.x + 6, o.y + 7, 2, 0, 7); x.fill(); x.fillStyle = '#ffc933'; x.beginPath(); x.moveTo(o.x, o.y + 8); x.lineTo(o.x - 7, o.y + 10); x.lineTo(o.x, o.y + 12); x.fill(); }
      });
      const py = GY + y; x.save(); x.translate(PX, py); x.rotate(vy * 0.0004);
      x.fillStyle = '#c0392b'; rr(x, -24, -10, 48, 8, 4); x.fill(); x.strokeStyle = '#6b4a2e'; x.lineWidth = 3; x.beginPath(); x.moveTo(-26, 0); x.lineTo(22, 0); x.quadraticCurveTo(32, 0, 30, -10); x.stroke();
      x.fillStyle = '#2f5fa8'; x.fillRect(-12, -30, 18, 20); x.fillStyle = '#f5c99b'; x.beginPath(); x.arc(-3, -37, 8, 0, 7); x.fill(); x.fillStyle = '#ff4d5e'; x.fillRect(-11, -46, 16, 6); x.fillStyle = '#fff'; x.beginPath(); x.arc(5, -46, 3, 0, 7); x.fill();
      x.restore();
      txt(x, `🛷 ${Math.floor(dist + bonus)} m`, A.W - 12, 22, 20, '#fff', 'right');
      if (!started) { x.fillStyle = 'rgba(29,35,64,.7)'; x.fillRect(A.W / 2 - 170, 120, 340, 50); txt(x, 'Touche l’écran ou Espace pour partir !', A.W / 2, 145, 17); }
    };
    info();
  }

  /* =========================================================
     Liste des jeux
     ========================================================= */
  const GAMES = {
    golf: {name: '⛳ Golf d’Arcane', cmd: '/golf', w: 480, h: 640, low: true, unit: 'coups', run: golfRun, q: s => 1 - (s - GOLF_PAR) / 22, how: '9 trous vus de dessus : tire en arrière depuis la balle et lâche pour frapper. Fais le moins de coups possible (par du parcours : ' + GOLF_PAR + ').'},
    bowling: {name: '🎳 Bowling de slimes', cmd: '/bowling', w: 360, h: 640, unit: 'points', run: bowlRun, q: s => s / 90, how: '5 manches pour renverser 10 slimes-quilles : touche une fois pour choisir ta place, une fois pour lancer.'},
    cristaux: {name: '💎 Puzzle de cristaux', cmd: '/cristaux', w: 448, h: 500, unit: 'points', run: cristRun, q: s => s / 2500, how: 'Échange deux cristaux voisins pour en aligner 3 ou plus. Tu as 60 secondes !'},
    memory: {name: '🃏 Memory des monstres', cmd: '/memory', w: 508, h: 440, low: true, unit: 'essais', run: memoRun, q: s => 1 - (s - 10) / 22, how: 'Retrouve les 10 paires de monstres en retournant les cartes deux par deux, en un minimum d’essais.'},
    tirarc: {name: '🏹 Tir à l’arc', cmd: '/tirarc', w: 640, h: 400, unit: 'points', run: arcRun, q: s => s / 60, how: '10 flèches sur des cibles qui bougent. Tire en arrière puis lâche, et pense au vent !'},
    rythme: {name: '🎵 Jeu de rythme', cmd: '/rythme', w: 360, h: 560, unit: 'points', run: rythRun, q: s => s / rythMax, how: 'Des notes tombent dans 4 couloirs au rythme de la musique : appuie sur D F J K (ou touche le couloir) quand elles arrivent sur la ligne.'},
    dames: {name: '♟️ Dames d’Arcane', cmd: '/dames', w: 480, h: 480, unit: 'pions gardés', run: damesRun, q: s => 0.45 + s / 22, how: 'Jeu de dames contre le Vieux Sage (ou à deux sur le même écran). Prendre est obligatoire. Gagne en gardant le plus de pions !'},
    luge: {name: '🛷 Glissade sur la glace', cmd: '/luge', w: 640, h: 360, unit: 'm', run: lugeRun, q: s => s / 1500, how: 'Ta luge descend toujours plus vite : saute les rochers et les sapins, reste en bas sous les oiseaux de glace, ramasse les flocons.'}
  };

  /* =========================================================
     Salle de jeux : fenêtre, PNJ, commandes
     ========================================================= */
  PANELS.minijeux2 = {title: () => '🎮 Salle de jeux', html: () => {
    const D = M();
    let h = `<small>Le <b>Maître des jeux</b> t’attend sur l’Île de départ. Chaque jeu garde ton <b>record</b>, et tu gagnes de l’argent selon ton score pendant <b>${CAP} parties par jeu et par jour</b>.</small><div class="bgrid">`;
    Object.entries(GAMES).forEach(([id, g]) => {
      const left = CAP - (D.paid[id] | 0);
      h += `<div class="item"><b>${g.name}</b><small>${g.how}</small><small>🏆 Record : <b>${fmtScore(g, D.best[id])}</b> · 💰 récompenses aujourd’hui : ${Math.max(0, left)} / ${CAP}</small><button class="btn green" style="align-self:flex-start" data-act="minijeux2_go" data-k="${id}">Jouer</button></div>`;
    });
    h += '</div>';
    return h;
  }};
  ACTS.minijeux2_go = b => { const id = b.dataset.k; if (GAMES[id]) openGame(id); };
  CMDS['/salledejeux'] = () => openPanel('minijeux2');
  /* /jeux reste aux jeux de groupe (groupe.js) */
  Object.entries(GAMES).forEach(([id, g]) => { CMDS[g.cmd] = () => setTimeout(() => openGame(id), 30); });
  CMDS['/jeuxreset'] = () => { if (!isAdm()) return; const D = M(); D.paid = {}; persist(); log('Salle de jeux : récompenses du jour remises à zéro.', '#7ee0a1'); };
  CMDS['/jeuxrecords'] = () => { if (!isAdm()) return; const D = M(); Object.keys(GAMES).forEach(id => { delete D.best[id]; }); persist(); log('Salle de jeux : records effacés.', '#7ee0a1'); };

  HOOK.world.push(id => {
    const Wd = WORLDS[id]; if (!Wd || !attrHere(id)) return;
    try {
      const rand = rng(strHash(id + ':jeux2') || 11), avoid = [{x: 0, z: R - 4, r: 7}, {x: 0, z: 0, r: 6}];
      const p = (Wd.depart && depSpot('jeux')) || freeSpot(rand, 9, Math.max(11, R - 8), avoid);
      makeNPC(p.x, p.z, {skin: 0xf5c99b, shirt: 0xff6bd5, pants: 0x7b3fbf, hair: 0xffffff, hat: 0x1d2340}, '🎮 Maître des jeux', () => openPanel('minijeux2'), 'Ouvrir la salle de jeux (8 mini-jeux)');
    } catch (e) { console.warn(e); }
  });

  /* ---------- succès ---------- */
  ACH.push({id: 'mj2_joueur', name: 'Joueur de la salle', what: 'parties jouées à la salle de jeux', t: [10, 60, 300], title: 'Champion des jeux', get: () => (S && S.minijeux2 && S.minijeux2.total) | 0});
  ACH.push({id: 'mj2_dames', name: 'Élève du Sage', what: 'victoires aux dames contre le Vieux Sage', t: [1, 10, 50], title: 'Grand Maître des dames', get: () => (S && S.minijeux2 && S.minijeux2.damesWins) | 0});
  ACH.push({id: 'mj2_golf', name: 'Golfeur d’Arcane', what: 'parcours de golf finis au par ou mieux', t: [1, 5, 25], title: 'As du green', get: () => (S && S.minijeux2 && S.minijeux2.golfPar) | 0});

  /* ---------- aide, activités, commandes, tutoriel ---------- */
  HELP_EXTRA.push('<div class="item"><b>🎮 Salle de jeux</b><small>Parle au Maître des jeux sur l’Île de départ (ou tape /salledejeux) : golf, bowling de slimes, puzzle de cristaux, memory des monstres, tir à l’arc, jeu de rythme, dames contre le Vieux Sage et luge sur la glace. Chaque jeu garde ton record et rapporte de l’argent selon ton score, 3 fois par jeu et par jour. Ça marche à la souris, au clavier et au doigt.</small></div>');
  AIDE_EXTRA.push('🎮 Salle de jeux (/salledejeux) : 8 mini-jeux avec records et récompenses du jour');
  Object.values(GAMES).forEach(g => AIDE_EXTRA.push(`${g.name} (${g.cmd}) : ${g.how}`));
  ACTIVITIES.push(['🎮 Salle de jeux', '/salledejeux']);
  Object.values(GAMES).forEach(g => ACTIVITIES.push([g.name, g.cmd]));
  if (typeof ACT_INFO !== 'undefined') {
    ACT_INFO['/salledejeux'] = ['jeux', '🎮 Salle de jeux', 'Le Maître des jeux de l’Île de départ propose 8 mini-jeux. Bats tes records et gagne de l’argent, 3 parties récompensées par jeu et par jour.'];
    Object.values(GAMES).forEach(g => { ACT_INFO[g.cmd] = ['jeux', g.name, g.how]; });
  }
  CMD_EXTRA.push(['Salle de jeux (8 mini-jeux)', '/salledejeux', false]);
  Object.values(GAMES).forEach(g => CMD_EXTRA.push([g.name, g.cmd, false]));
  CMD_EXTRA.push(['Salle de jeux : remettre les récompenses du jour', '/jeuxreset', true], ['Salle de jeux : effacer les records', '/jeuxrecords', true]);
  TUTO_EXTRA.push({t: '🎮 Salle de jeux', d: 'Sur l’Île de départ, le Maître des jeux propose 8 mini-jeux : golf, bowling, cristaux, memory, tir à l’arc, rythme, dames et luge. Tape /salledejeux pour les voir.'});
})();
