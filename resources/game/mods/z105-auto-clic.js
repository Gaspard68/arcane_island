/* ===== Module 105 : Auto-clic des VIP (/autoclic) — attaque toute seule pendant 10 minutes, puis 30 minutes de recharge (heure réelle) ===== */
(() => {
  'use strict';

  const DUR = 10 * 60 * 1000, CD = 30 * 60 * 1000;
  SAVE_MAPS.push('autoclic');
  const A = () => { if (!S.autoclic || typeof S.autoclic !== 'object') S.autoclic = {}; return S.autoclic; };
  const now = () => srvNow();
  const left = () => Math.max(0, (A().until || 0) - now()); /* temps d’auto-clic qui reste */
  const wait = () => Math.max(0, (A().ready || 0) - now()); /* temps avant de pouvoir le relancer */
  const adm = () => typeof IS_ADMIN !== 'undefined' && IS_ADMIN; /* les admins VIP : à volonté, sans limite ni recharge */
  const mmss = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  function start() {
    if (!S) return;
    if (!S.vip) { log(S.vipOwned ? 'L’auto-clic est réservé au VIP : tape /vip pour activer ton VIP.' : `L’auto-clic est réservé au VIP (${fmt(VIP_PRICE)} $, une seule fois : /vip).`, '#ff9a8b'); return; }
    if (left() > 0) { stop(); return; }
    if (wait() > 0 && !adm()) { log(`⏳ Auto-clic en recharge : encore ${mmss(wait())} (heure réelle).`, '#ffc933'); toast(`⏳ Auto-clic : encore ${mmss(wait())}`, '#ffc933'); return; }
    const t = now();
    if (adm()) { A().until = t + 1000 * 24 * 3600 * 1000; A().ready = 0; A().adm = 1; log('⚡ Auto-clic activé (admin : à volonté, sans limite de temps ni recharge). Retape /autoclic pour l’arrêter.', '#7ee0a1'); toast('⚡ Auto-clic : à volonté', '#7ee0a1'); try { persist(); } catch (e) { void e; } chip(); return; }
    A().until = t + DUR; A().ready = t + DUR + CD; A().adm = 0;
    log('⚡ Auto-clic activé pour 10 minutes : tu attaques tout seul. Retape /autoclic pour l’arrêter.', '#7ee0a1'); toast('⚡ Auto-clic : 10 minutes', '#7ee0a1'); sfx('level', 0.3);
    try { persist(); } catch (e) { void e; }
    chip();
  }
  /* arrêter avant la fin : la recharge de 30 minutes part de maintenant */
  function stop() { const t = now(); A().until = t; A().endSaid = t; A().ready = adm() ? 0 : t + CD; AUTO_ATTACK = false; log(adm() ? 'Auto-clic arrêté. Tu peux le relancer quand tu veux (admin).' : `Auto-clic arrêté. Il sera prêt dans ${mmss(CD)}.`, '#ffc933'); try { persist(); } catch (e) { void e; } chip(); }

  /* le petit bouton à l’écran (seulement pour les VIP) */
  let el = null, last = '';
  function chip() {
    if (!el) { el = document.createElement('button'); el.id = 'b105chip'; el.type = 'button'; el.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:30;border:3px solid #1b1b2a;border-radius:999px;padding:5px 14px;font:inherit;font-weight:800;font-size:14px;cursor:pointer;box-shadow:0 3px 0 #1b1b2a;display:none'; el.addEventListener('click', ev => { ev.stopPropagation(); start(); }); document.body.appendChild(el); }
    const on = S && S.vip && running;
    let txt = '', bg = '';
    if (on) { const l = left(), w = wait(); if (l > 0) { txt = A().adm ? '⚡ Auto-clic à volonté · arrêter' : `⚡ Auto-clic ${mmss(l)} · arrêter`; bg = '#7ee0a1'; } else if (w > 0 && !adm()) { txt = `⏳ Auto-clic dans ${mmss(w)}`; bg = '#e4e7f3'; } else { txt = adm() ? '⚡ Auto-clic (à volonté)' : '⚡ Auto-clic (10 min)'; bg = '#ffc933'; } }
    const key = txt + bg; if (key === last) return; last = key;
    el.style.display = txt ? '' : 'none'; el.textContent = txt; el.style.background = bg;
    el.setAttribute('aria-label', txt);
  }
  let tk = 0;
  HOOK.tick.push(dt => {
    if (!S) return;
    AUTO_ATTACK = !!(S.vip && left() > 0 && !player.dying);
    tk -= dt; if (tk <= 0) { tk = 0.5; chip(); if (A().until && left() <= 0 && A().endSaid !== A().until) { A().endSaid = A().until; log(`Auto-clic terminé. Il se recharge : prêt dans ${mmss(wait())} (heure réelle).`, '#ffc933'); } }
  });

  CMDS['/autoclic'] = () => start();
  CMDS['/autoclick'] = CMDS['/autoclic'];
  CMDS['/autoclicstop'] = () => { if (left() > 0) stop(); };

  HELP_EXTRA.push('<div class="item"><b>⚡ Auto-clic (VIP, /autoclic)</b><small>Avec le VIP activé, tape /autoclic (ou touche le bouton ⚡ au-dessus de la barre d’armes) : pendant 10 minutes, ton personnage attaque tout seul, comme si tu restais appuyé sur l’attaque. Ensuite, il faut attendre 30 minutes (heure réelle, même si tu ne joues pas) pour le relancer. Retape /autoclic pour l’arrêter avant la fin : la recharge commence alors tout de suite. Les admins qui ont le VIP l’utilisent à volonté : sans limite de temps et sans recharge.</small></div>');
  AIDE_EXTRA.push('⚡ /autoclic (VIP) : attaquer tout seul pendant 10 minutes, puis 30 minutes de recharge (heure réelle)');
  ACT_INFO['/autoclic'] = ['combat', '⚡ Auto-clic (VIP)', 'Ton personnage attaque tout seul pendant 10 minutes. Ensuite, 30 minutes de recharge (heure réelle).'];
  CMD_EXTRA.push(['Auto-clic VIP : attaquer tout seul 10 min (recharge 30 min)', '/autoclic', false]);
})();
