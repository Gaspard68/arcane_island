/* ===== Module 128 (2.221) : vraies notifications sur le téléphone ou l'ordinateur =====
   Compte → « 🔔 Notifications » (ou /notifications) : le joueur accepte une fois, puis les notifications des admins
   (fiche Infos → Notification personnalisée) s'affichent comme celles des autres applis, écran verrouillé compris,
   même quand le jeu est fermé. Toucher la notification ouvre le jeu. Sur iPhone et iPad, il faut d'abord ajouter
   le jeu à l'écran d'accueil (Partager → Sur l'écran d'accueil). */
(() => {
  'use strict';
  const $id = id => document.getElementById(id);
  const ok = () => 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined';
  const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const logged = () => typeof online !== 'undefined' && online && typeof session !== 'undefined' && !!session;
  const P = {on: false, busy: false, checked: false};
  const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  const reg = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('sw')), 6000))]);

  async function check() {
    if (!ok()) return; try { const r = await reg(), s = await r.pushManager.getSubscription(); P.on = !!s && Notification.permission === 'granted';
      if (P.on && logged()) api('POST', '/push/abonner', {endpoint: s.endpoint}).catch(() => {}); } catch (e) { P.on = false; }
    P.checked = true; if (panelOpen === 'account' || panelOpen === 'notif128') renderPanel();
  }
  async function enable() {
    if (P.busy) return; if (!logged()) { toast(__t('Il faut être connecté à un compte pour recevoir les notifications.'), '#ff9a8b'); return; }
    if (!ok()) { toast(ios() && !standalone() ? __t('Sur iPhone : ajoute d’abord le jeu à l’écran d’accueil (Partager → Sur l’écran d’accueil), puis ouvre-le depuis là.') : __t('Ce navigateur ne sait pas afficher les notifications.'), '#ff9a8b'); return; }
    P.busy = true; renderPanel();
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { toast(__t('Notifications refusées : tu peux les autoriser dans les réglages du navigateur ou du téléphone.'), '#ff9a8b'); return; }
      const k = await api('GET', '/push/cle'); if (!k.ok) throw new Error('cle');
      const r = await reg(); let s = await r.pushManager.getSubscription();
      if (!s) s = await r.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64(k.data.key)});
      const a = await api('POST', '/push/abonner', {endpoint: s.endpoint}); if (!a.ok) throw new Error('abonner');
      P.on = true; toast(__t('🔔 Notifications activées sur cet appareil'), '#7ee081'); sfx('coin', 0.3);
    } catch (e) { toast(__t('Impossible d’activer les notifications sur cet appareil.'), '#ff9a8b'); }
    finally { P.busy = false; renderPanel(); }
  }
  async function disable() {
    if (P.busy) return; P.busy = true;
    try { const r = await reg(), s = await r.pushManager.getSubscription(); if (s) { if (logged()) await api('POST', '/push/desabonner', {endpoint: s.endpoint}).catch(() => {}); await s.unsubscribe(); } P.on = false; toast(__t('🔕 Notifications coupées sur cet appareil'), '#ffc933'); }
    catch (e) { void e; } finally { P.busy = false; renderPanel(); }
  }
  const html = () => {
    let st;
    if (!ok()) st = ios() && !standalone() ? __t('Sur iPhone et iPad : ajoute d’abord le jeu à l’écran d’accueil (bouton Partager → « Sur l’écran d’accueil »), puis ouvre-le depuis son icône.') : __t('Ce navigateur ne sait pas afficher les notifications.');
    else if (Notification.permission === 'denied') st = __t('Bloquées dans les réglages du navigateur ou du téléphone : autorise-les là pour ce site.');
    else st = P.on ? __t('✅ Activées sur cet appareil.') : __t('Pas encore activées sur cet appareil.');
    return `<div class="item" id="n128_acc"><b>🔔 ${__t('Notifications')}</b><small>${__t('Reçois les messages des admins comme les autres applis, même quand le jeu est fermé et l’écran verrouillé. Toucher la notification ouvre le jeu.')}</small><small><b>${st}</b></small>`
      + `<div class="row" style="gap:6px;flex-wrap:wrap">${P.on ? `<button class="btn alt" data-act="n128off"${P.busy ? ' disabled' : ''}>🔕 ${__t('Couper sur cet appareil')}</button>` : `<button class="btn green" data-act="n128on"${P.busy || !ok() ? ' disabled' : ''}>🔔 ${__t('Activer sur cet appareil')}</button>`}</div></div>`;
  };
  ACTS.n128on = () => enable();
  ACTS.n128off = () => disable();
  PANELS.notif128 = {title: () => '🔔 ' + __t('Notifications'), html: () => html()};
  CMDS['/notifications'] = () => { openPanel('notif128'); check(); };
  CMD_EXTRA.push([__t('Recevoir les notifications sur le téléphone'), '/notifications', false]);
  AIDE_EXTRA.push(__t('🔔 /notifications : recevoir les messages des admins sur le téléphone, même jeu fermé'));
  ACTIVITIES.push([__t('🔔 Notifications sur le téléphone'), '/notifications']);
  ACT_INFO['/notifications'] = ['jeux', __t('🔔 Notifications sur le téléphone'), __t('Les messages des admins arrivent comme ceux des autres applis, même jeu fermé et écran verrouillé. Toucher la notification ouvre le jeu.')];
  HELP_EXTRA.push(`<div class="item"><b>🔔 ${__t('Notifications (/notifications)')}</b><small>${__t('Compte → Notifications → Activer : les messages des admins arrivent comme ceux des autres applis, même jeu fermé et écran verrouillé. Sur iPhone, ajoute d’abord le jeu à l’écran d’accueil.')}</small></div>`);
  const rp0 = window.renderPanel;
  window.renderPanel = function () {
    const r = rp0.apply(this, arguments);
    try { if (panelOpen === 'account' && S) { const body = $id('panelBody'); if (body && !$id('n128_acc')) { const ref = $id('z123_acc') || body.firstElementChild; if (ref) ref.insertAdjacentHTML('afterend', html()); else body.insertAdjacentHTML('afterbegin', html()); if (!P.checked) check(); } } } catch (e) { void e; }
    return r;
  };
  HOOK.start.push(() => { setTimeout(check, 3000); });
  window.m128 = {P, check, enable, disable};
})();
