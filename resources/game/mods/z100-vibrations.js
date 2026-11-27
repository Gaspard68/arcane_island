/* ===== Brouillon 100 : Vibrations (Compte → Vibrations, ou /vibrations) — le téléphone vibre quand tu frappes ou que tu es touché ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b100');
  const CAN = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  /* on = interrupteur général ; hit = quand tu frappes un monstre ; hurt = quand tu es touché ; btn = quand tu appuies sur un bouton de jeu */
  const B = () => {
    if (!S.b100 || typeof S.b100 !== 'object' || Array.isArray(S.b100)) S.b100 = {};
    const c = S.b100;
    if (c.on == null) c.on = CAN && IS_TOUCH ? 1 : 0;
    ['hit', 'hurt'].forEach(k => { if (c[k] == null) c[k] = 1; });
    if (c.btn == null) c.btn = 0;
    if (![1, 2].includes(c.f)) c.f = 1;
    return c;
  };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  let last = 0;
  /* vibre (ms ou motif), pas plus souvent que « gap » ms */
  function buzz(p, gap) {
    if (!CAN || !S) return;
    const c = B(); if (!c.on) return;
    const n = performance.now(); if (n - last < (gap || 0)) return; last = n;
    const f = c.f === 2 ? 2 : 1, pat = Array.isArray(p) ? p.map((v, i) => i % 2 ? v : Math.round(v * f)) : Math.round(p * f);
    try { navigator.vibrate(pat); } catch (e) { void e; }
  }

  /* quand tu frappes un monstre (petite vibration, jamais plus d’une toutes les 120 ms) */
  HOOK.hit.push(() => { try { if (S && B().hit) buzz(12, 120); } catch (e) { void e; } return 1; });
  HOOK.kill.push(e => { try { if (S && B().hit && e && e.def && (e.def.boss || e.def.miniboss)) buzz([60, 40, 90], 0); } catch (er) { void er; } });
  /* quand tu es touché : on regarde si la vie baisse (comme ça, un coup annulé ne vibre pas) */
  let hp0 = null;
  HOOK.start.push(() => { hp0 = S ? S.hp : null; });
  HOOK.tick.push(() => {
    if (!S || !running) { hp0 = null; return; }
    const hp = +S.hp || 0;
    if (hp0 != null && hp < hp0 - 0.5 && B().hurt) {
      const mx = Math.max(1, (typeof maxHp === 'function' ? maxHp() : 100)), part = (hp0 - hp) / mx;
      buzz(hp <= 0 ? [120, 60, 200] : Math.round(25 + Math.min(1, part * 4) * 60), 150);
    }
    hp0 = hp;
  });
  /* les boutons tactiles du jeu (attaque, saut, action…) */
  const box = document.getElementById('mbtns');
  if (box) box.addEventListener('touchstart', e => { try { if (S && B().btn && e.target.closest && e.target.closest('button')) buzz(8, 60); } catch (er) { void er; } }, {passive: true});

  /* ---------- section dans la fenêtre Compte ---------- */
  const tg = (k, txt, v) => `<button class="btn ${v ? 'green' : 'alt'}" data-act="b100_tog" data-k="${k}" aria-pressed="${!!v}">${v ? '✅' : '⬜'} ${txt}</button>`;
  const accHtml = () => {
    const c = B();
    let h = '<div class="item" id="b100_acc"><b>📳 Vibrations</b>';
    if (!CAN) return h + '<small>Ton appareil ou ton navigateur ne sait pas vibrer (par exemple les iPhone et les ordinateurs).</small></div>';
    h += '<small>Le téléphone vibre un peu pendant le jeu.</small>'
      + `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">${tg('on', c.on ? 'Vibrations activées' : 'Vibrations coupées', c.on)}</div>`;
    if (c.on) h += `<div class="row" style="flex-wrap:wrap;gap:6px">${tg('hit', 'Quand je frappe', c.hit)}${tg('hurt', 'Quand je suis touché', c.hurt)}${tg('btn', 'Quand j’appuie sur un bouton', c.btn)}</div>`
      + `<div class="row" style="flex-wrap:wrap;gap:6px"><button class="btn ${c.f === 1 ? 'green' : 'alt'}" data-act="b100_f" data-k="1">Douces</button><button class="btn ${c.f === 2 ? 'green' : 'alt'}" data-act="b100_f" data-k="2">Fortes</button><button class="btn alt" data-act="b100_try">📳 Essayer</button></div>`;
    return h + '</div>';
  };
  const rp0 = window.renderPanel;
  if (typeof rp0 === 'function') {
    window.renderPanel = function () {
      const r = rp0.apply(this, arguments);
      try {
        if (panelOpen === 'account' && S) {
          const body = document.getElementById('panelBody');
          if (body && !document.getElementById('b100_acc')) { const ref = document.getElementById('confort_acc') || body.firstElementChild; if (ref) ref.insertAdjacentHTML('afterend', accHtml()); else body.insertAdjacentHTML('afterbegin', accHtml()); }
        }
      } catch (e) { void e; }
      return r;
    };
  }
  ACTS.b100_tog = b => { const c = B(), k = b.dataset.k; if (!['on', 'hit', 'hurt', 'btn'].includes(k)) return; c[k] = c[k] ? 0 : 1; persist(); if (c[k]) { last = 0; buzz(30, 0); } renderPanel(); };
  ACTS.b100_f = b => { const c = B(); c.f = b.dataset.k === '2' ? 2 : 1; persist(); last = 0; buzz(40, 0); renderPanel(); };
  ACTS.b100_try = () => { last = 0; buzz([40, 60, 40, 60, 120], 0); };

  CMDS['/vibrations'] = rest => {
    const a = norm(rest || '');
    if (!CAN) { toast('Ton appareil ne sait pas vibrer', '#ff9a8b'); openPanel('account'); return; }
    if (a === 'on' || a === 'oui' || a === 'off' || a === 'non') { const c = B(); c.on = a === 'on' || a === 'oui' ? 1 : 0; persist(); toast(c.on ? '📳 Vibrations activées' : '📴 Vibrations coupées', '#c9bfff'); if (c.on) { last = 0; buzz(40, 0); } return; }
    openPanel('account');
  };
  CMDS['/vibretest'] = () => {
    if (!adminOk()) return;
    if (!CAN) { log('Admin : navigator.vibrate n’existe pas ici (iPhone ou ordinateur) : rien ne vibrera.', '#ff9a8b'); return; }
    const c = B(), was = c.on; c.on = 1; last = 0; buzz([100, 50, 100, 50, 300], 0); c.on = was;
    log('Admin : test de vibration envoyé (bzz bzz bzzz).', '#c9bfff');
  };

  ACT_INFO['/vibrations'] = ['jeux', '📳 Vibrations', 'Sur téléphone : il vibre quand tu frappes, quand tu es touché ou quand tu appuies sur un bouton. Réglage dans Compte.'];
  ACTIVITIES.push(['📳 Vibrations', '/compte']);
  HELP_EXTRA.push('<div class="item"><b>📳 Vibrations</b><small>Compte → Vibrations (ou /vibrations oui / non) : ton téléphone vibre quand tu frappes un monstre, plus fort quand tu es touché, et (si tu veux) quand tu appuies sur les boutons. Douces ou fortes. Ça ne marche pas sur iPhone ni sur ordinateur.</small></div>');
  AIDE_EXTRA.push('📳 Vibrations (/vibrations ou Compte) : le téléphone vibre en combat');
  CMD_EXTRA.push(['Vibrations (oui / non)', '/vibrations', false], ['Test : faire vibrer le téléphone', '/vibretest', true]);
})();
