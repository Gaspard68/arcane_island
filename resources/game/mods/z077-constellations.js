/* ===== Brouillon 077 « Constellations » : la nuit, observe les étoiles et relie-les pour compléter ta carte du ciel (/ciel) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b077');
  function C() {
    if (!S) return null;
    if (!S.b077 || typeof S.b077 !== 'object' || Array.isArray(S.b077)) S.b077 = {};
    const c = S.b077;
    ['got', 'titles'].forEach(k => { if (!c[k] || typeof c[k] !== 'object' || Array.isArray(c[k])) c[k] = {}; });
    return c;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const hud = () => { try { refreshHud(true); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const pNow = () => { const n = srvNow(); return n + parisOff(n); };
  const today = () => Math.floor(pNow() / 864e5);
  const lv = () => Math.max(1, (S && S.level) || 1);
  const rer = () => { if (panelOpen === 'b077') renderPanel(); };
  const night = () => { try { return nightAmount(); } catch (e) { return 0; } };
  const skyOk = () => W && W.uni && UNIVERSES[W.uni] && !W.interior && !W.tower && !W.arena;
  const isNight = () => night() > 0.6 || !!(S && S.b077 && S.b077.force);
  const NEW_RW = () => 1500 + lv() * 15, ALL_RW = 80000;

  /* ---------- 12 constellations : étoiles (x, y de 0 à 1) dans l'ordre où on les relie ---------- */
  const CONS = [
    {k: 'c0', name: 'La Grande Casserole', p: [[0.1, 0.35], [0.28, 0.3], [0.42, 0.38], [0.55, 0.45], [0.6, 0.7], [0.85, 0.72], [0.88, 0.48], [0.55, 0.45]]},
    {k: 'c1', name: 'Le Dragon endormi', p: [[0.1, 0.7], [0.25, 0.55], [0.4, 0.62], [0.52, 0.42], [0.68, 0.48], [0.78, 0.28], [0.9, 0.2]]},
    {k: 'c2', name: 'Le Slime', p: [[0.3, 0.7], [0.25, 0.48], [0.38, 0.3], [0.62, 0.3], [0.75, 0.48], [0.7, 0.7], [0.3, 0.7]]},
    {k: 'c3', name: 'L’Épée du héros', p: [[0.5, 0.1], [0.5, 0.35], [0.5, 0.6], [0.35, 0.62], [0.65, 0.62], [0.5, 0.6], [0.5, 0.85]]},
    {k: 'c4', name: 'Le Poisson-lune', p: [[0.15, 0.5], [0.35, 0.3], [0.6, 0.35], [0.75, 0.5], [0.6, 0.65], [0.35, 0.7], [0.15, 0.5], [0.88, 0.35], [0.88, 0.65], [0.75, 0.5]]},
    {k: 'c5', name: 'La Couronne', p: [[0.15, 0.7], [0.2, 0.35], [0.35, 0.55], [0.5, 0.25], [0.65, 0.55], [0.8, 0.35], [0.85, 0.7], [0.15, 0.7]]},
    {k: 'c6', name: 'Le Chat des étoiles', p: [[0.3, 0.8], [0.3, 0.4], [0.38, 0.2], [0.45, 0.35], [0.55, 0.35], [0.62, 0.2], [0.7, 0.4], [0.7, 0.8]]},
    {k: 'c7', name: 'La Fusée', p: [[0.5, 0.1], [0.62, 0.3], [0.62, 0.7], [0.75, 0.85], [0.25, 0.85], [0.38, 0.7], [0.38, 0.3], [0.5, 0.1]]},
    {k: 'c8', name: 'Le Papillon', p: [[0.5, 0.5], [0.2, 0.2], [0.15, 0.5], [0.5, 0.5], [0.8, 0.2], [0.85, 0.5], [0.5, 0.5], [0.3, 0.82], [0.7, 0.82], [0.5, 0.5]]},
    {k: 'c9', name: 'Le Serpent de mer', p: [[0.08, 0.5], [0.2, 0.35], [0.32, 0.5], [0.44, 0.65], [0.56, 0.5], [0.68, 0.35], [0.8, 0.5], [0.92, 0.42]]},
    {k: 'c10', name: 'Le Champignon', p: [[0.15, 0.5], [0.3, 0.25], [0.5, 0.15], [0.7, 0.25], [0.85, 0.5], [0.15, 0.5], [0.42, 0.5], [0.42, 0.85], [0.58, 0.85], [0.58, 0.5]]},
    {k: 'c11', name: 'La Comète', p: [[0.15, 0.85], [0.35, 0.65], [0.5, 0.5], [0.72, 0.3], [0.82, 0.2], [0.9, 0.3], [0.8, 0.4], [0.72, 0.3]]}
  ];
  const consOf = k => CONS.find(c => c.k === k);
  /* chaque nuit, chaque univers montre une constellation différente */
  function tonight(u) { return CONS[strHash('b077:' + u + ':' + today()) % CONS.length]; }
  /* les étoiles différentes (une étoile répétée dans le chemin compte une fois) */
  const uniq = c => { const out = []; c.p.forEach(q => { if (!out.some(o => o[0] === q[0] && o[1] === q[1])) out.push(q); }); return out; };

  function learn(k) {
    const c = C(), cs = consOf(k); if (!cs || c.got[k]) return false;
    c.got[k] = 1; S.gold += NEW_RW(); sfx('level'); hud();
    toast(`✨ Nouvelle constellation sur ta carte du ciel : ${cs.name} ! +${fmt(NEW_RW())} $`, '#ffd84a');
    if (!c.all && CONS.every(x => c.got[x.k])) { c.all = 1; S.gold += ALL_RW; if (!c.titles['Astronome']) { c.titles['Astronome'] = 1; if (!S.title) S.title = 'Astronome'; } toast(`🔭 Carte du ciel complète ! +${fmt(ALL_RW)} $ · titre « Astronome »`, '#ffd84a'); hud(); }
    save(); rer(); return true;
  }

  /* ---------- observer : un ciel plein d'étoiles, il faut toucher les étoiles de la constellation dans l'ordre ---------- */
  let OB = null;
  function obOpen() {
    if (OB) return;
    if (!skyOk()) { toast('Va dehors, dans un monde d’un univers, pour voir le ciel', '#ff9a8b'); return; }
    if (!isNight()) { toast('Les étoiles ne se voient que la nuit : reviens quand il fait noir 🌙', '#ff9a8b'); return; }
    closePanel(); mgOpen = true;
    const cs = tonight(W.uni), wrap = document.createElement('div'); wrap.id = 'b077_ciel';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:40;background:rgba(5,8,25,.78);display:flex;align-items:center;justify-content:center;padding:12px';
    wrap.innerHTML = `<div class="card" style="padding:10px;display:flex;flex-direction:column;gap:8px;align-items:center;max-width:100%"><b>🔭 Le ciel de l’${esc(UNIVERSES[W.uni].name)} cette nuit</b><small>Touche les étoiles brillantes dans l’ordre des numéros pour dessiner la constellation.</small><canvas width="360" height="360" style="width:min(360px,80vw);height:min(360px,80vw);border-radius:12px;border:3px solid var(--ink);touch-action:none;cursor:pointer"></canvas><b data-msg="1"> </b><button class="btn red" data-close="1">Fermer (Échap)</button></div>`;
    document.body.appendChild(wrap);
    const cv = wrap.querySelector('canvas'), r = rng(strHash('sky:' + W.uni + today()) % 2147483000 + 1), bg = [];
    for (let i = 0; i < 90; i++) bg.push([r() * 360, r() * 360, 0.5 + r() * 1.3, r() * 6.28]);
    OB = {wrap, cv, cs, pts: uniq(cs).map(q => [24 + q[0] * 312, 24 + q[1] * 312]), path: cs.p.map(q => [24 + q[0] * 312, 24 + q[1] * 312]), i: 0, bg, raf: 0};
    cv.addEventListener('pointerdown', e => {
      const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) * 360 / b.width, y = (e.clientY - b.top) * 360 / b.height;
      const want = OB.path[OB.i]; if (!want) return;
      if (Math.hypot(x - want[0], y - want[1]) < 22) { OB.i++; sfx('click'); if (OB.i >= OB.path.length) obWin(); }
      else if (OB.pts.some(p => Math.hypot(x - p[0], y - p[1]) < 22)) sfx('error');
    });
    wrap.querySelector('[data-close]').onclick = obClose;
    const loop = t => { if (!OB) return; obDraw(t / 1000); OB.raf = requestAnimationFrame(loop); };
    OB.raf = requestAnimationFrame(loop);
  }
  function obDraw(t) {
    const x = OB.cv.getContext('2d'), done = OB.i >= OB.path.length;
    x.fillStyle = '#0b1030'; x.fillRect(0, 0, 360, 360);
    OB.bg.forEach(([a, b, s, ph]) => { x.globalAlpha = 0.4 + Math.sin(t * 2 + ph) * 0.3; x.fillStyle = '#ffffff'; x.fillRect(a, b, s, s); });
    x.globalAlpha = 1; x.strokeStyle = '#9fdcff'; x.lineWidth = 3; x.beginPath();
    for (let j = 0; j < OB.i; j++) { const p = OB.path[j]; if (j) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); } x.stroke();
    OB.pts.forEach(p => { x.fillStyle = '#fff6b0'; x.beginPath(); x.arc(p[0], p[1], 5 + Math.sin(t * 3 + p[0]) * 1.2, 0, 6.28); x.fill(); });
    if (!done) { const w = OB.path[OB.i]; x.strokeStyle = '#ffd84a'; x.lineWidth = 2; x.beginPath(); x.arc(w[0], w[1], 12 + Math.sin(t * 5) * 3, 0, 6.28); x.stroke(); x.fillStyle = '#ffd84a'; x.font = 'bold 14px sans-serif'; x.fillText(String(OB.i + 1), w[0] + 12, w[1] - 10); }
  }
  function obWin() {
    const cs = OB.cs, fresh = learn(cs.k), m = OB.wrap.querySelector('[data-msg]');
    if (m) m.textContent = fresh ? `✨ ${cs.name} ! Ajoutée à ta carte du ciel.` : `✨ ${cs.name} (déjà sur ta carte). Reviens une autre nuit ou dans un autre univers !`;
  }
  function obClose() { if (!OB) return; cancelAnimationFrame(OB.raf); OB.wrap.remove(); OB = null; mgOpen = false; }
  window.addEventListener('keydown', ev => { if (!OB) return; if ((ev.key || '').toLowerCase() === 'escape') { obClose(); ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);

  /* ---------- la carte du ciel : un petit dessin de chaque constellation trouvée ---------- */
  function mini(cs, ok) {
    const pts = cs.p.map(q => `${(q[0] * 100).toFixed(0)},${(q[1] * 100).toFixed(0)}`).join(' ');
    return `<svg viewBox="-8 -8 116 116" width="100" height="100" style="background:#0b1030;border-radius:10px">${ok ? `<polyline points="${pts}" fill="none" stroke="#9fdcff" stroke-width="3"/>` : ''}${uniq(cs).map(q => `<circle cx="${(q[0] * 100).toFixed(0)}" cy="${(q[1] * 100).toFixed(0)}" r="${ok ? 4 : 2.5}" fill="${ok ? '#fff6b0' : '#555b80'}"/>`).join('')}</svg>`;
  }
  PANELS.b077 = {
    title: () => '🔭 Carte du ciel',
    html: () => {
      const c = C(), n = CONS.filter(x => c.got[x.k]).length, nt = isNight(), u = W && UNIVERSES[W.uni] ? W.uni : null;
      let h = `<div class="item"><b>${nt ? '🌙 C’est la nuit : les étoiles brillent !' : '☀️ C’est le jour : pas d’étoiles…'}</b><small>La nuit, dehors, observe le ciel et relie les étoiles d’une constellation. Chaque nuit, chaque univers montre une constellation différente. Nouvelle constellation : ${fmt(NEW_RW())} $ · carte complète : ${fmt(ALL_RW)} $ et le titre « Astronome ».</small>${nt && u && skyOk() ? `<small>Cette nuit dans l’${esc(UNIVERSES[u].name)} : ${c.got[tonight(u).k] ? `✓ ${esc(tonight(u).name)} (déjà sur ta carte)` : 'une constellation à découvrir !'}</small><button class="btn green" style="align-self:flex-start" data-act="b077_obs">🔭 Observer le ciel</button>` : ''}</div>`;
      h += `<div class="item"><b>Ta carte du ciel : ${n} / ${CONS.length}</b><div class="row" style="gap:8px;flex-wrap:wrap">${CONS.map(cs => `<div style="text-align:center;width:104px">${mini(cs, !!c.got[cs.k])}<br><small style="font-size:12px">${c.got[cs.k] ? esc(cs.name) : '???'}</small></div>`).join('')}</div></div>`;
      return h;
    }
  };
  ACTS.b077_obs = () => obOpen();
  CMDS['/ciel'] = () => openPanel('b077');
  CMDS['/constellations'] = () => openPanel('b077');
  CMDS['/cielok'] = () => { if (!adminOk()) return; const c = C(); c.force = !c.force; save(); log(c.force ? '🔭 Test : on peut observer le ciel même le jour.' : '🔭 Test terminé : il faut de nouveau la nuit.', '#7ee0a1'); rer(); };
  CMDS['/cieltout'] = () => { if (!adminOk()) return; CONS.forEach(cs => learn(cs.k)); log('🔭 Toutes les constellations ajoutées (test).', '#7ee0a1'); openPanel('b077'); };

  HELP_EXTRA.push('<div class="item"><b>🔭 Constellations</b><small>La nuit, dehors, ouvre /ciel et observe les étoiles : touche-les dans l’ordre pour dessiner la constellation. Chaque nuit, chaque univers a sa constellation : change d’univers ou reviens une autre nuit pour compléter ta carte du ciel (12 constellations).</small></div>');
  AIDE_EXTRA.push('🔭 Constellations (/ciel) : la nuit, relie les étoiles pour compléter ta carte du ciel');
  ACT_INFO['/ciel'] = ['collection', '🔭 Constellations', 'La nuit, observe le ciel et relie les étoiles dans l’ordre. Chaque univers montre une constellation différente chaque nuit.'];
  ACTIVITIES.push(['🔭 Constellations', '/ciel']);
  CMD_EXTRA.push(['Carte du ciel', '/ciel', false], ['Test : observer même le jour', '/cielok', true], ['Test : toutes les constellations', '/cieltout', true]);
})();
