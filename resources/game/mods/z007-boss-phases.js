/* Brouillon 007 : boss à phases. À la moitié de sa vie, un boss (ou mini-boss) devient rouge, plus rapide, et lance une pluie de météores (/phases) */
(() => {
  'use strict';
  const adm = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  SAVE_MAPS.push('b007');
  const ST = () => { S.b007 = Object.assign({n: 0}, S.b007 || {}); return S.b007; };

  const SPEED = 1.4, MET_CD = 6, MET_N = 3, MET_R = 2.6, MET_T = 1.2;
  const RED = new THREE.Color(0xff3020);
  let marks = [];

  /* le Dragon Ancien (e.D) a déjà sa propre façon de se battre : on ne le touche pas */
  const isBoss = e => !!(e && e.def && (e.def.boss || e.def.miniboss) && !e.D && !e.b008);

  function enrage(e) {
    e.b007 = {base: e.def, mats: (e.mats || []).map(m => [m, m.color ? m.color.clone() : null, m.userData.baseE ? m.userData.baseE.clone() : null]), cd: 2.5};
    /* copie de la fiche du boss (comme les élites de combat.js) : plus rapide, nom en colère */
    e.def = Object.assign({}, e.def, {speed: (e.def.speed || 3) * SPEED, name: '😡 ' + e.def.name});
    for (const [m] of e.b007.mats) {
      if (m.color) m.color.lerp(RED, 0.45);
      if (m.userData.baseE) { m.userData.baseE.lerp(RED, 0.35); if (m.emissive) m.emissive.copy(m.userData.baseE); }
    }
    updateEnemyLabel(e);
    toast('😡 ' + e.b007.base.name + ' est en colère ! Attention à la pluie de météores !', '#ff6b4a');
    camShake = Math.max(camShake, 0.5); sfx('special', 0.2);
    sparks(e.pos.clone(), 0xff3020, 22, ((e.def.h || 2) * (e.def.size || 1)) * 0.5);
    ST().n++; persist();
  }
  function calm(e) {
    const b = e.b007; if (!b) return;
    e.b007 = null; e.def = b.base;
    for (const [m, c, be] of b.mats) { if (c && m.color) m.color.copy(c); if (be) { m.userData.baseE.copy(be); if (m.emissive) m.emissive.copy(be); } }
    if (e.nmEl) updateEnemyLabel(e);
  }

  /* ---------- nouvelle attaque : 3 cercles rouges, puis les météores tombent ---------- */
  function meteors(e) {
    for (let i = 0; i < MET_N; i++) {
      const a = Math.random() * Math.PI * 2, d = i === 0 ? 0 : 2.5 + Math.random() * 3;
      const x = player.pos.x + Math.cos(a) * d, z = player.pos.z + Math.sin(a) * d, y = hAt(x, z);
      const mk = op => { const m = new THREE.Mesh(new THREE.CircleGeometry(MET_R, 28), new THREE.MeshBasicMaterial({color: 0xff4a20, transparent: true, opacity: op, depthWrite: false})); m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.13, z); worldGroup.add(m); return m; };
      const ring = mk(0.18), fill = mk(0.35); fill.position.y += 0.01; fill.scale.setScalar(0.01);
      const rock = mesh(new THREE.DodecahedronGeometry(0.7, 0), 0xff7a30, {emissive: 0xaa2200}); rock.position.set(x, y + 14, z); worldGroup.add(rock);
      marks.push({x, z, y, t: MET_T + i * 0.25, max: MET_T + i * 0.25, ring, fill, rock, dmg: e.dmg * 1.3, src: e});
    }
    dmgNum(e.pos, '☄️ Pluie de météores !', '#ff8a5a', ((e.def.h || 2) * (e.def.size || 1)) + 1);
  }
  function clearMarks() { marks.forEach(k => { worldGroup.remove(k.ring); worldGroup.remove(k.fill); worldGroup.remove(k.rock); }); marks = []; }

  HOOK.enemyTick.push((e, dt) => {
    if (!isBoss(e)) return;
    /* le boss est revenu (réapparition, pleine vie) : on le calme */
    if (e.b007 && e.hp >= e.maxHp) { calm(e); return; }
    if (!e.b007 && e.hp > 0 && e.hp <= e.maxHp / 2) enrage(e);
    if (!e.b007) return;
    e.cd -= dt * 0.4; /* il frappe aussi plus souvent */
    if (Math.random() < dt * 5) puff(e.pos.x + (Math.random() - 0.5) * 2, e.pos.z + (Math.random() - 0.5) * 2, 0xff5a30);
    e.b007.cd -= dt;
    const d = Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
    if (e.aggro && e.b007.cd <= 0 && d < 28 && S.hp > 0) { e.b007.cd = MET_CD; meteors(e); }
  });
  HOOK.kill.push(e => { if (e && e.b007) { calm(e); clearMarks(); } });
  HOOK.world.push(() => { marks = []; });

  HOOK.tick.push(dt => {
    if (!marks.length) return;
    for (let i = marks.length - 1; i >= 0; i--) {
      const k = marks[i]; k.t -= dt;
      const u = 1 - Math.max(0, k.t) / k.max;
      k.fill.scale.setScalar(Math.max(0.01, u));
      k.rock.position.y = k.y + 0.7 + (1 - u) * 14; k.rock.rotation.x += dt * 6;
      if (k.t <= 0) {
        worldGroup.remove(k.ring); worldGroup.remove(k.fill); worldGroup.remove(k.rock); marks.splice(i, 1);
        puff(k.x, k.z, 0xff7a30); puff(k.x, k.z, 0x5a4a40); sparks(new THREE.Vector3(k.x, k.y, k.z), 0xff7a30, 10, 0.4);
        sfx('heavy', 0.08); camShake = Math.max(camShake, 0.25);
        if (Math.hypot(player.pos.x - k.x, player.pos.z - k.z) < MET_R && ((player.jy || 0) - k.y) < 2) hurtPlayer(k.dmg, k.src && !k.src.dead ? k.src : null);
      }
    }
  });

  /* ---------- fenêtre ---------- */
  PANELS.b007_phases = {
    title: () => '😡 Boss à phases',
    html: () => {
      let h = item('Comment ça marche', 'Quand un boss ou un mini-boss perd <b>la moitié de sa vie</b>, il se met en colère : il devient <b>rouge</b>, va <b>plus vite</b>, frappe plus souvent et lance une <b>pluie de météores</b>. Des cercles rouges s’allument au sol : sors-en avant que les météores tombent !');
      h += item('📊 Boss mis en colère', fmt(ST().n) + ' fois');
      return h;
    }
  };

  CMDS['/phases'] = () => openPanel('b007_phases');
  CMDS['/phasesok'] = () => {
    if (!adm()) return;
    const e = enemies.filter(o => !o.dead && isBoss(o)).sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[0];
    if (!e) { log('Admin : aucun boss ni mini-boss dans ce monde.', '#ff9a8b'); return; }
    e.hp = Math.min(e.hp, Math.floor(e.maxHp / 2)); updateEnemyLabel(e);
    log('Admin : le boss le plus proche passe à la moitié de sa vie.', '#c9bfff');
  };

  HELP_EXTRA.push('<div class="item"><b>😡 Boss à phases (/phases)</b><small>À la moitié de sa vie, un boss devient rouge, plus rapide, et lance une pluie de météores : sors des cercles rouges !</small></div>');
  AIDE_EXTRA.push('😡 Boss à phases (/phases) : à mi-vie, les boss se mettent en colère');
  ACT_INFO['/phases'] = ['combat', '😡 Boss à phases', 'À la moitié de sa vie, un boss devient rouge, plus rapide et lance des météores. Sors des cercles rouges !'];
  ACTIVITIES.push(['😡 Boss à phases', '/phases']);
  CMD_EXTRA.push(['Boss à phases', '/phases', false], ['Boss à phases : boss proche à mi-vie', '/phasesok', true]);
})();
