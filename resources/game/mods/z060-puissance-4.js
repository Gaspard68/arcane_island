/* ===== Brouillon 060 : Puissance 4 contre le Capitaine Jeton (à copier dans resources/game/mods/ pour l'activer) ===== */
(() => {
  'use strict';

  /* ---------- outils communs (sauvegarde, record, récompense du jour) ---------- */
  const P = 'b060';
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
     60. PUISSANCE 4 CONTRE LE CAPITAINE JETON (Île de départ)
     Fais tomber tes jetons : aligne-en 4 (ligne, colonne ou diagonale) avant le Capitaine.
     ========================================================= */
  const COLS = 7, ROWS = 6, CS = 60, PW = COLS * CS, TOPY = 60, PH = TOPY + ROWS * CS + 10;
  const DIFFS = [{name: 'Facile', depth: 2, rnd: 0.3, pts: 100, q: 0.4}, {name: 'Normal', depth: 4, rnd: 0.08, pts: 200, q: 0.7}, {name: 'Difficile', depth: 6, rnd: 0, pts: 300, q: 1}];
  let diff = 1;
  const at = (b, r, c) => b[r * COLS + c];
  const dropRow = (b, c) => { for (let r = ROWS - 1; r >= 0; r--) if (!at(b, r, c)) return r; return -1; };
  const WINS = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) [[0, 1], [1, 0], [1, 1], [1, -1]].forEach(([dr, dc]) => {
    const er = r + dr * 3, ec = c + dc * 3; if (er < 0 || er >= ROWS || ec < 0 || ec >= COLS) return;
    WINS.push([0, 1, 2, 3].map(k => (r + dr * k) * COLS + c + dc * k));
  });
  const winOf = b => { for (const w of WINS) { const v = b[w[0]]; if (v && v === b[w[1]] && v === b[w[2]] && v === b[w[3]]) return {p: v, w}; } return null; };
  /* évaluation pour le Capitaine (2) contre toi (1) */
  function evalB(b) {
    let s = 0;
    for (let r = 0; r < ROWS; r++) { if (b[r * COLS + 3] === 2) s += 3; else if (b[r * COLS + 3] === 1) s -= 3; }
    for (const w of WINS) {
      let a = 0, h = 0; for (const i of w) { if (b[i] === 2) a++; else if (b[i] === 1) h++; }
      if (a && h) continue;
      if (a === 3) s += 5; else if (a === 2) s += 2;
      if (h === 3) s -= 6; else if (h === 2) s -= 2;
    }
    return s;
  }
  const ORDER = [3, 2, 4, 1, 5, 0, 6];
  function nega(b, depth, al, be, me) {
    const w = winOf(b); if (w) return w.p === me ? 100000 + depth : -100000 - depth;
    if (b.every(v => v)) return 0;
    if (depth === 0) return me === 2 ? evalB(b) : -evalB(b);
    let best = -Infinity;
    for (const c of ORDER) {
      const r = dropRow(b, c); if (r < 0) continue;
      b[r * COLS + c] = me; const v = -nega(b, depth - 1, -be, -al, 3 - me); b[r * COLS + c] = 0;
      if (v > best) best = v; if (v > al) al = v; if (al >= be) break;
    }
    return best;
  }
  function aiMove(b, D) {
    const free = ORDER.filter(c => dropRow(b, c) >= 0);
    if (Math.random() < D.rnd) return free[(Math.random() * free.length) | 0];
    let best = -Infinity, bc = free[0];
    for (const c of free) { const r = dropRow(b, c); b[r * COLS + c] = 2; const v = -nega(b, D.depth - 1, -Infinity, Infinity, 1); b[r * COLS + c] = 0; if (v > best) { best = v; bc = c; } }
    return bc;
  }
  const TALK = {win: ['« Mille sabords ! Tu m’as battu ! »', '« Bien joué, moussaillon ! »'], lose: ['« Ho ho ho ! Le Capitaine gagne encore ! »', '« Tu feras mieux la prochaine fois, moussaillon ! »'], draw: ['« Égalité ! Le trésor est partagé ! »']};
  const talk = k => TALK[k][(Math.random() * TALK[k].length) | 0];
  function run(A) {
    const D = DIFFS[diff];
    const b = Array(COLS * ROWS).fill(0);
    let turn = 1, hover = 3, fall = null, over = null, mine = 0, msg = '';
    const info = () => A.info(`🔴 Puissance 4 · niveau <b>${D.name}</b> · tes jetons posés : <b>${mine}</b><br><small>${msg || (turn === 1 ? 'À toi : touche une colonne (ou ← → puis Espace) pour faire tomber ton jeton rouge.' : 'Le Capitaine Jeton réfléchit…')}</small>`);
    const drop = (c, p) => {
      const r = dropRow(b, c); if (r < 0) return false;
      fall = {c, r, p, y: TOPY - CS / 2, vy: 0}; sfx('click', 0.04); return true;
    };
    const land = () => {
      const f = fall; fall = null; b[f.r * COLS + f.c] = f.p; sfx('hit', 0.04);
      const w = winOf(b);
      if (w) { over = w; return w.p === 1 ? A.later(600, () => finish(1)) : A.later(600, () => finish(2)); }
      if (b.every(v => v)) { over = {p: 0}; return A.later(600, () => finish(0)); }
      turn = 3 - f.p; msg = '';
      if (turn === 2) A.later(350, () => { if (!over) drop(aiMove(b, D), 2); });
      info();
    };
    const finish = p => {
      const d = SD(); d.plays++;
      if (p === 1) {
        d.wins++; const score = Math.max(10, D.pts - mine * 3), rec = setBest(score);
        A.end(`<b>🎉 Gagné en ${mine} jetons contre le Capitaine (${D.name}) !</b> ${talk('win')}<br>${rec ? `🏆 Nouveau record : ${score} points !` : `Score ${score} · record : ${d.best} points`} · ${payDay(D.q)}`);
        sfx('level', 0.2);
      } else {
        A.end(`<b>${p ? '😅 Le Capitaine a gagné.' : '🤝 Match nul !'}</b> ${talk(p ? 'lose' : 'draw')}<br>Record : ${d.best || 0} points · ${payDay(p ? 0 : D.q * 0.3)}`);
        sfx(p ? 'error' : 'chest', 0.2);
      }
    };
    const play = c => { if (over || fall || turn !== 1) return; if (drop(c, 1)) { mine++; info(); } };
    A.move = p => { hover = clamp(Math.floor(p.x / CS), 0, COLS - 1); };
    A.down = p => { hover = clamp(Math.floor(p.x / CS), 0, COLS - 1); play(hover); };
    A.key = k => { if (k === 'arrowleft') hover = Math.max(0, hover - 1); else if (k === 'arrowright') hover = Math.min(COLS - 1, hover + 1); else if (k === ' ' || k === 'enter' || k === 'arrowdown') play(hover); else if (/^[1-7]$/.test(k)) play(+k - 1); };
    A.buttons(DIFFS.map((d, i) => `<button class="btn ${i === diff ? 'green' : 'alt'}" data-k="d${i}">${d.name}</button>`).join(''));
    A.btn = k => { const i = +k.slice(1); if (DIFFS[i] && OV) { diff = i; ovStart(OV); } };
    A.tick = dt => { if (!fall) return; fall.vy += 2600 * dt; fall.y += fall.vy * dt; const ty = TOPY + fall.r * CS + CS / 2; if (fall.y >= ty) { fall.y = ty; land(); } };
    const disc = (x, X, Y, p) => { x.fillStyle = p === 1 ? '#e0443a' : '#ffc933'; x.beginPath(); x.arc(X, Y, CS * 0.4, 0, 7); x.fill(); x.strokeStyle = p === 1 ? '#a8241c' : '#c9951a'; x.lineWidth = 4; x.beginPath(); x.arc(X, Y, CS * 0.28, 0, 7); x.stroke(); };
    A.draw = () => {
      const x = A.x; x.fillStyle = '#9fd4ff'; x.fillRect(0, 0, PW, PH);
      txt(x, `🏴‍☠️ Capitaine Jeton · ${D.name}`, PW / 2, 16, 15, '#1d2340');
      if (!over && turn === 1 && !fall) disc(x, hover * CS + CS / 2, TOPY - CS / 2 + 6, 1);
      b.forEach((v, i) => { if (v) disc(x, (i % COLS) * CS + CS / 2, TOPY + Math.floor(i / COLS) * CS + CS / 2, v); });
      if (fall) disc(x, fall.c * CS + CS / 2, fall.y, fall.p);
      /* la grille bleue avec des trous */
      x.fillStyle = '#2f5fa8'; x.beginPath(); x.rect(0, TOPY, PW, ROWS * CS);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { x.moveTo(c * CS + CS / 2 + CS * 0.42, TOPY + r * CS + CS / 2); x.arc(c * CS + CS / 2, TOPY + r * CS + CS / 2, CS * 0.42, 0, Math.PI * 2, true); }
      x.fill();
      if (over && over.w) { const p = i => [(i % COLS) * CS + CS / 2, TOPY + Math.floor(i / COLS) * CS + CS / 2]; x.strokeStyle = '#fff'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(...p(over.w[0])); x.lineTo(...p(over.w[3])); x.stroke(); x.lineCap = 'butt'; }
    };
    info();
  }

  /* le Capitaine Jeton sur l'Île de départ */
  HOOK.world.push(id => {
    const w = WORLDS[id]; if (!w || !w.depart) return;
    try {
      const c = [[15, 46], [16, 38], [-16, 52], [15, 52]].find(([x, z]) => !colliders.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 2.5)) || [15, 46];
      makeNPC(c[0], c[1], {skin: 0xd9a06b, shirt: 0x1d2340, pants: 0x6b4a2e, hair: 0x1d1d28, hat: 0x1d1d28}, '🏴‍☠️ Capitaine Jeton', () => openPanel(P), 'Jouer au Puissance 4 contre le Capitaine');
    } catch (e) { console.warn(e); }
  });

  const go = () => setTimeout(() => ovOpen({title: '🔴 Puissance 4', w: PW, h: PH, run}), 30);
  PANELS[P] = {title: () => '🔴 Puissance 4', html: () => {
    const d = SD();
    return '<div class="item"><b>🔴 Puissance 4 contre le Capitaine Jeton</b><small>Fais tomber tes jetons rouges dans la grille : le premier qui en aligne 4 (en ligne, en colonne ou en diagonale) gagne ! Plus le niveau est dur, plus ta victoire rapporte de points. Gagner avec peu de jetons, c’est encore mieux.</small>'
      + `<small>🏆 Record : <b>${d.best ? d.best + ' points' : '—'}</b> · victoires : ${d.wins} / ${d.plays} parties · 💰 récompense du jour : ${d.paid ? 'déjà prise' : 'disponible'}</small>`
      + `<div class="row" style="gap:6px;flex-wrap:wrap">${DIFFS.map((x, i) => `<button class="btn ${i === 1 ? 'green' : ''}" data-act="b060_go" data-k="${i}">${x.name}</button>`).join('')}</div></div>`;
  }};
  ACTS.b060_go = b => { diff = clamp(+b.dataset.k || 0, 0, 2); closePanel(); go(); };
  CMDS['/puissance4'] = () => openPanel(P);
  CMDS['/puissance4ok'] = () => { if (!isAdm()) return; const d = SD(); d.paid = 0; d.best = null; persist(); log('Puissance 4 : record et récompense du jour remis à zéro.', '#7ee0a1'); };

  HELP_EXTRA.push('<div class="item"><b>🔴 Puissance 4</b><small>Sur l’Île de départ, le Capitaine Jeton te défie (ou tape /puissance4) : aligne 4 jetons avant lui. 3 niveaux : Facile, Normal, Difficile. Record et petite récompense une fois par jour quand tu gagnes.</small></div>');
  AIDE_EXTRA.push('🔴 Puissance 4 (/puissance4) : aligne 4 jetons avant le Capitaine Jeton (3 niveaux)');
  ACTIVITIES.push(['🔴 Puissance 4', '/puissance4']);
  if (typeof ACT_INFO !== 'undefined') ACT_INFO['/puissance4'] = ['jeux', '🔴 Puissance 4', 'Aligne 4 jetons (ligne, colonne ou diagonale) avant le Capitaine Jeton. Choisis ton niveau : Facile, Normal ou Difficile.'];
  CMD_EXTRA.push(['Puissance 4', '/puissance4', false], ['Puissance 4 : effacer record et récompense du jour (test)', '/puissance4ok', true]);
})();
