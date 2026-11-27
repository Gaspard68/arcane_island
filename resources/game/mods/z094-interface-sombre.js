/* ===== Brouillon 94 : Interface sombre (Compte → Interface sombre, ou /sombre) — les fenêtres en couleurs sombres ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b094');
  const MODES = {clair: '☀️ Claire', sombre: '🌙 Sombre', auto: '🌗 Comme l’appareil'};
  const B = () => { if (!S.b094 || typeof S.b094 !== 'object' || Array.isArray(S.b094)) S.b094 = {}; if (!MODES[S.b094.m]) S.b094.m = 'clair'; return S.b094; };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { void e; } };

  /* les couleurs sombres : seulement quand <html> a la classe b094_dark */
  const D = 'html.b094_dark';
  const css = `
${D} #panel{--ink:#0b0e1f;--paper:#20243f;--soft:#2a2f52;--muted:#aab2d8;color:#eef0ff;background:#20243f}
${D} #panelHead{border-bottom-color:#0b0e1f;filter:brightness(.72) saturate(1.1)}
${D} #panelTitle{color:#fff;text-shadow:0 2px 0 #0b0e1f}
${D} #panelBody{background:linear-gradient(180deg,#232845 0%,#1b1f38 100%);color:#eef0ff}
${D} #panelBody>small,${D} #panelBody small{color:#c3c8e8}
${D} #panelBody b,${D} #panelBody h3,${D} #panelBody h4,${D} #panelBody label{color:#f3f4ff}
${D} .item{background:linear-gradient(180deg,#2d3358 0%,#262b4b 100%)!important;border-color:#0b0e1f!important;box-shadow:0 3px 0 #0b0e1f!important;color:#eef0ff}
${D} #panelBody [style*="background:#eafbe9"],${D} #panelBody [style*="background:#c9f2d4"]{background:#1f4a35!important}
${D} #panelBody [style*="background:#fff7d6"],${D} #panelBody [style*="background:#fff1c4"]{background:#4a4120!important}
${D} #panelBody [style*="background:#fff0f0"],${D} #panelBody [style*="background:#ffd6d6"]{background:#4f2430!important}
${D} #panelBody [style*="background:#eaf6ff"],${D} #panelBody [style*="background:#efeaff"],${D} #panelBody [style*="background:#f7f4ff"]{background:#2b3366!important}
${D} #panelBody [style*="background:#fff;"],${D} #panelBody [style*="background:#fff\\""],${D} #panelBody [style*="background:#ffffff"]{background:#30365e!important}
${D} #panelBody [style*="color:#1d2340"]{color:#eef0ff!important}
${D} #panel .btn.alt,${D} #hud .btn.alt,${D} .cmd{background:#3a4170!important;color:#f3f4ff!important;border-color:#0b0e1f}
${D} #panel .btn{border-color:#0b0e1f}
${D} .cmd code{color:#c9bfff}
${D} #panelBody input:not([type=range]):not([type=checkbox]),${D} #panelBody select,${D} #panelBody textarea,${D} #chatInput{background:#14172b!important;color:#f3f4ff!important;border-color:#0b0e1f!important}
${D} #panelBody input::placeholder,${D} #panelBody textarea::placeholder{color:#8a90b8}
${D} .bar{background:#14172b;border-color:#0b0e1f}
${D} #panelBody::-webkit-scrollbar-thumb{background:#5a5fa0;border-color:#1b1f38}
${D} #stats,${D} #clock,${D} #prompt,${D} #wname,${D} #hotbar,${D} #bossBar,${D} #menu,${D} #updPanel,${D} #envWarn,${D} #bigMapCard{background:#20243f!important;color:#eef0ff;border-color:#0b0e1f}
${D} #stats #pname,${D} #stats #plvl,${D} #hotbar .slot .k,${D} #hotbar .slot .n{color:#eef0ff}
${D} #mgCard{background:#20243f;color:#eef0ff}
`;
  const st = document.createElement('style'); st.id = 'b094_css'; st.textContent = css; document.head.appendChild(st);

  const mq = (() => { try { return window.matchMedia('(prefers-color-scheme: dark)'); } catch (e) { return null; } })();
  function apply(m) {
    if (!MODES[m]) m = 'clair';
    const dark = m === 'sombre' || (m === 'auto' && !!(mq && mq.matches));
    document.documentElement.classList.toggle('b094_dark', dark);
  }
  /* avant même la connexion : on se souvient du choix sur cet appareil */
  apply(lsGet('b094_mode', 'clair'));
  if (mq) { try { mq.addEventListener('change', () => apply(S ? B().m : lsGet('b094_mode', 'clair'))); } catch (e) { void e; } }
  function setMode(m) { if (!MODES[m]) return; if (S) { B().m = m; persist(); } lsSet('b094_mode', m); apply(m); }

  /* ---------- section dans la fenêtre Compte ---------- */
  const accHtml = () => {
    const cur = S ? B().m : 'clair';
    return '<div class="item" id="b094_acc"><b>🌙 Interface sombre</b><small>Les fenêtres du jeu en couleurs sombres : plus doux pour les yeux le soir.</small>'
      + `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">${Object.entries(MODES).map(([k, n]) => `<button class="btn ${cur === k ? 'green' : 'alt'}" data-act="b094_set" data-k="${k}" aria-pressed="${cur === k}">${n}</button>`).join('')}</div></div>`;
  };
  const rp0 = window.renderPanel;
  if (typeof rp0 === 'function') {
    window.renderPanel = function () {
      const r = rp0.apply(this, arguments);
      try {
        if (panelOpen === 'account' && S) {
          const body = document.getElementById('panelBody');
          if (body && !document.getElementById('b094_acc')) { const ref = document.getElementById('confort_acc') || body.firstElementChild; if (ref) ref.insertAdjacentHTML('afterend', accHtml()); else body.insertAdjacentHTML('afterbegin', accHtml()); }
        }
      } catch (e) { void e; }
      return r;
    };
  }
  ACTS.b094_set = b => { setMode(b.dataset.k); toast(`Interface : ${MODES[b.dataset.k]}`, '#c9bfff'); renderPanel(); };
  HOOK.start.push(() => {
    try {
      const raw = S.b094 && S.b094.m, c = B();
      if (!MODES[raw]) { const ls = lsGet('b094_mode', 'clair'); c.m = MODES[ls] ? ls : 'clair'; }
      lsSet('b094_mode', c.m); apply(c.m);
    } catch (e) { void e; }
  });

  CMDS['/sombre'] = rest => {
    const a = norm(rest || '');
    if (a === 'on' || a === 'oui') setMode('sombre'); else if (a === 'off' || a === 'non' || a === 'clair') setMode('clair'); else if (a === 'auto') setMode('auto');
    else { setMode(document.documentElement.classList.contains('b094_dark') ? 'clair' : 'sombre'); }
    toast(document.documentElement.classList.contains('b094_dark') ? '🌙 Interface sombre activée' : '☀️ Interface claire', '#c9bfff');
  };
  CMDS['/sombretest'] = () => {
    if (!adminOk()) return;
    document.documentElement.classList.toggle('b094_dark');
    log('Admin : interface sombre ' + (document.documentElement.classList.contains('b094_dark') ? 'montrée' : 'cachée') + ' (sans changer le réglage). Ouvre des fenêtres pour vérifier les couleurs.', '#c9bfff');
  };

  ACT_INFO['/sombre'] = ['jeux', '🌙 Interface sombre', 'Les fenêtres du jeu en couleurs sombres (claire, sombre, ou comme ton appareil). Réglage aussi dans Compte.'];
  ACTIVITIES.push(['🌙 Interface sombre', '/compte']);
  HELP_EXTRA.push('<div class="item"><b>🌙 Interface sombre</b><small>Compte → Interface sombre (ou /sombre) : les fenêtres, la barre de vie et les boutons passent en couleurs sombres. « Comme l’appareil » suit le mode sombre de ton téléphone ou ordinateur.</small></div>');
  AIDE_EXTRA.push('🌙 Interface sombre (/sombre ou Compte) : fenêtres en couleurs sombres');
  CMD_EXTRA.push(['Interface sombre (oui / non)', '/sombre', false], ['Test : voir l’interface sombre', '/sombretest', true]);
})();
