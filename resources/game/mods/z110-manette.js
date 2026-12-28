/* ===== Module 110 : jouer à la manette (Xbox, PlayStation, ou toute manette « standard » branchée à l’ordinateur) =====
   2.217 : manette bien meilleure
   - chaque bouton se choisit (/manette → Changer, puis appuie sur le bouton), comme les touches du clavier sur PC ;
     la manette appuie sur la touche du clavier choisie pour l’action (donc les touches au choix du PC marchent aussi) ;
   - joystick droit : regarder à gauche, à droite, en haut, en bas (vue de derrière et 1re personne ; vue libre et vue tournante aussi ; en vue de dessus il passe en vue de derrière) ;
   - fenêtre ouverte : joystick gauche (ou droit) pour faire défiler, croix pour aller d’un bouton à l’autre, A pour appuyer, B pour fermer ;
   - vibrations quand on prend un coup, sensibilité et inversion du joystick droit. */
(() => {
  'use strict';

  if (!navigator.getGamepads) return;
  const DEAD = 0.22;
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { void e; } };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;

  /* les actions (comme les touches du PC) : [id, nom, touche du clavier ou fonction] */
  const ACTS_PAD = [
    ['saut', __t('Sauter'), 'saut'], ['attaque', __t('Attaquer (maintenu : en boucle)'), null], ['interagir', __t('Parler, interagir, apprivoiser'), 'interagir'],
    ['roulade', __t('Roulade'), 'k'], ['parade', __t('Parade'), 'o'], ['potion', __t('Potion de vie'), 'potion'], ['mana', __t('Potion de mana'), 'mana'],
    ['special', __t('Attaque spéciale'), 'special'], ['transfo', __t('Transformation'), 'transfo'], ['monture', __t('Monter ou descendre de sa monture'), 'monture'],
    ['voler', __t('Voler'), 'voler'], ['autoclic', __t('Auto-clic (VIP)'), 'n'], ['vue', __t('Changer de vue'), 'vue'], ['roue', __t('Roue des emotes'), 'roue'],
    ['armePrec', __t('Arme précédente'), null], ['armeSuiv', __t('Arme suivante'), null], ['menu', __t('Menu (fenêtre ouverte : la fermer)'), null],
    ['role', __t('Action de groupe (mon rôle)'), null], ['cri', __t('Cri de ta monture'), null], ['sac', __t('Sac'), 'sac'], ['quetes', __t('Quêtes'), 'quetes'], ['ecurie', __t('Écurie'), 'ecurie'], ['carte', __t('Grande carte'), null],
    ['commandes', __t('Commandes'), 'commandes'], ['joueurs', __t('Multijoueur'), 'joueurs'], ['village', __t('Village entre amis'), null], ['notifs', __t('Notifications'), null], ['simple', __t('Écran simple (oui / non)'), null], ['coffre', __t('Ouvrir un coffre de session'), null], ['serie', __t('Série, compagnons, rivaux et mystère'), null], ['duo', __t('Jouer à deux sur cet écran'), null], ['sacpret', __t('Prendre le sac prêt suivant'), null], ['graph', __t('Graphismes'), null], ['repere', __t('Marquer un endroit pour ton groupe'), null], ['sauver', __t('Sauvegarder tout de suite'), null], ['ou', __t('Où trouver ça ?'), null], ['minicarte', __t('Taille de la mini-carte'), null], ['bateau', __t('Piloter ton bateau, ou en descendre'), null], ['cartemer', __t('Carte de la Grande Mer'), null], ['cap', __t('Rendre la barre au bateau (il suit le cap)'), null], ['clavier', __t('Clavier à l’écran (écrire à la manette)'), null], ['tchat', __t('Tchat'), 'enter'], ['son', __t('Couper le son'), 'son']
  ];
  const MER_ACT = {bateau: () => CMDS['/monbateau'](''), cartemer: () => openPanel('mer286'), cap: () => window.MER2.rendre()};
  const ACT = {}; ACTS_PAD.forEach(a => { ACT[a[0]] = a; });
  /* les touches du PC par défaut, si le module des touches au choix n'est pas là */
  const PC_DEF = {saut: ' ', interagir: 'e', potion: 'h', mana: 'u', special: 'g', transfo: 't', monture: 'r', voler: 'f', vue: 'v', roue: '0', sac: 'i', quetes: 'j', ecurie: 'b', commandes: 'c', joueurs: 'p', son: 'm'};
  const pcKey = a => { const k = ACT[a] && ACT[a][2]; if (!k) return null; if (k.length === 1 || k === 'enter') return k; try { if (typeof window.confortKeyOf === 'function') return window.confortKeyOf(k); } catch (e) { void e; } return PC_DEF[k] || null; };

  const BTN = [__t('A / Croix'), __t('B / Rond'), __t('X / Carré'), __t('Y / Triangle'), 'LB / L1', 'RB / R1', 'LT / L2', 'RT / R2', __t('Select / Share'), __t('Start / Options'),
    __t('Clic joystick gauche (L3)'), __t('Clic joystick droit (R3)'), __t('Croix ↑'), __t('Croix ↓'), __t('Croix ←'), __t('Croix →'), __t('Bouton central'), __t('Pavé tactile (PlayStation)')];
  const DEF = {0: 'saut', 1: 'roulade', 2: 'attaque', 3: 'interagir', 4: 'potion', 5: 'special', 6: 'parade', 7: 'attaque', 8: 'monture', 9: 'menu', 10: 'voler', 11: 'autoclic', 12: 'vue', 13: 'roue', 14: 'armePrec', 15: 'armeSuiv', 16: 'clavier', 17: 'sac'};
  let BIND = {}; try { BIND = JSON.parse(lsGet('pad_binds', '{}')) || {}; } catch (e) { BIND = {}; }
  Object.keys(BIND).forEach(i => { if (BIND[i] === 'viser') BIND[i] = 'carte'; }); /* l'ancien bouton « Voyage rapide » ouvre la grande carte */
  if (BIND[16] === '' && !Object.values(BIND).includes('clavier')) delete BIND[16]; /* bouton central libéré avant l'arrivée du clavier à l'écran */
  const actOf = i => (BIND[i] !== undefined ? BIND[i] : DEF[i]) || '';
  const saveBind = () => lsSet('pad_binds', JSON.stringify(BIND));
  const OPT = {sens: +lsGet('pad_sens', '5') || 5, inv: lsGet('pad_inv', '') === '1', vib: lsGet('pad_vib', '1') !== '0'};

  const prev = {};
  let usingJoy = false, seen = false, waitAct = null, lastT = 0, focusEl = null, viewHint = false;
  const key = (k, down) => {
    try { window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {key: k === ' ' ? ' ' : k === 'escape' ? 'Escape' : k === 'enter' ? 'Enter' : k, bubbles: true, cancelable: true})); } catch (e) { void e; }
  };
  const pressed = b => !!b && (b.pressed || b.value > 0.5);
  const winOpen = () => !!panelOpen || (typeof mapOpen !== 'undefined' && mapOpen) || !!mgOpen;

  window.addEventListener('gamepadconnected', e => { if (!seen) { seen = true; try { toast(__tt`🎮 Manette branchée : ${String(e.gamepad.id || 'manette').slice(0, 40)} (réglages : /manette)`, '#7ee0a1'); } catch (er) { void er; } } });

  /* ---------- une action (appui ou relâchement) ---------- */
  let roueT = 0;
  function doAct(a, down) {
    if (!a) return;
    if (window.roue233 && (a === 'armePrec' || a === 'armeSuiv')) { if (down) { roueT = running && !panelOpen ? performance.now() : 0; return; } if (!roueT) return; roueT = 0; down = true; } /* appui court : arme suivante ; appui long : la roue */
    if (a === 'role') { if (down && running && !panelOpen && window.agir233) window.agir233(); return; }
    if (a === 'cri') { if (down && running && !panelOpen && window.crier239) window.crier239(); return; }
    if (down && typeof window.inp134 === 'function') window.inp134();
    if (a === 'clavier' || a === 'tchat') { if (down && running && !winOpen() && window.clav297) window.clav297.ouvre(); return; }
    if (a === 'attaque') { atkHeld = down && running && !panelOpen; return; }
    if (!down && (a === 'armePrec' || a === 'armeSuiv' || a === 'menu' || a === 'carte' || a === 'village' || a === 'notifs' || a === 'simple' || a === 'coffre' || a === 'serie' || a === 'duo' || a === 'sacpret' || a === 'graph')) return;
    if (a === 'sacpret') { if (running && !panelOpen && window.nxSacs) try { window.nxSacs.next(); } catch (e) { void e; } return; }
    if (a === 'repere') { if (running && !panelOpen && CMDS['/repere']) try { CMDS['/repere'](''); } catch (e) { void e; } return; } /* liste 6 */
    if (a === 'ou') { if (running && !panelOpen && CMDS['/outrouver']) try { CMDS['/outrouver'](''); } catch (e) { void e; } return; } /* liste 8 */
    if (a === 'minicarte') { if (running && !panelOpen && CMDS['/minicarte']) try { CMDS['/minicarte'](''); } catch (e) { void e; } return; }
    if (MER_ACT[a]) { if (down && running && !panelOpen && !winOpen() && window.MER2) try { MER_ACT[a](); } catch (e) { void e; } return; } /* la Grande Mer */
    if (a === 'sauver') { if (running && CMDS['/sauvegarde']) try { CMDS['/sauvegarde'](''); } catch (e) { void e; } return; }
    if (a === 'graph') { if (running && !panelOpen && CMDS['/graphismes']) try { CMDS['/graphismes'](''); } catch (e) { void e; } return; }
    if (a === 'duo') { if (running && !panelOpen && CMDS['/deuxjoueurs']) try { CMDS['/deuxjoueurs'](); } catch (e) { void e; } return; }
    if (a === 'serie') { if (running && !panelOpen && CMDS['/serie']) try { CMDS['/serie'](); } catch (e) { void e; } return; }
    if (a === 'coffre') { if (running && !panelOpen && CMDS['/coffre']) try { CMDS['/coffre'](); } catch (e) { void e; } return; }
    if (a === 'simple') { if (running && !panelOpen && CMDS['/simple']) try { CMDS['/simple'](); } catch (e) { void e; } return; }
    if (a === 'notifs') { if (running && !panelOpen && window.nc129) try { window.nc129.open(); } catch (e) { void e; } return; }
    if (a === 'village') { if (running && !panelOpen && CMDS['/village']) try { CMDS['/village'](); } catch (e) { void e; } return; }
    if (a === 'armePrec' || a === 'armeSuiv') {
      if (running && !panelOpen && S) { const n = handCount(); if (n > 0) { const s = ((S.slot || 0) + (a === 'armeSuiv' ? 1 : n - 1)) % n; key(String(s + 1), true); key(String(s + 1), false); } }
      return;
    }
    if (a === 'menu') { if (winOpen()) key('escape', true); else if (running) { try { openPanel('cmds'); } catch (e) { void e; } } return; }
    if (a === 'carte') { if (typeof mapOpen !== 'undefined' && mapOpen) key('escape', true); else if (running && !panelOpen) try { if (window.MER2 && worldId === window.MER2.MER) openPanel('mer286'); /* en mer : la carte où la croix choisit une île */ else openBigMap(); } catch (e) { void e; } return; }
    const k = pcKey(a); if (k) key(k, down);
  }

  /* ---------- fenêtres : aller d'un bouton à l'autre ---------- */
  const fcss = document.createElement('style');
  fcss.textContent = '.padFocus{outline:4px solid #ffd84a!important;outline-offset:2px;box-shadow:0 0 0 7px rgba(29,35,64,.55)!important}#padCell#padCell{visibility:visible!important}' /* une règle cache ce qui flotte au-dessus d'une fenêtre ouverte : pas le carré jaune */;
  document.head.appendChild(fcss);
  /* la fenêtre du dessus : une fenêtre du menu, ou une grande fenêtre à part (dessin, mélodie, bataille navale…) */
  const ecranConnexion = () => { const e = running ? null : document.getElementById('login'); return e && e.offsetWidth ? e : null; };
  const winRoot = () => { const L = document.querySelectorAll('.k2ov'); return L.length ? L[L.length - 1] : (window.jeux298 && window.jeux298.racine()) || (panelOpen ? document.getElementById('panel') : ecranConnexion()); };
  /* les barres de boutons pendant le jeu : la croix choisit, A appuie (Y dans l’atelier des parcours, où A sert à sauter) */
  const barRoot = () => winRoot() || winOpen() ? null : document.querySelector('#k2ctrl, #k2bar') || [...document.querySelectorAll('.nxbar, #axbar')].find(e => e.offsetWidth && e.querySelector('button')) || null;
  const winOuEcran = () => !!winRoot() || winOpen();
  const rootNow = () => winRoot() || barRoot();
  const scroller = () => { const r = winRoot(); return !r ? null : r.id === 'panel' ? document.getElementById('panelBody') : r.querySelector('.card'); };
  let lastBox = null, cell = {x: 0, y: 0}, neuf = true, cellEl = null; /* le carré choisi dans un dessin (data-pgrid="colonnes,lignes") */
  const gridOf = el => { const g = el && el.dataset && el.dataset.pgrid; if (!g) return null; const [w, h] = g.split(',').map(Number), r = el.getBoundingClientRect(), k = Math.min(r.width / w, r.height / h); return {w, h, k, x: r.left + (r.width - w * k) / 2, y: r.top + (r.height - h * k) / 2}; };
  /* la carte de la mer : le nom de l'île sous le carré jaune s'affiche, comme avec la souris */
  const survole = (el, g) => { if (el.dataset.psurvol != null) el.dispatchEvent(new PointerEvent('pointermove', {clientX: g.x + (cell.x + 0.5) * g.k, clientY: g.y + (cell.y + 0.5) * g.k, pointerType: 'mouse', bubbles: true})); };
  function showCell() {
    const g = gridOf(focusEl); if (!g) { if (cellEl) { cellEl.remove(); cellEl = null; } return; }
    cell.x = Math.max(0, Math.min(g.w - 1, cell.x)); cell.y = Math.max(0, Math.min(g.h - 1, cell.y));
    if (!cellEl) { cellEl = document.createElement('div'); cellEl.id = 'padCell'; document.body.appendChild(cellEl); }
    cellEl.style.cssText = `position:fixed;pointer-events:none;box-sizing:border-box;z-index:60;border:3px solid #ffd84a;box-shadow:0 0 0 2px #1d2340,inset 0 0 0 2px #1d2340;left:${g.x + cell.x * g.k}px;top:${g.y + cell.y * g.k}px;width:${g.k}px;height:${g.k}px`;
  }
  function focusables() {
    const root = rootNow(); if (!root) return [];
    return [...root.querySelectorAll('button, summary, input, select, textarea, a[href], [data-act], [data-pgrid]')].filter(el => {
      if (el.disabled) return false; const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false;
      const s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none';
    });
  }
  function setFocus(el) {
    if (focusEl && focusEl !== el) focusEl.classList.remove('padFocus');
    focusEl = el; if (!el) return;
    el.classList.add('padFocus');
    if (neuf && el.dataset.psurvol != null) { const g = gridOf(el); neuf = false; cell.x = g.w >> 1; cell.y = g.h >> 1; } /* carte de la mer : le carré part du milieu, là où tu es */
    try { el.scrollIntoView({block: 'nearest', inline: 'nearest'}); } catch (e) { void e; }
    lastBox = el.getBoundingClientRect();
  }
  function moveFocus(dx, dy) {
    const L = focusables(); if (!L.length) return;
    if (!focusEl || !L.includes(focusEl)) { /* la fenêtre vient d’être redessinée : on reprend au même endroit */
      const b = lastBox, near = b && L.map(el => { const r = el.getBoundingClientRect(); return [Math.hypot(r.left + r.width / 2 - b.left - b.width / 2, r.top + r.height / 2 - b.top - b.height / 2), el]; }).sort((p, q) => p[0] - q[0])[0];
      setFocus(near && near[0] < 24 ? near[1] : L.find(el => el.id !== 'panelClose' && !('x' in el.dataset)) || L[0]); if (!near || near[0] >= 24) return;
    }
    const g = gridOf(focusEl);
    if (g) { const nx = cell.x + dx, ny = cell.y + dy; if (nx >= 0 && ny >= 0 && nx < g.w && ny < g.h) { cell.x = nx; cell.y = ny; survole(focusEl, g); return; } }
    if (dx && focusEl.type === 'range') { const st = (+focusEl.max - +focusEl.min) / 20 || 1; focusEl.value = +focusEl.value + dx * Math.max(st, +focusEl.step || 0); ['input', 'change'].forEach(n => focusEl.dispatchEvent(new Event(n, {bubbles: true}))); return; }
    const r0 = focusEl.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    let best = null, bs = 1e9;
    for (const el of L) {
      if (el === focusEl) continue; const r = el.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy;
      const along = x * dx + y * dy; if (along <= 4) continue;
      const side = Math.abs(x * dy - y * dx), sc = along + side * 2.5; if (sc < bs) { bs = sc; best = el; }
    }
    if (best) setFocus(best);
  }
  function pressFocus() {
    if (!focusEl || !document.body.contains(focusEl)) {
      const b = lastBox, el = b && focusables().find(q => { const r = q.getBoundingClientRect(); return Math.hypot(r.left - b.left, r.top - b.top) < 8; });
      if (el) setFocus(el); else { moveFocus(0, 1); return; }
    }
    const g = gridOf(focusEl);
    if (g) { const at = {clientX: g.x + (cell.x + 0.5) * g.k, clientY: g.y + (cell.y + 0.5) * g.k, bubbles: true, cancelable: true}, el = focusEl; el.dispatchEvent(new PointerEvent('pointerdown', at)); el.dispatchEvent(new PointerEvent('pointerup', at)); el.dispatchEvent(new MouseEvent('click', at)); return; }
    if (window.clav297 && window.clav297.ecrit(focusEl)) { window.clav297.ouvre(focusEl); return; }
    const tag = focusEl.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') { focusEl.focus(); if (tag === 'SELECT') try { focusEl.showPicker(); } catch (e) { void e; } return; }
    focusEl.click();
  }
  function scrollPanel(v, dt) {
    const pb = scroller(); if (!pb) return;
    pb.scrollTop += v * 1100 * dt;
  }

  /* ---------- regarder avec le joystick droit ---------- */
  function look(rx, ry, dt) {
    if (!running || winOpen() || voyage) return;
    const s = 0.4 + OPT.sens * 0.42, iy = OPT.inv ? -1 : 1;
    if (orb) { orbLook(-rx * s * dt, ry * iy * s * 0.6 * dt); return; }
    if (!fpv && !tpv) {
      if (Math.abs(rx) > 0.6) { try { tpv = true; tpYaw = player.rot + Math.PI; localStorage.setItem(VIEW_KEY, 'tp'); } catch (e) { void e; } if (!viewHint) { viewHint = true; toast(__t('🎥 Vue de derrière : le joystick droit fait tourner la caméra (croix ↑ pour changer de vue)'), '#c9bfff'); } }
      else if (Math.abs(ry) > DEAD) camZoom = Math.max(0.6, Math.min(1.5, camZoom + ry * dt * 0.8));
      return;
    }
    if (fpv) { player.rot -= rx * s * dt; fpvPitch = Math.max(-1.25, Math.min(1.25, fpvPitch - ry * iy * s * 0.8 * dt)); }
    else { tpYaw -= rx * s * dt; tpLift = Math.max(-5, Math.min(12, tpLift + ry * iy * s * 6 * dt)); }
  }

  /* ---------- la boucle ---------- */
  let raf = 0;
  function loop(ts) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, lastT ? ((ts || performance.now()) - lastT) / 1000 : 0.016); lastT = ts || performance.now();
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = Array.from(pads || []).find(p => p && p.connected);
    const cl = window.clav297, jx = window.jeux298; /* clavier à l'écran, mini-jeux */
    if (!gp) { if (jx) jx.sortie(); if (cl && cl.on) cl.ferme(); if (usingJoy) { joy.active = false; joy.x = joy.y = 0; usingJoy = false; } return; }
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, m = Math.hypot(ax, ay), rx = gp.axes[2] || 0, ry = gp.axes[3] || 0, rm = Math.hypot(rx, ry);
    /* clavier à l'écran : toute la manette sert à écrire */
    if (cl && cl.on) {
      if (usingJoy) { joy.active = false; joy.x = joy.y = 0; joy.id = null; usingJoy = false; }
      if (cellEl) { cellEl.remove(); cellEl = null; }
      cl.tour(ax, ay); gp.buttons.forEach((b, i) => { const p = pressed(b); if (p === !!prev[i]) return; prev[i] = p; if (cl.on) cl.bouton(i, p); else if (!p) doAct(actOf(i), false); }); return;
    }
    /* roue des armes : on garde la croix gauche ou droite, et un joystick vise */
    const ro = window.roue233; if (roueT && !ro.on && performance.now() - roueT > 320) { ro.ouvrir(); if (!ro.on) roueT = 0; }
    if (ro && ro.on) { ro.viser(rm > m ? rx : ax, rm > m ? ry : ay, 0.45); joy.active = false; joy.x = joy.y = 0; gp.buttons.forEach((b, i) => { const p = pressed(b); if (!p && prev[i] && /^arme/.test(actOf(i))) { roueT = 0; ro.fermer(); } prev[i] = p; }); return; }
    /* déplacement : on ne touche pas au joystick tactile s'il est utilisé */
    if (jx && jx.monde(ax, ay)) { if (usingJoy) { joy.active = false; joy.x = joy.y = 0; joy.id = null; usingJoy = false; } } /* longue-vue, mode photo : le joystick tourne la caméra */
    else if (!joy.active || joy.id === 'pad') {
      if (m > DEAD && running && !winOpen()) { const k = Math.min(1, (m - DEAD) / (1 - DEAD)) / m; joy.active = true; joy.id = 'pad'; joy.x = ax * k; joy.y = ay * k; usingJoy = true; try { mouse.active = false; } catch (e) { void e; } }
      else if (usingJoy) { joy.active = false; joy.x = joy.y = 0; joy.id = null; usingJoy = false; }
    }
    const dansJeu = jx && jx.tour(winRoot(), ax, ay, dt); /* mini-jeu : le joystick gauche joue, le droit fait défiler */
    if (winRoot()) {
      const v = !dansJeu && Math.abs(ay) > DEAD ? ay : Math.abs(ry) > DEAD ? ry : 0;
      if (v) scrollPanel(Math.sign(v) * Math.pow((Math.abs(v) - DEAD) / (1 - DEAD), 1.5), dt);
    } else if (rm > DEAD) look(Math.abs(rx) > DEAD * 0.7 ? rx : 0, Math.abs(ry) > DEAD * 0.7 ? ry : 0, dt);
    if (focusEl && (!rootNow() || !rootNow().contains(focusEl))) { setFocus(null); const b = winRoot() && lastBox, el = b && focusables().find(q => { const r = q.getBoundingClientRect(); return Math.hypot(r.left - b.left, r.top - b.top) < 8; }); if (el) setFocus(el); } /* fenêtre redessinée : le bouton au même endroit reste choisi */
    if (!rootNow()) { lastBox = null; neuf = true; }
    showCell();
    /* boutons */
    gp.buttons.forEach((b, i) => {
      const p = pressed(b); if (p === !!prev[i]) return; prev[i] = p;
      if (p) try { mouse.active = false; } catch (e) { void e; }
      if (waitAct) { /* « Changer » : le prochain bouton appuyé */
        if (!p) return;
        /* un bouton par action : l'ancien bouton de cette action n'en fait plus rien */
        Object.keys(BTN).forEach(x => { if (+x !== i && actOf(x) === waitAct) { if (DEF[x]) BIND[x] = ''; else delete BIND[x]; } });
        BIND[i] = waitAct; if (DEF[i] === waitAct) delete BIND[i];
        saveBind(); toast(__tt`🎮 ${ACT[waitAct][1]} : ${BTN[i] || __tt`bouton ${i}`}`, '#7ee0a1'); sfx('click', 0.05);
        waitAct = null; prev[i] = true; if (panelOpen === 'b110') renderPanel(); return;
      }
      if (cl && actOf(i) === 'clavier' && winOuEcran() && ![0, 1, 4, 5, 6, 7, 9, 12, 13, 14, 15].includes(i)) { if (p) cl.ouvre(); return; } /* ces boutons servent déjà dans les fenêtres */
      if (jx && jx.bouton(i, p)) return;
      if (p && i === 0 && panelOpen === 'forge' && FORGE.game) { fgStrike(); return; } /* la forge : A frappe */
      if (winRoot()) { /* fenêtre : croix = aller d'un bouton à l'autre, A = appuyer, B = fermer, LB/RB = page */
        if (!p) return;
        if (i === 12) return moveFocus(0, -1); if (i === 13) return moveFocus(0, 1); if (i === 14) return moveFocus(-1, 0); if (i === 15) return moveFocus(1, 0);
        if (i === 0) return pressFocus();
        if (i === 1 || i === 9) { const r = winRoot(), x = r.id !== 'panel' && r.querySelector('[data-x]'); if (x) x.click(); else key('escape', true); return; }
        if (i === 6 || i === 7) { const z = winRoot().querySelector(`[data-pzoom="${i === 6 ? '-' : '+'}"]`); if (z) { z.click(); const g = gridOf(focusEl); if (g) survole(focusEl, g); } return; } /* LT / RT : zoom de la carte de la mer */
        if (i === 4 || i === 5) { const pb = scroller(); if (pb) pb.scrollTop += (i === 5 ? 1 : -1) * pb.clientHeight * 0.85; return; }
        return;
      }
      if (winOpen()) { if (p && (i === 1 || i === 9)) key('escape', true); return; } /* carte, mini-jeu : B ou Start ferme */
      /* les jeux qui ont leurs propres boutons (échecs, catapulte, karts) */
      if (typeof K2 !== 'undefined' && K2.pad && K2.pad.some(f => { try { return f(i, p); } catch (e) { void e; return false; } })) return;
      const bar = barRoot();
      if (bar) {
        /* au bord de l'eau et sur ton bateau : Y parle à celui qui est tout près tant que la croix n'a rien choisi, et B oublie le bouton choisi */
        if (bar.id === 'vue285' || bar.id === 'bar286') { const ch = bar.contains(focusEl); if (i === 3 && !ch && curInteract) return doAct('interagir', p); if (i === 1 && ch) { if (p) setFocus(null); return; } }
        if (i >= 12 && i <= 15) { if (p) moveFocus(i === 14 ? -1 : i === 15 ? 1 : 0, i === 12 ? -1 : i === 13 ? 1 : 0); return; }
        if (bar.id === 'axbar' || bar.classList.contains('nxbar')) { /* Y appuie : A reste le saut ; sans choix, c'est le premier bouton */
          if (i === 3 && (bar.contains(focusEl) || bar.id !== 'axbar')) { if (p) { if (!bar.contains(focusEl)) moveFocus(0, 1); pressFocus(); } return; }
        } else if (i === (bar.id === 'k2bar' ? 3 : 0)) { if (p) pressFocus(); return; }
      }
      doAct(actOf(i), p);
    });
  }
  /* vibrations quand on prend un coup */
  if (typeof HOOK !== 'undefined' && HOOK.hurt) HOOK.hurt.push(() => {
    if (!OPT.vib) return;
    try { const gp = Array.from(navigator.getGamepads() || []).find(p => p && p.connected); const va = gp && gp.vibrationActuator; if (va && va.playEffect) va.playEffect('dual-rumble', {duration: 140, strongMagnitude: 0.55, weakMagnitude: 0.35}); } catch (e) { void e; }
  });
  window.addEventListener('gamepadconnected', () => { if (!raf) loop(); });
  try { if (Array.from(navigator.getGamepads() || []).some(p => p)) loop(); } catch (e) { void e; }

  /* ---------- la fenêtre /manette ---------- */
  PANELS.b110 = {
    title: () => __t('🎮 Jouer à la manette'),
    html: () => {
      let ok = false; try { ok = Array.from(navigator.getGamepads() || []).some(p => p && p.connected); } catch (e) { void e; }
      let h = `<div class="item" style="background:${ok ? '#eafbe9' : '#fff3e0'}"><b>${ok ? __t('🎮 Une manette est branchée') : __t('Aucune manette détectée')}</b><small>${__t('Branche une manette (Xbox, PlayStation…) à l’ordinateur, en fil ou en Bluetooth, puis appuie sur un de ses boutons. Elle marche sur ordinateur dans Chrome, Edge et Firefox.')}</small></div>`;
      if (window.dessinPad232) h += window.dessinPad232();
      h += K2.fold(/*fr*/'padFixe', __t('Toujours pareil'), `<div style="display:flex;flex-direction:column;gap:4px"><small>${__t('Joystick gauche : se déplacer (fenêtre ouverte : faire défiler).')}</small><small>${__t('Joystick droit : regarder à gauche, à droite, en haut et en bas (en vue de dessus : zoom, et il passe en vue de derrière si tu le pousses sur le côté).')}</small>`
        + `<small>${__t('Fenêtre ouverte : croix pour aller d’un bouton à l’autre, A / Croix pour appuyer, B / Rond pour fermer, LB / RB pour monter ou descendre d’une page.')}</small><small>${__t('Dessin : la croix déplace le carré jaune, A colorie. Réglette : croix ← et → pour changer la valeur.')}</small></div>`, false);
      h += K2.fold(/*fr*/'padClavier', __t('⌨️ Écrire à la manette'), `<div style="display:flex;flex-direction:column;gap:4px"><small>${__t('Bouton central : ouvre le clavier à l’écran, pour le tchat ou pour la case de la fenêtre ouverte. Appuyer sur A sur une case l’ouvre aussi.')}</small><small>${__t('Croix ou joystick gauche : changer de touche. A / Croix : écrire. Y / Triangle : Entrée. X / Carré : effacer. B / Rond : fermer.')}</small><small>${__t('LT : majuscules (deux fois : tout en majuscules). RT : accents et signes. LB / RB : bouger le curseur.')}</small><small>${__t('Le bouton central ouvre plutôt un menu de l’ordinateur (Xbox, Steam) ? Mets « Clavier à l’écran » sur un autre bouton, plus bas.')}</small></div>`, false);
      h += K2.fold(/*fr*/'padEnsemble', __t('Jouer ensemble'), `<div style="display:flex;flex-direction:column;gap:4px"><small>${__t('📨 Une invitation à l’écran (base, ami, duel) : croix pour choisir Accepter ou Refuser, Y pour appuyer.')}</small><small>${__t('📍 Choisis l’action « Marquer un endroit pour ton groupe » sur un bouton, plus bas, pour poser un repère sans clavier.')}</small></div>`, false);
      h += K2.fold(/*fr*/'padJeux', __t('Dans les jeux'), `<div style="display:flex;flex-direction:column;gap:4px"><small>${__t('🎮 Tous les mini-jeux : le joystick gauche déplace un pointeur jaune, A touche (garde A appuyé pour glisser), B quitte. La croix ou LB / RB vont d’un bouton à l’autre, X fait Espace et Y fait Entrée.')}</small><small>${__t('🐍 Jeux aux flèches (serpent, blocs, luge, danse, taquin, rythme) : croix ou joystick, et A pour Espace. 💣 Champ de mines : A creuse, Y pose un drapeau.')}</small><small>${__t('🔭 Longue-vue et mode photo : joystick gauche pour regarder, LT / RT pour zoomer, B pour quitter. En mode photo, A prend la photo.')}</small><small>${__t('♟️ Échecs : croix pour choisir une case, A pour jouer, Y pour tes parties, Select pour quitter.')}</small><small>${__t('🏰 Catapulte : croix pour viser (↑ plus loin, ↓ moins loin), A ou X pour tirer, B pour la lâcher.')}</small><small>${__t('🏎️ Karts : joystick gauche pour tourner, A ou X pour lancer ton bonus. 🪢 Tir à la corde : A au bon moment.')}</small><small>${__t('🏗️ Atelier des parcours : croix pour choisir un bouton en haut, Y pour appuyer, A pour sauter. 🎬 Revoir mon combat : croix et A.')}</small><small>${__t('🔘 Boutons en bas de l’écran (ricochets, dominos, ski, jeu de l’oie…) : croix pour choisir, Y pour appuyer. 🁫 Dominos : joystick pour bouger le rond rouge, X pour dessiner.')}</small><small>${__t('⛵ Bateau : joystick gauche pour naviguer, croix pour choisir un bouton en bas de l’écran, Y pour appuyer (ou pour parler à quelqu’un tout près), B pour oublier le bouton choisi.')}</small><small>${__t('🗺️ Carte de la Grande Mer : la croix déplace le carré jaune et montre le nom de l’île, A met le cap dessus, LT / RT pour dézoomer ou zoomer.')}</small></div>`, false);
      h += `<div class="item" style="gap:6px"><b>${__t('Réglages')}</b>`
        + `<label class="row" style="gap:6px;align-items:center"><small>${__t('Vitesse du joystick droit')}</small><input id="b110sens" type="range" min="1" max="10" value="${OPT.sens}" style="flex:1"><b>${OPT.sens}</b></label>`
        + `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('b110inv', OPT.inv ? __t('↕️ Haut / bas inversés : oui') : __t('↕️ Haut / bas inversés : non'), '', OPT.inv ? 'green' : 'alt')}${btn('b110vib', OPT.vib ? __t('📳 Vibrations : oui') : __t('📳 Vibrations : non'), '', OPT.vib ? 'green' : 'alt')}</div></div>`;
      let choix = `<small>${__t('Touche « Changer » puis appuie sur le bouton de la manette que tu veux. Comme sur PC, chaque action a son bouton ; un bouton ne fait qu’une action.')}</small>`;
      choix += '<div class="bgrid">' + ACTS_PAD.map(([a, nm]) => {
        const bs = Object.keys(BTN).filter(i => actOf(i) === a).map(i => BTN[i]);
        const mod = Object.keys(BIND).some(i => BIND[i] === a || (DEF[i] === a && BIND[i] !== undefined));
        return `<div class="item"${mod ? ' style="background:#fff7d6"' : ''}><b>${esc(nm)}</b><small>${waitAct === a ? '<b>' + __t('Appuie sur un bouton de la manette…') + '</b>' : bs.length ? esc(bs.join(' · ')) : __t('(aucun bouton)')}</small>`
          + `<div class="row" style="gap:6px;flex-wrap:wrap">${waitAct === a ? btn('b110cancel', __t('Annuler'), '', 'alt') : btn('b110bind', __t('Changer'), ` data-k="${a}"`)}</div></div>`;
      }).join('') + '</div>'; h += K2.fold('pad:choix', __t('Les boutons au choix'), choix, !!waitAct);
      h += `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${btn('b110reset', '↺ ' + __t('Tous les boutons d’origine'), '', 'red')}${btn('cmd', '⌨️ ' + __t('Touches du clavier'), ' data-cmd="/touches"', 'alt')}</div>`;
      return h;
    }
  };
  ACTS.b110bind = b => { waitAct = b.dataset.k; renderPanel(); };
  ACTS.b110cancel = () => { waitAct = null; renderPanel(); };
  ACTS.b110reset = () => { if (!confirm(__t('Remettre tous les boutons de la manette comme au début ?'))) return; BIND = {}; saveBind(); toast(__t('🎮 Boutons de la manette d’origine'), '#7ee0a1'); renderPanel(); };
  ACTS.b110inv = () => { OPT.inv = !OPT.inv; lsSet('pad_inv', OPT.inv ? '1' : ''); renderPanel(); };
  ACTS.b110vib = () => { OPT.vib = !OPT.vib; lsSet('pad_vib', OPT.vib ? '1' : '0'); renderPanel(); };
  document.addEventListener('input', e => { if (e.target && e.target.id === 'b110sens') { OPT.sens = Math.max(1, Math.min(10, +e.target.value || 5)); lsSet('pad_sens', String(OPT.sens)); const bb = e.target.parentElement && e.target.parentElement.querySelector('b'); if (bb) bb.textContent = OPT.sens; } });
  CMDS['/manette'] = () => openPanel('b110');
  CMDS['/gamepad'] = CMDS['/manette'];
  window.m110 = {noms: ACTS_PAD, BTN, actOf, doAct, moveFocus, pressFocus, look, BIND: () => BIND, setWait: a => { waitAct = a; }, OPT, racine: winRoot, ouverte: winOpen, choisi: () => focusEl, vise: setFocus, focusables};

  HELP_EXTRA.push(`<div class="item"><b>🎮 ${__t('Jouer à la manette (/manette)')}</b><small>${__t('Branche une manette Xbox ou PlayStation à l’ordinateur. Joystick gauche pour bouger, joystick droit pour regarder autour de toi. Dans les fenêtres : joystick pour faire défiler, croix pour choisir un bouton, A pour appuyer, B pour fermer. Chaque bouton se change dans /manette, comme les touches du clavier.')}</small></div>`);
  AIDE_EXTRA.push(__t('🎮 /manette : jouer avec une manette Xbox ou PlayStation (boutons au choix)'), __t('⛵ À la manette, sur la carte de la mer : la croix choisit une île, A met le cap dessus'));
  ACTIVITIES.push([__t('🎮 Jouer à la manette'), '/manette']);
  ACT_INFO['/manette'] = ['jeux', __t('🎮 Jouer à la manette'), __t('Branche une manette Xbox ou PlayStation à l’ordinateur et joue sans clavier. Chaque bouton se choisit.')];
  CMD_EXTRA.push([__t('Jouer à la manette (boutons au choix)'), '/manette', false]);
})();
