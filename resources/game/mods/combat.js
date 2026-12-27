/* Module combat : arbre de talents, classes, roulade d'esquive, parade au bouclier, monstres élites */
(() => {
  'use strict';

  /* ---------- sauvegarde ---------- */
  SAVE_MAPS.push('combat');
  const C = () => {
    if (!S.combat || typeof S.combat !== 'object' || Array.isArray(S.combat)) S.combat = {};
    const c = S.combat;
    if (!c.t || typeof c.t !== 'object' || Array.isArray(c.t)) c.t = {};
    return c;
  };

  /* ---------- talents ---------- */
  const TAL_MAX = 20;
  const TALENTS = [
    {k: 'force', icon: '⚔️', name: 'Force', per: '+2 % de dégâts par rang', v: 0.02},
    {k: 'vie', icon: '❤️', name: 'Vie', per: '+2 % de vie max par rang', v: 0.02},
    {k: 'vitesse', icon: '👟', name: 'Vitesse', per: '+1 % de vitesse par rang', v: 0.01},
    {k: 'mana', icon: '🔷', name: 'Mana', per: '+3 % de mana max par rang', v: 0.03},
    {k: 'crit', icon: '💥', name: 'Critique', per: '+1 % de chance de coup critique (dégâts ×2) par rang', v: 0.01}
  ];
  const rank = k => clamp(Math.floor(+C().t[k] || 0), 0, TAL_MAX);
  const spent = () => TALENTS.reduce((a, t) => a + rank(t.k), 0);
  const points = () => Math.max(0, (S.level || 1) + (+C().bonus || 0) - spent());

  /* ---------- classes ---------- */
  const CLASS_PRICE = 5000;
  const CLASSES = {
    guerrier: {icon: '🛡️', name: 'Guerrier', d: '+15 % de vie max, +10 % de dégâts au corps à corps'},
    mage: {icon: '🔮', name: 'Mage', d: '+30 % de mana max, +15 % de dégâts avec les bâtons et les livres magiques'},
    archer: {icon: '🏹', name: 'Archer', d: '+15 % de dégâts avec les arcs et les armes à distance, +10 % de vitesse'}
  };
  const cls = () => (CLASSES[C().classe] ? C().classe : null);
  const MAGIC = {staff: 1, book: 1, bolt: 1};
  const RANGED = {bow: 1, boomerang: 1, bomb: 1};

  /* ---------- multiplicateurs ---------- */
  HOOK.maxHp.push(() => (1 + rank('vie') * 0.02) * (cls() === 'guerrier' ? 1.15 : 1));
  HOOK.maxMana.push(() => (1 + rank('mana') * 0.03) * (cls() === 'mage' ? 1.3 : 1));
  HOOK.speed.push(() => (1 + rank('vitesse') * 0.01) * (cls() === 'archer' ? 1.1 : 1));
  HOOK.hit.push((e, wid, w) => {
    let m = 1 + rank('force') * 0.02;
    const t = w && w.type, c = cls();
    if (c === 'guerrier' && t === 'melee') m *= 1.1;
    if (c === 'mage' && MAGIC[t]) m *= 1.15;
    if (c === 'archer' && RANGED[t]) m *= 1.15;
    const cr = rank('crit');
    if (cr > 0 && Math.random() < cr * 0.01) {
      m *= 2;
      if (e && e.pos) dmgNum(e.pos, 'Critique !', '#ffd84a', (e.def.h || 1.5) * (e.def.size || 1) + 0.6);
    }
    if (e && e.elite === 'blinde') m *= 0.6;
    return m;
  });

  /* ---------- esquive et parade ---------- */
  const ST = {dodgeCd: 0, dodgeT: 0, invT: 0, dir: null, parryCd: 0, parryT: 0, shield: null};
  const canAct = () => running && !voyage && !player.dying && S.hp > 0 && !panelOpen && !mgOpen;

  function dodge() {
    if (!canAct()) return;
    if (ST.dodgeCd > 0) { dmgNum(player.pos, 'Roulade : attends un peu', '#c8d0e0', 2.4); return; }
    const a = player.rot || 0;
    ST.dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    ST.dodgeT = 0.25; ST.invT = 0.4; ST.dodgeCd = 1.5;
    const wet = player.swim || (typeof UW !== 'undefined' && UW.on);
    if (wet) sfx('splash', 0.1); else { for (let i = 0; i < 5; i++) puff(player.pos.x, player.pos.z, 0xe8e0d0); sfx('swing', 0.1); }
    C().roul = (C().roul || 0) + 1;
  }

  function parry() {
    if (!canAct()) return;
    if (ST.parryCd > 0) { dmgNum(player.pos, 'Bouclier : attends un peu', '#c8d0e0', 2.4); return; }
    ST.parryT = 0.35; ST.parryCd = 1;
    if (!ST.shield) {
      const mat = new THREE.MeshBasicMaterial({color: 0x8fd8ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false});
      ST.shield = new THREE.Mesh(new THREE.CircleGeometry(0.75, 24), mat);
      ST.shield.position.set(0, 1.1, 0.85);
    }
    if (ST.shield.parent !== playerGroup) playerGroup.add(ST.shield);
    ST.shield.visible = true;
    sfx('click', 0.1);
  }

  HOOK.hurt.push((dmg, src) => {
    if (ST.invT > 0) { dmgNum(player.pos, 'Esquivé !', '#bfe8ff', 2.4); return 0; }
    if (ST.parryT > 0 && src && src.pos) {
      if (typeof src.root === 'number' && !src.dead) { src.root = 1.5; dmgNum(src.pos, 'Paré !', '#8fd8ff', ((src.def && src.def.h) || 1.5) * ((src.def && src.def.size) || 1) + 0.4); }
      sparks(player.pos.clone().add(new THREE.Vector3(Math.sin(player.rot) * 0.9, 1.1, Math.cos(player.rot) * 0.9)), 0x8fd8ff, 10, 0.12);
      sfx('heavy', 0.1);
      C().pare = (C().pare || 0) + 1;
      return 0;
    }
    return 1;
  });

  HOOK.key.push(k => {
    if (k === 'k' && worldId !== 'bac_a_sable' && !document.body.classList.contains('k2clean')) { dodge(); return true; } /* dans le bac à sable, K sert à casser les cubes */
    if (k === 'o' && !document.body.classList.contains('k2clean')) { parry(); return true; } /* dans un jeu, O sert au jeu */
    return false;
  });

  /* ---------- boutons mobiles ---------- */
  let mob = null;
  function makeMobile() {
    /* 2.172 : rangés dans l’arc autour d’Attaque (maquette « Boutons de jeu ») : Parade en haut à gauche d’Attaque, Roulade juste à côté */
    const box = document.getElementById('mbtns');
    if (!IS_TOUCH || mob || !box) return;
    mob = {};
    const mk = (txt, bg, fn, right, bottom) => {
      const b = document.createElement('button');
      b.textContent = txt; b.setAttribute('aria-label', txt);
      b.style.cssText = `right:${right}px;bottom:${bottom}px;width:54px;height:54px;background:${bg};font-size:11px;touch-action:none;display:none`;
      b.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); fn(); });
      b.addEventListener('touchstart', ev => ev.stopPropagation(), {passive: true});
      box.appendChild(b); return b;
    };
    mob.bRoll = mk('Roulade', '#ffe7a8', dodge, 119, 78);
    mob.bPar = mk('Parade', '#bfe8ff', parry, 62, 114);
    mob.bRoll.id = 'bRoll'; mob.bPar.id = 'bPar'; /* 2.213 : pour la place des boutons */
  }
  function mobTick(dt) {
    if (!IS_TOUCH) return;
    makeMobile(); if (!mob) return;
    const show = running && !voyage && !panelOpen && !document.body.classList.contains('chatting');
    const d = show ? 'block' : 'none';
    if (mob.bRoll.style.display !== d) { mob.bRoll.style.display = d; mob.bPar.style.display = d; }
    if (!show) return;
    mob.bRoll.style.opacity = ST.dodgeCd > 0 ? '0.5' : '1';
    mob.bPar.style.opacity = ST.parryCd > 0 ? '0.5' : '1';
  }

  /* ---------- monstres élites ---------- */
  const ELITES = {
    rapide: 'rapide',
    explosif: 'explosif',
    regen: 'qui se soigne',
    invisible: 'invisible',
    blinde: 'blindé'
  };
  const ELITE_KEYS = Object.keys(ELITES);
  function eligible(e) {
    if (!e || e.dead || e.elite) return false;
    const d = e.def || {};
    if (d.boss || d.miniboss || d.ax || e.spawned || e.tame || e.gold != null || e.released || e.D || e.sboss || e.net) return false;
    if (W && (W.depart || W.tower)) return false;
    return e.def === ENEMIES[e.kind];
  }
  function makeElite(e, type) {
    type = ELITES[type] ? type : ELITE_KEYS[Math.floor(Math.random() * ELITE_KEYS.length)];
    e.elite = type; e.eliteBase = e.def;
    const add = {name: '⭐ Élite ' + e.def.name + ' ' + ELITES[type], size: e.def.size * 1.15};
    if (type === 'rapide') add.speed = (e.def.speed || 1) * 1.6;
    e.def = Object.assign({}, e.def, add);
    e.g.scale.setScalar(e.def.size);
    e.maxHp = Math.round(e.maxHp * 2.5); e.hp = e.maxHp;
    if (type === 'invisible') {
      const pairs = [], map = new Map();
      e.g.traverse(o => {
        if (!o.isMesh || !o.material) return;
        const one = m => { if (!map.has(m)) { const c2 = m.clone(); c2.transparent = true; if (m.userData.baseE) c2.userData.baseE = m.userData.baseE.clone(); map.set(m, c2); } return map.get(m); };
        pairs.push([o, o.material]);
        o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
      });
      e.eliteMats = pairs; e.eliteMatsList = e.mats;
      if (e.mats) e.mats = e.mats.map(m => map.get(m) || m);
      e.eliteClones = [...map.values()];
    }
    updateEnemyLabel(e);
    if (e.nmEl) e.nmEl.style.color = '#ffb347';
  }
  function unElite(e) {
    if (!e.elite) return;
    if (e.eliteMats) { e.eliteMats.forEach(([o, m]) => { o.material = m; }); if (e.eliteMatsList) e.mats = e.eliteMatsList; (e.eliteClones || []).forEach(m => m.dispose && m.dispose()); }
    if (e.eliteBase) e.def = e.eliteBase;
    e.elite = null; e.eliteBase = e.eliteMats = e.eliteMatsList = e.eliteClones = null;
    if (e.nmEl) e.nmEl.style.color = '';
  }

  window.cbElite = {make: makeElite, un: unElite}; /* pour les monstres créés par un admin (z160) */
  HOOK.spawn.push(e => { e.cbRoll = true; });
  HOOK.enemyTick.push((e, dt) => {
    if (e.cbRoll) { e.cbRoll = false; if (eligible(e) && Math.random() < 0.04) makeElite(e); }
    if (!e.elite) return;
    if (e.nmEl && e.nmEl.style.color !== 'rgb(255, 179, 71)') e.nmEl.style.color = '#ffb347';
    if (e.elite === 'regen' && e.hp < e.maxHp) {
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.02 * dt);
      e.cbRegT = (e.cbRegT || 0) - dt; if (e.cbRegT <= 0) { e.cbRegT = 0.5; updateEnemyLabel(e); }
    }
    if (e.elite === 'invisible' && e.eliteClones) {
      const op = 0.3 + 0.25 * (0.5 + 0.5 * Math.sin(e.t * 7)) * (Math.random() < 0.08 ? 0.3 : 1);
      e.eliteClones.forEach(m => { m.opacity = op; });
    }
  });
  HOOK.gold.push(e => (e && e.elite ? 3 : 1));
  HOOK.xp.push(e => (e && e.elite ? 3 : 1));
  HOOK.kill.push(e => {
    if (!e || !e.elite) return;
    const c = C(); c.elites = (c.elites || 0) + 1;
    if (Math.random() < 0.25) { S.inv.potion = (S.inv.potion || 0) + 1; toast('⭐ Élite vaincu ! Il laisse tomber une potion', '#ffc933'); }
    else toast('⭐ Élite vaincu ! Récompenses ×3', '#ffc933');
    if (e.elite === 'explosif') {
      for (let i = 0; i < 12; i++) puff(e.pos.x + (Math.random() - 0.5) * 4, e.pos.z + (Math.random() - 0.5) * 4, i % 2 ? 0xff8a3d : 0x6a6a72);
      sparks(e.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xff8a3d, 20, 0.2);
      sfx('heavy'); camShake = Math.max(camShake, 0.45);
      if (Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z) < 4) hurtPlayer(maxHp() * 0.2, null);
    }
    e.cbRestore = true;
  });

  /* ---------- boucle ---------- */
  HOOK.tick.push(dt => {
    ST.dodgeCd -= dt; ST.parryCd -= dt; ST.invT -= dt;
    if (ST.dodgeT > 0 && ST.dir) {
      ST.dodgeT -= dt;
      /* 2.217 : dans l'eau (on nage, sous l'eau, dans la mer) : un coup de nageoire, sans être ramené au bord de l'île */
      const wet = player.swim || (typeof UW !== 'undefined' && UW.on) || (typeof inSea === 'function' && inSea(player.pos.x, player.pos.z));
      if (wet) {
        const sx = player.pos.x, sz = player.pos.z; player.pos.addScaledVector(ST.dir, 14 * dt);
        const mx = typeof shapeMax === 'function' ? shapeMax() + 60 : R + 60, d = Math.hypot(player.pos.x, player.pos.z);
        if (d > mx && !(typeof UW !== 'undefined' && UW.on)) { player.pos.x = sx; player.pos.z = sz; }
        if (Math.random() < dt * 20) try { wxKick(player.pos.x, (typeof SWIM_Y !== 'undefined' ? SWIM_Y : 0) + 0.4, player.pos.z, 0xdff2ff, 3, 2, 1, 6); } catch (e) { void e; }
      } else {
        player.pos.addScaledVector(ST.dir, 24 * dt);
        const d = Math.hypot(player.pos.x, player.pos.z), lim = (typeof edgeAt === 'function' ? edgeAt(player.pos.x, player.pos.z) : R) - 1;
        if (d > lim && d > 0) { player.pos.x *= lim / d; player.pos.z *= lim / d; }
        if (Math.random() < dt * 25) puff(player.pos.x, player.pos.z, 0xe8e0d0);
      }
    }
    if (ST.parryT > 0) {
      ST.parryT -= dt;
      if (ST.shield) { ST.shield.material.opacity = 0.25 + 0.3 * Math.max(0, ST.parryT / 0.35); if (ST.parryT <= 0) ST.shield.visible = false; }
    }
    for (const e of enemies) {
      if (!e.dead) { if (e.cbWasDead) { e.cbWasDead = false; e.cbRoll = true; } continue; }
      e.cbWasDead = true;
      if (e.elite && !(e.deathT > 0)) { unElite(e); e.cbRestore = false; }
    }
    mobTick(dt);
  });
  HOOK.world.push(() => { ST.shield = null; ST.parryT = 0; });

  /* ---------- fenêtre ---------- */
  PANELS.combat_talents = {
    title: () => '🌟 Talents et classe',
    html: () => {
      const c = cls(), p = points();
      let h = '<div class="item"><b>🎭 Ta classe : ' + (c ? CLASSES[c].icon + ' ' + CLASSES[c].name : 'aucune') + '</b><small>' + (c ? CLASSES[c].d : 'Choisis une classe : le premier choix est gratuit.') + '</small></div>';
      h += '<div class="bgrid">';
      for (const k of Object.keys(CLASSES)) {
        const K = CLASSES[k], cur = c === k;
        h += '<div class="item"><b>' + K.icon + ' ' + K.name + '</b><small>' + K.d + '</small>';
        h += cur ? '<small>✅ Classe actuelle</small>' : '<button class="btn' + (c ? ' alt' : ' green') + '" data-act="combat_classe" data-k="' + k + '">' + (c ? 'Changer (' + fmt(CLASS_PRICE) + ' $)' : 'Choisir (gratuit)') + '</button>';
        h += '</div>';
      }
      h += '</div>';
      h += '<div class="item"><b>🌟 Points de talent : ' + fmt(p) + '</b><small>Tu gagnes 1 point à chaque niveau. Chaque talent monte jusqu’au rang ' + TAL_MAX + '. Remise à zéro gratuite.</small></div>';
      for (const t of TALENTS) {
        const r = rank(t.k);
        h += '<div class="item"><div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;justify-content:space-between"><div><b>' + t.icon + ' ' + t.name + ' · rang ' + r + ' / ' + TAL_MAX + '</b><small>' + t.per + ' (maintenant : +' + Math.round(r * t.v * 100) + ' %)</small></div>';
        h += r >= TAL_MAX ? '<small>MAX</small>' : '<button class="btn' + (p > 0 ? ' green' : ' alt') + '" data-act="combat_tal" data-k="' + t.k + '">+</button>';
        h += '</div></div>';
      }
      h += '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn red" data-act="combat_reset">Remettre les talents à zéro</button></div>';
      h += '<div class="item"><b>🤸 Combat</b><small>K (ou le bouton Roulade) : roulade d’esquive, tu es intouchable un court instant. O (ou le bouton Parade) : bouclier, un coup paré est annulé et le monstre est étourdi.</small></div>';
      return h;
    }
  };
  const rerender = () => {
    if (S.hp > maxHp()) S.hp = maxHp();
    if (S.mana > maxMana()) S.mana = maxMana();
    persist(); refreshHud(true);
    if (panelOpen) { const pb = $('#panelBody'), sc = pb ? pb.scrollTop : 0; renderPanel(); if (pb) pb.scrollTop = sc; }
  };
  ACTS.combat_tal = b => {
    const k = b.dataset.k; if (!TALENTS.some(t => t.k === k)) return;
    if (points() <= 0) { toast('Plus de points de talent : monte de niveau !', '#ff9a8b'); sfx('error'); return; }
    if (rank(k) >= TAL_MAX) { toast('Ce talent est déjà au maximum', '#ff9a8b'); return; }
    C().t[k] = rank(k) + 1; sfx('click'); achCheck(); rerender();
  };
  ACTS.combat_reset = () => {
    if (!spent()) { toast('Aucun talent à remettre à zéro', '#ff9a8b'); return; }
    C().t = {}; toast('Talents remis à zéro : tes points sont revenus', '#7ee0a1'); sfx('magic'); rerender();
  };
  function chooseClass(k) {
    if (!CLASSES[k]) { toast('Classes : guerrier, mage ou archer', '#ff9a8b'); return; }
    const c = C();
    if (cls() === k) { toast('Tu es déjà ' + CLASSES[k].name, '#ffc933'); return; }
    if (cls()) {
      if (S.gold < CLASS_PRICE) { toast('Il te faut ' + fmt(CLASS_PRICE) + ' $ pour changer de classe', '#ff9a8b'); sfx('error'); return; }
      S.gold = Math.round((S.gold - CLASS_PRICE) * 100) / 100;
    }
    c.classe = k; sfx('level');
    toast('Tu es maintenant ' + CLASSES[k].icon + ' ' + CLASSES[k].name + ' !', '#7ee0a1'); rerender();
  }
  ACTS.combat_classe = b => chooseClass(b.dataset.k);

  /* ---------- commandes ---------- */
  CMDS['/talents'] = () => openPanel('combat_talents');
  CMDS['/talent'] = CMDS['/talents'];
  CMDS['/classe'] = rest => {
    const k = norm(rest || '');
    if (k) chooseClass(k); else openPanel('combat_talents');
  };
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  CMDS['/talentsmax'] = () => {
    if (!admin()) return;
    C().bonus = (+C().bonus || 0) + 100; persist();
    log('+100 points de talent (test)', '#7ee0a1'); if (panelOpen === 'combat_talents') renderPanel();
  };
  CMDS['/elite'] = rest => {
    if (!admin()) return;
    const e = nearestEnemy(80);
    if (!e) { log('Aucun monstre proche', '#ff9a8b'); return; }
    if (e.def.boss || e.def.miniboss) { log('Pas sur un boss', '#ff9a8b'); return; }
    if (e.elite) unElite(e);
    const k = norm(rest || '').replace('regeneration', 'regen');
    makeElite(e, k);
    log('Monstre élite : ' + e.def.name, '#ffc933');
  };

  /* ---------- aide, activités, tutoriel, succès ---------- */
  HELP_EXTRA.push('<div class="item"><b>🌟 Arbre de talents</b><small>Tape /talents. Tu gagnes 1 point par niveau à placer dans Force, Vie, Vitesse, Mana ou Critique (20 rangs max chacun). Remise à zéro gratuite.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🎭 Classes</b><small>Tape /classe : Guerrier (plus de vie, corps à corps), Mage (plus de mana, bâtons et livres) ou Archer (arcs, armes à distance, vitesse). Premier choix gratuit, puis 5 000 $ pour changer.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🤸 Roulade et parade</b><small>K (ou le bouton Roulade sur mobile) : roulade rapide, tu es intouchable 0,4 s. O (ou le bouton Parade) : bouclier pendant un court instant, le coup est annulé et le monstre est étourdi.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>⭐ Monstres élites</b><small>Parfois, un monstre est un élite : plus de vie, un pouvoir (rapide, explosif, se soigne, invisible ou blindé) et des récompenses ×3, avec parfois une potion. Attention à l’explosion !</small></div>');
  AIDE_EXTRA.push('🌟 Talents (/talents) : 1 point par niveau à placer dans 5 talents');
  AIDE_EXTRA.push('🎭 Classes (/classe) : Guerrier, Mage ou Archer, chacun a ses bonus');
  AIDE_EXTRA.push('🤸 Roulade (K) et parade au bouclier (O) : évite ou bloque les coups des monstres');
  AIDE_EXTRA.push('⭐ Monstres élites : plus forts, avec un pouvoir, mais récompenses ×3');
  ACTIVITIES.push(['🌟 Talents et classe', '/talents']);
  CMD_EXTRA.push(['Arbre de talents', '/talents', false]);
  CMD_EXTRA.push(['Choisir une classe', '/classe', false]);
  CMD_EXTRA.push(['+100 points de talent (test)', '/talentsmax', true]);
  CMD_EXTRA.push(['Rendre élite le monstre le plus proche', '/elite', true]);
  TUTO_EXTRA.push({t: '🌟 Talents, classe et combat', d: 'Tape /talents pour placer tes points de talent et choisir ta classe (Guerrier, Mage ou Archer). En combat, K fait une roulade pour esquiver et O lève ton bouclier pour parer un coup.'});
  ACH.push({id: 'combat_elites', name: 'Chasseur d’élites', what: 'monstres élites vaincus', t: [10, 100, 500], title: 'Tueur d’élites', get: () => +C().elites || 0});
  ACH.push({id: 'combat_parade', name: 'Maître du bouclier', what: 'coups parés', t: [25, 250, 2500], title: 'Mur vivant', get: () => +C().pare || 0});
})();
