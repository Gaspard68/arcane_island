/* =========================================================
   Module « combat3 » : Mode extrême (une seule vie),
   Renaissance (étoiles après le niveau 400), Batailles en mer
   ========================================================= */
(() => {
  'use strict';

  /* ---------- outils ---------- */
  const lvl = () => Math.max(1, Math.min(400, (S && S.level) || 1));
  const adm = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const MINUTE = 60000;
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const obj = (o, k) => { if (!o[k] || typeof o[k] !== 'object' || Array.isArray(o[k])) o[k] = {}; return o[k]; };
  SAVE_MAPS.push('combat3');
  const C3 = () => {
    const c = obj(S, 'combat3'); obj(c, 'ext'); obj(c, 'mer'); obj(c, 'titles');
    if (!Array.isArray(c.ext.runs)) c.ext.runs = [];
    return c;
  };
  const rerender = () => { if (panelOpen && /^combat3_/.test(panelOpen)) { const pb = document.getElementById('panelBody'), sc = pb ? pb.scrollTop : 0; renderPanel(); if (pb) pb.scrollTop = sc; } };
  const giveTitle = t => { const T = C3().titles; if (T[t]) return false; T[t] = 1; if (!S.title) S.title = t; toast('🏅 Nouveau titre : ' + t, '#ffc933'); return true; };
  const titlesHtml = list => {
    const own = list.filter(t => C3().titles[t]); if (!own.length) return '';
    return '<div class="item"><b>🏅 Tes titres</b><div class="row" style="gap:6px;flex-wrap:wrap">' + own.map(t => '<button class="btn ' + (S.title === t ? '' : 'alt') + '" style="padding:4px 10px" data-act="achtitle" data-t="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div></div>';
  };

  /* bandeau en haut de l'écran (bataille en mer) */
  function hud(html, col) {
    let el = document.getElementById('combat3Hud');
    if (!html) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'combat3Hud'; el.style.cssText = 'position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;pointer-events:none;background:#1d2340e6;color:#fff;border:3px solid #ff8a3d;border-radius:14px;padding:5px 14px;font:800 14px system-ui,sans-serif;white-space:nowrap'; document.body.appendChild(el); }
    el.style.borderColor = col || '#ff8a3d'; el.innerHTML = html;
  }

  /* =========================================================
     1. MODE EXTRÊME : une seule vie
     ========================================================= */
  const EXT_CD = 5 * MINUTE;
  const EXT_TITLES = [[50, '💀 Survivant'], [300, '💀 Grand survivant'], [1000, '💀 Immortel']];
  const ext = () => C3().ext;
  const extOn = () => !!(S && S.combat3 && S.combat3.ext && S.combat3.ext.on);
  const extCdLeft = () => Math.max(0, (+ext().deadAt || 0) + EXT_CD - srvNow());
  function extStart() {
    const X = ext();
    if (X.on) return;
    if (extCdLeft() > 0) { toast('Repose-toi encore ' + mmss(extCdLeft() / 1000) + ' avant une nouvelle partie extrême', '#ff9a8b'); return; }
    if (!confirm('💀 MODE EXTRÊME : UNE SEULE VIE\n\nTu gagnes +50 % d’expérience et d’argent.\nMais si tu tombes une seule fois, ta partie extrême est FINIE.\n\n(Ta partie normale, ton argent et tes objets sont gardés : seul le défi s’arrête.)\n\nTu es prêt ?')) return;
    X.on = true; X.k = 0; X.l0 = S.level || 1; X.lmax = S.level || 1; X.t0 = srvNow();
    persist(); sfx('special', 0.3); toast('💀 Mode extrême lancé ! Ne tombe surtout pas…', '#ff4d5e'); badge(true); rerender();
  }
  function extEnd(why) {
    const X = ext(); if (!X.on) return;
    X.on = false;
    const run = {k: X.k || 0, l0: X.l0 || 1, l: Math.max(X.lmax || 1, S.level || 1), d: Math.max(0, srvNow() - (+X.t0 || srvNow())), at: srvNow(), why};
    X.runs.push(run); X.runs.sort((a, b) => b.k - a.k || b.l - a.l); X.runs = X.runs.slice(0, 5);
    X.bestK = Math.max(+X.bestK || 0, run.k); X.bestL = Math.max(+X.bestL || 0, run.l); X.n = (+X.n || 0) + 1;
    if (why === 'mort') X.deadAt = srvNow();
    EXT_TITLES.forEach(([n, t]) => { if (run.k >= n) giveTitle(t); });
    persist(); badge(true); rerender(); achCheck();
    if (why === 'mort') { log('💀 Partie extrême finie : ' + fmt(run.k) + ' monstres battus, niveau ' + run.l + ' atteint.', '#ff9a8b'); toast('💀 Ta partie extrême est finie ! ' + fmt(run.k) + ' monstres battus', '#ff4d5e'); }
    else toast('Partie extrême arrêtée : ' + fmt(run.k) + ' monstres battus', '#c9bfff');
  }
  HOOK.xp.push(() => (extOn() ? 1.5 : 1));
  HOOK.gold.push(() => (extOn() ? 1.5 : 1));
  HOOK.kill.push(() => { if (!extOn() || SPEC_ON) return; const X = ext(); X.k = (+X.k || 0) + 1; X.lmax = Math.max(+X.lmax || 1, S.level || 1); });

  PANELS.combat3_extreme = {title: () => '💀 Mode extrême', html: () => {
    const X = ext(); let h = '';
    h += '<div class="item"><b>💀 Une seule vie</b><small>En mode extrême, tu gagnes <b>+50 % d’expérience et d’argent</b>. Mais si tu tombes une seule fois, ta partie extrême est finie et ton score est gardé dans tes records. Ta partie normale (niveau, argent, objets) n’est jamais effacée.</small></div>';
    if (X.on) {
      h += '<div class="item"><b>🔥 Partie en cours</b><small>Monstres battus : <b>' + fmt(X.k || 0) + '</b> · Niveau de départ ' + (X.l0 || 1) + ' → maintenant ' + (S.level || 1) + ' · Depuis ' + mmss((srvNow() - (+X.t0 || srvNow())) / 1000) + '</small></div>';
      h += '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn alt" data-act="combat3_extstop">Arrêter la partie extrême</button></div>';
    } else if (extCdLeft() > 0) {
      h += '<div class="item"><b>😴 Repos</b><small>Tu es tombé. Nouvelle partie extrême possible dans ' + mmss(extCdLeft() / 1000) + '.</small></div>';
    } else {
      h += '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn red" data-act="combat3_extgo">💀 Commencer une partie extrême</button></div>';
    }
    h += '<div class="item"><b>🏆 Tes meilleures parties extrêmes</b>';
    if (!X.runs.length) h += '<small>Aucune partie pour l’instant.</small>';
    else h += '<small>' + X.runs.map((r, i) => (i + 1) + '. ' + fmt(r.k) + ' monstres · niveau ' + r.l + ' · ' + mmss(r.d / 1000) + (r.why === 'mort' ? ' 💀' : '')).join('<br>') + '</small>';
    h += '</div>';
    h += '<div class="item"><b>🎖️ Titres à gagner</b><small>' + EXT_TITLES.map(([n, t]) => t + ' : ' + n + ' monstres dans une seule partie' + (C3().titles[t] ? ' ✅' : '')).join('<br>') + '</small></div>';
    h += titlesHtml(EXT_TITLES.map(x => x[1]));
    return h;
  }};
  ACTS.combat3_extgo = () => extStart();
  ACTS.combat3_extstop = () => { if (confirm('Arrêter ta partie extrême maintenant ? Ton score sera gardé.')) extEnd('stop'); };
  CMDS['/extreme'] = () => openPanel('combat3_extreme');
  CMDS['/extremeok'] = () => {
    if (!adm()) return; const X = ext();
    if (!X.on) { X.on = true; X.k = 0; X.l0 = S.level || 1; X.lmax = S.level || 1; X.t0 = srvNow(); X.deadAt = 0; }
    X.k = (+X.k || 0) + 100; persist(); badge(true); log('Mode extrême : +100 monstres comptés (test). Tombe pour voir la fin de partie.', '#7ee0a1'); openPanel('combat3_extreme');
  };

  /* =========================================================
     2. RENAISSANCE : étoiles après le niveau 400
     ========================================================= */
  const REN_LVL = 400, REN_MAX = 10;
  const REN_TITLES = [[1, '⭐ Renaissant'], [5, '⭐ Phénix'], [10, '🌟 Légende éternelle']];
  const stars = () => Math.max(0, Math.min(REN_MAX, Math.floor(+(S && S.renaissance) || 0)));
  let renAsk = false;
  HOOK.hit.push(() => 1 + 0.05 * stars());
  HOOK.maxHp.push(() => 1 + 0.05 * stars());
  HOOK.xp.push(() => 1 + 0.05 * stars());
  function reborn() {
    if (stars() >= REN_MAX) { toast('Tu as déjà les 10 étoiles !', '#ffc933'); return; }
    if ((S.level || 1) < REN_LVL) { toast('Il faut être niveau ' + REN_LVL + ' pour renaître', '#ff9a8b'); return; }
    if (!confirm('⭐ RENAÎTRE ?\n\nTon niveau revient à 1, ton expérience à 0 et tes points de talent sont remis à zéro.\n\nTu GARDES ton argent, tes armes, tes objets, tes montures et tes compagnons.\n\nTu gagnes 1 étoile : +5 % de dégâts, +5 % de vie max et +5 % d’expérience pour toujours.\n\nC’est impossible à annuler. Tu es sûr ?')) return;
    renAsk = false;
    S.renaissance = stars() + 1; S.level = 1; S.xp = 0;
    if (S.combat && S.combat.t && typeof S.combat.t === 'object') S.combat.t = {};
    REN_TITLES.forEach(([n, t]) => { if (S.renaissance >= n) giveTitle(t); });
    S.hp = maxHp(); S.mana = maxMana();
    persist(); badge(true); refreshHud(true); renderHotbar(); achCheck(); closePanel();
    sfx('level', 0.4); camShake = Math.max(camShake, 0.5);
    if (player && player.pos) sparks(player.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffc933, 40, 1.4);
    log('⭐ Renaissance ! Tu as maintenant ' + S.renaissance + ' étoile' + (S.renaissance > 1 ? 's' : '') + '.', '#ffc933');
    travel('hub_origine', 'center', '⭐ Renaissance ! Étoile ' + S.renaissance + ' / ' + REN_MAX, null, 'portal');
  }
  PANELS.combat3_renaissance = {title: () => '⭐ Renaissance', html: () => {
    const n = stars(); let h = '';
    h += '<div class="item"><b>⭐ Étoiles : ' + n + ' / ' + REN_MAX + '</b><small>' + (n ? '⭐'.repeat(n) + '<br>' : '') + 'Bonus pour toujours : +' + (5 * n) + ' % de dégâts, +' + (5 * n) + ' % de vie max, +' + (5 * n) + ' % d’expérience.</small></div>';
    h += '<div class="item"><b>Comment ça marche ?</b><small>Au niveau ' + REN_LVL + ', tu peux renaître : ton niveau revient à 1 et tes talents sont remis à zéro, mais tu gardes ton argent, tes objets, tes montures et tes compagnons. Chaque renaissance donne 1 étoile (10 au maximum). Avec les 10 étoiles : un titre et une aura dorée autour de toi !</small></div>';
    if (n >= REN_MAX) h += '<div class="item"><b>🌟 Toutes les étoiles !</b><small>Tu es une légende éternelle. Ton aura dorée brille pour toujours.</small></div>';
    else if ((S.level || 1) < REN_LVL) h += '<div class="item"><b>🔒 Pas encore</b><small>Niveau ' + (S.level || 1) + ' / ' + REN_LVL + '. Continue à monter de niveau !</small></div>';
    else if (!renAsk) h += '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn green" data-act="combat3_renask">⭐ Renaître</button></div>';
    else {
      h += '<div class="item" style="border:2px solid #ff4d5e"><b>⚠️ Attention !</b><small>Ton niveau va revenir à <b>1</b> et tes points de talent seront remis à zéro. Ce n’est pas réversible. Tu gardes ton argent, tes objets, tes montures et tes compagnons.</small></div>';
      h += '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn red" data-act="combat3_rengo">Oui, je veux renaître</button><button class="btn alt" data-act="combat3_renno">Non, annuler</button></div>';
    }
    h += '<div class="item"><b>🎖️ Titres</b><small>' + REN_TITLES.map(([k, t]) => t + ' : ' + k + ' étoile' + (k > 1 ? 's' : '') + (C3().titles[t] ? ' ✅' : '')).join('<br>') + '</small></div>';
    h += titlesHtml(REN_TITLES.map(x => x[1]));
    return h;
  }};
  ACTS.combat3_renask = () => { renAsk = true; rerender(); };
  ACTS.combat3_renno = () => { renAsk = false; rerender(); };
  ACTS.combat3_rengo = () => reborn();
  CMDS['/renaissance'] = () => { renAsk = false; openPanel('combat3_renaissance'); };
  CMDS['/renaitre'] = CMDS['/renaissance'];
  CMDS['/renaissanceok'] = () => {
    if (!adm()) return;
    S.level = REN_LVL; S.xp = 0; S.hp = maxHp(); S.mana = maxMana(); persist(); refreshHud(true);
    log('Niveau réglé sur ' + REN_LVL + ' : tu peux renaître (test).', '#7ee0a1'); renAsk = false; openPanel('combat3_renaissance');
  };

  /* ---------- badge (💀 et ⭐) à côté du pseudo + aura dorée ---------- */
  let badgeEl = null, badgeSig = '', badgeT = 0, aura = null, aura2 = null;
  function badge(force) {
    const pn = document.getElementById('pname'); if (!pn || !pn.parentNode || !S) return;
    if (!badgeEl) { badgeEl = document.createElement('div'); badgeEl.id = 'combat3Badge'; badgeEl.style.cssText = 'pointer-events:none;font:800 12px system-ui,sans-serif;line-height:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'; }
    if (!badgeEl.isConnected) { pn.parentNode.appendChild(badgeEl); badgeSig = ''; }
    const n = stars(), x = extOn(), sig = n + '|' + x;
    if (!force && sig === badgeSig) return; badgeSig = sig;
    const parts = [];
    if (x) parts.push('<span style="color:#ff4d5e" title="Mode extrême : une seule vie">💀 Extrême</span>');
    if (n) parts.push('<span style="color:#e0a800" title="Renaissance : ' + n + ' étoile(s)">' + (n <= 5 ? '⭐'.repeat(n) : '⭐×' + n) + '</span>');
    badgeEl.innerHTML = parts.join(' '); badgeEl.style.display = parts.length ? 'block' : 'none';
  }
  function auraTick(t) {
    const on = stars() >= REN_MAX && typeof playerGroup !== 'undefined' && playerGroup;
    if (!on) { if (aura && aura.parent) aura.parent.remove(aura); if (aura2 && aura2.parent) aura2.parent.remove(aura2); return; }
    if (!aura) {
      aura = glowSprite(0xffc933, 3.4); aura.position.y = 1.1; aura.material.opacity = 0.45;
      aura2 = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 32), new THREE.MeshBasicMaterial({color: 0xffd84a, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false}));
      aura2.rotation.x = -Math.PI / 2; aura2.position.y = 0.08;
    }
    if (aura.parent !== playerGroup) playerGroup.add(aura);
    if (aura2.parent !== playerGroup) playerGroup.add(aura2);
    aura.material.opacity = 0.35 + Math.sin(t * 3) * 0.12; aura.scale.setScalar(3.2 + Math.sin(t * 2) * 0.25);
    aura2.scale.setScalar(1 + Math.sin(t * 2.5) * 0.12); aura2.material.opacity = 0.5 + Math.sin(t * 3) * 0.2;
  }

  /* =========================================================
     3. BATAILLES EN MER : la Baie des Canons
     ========================================================= */
  const MER_ID = 'combat3_baie', MER_CD = 30 * MINUTE, HULL = 12, RANGE = 30, RELOAD = 1.5, LAP = 45;
  WORLDS[MER_ID] = {name: 'Baie des Canons', uni: 'origine', builder: 'combat3_baie', ponton: true, theme: MER_ID, R: 34, req: 1, sub: 'Coule le navire pirate au canon, puis aborde-le !'};
  THEMES[MER_ID] = {ground: 0x8fcf5a, sand: 0xf2dc94, sea: 0x2fa8d9, sky: 0xa8e0ff};
  if (BOAT_DESTS.indexOf(MER_ID) < 0) { const i = BOAT_DESTS.indexOf('ile_boss'); if (i >= 0) BOAT_DESTS.splice(i, 0, MER_ID); else BOAT_DESTS.push(MER_ID); }
  const mer = () => C3().mer;
  const merCdLeft = () => Math.max(0, (+mer().last || 0) + MER_CD - srvNow());
  const CANNON_ANG = [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6], BEACH_ANG = -Math.PI / 6;
  const M = {phase: 'off', hp: HULL, th: 0, ship: null, mobs: [], balls: [], cannons: [], reload: 0, foeCd: 3, bt: 0, from: null, chest: null, board: null, hudT: 0};

  function shipModel() {
    const g = new THREE.Group(); g.userData.noRelief = true;
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    add(B(12, 1.8, 4.4, 0x5a3a22), 0, 0.9, 0);
    const bow = add(B(3.1, 1.7, 3.1, 0x5a3a22), 6, 0.95, 0); bow.rotation.y = Math.PI / 4;
    add(B(11.6, 0.15, 4.0, 0xa0773f), 0, 1.85, 0);
    [-1, 1].forEach(k => { add(B(12, 0.4, 0.15, 0x4a2e1a), 0, 2.1, k * 2.1); for (let i = -2; i <= 2; i++) { const c = add(CYL(0.22, 0.26, 1, 0x222222, 8), i * 2, 1.2, k * 2.35); c.rotation.x = Math.PI / 2; } });
    add(B(2.6, 1.6, 3.8, 0x6b4a2e), -4.8, 2.7, 0);
    [[-1.6, 7], [2.6, 8]].forEach(([x, h]) => {
      add(CYL(0.18, 0.24, h, 0x6b4a2e, 6), x, 1.9 + h / 2, 0);
      add(B(0.12, h * 0.42, 3.6, 0x2a2a2a), x + 0.15, 1.9 + h * 0.58, 0);
      add(SPH(0.45, 0xf2ead2), x + 0.24, 1.9 + h * 0.62, 0);
      add(B(0.05, 0.7, 1.1, 0x111111), x, 1.9 + h + 0.3, 0.55);
    });
    return g;
  }
  const shipPosAt = th => { const r = shapeMax() + 16; return {x: Math.cos(th) * r, z: Math.sin(th) * r}; };
  const shipRot = th => Math.atan2(-Math.cos(th), -Math.sin(th));
  const beachSpot = () => { const r = edgeR(BEACH_ANG) - 5.5; return {x: Math.cos(BEACH_ANG) * r, z: Math.sin(BEACH_ANG) * r, rot: shipRot(BEACH_ANG)}; };
  const deckToWorld = (b, lx, lz) => ({x: b.x + lx * Math.cos(b.rot) + lz * Math.sin(b.rot), z: b.z - lx * Math.sin(b.rot) + lz * Math.cos(b.rot)});

  function dropIt(it) { const i = interactables.indexOf(it); if (i >= 0) interactables.splice(i, 1); }
  function clearMobs() { M.mobs.forEach(e => { if (!e.dead) enemySilentDeath(e, 1e9); e.g.visible = false; if (e.label) e.label.el.style.display = 'none'; }); M.mobs.length = 0; }
  function clearBalls() { M.balls.forEach(b => { if (b.m.parent) b.m.parent.remove(b.m); if (b.ring && b.ring.parent) b.ring.parent.remove(b.ring); }); M.balls.length = 0; }
  function merReset() {
    clearMobs(); clearBalls();
    if (M.ship && M.ship.parent) M.ship.parent.remove(M.ship);
    if (M.label) { if (M.label.el) M.label.el.remove(); const li = labels.indexOf(M.label); if (li >= 0) labels.splice(li, 1); M.label = null; }
    if (M.chest) { dropIt(M.chest.it); if (M.chest.g.parent) M.chest.g.parent.remove(M.chest.g); }
    if (M.board) dropIt(M.board);
    Object.assign(M, {phase: 'off', hp: HULL, ship: null, chest: null, board: null, reload: 0, foeCd: 3, bt: 0, from: null});
    hud(null);
  }

  WORLD_BUILDERS.combat3_baie = rand => {
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; };
    M.ship = null; M.chest = null; M.board = null; M.mobs = []; M.balls = []; M.phase = 'off'; M.cannons = []; hud(null);
    /* les 3 canons, chacun dans un petit fort */
    CANNON_ANG.forEach((a, i) => {
      const r = edgeR(a) - 3, x = Math.cos(a) * r, z = Math.sin(a) * r, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -a;
      const base = B(2.2, 0.5, 1.6, 0x6b4a2e); base.position.y = 0.25; g.add(base);
      [-1, 1].forEach(k => { const w = CYL(0.45, 0.45, 0.2, 0x3a2a1a, 10); w.rotation.x = Math.PI / 2; w.position.set(0, 0.45, k * 0.85); g.add(w); });
      const barrel = CYL(0.32, 0.4, 2.4, 0x2a2a2a, 10); barrel.rotation.z = -Math.PI / 2 + 0.25; barrel.position.set(0.6, 0.95, 0); g.add(barrel);
      for (let j = -3; j <= 3; j++) { if (Math.abs(j) < 2) continue; const wl = B(0.8, 1.1, 0.8, 0x9a948a); wl.position.set(1.4, 0.55, j * 0.8); g.add(wl); }
      worldGroup.add(g); colliders.push({x, z, r: 1.2});
      addLabel(g, 2.4, '💣 Canon ' + (i + 1), 'portal');
      const C = {x, z, a, g, mx: Math.cos(a) * (r + 1.6), mz: Math.sin(a) * (r + 1.6)};
      M.cannons.push(C);
      const ip = {x: Math.cos(a) * (r - 1.8), z: Math.sin(a) * (r - 1.8)};
      interactables.push({pos: new THREE.Vector3(ip.x, 0, ip.z), r: 2.6, get label() { return M.phase !== 'sail' ? 'Canon : pas de navire à viser' : M.reload > 0 ? 'Canon : rechargement…' : '💣 Tirer au canon (E)'; }, action: () => fire(C)});
    });
    /* boulets empilés et décor */
    for (let i = 0; i < 7; i++) { const a = rand() * Math.PI * 2, d = 5 + rand() * (R - 12); const tr = CYL(0.2, 0.3, 3.2, 0x8b5a2b, 6); add(tr, Math.cos(a) * d, 1.6, Math.sin(a) * d); add(SPH(1.3, 0x3fa34d), Math.cos(a) * d, 3.4, Math.sin(a) * d); colliders.push({x: Math.cos(a) * d, z: Math.sin(a) * d, r: 0.5}); }
    const fl = new THREE.Group(); add(CYL(0.12, 0.12, 6, 0x6b4a2e, 6), -4, 3, -3); const flag = add(B(0.05, 1.2, 1.8, 0x2f5fa8), -4, 5.4, -2.1); void fl; animated.push(t => { flag.rotation.y = Math.sin(t * 2) * 0.2; });
    makeNPC(3, 3, {skin: 0xf5c99b, shirt: 0x2f5fa8, pants: 0xffffff, hair: 0x5a3a22, hat: 0x1d2340}, 'Amirale Marine', () => openPanel('combat3_mer'), 'Parler de la bataille');
    makeDock('boat');
  };

  function merStart() {
    closePanel();
    if (worldId !== MER_ID) { travel(MER_ID, 'dock', '⚓ Baie des Canons (en bateau)', () => setTimeout(merStart, 900)); return; }
    if (M.phase !== 'off' && M.phase !== 'done') { toast('La bataille est déjà en cours !', '#ff9a8b'); return; }
    merReset();
    M.th = Math.random() * Math.PI * 2; M.phase = 'sail'; M.hp = HULL; M.foeCd = 4;
    M.ship = shipModel(); const p = shipPosAt(M.th); M.ship.position.set(p.x, -0.6, p.z); M.ship.rotation.y = shipRot(M.th); worldGroup.add(M.ship);
    M.label = addLabel(M.ship, 11, '🏴‍☠️ Navire pirate', 'portal');
    sfx('special', 0.3); camShake = Math.max(camShake, 0.3);
    toast('🏴‍☠️ Un navire pirate attaque ! Cours aux canons et tire quand il est à portée (touche E)', '#ffc933');
  }

  function fire(C) {
    if (M.phase !== 'sail' || !M.ship) { toast('Pas de navire en vue : parle à l’Amirale pour lancer la bataille', '#c9bfff'); return; }
    if (M.reload > 0) return;
    M.reload = RELOAD; sfx('heavy', 0.35); camShake = Math.max(camShake, 0.25);
    const from = new THREE.Vector3(C.mx, hAt(C.x, C.z) + 1.4, C.mz);
    sparks(from.clone(), 0xffa040, 10, 0.8); puff(C.mx, C.mz, 0x9a9a9a);
    const T = 1.1, tp = shipPosAt(M.th + (Math.PI * 2 / LAP) * T), d = Math.hypot(tp.x - C.x, tp.z - C.z);
    let to, inR = d <= RANGE;
    if (inR) to = new THREE.Vector3(tp.x + (Math.random() - 0.5) * 4, 0, tp.z + (Math.random() - 0.5) * 4);
    else { const k = RANGE / d; to = new THREE.Vector3(C.x + (tp.x - C.x) * k, 0, C.z + (tp.z - C.z) * k); }
    const m = SPH(0.35, 0x1a1a1a); m.position.copy(from); worldGroup.add(m);
    M.balls.push({m, from, to, t: 0, T, h: 5, mine: true, inR});
  }

  function foeFire() {
    if (!M.ship || !player) return;
    const sp = M.ship.position, d = Math.hypot(sp.x - player.pos.x, sp.z - player.pos.z); if (d > RANGE + 10) return;
    const to = new THREE.Vector3(player.pos.x + (Math.random() - 0.5) * 3, 0, player.pos.z + (Math.random() - 0.5) * 3);
    const gy = Math.max(0, hAt(to.x, to.z)) + 0.12;
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.5, 28), new THREE.MeshBasicMaterial({color: 0xff3b3b, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false}));
    ring.rotation.x = -Math.PI / 2; ring.position.set(to.x, gy, to.z); worldGroup.add(ring);
    const from = new THREE.Vector3(sp.x, 2.6, sp.z), m = SPH(0.35, 0x1a1a1a); m.position.copy(from); worldGroup.add(m);
    sparks(from.clone(), 0xffa040, 8, 0.8); sfx('heavy', 0.2);
    M.balls.push({m, from, to, t: 0, T: 1.5, h: 7, mine: false, ring, gy});
  }
  const foeDmg = () => { const R0 = sbRefDef(), L = lvl() - 1; return Math.max(5, Math.round(R0.dmg * (1 + L * 0.25) * 1.2)); };

  function ballsTick(dt) {
    for (let i = M.balls.length - 1; i >= 0; i--) {
      const b = M.balls[i]; b.t += dt; const u = Math.min(1, b.t / b.T);
      b.m.position.lerpVectors(b.from, b.to, u); b.m.position.y = b.from.y + (b.to.y - b.from.y) * u + b.h * 4 * u * (1 - u);
      if (b.ring) b.ring.material.opacity = 0.4 + 0.4 * Math.abs(Math.sin(b.t * 10));
      if (u < 1) continue;
      M.balls.splice(i, 1); if (b.m.parent) b.m.parent.remove(b.m); if (b.ring && b.ring.parent) b.ring.parent.remove(b.ring);
      if (b.mine) {
        const sp = M.ship ? M.ship.position : null;
        if (b.inR && sp && M.phase === 'sail' && Math.hypot(sp.x - b.to.x, sp.z - b.to.z) < 6) {
          const crit = Math.random() < 0.15, n = crit ? 2 : 1; M.hp = Math.max(0, M.hp - n);
          sparks(new THREE.Vector3(sp.x, 2, sp.z), 0xff8a3d, 18, 1.2); sfx('hit', 0.3);
          dmgNum(new THREE.Vector3(sp.x, 0, sp.z), crit ? '💥 Touché ×2 !' : '💥 Touché !', '#ffc933', 4);
          if (M.hp <= 0) sink();
        } else { puff(b.to.x, b.to.z, 0xffffff); sfx('splash', 0.25); dmgNum(b.to, b.inR ? 'Raté !' : 'Trop loin !', '#9fdcff', 1.5); }
      } else {
        puff(b.to.x, b.to.z, 0x888888); sparks(new THREE.Vector3(b.to.x, (b.gy || 0) + 0.3, b.to.z), 0xff8a3d, 10, 1); sfx('heavy', 0.2);
        if (player && Math.hypot(player.pos.x - b.to.x, player.pos.z - b.to.z) < 2.6 && !player.dying) hurtPlayer(foeDmg(), null);
      }
    }
  }

  function sink() {
    M.phase = 'beach'; M.bt = 0; clearBalls();
    M.from = {x: M.ship.position.x, y: M.ship.position.y, z: M.ship.position.z, rot: M.ship.rotation.y};
    sfx('kill', 0.4); camShake = Math.max(camShake, 0.6);
    toast('⚓ Le navire pirate est en morceaux ! Il s’échoue sur la plage…', '#7ee0a1');
  }
  function beachDone() {
    const b = beachSpot(); M.phase = 'board';
    const it = {pos: new THREE.Vector3(Math.cos(BEACH_ANG) * (edgeR(BEACH_ANG) - 10), 0, Math.sin(BEACH_ANG) * (edgeR(BEACH_ANG) - 10)), r: 4, label: '🏴‍☠️ Aborder le navire pirate (E)', action: () => board()};
    interactables.push(it); M.board = it; void b;
    toast('🏴‍☠️ Le navire est échoué ! Va l’aborder (touche E)', '#ffc933');
  }
  function board() {
    if (M.phase !== 'board') return;
    if (M.board) { dropIt(M.board); M.board = null; }
    const b = beachSpot(); M.phase = 'deck';
    const p0 = deckToWorld(b, -2.5, 0); player.soar = false; player.pos.set(p0.x, 0, p0.z);
    sfx('portal', 0.3); toast('⚔️ À l’abordage ! Bats tous les pirates du pont !', '#ff8a3d');
    const n = 3 + Math.floor(Math.random() * 3), lv = lvl();
    for (let i = 0; i < n; i++) {
      const cap = i === n - 1, kind = cap && ENEMIES.capitaine ? 'capitaine' : pick(['pirate', 'squelettepirate'].filter(k => ENEMIES[k]));
      const q = deckToWorld(b, 1 + (i % 3) * 1.6, ((i % 2) ? -1 : 1) * 1.2), e = mob(kind || 'pirate', lv, cap, q.x, q.z); if (e) M.mobs.push(e);
    }
    if (!M.mobs.length) chestSpawn();
  }
  function mob(kind, lv, boss, x, z) {
    const e = spawnMonster(kind); if (!e) return null;
    e.pos.set(x, 0, z); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    e.spawned = true; e.combat3 = true;
    if (boss) { e.def = Object.assign({}, e.def, {name: '👑 ' + e.def.name, size: e.def.size * 1.3}); e.g.scale.setScalar(e.def.size); }
    const L = lv - 1; e.level = lv;
    e.maxHp = Math.round(e.def.hp * (1 + L * 0.35) * (boss ? 3 : 1)); e.hp = e.maxHp;
    e.dmg = Math.round(e.def.dmg * (1 + L * 0.25) * (boss ? 1.3 : 1)); e.aggro = true;
    updateEnemyLabel(e); puff(e.pos.x, e.pos.z, 0xff8a3d); return e;
  }
  HOOK.enemyTick.push(e => { if (e.combat3 && !e.aggro && e.wander && player) { e.wander.set(player.pos.x, 0, player.pos.z); e.wanderT = 2; } });
  HOOK.kill.push(e => {
    if (!e || !e.combat3 || M.phase !== 'deck') return;
    if (M.mobs.every(m => m.dead)) { M.mobs.length = 0; chestSpawn(); }
  });
  function chestSpawn() {
    if (M.chest) return;
    M.phase = 'chest';
    const b = beachSpot(), p = deckToWorld(b, -4, 0), gy = hAt(p.x, p.z);
    const g = new THREE.Group(); g.position.set(p.x, gy + 0.05, p.z); g.rotation.y = b.rot; worldGroup.add(g);
    const bx = B(1.6, 0.9, 1, 0x6b3a1a); bx.position.y = 0.45; g.add(bx); const lid = B(1.7, 0.35, 1.1, 0xffc933); lid.position.y = 1.05; g.add(lid);
    const gl = glowSprite(0xffc933, 3); gl.position.y = 1.3; g.add(gl);
    const it = {pos: new THREE.Vector3(p.x, 0, p.z), r: 2.6, label: '🎁 Ouvrir le trésor des pirates', action: () => openChest()};
    interactables.push(it); M.chest = {g, it};
    sfx('chest', 0.3); toast('🎁 Tous les pirates sont battus ! Ouvre leur trésor', '#ffc933');
  }
  function openChest() {
    if (!M.chest) return;
    dropIt(M.chest.it); if (M.chest.g.parent) M.chest.g.parent.remove(M.chest.g); M.chest = null; M.phase = 'done'; hud(null);
    const Me = mer(); Me.wins = (+Me.wins || 0) + 1;
    if (merCdLeft() > 0) { toast('Le trésor est vide… Il se remplit toutes les 30 min (encore ' + Math.ceil(merCdLeft() / MINUTE) + ' min).', '#ff9a8b'); persist(); achCheck(); rerender(); return; }
    const gold = Math.round(4000 + lvl() * 200);
    S.gold += gold; S.inv.potion = (S.inv.potion || 0) + 2; Me.last = srvNow();
    let extra = '';
    if (ORES.doublon) { S.ores.doublon = (S.ores.doublon || 0) + 3; extra = ' · 3 ' + ORES.doublon.name; }
    gainXp(Math.round(30 * Math.pow(lvl(), 1.15)));
    toast('🏆 Bataille gagnée ! +' + fmt(gold) + ' $ · 2 potions' + extra, '#ffc933');
    sfx('coin', 0.3); if (player) sparks(player.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xffc933, 24, 1.2);
    renderHotbar(); refreshHud(true); persist(); achCheck(); rerender();
  }

  function merTick(dt) {
    if (worldId !== MER_ID || M.phase === 'off') return;
    if (M.reload > 0) M.reload = Math.max(0, M.reload - dt);
    ballsTick(dt);
    if (M.phase === 'sail' && M.ship) {
      M.th += (Math.PI * 2 / LAP) * dt; const p = shipPosAt(M.th);
      M.ship.position.set(p.x, -0.6 + Math.sin(performance.now() / 600) * 0.15, p.z); M.ship.rotation.y = shipRot(M.th); M.ship.rotation.x = Math.sin(performance.now() / 900) * 0.04;
      M.foeCd -= dt; if (M.foeCd <= 0) { M.foeCd = 3 + Math.random() * 1.5; foeFire(); }
    } else if (M.phase === 'beach' && M.ship) {
      M.bt += dt; const u = Math.min(1, M.bt / 3), b = beachSpot(), f = M.from, gy = hAt(b.x, b.z) - 1.9;
      let dr = b.rot - f.rot; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      M.ship.position.set(f.x + (b.x - f.x) * u, f.y + (gy - f.y) * u, f.z + (b.z - f.z) * u); M.ship.rotation.y = f.rot + dr * u; M.ship.rotation.x = 0;
      M.ship.rotation.z = Math.sin(u * Math.PI) * 0.12;
      if (u >= 1) beachDone();
    }
    M.hudT -= dt; if (M.hudT > 0) return; M.hudT = 0.2;
    if (M.phase === 'sail') {
      const near = M.cannons.some(C => { const tp = shipPosAt(M.th + (Math.PI * 2 / LAP) * 1.1); return Math.hypot(tp.x - C.x, tp.z - C.z) <= RANGE && Math.hypot(player.pos.x - C.x, player.pos.z - C.z) < 4; });
      const any = M.cannons.some(C => { const tp = shipPosAt(M.th + (Math.PI * 2 / LAP) * 1.1); return Math.hypot(tp.x - C.x, tp.z - C.z) <= RANGE; });
      hud('🏴‍☠️ Coque : ' + '█'.repeat(M.hp) + '<span style="opacity:.3">' + '█'.repeat(HULL - M.hp) + '</span> ' + M.hp + ' / ' + HULL + (near ? ' · 🎯 À portée : tire !' : any ? ' · 🎯 Un canon est à portée' : ' · ⛵ Attends qu’il approche'), near ? '#7ee0a1' : '#ff8a3d');
    } else if (M.phase === 'beach' || M.phase === 'board') hud('⚓ Navire échoué : va l’aborder !', '#ffc933');
    else if (M.phase === 'deck') hud('⚔️ Pirates restants : ' + M.mobs.filter(e => !e.dead).length, '#ff4d5e');
    else if (M.phase === 'chest') hud('🎁 Ouvre le trésor des pirates', '#ffc933');
    else hud(null);
  }

  PANELS.combat3_mer = {title: () => '🏴‍☠️ Batailles en mer', html: () => {
    const Me = mer(); let h = '';
    h += '<div class="item"><b>🏴‍☠️ Bataille contre un navire pirate</b><small>Un navire pirate tourne autour de la Baie des Canons. Cours aux 3 canons et tire (touche E) quand il passe à portée. Quand sa coque est détruite, il s’échoue : aborde-le, bats 3 à 5 pirates sur le pont, puis ouvre leur trésor ! Attention aux boulets : sors vite des cercles rouges.</small></div>';
    h += '<div class="item"><b>🎁 Trésor</b><small>' + (merCdLeft() > 0 ? 'Le prochain trésor sera prêt dans ' + Math.ceil(merCdLeft() / MINUTE) + ' min (tu peux quand même rejouer).' : 'Prêt : environ ' + fmt(Math.round(4000 + lvl() * 200)) + ' $, des potions et des doublons.') + '<br>Batailles gagnées : ' + fmt(+Me.wins || 0) + '</small></div>';
    if (worldId !== MER_ID) h += '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn green" data-act="combat3_merstart">⛵ Aller à la Baie des Canons</button></div>';
    else if (M.phase === 'off' || M.phase === 'done') h += '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn green" data-act="combat3_merstart">🏴‍☠️ Lancer la bataille</button></div>';
    else h += '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn red" data-act="combat3_merstop">Abandonner la bataille</button></div>';
    return h;
  }};
  ACTS.combat3_merstart = () => merStart();
  ACTS.combat3_merstop = () => { merReset(); toast('Bataille abandonnée', '#c9bfff'); rerender(); };
  CMDS['/batailles'] = () => openPanel('combat3_mer');
  CMDS['/bataille'] = CMDS['/batailles'];
  CMDS['/bataillesok'] = () => {
    if (!adm()) return;
    const go = () => {
      if (M.phase === 'off' || M.phase === 'done') merStart();
      if (M.phase === 'sail') { M.hp = 0; sink(); }
      M.bt = 3; merTick(0); if (M.phase === 'board') board();
      clearMobs(); mer().last = 0; chestSpawn(); log('Bataille en mer finie (test) : ouvre le trésor.', '#7ee0a1');
    };
    if (worldId !== MER_ID) { travel(MER_ID, 'dock', '⚓ Baie des Canons (en bateau)', () => setTimeout(go, 1000)); return; }
    go();
  };

  /* ---------- crochets du jeu ---------- */
  let wasDying = false;
  HOOK.tick.push(dt => {
    if (!S) return;
    const t = performance.now() / 1000;
    /* mode extrême : la mort finit la partie */
    const dying = !!(player && player.dying);
    if (dying && !wasDying && extOn() && !SPEC_ON) extEnd('mort');
    wasDying = dying;
    if (extOn()) { const X = ext(); if ((S.level || 1) > (+X.lmax || 0)) X.lmax = S.level; }
    badgeT -= dt; if (badgeT <= 0) { badgeT = 0.5; badge(false); }
    auraTick(t);
    merTick(dt);
  });
  HOOK.travel.push(id => { if (id !== MER_ID || M.phase !== 'off') { clearMobs(); clearBalls(); M.phase = 'off'; M.ship = null; M.chest = null; M.board = null; hud(null); } });
  HOOK.world.push(id => { if (id !== MER_ID) { M.phase = 'off'; M.ship = null; M.chest = null; M.board = null; M.mobs = []; M.balls = []; hud(null); } });
  HOOK.start.push(() => { wasDying = false; badgeSig = ''; badge(true); });

  /* ---------- aide, activités, commandes ---------- */
  HELP_EXTRA.push('<div class="item"><b>💀 Mode extrême</b><small>Tape /extreme. Une seule vie : +50 % d’expérience et d’argent, mais si tu tombes, ta partie extrême est finie (ta partie normale est gardée). Tes 5 meilleures parties sont gardées et tu gagnes des titres (Survivant…).</small></div>');
  HELP_EXTRA.push('<div class="item"><b>⭐ Renaissance</b><small>Tape /renaissance. Au niveau 400, renais : niveau 1 et talents remis à zéro, mais tu gardes argent, objets, montures et compagnons. Chaque étoile (10 au max) donne +5 % de dégâts, de vie et d’expérience. 10 étoiles : un titre et une aura dorée !</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🏴‍☠️ Batailles en mer</b><small>Tape /batailles ou prends le bateau pour la Baie des Canons. Tire au canon (E) sur le navire pirate quand il passe à portée, aborde-le quand il s’échoue, bats ses pirates et ouvre le trésor (récompense toutes les 30 min).</small></div>');
  AIDE_EXTRA.push('💀 Mode extrême (/extreme) : une seule vie, +50 % d’XP et d’argent, records et titres');
  AIDE_EXTRA.push('⭐ Renaissance (/renaissance) : au niveau 400, recommence au niveau 1 et gagne une étoile bonus');
  AIDE_EXTRA.push('🏴‍☠️ Batailles en mer (/batailles) : coule un navire pirate au canon puis aborde-le');
  ACTIVITIES.push(['💀 Mode extrême', '/extreme'], ['⭐ Renaissance', '/renaissance'], ['🏴‍☠️ Batailles en mer', '/batailles']);
  ACT_INFO['/extreme'] = ['combat', '💀 Mode extrême', 'Une seule vie : tu gagnes +50 % d’expérience et d’argent, mais si tu tombes, ta partie extrême s’arrête. Bats le plus de monstres possible pour battre ton record.'];
  ACT_INFO['/renaissance'] = ['combat', '⭐ Renaissance', 'Au niveau 400, recommence au niveau 1 en gardant tes objets. Chaque renaissance donne une étoile : +5 % de dégâts, de vie et d’expérience pour toujours.'];
  ACT_INFO['/batailles'] = ['aventure', '🏴‍☠️ Batailles en mer', 'Tire au canon sur un navire pirate qui tourne autour de l’île, puis aborde-le, bats ses pirates et ouvre leur trésor.'];
  CMD_EXTRA.push(['Mode extrême', '/extreme', false], ['Renaissance', '/renaissance', false], ['Batailles en mer', '/batailles', false]);
  CMD_EXTRA.push(['Mode extrême : +100 monstres (test)', '/extremeok', true], ['Niveau 400 pour renaître (test)', '/renaissanceok', true], ['Finir la bataille en mer (test)', '/bataillesok', true]);
  TUTO_EXTRA.push({t: '⭐ Défis de légende', d: 'Envie de frissons ? /extreme lance une partie à une seule vie (+50 % d’XP et d’argent). Au niveau 400, /renaissance te fait recommencer avec une étoile bonus. Et /batailles t’emmène couler des navires pirates au canon !'});
  ACH.push({id: 'combat3_renai', name: 'Renaissances', what: 'étoiles de renaissance', t: [1, 5, 10], title: '🌟 Phénix éternel', get: () => stars()});
  ACH.push({id: 'combat3_mer', name: 'Chasseur de pirates', what: 'batailles en mer gagnées', t: [1, 10, 50], title: '⚓ Amiral', get: () => (S && S.combat3 && S.combat3.mer && +S.combat3.mer.wins) || 0});
})();
