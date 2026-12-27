/* ===== Liste 12, étape 5 : le panneau des quêtes qui se range (n° 31), la carte du matin (n° 33) ===== */
(() => {
  'use strict';
  const K = window.K2, {btn} = K;

  /* ================= n° 31 : un clic replie les quêtes ; elles se rangent toutes seules là où elles ne servent pas ================= */
  const QD = () => K.data('quetes292', {plie: 0}); let forcer = null; /* le choix fait ici, jusqu'au prochain voyage */
  const inutile = () => !!W && !!(W.interior && W.interior !== 'mine' || W.baseIsle || W.jeu || W.dedans || W.market || W.arena || W.race);
  const plie = () => forcer != null ? forcer : !!QD().plie || inutile();
  const range = () => { const q = document.getElementById('quests'), b = q && q.querySelector('button.tete292'); if (!b) return; const p = plie(); q.classList.toggle('plie292', p); b.setAttribute('aria-expanded', String(!p)); };
  const quetes0 = refreshQuests; refreshQuests = function () {
    const r = quetes0.apply(this, arguments), q = document.getElementById('quests'), t = q.querySelector('h4');
    if (t) { const n = Object.keys(QUESTS).filter(id => !S.done[id]).length, b = document.createElement('button'); b.type = 'button'; b.className = 'tete292 pe'; b.title = __t('Replier ou déplier les quêtes'); b.innerHTML = `<span>${t.textContent}</span><small>${n || '✅'}</small>`; t.replaceWith(b); }
    range(); return r;
  };
  document.getElementById('quests').addEventListener('click', e => {
    if (!e.target.closest('.tete292')) return; e.stopPropagation(); const v = !plie();
    if (inutile()) forcer = v; else { forcer = null; QD().plie = v ? 1 : 0; K.save(); } range();
  });
  HOOK.world.push(() => { forcer = null; setTimeout(range, 0); }); HOOK.start.push(() => { forcer = null; });

  /* ================= n° 33 : une seule carte le matin, avec un bouton pour chaque chose ================= */
  const MATIN = {petit: false, on: false, t0: 0, l: [], el: null}, DUREE = 45000;
  const QUOI = {'/calendrier': __t('Ouvrir'), '/tableau': __t('Voir'), '/quetedujour': __t('Voir'), '/cirque': __t('Y aller'), '/gazette': __t('Lire'), '/avent': __t('Ouvrir'), '/monannee': __t('Regarder'), '/fete': __t('Voir')};
  const matin = () => K.data('matin292', {j: ''}), occupe = () => !!(player.dying || document.getElementById('tutoBox') || document.getElementById('voy291'));
  /* « tape /calendrier » et « (/avent) » n'ont plus de sens à côté d'un bouton */
  const propre = t => String(t).replace(/\s*[(:]?\s*(?:tape|type)\s+\/[a-z0-9_]+\)?/gi, '').replace(/\s*\(\/[a-z0-9_]+\)/gi, '').replace(/[\s:]+$/, '');
  const ferme = () => { MATIN.on = false; if (MATIN.el) MATIN.el.remove(); MATIN.el = null; };
  function dessine() {
    let e = MATIN.el; if (!e) {
      e = MATIN.el = document.createElement('div'); e.id = 'matin292'; e.className = 'card pe'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', __t('Ta journée')); document.body.appendChild(e); sfx('item', 0.2);
      e.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; ev.stopPropagation(); if (b.dataset.fin) { ferme(); return; } if (b.dataset.grand) { MATIN.petit = false; dessine(); return; } const o = MATIN.l[+b.dataset.i]; if (!o) return; o.vu = true; dessine(); runCommand(o.c); if (MATIN.l.every(q => q.vu)) ferme(); });
    }
    const h = +K.paris().getUTCHours(); e.classList.toggle('petit', MATIN.petit);
    if (MATIN.petit) { e.innerHTML = btn('', `${h >= 18 ? '🌙' : '☀️'} ${__t('Ta journée')} (${MATIN.l.filter(o => !o.vu).length})`, ' data-grand="1"', 'green'); return; }
    e.innerHTML = `<b class="titre">${h >= 18 ? '🌙 ' + __t('Bonsoir') : '☀️ ' + __t('Bonjour')} ${esc($('#pname').textContent.replace('—', ''))}</b>${MATIN.l.map((o, i) => `<div class="ligne${o.vu ? ' vu' : ''}"><span>${esc(o.t)}</span>${o.vu ? '✅' : btn('', QUOI[o.c], ` data-i="${i}"`, 'green')}</div>`).join('')}<div class="row" style="justify-content:center">${btn('', __t('Plus tard'), ' data-fin="1"', 'alt')}</div>`;
  }
  HOOK.start.push(() => { ferme(); MATIN.l = []; MATIN.petit = IS_TOUCH && innerHeight < 481; /* téléphone couché : un petit bouton, la carte cacherait tout */ MATIN.t0 = Date.now(); MATIN.on = matin().j !== K.ymd(); });
  const toast0 = toast; toast = function (text) {
    try {
      if (MATIN.on && !REMOTE_EXEC && S && !/ : « /.test(text) && Date.now() - MATIN.t0 < DUREE && !occupe()) {
        const c = toastCmd(text); if (QUOI[c]) { if (!MATIN.l.some(o => o.c === c)) { MATIN.l.push({c, t: propre(text)}); if (matin().j !== K.ymd()) { matin().j = K.ymd(); K.save(); } dessine(); } return; }
      }
    } catch (e) { console.warn('matin', e); }
    return toast0.apply(this, arguments);
  };
  /* la carte se cache pendant une fenêtre, et s'en va quand la journée commence vraiment */
  HOOK.tick.push(() => { if (!MATIN.el) return; MATIN.el.style.display = panelOpen || document.body.classList.contains('k2clean') || document.body.classList.contains('lv286') ? 'none' : ''; if (Date.now() - MATIN.t0 > 180000 || player.dying) ferme(); });

  const st = document.createElement('style'); st.textContent = '#quests .tete292{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:30px;margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;font-size:14px;font-weight:800;text-align:left;cursor:pointer;pointer-events:auto}#quests .tete292 span::before{content:"▾ "}#quests.plie292 .tete292 span::before{content:"▸ "}#quests .tete292 small{background:#e6e0ff;color:#1d2340;border-radius:9px;padding:1px 8px}#quests.plie292{padding:4px 12px}#quests.plie292>:not(.tete292){display:none}#quests .tete292:focus-visible{outline:3px solid #ffb020;outline-offset:2px;border-radius:6px}'
    + '#matin292{position:fixed;left:50%;top:calc(110px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;width:min(420px,calc(100vw - 24px));max-height:calc(100vh - 230px);overflow:auto;box-sizing:border-box;padding:12px 14px;display:flex;flex-direction:column;gap:8px;font-size:14px}#matin292 .titre{font-size:17px;text-align:center}#matin292 .ligne{display:flex;align-items:center;justify-content:space-between;gap:10px;border-top:2px dashed #d8d2f0;padding-top:8px}#matin292 .ligne span{flex:1;min-width:0}#matin292 .ligne .btn{min-width:84px}#matin292 .vu{opacity:.6}body.touch #matin292{top:calc(206px + env(safe-area-inset-top));font-size:13px}@media (max-height:480px){body.touch #matin292{top:8px;max-height:calc(100vh - 16px)}}body.touch #matin292.petit{top:auto;bottom:calc(8px + env(safe-area-inset-bottom));width:auto;padding:0;border:0;background:none;box-shadow:none;overflow:visible}';
  document.head.appendChild(st);
  K.tests.agreable292 = {MATIN, ferme, dessine, inutile, plie};
})();
