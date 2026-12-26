/* 2.238 : dans une maison (la tienne, celle d'un ami ou d'un PNJ), la mini-carte et la grande carte montrent
   l'intérieur vu du dessus : murs, sol, meubles, portes, et toi. Le plan est calculé une fois par pièce. */
(() => {
  'use strict';
  const PL = {wg: null, items: [], b: null};
  const hex = c => '#' + c.getHexString();
  const bx = new THREE.Box3();
  function plan() {
    if (PL.wg === worldGroup && PL.items.length) return PL;
    worldGroup.updateMatrixWorld(true);
    const items = [];
    worldGroup.traverse(o => {
      if (!o.isMesh || !o.visible || !o.material || Array.isArray(o.material) || !o.material.color) return;
      let p = o; while (p && p !== worldGroup) { if (!p.visible || (p.userData && (p.userData.remote || p.userData.isHuman))) return; p = p.parent; }
      if (o.material.opacity != null && o.material.opacity < 0.35) return;
      bx.setFromObject(o); if (bx.isEmpty()) return;
      const w = bx.max.x - bx.min.x, d = bx.max.z - bx.min.z;
      if (bx.min.y > 2.4 || w * d > 900 || w > 60 || d > 60) return; // plafond, lampes suspendues, ciel
      if (Math.hypot((bx.min.x + bx.max.x) / 2, (bx.min.z + bx.max.z) / 2) > 40) return;
      items.push({x0: bx.min.x, z0: bx.min.z, x1: bx.max.x, z1: bx.max.z, top: bx.max.y, col: hex(o.material.color)});
    });
    items.sort((a, b) => a.top - b.top);
    const b = {x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity};
    items.forEach(it => { b.x0 = Math.min(b.x0, it.x0); b.z0 = Math.min(b.z0, it.z0); b.x1 = Math.max(b.x1, it.x1); b.z1 = Math.max(b.z1, it.z1); });
    if (!isFinite(b.x0)) { const r = (W && W.R) || 7; Object.assign(b, {x0: -r, z0: -r, x1: r, z1: r}); }
    PL.wg = worldGroup; PL.items = items; PL.b = b;
    return PL;
  }
  function drawInterior(c, s, big) {
    const P = plan(), b = P.b, u = big ? Math.max(1.4, s / 260) : 1;
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, span = Math.max(b.x1 - b.x0, b.z1 - b.z0, 4);
    const k = (s - (big ? 30 : 40)) / span, P2 = (x, z) => [s / 2 + (x - cx) * k, s / 2 + (z - cz) * k];
    c.clearRect(0, 0, s, s);
    c.save();
    if (!big) { c.beginPath(); c.arc(s / 2, s / 2, s / 2, 0, 7); c.clip(); }
    c.fillStyle = '#1d2340'; c.fillRect(0, 0, s, s);
    P.items.forEach(it => {
      const [x0, y0] = P2(it.x0, it.z0), [x1, y1] = P2(it.x1, it.z1);
      c.fillStyle = it.col; c.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
      if (it.top > 0.25) { c.strokeStyle = 'rgba(29,35,64,.55)'; c.lineWidth = 1; c.strokeRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)); }
    });
    /* portes et objets à utiliser */
    (interactables || []).forEach(it => {
      const p = it.pos; if (!p || Math.hypot(p.x - cx, p.z - cz) > span) return; const [x, y] = P2(p.x, p.z);
      c.fillStyle = '#ffd84a'; c.strokeStyle = '#1d2340'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 2.6 * u, 0, 7); c.fill(); c.stroke();
    });
    /* autres joueurs */
    if (typeof MP !== 'undefined' && MP.remotes) MP.remotes.forEach(R => { if (!R.root || !R.root.parent) return; const [x, y] = P2(R.root.position.x, R.root.position.z); c.fillStyle = '#7ee0a1'; c.strokeStyle = '#1d2340'; c.beginPath(); c.arc(x, y, 3.5 * u, 0, 7); c.fill(); c.stroke(); });
    const [px, py] = P2(player.pos.x, player.pos.z);
    c.translate(px, py); c.scale(u, u); c.rotate(-player.rot + Math.PI); c.fillStyle = '#fff'; c.strokeStyle = '#1d2340'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -6); c.lineTo(5, 5); c.lineTo(-5, 5); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }
  if (typeof drawMap === 'function') {
    const dm0 = drawMap;
    drawMap = function (c, s, big) {
      if (!(W && W.interior) || W.interior === 'mine' || !worldGroup) /* la Grande mine est une vraie grotte, pas une pièce : carte normale */ return dm0.apply(this, arguments);
      try { drawInterior(c, s, big); } catch (e) { return dm0.apply(this, arguments); }
    };
  }
  /* un meuble posé ou enlevé : le plan est recalculé */
  window.m133replan = () => { PL.wg = null; };
  HOOK.world.push(() => { PL.wg = null; setTimeout(() => { PL.wg = null; }, 400); });
})();
