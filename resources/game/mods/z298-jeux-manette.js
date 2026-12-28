/* ===== Module 298 : tous les mini-jeux à la manette =====
   Le module 110 lit la manette et demande ici, à chaque image, si un mini-jeu est ouvert.
   - un pointeur à l'écran : le joystick gauche le déplace, A touche, A gardé appuyé fait glisser (billard, golf, tir à l'arc, dessin…) ;
   - les jeux aux flèches (serpent, luge, danse, taquin…) : la croix et le joystick font les flèches ;
   - les jeux à boutons : la croix va d'un bouton à l'autre, LB / RB aussi, même quand la croix sert au jeu ;
   - X : Espace, Y : Entrée (drapeau au démineur), B ou Start : quitter. */
(() => {
  'use strict';
  const M = window.m110; if (!M) return;
  const DOIGT = 29800, DEAD = 0.22, CROIX = [12, 13, 14, 15];
  const FLECHES = {12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight'}, GD = {14: 'ArrowLeft', 15: 'ArrowRight'};

  /* ---------- les jeux qui ne s'ouvrent pas dans une fenêtre .k2ov ---------- */
  const RACINES = '#mg,#billard,#mj2Wrap,#b054_wrap,#b055_wrap,#b056_wrap,#b057_wrap,#b058_wrap,#b059_wrap,#b060_wrap,#b075_play,#b077_ciel,#fete_game,#fete_instr,#fete_ride';
  const QUITTER = '#mgQuit,#bilClose,#mj2Quit,[data-k="ov_quit"],[data-k="quit"],[data-a="close"],#fete_gClose,#fete_rideOff,[data-close],[data-x]';
  /* le bouton à choisir tout de suite quand il est là : jouer, rejouer */
  const PREMIER = '#mgGo,#mgAgain,.mj2fin .btn.green,#fete_gPlay';
  const racine = () => { if (!mgOpen) return null; return [...document.querySelectorAll(RACINES)].reverse().find(e => e.getClientRects().length) || null; };

  /* ---------- les réglages de chaque jeu ----------
     mode : ce que fait A au début (touches : Espace, bouton : le bouton choisi, pointeur) ; croix : les touches de la croix ;
     tire : après la croix, A fait Espace (viser à la croix, puis tirer) ; stick : 'croix' (le joystick fait comme la croix) ou 'rien' ; bt : d'autres boutons (touche du clavier ou fonction) */
  const ESPACE = {mode: 'touches', stick: 'rien'}, FL = {mode: 'touches', croix: FLECHES, stick: 'croix'};
  const regle = (r, sens) => { const e = r.querySelector('input[type="range"]'); if (e) pousse(e, +e.value + sens * (+e.max - +e.min) / 25); };
  const clique = q => r => { const b = r.querySelector(q); if (b) b.click(); };
  const JEUX = {
    'mg:race': FL, 'mg:icepuzzle': FL, 'mg:rhythm': FL, 'mg:flappy': ESPACE, 'mg:billiard': ESPACE, 'mg:claw': ESPACE, 'mg:vines': ESPACE, 'mg:reflex': ESPACE,
    'mg:shooter': {croix: GD}, 'mg:catcher': {croix: GD}, 'mg:catch': {mode: 'pointeur'},
    'mj2Wrap:rythme': {mode: 'touches', croix: {14: 'd', 13: 'f', 12: 'j', 15: 'k'}, stick: 'croix'}, 'mj2Wrap:luge': {mode: 'touches', croix: {12: 'ArrowUp'}, stick: 'croix'}, 'mj2Wrap:bowling': ESPACE,
    b056_wrap: FL, b057_wrap: FL, b058_wrap: FL, b060_wrap: {croix: {14: 'ArrowLeft', 15: 'ArrowRight', 13: 'ArrowDown'}, tire: true},
    k2serpent: FL, k2blocs: FL, k2rune: {mode: 'touches', croix: FLECHES, stick: 'rien'}, /* l'école de magie lit déjà le joystick */ bu252: {croix: GD, tire: true}, cre263: {croix: GD, tire: true}, neige282: {croix: FLECHES, tire: true}, boites283: {croix: FLECHES, tire: true}, tan270: {croix: GD, bt: {2: 'f'}},
    ob255: {mode: 'touches', croix: FLECHES, stick: 'croix', bt: {0: clique('[data-p]'), 4: r => regle(r, -1), 5: r => regle(r, 1), 6: clique('[data-z="-1"]'), 7: clique('[data-z="1"]')}},
    k2mines: {bt: {3: () => drapeau()}}
  };
  /* fenêtres où l'on regarde un objet : elles gardent la croix et le défilement */
  const SANS = new Set(['voir220', 'essai249', 'essai261', 'essai289', 'pose250v', 'habille282', 'emote280', 'k2capw', 'k2rate', 'nxrate', 'k2statue', 'b075_play', 'fete_instr', 'fete_ride']);

  let R = null, C = {}, zone = null, premier = null, mode = '', px = 0, py = 0, tenu = null, capture = null, dessin = null, aide = null, aideT = 0;
  const cles = {}, pris = {}, vues = new Set();
  const visible = e => !!e && e.getClientRects().length > 0;
  const milieu = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  /* ---------- la surface de jeu : le plus grand dessin de la fenêtre ---------- */
  function surface(r) {
    if (SANS.has(r.id)) return null;
    if (r.id === 'mg') return r.querySelector('#mgArea:not(.mgcount)');
    let mieux = null, aire = 0;
    for (const e of r.querySelectorAll('canvas,svg')) { const b = e.getBoundingClientRect(); if (b.width < 120 || b.height < 100 || b.width * b.height <= aire) continue; aire = b.width * b.height; mieux = e; }
    return mieux;
  }
  const config = r => JEUX[r.id + ':' + (r.dataset.g || '')] || JEUX[r.id] || {};

  /* ---------- le pointeur ---------- */
  const css = document.createElement('style');
  css.textContent = '#padPointeur#padPointeur{visibility:visible!important;position:fixed;z-index:99990;pointer-events:none;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;border:3px solid #ffd84a;box-shadow:0 0 0 2px #1d2340,inset 0 0 0 2px #1d2340;box-sizing:border-box}#padPointeur::after{content:"";position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#ffd84a;box-shadow:0 0 0 1.5px #1d2340}#padPointeur.appuie{transform:scale(.78);background:#ffd84a66}'
    + '#padAide#padAide{visibility:visible!important;position:fixed;z-index:99989;pointer-events:none;left:50%;top:6px;transform:translateX(-50%);max-width:min(620px,calc(100% - 24px));box-sizing:border-box;background:#1d2340f0;color:#fff;border:2px solid #ffd84a;border-radius:12px;padding:6px 12px;font:700 13px system-ui,sans-serif;text-align:center}';
  document.head.appendChild(css);
  function montre() {
    if (mode !== 'pointeur') { if (dessin) { dessin.remove(); dessin = null; } return; }
    if (!dessin) { dessin = document.createElement('div'); dessin.id = 'padPointeur'; document.body.appendChild(dessin); }
    dessin.style.left = px + 'px'; dessin.style.top = py + 'px'; dessin.classList.toggle('appuie', !!tenu);
  }
  function explique() {
    if (vues.has(R.id)) return; vues.add(R.id);
    const l = [];
    if (C.stick !== 'croix' && C.stick !== 'rien') l.push(__t('le joystick bouge le pointeur'));
    l.push(C.croix ? __t('croix : jouer') : __t('la croix choisit un bouton'), mode === 'touches' ? __t('A : jouer') : __t('A : toucher, ou garder pour glisser'));
    if (C.croix || C.stick) l.push(__t('LB / RB : les boutons de la fenêtre'));
    l.push(__t('B : quitter'));
    if (!aide) { aide = document.createElement('div'); aide.id = 'padAide'; document.body.appendChild(aide); }
    aide.textContent = '🎮 ' + l.join(' · '); aideT = performance.now() + 5000;
  }

  /* ---------- faire comme une souris ---------- */
  /* le navigateur refuse de garder un pointeur qu'il ne connaît pas : pour le nôtre, on s'en occupe */
  const P = Element.prototype, natif = {set: P.setPointerCapture, rel: P.releasePointerCapture, has: P.hasPointerCapture};
  P.setPointerCapture = function (id) { if (id === DOIGT) { capture = this; return undefined; } return natif.set.call(this, id); };
  P.releasePointerCapture = function (id) { if (id === DOIGT) { capture = null; return undefined; } return natif.rel.call(this, id); };
  P.hasPointerCapture = function (id) { return id === DOIGT ? capture === this : natif.has.call(this, id); };
  const envoie = (el, type, x, y, o) => el.dispatchEvent(new PointerEvent(type, Object.assign({pointerId: DOIGT, pointerType: 'mouse', isPrimary: true, bubbles: true, cancelable: true, composed: true, view: window, clientX: x, clientY: y, screenX: x, screenY: y, button: -1, buttons: tenu ? 1 : 0}, o)));
  const souris = (el, type, x, y, o) => el.dispatchEvent(new MouseEvent(type, Object.assign({bubbles: true, cancelable: true, composed: true, view: window, clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: tenu ? 1 : 0, detail: 1}, o)));
  const dessous = (x, y) => { const e = document.elementFromPoint(x, y); return e && R && R.contains(e) ? e : null; };
  /* juste à côté d'un bouton, ça compte aussi */
  function cible() {
    const e = dessous(px, py), touche = e && e.closest('button,a[href],input,select,textarea,label,summary,canvas,svg,[data-act]');
    if (touche) return e;
    const pres = M.focusables().map(b => { const r = b.getBoundingClientRect(); return [Math.hypot(Math.max(r.left - px, 0, px - r.right), Math.max(r.top - py, 0, py - r.bottom)), b]; }).sort((a, b) => a[0] - b[0])[0];
    return pres && pres[0] < 26 ? pres[1] : e;
  }
  function pousse(el, v) { el.value = v; ['input', 'change'].forEach(n => el.dispatchEvent(new Event(n, {bubbles: true}))); }
  const reglette = el => { const r = el.getBoundingClientRect(); pousse(el, +el.min + (+(el.max || 100) - +el.min) * Math.max(0, Math.min(1, (px - r.left) / (r.width || 1)))); };
  function appuie(el, x, y) {
    if (!el) return; tenu = {el, x, y, range: el.matches('input[type="range"]')}; capture = null;
    if (tenu.range) { reglette(el); return; }
    envoie(el, 'pointerdown', x, y, {button: 0}); souris(el, 'mousedown', x, y);
  }
  function lache() {
    if (!tenu) return; const t = tenu, vise = mode === 'pointeur', x = vise ? px : t.x, y = vise ? py : t.y, el = capture || (vise ? dessous(x, y) : t.el) || t.el, pris0 = capture; tenu = null; capture = null;
    if (t.range) return;
    const la = el.isConnected ? el : R && R.isConnected ? R : document.body;
    envoie(la, 'pointerup', x, y, {button: 0}); souris(la, 'mouseup', x, y);
    /* le clic : au même endroit, ou sur ce qui contient les deux */
    let c = pris0 || t.el; if (!c.isConnected) return; const proche = !pris0 && vise && Math.hypot(x - t.x, y - t.y) < 26;
    if (!pris0 && !proche) while (c && !c.contains(el)) c = c.parentElement;
    if (!c) return;
    if (window.clav297 && window.clav297.ecrit(c)) { window.clav297.ouvre(c); return; }
    if (c.tagName === 'SELECT') { c.focus(); try { c.showPicker(); } catch (e) { void e; } return; }
    souris(c, 'click', x, y);
  }
  /* clic droit sous le pointeur : le drapeau du démineur */
  function drapeau() {
    const el = cible(); if (!el || mode !== 'pointeur') return;
    envoie(el, 'pointerdown', px, py, {button: 2, buttons: 2}); envoie(el, 'pointerup', px, py, {button: 2}); souris(el, 'contextmenu', px, py, {button: 2});
  }

  /* ---------- faire comme le clavier ---------- */
  const touche = (k, bas, repete) => { const el = R && R.isConnected ? R : document.body; el.dispatchEvent(new KeyboardEvent(bas ? 'keydown' : 'keyup', {key: k, bubbles: true, cancelable: true, repeat: !!repete})); };
  function enfonce(source, k) { if (cles[source]) return; cles[source] = {k, t: performance.now() + 340}; touche(k, true); }
  function releve(source) { const c = cles[source]; if (!c) return; delete cles[source]; if (!Object.values(cles).some(o => o.k === c.k)) touche(c.k, false); }
  function repete() { const n = performance.now(); for (const s of Object.keys(cles)) { const c = cles[s]; if (c && n > c.t) { c.t = n + 45; touche(c.k, true, true); } } }
  /* le joystick comme une croix */
  function croixStick(ax, ay, table) {
    const m = Math.hypot(ax, ay), d = m < 0.45 ? 0 : Math.abs(ax) > Math.abs(ay) ? (ax < 0 ? 14 : 15) : ay < 0 ? 12 : 13, k = table[d];
    if (cles.stick && cles.stick.k !== k) releve('stick'); if (k) enfonce('stick', k);
  }

  function tout(relacheAussi) { if (relacheAussi) lache(); tenu = null; capture = null; Object.keys(cles).forEach(releve); }
  function entre(r) {
    const z = surface(r), p = [...r.querySelectorAll(PREMIER)].find(e => !e.disabled && visible(e)) || null;
    if (r === R && !!z === !!zone && p === premier) { zone = z; return; }
    const neuf = r !== R; tout(false); R = r; zone = z; premier = p; C = config(r);
    if (p) { mode = 'bouton'; M.vise(p); return; }
    if (!z) { mode = 'bouton'; if (neuf && !r.classList.contains('k2ov')) { const b = M.focusables().find(e => !e.matches(QUITTER)); if (b) M.vise(b); } return; }
    if (z.dataset.pgrid || z.querySelector('[data-pgrid]')) { mode = 'bouton'; M.vise(z.dataset.pgrid ? z : z.querySelector('[data-pgrid]')); }
    else {
      mode = C.mode || (r.id !== 'mg' || z.querySelector('canvas') ? 'pointeur' : 'bouton'); [px, py] = milieu(z);
      const b = mode === 'bouton' ? M.focusables().find(e => z.contains(e)) : null; M.vise(b || null);
    }
    explique();
  }
  function sortie() { if (!R) return; tout(false); R = null; zone = null; premier = null; mode = ''; C = {}; montre(); if (aide) { aide.remove(); aide = null; } }

  /* ---------- à chaque image : true si le joystick gauche sert au jeu ---------- */
  function tour(r, ax, ay, dt) {
    if (aide && performance.now() > aideT) { aide.remove(); aide = null; }
    if (!r || r.id === 'panel' || r.id === 'login') { sortie(); return false; }
    entre(r); repete();
    if (!zone) { montre(); return false; }
    if (C.stick === 'croix') croixStick(ax, ay, C.croix);
    else if (C.stick !== 'rien') {
      const m = Math.hypot(ax, ay);
      if (m > DEAD) {
        if (mode !== 'pointeur') { if (tenu) lache(); const f = M.choisi(); if (mode === 'bouton' && f && R.contains(f) && !f.dataset.pgrid) [px, py] = milieu(f); mode = 'pointeur'; M.vise(null); }
        const v = Math.pow(Math.min(1, (m - DEAD) / (1 - DEAD)), 1.7) * Math.max(420, Math.min(1000, innerWidth * 0.85)), x0 = px, y0 = py;
        px = Math.max(2, Math.min(innerWidth - 3, px + ax / m * v * dt)); py = Math.max(2, Math.min(innerHeight - 3, py + ay / m * v * dt));
        if (tenu && tenu.range) reglette(tenu.el);
        else { const el = capture || dessous(px, py); if (el) { const o = {movementX: px - x0, movementY: py - y0}; envoie(el, 'pointermove', px, py, o); souris(el, 'mousemove', px, py, o); } }
      }
    }
    montre(); return true;
  }

  const lateral = d => {
    const L = M.focusables().filter(e => !e.matches('canvas,[data-pgrid],' + QUITTER)); if (!L.length) return;
    if (tenu) lache(); const i = L.indexOf(M.choisi()); mode = 'bouton'; M.vise(L[i < 0 ? (d > 0 ? 0 : L.length - 1) : (i + d + L.length) % L.length]);
  };
  function quitte(r) { const b = r.querySelector(QUITTER); if (b) b.click(); else touche('Escape', true); }

  /* ---------- un bouton appuyé ou relâché : true si le jeu s'en sert ---------- */
  function bouton(i, p) {
    if (!p) { const f = pris[i]; if (!f) return false; delete pris[i]; f(); return true; }
    if (!R) return false;
    const rien = () => {}, r = R, garde = f => { pris[i] = f; return true; }, cle = k => { enfonce(i, k); return garde(() => releve(i)); };
    if (i === 1 || i === 9) { if (r.classList.contains('k2ov')) return false; quitte(r); return garde(rien); }
    if (i === 0 && (mode === 'bouton' || (mode === 'pointeur' && (cible() || r).closest('button')))) return presse(garde);
    if (K2.padOv && r.classList.contains('k2ov')) { const f = K2.padOv.find(g => g(i, true)); if (f) return garde(() => f(i, false)); } /* taverne et arcade : leurs propres boutons */
    if (!zone) return false;
    const special = C.bt && C.bt[i]; if (special) { if (typeof special === 'string') return cle(special); special(r); return garde(rien); }
    if (CROIX.includes(i)) {
      if (C.croix) { if (!C.croix[i]) return garde(rien); if (tenu) lache(); if (C.mode === 'touches' || C.tire) { mode = 'touches'; M.vise(null); } return cle(C.croix[i]); }
      if (mode === 'bouton') return false;
      /* du pointeur aux boutons : le plus proche */
      if (tenu) lache(); const b = M.focusables().map(e => { const [x, y] = milieu(e); return [Math.hypot(x - px, y - py), e]; }).sort((a, c) => a[0] - c[0])[0];
      if (b) { mode = 'bouton'; M.vise(b[1]); } return garde(rien);
    }
    if (i === 0) { if (mode === 'touches') return cle(' '); return presse(garde); }
    if (i === 4 || i === 5) { lateral(i === 5 ? 1 : -1); return garde(rien); }
    if (i === 2) return cle(' ');
    if (i === 3) return cle('Enter');
    return false;
  }
  function presse(garde) {
    if (mode === 'pointeur') { appuie(cible(), px, py); return garde(lache); }
    const el = M.choisi(); if (!el || !R.contains(el) || el.dataset.pgrid || /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return false;
    appuie(el, ...milieu(el)); return garde(lache);
  }

  /* ---------- en plein jeu : longue-vue de la cabane, mode photo, orchestre ---------- */
  const PHOTO = {0: ' ', 2: ' ', 1: 'Escape', 9: 'Escape', 3: 't', 4: '-', 6: '-', 5: '+', 7: '+'}, LUNETTE = {1: 'Escape', 9: 'Escape', 3: 'Escape', 4: '-', 6: '-', 5: '+', 7: '+'};
  const NOTES = {14: 'ArrowLeft', 2: 'ArrowLeft', 13: 'ArrowDown', 0: 'ArrowDown', 15: 'ArrowRight', 1: 'ArrowRight'};
  const regarde = () => (panelOpen || mgOpen ? null : document.body.classList.contains('mj-photo') ? PHOTO : document.getElementById('b034Scope') ? LUNETTE : null);
  function monde(ax, ay) {
    if (!regarde()) { if (!R) ['gx', 'gy'].forEach(releve); return false; }
    [['gx', ax, 'ArrowLeft', 'ArrowRight'], ['gy', ay, 'ArrowUp', 'ArrowDown']].forEach(([s, v, a, b]) => { const k = Math.abs(v) < 0.4 ? null : v < 0 ? a : b; if (cles[s] && cles[s].k !== k) releve(s); if (k) enfonce(s, k); });
    return true;
  }
  function boutonMonde(i, p) {
    if (!p) return false;
    const t = regarde(), k = t ? t[i] || FLECHES[i] : !panelOpen && !mgOpen && document.getElementById('orch242') ? NOTES[i] : null;
    if (!k) return !!t;
    enfonce(i, k); pris[i] = () => releve(i); return true;
  }

  /* une vraie souris qui bouge reprend la main */
  addEventListener('pointermove', e => { if (e.isTrusted && e.pointerType === 'mouse' && mode === 'pointeur' && !tenu && (e.movementX || e.movementY)) { px = e.clientX; py = e.clientY; montre(); } }, true);

  window.jeux298 = {racine, tour, bouton: (i, p) => bouton(i, p) || boutonMonde(i, p), monde, sortie: () => { sortie(); Object.keys(pris).forEach(i => delete pris[i]); }, get mode() { return mode; }, get zone() { return zone; }, ou: () => [px, py], va: (x, y) => { px = x; py = y; mode = 'pointeur'; M.vise(null); montre(); }};

  HELP_EXTRA.push(`<div class="item"><b>${__t('🎮 Les mini-jeux à la manette')}</b><small>${__t('Tous les mini-jeux se jouent à la manette. Joystick gauche : le pointeur. A : toucher, ou garder appuyé pour glisser. Croix et LB / RB : aller d’un bouton à l’autre. X : Espace. Y : Entrée. B : quitter.')}</small></div>`);
  AIDE_EXTRA.push(__t('🎮 À la manette, tous les mini-jeux se jouent : joystick pour le pointeur, A pour toucher, B pour quitter'));
})();
