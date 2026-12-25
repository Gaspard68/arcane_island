/* ===== Dragons plus légers =====
   Tous les dragons gardent leur modèle d'origine, le corps du Dragon Ancien, à la demande du créateur du jeu.
   Seul le nombre de morceaux change : une dizaine au lieu d'environ 150 (280 pour les hydres). */
(() => {
  'use strict';
  const K3 = window.K3D, V = THREE.Vector3;

  /* réunit toutes les pièces rigides d'un grand modèle articulé en une seule forme par matière ; les groupes qui bougent servent d'os */
  K3.regroupe = root => {
    root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), par = new Map(), os2 = [], ix = new Map(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new V(), ote = [];
    const voir = (o, f) => { if (!o.visible) return; f(o); o.children.slice().forEach(c => voir(c, f)); };
    voir(root, o => { if (!o.isMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.geometry.attributes.uv || !o.geometry.attributes.normal || o.children.length) return; if (!par.has(o.material)) par.set(o.material, []); par.get(o.material).push(o); });
    par.forEach((L, mt) => { if (L.length < 2) return; const P = [], Q = [], U = [], SI = [], SW = [], IX = []; L.forEach(o => { const b = o.parent; if (!ix.has(b)) { ix.set(b, os2.length); os2.push(b); } M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M); const g = o.geometry, a = g.attributes, base = P.length / 3; for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(N).normalize(); Q.push(v.x, v.y, v.z); U.push(a.uv.getX(i), a.uv.getY(i)); SI.push(ix.get(b), 0, 0, 0); SW.push(1, 0, 0, 0); } if (g.index) for (let i = 0; i < g.index.count; i++) IX.push(base + g.index.getX(i)); else for (let i = 0; i < a.position.count; i++) IX.push(base + i); ote.push(o); });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setIndex(IX); mt.skinning = true; mt.needsUpdate = true; par.set(mt, [g, L[0]]); });
    if (!os2.length) return root; const sk = new THREE.Skeleton(os2, os2.map(b => new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld).invert()));
    par.forEach((L, mt) => { const [g, o0] = L; if (!g.isBufferGeometry) return; const o = new THREE.SkinnedMesh(g, mt); o.castShadow = o0.castShadow; o.receiveShadow = o0.receiveShadow; o.frustumCulled = false; root.add(o); o.bind(sk, new THREE.Matrix4()); }); ote.forEach(o => { o.parent.remove(o); o.geometry.dispose(); }); return root;
  };
  /* le grand modèle de dragon, en une dizaine de morceaux au lieu d'environ 150 */
  const ancien = buildDragonModel; buildDragonModel = o => { const D = ancien(o); try { K3.regroupe(D.root); } catch (e) { console.warn('regroupe', e); } return D; };
  /* le Dragon Ancien a son vrai modèle partout, même là où le jeu montait un dragon tout simple à sa place */
  const autres = makeCreatureCore; makeCreatureCore = function (def) { return (def.baseDef || def) === ENEMIES.dragon_ancien ? makeDragonCreature(def) : autres.apply(this, arguments); };
})();
