/* ===== Brouillon 99 : Mode gaucher (Compte → Mode gaucher, ou /gaucher) — joystick à droite, boutons à gauche sur mobile ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b099');
  const B = () => { if (!S.b099 || typeof S.b099 !== 'object' || Array.isArray(S.b099)) S.b099 = {}; S.b099.on = S.b099.on ? 1 : 0; return S.b099; };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { void e; } };

  /* le joystick passe à droite ; en paysage, la bande des messages s’arrête avant la carte (les boutons sont maintenant à gauche) */
  const st = document.createElement('style'); st.id = 'b099_css';
  st.textContent = 'body.touch.b099_on #joyzone{left:auto!important;right:0!important}'
    + 'body.touch.b099_on #confortWheel{left:auto!important;right:10px!important}'
    + '@media (max-height:500px){body.touch.b099_on #tstack{right:var(--b099-r,250px)!important;left:var(--b099-l,260px)!important}'
    + 'body.touch.b099_on:not(.chatting) #chat{bottom:200px!important}}';
  document.head.appendChild(st);

  const mb = () => document.getElementById('mbtns');
  let on = false, sig = '';
  /* chaque bouton est placé avec « right: Xpx » dans le style du jeu : on lit cette valeur et on la met à gauche */
  function mirror() {
    const box = mb(); if (!box) return;
    const btns = [...box.querySelectorAll('button')];
    btns.forEach(b => { b.style.left = ''; b.style.right = ''; });
    box.style.left = ''; box.style.right = ''; box.style.transformOrigin = '';
    if (!on) return;
    const cs = getComputedStyle(box);
    box.style.left = cs.right; box.style.right = 'auto';
    if (/right/.test(cs.transformOrigin) || document.body.classList.contains('tablet')) box.style.transformOrigin = 'bottom left';
    btns.forEach(b => { const r = getComputedStyle(b).right; if (r && r !== 'auto') { b.style.left = r; b.style.right = 'auto'; } });
  }
  function apply(v) {
    on = !!v;
    document.body.classList.toggle('b099_on', on);
    sig = ''; mirror(); fixStack();
  }
  /* la bande du milieu en paysage (le jeu la calcule avec les boutons à droite) */
  function fixStack() {
    if (!on || innerHeight > 500) return;
    const r = id => { const e = document.getElementById(id); return e && e.offsetParent !== null ? e.getBoundingClientRect() : null; };
    const topr = r('topr'), stats = r('stats'), cb = r('bChat');
    const R = document.documentElement;
    R.style.setProperty('--b099-r', (innerWidth - (topr ? topr.left : innerWidth - 100) + 8) + 'px');
    R.style.setProperty('--b099-l', ((cb ? cb.right : stats ? stats.right : 200) + 8) + 'px');
  }
  /* le joystick au repos : le jeu le pose à gauche de sa zone, on le remet du côté du bord */
  function joyFix() {
    if (!on || typeof joy === 'undefined' || joy.active) return;
    const z = document.getElementById('joyzone'), jb = document.getElementById('joyBase'); if (!z || !jb) return;
    const m = innerHeight <= 500 ? 72 : 86, x = Math.max(m, (z.clientWidth || 200) - m) + 'px';
    if (jb.style.left !== x) jb.style.left = x;
  }
  addEventListener('resize', () => setTimeout(() => { sig = ''; mirror(); fixStack(); }, 120));
  addEventListener('orientationchange', () => setTimeout(() => { sig = ''; mirror(); fixStack(); }, 400));
  let t = 0;
  HOOK.tick.push(dt => {
    if (!on) return;
    joyFix();
    t -= dt; if (t > 0) return; t = 1;
    /* la disposition change (téléphone, tablette, paysage) : on refait le miroir si besoin */
    const s = [innerWidth, innerHeight, document.body.className].join('|');
    if (s !== sig) { sig = s; mirror(); }
    fixStack();
  });
  apply(lsGet('b099_on', '0') === '1');
  function setOn(v) { if (S) { B().on = v ? 1 : 0; persist(); } lsSet('b099_on', v ? '1' : '0'); apply(v); }

  /* ---------- section dans la fenêtre Compte ---------- */
  const accHtml = () => {
    const v = S ? B().on : 0;
    return '<div class="item" id="b099_acc"><b>🤚 Mode gaucher</b><small>Sur téléphone et tablette : le joystick passe à droite et les boutons (attaque, saut…) à gauche.' + (IS_TOUCH ? '' : ' (Tu joues au clavier : ça ne change rien ici.)') + '</small>'
      + `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px"><button class="btn ${v ? 'alt' : 'green'}" data-act="b099_set" data-k="0" aria-pressed="${!v}">✋ Droitier</button><button class="btn ${v ? 'green' : 'alt'}" data-act="b099_set" data-k="1" aria-pressed="${!!v}">🤚 Gaucher</button></div></div>`;
  };
  const rp0 = window.renderPanel;
  if (typeof rp0 === 'function') {
    window.renderPanel = function () {
      const r = rp0.apply(this, arguments);
      try {
        if (panelOpen === 'account' && S) {
          const body = document.getElementById('panelBody');
          if (body && !document.getElementById('b099_acc')) { const ref = document.getElementById('confort_acc') || body.firstElementChild; if (ref) ref.insertAdjacentHTML('afterend', accHtml()); else body.insertAdjacentHTML('afterbegin', accHtml()); }
        }
      } catch (e) { void e; }
      return r;
    };
  }
  ACTS.b099_set = b => { const v = b.dataset.k === '1'; setOn(v); toast(v ? '🤚 Mode gaucher : joystick à droite' : '✋ Mode droitier : joystick à gauche', '#c9bfff'); renderPanel(); };
  HOOK.start.push(() => {
    try { const raw = S.b099 && S.b099.on; const c = B(); if (raw == null) c.on = lsGet('b099_on', '0') === '1' ? 1 : 0; lsSet('b099_on', c.on ? '1' : '0'); apply(c.on); } catch (e) { void e; }
  });

  CMDS['/gaucher'] = rest => {
    const a = norm(rest || '');
    const v = a === 'on' || a === 'oui' ? true : a === 'off' || a === 'non' ? false : !on;
    setOn(v); toast(v ? '🤚 Mode gaucher activé' : '✋ Mode droitier', '#c9bfff');
    if (!IS_TOUCH) log('Le mode gaucher change les boutons sur téléphone et tablette.', '#c9bfff');
  };
  CMDS['/droitier'] = () => CMDS['/gaucher']('non');
  /* test sur ordinateur : montre les commandes tactiles pour voir la disposition */
  CMDS['/gauchertest'] = () => {
    if (!adminOk()) return;
    const bc = document.body.classList, v = !bc.contains('touch');
    bc.toggle('touch', v); if (v) apply(true);
    try { touchLayout(); } catch (e) { void e; }
    log(v ? 'Admin : commandes tactiles affichées + mode gaucher (refais /gauchertest pour les cacher).' : 'Admin : commandes tactiles cachées.', '#c9bfff');
  };

  ACT_INFO['/gaucher'] = ['jeux', '🤚 Mode gaucher', 'Sur téléphone et tablette : le joystick passe à droite et les boutons à gauche. Réglage aussi dans Compte.'];
  ACTIVITIES.push(['🤚 Mode gaucher', '/compte']);
  HELP_EXTRA.push('<div class="item"><b>🤚 Mode gaucher</b><small>Compte → Mode gaucher (ou /gaucher) : sur téléphone et tablette, le joystick se met à droite et les boutons d’attaque, de saut et d’action à gauche. /droitier pour revenir comme avant.</small></div>');
  AIDE_EXTRA.push('🤚 Mode gaucher (/gaucher ou Compte) : joystick à droite, boutons à gauche');
  CMD_EXTRA.push(['Mode gaucher (oui / non)', '/gaucher', false], ['Test : commandes tactiles sur ordinateur', '/gauchertest', true]);
})();
