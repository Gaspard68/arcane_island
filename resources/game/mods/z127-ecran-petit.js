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
  document.head.appendChild(css);
  const wrap = document.getElementById('panelWrap');
  const sync = () => { if (wrap) document.documentElement.classList.toggle('pnlOpen', wrap.style.display === 'flex'); };
  if (wrap && typeof MutationObserver !== 'undefined') new MutationObserver(sync).observe(wrap, {attributes: true, attributeFilter: ['style']});
  sync();
})();
