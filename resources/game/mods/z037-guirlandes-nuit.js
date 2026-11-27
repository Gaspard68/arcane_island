/* ===== Brouillon 037 : Guirlandes de nuit — des lumières qui s’allument la nuit autour de ta maison (/guirlandes) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b037');
  const PRICE = 2000, COLOR_PRICE = 300;
  const MODES = {
    multi: {name: 'Multicolore', cols: [0xff6b8a, 0xffe27a, 0x7ee081, 0x5ff0ff, 0xb48cff], free: true},
    chaud: {name: 'Blanc chaud', cols: [0xffe2a8, 0xfff2d0]},
    glace: {name: 'Bleu glace', cols: [0x9fdcff, 0xdff4ff, 0x5fc8ff]},
    noel: {name: 'Rouge et vert', cols: [0xff3a3a, 0x3fdc5a]},
    bonbon: {name: 'Rose bonbon', cols: [0xff9ac0, 0xffd6e0, 0xff6bb0]},
    feu: {name: 'Orange feu', cols: [0xff8a3d, 0xffc933, 0xff5a1a]},
    arcenciel: {name: 'Arc-en-ciel qui change', cols: [0xffffff], rainbow: true, price: 1500}
  };
  const WHEN = {auto: 'La nuit seulement', toujours: 'Tout le temps', off: 'Éteintes'};
  const ANIMS = {fixe: 'Fixes', clignote: 'Qui clignotent', vague: 'En vague'};
  function D() {
    if (!S.b037 || typeof S.b037 !== 'object' || Array.isArray(S.b037)) S.b037 = {};
    const d = S.b037; if (!d.own || typeof d.own !== 'object' || Array.isArray(d.own)) d.own = {multi: 1};
    if (!MODES[d.mode]) d.mode = 'multi'; if (!WHEN[d.when]) d.when = 'auto'; if (!ANIMS[d.anim]) d.anim = 'vague';
    return d;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const visiting = () => typeof MP !== 'undefined' && !!MP.visit;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const btn = (act, k, txt, cls) => `<button class="btn ${cls || ''}" data-act="${act}" data-k="${k}">${txt}</button>`;
  const rebuild = () => { if (!W || !W.baseIsle) return; const pos = player.pos.clone(), rot = player.rot; buildWorld(worldId); player.pos.copy(pos); player.rot = rot; };
  const pay = (n, what) => {
    if (visiting()) { toast('Tu es chez quelqu’un : retourne chez toi', '#ff9a8b'); return false; }
    if (S.gold < n) { toast(`Il te faut ${fmt(n)} $ pour ${what} (tu as ${fmt(Math.floor(S.gold))} $)`, '#ff9a8b'); sfx('error'); return false; }
    S.gold = Math.round((S.gold - n) * 100) / 100; sfx('coin'); refreshHud(true); return true;
  };
  const night = () => { try { return nightAmount(); } catch (e) { return 0; } };
  const litNow = () => { const d = D(); return d.when === 'toujours' || (d.when === 'auto' && night() > 0.4); };

  /* ---------- les guirlandes autour de la maison (0, -11) ---------- */
  function buildLights() {
    const d = D(); if (!d.bought || visiting() || !S.house || !S.house.murs) return;
    const H = S.house, baseY = H.fond ? 0.4 : 0, eave = baseY + 3 + (H.etage ? 3 : 0) - 0.1, hx = 0, hz = -11;
    const pts = [];
    /* 1) le long du bord du toit, sur les 4 côtés, avec un petit creux entre deux attaches */
    const side = (x1, z1, x2, z2, n) => { for (let i = 0; i < n; i++) { const f = i / n; pts.push([x1 + (x2 - x1) * f, eave - Math.sin((f * 4 % 1) * Math.PI) * 0.22, z1 + (z2 - z1) * f]); } };
    side(-3.65, 2.65, 3.65, 2.65, 24); side(3.65, 2.65, 3.65, -2.65, 16); side(3.65, -2.65, -3.65, -2.65, 24); side(-3.65, -2.65, -3.65, 2.65, 16);
    /* 2) deux guirlandes qui descendent du toit vers deux piquets devant la maison */
    [-1, 1].forEach(s => { const x0 = s * 3.65, z0 = 2.65, x1 = s * 4.8, z1 = 5.8; for (let i = 1; i <= 10; i++) { const f = i / 10; pts.push([x0 + (x1 - x0) * f, eave + (1.4 - eave) * f - Math.sin(f * Math.PI) * 0.4, z0 + (z1 - z0) * f]); } });
    const root = new THREE.Group(); root.position.set(hx, 0, hz); worldGroup.add(root);
    [-1, 1].forEach(s => { const po = CYL(0.06, 0.08, 1.5, 0x3a3a42, 6); po.position.set(s * 4.8, 0.75, 5.8); root.add(po); });
    /* chaque ampoule a sa propre matière (les matières du jeu sont partagées entre objets de même couleur) */
    const BULB = new THREE.SphereGeometry(0.075, 6, 4);
    const M0 = MODES[d.mode], bulbs = [], glows = [], c = new THREE.Color();
    pts.forEach((p, i) => {
      const col = M0.cols[i % M0.cols.length], m = new THREE.Mesh(BULB, new THREE.MeshBasicMaterial({color: col})); m.position.set(p[0], p[1], p[2]); root.add(m);
      bulbs.push({m, col: new THREE.Color(col), i});
      if (i % 4 === 0) { const g = glowSprite(col, 1.1); g.position.set(p[0], p[1], p[2]); root.add(g); glows.push({g, i}); }
    });
    let lit = null, acc = 1;
    animated.push(t => {
      acc += 1 / 60; if (acc > 0.5) { acc = 0; lit = litNow(); }
      const a = D().anim;
      bulbs.forEach(b => {
        let k = 1;
        if (a === 'clignote') k = Math.sin(t * 3 + b.i * 2.1) > -0.2 ? 1 : 0.25; else if (a === 'vague') k = 0.55 + 0.45 * Math.sin(t * 4 - b.i * 0.35);
        if (!lit) k = 0.18;
        if (M0.rainbow) c.setHSL((t * 0.12 + b.i * 0.03) % 1, 0.9, 0.6); else c.copy(b.col);
        b.m.material.color.copy(c).multiplyScalar(k);
      });
      glows.forEach(g => { g.g.visible = !!lit; if (lit && a === 'vague') g.g.scale.setScalar(0.7 + 0.5 * Math.max(0, Math.sin(t * 4 - g.i * 0.35))); if (lit && M0.rainbow && g.g.material) g.g.material.color.setHSL((t * 0.12 + g.i * 0.03) % 1, 0.9, 0.6); });
    });
  }
  HOOK.world.push(() => { try { if (S && W && W.baseIsle) buildLights(); } catch (e) { console.warn('b037', e); } });

  /* ---------- menu et commandes ---------- */
  PANELS.b037 = {
    title: () => '✨ Guirlandes de nuit',
    html: () => {
      const d = D();
      let h = item('Des lumières autour de ta maison', 'Des guirlandes accrochées au bord du toit et jusqu’à deux piquets devant la porte. Elles s’allument toutes seules quand la nuit tombe. Choisis leurs couleurs et leur façon de briller !');
      if (!S.house || !S.house.murs) h += item('Il faut une maison', 'Construis d’abord les murs de ta maison (chantier sur la Base).');
      if (!d.bought) return h + `<div class="item"><b>Acheter les guirlandes</b><small>Couleurs multicolores offertes.</small>${btn('b037_buy', 1, `Acheter (${fmt(PRICE)} $)`, 'green')}</div>`;
      h += `<div class="item"><b>Couleurs</b><div class="row" style="gap:6px;flex-wrap:wrap">${Object.entries(MODES).map(([k, Mo]) => {
        const own = Mo.free || d.own[k], pr = Mo.price || COLOR_PRICE;
        return btn('b037_mode', k, `${d.mode === k ? '✅ ' : ''}${Mo.name}${own ? '' : ` (${fmt(pr)} $)`}`, d.mode === k ? 'green' : own ? 'alt' : '');
      }).join('')}</div><small>Chaque couleur s’achète une fois, ensuite tu changes quand tu veux.</small></div>`;
      h += `<div class="item"><b>Quand ?</b><div class="row" style="gap:6px;flex-wrap:wrap">${Object.entries(WHEN).map(([k, n]) => btn('b037_when', k, n, d.when === k ? 'green' : 'alt')).join('')}</div></div>`;
      h += `<div class="item"><b>Comment ?</b><div class="row" style="gap:6px;flex-wrap:wrap">${Object.entries(ANIMS).map(([k, n]) => btn('b037_anim', k, n, d.anim === k ? 'green' : 'alt')).join('')}</div></div>`;
      h += item('En ce moment', litNow() ? '💡 Tes guirlandes sont allumées.' : d.when === 'off' ? 'Tes guirlandes sont éteintes.' : 'C’est le jour : elles s’allumeront à la tombée de la nuit.');
      return h;
    }
  };
  ACTS.b037_buy = () => { const d = D(); if (d.bought) return; if (!pay(PRICE, 'les guirlandes')) return; d.bought = 1; save(); toast('✨ Tes guirlandes sont accrochées ! Elles brilleront cette nuit.', '#7ee0a1'); rebuild(); renderPanel(); };
  ACTS.b037_mode = b => {
    const d = D(), k = b.dataset.k, Mo = MODES[k]; if (!Mo || visiting()) return;
    if (!Mo.free && !d.own[k]) { if (!pay(Mo.price || COLOR_PRICE, 'ces couleurs')) return; d.own[k] = 1; }
    d.mode = k; save(); rebuild(); renderPanel();
  };
  ACTS.b037_when = b => { const d = D(); if (!WHEN[b.dataset.k] || visiting()) return; d.when = b.dataset.k; save(); renderPanel(); };
  ACTS.b037_anim = b => { const d = D(); if (!ANIMS[b.dataset.k] || visiting()) return; d.anim = b.dataset.k; save(); renderPanel(); };
  CMDS['/guirlandes'] = () => openPanel('b037');
  CMDS['/guirlandesok'] = () => { if (!adminOk()) return; const d = D(); d.bought = 1; Object.keys(MODES).forEach(k => { d.own[k] = 1; }); d.when = 'toujours'; save(); log('Guirlandes : achetées, toutes les couleurs, allumées tout le temps (pour tester de jour).', '#7ee0a1'); rebuild(); };
  ACT_INFO['/guirlandes'] = ['collection', '✨ Guirlandes de nuit', 'Accroche des guirlandes autour de ta maison : elles s’allument la nuit. Choisis les couleurs et la façon de briller.'];
  ACTIVITIES.push(['✨ Guirlandes de nuit', '/guirlandes']);
  HELP_EXTRA.push('<div class="item"><b>✨ Guirlandes de nuit (/guirlandes)</b><small>Des lumières au bord du toit de ta maison et devant la porte. Elles s’allument toutes seules la nuit (ou tout le temps, si tu veux). Couleurs au choix : multicolore, blanc chaud, bleu glace, rouge et vert, rose, orange, arc-en-ciel…</small></div>');
  AIDE_EXTRA.push('✨ Guirlandes de nuit (/guirlandes) : des lumières autour de ta maison qui s’allument la nuit');
  CMD_EXTRA.push(['Guirlandes de nuit', '/guirlandes', false], ['Guirlandes : tout débloquer et allumer', '/guirlandesok', true]);
})();
