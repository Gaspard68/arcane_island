/* ===== Liste 11 (étape 10) : crée ton emote (/creeremote, /monemote) et la poignée de main secrète (/poignee) ===== */
(() => {
  'use strict';
  const K = window.K2, NX = window.NX, {item, btn, row} = K, moi = () => P;

  /* ================= n° 51 : ton emote à toi =================
     Une pose = 18 chiffres de 0 à 20, écrits en base 36 ; une emote = vitesse (1 à 9), boucle (0 ou 1), puis 2 à 6 poses. */
  const J = [
    ['aL', 'x', 0.8, -3], ['aL', 'z', -0.5, 2.9], ['eL', 'x', 0, -2.4], ['aR', 'x', 0.8, -3], ['aR', 'z', 0.5, -2.9], ['eR', 'x', 0, -2.4],
    ['lL', 'x', 0.8, -1.6], ['lL', 'z', -0.1, 0.9], ['kL', 'x', 0, 2], ['lR', 'x', 0.8, -1.6], ['lR', 'z', 0.1, -0.9], ['kR', 'x', 0, 2],
    ['T', 'x', -0.4, 0.8], ['T', 'z', -0.4, 0.4], ['H', 'x', -0.5, 0.5], ['H', 'y', -1.1, 1.1], ['', 'y', 0, 1.2], ['', 'ry', 0, Math.PI * 2]];
  const NEUTRE = [4, 4, 1, 4, 4, 1, 7, 2, 0, 7, 2, 0, 7, 10, 10, 10, 0, 0], N = J.length, MAXP = 6;
  const PARTIES = [['💪', 'Bras gauche', [[0, 'Devant'], [1, 'Sur le côté'], [2, 'Plier le coude']]], ['💪', 'Bras droit', [[3, 'Devant'], [4, 'Sur le côté'], [5, 'Plier le coude']]], ['🦵', 'Jambe gauche', [[6, 'Devant'], [7, 'Sur le côté'], [8, 'Plier le genou']]], ['🦵', 'Jambe droite', [[9, 'Devant'], [10, 'Sur le côté'], [11, 'Plier le genou']]], ['🙂', 'Tête', [[14, 'Haut ou bas'], [15, 'Gauche ou droite']]], ['🧍', 'Corps', [[12, 'Se pencher'], [13, 'Se balancer'], [16, 'Sauter'], [17, 'Tourner']]]];
  const ecrit = e => e.v + '' + e.b + e.p.map(p => p.map(n => n.toString(36)).join('')).join(''), MEMO = new Map();
  const lis = c => {
    if (MEMO.has(c)) return MEMO.get(c); let e = null;
    if (typeof c === 'string' && /^[1-9][01][0-9a-k]+$/.test(c) && (c.length - 2) % N === 0) { const n = (c.length - 2) / N; if (n >= 2 && n <= MAXP) e = {v: +c[0], b: +c[1], p: Array.from({length: n}, (x, i) => [...c.substr(2 + i * N, N)].map(q => parseInt(q, 36)))}; }
    if (MEMO.size > 200) MEMO.clear(); MEMO.set(c, e); return e;
  };
  const val = (i, n) => J[i][2] + (J[i][3] - J[i][2]) * n / 20, doux = u => u * u * (3 - 2 * u);
  function joue(e, t, Q) {
    const d = 1.5 / (e.v + 0.6), n = e.p.length, q = t / d, i0 = Math.floor(q), fin = !e.b && i0 >= n - 1, a = e.p[fin ? n - 1 : i0 % n], b = e.p[fin ? n - 1 : (i0 + 1) % n], u = doux(Math.min(1, (q - i0) * 1.5));
    J.forEach(([m, ax], i) => { let x = val(i, a[i]), y = val(i, b[i]); if (ax === 'ry') { const D = Math.atan2(Math.sin(y - x), Math.cos(y - x)); y = x + (a[i] === 0 && b[i] === 20 || a[i] === 20 && b[i] === 0 ? y - x : D); } const v = x + (y - x) * u; if (m) Q[m][ax] = v; else Q[ax] = v; });
  }
  const MOD = [
    ['🙌', 'Hourra', {v: 5, b: 1, p: [[4, 5, 6, 4, 5, 6, 11, 2, 8, 11, 2, 8, 12, 10, 10, 10, 0, 0], [6, 18, 0, 6, 18, 0, 7, 5, 0, 7, 5, 0, 5, 10, 5, 10, 11, 0]]}],
    ['🤖', 'Robot', {v: 4, b: 1, p: [[11, 3, 0, 4, 3, 13, 7, 2, 0, 7, 2, 0, 7, 10, 10, 4, 0, 0], [4, 3, 13, 11, 3, 0, 7, 2, 0, 7, 2, 0, 7, 10, 10, 16, 0, 0], [4, 12, 13, 4, 12, 13, 7, 2, 0, 7, 2, 0, 7, 6, 10, 10, 0, 0], [4, 12, 0, 4, 12, 0, 7, 2, 0, 7, 2, 0, 7, 14, 10, 10, 0, 0]]}],
    ['🐔', 'La poule', {v: 7, b: 1, p: [[4, 5, 18, 4, 5, 18, 11, 3, 6, 11, 3, 6, 14, 10, 4, 10, 0, 0], [4, 12, 18, 4, 12, 18, 11, 3, 6, 11, 3, 6, 11, 10, 14, 10, 1, 0]]}],
    ['🥋', 'Karaté', {v: 6, b: 1, p: [[8, 4, 14, 8, 4, 14, 9, 5, 3, 9, 5, 3, 7, 10, 10, 10, 0, 0], [12, 4, 0, 8, 4, 14, 9, 5, 3, 9, 5, 3, 7, 10, 10, 10, 0, 0], [8, 4, 14, 12, 4, 0, 9, 5, 3, 9, 5, 3, 7, 10, 10, 10, 0, 0], [8, 4, 14, 8, 4, 14, 19, 2, 0, 7, 2, 1, 3, 10, 10, 10, 0, 0]]}]];
  const copie = e => ({v: e.v, b: e.b, p: e.p.map(p => p.slice())}), vide = () => ({v: 4, b: 1, p: [NEUTRE.slice(), NEUTRE.slice()]});
  const D = () => { const d = K.data('monemotes', {l: ['', '', ''], n: ['', '', ''], j: 0}); if (!Array.isArray(d.l)) d.l = []; if (!Array.isArray(d.n)) d.n = []; for (let i = 0; i < 3; i++) { if (!lis(d.l[i])) d.l[i] = ''; d.n[i] = String(d.n[i] || '').slice(0, 20); } return d; };
  const nomE = i => esc(D().n[i] || `${__t('Mon emote')} ${i + 1}`);
  let JOUE = '';
  EMOTES.perso = {name: 'Mon emote', alias: []}; EMOTE_EXTRA.perso = (t, s, Q, lift, h) => { const e = lis(h && h !== moi() ? h.e280 : JOUE); if (e) joue(e, t, Q); };
  const lance = i => { const d = D(); if (!d.l[i]) { openPanel('emo280'); return; } JOUE = d.l[i]; startEmote('perso'); if (player.emote && player.emote.k === 'perso') { d.j = (+d.j || 0) + 1; K.save(); achCheck(); } };
  /* les autres joueurs voient la vraie emote : ses chiffres partent avec la position, seulement pendant qu'elle joue */
  window.emote280 = st => { if (player.emote && player.emote.k === 'perso' && JOUE) st.e280 = JOUE; }; HOOK.state.push(window.emote280);
  HOOK.remote.push((R, p) => { if (R && R.h) R.h.e280 = typeof p.e280 === 'string' && p.e280.length < 120 ? p.e280 : ''; });

  let AT = null;
  function atelier(i) {
    const d = D(), e = AT = Object.assign(lis(d.l[i]) ? copie(lis(d.l[i])) : vide(), {i, k: 0, q: 0, jeu: false, sale: false});
    const o = K.overlay('emote280', '🕺 Crée ton emote', '<div class="vue220" data-v style="height:min(30vh,300px)"></div><div data-c></div>', () => { AT = null; openPanel('emo280'); });
    e.o = o; const h = mpMakeHero(outfitKey || 'base', S.ssj || 0, armorShown || '', lookStr(), null), g = new THREE.Group(); g.add(h.g); let t = 0;
    const fige = Q => J.forEach(([m, ax], n) => { const v = val(n, e.p[e.k][n]); if (m) Q[m][ax] = v; else Q[ax] = v; });
    EMOTE_EXTRA.essai280 = (tt, s, Q) => { if (e.jeu) joue(e, tt, Q); else fige(Q); };
    e.anim = (tt, dt) => { t = e.jeu ? t + dt : 0; if (e.jeu && !e.b && t > 1.5 / (e.v + 0.6) * e.p.length + 0.6) { e.jeu = false; bas(); } h.e280 = ''; emotePose(h, 'essai280', e.jeu ? t : 9); if (e.jeu && t < 0.4) { const t1 = t; EMOTE_EXTRA.essai280t = (a, s, Q) => joue(e, t1, Q); emotePose(h, 'essai280t', 9); } };
    window.montrer220(o.wrap.querySelector('[data-v]'), {g, yaw: 0.35, y: 1.15, rad: 1.75, anim: e.anim});
    const c = o.wrap.querySelector('[data-c]'), B = (w, txt, cls, x) => `<button class="btn ${cls || 'alt'}" data-w="${w}"${x || ''}>${txt}</button>`;
    const bas = () => {
      const y = o.wrap.firstElementChild.scrollTop, [, , L] = PARTIES[e.q];
      c.innerHTML = `<div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0;align-items:center"><b>${__t('Pose')}</b>${e.p.map((p, n) => B('p' + n, n + 1, n === e.k && !e.jeu ? 'gold' : 'alt', ` aria-pressed="${n === e.k}" style="min-width:42px"`)).join('')}${e.p.length < MAXP ? B('plus', '➕', 'green', ` aria-label="${__t('Ajouter une pose')}"`) : ''}${e.p.length > 2 ? B('moins', '🗑️', 'red', ` aria-label="${__t('Enlever cette pose')}"`) : ''}</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px">${PARTIES.map(([ic, n], k) => B('q' + k, `${ic} ${__t(n)}`, k === e.q ? 'gold' : 'alt', ' style="padding:6px"')).join('')}</div>
        ${L.map(([n, nm]) => `<label style="display:flex;align-items:center;gap:10px;margin:8px 0"><span style="flex:0 0 120px;font-weight:700">${__t(nm)}</span><input type="range" min="0" max="20" value="${e.p[e.k][n]}" data-n="${n}" style="flex:1;min-width:0;height:34px"></label>`).join('')}
        <label style="display:flex;align-items:center;gap:10px;margin:8px 0;border-top:2px dashed #b9b3e6;padding-top:8px"><span style="flex:0 0 120px;font-weight:700">⏩ ${__t('Vitesse')}</span><input type="range" min="1" max="9" value="${e.v}" data-n="v" style="flex:1;min-width:0;height:34px"></label>
        <div class="row" style="gap:6px;flex-wrap:wrap">${B('jeu', e.jeu ? '⏸️ Arrêter' : '▶️ Essayer', 'green')}${B('mir', '🪞 Copier l’autre côté')}${B('b', e.b ? '🔁 En boucle' : '⏹️ Une seule fois')}${B('ok', '💾 Garder', 'gold')}</div>`;
      o.wrap.firstElementChild.scrollTop = y;
    };
    c.addEventListener('input', ev => { const n = ev.target.dataset.n; if (n == null) return; const v = +ev.target.value; e.sale = true; if (n === 'v') e.v = clamp(Math.round(v), 1, 9); else { if (e.jeu) { e.jeu = false; const b = c.querySelector('[data-w="jeu"]'); if (b) b.textContent = __t('▶️ Essayer'); } e.p[e.k][+n] = clamp(Math.round(v), 0, 20); } });
    c.addEventListener('keydown', ev => ev.stopPropagation());
    c.addEventListener('click', ev => {
      const b = ev.target.closest('[data-w]'); if (!b) return; const w = b.dataset.w; sfx('click', 0.1);
      if (w === 'plus') { e.p.splice(e.k + 1, 0, e.p[e.k].slice()); e.k++; e.jeu = false; e.sale = true; } else if (w === 'moins') { e.p.splice(e.k, 1); e.k = Math.min(e.k, e.p.length - 1); e.jeu = false; e.sale = true; } else if (w === 'jeu') { e.jeu = !e.jeu; t = 0; } else if (w === 'b') { e.b = e.b ? 0 : 1; e.sale = true; }
      else if (w === 'mir') { const p = e.p[e.k], dr = e.q === 1 || e.q === 3, de = dr ? [3, 4, 5, 9, 10, 11] : [0, 1, 2, 6, 7, 8]; de.forEach(n => { p[dr ? n - 3 : n + 3] = p[n]; }); e.sale = true; toast(dr ? '🪞 Le côté gauche fait comme le droit' : '🪞 Le côté droit fait comme le gauche', '#c9bfff'); }
      else if (w === 'ok') { const x = D(); x.l[e.i] = ecrit(e); x.fait = 1; K.save(); achCheck(); sfx('level', 0.2); o.close(); toast(`💾 ${__t('Ton emote est prête ! Tape')} /monemote ${e.i + 1}`, '#ffd84a'); return; }
      else if (w[0] === 'p') { e.k = +w.slice(1); e.jeu = false; } else if (w[0] === 'q') e.q = +w.slice(1); bas();
    }); bas();
  }
  const PHO = {}; function photo(c) { if (PHO[c]) return PHO[c]; const e = lis(c); if (!e) return ''; try { EMOTES.photo280 = {name: '', alias: []}; EMOTE_EXTRA.photo280 = (t, s, Q) => J.forEach(([m, ax], n) => { const v = val(n, e.p[1][n]); if (m) Q[m][ax] = v; else if (ax === 'y') Q.y = v; }); return (PHO[c] = K.image261('emo' + c, {}, {pose: 'photo280', t: 9, a: 0.35, w: 220, h: 240, d: 9, y: 1.6})); } finally { delete EMOTES.photo280; } }
  PANELS.emo280 = {title: () => '🕺 Crée ton emote', html: () => {
    const d = D(); let h = item('Ton mouvement à toi', 'Place les bras, les jambes et la tête dans quelques poses, choisis la vitesse, et ton personnage les enchaîne. Les autres joueurs voient ton emote.');
    h += `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px">${[0, 1, 2].map(i => `<div class="item" style="margin:0;text-align:center"><b>${nomE(i)}</b>${d.l[i] ? `<img src="${photo(d.l[i])}" alt="" style="width:100%;max-width:170px;margin:4px auto;border-radius:10px;border:2px solid var(--ink)">` + row(btn('emo280', '▶️ Jouer', ` data-k="j${i}"`, 'green') + btn('emo280', '✏️ Changer', ` data-k="e${i}"`, 'alt')) : `<div style="font-size:52px;padding:18px 0">➕</div>${btn('emo280', 'Créer', ` data-k="e${i}"`, 'green')}`}</div>`).join('')}</div>`;
    h += `<div class="item"><b>${__t('Partir d’un modèle')}</b><small>${__t('Il se met dans la première place libre, et tu peux tout changer.')}</small>${row(MOD.map(([ic, n], i) => btn('emo280', `${ic} ${__t(n)}`, ` data-k="m${i}"`, 'alt')).join(''))}</div>`;
    return h + `<div class="item"><b>${__t('Donner un nom')}</b>${row(K.select('emo280s', [0, 1, 2].map(i => [i, `${__t('Place')} ${i + 1}`]), 0) + K.input('emo280n', __t('Le nom de ton emote'), '', ' maxlength="20"') + btn('emo280', 'OK', ' data-k="n"', 'green'))}</div>`;
  }};
  ACTS.emo280 = b => {
    const k = b.dataset.k || '', n = clamp(+k.slice(1) || 0, 0, 3), d = D();
    if (k[0] === 'j') { closePanel(); lance(Math.min(n, 2)); } else if (k[0] === 'e') atelier(Math.min(n, 2)); else if (k[0] === 'm') { const i = d.l.findIndex(x => !x); if (i < 0) { K.bad('Tes trois places sont prises. Change une emote avec ✏️'); return; } d.l[i] = ecrit(MOD[n][2]); d.n[i] = __t(MOD[n][1]); K.save(); achCheck(); sfx('item', 0.2); renderPanel(); } else if (k === 'n') { const i = clamp(+K.val('emo280s') || 0, 0, 2); d.n[i] = String(K.val('emo280n') || '').trim().slice(0, 20); K.save(); renderPanel(); }
  };

  /* ================= n° 52 : la poignée de main secrète =================
     On l'invente à deux, un geste chacun son tour, puis on la refait de mémoire. Elle est gardée avec le nom de l'ami. */
  const GE = [['✋', 'Tope en haut'], ['🤚', 'Tope en bas'], ['👊', 'Poing'], ['💪', 'Coude'], ['🕺', 'Hanche'], ['🦶', 'Pied'], ['🌀', 'Tour'], ['🙌', 'Deux mains']], LONG = 6;
  const co = t => Math.sin(Math.min(1, Math.max(0, t / 0.7)) * Math.PI), GP = [
    (t, Q) => { const c = co(t); Q.aR.x = -2.6 * c; Q.eR.x = -0.3 * c; Q.T.x = 0.1 * c; Q.H.x = -0.15 * c; }, (t, Q) => { const c = co(t); Q.aR.x = -0.75 * c; Q.eR.x = -0.2 * c; Q.T.x = 0.3 * c; Q.kL.x = Q.kR.x = 0.6 * c; Q.lL.x = Q.lR.x = -0.35 * c; },
    (t, Q) => { const c = co(t); Q.aR.x = -1.5 * c; Q.T.y = 0.3 * c; }, (t, Q) => { const c = co(t); Q.aR.x = -1.5 * c; Q.eR.x = -2.2 * c; Q.T.y = 0.5 * c; }, (t, Q) => { const c = co(t); Q.T.z = 0.35 * c; Q.gz = 0.16 * c; Q.aL.z = 0.9 * c; Q.aR.z = -0.9 * c; Q.eL.x = Q.eR.x = -1.4 * c; },
    (t, Q) => { const c = co(t); Q.lR.x = -1.1 * c; Q.aL.z = 0.7 * c; Q.aR.z = -0.7 * c; Q.T.x = -0.1 * c; }, (t, Q) => { Q.ry = Math.min(1, t / 0.7) * Math.PI * 2; Q.aL.z = 0.8 * co(t); Q.aR.z = -0.8 * co(t); }, (t, Q) => { const c = co(t); Q.aL.x = Q.aR.x = -2.3 * c; Q.eL.x = Q.eR.x = -0.4 * c; Q.H.x = -0.2 * c; }];
  GE.forEach(([, n], i) => { EMOTES['poi' + i] = {name: n, alias: []}; EMOTE_EXTRA['poi' + i] = (t, s, Q) => GP[i](t + 0.12, Q); });
  const DP = () => { const d = K.data('poignees', {l: {}, n: 0}); if (!d.l || typeof d.l !== 'object' || Array.isArray(d.l)) d.l = {}; return d; };
  const SEQ = v => (typeof v === 'string' && new RegExp(`^[0-7]{${LONG}}$`).test(v) ? v : ''), ROBOT = '🤖 Robot';
  let H = null; const lui = () => H && (H.id ? MP.remotes.get(H.id) : null);
  const stop = msg => { if (!H) return; const h = H; H = null; NX.bar('poi280', ''); K.hud('poi280h', ''); if (h.bot) worldGroup.remove(h.bot.g); if (player.emote && /^poi\d$/.test(player.emote.k)) { player.emote = null; P.g.rotation.set(0, 0, 0); P.g.position.y = 0; jointsReset(P); } if (msg) toast(msg, '#c9bfff'); };
  const envoie = d => { if (H && H.id) NX.tx('poi', d, H.id); };
  function debut(id, nom, seq, premier) {
    stop(); if (player.riding) setRiding(false); closePanel(); H = {id, nom, seq: seq || '', mode: seq ? 'faire' : 'creer', i: 0, a: -1, b: -1, premier, t: 0, att: 1.2, ed: 0};
    if (!id) { const c = makeHumanoid({skin: 0xb8c4d8, shirt: 0x5b74b8, pants: 0x3a4468, hair: 0xffc933}), x = player.pos.x + Math.sin(player.rot) * 1.5, z = player.pos.z + Math.cos(player.rot) * 1.5; c.g.position.set(x, groundAt(x, z), z); c.g.rotation.y = player.rot + Math.PI; worldGroup.add(c.g); H.bot = {g: c.g, h: c, x, z, t: 9, k: 0}; }
    montre();
  }
  const place = () => (H.bot ? H.bot : lui()), geste = g => { player.emote = {k: 'poi' + g, t: 0}; };
  function montre() {
    if (!H) return; const cr = H.mode === 'creer', monTour = cr ? (H.i % 2 === 0) === H.premier : H.a < 0, attend = H.att > 0;
    K.hud('poi280h', `🤝 <b>${esc(H.nom)}</b> · ${cr ? __t('On invente') : __t('De mémoire')}<br>${Array.from({length: LONG}, (x, n) => (n < H.i ? GE[+H.seq[n]][0] : n === H.i ? '❔' : '·')).join(' ')}<br><small>${attend ? __t('Prêt…') : monTour ? (cr ? __t('Choisis un geste !') : __t('Quel est le geste ?')) : __tt`${esc(H.nom)} choisit…`}</small>`, '#ffd84a');
    NX.bar('poi280', GE.map(([ic, n], i) => `<button class="btn ${monTour && !attend ? '' : 'alt'}" data-b="${i}" aria-label="${__t(n)}" title="${__t(n)}"${monTour && !attend ? '' : ' disabled'} style="font-size:26px;min-width:54px;min-height:54px;padding:2px">${ic}</button>`).join('') + '<button class="btn red" data-b="x" aria-label="Arrêter" style="min-height:54px">✕</button>', w => { if (w === 'x') { envoie({o: 'stop'}); stop(); } else choisit(+w); }).style.bottom = 'calc(176px + env(safe-area-inset-bottom))';
  }
  function choisit(g) {
    if (!H || H.att > 0 || !(g >= 0 && g < 8)) return; const cr = H.mode === 'creer';
    if (cr) { if ((H.i % 2 === 0) !== H.premier) return; envoie({o: 'c', i: H.i, g}); geste(g); ajoute(g); } else { if (H.a >= 0) return; H.a = g; geste(g); envoie({o: 'f', i: H.i, g}); juge(); montre(); }
  }
  function ajoute(g) { H.seq += g; H.i++; H.t = 0; sfx('click', 0.2); if (H.i >= LONG) { garde(); H.mode = 'faire'; H.i = 0; H.att = 2.6; H.a = H.b = -1; toast('🤝 Retiens-la bien : on la refait ensemble !', '#ffd84a'); } montre(); }
  function garde() { if (!H.id) return; const d = DP(); d.l[H.nom] = H.seq; const k = Object.keys(d.l); while (k.length > 30) delete d.l[k.shift()]; K.save(); }
  function juge() {
    if (H.a < 0 || H.b < 0) return; const bon = +H.seq[H.i], ok = H.a === bon && H.b === bon, q = place(), x = q ? (player.pos.x + q.x) / 2 : player.pos.x, z = q ? (player.pos.z + q.z) / 2 : player.pos.z, y = groundAt(x, z);
    if (!ok) { const qui = H.a !== bon ? __t('Tu t’es trompé de geste') : __tt`${esc(H.nom)} s’est trompé de geste`; sfx('error', 0.2); stop(`😅 ${qui} (${GE[bon][0]})`); return; }
    sparks(new THREE.Vector3(x, y, z), [0xffd84a, 0xff6bd5, 0x5fc8ff, 0x7ee0a1][H.i % 4], 12, 1.5); tone(440 * Math.pow(2, [0, 2, 4, 7, 9, 12][H.i] / 12), 0.2, {type: 'triangle', vol: 0.2}); H.i++; H.a = H.b = -1; H.att = 0.55; H.t = 0;
    if (H.i >= LONG) { const d = DP(); if (H.id) d.n = (+d.n || 0) + 1; else d.e = (+d.e || 0) + 1; for (let k = 0; k < 6; k++) setTimeout(() => sparks(new THREE.Vector3(x, y, z), [0xffd84a, 0xff6bd5, 0x5fc8ff][k % 3], 16, 1.2 + k * 0.3), k * 130); try { window.nxHumeur(P, 'joie', 3); } catch (e) { void e; } const g = H.id ? NX.pay('poignee', 4, 0.5) : 0; K.save(); achCheck(); sfx('level', 0.25); stop(); toast(`🤝 ${__t('Poignée de main parfaite !')}${g ? ` +${fmt(g)} $` : ''}`, '#ffd84a'); }
  }
  NX.rx.poi = (id, d0) => {
    const d = rxClean(d0); if (!H || H.id !== id) return; if (d.o === 'stop') { stop('🤝 Ton ami a arrêté'); return; } const g = +d.g; if (!(Number.isInteger(g) && g >= 0 && g < 8)) return;
    if (d.o === 'c' && H.mode === 'creer' && +d.i === H.i && (H.i % 2 === 0) !== H.premier) { H.att = 0; ajoute(g); } else if (d.o === 'f') { if (H.mode !== 'faire') return; if (+d.i === H.i && H.b < 0) { H.b = g; juge(); if (H) montre(); } else if (+d.i === H.i + 1) H.tot = g; }
  };
  NX.asks.poignee = {text: n => __tt`🤝 ${n} veut faire une poignée de main secrète avec toi !`, yes: (id, d) => { const R = MP.remotes.get(id); if (!R) return; const x = player.pos.x - R.x, z = player.pos.z - R.z, l = Math.hypot(x, z) || 1; if (l > 12) { K.bad('Ce joueur est trop loin'); return; } player.pos.set(R.x + x / l * 1.4, 0, R.z + z / l * 1.4); player.rot = Math.atan2(-x, -z); const n = NX.name(id), s = SEQ(d && d.s); debut(id, n, s, false); if (s) garde(); }, start: (id, d) => { const R = MP.remotes.get(id); if (!R) return; player.rot = Math.atan2(R.x - player.pos.x, R.z - player.pos.z); debut(id, NX.name(id), SEQ(d && d.s), true); }};
  HOOK.tick.push(dt => {
    if (!H) return; const q = place(); if (!q || Math.hypot(q.x - player.pos.x, q.z - player.pos.z) > 5 || S.hp <= 0) { envoie({o: 'stop'}); stop('🤝 Vous êtes trop loin l’un de l’autre'); return; }
    if (H.att > 0) { H.att -= dt; if (H.att <= 0) { if (H.tot != null) { H.b = H.tot; H.tot = null; } montre(); } } else H.t += dt;
    if (!player.emote) player.rot = Math.atan2(q.x - player.pos.x, q.z - player.pos.z);
    if (player.emote && /^poi\d$/.test(player.emote.k) && player.emote.t > 0.75) { player.emote = null; P.g.rotation.set(0, 0, 0); P.g.position.y = 0; jointsReset(P); }
    if (H.bot) { const b = H.bot; b.t += dt; const tour = H.mode === 'creer' ? (H.i % 2 === 0) !== H.premier : H.a >= 0 && H.b < 0; if (H.att <= 0 && tour && H.t > 0.5) { const g = H.mode === 'creer' ? Math.floor(Math.random() * 8) : +H.seq[H.i]; b.k = g; b.t = 0; if (H.mode === 'creer') ajoute(g); else { H.b = g; juge(); if (H) montre(); } } if (b.t < 0.75) { emotePose(b.h, 'poi' + b.k, b.t + 0.3); b.h.g.position.y += groundAt(b.x, b.z); b.h.g.rotation.y += Math.atan2(player.pos.x - b.x, player.pos.z - b.z); } else { jointsReset(b.h); walkAnim(b.h, time, 0); b.h.g.rotation.set(0, Math.atan2(player.pos.x - b.x, player.pos.z - b.z), 0); b.h.g.position.y = groundAt(b.x, b.z); } }
    else if (H.t > 25) { envoie({o: 'stop'}); stop('🤝 La poignée de main s’est arrêtée'); }
  });
  HOOK.world.push(() => { if (H) stop(); }); HOOK.key.push((k, ev) => { if (!H || !/^[1-8]$/.test(k)) return false; if (ev && ev.preventDefault) ev.preventDefault(); choisit(+k - 1); return true; });
  PANELS.poi280 = {title: () => '🤝 Poignée de main secrète', html: () => {
    const d = DP(), l = Object.entries(d.l).filter(([, v]) => SEQ(v)); let h = item('Un secret entre amis', 'Inventez une suite de six gestes, chacun son tour. Ensuite, refaites-la tous les deux de mémoire : si personne ne se trompe, des étincelles partout !');
    h += `<div class="item"><b>${__t('Avec qui ?')}</b><small>${__t('Si vous avez déjà une poignée de main, elle recommence tout de suite.')}</small>${NX.pick('poi280', 'green')}${row(btn('poi280', '🤖 M’entraîner avec le robot', ' data-k="bot"', 'alt'))}</div>`;
    return h + (l.length ? `<div class="item"><b>${__t('Vos poignées de main')}</b>${l.map(([n, v]) => `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:6px 0"><b style="flex:1 1 110px">${esc(n)}</b><span style="font-size:24px;letter-spacing:3px">${[...v].map(q => GE[+q][0]).join('')}</span>${btn('poi280', '🗑️', ` data-k="o" data-n="${esc(n)}" aria-label="${__t('Oublier')}"`, 'red')}</div>`).join('')}</div>` : '');
  }};
  ACTS.poi280 = b => { const k = b.dataset.k; if (k === 'bot') { debut(0, ROBOT, '', true); return; } if (k === 'o') { delete DP().l[b.dataset.n]; K.save(); renderPanel(); return; } const R = MP.remotes.get(+k); if (!R) return; if (Math.hypot(R.x - player.pos.x, R.z - player.pos.z) > 8) { K.bad('Approche-toi d’abord de ton ami'); return; } NX.ask('poignee', +k, {s: SEQ(DP().l[NX.name(+k)])}); };

  K.add({cmd: '/creeremote', alias: ['/monemotes'], panel: 'emo280', cat: 'joueur', title: '🕺 Crée ton emote', desc: 'Place les bras, les jambes et la tête, choisis la vitesse : voilà ton mouvement à toi.', help: 'Trois places pour tes emotes. Joue-les avec /monemote 1, 2 ou 3.'});
  CMDS['/monemote'] = r => lance(clamp((parseInt(r, 10) || 1) - 1, 0, 2));
  K.add({cmd: '/poignee', alias: ['/poigneedemain'], panel: 'poi280', cat: 'amis', title: '🤝 Poignée de main secrète', desc: 'Invente une suite de gestes avec un ami, puis refaites-la de mémoire.', test: ['/poigneeok', 'Poignée de main : réussir le geste', () => { if (H && H.mode === 'faire' && H.att <= 0 && H.a < 0) choisit(+H.seq[H.i]); }]});
  TUTO_EXTRA.push({t: '🕺 Ton emote et ta poignée de main', d: 'Invente ton propre mouvement (/creeremote) et une poignée de main secrète avec un ami (/poignee).'});
  ACH.push({id: 'emo280', name: 'Chorégraphe', what: 'emotes à toi jouées', t: [1, 10, 50], title: 'Chorégraphe', get: () => +(S.k2 && S.k2.monemotes && S.k2.monemotes.j) || 0}, {id: 'poi280', name: 'Meilleurs amis', what: 'poignées de main réussies à deux', t: [1, 5, 20], title: 'Meilleur ami', get: () => +(S.k2 && S.k2.poignees && S.k2.poignees.n) || 0});
  K.tests.z280 = () => ({J, lis, ecrit, MOD, D, DP, atelier, lance, debut, choisit, joue, get H() { return H; }, get AT() { return AT; }});
})();
