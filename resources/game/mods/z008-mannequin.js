/* Brouillon 008 : mannequin d’entraînement sur la Base. Tape dessus : il affiche tes dégâts par seconde et ton record (/mannequin) */
(() => {
  'use strict';
  const adm = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  SAVE_MAPS.push('b008');
  const ST = () => { S.b008 = Object.assign({best: 0, bestW: ''}, S.b008 || {}); return S.b008; };

  const BIG = 1e12, WIN = 5, IDLE = 3;
  const visiting = () => typeof MP !== 'undefined' && !!MP.visit;
  /* MQ.e : le « monstre » qui sert de mannequin (les coups du jeu ne touchent que les monstres) */
  const MQ = {e: null, at: null, hits: [], first: 0, last: 0, dps: 0, lbl: null, lblT: 0, pending: null};

  /* ---------- le modèle du mannequin (paille sur un poteau) ---------- */
  function dummyModel() {
    const g = new THREE.Group();
    const post = CYL(0.12, 0.14, 1.2, 0x7a5230, 8); post.position.y = 0.6; g.add(post);
    const body = CYL(0.42, 0.36, 1.1, 0xe0c070, 10); body.position.y = 1.55; g.add(body);
    const belt = CYL(0.44, 0.44, 0.12, 0x8a3a2a, 10); belt.position.y = 1.25; g.add(belt);
    const head = SPH(0.32, 0xe8d090, null, 10, 8); head.position.y = 2.38; g.add(head);
    const arms = B(1.7, 0.18, 0.18, 0xd8b860); arms.position.y = 1.85; g.add(arms);
    const tgt = mesh(new THREE.CircleGeometry(0.22, 16), 0xd03030, {basic: true}); tgt.position.set(0, 1.6, 0.43); g.add(tgt);
    const base = CYL(0.5, 0.6, 0.12, 0x6a5a48, 10); base.position.y = 0.06; g.add(base);
    return g;
  }

  function spawnDummy(x, z) {
    removeDummy();
    const e = spawnMonster('slime'); if (!e) return null;
    e.pos.set(x, 0, z); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    e.def = Object.assign({}, e.def, {name: '🎯 Mannequin', size: 1, speed: 0, h: 2.4, hp: BIG, dmg: 0});
    e.level = 1; e.maxHp = BIG; e.hp = BIG; e.dmg = 0; e.spawned = true; e.b008 = true; e.noTame = true; /* 2.179 : on ne peut pas l'apprivoiser */ e.cd = 99;
    e.g.children.forEach(c => { c.visible = false; });
    e.g.add(dummyModel()); e.g.scale.setScalar(1);
    if (e.label) e.label.el.style.display = 'none';
    MQ.e = e; MQ.at = {x, z}; MQ.hits = []; MQ.dps = 0;
    MQ.lbl = addLabel(e.g, 3.2, '', 'portal'); label(true);
    return e;
  }
  function removeDummy() {
    const e = MQ.e; MQ.e = null;
    if (MQ.lbl) { MQ.lbl.el.remove(); const i = labels.indexOf(MQ.lbl); if (i >= 0) labels.splice(i, 1); MQ.lbl = null; }
    if (e && !e.dead) { enemySilentDeath(e, 1e9); e.g.visible = false; }
  }
  function label(force) {
    if (!MQ.lbl) return;
    if (!force && (MQ.lblT -= 1) > 0) return; MQ.lblT = 12;
    const s = ST();
    MQ.lbl.el.innerHTML = '🎯 Mannequin<br><small>' + (MQ.dps > 0 ? '⚡ ' + fmt(Math.round(MQ.dps)) + ' dégâts/s' : 'Tape-moi dessus !') + ' · 🏆 ' + fmt(Math.round(s.best)) + '</small>';
  }

  /* ---------- les dégâts reçus (on lit la vie perdue, puis on la remet au maximum) ---------- */
  HOOK.enemyTick.push(e => {
    if (!e.b008) return;
    /* jamais d’attaque, jamais de déplacement, pas de brûlure (elle compte en % de la vie : énorme ici) */
    e.cd = 99; e.root = 1; e.burn = 0; e.t = 0.1; e.kb.set(0, 0, 0); e.lift = 0;
    if (e.label) e.label.el.style.display = 'none';
    const lost = e.maxHp - e.hp;
    if (lost > 0) {
      const now = performance.now() / 1000;
      if (!MQ.hits.length || now - MQ.last > IDLE) MQ.first = now;
      MQ.hits.push([now, lost]); MQ.last = now; e.hp = e.maxHp;
    }
  });
  HOOK.kill.push(e => {
    /* le Grimoire du Néant bat tout d’un coup : le mannequin se relève */
    if (e && e.b008 && MQ.at) { const at = MQ.at; MQ.e = null; setTimeout(() => { if (MQ.at === at && !MQ.e) { spawnDummy(at.x, at.z); toast('🎯 Le mannequin se relève !', '#ffe27a'); } }, 1200); }
  });

  HOOK.tick.push(() => {
    if (!MQ.e) return;
    const now = performance.now() / 1000;
    MQ.hits = MQ.hits.filter(h => now - h[0] <= WIN);
    if (!MQ.hits.length || now - MQ.last > IDLE) { if (MQ.dps) { MQ.dps = 0; label(true); } return; }
    const span = Math.max(1, Math.min(WIN, now - MQ.first)), sum = MQ.hits.reduce((a, h) => a + h[1], 0);
    MQ.dps = sum / span;
    /* le record compte seulement après au moins 2 secondes de frappe */
    if (now - MQ.first >= 2 && MQ.dps > ST().best) {
      const s = ST(); s.best = Math.round(MQ.dps); const w = WEAPONS[curWeaponId()]; s.bestW = w ? w.name : '';
      if (!MQ.rec) { MQ.rec = true; dmgNum(MQ.e.pos, '🏆 Nouveau record !', '#ffd84a', 3.4); sfx('coin', 0.5); }
      persist();
    }
    if (now - MQ.last > 1) MQ.rec = false;
    label(false);
  });

  /* ---------- placé sur ta Base (pas chez un ami) ---------- */
  HOOK.world.push(id => {
    MQ.e = null; MQ.lbl = null; MQ.at = null; MQ.hits = []; MQ.dps = 0;
    if (id !== 'base' || visiting()) return;
    const cands = [[-6, 6], [6, 8], [-8, 2], [8, 3], [-4, 10], [4, -4]];
    const c = cands.find(([x, z]) => !colliders.some(o => Math.hypot(o.x - x, o.z - z) < (o.r || 1) + 1.6)) || cands[0];
    /* juste après la construction du monde, quand les autres modules ont posé leurs objets */
    setTimeout(() => { if (worldId === 'base' && !visiting() && !MQ.e) spawnDummy(c[0], c[1]); }, 400);
  });

  /* ---------- fenêtre ---------- */
  PANELS.b008_mannequin = {
    title: () => '🎯 Mannequin d’entraînement',
    html: () => {
      const s = ST();
      let h = item('Comment ça marche', 'Sur ta <b>Base</b>, un mannequin de paille attend tes coups. Tape dessus avec tes armes, tes sorts ou tes attaques spéciales : il affiche tes <b>dégâts par seconde</b> (sur les 5 dernières secondes). Il ne riposte jamais et ne donne pas de récompense : c’est pour comparer tes armes !');
      h += item('🏆 Ton record', fmt(s.best) + ' dégâts par seconde' + (s.bestW ? ' (avec ' + esc(s.bestW) + ')' : ''));
      if (MQ.e) h += item('⚡ En ce moment', MQ.dps > 0 ? fmt(Math.round(MQ.dps)) + ' dégâts par seconde' : 'Le mannequin attend tes coups.');
      h += `<div class="row" style="gap:6px;flex-wrap:wrap">${worldId === 'base' ? '' : '<button class="btn green" data-act="b008_go">Aller à ma Base</button>'}<button class="btn alt" data-act="b008_reset">Effacer mon record</button></div>`;
      return h;
    }
  };
  ACTS.b008_go = () => { closePanel(); if (worldId !== 'base') travel('base', 'dock', 'Base'); };
  ACTS.b008_reset = () => { const s = ST(); s.best = 0; s.bestW = ''; persist(); label(true); renderPanel(); };

  CMDS['/mannequin'] = () => openPanel('b008_mannequin');
  CMDS['/mannequinici'] = () => {
    if (!adm()) return;
    const a = player.rot || 0;
    spawnDummy(player.pos.x + Math.sin(a) * 3, player.pos.z + Math.cos(a) * 3);
    log('Admin : un mannequin est posé devant toi (il disparaît au prochain voyage).', '#c9bfff');
  };

  HELP_EXTRA.push('<div class="item"><b>🎯 Mannequin d’entraînement (/mannequin)</b><small>Sur ta Base, tape sur le mannequin de paille : il affiche tes dégâts par seconde et ton record. Parfait pour comparer tes armes. Il ne s’apprivoise pas.</small></div>');
  AIDE_EXTRA.push('🎯 Mannequin d’entraînement (/mannequin) : tes dégâts par seconde, sur ta Base');
  ACT_INFO['/mannequin'] = ['combat', '🎯 Mannequin d’entraînement', 'Sur ta Base, tape sur le mannequin : il affiche tes dégâts par seconde et garde ton record.'];
  ACTIVITIES.push(['🎯 Mannequin d’entraînement', '/mannequin']);
  CMD_EXTRA.push(['Mannequin d’entraînement', '/mannequin', false], ['Mannequin : en poser un devant moi', '/mannequinici', true]);
})();
