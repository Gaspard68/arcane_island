/* ===== Combat : jouer un monstre (/jouermonstre), l'épée qui parle (/armequiparle), défi à mains nues (/mainsnues), mercenaire (/mercenaire), revoir son combat (/revoir) ===== */
(() => {
  'use strict';
  const K = window.K2, {item, btn, row} = K, pick = a => a[Math.floor(Math.random() * a.length)];
  const lvl = () => clamp(S.level || 1, 1, 400), outdoors = () => W && !W.interior && !voyage;
  /* petite bulle de paroles au-dessus d'un personnage */
  const says = {};
  function say(id, obj, y, txt, col) {
    if (says[id]) { const o = says[id]; o.l.el.remove(); const i = labels.indexOf(o.l); if (i >= 0) labels.splice(i, 1); clearTimeout(o.t); }
    const l = addLabel(obj, y, `<span style="display:inline-block;max-width:230px;white-space:normal;background:#fff;color:#1d2340;border:2px solid ${col || '#b48cff'};border-radius:12px;padding:4px 9px;font:700 13px system-ui,sans-serif;text-shadow:none">${esc(txt)}</span>`);
    says[id] = {l, t: setTimeout(() => { l.el.remove(); const i = labels.indexOf(l); if (i >= 0) labels.splice(i, 1); delete says[id]; }, 4200)};
  }

  /* ================= 7. Jouer un monstre ================= */
  const MO = {k: null, c: null, until: 0, atk: 0}, MNEED = 50, MWAIT = 10 * 60000;
  const monsters = () => Object.keys(ENEMIES).filter(k => !ENEMIES[k].boss && !ENEMIES[k].miniboss && huntN(k) >= MNEED);
  const mScale = k => Math.min(1.7, ENEMIES[k].size || 1);
  function monster(k) {
    if (MO.c) { playerGroup.remove(MO.c.g); MO.c = null; P.g.visible = true; } MO.k = k; if (!k) { MO.until = 0; K.hud('k2mo', null); return; }
    if (player.riding) setRiding(false); mountResolve(k); MO.c = makeCreature(ENEMIES[k]); MO.c.g.scale.setScalar(mScale(k)); playerGroup.add(MO.c.g); P.g.visible = false;
  }
  PANELS.k2_monstre = {
    title: () => '👹 Jouer un monstre',
    html: () => {
      const L = monsters(), wait = (K.data('monstre', {last: 0}).last || 0) + MWAIT - Date.now(); let h = item('Deviens un monstre pendant 5 minutes', `Bats ${MNEED} fois un monstre pour pouvoir te transformer en lui. Attaque comme d’habitude pour mordre ou frapper ; la touche G (ou Spécial) lance sa vraie attaque spéciale. Tu peux recommencer 10 minutes après.`);
      if (MO.k) return h + item(`Tu es : ${esc(ENEMIES[MO.k].name)}`, `Encore ${K.mmss((MO.until - Date.now()) / 1000)}`) + btn('k2_mostop', 'Redevenir moi', '', 'red');
      if (wait > 0) h += item('Repos', `Prochaine transformation dans ${K.mmss(wait / 1000)}`);
      const near = Object.keys(ENEMIES).filter(k => !ENEMIES[k].boss && !ENEMIES[k].miniboss && huntN(k) > 0 && huntN(k) < MNEED).sort((a, b) => huntN(b) - huntN(a)).slice(0, 5);
      h += L.length ? `<div class="bgrid">${L.map(k => btn('k2_mogo', esc(ENEMIES[k].name), ` data-k="${k}"${wait > 0 ? ' disabled' : ''}`, 'violet')).join('')}</div>` : item('Aucun monstre pour l’instant', 'Continue à te battre !');
      return h + (near.length ? item('Bientôt', near.map(k => `${esc(ENEMIES[k].name)} : ${huntN(k)} / ${MNEED}`).join('<br>')) : '');
    }
  };
  ACTS.k2_mogo = b => { const k = b.dataset.k; if (!monsters().includes(k)) return; if (!outdoors() || W.depart) { K.bad('Va d’abord sur une île avec des monstres'); return; } const d = K.data('monstre', {last: 0}); if (Date.now() - (d.last || 0) < MWAIT) return; d.last = Date.now(); monster(k); MO.until = Date.now() + 300000; sfx('special', 0.2); puff(player.pos.x, player.pos.z, 0xb48cff); closePanel(); toast(`👹 Tu es un monstre : ${ENEMIES[k].name} !`, '#b48cff'); K.save(); };
  ACTS.k2_mostop = () => { monster(null); renderPanel(); };
  K.special = () => MO.k ? SPECIALS[MO.k] || null : null; /* lu par curSpecial dans le jeu */
  const mBase = () => (25 + S.level * 9) * 0.55 + effDmg(curWeaponId()) * 0.75; /* un peu moins fort que ta meilleure façon de te battre */
  function monsterAttack() {
    if (player.atkCd > 0) return; const t = nearestEnemy(9); if (t) player.rot = Math.atan2(t.pos.x - player.pos.x, t.pos.z - player.pos.z); const f = forward(), k = mScale(MO.k), reach = 2.2 + k; player.atkCd = 0.6; MO.atk = 0.3; player.combatT = 4; sfx('swing', 0.2);
    enemies.forEach(e => { if (e.dead) return; const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz); if (d < reach + 0.6 * e.def.size && (d < 1.5 || (dx * f.x + dz * f.z) / d > 0.3)) spHit(e, mBase(), '', f); });
  }

  /* ================= 10. Défi à mains nues ================= */
  const DID = 'k2_dojo', BELTS = [['Blanche', 0xf5f5f5], ['Jaune', 0xffd84a], ['Orange', 0xff9a3c], ['Verte', 0x4cc36b], ['Bleue', 0x3a8dff], ['Marron', 0x7a4a2a], ['Noire', 0x1d1d28]], BC = n => BELTS[n][0].toLowerCase();
  const FOES = [['pharaon', 'Élève Tika', 12, 1.5], ['momie', 'Maître Bandage', 15, 1.35], ['sentinelle', 'Garde de fer', 18, 1.2], ['golem', 'Poing de lave', 21, 1.1], ['golemcristal', 'Cristal vif', 24, 1], ['ange', 'Aile blanche', 28, 0.88], ['colosse', 'Grand Maître', 34, 0.78]];
  const DJ = {on: false, e: null, i: 0, hp: 100, cd: 2, wind: 0, ring: null, own: false}, BD = () => K.data('mains', {b: 0});
  K.world(DID, 'Dojo des mains nues', 'Sans arme et sans monture', 22, {ground: 0xc9a26a, sand: 0x8b5a2b, sea: 0x6fc3ef, sky: 0xffe0b8}, () => {
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; };
    add(CYL(11, 11, 0.12, 0xf0dcb0, 40), 0, 0.05, 0); const r = add(new THREE.Mesh(new THREE.RingGeometry(10.5, 11, 48), new THREE.MeshBasicMaterial({color: 0xc0392b, side: THREE.DoubleSide})), 0, 0.14, 0); r.rotation.x = -Math.PI / 2;
    [[-5, -14], [5, -14]].forEach(([x, z]) => { add(CYL(0.4, 0.5, 6, 0xc0392b, 10), x, 3, z); colliders.push({x, z, r: 0.7}); }); add(B(13, 0.6, 0.8, 0xc0392b), 0, 6.1, -14); add(B(11, 0.35, 0.6, 0x8b1e14), 0, 5.1, -14);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + 0.39, x = Math.cos(a) * 14, z = Math.sin(a) * 14; add(CYL(0.1, 0.12, 2.4, 0x5a3a22, 6), x, 1.2, z); add(B(0.7, 0.8, 0.7, 0xffc86b, {basic: true}), x, 2.6, z); }
    K.exit(0, 16, 0xff9a3c); interactables.push({pos: new THREE.Vector3(0, 0, 0), r: 3, label: 'Parler au dojo (E)', action: () => { if (!DJ.on) openPanel('k2_mains'); }});
  });
  function foe(i) {
    const f = FOES[i]; if (DJ.e) { enemySilentDeath(DJ.e, 1e9); DJ.e.g.visible = false; } const e = spawnMonster(f[0]); e.def = Object.assign({}, ENEMIES[f[0]], {name: f[1], size: 1.25}); e.g.scale.setScalar(1.25); e.spawned = true; e.k2dojo = true; e.level = lvl(); e.maxHp = e.hp = f[2]; e.dmg = 0; e.pos.set(0, 0, -7); e.home.set(0, 0, -7); e.cd = 1e9; updateEnemyLabel(e); DJ.e = e; DJ.i = i; DJ.cd = 1.6; DJ.wind = 0;
  }
  function dojo(i) { if (MO.k) monster(null); if (player.riding) setRiding(false); DJ.on = true; DJ.hp = 100; player.pos.set(0, 0, 6); player.rot = Math.PI; foe(i); closePanel(); toast(`🥋 Ceinture ${BC(i)} : bats ${FOES[i][1]} ! Quand le cercle rouge apparaît, éloigne-toi.`, '#ffc933'); }
  function dojoEnd(win) {
    const i = DJ.i; DJ.on = false; K.hud('k2dj', null); if (DJ.ring) { worldGroup.remove(DJ.ring); DJ.ring = null; } if (DJ.e) { if (!DJ.e.dead) enemySilentDeath(DJ.e, 1e9); DJ.e = null; } if (win === null) return;
    if (!win) { toast('🥋 Tu es au sol ! Respire et recommence (/mainsnues).', '#ff9a8b'); sfx('die', 0.2); return; }
    sfx('level', 0.3); if (i >= BD().b) { BD().b = i + 1; const g = 1000 * (i + 1) + lvl() * 60; S.gold += g; toast(`🥋 Ceinture ${BC(i)} gagnée ! +${fmt(g)} $`, '#ffc933'); wearBelt(); } else toast('🥋 Encore gagné, bravo !', '#7ee0a1'); K.save(); achCheck(); setTimeout(() => { if (worldId === DID && !DJ.on) openPanel('k2_mains'); }, 1500);
  }
  PANELS.k2_mains = {
    title: () => '🥋 Défi à mains nues',
    html: () => item('Seulement tes poings', 'Pas d’arme, pas de monture, pas d’animal : ton niveau ne compte pas. Frappe quand l’adversaire se repose, et éloigne-toi quand le cercle rouge apparaît. Chaque victoire donne une ceinture que les autres voient sur toi.')
      + (worldId === DID ? '' : row(btn('k2_dojogo', '🥋 Aller au dojo', '', 'green')))
      + BELTS.map(([n, c], i) => `<div class="item"><b><span style="display:inline-block;width:34px;height:12px;border-radius:4px;border:2px solid #1d2340;background:#${c.toString(16).padStart(6, '0')}"></span> Ceinture ${n.toLowerCase()} ${BD().b > i ? '✅' : ''}</b><small>Adversaire : ${esc(FOES[i][1])}</small>${worldId === DID && i <= BD().b ? btn('k2_dojofight', BD().b > i ? 'Rejouer' : 'Combattre', ` data-k="${i}"`, BD().b > i ? 'alt' : 'green') : ''}</div>`).join('')
  };
  ACTS.k2_dojogo = () => K.go(DID, '🥋 Dojo des mains nues', () => openPanel('k2_mains')); ACTS.k2_dojofight = b => { const i = +b.dataset.k; if (worldId === DID && i <= BD().b && i < 7) dojo(i); };
  function punch() {
    if (player.atkCd > 0) return; player.atkStyle = 'thrust'; player.atkDur = 0.26; player.atkT = 0; player.atkCd = 0.34; player.lastAtk = time; const e = DJ.e; if (!e || e.dead) return; const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz); player.rot = Math.atan2(dx, dz);
    if (d > 2.9) { sfx('swing', 0.1); return; } DJ.own = true; DJ.n = (DJ.n || 0) + 1; spHit(e, DJ.n % 4 === 0 ? 2 : 1, '', forward()); DJ.own = false; sfx('hit', 0.1);
  }
  const spHit0 = spHit; spHit = function (e) { if (e && e.k2dojo && !DJ.own) return; return spHit0.apply(this, arguments); };
  const hitEnemy0 = hitEnemy; hitEnemy = function (e) { if (e && e.k2dojo) return; return hitEnemy0.apply(this, arguments); };
  const ride0 = setRiding; setRiding = function (on) { if (on && (DJ.on || MO.k)) { K.bad(DJ.on ? 'Pas de monture dans le défi à mains nues' : 'Un monstre ne monte pas sur une monture'); return; } return ride0.apply(this, arguments); };
  const attack0 = attack; attack = function () { if (!SPEC.on) { if (DJ.on) return punch(); if (MO.k && !player.riding) return monsterAttack(); } return attack0.apply(this, arguments); };
  const mspecial0 = mountSpecial; mountSpecial = function () { if (DJ.on) { K.bad('Seulement tes poings !'); return; } return mspecial0.apply(this, arguments); };
  function dojoTick(dt) {
    if (!DJ.on) return; if (worldId !== DID) { dojoEnd(null); return; } const e = DJ.e; if (!e || e.dead) return; S.hp = Math.max(S.hp, maxHp() * 0.5); const f = FOES[DJ.i], d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
    if (DJ.wind > 0) {
      DJ.wind -= dt; e.root = 0.2; if (DJ.ring) DJ.ring.children[1].scale.setScalar(Math.max(0.01, 1 - DJ.wind / f[3])); if (DJ.wind <= 0) { worldGroup.remove(DJ.ring); const c = DJ.ring.position; DJ.ring = null; spRing(c.x, c.z, 3.4, 0xff3b3b, 0.35); sfx('heavy', 0.1); camShake = 0.25; if (Math.hypot(player.pos.x - c.x, player.pos.z - c.z) < 3.4 && (player.jy || 0) < 1.6) { DJ.hp -= 22 + DJ.i * 2; dmgNum(player.pos, 'Touché !', '#ff4d5e', 2.6); player.hurtFlash = 0.2; sfx('hurt', 0.1); if (DJ.hp <= 0) { dojoEnd(false); return; } } DJ.cd = 1.5 - DJ.i * 0.1 + Math.random() * 0.6; }
    } else { DJ.cd -= dt; if (DJ.cd <= 0 && d < 4) { DJ.wind = f[3]; const g = new THREE.Group(), mk = o => { const m = new THREE.Mesh(new THREE.CircleGeometry(3.4, 32), new THREE.MeshBasicMaterial({color: 0xff3b3b, transparent: true, opacity: o, depthWrite: false})); m.rotation.x = -Math.PI / 2; g.add(m); return m; }; mk(0.2); mk(0.35).position.y = 0.02; const u = DJ.i > 2 ? 0.5 : 0; g.position.set(e.pos.x + (player.pos.x - e.pos.x) * u, 0.2, e.pos.z + (player.pos.z - e.pos.z) * u); worldGroup.add(g); DJ.ring = g; } }
    e.cd = 1e9; e.aggro = true; K.hud('k2dj', `🥋 ${esc(f[1])} : ${Math.max(0, e.hp)} / ${e.maxHp} · Toi : ${'❤️'.repeat(Math.ceil(DJ.hp / 20))}`, '#ff9a3c');
  }
  let belt = null; const beltMesh = n => { const g = new THREE.Group(), m = B(0.96, 0.14, 0.62, BELTS[n][1]), q = B(0.12, 0.34, 0.06, BELTS[n][1]); m.position.y = -0.38; q.position.set(0.1, -0.55, 0.33); g.add(m, q); return g; };
  function wearBelt() { if (belt && belt.parent) belt.parent.remove(belt); belt = null; const n = S && S.k2 && S.k2.mains ? S.k2.mains.b : 0; if (n && P && P.torso) { belt = beltMesh(n - 1); P.torso.add(belt); } }
  /* les poings du dojo ne sont pas de vrais monstres : ni argent, ni carnet */
  const kill0 = killEnemy; killEnemy = function (e) { if (e && e.k2dojo) { if (!e.dead) { enemySilentDeath(e, 1e9); dojoEnd(true); } return; } return kill0.apply(this, arguments); };

  /* ================= 11. Mercenaire ================= */
  const MT = {
    guerrier: {n: 'Brako', t: 'Guerrier', i: '⚔️', d: 'Il fonce, il parle fort et il prend une partie des coups à ta place (−25 % de dégâts reçus).', c: {skin: 0xc98a5a, shirt: 0x8a8a96, pants: 0x4a2f1b, hair: 0x8b1e14}, w: 'epee', hello: ['On y va ! Où sont-ils ?', 'Mon épée s’ennuie, vite !'], kill: ['Et un de plus !', 'Trop facile !', 'Tu as vu ça ? Tu as vu ?!'], low: ['Derrière moi ! Je te protège !'], idle: ['Moi, j’ai jamais peur. Sauf des araignées.', 'On se bat quand ?']},
    archer: {n: 'Lisko', t: 'Archer', i: '🏹', d: 'Calme et un peu moqueur. Il tire de loin, vite et bien.', c: {skin: 0xf5c99b, shirt: 0x3f8a4a, pants: 0x5a4a2e, hair: 0xe8c87a, hat: 0x3f6b3a}, w: 'arc', hello: ['Essaie de ne pas te mettre devant ma flèche.', 'Je vise, tu cours. Ça marche ?'], kill: ['Dans le mille.', 'Je ne rate jamais. Enfin… presque.'], low: ['Recule un peu, tu vas tomber.'], idle: ['Joli coin. On voit bien les cibles.', 'J’ai compté mes flèches : il m’en reste plein.']},
    soigneur: {n: 'Mina', t: 'Soigneur', i: '💚', d: 'Très gentil personnage, toujours inquiet. Te soigne toutes les 6 secondes quand tu es blessé.', c: {skin: 0x8b5a3a, shirt: 0xffffff, pants: 0x7ee0a1, hair: 0x1d1d28}, w: null, hello: ['Tu as mangé ce matin ? C’est important !', 'Fais bien attention à toi, d’accord ?'], kill: ['Oh, le pauvre… mais bravo !', 'Ouf, c’est fini.'], low: ['Aïe aïe aïe ! Je te soigne tout de suite !'], idle: ['Bois un peu d’eau.', 'Tu veux un pansement ?']}
  };
  const ME = {h: null, pos: new THREE.Vector3(), cd: 0, talk: 20, k: null, near: null, atk: 9}, MD = () => K.data('merc', {k: null, until: 0}), mercPrice = () => 3000 + lvl() * 150, merc = () => S.k2 && S.k2.merc && MT[S.k2.merc.k] && S.k2.merc.until > srvNow() ? S.k2.merc.k : null;
  const mSay = (l, d) => { const k = merc(); if (!k || !ME.h || ME.talk > (d || 0)) return; ME.talk = 9; say('merc', ME.h.g, 3, pick(MT[k][l]), '#7ee0a1'); };
  function mercMesh(k) { const h = makeHumanoid(MT[k].c); if (MT[k].w) { const w = holdForward(makeWeaponMesh(MT[k].w)); (w.userData.left ? h.handL : h.hand).add(w); w.rotation.x = w.userData.rest || 0; } else { const s = CYL(0.05, 0.05, 1.6, 0x8b5a2b, 6); s.position.y = 0.2; h.hand.add(s); const l = glowSprite(0x7ee0a1, 0.8); l.position.y = 1; h.hand.add(l); } return h; }
  function mercShow() { ME.h = null; const k = merc(); ME.k = k; if (!k || !outdoors() || W.arena || worldId === DID) return; ME.h = mercMesh(k); ME.pos.set(player.pos.x - 1.6, 0, player.pos.z + 1.6); worldGroup.add(ME.h.g); addLabel(ME.h.g, 2.7, `${MT[k].i} ${MT[k].n}`, 'tame'); }
  const mercHit = (e, f) => spHit(e, (25 + S.level * 9) * 0.5 * f, '', new THREE.Vector3(e.pos.x - ME.pos.x, 0, e.pos.z - ME.pos.z).normalize());
  function mercTick(dt) {
    const k = merc(); if (!k) { if (ME.k) { ME.k = null; if (ME.h) { worldGroup.remove(ME.h.g); clearLbl(ME.h.g); ME.h = null; } toast('🤝 L’heure est finie : ton mercenaire rentre chez lui. Merci !', '#c9bfff'); MD().k = null; K.save(); } return; }
    if (ME.k !== k) mercShow(); if (!ME.h) return; ME.talk -= dt; ME.cd -= dt; ME.atk += dt; const T = MT[k]; let tx = player.pos.x - Math.sin(player.rot) * 1.4 + Math.cos(player.rot) * 1.6, tz = player.pos.z - Math.cos(player.rot) * 1.4 - Math.sin(player.rot) * 1.6, stop = 0.5, look = null;
    let e = null, bd = 13; for (const o of enemies) { if (o.dead || o.tame || o.k2dojo || !(o.aggro || o.hp < o.maxHp)) continue; const d = Math.hypot(o.pos.x - player.pos.x, o.pos.z - player.pos.z); if (d < bd) { bd = d; e = o; } }
    if (e && k !== 'soigneur') { look = e.pos; const d = Math.hypot(e.pos.x - ME.pos.x, e.pos.z - ME.pos.z), reach = k === 'archer' ? 11 : 1.8 + 0.6 * e.def.size; tx = e.pos.x; tz = e.pos.z; stop = reach; if (d <= reach + 0.3 && ME.cd <= 0) { ME.cd = k === 'archer' ? 0.9 : 0.75; ME.atk = 0; if (k === 'archer') { const m = makeArrow(0xa0773f), v = new THREE.Vector3(e.pos.x - ME.pos.x, 0, e.pos.z - ME.pos.z).normalize(); m.position.set(ME.pos.x, ME.h.g.position.y + 1.4, ME.pos.z); m.rotation.y = Math.atan2(v.x, v.z); scene.add(m); projectiles.push({mesh: m, vel: v.multiplyScalar(28), life: 0.7, sp: {dmg: (25 + S.level * 9) * 0.45, fx: ''}, w: {effect: ''}, hit: new Set()}); } else mercHit(e, 0.5); } }
    if (k === 'soigneur' && ME.cd <= 0 && S.hp > 0 && S.hp < maxHp() * 0.85) { ME.cd = 6; ME.atk = 0; S.hp = Math.min(maxHp(), S.hp + maxHp() * 0.18); dmgNum(player.pos, '+soin', '#7ee0a1', 2.6); spRing(player.pos.x, player.pos.z, 2, 0x7ee0a1, 0.5); mSay('low', 6); }
    const dx = tx - ME.pos.x, dz = tz - ME.pos.z, d = Math.hypot(dx, dz); if (Math.hypot(player.pos.x - ME.pos.x, player.pos.z - ME.pos.z) > 26) { ME.pos.set(player.pos.x - 1, 0, player.pos.z - 1); puff(ME.pos.x, ME.pos.z, 0xffffff); } const mv = d > stop; if (mv) { const s = Math.min(d - stop, Math.max(8, d * 1.6) * dt); ME.pos.x += dx / d * s; ME.pos.z += dz / d * s; }
    const g = ME.h.g; g.position.set(ME.pos.x, Math.max(-1.2, groundAt(ME.pos.x, ME.pos.z)), ME.pos.z); const want = look ? Math.atan2(look.x - ME.pos.x, look.z - ME.pos.z) : mv ? Math.atan2(dx, dz) : player.rot, a = Math.atan2(Math.sin(want - g.rotation.y), Math.cos(want - g.rotation.y)); g.rotation.y += a * Math.min(1, dt * 9); walkAnim(ME.h, time, mv ? 1 : 0);
    ME.h.torso.rotation.set(0, 0, 0); if (ME.atk < 0.45) { const y = g.position.y; poseAttack(k === 'archer' ? 'bow' : k === 'soigneur' ? 'staff' : 'slashR', ME.atk / 0.45, ME.h, true); g.position.set(ME.pos.x, y, ME.pos.z); } else ME.h.armR.rotation.x = -0.2; if (S.hp < maxHp() * 0.3) mSay('low', 3); else mSay('idle', -40);
  }
  const clearLbl = o => { labels = labels.filter(l => l.obj !== o || (l.el.remove(), false)); };
  PANELS.k2_merc = {
    title: () => '🤝 Mercenaire',
    html: () => { const k = merc(); let h = item('Un compagnon de combat pendant 1 heure', 'Il te suit partout dehors et se bat avec toi. Chacun a son caractère !'); if (k) return h + item(`${MT[k].i} ${MT[k].n} est avec toi`, `Encore ${K.mmss((MD().until - srvNow()) / 1000)}`) + btn('k2_mercbye', 'Lui dire au revoir', '', 'red'); Object.keys(MT).forEach(q => { h += `<div class="item"><b>${MT[q].i} ${MT[q].n}, ${MT[q].t.toLowerCase()}</b><small>${MT[q].d}</small>${btn('k2_mercgo', `Engager 1 h (${fmt(mercPrice())} $)`, ` data-k="${q}"`, 'green')}</div>`; }); return h; }
  };
  ACTS.k2_mercgo = b => { if (merc() || !MT[b.dataset.k]) return; const p = mercPrice(); if (S.gold < p) { K.bad(`Il te faut ${fmt(p)} $`); return; } S.gold -= p; const d = MD(); d.k = b.dataset.k; d.until = srvNow() + 3600000; sfx('coin'); K.save(); mercShow(); closePanel(); ME.talk = 0; mSay('hello', 1); if (!ME.h) toast('🤝 Ton mercenaire t’attend dehors.', '#7ee0a1'); };
  ACTS.k2_mercbye = () => { if (!confirm('Dire au revoir à ton mercenaire ? L’argent n’est pas rendu.')) return; MD().until = 0; renderPanel(); };
  HOOK.hurt.push(() => merc() === 'guerrier' && ME.h ? 0.75 : 1);

  /* ================= 8. L'épée qui parle ================= */
  const TW = 'k2_bavarde'; WEAPONS[TW] = {name: 'Bavarde, l’épée qui parle', type: 'melee', icon: 'sword', range: 3.6, arc: 2.2, cd: 0.4, color: 0xff9ad9, glow: true, quest: true, get dmg() { return 30 + Math.round(lvl() * 3.5); }};
  const TD = () => K.data('epee', {n: 0, off: 0, sulk: 0}), hasTW = () => S.weapons && S.weapons.includes(TW), inHand = () => curWeaponId() === TW, LT = {cd: 6, low: 0};
  const L = {
    kill: ['Et hop, au suivant !', 'Tu as vu mon reflet ? Magnifique.', 'Celui-là sentait mauvais.', 'Je m’appelle Bavarde, retiens bien, monstre !', 'On fait une bonne équipe, toi et moi.', 'Un point pour moi. Bon, un demi pour toi.'],
    boss: ['Lui, je le raconterai à toutes les autres épées !', 'Énorme ! On est des légendes !'], low: ['Bois une potion ! Vite !', 'Recule, tu es tout pâle !'], big: ['Attention, il est gros celui-là. Tourne autour !', 'Regarde le sol : si c’est rouge, on court !'], rain: ['Il pleut… je vais rouiller !'], night: ['Il fait nuit. J’ai un peu peur, mais ne le répète pas.'],
    idle: ['Tu savais que je faisais 3 kilos ? Dont deux de charme.', 'On va se battre ou on regarde l’herbe pousser ?', 'Une fois, j’ai coupé un nuage. Presque.', 'Tu me polirais un peu la lame ?'], sulk: ['Hum. Tu te souviens de moi, maintenant ?', 'Je ne te parle plus. …Bon, un peu.', 'Va donc jouer avec tes autres armes.'], happy: ['Bon… je te pardonne. On est amis !'], first: ['Bonjour ! Enfin quelqu’un à qui parler !']
  };
  const speak = (k, cd) => { if (!inHand() || LT.cd > 0 || !weaponMesh) return; LT.cd = cd || 9; const t = pick(L[k]); say('epee', playerGroup, 3.6, '🗡️ ' + t, '#ff9ad9'); tone(520 + Math.random() * 260, 0.09, {type: 'triangle', vol: 0.05}); setTimeout(() => tone(620 + Math.random() * 260, 0.1, {type: 'triangle', vol: 0.05}), 110); };
  const findTW = () => { giveWeapon(TW); TD().n = 0; TD().sulk = 0; TD().off = 0; sfx('level', 0.4); toast('🗡️ Incroyable ! Tu as trouvé Bavarde, l’épée qui parle !', '#ff9ad9'); K.save(); achCheck(); };
  HOOK.kill.push(e => {
    if (!hasTW()) { if (!(S.chest && S.chest[TW]) && !e.k2dojo && Math.random() < (e.def.boss ? 0.03 : e.def.miniboss ? 0.015 : 0.0008)) findTW(); return; }
    const d = TD(); if (inHand()) { d.n++; d.off = 0; if (d.sulk > 0) { d.sulk--; if (!d.sulk) { LT.cd = 0; speak('happy'); toast('🗡️ Bavarde ne boude plus : elle frappe à pleine force !', '#ff9ad9'); } else speak('sulk', 7); } else if (e.def.boss || e.def.miniboss) { LT.cd = 0; speak('boss'); } else if (Math.random() < 0.3) speak('kill'); } else if (++d.off === 100) { d.sulk = 10; toast('🗡️ Bavarde boude : tu ne l’utilises plus ! (Bats 10 monstres avec elle pour te faire pardonner.)', '#ff9ad9'); }
    mSay('kill', -2);
  });
  HOOK.hit.push((e, wid) => wid === TW && TD().sulk > 0 ? 0.7 : 1);
  function talkTick(dt) { LT.cd -= dt; if (!inHand() || LT.cd > 0) return; if (S.hp > 0 && S.hp < maxHp() * 0.3) speak('low', 12); else if (enemies.some(e => !e.dead && e.aggro && (e.def.boss || e.def.miniboss))) speak('big', 20); else if (LT.cd < -45) speak(TD().sulk ? 'sulk' : 'idle', 5); }
  PANELS.k2_epee = {title: () => '🗡️ L’épée qui parle', html: () => item('Bavarde', 'Une épée très rare : n’importe quel monstre peut la laisser tomber, et encore plus souvent les boss. Elle commente tes combats, te donne des conseils et devient plus forte avec ton niveau. Mais si tu bats 100 monstres sans elle, elle boude !') + (hasTW() ? item('Elle est à toi !', `${TD().n} monstres vaincus ensemble. ${TD().sulk ? `😤 Elle boude : encore ${TD().sulk} monstres à vaincre avec elle.` : '😊 Elle est de bonne humeur.'}`) : item('Pas encore trouvée', 'Continue à te battre…'))};

  /* ================= 50. Revoir son combat ================= */
  const RID = 'k2_cinema', RKEY = 'ai_revoir', RC = {buf: [], t: 0, after: 0, boss: null}, RP = {d: null, t: 0, play: true, sp: 1, view: 0, yaw: 0.6, a: [], cur: null};
  const load = () => { try { return JSON.parse(localStorage.getItem(RKEY + ((typeof account !== 'undefined' && account && account.id) || '')) || '[]'); } catch (e) { return []; } }, r1 = v => Math.round(v * 100) / 100;
  window.revoir147 = load; /* liste 10 : le cinéma de la maison */
  const isBig = e => e.def.boss || e.def.miniboss || e.graid || e.sboss;
  function snap() { const L2 = enemies.filter(e => !e.dead && !e.tame && e.g.visible && (isBig(e) || (e.aggro && e.pos.distanceTo(player.pos) < 14))).slice(0, 6); return {p: [r1(player.pos.x), r1(player.pos.z), r1((player.jy || 0) - groundAt(player.pos.x, player.pos.z)), r1(player.rot), Math.round(100 * S.hp / maxHp())], a: player.atkT < 1 ? [player.atkStyle || 'slashR', r1(player.atkT), r1(player.atkDur || 0.3)] : 0, e: L2.map(e => [enemies.indexOf(e), e.kind, r1(e.pos.x), r1(e.pos.z), r1(e.g.rotation.y), Math.round(100 * e.hp / e.maxHp), r1(e.def.size), e.def.name])}; }
  function recTick(dt) {
    if (worldId === RID || !outdoors()) { RC.buf = []; RC.boss = null; return; } RC.t -= dt; if (RC.t > 0) return; RC.t = 0.1; RC.buf.push(snap()); if (RC.buf.length > 200) RC.buf.shift();
    if (RC.boss && --RC.after <= 0) { const d = {n: RC.boss, w: worldId, at: Date.now(), f: RC.buf.slice()}; RC.boss = null; try { const l = load(); l.unshift(d); localStorage.setItem(RKEY + ((typeof account !== 'undefined' && account && account.id) || ''), JSON.stringify(l.slice(0, 3))); toast('🎬 Victoire gardée ! Revois ton combat avec /revoir', '#c9bfff'); } catch (e) { void e; } }
  }
  HOOK.kill.push(e => { if (isBig(e) && !e.k2dojo) { RC.boss = e.def.name; RC.after = 12; } });
  PANELS.k2_revoir = {title: () => '🎬 Revoir mon combat', html: () => { const l = load(); return item('Tes 3 dernières victoires contre un boss', 'Le jeu garde les 20 dernières secondes. Regarde-les au ralenti et sous tous les angles ! Elles restent sur cet appareil.') + (l.length ? l.map((d, i) => `<div class="item"><b>🏆 ${esc(d.n)}</b><small>${new Date(d.at).toLocaleString()} · ${esc(WORLDS[d.w] ? WORLDS[d.w].name : '')}</small>${btn('k2_rvgo', '▶️ Regarder', ` data-k="${i}"`, 'green')}</div>`).join('') : item('Rien à revoir', 'Bats un boss ou un mini-boss, puis reviens ici.')); }};
  ACTS.k2_rvgo = b => { const d = load()[+b.dataset.k]; if (!d || !d.f.length) return; if (MO.k) monster(null); let x = 0, z = 0; d.f.forEach(f => { x += f.p[0]; z += f.p[1]; }); x /= d.f.length; z /= d.f.length; RP.d = d; RP.cx = x; RP.cz = z; RP.t = 0; RP.play = true; RP.sp = 1; RP.view = 0; K.go(RID, '🎬 ' + esc(d.n), () => ctrl()); };
  K.world(RID, 'Salle de cinéma', 'Revois ta victoire', 60, {ground: 0x6f9a5c, sand: 0x5a7a4c, sea: 0x3a4a80, sky: 0x5a68a8, space: true}, () => { RP.a = new Map(); });
  const VIEWS = ['🎥 Autour', '🧍 Derrière toi', '👁️ Yeux du boss', '🦅 D’en haut'];
  function ctrl() {
    if (worldId === RID) K.clean(!!RP.d, true);
    let el = document.getElementById('k2ctrl'); if (worldId !== RID || !RP.d) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'k2ctrl'; el.className = 'card pe'; el.style.cssText = 'position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:40;padding:8px;width:min(560px,calc(100vw - 24px));box-sizing:border-box;text-align:center'; document.body.appendChild(el);
      el.addEventListener('click', ev => { const b = ev.target.closest('[data-b]'); if (!b) return; const a = b.dataset.b; if (a === 'pp') { RP.play = !RP.play; if (RP.play && RP.t >= RP.d.f.length - 1.01) RP.t = 0; } else if (a === 'sp') RP.sp = RP.sp === 1 ? 0.5 : RP.sp === 0.5 ? 0.25 : 1; else if (a === 'q') { K.back(); return; } else RP.view = +a; ctrl(); });
      el.addEventListener('input', ev => { if (ev.target.id === 'k2seek') { RP.t = +ev.target.value; RP.play = false; } else if (ev.target.id === 'k2yaw') RP.yaw = +ev.target.value; }); }
    const b = (a, t, c) => `<button class="btn ${c || 'alt'}" data-b="${a}" style="min-height:40px;padding:2px 10px">${t}</button>`;
    el.innerHTML = `<input id="k2seek" type="range" min="0" max="${RP.d.f.length - 1}" step="0.1" value="${RP.t}" aria-label="Moment du combat" style="width:100%"><div class="row" style="gap:6px;flex-wrap:wrap;justify-content:center">${b('pp', RP.play ? '⏸ Pause' : '▶️ Lire', 'green') + b('sp', `Vitesse ×${RP.sp}`) + VIEWS.map((v, i) => b(i, v, RP.view === i ? 'violet' : 'alt')).join('') + b('q', 'Quitter', 'red')}</div>${RP.view === 0 ? `<label style="display:block;font-size:13px">Tourner autour <input id="k2yaw" type="range" min="0" max="6.28" step="0.02" value="${RP.yaw}" style="width:60%"></label>` : ''}`;
  }
  const lerpA = (a, b, u) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u;
  function replayTick(dt) {
    if (worldId !== RID || !RP.d) { if (document.getElementById('k2ctrl')) ctrl(); return; } const F = RP.d.f, n = F.length - 1; if (RP.play) { RP.t += dt * 10 * RP.sp; if (RP.t >= n) { RP.t = n; RP.play = false; ctrl(); } const s = document.getElementById('k2seek'); if (s && document.activeElement !== s) s.value = RP.t; }
    const i = Math.min(n, Math.floor(RP.t)), u = RP.t - i, A = F[i], B2 = F[Math.min(n, i + 1)], x = lerp(A.p[0], B2.p[0], u) - RP.cx, z = lerp(A.p[1], B2.p[1], u) - RP.cz; RP.cur = {x, z, rot: lerpA(A.p[3], B2.p[3], u), mv: Math.hypot(A.p[0] - B2.p[0], A.p[1] - B2.p[1]) > 0.12};
    if (player.riding) setRiding(false); player.pos.set(x, 0, z); player.jy = Math.max(0, lerp(A.p[2], B2.p[2], u)); player.vy = 0; player.atkCd = 1; player.pending = null; if (A.a) { player.atkStyle = A.a[0]; player.atkDur = 1e6; player.atkT = Math.min(0.99, A.a[1] + u * 0.1 / A.a[2]); } else player.atkT = 1;
    const seen = new Set(); let boss = null; A.e.forEach(q => { const o = B2.e.find(w => w[0] === q[0]) || q; let a = RP.a.get(q[0]); if (!a) { mountResolve(q[1]); if (!ENEMIES[q[1]]) return; a = makeCreature(ENEMIES[q[1]]); a.g.scale.setScalar(q[6]); worldGroup.add(a.g); a.l = addLabel(a.g, (ENEMIES[q[1]].h || 2) * 0.95, ''); RP.a.set(q[0], a); } seen.add(q[0]); a.g.visible = true; a.l.el.style.display = ''; const ex = lerp(q[2], o[2], u) - RP.cx, ez = lerp(q[3], o[3], u) - RP.cz, mv = Math.hypot(q[2] - o[2], q[3] - o[3]) > 0.05; a.g.position.set(ex, 0, ez); a.g.rotation.y = lerpA(q[4], o[4], u); a.anim(RP.t / 10, mv); const h = `${esc(q[7])} · ${q[5]} %`; if (a.h !== h) { a.h = h; a.l.el.innerHTML = h; } if (!boss || q[6] > boss.s) boss = {a, s: q[6], h: (ENEMIES[q[1]].h || 2)}; });
    RP.a.forEach((a, k) => { if (!seen.has(k)) { a.g.visible = false; a.l.el.style.display = 'none'; } }); RP.boss = boss || RP.boss; K.hud('k2rv', `🎬 ${esc(RP.d.n)} · ${(RP.t / 10).toFixed(1)} s · Ta vie : ${A.p[4]} %`, '#c9bfff');
  }
  function replayCam() {
    const c = RP.cur; if (!c) return; const y = playerGroup.position.y + 1.4, b = RP.boss && RP.boss.a.g.position; let tx = c.x, ty = y, tz = c.z; if (RP.view === 0) { if (b) { tx = (c.x + b.x) / 2; tz = (c.z + b.z) / 2; } camera.position.set(tx + Math.sin(RP.yaw) * 15, 7, tz + Math.cos(RP.yaw) * 15); } else if (RP.view === 1) { camera.position.set(c.x - Math.sin(c.rot) * 6, y + 2.2, c.z - Math.cos(c.rot) * 6); tx += Math.sin(c.rot) * 4; tz += Math.cos(c.rot) * 4; } else if (RP.view === 2 && b) { const d = Math.hypot(c.x - b.x, c.z - b.z) || 1, r = RP.boss.s * 0.9; camera.position.set(b.x + (c.x - b.x) / d * r, RP.boss.h * 0.85 + 0.5, b.z + (c.z - b.z) / d * r); } else camera.position.set(c.x, 24, c.z + 6); camera.lookAt(tx, ty, tz); camPos.copy(camera.position);
  }
  const update0 = update; update = function (dt) { const r = update0(dt); if (worldId === RID && RP.d) replayCam(); return r; };
  HOOK.speed.push(() => worldId === RID ? 0 : 1);

  /* ================= Boucle ================= */
  HOOK.tick.push(dt => {
    if (MO.k) { const left = MO.until - Date.now(); if (left <= 0) { monster(null); toast('👹 Tu redeviens toi-même !', '#b48cff'); } else K.hud('k2mo', `👹 ${esc(ENEMIES[MO.k].name)} · ${K.mmss(left / 1000)}`, '#b48cff'); MO.atk -= dt; }
    dojoTick(dt); mercTick(dt); talkTick(dt); recTick(dt); replayTick(dt);
  });
  let lx = 0, lz = 0;
  HOOK.world.push(id => {
    K.hud('k2rv', null); if (id !== RID) RP.d = null; ctrl(); ME.k = null; mercShow(); ME.talk = 3; if (!belt || !belt.parent || !playerGroup.getObjectById(belt.id)) wearBelt();
    animated.push(() => {
      if (belt && P.torso && belt.parent !== P.torso) wearBelt();
      if (MO.c) { P.g.visible = false; const mv = Math.hypot(player.pos.x - lx, player.pos.z - lz) > 0.015; lx = player.pos.x; lz = player.pos.z; if (weaponMesh) weaponMesh.visible = false; MO.c.anim(time, mv); MO.c.g.position.z = MO.atk > 0 ? Math.sin(MO.atk / 0.3 * Math.PI) * 0.9 : 0; }
      if (DJ.on && weaponMesh) weaponMesh.visible = false;
      if (worldId === RID && RP.cur) { playerGroup.rotation.y = RP.cur.rot; if (player.atkT >= 1) walkAnim(P, RP.t / 10, RP.cur.mv ? 1 : 0); }
    });
  });
  HOOK.start.push(() => { monster(null); DJ.on = false; ME.k = null; ME.h = null; RP.d = null; setTimeout(() => { if (S) { wearBelt(); mercShow(); } }, 800); });
  HOOK.state.push(st => { if (MO.k) st.k2m = MO.k; const c = merc(); if (c && ME.h) st.k2c = c; if (S.k2 && S.k2.mains && S.k2.mains.b) st.k2b = S.k2.mains.b; });
  HOOK.remote.push((Rm, p) => {
    if (!Rm || !Rm.root) return; const m = ENEMIES[p.k2m] ? p.k2m : null, c = MT[p.k2c] ? p.k2c : null, b = BELTS[(p.k2b | 0) - 1] ? p.k2b | 0 : 0;
    if ((Rm.k2mo || null) !== m) { Rm.k2mo = m; if (Rm.k2moM) Rm.root.remove(Rm.k2moM.g); Rm.k2moM = null; if (Rm.h) Rm.h.g.visible = !m; if (m) { mountResolve(m); Rm.k2moM = makeCreature(ENEMIES[m]); Rm.k2moM.g.scale.setScalar(mScale(m)); Rm.root.add(Rm.k2moM.g); } }
    if (Rm.k2moM) { if (Rm.h) Rm.h.g.visible = false; Rm.k2moM.anim(time, !!p.m); }
    if ((Rm.k2me || null) !== c) { Rm.k2me = c; if (Rm.k2meM) Rm.root.remove(Rm.k2meM.g); Rm.k2meM = null; if (c) { Rm.k2meM = mercMesh(c); Rm.k2meM.g.position.set(1.6, 0, -1.4); Rm.root.add(Rm.k2meM.g); } } if (Rm.k2meM) walkAnim(Rm.k2meM, time, p.m ? 1 : 0);
    if (Rm.h && Rm.h.torso && (Rm.k2be || 0) !== b || (b && Rm.k2beM && Rm.h && Rm.k2beM.parent !== Rm.h.torso)) { if (Rm.k2beM && Rm.k2beM.parent) Rm.k2beM.parent.remove(Rm.k2beM); Rm.k2be = b; Rm.k2beM = b ? beltMesh(b - 1) : null; if (b) Rm.h.torso.add(Rm.k2beM); }
  });

  K.add({cmd: '/jouermonstre', panel: 'k2_monstre', cat: 'combat', title: '👹 Jouer un monstre', desc: 'Deviens 5 minutes un monstre que tu as battu 50 fois, avec ses vraies attaques.', test: ['/monstreok', 'J’ai battu 50 fois les monstres d’ici', () => { S.hunt = S.hunt || {}; enemies.forEach(e => { const k = huntKey(e); S.hunt[k] = Math.max(50, S.hunt[k] || 0); }); K.data('monstre', {last: 0}).last = 0; log('C’est fait : regarde /jouermonstre', '#7ee0a1'); }]});
  K.add({cmd: '/armequiparle', panel: 'k2_epee', cat: 'combat', title: '🗡️ L’épée qui parle', desc: 'Une épée très rare qui commente tes combats, te conseille, et boude si tu ne l’utilises plus.', test: ['/bavarde', 'Recevoir l’épée qui parle', findTW]});
  K.add({cmd: '/mainsnues', panel: 'k2_mains', cat: 'combat', title: '🥋 Défi à mains nues', desc: 'Combats sans arme ni monture et gagne tes ceintures, de la blanche à la noire.'});
  K.add({cmd: '/mercenaire', panel: 'k2_merc', cat: 'combat', title: '🤝 Mercenaire', desc: 'Engage un guerrier, un archer ou un soigneur qui se bat avec toi pendant 1 heure.'});
  K.add({cmd: '/revoir', panel: 'k2_revoir', cat: 'combat', title: '🎬 Revoir mon combat', desc: 'Revois les 20 dernières secondes de tes victoires contre un boss, au ralenti et sous tous les angles.'});
  TUTO_EXTRA.push({t: '🥋 Nouveaux combats', d: 'Engage un mercenaire (/mercenaire), gagne tes ceintures à mains nues (/mainsnues), deviens un monstre (/jouermonstre) et revois tes victoires (/revoir) !'});
  ACH.push({id: 'k2_ceintures', name: 'Maître du dojo', what: 'ceintures gagnées à mains nues', t: [1, 4, 7], title: 'Ceinture noire', get: () => (S.k2 && S.k2.mains && S.k2.mains.b) || 0});
})();
