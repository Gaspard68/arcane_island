/* ===== Brouillon 058 : Piste de danse (jeu de rythme) (à copier dans resources/game/mods/ pour l'activer) ===== */
(() => {
  'use strict';

  /* ---------- outils communs (sauvegarde, record, récompense du jour) ---------- */
  const P = 'b058';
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
     58. PISTE DE DANSE : des flèches montent au rythme de la musique, appuie au bon moment pour danser
     C'est toi qui joues la mélodie : chaque flèche réussie fait chanter une note !
     ========================================================= */
  const DW = 420, DH = 560, HY = 70, SPD = 300, LX = 12, LWD = 58;
  const ARROWS = ['←', '↓', '↑', '→'], KEYS = [['arrowleft', 'q', 'a'], ['arrowdown', 's'], ['arrowup', 'z', 'w'], ['arrowright', 'd']], LCOL = ['#ff6bd5', '#5fc8ff', '#7ee0a1', '#ffc933'];
  const SONGS = [
    {id: 'valse', name: 'Valse du slime', bpm: 100, easy: true, wave: 'triangle', mel: [60, 64, 67, 64, 62, 65, 69, 65, 64, 67, 72, 67, 65, 64, 62, 0, 60, 64, 67, 72, 71, 67, 65, 62, 60, 62, 64, 65, 67, 0, 60, 0]},
    {id: 'polka', name: 'Polka des pirates', bpm: 120, wave: 'square', mel: [67, 0, 67, 69, 71, 0, 69, 67, 66, 0, 66, 67, 69, 0, 67, 66, 64, 66, 67, 69, 71, 72, 74, 0, 72, 71, 69, 67, 66, 64, 62, 0]},
    {id: 'rock', name: 'Rock du dragon', bpm: 138, wave: 'sawtooth', mel: [57, 57, 60, 57, 62, 57, 60, 0, 57, 57, 64, 62, 60, 57, 55, 0, 57, 60, 62, 64, 67, 64, 62, 60, 62, 60, 57, 55, 57, 0, 57, 0]}
  ];
  let songI = 0;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  function run(A) {
    const S0 = SONGS[songI], E = 60 / S0.bpm / 2, REP = 3, LEAD = 8;
    try { if (typeof audioInit === 'function') audioInit(); if (actx && actx.state === 'suspended') actx.resume(); } catch (e) { void e; }
    const au = () => (typeof actx !== 'undefined' && actx ? actx : null);
    const clock = () => (au() ? au().currentTime : performance.now() / 1000);
    const t0 = clock() + 2.2;
    /* les notes : la hauteur de la note choisit la flèche */
    const notes = [], lo = Math.min(...S0.mel.filter(m => m)), hi = Math.max(...S0.mel);
    for (let r = 0; r < REP; r++) S0.mel.forEach((m, i) => {
      if (!m) return; const st = LEAD + r * S0.mel.length + i;
      if (S0.easy && st % 2) return;
      notes.push({t: st * E, m, ln: clamp(Math.floor((m - lo) / Math.max(1, hi - lo + 1) * 4), 0, 3), hit: false, miss: false});
    });
    const lastT = notes[notes.length - 1].t;
    let score = 0, combo = 0, bestCombo = 0, perfect = 0, good = 0, miss = 0, nextStep = 0, judge = '', judgeT = 0, pose = -1, poseT = 0;
    const flash = [0, 0, 0, 0];
    const maxScore = notes.reduce((a, n, i) => a + Math.round(100 * (1 + Math.min(i, 20) / 20)), 0);
    const info = () => A.info(`💃 ${S0.name} · score : <b>${fmt(score)}</b> · combo : <b>${combo}</b> · parfait ${perfect} · bien ${good} · raté ${miss}<br><small>Appuie sur la bonne flèche (← ↓ ↑ →, ou Q S Z D) quand elle touche la ligne du haut. Sur mobile, touche le couloir de la flèche.</small>`);
    const backing = () => {
      if (!au()) return; const now = clock() - t0;
      while (nextStep * E < now + 0.25 && nextStep * E < lastT + 1) {
        const w = t0 + nextStep * E;
        if (w >= clock() - 0.01) {
          if (nextStep % 2 === 0) tone(110, 0.12, {time: w, type: 'sine', vol: 0.35, slide: 40});
          if (nextStep % 4 === 2) noise(0.1, {time: w, vol: 0.12, freq: 1800, type: 'highpass'});
          if (nextStep % 2 === 1) noise(0.03, {time: w, vol: 0.05, freq: 7000, type: 'highpass'});
        }
        nextStep++;
      }
    };
    const press = ln => {
      if (A.done) return; flash[ln] = 0.15; pose = ln; poseT = 0.35;
      const now = clock() - t0;
      let best = null, bd = 1;
      for (const n of notes) { if (n.hit || n.miss || n.ln !== ln) continue; const d = Math.abs(n.t - now); if (d < bd) { bd = d; best = n; } if (n.t - now > 0.3) break; }
      if (!best || bd > 0.15) { combo = 0; judge = 'Oups'; judgeT = 0.4; info(); return; }
      best.hit = true; const ok = bd < 0.06;
      combo++; bestCombo = Math.max(bestCombo, combo);
      score += Math.round((ok ? 100 : 50) * (1 + Math.min(combo - 1, 20) / 20));
      if (ok) perfect++; else good++;
      judge = ok ? 'PARFAIT !' : 'Bien !'; judgeT = 0.5;
      try { tone(mtof(best.m), E * 1.8, {type: S0.wave, vol: 0.12}); } catch (e) { void e; }
      info();
    };
    A.key = k => { const ln = KEYS.findIndex(a => a.includes(k)); if (ln >= 0) press(ln); };
    A.down = p => { if (p.x >= LX && p.x < LX + LWD * 4) press(Math.floor((p.x - LX) / LWD)); };
    A.buttons(SONGS.map((s, i) => `<button class="btn ${i === songI ? 'green' : 'alt'}" data-k="song${i}">${s.name}</button>`).join(''));
    A.btn = k => { const i = +k.replace('song', ''); if (SONGS[i] && OV) { songI = i; ovStart(OV); } };
    A.tick = dt => {
      backing();
      const now = clock() - t0;
      for (const n of notes) if (!n.hit && !n.miss && now - n.t > 0.15) { n.miss = true; miss++; combo = 0; judge = 'Raté'; judgeT = 0.4; }
      for (let i = 0; i < 4; i++) flash[i] = Math.max(0, flash[i] - dt);
      judgeT -= dt; poseT -= dt;
      if (now > lastT + 1.2) finish();
    };
    const finish = () => {
      const d = SD(); d.plays++; if (!miss) d.wins++;
      const rec = setBest(score, false, 'best_' + S0.id), q = score / maxScore * (S0.easy ? 0.7 : S0.bpm > 130 ? 1 : 0.85);
      const rank = score >= maxScore * 0.9 ? 'S' : score >= maxScore * 0.75 ? 'A' : score >= maxScore * 0.5 ? 'B' : 'C';
      A.end(`<b>${S0.name} : ${fmt(score)} points, note ${rank} !</b> (meilleur combo ${bestCombo}${miss ? '' : ', aucune flèche ratée !'})<br>${rec ? '🏆 Nouveau record pour cette chanson !' : 'Record : ' + fmt(d['best_' + S0.id] || 0)} · ${payDay(q)}`);
      sfx(rec ? 'level' : 'chest', 0.2);
    };
    const arrow = (x, ln, X, Y, s, col) => {
      x.save(); x.translate(X, Y); x.rotate([Math.PI, Math.PI / 2, -Math.PI / 2, 0][ln]);
      x.fillStyle = col; x.beginPath(); x.moveTo(s, 0); x.lineTo(0, -s); x.lineTo(0, -s * 0.45); x.lineTo(-s, -s * 0.45); x.lineTo(-s, s * 0.45); x.lineTo(0, s * 0.45); x.lineTo(0, s); x.closePath(); x.fill();
      x.strokeStyle = '#1d2340'; x.lineWidth = 3; x.stroke(); x.restore();
    };
    A.draw = () => {
      const x = A.x, now = clock() - t0, beat = Math.max(0, now) / (E * 2);
      const bg = x.createLinearGradient(0, 0, 0, DH); bg.addColorStop(0, '#2a1d40'); bg.addColorStop(1, '#120c24'); x.fillStyle = bg; x.fillRect(0, 0, DW, DH);
      /* sol de la piste de danse qui clignote */
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const on = ((r + c + Math.floor(beat)) % 3) === 0; x.fillStyle = on ? LCOL[(r + c) % 4] : '#3a2a5a'; x.globalAlpha = on ? 0.55 : 0.4; x.fillRect(260 + c * 50, 380 + r * 40, 48, 38); }
      x.globalAlpha = 1;
      for (let i = 0; i < 4; i++) { x.fillStyle = flash[i] > 0 ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.05)'; x.fillRect(LX + i * LWD + 2, 0, LWD - 4, DH); arrow(x, i, LX + i * LWD + LWD / 2, HY, 20, flash[i] > 0 ? '#fff' : 'rgba(255,255,255,.25)'); }
      for (const n of notes) {
        if (n.hit) continue; const y = HY + (n.t - now) * SPD; if (y > DH + 30 || y < -30) continue;
        arrow(x, n.ln, LX + n.ln * LWD + LWD / 2, y, 20, n.miss ? '#555' : LCOL[n.ln]);
      }
      /* le danseur */
      const bx = 335, by = 360, bob = Math.abs(Math.sin(beat * Math.PI)) * 8, ps = poseT > 0 ? pose : -1;
      const lean = ps === 0 ? -0.25 : ps === 3 ? 0.25 : 0, squat = ps === 1 ? 18 : 0;
      x.save(); x.translate(bx, by - bob + squat); x.rotate(lean);
      x.strokeStyle = '#2f5fa8'; x.lineWidth = 12; x.lineCap = 'round';
      x.beginPath(); x.moveTo(-10, 0); x.lineTo(-18 - (ps === 0 ? 10 : 0), 50 - squat); x.moveTo(10, 0); x.lineTo(18 + (ps === 3 ? 10 : 0), 50 - squat); x.stroke();
      x.fillStyle = '#ff6bd5'; rr(x, -22, -70, 44, 72, 10); x.fill();
      x.strokeStyle = '#f5c99b'; x.lineWidth = 9;
      const up = ps === 2, la = up ? -2.6 : ps === 0 ? -1.6 : -0.6 + Math.sin(beat * Math.PI) * 0.5, ra = up ? 2.6 : ps === 3 ? 1.6 : 0.6 - Math.sin(beat * Math.PI) * 0.5;
      x.beginPath(); x.moveTo(-20, -60); x.lineTo(-20 + Math.sin(la) * 40, -60 + Math.cos(la) * 40); x.moveTo(20, -60); x.lineTo(20 + Math.sin(ra) * 40, -60 + Math.cos(ra) * 40); x.stroke();
      x.fillStyle = '#f5c99b'; x.beginPath(); x.arc(0, -92, 20, 0, 7); x.fill();
      x.fillStyle = '#3a2a1a'; x.fillRect(-20, -114, 40, 12);
      x.fillStyle = '#1d2340'; x.beginPath(); x.arc(-7, -94, 3, 0, 7); x.arc(7, -94, 3, 0, 7); x.fill();
      x.strokeStyle = '#1d2340'; x.lineWidth = 2; x.beginPath(); x.arc(0, -88, 8, 0.2, Math.PI - 0.2); x.stroke();
      x.restore(); x.lineCap = 'butt';
      if (combo >= 10) txt(x, `🔥 ${combo}`, bx, 190, 26, '#ffc933');
      if (judgeT > 0) txt(x, judge, bx, 150, 24, judge === 'PARFAIT !' ? '#7ee0a1' : judge === 'Bien !' ? '#9fdcff' : '#ff9a8b');
      txt(x, fmt(score), bx, 40, 26, '#fff');
      if (now < 0) txt(x, `Prêt ? ${Math.ceil(-now)}`, bx, 100, 22, '#ffc933');
    };
    info();
  }

  const go = () => setTimeout(() => ovOpen({title: '💃 Piste de danse', w: DW, h: DH, run}), 30);
  PANELS[P] = {title: () => '💃 Piste de danse', html: () => {
    const d = SD();
    return '<div class="item"><b>💃 Piste de danse</b><small>Des flèches montent au rythme de la musique : appuie sur la bonne flèche quand elle arrive sur la ligne du haut. Chaque flèche réussie joue une note de la mélodie et fait danser ton personnage ! 3 chansons, de la plus facile à la plus rapide.</small>'
      + `<small>🏆 Records : ${SONGS.map(s => `${s.name} <b>${d['best_' + s.id] ? fmt(d['best_' + s.id]) : '—'}</b>`).join(' · ')}<br>danses sans faute : ${d.wins} · 💰 récompense du jour : ${d.paid ? 'déjà prise' : 'disponible'}</small>`
      + `<div class="row" style="gap:6px;flex-wrap:wrap">${SONGS.map((s, i) => `<button class="btn ${i ? '' : 'green'}" data-act="b058_go" data-k="${i}">${s.name}</button>`).join('')}</div></div>`;
  }};
  ACTS.b058_go = b => { songI = clamp(+b.dataset.k || 0, 0, SONGS.length - 1); closePanel(); go(); };
  CMDS['/danse'] = () => openPanel(P);
  CMDS['/danseok'] = () => { if (!isAdm()) return; const d = SD(); d.paid = 0; SONGS.forEach(s => { delete d['best_' + s.id]; }); persist(); log('Piste de danse : records et récompense du jour remis à zéro.', '#7ee0a1'); };

  HELP_EXTRA.push('<div class="item"><b>💃 Piste de danse</b><small>Tape /danse et choisis une chanson : appuie sur ← ↓ ↑ → (ou touche les couloirs) quand les flèches arrivent en haut. Chaque flèche réussie joue la mélodie et fait danser ton personnage. Record par chanson et petite récompense une fois par jour.</small></div>');
  AIDE_EXTRA.push('💃 Piste de danse (/danse) : appuie sur les flèches en rythme pour jouer la mélodie et danser');
  ACTIVITIES.push(['💃 Piste de danse', '/danse']);
  if (typeof ACT_INFO !== 'undefined') ACT_INFO['/danse'] = ['jeux', '💃 Piste de danse', 'Appuie sur les flèches au bon moment sur la musique : chaque flèche réussie joue une note et fait danser ton personnage. 3 chansons !'];
  CMD_EXTRA.push(['Piste de danse', '/danse', false], ['Piste de danse : effacer records et récompense du jour (test)', '/danseok', true]);
})();
