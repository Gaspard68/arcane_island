/* ===== Brouillon 045 « Sifflet » : siffle, ta monture arrive en courant où que tu sois, puis tu montes dessus ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b045');
  function F() {
    if (!S) return null;
    if (!S.b045 || typeof S.b045 !== 'object' || Array.isArray(S.b045)) S.b045 = {};
    if (!(S.b045.n >= 0)) S.b045.n = 0;
    return S.b045;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const CD = 15, DIST = 16, SPEED = 14;
  const X = {cd: 0, run: null};
  const mName = m => (m && m.name) || ((MOUNTS[m.type] && MOUNTS[m.type].name) || (ENEMIES[m.type] && ENEMIES[m.type].name) || m.type);

  function stopRun() { const r = X.run; X.run = null; if (r && r.g && r.g.parent) r.g.parent.remove(r.g); }
  function arrive() {
    const r = X.run; stopRun(); if (!r) return;
    try { puff(player.pos.x, player.pos.z, 0xe8e0d0); puff(player.pos.x + 0.4, player.pos.z, 0xe8e0d0); } catch (e) { void e; }
    setRiding(true);
    if (player.riding) { const f = F(); f.n++; save(); toast(`🐴 ${mName(r.m)} est arrivé ! Tu montes dessus.`, '#7ee0a1'); }
  }
  function whistle(force) {
    if (!S || !running) return;
    if (player.riding) { toast('Tu es déjà sur ta monture !', '#c9bfff'); return; }
    if (X.run) return;
    if (!force && X.cd > 0) { toast(`Ton sifflet reprend son souffle : encore ${Math.ceil(X.cd)} s`, '#ff9a8b'); return; }
    const m = S.selMount != null ? findMount(S.selMount) : null;
    if (!m) { toast('Choisis d’abord une monture à l’écurie (touche B)', '#ff9a8b'); sfx('error'); return; }
    if (W && W.interior) { toast('Ta monture ne rentre pas ici : sors dehors pour siffler !', '#ff9a8b'); sfx('error'); return; }
    if (player.swim) { toast('Ta monture ne t’entend pas sous l’eau : reviens sur la terre', '#ff9a8b'); return; }
    if (!mountResolve(m.type)) { toast('Cette monture est introuvable', '#ff9a8b'); return; }
    X.cd = CD; sfx('magic', 0.3); dmgNum(player.pos, '🎵 Fuiiit !', '#ffe27a', 2.4);
    const def = ENEMIES[m.type];
    if (!def || m.type === 'dragon_ancien') { setTimeout(() => { X.run = {m, g: null}; arrive(); }, 900); return; }
    let cr = null; try { cr = makeCreature(def); } catch (e) { cr = null; }
    if (!cr) { X.run = {m, g: null}; arrive(); return; }
    cr.g.scale.multiplyScalar(1.05); if (m.gold) { try { goldify(cr.g); } catch (e) { void e; } }
    const a = player.rot + Math.PI + (Math.random() - 0.5) * 1.2, x = player.pos.x + Math.sin(a) * DIST, z = player.pos.z + Math.cos(a) * DIST;
    cr.g.position.set(x, groundAt(x, z), z); scene.add(cr.g);
    X.run = {m, g: cr.g, anim: cr.anim, fly: !!(MOUNTS[m.type] && MOUNTS[m.type].fly), t: 0, w: worldId};
    toast(`🎵 Tu siffles… ${mName(m)} arrive en courant !`, '#ffe27a');
  }

  HOOK.tick.push(dt => {
    X.cd = Math.max(0, X.cd - dt);
    const r = X.run; if (!r || !r.g) return;
    if (!running || r.w !== worldId || player.riding) { stopRun(); return; }
    r.t += dt; const g = r.g, dx = player.pos.x - g.position.x, dz = player.pos.z - g.position.z, d = Math.hypot(dx, dz);
    if (d < 1.6 || r.t > 4) { arrive(); return; }
    const st = Math.min(d, SPEED * dt); g.position.x += dx / d * st; g.position.z += dz / d * st; g.rotation.y = Math.atan2(dx, dz);
    g.position.y = groundAt(g.position.x, g.position.z) + (r.fly ? 1 + Math.sin(r.t * 4) * 0.2 : 0);
    try { r.anim(time, true, r.fly); } catch (e) { void e; }
    if (Math.random() < dt * 8) { try { puff(g.position.x, g.position.z, 0xd8c8a8); } catch (e) { void e; } }
  });
  HOOK.travel.push(() => stopRun());
  HOOK.start.push(() => { stopRun(); X.cd = 0; });

  CMDS['/sifflet'] = () => whistle(false);
  CMDS['/siffletok'] = () => { if (!adminOk()) return; X.cd = 0; stopRun(); if (player.riding) setRiding(false); whistle(true); };
  HELP_EXTRA.push('<div class="item"><b>🎵 Sifflet</b><small>Tape /sifflet dehors : ta monture choisie à l’écurie arrive en courant vers toi, et tu montes dessus tout seul. Tu peux siffler toutes les 15 secondes.</small></div>');
  AIDE_EXTRA.push('🎵 Sifflet (/sifflet) : ta monture arrive en courant où que tu sois, puis tu montes');
  ACT_INFO['/sifflet'] = ['aventure', '🎵 Sifflet', 'Siffle pour appeler ta monture : elle arrive en courant vers toi et tu montes dessus.'];
  ACTIVITIES.push(['🎵 Sifflet', '/sifflet']);
  CMD_EXTRA.push(['Siffler ma monture', '/sifflet', false]);
  CMD_EXTRA.push(['Sifflet sans attendre (test)', '/siffletok', true]);
})();
