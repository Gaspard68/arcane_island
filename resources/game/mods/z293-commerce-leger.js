/* ===== Liste 12, n° 36 : l'Île du Commerce plus légère. Rien n'est enlevé : on regarde pendant quelques secondes ce qui ne bouge jamais,
   puis chaque décor immobile est soudé en un seul objet (souder290). Ce qui bouge, brille ou se ramasse reste comme avant. ===== */
(() => {
  'use strict';
  const K = window.K2, LIEUX = new Set(['commerce']), CASE = 24, C = {t: -1, f: null, vus: null, n: 0, file: []};
  const visible = o => { for (let q = o; q && q !== worldGroup; q = q.parent) if (!q.visible) return false; return true; };
  /* la place dans son décor : un bateau qui se balance bouge en entier, ses pièces restent soudées ensemble */
  const M0 = new THREE.Matrix4(); const empreinte = o => { let g = o; while (g.parent && g.parent !== worldGroup) g = g.parent; const seul = g === o; if (!seul) M0.copy(g.matrixWorld).invert().multiply(o.matrixWorld); return (seul ? o.matrixWorld : M0).elements.map(v => Math.round(v * 500)).join() + '|' + o.material.color.getHex() + '|' + (o.material.emissive ? o.material.emissive.getHex() : 0) + '|' + visible(o); };
  /* ce qui a une vie à soi : les personnages, les arbres et rochers à récolter, les objets surveillés par un autre module */
  const exclus = () => { const s = new Set(harvest.map(h => h.obj)); enemies.forEach(e => s.add(e.g)); interactables.forEach(i => { if (i.obj) s.add(i.obj); if (i.g) s.add(i.g); }); if (P && P.g) s.add(P.g); MP.remotes.forEach(r => { if (r.h) s.add(r.h.g); }); return s; };
  const libre = g => g.userData.isHuman || g.userData.nd || g.userData.list || g.userData.phare || g.userData.panneau;
  const pieces = () => { const non = exclus(), l = []; worldGroup.children.forEach(g => { if (non.has(g) || libre(g)) return; g.traverse(o => { if (o.isMesh && !Array.isArray(o.material) && o.material.color) { let q = o; while (q !== g && !non.has(q) && !libre(q)) q = q.parent; if (q === g) l.push(o); } }); }); return l; };
  const releve = () => { worldGroup.updateMatrixWorld(true); const m = new Map(); pieces().forEach(o => m.set(o, empreinte(o))); return m; };
  function compare() { const m = releve(); if (!C.vus) { C.vus = m; return; } for (const [o, e] of C.vus) if (m.get(o) !== e) C.vus.delete(o); }
  /* prêt : les pièces immobiles par décor ; les objets posés seuls sont regroupés par quartier, pour que ceux derrière toi ne soient pas dessinés */
  function prepare() {
    const ok = new Set([...C.vus.keys()].filter(o => o.parent && visible(o) && !(o.material.emissive && o.material.emissive.getHex()) && o.material.opacity === 1)), q = new Map();
    worldGroup.children.slice().forEach(g => { if (libre(g)) return; if (g.isMesh) { if (!ok.has(g) || g.children.length) return; const k = Math.round(g.position.x / CASE) + ',' + Math.round(g.position.z / CASE); if (!q.has(k)) q.set(k, []); q.get(k).push(g); return; }
      let n = 0; g.traverse(o => { if (!o.isMesh) return; if (ok.has(o)) n++; else o.userData.libre290 = true; }); if (n > 2) C.file.push(() => { if (g.parent) window.souder290(g, true); }); });
    q.forEach(l => { if (l.length > 2) C.file.push(() => { const g = new THREE.Group(); worldGroup.add(g); l.forEach(o => { if (o.parent === worldGroup) g.add(o); }); window.souder290(g, true); }); }); C.vus = null;
  }
  HOOK.world.push(id => { C.file = []; C.vus = null; C.n = 0; C.t = LIEUX.has(id) ? 1.2 : -1; });
  HOOK.tick.push(dt => {
    if (C.file.length) { const f = C.file.shift(); try { f(); } catch (e) { console.warn('commerce', e); } return; } /* un décor par image : pas de coup d'arrêt */
    if (C.t < 0 || !LIEUX.has(worldId)) return; C.t -= dt; if (C.t > 0) return; compare(); C.n++; if (C.n < 5) C.t = 0.9; else { C.t = -1; prepare(); }
  });
  K.tests.commerce293 = C;
})();
