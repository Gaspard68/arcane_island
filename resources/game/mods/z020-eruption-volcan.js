/* Brouillon 020 : Grande éruption — toutes les 30 min (à :20 et :50), le volcan crache des bombes de lave pendant 1 minute.
   Des cercles rouges montrent où elles vont tomber : cours vers les abris 🛖. Récompense si tu survis jusqu'au bout. */
(() => {
  'use strict';

  /* ---------- outils ---------- */
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const add = (m, x, y, z, parent) => { m.position.set(x, y, z); (parent || worldGroup).add(m); return m; };
  const lvl = () => Math.max(1, Math.min(400, (S && S.level) || 1));
  const giveGold = n => { S.gold = (S.gold || 0) + n; refreshHud(true); };
  const edge = (x, z) => { try { return edgeAt(x, z); } catch (e) { void e; } return R; };
  const gAt = (x, z) => { try { return groundAt(x, z); } catch (e) { void e; } return 0; };
  const bottomHud = (id, html) => {
    let el = document.getElementById(id);
    if (!html) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = id; el.style.cssText = 'position:fixed;left:50%;top:calc(128px + env(safe-area-inset-top));transform:translateX(-50%);z-index:24;background:rgba(64,24,16,.88);color:#fff;font:bold 15px system-ui,sans-serif;padding:6px 14px;border-radius:14px;pointer-events:none;white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis'; document.body.appendChild(el); }
    if (el.innerHTML !== html) el.innerHTML = html;
  };

  /* horaire commun à tous les joueurs (horloge du serveur) : début à :20 et à :50, pendant 60 s */
  const PERIOD = 1800000, OFFSET = 1200000, DUR = 60000, WARN = 60000;
  const slot = now => Math.floor((now - OFFSET) / PERIOD);
  const slotStart = i => i * PERIOD + OFFSET;
  /* un monde a « son » volcan (pas celui qu'un admin fait sortir de terre) */
  const volcHere = () => !!W && !W.interior && !W.depart && typeof VOLCANOS !== 'undefined' && VOLCANOS.some(v => v && !v.temp && v.o);

  SAVE_MAPS.push('b020');
  const X = () => { if (!S.b020 || typeof S.b020 !== 'object') S.b020 = {n: 0, perfect: 0, last: -1}; return S.b020; };

  const EV = {shelters: [], force: null, cur: null, bombs: [], warned: -1, spawnT: 0};
  HOOK.travel.push(() => { EV.shelters = []; EV.bombs = []; EV.cur = null; bottomHud('b020_hud', null); });

  /* ---------- les abris ---------- */
  HOOK.world.push(id => {
    if (!volcHere()) return;
    const h = strHash('b020:' + id);
    for (let i = 0; i < 4; i++) {
      let p = null;
      for (let k = 0; k < 30 && !p; k++) {
        const a = (h % 628) / 100 + i * Math.PI / 2 + k * 0.37, d = Math.max(9, R * (0.35 + (k % 4) * 0.1)), x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (Math.hypot(x, z) > edge(x, z) - 5 || (z > R - 12 && Math.abs(x) < 7)) continue;
        if (colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + 3.2)) continue;
        p = {x, z};
      }
      if (!p) continue;
      const y0 = hAt(p.x, p.z), g = new THREE.Group(); g.position.set(p.x, y0, p.z); worldGroup.add(g);
      [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]].forEach(([x, z]) => { add(B(0.6, 3, 0.6, 0x5a5048), x, 1.5, z, g); colliders.push({x: p.x + x, z: p.z + z, r: 0.4}); });
      add(B(4.8, 0.7, 4.8, 0x4a4038), 0, 3.3, 0, g);
      add(new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.4, 4), new THREE.MeshLambertMaterial({color: 0x3a322c})), 0, 4.3, 0, g).rotation.y = Math.PI / 4;
      addLabel(g, 5.6, '🛖 Abri', 'portal');
      EV.shelters.push({x: p.x, z: p.z});
    }
  });
  const sheltered = () => EV.shelters.some(s => Math.hypot(player.pos.x - s.x, player.pos.z - s.z) < 2.3);

  /* ---------- les bombes : un cercle d'alerte, puis la bombe tombe du ciel ---------- */
  function spawnBomb(cx, cz) {
    const y = gAt(cx, cz) + 0.07;
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.2, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xff3a1a, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false}));
    ring.position.set(cx, y, cz); worldGroup.add(ring);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xff6a1a, transparent: true, opacity: 0.25, depthWrite: false}));
    fill.position.set(cx, y - 0.01, cz); fill.scale.setScalar(0.05); worldGroup.add(fill);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 0), new THREE.MeshBasicMaterial({color: 0xff6a1a})); rock.add(glowSprite(0xff8a3d, 3)); rock.visible = false; worldGroup.add(rock);
    EV.bombs.push({x: cx, z: cz, y, t: 0, life: 1.7, ring, fill, rock});
  }
  function boom(b) {
    [b.ring, b.fill, b.rock].forEach(o => { if (o && o.parent) o.parent.remove(o); });
    sparks(V3(b.x, b.y + 0.3, b.z), 0xff8a3d, 10, 0.25); puff(b.x, b.z, 0x3a302e); sfx('impact', 0.25);
    if (Math.hypot(player.pos.x - b.x, player.pos.z - b.z) < 2.2 && (player.jy || 0) - b.y < 2.5) {
      if (sheltered()) return;
      const dmg = Math.max(5, Math.round(maxHp() * 0.07));
      if (EV.cur) EV.cur.hits++;
      hurtPlayer(dmg); camShake = Math.max(camShake, 0.35);
    }
  }
  function bombTick(dt) {
    for (let i = EV.bombs.length - 1; i >= 0; i--) {
      const b = EV.bombs[i]; b.t += dt; const u = b.t / b.life;
      b.ring.material.opacity = 0.4 + Math.abs(Math.sin(b.t * 12)) * 0.5; b.fill.scale.setScalar(Math.min(1, u));
      if (u > 0.55) { const k = (u - 0.55) / 0.45; b.rock.visible = true; b.rock.position.set(b.x, b.y + 26 * (1 - k), b.z); b.rock.rotation.x += dt * 6; }
      if (u >= 1) { EV.bombs.splice(i, 1); boom(b); }
    }
  }

  /* ---------- l'événement ---------- */
  function evTick(dt) {
    const now = srvNow(), i = slot(now), s0 = slotStart(i);
    let active = now >= s0 && now < s0 + DUR, start = s0, key = i;
    if (EV.force && now < EV.force + DUR) { active = true; start = EV.force; key = 'test' + EV.force; }
    if (!volcHere() || (typeof voyage !== 'undefined' && voyage)) { if (EV.cur) EV.cur = null; bottomHud('b020_hud', null); bombTick(dt); return; }
    /* une minute avant : on prévient */
    const next = slotStart(i + 1);
    if (!active && next - now < WARN && EV.warned !== i + 1) { EV.warned = i + 1; sfx('seaRumble', 0.4); camShake = Math.max(camShake, 0.25); toast('🌋 Le volcan gronde… Grande éruption dans 1 minute ! Repère les abris 🛖', '#ff9a6b'); }
    if (active) {
      if (!EV.cur || EV.cur.key !== key) { EV.cur = {key, start, hits: 0, here: 0, dead: false}; toast('🌋 GRANDE ÉRUPTION ! Évite les cercles rouges ou cache-toi dans un abri 🛖', '#ff6a3d'); sfx('seaRumble', 0.6); camShake = Math.max(camShake, 0.6); }
      const c = EV.cur; c.here += dt; if (S.hp <= 0 || player.dying) c.dead = true;
      camShake = Math.max(camShake, 0.08);
      EV.spawnT -= dt;
      if (EV.spawnT <= 0) {
        const el = (now - start) / DUR; EV.spawnT = 0.7 - el * 0.35;
        const aim = Math.random() < 0.55, a = Math.random() * Math.PI * 2, d = aim ? Math.random() * 2.5 : 3 + Math.random() * 16;
        const bx = player.pos.x + Math.cos(a) * d, bz = player.pos.z + Math.sin(a) * d;
        if (Math.hypot(bx, bz) < edge(bx, bz) + 3) spawnBomb(bx, bz);
      }
      const left = Math.max(0, Math.ceil((start + DUR - now) / 1000));
      bottomHud('b020_hud', `🌋 Grande éruption : ${left} s · touché ${c.hits} fois${sheltered() ? ' · 🛖 à l’abri' : ''}`);
    } else if (EV.cur) {
      const c = EV.cur; EV.cur = null; bottomHud('b020_hud', null);
      finish(c);
    }
    bombTick(dt);
  }
  function finish(c) {
    const o = X();
    if (o.last === c.key) return;
    if (c.dead || S.hp <= 0) { toast('🌋 L’éruption est finie… tu n’as pas survécu cette fois. Reviens à la prochaine !', '#ff9a8b'); return; }
    if (c.here < DUR / 1000 * 0.7) { toast('🌋 L’éruption est finie. Reste du début à la fin pour gagner la récompense !', '#ffb38a'); return; }
    o.last = c.key; o.n = (o.n || 0) + 1;
    let gold = 3000 + lvl() * 150, xp = 80 + lvl() * 25;
    const perfect = c.hits === 0; if (perfect) { gold *= 2; xp *= 2; o.perfect = (o.perfect || 0) + 1; }
    giveGold(gold); gainXp(xp); S.inv.potion = (S.inv.potion || 0) + 2; sfx('level');
    toast(`🌋 Tu as survécu à l’éruption ! +${fmt(gold)} $ · +${fmt(xp)} XP · +2 potions${perfect ? ' (jamais touché : ×2 !)' : ''}`, '#ffd84a');
    persist(); achCheck();
  }
  HOOK.tick.push(dt => { if (S && W) evTick(dt || 0.016); });

  /* ---------- fenêtre ---------- */
  const hhmm = ms => { const d = new Date(ms); return d.toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris'}); };
  PANELS.b020 = {title: () => '🌋 Grande éruption', html: () => {
    const o = X(), now = srvNow(), i = slot(now), s0 = slotStart(i), on = now < s0 + DUR, nx = on ? s0 : slotStart(i + 1);
    const w = WORLDS.volcan, can = !!w && (S.level || 1) >= (w.req || 1);
    let h = '<div class="item"><b>Survis à l’éruption !</b><small>Toutes les 30 minutes (à h20 et h50, heure de Paris), les volcans des îles crachent des bombes de lave pendant 1 minute. Des cercles rouges montrent où elles vont tomber : cours, ou cache-toi sous un abri 🛖. Si tu es encore debout à la fin, tu gagnes une récompense (doublée si tu n’as jamais été touché).</small></div>';
    h += `<div class="item"><b>${on ? '🔥 Éruption en cours !' : `⏰ Prochaine éruption à ${hhmm(nx)}`}</b><small>${volcHere() ? 'Tu es sur une île à volcan : prépare-toi !' : 'Va sur une île avec un volcan (par exemple le Volcan Cendrâtre).'}</small>`;
    if (!volcHere() && w) h += `<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn${can ? '' : ' alt'}" data-act="b020_go">${can ? 'Aller au Volcan Cendrâtre' : `🔒 Niveau ${w.req} requis`}</button></div>`;
    h += '</div>';
    h += `<div class="item"><small>Éruptions survécues : ${fmt(o.n || 0)} · Sans être touché : ${fmt(o.perfect || 0)}</small></div>`;
    return h;
  }};
  ACTS.b020_go = () => {
    const w = WORLDS.volcan; if (!w) return;
    if ((S.level || 1) < (w.req || 1)) { sfx('error'); toast(`🔒 Il faut le niveau ${w.req}.`, '#ff9a8b'); return; }
    closePanel(); travel('volcan', 'center', `🌋 ${w.name}`);
  };
  CMDS['/eruption'] = () => openPanel('b020');
  CMDS['/eruptionok'] = () => {
    if (!admin()) return;
    if (!volcHere()) { log('Va d’abord sur une île avec un volcan (Volcan Cendrâtre…).', '#ff9a8b'); return; }
    EV.force = srvNow(); log('Grande éruption lancée (chez toi seulement) pour 1 minute.', '#9fdcff');
  };

  ACT_INFO['/eruption'] = ['combat', '🌋 Grande éruption', 'À h20 et h50, les volcans crachent des bombes de lave pendant 1 minute. Évite les cercles rouges, cache-toi dans les abris, et gagne une récompense si tu survis.'];
  ACTIVITIES.push(['🌋 Grande éruption', '/eruption']);
  HELP_EXTRA.push('<div class="item"><b>🌋 Grande éruption</b><small>Toutes les 30 minutes (h20 et h50, heure de Paris), sur les îles à volcan, des bombes de lave tombent pendant 1 minute. Un cercle rouge apparaît juste avant chaque bombe : sors du cercle ! Sous un abri 🛖, tu ne crains rien. Reste jusqu’à la fin sans tomber : argent, XP et potions (×2 si aucune bombe ne t’a touché). /eruption montre l’heure de la prochaine.</small></div>');
  AIDE_EXTRA.push('🌋 Grande éruption (/eruption) : évite les bombes de lave pendant 1 minute, à h20 et h50');
  CMD_EXTRA.push(['Grande éruption', '/eruption', false], ['Grande éruption : lancer tout de suite (test)', '/eruptionok', true]);
  ACH.push({id: 'b020_survie', name: 'Survivant du volcan', what: 'grandes éruptions survécues', t: [1, 10, 50], title: 'Cœur de lave', get: () => (S && S.b020 ? S.b020.n || 0 : 0)});
})();
