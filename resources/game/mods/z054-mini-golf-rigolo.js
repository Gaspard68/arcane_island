/* ===== Brouillon 054 : Mini-golf rigolo (9 trous) (à copier dans resources/game/mods/ pour l'activer) ===== */
(() => {
  'use strict';

  /* ---------- outils communs (sauvegarde, record, récompense du jour) ---------- */
  const P = 'b054';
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
     54. MINI-GOLF RIGOLO : 9 trous avec des obstacles qui bougent
     (moulin, champignons rebondissants, tapis roulant, téléporteurs, glace, colline, murs mobiles, slime géant)
     ========================================================= */
  const GW = 480, GH = 640, BR = 7;
  const HOLES = [
    {name: 'Le moulin', par: 2, tee: [240, 580], hole: [240, 90], mills: [{x: 240, y: 330, len: 95, sp: 1.6}]},
    {name: 'Les champignons', par: 3, tee: [240, 590], hole: [240, 80], bumps: [{x: 150, y: 420, r: 24}, {x: 330, y: 420, r: 24}, {x: 240, y: 300, r: 30}, {x: 120, y: 200, r: 22}, {x: 360, y: 200, r: 22}]},
    {name: 'Le tapis roulant', par: 3, tee: [80, 590], hole: [400, 90], belts: [[0, 260, 480, 120, -260, 0]], walls: [[0, 440, 300, 16]]},
    {name: 'Les téléporteurs', par: 2, tee: [240, 590], hole: [240, 90], walls: [[0, 320, 480, 18]], teles: [{a: [110, 440], b: [370, 210]}]},
    {name: 'La patinoire', par: 3, tee: [240, 600], hole: [240, 90], ice: [[30, 120, 420, 420]], walls: [[160, 170, 160, 14], [100, 360, 100, 14], [280, 360, 100, 14]]},
    {name: 'La colline', par: 3, tee: [240, 600], hole: [240, 80], slopes: [[0, 200, 480, 220, 0, 340]], bumps: [{x: 90, y: 300, r: 20}, {x: 390, y: 300, r: 20}]},
    {name: 'Les murs qui bougent', par: 3, tee: [240, 600], hole: [240, 80], movers: [{y: 440, w: 220, amp: 130, sp: 1.3}, {y: 300, w: 220, amp: 130, sp: -1.7}, {y: 170, w: 160, amp: 150, sp: 2.1}]},
    {name: 'Le lac du moulin', par: 4, tee: [70, 600], hole: [400, 80], water: [[0, 250, 330, 140]], mills: [{x: 400, y: 330, len: 70, sp: -2.2}], walls: [[140, 470, 340, 16]]},
    {name: 'Le slime géant', par: 3, tee: [240, 600], hole: [240, 200], orbit: {r: 85, br: 30, sp: 1.2}, walls: [[120, 110, 240, 14]]}
  ];
  const PAR = HOLES.reduce((a, h) => a + h.par, 0);
  const inR = (r, px, py) => px >= r[0] && px <= r[0] + r[2] && py >= r[1] && py <= r[1] + r[3];
  function run(A) {
    let i = 0, s = 0, tot = 0, ball, safe, aim = null, sink = 0, msg = '', teleCd = 0;
    const H = () => HOLES[i];
    const setHole = () => { const h = H(); ball = {x: h.tee[0], y: h.tee[1], vx: 0, vy: 0}; safe = {x: ball.x, y: ball.y}; s = 0; sink = 0; msg = ''; info(); };
    const info = () => A.info(`⛳ Trou <b>${i + 1} / 9</b> : ${H().name} · par ${H().par} · coups : <b>${s}</b> · total : <b>${tot + s}</b> (par ${PAR})<br><small>${msg || 'Tire en arrière depuis la balle (souris ou doigt) puis lâche. Les obstacles bougent : choisis bien ton moment !'}</small>`);
    const moving = () => Math.hypot(ball.vx, ball.vy) > 0;
    const millSegs = (m, t) => { const a = t * m.sp; return [0, Math.PI / 2].map(o => { const c = Math.cos(a + o) * m.len, sn = Math.sin(a + o) * m.len; return [m.x - c, m.y - sn, m.x + c, m.y + sn]; }); };
    const moverRect = (mv, t) => [GW / 2 - mv.w / 2 + Math.sin(t * mv.sp) * mv.amp, mv.y, mv.w, 16];
    const orbitPos = (h, t) => ({x: h.hole[0] + Math.cos(t * h.orbit.sp) * h.orbit.r, y: h.hole[1] + Math.sin(t * h.orbit.sp) * h.orbit.r});
    const holed = () => {
      tot += s; sfx('coin', 0.1);
      const d = s - H().par; msg = s === 1 ? 'Trou en un !!!' : d <= -1 ? 'Sous le par, bravo !' : d === 0 ? 'Par !' : `+${d} au-dessus du par`;
      if (i >= HOLES.length - 1) return finish();
      A.later(1100, () => { i++; setHole(); });
      info();
    };
    const finish = () => {
      const d = SD(); d.plays++; if (tot <= PAR) d.wins++;
      const rec = setBest(tot, true);
      A.end(`<b>Parcours fini en ${tot} coups (par ${PAR}) !</b><br>${rec ? '🏆 Nouveau record !' : 'Record : ' + (d.best || '—') + ' coups'} · ${payDay(1 - (tot - PAR) / 20)}`);
      sfx(rec ? 'level' : 'chest', 0.2);
    };
    A.down = p => { if (moving() || sink) return; aim = {sx: p.x, sy: p.y, cx: p.x, cy: p.y}; };
    A.move = p => { if (aim) { aim.cx = p.x; aim.cy = p.y; } };
    A.up = () => {
      if (!aim) return; const dx = aim.sx - aim.cx, dy = aim.sy - aim.cy, d = Math.hypot(dx, dy); aim = null;
      if (d < 6) return; const sp = Math.min(d, 150) * 6.5;
      ball.vx = dx / d * sp; ball.vy = dy / d * sp; s++; msg = ''; sfx('swing', 0.05); info();
    };
    const bounceCircle = (cx, cy, r, boost) => {
      const dx = ball.x - cx, dy = ball.y - cy, d = Math.hypot(dx, dy); if (d >= r + BR || d === 0) return;
      const nx = dx / d, ny = dy / d; ball.x = cx + nx * (r + BR); ball.y = cy + ny * (r + BR);
      const vn = ball.vx * nx + ball.vy * ny; if (vn < 0) { ball.vx -= (1 + boost) * vn * nx; ball.vy -= (1 + boost) * vn * ny; }
      ball.vx += nx * 60; ball.vy += ny * 60; sfx('step', 0.08);
    };
    const bounceRect = r => {
      const cx = clamp(ball.x, r[0], r[0] + r[2]), cy = clamp(ball.y, r[1], r[1] + r[3]), dx = ball.x - cx, dy = ball.y - cy, d = Math.hypot(dx, dy);
      if (d >= BR) return;
      if (d === 0) { ball.y = r[1] - BR; ball.vy = -Math.abs(ball.vy) * 0.8; return; }
      const nx = dx / d, ny = dy / d; ball.x = cx + nx * BR; ball.y = cy + ny * BR;
      const vn = ball.vx * nx + ball.vy * ny; if (vn < 0) { ball.vx -= 1.8 * vn * nx; ball.vy -= 1.8 * vn * ny; }
    };
    const bounceSeg = (x1, y1, x2, y2) => {
      const ex = x2 - x1, ey = y2 - y1, L2 = ex * ex + ey * ey, u = clamp(((ball.x - x1) * ex + (ball.y - y1) * ey) / L2, 0, 1);
      const px = x1 + ex * u, py = y1 + ey * u, dx = ball.x - px, dy = ball.y - py, d = Math.hypot(dx, dy), th = BR + 4;
      if (d >= th || d === 0) return;
      const nx = dx / d, ny = dy / d; ball.x = px + nx * th; ball.y = py + ny * th;
      const vn = ball.vx * nx + ball.vy * ny; if (vn < 0) { ball.vx -= 1.8 * vn * nx; ball.vy -= 1.8 * vn * ny; }
      ball.vx += nx * 120; ball.vy += ny * 120; sfx('hit', 0.08);
    };
    const step = dt => {
      const h = H(), t = A.t;
      ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      let fr = 0.45;
      if ((h.ice || []).some(r => inR(r, ball.x, ball.y))) fr = 0.9;
      (h.belts || []).forEach(r => { if (inR(r, ball.x, ball.y)) { ball.vx += (r[4] - ball.vx) * 2 * dt; ball.vy += (r[5] - ball.vy) * 2 * dt; } });
      (h.slopes || []).forEach(r => { if (inR(r, ball.x, ball.y)) { ball.vx += r[4] * dt; ball.vy += r[5] * dt; } });
      const f = Math.pow(fr, dt); ball.vx *= f; ball.vy *= f;
      if (ball.x < BR) { ball.x = BR; ball.vx = Math.abs(ball.vx) * 0.8; } if (ball.x > GW - BR) { ball.x = GW - BR; ball.vx = -Math.abs(ball.vx) * 0.8; }
      if (ball.y < BR) { ball.y = BR; ball.vy = Math.abs(ball.vy) * 0.8; } if (ball.y > GH - BR) { ball.y = GH - BR; ball.vy = -Math.abs(ball.vy) * 0.8; }
      (h.walls || []).forEach(bounceRect);
      (h.movers || []).forEach(mv => bounceRect(moverRect(mv, t)));
      (h.bumps || []).forEach(b => bounceCircle(b.x, b.y, b.r, 0.3));
      if (h.orbit) { const o = orbitPos(h, t); bounceCircle(o.x, o.y, h.orbit.br, 0.2); }
      (h.mills || []).forEach(m => { millSegs(m, t).forEach(sg => bounceSeg(...sg)); bounceCircle(m.x, m.y, 10, 0); });
      teleCd -= dt;
      if (teleCd <= 0) (h.teles || []).forEach(tp => {
        if (Math.hypot(ball.x - tp.a[0], ball.y - tp.a[1]) < 16) { ball.x = tp.b[0]; ball.y = tp.b[1]; teleCd = 0.6; sfx('portal', 0.2); msg = 'Zoup ! Téléporté !'; info(); }
      });
      if ((h.belts || []).some(r => inR(r, ball.x, ball.y)) && (ball.x <= BR + 1 || ball.x >= GW - BR - 1)) {
        sfx('error', 0.1); s++; msg = 'Le tapis t’a emporté : +1 coup.'; ball.x = safe.x; ball.y = safe.y; ball.vx = ball.vy = 0; info(); return;
      }
      if ((h.water || []).some(r => inR(r, ball.x, ball.y))) {
        sfx('splash', 0.1); s++; msg = 'Plouf ! Balle dans l’eau : +1 coup.'; ball.x = safe.x; ball.y = safe.y; ball.vx = ball.vy = 0; info(); return;
      }
      const hx = h.hole[0] - ball.x, hy = h.hole[1] - ball.y, hd = Math.hypot(hx, hy), sp = Math.hypot(ball.vx, ball.vy);
      if (hd < 10 && sp < 430) { sink = 1; ball.vx = ball.vy = 0; ball.x = h.hole[0]; ball.y = h.hole[1]; holed(); return; }
      if (hd < 20 && sp < 220 && hd > 0) { ball.vx += hx / hd * 260 * dt; ball.vy += hy / hd * 260 * dt; }
      const pushed = (h.belts || []).concat(h.slopes || []).some(r => inR(r, ball.x, ball.y));
      if (sp < 7 && !pushed) {
        ball.vx = ball.vy = 0; safe = {x: ball.x, y: ball.y};
        if (s >= 10) { msg = '10 coups : on passe au trou suivant.'; sink = 1; holed(); }
      }
    };
    A.tick = dt => { if (sink || !moving()) return; for (let k = 0; k < 5; k++) { step(dt / 5); if (sink || !moving()) break; } };
    A.draw = () => {
      const x = A.x, h = H(), t = A.t;
      for (let k = 0; k < 16; k++) { x.fillStyle = k % 2 ? '#5cbf5a' : '#52b350'; x.fillRect(0, k * 40, GW, 40); }
      (h.ice || []).forEach(r => { x.fillStyle = '#d6f1ff'; rr(x, r[0], r[1], r[2], r[3], 16); x.fill(); x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 2; x.beginPath(); x.moveTo(r[0] + 30, r[1] + 40); x.lineTo(r[0] + 90, r[1] + 20); x.stroke(); });
      (h.slopes || []).forEach(r => { x.fillStyle = '#3f9a44'; x.fillRect(r[0], r[1], r[2], r[3]); x.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 6; k++) txt(x, '▼', r[0] + 40 + k * 80, r[1] + r[3] / 2 + ((t * 40 + k * 20) % 60) - 30, 22, 'rgba(255,255,255,.4)'); });
      (h.belts || []).forEach(r => { x.fillStyle = '#5a5f7a'; x.fillRect(r[0], r[1], r[2], r[3]); x.strokeStyle = '#ffc933'; x.lineWidth = 3; const off = (t * Math.abs(r[4]) * 0.2) % 40; for (let k = -1; k < r[2] / 40 + 1; k++) { const X = r[0] + (r[4] < 0 ? k * 40 - off : k * 40 + off); x.beginPath(); x.moveTo(X + 10, r[1] + 20); x.lineTo(X - 4, r[1] + r[3] / 2); x.lineTo(X + 10, r[1] + r[3] - 20); x.stroke(); } });
      (h.water || []).forEach(r => { x.fillStyle = '#3d9be0'; rr(x, r[0], r[1], r[2], r[3], 14); x.fill(); });
      (h.walls || []).forEach(r => { x.fillStyle = '#7a4e2a'; x.fillRect(r[0], r[1], r[2], r[3]); x.fillStyle = '#a8703e'; x.fillRect(r[0], r[1], r[2], 5); });
      (h.movers || []).forEach(mv => { const r = moverRect(mv, t); x.fillStyle = '#d9475b'; rr(x, r[0], r[1], r[2], r[3], 6); x.fill(); x.fillStyle = '#fff'; for (let k = 10; k < r[2]; k += 24) x.fillRect(r[0] + k, r[1] + 5, 10, 6); });
      (h.bumps || []).forEach(b => { x.fillStyle = '#f2ead2'; x.fillRect(b.x - b.r * 0.35, b.y, b.r * 0.7, b.r * 0.6); x.fillStyle = '#e0443a'; x.beginPath(); x.arc(b.x, b.y, b.r, Math.PI, 0); x.fill(); x.fillStyle = '#fff'; [[-0.4, -0.5], [0.3, -0.7], [0.5, -0.25]].forEach(([a, c]) => { x.beginPath(); x.arc(b.x + a * b.r, b.y + c * b.r, b.r * 0.15, 0, 7); x.fill(); }); });
      (h.teles || []).forEach(tp => [[tp.a, '#b48cff'], [tp.b, '#5ff0ff']].forEach(([p, c]) => { x.strokeStyle = c; x.lineWidth = 4; for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(p[0], p[1], 6 + k * 6 + Math.sin(t * 5 + k) * 2, 0, 7); x.stroke(); } }));
      x.fillStyle = '#e8f7e0'; x.beginPath(); x.arc(h.tee[0], h.tee[1], 12, 0, 7); x.fill();
      x.fillStyle = '#111'; x.beginPath(); x.arc(h.hole[0], h.hole[1], 11, 0, 7); x.fill();
      x.strokeStyle = '#eee'; x.lineWidth = 3; x.beginPath(); x.moveTo(h.hole[0], h.hole[1]); x.lineTo(h.hole[0], h.hole[1] - 42); x.stroke();
      x.fillStyle = '#ffc933'; x.beginPath(); x.moveTo(h.hole[0], h.hole[1] - 42); x.lineTo(h.hole[0] + 22 + Math.sin(t * 4) * 3, h.hole[1] - 35); x.lineTo(h.hole[0], h.hole[1] - 28); x.fill();
      if (h.orbit) { const o = orbitPos(h, t), r = h.orbit.br; x.fillStyle = '#6fe08a'; x.beginPath(); x.ellipse(o.x, o.y, r, r * 0.85, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(o.x - r * 0.3, o.y - 4, r * 0.22, 0, 7); x.arc(o.x + r * 0.3, o.y - 4, r * 0.22, 0, 7); x.fill(); x.fillStyle = '#1d2340'; x.beginPath(); x.arc(o.x - r * 0.27, o.y - 3, r * 0.1, 0, 7); x.arc(o.x + r * 0.33, o.y - 3, r * 0.1, 0, 7); x.fill(); }
      (h.mills || []).forEach(m => { x.strokeStyle = '#6b4a2e'; x.lineWidth = 9; x.lineCap = 'round'; millSegs(m, t).forEach(sg => { x.beginPath(); x.moveTo(sg[0], sg[1]); x.lineTo(sg[2], sg[3]); x.stroke(); }); x.lineCap = 'butt'; x.fillStyle = '#d9475b'; x.beginPath(); x.arc(m.x, m.y, 12, 0, 7); x.fill(); });
      if (!sink) { x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.arc(ball.x + 2, ball.y + 3, BR, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(ball.x, ball.y, BR, 0, 7); x.fill(); }
      if (aim) {
        const dx = aim.sx - aim.cx, dy = aim.sy - aim.cy, d = Math.hypot(dx, dy) || 1, pw = Math.min(d, 150) / 150;
        x.setLineDash([6, 7]); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 3; x.beginPath(); x.moveTo(ball.x, ball.y); x.lineTo(ball.x + dx / d * (30 + pw * 170), ball.y + dy / d * (30 + pw * 170)); x.stroke(); x.setLineDash([]);
        x.fillStyle = `hsl(${120 - pw * 120},85%,50%)`; x.fillRect(10, 10, 150 * pw, 12); x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(10, 10, 150, 12);
      }
      txt(x, `${i + 1}. ${h.name}`, GW - 10, 18, 15, '#fff', 'right');
    };
    setHole();
  }

  /* le petit green sur l'Île de départ */
  HOOK.world.push(id => {
    const w = WORLDS[id]; if (!w || !w.depart) return;
    try {
      const c = [[18, 40], [-18, 46], [20, 30], [-20, 34]].find(([x, z]) => !colliders.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 3.5) && !interactables.some(it => Math.hypot(it.pos.x - x, it.pos.z - z) < 4)) || [18, 40];
      const [x, z] = c, y = hAt(x, z);
      const green = CYL(2.6, 2.6, 0.08, 0x5cbf5a, 20); green.position.set(x, y + 0.04, z); worldGroup.add(green);
      const hole = CYL(0.2, 0.2, 0.02, 0x111111, 10); hole.position.set(x + 1, y + 0.09, z); worldGroup.add(hole);
      const pole = CYL(0.04, 0.04, 1.8, 0xffffff, 5); pole.position.set(x + 1, y + 0.9, z); worldGroup.add(pole);
      const flag = B(0.04, 0.4, 0.6, 0xffc933); flag.position.set(x + 1, y + 1.6, z + 0.3); worldGroup.add(flag);
      const mill = new THREE.Group(); mill.position.set(x - 1.2, y + 0.9, z); worldGroup.add(mill);
      [0, 1].forEach(k => { const b = B(1.4, 0.12, 0.08, 0x6b4a2e); b.rotation.z = k * Math.PI / 2; mill.add(b); });
      animated.push(t => { mill.rotation.z = t * 1.5; });
      addLabel(pole, 1.4, '⛳ Mini-golf rigolo', 'portal');
      interactables.push({pos: new THREE.Vector3(x, 0, z), r: 3, label: 'Jouer au mini-golf rigolo (E)', action: () => openPanel(P)});
    } catch (e) { console.warn(e); }
  });

  const go = () => setTimeout(() => ovOpen({title: '⛳ Mini-golf rigolo', w: GW, h: GH, run}), 30);
  PANELS[P] = {title: () => '⛳ Mini-golf rigolo', html: () => {
    const d = SD();
    return `<div class="item"><b>⛳ Mini-golf rigolo</b><small>9 trous pleins de surprises : moulin qui tourne, champignons qui rebondissent, tapis roulant, téléporteurs, patinoire, colline, murs qui bougent et un slime géant ! Fais le moins de coups possible (par ${PAR}).</small>`
      + `<small>🏆 Record : <b>${d.best ? d.best + ' coups' : '—'}</b> · parcours : ${d.plays} · au par ou mieux : ${d.wins} · 💰 récompense du jour : ${d.paid ? 'déjà prise' : 'disponible'}</small>`
      + '<div class="row" style="gap:6px"><button class="btn green" data-act="b054_go">Jouer</button></div></div>';
  }};
  ACTS.b054_go = () => { closePanel(); go(); };
  CMDS['/minigolf'] = () => go();
  CMDS['/minigolfok'] = () => { if (!isAdm()) return; const d = SD(); d.paid = 0; d.best = null; persist(); log('Mini-golf rigolo : record et récompense du jour remis à zéro.', '#7ee0a1'); };

  HELP_EXTRA.push('<div class="item"><b>⛳ Mini-golf rigolo</b><small>Sur l’Île de départ, un petit green avec un moulin t’attend (ou tape /minigolf). 9 trous avec des obstacles qui bougent : tire en arrière depuis la balle et lâche au bon moment. Record et petite récompense une fois par jour.</small></div>');
  AIDE_EXTRA.push('⛳ Mini-golf rigolo (/minigolf) : 9 trous avec moulin, téléporteurs, tapis roulant et slime géant');
  ACTIVITIES.push(['⛳ Mini-golf rigolo', '/minigolf']);
  if (typeof ACT_INFO !== 'undefined') ACT_INFO['/minigolf'] = ['jeux', '⛳ Mini-golf rigolo', '9 trous rigolos avec des obstacles qui bougent (moulin, téléporteurs, glace…). Fais le moins de coups possible !'];
  CMD_EXTRA.push(['Mini-golf rigolo', '/minigolf', false], ['Mini-golf rigolo : effacer record et récompense du jour (test)', '/minigolfok', true]);
})();
