/* ===== Module 223 : la tenue s'accorde à l'armure portée =====
   Le casque change le chapeau de la tenue ; le plastron, le haut, les manches et les gants ; les jambières, le pantalon ; les bottes, le bas des jambes.
   La couleur vient du minerai de la pièce, ou de la teinture choisie, et le tissu en prend aussi l'aspect (mat, brillant, lumineux).
   Sans armure à cet endroit, la tenue garde ses couleurs. Les autres joueurs le voient aussi. */
(() => {
  'use strict';
  const PEAU = 0xf5c99b, OR = 0xffc933, C = new THREE.Color(), O = new THREE.Color(), T = window.TEINTES || {};
  /* aspect du tissu : brillance, force du reflet, lueur */
  const ASPECT = {pierre: [4, 0.05, 0], fer: [70, 0.55, 0], cristalmine: [120, 0.9, 0.22], mithril: [100, 0.8, 0.12], ambre: [90, 0.6, 0.16]}, AUTRE = [70, 0.5, 0.05];
  let copie = false; /* pendant qu'on dessine un autre joueur, ma teinture ne compte pas */

  /* ---------- à chaque changement de tenue : noter les vraies couleurs de chaque morceau ---------- */
  const noter = (m, z) => { const q = m.material; m.userData.tenue = {z, c: q.color.getHex(), s: q.shininess, p: q.specular ? q.specular.getHex() : 0x111111, e: q.emissive ? q.emissive.getHex() : 0}; };
  /* barbe, cache-œil, lunettes : devant le visage et plus étroits que lui */
  const visage = m => { const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); return m.position.z > 0.33 && m.position.y < 0.2 && (g.boundingBox.max.x - g.boundingBox.min.x) * m.scale.x < 0.62; };
  function releve() {
    const peau = PP.head.material.color.getHex(), nue = m => { const c = m.material.color.getHex(); return c === peau || c === PEAU; }, cheveux = PP.hair ? PP.hair.material.color.getHex() : -1;
    [[[PP.torso], 'plastron'], [PP.arms, 'plastron'], [PP.fists, 'plastron'], [PP.legs, 'jambieres']].forEach(([L, z]) => L.forEach(m => { if (nue(m)) delete m.userData.tenue; else noter(m, z); }));
    outfitAcc.forEach(a => {
      let z = null, y = 0; for (let o = a; o && !z; o = o.parent) { if (o === PP.head) z = 'casque'; else if (o === PP.torso || o === P.armL || o === P.armR) z = 'plastron'; else if (o === P.legL || o === P.legR) z = y < -0.45 ? 'bottes' : 'jambieres'; else y += o.position.y; }
      if (z) a.traverse(m => { const q = m.material; if (!m.isMesh || !q || Array.isArray(q) || !q.color || q.isMeshBasicMaterial || q.transparent) return; const c = q.color.getHex(); if (c === OR || c === PEAU || (z === 'casque' && (c === cheveux || visage(m)))) return; noter(m, z); });
    });
  }

  /* ---------- colorer : les morceaux clairs restent plus clairs, les foncés plus foncés ---------- */
  function accorder(g, ar, tein) {
    const arc = [];
    g.traverse(m => {
      const n = m.userData.tenue, q = m.material; if (!n || !q || !q.color) return; const a = ar[n.z];
      if (!a) { q.color.setHex(n.c); q.shininess = n.s; if (q.specular) q.specular.setHex(n.p); if (q.emissive) q.emissive.setHex(n.e); return; }
      const [br, re, lu] = ASPECT[a.m] || AUTRE, t = T[tein]; O.setHex(n.c); const f = 0.42 + 0.62 * (0.3 * O.r + 0.59 * O.g + 0.11 * O.b); C.setHex(t && t[1] != null ? t[1] : FORGE_MATS[a.m].color);
      q.color.copy(C).multiplyScalar(f).lerp(O, 0.1); q.shininess = br; if (q.specular) q.specular.setScalar(re * 0.6); if (q.emissive) q.emissive.copy(C).multiplyScalar(lu * (a.x ? 1.5 : 1));
      if (t && t[1] == null) arc.push([m, f, ['casque', 'plastron', 'jambieres', 'bottes'].indexOf(n.z) * 0.08]);
    });
    return arc;
  }
  const tourne = L => { const h = (performance.now() / 4000) % 1; L.forEach(([m, f, d]) => { m.material.color.setHSL((h + d) % 1, 0.8, 0.5).multiplyScalar(f); if (m.material.emissive) m.material.emissive.setScalar(0); }); };

  /* ---------- mon personnage ---------- */
  const maTeinte = () => { const t = !copie && S && S.teintures; return t && t.armure && t.owned && t.owned[t.armure] && T[t.armure] ? t.armure : ''; };
  let vu = null, arc = [];
  const moi = force => { const t = maTeinte(), s = (armorShown || '') + '|' + t; if (!force && s === vu) return; vu = s; arc = accorder(P.g, armorFromSig(armorShown || ''), t); };
  const ao = applyOutfit; applyOutfit = function (key) { const avant = outfitKey, r = ao.apply(this, arguments); if (key !== avant) try { releve(); moi(true); } catch (e) { console.warn('z223', e); } return r; };
  const al = applyArmorLook; applyArmorLook = function () { const r = al.apply(this, arguments); try { moi(); } catch (e) { console.warn('z223', e); } return r; };
  const mk = mpMakeHero; mpMakeHero = function () { copie = true; try { return mk.apply(this, arguments); } finally { copie = false; moi(true); } };
  HOOK.tick.push(() => { if (!S) return; moi(); if (arc.length) tourne(arc); AUTRES.forEach((L, R) => { if (!R.root || !R.root.parent) AUTRES.delete(R); else tourne(L); }); });

  /* ---------- les autres joueurs : la copie est déjà à la couleur de leur minerai, il reste leur teinture ---------- */
  const AUTRES = new Map(), SIG = new WeakMap();
  HOOK.remote.push((R, p) => {
    if (!R || !R.h) return; const t = T[p.da] ? p.da : '', s = (p.ar || '') + '|' + t + '|' + R.h.g.uuid; if (SIG.get(R) === s) return; SIG.set(R, s);
    const L = accorder(R.h.g, armorFromSig(p.ar || ''), t); if (L.length) AUTRES.set(R, L); else AUTRES.delete(R);
  });
  if (typeof TUTO_EXTRA !== 'undefined') TUTO_EXTRA.push({t: '🛡️ Tenue accordée à l’armure', d: 'Ta tenue prend la couleur de l’armure que tu portes, pièce par pièce : casque, plastron, jambières et bottes. Une teinture d’armure colore aussi la tenue.'});
  try { const k = outfitKey; if (k) { outfitKey = null; applyOutfit(k); } } catch (e) { void e; }
})();
