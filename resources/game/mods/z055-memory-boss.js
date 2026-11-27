/* ===== Brouillon 055 : Memory des boss (à copier dans resources/game/mods/ pour l'activer) ===== */
(() => {
  'use strict';

  /* ---------- outils communs (sauvegarde, record, récompense du jour) ---------- */
  const P = 'b055';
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
     55. MEMORY DES MONSTRES ET DES BOSS : 3 niveaux de plus en plus grands, contre la montre
     (fenêtre en HTML : de vraies cartes qui se retournent)
     ========================================================= */
  const LEVELS = [{pairs: 6, cols: 4}, {pairs: 8, cols: 4}, {pairs: 12, cols: 6}], TIME = 150;
  const BY_NAME = [['loup', '🐺'], ['araign', '🕷️'], ['chauve', '🦇'], ['dragon', '🐉'], ['slime', '🟢'], ['golem', '🗿'], ['squelet', '💀'], ['fantôme', '👻'], ['champi', '🍄'], ['crabe', '🦀'], ['serpent', '🐍'], ['scorpion', '🦂'], ['requin', '🦈'], ['pieuvre', '🐙'], ['poulpe', '🐙'], ['abeille', '🐝'], ['ours', '🐻'], ['sanglier', '🐗'], ['titan', '👑'], ['yeti', '❄️'], ['momie', '🧻'], ['vampire', '🧛'], ['zombie', '🧟'], ['sorci', '🧙']];
  const BY_SHAPE = {humanoid: '🧌', quad: '🐾', jelly: '💧', dragon: '🐉', blob: '🟢', fish: '🐟', bird: '🐦', beetle: '🪲', worm: '🐛', twister: '🌪️', tree: '🌳', scorpion: '🦂', ray: '🐟', octo: '🐙', mush: '🍄'};
  const hex = n => '#' + ((n >>> 0) & 0xffffff).toString(16).padStart(6, '0');
  const icon = d => { const n = String(d.name || '').toLowerCase(); const f = BY_NAME.find(([k]) => n.includes(k)); return f ? f[1] : BY_SHAPE[d.shape] || '👾'; };
  function deckFor(lv) {
    const all = Object.keys(ENEMIES).filter(k => { const d = ENEMIES[k]; return d && d.name && !d.miniboss; });
    const bosses = all.filter(k => ENEMIES[k].boss), mobs = all.filter(k => !ENEMIES[k].boss);
    const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const n = LEVELS[lv].pairs, pick = (lv === 2 ? mix(bosses.slice()).slice(0, 2) : []).concat(mix(mobs.slice())).slice(0, n);
    while (pick.length < n) pick.push(pick[pick.length % Math.max(1, pick.length)] || 'slime');
    const deck = [];
    pick.forEach((k, i) => { const d = ENEMIES[k] || {name: 'Slime', color: 0x6fe08a}; for (let r = 0; r < 2; r++) deck.push({p: i, name: d.name, ico: icon(d), col: hex(d.color || 0x6fe08a), boss: !!d.boss, open: false, ok: false}); });
    return mix(deck);
  }
  let G = null;
  function open() {
    if (G || !S || (typeof mgOpen !== 'undefined' && mgOpen)) return;
    if (panelOpen) closePanel();
    mgOpen = true; atkHeld = false; Object.keys(keys).forEach(k => { keys[k] = false; });
    const wrap = document.createElement('div'); wrap.id = P + '_wrap';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(20,24,48,.72);padding:8px;box-sizing:border-box';
    wrap.innerHTML = '<div class="card" style="padding:10px;width:min(640px,100%);max-height:100%;display:flex;flex-direction:column;gap:6px;align-items:center;box-sizing:border-box;overflow:auto">'
      + '<div class="row" style="gap:8px;justify-content:space-between;align-items:center;width:100%;flex-wrap:wrap"><b style="font-size:19px">🃏 Memory des boss</b><span class="row" style="gap:6px"><button class="btn" data-k="peek">👁️ Coup d’œil</button><button class="btn alt" data-k="again">Rejouer</button><button class="btn red" data-k="quit">Quitter</button></span></div>'
      + '<small data-r="info" style="text-align:center;min-height:2.4em"></small><div data-r="grid" style="display:grid;gap:6px;width:100%"></div></div>';
    document.body.appendChild(wrap);
    G = {wrap, info: wrap.querySelector('[data-r="info"]'), grid: wrap.querySelector('[data-r="grid"]'), timer: 0};
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      if (b.dataset.k === 'quit') close(); else if (b.dataset.k === 'again') start(); else if (b.dataset.k === 'peek') peek(); else if (b.dataset.k === 'c') flip(+b.dataset.i);
    });
    G.kd = e => { if ((e.key || '').toLowerCase() === 'escape') { e.preventDefault(); close(); } };
    document.addEventListener('keydown', G.kd, true);
    sfx('open', 0.1); start();
  }
  function close() {
    if (!G) return; clearInterval(G.timer); (G.tm || []).forEach(clearTimeout);
    document.removeEventListener('keydown', G.kd, true); G.wrap.remove(); G = null; mgOpen = false; sfx('close', 0.1); hud();
  }
  const later = (ms, fn) => { const g = G; const t = setTimeout(() => { if (G === g) fn(); }, ms); g.tm.push(t); };
  function start() {
    clearInterval(G.timer); (G.tm || []).forEach(clearTimeout);
    Object.assign(G, {lv: 0, pts: 0, combo: 0, tries: 0, left: TIME, lock: false, peeked: false, done: false, opened: [], tm: []});
    level(0);
    G.timer = setInterval(() => { if (!G || G.done) return; G.left -= 1; if (G.left <= 0) { G.left = 0; finish(false); } info(); }, 1000);
  }
  function level(lv) { G.lv = lv; G.deck = deckFor(lv); G.found = 0; G.opened = []; G.lock = false; draw(); info(); }
  const info = () => { if (!G) return; G.info.innerHTML = G.done ? G.info.innerHTML : `Niveau <b>${G.lv + 1} / 3</b> · ⏱️ <b>${G.left} s</b> · points : <b>${G.pts}</b>${G.combo > 1 ? ` · 🔥 combo x${G.combo}` : ''}<br>Retrouve les paires de monstres ! Au niveau 3, des boss se cachent dans le jeu.`; };
  function draw() {
    const L = LEVELS[G.lv]; G.grid.style.gridTemplateColumns = `repeat(${L.cols}, 1fr)`;
    G.grid.innerHTML = G.deck.map((c, i) => {
      const up = c.open || c.ok || G.peek;
      const st = up ? `background:${c.col};border-color:${c.ok ? '#7ee0a1' : c.boss ? '#ffc933' : '#fff'}` : 'background:#7b3fbf;border-color:#ffc933';
      return `<button data-k="c" data-i="${i}" style="${st};border:3px solid;border-radius:10px;aspect-ratio:3/4;min-height:64px;color:#fff;font:bold 11px system-ui,sans-serif;text-shadow:0 1px 2px #000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:2px;cursor:pointer;opacity:${c.ok ? 0.75 : 1}">`
        + (up ? `<span style="font-size:26px">${c.ico}</span><span>${esc(c.name)}</span>${c.boss ? '<span>👑 BOSS</span>' : ''}` : '<span style="font-size:28px;color:#ffc933">✦</span>') + '</button>';
    }).join('');
  }
  function flip(i) {
    if (!G || G.done || G.lock || G.peek) return;
    const c = G.deck[i]; if (!c || c.open || c.ok) return;
    c.open = true; G.opened.push(c); sfx('click', 0.04);
    if (G.opened.length === 2) {
      const [a, b] = G.opened; G.opened = []; G.tries++;
      if (a.p === b.p) {
        a.ok = b.ok = true; G.found++; G.combo++; G.pts += (a.boss ? 100 : 50) + (G.combo - 1) * 10; sfx('coin', 0.1);
        if (G.found >= LEVELS[G.lv].pairs) {
          G.pts += 50 * (G.lv + 1); sfx('chest');
          if (G.lv >= 2) later(500, () => finish(true));
          else { G.lock = true; later(700, () => level(G.lv + 1)); }
        }
      } else { G.combo = 0; G.lock = true; later(800, () => { a.open = b.open = false; G.lock = false; draw(); }); }
    }
    draw(); info();
  }
  function peek() {
    if (!G || G.done || G.peeked || G.lock) return;
    G.peeked = true; G.peek = true; draw(); sfx('magic', 0.1);
    later(1300, () => { G.peek = false; draw(); });
  }
  function finish(all) {
    if (G.done) return;
    clearInterval(G.timer);
    const score = G.pts + (all ? G.left * 3 : 0), d = SD(); d.plays++; if (all) d.wins++;
    const rec = setBest(score);
    G.done = true;
    G.info.innerHTML = `<b>${all ? `Bravo, les 3 niveaux sont finis avec ${G.left} s d’avance !` : 'Temps écoulé !'} Score : ${score} points</b><br>${rec ? '🏆 Nouveau record !' : 'Record : ' + (d.best || 0) + ' points'} · ${payDay(score / 1600)}`;
    G.deck.forEach(c => { c.open = true; }); draw();
    sfx(rec ? 'level' : 'chest', 0.2); persist(); hud();
  }

  PANELS[P] = {title: () => '🃏 Memory des boss', html: () => {
    const d = SD();
    return `<div class="item"><b>🃏 Memory des boss</b><small>3 niveaux de plus en plus grands (6, 8 puis 12 paires) en ${TIME} secondes en tout. Les paires à la suite donnent un combo, les paires de boss valent double. Tu as un seul « Coup d’œil » par partie pour voir toutes les cartes !</small>`
      + `<small>🏆 Record : <b>${d.best ? d.best + ' points' : '—'}</b> · parties : ${d.plays} · finies : ${d.wins} · 💰 récompense du jour : ${d.paid ? 'déjà prise' : 'disponible'}</small>`
      + '<div class="row" style="gap:6px"><button class="btn green" data-act="b055_go">Jouer</button></div></div>';
  }};
  ACTS.b055_go = () => { closePanel(); setTimeout(open, 30); };
  CMDS['/memoire'] = () => setTimeout(open, 30);
  CMDS['/memoireok'] = () => {
    if (!isAdm()) return;
    if (G && !G.done) { G.deck.forEach(c => { c.ok = true; }); G.pts += 900; finish(true); return; }
    const d = SD(); d.paid = 0; persist(); log('Memory des boss : récompense du jour remise à zéro.', '#7ee0a1');
  };

  HELP_EXTRA.push('<div class="item"><b>🃏 Memory des boss</b><small>Tape /memoire : retrouve les paires de cartes de monstres sur 3 niveaux contre la montre. Combos, boss qui valent double et un « Coup d’œil » par partie. Record et petite récompense une fois par jour.</small></div>');
  AIDE_EXTRA.push('🃏 Memory des boss (/memoire) : 3 niveaux de paires de monstres contre la montre');
  ACTIVITIES.push(['🃏 Memory des boss', '/memoire']);
  if (typeof ACT_INFO !== 'undefined') ACT_INFO['/memoire'] = ['jeux', '🃏 Memory des boss', 'Retrouve les paires de cartes de monstres sur 3 niveaux en 150 secondes. Les boss valent double !'];
  CMD_EXTRA.push(['Memory des boss', '/memoire', false], ['Memory des boss : finir la partie / remettre la récompense du jour (test)', '/memoireok', true]);
})();
