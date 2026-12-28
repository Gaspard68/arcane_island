/* ===== Brouillon 036 : Trampoline — sur la Base : saute de plus en plus haut et fais des saltos (/trampoline) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b036');
  const SPIN = 10, PRICE = 3000, TR = 1.9, TOP = 0.7, V0 = 10, VSTEP = 2.2, VMAX = 20, DAILY = 10;
  function D() {
    if (!S.b036 || typeof S.b036 !== 'object' || Array.isArray(S.b036)) S.b036 = {};
    const d = S.b036; d.flips = +d.flips || 0; d.best = +d.best || 0; d.combo = +d.combo || 0; d.day = +d.day || 0; d.today = +d.today || 0;
    return d;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const visiting = () => typeof MP !== 'undefined' && !!MP.visit;
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const today = () => { const n = now(); let off = 0; try { off = parisOff(n); } catch (e) { void e; } return Math.floor((n + off) / 864e5); };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const rebuild = () => { if (!W || !W.baseIsle) return; const pos = player.pos.clone(), rot = player.rot; buildWorld(worldId); player.pos.copy(pos); player.rot = rot; };
  const flipGold = () => 20 + S.level * 2;
  const clearAt = (x, z, rad) => Math.hypot(x, z) < edgeAt(x, z) - rad - 3 && !(Math.abs(x) < 7 && z > R - 16)
    && !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + rad)
    && !interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < rad + 1.2)
    && !portals.some(p => p.pos && Math.hypot(p.pos.x - x, p.pos.z - z) < rad + 2.5);
  function spotNear(seed, cands, rad) {
    for (const [x, z] of cands) if (clearAt(x, z, rad)) return {x, z};
    const h = strHash(seed);
    for (let k = 0; k < 200; k++) { const a = (h % 628) / 100 + k * 0.77, d = 8 + (k * 1.7) % 26, x = Math.cos(a) * d, z = -11 + Math.sin(a) * d; if (clearAt(x, z, rad)) return {x, z}; }
    return null;
  }

  /* ---------- le trampoline ---------- */
  let TRA = null;
  /* état du saut : combo = rebonds d'affilée, flip = salto en cours, h = hauteur max du saut */
  const J = {combo: 0, flip: null, flips: 0, air: false, h: 0, held: false, pend: 0};
  const onTra = () => TRA && Math.hypot(player.pos.x - TRA.x, player.pos.z - TRA.z) < TR - 0.15;
  function buildTra() {
    TRA = null;
    if (!D().bought || visiting()) return;
    const p = spotNear('b036', [[10.5, -4], [-11, -2], [11.5, 1], [-12, -8], [12, -9]], TR + 1.2); if (!p) return;
    const y0 = hAt(p.x, p.z), g = new THREE.Group(); g.position.set(p.x, y0, p.z); worldGroup.add(g);
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(CYL(0.06, 0.06, TOP, 0x3a3a42, 6), Math.cos(a) * TR, TOP / 2, Math.sin(a) * TR); }
    const frame = new THREE.Mesh(new THREE.TorusGeometry(TR, 0.12, 6, 28), M(0x2f6fd8)); frame.rotation.x = Math.PI / 2; add(frame, 0, TOP, 0);
    const mat = add(CYL(TR - 0.15, TR - 0.15, 0.04, 0x1d1d28, 24), 0, TOP - 0.02, 0); mat.castShadow = false;
    const star = add(CYL(0.5, 0.5, 0.05, 0xffc933, 5, {basic: true}), 0, TOP + 0.01, 0); star.castShadow = false;
    colliders.push({x: p.x, z: p.z, r: TR - 0.2, top: y0 + TOP});
    const lbl = addLabel(g, 2.0, 'Trampoline', 'portal');
    TRA = {x: p.x, z: p.z, top: y0 + TOP, mat, star, lbl, squash: 0};
    animated.push(t => { if (!TRA) return; TRA.squash = Math.max(0, TRA.squash - 0.05); mat.position.y = TOP - 0.02 - TRA.squash * 0.25; star.position.y = mat.position.y + 0.03; star.rotation.y = t * 0.5; });
    interactables.push({pos: new THREE.Vector3(p.x, 0, p.z + TR + 0.9), r: 1.5, label: 'Monter sur le trampoline (E)',
      action: () => { if (player.riding) { try { setRiding(false); } catch (e) { void e; } } player.pos.set(p.x, 0, p.z); player.jy = y0 + TOP; player.vy = 0; toast('🤸 Rebondis de plus en plus haut ! En l’air, appuie sur Saut pour faire un salto.', '#9fdcff'); }});
  }
  function landFlip(ok) {
    const d = D();
    if (ok) {
      d.flips++; J.flips++; if (d.day !== today()) { d.day = today(); d.today = 0; }
      if (J.flips > d.combo) d.combo = J.flips;
      let msg = J.flip.n > 1 ? `🤸 Double salto ! (${J.flips} d’affilée)` : `🤸 Salto réussi ! (${J.flips} d’affilée)`;
      if (d.today < DAILY) { d.today++; const g = flipGold() * J.flip.n; S.gold += g; msg += ` +${fmt(g)} $`; refreshHud(true); }
      toast(msg, '#7ee0a1'); sfx('coin', 0.1); sparks(new THREE.Vector3(player.pos.x, (player.jy || 0) + 0.5, player.pos.z), 0xffe27a, 10, 0.6);
    } else { J.flips = 0; toast('😵 Salto raté… tu atterris sur les fesses !', '#ff9a8b'); sfx('hit', 0.1); J.combo = 0; }
    J.flip = null; P.g.rotation.x = 0; P.g.position.set(0, 0, 0); save(); try { achCheck(); } catch (e) { void e; }
  }
  HOOK.tick.push(dt => {
    if (!TRA || !W || !W.baseIsle) { J.combo = 0; J.flip = null; return; }
    const jy = player.jy || 0, vy = player.vy || 0, on = onTra(), grounded = vy === 0 && Math.abs(jy - TRA.top) < 0.06;
    /* appui sur « Saut » en l'air : on lance un salto (deux si on est très haut) */
    const held = typeof jumpHeld !== 'undefined' && !!jumpHeld;
    if (J.air && held && !J.held && !J.flip && jy > TRA.top + 1.2 && !player.riding && !player.emote) { J.flip = {t: 0, n: J.h > TRA.top + 6 ? 2 : 1}; sfx('swish'); }
    J.held = held;
    if (on && grounded && !player.riding) {
      if (J.flip) landFlip(J.flip.t * SPIN >= Math.PI * 2 * J.flip.n * 0.8);
      J.combo = Math.min(J.combo + 1, 20);
      const v = Math.min(VMAX, V0 + VSTEP * (J.combo - 1)); player.vy = v; J.air = true; J.h = TRA.top + v * v / (2 * GRAVITY);
      TRA.squash = 1; sfx(J.combo > 4 ? 'heavy' : 'step', 0.05);
      const d = D(), hh = Math.round((J.h - TRA.top) * 10) / 10; if (hh > d.best) { d.best = hh; if (J.combo > 3) toast(`🏆 Nouveau record : ${hh} m de haut !`, '#ffc933'); }
      if (J.combo === 1 && !J.tip) { J.tip = true; toast('🤸 Boing ! Reste au milieu pour sauter toujours plus haut.', '#9fdcff'); }
    } else if (grounded === false && vy === 0 && !on && J.air) {
      /* atterri à côté : le combo s'arrête */
      if (J.flip) landFlip(false);
      J.combo = 0; J.air = false; J.flips = 0;
    }
    if (J.air && !on && vy === 0) { J.combo = 0; J.air = false; J.flips = 0; }
    /* on retombe en douceur à côté du trampoline : pas de dégâts de chute */
    if (J.air && !on && vy < -12.5) player.vy = -12.5;
  });
  HOOK.world.push(() => {
    J.combo = 0; J.flip = null; J.air = false;
    try { if (S && W && W.baseIsle) buildTra(); else TRA = null; } catch (e) { console.warn('b036', e); }
    /* le salto : le corps tourne autour de son centre (après l'animation du joueur) */
    animated.push(() => {
      if (!J.flip) return;
      J.flip.t += 1 / 60; const a = Math.min(Math.PI * 2 * J.flip.n, J.flip.t * SPIN), c = 0.9;
      P.g.rotation.x = -a; P.g.position.y = c - c * Math.cos(a); P.g.position.z = c * Math.sin(a);
    });
  });

  /* ---------- menu et commandes ---------- */
  (window.APERCU = window.APERCU || {}).b036 = {D, build: buildTra, prix: PRICE};
  PANELS.b036 = {
    title: () => '🤸 Trampoline',
    html: () => {
      const d = D();
      let h = item('Un trampoline sur ta Base', 'Monte dessus (E) : à chaque rebond, tu sautes plus haut ! En l’air, appuie sur Saut (Espace ou le bouton Saut) pour faire un salto. Très haut, c’est un double salto ! Il faut avoir fini de tourner avant de retomber.');
      if (!d.bought) return h + `<div class="item"><b>Acheter le trampoline</b><small>Il apparaît sur la Base, près de ta maison.</small><button class="btn green" data-act="b036_buy">Acheter (${fmt(PRICE)} $)</button></div>`;
      h += item('Tes exploits', `Record de hauteur : ${d.best} m · ${d.flips} saltos · meilleure série : ${d.combo} d’affilée`);
      h += item('Récompense', `Les ${DAILY} premiers saltos du jour rapportent ${fmt(flipGold())} $ (le double pour un double salto). Aujourd’hui : ${d.day === today() ? d.today : 0} / ${DAILY}.`);
      return h;
    }
  };
  ACTS.b036_buy = () => {
    const d = D(); if (d.bought || visiting()) return;
    if (S.gold < PRICE) { toast(`Il te faut ${fmt(PRICE)} $ (tu as ${fmt(Math.floor(S.gold))} $)`, '#ff9a8b'); sfx('error'); return; }
    S.gold = Math.round((S.gold - PRICE) * 100) / 100; d.bought = 1; sfx('coin'); refreshHud(true); save();
    toast('🤸 Ton trampoline est installé sur la Base !', '#7ee0a1'); rebuild(); renderPanel();
  };
  CMDS['/trampoline'] = () => openPanel('b036');
  CMDS['/trampolineok'] = () => { if (!adminOk()) return; const d = D(); d.bought = 1; d.today = 0; save(); log('Trampoline installé, saltos du jour remis à zéro.', '#7ee0a1'); rebuild(); };
  ACT_INFO['/trampoline'] = ['jeux', '🤸 Trampoline', 'Un trampoline sur ta Base : rebondis de plus en plus haut et fais des saltos (touche Saut en l’air).'];
  ACTIVITIES.push(['🤸 Trampoline', '/trampoline']);
  HELP_EXTRA.push('<div class="item"><b>🤸 Trampoline (/trampoline)</b><small>Achète un trampoline pour ta Base. Chaque rebond te fait monter plus haut. En l’air, appuie sur Saut pour un salto (double salto si tu es très haut). Bats ton record de hauteur !</small></div>');
  AIDE_EXTRA.push('🤸 Trampoline (/trampoline) : rebondis de plus en plus haut et fais des saltos');
  CMD_EXTRA.push(['Trampoline', '/trampoline', false], ['Trampoline : installer et remettre les saltos', '/trampolineok', true]);
  ACH.push({id: 'b036_salto', name: 'Acrobate', what: 'saltos réussis', t: [5, 50, 300], title: 'As du Trampoline', get: () => (S && S.b036 ? +S.b036.flips || 0 : 0)});
})();
