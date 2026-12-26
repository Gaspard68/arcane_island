/* Brouillon 005 : monstres malins. Certains monstres fuient quand ils ont peu de vie et appellent 1 ou 2 renforts (/malins) */
(() => {
  'use strict';
  const adm = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  SAVE_MAPS.push('b005');
  const ST = () => { S.b005 = Object.assign({calls: 0, caught: 0}, S.b005 || {}); return S.b005; };

  const CHANCE = 0.2, LOW = 0.3, FLEE_T = 5, MAX_REINF = 6;
  const M = {reinf: []};

  /* qui peut être malin : les monstres normaux d’un monde de combat (pas les boss, les animaux paisibles, les monstres d’autres modules…) */
  function eligible(e) {
    if (!e || e.dead || e.b005r || e.b008 || (e.def && e.def.ax)) return false;
    const d = e.def || {};
    if (d.boss || d.miniboss || e.tame || e.released || e.gold != null || e.D || e.sboss || e.net || e.spawned) return false;
    return !!(W && W.enemies && W.lvl && !W.depart && !W.tower && !W.arena);
  }
  /* un malin a son propre nom (copie de sa fiche, comme les élites de combat.js) : 🦊 devant */
  function mark(e) {
    e.b005 = 'malin'; e.b005f = 0; e.b005used = false;
    if (!e.b005base) { e.b005base = e.def; e.def = Object.assign({}, e.def, {name: '🦊 ' + e.def.name + ' malin'}); }
    if (e.nmEl) updateEnemyLabel(e);
  }
  function unmark(e) {
    e.b005 = null; e.b005f = 0;
    if (e.b005base) { e.def = e.b005base; e.b005base = null; if (e.nmEl) updateEnemyLabel(e); }
  }
  window.b005Malin = mark; /* pour les monstres créés par un admin (z160) */
  function roll(e) { if (eligible(e) && Math.random() < CHANCE) mark(e); }
  HOOK.spawn.push(e => roll(e));

  function callHelp(e) {
    e.b005used = true;
    M.reinf = M.reinf.filter(r => !r.dead);
    const n = Math.min(MAX_REINF - M.reinf.length, 1 + (Math.random() < 0.5 ? 1 : 0));
    dmgNum(e.pos, '📣 À l’aide !', '#ffb347', ((e.def.h || 1.5) * (e.def.size || 1)) + 0.8);
    sfx('special', 0.3);
    if (n <= 0) return;
    ST().calls++; persist();
    for (let i = 0; i < n; i++) {
      const r = spawnMonster(e.kind); if (!r) continue;
      const a = Math.random() * Math.PI * 2, x = e.pos.x + Math.cos(a) * 6, z = e.pos.z + Math.sin(a) * 6;
      const lim = (typeof edgeAt === 'function' ? edgeAt(x, z) : R) - 2, dd = Math.hypot(x, z), k = dd > lim ? lim / dd : 1;
      r.pos.set(x * k, 0, z * k); r.home.copy(r.pos); if (r.wander) r.wander.copy(r.pos);
      r.level = e.level; r.maxHp = e.maxHp; r.hp = r.maxHp; r.dmg = e.dmg;
      unmark(r); r.spawned = true; r.b005r = true; r.aggro = true;
      updateEnemyLabel(r);
      puff(r.pos.x, r.pos.z, 0xffb347); puff(r.pos.x, r.pos.z, 0xffffff);
      M.reinf.push(r);
    }
    toast('🦊 Un monstre malin appelle ' + n + ' renfort' + (n > 1 ? 's' : '') + ' !', '#ffb347');
  }

  HOOK.enemyTick.push((e, dt) => {
    if (!e.b005 || e.dead) return;
    if (!e.b005used && e.hp > 0 && e.hp < e.maxHp * LOW) { e.b005f = FLEE_T; callHelp(e); }
    if (e.b005f > 0) {
      e.b005f -= dt;
      const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz) || 1;
      /* il s’enfuit : le jeu ne le fait plus avancer (root) et il ne frappe plus, on le déplace nous-mêmes à l’opposé du joueur */
      e.root = Math.max(e.root || 0, dt + 0.02); e.cd = Math.max(e.cd || 0, 0.4);
      const sp = (e.def.speed || 3) * 1.1 * (e.slow > 0 ? 0.4 : 1);
      e.pos.x += dx / d * sp * dt; e.pos.z += dz / d * sp * dt;
      e.wander.set(e.pos.x + dx / d * 6, 0, e.pos.z + dz / d * 6); e.wanderT = 2;
      if (Math.random() < dt * 6) puff(e.pos.x, e.pos.z, 0xe8e0d0);
      if (e.b005f <= 0) dmgNum(e.pos, 'Il revient se battre !', '#ffb347', ((e.def.h || 1.5) * (e.def.size || 1)) + 0.6);
    }
  });
  HOOK.kill.push(e => {
    if (!e) return;
    if (e.b005 && e.b005f > 0) { ST().caught++; persist(); dmgNum(e.pos, 'Rattrapé !', '#7ee0a1', 3); }
    /* il réapparaîtra plus tard, toujours malin, et pourra de nouveau appeler à l’aide */
    if (e.b005) { e.b005f = 0; e.b005used = false; }
  });
  HOOK.world.push(() => { M.reinf = []; });

  /* ---------- fenêtre ---------- */
  PANELS.b005_malins = {
    title: () => '🦊 Monstres malins',
    html: () => {
      const s = ST();
      let h = item('Comment ça marche', 'Certains monstres sont <b>malins</b> (un 🦊 devant leur nom). Quand il leur reste peu de vie, ils <b>s’enfuient</b> en criant « À l’aide ! » et 1 ou 2 renforts arrivent. Rattrape-les vite pour les battre avant qu’ils reviennent se battre !');
      h += item('📊 Tes chiffres', 'Renforts appelés contre toi : ' + fmt(s.calls) + ' · monstres malins rattrapés en pleine fuite : ' + fmt(s.caught));
      return h;
    }
  };

  CMDS['/malins'] = () => openPanel('b005_malins');
  CMDS['/malinsici'] = () => {
    if (!adm()) return;
    if (!W || !W.enemies || !W.enemies.length) { log('Admin : va dans un monde avec des monstres.', '#ff9a8b'); return; }
    const kind = W.enemies.find(k => ENEMIES[k] && !ENEMIES[k].boss && !ENEMIES[k].miniboss) || 'slime';
    const e = spawnMonster(kind); if (!e) return;
    const a = player.rot || 0; e.pos.set(player.pos.x + Math.sin(a) * 5, 0, player.pos.z + Math.cos(a) * 5); e.home.copy(e.pos);
    e.spawned = true; mark(e);
    e.hp = Math.round(e.maxHp * 0.35); updateEnemyLabel(e);
    log('Admin : un monstre malin est devant toi, avec 35 % de vie. Frappe-le une fois !', '#c9bfff');
  };

  HELP_EXTRA.push('<div class="item"><b>🦊 Monstres malins (/malins)</b><small>Certains monstres (🦊) s’enfuient quand ils ont peu de vie et appellent 1 ou 2 renforts. Rattrape-les avant qu’ils reviennent !</small></div>');
  AIDE_EXTRA.push('🦊 Monstres malins (/malins) : ils fuient avec peu de vie et appellent des renforts');
  ACT_INFO['/malins'] = ['combat', '🦊 Monstres malins', 'Certains monstres fuient quand ils ont peu de vie et appellent 1 ou 2 renforts. Rattrape-les vite !'];
  ACTIVITIES.push(['🦊 Monstres malins', '/malins']);
  CMD_EXTRA.push(['Monstres malins', '/malins', false], ['Monstres malins : en faire apparaître un', '/malinsici', true]);
})();
