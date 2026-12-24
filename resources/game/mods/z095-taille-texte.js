/* ===== Brouillon 95 : Taille du texte (Compte → Taille du texte, ou /texte) — grossir ou réduire le texte de l’interface ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b095');
  /* le jeu écrit ses tailles en pixels : on agrandit le contenu avec « zoom » (la taille des fenêtres ne bouge pas, le texte passe à la ligne) */
  const SIZES = [[0.85, 'Petit'], [1, 'Normal'], [1.15, 'Grand'], [1.3, 'Très grand'], [1.5, 'Énorme']]; /* 2.262 : « Énorme » en plus */
  const okZ = z => SIZES.some(s => s[0] === z);
  const B = () => { if (!S.b095 || typeof S.b095 !== 'object' || Array.isArray(S.b095)) S.b095 = {}; if (!okZ(S.b095.z)) S.b095.z = 1; if (S.b095.hud == null) S.b095.hud = 1; return S.b095; };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { void e; } };

  /* --b095z : fenêtres ; --b095h : messages du jeu (tchat, toasts, invite d’action) */
  const st = document.createElement('style'); st.id = 'b095_css';
  st.textContent = 'html.b095_on #panelBody,html.b095_on #panelTitle,html.b095_on #mgCard{zoom:var(--b095z,1)}'
    + 'html.b095_hud #log,html.b095_hud #toast,html.b095_hud #prompt,html.b095_hud #wname,html.b095_hud #envWarn{zoom:var(--b095h,1)}'
    /* 2.262 : les noms au-dessus des personnages et des monstres, la liste des quêtes et les chiffres des dégâts */
    + 'html.b095_names .lbl{font-size:calc(12px * var(--b095h,1))}html.b095_names #quests{zoom:var(--b095h,1)}html.b095_names .dmg{font-size:calc(20px * var(--b095h,1))}';
  document.head.appendChild(st);

  function apply(z, hud) {
    if (!okZ(z)) z = 1;
    const R = document.documentElement;
    R.style.setProperty('--b095z', String(z));
    /* pour les messages à l’écran, on grossit moins (ils sont au milieu du jeu) */
    R.style.setProperty('--b095h', String(z > 1 ? 1 + (z - 1) * 0.7 : z));
    R.classList.toggle('b095_on', z !== 1);
    R.classList.toggle('b095_hud', z !== 1 && !!hud);
    R.classList.toggle('b095_names', z !== 1 && lsGet('b095_names', '1') !== '0');
    try { if (typeof touchLayout === 'function') setTimeout(touchLayout, 50); } catch (e) { void e; }
  }
  apply(+lsGet('b095_z', '1') || 1, lsGet('b095_hud', '1') !== '0');
  function setZ(z, hud) {
    if (!okZ(z)) return;
    if (S) { const c = B(); c.z = z; if (hud != null) c.hud = hud ? 1 : 0; persist(); hud = c.hud; }
    lsSet('b095_z', String(z)); if (hud != null) lsSet('b095_hud', hud ? '1' : '0');
    apply(z, hud == null ? lsGet('b095_hud', '1') !== '0' : hud);
  }
  const label = z => (SIZES.find(s => s[0] === z) || SIZES[1])[1];

  /* ---------- section dans la fenêtre Compte ---------- */
  const accHtml = () => {
    const c = S ? B() : {z: 1, hud: 1};
    return '<div class="item" id="b095_acc"><b>🔠 Taille du texte</b><small>Grossis (ou réduis) le texte des fenêtres et des messages du jeu.</small>'
      + `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">${SIZES.map(([z, n]) => `<button class="btn ${c.z === z ? 'green' : 'alt'}" data-act="b095_set" data-z="${z}" aria-pressed="${c.z === z}" style="font-size:${Math.round(15 * z)}px">${n}</button>`).join('')}</div>`
      + `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px"><button class="btn ${c.hud ? 'green' : 'alt'}" data-act="b095_hud" aria-pressed="${!!c.hud}">${c.hud ? '✅' : '⬜'} Aussi les messages à l’écran (tchat, annonces)</button>`
      + `<button class="btn ${names() ? 'green' : 'alt'}" data-act="b095_names" aria-pressed="${names()}">${names() ? '✅' : '⬜'} ${__t('Aussi les noms, les quêtes et les dégâts')}</button></div>`
      /* un exemple pour voir tout de suite la taille choisie */
      + `<div style="margin-top:6px;border:2px dashed #c9bfff;border-radius:10px;padding:6px 10px;font-size:${Math.round(15 * c.z)}px"><b>${__t('Exemple :')}</b> ${__t('Voici la taille du texte des fenêtres.')}</div></div>`;
  };
  const rp0 = window.renderPanel;
  if (typeof rp0 === 'function') {
    window.renderPanel = function () {
      const r = rp0.apply(this, arguments);
      try {
        if (panelOpen === 'account' && S) {
          const body = document.getElementById('panelBody');
          if (body && !document.getElementById('b095_acc')) { const ref = document.getElementById('confort_acc') || body.firstElementChild; if (ref) ref.insertAdjacentHTML('afterend', accHtml()); else body.insertAdjacentHTML('afterbegin', accHtml()); }
        }
      } catch (e) { void e; }
      return r;
    };
  }
  ACTS.b095_set = b => { const z = +b.dataset.z; setZ(z); toast(`🔠 Texte : ${label(z)}`, '#c9bfff'); renderPanel(); };
  const names = () => lsGet('b095_names', '1') !== '0';
  ACTS.b095_names = () => { const v = !names(); lsSet('b095_names', v ? '1' : '0'); if (S) { B().names = v ? 1 : 0; persist(); } apply(S ? B().z : +lsGet('b095_z', '1') || 1, lsGet('b095_hud', '1') !== '0'); renderPanel(); };
  ACTS.b095_hud = () => { const c = B(); setZ(c.z, !c.hud); renderPanel(); };
  HOOK.start.push(() => {
    try {
      const raw = S.b095 && S.b095.z, c = B();
      if (!okZ(raw)) { const z = +lsGet('b095_z', '1'); c.z = okZ(z) ? z : 1; c.hud = lsGet('b095_hud', '1') !== '0' ? 1 : 0; }
      lsSet('b095_z', String(c.z)); lsSet('b095_hud', c.hud ? '1' : '0'); if (c.names != null) lsSet('b095_names', c.names ? '1' : '0'); apply(c.z, !!c.hud);
    } catch (e) { void e; }
  });

  /* /texte grand, /texte petit, /texte normal, /texte + ou /texte - */
  CMDS['/texte'] = rest => {
    const a = norm(rest || ''), cur = S ? B().z : 1, i = Math.max(0, SIZES.findIndex(s => s[0] === cur));
    let z = null;
    if (a === '+' || a === 'plus') z = SIZES[Math.min(SIZES.length - 1, i + 1)][0];
    else if (a === '-' || a === 'moins') z = SIZES[Math.max(0, i - 1)][0];
    else { const f = SIZES.find(s => norm(s[1]) === a); if (f) z = f[0]; }
    if (z == null) { openPanel('account'); log('Taille du texte : /texte petit, normal, grand, tres grand, enorme (ou /texte + et /texte -). Réglage aussi dans Compte.', '#c9bfff'); return; }
    setZ(z); toast(`🔠 Texte : ${label(z)}`, '#c9bfff');
  };
  CMDS['/textetest'] = () => {
    if (!adminOk()) return;
    const c = B(), i = SIZES.findIndex(s => s[0] === c.z), z = SIZES[(i + 1) % SIZES.length][0];
    setZ(z, 1); log(`Admin : taille du texte → ${label(z)} (relance pour passer à la suivante).`, '#c9bfff'); openPanel('account');
  };

  ACT_INFO['/texte'] = ['jeux', '🔠 Taille du texte', 'Grossis ou réduis le texte des fenêtres et des messages du jeu (petit, normal, grand, très grand). Réglage aussi dans Compte.'];
  ACTIVITIES.push(['🔠 Taille du texte', '/compte']);
  HELP_EXTRA.push('<div class="item"><b>🔠 Taille du texte</b><small>Compte → Taille du texte (ou /texte grand, /texte petit, /texte + et /texte -) : le texte des fenêtres devient plus gros ou plus petit. Tu peux aussi grossir les messages à l’écran (tchat, annonces).</small></div>');
  AIDE_EXTRA.push('🔠 Taille du texte (/texte ou Compte) : grossir ou réduire le texte');
  CMD_EXTRA.push(['Taille du texte', '/texte', false], ['Texte plus grand', '/texte +', false], ['Test : changer la taille du texte', '/textetest', true]);
})();
