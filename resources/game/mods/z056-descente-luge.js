/* ===== Brouillon 056 : Descente en luge (à copier dans resources/game/mods/ pour l'activer) ===== */
(() => {
  'use strict';

  /* ---------- outils communs (sauvegarde, record, récompense du jour) ---------- */
  const P = 'b056';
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
     56. DESCENTE EN LUGE : une piste en 3D (fausse 3D sur canvas) qui descend la Montagne géante
     Passe entre les portes, évite les rochers, reste sur la piste. Le plus rapide gagne !
     ========================================================= */
  const CW = 640, CH = 400, SEG = 4, TRACK = 2000, NSEG = TRACK / SEG, DRAW = 120, ZNEAR = 6, HALFW = 384, CURVE = 2, HOR = 150, VMAX = 34;
  function makeTrack() {
    const segs = []; let c = 0, left = 0;
    for (let i = 0; i < NSEG + DRAW + 2; i++) {
      if (left-- <= 0) { left = 25 + ((Math.random() * 40) | 0); c = i < 20 ? 0 : (Math.random() * 2 - 1) * 0.0035; }
      segs.push({c, o: []});
    }
    for (let i = 30; i < NSEG - 10; i += 18 + ((Math.random() * 10) | 0)) segs[i].gate = {x: (Math.random() * 2 - 1) * 0.55, col: segs.filter(s => s.gate).length % 2 ? '#d9475b' : '#2f5fa8'};
    for (let i = 40; i < NSEG - 10; i += 9 + ((Math.random() * 12) | 0)) if (!segs[i].gate && !segs[i - 1].gate && !segs[i + 1].gate) segs[i].o.push({k: 'rock', x: (Math.random() * 2 - 1) * 0.8});
    for (let i = 0; i < NSEG + DRAW; i += 3) segs[i].o.push({k: 'tree', x: (Math.random() < 0.5 ? -1 : 1) * (1.35 + Math.random() * 1.6)});
    return segs;
  }
  function run(A) {
    const segs = makeTrack();
    let pos = 0, px = 0, v = 0, t = 0, started = false, L = false, Rt = false, pen = 0, gates = 0, missed = 0, crashT = 0, msg = '', msgT = 0, lastSeg = 0;
    const nGates = segs.filter(s => s.gate).length;
    const say = s => { msg = s; msgT = 1.4; };
    const info = () => A.info(`🛷 Temps : <b>${(t + pen).toFixed(1)} s</b> · portes : <b>${gates} / ${nGates}</b>${missed ? ` · ratées : ${missed} (+${missed * 2} s)` : ''}<br><small>← → (ou Q D, ou touche la gauche / la droite de l’écran) pour tourner. Passe entre les drapeaux, évite les rochers et reste sur la piste !</small>`);
    A.key = k => { if (k === 'arrowleft' || k === 'q' || k === 'a') L = true; if (k === 'arrowright' || k === 'd') Rt = true; started = true; };
    A.keyup = k => { if (k === 'arrowleft' || k === 'q' || k === 'a') L = false; if (k === 'arrowright' || k === 'd') Rt = false; };
    A.down = p => { started = true; if (p.x < CW / 2) L = true; else Rt = true; };
    A.up = () => { L = Rt = false; };
    A.tick = dt => {
      if (!started) return;
      t += dt; msgT -= dt; crashT -= dt;
      const off = Math.abs(px) > 1, target = crashT > 0 ? 6 : off ? 12 : VMAX;
      v += (target - v) * Math.min(1, dt * (v < target ? 0.5 : 2));
      const steer = (Rt ? 1 : 0) - (L ? 1 : 0);
      px += steer * dt * 1.7 * (0.4 + v / VMAX * 0.6);
      const si = Math.floor(pos / SEG), sg = segs[si] || segs[0];
      px -= sg.c * v * v * dt * 0.2; /* la force du virage te pousse vers l'extérieur */
      px = clamp(px, -2.2, 2.2);
      pos += v * dt;
      const ni = Math.floor(pos / SEG);
      for (let k = lastSeg + 1; k <= ni && k < segs.length; k++) {
        const s = segs[k];
        if (s.gate) { if (Math.abs(px - s.gate.x) < 0.3) { gates++; sfx('coin', 0.05); say('✅ Porte !'); } else { missed++; pen += 2; sfx('error', 0.1); say('❌ Porte ratée : +2 s'); } }
        for (const o of s.o) if (o.k === 'rock' && Math.abs(px - o.x) < 0.2 && crashT <= 0) { crashT = 1; v = 6; sfx('heavy', 0.1); say('💥 Boum, un rocher !'); }
      }
      lastSeg = ni;
      if (off && Math.random() < dt * 3) say('❄️ Neige profonde : reviens sur la piste !');
      if (pos >= TRACK) return finish();
      if (Math.random() < dt * 5) info();
    };
    const finish = () => {
      const total = Math.round((t + pen) * 10) / 10, d = SD(); d.plays++; if (!missed) d.wins++;
      const rec = setBest(total, true);
      A.end(`<b>Arrivée en ${total.toFixed(1)} s</b> (${gates} portes sur ${nGates}${missed ? `, ${missed} ratée${missed > 1 ? 's' : ''}` : ', aucune ratée !'})<br>${rec ? '🏆 Nouveau record !' : 'Record : ' + (d.best ? d.best.toFixed(1) + ' s' : '—')} · ${payDay(1 - (total - 70) / 60)}`);
      sfx(rec ? 'level' : 'chest', 0.2);
    };
    A.draw = () => {
      const x = A.x;
      const sky = x.createLinearGradient(0, 0, 0, HOR); sky.addColorStop(0, '#5f86c8'); sky.addColorStop(1, '#cfe6ff'); x.fillStyle = sky; x.fillRect(0, 0, CW, HOR);
      x.fillStyle = '#a9c4e8'; const sh = (pos * 0.02 + px * 20) % 200;
      for (let k = -1; k < 5; k++) { const bx = k * 200 - sh; x.beginPath(); x.moveTo(bx, HOR); x.lineTo(bx + 100, HOR - 70 - (k % 2) * 25); x.lineTo(bx + 200, HOR); x.fill(); }
      x.fillStyle = '#f4faff'; x.fillRect(0, HOR, CW, CH - HOR);
      /* projection des segments, du plus proche au plus loin */
      const base = Math.floor(pos / SEG), frac = (pos % SEG) / SEG, pts = [];
      let cx = 0, dx = -(segs[base] || segs[0]).c * frac * CURVE;
      for (let n = 0; n < DRAW; n++) {
        const s = segs[base + n]; if (!s) break;
        const z = (n + 1 - frac) * SEG + ZNEAR - SEG, k = ZNEAR / z, w = HALFW * k;
        pts.push({s, y: HOR + (CH - HOR) * k, X: CW / 2 + (cx - px) * w, w, n: base + n});
        cx += dx; dx += s.c * CURVE;
      }
      for (let n = pts.length - 1; n > 0; n--) {
        const a = pts[n], b = pts[n - 1];
        x.fillStyle = (a.n >> 1) % 2 ? '#dfeefc' : '#d2e6fa';
        x.beginPath(); x.moveTo(a.X - a.w, a.y); x.lineTo(a.X + a.w, a.y); x.lineTo(b.X + b.w, b.y); x.lineTo(b.X - b.w, b.y); x.fill();
        x.fillStyle = (a.n >> 2) % 2 ? '#2f5fa8' : '#9fdcff'; const e = Math.max(1, a.w * 0.04);
        x.fillRect(a.X - a.w - e, a.y, e, Math.max(1, b.y - a.y)); x.fillRect(a.X + a.w, a.y, e, Math.max(1, b.y - a.y));
      }
      for (let n = pts.length - 1; n >= 0; n--) {
        const a = pts[n], s = a.s, sc = a.w / 60;
        if (sc < 0.04) continue;
        s.o.forEach(o => {
          const ox = a.X + o.x * a.w;
          if (o.k === 'tree') { x.fillStyle = '#6b4a2e'; x.fillRect(ox - 4 * sc, a.y - 14 * sc, 8 * sc, 14 * sc); x.fillStyle = '#1f6b4a'; x.beginPath(); x.moveTo(ox - 26 * sc, a.y - 12 * sc); x.lineTo(ox, a.y - 90 * sc); x.lineTo(ox + 26 * sc, a.y - 12 * sc); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(ox - 10 * sc, a.y - 66 * sc); x.lineTo(ox, a.y - 90 * sc); x.lineTo(ox + 10 * sc, a.y - 66 * sc); x.fill(); }
          else { x.fillStyle = '#7d8a99'; x.beginPath(); x.ellipse(ox, a.y - 6 * sc, 18 * sc, 12 * sc, 0, Math.PI, 0); x.fill(); x.fillStyle = '#fff'; x.fillRect(ox - 9 * sc, a.y - 17 * sc, 18 * sc, 4 * sc); }
        });
        if (s.gate) [-0.3, 0.3].forEach(sd => {
          const gx = a.X + (s.gate.x + sd) * a.w; x.fillStyle = '#333'; x.fillRect(gx - 1.5 * sc, a.y - 50 * sc, 3 * sc, 50 * sc);
          x.fillStyle = s.gate.col; x.beginPath(); x.moveTo(gx, a.y - 50 * sc); x.lineTo(gx + (sd < 0 ? -1 : 1) * 22 * sc, a.y - 42 * sc); x.lineTo(gx, a.y - 34 * sc); x.fill();
        });
      }
      /* la luge */
      const tilt = ((Rt ? 1 : 0) - (L ? 1 : 0)) * 0.18 + (crashT > 0 ? Math.sin(A.t * 30) * 0.2 : 0);
      x.save(); x.translate(CW / 2, CH - 40); x.rotate(tilt);
      x.fillStyle = 'rgba(0,0,0,.2)'; x.beginPath(); x.ellipse(0, 18, 40, 8, 0, 0, 7); x.fill();
      x.fillStyle = '#c0392b'; rr(x, -32, -4, 64, 16, 6); x.fill(); x.strokeStyle = '#6b4a2e'; x.lineWidth = 4; x.beginPath(); x.moveTo(-34, 14); x.lineTo(34, 14); x.stroke();
      x.fillStyle = '#2f5fa8'; x.fillRect(-14, -30, 28, 28); x.fillStyle = '#f5c99b'; x.beginPath(); x.arc(0, -40, 11, 0, 7); x.fill(); x.fillStyle = '#ff4d5e'; x.fillRect(-12, -52, 24, 8); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, -55, 5, 0, 7); x.fill();
      x.restore();
      txt(x, `${Math.round(v * 3.6)} km/h`, 14, 22, 18, '#1d2340', 'left');
      txt(x, `${Math.max(0, Math.round(TRACK - pos))} m`, CW - 14, 22, 18, '#1d2340', 'right');
      if (msgT > 0) txt(x, msg, CW / 2, 60, 22, '#1d2340');
      if (!started) { x.fillStyle = 'rgba(29,35,64,.7)'; x.fillRect(CW / 2 - 190, 170, 380, 50); txt(x, 'Appuie sur ← ou → (ou touche l’écran) pour partir !', CW / 2, 195, 16); }
    };
    info();
  }

  /* une luge au sommet de la Montagne géante */
  HOOK.world.push(id => {
    if (id !== 'montagne') return;
    try {
      const sx = -2.3, sz = -2.3, y = 48;
      const g = new THREE.Group(); g.position.set(sx, y, sz); worldGroup.add(g);
      const seat = B(1.4, 0.15, 0.7, 0xc0392b); seat.position.y = 0.35; g.add(seat);
      [-0.3, 0.3].forEach(s => { const r = B(1.6, 0.08, 0.08, 0x6b4a2e); r.position.set(0, 0.12, s); g.add(r); });
      addLabel(g, 1.6, '🛷 Descente en luge', 'portal');
      interactables.push({pos: new THREE.Vector3(sx, 0, sz), r: 2.2, label: 'Descendre en luge (E)', action: () => openPanel(P)});
    } catch (e) { console.warn(e); }
  });

  const go = () => setTimeout(() => ovOpen({title: '🛷 Descente en luge', w: CW, h: CH, run}), 30);
  PANELS[P] = {title: () => '🛷 Descente en luge', html: () => {
    const d = SD();
    return `<div class="item"><b>🛷 Descente en luge</b><small>Dévale ${TRACK} m de piste enneigée le plus vite possible ! Passe entre les drapeaux (une porte ratée = +2 secondes), évite les rochers et reste sur la piste : dans la neige profonde, tu ralentis. La luge t’attend au sommet de la Montagne géante (ou tape /descente).</small>`
      + `<small>🏆 Record : <b>${d.best ? d.best.toFixed(1) + ' s' : '—'}</b> · descentes : ${d.plays} · sans porte ratée : ${d.wins} · 💰 récompense du jour : ${d.paid ? 'déjà prise' : 'disponible'}</small>`
      + '<div class="row" style="gap:6px"><button class="btn green" data-act="b056_go">Descendre !</button></div></div>';
  }};
  ACTS.b056_go = () => { closePanel(); go(); };
  CMDS['/descente'] = () => go();
  CMDS['/descenteok'] = () => { if (!isAdm()) return; const d = SD(); d.paid = 0; d.best = null; persist(); log('Descente en luge : record et récompense du jour remis à zéro.', '#7ee0a1'); };

  HELP_EXTRA.push('<div class="item"><b>🛷 Descente en luge</b><small>Au sommet de la Montagne géante (ou avec /descente), dévale une piste en 3D : tourne avec ← →, passe entre les drapeaux et évite les rochers. Le temps le plus court est ton record. Petite récompense une fois par jour.</small></div>');
  AIDE_EXTRA.push('🛷 Descente en luge (/descente) : dévale la piste en passant les portes, le plus vite possible');
  ACTIVITIES.push(['🛷 Descente en luge', '/descente']);
  if (typeof ACT_INFO !== 'undefined') ACT_INFO['/descente'] = ['jeux', '🛷 Descente en luge', 'Dévale une piste enneigée en 3D : passe entre les drapeaux, évite les rochers et bats ton meilleur temps.'];
  CMD_EXTRA.push(['Descente en luge', '/descente', false], ['Descente en luge : effacer record et récompense du jour (test)', '/descenteok', true]);
})();
