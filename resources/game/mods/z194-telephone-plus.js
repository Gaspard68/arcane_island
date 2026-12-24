/* ===== Module 194 (liste 5, 2.258) : téléphone et tablette plus confortables —
   🕹️ le joystick suit le pouce : si le doigt va plus loin que le bord du joystick, le joystick glisse avec lui
   (la zone où on pose le pouce ne change pas : aucun bouton n’est caché ni bloqué) ;
   taille du joystick (70 à 150 %) ; /tailleboutons pour la taille des boutons (les deux sont dans Compte) ===== */
(() => {
  'use strict';

  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { void e; } };
  /* réglages gardés sur l’appareil : un téléphone et un ordinateur n’ont pas les mêmes besoins */
  const follow = () => lsGet('joy194_follow', '1') !== '0';
  const jsize = () => Math.max(70, Math.min(150, +lsGet('joy194_size', '100') || 100));
  const R = 55; /* le bord du joystick, comme dans le jeu */

  const st = document.createElement('style');
  st.textContent = '#joyBase{transform:scale(var(--joy194,1));transform-origin:50% 50%;pointer-events:none}'; /* le dessin du joystick ne prend jamais un doigt */
  document.head.appendChild(st);
  const sizeApply = () => document.documentElement.style.setProperty('--joy194', jsize() / 100);
  sizeApply();

  /* le joystick suit le pouce : on déplace son centre derrière le doigt */
  window.addEventListener('touchmove', e => {
    if (typeof joy === 'undefined' || !joy.active || !follow()) return;
    for (const t of e.changedTouches) {
      if (t.identifier !== joy.id) continue;
      const r = R * jsize() / 100, dx = t.clientX - joy.ox, dy = t.clientY - joy.oy, d = Math.hypot(dx, dy);
      if (d <= r) return;
      const jb = document.getElementById('joyBase'), z = document.getElementById('joyzone'); if (!jb || !z) return;
      /* le centre reste dans la zone du joystick : il ne passe jamais sur les boutons */
      const zr = z.getBoundingClientRect(), cl = (v, a, b) => Math.max(a, Math.min(b, v));
      joy.ox = cl(t.clientX - dx * r / d, zr.left + 20, zr.right - 20); joy.oy = cl(t.clientY - dy * r / d, zr.top + 20, zr.bottom - 20);
      jb.style.left = (joy.ox - zr.left) + 'px'; jb.style.top = (joy.oy - zr.top) + 'px';
    }
  }, {passive: true});

  /* ---------- commandes ---------- */
  CMDS['/joystick'] = rest => {
    const a = norm(rest || ''), n = parseInt(a, 10);
    if (n >= 70 && n <= 150) { lsSet('joy194_size', String(Math.round(n / 5) * 5)); sizeApply(); toast(__tt`🕹️ Taille du joystick : ${jsize()} %`, '#c9bfff'); }
    else {
      const v = a === 'oui' || a === 'on' ? true : a === 'non' || a === 'off' ? false : !follow();
      lsSet('joy194_follow', v ? '1' : '0');
      toast(v ? __t('🕹️ Le joystick suit ton pouce') : __t('🕹️ Le joystick reste où tu as posé le pouce'), '#c9bfff');
    }
    if (panelOpen === 'account') renderPanel();
  };
  CMDS['/tailleboutons'] = rest => {
    const n = parseInt(rest, 10);
    if (!(n >= 70 && n <= 150) || !window.bzSet96) { openPanel('account'); return; }
    const v = window.bzSet96(n);
    toast(__tt`Taille des boutons : ${v} %`, '#c9bfff');
    if (panelOpen === 'account') renderPanel();
  };
  /* « /boutons 120 » marchait avant que /boutons ouvre « Choisir mes boutons » : avec un nombre, il change de nouveau la taille */
  const bt0 = CMDS['/boutons'];
  CMDS['/boutons'] = (rest, parts) => { const n = parseInt(rest, 10); if (n >= 70 && n <= 150) return CMDS['/tailleboutons'](rest); return bt0 ? bt0(rest, parts) : openPanel('account'); };

  /* ---------- dans Compte (seulement sur écran tactile) ---------- */
  ACTS.joy194 = () => CMDS['/joystick']();
  document.addEventListener('input', e => {
    if (!e.target || e.target.id !== 'joy194sz') return;
    const v = +e.target.value; lsSet('joy194_size', String(v)); sizeApply();
    const o = document.getElementById('joy194v'); if (o) o.textContent = v + ' %';
    if (typeof joyRest === 'function') joyRest();
  });
  const accHtml = () => {
    const f = follow(), s = jsize();
    return `<div class="item" id="joy194_acc"><b>🕹️ ${__t('Joystick')}</b>`
      + `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:4px"><button class="btn ${f ? 'green' : 'alt'}" data-act="joy194" aria-pressed="${f}">${__t('Suit mon pouce')} : ${f ? __t('oui') : __t('non')}</button></div>`
      + `<label class="row" style="gap:8px;align-items:center;margin-top:6px"><small>${__t('Taille du joystick')}</small><input type="range" id="joy194sz" min="70" max="150" step="5" value="${s}" style="flex:1"><b id="joy194v">${s} %</b></label>`
      + `<small>${__t('Pose ton pouce n’importe où dans le bas à gauche de l’écran : le joystick apparaît dessous. S’il suit ton pouce, il glisse avec ton doigt quand tu vas trop loin, sans jamais passer sur les boutons.')}</small></div>`;
  };
  const rp0 = window.renderPanel;
  window.renderPanel = function () {
    const r = rp0.apply(this, arguments);
    try {
      if (panelOpen === 'account' && S && IS_TOUCH && !document.getElementById('joy194_acc')) {
        const ref = document.getElementById('c122_acc');
        if (ref) ref.insertAdjacentHTML('afterend', accHtml());
      }
    } catch (e) { void e; }
    return r;
  };

  HELP_EXTRA.push(`<div class="item"><b>🕹️ ${__t('Téléphone et tablette')}</b><small>${__t('Le joystick apparaît sous ton pouce et le suit si tu vas trop loin (/joystick pour changer, /joystick 120 pour sa taille). Taille des boutons : /tailleboutons 120. Économie de batterie automatique : elle s’allume toute seule sous 20 % de batterie (/batterie). Tout est aussi dans Compte.')}</small></div>`);
  AIDE_EXTRA.push(__t('🕹️ Joystick (/joystick) : il suit ton pouce, /joystick 120 pour sa taille ; /tailleboutons 120 pour les boutons'));
  CMD_EXTRA.push([__t('Joystick qui suit le pouce (oui / non)'), '/joystick', false], [__t('Taille du joystick (70 à 150)'), '/joystick 120', false]);
  ACT_INFO['/joystick'] = ['jeux', '🕹️ Joystick', __t('Le joystick suit ton pouce, et tu choisis sa taille. Réglage aussi dans Compte.')];
})();
