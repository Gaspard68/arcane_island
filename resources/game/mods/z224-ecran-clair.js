/* ===== Liste 8 (étape 1) : la taille de la mini-carte (bouton, molette, grande carte) et la place des messages ===== */
(() => {
  'use strict';
  const KEY = 'arcaneIsles.miniZoom', $id = i => document.getElementById(i);
  const NAMES = [__t('toute l’île'), __t('normale'), __t('tout près')];
  try { const v = localStorage.getItem(KEY); if (v !== null && NAMES[+v]) MINI_Z.i = +v; } catch (e) { void e; }

  const css = document.createElement('style');
  css.textContent = '#mz224{position:absolute;width:34px;height:34px;min-height:0;min-width:0;border-radius:50%;padding:0;font-size:16px;line-height:1;display:none;align-items:center;justify-content:center;z-index:2}'
    + 'body:not(.touch) #mz224.ok{display:flex}body.phone #mz224big{padding:6px 10px}body.phone #mz224big span{display:none}';
  document.head.appendChild(css);

  const b = document.createElement('button'); b.id = 'mz224'; b.className = 'btn alt pe'; b.textContent = '🔍';
  const bigB = document.createElement('button'); bigB.className = 'btn alt'; bigB.id = 'mz224big';
  function label() {
    const n = NAMES[MINI_Z.i], t = __tt`Taille de la mini-carte : ${n}`;
    b.title = t; b.setAttribute('aria-label', t); bigB.title = t; bigB.setAttribute('aria-label', t); bigB.innerHTML = `🔍<span> ${__tt`Mini-carte : ${n}`}</span>`;
  }
  function setZoom(i, say) {
    MINI_Z.i = (i + NAMES.length) % NAMES.length; try { localStorage.setItem(KEY, MINI_Z.i); } catch (e) { void e; }
    label(); if (say) toast(__tt`🔍 Mini-carte : ${NAMES[MINI_Z.i]}`, '#c9bfff');
  }
  const topr = $id('topr'), mini = $id('mini'), x = $id('bigMapX');
  if (topr && mini) {
    topr.appendChild(b); b.addEventListener('click', e => { e.stopPropagation(); setZoom(MINI_Z.i + 1, true); });
    mini.addEventListener('wheel', e => { e.preventDefault(); const i = MINI_Z.i + (e.deltaY < 0 ? 1 : -1); if (NAMES[i]) setZoom(i); }, {passive: false});
  }
  if (x) { x.before(bigB); bigB.addEventListener('click', () => setZoom(MINI_Z.i + 1)); }
  label();

  K2.add({cmd: '/minicarte', alias: ['/zoomcarte'], cat: 'Réglages', title: __t('🔍 Taille de la mini-carte'), desc: __t('toute l’île, normale ou tout près'),
    help: __t('la mini-carte a trois tailles : toute l’île, normale, tout près. Touche la loupe à côté, tourne la molette dessus, ou ouvre la grande carte et touche « Mini-carte »'),
    run: () => setZoom(MINI_Z.i + 1, true)});

  /* place : la loupe au bord de la mini-carte ; les messages sous les boutons de gauche (ordinateur) */
  let pT = 0;
  HOOK.tick.push(dt => {
    pT -= dt; if (pT > 0 || IS_TOUCH) return; pT = 0.5;
    if (mini && mini.offsetParent) { b.classList.add('ok'); const l = mini.offsetLeft + 'px', t = mini.offsetTop + mini.offsetHeight - 32 + 'px'; if (b.style.left !== l) b.style.left = l; if (b.style.top !== t) b.style.top = t; }
    let bot = 0; for (const id of ['stats', 'mountBtns', 'confortWheel']) { const e = $id(id), r = e && e.getBoundingClientRect(); if (r && r.height && r.left < 200 && r.bottom < innerHeight * 0.7) bot = Math.max(bot, r.bottom); }
    const v = Math.round(bot + 10) + 'px', root = document.documentElement.style; if (bot && root.getPropertyValue('--toast-top') !== v) root.setProperty('--toast-top', v);
  });
})();
