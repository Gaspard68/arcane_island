/* Brouillon 22 : Poterie — tour de potier (mini-jeu de timing) : vases à vendre ou à poser chez toi */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const arr = v => Array.isArray(v) ? v : Object.values(v || {});
  SAVE_MAPS.push('b022');
  const P = () => {
    S.b022 = Object.assign({argile: 0, vases: {}, placed: {}, made: 0, perfect: 0}, obj(S.b022));
    S.b022.vases = obj(S.b022.vases); S.b022.placed = obj(S.b022.placed); return S.b022;
  };

  /* forme (f) + qualité (q) : clé « forme_q » (q = 1 simple, 2 beau, 3 parfait) */
  const FORMS = {
    pot: {name: 'Petit pot', ico: '🏺', arg: 1, base: 150, lvl: 1},
    vase: {name: 'Vase', ico: '🏺', arg: 2, base: 350, lvl: 10},
    amphore: {name: 'Amphore', ico: '🏺', arg: 3, base: 700, lvl: 30}
  };
  const QUAL = [null, ['simple', 1, 0xc9774a], ['beau', 2.5, 0x2f6fd8], ['parfait', 6, 0xffc933]];
  const ARG_PIERRE = 3, ARG_PRICE = 120, MAX_PLACED = 4;
  const vName = key => { const [f, q] = key.split('_'); return FORMS[f] && QUAL[+q] ? `${FORMS[f].name} ${QUAL[+q][0]}` : key; };
  const vPrice = key => { const [f, q] = key.split('_'); return FORMS[f] && QUAL[+q] ? Math.round(FORMS[f].base * QUAL[+q][1] * (1 + (S.level || 1) / 80)) : 0; };
  const myHouse = () => { try { return inMyHouse() && !(typeof MP !== 'undefined' && MP.visit && !window.__visitBuild); } catch (e) { return false; } };

  /* ================= Mini-jeu : le tour de potier ================= */
  /* 3 manches : appuie (clic, toucher, espace ou X) quand le trait est dans la zone verte ; ça va de plus en plus vite */
  const G = {on: false, el: null, f: null, round: 0, hits: 0, t: 0, cur: 0, at: 0, zone: 0, speed: 1, lock: 0};
  function newRound() { G.zone = 0.22 - G.round * 0.04; G.at = 0.1 + Math.random() * (0.85 - G.zone); G.speed = 0.8 + G.round * 0.35; G.t = Math.random() * 2; G.lock = 0.25; draw(); }
  function draw() {
    if (!G.el) return;
    G.el.innerHTML = `<b style="font-size:16px">🏺 Tour de potier : ${FORMS[G.f].name} · manche ${G.round + 1} / 3</b><small>Appuie quand le trait est dans le vert (clic, toucher, Espace ou X) · réussis : ${'⭐'.repeat(G.hits)}${'☆'.repeat(3 - G.hits)}</small>`
      + `<div style="position:relative;height:26px;border-radius:13px;background:#e3e0f5;overflow:hidden;border:2px solid #1d2340"><i style="position:absolute;top:0;bottom:0;left:${G.at * 100}%;width:${G.zone * 100}%;background:#8fe0a8"></i><i id="b022Cur" style="position:absolute;top:-2px;bottom:-2px;width:6px;margin-left:-3px;background:#1d2340;left:${G.cur * 100}%"></i></div>`;
  }
  function start(f) {
    const F = FORMS[f], p = P(); if (!F || G.on) return;
    if ((S.level || 1) < F.lvl) { toast(`Il faut le niveau ${F.lvl}`, '#ff9a8b'); return; }
    if (p.argile < F.arg) { toast(`Il te faut ${F.arg} argile(s)`, '#ff9a8b'); sfx('error', 0.2); return; }
    p.argile -= F.arg; persist(); closePanel();
    Object.assign(G, {on: true, f, round: 0, hits: 0, cur: 0});
    const el = document.createElement('div'); el.className = 'card pe';
    el.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:18;width:min(420px,calc(100vw - 32px));padding:10px 14px;background:#fffdf4;border:4px solid #1d2340;border-radius:16px;display:flex;flex-direction:column;gap:6px;cursor:pointer';
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); press(); });
    document.body.appendChild(el); G.el = el; newRound(); sfx('click', 0.2);
  }
  function press() {
    if (!G.on || G.lock > 0) return;
    const ok = G.cur >= G.at && G.cur <= G.at + G.zone;
    if (ok) { G.hits++; sfx('hit', 0.2); } else sfx('error', 0.15);
    G.round++; if (G.round >= 3) finish(); else newRound();
  }
  function finish() {
    const p = P(), f = G.f; G.on = false; if (G.el) { G.el.remove(); G.el = null; }
    if (!G.hits) { p.argile += Math.floor(FORMS[f].arg / 2); toast('Oups ! L’argile s’est écrasée sur le tour… Réessaie !', '#ff9a8b'); persist(); return; }
    const key = f + '_' + G.hits; p.vases[key] = (+p.vases[key] || 0) + 1; p.made++; if (G.hits === 3) p.perfect++;
    sfx(G.hits === 3 ? 'level' : 'item', 0.3); toast(`🏺 Tu as fait : ${vName(key)} ! (${fmt(vPrice(key))} $ à la vente) · /poterie`, G.hits === 3 ? '#ffc933' : '#7ee0a1');
    persist(); achCheck();
  }
  HOOK.tick.push(dt => {
    if (!G.on) return; G.t += dt; G.lock -= dt;
    G.cur = (Math.sin(G.t * G.speed * Math.PI) + 1) / 2 * 0.97;
    const c = document.getElementById('b022Cur'); if (c) c.style.left = (G.cur * 100) + '%';
  });
  HOOK.key.push(k => { if (!G.on) return false; if (k === ' ' || k === 'x') { press(); return true; } return false; });
  HOOK.travel.push(() => { if (G.on) { G.on = false; if (G.el) { G.el.remove(); G.el = null; } } });

  /* ================= Panneau ================= */
  PANELS.b022 = {
    title: () => '🏺 Poterie',
    html: () => {
      const p = P(), here = myHouse() ? arr(p.placed[worldId]) : null, inv = Object.entries(p.vases).filter(([, n]) => n > 0);
      let h = item(`Argile : ${fmt(p.argile)} · ${fmt(p.made)} vase(s) fabriqué(s) · ${fmt(p.perfect)} parfait(s)`, 'Mets de l’argile sur le tour et appuie au bon moment 3 fois de suite. 1 réussite = vase simple, 2 = beau vase, 3 = vase parfait ! Vends tes vases ou pose-les dans ta maison.');
      h += row(btn('b022_arg', `🪨 1 argile (${ARG_PIERRE} pierres, tu en as ${fmt(S.res.pierre || 0)})`, ' data-k="pierre"', 'alt') + btn('b022_arg', `🪣 5 argiles (${fmt(ARG_PRICE * 5)} $)`, ' data-k="or"', 'alt'));
      h += '<b>Façonner</b><div class="bgrid">' + Object.entries(FORMS).map(([k, F]) => `<div class="item"><b>${F.ico} ${F.name}</b><small>${F.arg} argile(s) · niveau ${F.lvl}</small>${(S.level || 1) < F.lvl ? `<small>Il faut le niveau ${F.lvl}</small>` : btn('b022_go', 'Au tour !', ` data-k="${k}"`, 'green')}</div>`).join('') + '</div>';
      h += '<b>Tes vases</b><div class="bgrid">' + (inv.map(([k, n]) => `<div class="item"><b>🏺 ${vName(k)} × ${n}</b><small>${fmt(vPrice(k))} $ chacun</small>${row(btn('b022_sell', 'Vendre 1', ` data-k="${k}"`) + (here && here.length < MAX_PLACED ? btn('b022_put', 'Poser ici', ` data-k="${k}"`, 'green') : ''))}</div>`).join('') || '<small>Pas encore de vase.</small>') + '</div>';
      if (here) h += item(`🏠 Dans cette pièce : ${here.length} / ${MAX_PLACED}`, here.length ? here.map((k, i) => `${vName(k)} ${btn('b022_take', 'Reprendre', ` data-k="${i}"`, 'alt')}`).join('<br>') : 'Aucun vase posé ici.');
      else h += item('🏠 Poser chez toi', 'Entre dans ta maison (dans n’importe quelle pièce) puis ouvre /poterie pour poser tes vases.');
      return h;
    }
  };
  ACTS.b022_arg = b => {
    const p = P();
    if (b.dataset.k === 'pierre') { if ((S.res.pierre || 0) < ARG_PIERRE) { toast(`Il te faut ${ARG_PIERRE} pierres`, '#ff9a8b'); return; } S.res.pierre -= ARG_PIERRE; p.argile++; }
    else { if (S.gold < ARG_PRICE * 5) { toast(`Il te manque ${fmt(ARG_PRICE * 5 - S.gold)} $`, '#ff9a8b'); return; } S.gold -= ARG_PRICE * 5; p.argile += 5; }
    sfx('item', 0.2); persist(); renderPanel(); refreshHud(true);
  };
  ACTS.b022_go = b => start(b.dataset.k);
  ACTS.b022_sell = b => { const p = P(), k = b.dataset.k; if (!(p.vases[k] > 0)) return; p.vases[k]--; if (!p.vases[k]) delete p.vases[k]; const g = vPrice(k); S.gold += g; sfx('coin', 0.3); toast(`🏺 Vendu : ${vName(k)} +${fmt(g)} $`, '#ffc933'); persist(); renderPanel(); refreshHud(true); };
  ACTS.b022_put = b => {
    const p = P(), k = b.dataset.k; if (!myHouse() || !(p.vases[k] > 0)) return; const L = p.placed[worldId] = arr(p.placed[worldId]); if (L.length >= MAX_PLACED) return;
    p.vases[k]--; if (!p.vases[k]) delete p.vases[k]; L.push(k); sfx('item', 0.3); persist(); rebuild(); renderPanel();
  };
  ACTS.b022_take = b => {
    const p = P(), L = arr(p.placed[worldId]), i = +b.dataset.k; if (!myHouse() || !L[i]) return;
    const k = L.splice(i, 1)[0]; p.placed[worldId] = L; p.vases[k] = (+p.vases[k] || 0) + 1; persist(); rebuild(); renderPanel();
  };
  function rebuild() { if (!W) return; const pos = player.pos.clone(), rot = player.rot; buildWorld(worldId); player.pos.copy(pos); player.rot = rot; }

  /* ================= Vases posés dans la maison ================= */
  const SPOTS = [[-6.2, -5.2], [6.2, -5.2], [-6.2, -2], [6.2, -2], [-6.2, 1], [6.2, 1], [-2.6, -5.3], [2.6, -5.3], [-6.2, 5.2], [6.2, 5.2]];
  function vaseMesh(key) {
    const [f, q] = key.split('_'), col = (QUAL[+q] || QUAL[1])[2], g = new THREE.Group(), s = f === 'amphore' ? 1.3 : f === 'vase' ? 1 : 0.7;
    const add = (m, y) => { m.position.y = y; g.add(m); return m; };
    add(CYL(0.22 * s, 0.18 * s, 0.1, col, 10), 0.05);
    add(SPH(0.32 * s, col, {shininess: +q === 3 ? 120 : 30}, 12, 8), 0.4 * s).scale.y = 1.1;
    add(CYL(0.13 * s, 0.2 * s, 0.35 * s, col, 10), 0.85 * s);
    add(CYL(0.18 * s, 0.13 * s, 0.08, col, 10), 1.05 * s);
    if (f === 'amphore') [-1, 1].forEach(k => { const a = B(0.06, 0.4, 0.06, col); a.position.set(k * 0.3, 0.8, 0); a.rotation.z = k * 0.4; g.add(a); });
    if (+q >= 2) add(CYL(0.33 * s, 0.33 * s, 0.06, 0xffffff, 12), 0.45 * s);
    if (+q === 3) { const gl = glowSprite(0xffd27a, 1.6); gl.position.y = 0.6 * s; g.add(gl); }
    return g;
  }
  HOOK.world.push(id => {
    try {
      if (!S || !S.b022 || !myHouse()) return; const L = arr(P().placed[id]); if (!L.length) return;
      const doors = (typeof ROOM_DOORS === 'object' && W && ROOM_DOORS[W.room]) || [], used = [];
      L.forEach(k => {
        const sp = SPOTS.find(([x, z]) => !used.includes(x + ':' + z) && !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 1) + 0.5)
          && !interactables.some(o => o.pos && Math.hypot(o.pos.x - x, o.pos.z - z) < 1.3) && !doors.some(d => Math.hypot(d.x - x, d.z - z) < 1.8));
        if (!sp) return; used.push(sp[0] + ':' + sp[1]);
        const m = vaseMesh(k); m.position.set(sp[0], 0, sp[1]); worldGroup.add(m); colliders.push({x: sp[0], z: sp[1], r: 0.45});
      });
    } catch (e) { console.warn('poterie maison', e); }
  });

  CMDS['/poterie'] = () => openPanel('b022');
  CMDS['/poterieok'] = () => { if (!admin()) return; const p = P(); p.argile += 20; Object.keys(FORMS).forEach(f => { p.vases[f + '_3'] = (+p.vases[f + '_3'] || 0) + 1; }); persist(); openPanel('b022'); log('Admin : +20 argiles et un vase parfait de chaque forme.', '#c9bfff'); };

  ACT_INFO['/poterie'] = ['jeux', '🏺 Poterie', 'Sur le tour de potier, appuie au bon moment 3 fois de suite pour faire un vase simple, beau ou parfait. Vends-le ou pose-le chez toi.'];
  ACTIVITIES.push(['🏺 Poterie', '/poterie']);
  HELP_EXTRA.push(item('🏺 Poterie', `Fais de l’argile avec ${ARG_PIERRE} pierres (ou achète-la), puis façonne un pot, un vase ou une amphore sur le tour : appuie quand le trait est dans le vert. Plus tu réussis, plus le vase est beau et cher. Dans ta maison, tu peux en poser ${MAX_PLACED} par pièce. (/poterie)`));
  AIDE_EXTRA.push('🏺 Poterie (/poterie) : mini-jeu du tour de potier, vases à vendre ou à poser chez toi');
  CMD_EXTRA.push(['Poterie', '/poterie', false], ['Poterie : argile + vases parfaits', '/poterieok', true]);
  GIFT_KINDS.b022 = {label: '🏺 Vases', max: 100, list: () => Object.keys(FORMS).flatMap(f => [1, 2, 3].map(q => [f + '_' + q, vName(f + '_' + q)])), name: k => vName(k), give: (k, n) => { const [f, q] = String(k).split('_'); if (!FORMS[f] || !QUAL[+q]) return; const p = P(); p.vases[k] = (+p.vases[k] || 0) + n; }};
})();
