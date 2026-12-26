/* 2.212 : confort
   87 : trier le sac (au choix : type, prix, nom, dégâts) ;
   90 : mode « écran calme » (/calme) : cache tout sauf l'essentiel ;
   92 : écran de chargement (voyages, changements d'île) avec des astuces ;
   96 : taille des boutons réglable (/boutons) ;
   134 : écran simple (/simple) : écran calme + plus de tchat ni d'annonces automatiques ;
   98 : mode économie de batterie (/batterie) : 30 images par seconde, image moins fine, pas d'ombres. */
(() => {
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { void e; } };
  SAVE_MAPS.push('c122');
  const C = () => { if (!S.c122 || typeof S.c122 !== 'object' || Array.isArray(S.c122)) S.c122 = {}; return S.c122; };
  const save = (k, v) => { lsSet('c122_' + k, String(v)); if (S) { C()[k] = v; persist(); } };
  const get = (k, d) => (S && S.c122 && S.c122[k] != null ? S.c122[k] : lsGet('c122_' + k, d));

  /* ---------------- 87 : trier le sac ---------------- */
  const SORTS = {'': __t('Aucun'), type: __t('Type'), prix: __t('Prix'), nom: __t('Nom'), degats: __t('Dégâts')};
  const sortK = () => { const k = get('sort', ''); return SORTS[k] != null ? k : ''; };
  const byName = (a, b) => String(a).localeCompare(String(b), 'fr', {sensitivity: 'base'});
  window.sort87w = list => {
    const k = sortK(); if (!k) return list;
    const W_ = id => WEAPONS[id] || {};
    const f = {
      type: (a, b) => byName(W_(a[0]).type + W_(a[0]).icon, W_(b[0]).type + W_(b[0]).icon) || byName(W_(a[0]).name, W_(b[0]).name),
      prix: (a, b) => (W_(b[0]).price || 0) - (W_(a[0]).price || 0),
      nom: (a, b) => byName(W_(a[0]).name, W_(b[0]).name),
      degats: (a, b) => (W_(b[0]).dmg || 0) - (W_(a[0]).dmg || 0)
    }[k];
    return list.slice().sort(f);
  };
  window.sort87i = list => { const k = sortK(); if (!k) return list; return list.slice().sort(k === 'nom' || k === 'type' ? (a, b) => byName(ITEMS[a[0]] || a[0], ITEMS[b[0]] || b[0]) : (a, b) => b[1] - a[1]); };
  window.sort87o = list => (sortK() === 'nom' ? list.slice().sort((a, b) => byName(a[1].name, b[1].name)) : sortK() === 'prix' || sortK() === 'type' ? list.slice().sort((a, b) => (S.ores[b[0]] || 0) - (S.ores[a[0]] || 0)) : list);
  window.sort87bar = () => `<div class="row" style="flex-wrap:wrap;gap:6px;align-items:center"><small><b>${__t('Trier :')}</b></small>${Object.entries(SORTS).map(([k, nm]) => `<button class="btn ${sortK() === k ? 'green' : 'alt'}" style="padding:4px 10px;font-size:13px" data-act="c122sort" data-k="${k}" aria-pressed="${sortK() === k}">${nm}</button>`).join('')}</div>`;
  ACTS.c122sort = b => { save('sort', SORTS[b.dataset.k] != null ? b.dataset.k : ''); renderPanel(); };

  /* ---------------- 90 : écran calme ---------------- */
  const css = document.createElement('style'); css.id = 'c122_css';
  css.textContent = 'body.calm90 #quests,body.calm90 #log,body.calm90 #banner,body.calm90 #chatChips,body.calm90 #clock{display:none!important}'
    + 'body.calm90:not(.touch) #bMenu{display:block}'
    + 'body.calm90:not(.touch) #menuBtns{display:none;position:absolute;right:0;top:50px;background:#fff;border:3px solid var(--ink);border-radius:14px;padding:8px;box-shadow:0 4px 0 var(--ink);z-index:40}'
    + 'body.calm90:not(.touch).menuOpen #menuBtns{display:flex}'
    + 'body.calm90:not(.touch) #quickBtns{display:none}body.calm90:not(.touch) #topBar{display:flex!important;justify-content:flex-end}'
    + 'body.simple134 #quickBtns{display:none!important}body.simple134 #chat,body.simple134 #bChat,body.simple134 #bChatVis,body.simple134 #chatChips,body.simple134 #confortWheel,body.simple134 #b088Hud,body.simple134 #quests,body.simple134 #clock,body.simple134 #log{display:none!important}'
    /* 2.240.1 : écran simple : fiche du joueur réduite (seulement les nombres), auto-clic à droite, menu en grille sur ordinateur */
    + 'body.simple134 #stats>.row,body.simple134 #stats>.bar,body.simple134 #stats>.chips{display:none!important}'
    + 'body.simple134 #stats{width:auto!important;min-width:0!important;height:auto!important;min-height:0!important;padding:6px 10px!important;display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:center;gap:8px}'
    + 'body.simple134 #stats #bWeap{position:static!important;flex:0 0 auto}'
    + '#st134{display:none;font-weight:800;font-size:14px;line-height:1.35;color:#1d2340}body.simple134 #st134{display:flex;flex-wrap:wrap;gap:2px 10px;max-width:min(330px,52vw)}#st134 span{white-space:nowrap}'
    + 'body.phone.simple134 #st134{font-size:12px;max-width:min(240px,46vw)}'
    + 'body.simple134:not(.touch) #b105chip{left:auto!important;right:12px!important;transform:none!important;bottom:auto!important;top:calc(230px + env(safe-area-inset-top))!important}'
    + 'body.simple134:not(.touch).menuOpen #menuBtns{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;width:min(560px,70vw);max-height:calc(100vh - 80px);overflow-y:auto;align-items:stretch}'
    + 'body.simple134:not(.touch) #menuBtns>*{width:100%!important;margin:0!important;justify-content:center;text-align:center;white-space:normal}'
    + 'body.simple134:not(.touch) #menuBtns>div{display:contents!important}body.simple134:not(.touch) #menuBtns .mgrp>b{display:none!important}'
    /* 2.240.2 : sur téléphone, les annonces s'affichent en haut (avant, à la verticale, elles tombaient au milieu de l'écran) */
    + 'body.touch #tstack{justify-content:flex-start!important}'
    /* 2.240.4 : le menu ouvert passe au-dessus des boutons déplacés (Compte → Place des boutons) */
    + 'body.menuOpen #topr{z-index:45!important}body.menuOpen #menuBtns{position:relative;z-index:45}body.touch.menuOpen #menuBtns{position:absolute}'
    + '#tip92{position:fixed;left:50%;bottom:9%;transform:translateX(-50%);z-index:31;max-width:min(560px,90vw);background:rgba(255,255,255,.95);color:#1d2340;border:3px solid #1d2340;border-radius:14px;padding:8px 14px;font-size:15px;font-weight:600;text-align:center;pointer-events:none;display:none;box-shadow:0 4px 0 #1d2340}'
    + '#tip92 b{color:#7a4cff}'
    + 'body.bz96 #topr,body.bz96 #mbtns,body.bz96 #mountBtns,body.bz96 #hotbar,body.bz96 #bChat,body.bz96 #bCharge,body.bz96 #confortWheel,body.bz96 #bWeap{zoom:var(--bz96,1)}';
  document.head.appendChild(css);
  const calmApply = v => document.body.classList.toggle('calm90', !!v || !!+get('simple', 0));
  /* écran simple : écran calme + pas de tchat, et les annonces qui arrivent toutes seules (invasion, boss, événements…) ne s'affichent plus.
     Les messages qui répondent à ce que tu fais (juste après une touche, un clic ou la manette) restent. */
  let lastIn = -1e9;
  const inp = () => { lastIn = performance.now(); };
  window.inp134 = inp;
  ['keydown', 'pointerdown', 'touchstart', 'mousedown'].forEach(ev => window.addEventListener(ev, inp, {capture: true, passive: true}));
  const simpleOn = () => document.body.classList.contains('simple134');
  const toast0 = window.toast;
  window.toast = function () { if (simpleOn() && performance.now() - lastIn > 2000) return; return toast0.apply(this, arguments); };
  /* les bulles du tchat au-dessus des autres joueurs non plus */
  if (typeof mpBubble === 'function') { const mb0 = mpBubble; mpBubble = function () { if (simpleOn()) return; return mb0.apply(this, arguments); }; }
  const simpleApply = v => { document.body.classList.toggle('simple134', !!v); calmApply(+get('calm', 0)); stUpd(); };
  /* la fiche réduite : niveau, vie, mana, expérience, argent et force, en chiffres */
  const txt = id => { const e = document.getElementById(id); return e ? e.textContent.trim() : ''; };
  let stLast = '';
  function stUpd() {
    if (!simpleOn() || !S) return;
    const st = document.getElementById('stats'); if (!st) return;
    let el = document.getElementById('st134');
    if (!el) { el = document.createElement('div'); el.id = 'st134'; st.insertBefore(el, st.firstChild); }
    const lv = (txt('plvl').match(/\d+/) || [S.lvl || 1])[0];
    const h = `<span>⭐ ${__t('Nv')} ${esc(lv)}</span><span>❤️ ${esc(txt('hpTxt'))}</span><span>🔷 ${esc(txt('mpTxt'))}</span><span>✨ ${esc(txt('xpTxt').replace(/\s*XP$/, ''))} XP</span><span>💰 ${esc(txt('gold'))} $</span><span>💪 ${esc(txt('power'))}</span>`;
    if (h !== stLast) { stLast = h; el.innerHTML = h; }
  }
  setInterval(stUpd, 400);
  CMDS['/simple'] = rest => {
    const a = norm(rest || ''), v = a === 'on' || a === 'oui' ? true : a === 'off' || a === 'non' ? false : !simpleOn();
    save('simple', v ? 1 : 0); simpleApply(v); inp();
    toast(v ? __t('🧹 Écran simple : plus de tchat ni d’annonces automatiques, les boutons sont rangés dans ☰ Menu. /simple pour revenir') : __t('Écran simple désactivé'), '#c9bfff');
    if (panelOpen === 'account') renderPanel();
  };
  CMDS['/calme'] = rest => {
    const a = norm(rest || ''), v = a === 'on' || a === 'oui' ? true : a === 'off' || a === 'non' ? false : !document.body.classList.contains('calm90');
    save('calm', v ? 1 : 0); calmApply(v);
    toast(v ? __t('🧘 Écran calme : seul l’essentiel reste (le reste est dans ☰ Menu). /calme pour revenir') : __t('Écran calme désactivé'), '#c9bfff');
    if (panelOpen === 'account') renderPanel();
  };

  /* ---------------- 92 : astuces pendant les chargements ---------------- */
  const TIPS = [
    __t('Appuie sur <b>C</b> (ou ☰ Menu → Commandes) pour voir toutes les commandes du jeu.'),
    __t('Le <b>tutoriel complet</b> (/tutocomplet) explique tout le jeu, chapitre par chapitre.'),
    __t('Combine 2 armes de même niveau dans le Sac pour obtenir une arme plus forte.'),
    __t('Les montures montent de niveau quand tu les utilises : plus elles sont fortes, plus elles vont vite.'),
    __t('La nuit, des <b>monstres nocturnes</b> apparaissent : ils donnent 3 fois plus d’argent.'),
    __t('Une étoile dorée sur la mini-carte cache un <b>mini-jeu</b>.'),
    __t('Chaque île principale a sa fête une fois par an : regarde les prochaines avec /fetedesiles.'),
    __t('Tape /defis pour voir les <b>défis du jour</b> et gagner des récompenses.'),
    __t('Appuie sur la touche <b>R</b> pour monter sur ta monture (bouton Monture sur téléphone).'),
    __t('Range tes montures dans l’écurie en les faisant glisser d’une case à l’autre.'),
    __t('Le Sac peut se trier par type, prix, nom ou dégâts.'),
    __t('Les potions de vie se boivent avec la touche <b>H</b>.'),
    __t('Va sur les 🔭 points de vue pour découvrir toute la carte d’une île d’un coup.'),
    __t('Tu peux grimper aux arbres : approche-toi d’un arbre et appuie sur le bouton d’action.'),
    __t('Ajoute des amis dans Multijoueur pour partager un coffre et vous prêter de l’argent.'),
    __t('Dans Compte, tu peux changer la taille des boutons, activer l’écran calme ou économiser la batterie.'),
    __t('Une attaque chargée (clic droit maintenu ou bouton 💥) fait beaucoup plus de dégâts.'),
    __t('Le boss géant revient toutes les 2 heures : /boss te dit quand.'),
    __t('Pêche avec la canne à pêche : certains poissons n’existent que dans un seul univers.'),
    __t('Les habitants se souviennent de toi : parle-leur souvent pour devenir amis.'),
    __t('Ton compte est sauvegardé en ligne : tu retrouves ta partie sur n’importe quel appareil.'),
    __t('La nuit, une pluie d’étoiles filantes peut arriver : attrape une étoile pour faire un vœu.'),
    /* 2.259 : les nouveautés */
    __t('Tu cherches une fenêtre ou une commande ? Appuie sur <b>Ctrl+K</b> (ou 🔎 Chercher dans le menu) et tape un mot.'),
    __t('<b>📒 Mon suivi</b> (/monsuivi) réunit tes quêtes, tes défis du jour et tes primes : ce qui est presque fini est en haut.'),
    __t('Appuie sur <b>Tab</b> (ou le bouton 🎯 sur téléphone) pour viser un monstre : toutes tes attaques partent vers lui.'),
    __t('Perdu ? Le bouton <b>🧭 Je suis perdu</b> (ou /perdu) te ramène à l’Île de départ et te dit quoi faire ensuite.'),
    __t('Sur la grande carte (<b>M</b>), les ⭐ montrent les monstres de tes quêtes.'),
    __t('Dans le Sac, ▲ et ▼ comparent chaque arme avec celle que tu tiens.'),
    __t('Un coup critique affiche 💥 et fait trembler l’écran : il fait bien plus de dégâts.'),
    __t('Les boss ont un trait au milieu de leur barre de vie : passé ce trait, ils se mettent en colère.'),
    __t('Sur téléphone, le joystick suit ton pouce : règle sa taille dans Compte.')
  ];
  /* débutants (moins du niveau 15) : une astuce sur deux vient de cette liste */
  const TIPS_NEW = [
    __t('Bats les monstres pour gagner de l’argent et de l’XP, puis achète une meilleure arme chez le marchand.'),
    __t('Les portails de l’Île de départ mènent aux autres îles : le niveau conseillé est écrit dessus.'),
    __t('Ta vie baisse ? Bois une potion avec la touche <b>H</b> (bouton Potion sur téléphone).'),
    __t('Le bateau (/bateau) t’emmène sur toutes les îles que ton niveau permet.'),
    __t('Les quêtes spéciales (<b>J</b>) donnent des armes uniques : regarde lesquelles tu peux faire.')
  ];
  /* on tire les astuces comme des cartes : pas deux fois la même avant d’avoir tout vu */
  let deck = [];
  function nextTip() {
    if (S && (S.level || 1) < 15 && Math.random() < 0.5) return TIPS_NEW[Math.floor(Math.random() * TIPS_NEW.length)];
    if (!deck.length) { deck = TIPS.map((_, i) => i); for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } }
    return TIPS[deck.pop()];
  }
  let tipEl = null, tipShown = false, tipAt = 0;
  function tipTick() {
    const voy = document.getElementById('voy'), fade = document.getElementById('fade');
    let on = (voy && !voy.hidden) || (fade && fade.classList.contains('on'));
    if (!on && tipShown && performance.now() - tipAt < 3500) on = true; /* un voyage court : l’astuce reste 3 secondes et demie pour avoir le temps de la lire */
    if (on && tipShown && window.placeLibre) placeLibre(tipEl);
    if (on === tipShown) return;
    tipShown = on;
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'tip92'; tipEl.setAttribute('role', 'status'); document.body.appendChild(tipEl); }
    if (on) { tipAt = performance.now(); tipEl.innerHTML = '💡 ' + nextTip(); tipEl.style.display = 'block'; if (window.placeLibre) placeLibre(tipEl); }
    else tipEl.style.display = 'none';
  }
  setInterval(tipTick, 200);
  CMDS['/astuce'] = () => toast('💡 ' + nextTip().replace(/<[^>]+>/g, ''), '#c9bfff');

  /* ---------------- 96 : taille des boutons ---------------- */
  const bzApply = v => { v = Math.max(70, Math.min(150, +v || 100)); document.documentElement.style.setProperty('--bz96', v / 100); document.body.classList.toggle('bz96', v !== 100); try { if (typeof touchLayout === 'function') touchLayout(); } catch (e) { void e; } };
  document.addEventListener('input', e => {
    if (!e.target || e.target.id !== 'c122bz') return;
    const v = +e.target.value; const o = document.getElementById('c122bzv'); if (o) o.textContent = v + ' %';
    bzApply(v); save('bz', v);
  });
  window.bzSet96 = v => { v = Math.max(70, Math.min(150, Math.round(+v / 5) * 5 || 100)); save('bz', v); bzApply(v); return v; }; /* 2.258 : utilisé par /tailleboutons (module 194) */
  CMDS['/boutons'] = rest => { const n = parseInt(rest, 10); if (n >= 70 && n <= 150) { save('bz', n); bzApply(n); toast(__tt`Taille des boutons : ${n} %`, '#c9bfff'); } else openPanel('account'); };

  /* ---------------- 98 : économie de batterie ----------------
     3 choix : non (0), oui (1), automatique (2, le choix de départ) : le jeu s’économise tout seul
     quand la batterie passe sous 20 % sans être en charge, et revient à la normale quand on la branche.
     En économie, si personne ne touche à rien pendant 40 secondes, le jeu ralentit encore (15 images par seconde). */
  window.ECO98 = {on: false, ms: 31};
  const ecoMode = () => { const m = +get('eco', 2); return m === 0 || m === 1 ? m : 2; };
  let bat = null; /* {level, charging} si le navigateur la donne */
  function ecoApply(v) {
    const was = window.ECO98.on;
    window.ECO98.on = !!v;
    if (was === !!v && renderer.__eco98 === !!v) return;
    renderer.__eco98 = !!v;
    try {
      renderer.setPixelRatio(v ? 1 : pxRatio()); resize();
      sun.castShadow = !v;
    } catch (e) { void e; }
  }
  const batLow = () => !!(bat && bat.level < 0.2 && !bat.charging);
  function ecoEval(fromBattery) {
    const m = ecoMode(), want = m === 1 || (m === 2 && batLow());
    if (fromBattery && m === 2 && want !== window.ECO98.on) toast(want ? __t('🔋 Batterie faible : le jeu s’économise tout seul (moins d’effets). Tape /batterie pour changer.') : __t('🔋 Batterie en charge : le jeu revient à la normale'), '#ffd84a');
    ecoApply(want);
    if (panelOpen === 'account') { try { const el = document.getElementById('c122eco'); if (el) el.outerHTML = ecoHtml(); } catch (e) { void e; } }
  }
  CMDS['/batterie'] = rest => {
    const a = norm(rest || '');
    const m = a === 'on' || a === 'oui' ? 1 : a === 'off' || a === 'non' ? 0 : a === 'auto' || a === 'automatique' ? 2 : (ecoMode() + 1) % 3;
    save('eco', m); ecoEval(false);
    toast(m === 1 ? __t('🔋 Économie de batterie : 30 images par seconde, image moins fine, pas d’ombres') : m === 2 ? __t('🔋 Économie de batterie automatique : elle s’allume toute seule sous 20 % de batterie') : __t('🔋 Économie de batterie désactivée'), '#c9bfff');
    if (panelOpen === 'account') renderPanel();
  };
  if (navigator.getBattery) {
    navigator.getBattery().then(b => {
      const upd = () => { bat = {level: b.level, charging: b.charging}; ecoEval(true); };
      b.addEventListener('levelchange', upd); b.addEventListener('chargingchange', upd); upd();
    }).catch(() => {});
  }
  /* personne ne joue depuis 40 s : encore moins d’images par seconde (seulement en économie) */
  let lastInput = performance.now();
  ['keydown', 'pointerdown', 'touchstart', 'wheel'].forEach(ev => window.addEventListener(ev, () => { lastInput = performance.now(); window.ECO98.ms = 31; }, {passive: true, capture: true}));
  setInterval(() => { window.ECO98.ms = window.ECO98.on && performance.now() - lastInput > 40000 ? 66 : 31; }, 2000);
  const ecoHtml = () => {
    const m = ecoMode(), b = (v, t) => `<button class="btn ${m === v ? 'green' : 'alt'}" style="padding:4px 10px;font-size:13px" data-act="cmd" data-cmd="/batterie ${['non', 'oui', 'auto'][v]}" aria-pressed="${m === v}">${t}</button>`;
    const st = window.ECO98.on ? __t('allumée') : __t('éteinte'), lv = bat ? ` · ${__t('batterie')} ${Math.round(bat.level * 100)} %${bat.charging ? ' ⚡' : ''}` : '';
    return `<div id="c122eco" style="margin-top:6px"><small>🔋 ${__t('Économie de batterie')} (${st}${lv}) :</small><div class="row" style="flex-wrap:wrap;gap:6px">${b(2, '🤖 ' + __t('Automatique'))}${b(1, __t('Toujours'))}${b(0, __t('Jamais'))}</div></div>`;
  };

  /* ---------------- section dans Compte ---------------- */
  const accHtml = () => {
    const bz = +get('bz', 100) || 100, calm = !!+get('calm', 0), simple = simpleOn();
    return `<div class="item" id="c122_acc"><b>🎛️ ${__t('Écran et boutons')}</b>`
      + `<label class="row" style="gap:8px;align-items:center;margin-top:4px"><small>${__t('Taille des boutons')}</small><input type="range" id="c122bz" min="70" max="150" step="5" value="${bz}" style="flex:1"><b id="c122bzv">${bz} %</b></label>`
      + `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:4px">${[[85, __t('Petits')], [100, __t('Normaux')], [120, __t('Grands')], [140, __t('Très grands')]].map(([v, t]) => `<button class="btn ${bz === v ? 'green' : 'alt'}" style="padding:4px 10px;font-size:13px" data-act="cmd" data-cmd="/tailleboutons ${v}" aria-pressed="${bz === v}">${t}</button>`).join('')}</div>`
      + `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">`
      + `<button class="btn ${calm ? 'green' : 'alt'}" data-act="cmd" data-cmd="/calme" aria-pressed="${calm}">🧘 ${__t('Écran calme')} : ${calm ? __t('oui') : __t('non')}</button>`
      + `<button class="btn ${simple ? 'green' : 'alt'}" data-act="cmd" data-cmd="/simple" aria-pressed="${simple}">🧹 ${__t('Écran simple')} : ${simple ? __t('oui') : __t('non')}</button>`
      + `</div>${ecoHtml()}<small>${__t('Écran calme : cache les quêtes, les messages, l’heure et range les boutons dans ☰ Menu. Écran simple : en plus, enlève le tchat, la roue des emotes et les annonces qui s’affichent toutes seules (invasion, boss, événements), et ta fiche ne montre plus que les nombres. Économie de batterie : 30 images par seconde, image moins fine et pas d’ombres ; en automatique, elle s’allume toute seule sous 20 % de batterie.')}</small>`
      + `<small>${__t('Trier le sac')} :</small><div class="row" style="flex-wrap:wrap;gap:6px">${Object.entries(SORTS).map(([k, nm]) => `<button class="btn ${sortK() === k ? 'green' : 'alt'}" style="padding:4px 10px;font-size:13px" data-act="c122sort" data-k="${k}" aria-pressed="${sortK() === k}">${nm}</button>`).join('')}</div></div>`;
  };
  const rp0 = window.renderPanel;
  window.renderPanel = function () {
    const r = rp0.apply(this, arguments);
    try {
      if (panelOpen === 'account' && S) {
        const body = document.getElementById('panelBody');
        if (body && !document.getElementById('c122_acc')) { const ref = document.getElementById('b099_acc') || document.getElementById('confort_acc') || body.firstElementChild; if (ref) ref.insertAdjacentHTML('afterend', accHtml()); else body.insertAdjacentHTML('afterbegin', accHtml()); }
      }
    } catch (e) { void e; }
    return r;
  };

  function applyAll() { simpleApply(+get('simple', 0)); calmApply(+get('calm', 0)); bzApply(+get('bz', 100)); ecoEval(false); }
  applyAll();
  HOOK.start.push(() => { try { const c = C(); ['calm', 'simple', 'bz', 'eco', 'sort'].forEach(k => { if (c[k] == null) { const v = lsGet('c122_' + k, null); if (v != null) c[k] = k === 'sort' ? v : +v; } else lsSet('c122_' + k, String(c[k])); }); applyAll(); } catch (e) { void e; } });

  ACT_INFO['/simple'] = ['jeux', '🧹 Écran simple', __t('Enlève le tchat, les boutons inutiles et les annonces automatiques. Réglage aussi dans Compte.')];
  ACT_INFO['/calme'] = ['jeux', '🧘 Écran calme', __t('Cache tout sauf l’essentiel. Réglage aussi dans Compte.')];
  HELP_EXTRA.push(`<div class="item"><b>🎛️ ${__t('Écran et boutons')}</b><small>${__t('Dans Compte : taille des boutons (70 à 150 %, ou /tailleboutons 120), écran calme (/calme), écran simple (/simple), économie de batterie (/batterie), tri du sac. Pendant les voyages et les changements d’île, une astuce s’affiche (/astuce pour en lire une).')}</small></div>`);
  CMD_EXTRA.push([__t('Écran calme (oui / non)'), '/calme', false], [__t('Écran simple (oui / non)'), '/simple', false], [__t('Économie de batterie (oui / non / auto)'), '/batterie auto', false], [__t('Taille des boutons (70 à 150)'), '/tailleboutons 120', false], [__t('Une astuce'), '/astuce', false]);
  window.m122 = {TIPS, bzApply, ecoApply, calmApply};

// la liste des quêtes ne dépasse jamais du bas de l’écran (petits écrans d’ordinateur)
setInterval(() => {
  const q = document.getElementById('quests');
  if (!q || !q.getClientRects().length) return;
  const top = q.getBoundingClientRect().top;
  q.style.maxHeight = Math.max(60, Math.min(innerHeight - 380, innerHeight - top - 12)) + 'px';
}, 1000);
})();
