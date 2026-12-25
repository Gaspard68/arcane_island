/* 2.213 : téléphone
   95 : place des boutons (Compte → Place des boutons) : une fenêtre d’essai où l’on fait glisser les boutons ;
        « Fermer » demande s’il faut enregistrer ; « Affichage de base » remet tout comme avant.
        Les places sont gardées sur le compte en proportion de l’écran : sur un autre téléphone ou une tablette, on les retrouve, adaptées à la taille.
   97 : mode une main (droite ou gauche) : le joystick et tous les boutons du même côté ;
   100 : le jeu comme une appli sur l’écran d’accueil ; sans réseau, un écran d’attente montre des images de ta partie. */
(() => {
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { void e; } };
  const $id = id => document.getElementById(id);
  const vis = el => { if (!el || !el.getClientRects().length) return false; const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden'; };

  /* =========================== 95 : place des boutons =========================== */
  SAVE_MAPS.push('lay95');
  const PIECES = [
    ['stats', __t('Fiche du joueur')], ['mini', __t('Mini-carte')], ['topr', __t('Menu')], ['hotbar', __t('Barre des armes')],
    ['mountBtns', __t('Monture et vol')], ['bChat', __t('Tchat')], ['confortWheel', __t('Émotions')], ['bCharge', __t('Coup chargé')], ['bAim193', __t('Viser')],
    ['joyzone', __t('Zone du joystick')], ['bAtk', __t('Attaque')], ['bAct', __t('Action')], ['bMount', __t('Monture')], ['bPot', __t('Potion')],
    ['bJump', __t('Saut')], ['bRoll', __t('Roulade')], ['bPar', __t('Parade')], ['bUp', '▲'], ['bDown', '▼'], ['bFly', __t('Voler')], ['bSp', __t('Spécial')], ['bSsj', __t('Transformation')], ['bMineTp', 'TP'],
    /* 2.241.1 : tout ce qui peut s'afficher se déplace aussi (même ce qui n'est pas à l'écran en ce moment : on le place d'avance) */
    ['b105chip', __t('Auto-clic'), null, 'g'], ['clock', __t('Heure et météo'), null, 'g'], ['quests', __t('Quêtes spéciales'), 'pc', 'g'], ['chat', __t('Tchat et messages'), null, 'g'],
    ['toast', __t('Annonces'), 'pc', 'g'], ['tstack', __t('Annonces'), 'touch', 'g'], ['banner', __t('Nom de l’île'), 'pc', 'g'], ['wname', __t('Nom de l’arme'), 'pc', 'g'],
    ['b086Hud', __t('Faible gravité'), null, 'g'], ['b088Hud', __t('Brouillard (chaud / froid)'), null, 'g'], ['b018_hud', __t('Boussole'), null, 'g'], ['tip92', __t('Astuces'), null, 'g'],
    ['ev126Hud', __t('Fête des îles'), null, 'g'], ['aventureHud', __t('Aventure'), null, 'g'], ['combat2Hud', __t('Combat'), null, 'g'], ['combat3Hud', __t('Combat (défi)'), null, 'g'], ['defenseHud', __t('Défense'), null, 'g'],
    ['compa2ObHud', __t('Objectif des compagnons'), null, 'g'], ['mj_regHud', __t('Mini-jeu'), null, 'g']
  ];
  const pieceOk = p => !p[2] || (p[2] === 'touch') === document.body.classList.contains('touch');
  /* 2.245 : en écran partagé, une place des boutons à part (celle du plein écran ne va pas dans une moitié) */
  const layKey = () => (document.body.classList.contains('duo137') ? 'DUO' : document.body.classList.contains('touch') ? (innerWidth >= innerHeight ? 'TH' : 'TV') : 'PC');
  const LAY = () => { if (!S) return {}; if (!S.lay95 || typeof S.lay95 !== 'object' || Array.isArray(S.lay95)) S.lay95 = {}; return S.lay95; };
  let EDIT = null; /* {draft, key, before} pendant la fenêtre d’essai */
  const curLayout = () => { const k = layKey(); if (EDIT) return EDIT.draft[k] || {}; const L = LAY()[k]; return L && typeof L === 'object' && !Array.isArray(L) ? L : {}; };

  function placeOne(id, pos) {
    const el = $id(id); if (!el) return;
    el.style.translate = '';
    if (!pos || !vis(el)) return;
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const sc = el.offsetWidth ? r.width / el.offsetWidth : 1;
    const hw = r.width / 2, hh = r.height / 2;
    const tx = Math.max(hw, Math.min(innerWidth - hw, pos.x * innerWidth)), ty = Math.max(hh, Math.min(innerHeight - hh, pos.y * innerHeight));
    const dx = (tx - (r.left + hw)) / (sc || 1), dy = (ty - (r.top + hh)) / (sc || 1);
    el.style.translate = `${Math.round(dx)}px ${Math.round(dy)}px`;
  }
  /* 2.217 : un bouton déplacé ne peut pas en cacher un autre (ni le Menu) : on le pousse à la place libre la plus proche */
  const MARGIN = 4;
  /* 2.228 : sur téléphone et tablette, les petits boutons qui en cachent un autre sont décalés tout seuls (même sans « Place des boutons ») ;
     les premiers de la liste restent en place, les suivants bougent. Le bouton ⚡ auto-clic compte comme un obstacle. */
  const EXTRA_OBST = ['b105chip'];
  const MOVERS = ['bJump', 'bRoll', 'bPar', 'bAct', 'bMount', 'bPot', 'bSp', 'bFly', 'bSsj', 'bUp', 'bDown', 'bMineTp', 'bAim193', 'bCharge', 'bChat', 'confortWheel'];
  const autoMoved = new Set();
  function unOverlap() {
    if (EDIT || !document.body.classList.contains('touch')) { autoMoved.forEach(id => { const el = $id(id); if (el) el.style.translate = ''; }); autoMoved.clear(); return; }
    MOVERS.forEach(id => {
      if (applied.has(id)) return; const el = $id(id); if (!el) return;
      if (autoMoved.has(id)) { el.style.translate = ''; autoMoved.delete(id); }
      if (!vis(el)) return;
      const f = freePos(id, {joy: joyRect()}); if (f) { placeOne(id, f); autoMoved.add(id); }
    });
  }
  /* 2.271 : petit téléphone (iPhone SE) : un bouton décalé tout seul ne se met jamais sur le joystick (▲ ▼ en vol, Roulade…).
     On garde la place du joystick au repos : pendant qu'on joue, il suit le pouce et les boutons ne doivent pas bouger avec lui. */
  let joyAt = null, joySig = '';
  function joyRect() {
    if (!document.body.classList.contains('phone') || ONE) return null;
    const sig = innerWidth + 'x' + innerHeight + document.body.classList.contains('b099_on');
    if (sig !== joySig) { joySig = sig; joyAt = null; }
    const b = $id('joyBase'); if (b && !joy.active && vis(b)) { const q = b.getBoundingClientRect(); joyAt = {left: q.left + 10, right: q.right - 10, top: q.top + 10, bottom: q.bottom - 10}; } /* c'est un rond : les coins sont libres */
    return joyAt;
  }
  /* auto : un bouton rangé tout seul évite aussi le joystick, la barre du boss et « Parler à… », mais pas toute la bande des messages (vide presque tout le temps) */
  function otherRects(id, auto) {
    const me = $id(id), out = [];
    if (auto) { if (auto.joy) out.push(auto.joy); ['bossBar', 'prompt'].forEach(k => { const el = $id(k); if (vis(el)) out.push(el.getBoundingClientRect()); }); }
    for (const [oid] of PIECES.filter(pieceOk).concat(EXTRA_OBST.map(x => [x]))) {
      if (oid === id || oid === 'joyzone' || (auto && oid === 'tstack')) continue; const el = $id(oid);
      if (!vis(el) || (me && (me.contains(el) || el.contains(me)))) continue;
      const r = el.getBoundingClientRect(); if (r.width >= 4 && r.height >= 4) out.push(r);
    }
    return out;
  }
  const hits = (a, list) => list.some(b => a.left < b.right + MARGIN && a.right > b.left - MARGIN && a.top < b.bottom + MARGIN && a.bottom > b.top - MARGIN);
  /* la place libre la plus proche (en fraction d'écran), ou null si la place actuelle est déjà libre */
  function freePos(id, more) {
    const el = $id(id); if (!vis(el)) return null;
    const r = el.getBoundingClientRect(), others = otherRects(id, more);
    if (!hits(r, others)) return null;
    const w = r.width, h = r.height, cx = r.left + w / 2, cy = r.top + h / 2;
    for (let d = 8; d < Math.max(innerWidth, innerHeight); d += 8) {
      const steps = Math.max(8, Math.round(d / 6));
      for (let i = 0; i < steps; i++) {
        const a = i / steps * Math.PI * 2, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
        if (x - w / 2 < 0 || y - h / 2 < 0 || x + w / 2 > innerWidth || y + h / 2 > innerHeight) continue;
        const c = {left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2};
        if (!hits(c, others)) return {x: +(x / innerWidth).toFixed(4), y: +(y / innerHeight).toFixed(4)};
      }
    }
    return null;
  }
  let applied = new Set();
  function applyLay() {
    const L = curLayout();
    applied.forEach(id => { if (!L[id]) { const el = $id(id); if (el) el.style.translate = ''; } });
    applied = new Set(Object.keys(L));
    applied.forEach(id => placeOne(id, L[id]));
    /* autre taille d'écran : si un bouton en cache un autre, on le décale (sans changer ce qui est enregistré) */
    if (!EDIT) applied.forEach(id => { const f = freePos(id); if (f) placeOne(id, f); });
    try { unOverlap(); } catch (e) { void e; }
  }
  window.lay95apply = applyLay; window.lay95un = () => unOverlap();
  addEventListener('resize', () => setTimeout(applyLay, 150));
  addEventListener('orientationchange', () => setTimeout(applyLay, 450));
  let layT = 0;
  let layAt = 0;
  /* 2.271 : un bouton apparaît (vol, transformation…) ou la fiche du joueur s'ouvre : on range tout de suite, sans attendre une seconde */
  let shownSig = '';
  const shown = () => document.body.classList.contains('touch') ? document.body.className + MOVERS.map(id => { const el = $id(id); return el ? el.style.display : ''; }).join() : '';
  HOOK.tick.push(dt => { layT -= dt; const sg = shown(); if (sg !== shownSig) { shownSig = sg; layT = 0; } const pn = performance.now(); if (layT <= 0 || pn - layAt > 1000) { layT = 1; layAt = pn; if (!EDIT) applyLay(); } oneTick(); }); /* 2.228 : au moins une fois par seconde, même quand le jeu rame */

  /* ---- la fenêtre d’essai ---- */
  const css = document.createElement('style'); css.id = 'z123_css';
  css.textContent = '#lay95{position:fixed;inset:0;z-index:60;background:rgba(29,35,64,.18);touch-action:none}'
    + '#lay95bar{position:fixed;left:50%;top:42%;transform:translate(-50%,-50%);z-index:62;display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center;background:#fff;border:3px solid #1d2340;border-radius:14px;padding:6px 10px;box-shadow:0 4px 0 #1d2340;max-width:calc(100vw - 16px)}'
    + '#lay95bar b{font-size:14px}#lay95bar .btn{padding:5px 10px;font-size:13px}'
    + '.lay95h{position:fixed;z-index:61;border:3px dashed #ffd84a;border-radius:12px;background:rgba(255,216,74,.18);cursor:grab;touch-action:none;box-sizing:border-box}'
    + '.lay95h span{position:absolute;left:50%;top:-4px;transform:translate(-50%,-100%);background:#1d2340;color:#ffd84a;font-size:11px;font-weight:700;padding:1px 6px;border-radius:8px;white-space:nowrap;pointer-events:none}'
    + '.lay95h.in span{top:2px;transform:translateX(-50%)}'
    + '.lay95h.ghost{border-color:#9fdcff;background:rgba(159,220,255,.22)}.lay95h.ghost span{color:#9fdcff}'
    + '.lay95h.drag{cursor:grabbing;background:rgba(255,216,74,.38);border-style:solid}'
    + '#lay95ask{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:63;background:#fff;border:3px solid #1d2340;border-radius:16px;padding:14px;box-shadow:0 5px 0 #1d2340;display:flex;flex-direction:column;gap:8px;width:min(340px,90vw);text-align:center}'
    + '#off100{position:fixed;inset:0;z-index:70;background:#1d2340;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;text-align:center;overflow:hidden}'
    + '#off100 .shot{position:absolute;inset:0;background-size:cover;background-position:center;opacity:0;transition:opacity 1.2s;animation:off100kb 9s ease-in-out infinite alternate}'
    + '#off100 .shot.on{opacity:.55}#off100 .box{position:relative;background:rgba(29,35,64,.82);border:3px solid #ffd84a;border-radius:16px;padding:14px 18px;max-width:420px}'
    + '#off100 canvas{position:absolute;inset:0;width:100%;height:100%;opacity:.6}'
    + '@keyframes off100kb{from{transform:scale(1.05) translate(0,0)}to{transform:scale(1.18) translate(-3%,-2%)}}';
  document.head.appendChild(css);

  let ov = null, handles = [];
  function openEditor() {
    if (!S) return;
    try { closePanel(); } catch (e) { void e; }
    const before = JSON.parse(JSON.stringify(LAY()));
    EDIT = {draft: JSON.parse(JSON.stringify(before)), before, changed: false};
    ov = document.createElement('div'); ov.id = 'lay95';
    ov.innerHTML = `<div id="lay95bar"><b>📐 ${__t('Fais glisser les boutons')}</b><small style="flex-basis:100%;text-align:center;color:#3a6ea5">${__t('En bleu : ce qui n’est pas à l’écran en ce moment (auto-clic, annonces, étiquettes…). Place-le d’avance.')}</small><button class="btn alt" id="lay95reset">↺ ${__t('Affichage de base')}</button><button class="btn alt" id="lay95resetAll">↺ ${__t('Tout (tous les écrans)')}</button><button class="btn" id="lay95close">${__t('Fermer')}</button></div>`;
    document.body.appendChild(ov);
    $id('lay95reset').onclick = () => { EDIT.draft[layKey()] = {}; EDIT.changed = true; applyLay(); setTimeout(drawHandles, 30); toast(__t('↺ Affichage de base (pas encore enregistré)'), '#c9bfff'); };
    $id('lay95resetAll').onclick = () => { EDIT.draft = {}; EDIT.changed = true; applyLay(); setTimeout(drawHandles, 30); toast(__t('↺ Tous les boutons à leur place de base, sur tous les écrans (pas encore enregistré)'), '#c9bfff'); };
    $id('lay95close').onclick = askClose;
    applyLay(); drawHandles();
  }
  function drawHandles() {
    handles.forEach(h => h.remove()); handles = [];
    if (!ov) return;
    let gi = 0; const L = curLayout();
    for (const pc of PIECES) {
      if (!pieceOk(pc)) continue;
      const [id, name] = pc, el = $id(id), r = vis(el) ? el.getBoundingClientRect() : null;
      if (!r || r.width < 4 || r.height < 4) { /* pas à l'écran en ce moment : une étiquette à déplacer quand même */
        if (!pc[3]) continue;
        const gw = 130, gh = 30, cols = Math.max(1, Math.floor((innerWidth - 20) / (gw + 8))), k = gi++;
        const pos = L[id], cx = pos ? pos.x * innerWidth : 10 + (k % cols) * (gw + 8) + gw / 2, cy = pos ? pos.y * innerHeight : innerHeight * 0.58 + Math.floor(k / cols) * (gh + 22);
        const h = document.createElement('div'); h.className = 'lay95h ghost in'; h.dataset.id = id; h.dataset.ghost = '1';
        Object.assign(h.style, {left: (cx - gw / 2) + 'px', top: (cy - gh / 2) + 'px', width: gw + 'px', height: gh + 'px'});
        h.innerHTML = `<span>${esc(name)}</span>`; h.title = __t('Pas à l’écran en ce moment : il viendra à cette place');
        h.addEventListener('pointerdown', e => startDrag(e, h, id));
        ov.appendChild(h); handles.push(h); continue;
      }
      const h = document.createElement('div'); h.className = 'lay95h'; h.dataset.id = id;
      Object.assign(h.style, {left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: Math.min(r.height, id === 'toast' || id === 'tstack' ? 70 : 9999) + 'px'});
      h.innerHTML = `<span>${esc(name)}</span>`; if (r.top < 22) h.classList.add('in');
      h.addEventListener('pointerdown', e => startDrag(e, h, id));
      ov.appendChild(h); handles.push(h);
    }
  }
  function startDrag(e, h, id) {
    e.preventDefault(); h.setPointerCapture(e.pointerId); h.classList.add('drag');
    const r0 = h.getBoundingClientRect(), ox = e.clientX - (r0.left + r0.width / 2), oy = e.clientY - (r0.top + r0.height / 2);
    const move = ev => {
      const k = layKey(); EDIT.draft[k] = EDIT.draft[k] || {};
      const pos = {x: +((ev.clientX - ox) / innerWidth).toFixed(4), y: +((ev.clientY - oy) / innerHeight).toFixed(4)};
      EDIT.draft[k][id] = pos; EDIT.changed = true;
      if (h.dataset.ghost) { h.style.left = (pos.x * innerWidth - h.offsetWidth / 2) + 'px'; h.style.top = (pos.y * innerHeight - h.offsetHeight / 2) + 'px'; return; }
      placeOne(id, pos);
      const r = $id(id).getBoundingClientRect(); h.style.left = r.left + 'px'; h.style.top = r.top + 'px';
    };
    const up = () => {
      const k = layKey(), f = EDIT && EDIT.draft[k] && EDIT.draft[k][id] ? freePos(id) : null;
      if (f) { EDIT.draft[k][id] = f; placeOne(id, f); toast(__t('↔️ Mis juste à côté : un bouton ne peut pas en cacher un autre'), '#c9bfff'); }
      h.classList.remove('drag'); h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); setTimeout(drawHandles, 30); };
    h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
  }
  function askClose() {
    if (!EDIT.changed) { finish(false); return; }
    if ($id('lay95ask')) return;
    const a = document.createElement('div'); a.id = 'lay95ask';
    a.innerHTML = `<b>${__t('Enregistrer tes changements ?')}</b><small>${__t('Les boutons garderont ces places sur ce compte, aussi sur tes autres téléphones et tablettes (adaptées à la taille de l’écran).')}</small>`
      + `<button class="btn green" id="lay95yes">✅ ${__t('Enregistrer')}</button><button class="btn red" id="lay95no">❌ ${__t('Ne pas enregistrer')}</button><button class="btn alt" id="lay95back">${__t('Continuer à modifier')}</button>`;
    ov.appendChild(a);
    $id('lay95yes').onclick = () => finish(true);
    $id('lay95no').onclick = () => finish(false);
    $id('lay95back').onclick = () => a.remove();
  }
  function finish(saveIt) {
    if (saveIt) { S.lay95 = EDIT.draft; persist(); toast(__t('📐 Place des boutons enregistrée'), '#7ee081'); }
    else if (EDIT.changed) toast(__t('Changements annulés'), '#c9bfff');
    EDIT = null; handles = []; if (ov) ov.remove(); ov = null;
    applyLay();
    try { touchLayout(); } catch (e) { void e; }
  }
  addEventListener('keydown', e => { if (EDIT && e.key === 'Escape') { e.stopPropagation(); askClose(); } }, true);
  addEventListener('resize', () => { if (EDIT) setTimeout(() => { applyLay(); drawHandles(); }, 200); });
  CMDS['/placeboutons'] = () => openEditor();
  /* 2.217 : tout remettre comme au début, sans passer par la fenêtre d'essai */
  function resetAll() {
    if (!S) return;
    S.lay95 = {}; persist(); applyLay();
    try { setOne('', true); } catch (e) { void e; }
    try { touchLayout(); } catch (e) { void e; }
    toast(__t('↺ Tous les boutons sont revenus à leur place de base'), '#7ee081');
    if (panelOpen) renderPanel();
  }
  CMDS['/boutonsbase'] = () => { if (confirm(__t('Remettre tous les boutons à leur place de base, sur tous les écrans ? (Le mode une main est aussi arrêté.)'))) resetAll(); };

  /* =========================== 97 : mode une main =========================== */
  let ONE = lsGet('one97', ''); if (ONE !== 'd' && ONE !== 'g') ONE = '';
  let oneSig = '';
  function clearOne() {
    const jz = $id('joyzone'), mb = $id('mbtns');
    if (jz) ['left', 'right', 'width', 'height'].forEach(p => jz.style.removeProperty(p));
    if (mb) { ['left', 'right', 'bottom', 'transform-origin'].forEach(p => mb.style.removeProperty(p)); mb.querySelectorAll('button').forEach(b => { if (b.dataset.o97 == null) return; const o = JSON.parse(b.dataset.o97); b.style.removeProperty('left'); b.style.removeProperty('right'); if (o[0]) b.style.left = o[0]; if (o[1]) b.style.right = o[1]; delete b.dataset.o97; }); }
    document.body.classList.remove('one97', 'one97d', 'one97g');
  }
  function oneTick() {
    if (!ONE || !document.body.classList.contains('touch')) { if (oneSig) { oneSig = ''; clearOne(); try { joyRest(); } catch (e) { void e; } } return; }
    if (document.body.classList.contains('b099_on')) { setOne('', true); toast(__t('Mode une main désactivé (tu as choisi le mode gaucher)'), '#c9bfff'); return; }
    const sig = [ONE, innerWidth, innerHeight, document.body.className].join('|');
    if (sig === oneSig) { oneRest(); return; }
    oneSig = sig; clearOne(); try { if (!joy.active) joyRest(); } catch (e) { void e; }
    document.body.classList.add('one97', ONE === 'd' ? 'one97d' : 'one97g');
    const land = innerHeight <= 500, jz = $id('joyzone'), mb = $id('mbtns'); if (!jz || !mb) return;
    const imp = (el, p, v) => el.style.setProperty(p, v, 'important');
    imp(jz, 'width', land ? '42%' : '64%'); imp(jz, 'height', land ? '46%' : '30%');
    if (ONE === 'd') { imp(jz, 'left', 'auto'); imp(jz, 'right', '0'); } else { imp(jz, 'left', '0'); imp(jz, 'right', 'auto'); }
    const jr = jz.getBoundingClientRect();
    imp(mb, 'bottom', Math.round(innerHeight - jr.top + 4) + 'px');
    if (ONE === 'g') {
      const cs = getComputedStyle(mb); imp(mb, 'left', cs.right); imp(mb, 'right', 'auto'); imp(mb, 'transform-origin', 'bottom left');
      mb.querySelectorAll('button').forEach(b => { const r = getComputedStyle(b).right; if (r && r !== 'auto') { b.dataset.o97 = JSON.stringify([b.style.left, b.style.right]); b.style.setProperty('left', r, 'important'); b.style.setProperty('right', 'auto', 'important'); } });
    }
    oneRest();
    setTimeout(() => { try { touchLayout(); } catch (e) { void e; } applyLay(); }, 50);
  }
  /* le joystick au repos se montre du bon côté */
  function oneRest() {
    if (ONE !== 'd' || typeof joy === 'undefined' || joy.active) return;
    const z = $id('joyzone'), jb = $id('joyBase'); if (!z || !jb) return;
    const m = innerHeight <= 500 ? 72 : 86, x = Math.max(m, (z.clientWidth || 200) - m) + 'px';
    if (jb.style.left !== x) jb.style.left = x;
  }
  function setOne(v, quiet) {
    ONE = v === 'd' || v === 'g' ? v : ''; lsSet('one97', ONE); if (S) { S.one97 = ONE; persist(); }
    if (ONE && document.body.classList.contains('b099_on') && CMDS['/gaucher']) CMDS['/gaucher']('non');
    oneSig = '_'; oneTick();
    if (!quiet) toast(ONE === 'd' ? __t('✋ Mode une main : tout à droite (joystick en bas, boutons au-dessus)') : ONE === 'g' ? __t('🤚 Mode une main : tout à gauche (joystick en bas, boutons au-dessus)') : __t('Mode une main désactivé'), '#c9bfff');
  }
  ACTS.one97 = b => { setOne(b.dataset.k); if (panelOpen === 'account') renderPanel(); };
  CMDS['/unemain'] = rest => {
    const a = norm(rest || '');
    setOne(/^(d|droite)$/.test(a) ? 'd' : /^(g|gauche)$/.test(a) ? 'g' : /^(non|off)$/.test(a) ? '' : ONE ? '' : 'd');
    if (!IS_TOUCH) log(__t('Le mode une main change les boutons sur téléphone et tablette.'), '#c9bfff');
  };

  /* =========================== 100 : appli sur l’écran d’accueil =========================== */
  let installEvt = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
  addEventListener('appinstalled', () => { installEvt = null; toast(__t('📲 Arcane Island est sur ton écran d’accueil !'), '#7ee081'); });
  const standalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
  }
  PANELS.appli100 = {
    title: () => __t('📲 Le jeu sur l’écran d’accueil'),
    html: () => {
      let h = `<div class="item"><small>${__t('Ajoute Arcane Island sur l’écran d’accueil de ton téléphone, de ta tablette ou de ton ordinateur : il s’ouvre en plein écran comme une vraie appli, plus vite, avec sa propre icône. Sans réseau, un écran d’attente montre des images de ta partie et le jeu se lance tout seul quand la connexion revient.')}</small></div>`;
      if (standalone()) h += `<div class="item" style="background:#e6f8e6"><b>✅ ${__t('C’est déjà fait : tu joues dans l’appli.')}</b></div>`;
      else if (installEvt) h += `<button class="btn green" data-act="appli100">📲 ${__t('Ajouter à l’écran d’accueil')}</button>`;
      else if (isIOS()) h += `<div class="item"><b>${__t('Sur iPhone et iPad (Safari)')}</b><small>${__t('1. Touche le bouton <b>Partager</b> (le carré avec une flèche vers le haut).<br>2. Choisis <b>Sur l’écran d’accueil</b>.<br>3. Touche <b>Ajouter</b>.')}</small></div>`;
      else h += `<div class="item"><b>${__t('Dans ton navigateur')}</b><small>${__t('Ouvre le menu du navigateur (⋮ ou ⋯) puis choisis <b>Installer l’application</b> ou <b>Ajouter à l’écran d’accueil</b>.')}</small></div>`;
      return h;
    }
  };
  ACTS.appli100 = () => { if (!installEvt) { renderPanel(); return; } installEvt.prompt(); installEvt.userChoice.then(() => { installEvt = null; if (panelOpen === 'appli100') renderPanel(); }).catch(() => {}); };
  CMDS['/appli'] = () => openPanel('appli100');

  /* ---- des images de ta partie (pour l’écran d’attente) : une toutes les 4 minutes, les 5 dernières ---- */
  const SHOT_KEY = 'pwa100_shots';
  let shotT = 25;
  function takeShot() {
    try {
      renderer.render(scene, camera);
      const src = renderer.domElement, w = 480, h = Math.max(1, Math.round(w * src.height / Math.max(1, src.width)));
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(src, 0, 0, w, h);
      const url = c.toDataURL('image/jpeg', 0.6); if (url.length < 2000) return;
      const L = JSON.parse(lsGet(SHOT_KEY, '[]')); L.push(url); while (L.length > 5) L.shift();
      lsSet(SHOT_KEY, JSON.stringify(L));
    } catch (e) { void e; }
  }
  HOOK.tick.push(dt => {
    if (!running || voyage || panelOpen || (typeof UW !== 'undefined' && UW.on)) return;
    shotT -= dt; if (shotT <= 0) { shotT = 240; takeShot(); }
  });

  /* ---- l’écran d’attente quand il n’y a pas de connexion ---- */
  let off = null, offTimer = 0, slideT = 0, waveRaf = 0;
  function showOffline() {
    if (off || running) return;
    off = document.createElement('div'); off.id = 'off100'; off.setAttribute('role', 'status');
    let shots = []; try { shots = JSON.parse(lsGet(SHOT_KEY, '[]')).filter(s => typeof s === 'string' && s.startsWith('data:image/')); } catch (e) { void e; }
    if (shots.length) shots.forEach((s, i) => { const d = document.createElement('div'); d.className = 'shot' + (i === shots.length - 1 ? ' on' : ''); d.style.backgroundImage = `url("${s}")`; off.appendChild(d); });
    else { const cv = document.createElement('canvas'); off.appendChild(cv); drawPreview(cv); }
    const box = document.createElement('div'); box.className = 'box';
    box.innerHTML = `<div style="font-size:30px">📡</div><b style="font-size:20px">${__t('En attente de connexion…')}</b><p style="margin:8px 0">${__t('Le jeu se lance tout seul dès que la connexion revient.')}</p>`
      + `<div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap"><button class="btn" id="off100retry">🔄 ${__t('Réessayer')}</button><button class="btn alt" id="off100guest">${__t('Jouer en invité sans connexion')}</button></div>`
      + `<small style="display:block;margin-top:8px;opacity:.8">${shots.length ? __t('En attendant : des images de ta dernière partie.') : __t('En attendant : un aperçu des îles.')}</small>`;
    off.appendChild(box); document.body.appendChild(off);
    $id('off100retry').onclick = () => probe(true);
    $id('off100guest').onclick = () => { hideOffline(); const g = $id('guestGo'); if (g) g.click(); };
    slideT = setInterval(() => { const L = off ? [...off.querySelectorAll('.shot')] : []; if (L.length < 2) return; const i = L.findIndex(d => d.classList.contains('on')); L[i].classList.remove('on'); L[(i + 1) % L.length].classList.add('on'); }, 5000);
    offTimer = setInterval(() => probe(false), 5000);
  }
  function hideOffline() {
    clearInterval(offTimer); clearInterval(slideT); cancelAnimationFrame(waveRaf);
    if (off) { off.remove(); off = null; }
  }
  /* un aperçu dessiné (quand il n’y a pas encore d’images de ta partie) : une île, la mer qui bouge, des nuages */
  function drawPreview(cv) {
    const x = cv.getContext('2d');
    const loop = t => {
      if (!off) return;
      const w = cv.width = cv.clientWidth || innerWidth, h = cv.height = cv.clientHeight || innerHeight, s = t / 1000;
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3aa8e6'); g.addColorStop(1, '#8cd6fa'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(255,255,255,.85)';
      for (let i = 0; i < 4; i++) { const cx = ((s * 12 + i * w / 3) % (w + 200)) - 100, cy = h * (0.12 + i * 0.07); x.beginPath(); x.ellipse(cx, cy, 60, 20, 0, 0, 7); x.ellipse(cx + 40, cy - 10, 40, 18, 0, 0, 7); x.fill(); }
      x.fillStyle = '#1d5aaa'; x.fillRect(0, h * 0.62, w, h);
      x.fillStyle = '#f0d38c'; x.beginPath(); x.ellipse(w / 2, h * 0.64, w * 0.28, h * 0.08, 0, 0, 7); x.fill();
      x.fillStyle = '#60be5a'; x.beginPath(); x.ellipse(w / 2, h * 0.61, w * 0.22, h * 0.09, 0, Math.PI, 0); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 3;
      for (let k = 0; k < 5; k++) { x.beginPath(); for (let px = 0; px <= w; px += 12) { const py = h * (0.7 + k * 0.06) + Math.sin(px / 40 + s * 2 + k) * 4; if (px) x.lineTo(px, py); else x.moveTo(px, py); } x.stroke(); }
      waveRaf = requestAnimationFrame(loop);
    };
    waveRaf = requestAnimationFrame(loop);
  }
  let probing = false;
  function probe(manual) {
    if (probing) return; probing = true;
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null; const to = setTimeout(() => ctl && ctl.abort(), 6000);
    fetch('/version', {cache: 'no-store', signal: ctl ? ctl.signal : undefined}).then(r => { if (!r.ok) throw new Error('x'); return r; })
      .then(() => { probing = false; clearTimeout(to); if (off) { hideOffline(); toast(__t('📡 Connexion retrouvée !'), '#7ee081'); } })
      .catch(() => { probing = false; clearTimeout(to); if (!off && !running) showOffline(); else if (manual) toast(__t('Toujours pas de connexion'), '#ff9a8b'); });
  }
  addEventListener('online', () => probe(false));
  addEventListener('offline', () => { if (!running) showOffline(); });
  if (!navigator.onLine) setTimeout(showOffline, 50); else setTimeout(() => probe(false), 1500);

  /* =========================== Compte =========================== */
  const accHtml = () => {
    const touch = document.body.classList.contains('touch');
    return `<div class="item" id="z123_acc"><b>📱 ${__t('Boutons et appli')}</b>`
      + `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:4px"><button class="btn violet" data-act="cmd" data-cmd="/placeboutons">📐 ${__t('Place des boutons')}</button><button class="btn alt" data-act="cmd" data-cmd="/boutonsbase">↺ ${__t('Remettre les boutons à leur place')}</button><button class="btn alt" data-act="cmd" data-cmd="/appli">📲 ${__t('Écran d’accueil')}</button></div>`
      + `<small>${__t('Place des boutons : une fenêtre d’essai s’ouvre, fais glisser les boutons où tu veux puis touche Fermer pour enregistrer (ou non). « Affichage de base » remet tout comme avant.')}</small>`
      + `<small><b>${__t('Mode une main')}</b>${touch ? '' : ' ' + __t('(sur téléphone et tablette)')}</small><div class="row" style="flex-wrap:wrap;gap:6px">`
      + [['', __t('Non')], ['d', __t('✋ Main droite')], ['g', __t('🤚 Main gauche')]].map(([k, n]) => `<button class="btn ${ONE === k ? 'green' : 'alt'}" data-act="one97" data-k="${k}" aria-pressed="${ONE === k}">${n}</button>`).join('')
      + `</div></div>`;
  };
  const rp0 = window.renderPanel;
  window.renderPanel = function () {
    const r = rp0.apply(this, arguments);
    try {
      if (panelOpen === 'account' && S) {
        const body = $id('panelBody');
        if (body && !$id('z123_acc')) { const ref = $id('c122_acc') || $id('b099_acc') || $id('confort_acc') || body.firstElementChild; if (ref) ref.insertAdjacentHTML('afterend', accHtml()); else body.insertAdjacentHTML('afterbegin', accHtml()); }
      }
    } catch (e) { void e; }
    return r;
  };
  HOOK.start.push(() => {
    hideOffline();
    try { if (S.one97 != null && S.one97 !== ONE) { ONE = S.one97 === 'd' || S.one97 === 'g' ? S.one97 : ''; lsSet('one97', ONE); oneSig = '_'; } } catch (e) { void e; }
    setTimeout(applyLay, 800);
  });

  ACT_INFO['/placeboutons'] = ['jeux', '📐 Place des boutons', __t('Déplace les boutons de l’écran où tu veux.')];
  HELP_EXTRA.push(`<div class="item"><b>📱 ${__t('Boutons et appli')}</b><small>${__t('Compte → Place des boutons (/placeboutons) : fais glisser les boutons, puis Fermer pour enregistrer. Un bouton ne peut pas en cacher un autre. /boutonsbase remet tous les boutons à leur place de base. Mode une main (/unemain droite ou gauche) : joystick et boutons du même côté. /appli : mettre le jeu sur l’écran d’accueil.')}</small></div>`);
  CMD_EXTRA.push([__t('Place des boutons'), '/placeboutons', false], [__t('Remettre les boutons à leur place'), '/boutonsbase', false], [__t('Mode une main (droite / gauche / non)'), '/unemain droite', false], [__t('Le jeu sur l’écran d’accueil'), '/appli', false]);
  window.m123 = {openEditor, finish, applyLay, setOne, showOffline, hideOffline, takeShot, probe};
})();
