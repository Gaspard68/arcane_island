/* ===== Liste 8 (étape 2) : parties qui se replient, photos de monstres dans les fenêtres, boutons et cases qui disent leur nom ===== */
(() => {
  'use strict';
  const css = document.createElement('style');
  css.textContent = '.fold225{display:block}.fold225>summary{cursor:pointer;min-height:32px;display:flex;align-items:center;gap:8px;list-style:none;font-weight:700}.fold225>summary::-webkit-details-marker{display:none}'
    + '.fold225>summary::before{content:"▸";flex:none;font-size:18px;width:16px;text-align:center}.fold225[open]>summary::before{content:"▾"}.fold225[open]>summary{margin-bottom:6px}'
    + '.mp225{width:100%;aspect-ratio:1;object-fit:contain;display:block}.mp225:not([src]){visibility:hidden}'
    + '.mg225{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}'
    + '.mg225>button,.mg225>span{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:2px;padding:4px;font-size:13px;line-height:1.15;text-align:center;white-space:normal;overflow-wrap:anywhere;min-width:0;height:auto}'
    + '.mg225>span,.mg225>button.no{color:var(--ink);font-family:inherit;border:2px solid var(--ink);border-radius:10px;font-weight:600}.mg225>button.no{cursor:pointer}.mg225 .no .mp225{filter:brightness(0) opacity(.35)}';
  document.head.appendChild(css);

  /* une partie qui s'ouvre et se ferme ; le choix est gardé jusqu'à ce que tu quittes le jeu */
  const OPEN = new Map();
  K2.fold = (id, title, body, open) => `<details class="item fold225" data-fold="${esc(id)}"${(OPEN.has(id) ? OPEN.get(id) : open) ? ' open' : ''}><summary>${title}</summary>${body}</details>`;
  document.addEventListener('toggle', e => { const d = e.target; if (!d || !d.dataset || !d.dataset.fold || !d.isConnected) return; OPEN.set(d.dataset.fold, d.open); if (d.open) photos(); }, true);

  /* photos des monstres : deux à la fois, d'abord celles qu'on voit */
  K2.monPic = k => `<img class="mp225" data-mp="${esc(k)}" alt=""${BESTI.img[k] ? ` src="${BESTI.img[k]}"` : ''}>`;
  const fail = {}; let busy = false;
  function photos() { if (!busy) { busy = true; setTimeout(step, 30); } }
  function step() {
    const pb = document.getElementById('panelBody');
    const imgs = panelOpen && pb ? [...pb.querySelectorAll('img[data-mp]:not([src])')].filter(i => i.offsetParent && !(fail[i.dataset.mp] > 2)) : [];
    if (!imgs.length) { busy = false; return; }
    const b = pb.getBoundingClientRect(), near = imgs.map(i => ({i, r: i.getBoundingClientRect()})).filter(o => o.r.bottom > b.top - 200 && o.r.top < b.bottom + 200);
    let n = 0;
    for (const {i} of near) {
      const k = i.dataset.mp, sp = ANIMAL_MODELS[k]; if (n >= 2) break;
      if (sp && !BESTI.img[k] && THREE.GLTFLoader && THREE.SkeletonUtils && !GLTF.cache[sp.f] && !GLTF.failed[sp.f]) { gltfGet(sp.f, () => {}); continue; }
      try { i.src = BESTI.img[k] || bestiShot(k); } catch (e) { fail[k] = (fail[k] || 0) + 1; } n++;
    }
    setTimeout(step, near.length ? 40 : 250);
  }

  /* les familles d'animaux, pour ranger les longues listes */
  const FAM = [['quad', __t('🐾 Animaux à quatre pattes')], ['bird', __t('🐦 Oiseaux et petites ailes')], ['dragon', __t('🐉 Dragons')], ['dino', __t('🦖 Dinosaures')], ['fish', __t('🐟 Poissons')], ['ray', __t('🛸 Raies et objets volants')], ['octo', __t('🐙 Pieuvres')], ['jelly', __t('🪼 Méduses et esprits')],
    ['frog', __t('🐸 Grenouilles')], ['worm', __t('🐍 Serpents et vers')], ['beetle', __t('🐞 Insectes et carapaces')], ['scorpion', __t('🦂 Scorpions et araignées')], ['blob', __t('💧 Slimes et tout mous')], ['mush', __t('🍄 Champignons')], ['tree', __t('🌳 Arbres')], ['ghost', __t('👻 Fantômes')], ['twister', __t('🌪️ Tornades')], ['cube', __t('🧊 Cubes et machines')], ['spiky', __t('🌵 Piquants')], ['humanoid', __t('🧍 Personnages')]];
  K2.photos = photos;
  K2.families = keys => { const by = {}; keys.forEach(k => { const s = (ENEMIES[k] || {}).shape; (by[FAM.some(f => f[0] === s) ? s : 'autre'] = by[FAM.some(f => f[0] === s) ? s : 'autre'] || []).push(k); }); return FAM.concat([['autre', __t('❔ Autres')]]).filter(f => by[f[0]]).map(f => ({id: f[0], name: f[1], keys: by[f[0]]})); };

  /* chaque bouton et chaque case a un nom pour les lecteurs d'écran : son étiquette, sinon le titre écrit juste au-dessus */
  const ICON = {'+': __t('Ajouter'), '−': __t('Enlever'), '-': __t('Enlever'), '✕': __t('Fermer'), '×': __t('Fermer'), '✖': __t('Fermer'), '◀': __t('Avant'), '←': __t('Avant'), '▶': __t('Après'), '→': __t('Après'), '📊': __t('Voir la courbe'), '🗑️': __t('Supprimer'), '✏️': __t('Modifier'), '🔍': __t('Chercher'), '🔄': __t('Recharger')};
  function nameAll(root) {
    root.querySelectorAll('button,input,select,textarea').forEach(e => {
      if (e.type === 'hidden' || e.title || e.placeholder || e.hasAttribute('aria-label') || e.hasAttribute('aria-labelledby') || (e.labels && e.labels.length)) return;
      const txt = e.tagName === 'BUTTON' ? e.textContent.trim() : ''; if (/[\p{L}\d]/u.test(txt)) return;
      const box = e.closest('.item'), t = box && box.querySelector('b,summary,h3'), what = (t ? t.textContent : (document.getElementById('panelTitle') || {}).textContent || '').trim().slice(0, 80);
      const n = [ICON[txt] || '', what].filter(Boolean).join(' : '); if (!n) return; e.setAttribute('aria-label', n); if (txt) e.title = n;
    });
  }
  const rp0 = window.renderPanel;
  window.renderPanel = function () { const r = rp0.apply(this, arguments); try { const pb = document.getElementById('panelBody'); if (pb && panelOpen) { nameAll(pb); if (pb.querySelector('img[data-mp]')) photos(); } } catch (e) { console.warn('z225', e); } return r; };
})();
