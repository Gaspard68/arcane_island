/* ===== Brouillon 93 : Barre de favoris (/favoris) — tes commandes préférées en un clic ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b093');
  const MAXF = 8, POS = {haut: 'En haut', bas: 'En bas', gauche: 'À gauche', droite: 'À droite'};
  const F = () => {
    if (!S.b093 || typeof S.b093 !== 'object' || Array.isArray(S.b093)) S.b093 = {};
    const c = S.b093;
    if (!Array.isArray(c.list)) c.list = [];
    c.list = c.list.filter(x => Array.isArray(x) && typeof x[1] === 'string' && x[1].startsWith('/')).slice(0, MAXF);
    if (!POS[c.pos]) c.pos = 'haut';
    if (c.on == null) c.on = 0;
    if (c.small == null) c.small = IS_TOUCH ? 1 : 0;
    return c;
  };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const ico = label => { const m = String(label).match(/^\p{Extended_Pictographic}️?/u); return m ? m[0] : '⭐'; };
  const short = label => String(label).replace(/^\p{Extended_Pictographic}️?\s*/u, '').slice(0, 14);

  /* commandes proposées : les activités (avec leur explication), puis les commandes des joueurs */
  function catalog() {
    const out = [], seen = new Set();
    const add = (label, cmd) => { cmd = String(cmd || '').trim(); if (!cmd.startsWith('/') || /\s/.test(cmd) || seen.has(cmd)) return; seen.add(cmd); out.push([String(label), cmd]); };
    try { Object.entries(ACT_INFO).forEach(([cmd, v]) => add(v[1], cmd)); } catch (e) { void e; }
    ACTIVITIES.forEach(([l, c]) => add(l, c));
    CMD_EXTRA.forEach(([l, c, adm]) => { if (!adm) add(l, c); });
    [['🎒 Sac', '/sac'], ['🐴 Écurie', '/ecurie'], ['🎯 Défis du jour', '/defis'], ['🗺️ Carte au trésor', '/carte'], ['🧪 Potions', '/potions'], ['🏡 Maison', '/maison'], ['👤 Profil', '/profil'], ['⚙️ Compte', '/compte']].forEach(([l, c]) => add(l, c));
    return out;
  }

  /* ---------- la barre ---------- */
  const bar = document.createElement('div');
  bar.id = 'b093_bar';
  bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Barre de favoris');
  bar.style.cssText = 'position:fixed;z-index:7;display:none;gap:5px;padding:5px;border-radius:14px;background:rgba(255,255,255,.82);border:3px solid #1d2340;box-shadow:0 3px 0 #1d2340';
  document.body.appendChild(bar);
  let sig = '';
  function barDraw() {
    const c = F(), sm = !!c.small, vert = c.pos === 'gauche' || c.pos === 'droite';
    const s = JSON.stringify([c.list, c.pos, sm]); if (s === sig) return; sig = s;
    const sz = sm ? 38 : 48;
    bar.style.flexDirection = vert ? 'column' : 'row';
    bar.style.left = bar.style.right = bar.style.top = bar.style.bottom = ''; bar.style.transform = '';
    if (c.pos === 'haut') { bar.style.top = '8px'; bar.style.left = '50%'; bar.style.transform = 'translateX(-50%)'; }
    else if (c.pos === 'bas') { bar.style.bottom = IS_TOUCH ? '230px' : '96px'; bar.style.left = '50%'; bar.style.transform = 'translateX(-50%)'; }
    else { bar.style.top = '50%'; bar.style.transform = 'translateY(-50%)'; bar.style[c.pos === 'gauche' ? 'left' : 'right'] = '8px'; }
    bar.innerHTML = c.list.map(([l, cmd], i) => `<button class="btn alt" data-i="${i}" title="${esc(l)} (${esc(cmd)})" aria-label="${esc(l)}" style="min-height:0;width:${sz + (sm ? 0 : 18)}px;height:${sz}px;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;font-size:${sm ? 18 : 20}px"><span>${ico(l)}</span>${sm ? '' : `<span style="font-size:9px;max-width:100%;overflow:hidden;white-space:nowrap">${esc(short(l))}</span>`}</button>`).join('')
      + `<button class="btn" data-set="1" title="Régler la barre" aria-label="Régler la barre de favoris" style="min-height:0;width:${sm ? 26 : 30}px;height:${sz}px;padding:0;font-size:14px">⚙️</button>`;
  }
  bar.addEventListener('click', e => {
    e.stopPropagation();
    const b = e.target.closest && e.target.closest('button'); if (!b || !S) return;
    if (b.dataset.set) { openPanel('b093'); return; }
    const f = F().list[+b.dataset.i]; if (!f) return;
    sfx('click', 0.08); runCommand(f[1]);
  });
  ['touchstart', 'pointerdown'].forEach(ev => bar.addEventListener(ev, e => e.stopPropagation(), {passive: true}));
  let barT = 0;
  HOOK.tick.push(dt => {
    barT -= dt; if (barT > 0) return; barT = 0.2;
    const c = S ? F() : null;
    const show = !!(c && c.on && c.list.length && running && !panelOpen && !mgOpen && !(typeof voyage !== 'undefined' && voyage) && !(typeof mapOpen !== 'undefined' && mapOpen) && !document.body.classList.contains('chatting'));
    if (show) barDraw();
    bar.style.display = show ? 'flex' : 'none';
  });

  /* ---------- la fenêtre de réglage ---------- */
  let filt = '';
  PANELS.b093 = {
    title: () => '⭐ Barre de favoris',
    html: () => {
      const c = F();
      let h = '<small>Choisis jusqu’à 8 commandes : elles apparaissent dans une petite barre à l’écran. Un clic et c’est ouvert !</small>';
      h += '<div class="item"><b>Réglages</b><div class="row" style="gap:6px;flex-wrap:wrap">'
        + btn('b093_on', c.on ? '✅ Barre affichée' : '🚫 Barre cachée', '', c.on ? 'green' : 'alt')
        + btn('b093_small', c.small ? '🔹 Petits boutons' : '🔷 Grands boutons', '', 'alt') + '</div>'
        + '<div class="row" style="gap:6px;flex-wrap:wrap">' + Object.entries(POS).map(([k, n]) => btn('b093_pos', n, ` data-k="${k}" aria-pressed="${c.pos === k}"`, c.pos === k ? 'green' : 'alt')).join('') + '</div></div>';
      h += `<b>Mes favoris (${c.list.length} / ${MAXF})</b>`;
      h += c.list.length ? '<div class="bgrid">' + c.list.map(([l, cmd], i) => `<div class="item"><b>${esc(l)}</b><small><code>${esc(cmd)}</code></small><div class="row" style="gap:6px;flex-wrap:wrap">`
        + (i > 0 ? btn('b093_up', '◀', ` data-i="${i}" aria-label="Avancer"`, 'alt') : '') + (i < c.list.length - 1 ? btn('b093_down', '▶', ` data-i="${i}" aria-label="Reculer"`, 'alt') : '')
        + btn('b093_del', '✕', ` data-i="${i}" aria-label="Enlever"`, 'red') + '</div></div>').join('') + '</div>' : '<small>Pas encore de favori : ajoutes-en ci-dessous.</small>';
      if (c.list.length < MAXF) {
        h += `<b>Ajouter</b><div class="row" style="gap:6px"><input id="b093_q" placeholder="Chercher (ex : pêche, boss…)" value="${esc(filt)}" style="flex:1;min-width:0"></div>`;
        h += `<div id="b093_res" class="bgrid">${resHtml()}</div>`;
      }
      return h;
    }
  };
  function resHtml() {
    const c = F(), q = norm(filt), mine = new Set(c.list.map(x => x[1]));
    const L = catalog().filter(([l, cmd]) => !mine.has(cmd) && (!q || norm(l + ' ' + cmd).includes(q))).slice(0, 40);
    return L.map(([l, cmd]) => `<div class="item"><b>${esc(l)}</b><small><code>${esc(cmd)}</code></small>${btn('b093_add', '⭐ Ajouter', ` data-c="${esc(cmd)}" data-l="${esc(l)}"`, 'green')}</div>`).join('') || '<small>Rien trouvé.</small>';
  }
  document.addEventListener('input', ev => { if (ev.target && ev.target.id === 'b093_q' && panelOpen === 'b093') { filt = ev.target.value; const r = document.getElementById('b093_res'); if (r) r.innerHTML = resHtml(); } });
  document.addEventListener('keydown', ev => { if (ev.target && ev.target.id === 'b093_q' && ev.key !== 'Escape') ev.stopPropagation(); });
  const mv = (i, d) => { const L = F().list, j = i + d; if (!L[i] || !L[j]) return; [L[i], L[j]] = [L[j], L[i]]; persist(); renderPanel(); };
  ACTS.b093_on = () => { const c = F(); c.on = c.on ? 0 : 1; persist(); renderPanel(); };
  ACTS.b093_small = () => { const c = F(); c.small = c.small ? 0 : 1; persist(); renderPanel(); };
  ACTS.b093_pos = b => { const c = F(); if (POS[b.dataset.k]) c.pos = b.dataset.k; persist(); renderPanel(); };
  ACTS.b093_up = b => mv(+b.dataset.i, -1);
  ACTS.b093_down = b => mv(+b.dataset.i, 1);
  ACTS.b093_del = b => { F().list.splice(+b.dataset.i, 1); persist(); renderPanel(); };
  ACTS.b093_add = b => {
    const c = F(); if (c.list.length >= MAXF) { toast('Ta barre est pleine (8 favoris)', '#ff9a8b'); return; }
    if (c.list.some(x => x[1] === b.dataset.c)) return;
    c.list.push([String(b.dataset.l || b.dataset.c).slice(0, 40), b.dataset.c]); c.on = 1; persist(); sfx('item', 0.1);
    toast(`⭐ ${b.dataset.l} ajouté à ta barre`, '#7ee0a1'); renderPanel();
  };

  CMDS['/favoris'] = () => { filt = ''; openPanel('b093'); };
  CMDS['/favori'] = rest => {
    const cmd = String(rest || '').trim().split(/\s+/)[0];
    if (!cmd) { CMDS['/favoris'](); return; }
    const c2 = (cmd.startsWith('/') ? cmd : '/' + cmd).toLowerCase(), c = F();
    if (c.list.some(x => x[1] === c2)) { toast('Déjà dans tes favoris', '#c9bfff'); return; }
    if (c.list.length >= MAXF) { toast('Ta barre est pleine (8 favoris)', '#ff9a8b'); return; }
    const found = catalog().find(x => x[1] === c2);
    c.list.push([found ? found[0] : c2, c2]); c.on = 1; persist(); toast(`⭐ ${c2} ajouté à ta barre de favoris`, '#7ee0a1');
  };
  CMDS['/favoristest'] = () => {
    if (!adminOk()) return;
    const c = F(); c.list = catalog().slice(0, MAXF); c.on = 1; persist(); sig = '';
    log('Admin : barre de favoris remplie avec 8 commandes.', '#c9bfff');
  };

  ACT_INFO['/favoris'] = ['jeux', '⭐ Barre de favoris', 'Choisis jusqu’à 8 commandes préférées : elles s’affichent dans une petite barre (en haut, en bas ou sur le côté) pour les ouvrir en un clic.'];
  ACTIVITIES.push(['⭐ Barre de favoris', '/favoris']);
  HELP_EXTRA.push('<div class="item"><b>⭐ Barre de favoris</b><small>Tape /favoris : ajoute jusqu’à 8 commandes (pêche, primes, écurie…). Elles apparaissent dans une petite barre à l’écran : un clic pour les ouvrir. Choisis où la mettre et la taille des boutons, ou cache-la. En vitesse : /favori /primes.</small></div>');
  AIDE_EXTRA.push('⭐ Favoris (/favoris) : une petite barre avec tes commandes préférées');
  CMD_EXTRA.push(['Barre de favoris', '/favoris', false], ['Ajouter un favori', '/favori ', false], ['Test : remplir la barre de favoris', '/favoristest', true]);
})();
