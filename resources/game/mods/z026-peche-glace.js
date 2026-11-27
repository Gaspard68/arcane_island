/* Brouillon 26 : Pêche sur glace — sur les mondes de glace, creuse un trou dans la glace (E) et pêche des poissons rares (réutilise FISH_DB / fishCatch) */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  SAVE_MAPS.push('b026');
  const dayKey = () => { const n = srvNow(); let off = 0; try { off = parisOff(n); } catch (e) { void e; } return Math.floor((n + off) / 864e5); };
  const PG = () => {
    S.b026 = Object.assign({day: 0, used: {}, holes: 0, n: 0}, obj(S.b026)); const P = S.b026;
    if (P.day !== dayKey()) { P.day = dayKey(); P.used = {}; } P.used = obj(P.used); return P;
  };
  const PER_HOLE = 3, HOLES = 3, DIG = 3;

  /* nouveaux poissons : uni = texte affiché dans la collection (« où le pêcher ») ; ils ne sortent jamais à la pêche normale */
  const WHERE = 'Trou dans la glace (îles gelées)';
  const ICE_FISH = {b026_givre: ['Truite de givre', 'r'], b026_narval: ['Petit narval', 'e'], b026_cristal: ['Poisson de cristal', 'l']};
  Object.entries(ICE_FISH).forEach(([k, [n, r]]) => { if (!FISH_DB[k]) FISH_DB[k] = {name: n, rar: r, uni: WHERE}; });
  function icePick() {
    const r = Math.random();
    if (r < 0.03) return 'b026_cristal'; if (r < 0.12) return 'b026_narval'; if (r < 0.32) return 'b026_givre';
    return r < 0.58 && FISH_DB.glace_r ? 'glace_r' : FISH_DB.glace_c ? 'glace_c' : 'b026_givre';
  }
  const isIce = () => { const T = W && THEMES[W.theme]; return !!(W && !W.interior && (W.uni === 'glace' || (T && T.fam === 'glace'))); };
  const hasRod = () => !!(S.weapons && S.weapons.includes('canne')) || !!(S.chest && S.chest.canne);

  /* ================= Mini-jeu (comme la pêche normale) ================= */
  const G = {on: false, st: null, el: null, hole: null, t: 0, wait: 0, cur: 0, at: 0, zone: 0, speed: 1, k: null};
  function stop(msg, col) { G.on = false; G.st = null; if (G.el) { G.el.remove(); G.el = null; } if (msg) toast(msg, col || '#c9bfff'); }
  function startFish(H) {
    if (G.on) return; if (typeof FISH !== 'undefined' && FISH.st) { toast('Tu pêches déjà avec ta canne', '#ff9a8b'); return; }
    const P = PG(), used = +P.used[H.id] || 0;
    if (used >= PER_HOLE) { toast('Ce trou est vide pour aujourd’hui : essaie un autre trou, ou reviens demain !', '#c9bfff'); return; }
    if (!hasRod()) { toast('Il te faut une canne à pêche (60 $ à la forge)', '#ff9a8b'); return; }
    Object.assign(G, {on: true, st: 'wait', hole: H, t: 0, wait: 2 + Math.random() * 4, px: player.pos.x, pz: player.pos.z});
    sfx('splash', 0.2); toast('🎣 Tu lances ta ligne dans le trou… attends que ça morde !', '#9fdcff');
  }
  function bite() {
    const k = icePick(), R2 = FISH_RAR[FISH_DB[k].rar];
    Object.assign(G, {st: 'game', t: 0, k, speed: R2[3] * (0.9 + Math.random() * 0.3), zone: R2[4], at: 0.25 + Math.random() * (0.65 - R2[4]), cur: 0, gold: Math.random() < 1 / 300});
    sfx('splash', 0.4); if (G.hole) sparks(new THREE.Vector3(G.hole.x, G.hole.y + 0.3, G.hole.z), 0xdff4ff, 10, 0.25);
    const el = document.createElement('div'); el.className = 'card pe';
    el.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:18;width:min(420px,calc(100vw - 32px));padding:10px 14px;background:#f2fbff;border:4px solid #1d2340;border-radius:16px;display:flex;flex-direction:column;gap:6px;cursor:pointer';
    el.innerHTML = `<b style="font-size:16px">❄️ Ça mord sous la glace ! Appuie (clic, toucher, Espace ou X) dans le vert</b><div style="position:relative;height:26px;border-radius:13px;background:#e3e0f5;overflow:hidden;border:2px solid #1d2340"><i style="position:absolute;top:0;bottom:0;left:${G.at * 100}%;width:${G.zone * 100}%;background:#8fe0a8"></i><i style="position:absolute;top:0;bottom:0;left:${(G.at + G.zone / 2 - 0.025) * 100}%;width:5%;background:#ffe27a"></i><i id="b026Cur" style="position:absolute;top:-2px;bottom:-2px;width:6px;margin-left:-3px;background:#1d2340;left:0"></i></div>`;
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); press(); });
    document.body.appendChild(el); G.el = el;
  }
  function press() {
    if (G.st === 'wait') { stop('Tu as relevé ta ligne trop tôt', '#c9bfff'); return; }
    if (G.st !== 'game' || G.t < 0.35) return;
    const c = G.cur, ok = c >= G.at && c <= G.at + G.zone, perfect = ok && Math.abs(c - (G.at + G.zone / 2)) <= 0.025, H = G.hole, k = G.k, gold = G.gold;
    if (!ok) { stop('Raté ! Le poisson est reparti sous la glace', '#ff9a8b'); sfx('splash', 0.2); return; }
    stop(); const P = PG(); P.used[H.id] = (+P.used[H.id] || 0) + 1; P.n++;
    if (typeof FISH !== 'undefined') { FISH.x = H.x; FISH.y = H.y + 0.2; FISH.z = H.z; }
    fishCatch(k, perfect, gold); persist(); achCheck();
    if (P.used[H.id] >= PER_HOLE) toast('Ce trou est vide pour aujourd’hui.', '#c9bfff');
  }
  HOOK.tick.push(dt => {
    if (!G.on) return; G.t += dt;
    if (!S || player.riding || player.swim || Math.hypot(player.pos.x - G.px, player.pos.z - G.pz) > 1.6) { stop('Tu as bougé : ligne relevée'); return; }
    if (G.st === 'wait') { if (G.t >= G.wait) bite(); return; }
    if (G.st === 'game') {
      G.cur = (Math.sin(G.t * G.speed * Math.PI) + 1) / 2 * 0.95; const cur = document.getElementById('b026Cur'); if (cur) cur.style.left = (G.cur * 100) + '%';
      if (G.t > 6) stop('Trop tard : le poisson s’est décroché', '#ff9a8b');
    }
  });
  HOOK.key.push(k => { if (!G.on) return false; if (k === ' ' || k === 'x') { press(); return true; } return false; });
  HOOK.travel.push(() => { if (G.on) stop(); });

  /* ================= Les trous dans la glace ================= */
  HOOK.world.push(id => {
    try {
      if (G.on) stop(); if (!S || !isIce()) return;
      const rand = rng(strHash('b026:' + id) || 21), avoid = [{x: 0, z: 0, r: 7}];
      for (let i = 0; i < HOLES; i++) {
        const sp = freeSpot(rand, 8, Math.max(10, R - 5), avoid); avoid.push({x: sp.x, z: sp.z, r: 6});
        const y = hAt(sp.x, sp.z), H = {id: id + ':' + i, x: sp.x, y, z: sp.z, dig: 0};
        const g = new THREE.Group(); g.position.set(sp.x, y, sp.z); worldGroup.add(g);
        const ice = CYL(1.1, 1.1, 0.06, 0xbfe8ff, 18, {transparent: true, opacity: 0.85}); ice.position.y = 0.03; ice.castShadow = false; g.add(ice);
        const snow = CYL(0.6, 0.6, 0.1, 0xffffff, 14); snow.position.y = 0.06; g.add(snow);
        const water = CYL(0.55, 0.55, 0.08, 0x10304a, 14, {basic: true}); water.position.y = 0.05; water.visible = false; g.add(water);
        const flag = new THREE.Group(); flag.position.set(0.9, 0, 0.4); g.add(flag);
        const pole = CYL(0.03, 0.03, 1.2, 0x6b4a2e, 5); pole.position.y = 0.6; flag.add(pole); const fl = B(0.35, 0.22, 0.02, 0xd1405a); fl.position.set(0.18, 1.08, 0); flag.add(fl);
        const it = {pos: new THREE.Vector3(sp.x, 0, sp.z), r: 2, label: '❄️ Glace épaisse : creuser un trou (touche E)', action: () => {
          if (G.on) return;
          if (H.dig < DIG) {
            H.dig++; sfx('hit', 0.25); puff(sp.x, sp.z, 0xffffff); camShake = Math.max(camShake || 0, 0.08);
            if (H.dig < DIG) { toast(`⛏️ Tu creuses la glace… (${H.dig} / ${DIG})`, '#9fdcff'); return; }
            snow.visible = false; water.visible = true; sfx('splash', 0.3); PG().holes++; persist();
            it.label = '🎣 Trou dans la glace : pêcher (touche E)'; toast('🕳️ Le trou est fait ! Appuie encore sur E pour pêcher.', '#7ee0a1'); return;
          }
          startFish(H);
        }};
        interactables.push(it);
        addLabel(g, 1.6, '❄️ Pêche sur glace', 'portal');
      }
    } catch (e) { console.warn('peche glace', e); }
  });

  PANELS.b026 = {
    title: () => '❄️ Pêche sur glace',
    html: () => {
      const P = PG(), got = Object.keys(ICE_FISH).filter(k => S.fishLog && S.fishLog[k] && S.fishLog[k].n).length;
      let h = item('Comment ça marche', `Sur les îles gelées (Île Gelée, Toundra, Grottes de Givre, Pic du Blizzard), cherche les petits drapeaux rouges sur la glace. Appuie ${DIG} fois sur E pour creuser un trou, puis pêche avec ta canne à pêche (dans ton sac). Chaque trou donne ${PER_HOLE} poissons par jour.`);
      h += item(`🐟 Poissons des glaces : ${got} / ${Object.keys(ICE_FISH).length}`, Object.entries(ICE_FISH).map(([k, [n, r]]) => `${S.fishLog && S.fishLog[k] && S.fishLog[k].n ? '✅ ' + n : '❓ ???'} (${FISH_RAR[r][0]})`).join('<br>'));
      h += item('Tes chiffres', `${fmt(P.holes)} trou(s) creusé(s) · ${fmt(P.n)} poisson(s) pêché(s) sous la glace. Tes poissons vont dans ton panier de pêche (/peche).`);
      if (!isIce()) h += item('📍 Pas de glace ici', `Va dans l’Univers de glace (niveau ${(WORLDS.hub_glace && WORLDS.hub_glace.req) || 30}).`);
      return h;
    }
  };
  CMDS['/pecheglace'] = () => openPanel('b026');
  CMDS['/pecheglaceok'] = () => { if (!admin()) return; PG().used = {}; if (!S.weapons.includes('canne') && WEAPONS.canne) giveWeapon('canne', 1, 1); persist(); openPanel('b026'); log('Admin : trous de glace remis à neuf (et canne donnée).', '#c9bfff'); };

  ACT_INFO['/pecheglace'] = ['collection', '❄️ Pêche sur glace', 'Sur les îles gelées, creuse un trou dans la glace avec E et pêche des poissons rares qu’on ne trouve nulle part ailleurs.'];
  ACTIVITIES.push(['❄️ Pêche sur glace', '/pecheglace']);
  HELP_EXTRA.push(item('❄️ Pêche sur glace', `Dans l’univers de glace, trouve les drapeaux rouges sur la glace, creuse avec E (${DIG} fois) puis pêche avec ta canne. Il y a 3 poissons spéciaux à trouver : Truite de givre, Petit narval et le très rare Poisson de cristal ! (/pecheglace)`));
  AIDE_EXTRA.push('❄️ Pêche sur glace (/pecheglace) : creuse un trou dans la glace et pêche des poissons rares');
  CMD_EXTRA.push(['Pêche sur glace', '/pecheglace', false], ['Pêche sur glace : trous remis à neuf', '/pecheglaceok', true]);
})();
