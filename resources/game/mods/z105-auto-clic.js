/* ===== Module 105 : Auto-clic des VIP (/autoclic) — attaque toute seule pendant 5 minutes, puis 30 minutes de recharge (heure réelle)
   Dans les arènes PvP : 1 minute, une seule fois par combat ; en sortant de l’arène, l’auto-clic de 5 minutes est prêt tout de suite ===== */
(() => {
  'use strict';

  const DUR = 5 * 60 * 1000, CD = 30 * 60 * 1000;
  SAVE_MAPS.push('autoclic');
  const A = () => { if (!S.autoclic || typeof S.autoclic !== 'object') S.autoclic = {}; return S.autoclic; };
  const now = () => srvNow();
  const left = () => Math.max(0, (A().until || 0) - now()); /* temps d’auto-clic qui reste */
  const wait = () => Math.max(0, (A().ready || 0) - now()); /* temps avant de pouvoir le relancer */
  const adm = () => typeof IS_ADMIN !== 'undefined' && IS_ADMIN; /* les admins VIP : à volonté, sans limite ni recharge */
  const AR_DUR = 60 * 1000; /* arène PvP : 1 minute par combat */
  const inArena = () => !!(typeof W !== 'undefined' && W && W.arena);
  const fight = () => { try { return mpInFight(); } catch (e) { return false; } };
  const roundId = () => { try { const rd = mpRound(); return rd ? rd.id : 0; } catch (e) { return 0; } };
  const arLeft = () => fight() && A().arRound === roundId() ? Math.max(0, (A().arUntil || 0) - now()) : 0;
  const mmss = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  function start() {
    if (!S) return;
    if (!S.vip) { log(S.vipOwned ? 'L’auto-clic est réservé au VIP : tape /vip pour activer ton VIP.' : `L’auto-clic est réservé au VIP (${fmt(VIP_PRICE)} $, une seule fois : /vip).`, '#ff9a8b'); return; }
    if (inArena() && !adm()) { arStart(); return; } /* les admins VIP gardent l’auto-clic à volonté, même dans l’arène */
    if (left() > 0) { stop(); return; }
    if (wait() > 0 && !adm()) { log(`⏳ Auto-clic en recharge : encore ${mmss(wait())} (heure réelle).`, '#ffc933'); toast(`⏳ Auto-clic : encore ${mmss(wait())}`, '#ffc933'); return; }
    const t = now();
    if (adm()) { A().until = t + 1000 * 24 * 3600 * 1000; A().ready = 0; A().adm = 1; log('⚡ Auto-clic activé (admin : à volonté, sans limite de temps ni recharge). Retape /autoclic pour l’arrêter.', '#7ee0a1'); toast('⚡ Auto-clic : à volonté', '#7ee0a1'); try { persist(); } catch (e) { void e; } chip(); return; }
    A().until = t + DUR; A().ready = t + DUR + CD; A().adm = 0;
    log('⚡ Auto-clic activé pour 5 minutes : tu attaques tout seul. Retape /autoclic pour l’arrêter.', '#7ee0a1'); toast('⚡ Auto-clic : 5 minutes', '#7ee0a1'); sfx('level', 0.3);
    try { persist(); } catch (e) { void e; }
    chip();
  }
  /* arène PvP : 1 minute, une seule fois par combat (sauf les admins VIP : à volonté) */
  function arStart() {
    if (arLeft() > 0) { A().arUntil = now(); AUTO_ATTACK = false; log('Auto-clic arrêté. Tu l’as déjà utilisé dans ce combat.', '#ffc933'); try { persist(); } catch (e) { void e; } chip(); return; }
    if (!fight()) { log('Dans l’arène, l’auto-clic ne marche que pendant un combat : 1 minute, une seule fois par combat.', '#ffc933'); toast('⚡ Auto-clic : seulement en combat', '#ffc933'); return; }
    if (A().arRound === roundId()) { log('Tu as déjà utilisé l’auto-clic dans ce combat (1 fois par combat).', '#ff9a8b'); toast('⚡ Auto-clic déjà utilisé dans ce combat', '#ff9a8b'); return; }
    A().arRound = roundId(); A().arUntil = now() + AR_DUR;
    log('⚡ Auto-clic d’arène : 1 minute, une seule fois dans ce combat.', '#7ee0a1'); toast('⚡ Auto-clic : 1 minute', '#7ee0a1'); sfx('level', 0.3);
    try { persist(); } catch (e) { void e; }
    chip();
  }
  /* arrêter avant la fin : la recharge de 30 minutes part de maintenant */
  function stop() { const t = now(); A().until = t; A().endSaid = t; A().ready = adm() ? 0 : t + CD; AUTO_ATTACK = false; log(adm() ? 'Auto-clic arrêté. Tu peux le relancer quand tu veux (admin).' : `Auto-clic arrêté. Il sera prêt dans ${mmss(CD)}.`, '#ffc933'); try { persist(); } catch (e) { void e; } chip(); }

  /* le petit bouton à l’écran (seulement pour les VIP) */
  let el = null, last = '';
  function chip() {
    if (!el) { el = document.createElement('button'); el.id = 'b105chip'; el.type = 'button'; el.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:19;border:3px solid #1b1b2a;border-radius:999px;padding:5px 14px;font:inherit;font-weight:800;font-size:14px;cursor:pointer;box-shadow:0 3px 0 #1b1b2a;display:none'; el.addEventListener('click', ev => { ev.stopPropagation(); start(); }); document.body.appendChild(el); }
    const on = S && S.vip && running;
    let txt = '', bg = '';
    if (on && inArena() && !A().adm && !adm()) { const al = arLeft(); if (al > 0) { txt = `⚡ Auto-clic arène ${mmss(al)} · arrêter`; bg = '#7ee0a1'; } else if (fight()) { if (A().arRound === roundId()) { txt = '⚡ Auto-clic déjà utilisé dans ce combat'; bg = '#e4e7f3'; } else { txt = '⚡ Auto-clic (1 min, arène)'; bg = '#ffc933'; } } }
    else if (on) { const l = left(), w = wait(); if (l > 0) { txt = A().adm ? '⚡ Auto-clic à volonté · arrêter' : `⚡ Auto-clic ${mmss(l)} · arrêter`; bg = '#7ee0a1'; } else if (w > 0 && !adm()) { txt = `⏳ Auto-clic dans ${mmss(w)}`; bg = '#e4e7f3'; } else { txt = adm() ? '⚡ Auto-clic (à volonté)' : '⚡ Auto-clic (5 min)'; bg = '#ffc933'; } }
    /* 2.190 : barre de temps : le bouton se vide pendant l’auto-clic et se remplit pendant la recharge */
    let pct = 100;
    if (on && txt) { if (inArena() && !A().adm && !adm()) { const al = arLeft(); pct = al > 0 ? al / AR_DUR * 100 : 100; } else if (!A().adm) { const l = left(), w = wait(); pct = l > 0 ? l / DUR * 100 : w > 0 && !adm() ? 100 - w / CD * 100 : 100; } }
    pct = Math.max(0, Math.min(100, Math.round(pct)));
    const key = txt + bg + pct; if (key === last) return; last = key;
    const done = bg === '#e4e7f3' ? '#9fd0ff' : bg;
    el.style.display = txt ? '' : 'none'; el.textContent = txt; el.style.background = pct >= 100 ? done : `linear-gradient(90deg, ${done} ${pct}%, #f3f1fb ${pct}%)`;
    el.setAttribute('aria-label', txt);
  }
  /* toujours au-dessus des autres boutons d’interaction (apprivoiser, carte de visite, monter, pêche…) */
  const ABOVE = ['#prompt', '#b102Up', '#fishBar', '.card.pe']; /* .card.pe : seulement les cartes de mini-jeu posées en bas (position fixe), pas la barre d’armes ni le tuto */
  function place() {
    if (!el || el.style.display === 'none') return;
    /* 2.228 : menu ouvert : le bouton se cache, pour ne pas passer par-dessus les boutons du menu */
    const mb = document.getElementById('bMenu'), menuOn = !!(mb && mb.getAttribute('aria-expanded') === 'true') || document.body.classList.contains('menuOpen');
    const vis0 = menuOn ? 'hidden' : ''; if (el.style.visibility !== vis0) el.style.visibility = vis0;
    /* 2.227 : téléphone et tablette : juste sous l’heure du jeu (aligné sur son bord droit) */
    /* 2.240.1 : l'heure cachée (écran calme ou simple) : sous la mini-carte */
    const ck0 = IS_TOUCH && document.getElementById('clock'), ck = ck0 && ck0.getBoundingClientRect().height ? ck0 : IS_TOUCH && document.getElementById('mini'), cr = ck ? ck.getBoundingClientRect() : null;
    if (cr && cr.height) {
      if (el.parentNode !== document.body) document.body.appendChild(el);
      /* un bouton rond déjà posé sous l’heure (roue des emotes…) : l’auto-clic se met juste à sa gauche */
      let rt = Math.max(4, Math.round(innerWidth - cr.right));
      const top0 = cr.bottom + 6, h0 = el.offsetHeight || 30;
      ['confortWheel'].forEach(id => { const w = document.getElementById(id); if (!w) return; const r = w.getBoundingClientRect(); if (r.height && r.top < top0 + h0 && r.bottom > top0 && r.right > innerWidth - rt - 20) rt = Math.max(rt, Math.round(innerWidth - r.left + 6)); });
      const st = {top: Math.round(top0) + 'px', right: rt + 'px', left: 'auto', bottom: 'auto', transform: 'none', fontSize: '11px', padding: '3px 9px', maxWidth: 'calc(100vw - 8px)'};
      for (const k in st) if (el.style[k] !== st[k]) el.style[k] = st[k];
      /* 2.228 : s’il touche un bouton d’action (écran couché), il se met à gauche de l’heure, sur la même ligne */
      const er = el.getBoundingClientRect(), hit = r => r.width && er.left < r.right + 3 && er.right > r.left - 3 && er.top < r.bottom + 3 && er.bottom > r.top - 3;
      const acts = ['bJump', 'bPar', 'bRoll', 'bAtk', 'bSp', 'bFly', 'bPot', 'bMount', 'bAct', 'bCharge', 'bChat'].map(id => document.getElementById(id)).filter(n => n && n.getClientRects().length && getComputedStyle(n).display !== 'none').map(n => n.getBoundingClientRect());
      if (acts.some(hit)) { el.style.top = Math.round(cr.top + (cr.height - er.height) / 2) + 'px'; el.style.right = Math.round(innerWidth - cr.left + 6) + 'px'; }
      return;
    }
    if (el.style.top && el.style.top !== 'auto') Object.assign(el.style, {top: 'auto', right: 'auto', left: '50%', transform: 'translateX(-50%)', fontSize: '14px', padding: '5px 14px'});
    const ts = IS_TOUCH && document.getElementById('tstack'), pr = document.getElementById('prompt');
    if (ts && pr && pr.parentNode === ts) { if (el.nextSibling !== pr) ts.insertBefore(el, pr); return; } /* mobile : juste au-dessus de l’invite d’action, dans la colonne du milieu */
    if (el.parentNode !== document.body) document.body.appendChild(el);
    const h = el.offsetHeight || 34, rs = [];
    ABOVE.forEach(s => document.querySelectorAll(s).forEach(n => { if (n === el || (s === '.card.pe' && (getComputedStyle(n).position !== 'fixed' || ['hotbar', 'stats', 'tuto'].includes(n.id)))) return; const r = n.getBoundingClientRect(); if (r.height && r.right > innerWidth * 0.3 && r.left < innerWidth * 0.7 && r.bottom > innerHeight * 0.35) rs.push(r); }));
    let top = innerHeight - 150;
    for (let k = 0; k < 6; k++) { let moved = false; rs.forEach(r => { if (r.top < top + 2 && r.bottom > top - h - 4) { top = r.top - 6; moved = true; } }); if (!moved) break; } /* on monte au-dessus de tout ce qui gêne */
    const b = Math.round(Math.max(150, innerHeight - top)) + 'px'; if (el.style.bottom !== b) el.style.bottom = b;
  }
  let tk = 0, wasArena = null;
  HOOK.tick.push(dt => {
    if (!S) return;
    const ia = inArena();
    if (wasArena !== null && ia !== wasArena && S.vip) {
      if (ia) { if (left() > 0 && !A().adm) { A().until = now(); A().endSaid = A().until; A().ready = 0; log('L’auto-clic de 5 minutes s’arrête dans l’arène : ici, c’est 1 minute par combat.', '#ffc933'); } }
      else { if (!A().adm) { A().until = 0; A().ready = 0; } A().arUntil = 0; log('Tu sors de l’arène : ton auto-clic de 5 minutes est prêt (/autoclic).', '#7ee0a1'); }
      try { persist(); } catch (e) { void e; }
      last = ''; chip();
    }
    wasArena = ia;
    AUTO_ATTACK = !!(S.vip && !player.dying && (ia && !A().adm ? arLeft() > 0 : left() > 0));
    place();
    tk -= dt; if (tk <= 0) { tk = 0.5; chip(); if (!ia && A().until && left() <= 0 && A().endSaid !== A().until) { A().endSaid = A().until; log(`Auto-clic terminé. Il se recharge : prêt dans ${mmss(wait())} (heure réelle).`, '#ffc933'); } }
  });

  /* 2.190 : touche N pour lancer ou arrêter l’auto-clic */
  HOOK.key.push(k => { if (k !== 'n' || !S || !S.vip) return false; start(); return true; });
  CMDS['/autoclic'] = () => start();
  CMDS['/autoclick'] = CMDS['/autoclic'];
  CMDS['/autoclicstop'] = () => { if (left() > 0) stop(); };

  HELP_EXTRA.push('<div class="item"><b>⚡ Auto-clic (VIP, /autoclic)</b><small>Avec le VIP activé, appuie sur N, tape /autoclic ou touche le bouton ⚡ : pendant 5 minutes, ton personnage attaque tout seul et se tourne vers le monstre le plus proche. Le bouton ⚡ se vide pendant l’auto-clic et se remplit pendant la recharge. Ensuite, il faut attendre 30 minutes (heure réelle, même si tu ne joues pas) pour le relancer. Retape /autoclic pour l’arrêter avant la fin : la recharge commence alors tout de suite. Les admins qui ont le VIP l’utilisent à volonté : sans limite de temps et sans recharge. Dans les arènes PvP, c’est 1 minute, une seule fois par combat (les admins VIP gardent l’auto-clic à volonté) ; en sortant de l’arène, l’auto-clic de 5 minutes est prêt tout de suite.</small></div>');
  AIDE_EXTRA.push('⚡ /autoclic ou touche N (VIP) : attaquer tout seul pendant 5 minutes, puis 30 minutes de recharge (heure réelle) ; dans les arènes PvP : 1 minute, une fois par combat');
  ACT_INFO['/autoclic'] = ['combat', '⚡ Auto-clic (VIP)', 'Ton personnage attaque tout seul pendant 5 minutes. Ensuite, 30 minutes de recharge (heure réelle).'];
  CMD_EXTRA.push(['Auto-clic VIP (touche N) : attaquer tout seul 5 min (recharge 30 min)', '/autoclic', false]);
  /* 2.240.2 : les petites étiquettes (faible gravité, brouillard…) se rangent juste sous le bouton de l'auto-clic, alignées sur son bord droit */
  const SMALL = ['b086Hud', 'b088Hud'];
  setInterval(() => {
    const els = SMALL.map(id => document.getElementById(id)).filter(e => e && e.isConnected);
    if (!els.length) return;
    const c = document.getElementById('b105chip'), cr = c && c.getClientRects().length && getComputedStyle(c).display !== 'none' ? c.getBoundingClientRect() : null;
    if (!cr || !cr.height) { els.forEach(e => { if (e.dataset.u105) { delete e.dataset.u105; e.style.top = ''; e.style.right = ''; e.style.left = '50%'; e.style.transform = 'translateX(-50%)'; e.style.bottom = e.id === 'b088Hud' ? 'calc(178px + env(safe-area-inset-bottom))' : 'calc(150px + env(safe-area-inset-bottom))'; } }); return; }
    /* bouton en bas de l'écran (ordinateur, juste au-dessus de la barre d'armes) : pas de place dessous, on les pose juste au-dessus, centrées */
    const low = cr.top > innerHeight / 2;
    let top = low ? cr.top - 4 : cr.bottom + 4;
    const right = Math.max(4, Math.round(innerWidth - cr.right)) + 'px';
    els.forEach(e => {
      e.dataset.u105 = '1';
      const h = e.offsetHeight || 22; if (low) top -= h;
      const st = low ? {top: Math.round(top) + 'px', right: 'auto', left: '50%', bottom: 'auto', transform: 'translateX(-50%)'} : {top: Math.round(top) + 'px', right, left: 'auto', bottom: 'auto', transform: 'none'};
      for (const k in st) if (e.style[k] !== st[k]) e.style[k] = st[k];
      top = low ? top - 4 : top + h + 4;
    });
  }, 300);
})();
