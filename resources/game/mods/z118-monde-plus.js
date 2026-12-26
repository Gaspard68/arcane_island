/* 2.207 : le monde — points de vue (28), grimper aux arbres (29), volcan sous-marin (30), trous de ver (33), repères sur la carte (34)
   - la grande carte et la mini-carte sont couvertes d'un brouillard sur les îles de combat : il part quand on s'approche, et un point de vue 🔭 enlève tout le brouillard de l'île ;
   - près d'un arbre : « Grimper à l'arbre », on se retrouve en haut (on descend en marchant ou avec « Descendre ») ;
   - sous l'eau, loin de la plage : un volcan sous-marin avec des poissons de lave à attraper (poisson épique) ;
   - de temps en temps, un trou de ver 🌀 s'ouvre près de soi pendant 3 minutes : il emmène sur une île au hasard ;
   - sur la grande carte : « 📍 Repère » puis toucher la carte pour poser un repère (avec un nom), toucher un repère pour l'enlever. */
(() => {
  SAVE_MAPS.push('w118');
  const D = () => { S.w118 = S.w118 || {}; const d = S.w118; d.fog = d.fog || {}; d.vp = d.vp || {}; d.marks = d.marks || {}; d.volc = d.volc || {}; return d; };
  const V = {tree: null, climb: null, vp: null, volc: null, fish: [], hole: null, holeNext: 0, revealT: 0, zoom: null, mark: false};

  /* ---------- brouillard de la carte (28) ---------- */
  const G = 32, fogOn = () => W && !W.interior && !W.hub && !W.arena && !!W.lvl;
  const fogCache = {};
  function fogArr(wid) {
    if (fogCache[wid]) return fogCache[wid];
    const a = new Uint8Array(G * G / 8), s = D().fog[wid];
    if (s) { try { const b = atob(s); for (let i = 0; i < a.length && i < b.length; i++) a[i] = b.charCodeAt(i); } catch (e) { void e; } }
    return (fogCache[wid] = a);
  }
  function fogSave(wid) { const a = fogArr(wid); let s = ''; for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); D().fog[wid] = btoa(s); }
  const fogM = () => shapeMax() + 6;
  const fogHas = (a, i, j) => (a[(j * G + i) >> 3] >> ((j * G + i) & 7)) & 1;
  function reveal(x, z, rad) {
    if (!fogOn()) return false;
    const a = fogArr(worldId), M = fogM(), cs = 2 * M / G; let ch = false;
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      if (fogHas(a, i, j)) continue;
      const cx = -M + (i + 0.5) * cs, cz = -M + (j + 0.5) * cs;
      if (Math.hypot(cx - x, cz - z) <= rad + cs * 0.5) { a[(j * G + i) >> 3] |= 1 << ((j * G + i) & 7); ch = true; }
    }
    if (ch) fogSave(worldId);
    return ch;
  }
  const fogLeft = () => { if (!fogOn()) return 0; const a = fogArr(worldId); let n = 0; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) if (!fogHas(a, i, j)) n++; return n; };

  /* la carte : brouillard, repères, volcan, point de vue */
  const drawMap0 = drawMap;
  drawMap = function (c, s, big) {
    drawMap0(c, s, big);
    try {
      const k = (s / 2 - 6) / Math.max(shapeMax() + 6, W.interior ? 0 : Math.hypot(player.pos.x, player.pos.z) + 4), u = big ? Math.max(1.4, s / 260) : 1;
      const P2 = (x, z) => [s / 2 + x * k, s / 2 + z * k];
      const txt = (x, z, t, col, size) => { const [tx, ty] = P2(x, z); c.font = `700 ${Math.round((size || 12) * (big ? 1 : 0.8))}px Fredoka, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = 'rgba(29,35,64,.9)'; c.strokeText(t, tx, ty); c.fillStyle = col || '#fff'; c.fillText(t, tx, ty); c.textBaseline = 'alphabetic'; };
      if (fogOn()) {
        const a = fogArr(worldId), M = fogM(), cs = 2 * M / G;
        c.save(); c.beginPath(); c.arc(s / 2, s / 2, s / 2, 0, 7); c.clip(); c.fillStyle = 'rgba(28,32,58,.92)'; c.beginPath(); /* un seul tracé : pas de lignes plus sombres entre les cases */
        for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) if (!fogHas(a, i, j)) { const [x0, y0] = P2(-M + i * cs, -M + j * cs); c.rect(x0 - 0.5, y0 - 0.5, cs * k + 1, cs * k + 1); }
        c.fill();
        c.restore();
        /* la flèche du joueur reste au-dessus du brouillard (elle est toujours dans une zone vue) */
      }
      if (V.vp && V.vp.w === worldId) txt(V.vp.x, V.vp.z, '🔭', '#fff', 14);
      if (V.volc && V.volc.w === worldId && D().volc[worldId]) txt(V.volc.x, V.volc.z, '🌋', '#fff', 14);
      if (V.hole && V.hole.w === worldId) txt(V.hole.x, V.hole.z, '🌀', '#fff', 14);
      (D().marks[worldId] || []).forEach(m => { txt(m.x, m.z - 0.001, '📍', '#fff', 15); if (big && m.n) { const [tx, ty] = P2(m.x, m.z); c.font = '700 12px Fredoka, sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(29,35,64,.9)'; c.strokeText(m.n, tx, ty + 18 * u / 1.4); c.fillStyle = '#ffe27a'; c.fillText(m.n, tx, ty + 18 * u / 1.4); } });
    } catch (e) { void e; }
  };

  /* ---------- repères sur la grande carte (34) ---------- */
  function markUi() {
    const head = document.querySelector('#bigMapCard > .row'); if (!head || document.getElementById('m118bar')) return;
    const bar = document.createElement('div'); bar.id = 'm118bar'; bar.className = 'row'; bar.style.cssText = 'gap:6px;align-items:center;flex-wrap:wrap';
    bar.innerHTML = `<input id="m118n" maxlength="18" placeholder="${__t('Nom du repère')}" aria-label="${__t('Nom du repère')}" style="height:34px;width:130px;border:3px solid var(--ink);border-radius:10px;font:inherit;padding:0 8px"><button class="btn alt" id="m118b" type="button">${__t('📍 Repère')}</button>`;
    head.insertBefore(bar, document.getElementById('bigMapX'));
    /* 2.227 : « ❔ Légende » : ce que veut dire chaque marque de la carte */
    const lg = document.createElement('button'); lg.className = 'btn alt'; lg.type = 'button'; lg.id = 'm118lg'; lg.textContent = __t('❔ Légende'); bar.appendChild(lg);
    const box = document.createElement('div'); box.id = 'm118leg'; box.className = 'card'; box.style.cssText = 'display:none;font-size:13px;line-height:1.6;padding:8px 10px;margin-top:6px;max-height:60vh;overflow:auto;min-width:230px';
    box.innerHTML = [
      ['▲', '#fff', __t('Toi (la pointe montre où tu regardes)')], ['●', '#ff3b4e', __t('Monstre (gros point avec son nom : boss)')], ['●', '#3ccf78', __t('Personnage (PNJ)')], ['●', '#3a8dff', __t('Autre joueur')],
      ['■', '#a99bff', __t('Portail (avec le nom du monde)')], ['■', '#ff9a3d', __t('Maison')], ['■', '#a9aec2', __t('Bâtiment, construction')], ['●', '#2f8a3a', __t('Arbre (bois)')], ['●', '#8a8a96', __t('Rocher (pierre)')], ['●', '#ffd84a', __t('Sous la terre : sortie, trésor, objet à utiliser')],
      ['◆', '#ffd84a', __t('Filon de minerai (de sa couleur)')], ['★', '#ffe27a', __t('Mini-jeu caché (vert : déjà fait)')], ['◌', '#ff4d5e', __t('Tornade : zone dangereuse')],
      ['🔭', '', __t('Point de vue : enlève le brouillard')], ['🌋', '', __t('Volcan sous-marin')], ['🌀', '', __t('Trou de ver')], ['📍', '', __t('Ton repère')]
    ].map(([ic, col, t]) => `<div><b style="display:inline-block;width:24px;text-align:center;${col ? `color:${col};-webkit-text-stroke:1px #1d2340` : ''}">${ic}</b> ${esc(t)}</div>`).join('');
    document.getElementById('bigMapC').insertAdjacentElement('afterend', box);
    lg.addEventListener('click', e => { e.stopPropagation(); const on = box.style.display === 'none'; box.style.display = on ? '' : 'none'; lg.classList.toggle('alt', !on); });
    box.addEventListener('click', e => e.stopPropagation());
    const btn = bar.querySelector('#m118b');
    btn.addEventListener('click', e => { e.stopPropagation(); V.mark = !V.mark; btn.classList.toggle('alt', !V.mark); btn.textContent = V.mark ? __t('📍 Touche la carte…') : __t('📍 Repère'); });
    bar.addEventListener('click', e => e.stopPropagation());
    document.getElementById('bigMapC').addEventListener('click', e => {
      if (!V.mark) return; e.stopPropagation(); e.preventDefault();
      const cv = e.currentTarget, rc = cv.getBoundingClientRect(), s = rc.width, k = (s / 2 - 6) / Math.max(shapeMax() + 6, W.interior ? 0 : Math.hypot(player.pos.x, player.pos.z) + 4);
      const x = (e.clientX - rc.left - s / 2) / k, z = (e.clientY - rc.top - s / 2) / k, L = D().marks[worldId] = D().marks[worldId] || [];
      const near = L.findIndex(m => Math.hypot(m.x - x, m.z - z) < 14 / k);
      if (near >= 0) { L.splice(near, 1); toast(__t('📍 Repère enlevé'), '#9fdcff'); }
      else if (L.length >= 20) toast(__t('20 repères au plus sur une île'), '#ff9a8b');
      else { const n = String(document.getElementById('m118n').value || '').replace(/[<>&"'`]/g, '').trim().slice(0, 18); L.push({x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, n}); toast(n ? __tt`📍 Repère « ${n} » posé` : __t('📍 Repère posé'), '#7ee0a1'); }
      if (!L.length) delete D().marks[worldId];
      V.mark = false; btn.classList.add('alt'); btn.textContent = __t('📍 Repère'); drawBigMap();
    }, true);
  }
  const closeBigMap0 = closeBigMap;
  closeBigMap = function () { V.mark = false; const b = document.getElementById('m118b'); if (b) { b.classList.add('alt'); b.textContent = __t('📍 Repère'); } return closeBigMap0(); };

  /* ---------- points de vue (28) ---------- */
  function buildVp(id) {
    V.vp = null; if (!fogOn()) return;
    const a = (strHash('vp:' + id) % 6283) / 1000; let d = R * 0.55, x = Math.cos(a) * d, z = Math.sin(a) * d;
    for (let t = 0; t < 8 && colliders.some(c => c.r && Math.hypot(c.x - x, c.z - z) < c.r + 2); t++) { d -= 2; x = Math.cos(a) * d; z = Math.sin(a) * d; }
    const g = new THREE.Group(), stone = new THREE.MeshLambertMaterial({color: 0x9a948a}), wood = new THREE.MeshLambertMaterial({color: 0x8a5a2b}), brass = new THREE.MeshLambertMaterial({color: 0xd9a63a});
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 2.4, 8), stone); base.position.y = 1.2; g.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.3, 8), stone); top.position.y = 2.55; g.add(top);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 5), wood); leg.position.y = 3.2; g.add(leg);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 1.1, 8), brass); tube.rotation.z = Math.PI / 2.6; tube.position.y = 3.75; g.add(tube);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.45), new THREE.MeshLambertMaterial({color: 0xff5a5f, side: THREE.DoubleSide})); flag.position.set(0.95, 3.6, 0); g.add(flag);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 4), wood); pole.position.set(0.6, 3.1, 0); g.add(pole);
    g.position.set(x, hAt(x, z), z); worldGroup.add(g); colliders.push({x, z, r: 1.4});
    addLabel(g, 4.6, __t('🔭 Point de vue'), 'portal');
    V.vp = {w: id, x, z, g, flag};
    interactables.push({pos: new THREE.Vector3(x, 0, z), r: 3.4, get label() { return D().vp[worldId] ? __t('🔭 Regarder l’île depuis le point de vue') : __t('🔭 Point de vue : regarder l’île (enlève le brouillard de la carte)'); }, action: useVp});
  }
  function useVp() {
    const first = !D().vp[worldId]; D().vp[worldId] = 1; reveal(0, 0, 9999);
    if (V.zoom == null) { V.zoom = camZoom; camZoom = 2.3; setTimeout(() => { if (V.zoom != null) { camZoom = V.zoom; V.zoom = null; } }, 4500); }
    sfx('level', 0.3);
    if (first) { const xp = 20 + ((W.lvl && W.lvl[0]) || 1) * 10; gainXp(xp); toast(__tt`🔭 Toute l’île est maintenant sur ta carte ! +${xp} XP`, '#7ee0a1'); }
    else toast(__t('🔭 Belle vue !'), '#9fdcff');
    const n = Object.keys(D().vp).length; log(__tt`Points de vue découverts : ${n}`, '#9fdcff');
  }

  /* ---------- grimper aux arbres (29) ---------- */
  const treeTop = h => { if (h.top118 == null) { const b = new THREE.Box3().setFromObject(h.obj); h.top118 = Math.max(1.5, b.max.y - 0.35); } return h.top118; };
  function nearTree() {
    let best = null, bd = 1e9;
    for (const h of harvest) { if (h.kind !== 'bois' || h.respawn > 0 || !h.obj || !h.obj.visible || !h.col) continue; const d = Math.hypot(h.pos.x - player.pos.x, h.pos.z - player.pos.z); if (d < h.col.r + 1.4 && d < bd) { bd = d; best = h; } }
    return best;
  }
  function climb(h) {
    if (player.riding || player.swim || (player.jy || 0) < -0.5) { toast(__t('Descends d’abord de ta monture (ou sors de l’eau)'), '#ff9a8b'); return; }
    V.climb = {h, t0: performance.now(), y0: player.jy || 0, x0: player.pos.x, z0: player.pos.z, top: treeTop(h)}; sfx('swing', 0.1);
  }
  function getDown() { const h = V.tree; if (!h) return; delete h.col.top; V.tree = null; player.vy = 3; }

  /* ---------- volcan sous-marin (30) ---------- */
  FISH_DB.poissonlave = {name: __t('Poisson de lave'), rar: 'e', uni: 'volcan118', where: __t('Volcan sous-marin (en plongée, loin de la plage)')};
  function buildVolc() {
    if (!UW.bed || UW.bed.userData.v118 === worldId) return; UW.bed.userData.v118 = worldId;
    const a = (strHash('volc:' + worldId) % 6283) / 1000, d = edgeR(a) + 24, x = Math.cos(a) * d, z = Math.sin(a) * d, y = bedY(x, z);
    const g = new THREE.Group(), rock = new THREE.MeshLambertMaterial({color: 0x3a3230}), lava = new THREE.MeshBasicMaterial({color: 0xff6a1f});
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 6.5, 5.5, 12, 1, true), rock); cone.position.y = 2.75; g.add(cone);
    const crater = new THREE.Mesh(new THREE.CircleGeometry(1.75, 14), lava); crater.rotation.x = -Math.PI / 2; crater.position.y = 5.3; g.add(crater);
    for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6 + (i % 3) * 0.3), rock); const b = i * 1.3; r.position.set(Math.cos(b) * 6, 0.3, Math.sin(b) * 6); g.add(r); }
    const glow = new THREE.PointLight(0xff6a1f, 1.6, 16); glow.position.y = 6; g.add(glow);
    g.position.set(x, y, z); UW.bed.add(g);
    V.volc = {w: worldId, x, z, y, top: y + 5.3, g};
    V.fish.forEach(f => f.g.parent && f.g.parent.remove(f.g)); V.fish = [];
    for (let i = 0; i < 6; i++) { const f = makeFish(0xff5a1f, 0.9); f.traverse(o => { if (o.material && o.material.color && o.material.color.getHex() === 0xff5a1f) o.material = new THREE.MeshBasicMaterial({color: 0xff7a2a}); }); UW.bed.add(f); V.fish.push({g: f, a: i * 1.05, r: 3.5 + (i % 3) * 1.4, h: 6 + (i % 2) * 1.5, sp: 0.5 + (i % 3) * 0.2}); }
  }
  function catchLava() {
    if (V.cd && performance.now() < V.cd) { toast(__t('Les poissons de lave se cachent… réessaie dans quelques secondes'), '#ff9a8b'); return; }
    V.cd = performance.now() + 8000;
    if (Math.random() < 0.45) { toast(__t('🔥 Raté ! Il t’a filé entre les doigts'), '#ff9a8b'); sfx('splash', 0.2); return; }
    FISH.x = player.pos.x; FISH.y = (player.jy || 0) + 1.5; FISH.z = player.pos.z;
    fishCatch('poissonlave', Math.random() < 0.2, Math.random() < 0.03);
  }

  /* ---------- trous de ver (33) ---------- */
  const holeOk = () => W && !W.interior && !W.arena && !W.sanct && running && !SPEC.on;
  function holeDests() { return Object.keys(WORLDS).filter(id => { const w = WORLDS[id]; return id !== worldId && !w.interior && !w.arena && !w.sanct && (w.lvl || w.hub) && S.level >= (w.req || 1); }); }
  function spawnHole(force) {
    if (!holeOk()) return false;
    for (let t = 0; t < 20; t++) {
      const a = Math.random() * Math.PI * 2, d = 7 + Math.random() * 12, x = player.pos.x + Math.cos(a) * d, z = player.pos.z + Math.sin(a) * d;
      if (Math.hypot(x, z) > edgeAt(x, z) - 3 || colliders.some(c => c.r && Math.hypot(c.x - x, c.z - z) < c.r + 1.5)) continue;
      const g = new THREE.Group(), ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.22, 8, 28), new THREE.MeshBasicMaterial({color: 0xb48cff}));
      const disk = new THREE.Mesh(new THREE.CircleGeometry(1.35, 24), new THREE.MeshBasicMaterial({color: 0x1a0b3a, transparent: true, opacity: 0.92, side: THREE.DoubleSide}));
      const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.08, 6, 20, Math.PI * 1.4), new THREE.MeshBasicMaterial({color: 0xe6deff}));
      g.add(ring, disk, swirl); g.position.set(x, hAt(x, z) + 1.9, z); worldGroup.add(g); addLabel(g, 2.2, __t('🌀 Trou de ver'), 'portal');
      V.hole = {w: worldId, x, z, g, swirl, until: performance.now() + 180000}; puff(x, z, 0xb48cff); sfx('open', 0.3);
      toast(__t('🌀 Un trou de ver s’est ouvert près de toi ! Il t’emmène sur une île au hasard (pendant 3 minutes)'), '#c9a8ff');
      return true;
    }
    if (force) toast(__t('Pas de place ici pour un trou de ver'), '#ff9a8b');
    return false;
  }
  function closeHole() { if (V.hole && V.hole.g.parent) V.hole.g.parent.remove(V.hole.g); V.hole = null; }
  function enterHole() {
    const L = holeDests(); if (!L.length) { toast(__t('Le trou de ver ne mène nulle part pour l’instant'), '#ff9a8b'); return; }
    const to = L[Math.floor(Math.random() * L.length)]; closeHole(); V.holeNext = performance.now() + (10 + Math.random() * 10) * 60000;
    travel(to, null, __tt`🌀 Le trou de ver t’emporte vers ${WORLDS[to].name} !`);
  }
  CMDS['/troudever'] = () => { if (!(IS_ADMIN && S.cheats)) { toast(__t('Commande réservée aux admins (mode triche)'), '#ff9a8b'); return; } closeHole(); spawnHole(true); };

  /* ---------- interactions ---------- */
  const findInteract0 = findInteract;
  findInteract = function () {
    if (V.climb) return {label: __t('🌳 Tu grimpes…'), action: () => {}};
    if (V.tree) return {label: __t('🌳 Descendre de l’arbre'), action: getDown};
    /* tout près du volcan sous-marin, on attrape d'abord les poissons de lave (sinon un animal de la mer qui passe prendrait la place) */
    const vd = UW.on && V.volc && V.volc.w === worldId ? Math.hypot(V.volc.x - player.pos.x, V.volc.z - player.pos.z) : 99;
    if (vd < 7) return {label: __t('🔥 Attraper un poisson de lave'), action: catchLava};
    const best = findInteract0(); if (best) return best;
    if (V.hole && V.hole.w === worldId && Math.hypot(V.hole.x - player.pos.x, V.hole.z - player.pos.z) < 2.6) return {label: __t('🌀 Entrer dans le trou de ver (île au hasard)'), action: enterHole};
    if (vd < 10) return {label: __t('🔥 Attraper un poisson de lave'), action: catchLava};
    if (!UW.on && !player.riding) { const h = nearTree(); if (h) return {label: __t('🌳 Grimper à l’arbre'), action: () => climb(h)}; }
    return null;
  };

  /* ---------- à chaque image ---------- */
  HOOK.world.push(id => {
    V.tree = null; V.climb = null; V.hole = null; V.volc = null; V.fish = [];
    if (V.zoom != null) { camZoom = V.zoom; V.zoom = null; }
    try { buildVp(id); } catch (e) { void e; }
    try { markUi(); } catch (e) { void e; }
  });
  HOOK.tick.push(dt => {
    if (!S || !W) return;
    const now = performance.now();
    /* brouillard : on voit ce qu'il y a autour de soi */
    V.revealT -= dt; if (V.revealT <= 0) { V.revealT = 0.4; reveal(player.pos.x, player.pos.z, 22); }
    /* grimper */
    if (V.climb) {
      const c = V.climb, k = Math.min(1, (now - c.t0) / 900);
      player.jy = c.y0 + (c.top - c.y0) * k; player.vy = 0;
      if (k >= 1) { c.h.col.top = c.top; player.pos.x = c.h.pos.x; player.pos.z = c.h.pos.z; player.jy = c.top; V.tree = c.h; V.climb = null; toast(__t('🌳 Te voilà en haut de l’arbre !'), '#7ee0a1'); }
    } else if (V.tree) {
      const h = V.tree; if (h.respawn > 0 || Math.hypot(h.pos.x - player.pos.x, h.pos.z - player.pos.z) > h.col.r + 0.6 || (player.jy || 0) < h.col.top - 1) { delete h.col.top; V.tree = null; }
    }
    /* volcan sous-marin */
    if (UW.on && UW.bed) {
      buildVolc();
      if (V.volc && V.volc.w === worldId) {
        const d = Math.hypot(V.volc.x - player.pos.x, V.volc.z - player.pos.z);
        if (d < 26 && !D().volc[worldId]) { D().volc[worldId] = 1; toast(__t('🌋 Tu as trouvé un volcan sous-marin ! Des poissons de lave nagent autour'), '#ffb37a'); }
        V.fish.forEach(f => { f.a += dt * f.sp; f.g.position.set(V.volc.x + Math.cos(f.a) * f.r, V.volc.y + f.h + Math.sin(f.a * 2) * 0.5, V.volc.z + Math.sin(f.a) * f.r); f.g.rotation.y = -f.a; });
        if (d < 30 && Math.random() < dt * 4) wxKick(V.volc.x + (Math.random() - 0.5) * 2, V.volc.top + 0.3, V.volc.z + (Math.random() - 0.5) * 2, 0xff8a3d, 1, 2.5, 0.4, -1.5);
      }
    }
    /* trou de ver */
    if (!V.holeNext) V.holeNext = now + (10 + Math.random() * 10) * 60000;
    if (V.hole) { V.hole.swirl.rotation.z -= dt * 4; V.hole.g.rotation.y = Math.atan2(camera.position.x - V.hole.x, camera.position.z - V.hole.z); if (now > V.hole.until || V.hole.w !== worldId) { closeHole(); } }
    else if (now > V.holeNext) { V.holeNext = now + (10 + Math.random() * 10) * 60000; spawnHole(false); }
    /* le drapeau du point de vue flotte */
    if (V.vp && V.vp.flag) V.vp.flag.rotation.y = Math.sin(time * 3) * 0.3;
  });
  window.m118 = {reveal, fogLeft, spawnHole, V, nearTree};
})();
