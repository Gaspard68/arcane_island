/* ===== Liste 12, n° 6 : un seul grand phénomène à la fois =====
   Éclipse de soleil, faible gravité, marée basse, baleines du ciel et aurores passent chacun leur tour, du plus rare au plus courant.
   La météo (neige, pluie, vent, brouillard…) continue toujours : elle se mélange avec le phénomène du moment. */
(() => {
  'use strict';
  const L = [];
  window.PHENO = {
    /* rang : 1 passe avant 2 ; sur(a, b) : ce phénomène a-t-il lieu entre ces deux moments ? */
    add: (rang, sur) => L.push({rang, sur}),
    pris: (rang, a, b) => L.some(p => { try { return p.rang < rang && p.sur(a, b); } catch (e) { return false; } }),
    pendant: (rang, a) => window.PHENO.pris(rang, a, a + 1)
  };
})();
