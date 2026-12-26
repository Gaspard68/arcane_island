/* ===== Déplacer une fenêtre par sa bande, et choisir sa taille : tirer un bord ou le coin, ou le bouton ⤢ (petite, normale, grande, tout l'écran). Côte à côte, chaque fenêtre a sa taille et sa place. Gardé sur l'appareil ===== */
(() => {
  'use strict';
  const CLE = 'arcaneIsles.fenetres', MINW = 340, MINH = 240, BORD = 16, $id = i => document.getElementById(i);
  /* la place d'une fenêtre : « seule », ou « g » / « d » (à gauche ou à droite) quand il y en a deux. Une taille : {n: nom} ou {w, h} en pixels (null = comme d'habitude) */
  const MODELES = {petite: {w: 480, h: 440}, grande: {w: 1080, h: 900}, plein: {w: 1e5, h: 1e5}};
  let T = null, avale = false; /* T : ce qu'on est en train de tirer */
  let D = {}; try { const o = JSON.parse(localStorage.getItem(CLE) || '{}'); if (o && typeof o === 'object' && !Array.isArray(o)) D = o; } catch (e) { D = {}; }
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(D)); } catch (e) { void e; } };
  const deux = () => !!$id('cote232');
  const place = id => (!deux() ? 'seule' : document.body.classList.contains('g232') === (id === 'panel') ? 'g' : 'd');
  const nb = v => (Number.isFinite(v) && v > 0 ? v : null);
  const lire = p => { const t = D[p]; if (!t || typeof t !== 'object') return null; if (Object.hasOwn(MODELES, t.n)) return {n: t.n, ...MODELES[t.n]}; const w = nb(t.w), h = nb(t.h); return w || h ? {n: 'main', w, h} : null; };
  /* où la fenêtre a été posée : {x, y} en pixels, ou null si elle est à sa place habituelle (ou en tout l'écran) */
  const libre = p => { const o = D.pos && typeof D.pos === 'object' ? D.pos[p] : null, t = lire(p); return o && Number.isFinite(o.x) && Number.isFinite(o.y) && innerWidth > 520 && !(t && t.n === 'plein') ? o : null; };
  const mettre = (p, x, y) => { if (!D.pos || typeof D.pos !== 'object' || Array.isArray(D.pos)) D.pos = {}; D.pos[p] = {x: Math.round(x), y: Math.round(y)}; };
  /* les deux largeurs tiennent toujours dans l'écran : la dernière fenêtre changée garde sa place, l'autre se serre */
  function largeurs() {
    const total = innerWidth - BORD * 3, base = Math.min(720, innerWidth / 2 - 24), w = p => { const t = lire(p); return Math.min(total - MINW, Math.max(MINW, (t && t.w) || base)); }, L = {g: w('g'), d: w('d')};
    if (libre('g') || libre('d')) { const seul = q => { const t = lire(q); return Math.min(innerWidth - BORD * 2, Math.max(MINW, (t && t.w) || base)); }; return {g: seul('g'), d: seul('d')}; } /* une fenêtre déplacée peut passer sur l'autre */
    if (L.g + L.d > total) { const a = D.der === 'd' ? 'd' : 'g', b = a === 'g' ? 'd' : 'g'; L[b] = total - L[a]; } return L;
  }

  const st = document.createElement('style');
  st.textContent = `#panel{position:relative;z-index:1}#panelWrap #cote232{z-index:0}@media(min-width:521px){html:not(.tch204) #panelHead,#cote232 .tete232{cursor:move}}#panelHead .btn,#cote232 .tete232 .btn{cursor:pointer}html.td248,html.td248 *{cursor:grabbing!important}#panelHead h2{flex:1}#panelHead #cot232,#panelHead #tai248,#panelHead #aid245{margin-left:0!important}
#tai248{flex:none;width:42px;min-width:42px;padding:0;font-size:20px;font-weight:900}@media(max-width:520px){#tai248{display:none}}
#tai248b{flex:none;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 16px;background:var(--paper);border-bottom:3px solid var(--ink)}#tai248b small{flex-basis:100%}
html.plein248 #panelWrap{padding:6px}
.coin248{position:absolute;right:0;bottom:0;width:24px;height:24px;z-index:3;cursor:nwse-resize;touch-action:none;background:repeating-linear-gradient(135deg,transparent 0 3px,var(--ink) 3px 5px);clip-path:polygon(100% 15%,100% 100%,15% 100%);opacity:.55}.coin248:hover{opacity:1}
body.deux232:not(.g232) #panel:not(.libre248) .coin248,body.deux232.g232 #cote232:not(.libre248) .coin248{right:auto;left:0;transform:scaleX(-1);cursor:nesw-resize}
@media(pointer:coarse){.coin248{width:34px;height:34px}}@media(max-width:520px){.coin248{display:none}}
html.tx248,html.tx248 *{cursor:ew-resize!important}html.ty248,html.ty248 *{cursor:ns-resize!important}html.ta248,html.ta248 *{cursor:nwse-resize!important}html.tb248,html.tb248 *{cursor:nesw-resize!important}html.tire248 *{user-select:none!important}`;
  document.head.append(st);

  /* donne sa taille à une fenêtre (« panel » : la fenêtre active, « cote232 » : celle gardée à côté) */
  function poser(id) {
    const e = $id(id); if (!e) return; const p = place(id), t = lire(p), s = e.style, met = (k, v) => (v ? s.setProperty(k, v, 'important') : s.removeProperty(k));
    if (!e.querySelector(':scope > .coin248')) { const c = document.createElement('div'); c.className = 'coin248'; c.title = __t('Tire pour changer la taille'); e.append(c); }
    if (p === 'seule') document.documentElement.classList.toggle('plein248', !!t && t.n === 'plein'); else document.documentElement.classList.remove('plein248');
    const maxH = innerHeight - 40, h = t && t.h ? Math.max(MINH, t.h) : 0, fixe = t && (t.n === 'main' || t.n === 'plein'); /* petite et grande : une fenêtre courte reste courte */
    if (id === 'panel') {
      met('width', p !== 'seule' ? largeurs()[p] + 'px' : t && t.w ? `min(${Math.max(MINW, t.w)}px,100%)` : '');
      const lim = p === 'seule' ? '100%' : maxH + 'px'; met('max-height', h ? `min(${h}px,${lim})` : ''); met('height', h && fixe ? `min(${h}px,${lim})` : '');
    } else { s.width = largeurs()[p] + 'px'; if (h) { const H = Math.min(h, maxH); s.height = H + 'px'; s.top = (innerHeight - H) / 2 + 'px'; } }
    /* sa place : toujours entière dans l'écran */
    const o = libre(p); e.classList.toggle('libre248', !!o);
    if (id === 'cote232') { /* dans le même calque que la fenêtre active, pour passer dessous si elles se croisent */ const hote = panelOpen ? $id('panelWrap') : document.body, c = e.querySelector('.corps232'); if (e.parentElement !== hote) { const y = c.scrollTop; hote.append(e); c.scrollTop = y; } }
    if (o) { met('position', 'fixed'); met('right', 'auto'); met('left', Math.max(0, Math.min(o.x, innerWidth - e.offsetWidth)) + 'px'); met('top', Math.max(0, Math.min(o.y, innerHeight - e.offsetHeight - 6)) + 'px'); }
    else if (id === 'panel') ['position', 'right', 'left', 'top'].forEach(k => s.removeProperty(k)); else s.removeProperty('position');
  }
  window.tailleFenetre = poser;
  const tout = () => (deux() && window.placer232 ? window.placer232() : poser('panel'));
  function choisir(n, id = 'panel') { const p = place(id); if (Object.hasOwn(MODELES, n)) D[p] = {n}; else delete D[p]; D.der = p; garder(); tout(); menu(true); }

  const centrer = p => { if (D.pos) delete D.pos[p]; garder(); tout(); menu(true); };
  /* une partie qui se déplie : la fenêtre remonte pour rester dans l'écran */
  if (window.ResizeObserver) new ResizeObserver(() => { if (!T && panelOpen && libre(place('panel'))) poser('panel'); }).observe($id('panel'));

  /* ---------- tirer un bord (à la souris) ou le coin (souris et doigt) ---------- */
  const visible = id => { const e = $id(id); return e && e.offsetWidth && (id !== 'panel' || panelOpen) ? e : null; };
  /* le bord sous la souris : un peu dehors, un peu dedans (sans gêner la barre pour défiler) */
  function bord(x, y) {
    for (const id of ['panel', 'cote232']) {
      const e = visible(id); if (!e) continue; const r = e.getBoundingClientRect(), p = place(id); if (x < r.left - 8 || x > r.right + 8 || y < r.top - 8 || y > r.bottom + 8) continue;
      const sur = m => [x < r.left + m ? -1 : x > r.right - m ? 1 : 0, y < r.top + m ? -1 : y > r.bottom - m ? 1 : 0], rond = sur(12); let [sx, sy] = rond[0] && rond[1] ? rond : sur(4); /* les coins sont ronds : on les attrape d'un peu plus loin */ if (!libre(p) && ((p === 'g' && sx < 0) || (p === 'd' && sx > 0))) sx = 0; /* le bord collé à l'écran ne bouge pas */
      if (sx || sy) return {id, sx, sy}; if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return null; /* la fenêtre du dessus cache les bords de l'autre */
    }
    return null;
  }
  const curseur = b => { const c = document.documentElement.classList; c.toggle('tx248', !!b && !!b.sx && !b.sy); c.toggle('ty248', !!b && !b.sx && !!b.sy); c.toggle('ta248', !!b && b.sx * b.sy > 0); c.toggle('tb248', !!b && b.sx * b.sy < 0); };
  addEventListener('pointerdown', e => {
    avale = false; if (e.button || T) return; const c = e.target.closest && e.target.closest('.coin248'); let b = null;
    if (c) { const id = c.parentElement.id; b = {id, sx: place(id) === 'd' && !libre('d') ? -1 : 1, sy: 1}; } else if (e.pointerType === 'mouse' && innerWidth > 520) b = bord(e.clientX, e.clientY);
    if (!b && e.pointerType === 'mouse' && innerWidth > 520 && e.target.closest && !e.target.closest('button,a,input,select')) { const t = e.target.closest('#panelHead,.tete232'), id = t && (t.id ? 'panel' : 'cote232'), l = id && lire(place(id)); if (t && !(l && l.n === 'plein')) b = {id, sx: 0, sy: 0, va: true}; }
    if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); const w = $id(b.id), p = place(b.id), avant = lire(p);
    const R = w.getBoundingClientRect(); T = {...b, p, X: R.left, Y: R.top, libre: !!libre(p), pid: e.pointerId, x: e.clientX, y: e.clientY, w: w.offsetWidth, h: w.offsetHeight, aw: !!(avant && avant.w), ah: !!(avant && avant.h), bouge: false}; if (b.va) document.documentElement.classList.add('td248'); curseur(b); document.documentElement.classList.add('tire248');
  }, true);
  addEventListener('pointermove', e => {
    if (!T) { if (e.pointerType === 'mouse') curseur(!e.buttons && innerWidth > 520 && ($id('cote232') || panelOpen) ? bord(e.clientX, e.clientY) : null); return; }
    if (e.pointerId !== T.pid) return; e.preventDefault(); e.stopImmediatePropagation(); const dx = e.clientX - T.x, dy = e.clientY - T.y; if (!T.bouge && Math.hypot(dx, dy) < 3) return; T.bouge = true;
    if (T.va) { mettre(T.p, Math.max(0, Math.min(T.X + dx, innerWidth - T.w)), Math.max(0, Math.min(T.Y + dy, innerHeight - T.h - 6))); tout(); return; }
    /* une fenêtre centrée grandit des deux côtés : le bord reste sous la souris */
    const kx = T.p === 'seule' && !T.libre ? 2 : 1, ky = T.libre ? 1 : T.p === 'seule' && document.documentElement.classList.contains('pt204') ? 1 : 2, maxW = T.libre ? (T.sx < 0 ? T.X + T.w : innerWidth - T.X) : innerWidth - (T.p === 'seule' ? BORD * 2 : BORD * 3 + MINW), maxH = T.libre ? (T.sy < 0 ? T.Y + T.h : innerHeight - 6 - T.Y) : innerHeight - (T.p === 'seule' ? BORD * 2 : 40);
    const w = T.sx ? Math.round(Math.min(maxW, Math.max(MINW, T.w + dx * T.sx * kx))) : T.aw ? T.w : null, h = T.sy ? Math.round(Math.min(maxH, Math.max(MINH, T.h + dy * T.sy * ky))) : T.ah ? T.h : null;
    D[T.p] = {w, h}; D.der = T.p; if (T.libre) mettre(T.p, T.sx < 0 ? T.X + T.w - w : T.X, T.sy < 0 ? T.Y + T.h - h : T.Y); tout();
  }, true);
  const fin = e => { if (!T || e.pointerId !== T.pid) return; e.stopImmediatePropagation(); if (T.bouge) garder(); avale = T.bouge || !T.va; /* un simple clic sur la bande reste un clic */ T = null; curseur(null); document.documentElement.classList.remove('tire248', 'td248'); menu(true); };
  addEventListener('pointerup', fin, true); addEventListener('pointercancel', fin, true);
  /* lâcher la souris hors de la fenêtre compte comme un clic à côté : sans ça, la fenêtre se fermerait */
  addEventListener('click', e => { if ((avale && e.detail) || (e.target.closest && e.target.closest('.coin248'))) { avale = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);

  /* double clic sur la bande : la fenêtre revient à sa place */
  addEventListener('dblclick', e => { if (e.target.closest && !e.target.closest('button') && e.target.closest('#panelHead') && libre(place('panel'))) centrer(place('panel')); });

  /* ---------- le bouton ⤢ et ses choix ---------- */
  const NOMS = () => [['petite', __t('Petite')], ['normale', __t('Normale')], ...(innerWidth > 520 ? [['grande', __t('Grande')]] : []), ['plein', __t('Tout l’écran')]];
  const actuel = () => { const t = lire(place('panel')); return t ? t.n : 'normale'; };
  const boutons = () => NOMS().map(([v, n]) => `<button class="btn ${actuel() === v ? 'green' : 'alt'}" type="button" data-act="tai248" data-v="${v}" aria-pressed="${actuel() === v}">${n}</button>`).join('');
  let ouvert = null;
  /* garde : redessine le choix s'il est ouvert ; sinon l'ouvre ou le ferme */
  function menu(garde) {
    const acc = $id('tai248_c'); if (acc) acc.innerHTML = boutons(); let m = $id('tai248b'); if (garde ? !m : m) { if (m) m.remove(); ouvert = null; return; }
    if (!m) { m = document.createElement('div'); m.id = 'tai248b'; m.addEventListener('click', e => { if (e.target.closest('[data-place]')) { e.stopPropagation(); centrer(place('panel')); return; } const b = e.target.closest('[data-v]'); if (b) { e.stopPropagation(); const v = b.dataset.v; choisir(v); const n = m.querySelector(`[data-v="${v}"]`); if (n) n.focus(); } }); const c = $id('panelBody'); c.parentNode.insertBefore(m, c); ouvert = panelOpen; }
    m.innerHTML = `<b>${__t('Taille des fenêtres')}</b>${boutons()}${libre(place('panel')) ? `<button class="btn alt" type="button" data-place>↺ ${__t('Remettre à sa place')}</button>` : ''}<small>${__t('Tu peux aussi tirer un bord ou le coin rayé de la fenêtre.')} ${__t('Pour la déplacer, attrape sa bande de couleur avec la souris.')}</small>`;
  }
  function bouton() {
    const h = $id('panelHead'), m = $id('tai248b'); if (!h) return; if (m && ouvert !== panelOpen) { m.remove(); ouvert = null; } if (!panelOpen || $id('tai248')) return;
    const b = document.createElement('button'); b.id = 'tai248'; b.type = 'button'; b.className = 'btn alt'; b.textContent = '⤢'; b.title = __t('Changer la taille des fenêtres'); b.setAttribute('aria-label', b.title); b.addEventListener('click', () => { menu(false); sfx('click', 0.1); b.blur(); }); h.insertBefore(b, $id('aid245') || $id('panelClose'));
  }
  ACTS.tai248 = b => choisir(b.dataset.v);
  const compte = () => `<div class="item" id="tai248_acc"><b>⤢ ${__t('Taille des fenêtres')}</b><div class="row" id="tai248_c" style="flex-wrap:wrap;gap:6px;margin-top:4px">${boutons()}</div><small>${__t('Le choix vaut pour toutes les fenêtres du jeu, sur cet appareil. Sur ordinateur, tu peux aussi tirer un bord ou le coin rayé.')}</small></div>`;
  const rp0 = window.renderPanel;
  window.renderPanel = function () {
    const r = rp0.apply(this, arguments);
    try { poser('panel'); bouton(); if (panelOpen === 'account' && S && !$id('tai248_acc')) { const ref = $id('cfg200_acc') || $id('lis198_acc'); if (ref) ref.insertAdjacentHTML('afterend', compte()); else $id('panelBody').insertAdjacentHTML('afterbegin', compte()); } } catch (e) { console.warn('taille des fenêtres', e); }
    return r;
  };
  const cp0 = window.closePanel; window.closePanel = function () { const r = cp0.apply(this, arguments); if (deux()) tout(); bouton(); if (!T) curseur(null); return r; };
  addEventListener('resize', () => { if (panelOpen || deux()) tout(); });
  CMDS['/taillefenetre'] = rest => { const a = norm(rest || '').trim(), v = {petite: 'petite', petit: 'petite', small: 'petite', normale: 'normale', normal: 'normale', grande: 'grande', grand: 'grande', big: 'grande', plein: 'plein', ecran: 'plein', full: 'plein'}[a.split(' ')[0]]; if (v) { choisir(v); toast('⤢ ' + __t('Taille des fenêtres') + ' : ' + ({petite: __t('Petite'), normale: __t('Normale'), grande: __t('Grande'), plein: __t('Tout l’écran')})[v], '#c9bfff'); return; } openPanel('account'); const e = $id('tai248_acc'); if (e) e.scrollIntoView({block: 'center'}); };
  HELP_EXTRA.push(`<div class="item"><b>⤢ ${__t('Taille des fenêtres (/taillefenetre)')}</b><small>${__t('Touche « ⤢ » en haut d’une fenêtre : petite, normale, grande ou tout l’écran. À la souris, tire un bord ou le coin rayé. Avec deux fenêtres côte à côte, chacune a sa taille. Sur téléphone, le choix est dans Compte.')}</small></div>`);
  HELP_EXTRA.push(`<div class="item"><b>✋ ${__t('Déplacer une fenêtre')}</b><small>${__t('Sur ordinateur, attrape la bande de couleur en haut d’une fenêtre et pose-la où tu veux. Double-clique sur la bande pour la remettre à sa place.')}</small></div>`);
  AIDE_EXTRA.push('⤢ ' + __t('/taillefenetre grande : la taille des fenêtres (petite, normale, grande ou plein)'));
  CMD_EXTRA.push([__t('Taille des fenêtres'), '/taillefenetre', false]);
  window.K2.tests.taille248 = () => ({D, libre, lire, place, largeurs, choisir});
})();
