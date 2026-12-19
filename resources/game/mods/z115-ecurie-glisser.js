/* ===== Module 115 : 🐴 Écurie : glisser une monture vers une autre case (2.205)
   On appuie sur une monture, on la fait glisser (souris ou doigt) et on la lâche sur une case :
   - case vide : la monture y va (dans cette boîte) ;
   - case déjà prise : les deux montures échangent leur place.
   Un simple clic (sans glisser) choisit toujours la monture, comme avant. ===== */
(() => {
  'use strict';
  let D = null, block = false;
  const slotAt = (x, y) => { const el = document.elementFromPoint(x, y); const s = el && el.closest && el.closest('#panelBody .mslot[data-bi]'); return s || null; };
  const clearDrop = () => document.querySelectorAll('#panelBody .mslot.drop').forEach(s => s.classList.remove('drop'));

  /* déplacer la monture (bi, i) vers la case (tb, ti) : échange si la case est prise */
  window.stableMove = (bi, i, tb, ti) => {
    if (!S || !S.boxes || bi === tb && i === ti) return false;
    const n = typeof boxCount === 'function' ? boxCount() : S.boxes.length;
    if (tb < 0 || tb >= n || bi < 0 || bi >= n) return false;
    const A = S.boxes[bi], B = S.boxes[tb], m = A && A[i]; if (!m || !B) return false;
    const o = B[ti];
    if (o) { A[i] = o; B[ti] = m; toast(`🔄 ${mountNm(m)} ↔ ${mountNm(o)}`, '#7ee0a1'); }
    else if (bi === tb) { A.splice(i, 1); A.push(m); } // case vide de la même boîte : elle passe à la fin
    else { if (B.length >= 6) return false; A.splice(i, 1); B.push(m); toast(`📦 ${mountNm(m)} → boîte ${tb + 1}`, '#7ee0a1'); }
    persist(); return true;
  };

  document.addEventListener('pointerdown', e => {
    if (panelOpen !== 'stable' || e.button > 0) return;
    const s = e.target.closest && e.target.closest('#panelBody .mslot.full[data-bi]'); if (!s || s.disabled) return;
    D = {s, x: e.clientX, y: e.clientY, bi: +s.dataset.bi, i: +s.dataset.i, on: false, id: e.pointerId};
  });
  document.addEventListener('pointermove', e => {
    if (!D || e.pointerId !== D.id) return;
    if (!D.on) {
      if (Math.hypot(e.clientX - D.x, e.clientY - D.y) < 8) return;
      D.on = true; const r = D.s.getBoundingClientRect(), g = D.s.cloneNode(true); g.id = 'mslotGhost'; g.style.width = r.width + 'px'; g.style.height = r.height + 'px'; document.body.appendChild(g); D.g = g; D.s.classList.add('dragging');
    }
    e.preventDefault();
    D.g.style.left = e.clientX + 'px'; D.g.style.top = e.clientY + 'px';
    clearDrop(); const t = slotAt(e.clientX, e.clientY); if (t && t !== D.s) t.classList.add('drop');
    // près du haut ou du bas de la fenêtre : on fait défiler les boîtes
    const pb = $('#panelBody'); if (pb) { const r = pb.getBoundingClientRect(); D.scroll = e.clientY < r.top + 50 ? -12 : e.clientY > r.bottom - 50 ? 12 : 0; if (D.scroll && !D.timer) { let last = performance.now(); D.timer = setInterval(() => { const now = performance.now(), dt = Math.min(500, now - last); last = now; if (D && D.scroll) pb.scrollTop += D.scroll * dt / 30; }, 30); } } // vitesse réglée sur le temps, même si le jeu rame
  }, {passive: false});
  const end = e => {
    if (!D || e.pointerId !== D.id) return; const d = D; D = null; clearInterval(d.timer);
    if (!d.on) return;
    if (d.g) d.g.remove(); d.s.classList.remove('dragging'); clearDrop();
    block = true; setTimeout(() => { block = false; }, 0); // pas de « choisir la monture » à la fin d'un glisser
    const t = e.type === 'pointerup' ? slotAt(e.clientX, e.clientY) : null;
    if (t && t !== d.s && stableMove(d.bi, d.i, +t.dataset.bi, +t.dataset.i)) { sfx('click', 0.05); const pb = $('#panelBody'), sc = pb ? pb.scrollTop : 0; renderPanel(); if (pb) pb.scrollTop = sc; }
  };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  document.addEventListener('click', e => { if (block) { e.stopPropagation(); e.preventDefault(); block = false; } }, true);
})();
