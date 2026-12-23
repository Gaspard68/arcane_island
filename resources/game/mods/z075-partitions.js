/* ===== Brouillon 075 « Partitions » : des partitions cachées dans le monde, à jouer note par note sur tes instruments (/partitions) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b075');
  function P() {
    if (!S) return null;
    if (!S.b075 || typeof S.b075 !== 'object' || Array.isArray(S.b075)) S.b075 = {};
    const p = S.b075;
    ['got', 'played', 'perfect', 'titles'].forEach(k => { if (!p[k] || typeof p[k] !== 'object' || Array.isArray(p[k])) p[k] = {}; });
    return p;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const hud = () => { try { refreshHud(true); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const lv = () => Math.max(1, (S && S.level) || 1);
  const rer = () => { if (panelOpen === 'b075') renderPanel(); };
  const outdoorOk = () => W && W.uni && UNIVERSES[W.uni] && !W.jeu && !W.interior && !W.arena && !W.tower && !W.boss && !W.depart;
  const FIND_RW = () => 800 + lv() * 10, PLAY_RW = () => 1500 + lv() * 15, PERFECT_RW = () => 1000 + lv() * 10, ALL_RW = 60000;

  /* ---------- les partitions : notes 0 à 7 = Do Ré Mi Fa Sol La Si Do (comme les touches 1 à 8 des instruments) ---------- */
  const NOTE_N = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Do'], SCALE = [60, 62, 64, 65, 67, 69, 71, 72];
  const SHEETS = [
    {k: 's0', name: 'La gamme du débutant', n: [0, 1, 2, 3, 4, 5, 6, 7]},
    {k: 's1', name: 'Au clair de la lune', n: [0, 0, 0, 1, 2, 1, 0, 2, 1, 1, 0]},
    {k: 's2', name: 'Frère Jacques', n: [0, 1, 2, 0, 0, 1, 2, 0, 2, 3, 4, 2, 3, 4]},
    {k: 's3', name: 'Ah ! vous dirai-je, maman', n: [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0]},
    {k: 's4', name: 'L’hymne à la joie', n: [2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2, 2, 1, 1]},
    {k: 's5', name: 'La chanson des vagues', n: [0, 2, 4, 2, 0, 2, 4, 7, 4, 2, 0]},
    {k: 's6', name: 'La marche du Titan', n: [0, 0, 4, 4, 3, 2, 1, 0, 0, 4, 7, 4]},
    {k: 's7', name: 'La valse des étoiles', n: [4, 6, 7, 6, 4, 2, 4, 5, 4, 2, 0]},
    {k: 's8', name: 'La danse des lucioles', n: [7, 6, 5, 4, 5, 6, 7, 4, 2, 4, 7]},
    {k: 's9', name: 'La berceuse du dragon', n: [4, 2, 4, 2, 3, 1, 3, 1, 2, 0, 2, 4, 0]}
  ];
  const sheetOf = k => SHEETS.find(s => s.k === k);
  /* un monde fixe pour chaque partition, en passant d'un univers à l'autre */
  let SPOTS = null;
  function spots() {
    if (SPOTS) return SPOTS;
    const unis = Object.keys(UNIVERSES), out = [];
    for (let r = 0; out.length < SHEETS.length && r < 10; r++) unis.forEach(u => { const pl = (UNIVERSES[u].portals || []).filter(id => WORLDS[id] && WORLDS[id].enemies); if (pl[r] && out.length < SHEETS.length) out.push(pl[r]); });
    SPOTS = {}; out.forEach((id, i) => { SPOTS[id] = SHEETS[i].k; }); return SPOTS;
  }
  const worldOf = k => Object.keys(spots()).find(id => spots()[id] === k);

  function findSheet(k) {
    const p = P(), s = sheetOf(k); if (!s || p.got[k]) return;
    p.got[k] = 1; S.gold += FIND_RW(); hud(); sfx('item');
    toast(`🎼 Partition trouvée : « ${s.name} » ! +${fmt(FIND_RW())} $ · joue-la avec /partitions`, '#7ee0a1'); save(); rer();
  }
  function worldSheet(id) {
    const k = spots()[id]; if (!k || P().got[k]) return;
    const r = rng(strHash('b075:' + id) % 2147483000 + 5);
    let s = freeSpot(r, 8, R - 5, [{x: 0, z: 0, r: 10}]); for (let i = 0; i < 20 && Math.hypot(s.x, s.z) > edgeAt(s.x, s.z) - 3; i++) s = freeSpot(r, 8, R - 5);
    const pos = new THREE.Vector3(s.x, hAt(s.x, s.z), s.z), g = new THREE.Group(); g.position.copy(pos); worldGroup.add(g);
    const paper = B(0.5, 0.65, 0.03, 0xfff6e0); paper.position.y = 1.1; g.add(paper);
    for (let i = 0; i < 4; i++) { const l = B(0.42, 0.015, 0.035, 0x1d1d28); l.position.set(0, -0.15 + i * 0.1, 0.02); paper.add(l); }
    const note = SPH(0.06, 0x1d1d28); note.position.set(0.08, 0.05, 0.03); paper.add(note);
    const gl = glowSprite(0xffe27a, 1.8); gl.position.y = 1.1; g.add(gl);
    animated.push(t => { paper.rotation.y = t * 1.2; paper.position.y = 1.1 + Math.sin(t * 2) * 0.12; });
    const it = {pos: pos.clone(), r: 2.2, label: 'Prendre la partition 🎼 (touche E)', action: () => {
      const ix = interactables.indexOf(it); if (ix >= 0) interactables.splice(ix, 1);
      if (g.parent) g.parent.remove(g); sparks(pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xffe27a, 14, 0.4); findSheet(k);
    }};
    interactables.push(it);
  }
  HOOK.world.push(id => { if (!S || !outdoorOk()) return; try { worldSheet(id); } catch (e) { console.warn('b075 partitions', e); } });

  /* ---------- jouer : il faut un piano, une guitare ou une flûte (module des instruments, S.fete.instr) ---------- */
  const MELO = ['piano', 'guitare', 'flute'], INS_ICO = {piano: '🎹 Piano', guitare: '🎸 Guitare', flute: '🪈 Flûte'};
  const myInstr = () => MELO.filter(k => S.fete && S.fete.instr && S.fete.instr[k]);
  function sound(ins, i) {
    try { if (!actx) audioInit(); } catch (e) { void e; }
    if (typeof actx === 'undefined' || !actx) return;
    const f = mtof(SCALE[i]);
    try {
      if (ins === 'guitare') { tone(f / 2, 0.9, {type: 'sawtooth', vol: 0.12, filter: 1500, attack: 0.003}); tone(f, 0.6, {type: 'triangle', vol: 0.08, attack: 0.003}); }
      else if (ins === 'flute') tone(f * 2, 0.7, {type: 'sine', vol: 0.16, attack: 0.06, rev: 0.4, detune: 6});
      else { tone(f, 1.2, {type: 'triangle', vol: 0.22, rev: 0.3}); tone(f * 2, 0.6, {type: 'sine', vol: 0.06}); }
    } catch (e) { void e; }
    try { dmgNum(player.pos, i % 2 ? '♪' : '♫', '#ffe27a', 2.6); } catch (e) { void e; }
    /* les joueurs autour entendent la note (même message que le module des instruments) */
    try { if (typeof mpFx === 'function') mpFx({k: 'fete_note', s: ['piano', 'guitare', 'flute', 'tambour'].indexOf(ins), n: i}); } catch (e) { void e; }
  }
  let PL = null;
  function playOpen(k, ins) {
    const s = sheetOf(k); if (!s || PL) return;
    closePanel(); mgOpen = true;
    const wrap = document.createElement('div'); wrap.id = 'b075_play';
    wrap.style.cssText = 'position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:30;max-width:calc(100% - 24px);touch-action:none';
    document.body.appendChild(wrap);
    PL = {k, s, ins, wrap, i: 0, miss: 0, timer: null}; draw();
  }
  function playClose() {
    if (!PL) return; if (PL.timer) clearTimeout(PL.timer); PL.wrap.remove(); PL = null; mgOpen = false; save();
  }
  function draw() {
    if (!PL) return; const {s, i} = PL;
    const seq = s.n.map((n, j) => `<span style="display:inline-block;min-width:34px;padding:3px 4px;margin:2px;border-radius:8px;border:2px solid var(--ink);background:${j < i ? '#c8f5d0' : j === i ? '#ffe27a' : '#fff'};font-weight:bold;font-size:12px">${NOTE_N[n]}<br><small>${n + 1}</small></span>`).join('');
    const keysH = SCALE.map((m, j) => `<button class="btn" data-n="${j}" style="min-width:52px;min-height:76px;padding:4px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;background:${PL.i < s.n.length && s.n[PL.i] === j ? '#fff3b0' : '#fff'};color:#1d2340"><b>${j + 1}</b><small style="font-size:10px">${NOTE_N[j]}</small></button>`).join('');
    const done = i >= s.n.length;
    PL.wrap.innerHTML = `<div class="card" style="padding:10px;display:flex;flex-direction:column;gap:8px;align-items:center"><div class="row" style="gap:6px;flex-wrap:wrap;justify-content:center"><b style="font-size:16px">🎼 ${esc(s.name)} · ${INS_ICO[PL.ins]}</b><button class="btn alt" style="padding:4px 10px" data-a="listen">👂 Écouter</button><button class="btn red" style="padding:4px 10px" data-a="close">Fermer (Échap)</button></div><div style="text-align:center;max-width:620px">${seq}</div>${done ? `<b>${PL.miss ? `Bravo ! (${PL.miss} fausse${PL.miss > 1 ? 's' : ''} note${PL.miss > 1 ? 's' : ''})` : '🌟 Sans fausse note !'}</b>` : '<small>Joue la note jaune : clique sur la touche ou appuie sur 1 à 8.</small>'}<div class="row" style="gap:4px;flex-wrap:wrap;justify-content:center">${keysH}</div></div>`;
    PL.wrap.querySelectorAll('[data-n]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); press(+b.dataset.n); }));
    PL.wrap.querySelector('[data-a="close"]').onclick = playClose;
    PL.wrap.querySelector('[data-a="listen"]').onclick = listen;
  }
  function listen() {
    if (!PL) return; if (PL.timer) clearTimeout(PL.timer);
    const notes = PL.s.n.slice(); let j = 0;
    const step = () => { if (!PL || j >= notes.length) return; sound(PL.ins, notes[j++]); PL.timer = setTimeout(step, 420); };
    step();
  }
  function press(n) {
    if (!PL || PL.i >= PL.s.n.length) { if (PL) sound(PL.ins, n); return; }
    sound(PL.ins, n);
    if (PL.s.n[PL.i] === n) PL.i++; else { PL.miss++; try { camShake = Math.max(camShake, 0.05); } catch (e) { void e; } }
    if (PL.i >= PL.s.n.length) finish();
    draw();
  }
  function finish() {
    const p = P(), k = PL.k, first = !p.played[k];
    p.played[k] = (p.played[k] || 0) + 1;
    if (first) { S.gold += PLAY_RW(); toast(`🎼 « ${PL.s.name} » jouée pour la première fois ! +${fmt(PLAY_RW())} $`, '#ffd84a'); sfx('level'); }
    if (!PL.miss && !p.perfect[k]) { p.perfect[k] = 1; S.gold += PERFECT_RW(); toast(`🌟 Sans fausse note ! +${fmt(PERFECT_RW())} $`, '#ffd84a'); }
    if (!p.all && SHEETS.every(s => p.perfect[s.k])) { p.all = 1; S.gold += ALL_RW; if (!p.titles['Virtuose']) { p.titles['Virtuose'] = 1; if (!S.title) S.title = 'Virtuose'; } toast(`🎼 Toutes les partitions sans fausse note ! +${fmt(ALL_RW)} $ · titre « Virtuose »`, '#ffd84a'); }
    hud(); save();
  }
  window.addEventListener('keydown', ev => {
    if (!PL) return;
    const k = (ev.key || '').toLowerCase();
    if (k === 'escape') playClose();
    else if (/^[1-8]$/.test(k)) { if (!ev.repeat) press(+k - 1); }
    else return;
    ev.preventDefault(); ev.stopImmediatePropagation();
  }, true);

  /* ---------- panneau ---------- */
  PANELS.b075 = {
    title: () => '🎼 Partitions',
    html: () => {
      const p = P(), mine = myInstr(), n = SHEETS.filter(s => p.got[s.k]).length;
      let h = `<div class="item"><b>Partitions trouvées : ${n} / ${SHEETS.length}</b><small>Des partitions qui brillent flottent dans certains mondes (toujours au même endroit). Approche-toi et appuie sur E pour les prendre, puis joue-les ici sur ton piano, ta guitare ou ta flûte. Première fois : ${fmt(PLAY_RW())} $ · sans fausse note : ${fmt(PERFECT_RW())} $ de plus.</small>${mine.length ? '' : '<small style="color:#c0392b">Il te faut un piano, une guitare ou une flûte : achète-en un avec /instruments.</small>'}</div><div class="bgrid">`;
      SHEETS.forEach(s => {
        const got = !!p.got[s.k], w = WORLDS[worldOf(s.k)];
        h += `<div class="item" style="gap:4px;padding:8px${got ? '' : ';opacity:.75'}"><b>🎼 ${got ? esc(s.name) : '???'}</b><small>${got ? `${s.n.length} notes${p.perfect[s.k] ? ' · 🌟 sans faute' : p.played[s.k] ? ' · ✓ jouée' : ''}` : `Cachée quelque part dans : ${esc(w ? w.name : '???')}`}</small>${got && mine.length ? `<div class="row" style="gap:4px;flex-wrap:wrap">${mine.map(i => `<button class="btn green" style="padding:3px 8px" data-act="b075_play" data-k="${s.k}" data-i="${i}">${INS_ICO[i]}</button>`).join('')}</div>` : ''}</div>`;
      });
      return h + '</div>';
    }
  };
  ACTS.b075_play = b => { if (!MELO.includes(b.dataset.i) || !myInstr().includes(b.dataset.i) || !P().got[b.dataset.k]) return; playOpen(b.dataset.k, b.dataset.i); };
  CMDS['/partitions'] = () => openPanel('b075');
  CMDS['/partitionsok'] = () => { if (!adminOk()) return; SHEETS.forEach(s => findSheet(s.k)); if (S.fete && S.fete.instr && !myInstr().length) S.fete.instr.piano = 1; save(); log('🎼 Toutes les partitions trouvées (test).', '#7ee0a1'); openPanel('b075'); };

  HELP_EXTRA.push('<div class="item"><b>🎼 Partitions</b><small>Des partitions brillantes sont cachées dans certains mondes. Appuie sur E pour les prendre, puis ouvre /partitions et joue-les note par note sur ton piano, ta guitare ou ta flûte (touches 1 à 8 ou clic). Le bouton « Écouter » te fait entendre la musique. Les joueurs autour de toi t’entendent !</small></div>');
  AIDE_EXTRA.push('🎼 Partitions (/partitions) : trouve les partitions cachées et joue-les sur tes instruments');
  ACT_INFO['/partitions'] = ['jeux', '🎼 Partitions', 'Trouve les partitions cachées dans les mondes, puis joue-les note par note sur ton piano, ta guitare ou ta flûte.'];
  ACTIVITIES.push(['🎼 Partitions', '/partitions']);
  CMD_EXTRA.push(['Partitions', '/partitions', false], ['Test : toutes les partitions', '/partitionsok', true]);
  GIFT_KINDS.b075 = {label: '🎼 Partition', max: 1, list: () => SHEETS.map(s => [s.k, s.name]), name: k => '🎼 ' + ((sheetOf(k) || {}).name || k), give: k => findSheet(k)};
})();
