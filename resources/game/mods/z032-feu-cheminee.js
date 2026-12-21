/* ===== Brouillon 032 : Feu de cheminée — griller des chamallows (E) devant la cheminée du salon (/chamallow) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b032');
  function D() {
    if (!S.b032 || typeof S.b032 !== 'object' || Array.isArray(S.b032)) S.b032 = {};
    const d = S.b032; d.n = +d.n || 0; d.perfect = +d.perfect || 0; d.burnt = +d.burnt || 0; d.until = +d.until || 0; d.day = +d.day || 0; d.today = +d.today || 0;
    return d;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const visiting = () => typeof MP !== 'undefined' && !!MP.visit && !window.__visitBuild; /* 2.239 : chez un ami, on dessine quand même ses objets */
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const today = () => { const n = now(); let off = 0; try { off = parisOff(n); } catch (e) { void e; } return Math.floor((n + off) / 864e5); };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const FIRE = {x: -4.6, z: -5.0};
  /* cuisson : de 0 (blanc) à 1 ; doré parfait entre 0.55 et 0.75, brûlé au-delà de 0.95 */
  const COOK_S = 7, GOOD = [0.55, 0.75], BURN = 0.95, BUFF_MS = 10 * 60 * 1000, DAILY = 5;
  const hasFire = () => { try { return !visiting() && worldId === 'chez_moi' && S.house && S.house.porte && !!houseRooms().salon.furn.cheminee; } catch (e) { return false; } };
  const buffOn = () => D().until > now();
  let ROAST = null;

  function stickMesh() {
    const g = new THREE.Group();
    const st = CYL(0.025, 0.025, 1.6, 0x8b5a2b, 5); st.rotation.x = Math.PI / 2; st.position.z = -0.8; g.add(st);
    const mm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 10), new THREE.MeshLambertMaterial({color: 0xffffff})); /* matière à part : sa couleur change en grillant */ mm.rotation.x = Math.PI / 2; mm.position.z = -1.62; g.add(mm);
    g.userData.mm = mm; return g;
  }
  const cookColor = (c, out) => {
    const white = new THREE.Color(0xfff8ee), gold = new THREE.Color(0xe0a040), brown = new THREE.Color(0x6b3a1e), black = new THREE.Color(0x1d1410);
    if (c < 0.65) out.copy(white).lerp(gold, c / 0.65); else if (c < BURN) out.copy(gold).lerp(brown, (c - 0.65) / (BURN - 0.65)); else out.copy(brown).lerp(black, Math.min(1, (c - BURN) / 0.1));
  };
  function startRoast() {
    if (!hasFire()) return;
    if (ROAST) { stopRoast(); return; }
    if (player.riding) { try { setRiding(false); } catch (e) { void e; } }
    const g = stickMesh(); worldGroup.add(g);
    ROAST = {g, c: 0, t: 0, warned: false};
    player.pos.set(FIRE.x, 0, FIRE.z + 1.9); player.rot = Math.PI;
    sfx('crackle'); toast('🔥 Ton chamallow grille… Appuie encore sur E quand il est bien doré !', '#ffc933');
  }
  function stopRoast() {
    const R0 = ROAST; if (!R0) return; ROAST = null;
    if (R0.g.parent) R0.g.parent.remove(R0.g);
    const d = D(), c = R0.c; d.n++;
    if (d.day !== today()) { d.day = today(); d.today = 0; }
    if (c >= BURN) { d.burnt++; sfx('error'); toast('😖 Oups, il est tout noir ! Il est brûlé… Essaie encore.', '#ff9a8b'); }
    else if (c < 0.3) { sfx('pop'); toast('🍡 Encore tout blanc : tu l’as mangé froid ! Laisse-le griller un peu plus.', '#c9bfff'); }
    else if (c >= GOOD[0] && c <= GOOD[1]) {
      d.perfect++; sfx('level');
      S.hp = maxHp();
      let msg = '🤤 Parfaitement doré ! Délicieux. Vie au maximum';
      if (d.today < DAILY) { d.today++; d.until = now() + BUFF_MS; msg += ' et « Douce chaleur » : +10 % d’expérience pendant 10 minutes'; }
      toast(msg + ' !', '#7ee0a1');
    } else { sfx('item'); S.hp = Math.min(maxHp(), S.hp + Math.round(maxHp() * 0.3)); toast('😋 Pas mal ! Un peu moins doré que parfait. +30 % de vie.', '#7ee0a1'); }
    refreshHud(true); save(); try { achCheck(); } catch (e) { void e; }
  }
  HOOK.tick.push(dt => {
    if (!ROAST) return;
    if (!hasFire() || Math.hypot(player.pos.x - FIRE.x, player.pos.z - (FIRE.z + 1.9)) > 1.2) { const g = ROAST.g; ROAST = null; if (g.parent) g.parent.remove(g); toast('Tu as laissé tomber ton chamallow…', '#c9bfff'); return; }
    ROAST.t += dt; ROAST.c += dt / COOK_S * (0.85 + Math.random() * 0.3);
    const g = ROAST.g; g.position.set(player.pos.x + 0.35, (player.jy || 0) + 1.0, player.pos.z - 0.3); g.rotation.y = 0; g.rotation.x = 0.25;
    cookColor(ROAST.c, g.userData.mm.material.color);
    g.userData.mm.rotation.z += dt * 2;
    if (Math.random() < dt * 3) { try { sfx('crackle', 0.5); } catch (e) { void e; } }
    if (ROAST.c >= GOOD[0] && !ROAST.warned) { ROAST.warned = true; sparks(new THREE.Vector3(FIRE.x, 1.1, FIRE.z + 0.4), 0xffd27a, 8, 0.5); }
    if (ROAST.c >= BURN && Math.random() < dt * 6) puff(FIRE.x + 0.3, FIRE.z + 0.4, 0x3a3a42);
    if (ROAST.c > 1.15) stopRoast();
  });
  HOOK.xp.push(() => (buffOn() ? 1.1 : 1));
  HOOK.world.push(() => {
    ROAST = null;
    try {
      if (!hasFire()) return;
      /* braises qui crépitent : quelques étincelles qui montent */
      const em = []; for (let i = 0; i < 6; i++) { const s = SPH(0.035, 0xffb84a, {basic: true}); s.castShadow = false; worldGroup.add(s); em.push(s); }
      animated.push(t => em.forEach((s, i) => { const f = (t * 0.6 + i / 6) % 1; s.position.set(FIRE.x + Math.sin(i * 2.1 + t) * 0.25, 0.4 + f * 1.1, FIRE.z + 0.05); s.visible = f < 0.85; }));
      interactables.push({pos: new THREE.Vector3(FIRE.x, 0, FIRE.z + 1.9), r: 1.4,
        get label() { return ROAST ? 'Sortir ton chamallow du feu (E)' : 'Griller un chamallow (E)'; },
        action: () => (ROAST ? stopRoast() : startRoast())});
    } catch (e) { console.warn('b032', e); }
  });

  PANELS.b032 = {
    title: () => '🍡 Chamallows grillés',
    html: () => {
      const d = D();
      let h = item('Au coin du feu', 'Dans le salon de ta maison, si tu as la cheminée (chevalet « Décorer »), approche-toi du feu et appuie sur E : ton chamallow grille. Appuie encore sur E quand il est bien doré, pas trop tôt… et pas trop tard !');
      h += item('Le bonus', `Un chamallow parfait remet ta vie au maximum et donne « Douce chaleur » : +10 % d’expérience pendant 10 minutes (${DAILY} fois par jour).`);
      h += item('Tes chamallows', `${d.n} grillés · ${d.perfect} parfaits · ${d.burnt} brûlés`);
      if (buffOn()) h += item('🔥 Douce chaleur', `Encore ${Math.ceil((d.until - now()) / 60000)} min de +10 % d’expérience.`);
      if (!hasFire()) h += item('Où est le feu ?', 'Va dans le salon de ta maison. Pas de cheminée ? Ajoute-la avec le chevalet « Décorer » du salon.');
      return h;
    }
  };
  CMDS['/chamallow'] = () => openPanel('b032');
  CMDS['/chamallowok'] = () => { if (!adminOk()) return; const d = D(); d.today = 0; d.until = now() + BUFF_MS; save(); log('Chamallow : bonus « Douce chaleur » activé et compteur du jour remis à zéro.', '#7ee0a1'); };
  ACT_INFO['/chamallow'] = ['collection', '🍡 Chamallows grillés', 'Devant la cheminée de ton salon, grille un chamallow (E) et sors-le quand il est doré : vie au maximum et +10 % d’expérience.'];
  ACTIVITIES.push(['🍡 Chamallows grillés', '/chamallow']);
  HELP_EXTRA.push('<div class="item"><b>🍡 Chamallows grillés (/chamallow)</b><small>Dans ton salon, devant la cheminée : appuie sur E pour griller un chamallow, puis encore sur E quand il est doré. Parfait = vie au maximum et +10 % d’expérience pendant 10 minutes. Trop tard ? Il brûle !</small></div>');
  AIDE_EXTRA.push('🍡 Chamallows grillés (/chamallow) : grille un chamallow à la cheminée du salon (E) pour un petit bonus');
  CMD_EXTRA.push(['Chamallows grillés', '/chamallow', false], ['Chamallow : bonus tout de suite', '/chamallowok', true]);
  ACH.push({id: 'b032_parfait', name: 'Roi du chamallow', what: 'chamallows parfaitement dorés', t: [1, 20, 100], title: 'Roi du Chamallow', get: () => (S && S.b032 ? +S.b032.perfect || 0 : 0)});
})();
