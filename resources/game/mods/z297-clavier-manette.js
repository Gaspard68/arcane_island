/* ===== Module 297 : un clavier à l'écran pour écrire à la manette =====
   Bouton central (à changer dans /manette) : il s'ouvre, dans la case choisie ou dans le tchat.
   Croix ou joystick gauche : changer de touche ; A : écrire ; Y : Entrée ; B : fermer ; X : effacer ; LB / RB : bouger le curseur ; LT : majuscules ; RT : accents et signes.
   Le module 110 lit la manette et passe chaque bouton à window.clav297 tant que le clavier est ouvert. */
(() => {
  'use strict';
  const M = window.m110; if (!M) return;

  /* une touche : [ce qu'elle écrit ou fait, sa largeur] ; chaque rangée fait 10 de large */
  const lettres = s => [...s].map(c => [c, 1]);
  const BAS = page => [['page', 1.4], ['/', 1], ['espace', 3], ['.', 1], ['entree', 2], ['fermer', 1.6]].map(t => (t[0] === '/' && page ? ['’', 1] : t));
  const abc = (h, m, b) => [lettres('1234567890'), lettres(h), lettres(m), [['maj', 1], ...lettres(b), ['efface', 1]], BAS(0)];
  const PAGES = {
    abc: __LANG_CODE === 'en' ? abc('qwertyuiop', 'asdfghjkl-', 'zxcvbnm\'') : abc('azertyuiop', 'qsdfghjklm', 'wxcvbn\'-'),
    signes: [lettres(/*fr*/'éèêëàâùûîï'), lettres(/*fr*/'ôöçœæüäñ«»'), lettres('!?,;:…-_()'), [['maj', 1], ...lettres('@#&+*=%"'), ['efface', 1]], BAS(1)],
    nombre: [lettres('123'), lettres('456'), lettres('789'), [['-', 1], ['0', 1], ['.', 1]], [['efface', 1], ['entree', 1], ['fermer', 1]]]
  };
  const TEXTE = /^(text|search|password|email|number|tel|url)$/;
  const ecrit = el => !!el && el.isConnected && !el.disabled && !el.readOnly && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && TEXTE.test(el.type)));
  const visible = el => { const r = el.getBoundingClientRect(); return r.width > 3 && r.height > 3 && getComputedStyle(el).visibility !== 'hidden'; };

  const C = {on: false, el: null, id: '', page: 'abc', maj: 0, l: 2, c: 4, brut: '', debut: '', mode: null, vu: null};
  let box = null, dir = null, tenu = 0, suite = 0; /* tenu : le bouton gardé appuyé (croix, joystick ou effacer) */
  const css = document.createElement('style');
  css.textContent = /*fr*/'#clav297#clav297{visibility:visible!important;position:fixed;left:50%;bottom:calc(8px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:100000;width:min(720px,calc(100vw - 12px));box-sizing:border-box;padding:8px;display:flex;flex-direction:column;gap:5px;background:#fffdf4;color:#1d2340;border:4px solid #1d2340;border-radius:16px;box-shadow:0 8px 24px rgba(0,0,0,.4);font-family:inherit;user-select:none}#clav297.nb{width:min(360px,calc(100vw - 12px))}'
    + '#clav297 .vue{min-height:34px;max-height:64px;overflow:hidden;box-sizing:border-box;background:#fff;border:3px solid #1d2340;border-radius:10px;padding:3px 10px;font-size:18px;font-weight:700;white-space:pre-wrap;overflow-wrap:anywhere;display:flex;flex-direction:column;justify-content:flex-end}#clav297 .vue i{display:inline-block;width:3px;height:1.1em;margin:0 1px;background:#e0552b;vertical-align:-3px}#clav297 .vue em{font-style:normal;font-weight:500;opacity:.6}'
    + '#clav297 .rg{display:flex;gap:4px}#clav297 .rg button{min-width:0;height:clamp(30px,7.2vh,46px);padding:0;border:2px solid #1d2340;border-radius:9px;background:#fff;color:#1d2340;font:800 18px system-ui,sans-serif;cursor:pointer;overflow:hidden;white-space:nowrap}#clav297 .rg button.f{background:#e3e0f5;font-size:14px}#clav297 .rg button.v{background:#7ee0a1}#clav297 .rg button.on{background:#8f7bff;color:#fff}#clav297 .rg button.ici{background:#ffd84a;color:#1d2340;outline:4px solid #e0552b;outline-offset:-1px}'
    + '@media(max-width:480px){#clav297 .rg button.f{font-size:12px}}#clav297 .aide{font-size:12px;font-weight:600;text-align:center;line-height:1.35}';
  document.head.append(css);

  const rangs = () => PAGES[C.page];
  const milieu = (rg, c) => { const tot = rg.reduce((s, t) => s + t[1], 0); let x = 0; for (let i = 0; i < c; i++) x += rg[i][1]; return (x + rg[c][1] / 2) / tot; };
  const NOM = {maj: '⇧', efface: '⌫', espace: __t('Espace'), entree: __t('Entrée'), fermer: __t('Fermer')};
  const nom = t => (t === 'page' ? (C.page === 'signes' ? 'abc' : 'é ! ?') : NOM[t] || (C.maj ? t.toUpperCase() : t));
  const LIRE = {maj: __t('Majuscules'), efface: __t('Effacer'), page: __t('Accents et signes')};
  /* les dessins des boutons, comme sur la manette branchée */
  const boutons = () => { let id = ''; try { id = (Array.from(navigator.getGamepads() || []).find(p => p && p.connected) || {}).id || ''; } catch (e) { void e; } return /054c|playstation|dualsense|dualshock|wireless controller/i.test(id) ? ['✕', '△', '○', '□', 'L1 / R1', 'L2', 'R2'] : ['A', 'Y', 'B', 'X', 'LB / RB', 'LT', 'RT']; };

  function dessine() {
    if (!box) {
      box = document.createElement('div'); box.id = 'clav297'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', __t('Clavier à l’écran'));
      box.addEventListener('pointerdown', e => e.preventDefault()); /* la case où on écrit garde le curseur */
      box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; C.l = +b.dataset.l; C.c = +b.dataset.c; appuie(); });
      document.body.append(box);
    }
    const [a, y, b, x, lr, lt, rt] = boutons(), nb = C.page === 'nombre';
    box.className = nb ? 'nb' : '';
    box.innerHTML = '<div class="vue" aria-live="polite"><span></span></div>' + rangs().map((rg, l) => '<div class="rg">' + rg.map(([t, w], c) => `<button type="button" tabindex="-1" data-l="${l}" data-c="${c}" style="flex:${w} 1 0" class="${t.length > 1 ? 'f' : ''}${t === 'entree' ? ' v' : ''}${t === 'maj' && C.maj ? ' on' : ''}"${LIRE[t] ? ` aria-label="${LIRE[t]}"` : ''}>${esc(nom(t))}${t === 'maj' && C.maj === 2 ? '⇧' : ''}</button>`).join('') + '</div>').join('')
      + `<div class="aide">${__tt`${a} : écrire · ${y} : Entrée · ${x} : effacer · ${b} : fermer`}${nb ? '' : '<br>' + __tt`${lt} : majuscules · ${rt} : accents et signes · ${lr} : bouger le curseur`}</div>`;
    C.vu = null; ici(); apercu();
  }
  const ici = () => box.querySelectorAll('button').forEach(b => b.classList.toggle('ici', +b.dataset.l === C.l && +b.dataset.c === C.c));

  /* ---------- la case où on écrit ---------- */
  /* une fenêtre redessinée remplace sa case : on la retrouve par son nom */
  function cible() {
    if (ecrit(C.el) && visible(C.el)) return C.el;
    const el = C.id && document.getElementById(C.id); if (!ecrit(el) || !visible(el)) return null;
    C.el = el; pose(el); return el;
  }
  function pose(el) { C.mode = el.getAttribute('inputmode'); el.setAttribute('inputmode', 'none'); /* pas le clavier du téléphone en plus */ el.focus({preventScroll: true}); }
  function rend(el) { if (C.mode == null) el.removeAttribute('inputmode'); else el.setAttribute('inputmode', C.mode); }
  /* un nombre à moitié écrit (« 2. ») se lit vide dans la case : on garde ce qui a été tapé */
  const valeur = el => (el.type === 'number' && !el.value ? C.brut : el.value);
  const choix = el => { let s = null; try { s = el.selectionStart; } catch (e) { void e; } const n = valeur(el).length; return s == null ? [n, n] : [s, el.selectionEnd]; };
  const curseur = (el, p) => { try { el.setSelectionRange(p, p); } catch (e) { void e; } };
  function change(el, v, p, genre, data) {
    C.brut = v; el.value = v; curseur(el, p);
    el.dispatchEvent(new InputEvent('input', {bubbles: true, inputType: genre, data}));
    apercu();
  }
  function tape(t) {
    const el = cible(); if (!el) return ferme();
    if (el.type === 'number' && !/^[\d.-]$/.test(t)) return;
    const v = valeur(el), [a, b] = choix(el); if (el.maxLength >= 0 && v.length - (b - a) + t.length > el.maxLength) { sfx('click', 0.02); return; }
    change(el, v.slice(0, a) + t + v.slice(b), a + t.length, 'insertText', t);
  }
  function efface() {
    const el = cible(); if (!el) return ferme(); const v = valeur(el), [a, b] = choix(el); if (!b) return;
    const d = a === b ? a - ([...v.slice(0, a)].pop() || '').length : a; change(el, v.slice(0, d) + v.slice(b), d, 'deleteContentBackward', null);
  }
  function bouge(n) { const el = cible(); if (!el) return; const [a, b] = choix(el); curseur(el, Math.max(0, Math.min(valeur(el).length, (n < 0 ? a : b) + n))); apercu(); }
  function apercu() {
    const el = cible(); if (!el || !box) return; const v = valeur(el), [, p] = choix(el), vu = v + '|' + p; if (C.vu === vu) return; C.vu = vu;
    const m = el.type === 'password' ? '•'.repeat(v.length) : v, q = Math.max(0, p - 120);
    box.querySelector('.vue span').innerHTML = (q ? '…' : '') + esc(m.slice(q, p)) + '<i></i>' + (v ? esc(m.slice(p, p + 40)) : `<em>${esc(el.placeholder || '')}</em>`);
  }

  /* ---------- ouvrir, fermer, Entrée ---------- */
  function trouve() {
    const a = document.activeElement; if (ecrit(a) && visible(a)) return a;
    const f = M.choisi(); if (ecrit(f) && visible(f)) return f;
    const r = M.racine() || (M.ouverte() ? document : null);
    return r && [...r.querySelectorAll('input, textarea')].find(e => ecrit(e) && visible(e)) || null;
  }
  function ouvre(el) {
    el = ecrit(el) ? el : trouve();
    if (!el) {
      if (M.racine() || M.ouverte() || !running || voyage) { try { toast(__t('⌨️ Il n’y a rien à écrire ici'), '#c9bfff'); } catch (e) { void e; } return; }
      openChat(''); el = document.getElementById('chatInput');
    }
    if (C.on) ferme();
    Object.assign(C, {on: true, el, id: el.id, maj: 0, brut: el.value, debut: el.value, page: el.type === 'number' || /^(numeric|decimal)$/.test(el.getAttribute('inputmode') || '') ? 'nombre' : 'abc'});
    [C.l, C.c] = C.page === 'nombre' ? [1, 1] : [2, 4]; dir = null; tenu = 0;
    pose(el); curseur(el, el.value.length); dessine(); sfx('click', 0.05);
  }
  function range() {
    C.on = false; dir = null; tenu = 0; if (box) { box.remove(); box = null; }
    const el = C.el; C.el = null; if (!el) return; rend(el);
    if (el.isConnected && el.value !== C.debut) el.dispatchEvent(new Event('change', {bubbles: true}));
    el.blur();
  }
  function ferme() { if (!C.on) return; const tchat = C.id === 'chatInput'; range(); if (tchat && chatOpen) closeChat(); }
  function entree() {
    const el = cible(); if (!el) return ferme();
    if (el.tagName === 'TEXTAREA') { tape('\n'); return; }
    if (el.id === 'lu') { ouvre(document.getElementById('lp')); return; } /* connexion : le pseudo, puis le mot de passe */
    const tchat = chatOpen, ev = new KeyboardEvent('keydown', {key: 'Enter', code: 'Enter', bubbles: true, cancelable: true}), libre = el.dispatchEvent(ev);
    el.dispatchEvent(new KeyboardEvent('keyup', {key: 'Enter', code: 'Enter', bubbles: true}));
    if (!tchat && chatOpen) closeChat(); /* Entrée dans la case d'une fenêtre n'ouvre pas le tchat */
    if (libre && el.isConnected && el.form) el.form.requestSubmit();
    if (C.on && C.el === el) range();
  }

  /* ---------- les touches ---------- */
  function va(dx, dy) {
    const R = rangs();
    if (dx) C.c = (C.c + dx + R[C.l].length) % R[C.l].length;
    if (dy) { const x = milieu(R[C.l], C.c); C.l = (C.l + dy + R.length) % R.length; let m = 9; R[C.l].forEach((t, i) => { const d = Math.abs(milieu(R[C.l], i) - x); if (d < m - 1e-6) { m = d; C.c = i; } }); }
    ici();
  }
  function tourne() { if (C.page === 'nombre') return; C.page = C.page === 'abc' ? 'signes' : 'abc'; dessine(); }
  function majuscules() { if (C.page === 'nombre') return; C.maj = (C.maj + 1) % 3; dessine(); } /* une lettre, toutes les lettres, non */
  function appuie() {
    const t = rangs()[C.l][C.c][0], f = {maj: majuscules, page: tourne, efface, entree, fermer: ferme}[t];
    if (f) { f(); return; }
    tape(t === 'espace' ? ' ' : C.maj ? t.toUpperCase() : t); sfx('click', 0.03);
    if (C.maj === 1 && C.on && t !== 'espace') { C.maj = 0; dessine(); }
  }
  const CROIX = {12: [0, -1], 13: [0, 1], 14: [-1, 0], 15: [1, 0]};
  const FAIT = {0: appuie, 1: ferme, 3: entree, 4: () => bouge(-1), 5: () => bouge(1), 6: majuscules, 7: tourne};
  /* un bouton de la manette, appuyé ou relâché */
  function bouton(i, p) {
    if (CROIX[i] || i === 2) { if (p) { tenu = i; suite = performance.now() + 380; if (i === 2) efface(); else va(...CROIX[i]); } else if (tenu === i) tenu = 0; return; }
    if (!p) return;
    if (FAIT[i]) FAIT[i](); else if (M.actOf(i) === 'clavier') ferme();
  }
  /* à chaque image : le joystick, et la répétition quand on garde un bouton appuyé */
  function tour(ax, ay) {
    if (!cible()) { ferme(); return; }
    const n = performance.now(), d = Math.hypot(ax, ay) < 0.5 ? null : Math.abs(ax) > Math.abs(ay) ? (ax < 0 ? 14 : 15) : ay < 0 ? 12 : 13;
    if (d !== dir) { if (dir && tenu === dir) tenu = 0; dir = d; if (d) bouton(d, true); }
    else if (tenu && n > suite) { suite = n + 90; if (tenu === 2) efface(); else va(...CROIX[tenu]); }
    if (C.on) apercu();
  }
  window.clav297 = {get on() { return C.on; }, etat: C, ecrit, ouvre, ferme, bouton, tour, touche: () => rangs()[C.l][C.c][0]};

  HELP_EXTRA.push(`<div class="item"><b>${__t('⌨️ Écrire à la manette')}</b><small>${__t('Appuie sur le bouton central : un clavier s’ouvre à l’écran. Croix pour changer de touche, A pour écrire, Y pour Entrée, X pour effacer, B pour fermer. Dans une fenêtre, choisis une case et appuie sur A. Si l’ordinateur garde le bouton central pour lui, choisis un autre bouton dans /manette.')}</small></div>`);
  AIDE_EXTRA.push(__t('⌨️ À la manette, le bouton central ouvre un clavier à l’écran pour écrire'));
})();
