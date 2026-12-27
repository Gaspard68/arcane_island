/* Brouillon 84 : Éclipse de soleil (/eclipse)
   Toutes les 3 heures (de la minute 30 à la minute 35), la Lune passe devant le Soleil pour tout le monde (srvNow()).
   Le ciel s'assombrit (nightAmount() est enveloppée pour donner une « nuit » pendant l'éclipse) et un soleil noir apparaît.
   Dans les mondes à monstres, des « Ombres de l'éclipse » sortent autour de toi pendant 5 minutes : or et XP ×2.
   Fonction de la page enveloppée : nightAmount (rappel de l'originale, puis max avec l'éclipse). */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const st = () => { S.b084 = Object.assign({kills: 0, seen: 0, last: null}, S.b084 || {}); return S.b084; };
  SAVE_MAPS.push('b084');
  const SLOT = 3 * 3600000, OFF = 30 * 60000, DUR = 5 * 60000, MAX = 5;
  const E = {force: 0, mobs: [], spawnT: 0, t: 0, disc: null, veil: null, kills: 0};

  function window0() {
    const now = srvNow();
    if (E.force > now) return {start: E.force - DUR, end: E.force, id: 'test'};
    const s = Math.floor(now / SLOT) * SLOT + OFF; return now >= s && now < s + DUR ? {start: s, end: s + DUR, id: 's' + s} : null;
  }
  PHENO.add(1, (a, b) => { if (E.force > srvNow() && E.force - DUR < b && E.force > a) return true; const s = Math.floor(a / SLOT) * SLOT + OFF; return s < b && s + DUR > a; });
  const nextStart = () => { const now = srvNow(), s = Math.floor(now / SLOT) * SLOT + OFF; return s + DUR > now ? s : s + SLOT; };
  const outside = () => W && !W.interior && !voyage && typeof wxEnv === 'function' && wxEnv() === 'air';
  /* 0 → 1 → 0 : l'ombre arrive en 40 s, reste, puis repart en 40 s */
  function amount() {
    const w = window0(); if (!w) return 0; const now = srvNow();
    return Math.max(0, Math.min(1, (now - w.start) / 40000, (w.end - now) / 40000));
  }
  try {
    if (typeof nightAmount === 'function') {
      const base = nightAmount;
      nightAmount = function () { const n = base.apply(this, arguments); try { if (!outside()) return n; return Math.max(n, amount() * 0.85); } catch (e) { return n; } };
    }
  } catch (e) { console.warn('b084 nightAmount', e); }

  /* soleil noir avec sa couronne, dans la direction du soleil */
  function discTick(a) {
    if (a <= 0.01 || !outside()) { if (E.disc) E.disc.visible = false; return; }
    if (!E.disc) {
      const g = new THREE.Group();
      const c = glowSprite(0xfff2c0, 60); g.add(c);
      const d = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({color: 0x05050a, fog: false, depthWrite: false, transparent: true}));
      d.renderOrder = 4; g.add(d); g.userData.d = d; g.userData.c = c; scene.add(g); E.disc = g;
    }
    const dir = sun.position.clone().sub(player.pos); dir.y = Math.max(dir.y, 12); dir.normalize();
    E.disc.position.copy(camera.position).addScaledVector(dir, 240); E.disc.lookAt(camera.position);
    E.disc.visible = true; E.disc.userData.d.material.opacity = Math.min(1, a * 1.3); E.disc.userData.c.material.opacity = a;
  }
  /* voile sombre léger : visible aussi en graphismes bas (la nuit du jeu ne s'affiche qu'en Élevé/Ultra) */
  function veil(a) {
    if (!E.veil) { E.veil = document.createElement('div'); E.veil.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;background:radial-gradient(circle,#1a0a2a00 30%,#0a0414 100%);opacity:0;transition:opacity 1s'; document.body.appendChild(E.veil); }
    E.veil.style.opacity = String(outside() ? a * 0.55 : 0);
  }

  function kinds() {
    const ks = (W.enemies || []).filter(k => ENEMIES[k] && !ENEMIES[k].boss);
    return ks.length ? ks : null;
  }
  /* couleur d'ombre (chaque monstre a ses propres matériaux) ; refaite seulement sur les matériaux pas encore sombres : le vrai modèle 3D peut arriver après */
  function darken(e) { (e.mats || []).forEach(m => { if (m.userData.b084) return; m.userData.b084 = 1; if (m.color) m.color.multiplyScalar(0.22); if (m.emissive) { m.userData.baseE = new THREE.Color(0x2a0a40); m.emissive.copy(m.userData.baseE); } }); }
  /* yeux violets */
  function eyes(e) { const eye = glowSprite(0xb04aff, 1.2); eye.position.y = (e.def.h || 1.6) * 0.7 / (e.def.size || 1); e.g.add(eye); }
  window.b084Ombre = {darken, eyes}; /* pour les monstres créés par un admin (z160) */
  function spawnOne() {
    const ks = kinds(); if (!ks) return;
    const kind = ks[Math.floor(Math.random() * ks.length)], e = spawnMonster(kind); if (!e) return;
    const a = Math.random() * Math.PI * 2, d = 9 + Math.random() * 6, x = player.pos.x + Math.cos(a) * d, z = player.pos.z + Math.sin(a) * d;
    if (Math.hypot(x, z) > edgeAt(x, z) - 2) { enemySilentDeath(e, 1e9); e.g.visible = false; if (e.label) e.label.el.style.display = 'none'; return; }
    e.pos.set(x, 0, z); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    e.def = Object.assign({}, e.def, {name: '🌑 Ombre ' + ENEMIES[kind].name});
    const R0 = sbRefDef(), L = Math.max(0, (S.level || 1) - 1); e.level = (S.level || 1) + 1;
    e.maxHp = Math.max(25, Math.round(R0.hp * (1 + L * 0.35) * 1.3)); e.hp = e.maxHp;
    e.dmg = Math.max(2, Math.min(Math.round(R0.dmg * (1 + L * 0.25) * 1.1), Math.round(maxHp() * 0.06)));
    darken(e);
    eyes(e);
    e.spawned = true; e.b084 = true; e.aggro = true; updateEnemyLabel(e); puff(x, z, 0x3a1a5a); E.mobs.push(e);
  }
  function clearMobs() {
    E.mobs.forEach(e => { if (!e.dead) { enemySilentDeath(e, 1e9); if (e.g) e.g.visible = false; if (e.label) e.label.el.style.display = 'none'; } });
    E.mobs = [];
  }
  HOOK.gold.push(e => (e && e.b084 ? 2 : 1));
  HOOK.xp.push(e => (e && e.b084 ? 2 : 1));
  HOOK.kill.push(e => { if (e && e.b084) { st().kills++; E.kills++; } });

  HOOK.tick.push(dt => {
    if (!S || !W) return;
    const a = amount(); discTick(a); veil(a);
    E.t -= dt; if (E.t > 0) return; E.t = 1;
    const w = window0(), o = st();
    if (w && o.last !== w.id) { o.last = w.id; o.seen++; E.kills = 0; persist(); toast('🌑 Éclipse ! La Lune cache le Soleil… des monstres d’ombre sortent pendant 5 minutes ! (or et XP ×2)', '#c9a0ff'); sfx('special', 0.4); camShake = Math.max(camShake, 0.3); }
    if (!w && E.mobs.length) { clearMobs(); toast(`☀️ Le Soleil revient ! Tu as battu ${E.kills} ombre${E.kills > 1 ? 's' : ''}.`, '#ffe27a'); persist(); achCheck(); }
    E.mobs = E.mobs.filter(e => !e.dead && enemies.includes(e));
    const fight = w && outside() && !W.depart && !W.arena && !W.tower && kinds() && a > 0.5;
    if (fight) { E.spawnT -= 1; if (E.spawnT <= 0 && E.mobs.length < MAX) { E.spawnT = 4; spawnOne(); } }
    else if (!w && E.mobs.length) clearMobs();
  });
  HOOK.world.push(() => { E.mobs = []; });
  HOOK.start.push(() => { E.mobs = []; });

  PANELS.b084 = {
    title: () => '🌑 Éclipse',
    html: () => {
      const w = window0(), now = srvNow(), o = st();
      return item('Comment ça marche ?', 'Toutes les 3 heures, la Lune passe devant le Soleil pendant 5 minutes, pour tout le monde. Le ciel devient sombre et des Ombres sortent dans les mondes à monstres : elles donnent deux fois plus d’or et d’XP !')
        + item('En ce moment', w ? `🌑 Éclipse en cours ! Encore ${mmss((w.end - now) / 1000)}` : `Prochaine éclipse dans ${mmss((nextStart() - now) / 1000)}`)
        + item('Tes exploits', `${o.seen} éclipse${o.seen > 1 ? 's' : ''} vue${o.seen > 1 ? 's' : ''} · ${o.kills} ombre${o.kills > 1 ? 's' : ''} battue${o.kills > 1 ? 's' : ''}`);
    }
  };
  CMDS['/eclipse'] = () => openPanel('b084');
  CMDS['/eclipsevite'] = () => { if (!admin()) return; E.force = srvNow() + DUR; E.t = 0; log('Admin : éclipse tout de suite pendant 5 minutes (pour toi seul).', '#c9bfff'); };
  CMDS['/eclipsestop'] = () => { if (!admin()) return; E.force = 0; E.t = 0; log('Admin : éclipse de test arrêtée.', '#c9bfff'); };

  ACT_INFO['/eclipse'] = ['combat', '🌑 Éclipse', 'Toutes les 3 heures, le ciel s’assombrit 5 minutes et des Ombres sortent : elles donnent or et XP ×2.'];
  HELP_EXTRA.push('<div class="item"><b>🌑 Éclipse</b><small>Toutes les 3 heures (à la demie), la Lune cache le Soleil pendant 5 minutes, pour tous les joueurs. Le ciel devient sombre et, dans les mondes à monstres, des Ombres de l’éclipse sortent autour de toi. Elles sont un peu plus fortes, mais donnent deux fois plus d’or et d’XP ! /eclipse dit quand arrive la prochaine.</small></div>');
  AIDE_EXTRA.push('🌑 Éclipse (/eclipse) : toutes les 3 h, 5 minutes de monstres d’ombre (or et XP ×2)');
  ACTIVITIES.push(['🌑 Éclipse', '/eclipse']);
  CMD_EXTRA.push(['Éclipse (prochaine)', '/eclipse', false], ['Éclipse : la lancer tout de suite (test)', '/eclipsevite', true], ['Éclipse : arrêter le test', '/eclipsestop', true]);
  ACH.push({id: 'b084_ombres', name: 'Chasseur d’ombres', what: 'ombres de l’éclipse battues', t: [10, 100, 500], title: 'Chasseur d’ombres', get: () => (S.b084 && S.b084.kills) || 0});
})();
