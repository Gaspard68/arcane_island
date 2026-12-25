/* ===== Module 204 : glisser pour fermer une fenêtre, écran rangé pour le téléphone et la tablette tenus debout, et rappel de pause (liste 6, étape 5) ===== */
(() => {
  'use strict';
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { void e; } };

  /* ---------- 21. Écran rangé quand l'appareil est tenu debout (seulement au toucher : l'écran d'ordinateur ne change pas) ---------- */
  const st = document.createElement('style');
  st.textContent = [
    /* fenêtres : toute la hauteur, moins de marges */
    'html.pt204 #panelWrap{padding:8px 6px;align-items:flex-end}',
    'html.pt204 #panel{max-height:calc(100% - 4px);width:100%}',
    'html.pt204 #panelBody{padding-bottom:18px}',
    /* messages : plus petits, deux à la fois au plus, sous l’heure */
    'html.pt204 #toast{top:calc(var(--st-top, 160px) + 4px);width:calc(100% - 20px);max-width:520px}',
    'html.pt204 #toast .toast{font-size:13px;padding:6px 10px;line-height:1.3;max-width:100%}',
    'html.pt204 #toast .toast:nth-child(n+3){display:none}',
    /* la carte du résumé de boss et les cartes du haut restent dans l’écran */
    'html.pt204 body.touch:not(.phone) #confortWheel{left:auto!important;right:12px!important;top:var(--emo204, 200px)!important;translate:none!important}',
    'html.pt204 #bs201{top:auto;bottom:calc(env(safe-area-inset-bottom, 0px) + 300px)}',
    /* poignée pour glisser */
    'html.tch204 #panelHead{position:relative;touch-action:none}',
    'html.tch204 #panelHead::before{content:"";position:absolute;left:50%;top:5px;width:44px;height:5px;margin-left:-22px;border-radius:4px;background:rgba(29,35,64,.28)}',
    'html.tch204.sw204off #panelHead::before{display:none}'
  ].join('\n');
  document.head.appendChild(st);
  const portraitOff = () => lsGet('pt204_off', '0') === '1';
  function layout() {
    const root = document.documentElement, on = IS_TOUCH && innerHeight > innerWidth * 1.05 && !portraitOff();
    root.classList.toggle('pt204', on);
    root.classList.toggle('tch204', !!IS_TOUCH);
    root.classList.toggle('sw204off', lsGet('sw204_off', '0') === '1');
    /* tablette debout : le bouton des emotes passait dans la zone du joystick, il va à droite sous l’heure */
    const ck = document.getElementById('clock'), cr = ck ? ck.getBoundingClientRect() : null;
    if (on && cr && cr.height) root.style.setProperty('--emo204', Math.round(cr.bottom + 10) + 'px');
  }
  addEventListener('resize', () => setTimeout(layout, 60));
  addEventListener('orientationchange', () => setTimeout(layout, 400));
  setInterval(layout, 1500); setTimeout(layout, 500);
  CMDS['/debout'] = rest => { const a = norm(rest || ''); lsSet('pt204_off', a === 'non' || a === 'off' ? '1' : a === 'oui' || a === 'on' ? '0' : portraitOff() ? '0' : '1'); layout(); toast(portraitOff() ? __t('Écran debout : rangement normal') : __t('Écran debout : rangé pour le téléphone et la tablette tenus debout'), '#7ee0a1'); if (panelOpen === 'account') renderPanel(); };

  /* ---------- 20. Glisser une fenêtre vers le bas pour la fermer ---------- */
  let sw = null;
  const swOff = () => lsGet('sw204_off', '0') === '1';
  function swStart(ev) {
    if (!IS_TOUCH || swOff() || !panelOpen) return;
    const t = ev.touches && ev.touches[0]; if (!t) return;
    if (ev.target.closest('button,input,select,textarea,a')) return;
    const head = document.getElementById('panelHead'), body = document.getElementById('panelBody');
    const fromHead = head && head.contains(ev.target), atTop = body && body.contains(ev.target) && body.scrollTop <= 0;
    if (!fromHead && !atTop) return;
    sw = {y: t.clientY, x: t.clientX, dy: 0, head: fromHead, t: performance.now()};
  }
  function swMove(ev) {
    if (!sw) return; const t = ev.touches && ev.touches[0]; if (!t) return;
    const dy = t.clientY - sw.y, dx = Math.abs(t.clientX - sw.x);
    if (!sw.go) { if (dx > 24 && dx > Math.abs(dy)) { sw = null; return; } if (dy < -6) { sw = null; return; } if (dy > 10) sw.go = true; else return; }
    sw.dy = Math.max(0, dy);
    const pn = document.getElementById('panel'); if (pn) { pn.style.transition = 'none'; pn.style.transform = `translateY(${sw.dy}px)`; pn.style.opacity = String(Math.max(0.35, 1 - sw.dy / 500)); }
    if (ev.cancelable) ev.preventDefault();
  }
  function swEnd() {
    if (!sw) return; const s = sw; sw = null;
    const pn = document.getElementById('panel'); if (!pn) return;
    const fast = s.dy > 40 && performance.now() - s.t < 260;
    if (s.go && (s.dy > 110 || fast)) {
      pn.style.transition = 'transform .16s ease-in, opacity .16s'; pn.style.transform = `translateY(${innerHeight}px)`; pn.style.opacity = '0';
      setTimeout(() => { closePanel(); pn.style.transition = ''; pn.style.transform = ''; pn.style.opacity = ''; }, 170);
    } else { pn.style.transition = 'transform .18s ease-out, opacity .18s'; pn.style.transform = ''; pn.style.opacity = ''; setTimeout(() => { pn.style.transition = ''; }, 200); }
  }
  const pw = document.getElementById('panelWrap');
  if (pw) { pw.addEventListener('touchstart', swStart, {passive: true}); pw.addEventListener('touchmove', swMove, {passive: false}); pw.addEventListener('touchend', swEnd); pw.addEventListener('touchcancel', swEnd); }
  CMDS['/glisserfermer'] = rest => { const a = norm(rest || ''); lsSet('sw204_off', a === 'non' || a === 'off' ? '1' : a === 'oui' || a === 'on' ? '0' : swOff() ? '0' : '1'); layout(); toast(swOff() ? __t('Glisser pour fermer : coupé') : __t('Glisse une fenêtre vers le bas pour la fermer'), '#7ee0a1'); if (panelOpen === 'account') renderPanel(); };

  /* ---------- 22. Rappel de pause (coupé de base) ---------- */
  SAVE_MAPS.push('pause204');
  const P = () => { if (!S.pause204 || typeof S.pause204 !== 'object' || Array.isArray(S.pause204)) S.pause204 = {on: 0, min: 60}; return S.pause204; };
  let played = 0, nextAt = 0, idle = 0, lastKey = performance.now();
  ['keydown', 'pointerdown', 'touchstart'].forEach(t => addEventListener(t, () => { lastKey = performance.now(); }, {passive: true, capture: true}));
  HOOK.start.push(() => { played = 0; nextAt = 0; });
  HOOK.tick.push(dt => {
    if (!S) return; const c = P(); if (!c.on) return;
    if (performance.now() - lastKey > 120000) { idle += dt; if (idle > 600) { played = 0; nextAt = 0; } return; } /* 10 minutes sans rien toucher : c'était déjà une pause */
    idle = 0; played += Math.min(dt, 1);
    const every = Math.max(15, +c.min || 60) * 60; if (!nextAt) nextAt = every;
    if (played >= nextAt) { nextAt = played + every; showPause(Math.round(played / 60)); }
  });
  function showPause(mins) {
    let el = document.getElementById('pause204');
    if (!el) { el = document.createElement('div'); el.id = 'pause204'; el.className = 'card'; el.setAttribute('role', 'status'); el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:30;width:min(380px,92vw);padding:14px;display:flex;flex-direction:column;gap:8px;text-align:center'; document.body.appendChild(el); }
    const h = mins >= 60 ? (mins % 60 ? __tt`${Math.floor(mins / 60)} h ${mins % 60}` : __tt`${Math.floor(mins / 60)} h`) : __tt`${mins} minutes`;
    el.innerHTML = `<b style="font-size:19px">🧃 ${__t('Une petite pause ?')}</b><small style="font-size:14px">${__tt`Tu joues depuis ${h}. Lève-toi, bois un verre d’eau et repose tes yeux quelques minutes : ta partie t’attend.`}</small><div class="row" style="gap:6px;justify-content:center;flex-wrap:wrap"><button class="btn green" data-act="pause204ok">${__t('D’accord')}</button><button class="btn alt" data-act="pause204later">${__t('Plus tard (15 min)')}</button></div><small style="opacity:.7">${__t('Réglable ou à couper dans Compte → Rappel de pause.')}</small>`;
    el.style.display = 'flex'; sfx('open', 0.1);
  }
  ACTS.pause204ok = () => { const el = document.getElementById('pause204'); if (el) el.style.display = 'none'; };
  ACTS.pause204later = () => { const el = document.getElementById('pause204'); if (el) el.style.display = 'none'; nextAt = played + 15 * 60; };
  ACTS.pause204 = b => { const c = P(), v = b.dataset.v; if (v === 'off') c.on = 0; else { c.on = 1; c.min = Math.max(15, Math.min(240, +v || 60)); nextAt = played + c.min * 60; } persist(); toast(c.on ? __tt`🧃 Rappel de pause toutes les ${c.min} minutes de jeu` : __t('🧃 Rappel de pause coupé'), '#7ee0a1'); renderPanel(); };
  CMDS['/pause'] = rest => { const a = norm(rest || ''), c = P(), n = parseInt(a, 10); if (a === 'non' || a === 'off') c.on = 0; else if (n >= 15) { c.on = 1; c.min = Math.min(240, n); nextAt = played + c.min * 60; } else if (a === 'oui' || a === 'on') { c.on = 1; nextAt = played + (c.min || 60) * 60; } else { openPanel('account'); setTimeout(() => { const e = document.getElementById('pt204_acc'); if (e) e.scrollIntoView({block: 'center'}); }, 80); return; } persist(); toast(c.on ? __tt`🧃 Rappel de pause toutes les ${c.min} minutes de jeu` : __t('🧃 Rappel de pause coupé'), '#7ee0a1'); };
  if (typeof window.ptest204 === 'undefined') window.ptest204 = m => showPause(m || 60);

  const accHtml = () => {
    const c = P(), opt = [['off', __t('Coupé')], ['30', '30 min'], ['60', '1 h'], ['90', '1 h 30'], ['120', '2 h']];
    let h = `<div class="item" id="pt204_acc"><b>🧃 ${__t('Rappel de pause')}</b><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:4px">` + opt.map(([v, l]) => { const on = v === 'off' ? !c.on : c.on && +c.min === +v; return `<button class="btn ${on ? 'green' : 'alt'}" data-act="pause204" data-v="${v}" aria-pressed="${on}">${l}</button>`; }).join('') + '</div>'
      + `<small>${__t('Un petit message propose une pause après ce temps de jeu. Coupé de base. Le temps repart de zéro après 10 minutes sans jouer.')}</small>`;
    if (IS_TOUCH) h += `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px"><button class="btn ${swOff() ? 'alt' : 'green'}" data-act="cmd" data-cmd="/glisserfermer" aria-pressed="${!swOff()}">${__t('Glisser pour fermer')} : ${swOff() ? __t('non') : __t('oui')}</button><button class="btn ${portraitOff() ? 'alt' : 'green'}" data-act="cmd" data-cmd="/debout" aria-pressed="${!portraitOff()}">${__t('Écran rangé tenu debout')} : ${portraitOff() ? __t('non') : __t('oui')}</button></div><small>${__t('Glisse une fenêtre vers le bas (depuis son titre) pour la fermer. Tenu debout, le téléphone ou la tablette range l’écran exprès : fenêtres en grand, messages plus petits.')}</small>`;
    return h + '</div>';
  };
  const rp0 = window.renderPanel;
  window.renderPanel = function () {
    const r = rp0.apply(this, arguments);
    try {
      if (panelOpen === 'account' && S && !document.getElementById('pt204_acc')) {
        const body = document.getElementById('panelBody'), ref = document.getElementById('cfg200_acc') || document.getElementById('lis198_acc');
        if (ref) ref.insertAdjacentHTML('afterend', accHtml()); else if (body) body.insertAdjacentHTML('afterbegin', accHtml());
      }
    } catch (e) { void e; }
    return r;
  };

  HELP_EXTRA.push('<div class="item"><b>📱 Glisser pour fermer et écran debout</b><small>Sur téléphone et tablette, glisse une fenêtre vers le bas (depuis son titre) pour la fermer (/glisserfermer). Tenu debout, l’écran se range exprès : fenêtres sur toute la hauteur, messages plus petits (/debout). L’écran d’ordinateur ne change pas.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🧃 Rappel de pause (/pause)</b><small>Coupé de base. Dans Compte, choisis 30 min, 1 h, 1 h 30 ou 2 h : après ce temps de jeu, un petit message propose une pause.</small></div>');
  AIDE_EXTRA.push('📱 /glisserfermer : glisser une fenêtre vers le bas pour la fermer (oui ou non)');
  AIDE_EXTRA.push('📱 /debout : écran rangé pour le téléphone et la tablette tenus debout (oui ou non)');
  AIDE_EXTRA.push('🧃 /pause 60 : un rappel de pause toutes les 60 minutes de jeu (/pause non pour le couper)');
  CMD_EXTRA.push(['Rappel de pause (/pause 60, /pause non)', '/pause', false], ['Glisser pour fermer (téléphone)', '/glisserfermer', false], ['Écran rangé tenu debout', '/debout', false]);
})();
