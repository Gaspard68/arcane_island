/* Brouillon 87 : Slimes géants (/slimes)
   Toutes les 10 minutes, chaque monde à monstres a une chance sur deux d'accueillir un slime géant (calculé avec srvNow() :
   le même moment et le même endroit pour tous les joueurs du monde ; chaque joueur combat sa copie).
   Quand on le tape et que sa vie passe sous la moitié, il se divise en 2 slimes plus petits (3 tailles : géant → moyen → petit).
   Quand toute la famille est battue (1 + 2 + 4 slimes), tu gagnes un pot de gelée royale (gros bonus). */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const st = () => { S.b087 = Object.assign({fams: 0, kills: 0, done: {}}, S.b087 || {}); return S.b087; };
  SAVE_MAPS.push('b087');
  const SLOT = 10 * 60000, SIZES = [3.2, 1.9, 1.15], HPK = [8, 3, 1.2], COLS = [0x6fe08a, 0x5ab8ff, 0xff7ac0, 0xffd84a, 0xb07aff];
  const SL = {fams: {}, t: 0, forceN: 0};

  const okWorld = () => W && !W.interior && !W.arena && !W.tower && !W.depart && !voyage && W.enemies && W.enemies.length;
  const slotKey = () => worldId + ':' + Math.floor(srvNow() / SLOT);
  const planned = () => strHash('b087:' + slotKey()) % 2 === 0;

  function make(fam, gen, x, z) {
    const e = spawnMonster('slime'); if (!e) return null;
    e.pos.set(x, 0, z); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    const size = SIZES[gen], R0 = sbRefDef(), L = Math.max(0, (S.level || 1) - 1);
    e.def = Object.assign({}, ENEMIES.slime, {name: ['🟢 Slime géant', 'Slime moyen', 'Petit slime'][gen], size});
    e.g.scale.setScalar(size); if (e.label) e.label.y = 1.6 * size * 0.9;
    e.level = (S.level || 1) + (gen === 0 ? 2 : 0);
    e.maxHp = Math.max(30, Math.round(R0.hp * (1 + L * 0.35) * HPK[gen])); e.hp = e.maxHp;
    e.dmg = Math.max(2, Math.min(Math.round(R0.dmg * (1 + L * 0.25) * (gen === 0 ? 1.3 : 0.8)), Math.round(maxHp() * 0.07)));
    (e.mats || []).forEach(m => { if (m.color) m.color.setHex(fam.col); if (m.emissive) { m.userData.baseE = new THREE.Color(fam.col).multiplyScalar(0.15); m.emissive.copy(m.userData.baseE); } });
    e.spawned = true; e.aggro = gen > 0; e.b087 = {fam: fam.id, gen}; fam.alive++;
    updateEnemyLabel(e); return e;
  }
  function spawnFamily(x, z, id) {
    const fam = {id, col: COLS[strHash(id) % COLS.length], alive: 0, kills: 0};
    SL.fams[id] = fam; const e = make(fam, 0, x, z);
    if (e) { puff(x, z, fam.col); camShake = Math.max(camShake, 0.3); sfx('heavy', 0.3); toast('🟢 Un slime géant est apparu ! Attention, il se divise quand on le tape !', '#7ee0a1'); }
  }
  /* division : sous la moitié de sa vie, il devient plus petit et un jumeau sort à côté de lui */
  HOOK.enemyTick.push(e => {
    const b = e.b087; if (!b || e.dead || b.gen >= 2 || e.hp > e.maxHp * 0.5) return;
    const fam = SL.fams[b.fam]; if (!fam) return;
    const gen = b.gen + 1, x = e.pos.x, z = e.pos.z;
    fam.alive--; e.b087 = null; enemySilentDeath(e, 1e9); e.g.visible = false; if (e.label) e.label.el.style.display = 'none';
    for (let i = 0; i < 2; i++) { const a = Math.random() * Math.PI * 2, d = SIZES[gen] * 0.9; make(fam, gen, x + Math.cos(a) * d, z + Math.sin(a) * d); }
    sparks(new THREE.Vector3(x, 0, z), fam.col, 12, 1); sfx('splash', 0.3); dmgNum(new THREE.Vector3(x, 0, z), 'Il se divise !', '#7ee0a1', 2.6);
  });
  HOOK.kill.push(e => {
    const b = e && e.b087; if (!b) return; const fam = SL.fams[b.fam]; if (!fam) return;
    fam.alive--; fam.kills++; st().kills++;
    if (fam.alive <= 0) {
      delete SL.fams[b.fam]; const o = st(); o.fams++;
      const lv = S.level || 1, gold = 1500 + lv * 100; S.gold += gold; gainXp(Math.round(xpNeed() * 0.08));
      S.inv.potion = (S.inv.potion || 0) + 2; renderHotbar();
      toast(`🍯 Toute la famille de slimes est battue ! Gelée royale : +${fmt(gold)} $, de l’XP et 2 potions`, '#ffd84a'); sfx('chest', 0.4);
      refreshHud(true); persist(); achCheck();
    }
  });

  HOOK.tick.push(dt => {
    if (!S || !W) return;
    SL.t -= dt; if (SL.t > 0) return; SL.t = 2;
    if (!okWorld()) return;
    const k = slotKey(), o = st();
    if ((planned() || SL.forceN > 0) && !o.done[k] && !SL.fams[k]) {
      SL.forceN = 0; o.done[k] = 1;
      const ks = Object.keys(o.done); if (ks.length > 40) ks.slice(0, ks.length - 40).forEach(q => delete o.done[q]);
      const r = rng(strHash('b087pos:' + k) % 2147483000 + 5), p = freeSpot(r, 10, Math.max(12, R - 6), [{x: 0, z: 0, r: 10}]);
      spawnFamily(p.x, p.z, k); persist();
    }
  });
  HOOK.world.push(() => { SL.fams = {}; });

  PANELS.b087 = {
    title: () => '🟢 Slimes géants',
    html: () => {
      const o = st(), now = srvNow(), left = SLOT - (now % SLOT), alive = Object.values(SL.fams).reduce((s, f) => s + f.alive, 0);
      return item('Comment ça marche ?', 'Dans les mondes à monstres, un slime géant apparaît parfois (toutes les 10 minutes, une chance sur deux). Tape-le : à la moitié de sa vie, il se divise en 2 slimes plus petits, qui se divisent encore ! Bats toute la famille (7 slimes) pour gagner la gelée royale.')
        + item('Ici', !okWorld() ? 'Pas de slime géant dans ce monde.' : alive ? `🟢 ${alive} slime${alive > 1 ? 's' : ''} de la famille encore là !` : `Prochaine chance dans ${mmss(left / 1000)}`)
        + item('Tes exploits', `${o.fams} famille${o.fams > 1 ? 's' : ''} battue${o.fams > 1 ? 's' : ''} · ${o.kills} slime${o.kills > 1 ? 's' : ''}`);
    }
  };
  CMDS['/slimes'] = () => openPanel('b087');
  CMDS['/slimesvite'] = () => {
    if (!admin()) return;
    if (!W || W.interior || W.depart) { log('Va dans un monde dehors (pas l’Île de départ) pour le test.', '#ff9a8b'); return; }
    const a = player.rot || 0; spawnFamily(player.pos.x + Math.sin(a) * 8, player.pos.z + Math.cos(a) * 8, 'test' + Date.now());
    log('Admin : slime géant posé devant toi.', '#c9bfff');
  };

  ACT_INFO['/slimes'] = ['combat', '🟢 Slimes géants', 'Un slime énorme apparaît parfois : tape-le, il se divise en plus petits. Bats toute la famille pour la gelée royale.'];
  HELP_EXTRA.push('<div class="item"><b>🟢 Slimes géants</b><small>Dans les mondes à monstres, un slime géant apparaît parfois (au même endroit pour tous les joueurs du monde). Quand sa vie passe sous la moitié, il se divise en 2 slimes moyens, qui se divisent chacun en 2 petits. Bats les 7 slimes de la famille pour gagner la gelée royale : beaucoup d’argent, de l’XP et 2 potions (/slimes).</small></div>');
  AIDE_EXTRA.push('🟢 Slimes géants (/slimes) : ils se divisent quand on les tape, bats toute la famille');
  ACTIVITIES.push(['🟢 Slimes géants', '/slimes']);
  CMD_EXTRA.push(['Slimes géants', '/slimes', false], ['Slimes géants : en poser un devant moi (test)', '/slimesvite', true]);
  ACH.push({id: 'b087_familles', name: 'Dompteur de gelée', what: 'familles de slimes géants battues', t: [1, 10, 50], title: 'Dompteur de gelée', get: () => (S.b087 && S.b087.fams) || 0});
})();
