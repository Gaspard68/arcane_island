/* ===== Brouillon 059 : Morpion contre le Vieux Sage (à copier dans resources/game/mods/ pour l'activer) ===== */
(() => {
  'use strict';

  /* ---------- outils communs (sauvegarde, record, récompense du jour) ---------- */
  const P = 'b059';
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
     59. MORPION CONTRE LE VIEUX SAGE (Île de départ)
     Enchaîne les manches : chaque victoire allonge ta série, et le Sage devient plus malin.
     Une défaite arrête la série (un match nul ne la casse pas).
     ========================================================= */
  const MW = 420, MH = 460, CELL = 120, OX = 30, OY = 50;
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const winner = b => { for (const l of LINES) if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) return {p: b[l[0]], l}; return b.every(v => v) ? {p: 0} : null; };
  /* minimax : le Sage cherche le meilleur coup (2 = le Sage, 1 = toi) */
  function mm(b, me) {
    const w = winner(b); if (w) return {s: w.p === 2 ? 10 : w.p === 1 ? -10 : 0};
    let best = {s: me === 2 ? -99 : 99, i: -1};
    for (let i = 0; i < 9; i++) {
      if (b[i]) continue; b[i] = me; const r = mm(b, 3 - me); b[i] = 0;
      const s = r.s - Math.sign(r.s);
      if (me === 2 ? s > best.s : s < best.s) best = {s, i};
    }
    return best;
  }
  const SAGE_SAYS = {
    win: ['« Bien joué, jeune élève ! »', '« Tu apprends vite ! »', '« Hmm… tu m’as eu ! »'],
    lose: ['« La patience est la clé, jeune élève. »', '« Regarde bien les diagonales ! »'],
    draw: ['« Match nul ! Nous sommes aussi malins l’un que l’autre. »', '« Égalité ! On recommence ? »']
  };
  const say = k => SAGE_SAYS[k][(Math.random() * SAGE_SAYS[k].length) | 0];
  function run(A) {
    let b = Array(9).fill(0), turn = 1, streak = 0, round = 1, starter = 1, over = null, wins = 0, draws = 0, think = 0, line = null, msg = '';
    const err = () => Math.max(0.04, 0.4 - streak * 0.08); /* chance que le Sage se trompe */
    const info = () => A.info(`⭕ Manche <b>${round}</b> · série de victoires : <b>${streak}</b> · nuls : ${draws}<br><small>${msg || (turn === 1 ? 'À toi de jouer : touche une case pour poser une croix ❌.' : 'Le Vieux Sage réfléchit…')} Plus ta série est longue, plus le Sage devient fort !</small>`);
    const newRound = () => { b = Array(9).fill(0); over = null; line = null; starter = 3 - starter; turn = starter; round++; msg = turn === 2 ? 'Le Sage commence cette manche.' : ''; if (turn === 2) think = 0.7; info(); };
    const check = () => {
      const w = winner(b); if (!w) return false;
      over = w; line = w.l || null;
      if (w.p === 1) { streak++; wins++; msg = '🎉 Gagné ! ' + say('win'); sfx('coin', 0.1); A.later(1400, newRound); }
      else if (w.p === 0) { draws++; msg = '🤝 ' + say('draw'); sfx('click', 0.1); A.later(1400, newRound); }
      else { msg = '😅 Le Sage a gagné. ' + say('lose'); sfx('error', 0.1); A.later(1200, finish); }
      info(); return true;
    };
    const finish = () => {
      const d = SD(); d.plays++; d.wins += wins;
      const rec = setBest(streak);
      A.end(`<b>Ta série s’arrête à ${streak} victoire${streak > 1 ? 's' : ''} (${draws} nul${draws > 1 ? 's' : ''}).</b><br>${rec ? '🏆 Nouveau record de série !' : 'Record : ' + (d.best || 0) + ' victoires de suite'} · ${payDay(streak ? 0.5 + Math.min(streak, 5) * 0.1 : 0)}`);
    };
    const sagePlay = () => {
      const free = b.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);
      const i = b.every(v => !v) ? (Math.random() < 0.5 ? 4 : [0, 2, 6, 8][(Math.random() * 4) | 0]) : Math.random() < err() ? free[(Math.random() * free.length) | 0] : mm(b, 2).i;
      b[i] = 2; sfx('click', 0.05); turn = 1; msg = '';
      if (!check()) info();
    };
    A.down = p => {
      if (over || turn !== 1) return;
      const c = Math.floor((p.x - OX) / CELL), r = Math.floor((p.y - OY) / CELL); if (c < 0 || c > 2 || r < 0 || r > 2) return;
      const i = r * 3 + c; if (b[i]) return;
      b[i] = 1; sfx('click', 0.05); msg = '';
      if (!check()) { turn = 2; think = 0.5 + Math.random() * 0.5; info(); }
    };
    A.key = k => { if (/^[1-9]$/.test(k)) { const i = +k - 1; A.down({x: OX + (i % 3) * CELL + 60, y: OY + Math.floor(i / 3) * CELL + 60}); } };
    A.tick = dt => { if (!over && turn === 2) { think -= dt; if (think <= 0) sagePlay(); } };
    A.draw = () => {
      const x = A.x; x.fillStyle = '#f2ead2'; x.fillRect(0, 0, MW, MH);
      txt(x, `🧙 Vieux Sage · niveau ${Math.min(6, 1 + streak)}`, MW / 2, 24, 17, '#5a3a9a');
      x.strokeStyle = '#6b4a2e'; x.lineWidth = 8; x.lineCap = 'round';
      for (let k = 1; k < 3; k++) { x.beginPath(); x.moveTo(OX + k * CELL, OY + 8); x.lineTo(OX + k * CELL, OY + CELL * 3 - 8); x.stroke(); x.beginPath(); x.moveTo(OX + 8, OY + k * CELL); x.lineTo(OX + CELL * 3 - 8, OY + k * CELL); x.stroke(); }
      b.forEach((v, i) => {
        const cx = OX + (i % 3) * CELL + CELL / 2, cy = OY + Math.floor(i / 3) * CELL + CELL / 2;
        if (v === 1) { x.strokeStyle = '#d9475b'; x.lineWidth = 12; x.beginPath(); x.moveTo(cx - 32, cy - 32); x.lineTo(cx + 32, cy + 32); x.moveTo(cx + 32, cy - 32); x.lineTo(cx - 32, cy + 32); x.stroke(); }
        else if (v === 2) { x.strokeStyle = '#5a3a9a'; x.lineWidth = 12; x.beginPath(); x.arc(cx, cy, 34, 0, 7); x.stroke(); }
      });
      if (line) { const a = line[0], c = line[2], p = i => [OX + (i % 3) * CELL + CELL / 2, OY + Math.floor(i / 3) * CELL + CELL / 2]; x.strokeStyle = 'rgba(255,201,51,.9)'; x.lineWidth = 10; x.beginPath(); x.moveTo(...p(a)); x.lineTo(...p(c)); x.stroke(); }
      x.lineCap = 'butt';
      if (!over && turn === 2) txt(x, '🤔 …', MW / 2, MH - 22, 20, '#5a3a9a');
    };
    starter = 2; round = 0; newRound();
  }

  /* la table de morpion à côté du Vieux Sage */
  HOOK.world.push(id => {
    const w = WORLDS[id]; if (!w || !w.depart) return;
    try {
      const c = [[-8.5, 6], [-2, 6], [-9, 12], [-1.5, 12]].find(([x, z]) => !colliders.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 1.4)) || [-8.5, 6];
      const [x, z] = c, y = hAt(x, z), g = new THREE.Group(); g.position.set(x, y, z); worldGroup.add(g);
      const top = CYL(0.8, 0.8, 0.1, 0xa0773f, 14); top.position.y = 0.85; g.add(top);
      const leg = CYL(0.12, 0.18, 0.85, 0x6b4a2e, 6); leg.position.y = 0.42; g.add(leg);
      for (let k = -1; k <= 1; k += 2) { const l1 = B(1.0, 0.03, 0.05, 0x3a2a1a); l1.position.set(0, 0.91, k * 0.17); g.add(l1); const l2 = B(0.05, 0.03, 1.0, 0x3a2a1a); l2.position.set(k * 0.17, 0.91, 0); g.add(l2); }
      const xo = B(0.18, 0.05, 0.05, 0xd9475b); xo.position.set(-0.34, 0.94, -0.34); xo.rotation.y = 0.8; g.add(xo);
      const o = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 12), new THREE.MeshLambertMaterial({color: 0x5a3a9a})); o.rotation.x = Math.PI / 2; o.position.set(0, 0.94, 0); g.add(o);
      addLabel(g, 1.6, '⭕ Morpion du Sage', 'portal');
      colliders.push({x, z, r: 0.8});
      interactables.push({pos: new THREE.Vector3(x, 0, z), r: 2.4, label: 'Jouer au morpion contre le Vieux Sage (E)', action: () => openPanel(P)});
    } catch (e) { console.warn(e); }
  });

  const go = () => setTimeout(() => ovOpen({title: '⭕ Morpion du Vieux Sage', w: MW, h: MH, run}), 30);
  PANELS[P] = {title: () => '⭕ Morpion du Vieux Sage', html: () => {
    const d = SD();
    return '<div class="item"><b>⭕ Morpion du Vieux Sage</b><small>Aligne 3 croix avant le Vieux Sage ! Les manches s’enchaînent : chaque victoire allonge ta série et rend le Sage plus malin. Un match nul ne casse pas ta série, une défaite l’arrête. Clavier : touches 1 à 9.</small>'
      + `<small>🏆 Record : <b>${d.best ? d.best + ' victoires de suite' : '—'}</b> · victoires en tout : ${d.wins} · 💰 récompense du jour : ${d.paid ? 'déjà prise' : 'disponible'}</small>`
      + '<div class="row" style="gap:6px"><button class="btn green" data-act="b059_go">Jouer</button></div></div>';
  }};
  ACTS.b059_go = () => { closePanel(); go(); };
  CMDS['/morpion'] = () => go();
  CMDS['/morpionok'] = () => { if (!isAdm()) return; const d = SD(); d.paid = 0; d.best = null; persist(); log('Morpion : record et récompense du jour remis à zéro.', '#7ee0a1'); };

  HELP_EXTRA.push('<div class="item"><b>⭕ Morpion du Vieux Sage</b><small>Sur l’Île de départ, une table de morpion t’attend à côté du Vieux Sage (ou tape /morpion). Enchaîne les victoires : le Sage devient de plus en plus fort ! Record de série et petite récompense une fois par jour.</small></div>');
  AIDE_EXTRA.push('⭕ Morpion du Vieux Sage (/morpion) : fais la plus longue série de victoires contre le Sage');
  ACTIVITIES.push(['⭕ Morpion du Sage', '/morpion']);
  if (typeof ACT_INFO !== 'undefined') ACT_INFO['/morpion'] = ['jeux', '⭕ Morpion du Vieux Sage', 'Aligne 3 croix avant le Vieux Sage. Chaque victoire allonge ta série et le rend plus malin !'];
  CMD_EXTRA.push(['Morpion du Vieux Sage', '/morpion', false], ['Morpion : effacer record et récompense du jour (test)', '/morpionok', true]);
})();
