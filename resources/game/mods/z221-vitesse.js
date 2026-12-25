/* ===== Le jeu plus rapide : décor de la Base regroupé, habitants lointains allégés, monstres préparés pendant le voyage ===== */
(() => {
  'use strict';
  const K = window.K2, K3 = window.K3D, COUCHE = 9, CASE = 90, MAXI = 50000, V = THREE.Vector3;

  /* ================= 35. le décor qui ne bouge jamais est dessiné en quelques gros morceaux au lieu de centaines de petits =================
     Les vrais objets restent à leur place (rien ne change pour le reste du jeu) : ils passent seulement sur une couche que la caméra ne dessine pas.
     Si l'un d'eux bouge, change de couleur ou disparaît, il redevient normal et son morceau est refait. */
  const B5 = {wg: null, t: 0, etat: 0, L: [], lots: new Set(), file: [], de: new Map(), refaits: 0};
  const visible = (o, r) => { for (let p = o; p; p = p.parent) { if (!p.visible) return false; if (p === r) return true; } return true; };
  const ok = o => { const m = o.material, g = o.geometry; return o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && m && !Array.isArray(m) && !m.transparent && m.opacity === 1 && g && g.attributes && g.attributes.position && g.attributes.normal && !g.attributes.position.isInterleavedBufferAttribute && !Object.keys(g.morphAttributes || {}).length && !m.wireframe && m.depthTest !== false && o.renderOrder === 0 && !(g.groups && g.groups.length > 1 && Array.isArray(m)) && g.drawRange.count === Infinity; };
  /* une matière au programme spécial ne se mélange qu'avec elle-même ; les autres se mélangent si elles ont le même aspect (la couleur est mise dans la forme) */
  const reglage = m => (m.onBeforeCompile && m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile ? String(m.onBeforeCompile) : ''); /* le liseré de lumière est le même texte partout : ces matières-là se mélangent aussi */
  const propre = t => t && !(t.includes('rimF') && !/uniforms|prev|old|\.call/.test(t));
  const partagee = m => propre(reglage(m)) || !/^Mesh(Phong|Lambert|Basic|Standard)Material$/.test(m.type), IM = ['map', 'normalMap', 'bumpMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'lightMap', 'specularMap', 'envMap'], aImage = m => IM.some(k => m[k] && k !== 'envMap');
  const signe = o => { const m = o.material; return (partagee(m) ? 'u' + m.uuid + Object.keys(o.geometry.attributes).sort().join() : [m.type, reglage(m).length, m.flatShading ? 1 : 0, m.side, m.shininess || 0, m.roughness, m.metalness, m.emissive ? m.emissive.getHex() : 0, m.emissiveIntensity, m.specular ? m.specular.getHex() : 0, m.fog, m.toneMapped, m.alphaTest, m.bumpScale, m.normalScale ? m.normalScale.x : 0, m.envMapIntensity, IM.map(k => (m[k] ? m[k].uuid : '')).join()].join()) + '|' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0); };
  /* une petite empreinte de l'objet : si elle change, il n'est plus immobile */
  const empreinte = R0 => { let h = R0.r.parent === worldGroup ? 1 : 0; const mix = v => { h = (h * 31 + Math.round(v * 1000)) | 0; }; const vus = new Set(); for (const o of R0.L) { for (let p = o; p && !vus.has(p); p = p.parent) { vus.add(p); if (p === worldGroup) break; mix(p.position.x); mix(p.position.y); mix(p.position.z); mix(p.rotation.x); mix(p.rotation.y); mix(p.rotation.z); mix(p.scale.x); mix(p.scale.y); mix(p.visible ? 7 : 3); if (p !== R0.r && !p.parent) mix(99); } const m = o.material; mix(m.id); if (m.color) mix(m.color.getHex()); if (m.emissive) mix(m.emissive.getHex()); mix(m.opacity); mix(o.geometry.id); } return h; };
  const vivant = r => r.userData.isHuman || r.userData.npcName || r.userData.petit || r.userData.vitrine || r.userData.lot35 || r.isPoints || r.isSprite || r.isLight;
  function recolter() {
    B5.L = []; const pris = new Set(); enemies.forEach(e => pris.add(e.g)); oreNodes.forEach(o => pris.add(o.g)); harvest.forEach(o => pris.add(o.g));
    worldGroup.children.forEach(r => { if (pris.has(r) || vivant(r)) return; const L = []; r.traverse(o => { if (o.isMesh && ok(o) && o.material !== K3.VITRE && visible(o, r)) { let v = o; for (; v !== r; v = v.parent) if (vivant(v)) return; L.push(o); } }); if (L.length) { const R0 = {r, L}; R0.h = empreinte(R0); B5.L.push(R0); } });
  }
  const cle = o => { const x = o.matrixWorld.elements[12], z = o.matrixWorld.elements[14]; return Math.floor(x / CASE) + ',' + Math.floor(z / CASE) + '|' + signe(o); };
  const M1 = new THREE.Matrix4(), N1 = new THREE.Matrix3(), P = new V();
  function fusion(E) {
    const m0 = E[0].material, part = partagee(m0), A = part ? Object.keys(E[0].geometry.attributes) : aImage(m0) ? ['position', 'normal', 'uv'] : ['position', 'normal'], T3 = {position: 3, normal: 3, uv: 2}, nv = E.reduce((n, o) => n + o.geometry.attributes.position.count, 0), out = {}, I = new Uint32Array(E.reduce((n, o) => n + (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count), 0)); A.forEach(a => { out[a] = new Float32Array(nv * (T3[a] || E[0].geometry.attributes[a].itemSize)); }); if (!part) out.color = new Float32Array(nv * 3);
    let b = 0, k = 0; const inv = new THREE.Matrix4().copy(worldGroup.matrixWorld).invert();
    for (const o of E) { const g = o.geometry, n = g.attributes.position.count; M1.multiplyMatrices(inv, o.matrixWorld); N1.getNormalMatrix(M1); const flip = M1.determinant() < 0;
      for (const a of A) { const t = g.attributes[a], D = out[a]; if (!t) continue; const s = t.itemSize; if (a === 'position') for (let i = 0; i < n; i++) { P.fromBufferAttribute(t, i).applyMatrix4(M1); D[(b + i) * 3] = P.x; D[(b + i) * 3 + 1] = P.y; D[(b + i) * 3 + 2] = P.z; } else if (a === 'normal') for (let i = 0; i < n; i++) { P.fromBufferAttribute(t, i).applyMatrix3(N1).normalize(); D[(b + i) * 3] = P.x; D[(b + i) * 3 + 1] = P.y; D[(b + i) * 3 + 2] = P.z; } else for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) { const f = c === 0 ? t.getX(i) : c === 1 ? t.getY(i) : c === 2 ? t.getZ(i) : t.getW(i); D[(b + i) * s + c] = f; } }
      if (!part) { const c = o.material.color, v = o.material.vertexColors && g.attributes.color; for (let i = 0; i < n; i++) { out.color[(b + i) * 3] = c.r * (v ? v.getX(i) : 1); out.color[(b + i) * 3 + 1] = c.g * (v ? v.getY(i) : 1); out.color[(b + i) * 3 + 2] = c.b * (v ? v.getZ(i) : 1); } }
      const q = g.index; const m = q ? q.count : n; for (let i = 0; i < m; i += 3) { const x = q ? q.getX(i) : i, y = q ? q.getX(i + 1) : i + 1, z = q ? q.getX(i + 2) : i + 2; I[k++] = b + x; I[k++] = b + (flip ? z : y); I[k++] = b + (flip ? y : z); } b += n; }
    const g = new THREE.BufferGeometry(); for (const a in out) g.setAttribute(a, new THREE.BufferAttribute(out[a], T3[a] || (part ? E[0].geometry.attributes[a].itemSize : 3))); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere();
    let m = m0; if (!part) { m = m0.clone(); if (reglage(m0)) m.onBeforeCompile = m0.onBeforeCompile; m.color.set(0xffffff); m.vertexColors = true; m.userData = {lot35: 1}; }
    const e = new THREE.Mesh(g, m); e.castShadow = E[0].castShadow; e.receiveShadow = E[0].receiveShadow; e.matrixAutoUpdate = false; e.userData.lot35 = e.userData.noRelief = true; e.userData.k130 = {dx: 0, dz: 0}; e.raycast = () => {}; return e;
  }
  const libere = lot => { lot.E.forEach(o => o.layers.set(0)); worldGroup.remove(lot.m); lot.m.geometry.dispose(); if (lot.m.material.userData.lot35) lot.m.material.dispose(); B5.lots.delete(lot); };
  /* des morceaux de taille raisonnable, construits un par image : pas de saccade, même quand un objet bouge et qu'il faut refaire son morceau */
  function couper(E) { const L = []; let q = null, nb = 0; for (const o of E) { const v = o.geometry.attributes.position.count; if (v > MAXI) continue; if (!q || nb + v > MAXI) { q = []; nb = 0; L.push(q); } q.push(o); nb += v; } B5.file.push(...L.filter(x => x.length > 1)); }
  function grouper() { worldGroup.updateMatrixWorld(true); const T = new Map(); B5.L.forEach(R0 => { if (!R0.non) R0.L.forEach(o => { const c = cle(o); B5.de.set(o, R0); if (!T.has(c)) T.set(c, []); T.get(c).push(o); }); }); T.forEach(couper); }
  function unMorceau() { const E = B5.file.shift().filter(o => !B5.de.get(o).non); if (E.length < 2) return; worldGroup.updateMatrixWorld(true); const m = fusion(E); worldGroup.add(m); E.forEach(o => o.layers.set(COUCHE)); B5.lots.add({E, m}); }
  function surveiller() { let n = 0; for (const R0 of B5.L) { if (R0.non || empreinte(R0) === R0.h) continue; R0.non = true; n++; } if (!n) return; B5.refaits += n; [...B5.lots].forEach(l => { if (l.E.some(o => B5.de.get(o).non)) { libere(l); B5.file.push(l.E); } }); }
  /* clics et visée : les objets regroupés répondent toujours */
  { const R1 = THREE.Raycaster.prototype; ['intersectObject', 'intersectObjects'].forEach(f => { const o = R1[f]; R1[f] = function () { this.layers.enable(COUCHE); return o.apply(this, arguments); }; }); }
  const permis35 = () => W && W.baseIsle && !W.interior && !voyage && !(window.K3D.sansLots);
  HOOK.world.push(() => { B5.wg = null; B5.L = []; B5.lots.clear(); B5.file = []; B5.de.clear(); if (permis35()) { B5.wg = worldGroup; B5.t = 2.6; B5.etat = 0; } });
  HOOK.tick.push(dt => {
    if (!B5.wg || B5.wg !== worldGroup || voyage) return; B5.t -= dt; try {
      if (B5.file.length) { const t0 = performance.now(); do unMorceau(); while (B5.file.length && performance.now() - t0 < 2); return; } if (B5.t > 0) return;
      if (B5.etat === 0) { recolter(); B5.etat = 1; B5.t = 2; } /* on regarde deux secondes ce qui bouge… */
      else if (B5.etat === 1) { B5.L.forEach(R0 => { if (empreinte(R0) !== R0.h) R0.non = true; }); grouper(); B5.etat = 2; B5.t = 0.5; } /* …et on regroupe le reste */
      else { surveiller(); B5.t = 0.4; }
    } catch (e) { console.warn('décor regroupé', e); [...B5.lots].forEach(libere); B5.file = []; B5.wg = null; }
  });

  /* habitants loin : sans leurs tout petits détails (yeux, boutons, doigts…), qu'on ne voit pas de là */
  let th = 0; HOOK.tick.push(dt => { th -= dt; if (th > 0 || !worldGroup) return; th = 0.5; if (document.body.classList.contains('duo137')) return;
    for (const r of worldGroup.children) { if (!(r.userData.isHuman && r.userData.npcName)) continue; const loin = Math.hypot(r.position.x - player.pos.x, r.position.z - player.pos.z) > 30, u = r.userData; if (!!u.loin221 === loin) continue; u.loin221 = loin; if (loin) { u.fins = []; r.traverse(o => { if (!o.isMesh || !o.visible || !o.geometry) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.userData.trait || o.geometry.boundingSphere.radius * Math.abs(o.scale.x) < 0.15) { o.visible = false; u.fins.push(o); } }); } else { (u.fins || []).forEach(o => { o.visible = true; }); u.fins = null; } } });

  /* ================= 36. les monstres de l'île où l'on va sont construits pendant la traversée ================= */
  const F6 = {file: [], faits: new Set(), t: 0, vus: ''}; const depose = g => g.traverse(o => { if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared) && !K3.Kit) o.geometry.dispose(); });
  function preparer(id) { const w = WORLDS[id]; if (!w || w.interior) return; const L = [...new Set([...(w.enemies || []), ...Object.keys(w.extra || {}), w.tame, w.boss].filter(k => k && ENEMIES[k] && k !== 'dragon_ancien'))]; L.forEach(k => { if (!F6.faits.has(k) && !F6.file.includes(k)) F6.file.push(k); }); }
  function suivant() { const k = F6.file.shift(); if (!k) return; F6.faits.add(k); try { const c = makeCreature(ENEMIES[k]); depose(c.g); } catch (e) { console.warn('préparer', k, e); } if (F6.file.length) setTimeout(suivant, voyage ? 90 : 220); else F6.on = false; }
  const lancer = () => { if (F6.on || !F6.file.length) return; F6.on = true; setTimeout(suivant, 120); };
  HOOK.travel.push(id => { preparer(id); lancer(); });
  /* un portail tout près : on prépare déjà ce qu'il y a derrière */
  HOOK.tick.push(dt => { F6.t -= dt; if (F6.t > 0 || voyage) return; F6.t = 0.7; const p = portals.find(q => !q.locked && WORLDS[q.target] && Math.hypot(q.pos.x - player.pos.x, q.pos.z - player.pos.z) < 7); if (p) { preparer(p.target); lancer(); } });
  K.tests.vitesse221 = () => ({B5, lots: B5.lots.size, regroupes: [...B5.lots].reduce((n, l) => n + l.E.length, 0), mobiles: B5.L.filter(R0 => R0.non).map(R0 => R0.r.userData.nd || R0.r.type + ':' + R0.L.length), refaits: B5.refaits, prepares: [...F6.faits], reste: F6.file.length});
})();
