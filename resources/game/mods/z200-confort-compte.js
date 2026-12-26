/* ===== Module 200 : réglages qui suivent le compte, armes protégées (🔒), bouton « ◀ Retour » et touches au survol (liste 6, étape 1) ===== */
(() => {
  'use strict';
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { void e; } };

  /* ---------- 1. Réglages qui suivent le compte ---------- */
  /* les réglages gardés seulement sur l'appareil (les autres sont déjà dans la sauvegarde) ; les graphismes restent propres à chaque appareil */
  const KEYS = ['confort_touches', 'confort_dalto', 'confort_daltoI', 'b094_mode', 'b095_hud', 'b095_names', 'b095_z', 'b099_on', 'joy194_follow', 'joy194_size',
    'pad_binds', 'pad_inv', 'pad_sens', 'pad_vib', 'arcaneIsles.audio.v1', 'lis198_hc', 'lis198_cap', 'album199_auto', 'arcaneIsles.miniZoom'];
  SAVE_MAPS.push('cfg200');
  const off = () => lsGet('cfg200_off', '0') === '1';
  const snap = () => { const o = {}; KEYS.forEach(k => { const v = lsGet(k, null); if (v != null) o[k] = v; }); return o; };
  const same = (a, b) => JSON.stringify(a || {}) === JSON.stringify(b || {});
  /* pas pendant qu'un roi regarde ou joue le compte d'un autre, ni pour un invité */
  const blocked = () => {
    if (!S || typeof account === 'undefined' || !account) return true;
    if ((typeof VIEW_ONLY !== 'undefined' && VIEW_ONLY) || (typeof SPEC_ON !== 'undefined' && SPEC_ON) || (typeof GEDIT !== 'undefined' && GEDIT)) return true;
    try { if (localStorage.getItem('arcaneIsles.impBack.v1')) return true; } catch (e) { void e; }
    return false;
  };
  function push() {
    if (blocked() || off()) return;
    const L = snap(), R = S.cfg200;
    if (R && typeof R === 'object' && same(L, R.v)) return;
    const at = Date.now(); S.cfg200 = {at, v: L}; lsSet('cfg200_at', String(at)); persist();
  }
  function pull() {
    if (blocked() || off()) return false;
    const R = S.cfg200; if (!R || typeof R !== 'object' || !R.v || typeof R.v !== 'object') { push(); return false; }
    const at = +lsGet('cfg200_at', '0') || 0, L = snap();
    if (same(L, R.v)) { lsSet('cfg200_at', String(R.at || at)); return false; }
    if ((+R.at || 0) <= at) { push(); return false; }
    /* un autre appareil a des réglages plus récents : on les prend ici, puis on recharge une fois pour tout appliquer */
    KEYS.forEach(k => { if (typeof R.v[k] === 'string') lsSet(k, R.v[k]); });
    lsSet('cfg200_at', String(R.at));
    let again = false; try { again = sessionStorage.getItem('cfg200_rl') === '1'; sessionStorage.setItem('cfg200_rl', '1'); } catch (e) { void e; }
    if (again) return false;
    toast(__t('☁️ Tes réglages du compte arrivent sur cet appareil…'), '#7ee0a1');
    setTimeout(() => location.reload(), 1200);
    return true;
  }
  HOOK.start.push(() => { setTimeout(() => { try { pull(); } catch (e) { void e; } }, 1500); });
  let tk = 0;
  HOOK.tick.push(dt => { tk += dt; if (tk < 8) return; tk = 0; try { push(); } catch (e) { void e; } });
  CMDS['/reglagescompte'] = rest => {
    const a = norm(rest || '');
    if (a === 'non' || a === 'off') lsSet('cfg200_off', '1'); else if (a === 'oui' || a === 'on') lsSet('cfg200_off', '0'); else lsSet('cfg200_off', off() ? '0' : '1');
    if (!off()) push();
    toast(off() ? __t('☁️ Réglages gardés seulement sur cet appareil') : __t('☁️ Tes réglages suivent ton compte sur tous tes appareils'), '#7ee0a1');
    if (panelOpen === 'account') renderPanel();
  };

  /* ---------- 3. Armes protégées ---------- */
  SAVE_MAPS.push('lock200');
  const LK = () => { if (!S.lock200 || typeof S.lock200 !== 'object' || Array.isArray(S.lock200)) S.lock200 = {}; return S.lock200; };
  const locked = id => !!(S && S.lock200 && S.lock200[id]);
  window.lock200 = locked;
  const rare = (id, L) => { const w = WEAPONS[id]; if (!w) return false; const en = S.enchants && S.enchants[id]; return !!(w.quest || w.forged || (en && Object.keys(en).length) || (+L || 0) >= 50); };
  if (typeof sellAllList === 'function') { const sal0 = sellAllList; sellAllList = function () { return sal0.apply(this, arguments).filter(id => !locked(id)); }; }
  if (typeof sellWeapon === 'function') { const sw0 = sellWeapon; sellWeapon = function (id) { if (locked(id)) { toast(__t('🔒 Cette arme est protégée : enlève le cadenas pour la vendre'), '#ff9a8b'); return; } return sw0.apply(this, arguments); }; }
  /* une arme rare demande une confirmation : le premier clic sur « Vendre » le met en rouge, le deuxième vend */
  document.addEventListener('click', ev => {
    const b = ev.target && ev.target.closest && ev.target.closest('[data-act="sell"]'); if (!b || !S) return;
    const key = b.dataset.id || '', [id, L] = key.split('|');
    if (locked(id)) { ev.preventDefault(); ev.stopImmediatePropagation(); toast(__t('🔒 Cette arme est protégée : enlève le cadenas pour la vendre'), '#ff9a8b'); return; }
    if (rare(id, L) && sellAsk !== key) { ev.preventDefault(); ev.stopImmediatePropagation(); sellAsk = key; renderPanel(); toast(__t('Arme rare : touche encore « Vendre » pour confirmer'), '#ffc933'); }
  }, true);
  ACTS.lock200 = b => { const id = b.dataset.id; if (!WEAPONS[id]) return; const m = LK(); if (m[id]) delete m[id]; else m[id] = 1; persist(); sfx('click', 0.2); toast(m[id] ? __tt`🔒 ${WEAPONS[id].name} est protégée` : __tt`🔓 ${WEAPONS[id].name} n’est plus protégée`, '#7ee0a1'); renderPanel(); };
  function lockButtons() {
    const body = document.getElementById('panelBody'); if (!body) return;
    const seen = new Set();
    body.querySelectorAll('[data-act="sell"],[data-act="sellask"]').forEach(btn => {
      const id = (btn.dataset.id || '').split('|')[0], it = btn.closest('.item'); if (!id || !it || seen.has(it) || !WEAPONS[id]) return; seen.add(it);
      if (it.querySelector('.lock200')) return;
      const on = locked(id), t = it.querySelector('b');
      const lb = document.createElement('button'); lb.className = `btn ${on ? 'green' : 'alt'} lock200`; lb.dataset.act = 'lock200'; lb.dataset.id = id;
      lb.style.cssText = 'padding:2px 8px;font-size:13px;margin-left:6px'; lb.setAttribute('aria-pressed', String(on)); lb.title = on ? __t('Enlever le cadenas') : __t('Protéger cette arme : elle ne pourra plus être vendue'); lb.textContent = on ? '🔒' : '🔓';
      if (t) t.appendChild(lb);
      if (on) it.querySelectorAll('[data-act="sell"],[data-act="sellask"]').forEach(x => { x.disabled = true; });
    });
  }

  /* ---------- 5. Bouton « ◀ Retour » ---------- */
  const STACK = []; let backing = false;
  const op0 = window.openPanel;
  window.openPanel = function (kind) {
    try {
      if (!backing && panelOpen && panelOpen !== kind && document.getElementById('panelWrap').style.display !== 'none') { STACK.push(panelOpen); if (STACK.length > 12) STACK.shift(); }
      else if (!backing && !panelOpen) STACK.length = 0;
    } catch (e) { void e; }
    return op0.apply(this, arguments);
  };
  const cp0 = window.closePanel;
  window.closePanel = function () { STACK.length = 0; return cp0.apply(this, arguments); };
  try { const pc = document.getElementById('panelClose'); if (pc) pc.onclick = () => window.closePanel(); } catch (e) { void e; }
  ACTS.back200 = () => { let p = STACK.pop(); while (p && p === panelOpen) p = STACK.pop(); if (!p) return; backing = true; try { openPanel(p); } finally { backing = false; } };
  function backButton() {
    const head = document.getElementById('panelHead'); if (!head) return;
    let bb = document.getElementById('back200');
    const show = STACK.length > 0 && STACK[STACK.length - 1] !== panelOpen;
    if (!show) { if (bb) bb.remove(); return; }
    if (!bb) { head.insertAdjacentHTML('afterbegin', `<button class="btn alt" id="back200" data-act="back200" style="margin-right:8px;flex:none" aria-label="${__t('Retour')}">◀<span class="mot200"> ${__t('Retour')}</span></button>`); document.getElementById('back200').onclick = () => ACTS.back200(); /* le jeu n'écoute que les boutons du corps de la fenêtre, pas ceux du titre */ }
  }

  const rp0 = window.renderPanel;
  window.renderPanel = function () {
    const r = rp0.apply(this, arguments);
    try { backButton(); } catch (e) { void e; }
    try { if (panelOpen === 'sell') lockButtons(); } catch (e) { void e; }
    try {
      if (panelOpen === 'account' && S && !document.getElementById('cfg200_acc')) {
        const body = document.getElementById('panelBody'), on = !off();
        const h = `<div class="item" id="cfg200_acc"><b>☁️ ${__t('Réglages sur le compte')}</b><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:4px"><button class="btn ${on ? 'green' : 'alt'}" data-act="cmd" data-cmd="/reglagescompte" aria-pressed="${on}">${__t('Suivent mon compte')} : ${on ? __t('oui') : __t('non')}</button></div>`
          + `<small>${__t('Touches, manette, taille du texte, mode sombre, contraste, sous-titres, joystick, son et langue sont gardés sur ton compte : tu les retrouves sur un autre ordinateur ou téléphone. Les graphismes restent propres à chaque appareil.')}</small></div>`;
        const ref = document.getElementById('lis198_acc') || document.getElementById('b095_acc');
        if (ref) ref.insertAdjacentHTML('afterend', h); else if (body) body.insertAdjacentHTML('afterbegin', h);
      }
    } catch (e) { void e; }
    return r;
  };

  /* ---------- 6. Touches affichées au survol ---------- */
  const BY_LABEL = [[/^sac\b/i, 'sac', '/sac'], [/^qu[eê]tes\b/i, 'quetes', '/quetes'], [/^[ée]curie\b/i, 'ecurie', '/ecurie'], [/^monture\b/i, 'monture', ''], [/^voler\b/i, 'voler', ''],
    [/^commandes\b/i, 'commandes', '/commandes'], [/^multijoueur\b/i, 'joueurs', '/joueurs']];
  const BY_CMD = {'/sac': 'sac', '/quetes': 'quetes', '/ecurie': 'ecurie', '/commandes': 'commandes', '/joueurs': 'joueurs', '/roue': 'roue', '/emotes': 'roue'};
  const kName = k => k === ' ' ? __t('Espace') : k === 'shift' ? __t('Maj') : String(k).length === 1 ? String(k).toUpperCase() : k;
  const keyOf = a => (typeof window.confortKeyOf === 'function' ? window.confortKeyOf(a) : null);
  let tip = null, tipT = 0, tipFor = null;
  function tipText(b) {
    const lbl = (b.textContent || '').trim(), cmd = b.dataset.cmd || '';
    let act = cmd && BY_CMD[cmd] ? BY_CMD[cmd] : '';
    if (!act) for (const [re, a, c] of BY_LABEL) if (re.test(lbl)) { act = a; if (!cmd && c) b.dataset.tipcmd200 = c; break; }
    const parts = [];
    const k = act ? keyOf(act) : null; if (k) parts.push(__tt`Touche : ${kName(k)}`);
    const sl = b.classList.contains('slot') ? [...b.parentNode.children].filter(x => x.classList.contains('slot')).indexOf(b) : -1;
    if (sl >= 0 && sl < 9) parts.push(__tt`Touche : ${sl + 1}`);
    const c = cmd || b.dataset.tipcmd200 || ''; if (c && c[0] === '/' && c.length < 24) parts.push(__tt`Commande : ${c}`);
    return parts.join(' · ');
  }
  function hideTip() { clearTimeout(tipT); tipFor = null; if (tip) tip.style.display = 'none'; }
  document.addEventListener('mouseover', ev => {
    if (IS_TOUCH || lsGet('tip200_off', '0') === '1') return;
    const b = ev.target && ev.target.closest && ev.target.closest('button,.slot'); if (!b || b === tipFor) return;
    hideTip(); const t = tipText(b); if (!t) return; tipFor = b;
    tipT = setTimeout(() => {
      if (tipFor !== b || !b.isConnected) return;
      if (!tip) { tip = document.createElement('div'); tip.id = 'tip200'; tip.style.cssText = 'position:fixed;z-index:60;pointer-events:none;background:#1d2340;color:#fff;font-weight:700;font-size:12px;line-height:1.3;padding:5px 9px;border-radius:8px;box-shadow:0 3px 10px rgba(0,0,0,.3);white-space:nowrap'; document.body.appendChild(tip); }
      tip.textContent = t; tip.style.display = 'block';
      const r = b.getBoundingClientRect(), w = tip.offsetWidth, hgt = tip.offsetHeight;
      let x = r.left + r.width / 2 - w / 2, y = r.bottom + 6; if (y + hgt > innerHeight - 4) y = r.top - hgt - 6;
      tip.style.left = Math.max(4, Math.min(innerWidth - w - 4, x)) + 'px'; tip.style.top = Math.max(4, y) + 'px';
    }, 450);
  });
  document.addEventListener('mouseout', ev => { if (tipFor && (!ev.relatedTarget || !tipFor.contains(ev.relatedTarget))) hideTip(); });
  document.addEventListener('mousedown', hideTip, true);
  CMDS['/bulles'] = rest => {
    const a = norm(rest || ''); lsSet('tip200_off', a === 'non' || a === 'off' ? '1' : a === 'oui' || a === 'on' ? '0' : lsGet('tip200_off', '0') === '1' ? '0' : '1');
    toast(lsGet('tip200_off', '0') === '1' ? __t('Bulles des touches cachées') : __t('Bulles des touches au survol des boutons'), '#7ee0a1');
  };

  HELP_EXTRA.push('<div class="item"><b>☁️ Réglages sur le compte (/reglagescompte)</b><small>Touches, manette, taille du texte, mode sombre, contraste, sous-titres, joystick, son et langue te suivent sur tous tes appareils. Compte → Réglages sur le compte pour l’arrêter.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🔒 Armes protégées</b><small>Dans la fenêtre « Vendre des armes », le cadenas 🔓 à côté d’une arme la protège : elle ne peut plus être vendue, même avec « Vendre toutes les armes ». Une arme rare (de quête, forgée, enchantée ou de niveau 50 ou plus) demande toujours une confirmation.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>◀ Retour et bulles des touches</b><small>Quand une fenêtre en ouvre une autre, le bouton « ◀ Retour » en haut ramène à la précédente. Sur ordinateur, garde la souris sur un bouton pour voir sa touche et sa commande (/bulles pour les cacher).</small></div>');
  AIDE_EXTRA.push('☁️ /reglagescompte : tes réglages suivent ton compte (oui ou non)');
  AIDE_EXTRA.push('🔒 Cadenas dans « Vendre des armes » : une arme protégée ne se vend plus');
  AIDE_EXTRA.push('💬 /bulles : montrer ou cacher les touches au survol des boutons');
  CMD_EXTRA.push(['Réglages qui suivent le compte (oui / non)', '/reglagescompte', false]);
  CMD_EXTRA.push(['Bulles des touches au survol (oui / non)', '/bulles', false]);
})();
