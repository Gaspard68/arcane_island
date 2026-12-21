/* 2.238 : visiter la maison d'un ami comme elle est vraiment.
   Avant, seule la partie « maison » de sa sauvegarde (S.house) était envoyée, et les modules
   (tableaux, figurines, sapin, photos, aquarium, étages…) se dessinaient avec TES données, ou pas du tout chez les autres.
   Maintenant : une copie de ces données voyage avec la maison (S.house.ext), et pendant qu'on construit sa maison,
   le jeu utilise ses données à lui, comme si on était chez soi. Rien n'est jamais enregistré pendant ce temps. */
(() => {
  'use strict';
  const KEYS = ['maison', 'paint63', 'paint63at', 'paint63on', 'b073', 'b033', 'b032', 'b047', 'b040', 'b023', 'b022', 'fete'];
  const PHOTO_MAX = 24000; // les photos sont lourdes : on en envoie autant que la place le permet
  const snap = () => {
    const x = {};
    KEYS.forEach(k => { if (S[k] != null) x[k] = S[k]; });
    try { if (window.m_trophyIds) x.troph = window.m_trophyIds(); } catch (e) { void e; }
    try { if (window.m073owned) { const got = {}; window.m073owned().forEach(k => { got[k] = 1; }); x.b073 = Object.assign({}, S.b073 || {}, {got}); } } catch (e) { void e; }
    if (x.fete) x.fete = {plush: x.fete.plush || {}}; // de la fête : seulement les peluches de l'étagère
    try { const on = typeof petOnList === 'function' ? petOnList() : []; x.pets = (S.pets || []).filter(p => p && !on.includes(p.uid)).slice(0, 6); } catch (e) { void e; }
    if (x.b040 && Array.isArray(x.b040.pics)) {
      let tot = 0; const pics = [];
      for (const p of x.b040.pics) { const l = String((p && p.d) || '').length; if (tot + l > PHOTO_MAX) break; tot += l; pics.push(p); }
      x.b040 = Object.assign({}, x.b040, {pics});
    }
    return x;
  };
  let lastJ = '', tk = 0, building = false;
  const isHouseWorld = id => !!(WORLDS[id] && WORLDS[id].interior === 'chez_moi');
  HOOK.tick.push(() => {
    const now = performance.now(); if (now - tk < 3000) return; tk = now;
    if (!S || !S.house || building) return;
    const j = JSON.stringify(snap()); if (j === lastJ) return; lastJ = j;
    S.house.ext = JSON.parse(j);
  });
  /* pendant la construction de la maison d'un ami, aucune sauvegarde */
  if (typeof persist === 'function') {
    const p0 = persist;
    persist = function () { if (building) return; return p0.apply(this, arguments); };
  }
  /* la maison d'un ami : on met ses données à la place des tiennes, le temps de dessiner (et pour les petites suites juste après) */
  function swapIn(v, id) {
    let H; try { H = JSON.parse(JSON.stringify(v.house || {})); } catch (e) { H = {}; }
    const ext = (H.ext && typeof H.ext === 'object') ? H.ext : {}, saved = {}, ownH = S.house, inside = isHouseWorld(id);
    void v;
    KEYS.forEach(k => { saved[k] = S[k]; S[k] = ext[k] != null ? ext[k] : undefined; });
    building = true; S.house = H; window.__housePets = Array.isArray(ext.pets) ? ext.pets : []; window.__visitTrophies = Array.isArray(ext.troph) ? ext.troph : [];
    window.__visitBuild = inside; // 2.239 : dans sa maison, les modules dessinent ses objets (les actions, elles, restent interdites)
    return () => { S.house = ownH; KEYS.forEach(k => { S[k] = saved[k]; }); window.__housePets = null; window.__visitBuild = false; building = false; };
  }
  if (typeof buildWorld === 'function') {
    const bw0 = buildWorld;
    buildWorld = function (id) {
      const v = typeof MP !== 'undefined' ? MP.visit : null;
      if (!v || !S || building || !(id === 'base' || isHouseWorld(id))) return bw0.apply(this, arguments);
      const undo = swapIn(v, id), st0 = window.setTimeout, wg0 = {g: null};
      /* les modules qui finissent de placer leurs objets juste après (tableaux…) le font aussi avec ses données */
      window.setTimeout = function (fn, ms, ...a) {
        if (typeof fn !== 'function' || (ms || 0) > 100) return st0.call(window, fn, ms, ...a);
        return st0.call(window, () => {
          if (worldGroup !== wg0.g || MP.visit !== v || building) return fn(...a);
          const u = swapIn(v, id); try { return fn(...a); } finally { u(); }
        }, ms);
      };
      try { return bw0.apply(this, arguments); } finally { window.setTimeout = st0; undo(); wg0.g = worldGroup; }
    };
  }
})();
