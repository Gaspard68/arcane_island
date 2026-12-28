/* ===== Brouillon 031 : Bassin à poissons — des carpes koï qui nagent devant ta maison, sur la Base (/bassin) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b031');
  const PRICE = 5000, KOI_MAX = 10;
  const KOIS = {
    kohaku: {name: 'Kohaku (blanc et rouge)', a: 0xffffff, b: 0xe8343a, price: 800},
    sanke: {name: 'Sanke (blanc, rouge et noir)', a: 0xfff6ee, b: 0xd12a2a, c: 0x1d1d28, price: 1200},
    showa: {name: 'Showa (noir, rouge et blanc)', a: 0x1d1d28, b: 0xe8343a, c: 0xffffff, price: 1500},
    asagi: {name: 'Asagi (bleu et orange)', a: 0x7f9fc8, b: 0xff8a3d, price: 2000},
    platine: {name: 'Platine (blanc brillant)', a: 0xf2f6ff, b: 0xdfe8ff, price: 3000, glow: 0xdff4ff},
    ogon: {name: 'Ogon (tout doré)', a: 0xffc933, b: 0xffe27a, price: 5000, glow: 0xffe27a}
  };
  function D() {
    if (!S.b031 || typeof S.b031 !== 'object' || Array.isArray(S.b031)) S.b031 = {};
    const d = S.b031; if (!Array.isArray(d.koi)) d.koi = [];
    d.koi = d.koi.filter(k => KOIS[k]).slice(0, KOI_MAX); d.fed = +d.fed || 0; d.feeds = +d.feeds || 0;
    return d;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const visiting = () => typeof MP !== 'undefined' && !!MP.visit;
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const today = () => { const n = now(); let off = 0; try { off = parisOff(n); } catch (e) { void e; } return Math.floor((n + off) / 864e5); };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const btn = (act, k, txt, cls) => `<button class="btn ${cls || ''}" data-act="${act}" data-k="${k}">${txt}</button>`;
  const pay = (n, what) => {
    if (visiting()) { toast('Tu es chez quelqu’un : retourne chez toi', '#ff9a8b'); return false; }
    if (S.gold < n) { toast(`Il te faut ${fmt(n)} $ pour ${what} (tu as ${fmt(Math.floor(S.gold))} $)`, '#ff9a8b'); sfx('error'); return false; }
    S.gold = Math.round((S.gold - n) * 100) / 100; sfx('coin'); refreshHud(true); return true;
  };
  const rebuild = () => { if (!W || !W.baseIsle) return; const pos = player.pos.clone(), rot = player.rot; buildWorld(worldId); player.pos.copy(pos); player.rot = rot; };
  const rer = () => { if (panelOpen === 'b031') renderPanel(); };
  const feedGold = () => Math.round((40 + S.level * 4) * (1 + 0.1 * D().koi.length));

  /* une place libre près de la maison (0, -11) */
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

  /* ---------- le bassin dans le monde ---------- */
  const RX = 2.6, RZ = 1.7;
  let POND = null;
  function koiMesh(k) {
    const K = KOIS[k], g = new THREE.Group();
    const body = SPH(0.14, K.a); body.scale.set(2.3, 0.6, 0.9); g.add(body);
    const sp = SPH(0.09, K.b); sp.scale.set(1.6, 0.5, 0.9); sp.position.set(0.08, 0.04, 0); g.add(sp);
    if (K.c) { const sp2 = SPH(0.06, K.c); sp2.scale.set(1.4, 0.5, 0.9); sp2.position.set(-0.12, 0.04, 0.02); g.add(sp2); }
    const tail = mesh(new THREE.ConeGeometry(0.1, 0.18, 4), K.b); tail.rotation.z = Math.PI / 2; tail.position.x = -0.38; g.add(tail);
    if (K.glow) { const gl = glowSprite(K.glow, 0.7); g.add(gl); }
    g.traverse(o => { if (o.isMesh) o.castShadow = false; });
    return {g, tail};
  }
  function buildPond() {
    POND = null;
    const d = D(); if (!d.bought || visiting()) return;
    const p = spotNear('b031', [[9.5, -9], [-10, -12.5], [9.5, -14.5], [-9.5, -6.5], [11, -4]], 3.2); if (!p) return;
    const g = new THREE.Group(), y0 = hAt(p.x, p.z); g.position.set(p.x, y0, p.z); worldGroup.add(g);
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    const bottom = add(CYL(1, 1, 0.04, 0x2a4a3a, 24), 0, 0.03, 0); bottom.scale.set(RX, 1, RZ); bottom.castShadow = false;
    const water = add(CYL(1, 1, 0.05, 0x3f9fb8, 24, {transparent: true, opacity: 0.72}), 0, 0.16, 0); water.scale.set(RX, 1, RZ); water.castShadow = false; wxEau(water);
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, s = add(SPH(0.32 + (i % 3) * 0.06, [0x9a9aa6, 0x8a8478, 0xa8a8b2][i % 3]), Math.cos(a) * (RX + 0.2), 0.12, Math.sin(a) * (RZ + 0.2)); s.scale.y = 0.55; }
    [[-1.2, -0.5], [1.3, 0.6], [0.2, -0.9]].forEach(([x, z], i) => { const pad = add(CYL(0.32, 0.32, 0.03, 0x3f9a45, 10), x, 0.2, z); pad.castShadow = false; if (i !== 1) add(SPH(0.09, 0xff9ac0, {basic: true}), x + 0.08, 0.27, z); });
    add(B(0.25, 1.1, 0.25, 0x9a9aa6), RX + 1.1, 0.55, -RZ); add(B(0.55, 0.45, 0.55, 0xb0b0bc), RX + 1.1, 1.25, -RZ); add(B(0.5, 0.3, 0.5, 0xffd27a, {basic: true}), RX + 1.1, 1.25, -RZ + 0.02).scale.set(0.6, 0.8, 1.15);
    const fish = d.koi.map((k, i) => Object.assign(koiMesh(k), {ph: i * 1.9 + (strHash(k + i) % 100) / 30, sp: 0.25 + (strHash(k + i) % 40) / 200, r: 0.45 + (i % 4) * 0.13}));
    fish.forEach(f => g.add(f.g));
    const food = []; for (let i = 0; i < 8; i++) { const m = add(SPH(0.04, 0xc9774a), 0, -1, 0); m.castShadow = false; food.push(m); }
    POND = {x: p.x, z: p.z, feedT: 0};
    animated.push(t => {
      const feeding = POND && POND.feedT > 0;
      fish.forEach(f => {
        const a = t * f.sp + f.ph, r = feeding ? 0.25 + 0.15 * Math.sin(a * 3) : f.r;
        const x = Math.cos(a) * RX * r * 1.6, z = Math.sin(a * 1.3) * RZ * r * 1.5;
        const dx = -Math.sin(a) * RX * r * 1.6, dz = Math.cos(a * 1.3) * 1.3 * RZ * r * 1.5;
        f.g.position.set(Math.max(-RX + 0.4, Math.min(RX - 0.4, x)), 0.1 + Math.sin(t * 2 + f.ph) * 0.015, Math.max(-RZ + 0.35, Math.min(RZ - 0.35, z)));
        f.g.rotation.y = Math.atan2(-dz, dx); f.tail.rotation.y = Math.sin(t * (feeding ? 14 : 7) + f.ph) * 0.5;
      });
      food.forEach((m, i) => { if (!feeding) { m.position.y = -1; return; } const a = i / 8 * Math.PI * 2 + t * 0.3; m.position.set(Math.cos(a) * 0.35, 0.2, Math.sin(a) * 0.25); });
    });
    colliders.push({x: p.x - (RX - RZ), z: p.z, r: RZ + 0.1}, {x: p.x + (RX - RZ), z: p.z, r: RZ + 0.1}, {x: p.x, z: p.z, r: RZ + 0.1});
    addLabel(g, 1.6, `Bassin à koïs<br><span style="font-size:11px">${d.koi.length} koï${d.koi.length > 1 ? 's' : ''}</span>`, 'portal');
    interactables.push({pos: new THREE.Vector3(p.x, 0, p.z + RZ + 1.0), r: 1.9,
      get label() { return D().fed === today() || !D().koi.length ? 'Voir ton bassin à koïs' : 'Nourrir les koïs (cadeau du jour)'; },
      action: () => { if (D().fed !== today() && D().koi.length) feed(); else openPanel('b031'); }});
  }
  function feed() {
    const d = D(); if (!d.koi.length) { toast('Ton bassin est vide : achète une carpe koï (/bassin)', '#ff9a8b'); return; }
    if (d.fed === today()) { toast('Tes koïs ont déjà mangé aujourd’hui. Reviens demain !', '#ffc933'); return; }
    d.fed = today(); d.feeds++;
    const g = feedGold(); S.gold += g; let extra = '';
    if (Math.random() < 0.2) { S.ores.perle = (S.ores.perle || 0) + 1; extra = ' et une perle trouvée au fond'; }
    if (POND) { POND.feedT = 8; sparks(new THREE.Vector3(POND.x, 0.6, POND.z), 0xc9774a, 14, 0.6); }
    sfx('splash'); toast(`🐟 Tes koïs se régalent ! Ils te portent chance : +${fmt(g)} $${extra}`, '#7ee0a1');
    refreshHud(true); save(); rer(); try { achCheck(); } catch (e) { void e; }
  }
  HOOK.world.push(() => { try { if (S && W && W.baseIsle) buildPond(); else POND = null; } catch (e) { console.warn('b031', e); } });
  HOOK.tick.push(dt => { if (POND && POND.feedT > 0) POND.feedT -= dt; });

  /* ---------- le menu ---------- */
  (window.APERCU = window.APERCU || {}).b031 = {D, build: buildPond, prix: PRICE};
  PANELS.b031 = {
    title: () => '🎏 Bassin à koïs',
    html: () => {
      const d = D();
      let h = item('Un bassin devant ta maison', 'Sur la Base, un joli bassin où nagent tes carpes koï. Nourris-les une fois par jour (touche E au bord du bassin) : elles te portent chance et te donnent de l’argent.');
      if (!d.bought) return h + `<div class="item"><b>Construire le bassin</b><small>Il apparaît sur la Base, près de ta maison.</small>${btn('b031_buy', 1, `Construire (${fmt(PRICE)} $)`, 'green')}</div>`;
      h += item(`🎏 ${d.koi.length} / ${KOI_MAX} koïs`, d.fed === today() ? 'Déjà nourris aujourd’hui. Reviens demain !' : `Pas encore nourris aujourd’hui : va au bord du bassin et appuie sur E (+${fmt(feedGold())} $).`);
      if (d.koi.length) h += `<div class="item"><b>Dans ton bassin</b><div class="row" style="gap:6px;flex-wrap:wrap">${d.koi.map((k, i) => btn('b031_sell', i, `🎏 ${KOIS[k].name} ✖`, 'alt')).join('')}</div><small>Touche une carpe pour la relâcher dans la mer (tu récupères la moitié du prix).</small></div>`;
      h += `<div class="item"><b>Acheter une carpe koï</b><div class="row" style="gap:6px;flex-wrap:wrap">${Object.entries(KOIS).map(([k, K]) => btn('b031_koi', k, `${K.glow ? '✨ ' : ''}${K.name} — ${fmt(K.price)} $`, d.koi.length >= KOI_MAX ? 'alt' : 'green')).join('')}</div><small>Plus tu as de koïs, plus le cadeau du jour est gros (+10 % par koï).</small></div>`;
      return h;
    }
  };
  ACTS.b031_buy = () => { const d = D(); if (d.bought) return; if (!pay(PRICE, 'le bassin')) return; d.bought = 1; save(); toast('🎏 Ton bassin est construit sur la Base ! Achète des carpes koï.', '#7ee0a1'); rebuild(); renderPanel(); };
  ACTS.b031_koi = b => {
    const d = D(), k = b.dataset.k, K = KOIS[k]; if (!K || !d.bought) return;
    if (d.koi.length >= KOI_MAX) { toast(`Ton bassin est plein (${KOI_MAX} koïs)`, '#ff9a8b'); return; }
    if (!pay(K.price, 'cette carpe')) return;
    d.koi.push(k); save(); toast(`🎏 ${K.name} nage dans ton bassin !`, '#7ee0a1'); rebuild(); renderPanel(); try { achCheck(); } catch (e) { void e; }
  };
  ACTS.b031_sell = b => {
    const d = D(), i = +b.dataset.k, k = d.koi[i]; if (!k || visiting()) return;
    d.koi.splice(i, 1); S.gold += Math.round(KOIS[k].price / 2); sfx('splash'); refreshHud(true); save(); toast(`Tu as relâché ${KOIS[k].name} (+${fmt(Math.round(KOIS[k].price / 2))} $)`, '#c9bfff'); rebuild(); renderPanel();
  };

  /* ---------- commandes ---------- */
  CMDS['/bassin'] = () => openPanel('b031');
  CMDS['/bassinok'] = () => {
    if (!adminOk()) return; const d = D(); d.bought = 1; d.koi = Object.keys(KOIS).concat(['kohaku', 'sanke', 'showa', 'ogon']).slice(0, KOI_MAX); d.fed = 0; save();
    log('Bassin : construit, plein de koïs, cadeau du jour remis à zéro.', '#7ee0a1'); rebuild();
  };
  ACT_INFO['/bassin'] = ['collection', '🎏 Bassin à koïs', 'Construis un bassin devant ta maison sur la Base et achète des carpes koï. Nourris-les chaque jour (E) pour un petit cadeau.'];
  ACTIVITIES.push(['🎏 Bassin à koïs', '/bassin']);
  HELP_EXTRA.push('<div class="item"><b>🎏 Bassin à koïs (/bassin)</b><small>Construis un bassin près de ta maison (Base), achète jusqu’à 10 carpes koï (les dorées brillent !). Chaque jour, approche-toi du bassin et appuie sur E pour les nourrir : tu gagnes de l’argent, et parfois une perle.</small></div>');
  AIDE_EXTRA.push('🎏 Bassin à koïs (/bassin) : des carpes koï devant ta maison, à nourrir chaque jour');
  CMD_EXTRA.push(['Bassin à koïs', '/bassin', false], ['Bassin : tout débloquer', '/bassinok', true]);
  ACH.push({id: 'b031_koi', name: 'Ami des koïs', what: 'repas donnés aux koïs', t: [3, 15, 60], title: 'Maître des Koïs', get: () => (S && S.b031 ? +S.b031.feeds || 0 : 0)});
})();
