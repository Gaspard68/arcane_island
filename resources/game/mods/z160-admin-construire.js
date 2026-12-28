/* ===== Commandes admin (3/4) : construire sur les îles (décors, personnages et monstres créés par un admin, avec une ou plusieurs fonctions) ===== */
(() => {
  'use strict';
  const K = K2, {item, btn, row} = K;
  const post = AX.post;
  const COLS = [['', 'Couleur normale'], ['16777215', '⚪ Blanc'], ['2235956', '⚫ Noir'], ['9079446', '🩶 Gris'], ['14693933', '🔴 Rouge'], ['16747069', '🟠 Orange'], ['16763187', '🟡 Jaune'], ['6274890', '🟢 Vert'], ['2063949', '🌲 Vert foncé'], ['6287615', '🩵 Bleu clair'], ['3837439', '🔵 Bleu'], ['11832575', '🟣 Violet'], ['16751296', '🩷 Rose'], ['9132587', '🟤 Marron'], ['16766026', '✨ Doré']];
  const HAIR = COLS.slice(1), SKIN = [['16111003', 'Claire'], ['14725248', 'Mate'], ['10183744', 'Brune'], ['6965804', 'Foncée'], ['10279813', '🟢 Verte'], ['10275066', '🔵 Bleue'], ['12228863', '🟣 Violette']];
  const num = v => (v === '' || v === undefined || v === null ? undefined : +v);
  const MER = 'k2_mer', wild = pnj => { if (pnj && worldId === MER) return true; /* sur la Grande Mer, on ne pose que des personnages (dans une barque) */ if (isBasePlace(worldId) || String(worldId).startsWith('k2') || !W || W.interior) { K.bad('Pas dans une maison ou un jeu : va sur une île'); return false; } return true; };

  /* =========================== les fonctions (30 et 31) =========================== */
  const games = () => { const bad = /^\/(touches|feux)$/; return Object.keys(ACT_INFO).filter(c => ACT_INFO[c][0] === 'jeux' && CMDS[c] && !bad.test(c)).map(c => [c, ACT_INFO[c][1]]).sort((a, b) => a[1].replace(/^\S+\s/, '').localeCompare(b[1].replace(/^\S+\s/, ''))); };
  const secs = l => l.map(n => [String(n), n < 60 ? `${n} secondes` : `${n / 60} minute${n > 60 ? 's' : ''}`]);
  const dur = (l, def, max) => ({l: 'Pendant', list: () => secs(l), def, free: {min: 1, max, unit: 'secondes'}});
  const gifts = () => [['or', '💰 De l’argent'], ['potion', 'Potions de soin'], ['mpotion', 'Potions de mana'], ['bois', 'Bois'], ['pierre', 'Pierre'], ['niveau', '⭐ Des niveaux']].concat(AX.loots().filter(([k]) => /^(ore|egg|weapon):/.test(k)).map(([k, n]) => [k.replace(':', '.'), n]), [['egg', 'Un œuf']]);
  /* chaque fonction : [nom, ses réglages]. Un réglage : {l: son nom, list: choix tout prêts, def, free: bornes si on peut écrire sa valeur}. Ils sont gardés ensemble : « or:12345:jour » */
  const FN = {
    parler: ['💬 Dire ses phrases', null],
    jeu: ['🎮 Ouvrir un mini-jeu', [{l: 'Lequel ?', list: games}]],
    geler: ['🧊 Geler le joueur', [dur([3, 5, 10, 20, 30], '5', 120)]],
    soigner: ['❤️ Soigner le joueur', [{l: 'Combien ?', list: () => [['100', 'Toute sa vie'], ['50', 'La moitié'], ['25', 'Un peu']], free: {min: 1, max: 100, unit: '% de sa vie'}}]],
    blesser: ['💥 Blesser le joueur', [{l: 'Combien ?', list: () => [['10', 'Un peu'], ['25', 'Moyen'], ['50', 'Beaucoup']], free: {min: 1, max: 100, unit: '% de sa vie'}}]],
    cadeau: ['🎁 Donner un cadeau', [{l: 'Quoi ?', list: gifts}, {l: 'Combien ?', list: () => [['1', '1'], ['5', '5'], ['20', '20'], ['500', '500'], ['5000', '5 000'], ['50000', '50 000']], def: '500', free: {min: 1, max: 10000000, unit: ''}}, {l: 'Quand ?', list: () => [['jour', 'Une fois par jour'], ['heure', 'Toutes les heures'], ['60', 'Toutes les minutes'], ['une', 'Une seule fois'], ['toujours', 'À chaque fois']], free: {min: 1, max: 604800, unit: 'secondes entre deux cadeaux'}}]],
    voyage: ['🌀 Envoyer sur une île', [{l: 'Laquelle ?', list: () => AX.worlds()}]],
    effet: ['✨ Changer le joueur', [{l: 'Comment ?', list: () => [['geant', '🦒 Il devient géant'], ['mini', '🐜 Il devient minuscule'], ['saut', '🦘 Il saute très haut'], ['danse', '💃 Il se met à danser']]}, dur([10, 30, 60, 300], '60', 600)]],
    vitesse: ['💨 Changer sa vitesse', [{l: 'Vitesse', list: () => [[1.6, 'Plus rapide'], [2.2, 'Très rapide'], [0.5, 'Plus lent']], free: {min: 0.2, max: 4, unit: '(1 = normale)'}}, dur([10, 30, 60], '30', 600)]],
    suivre: ['🐾 Suivre le joueur', [dur([10, 30, 60, 300], '60', 600)]],
    pousser: ['🌬️ Pousser le joueur au loin', [{l: 'Force', list: () => [['14', 'Un peu'], ['26', 'Fort'], ['45', 'Très fort']], def: '26', free: {min: 5, max: 80, unit: ''}}]]
  };
  const GIFT_MAX = {egg: 9, niveau: 100, weapon: 20};
  const EVERY = {heure: () => Math.floor(srvNow() / 3600000), une: () => 1};
  /* un cadeau : vrai si le joueur peut l'avoir maintenant (et c'est noté) */
  const droit = (id, k) => { if (k === 'toujours') return true; if (+k > 0) { const q = K.data('cadeauxAX', {}), t = srvNow(); if (t - (q[id] || 0) < k * 1000) return false; q[id] = t; return true; } if (!EVERY[k]) return K.daily('ax' + id, 1); const d = K.data('cadeauxAX', {}), n = EVERY[k](); if (d[id] === n) return false; d[id] = n; return true; };
  AX.FN = FN; AX.gifts = gifts; AX.droit = droit;
  const fx = {speed: 1, speedT: 0, jumpT: 0, size: 1, sizeT: 0};
  AX.fx = fx;
  HOOK.speed.push(() => (fx.speedT > 0 ? fx.speed : 1));
  let jy = 0;
  HOOK.tick.push(dt => {
    fx.speedT -= dt; fx.jumpT -= dt; fx.sizeT -= dt;
    if (fx.jumpT > 0 && player.vy > 0 && jy <= 0 && !player.soar && !player.swim) player.vy *= 1.7; jy = player.vy || 0;
    const want = fx.sizeT > 0 ? fx.size : 1; if (P && P.g && Math.abs((P.g.userData.axS || 1) - want) > 0.01) { const s = lerp(P.g.userData.axS || 1, want, Math.min(1, dt * 5)); P.g.userData.axS = Math.abs(s - want) < 0.03 ? want : s; P.g.scale.setScalar(P.g.userData.axS); }
  });
  /* o : {id, by, name, pos, say(text), follow(secs)} */
  AX.runFns = (o, data) => {
    const F = data.fns || [], fns = F.length ? F : data.lines && data.lines.length ? [{k: 'parler'}] : [];
    let wait = 0; const L = data.lines || [];
    fns.forEach(f => {
      const v = String(f.v || ''), R = v.split(':');
      if (f.k === 'parler' && L.length) { o.n = ((o.n === undefined ? -1 : o.n) + 1) % L.length; o.say(L[o.n]); wait = 1200; }
      else if (f.k === 'soigner') { const p = clamp(+v || 100, 1, 100) / 100; S.hp = Math.min(maxHp(), S.hp + maxHp() * p); S.mana = Math.min(maxMana(), S.mana + maxMana() * p); dmgNum(player.pos, '❤️', '#7ee0a1', 3); sfx('level', 0.3); }
      else if (f.k === 'blesser') { if (W && W.depart) dmgNum(player.pos, '💥', '#ff9a8b', 3); else hurtPlayer(maxHp() * clamp(+v || 10, 1, 100) / 100, {pos: o.pos}); }
      else if (f.k === 'geler') { const until = srvNow() + 1000 * clamp(+v || 5, 1, 120); if (!godOn()) window.adm124remote({k: 'freeze', until, reason: null, by: o.name}); }
      else if (f.k === 'vitesse') { fx.speed = clamp(+R[0] || 1.6, 0.2, 4); fx.speedT = clamp(+R[1] || 30, 1, 600); dmgNum(player.pos, fx.speed > 1 ? '💨' : '🐌', '#9fdcff', 3); }
      else if (f.k === 'pousser') { const F2 = clamp(+v || 26, 5, 80), a = Math.atan2(player.pos.x - o.pos.x, player.pos.z - o.pos.z); player.kbv = new THREE.Vector3(Math.sin(a) * F2, 0, Math.cos(a) * F2); player.vy = 9; puff(player.pos.x, player.pos.z, 0xffffff); }
      else if (f.k === 'effet') { const n = clamp(+R[1] || 60, 1, 600); if (R[0] === 'danse') { if (!player.riding) startEmote('dance'); } else if (R[0] === 'saut') { fx.jumpT = n; toast('🦘 Pendant un moment, tu sautes très haut', '#7ee0a1'); } else { fx.size = R[0] === 'mini' ? 0.4 : 2; fx.sizeT = n; sfx('level', 0.3); } }
      else if (f.k === 'suivre') { if (o.follow) o.follow(clamp(+v || 60, 1, 600)); }
      else if (f.k === 'cadeau') {
        if (!droit(o.id, R[2])) { toast(+R[2] > 0 ? `${o.name} t’a déjà donné son cadeau : reviens dans ${AX.duree(+R[2] - (srvNow() - K.data('cadeauxAX', {})[o.id]) / 1000)}` : R[2] === 'heure' ? `${o.name} t’a déjà donné son cadeau : reviens dans une heure` : R[2] === 'une' ? `${o.name} t’a déjà donné son cadeau` : `${o.name} t’a déjà donné son cadeau aujourd’hui`, '#c9bfff'); return; }
        const [k0, key] = (R[0] || 'or').split('.'), kind = k0 === 'bois' || k0 === 'pierre' ? 'res' : k0 === 'niveau' ? 'level' : k0, what = key || (kind === 'res' ? k0 : kind === 'egg' ? 'origine' : kind), n = clamp(Math.round(+R[1] || 1), 1, k0 === 'or' ? 1e7 : GIFT_MAX[k0] || 1000);
        if (k0 === 'or') S.gold += n; else mkGive(kind, what, 1, n);
        toast(`🎁 ${o.name} te donne : ${k0 === 'or' ? fmt(n) + ' $' : k0 === 'niveau' ? `${n} niveau${n > 1 ? 'x' : ''}` : `${n} × ${mkName(kind, what, 1)}`}`, '#ffd84a'); sfx('chest', 0.3); K.save();
      } else if (f.k === 'jeu' && /^\/[a-z0-9_-]+$/.test(v) && ACT_INFO[v]) setTimeout(() => { if (!mgOpen && !voyage && !panelOpen) runCommand(v); }, wait + 100);
      else if (f.k === 'voyage' && WORLDS[v]) setTimeout(() => { if (!mgOpen && !voyage) travel(v, 'center', '🌀 ' + WORLDS[v].name, null, 'portal'); }, wait + 100);
    });
  };
  AX.fnSet = {};
  const fnsHtml = () => {
    const f = AX.v.f || (AX.v.f = {parler: ''}), n = Object.keys(f).length;
    return `<div class="item"><b>⚙️ Ce qu’il fait (${n} sur 6)</b><small>Choisis une ou plusieurs fonctions : elles marchent toutes ensemble. « Autre… » te laisse écrire ce que tu veux.</small>${Object.entries(FN).map(([k, [l, opts]]) => { const on = f[k] !== undefined; const h = `<button class="btn ${on ? 'green' : 'alt'}" data-act="ax_fn" data-k="${k}" aria-pressed="${on}">${on ? '☑' : '☐'} ${l}</button>`; return row(h) + (on && opts ? row(opts.map((q, i) => {
      const part = () => String(f[k]).split(':'), set = v => { const P = part(); while (P.length < i) P.push(''); P[i] = String(v).replace(/:/g, ''); f[k] = P.join(':'); }, L = q.list(); if (!part()[i]) set(q.def || L[0][0]);
      const get = () => part()[i]; if (q.free) return AX.free('fn_' + k + i, q.l, L, q.def, Object.assign({get, set}, q.free));
      AX.fnSet[k + i] = set; return AX.lab(q.l, `<select aria-label="${esc(q.l)}" onchange="AX.fnSet['${k}${i}'](this.value)" style="min-height:40px;border:3px solid var(--ink);border-radius:10px;font:inherit;width:100%">${L.map(([a, b]) => `<option value="${esc(String(a))}"${String(a) === get() ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select>`);
    }).join('')) : ''); }).join('')}</div>`;
  };
  AX.formes = {phrases: () => linesHtml(), fonctions: () => fnsHtml(), lignes: () => linesOf(), fns: () => fnsOf(), HAIR, SKIN};
  ACTS.ax_fn = b => { const f = AX.v.f, k = b.dataset.k; if (f[k] !== undefined) delete f[k]; else if (Object.keys(f).length >= 6) { K.bad('6 fonctions au plus'); return; } else f[k] = ''; renderPanel(); };
  const fnsOf = () => Object.entries(AX.v.f || {}).map(([k, v]) => (v ? {k, v} : {k}));
  const nbL = () => { let n = AX.v.nl || 4; for (let i = n; i < 8; i++) if (AX.v['l' + i]) n = i + 1; return n; };
  ACTS.ax_phrase = () => { AX.v.nl = Math.min(8, nbL() + 1); renderPanel(); };
  const linesHtml = () => `<div class="item"><b>💬 Ses phrases</b>${row(Array.from({length: nbL()}, (_, i) => AX.in('l' + i, `Phrase ${i + 1}`, 'maxlength="160"')).join(''))}${nbL() < 8 ? row(btn('ax_phrase', '➕ Une phrase de plus', '', 'alt')) : ''}</div>`;
  const linesOf = () => [0, 1, 2, 3, 4, 5, 6, 7].map(i => String(AX.v['l' + i] || '').trim()).filter(Boolean);

  /* =========================== fabriquer ce qui est posé =========================== */
  const paint = (c, d) => (c === undefined || c === null || c === '' ? d : +c);
  const DEC = {
    arbre: ['🌳 Arbre', (g, c) => { const t = CYL(0.28, 0.38, 1.6, 0x8b5a2b, 7); t.position.y = 0.8; g.add(t); [[0, 2.5, 0, 1.3], [0.7, 2.1, 0.3, 0.8], [-0.6, 2.2, -0.3, 0.85]].forEach(([x, y, z, r]) => { const f = mesh(new THREE.IcosahedronGeometry(r, 1), paint(c, 0x4caf50)); f.position.set(x, y, z); g.add(f); }); return 0.6; }],
    sapin: ['🌲 Sapin', (g, c) => { const t = CYL(0.25, 0.34, 1.2, 0x7a4a26, 7); t.position.y = 0.6; g.add(t); for (let i = 0; i < 3; i++) { const k = mesh(new THREE.ConeGeometry(1.5 - i * 0.36, 1.5, 9), paint(c, 0x2f7d3f)); k.position.y = 1.7 + i * 0.85; g.add(k); } return 0.6; }],
    banc: ['🪑 Banc', (g, c) => { const col = paint(c, 0xa8703a); [0, 0.32].forEach(z => { const p = B(2.2, 0.12, 0.28, col); p.position.set(0, 0.62, z - 0.12); g.add(p); }); [0.95, 1.25].forEach(y => { const p = B(2.2, 0.22, 0.1, col); p.position.set(0, y, -0.36); g.add(p); }); [-0.9, 0.9].forEach(x => { const p = B(0.14, 0.62, 0.6, 0x3d4252); p.position.set(x, 0.31, 0); g.add(p); const q = B(0.12, 0.85, 0.12, 0x3d4252); q.position.set(x, 0.95, -0.42); g.add(q); }); return 0.9; }],
    lampe: ['💡 Lampadaire', (g, c) => { const col = paint(c, 0xffe27a), p = CYL(0.09, 0.14, 3.4, 0x3d4252, 8); p.position.y = 1.7; g.add(p); const b = CYL(0.3, 0.36, 0.3, 0x3d4252, 8); b.position.y = 0.15; g.add(b); const l = SPH(0.34, col, {basic: true}, 12, 10); l.position.y = 3.6; g.add(l); const h = CYL(0.1, 0.42, 0.24, 0x3d4252, 8); h.position.y = 3.98; g.add(h); const s = glowSprite(col, 4.6); s.position.y = 3.6; g.add(s); animated.push(() => { s.material.opacity = 0.25 + nightAmount * 0.65; }); return 0.35; }],
    statue: ['🗿 Statue', (g, c) => { const col = paint(c, 0xb9bcc9), b = B(1.7, 0.6, 1.7, 0x8a8f9f); b.position.y = 0.3; g.add(b); const h = makeHumanoid({skin: col, shirt: col, pants: col, hair: col, eyes: 0x6d7080}); h.g.position.y = 0.6; h.g.userData.isHuman = false; h.armR.rotation.x = -2.7; h.g.scale.setScalar(1.05); g.add(h.g); const sw = B(0.12, 1.3, 0.12, col); sw.position.y = -0.7; h.hand.add(sw); return 1; }],
    panneau: ['🪧 Panneau avec ton texte', (g, c, d) => { const p = CYL(0.1, 0.12, 1.7, 0x7a4a26, 7); p.position.y = 0.85; g.add(p); const b = B(2.4, 1.2, 0.14, paint(c, 0xb07a3e)); b.position.y = 1.9; g.add(b); const m = K.canvasMesh(2.2, 1.02, 440, 204), x = m.g; x.fillStyle = '#f6e7c2'; x.fillRect(0, 0, 440, 204); x.fillStyle = '#3a2412'; x.textAlign = 'center'; const words = String(d.text || d.name || '…').split(/\s+/); let size = 46, L; for (; size > 18; size -= 4) { x.font = `800 ${size}px system-ui,sans-serif`; L = ['']; words.forEach(w => { const t = (L[L.length - 1] + ' ' + w).trim(); if (x.measureText(t).width > 410 && L[L.length - 1]) L.push(w); else L[L.length - 1] = t; }); if (L.length * size * 1.15 < 190 && L.every(t => x.measureText(t).width < 420)) break; } L.forEach((t, i) => x.fillText(t, 220, 102 + (i - (L.length - 1) / 2) * size * 1.15 + size * 0.34)); m.tex.needsUpdate = true; m.mesh.position.set(0, 1.9, 0.08); g.add(m.mesh); return 0.5; }],
    fontaine: ['⛲ Fontaine', (g, c) => { const col = paint(c, 0xc9ccd6), a = CYL(1.8, 1.9, 0.6, col, 18); a.position.y = 0.3; g.add(a); const w = CYL(1.6, 1.6, 0.06, 0x5fc8e6, 18, {transparent: true, opacity: 0.85}); w.position.y = 0.61; g.add(w); const p = CYL(0.22, 0.32, 1.5, col, 10); p.position.y = 1.2; g.add(p); const u = CYL(0.8, 0.35, 0.3, col, 14); u.position.y = 1.9; g.add(u); const dr = []; for (let i = 0; i < 10; i++) { const q = SPH(0.09, 0x9fe6ff, {basic: true}, 6, 5); g.add(q); dr.push(q); } animated.push(t => dr.forEach((q, i) => { const k = (t * 0.8 + i / 10) % 1, an = i * 0.63 * 3; q.position.set(Math.cos(an) * k * 1.3, 2.1 + 1.6 * k - 3.1 * k * k, Math.sin(an) * k * 1.3); })); return 1.9; }],
    fleurs: ['🌷 Massif de fleurs', (g, c) => { const C = c ? [+c] : [0xff7aa8, 0xffd84a, 0xffffff, 0xb48cff, 0xff8a3d]; for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 0.28 * Math.sqrt(i), x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.4 + (i % 4) * 0.1; const s = CYL(0.03, 0.03, h, 0x3f9a45, 5); s.position.set(x, h / 2, z); g.add(s); const f = mesh(new THREE.DodecahedronGeometry(0.15, 0), C[i % C.length]); f.position.set(x, h, z); g.add(f); } return 0; }],
    feu: ['🔥 Feu de camp', (g, c) => { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, r = mesh(new THREE.DodecahedronGeometry(0.2, 0), 0x8a8f9f); r.position.set(Math.cos(a) * 0.75, 0.12, Math.sin(a) * 0.75); g.add(r); } for (let i = 0; i < 4; i++) { const l = CYL(0.09, 0.09, 1.1, 0x6b4a2e, 6); l.rotation.set(1.25, i * 0.8, 0); l.position.y = 0.22; g.add(l); } const F = [0xff7a1a, paint(c, 0xffb03a), 0xffe27a].map((k, i) => { const f = mesh(new THREE.ConeGeometry(0.42 - i * 0.12, 1.1 - i * 0.25, 7), k, {basic: true}); f.position.y = 0.6 - i * 0.05; f.castShadow = false; g.add(f); return f; }); const s = glowSprite(0xff9a4a, 3.4); s.position.y = 0.7; g.add(s); animated.push(t => { F.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * (9 + i * 3)) * 0.18; f.rotation.y = t * (1 + i); }); s.material.opacity = 0.5 + Math.sin(t * 11) * 0.12; }); return 0.8; }],
    barriere: ['🚧 Barrière', (g, c) => { const col = paint(c, 0xa8703a); [-1.2, 0, 1.2].forEach(x => { const p = B(0.18, 1.1, 0.18, col); p.position.set(x, 0.55, 0); g.add(p); }); [0.45, 0.85].forEach(y => { const p = B(2.8, 0.14, 0.1, col); p.position.set(0, y, 0.08); g.add(p); }); return 0.9; }],
    rocher: ['🪨 Rocher', (g, c) => { [[0, 0.5, 0, 1], [0.9, 0.3, 0.3, 0.55], [-0.7, 0.25, 0.5, 0.45]].forEach(([x, y, z, r], i) => { const m = mesh(new THREE.DodecahedronGeometry(r, 0), paint(c, 0x9aa0ad)); m.position.set(x, y, z); m.rotation.set(i, i * 2, 0); g.add(m); }); return 1.1; }],
    tente: ['⛺ Tente', (g, c) => { const col = paint(c, 0xe2574c), m = mesh(new THREE.CylinderGeometry(0.01, 2, 2.2, 4, 1), col); m.rotation.y = Math.PI / 4; m.position.y = 1.1; g.add(m); const o = mesh(new THREE.CylinderGeometry(0.01, 0.75, 1.5, 3, 1), 0x2a2030); o.position.set(0, 0.72, 0.86); o.scale.z = 0.35; g.add(o); return 1.5; }],
    arche: ['🎈 Arche de ballons', (g, c) => { const C = c ? [+c, 0xffffff] : [0xff5f6d, 0xffc933, 0x5fc8e6, 0xb48cff, 0x7ee0a1]; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI, b = SPH(0.36, C[i % C.length], undefined, 10, 8); b.position.set(Math.cos(a) * 2.3, Math.sin(a) * 3.2 + 0.3, (i % 2) * 0.16); b.scale.y = 1.15; g.add(b); } return 0; }],
    bonhomme: ['⛄ Bonhomme de neige', (g, c) => { [[0.55, 0.75], [1.5, 0.52], [2.2, 0.36]].forEach(([y, r]) => { const s = SPH(r, 0xfafcff, undefined, 14, 10); s.position.y = y; g.add(s); }); const n = mesh(new THREE.ConeGeometry(0.08, 0.45, 6), 0xff8a3d); n.rotation.x = Math.PI / 2; n.position.set(0, 2.2, 0.5); g.add(n); [-0.12, 0.12].forEach(x => { const e = SPH(0.05, 0x1b1b2a); e.position.set(x, 2.32, 0.32); g.add(e); }); const h = CYL(0.27, 0.27, 0.4, paint(c, 0x2a2a3a), 12); h.position.y = 2.68; g.add(h); const br = CYL(0.45, 0.45, 0.06, paint(c, 0x2a2a3a), 12); br.position.y = 2.48; g.add(br); return 0.7; }]
  };
  const ON = {world: null, ids: new Map(), seq: 0}; /* id → {obj, remove()} */
  const off = (arr, x) => { const i = arr.indexOf(x); if (i >= 0) arr.splice(i, 1); };
  const speakTo = (obj, y, name) => text => { AX.sayBubble(obj, y, text, 6); log(`${name} : ${text}`, '#fff3b0'); };
  const makeDecor = t => {
    const d = t.data, k = DEC[d.type]; if (!k) return null; const g = new THREE.Group(), s = d.size || 1, a0 = animated.length, r = k[1](g, d.color === undefined ? '' : d.color, d); if (window.nxArbres && (d.type === 'arbre' || d.type === 'sapin')) window.nxArbres.habille(g); g.position.set(t.x, groundAt(t.x, t.z), t.z); g.rotation.y = t.rot || 0; g.scale.setScalar(s); worldGroup.add(g);
    const an = animated.slice(a0), tr = t.rot || 0, cols = (r && r.l ? r.l : r ? [[0, 0, r.r || r]] : []).map(([x, z, q]) => ({x: t.x + (x * Math.cos(tr) + z * Math.sin(tr)) * s, z: t.z + (z * Math.cos(tr) - x * Math.sin(tr)) * s, r: q * s})); if (r && r.top) cols[0].top = groundAt(t.x, t.z) + r.top * s; colliders.push(...cols); let it = null;
    if (d.type === 'banc') { it = {pos: new THREE.Vector3(t.x, 0, t.z), r: 2.4 * Math.max(1, s), label: 'S’asseoir', action: () => sitAt(t.x, t.z, t.rot || 0, 0.3 * s)}; interactables.push(it); }
    return {remove() { worldGroup.remove(g); an.forEach(f => off(animated, f)); cols.forEach(c => off(colliders, c)); if (it) off(interactables, it); }};
  };
  const makePnj = t => {
    const d = t.data, L = d.look || {}, h = makeHumanoid({skin: L.skin || 0xf5d59b, shirt: L.shirt || 0x3a8dff, pants: L.pants || 0x2e3561, hair: L.hair, hat: L.hat}), g = h.g, s = d.size || 1, name = d.name || 'Personnage';
    g.position.set(t.x, groundAt(t.x, t.z), t.z); g.rotation.y = t.rot || 0; g.scale.setScalar(s); g.userData.npcName = name; NPC_HUM.set(g, h); worldGroup.add(g);
    const col = {x: t.x, z: t.z, r: 0.6 * s}; colliders.push(col); const lb = addLabel(g, 3.4, esc(name), 'npc'), o = {id: t.id, name, pos: g.position, say: speakTo(g, 4.8, name), until: 0, follow(n) { o.until = performance.now() + n * 1000; }}; let near = false, cd = 0;
    const act = () => { cd = performance.now() + 3000; g.rotation.y = Math.atan2(player.pos.x - g.position.x, player.pos.z - g.position.z); AX.runFns(o, d); };
    const it = {pos: g.position.clone().setY(0), r: 2.6 + s * 0.6, label: `Parler à ${name}`, action: act}; interactables.push(it);
    const an = tm => {
      const dx = player.pos.x - g.position.x, dz = player.pos.z - g.position.z, dd = Math.hypot(dx, dz), run = o.until > performance.now(), hx = t.x - g.position.x, hz = t.z - g.position.z, back = !run && Math.hypot(hx, hz) > 0.3; let mv = 0;
      if (run && dd > 2.6) { const st = Math.min(0.16, dd * 0.03); g.position.x += dx / dd * st; g.position.z += dz / dd * st; g.rotation.y = Math.atan2(dx, dz); mv = 1; } else if (back) { const q = Math.hypot(hx, hz), st = Math.min(q, 0.07); g.position.x += hx / q * st; g.position.z += hz / q * st; g.rotation.y = Math.atan2(hx, hz); mv = 1; } else if (dd < 4) g.rotation.y = Math.atan2(dx, dz);
      if (mv) { g.position.y = groundAt(g.position.x, g.position.z); it.pos.set(g.position.x, 0, g.position.z); col.x = g.position.x; col.z = g.position.z; col.r = run ? 0 : 0.6 * s; } walkAnim(h, tm, mv); if (!mv) h.armL.rotation.z = Math.sin(tm * 2 + t.z) * 0.08;
      const n = dd < 3.5; if (d.when === 'approche' && n && !near && performance.now() > cd + 5000 && !mgOpen && !panelOpen) act(); near = n;
    };
    animated.push(an);
    return {remove() { worldGroup.remove(g); off(colliders, col); off(interactables, it); off(labels, lb); lb.el.remove(); off(animated, an); }};
  };
  /* une île sans niveau (île principale, village, commerce…) : le monstre prend le niveau de son monde à lui, sinon il n'était créé qu'à moitié (ni nom, ni vie, ni mouvement) */
  const nivOf = (d, kind) => (d.level ? [d.level, d.level] : W.lvl || homeLvl(kind));
  const auNiv = (l, f) => { const k = W.lvl; W.lvl = l; try { return f(); } finally { if (k === undefined) delete W.lvl; else W.lvl = k; } };
  const makeMon = t => {
    const d = t.data, b = ENEMIES[d.base]; if (!b || !W) return null; const key = 'ax_monstre', s = clamp(d.size || 1, 0.3, 6), def = Object.assign({}, b, {baseDef: b.baseDef || b, name: d.name || b.name, size: b.size * s, h: (b.h || 2) * s, speed: b.speed * (d.speed || 1), boss: false, miniboss: false, ax: 1}, d.color !== undefined && d.color !== null ? {color: d.color} : {}, d.color2 !== undefined && d.color2 !== null ? {accent: d.color2} : {});
    let e; ENEMIES[key] = def; try { auNiv(nivOf(d, d.base), () => spawnEnemy(key, false, Math.random)); e = enemies[enemies.length - 1]; } finally { delete ENEMIES[key]; }
    e.kind = d.base; e.ax = t; e.axFn = {id: t.id, name: def.name, pos: e.pos, say: speakTo(e.g, def.h + 1.4, def.name), follow(n) { e.axSuit = performance.now() + n * 1000; }}; e.pos.set(t.x, hAt(t.x, t.z), t.z); e.home.copy(e.pos); e.wander.copy(e.pos); if (d.level) resetEnemy(e); else power(e); updateEnemyLabel(e);
    return {e, remove() { const i = enemies.indexOf(e); if (i >= 0) enemies.splice(i, 1); worldGroup.remove(e.g); if (e.label) { off(labels, e.label); e.label.el.remove(); } }};
  };
  /* les types de monstres du jeu : [nom, ce qui change]. La vie, les dégâts et le niveau écrits par l'admin passent toujours avant ceux du type */
  const TYPES = {
    dore: ['✨ Doré', 'Il brille. Il laisse beaucoup d’argent et des potions, et il compte dans le carnet doré.'],
    nocturne: ['🌙 Nocturne', 'Aura violette, récompenses ×3. Il reste aussi le jour, et il compte dans le carnet de la nuit.'],
    ombre: ['🌑 Ombre', 'Tout sombre avec une lueur violette, comme pendant une éclipse. Récompenses ×2.'],
    paisible: ['🐾 Paisible', 'Il n’attaque jamais. Si c’est un animal, on peut lui faire un câlin pour l’apprivoiser.'],
    malin: ['🦊 Malin', 'Quand il a peu de vie, il s’enfuit et appelle 1 ou 2 renforts.'],
    rapide: ['⭐ Élite rapide', 'Il court beaucoup plus vite. Récompenses ×3.'],
    explosif: ['⭐ Élite explosif', 'Il explose quand il est battu. Récompenses ×3.'],
    regen: ['⭐ Élite qui se soigne', 'Il regagne de la vie tout seul. Récompenses ×3.'],
    invisible: ['⭐ Élite invisible', 'On le voit à peine. Récompenses ×3.'],
    blinde: ['⭐ Élite blindé', 'Les coups lui font moins mal. Récompenses ×3.']
  };
  const ELITE = ['rapide', 'explosif', 'regen', 'invisible', 'blinde'];
  AX.TYPES = TYPES;
  /* un monstre peut avoir plusieurs types (doré et paisible…), mais un seul pouvoir d'élite ; « variant » : les monstres posés en 2.277, avec un seul type */
  AX.typesDe = d => { const l = (d.variants || (d.variant ? [d.variant] : [])).filter(k => TYPES[k]), e = l.find(k => ELITE.includes(k)); return l.filter(k => !ELITE.includes(k) || k === e); };
  AX.typesHtml = () => { const l = AX.v.types || (AX.v.types = []); return `<div><small>Ses types (tu peux en choisir plusieurs, avec un seul élite)</small>${row(Object.entries(TYPES).map(([k, t]) => `<button class="btn ${l.includes(k) ? 'green' : 'alt'}" data-act="ax_type" data-k="${k}" aria-pressed="${l.includes(k)}">${t[0]}</button>`).join(''))}${l.map(k => `<div><small>${TYPES[k][0]} : ${TYPES[k][1]}</small></div>`).join('')}</div>`; };
  ACTS.ax_type = b => { const k = b.dataset.k, l = AX.v.types || []; AX.v.types = l.includes(k) ? l.filter(x => x !== k) : l.filter(x => !ELITE.includes(k) || !ELITE.includes(x)).concat(k); renderPanel(); };
  AX.typeNom = (d, n) => { const l = AX.typesDe(d); return l.length ? `${n} (${l.map(k => TYPES[k][0]).join(', ')})` : n; };
  const elite = (e, k) => { const E = window.cbElite; if (e.elite) E.un(e); E.make(e, k); };
  /* à chaque apparition (et chaque retour) : l'aspect une seule fois, la force à chaque fois. L'ordre compte : les couleurs d'ombre, puis l'or, puis l'élite (qu'on enlève en premier) */
  const type = e => {
    const l = AX.typesDe(e.ax.data), a = k => l.includes(k), fois = (v, d) => { e.maxHp = Math.round(e.maxHp * v); e.hp = e.maxHp; e.dmg = Math.round(e.dmg * d); }; if (!l.length) return;
    if (a('paisible')) e.tame = true;
    if (a('ombre')) { if (!e.b084) { e.b084 = true; e.def = Object.assign({}, e.def, {name: '🌑 Ombre ' + e.def.name}); window.b084Ombre.eyes(e); } window.b084Ombre.darken(e); fois(1.3, 1.1); }
    if (a('nocturne')) { if (!e.nuit) { window.c2NightMake(e); e.nuitAdm = true; e.spawned = false; /* il revient après sa mort */ } else { fois(2, 1.3); e.level += 3; } }
    if (a('malin')) window.b005Malin(e);
    if (a('dore')) { if (e.gold == null) specGold(e); else fois(2, 1); }
    const p = l.find(k => ELITE.includes(k)); if (p) elite(e, p);
    if (e.ax.data.level) e.level = e.ax.data.level;
  };
  /* un élite doré qui meurt perd son or avant son pouvoir : l'élite doit alors rendre les vraies couleurs, pas celles de l'or */
  const ge0 = goldEnd; goldEnd = function (e) { if (e.ax && e.goldFx && e.eliteMats) { const vrai = new Map(e.goldFx.pairs.map(([o, m]) => [o, m])); e.eliteMats = e.eliteMats.map(([o, m]) => [o, vrai.get(o) || m]); e.eliteMatsList = e.matsBefore; } return ge0.apply(this, arguments); };
  /* le vrai modèle 3D peut arriver après le monstre : il prend lui aussi l'aspect de son type (le doré le fait déjà tout seul) */
  HOOK.enemyTick.push(e => {
    if (!e.ax || e.dead) return; if (e.b084) window.b084Ombre.darken(e);
    if (e.elite === 'invisible' && e.eliteMats && e.eliteMats.length) { let o = e.eliteMats[0][0]; while (o && o !== e.g) o = o.parent; if (!o) { const h = [e.hp, e.maxHp]; elite(e, 'invisible'); [e.hp, e.maxHp] = h; updateEnemyLabel(e); } }
  });
  function power(e) { const d = e.ax.data; type(e); if (d.hp) { e.maxHp = d.hp; e.hp = d.hp; } if (d.dmg !== undefined && d.dmg !== null) e.dmg = d.dmg; }
  const re0 = resetEnemy; resetEnemy = function (e) { if (!e.ax) { re0(e); return; } e.tame = false; /* paisible : il garde le niveau choisi, pas le niveau 5 */ auNiv(nivOf(e.ax.data, e.kind), () => re0(e)); power(e); };

  /* les monstres créés : calmes, fonctions, butin, retour au même endroit */
  const touche = src => { if (src && src.ax && (src.ax.data.when || 'toucher') === 'toucher' && (src.axCd || 0) < performance.now()) { src.axCd = performance.now() + 8000; setTimeout(() => { if (S.hp > 0) AX.runFns(src.axFn, src.ax.data); }, 50); } };
  AX.touche = touche;
  HOOK.enemyTick.push(e => {
    if (!e.ax) return; const d = e.ax.data, q = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z), libre = !mgOpen && !panelOpen; if (d.calm) e.aggro = false;
    if (e.axSuit > performance.now() && !e.aggro) { const loin = q > 2.2 + 0.6 * e.def.size; e.wander.copy(loin ? player.pos : e.pos); e.wanderT = 1; } /* fonction « Suivre le joueur » */
    if (!d.fns || !d.fns.length) return;
    if ((d.calm || e.tame) && libre && q < 1.8 + 0.6 * e.def.size) touche(e); /* un monstre calme n'attaque pas : le toucher suffit */
    if (d.when !== 'approche') return; const n = q < 5; if (n && !e.axNear && (e.axCd || 0) < performance.now() && libre) { e.axCd = performance.now() + 20000; AX.runFns(e.axFn, d); } e.axNear = n;
  });
  HOOK.hurt.push((dmg, src) => { touche(src); return 1; });
  HOOK.kill.push(e => {
    if (!e.ax) return; const d = e.ax.data; if (d.gold) { S.gold += d.gold; dmgNum(e.pos, `+${fmt(d.gold)} $`, '#ffd84a', 3.4); }
    if (d.item && Math.random() * 100 < d.item.pct) { mkGive(d.item.kind, d.item.key, 1, d.item.qty); toast(`🎁 ${e.def.name} a laissé : ${d.item.qty} × ${mkName(d.item.kind, d.item.key, 1)}`, '#ffd84a'); sfx('item', 0.2); }
    if (d.when === 'mort') setTimeout(() => AX.runFns(e.axFn, d), 700);
  });
  HOOK.tick.push(dt => { for (const e of enemies) { if (!e.ax || !e.dead) continue; if (e.respawn < 1e8) { const q = e.ax.data.delay; e.axBack = q === 0 ? null : q || 45; /* 0 : jamais */ e.respawn = 1e9; } if (e.axBack > 0) { e.axBack -= dt; if (e.axBack <= 0 && e.deathT > 0) e.axBack = 1e-6; /* il finit d'abord de tomber */ if (e.axBack <= 0) { e.pos.set(e.ax.x, hAt(e.ax.x, e.ax.z), e.ax.z); e.home.copy(e.pos); e.wander.copy(e.pos); resetEnemy(e); e.label.el.style.display = ''; updateEnemyLabel(e); puff(e.pos.x, e.pos.z, 0xc9bfff); } } } });

  AX.make = {decor: makeDecor, pnj: makePnj, monstre: makeMon}; AX.DEC = DEC; AX.COLS = COLS; /* z188 en ajoute d'autres */

  /* lire et dessiner ce qui est posé sur cette île */
  let sig = null, list = [], loading = false, encore = false;
  const load = async () => {
    if (!W || voyage || isBasePlace(worldId) || String(worldId).startsWith('k2') && worldId !== MER || W.interior) return; if (loading) { encore = true; return; } loading = true; encore = false;
    const w = worldId, g = worldGroup; let r; try { r = await api('GET', `/monde/${encodeURIComponent(w)}/choses`); } catch (e) { r = null; } loading = false; if (encore) { load(); return; } /* quelque chose a été posé ou enlevé pendant la lecture */
    if (worldGroup !== g || w !== worldId) { sig = null; return; } if (!r || !r.ok) { sig = null; return; }
    if (ON.world !== g) { ON.world = g; ON.ids.clear(); } list = r.data.things; const keep = new Set(list.map(t => t.id));
    ON.ids.forEach((o, id) => { if (!keep.has(id)) { if (o) o.remove(); ON.ids.delete(id); } });
    for (const t of list) if (!ON.ids.has(t.id)) { let o = null; const avant = new Set(worldGroup.children); try { o = AX.make[t.kind] ? AX.make[t.kind](t) : null; } catch (e) { console.warn('ax chose', e); worldGroup.children.filter(m => !avant.has(m)).forEach(m => worldGroup.remove(m)); /* jamais de statue impossible à enlever */ } ON.ids.set(t.id, o); }
    K.refresh('ax_build'); K.refresh('ax_npcs'); K.refresh('ax_mons');
  };
  AX.things = () => list; AX.reload = load; /* fabriquer de nouveau ce qui dépend d'une création qui vient de changer */ AX.refaire = f => { let n = 0; ON.ids.forEach((o, id) => { const t = list.find(q => q.id === id); if (t && f(t)) { if (o) o.remove(); ON.ids.delete(id); n++; } }); if (n) load(); };
  const check = st => { const s = `${st.things}|${worldId}`; if (s === sig && ON.world === worldGroup) return; if (String(st.things).startsWith('0') && !ON.ids.size) { sig = s; list = []; ON.world = worldGroup; return; } sig = s; load(); };
  AX.on.push(check); HOOK.world.push(() => { sig = null; setTimeout(() => { if (AX.st) check(AX.st); }, 900); }); HOOK.tick.push(() => { if (AX.st && !voyage && sig === null && !loading && time % 3 < 0.05) check(AX.st); });

  /* =========================== les trois fenêtres =========================== */
  const put = async (kind, data, label) => {
    const v = AX.v, [fx, fz] = spawnFront(kind === 'pnj' && inSea(player.pos.x, player.pos.z) ? 7 : 4, kind === 'pnj'), at = v.id ? {x: v.px, z: v.pz} : {x: fx, z: fz}, rot = v.id && !v.turn ? v.pr : Math.atan2(player.pos.x - at.x, player.pos.z - at.z);
    const body = {world: worldId, kind, x: +(+at.x).toFixed(2), z: +(+at.z).toFixed(2), rot: +rot.toFixed(2), data}; const d = await post('/choses' + (v.id ? '/' + v.id : ''), body); if (!d) return false;
    if (!v.id) AX.did(label, async () => { const r = await post(`/choses/${d.id}/enlever`, {}); AX.poll(); return r; });
    AX.last = {kind, data}; K.ok(v.id ? '✅ Changé pour tout le monde' : `${label} : tout le monde le voit`); await AX.poll(); sfx('item', 0.3); return true;
  };
  AX.put = put; AX.wild = wild;
  const near = kind => list.filter(t => t.kind === kind).map(t => [t, Math.hypot(t.x - player.pos.x, t.z - player.pos.z)]).sort((a, b) => a[1] - b[1]);
  const mineHtml = (kind, nameOf) => { const L = near(kind); return `<div class="item"><b>Déjà sur cette île : ${L.length}</b>${L.slice(0, 20).map(([t, d]) => row(`<small style="flex:1;min-width:120px">${esc(nameOf(t.data))} · à ${Math.round(d)} pas · ${esc(t.by)}</small>` + (kind === 'decor' ? '' : btn('ax_edit', '✏️ Modifier', ` data-k="${t.id}"`, 'alt')) + btn('ax_del', '🗑️ Enlever', ` data-k="${t.id}"`, 'red'))).join('') || '<small>Rien pour l’instant.</small>'}</div>`; };
  ACTS.ax_del = async b => { const t = list.find(x => x.id === +b.dataset.k); if (!t) return; if (await post(`/choses/${t.id}/enlever`, {})) { AX.did('Enlevé : ' + (t.data.name || (DEC[t.data.type] || [''])[0] || 'chose'), async () => { const r = await post('/choses', {world: worldId, kind: t.kind, x: t.x, z: t.z, rot: t.rot, data: t.data}); AX.poll(); return r; }); await AX.poll(); if (panelOpen) renderPanel(); } };
  AX.size = () => AX.free('size', 'Taille', SIZE, '1', {min: 0.3, max: 6, unit: '(1 = normale)'}); AX.color = (key, l, list, def) => AX.free(key, l, list, def, {color: true});
  AX.vitesse = () => AX.free('speed', 'Vitesse', [[0.5, 'Lent'], ['1', 'Normal'], [1.6, 'Rapide'], [2.5, 'Très rapide']], '1', {min: 0, max: 4, unit: '(1 = normale)'});
  AX.chance = () => AX.free('pct', 'Chance', [['5', '5 %'], ['20', '20 %'], ['50', '50 %'], ['100', 'À chaque fois']], '20', {min: 1, max: 100, unit: '%'});
  AX.near = near; AX.mineHtml = mineHtml; AX.loots = () => loots();
  const SIZE = [[0.5, 'Petit'], ['1', 'Normal'], [1.5, 'Grand'], [2.5, 'Très grand'], ['4', 'Géant']];

  PANELS.ax_build = {title: () => '🌳 Poser des décors', html: () => `<div class="item">${row(AX.sel('type', 'Quoi ?', Object.entries(DEC).map(([k, d]) => [k, d[0]]), 'arbre', true) + AX.size() + AX.color('color', 'Couleur', COLS))}${AX.v.type === 'panneau' ? row(AX.in('text', 'Le texte du panneau', 'maxlength="120"')) : ''}${row(btn('ax_put', '✅ Poser devant moi', '', 'green'))}<small>Il se tourne vers toi. Tous les joueurs le voient, et il reste jusqu’à ce qu’un admin l’enlève.</small></div>` + mineHtml('decor', d => (DEC[d.type] || ['?'])[0] + (d.text ? ` « ${d.text} »` : ''))};
  ACTS.ax_put = async b => { const v = AX.v; if (v.type === 'panneau' && !String(v.text || '').trim()) { K.bad('Écris le texte du panneau'); return; } const data = {type: v.type, size: +v.size}; if (v.color) data.color = +v.color; if (v.type === 'panneau') data.text = v.text.trim(); b.disabled = true; if (await put('decor', data, DEC[v.type][0])) closePanel(); else b.disabled = false; };
  AX.cmd('/poser', '🌳 Poser des décors', 'Pose des arbres, bancs, lampadaires, statues, panneaux avec ton texte, fontaines, tentes… Tout le monde les voit, et tu peux les enlever.', () => { if (wild()) { AX.open('ax_build'); AX.poll(); } }, 'Construire');

  const WHEN = {pnj: [['parler', 'Quand on lui parle'], ['approche', 'Dès qu’on s’approche']], monstre: [['toucher', 'Quand il touche un joueur'], ['approche', 'Dès qu’on s’approche'], ['mort', 'Quand il est battu']]};
  PANELS.ax_npcs = {title: () => (AX.v.id ? '✏️ Modifier le personnage' : '🧑 Créer un personnage'), html: () => `<div class="item"><b>Son apparence</b>${row(AX.in('name', 'Son nom', 'maxlength="30" placeholder="Capitaine Moustache"') + AX.size())}${row(AX.color('skin', 'Peau', SKIN) + AX.color('shirt', 'Haut', HAIR, '3837439') + AX.color('pants', 'Pantalon', HAIR, '2235956') + AX.color('hair', 'Cheveux', [['', 'Aucun']].concat(HAIR), '9132587') + AX.color('hat', 'Chapeau', [['', 'Aucun']].concat(HAIR)))}</div>` + linesHtml() + fnsHtml() + `<div class="item">${row(AX.sel('when', 'Quand le fait-il ?', WHEN.pnj))}${row(btn('ax_mkpnj', AX.v.id ? '✅ Enregistrer' : '✅ Le créer devant moi', '', 'green') + (AX.v.id ? btn('ax_new', '➕ Nouveau', ' data-k="ax_npcs"', 'alt') : ''))}</div>` + mineHtml('pnj', d => d.name)};
  ACTS.ax_mkpnj = async b => { const v = AX.v, lines = linesOf(), fns = fnsOf(); if (!String(v.name || '').trim()) { K.bad('Donne-lui un nom'); return; } if (fns.some(f => f.k === 'parler') && !lines.length) { K.bad('Écris au moins une phrase, ou enlève « Dire ses phrases »'); return; } const look = {}; ['skin', 'shirt', 'pants', 'hair', 'hat'].forEach(k => { if (v[k]) look[k] = +v[k]; }); b.disabled = true; if (await put('pnj', {name: v.name.trim(), size: +v.size, look, lines, fns, when: v.when}, '🧑 ' + v.name.trim())) closePanel(); else b.disabled = false; };
  AX.cmd('/creerpnj', '🧑 Créer un personnage', 'Choisis son nom, ses vêtements, ses phrases et ce qu’il fait : ouvrir un mini-jeu, geler, soigner, donner un cadeau, faire voyager… Il peut avoir jusqu’à 6 fonctions. Sur l’eau, il arrive dans une barque.', () => { if (wild(true)) { AX.open('ax_npcs'); AX.poll(); } }, 'Construire');

  const loots = () => [['', 'Rien de plus'], ['potion:potion', 'Potion de soin'], ['mpotion:mpotion', 'Potion de mana'], ['res:bois', 'Bois'], ['res:pierre', 'Pierre']].concat(Object.keys(ORES).map(k => ['ore:' + k, ORES[k].name]), Object.keys(PET_UNI).map(k => ['egg:' + k, `Œuf (${UNIVERSES[k] ? UNIVERSES[k].name : k})`]), Object.keys(WEAPONS).filter(k => /^[a-z0-9_]{1,40}$/.test(k) && !WEAPONS[k].forged).map(k => ['weapon:' + k, '⚔️ ' + WEAPONS[k].name]));
  PANELS.ax_mons = {title: () => (AX.v.id ? '✏️ Modifier le monstre' : '👾 Créer un monstre'), html: () => `<div class="item"><b>Son apparence</b>${row(AX.sel('base', 'Quel modèle ?', AX.kinds(false), 'slime') + AX.in('name', 'Son nom', 'maxlength="30" placeholder="Slime royal"') + AX.size())}${row(AX.color('color', 'Couleur', COLS) + AX.color('color2', 'Deuxième couleur', COLS))}${AX.typesHtml()}</div>`
    + `<div class="item"><b>Sa force</b>${row(AX.in('hp', 'Vie', 'inputmode="numeric" maxlength="9"', '500') + AX.in('dmg', 'Dégâts', 'inputmode="numeric" maxlength="6"', '10') + AX.vitesse() + AX.in('level', 'Niveau (facultatif)', 'inputmode="numeric" maxlength="6" placeholder="selon l’île"') + AX.delai('Il revient après', '30'))}${row(AX.box('calm', '😌 Il n’attaque pas'))}</div>`
    + `<div class="item"><b>Ce qu’il laisse quand il est battu</b>${row(AX.in('gold', 'Argent en plus', 'inputmode="numeric" maxlength="8"', '100') + AX.sel('loot', 'Objet', AX.loots(), '', true) + (AX.v.loot ? AX.in('qty', 'Combien ? (1 à 20)', 'inputmode="numeric" maxlength="2"', '1') + AX.chance() : ''))}</div>`
    + linesHtml() + fnsHtml() + `<div class="item">${row(AX.sel('when', 'Quand le fait-il ?', WHEN.monstre))}${row(btn('ax_mkmon', AX.v.id ? '✅ Enregistrer' : '✅ Le créer devant moi', '', 'green') + (AX.v.id ? btn('ax_new', '➕ Nouveau', ' data-k="ax_mons"', 'alt') : ''))}</div>` + mineHtml('monstre', d => AX.typeNom(d, d.name || (ENEMIES[d.base] || {}).name || '?'))};
  const int = (v, a, b) => clamp(Math.round(+String(v).replace(/\s/g, '') || 0), a, b);
  ACTS.ax_mkmon = async b => {
    const v = AX.v, lines = linesOf(), fns = fnsOf(); if (!String(v.name || '').trim()) { K.bad('Donne-lui un nom'); return; } if (fns.some(f => f.k === 'parler') && !lines.length) fns.splice(fns.findIndex(f => f.k === 'parler'), 1);
    const data = {name: v.name.trim(), base: v.base, size: +v.size, hp: int(v.hp, 1, 1e9), dmg: int(v.dmg, 0, 1e6), speed: +v.speed, calm: !!v.calm, gold: int(v.gold, 0, 1e7), delay: int(v.delay || 0, 0, AX.TEMPS_MAX), lines, fns, when: v.when}; if (String(v.level || '').trim()) data.level = int(v.level, 1, 100000); if (v.types && v.types.length) data.variants = v.types; if (num(v.color) !== undefined) data.color = +v.color; if (num(v.color2) !== undefined) data.color2 = +v.color2;
    if (v.loot) { const [kind, key] = v.loot.split(':'); data.item = {kind, key, qty: int(v.qty, 1, 20), pct: int(v.pct, 1, 100)}; }
    b.disabled = true; if (await put('monstre', data, '👾 ' + data.name)) closePanel(); else b.disabled = false;
  };
  AX.cmd('/creermonstre', '👾 Créer un monstre', 'Choisis son modèle, ses types (doré, paisible, nocturne, élite…), son nom, sa taille, ses couleurs, sa force, son butin, et ce qu’il fait aux joueurs : geler, pousser, parler, ouvrir un mini-jeu… Il peut avoir jusqu’à 6 fonctions.', () => { if (wild()) { AX.open('ax_mons'); AX.poll(); } }, 'Construire');
  ACTS.ax_new = b => AX.open(b.dataset.k);
  ACTS.ax_edit = b => {
    const t = list.find(x => x.id === +b.dataset.k); if (!t) return; const d = t.data, s = x => (x === undefined || x === null ? undefined : String(x)), v = {id: t.id, px: t.x, pz: t.z, pr: t.rot, name: d.name, size: s(d.size), when: d.when || undefined, f: {}, color: s(d.color), color2: s(d.color2), base: d.base, types: AX.typesDe(d), hp: s(d.hp), dmg: s(d.dmg), speed: s(d.speed), calm: d.calm, gold: s(d.gold), level: s(d.level), delay: s(d.delay)};
    Object.entries(d.look || {}).forEach(([k, x]) => { v[k] = s(x); }); if (t.kind === 'pnj') ['hair', 'hat'].forEach(k => { if (v[k] === undefined) v[k] = ''; }); (d.lines || []).forEach((l, i) => { v['l' + i] = l; }); (d.fns || []).forEach(f => { v.f[f.k] = f.v || ''; }); if (d.item) { v.loot = `${d.item.kind}:${d.item.key}`; v.qty = s(d.item.qty); v.pct = s(d.item.pct); }
    Object.keys(v).forEach(k => v[k] === undefined && delete v[k]); AX.open(t.kind === 'pnj' ? 'ax_npcs' : 'ax_mons', v);
  };

  /* =========================== 34 : enlever les monstres =========================== */
  const as0 = applySpawn0; applySpawn0 = function (ev, by) { if (ev.what !== 'kill_spawned') return as0(ev, by); let n = 0; for (const e of enemies) { if (e.dead || !e.spawned) continue; if (e.D) drgCleanup(e); enemySilentDeath(e, 1e9); n++; } toast(by ? `💨 ${by} a enlevé les monstres ajoutés par les admins` : `💨 ${n} monstre${n > 1 ? 's' : ''} d’admin enlevé${n > 1 ? 's' : ''}`, '#c9bfff'); return true; };
  PANELS.ax_clear = {title: () => '💨 Enlever les monstres', html: () => { const a = enemies.filter(e => !e.dead).length, s = enemies.filter(e => !e.dead && e.spawned).length, c = near('monstre').length; return item(`Il y a ${a} monstre${a > 1 ? 's' : ''} ici`, `${s} ajouté${s > 1 ? 's' : ''} par un admin avec /spawn, ${c} créé${c > 1 ? 's' : ''} avec /creermonstre.`) + row(btn('ax_clear', '💨 Tous les monstres autour', ' data-k="kill_monsters"', 'red') + btn('ax_clear', '✨ Seulement ceux des admins', ' data-k="kill_spawned"', 'violet') + (c ? btn('ax_clearmk', '👾 Supprimer les monstres créés', '', 'alt') : '')) + '<small>Les monstres normaux reviennent tout seuls un peu plus tard.</small>'; }};
  ACTS.ax_clear = b => { const ev = {world: worldId, what: b.dataset.k, n: 1, x: 0, z: 0, seed: Math.floor(Math.random() * 1e9), at: srvNow()}; if (online) api('POST', '/spawns', {world: ev.world, what: ev.what, n: 1, x: 0, z: 0, seed: ev.seed}).then(r => { if (r.ok) SPAWN.mine.add(r.data.id); }).catch(() => {}); applySpawn(ev); closePanel(); };
  ACTS.ax_clearmk = async b => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sûr ? Touche encore'; return; } b.disabled = true; for (const [t] of near('monstre')) if (!(await post(`/choses/${t.id}/enlever`, {}))) break; await AX.poll(); closePanel(); K.ok('Les monstres créés sont supprimés'); };
  AX.cmd('/videmonstres', '💨 Enlever les monstres', 'Enlève tous les monstres autour de toi, ou seulement ceux qu’un admin a fait apparaître.', () => AX.open('ax_clear'), 'Construire');
})();
