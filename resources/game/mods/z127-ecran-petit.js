/* =========================================================
   2.217 : corrections d'affichage sur les petits écrans (téléphone debout et couché)
   - quand une fenêtre est ouverte, les petits bandeaux du jeu (« 🔥 Brûlant ! », invasion, boss…) ne passent plus devant ;
   - les grilles et les boutons des fenêtres ne dépassent plus à droite (texte qui revient à la ligne) ;
   - les champs (date, listes) tiennent dans la fenêtre ; le calendrier de connexion tient sur 7 colonnes.
   ========================================================= */
(function () {
  const css = document.createElement('style'); css.id = 'z127_css';
  /* le navigateur réécrit les styles avec une espace (« position: fixed ») : on accepte les deux façons */
  const chip = ['position:fixed', 'position: fixed'].flatMap(f => ['pointer-events:none', 'pointer-events: none'].map(pe => `html.pnlOpen body > div[style*="${f}"][style*="${pe}"]:not([style*="inset:0"]):not([style*="inset: 0"]):not(#tip92)`)).join(',');
  css.textContent = chip + '{visibility:hidden!important}'
    + '#panelBody .bgrid > *{min-width:0}'
    + '#panelBody .btn{max-width:100%;overflow-wrap:break-word;white-space:normal}'
    + '#panelBody .item{min-width:0;overflow-wrap:break-word}'
    + '#panelBody input,#panelBody select,#panelBody textarea{max-width:100%;min-width:0;box-sizing:border-box}'
    + '#panelBody .bgrid[style*="repeat(7"]{grid-template-columns:repeat(7,minmax(0,1fr))!important}'
    + '@media (max-width:420px){#panelBody .bgrid[style*="repeat(7"]{gap:3px!important}#panelBody .bgrid[style*="repeat(7"] > *{font-size:10px;padding:2px!important}}';
  /* 2.271 : iPhone SE (375 × 667, et 320 × 568 pour le premier) */
  const champ = ':is(input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=color]):not([type=file]),select,textarea)';
  css.textContent += `body.touch #panelBody ${champ}{min-height:38px}` /* certains champs ne faisaient que 21 px de haut : durs à toucher */
    + `:where(body.touch #panelBody ${champ}){font-size:16px;font-family:inherit;color:inherit;border:2px solid var(--ink);border-radius:10px;padding:4px 10px}`
    + '@media (max-width:380px){body.phone.statsOpen #stats{width:auto;max-width:calc(100vw - 144px);box-sizing:border-box}'
    + '#panelBody .item .row{min-width:0}#panelBody .grid .item .btn{padding-left:10px;padding-right:10px}'
    + '#mgCard .row{min-width:0}#mgCard .row h2{overflow-wrap:anywhere}#mgQuit{flex:none}}'
    /* ▲ ▼ (vol, nage) : au bord droit, au-dessus de 💥, sous le pouce droit (avant, ils étaient sur le joystick) ; les messages leur laissent la place */
    + '@media (orientation:portrait) and (max-width:430px){body.phone #bUp,body.phone #bDown{right:4px;width:44px;height:44px}body.phone #bUp{bottom:293px}body.phone #bDown{bottom:245px}body.phone.vol127 #tstack{right:60px}}'
    /* téléphone couché : la barre du boss reste entre la fiche du joueur et les boutons du haut */
    + '@media (max-height:500px) and (orientation:portrait){body.phone #bossBar{top:var(--st-top,190px)!important;max-width:60vw}}'
    + '@media (max-height:500px) and (orientation:landscape){body.phone #bossBar{left:var(--st-left,260px);right:var(--st-right,250px);width:auto;max-width:none;min-width:130px;transform:none;box-sizing:border-box;font-size:13px}}'
    /* les règles d'un mini-jeu et son bouton Jouer se voient sans faire défiler */
    + '@media (max-height:500px) and (orientation:landscape){'
    + 'body.touch #mg{padding:6px}body.touch #mgCard{padding:8px 12px;gap:7px}body.touch #mgCard .mgrules{padding:6px 12px}body.touch #mgCard .mgrules ol{font-size:14px;line-height:1.3;margin-top:3px}body.touch #mgCard .mgreward{padding:5px 12px;font-size:14px}body.touch #mgCard #mgGo{min-height:44px!important}'
    /* jeux dessinés (bowling, golf, dames, morpion…) : le jeu à droite sur toute la hauteur, le titre et les boutons à gauche (avant : 145 px de haut) */
    + 'body.touch > div > .card:has(> canvas){display:grid!important;grid-template-columns:minmax(150px,180px) auto;grid-template-rows:auto auto auto 1fr;gap:6px 10px!important;align-items:start!important;justify-content:center}'
    + 'body.touch > div > .card:has(> canvas) > *{grid-column:1;min-width:0}'
    + 'body.touch > div > .card:has(> canvas) > canvas{grid-column:2;grid-row:1 / 5;align-self:center;max-height:calc(100vh - 44px)!important;max-height:calc(100dvh - 44px)!important;max-width:calc(100vw - 242px)!important}'
    /* memory des boss : toutes les cartes tiennent à l'écran */
    + 'body.touch #b055_wrap [data-r="grid"] > button{aspect-ratio:auto!important;min-height:0!important;height:calc((100vh - 150px) / 3)}'
    + '}';
  document.head.appendChild(css);
  const wrap = document.getElementById('panelWrap');
  const sync = () => { if (wrap) document.documentElement.classList.toggle('pnlOpen', wrap.style.display === 'flex'); };
  if (wrap && typeof MutationObserver !== 'undefined') new MutationObserver(sync).observe(wrap, {attributes: true, attributeFilter: ['style']});
  sync();
})();
