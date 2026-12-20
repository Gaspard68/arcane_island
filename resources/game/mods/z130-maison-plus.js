/* ===== Module 130 : une maison plus grande et vraiment utile =====
   - les pièces de ta maison (salon, cuisine, chambre…) sont 1,5 fois plus grandes : quand une pièce se charge, les murs et le sol
     s'allongent et les meubles s'écartent (ils gardent leur taille) ;
   - chaque étape construite au chantier donne un bonus pour toujours (vie, mana, expérience, argent, vitesse) ;
   - chez toi, tu te reposes : la vie et le mana remontent vite. */
(() => {
  'use strict';

  const K = typeof HOUSE_K === 'number' ? HOUSE_K : 1.5;
  const mine = () => !!(W && W.interior === 'chez_moi');

  /* toutes les pièces de la maison (et les étages) sont plus grandes : on peut aller plus loin */
  Object.values(WORLDS).forEach(w => { if (w && w.interior === 'chez_moi' && !w.k130) { w.R = Math.round(w.R * K * 10 - 4) / 10; w.k130 = 1; } });

  /* une pièce vient d'être construite : on l'agrandit (pendant 2 secondes, pour attraper aussi ce que les autres modules ajoutent) */
  const STRETCH = 4.5;
  function fit(o) {
    if (!o || !o.userData || o.userData.k130) return;
    o.userData.k130 = 1;
    o.position.x *= K; o.position.z *= K;
    if (o.userData.ghost) { o.children.forEach(fit); return; } // pièce d'à côté (grisée) : on agrandit aussi ce qu'elle contient
    if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox; if (!bb) return;
    const sx = (bb.max.x - bb.min.x) * Math.abs(o.scale.x), sy = (bb.max.y - bb.min.y) * Math.abs(o.scale.y), sz = (bb.max.z - bb.min.z) * Math.abs(o.scale.z);
    const flat = sy < 0.12 && o.position.y < 0.15; // sol, carrelage, lattes, tapis : ils couvrent toute la pièce
    const turned = Math.abs(Math.sin(o.rotation.y)) > 0.5;
    if (flat) { o.scale.x *= K; o.scale.z *= K; return; }
    if ((turned ? sz : sx) >= STRETCH) o.scale.x *= K; // murs, poutres
    if ((turned ? sx : sz) >= STRETCH) o.scale.z *= K;
  }
  const tagged = new WeakSet();
  const fitList = (arr, f) => { if (Array.isArray(arr)) arr.forEach(e => { if (e && typeof e === 'object' && !tagged.has(e)) { tagged.add(e); f(e); } }); };
  let inst = null, t0 = 0, lastId = null;
  function sweep() {
    worldGroup.children.forEach(fit);
    fitList(typeof interactables !== 'undefined' ? interactables : null, e => { if (e.pos) { e.pos.x *= K; e.pos.z *= K; } });
    fitList(typeof colliders !== 'undefined' ? colliders : null, e => { if (typeof e.x === 'number') { e.x *= K; e.z *= K; } });
    fitList(typeof mapStructs !== 'undefined' ? mapStructs : null, e => { if (typeof e.x === 'number') { e.x *= K; e.z *= K; } });
  }
  HOOK.world.push(() => { if (mine() && typeof worldGroup !== 'undefined' && worldGroup) { inst = worldGroup; t0 = performance.now(); sweep(); } });
  HOOK.tick.push(() => {
    if (!mine() || typeof worldGroup === 'undefined' || !worldGroup) { inst = null; lastId = typeof worldId !== 'undefined' ? worldId : null; return; }
    /* on vient d'arriver dans cette pièce (pas une simple reconstruction) : la place où l'on arrive s'écarte aussi */
    if (lastId !== worldId) { lastId = worldId; if (player && player.pos) { player.pos.x *= K; player.pos.z *= K; } }
    if (inst !== worldGroup) { inst = worldGroup; t0 = performance.now(); }
    if (performance.now() - t0 < 2000) sweep();
  });

  /* ---------- un vrai intérêt à construire la maison : un bonus pour chaque étape, pour toujours ---------- */
  const BONUS = {
    fond: {hp: 0.05, t: '+5 % de vie max'},
    murs: {hp: 0.05, t: '+5 % de vie max'},
    toit: {mana: 0.1, t: '+10 % de mana max'},
    porte: {mana: 0.1, t: '+10 % de mana max'},
    chem: {xp: 0.1, t: '+10 % d’expérience'},
    etage: {gold: 0.1, t: '+10 % d’argent'},
    balcon: {speed: 0.05, t: '+5 % de vitesse'},
    jardin: {xp: 0.1, gold: 0.1, t: '+10 % d’expérience et d’argent'}
  };
  const built = () => (S && S.house ? Object.keys(BONUS).filter(k => S.house[k]) : []);
  const sum = k => built().reduce((a, id) => a + (BONUS[id][k] || 0), 0);
  HOOK.maxHp.push(() => 1 + sum('hp'));
  HOOK.maxMana.push(() => 1 + sum('mana'));
  HOOK.xp.push(() => 1 + sum('xp'));
  HOOK.gold.push(() => 1 + sum('gold'));
  HOOK.speed.push(() => 1 + sum('speed'));
  /* le bonus s'affiche sur chaque étape du chantier */
  try { HOUSE_PARTS.forEach(p => { const b = BONUS[p.id]; if (b) p.bonus = (p.bonus ? p.bonus + ' · ' : '') + __t('Bonus pour toujours : ') + __t(b.t); }); } catch (e) { void e; }

  function summary() {
    const L = built();
    const tot = [['hp', 'vie max'], ['mana', 'mana max'], ['xp', 'expérience'], ['gold', 'argent'], ['speed', 'vitesse']].filter(([k]) => sum(k) > 0).map(([k, n]) => `+${Math.round(sum(k) * 100)} % ${__t(n)}`);
    return `<div class="item" style="background:#eefaf2;border-width:3px"><b>🏠 ${__t('Bonus de ta maison')} (${L.length} / ${Object.keys(BONUS).length})</b>`
      + `<small>${tot.length ? tot.join(' · ') : __t('Construis la première étape pour gagner ton premier bonus.')}</small>`
      + `<small>${__t('Chaque étape construite donne un bonus pour toujours, partout dans le jeu. Chez toi, tu te reposes : ta vie et ton mana remontent vite (plus vite avec la cheminée).')}</small></div>`;
  }
  const rp0 = window.renderPanel;
  window.renderPanel = function () {
    const r = rp0.apply(this, arguments);
    try { if (panelOpen === 'build' && S) { const body = document.getElementById('panelBody'); if (body && !document.getElementById('h130sum')) { const d = document.createElement('div'); d.id = 'h130sum'; d.innerHTML = summary(); body.insertBefore(d, body.children[1] || null); } } } catch (e) { void e; }
    return r;
  };

  /* chez toi, on se repose : +4 % de vie et de mana par seconde (+8 % avec la cheminée) */
  let rest = 0;
  HOOK.tick.push(dt => {
    if (!S || !mine() || (typeof MP !== 'undefined' && MP.visit)) return;
    rest += dt; if (rest < 1) return; rest = 0;
    const k = S.house && S.house.chem ? 0.08 : 0.04;
    try { if (S.hp < maxHp()) S.hp = Math.min(maxHp(), S.hp + maxHp() * k); if (S.mana < maxMana()) S.mana = Math.min(maxMana(), S.mana + maxMana() * k); } catch (e) { void e; }
  });

  window.h130 = {sum, built, K};
  HELP_EXTRA.push(`<div class="item"><b>🏠 ${__t('Bonus de la maison')}</b><small>${__t('Chaque étape construite au chantier de la Base donne un bonus pour toujours : fondations et murs +5 % de vie max chacun, toit et porte +10 % de mana max chacun, cheminée +10 % d’expérience, étage +10 % d’argent, balcon +5 % de vitesse, jardin +10 % d’expérience et d’argent. Chez toi, ta vie et ton mana remontent vite (plus vite avec la cheminée). Les pièces sont grandes : place pour tous tes meubles.')}</small></div>`);
})();
