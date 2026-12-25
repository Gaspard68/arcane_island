/* 2.244 : jouer à deux sur un seul écran, en ÉCRAN PARTAGÉ (/deuxjoueurs → page /duo)
   L'écran est coupé en deux (côte à côte, ou l'un au-dessus de l'autre sur un écran en hauteur).
   Chaque moitié est un jeu complet : sa caméra, son affichage, ses fenêtres et SA connexion.
   La moitié 2 garde ses données à part : on peut y connecter un autre compte (ou jouer en invité) sans toucher au joueur 1.
   Manettes : deux manettes = une par joueur ; une seule = elle va au joueur 2 (le joueur 1 garde le clavier et la souris).
   Sans manette, un joueur prend ZQSD, l'autre les flèches, le pavé numérique et la souris (au choix). */
(() => {
  'use strict';
  SAVE_MAPS.push('coop137'); /* anciennes parties (mode à deux de la 2.243) : on garde la place, on n'en fait plus rien */
  const SLOT = typeof DUO_SLOT === 'number' ? DUO_SLOT : 0;
  const btn = (act, txt, cls) => `<button class="btn ${cls || ''}" data-act="${act}">${txt}</button>`;
  const padsOn = () => { try { return Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter(p => p && p.connected).length; } catch (e) { return 0; } };
  const other = () => { try { return window.parent.frames[SLOT === 1 ? 'arcane-slot2' : 'arcane-slot1'] || null; } catch (e) { return null; } };

  /* ce que l'autre moitié peut demander : le code de la session en ligne, pour se rejoindre */
  window.duo137info = () => ({online: !!online, account: online ? account : '', code: MP && MP.session && MP.session.code ? String(MP.session.code) : '', world: S ? S.world : ''});

  /* ---------- moitié 2 : touches envoyées par la moitié 1 (flèches et pavé numérique) ---------- */
  /* les flèches restent des flèches : avec la souris dans sa moitié, ↑ va vers la souris, ↓ à l'opposé, ← et → tournent autour */
  const MOVE = {ArrowUp: ['ArrowUp', 'ArrowUp'], ArrowDown: ['ArrowDown', 'ArrowDown'], ArrowLeft: ['ArrowLeft', 'ArrowLeft'], ArrowRight: ['ArrowRight', 'ArrowRight']};
  const ACT = {ControlRight: 'attaque', Numpad0: 'attaque', ShiftRight: 'saut', Numpad1: 'saut', PageDown: 'armeSuiv', Numpad2: 'armeSuiv', PageUp: 'potion', Numpad3: 'potion', End: 'interagir', NumpadEnter: 'interagir', Numpad4: 'monture', Numpad5: 'menu'};
  function apply(code, down) {
    if (MOVE[code]) { const [key, c2] = MOVE[code]; window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {key, code: c2, bubbles: true})); return; }
    if (ACT[code] && window.m110) { try { window.m110.doAct(ACT[code], down); } catch (err) { void err; } }
  }
  if (SLOT) { /* le joueur « flèches et souris » peut être dans l'une ou l'autre moitié */
    window.addEventListener('message', e => {
      if (e.origin !== location.origin || e.source !== other() || !e.data || typeof e.data !== 'object' || !e.data.duoKey) return;
      apply(String(e.data.duoKey.code || ''), !!e.data.duoKey.down);
    });
    window.duo137apply = apply;
  }
  if (SLOT === 2) {
    /* après un clic dans la moitié 2, le clavier revient au joueur 1 (sauf pour écrire dans un champ, comme le pseudo) */
    window.addEventListener('pointerup', () => setTimeout(() => {
      const a = document.activeElement; if (a && (/INPUT|TEXTAREA|SELECT/.test(a.tagName) || a.isContentEditable)) return;
      try { window.parent.postMessage({duo: 'focus1'}, location.origin); } catch (e) { void e; }
    }, 0));
  }

  /* ---------- rejoindre l'autre joueur en ligne ---------- */
  function joinOther() {
    const o = other(); let inf = null; try { inf = o && o.duo137info ? o.duo137info() : null; } catch (e) { inf = null; }
    if (!online) { toast('🔑 Connecte-toi à un compte pour jouer en ligne avec l’autre joueur', '#ff9a8b'); return; }
    if (!inf || !inf.online) { toast('🔑 L’autre joueur doit aussi être connecté à un compte', '#ff9a8b'); return; }
    if (inf.account && inf.account === account) { toast('⚠️ Les deux moitiés utilisent le même compte : connecte un autre compte ici', '#ff9a8b'); return; }
    if (!inf.code) { toast('🌐 L’autre joueur n’a pas encore de session en ligne : attends quelques secondes', '#ff9a8b'); return; }
    if (MP.session && String(MP.session.code) === inf.code) { toast('✅ Vous êtes déjà dans la même session', '#7ee0a1'); return; }
    closePanel(); mpJoin({code: inf.code});
  }

  /* qui joue avec quoi (clavier ou manette) : une seule réponse pour les deux moitiés */
  const CTL_KEY = 'arcane_duo_ctl';
  const ctl = () => { let c = null; try { c = JSON.parse(window.top.localStorage.getItem(CTL_KEY) || 'null'); } catch (e) { c = null; } return {1: c && c[1] === 'manette' ? 'manette' : 'clavier', 2: c && c[2] === 'manette' ? 'manette' : 'clavier', fl: c && c.fl === 1 ? 1 : 2}; };
  const save = c => { try { window.top.localStorage.setItem(CTL_KEY, JSON.stringify(c)); } catch (e) { void e; } };
  const setCtl = (n, v) => { if (window.duoSetCtl) { window.duoSetCtl(n, v); return; } const c = ctl(); c[n] = v === 'manette' ? 'manette' : 'clavier'; save(c); };
  const setFl = n => { if (window.duoSetFl) { window.duoSetFl(n); return; } const c = ctl(); c.fl = n === 1 ? 1 : 2; save(c); };
  const ctlNote = c => c[1] === 'clavier' && c[2] === 'clavier'
    ? `Les deux au clavier : le joueur ${c.fl === 1 ? 2 : 1} a ZQSD (ou WASD), le joueur ${c.fl} les flèches, le pavé numérique et la souris (avec la souris dans sa moitié : ↑ vers la souris, ↓ à l’opposé, ← et → pour tourner autour).`
    : c[1] === 'manette' && c[2] === 'manette' ? 'Les deux à la manette : la 1re manette pour le joueur 1, la 2e pour le joueur 2. Le clavier sert au joueur 1 pour les fenêtres.'
      : `Le joueur ${c[1] === 'clavier' ? 1 : 2} a tout le clavier et la souris (ZQSD ou WASD, toutes les touches habituelles) ; le joueur ${c[1] === 'clavier' ? 2 : 1} prend la manette.`;
  const ctlHtml = () => {
    const c = ctl(), row = n => `<div class="row" style="gap:6px;align-items:center;flex-wrap:wrap;margin-top:4px"><b style="min-width:150px">${n === 1 ? 'Joueur 1 joue avec :' : 'Joueur 2 joue avec :'}</b>`
      + `<button class="btn ${c[n] === 'clavier' ? 'green' : 'alt'}" data-act="coop137ctl" data-n="${n}" data-k="clavier">⌨️ Clavier</button><button class="btn ${c[n] === 'manette' ? 'green' : 'alt'}" data-act="coop137ctl" data-n="${n}" data-k="manette">🎮 Manette</button></div>`;
    const fl = c[1] === 'clavier' && c[2] === 'clavier'
      ? `<div class="row" style="gap:6px;align-items:center;flex-wrap:wrap;margin-top:4px"><b style="min-width:150px">Flèches et souris :</b>`
        + [1, 2].map(n => `<button class="btn ${c.fl === n ? 'green' : 'alt'}" data-act="coop137fl" data-n="${n}">${n === 1 ? '🖱️ Joueur 1' : '🖱️ Joueur 2'}</button>`).join('') + `<small style="flex-basis:100%">L’autre joueur prend ZQSD (ou WASD).</small></div>`
      : '';
    return `<div class="item"><b>⌨️🎮 Chacun choisit avec quoi il joue</b>${row(1)}${row(2)}${fl}<small style="margin-top:6px">${ctlNote(c)} Manettes branchées : ${padsOn()}.</small>`
      + '<small>Un 2e clavier branché sur le même ordinateur marche, mais le navigateur ne sait pas distinguer deux claviers : ses touches comptent comme celles du 1er. Un joueur joue donc avec les flèches et le pavé numérique de son clavier (ou prend tout le clavier si l’autre joue à la manette). C’est pareil pour la souris : il n’y en a qu’une, et elle joue dans la moitié où elle se trouve.</small></div>';
  };
  ACTS.coop137fl = b => { setFl(+b.dataset.n === 1 ? 1 : 2); renderPanel(); const o = other(); try { if (o && o.duo137rerender) o.duo137rerender(); } catch (e) { void e; } };
  ACTS.coop137ctl = b => { setCtl(+b.dataset.n === 2 ? 2 : 1, b.dataset.k); renderPanel(); const o = other(); try { if (o && o.duo137rerender) o.duo137rerender(); } catch (e) { void e; } };
  window.duo137rerender = () => { if (panelOpen === 'coop137') renderPanel(); };
  window.coop137ctl = {ctl, setCtl};

  PANELS.coop137 = {
    title: () => '🎮 Jouer à deux sur cet écran',
    html: () => {
      let h = '';
      if (!SLOT) {
        h += '<div class="item"><b>✂️ Écran partagé</b><small>L’écran se coupe en deux : chaque joueur a sa moitié, avec sa propre caméra, son affichage et son compte. Le joueur 2 peut se connecter à un autre compte (ou jouer en invité) : ses données restent à part.</small></div>';
        h += ctlHtml();
        h += `<div class="row" style="gap:6px;margin-top:6px">${btn('coop137go', '✂️ Ouvrir l’écran partagé', 'green')}</div>`;
      } else {
        h += `<div class="item"><b>${SLOT === 1 ? '🎮 Tu es le joueur 1 (moitié gauche ou haut)' : '🎮 Tu es le joueur 2 (moitié droite ou bas)'}</b><small>${SLOT === 2 ? 'Cette moitié garde ses données à part : connecte ton propre compte, ou joue en invité.' : 'Cette moitié utilise le compte habituel de cet appareil.'}</small></div>`;
        h += ctlHtml();
        h += '<div class="item"><b>🌐 Jouer dans le même monde</b><small>Connectez chacun votre compte, puis appuyez sur « Rejoindre l’autre joueur » : vous serez dans la même session en ligne, et vous vous verrez dans le jeu.</small></div>';
        h += `<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">${btn('coop137join', '🤝 Rejoindre l’autre joueur', 'green')}${btn('coop137quit', '⏹️ Quitter l’écran partagé', 'alt')}</div>`;
      }
      h += '<div class="item"><small><b>Clavier du joueur « flèches et souris » (quand les deux jouent au clavier)</b> : flèches pour bouger (avec la souris : ↑ vers elle, ↓ à l’opposé, ← et → autour d’elle), Ctrl droite ou 0 (pavé numérique) attaquer, Maj droite ou 1 sauter, Page↓ ou 2 arme suivante, Page↑ ou 3 potion, Fin ou Entrée (pavé numérique) parler, 4 monture, 5 menu. L’autre joueur utilise ZQSD (ou WASD).</small></div>';
      h += '<div class="item"><small><b>Manette du joueur 2</b> : les mêmes touches que d’habitude (stick gauche, A sauter, X attaquer…). Sur un téléphone, l’écran est trop petit : l’écran partagé est fait pour un ordinateur, une télé ou une tablette.</small></div>';
      return h;
    }
  };
  ACTS.coop137go = () => { persist(); try { window.top.location.href = '/duo'; } catch (e) { location.href = '/duo'; } };
  ACTS.coop137quit = () => { persist(); try { window.parent.postMessage({duo: 'quit'}, location.origin); } catch (e) { void e; } };
  ACTS.coop137join = joinOther;
  CMDS['/deuxjoueurs'] = CMDS['/2joueurs'] = CMDS['/duo'] = CMDS['/coop'] = CMDS['/ecranpartage'] = () => openPanel('coop137');
  CMDS['/rejoindre2'] = joinOther;
  window.coop137t = {SLOT, joinOther, MOVE, ACT};

  { const st = document.createElement('style'); st.textContent = 'body.phone:not(.duo137) #menuBtns [data-open="coop137"]{display:none}'; document.head.appendChild(st); }
  if (SLOT) document.addEventListener('DOMContentLoaded', () => document.body.classList.add('duo137'));
  /* écran partagé : affichage compact, comme sur téléphone (seulement ☰ Menu et Sac en haut ; le reste est dans le menu) */
  if (SLOT) {
    const st2 = document.createElement('style');
    st2.textContent = 'body.duo137:not(.touch) #topBar{display:flex}'
      + 'body.duo137 #quickBtns [data-open="quests"],body.duo137 #quickBtns [data-open="stable"]{display:none}'
      + 'body.duo137 #bMenu{display:block;min-height:42px;padding:6px 12px;font-size:14px}'
      + 'body.duo137:not(.touch) #menuBtns{display:none;position:absolute;right:0;top:54px;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;width:min(360px,calc(100vw - 16px));max-width:none;max-height:calc(100vh - 74px);overflow:auto;box-sizing:border-box;padding:10px;gap:12px 10px;background:#fff;border:3px solid var(--ink);border-radius:14px;box-shadow:0 4px 0 var(--ink);z-index:40}'
      + 'body.duo137.menuOpen:not(.touch) #menuBtns{display:grid}'
      + 'body.duo137:not(.touch) #menuBtns .mgrp{display:flex;flex-direction:column;gap:6px;min-width:0}'
      + 'body.duo137:not(.touch) #menuBtns .mgrp > b{display:block;font-size:12px;color:var(--muted);letter-spacing:.04em;text-transform:uppercase}'
      + 'body.duo137:not(.touch) #menuBtns .btn{font-size:13px;padding:6px 8px;min-height:40px;width:100%;text-align:left;overflow-wrap:anywhere}'
      + 'body.duo137:not(.touch) #menuBtns [data-open="activites"]{display:block}'
      + 'body.duo137 #quests,body.duo137 #pcMount{display:none}'
      + 'body.duo137.simple134 #quickBtns{display:flex!important}' /* écran simple : on garde Sac à côté du menu */
      + 'body.duo137 #toast{top:auto;bottom:calc(150px + env(safe-area-inset-bottom));max-width:calc(100vw - 24px)}body.duo137 #toast .toast{max-width:min(420px,calc(100vw - 24px));font-size:13px}';
    document.head.appendChild(st2);
  }
  /* petit repère « J1 / J2 » en haut de chaque moitié */
  if (SLOT) {
    const tag = document.createElement('div'); tag.id = 'duo137tag'; tag.textContent = SLOT === 1 ? 'J1' : 'J2';
    tag.addEventListener('click', () => openPanel('coop137'));
    document.addEventListener('DOMContentLoaded', () => document.body.appendChild(tag));
    const css = document.createElement('style');
    css.textContent = `#duo137tag{position:fixed;right:calc(6px + env(safe-area-inset-right));bottom:calc(6px + env(safe-area-inset-bottom));z-index:40;background:${SLOT === 1 ? '#3f7fe0' : '#e0493f'};color:#fff;font-weight:900;font-size:12px;padding:2px 10px;border-radius:10px;border:2px solid #1d2340;cursor:pointer;opacity:.9}body.menuOpen #duo137tag{display:none}`;
    document.head.appendChild(css);
  }

  HELP_EXTRA.push('<div class="item"><b>🎮 Jouer à deux sur un seul écran (/deuxjoueurs)</b><small>L’écran se coupe en deux : chaque joueur a sa moitié, sa caméra et son propre compte. Deux manettes, ou une manette et le clavier, ou le clavier pour les deux (le joueur 2 prend les flèches et le pavé numérique). « Rejoindre l’autre joueur » vous met dans la même session en ligne.</small></div>');
  AIDE_EXTRA.push('🎮 /deuxjoueurs : écran partagé, chaque joueur avec sa moitié et son compte');
  HELP_EXTRA.push('<div class="item"><b>🎮 À deux : jouer ensemble</b><small>Dans le même monde, l’autre joueur fait partie de ton groupe : sa vie s’affiche à gauche pendant les combats, et vous voyez les repères 📍 de l’autre (/repere). Les invitations s’affichent en haut de chaque moitié. Chaque moitié a ses graphismes (Bas, Normaux, Élevés ou Ultra) et son nuage de sauvegarde ☁️.</small></div>');
  ACT_INFO['/deuxjoueurs'] = ['joueurs', '🎮 Jouer à deux sur cet écran', 'Écran partagé : chaque joueur a sa moitié, sa caméra et son compte.'];
  CMD_EXTRA.push(['Jouer à deux sur le même écran (écran partagé)', '/deuxjoueurs', false]);
  ACTIVITIES.push(['🎮 Jouer à deux sur cet écran', '/deuxjoueurs']);
})();
