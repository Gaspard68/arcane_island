/* ===== Créateurs : construire son parcours (/parcours) et inventer une quête pour les autres (/creerquete) ===== */
(() => {
  'use strict';
  const K = window.K2, {item, btn, row} = K;
  const stars = c => c.votes ? `${'⭐'.repeat(Math.round(c.stars))} ${c.stars} (${c.votes})` : 'pas encore de note';

  /* ================= PARCOURS ================= */
  const ID = 'k2_parcours', T = {plat: ['🟦 Plateforme', 0x5fa8ff], mobile: ['↔️ Plateforme qui bouge', 0xb48cff], pic: ['🌵 Pics', 0xe53935], ressort: ['🌀 Ressort', 0x5fbf4a], fin: ['🏁 Arrivée', 0xffc933]};
  const G = {mode: null, parts: [], meta: null, objs: [], t0: 0, run: false, y: 1, tool: 'plat', tested: false, list: null, sel: null, after: null};
  const DRAFT = () => K.data('parcours', {parts: [], n: 0});
  K.world(ID, 'Atelier des parcours', 'Construis et joue des parcours de sauts', 62, {ground: 0x3a4468, sand: 0x2c3454, sea: 0x141a34, sky: 0x8fb4ff}, () => {
    const pad = CYL(4, 4.3, 0.3, 0x7ee0a1, 24); pad.position.set(0, 0.05, 0); worldGroup.add(pad); addLabel(pad, 1, 'Départ', 'portal'); K.exit(0, 14, 0x7ee0ff);
    if (G.mode) build();
  });
  function drop(o) { if (o.g.parent) o.g.parent.remove(o.g); const i = colliders.indexOf(o.c); if (i >= 0) colliders.splice(i, 1); }
  function add(p) {
    const g = new THREE.Group(), col = T[p.t][1], r = p.t === 'fin' ? 1.8 : 1.5, top = CYL(r, r, 0.3, col, 20); top.position.y = -0.15; g.add(top);
    const leg = CYL(0.35, 0.6, Math.max(0.1, p.y), 0x5a6488, 8); leg.position.y = -p.y / 2 - 0.2; g.add(leg);
    if (p.t === 'pic') for (let i = 0; i < 7; i++) { const a = i / 6 * 6.28, s = mesh(new THREE.ConeGeometry(0.22, 0.7, 5), 0xd8dcf5); s.position.set(i < 6 ? Math.cos(a) * 0.8 : 0, 0.3, i < 6 ? Math.sin(a) * 0.8 : 0); g.add(s); }
    if (p.t === 'ressort') { const s = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.12, 6, 18), M(0xffffff)); s.rotation.x = Math.PI / 2; s.position.y = 0.12; g.add(s); }
    if (p.t === 'fin') { const f = B(0.1, 2.6, 0.1, 0xf2f2f2), q = B(1.1, 0.7, 0.05, 0xe53935); f.position.y = 1.3; q.position.set(0.55, 2.2, 0); g.add(f, q); const l = glowSprite(0xffc933, 3); l.position.y = 1.5; g.add(l); }
    g.position.set(p.x, p.y, p.z); worldGroup.add(g); const c = {x: p.x, z: p.z, r, top: p.y}; colliders.push(c); G.objs.push({p, g, c});
  }
  function build() { G.objs.forEach(drop); G.objs = []; G.parts.forEach(add); }
  function restart(msg) { player.pos.set(0, 0, 0); player.jy = 0; player.vy = 0; player.kbv = null; if (msg) toast(msg, '#ff9a8b'); }
  function startRun() { restart(); G.run = true; G.t0 = performance.now(); if (G.meta && K.online()) api('POST', `/creations/${G.meta.id}/start`).catch(() => {}); toast('🏃 C’est parti ! Saute jusqu’à l’arrivée. Si tu touches le sol, tu recommences.', '#7ee0a1'); }
  async function finish() {
    const ms = Math.round(performance.now() - G.t0); G.run = false; sfx('level', 0.3); sparks(player.pos.clone().setY((player.jy || 0) + 1), 0xffc933, 24, 1); toast(`🏁 Arrivée ! ${(ms / 1000).toFixed(1)} s`, '#ffc933');
    if (G.mode === 'edit') { G.tested = true; bar(); K.ok('Ton parcours est faisable : tu peux le publier !'); return; }
    if (!G.meta) return; if (K.daily('parcours', 5)) { const g = 500 + S.level * 20; S.gold += g; toast(`+${fmt(g)} $`, '#ffc933'); } DRAFT().n++; K.save();
    if (K.online()) { const d = await K.call('POST', `/creations/${G.meta.id}/finish`, {ms: Math.max(1000, ms)}); if (d) { G.meta = Object.assign({}, G.meta, d.creation); rate(); } }
  }
  function rate() {
    const m = G.meta; if (m.mine) return;
    const o = K.overlay('k2rate', '🏁 Bravo !', item(esc(m.name), `Ton meilleur temps : ${(m.my_ms / 1000).toFixed(1)} s. Quelle note donnes-tu à ce parcours de ${esc(m.by)} ?`) + `<div class="row" style="gap:6px;justify-content:center">${[1, 2, 3, 4, 5].map(n => `<button class="btn ${m.my_stars >= n ? 'green' : 'alt'}" data-n="${n}" style="min-width:52px;min-height:52px;font-size:20px">${n} ⭐</button>`).join('')}</div>`);
    o.body.addEventListener('click', async ev => { const b = ev.target.closest('[data-n]'); if (!b) return; o.close(); if (await K.call('POST', `/creations/${m.id}/rate`, {stars: +b.dataset.n})) K.ok('Merci pour ta note !'); });
  }
  /* la barre de construction, en bas de l'écran */
  function bar() {
    let el = document.getElementById('k2bar'); if (worldId !== ID || !G.mode) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'k2bar'; el.className = 'card pe'; el.style.cssText = 'position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:20;padding:6px;display:flex;flex-wrap:wrap;gap:5px;justify-content:center;width:max-content;max-width:min(560px,calc(100vw - 20px));box-sizing:border-box'; document.body.appendChild(el); el.addEventListener('click', barClick); }
    const b = (a, t, c) => `<button class="btn ${c || 'alt'}" data-b="${a}" style="min-height:38px;padding:2px 9px;font-size:13px">${t}</button>`;
    el.innerHTML = G.mode === 'play' ? b('go', '🔄 Recommencer', 'green') + b('quit', 'Quitter', 'red')
      : G.run ? b('stop', '✏️ Revenir à la construction', 'green')
        : Object.keys(T).map(k => b('t:' + k, T[k][0], G.tool === k ? 'violet' : 'alt')).join('') + b('dn', '▼ Plus bas') + `<b style="align-self:center">${G.y.toFixed(1)} m</b>` + b('up', '▲ Plus haut') + b('put', '➕ Poser devant moi', 'green') + b('undo', '↩ Enlever le dernier') + b('go', '▶️ Essayer') + (G.tested ? b('pub', '📤 Publier', 'green') : '');
  }
  async function barClick(ev) {
    const q = ev.target.closest('[data-b]'); if (!q) return; const a = q.dataset.b;
    if (a.startsWith('t:')) G.tool = a.slice(2); else if (a === 'up') G.y = Math.min(20, G.y + 0.5); else if (a === 'dn') G.y = Math.max(0.5, G.y - 0.5);
    else if (a === 'put') {
      if (G.parts.length >= 60) { K.bad('60 pièces au plus'); return; } if (G.tool === 'fin') { G.objs.filter(o => o.p.t === 'fin').forEach(drop); G.objs = G.objs.filter(o => o.p.t !== 'fin'); G.parts = G.parts.filter(p => p.t !== 'fin'); }
      const p = {t: G.tool, x: +clamp(player.pos.x + Math.sin(player.rot) * 3.4, -50, 50).toFixed(1), y: G.y, z: +clamp(player.pos.z + Math.cos(player.rot) * 3.4, -50, 50).toFixed(1)}; if (Math.hypot(p.x, p.z) < 3) { K.bad('Trop près du départ'); return; }
      G.parts.push(p); add(p); sfx('chop', 0.1); G.tested = false; keep();
    } else if (a === 'undo') { G.parts.pop(); const o = G.objs.pop(); if (o) drop(o); G.tested = false; keep(); }
    else if (a === 'go') { if (G.mode === 'edit' && !G.parts.some(p => p.t === 'fin')) { K.bad('Pose d’abord l’arrivée 🏁'); return; } startRun(); }
    else if (a === 'stop') { G.run = false; } else if (a === 'quit') { K.back(); return; } else if (a === 'pub') { openPanel('k2_ppub'); }
    bar();
  }
  const keep = () => { DRAFT().parts = G.parts.map(p => Object.assign({}, p)); persist(); };
  PANELS.k2_ppub = {title: () => '📤 Publier mon parcours', html: () => item('Donne-lui un nom', 'Tout le monde pourra y jouer et lui donner une note.') + `<div class="item">${row(K.input('k2pn', 'Nom du parcours', 40) + btn('k2_ppub', '📤 Publier', '', 'green'))}</div>`};
  ACTS.k2_ppub = async b => { if (!K.needAccount()) return; const n = K.val('k2pn'); if (!n) { K.bad('Écris un nom'); return; } b.disabled = true; const d = await K.call('POST', '/creations', {kind: 'parcours', name: n, parts: G.parts}); b.disabled = false; if (d) { K.ok('📤 Ton parcours est en ligne !'); G.parts = []; keep(); G.tested = false; build(); openPanel('k2_parcours'); load(); } };

  const enter = (mode, parts, meta) => { G.mode = mode; G.parts = parts.map(p => Object.assign({}, p)); G.meta = meta; G.run = false; G.tested = false; K.go(ID, meta ? '🏃 ' + esc(meta.name) : '🛠️ Atelier des parcours', () => { build(); restart(); bar(); if (mode === 'play') startRun(); }); };
  const load = async () => { if (!K.online()) return; const d = await K.call('GET', '/creations?kind=parcours'); if (d) { G.list = d.list; K.refresh('k2_parcours'); } };
  PANELS.k2_parcours = {
    title: () => '🏗️ Parcours des joueurs',
    html: () => {
      let h = item('Crée ton parcours', 'Pose des plateformes, des pièges et l’arrivée. Quand tu as réussi ton parcours toi-même, tu peux le publier : les autres joueurs y jouent et lui donnent une note.') + row(btn('k2_pedit', DRAFT().parts.length ? '✏️ Continuer mon parcours' : '🛠️ Construire un parcours', '', 'green'));
      if (!K.online()) return h + item('Avec un compte en ligne', 'Tu peux jouer aux parcours des autres et publier les tiens.');
      if (!G.list) return h + item('Chargement…', 'Un instant.'); if (!G.list.length) h += item('Aucun parcours', 'Sois le premier à en publier un !');
      G.list.forEach(c => { h += `<div class="item"><b>${c.done ? '✅ ' : ''}${esc(c.name)}</b><small>par ${esc(c.by)} · ${stars(c)} · réussi par ${c.plays} joueur${c.plays > 1 ? 's' : ''}${c.my_ms ? ` · ton temps : ${(c.my_ms / 1000).toFixed(1)} s` : ''}</small>${row(btn('k2_pplay', '▶️ Jouer', ` data-k="${c.id}"`, 'green') + (c.mine || (IS_ADMIN && S.cheats) ? btn('k2_pdel', '🗑️ Effacer', ` data-k="${c.id}"`, 'red') : ''))}</div>`; });
      return h;
    }
  };
  ACTS.k2_pedit = () => enter('edit', DRAFT().parts, null);
  ACTS.k2_pplay = async b => { const d = await K.call('GET', '/creations/' + +b.dataset.k); if (d) { enter('play', d.creation.data.parts, d.creation); if (d.top.length) log(`🏆 Meilleurs temps : ${d.top.map(t => `${t.pseudo} ${(t.best_ms / 1000).toFixed(1)} s`).join(' · ')}`, '#ffc933'); } };
  ACTS.k2_pdel = async b => { if (confirm('Effacer ce parcours pour toujours ?') && await K.call('POST', `/creations/${+b.dataset.k}/delete`)) load(); };
  HOOK.tick.push(dt => {
    if (worldId !== ID || !G.mode) { if (document.getElementById('k2bar')) bar(); return; }
    const jy = player.jy || 0, still = !(player.vy > 0);
    for (const o of G.objs) {
      if (o.p.t === 'mobile') { const nx = o.p.x + Math.sin(time * 1.1 + o.p.z) * 2.6, dx = nx - o.c.x; if (still && Math.abs(jy - o.c.top) < 0.12 && Math.hypot(player.pos.x - o.c.x, player.pos.z - o.c.z) < o.c.r) player.pos.x += dx; o.c.x = nx; o.g.position.x = nx; }
      if (!still || Math.abs(jy - o.c.top) > 0.12 || Math.hypot(player.pos.x - o.c.x, player.pos.z - o.c.z) > o.c.r) continue;
      if (o.p.t === 'ressort') { player.vy = 19; sfx('swish', 0.1); } else if (o.p.t === 'pic' && G.run) { sfx('hurt', 0.2); restart('🌵 Aïe, les pics ! Retour au départ.'); } else if (o.p.t === 'fin' && G.run) finish();
    }
    if (player.vy < -12.5) player.vy = -12.5; /* pas de dégâts de chute ici */
    if (G.run && jy < 0.3 && !player.vy && Math.hypot(player.pos.x, player.pos.z) > 5.5) restart('Tu as touché le sol : retour au départ !');
    if (player.riding) setRiding(false); if (player.soar) soarSet(false);
    K.hud('k2run', G.run ? `⏱️ ${((performance.now() - G.t0) / 1000).toFixed(1)} s` : null, '#ffc933'); const h = document.getElementById('k2run'); if (h) h.style.top = 'calc(150px + env(safe-area-inset-top))';
  });
  HOOK.world.push(id => { if (id !== ID) { G.mode = null; G.run = false; G.objs = []; K.hud('k2run', null); } bar(); });
  K.add({cmd: '/parcours', cat: 'jeux', title: '🏗️ Parcours des joueurs', desc: 'Construis ton parcours de sauts, publie-le, et joue à ceux des autres joueurs.', run: () => { openPanel('k2_parcours'); load(); }});

  /* ================= QUÊTES DES JOUEURS ================= */
  const LOOKS = [['Fermière', {skin: 0xf5c99b, shirt: 0x7ee081, pants: 0x3f6b3a, hair: 0x8b4a2b, hat: 0xe8c87a}], ['Pirate', {skin: 0xc98a5a, shirt: 0xc0392b, pants: 0x1d1d28, hair: 0x1d1d28, hat: 0x1d1d28}], ['Mage', {skin: 0xf5c99b, shirt: 0x5a3a9a, pants: 0x3b2a66, hair: 0xe8e8e8, hat: 0x5a3a9a}],
    ['Chevalier', {skin: 0xc98a5a, shirt: 0xb7b7c2, pants: 0x5b6282, hair: 0x4a2f1b}], ['Cuisinier', {skin: 0x8b5a3a, shirt: 0xffffff, pants: 0x3a3a42, hair: 0x1d1d28, hat: 0xffffff}], ['Explorateur', {skin: 0xf5c99b, shirt: 0xc9a26a, pants: 0x6b4a2e, hair: 0xc9a26a, hat: 0x8b6a3e}]];
  const Q = {list: null, wait: null, tab: 'liste'}, QS = () => K.data('quetes', {cur: null, done: 0});
  const GOALS = {
    kill: ['Vaincre des monstres', () => Object.keys(ENEMIES).filter(k => huntN(k) > 0 && !ENEMIES[k].boss).map(k => [k, ENEMIES[k].name])], ore: ['Casser des filons', () => Object.keys(ORES).filter(k => S.ores[k] > 0).map(k => [k, ORES[k].name])],
    fish: ['Pêcher des poissons', () => [['tous', 'N’importe quel poisson']]], visit: ['Visiter une île', () => Object.keys(UNIVERSES).map(u => UNIVERSES[u].hub).filter(h => WORLDS[h] && WORLDS[h].req <= S.level).map(h => [h, WORLDS[h].name])]
  };
  const goalTxt = d => d.goal === 'kill' ? `Vaincre ${d.n} × ${ENEMIES[d.key] ? ENEMIES[d.key].name : '?'}` : d.goal === 'ore' ? `Récolter ${d.n} × ${ORES[d.key] ? ORES[d.key].name : '?'}` : d.goal === 'fish' ? `Pêcher ${d.n} poisson(s)` : `Aller sur ${WORLDS[d.key] ? WORLDS[d.key].name : '?'}`;
  const loadQ = async () => { if (!K.online()) return; const d = await K.call('GET', '/creations?kind=quete'); if (d) { Q.list = d.list; K.refresh('k2_quetes'); } if (IS_ADMIN && S.cheats) { const w = await K.call('GET', '/admin/creations'); if (w) { Q.wait = w.list; K.refresh('k2_quetes'); } } };
  const card = (c, more) => `<div class="item"><b>${c.done ? '✅ ' : ''}${esc(c.name)}</b><small>👤 ${esc(c.data.npc)} · par ${esc(c.by)} · ${stars(c)}<br>« ${esc(c.data.text)} »<br>🎯 ${esc(goalTxt(c.data))} · 💰 ${fmt(c.reward)} $${c.status === 'on' ? ` · encore ${c.places} récompense${c.places > 1 ? 's' : ''}` : ''}</small>${more}</div>`;
  PANELS.k2_quetes = {
    title: () => '📜 Quêtes des joueurs',
    html: () => {
      if (!K.online()) return item('Il faut un compte', 'Les quêtes des joueurs marchent avec un compte en ligne.');
      const tab = (k, t) => btn('k2_qtab', t, ` data-k="${k}"`, Q.tab === k ? 'violet' : 'alt'), cur = QS().cur; let h = row(tab('liste', '📜 Les quêtes') + tab('creer', '✏️ Inventer') + (IS_ADMIN && S.cheats ? tab('admin', `🛠️ À valider${Q.wait && Q.wait.length ? ` (${Q.wait.length})` : ''}`) : ''));
      if (Q.tab === 'admin') return h + (Q.wait && Q.wait.length ? Q.wait.map(c => card(c, `<small>Merci : « ${esc(c.data.thanks)} »</small>` + row(btn('k2_qok', '✅ Valider', ` data-k="${c.id}"`, 'green') + btn('k2_qno', '❌ Refuser', ` data-k="${c.id}"`, 'red')))).join('') : item('Rien à valider', 'Aucune quête n’attend.'));
      if (Q.tab === 'creer') {
        const f = Q.form || (Q.form = {goal: 'kill'}), list = GOALS[f.goal][1]();
        return h + item('Invente une quête', 'Choisis le personnage, son texte, le but et la récompense. C’est toi qui paies les récompenses, d’avance. Un admin la valide avant que les autres la voient. Refusée ou effacée : l’argent qui reste t’est rendu.')
          + `<div class="item">${row(K.input('k2qn', 'Titre de la quête', 40, f.name) + K.input('k2qp', 'Nom du personnage', 24, f.npc) + K.select('k2ql', LOOKS.map((l, i) => [i, l[0]]), f.look))}${row(K.input('k2qt', 'Ce qu’il dit pour demander de l’aide', 240, f.text))}${row(K.input('k2qm', 'Ce qu’il dit pour remercier', 160, f.thanks))}
          <b>Le but</b>${row(Object.keys(GOALS).map(k => btn('k2_qgoal', GOALS[k][0], ` data-k="${k}"`, f.goal === k ? 'violet' : 'alt')).join(''))}${list.length ? row(K.select('k2qk', list, f.key) + (f.goal === 'visit' ? '' : '<small>Combien :</small>' + K.input('k2qc', '5', 3, f.n || '5'))) : '<small>Tu dois d’abord en avoir vaincu ou récolté un toi-même.</small>'}
          <b>La récompense</b>${row('<small>Argent pour chaque joueur :</small>' + K.input('k2qr', '1000', 9, f.reward || '1000') + '<small>Nombre de joueurs récompensés :</small>' + K.input('k2qs', '5', 2, f.places || '5'))}${list.length ? row(btn('k2_qpub', '📤 Payer et envoyer à un admin', '', 'green')) : ''}</div>`;
      }
      if (cur) h += `<div class="item" style="background:#fff7d6;border-width:3px"><b>En cours : ${esc(cur.name)}</b><small>🎯 ${esc(goalTxt(cur.data))} · ${Math.min(cur.got, cur.data.n)} / ${cur.data.n}</small>${row((cur.got >= cur.data.n ? btn('k2_qend', '🎁 Recevoir la récompense', '', 'green') : '') + btn('k2_qdrop', 'Abandonner', '', 'red'))}</div>`;
      if (!Q.list) return h + item('Chargement…', 'Un instant.'); if (!Q.list.length) h += item('Aucune quête', 'Invente la première !');
      const st = {wait: '⏳ attend un admin', refused: '❌ refusée (argent rendu)', done: '🏁 toutes les récompenses sont données'};
      Q.list.forEach(c => { h += card(c, row((c.mine ? `<small>${st[c.status] || '🟢 en ligne'}</small>` + btn('k2_qdel', '🗑️ Effacer', ` data-k="${c.id}"`, 'red') : c.done ? [1, 2, 3, 4, 5].map(n => btn('k2_qrate', n + ' ⭐', ` data-k="${c.id}" data-n="${n}"`, c.my_stars >= n ? 'green' : 'alt')).join('') : cur ? '' : btn('k2_qgo', 'Accepter', ` data-k="${c.id}"`, 'green')))); });
      return h;
    }
  };
  const read = () => { const f = Q.form; if (!f || !document.getElementById('k2qn')) return; Object.assign(f, {name: K.val('k2qn'), npc: K.val('k2qp'), look: +K.val('k2ql'), text: K.val('k2qt'), thanks: K.val('k2qm'), key: K.val('k2qk'), n: K.val('k2qc') || '1', reward: K.val('k2qr'), places: K.val('k2qs')}); };
  ACTS.k2_qtab = b => { read(); Q.tab = b.dataset.k; renderPanel(); }; ACTS.k2_qgoal = b => { read(); Q.form.goal = b.dataset.k; renderPanel(); };
  ACTS.k2_qpub = async b => {
    read(); const f = Q.form, n = v => Math.floor(+String(v).replace(/\s/g, '')) || 0, body = {kind: 'quete', name: f.name, npc: f.npc, look: f.look, text: f.text, thanks: f.thanks, goal: f.goal, key: f.key, n: f.goal === 'visit' ? 1 : n(f.n), reward: n(f.reward), places: n(f.places)};
    if (!body.name || !body.npc || !body.text || !body.thanks) { K.bad('Remplis le titre, le personnage et ses deux textes'); return; } if (body.n < 1 || body.reward < 1 || body.places < 1) { K.bad('Écris des nombres plus grands que zéro'); return; }
    const all = body.reward * body.places; if (S.gold < all) { K.bad(`Il te faut ${fmt(all)} $ pour payer toutes les récompenses`); return; }
    b.disabled = true; const d = await K.call('POST', '/creations', body); b.disabled = false; if (!d) return; S.gold -= d.paid; Q.form = null; Q.tab = 'liste'; K.save(); K.ok(`📜 Quête envoyée (−${fmt(d.paid)} $) : un admin va la lire.`); loadQ();
  };
  const review = async (b, ok) => { const d = await K.call('POST', `/admin/creations/${+b.dataset.k}`, {ok}); if (d) { Q.wait = d.list; renderPanel(); } };
  ACTS.k2_qok = b => review(b, true); ACTS.k2_qno = b => review(b, false);
  ACTS.k2_qdel = async b => { if (confirm('Effacer cette quête ? L’argent qui reste t’est rendu.') && await K.call('POST', `/creations/${+b.dataset.k}/delete`)) { loadQ(); giftClaim(); } };
  ACTS.k2_qrate = async b => { if (await K.call('POST', `/creations/${+b.dataset.k}/rate`, {stars: +b.dataset.n})) { K.ok('Merci pour ta note !'); loadQ(); } };
  async function accept(id) { if (QS().cur) { K.bad('Finis d’abord ta quête en cours'); return; } const d = await K.call('POST', `/creations/${id}/start`); if (!d) return; const c = d.creation; QS().cur = {id, name: c.name, by: c.by, reward: c.reward, data: c.data, got: c.data.goal === 'visit' && worldId === c.data.key ? 1 : 0}; K.save(); toast(`${c.data.npc} : « ${c.data.text} »`, '#fff7d6'); K.refresh('k2_quetes'); }
  ACTS.k2_qgo = b => accept(+b.dataset.k); ACTS.k2_qdrop = () => { QS().cur = null; K.save(); renderPanel(); };
  ACTS.k2_qend = async b => { const c = QS().cur; if (!c || c.got < c.data.n) return; b.disabled = true; const d = await K.call('POST', `/creations/${c.id}/finish`); b.disabled = false; if (!d) return; QS().cur = null; QS().done++; sfx('level', 0.3); toast(`${c.data.npc} : « ${c.data.thanks} »`, '#fff7d6'); K.ok(`🎁 +${fmt(c.reward)} $ arrivent !`); K.save(); giftClaim(); loadQ(); };
  const step = (goal, ok) => { if (!S || !S.k2 || !S.k2.quetes) return; const c = QS().cur; if (!c || c.data.goal !== goal || c.got >= c.data.n || !ok(c.data.key)) return; c.got++; if (c.got >= c.data.n) { toast(`📜 « ${c.name} » : but atteint ! Va chercher ta récompense (/quetesjoueurs)`, '#ffc933'); sfx('level', 0.2); persist(); } K.refresh('k2_quetes'); };
  HOOK.kill.push(e => { step('kill', k => k === huntKey(e) || k === e.kind); }); HOOK.ore.push(o => { step('ore', k => k === o.ore); }); HOOK.fish.push(() => { step('fish', () => true); });
  /* trois personnages de quêtes de joueurs attendent sur l'Île de départ */
  const SPOTS = [[-22, 32], [-22, 37], [-22, 42]];
  function npcs() { if (!W || !W.depart || !Q.list) return; Q.list.filter(c => c.status === 'on' && !c.done && !c.mine).slice(0, 3).forEach((c, i) => { const [x, z] = SPOTS[i]; if (W._k2q && W._k2q[i] === worldGroup.uuid) return; W._k2q = W._k2q || []; W._k2q[i] = worldGroup.uuid; makeNPC(x, z, LOOKS[c.data.look] ? LOOKS[c.data.look][1] : LOOKS[0][1], `📜 ${esc(c.data.npc)}`, () => { Q.tab = 'liste'; openPanel('k2_quetes'); loadQ(); }, `Parler à ${c.data.npc} (quête de ${c.by})`); }); }
  HOOK.world.push(id => { step('visit', k => k === id); if (W && W.depart && K.online()) setTimeout(async () => { if (!Q.list) { try { const r = await api('GET', '/creations?kind=quete'); if (r.ok) Q.list = r.data.list; } catch (e) { void e; } } if (worldId === id) npcs(); }, 2500); });
  HOOK.start.push(() => { Q.list = null; Q.wait = null; Q.form = null; G.list = null; });
  K.poke.creation = () => { toast('📜 Un admin a répondu pour ta quête ! (/quetesjoueurs)', '#ffc933'); giftClaim(); loadQ(); };
  K.add({cmd: '/quetesjoueurs', alias: ['/creerquete'], cat: 'aventure', title: '📜 Quêtes des joueurs', desc: 'Invente une quête (personnage, texte, but, récompense) et joue à celles des autres.', run: () => { Q.tab = 'liste'; openPanel('k2_quetes'); loadQ(); }});
  TUTO_EXTRA.push({t: '🏗️ Deviens créateur', d: 'Construis un parcours de sauts (/parcours) ou invente une quête pour les autres joueurs (/quetesjoueurs) : ils y jouent et te donnent des étoiles !'});
  ACH.push({id: 'k2_parcours', name: 'Roi des sauts', what: 'parcours de joueurs réussis', t: [1, 10, 40], title: 'Roi des sauts', get: () => (S.k2 && S.k2.parcours && S.k2.parcours.n) || 0});
})();
