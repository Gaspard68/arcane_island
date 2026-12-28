/* ===== Des univers créés pareils que ceux du jeu : une vraie île principale (place, marchands, port, un portail par monde), un portail au centre de chaque monde pour y revenir, des îles copiées sur celles du jeu, et un univers entier copié en un clic ===== */
(() => {
  'use strict';
  const K = window.K2, AT = window.ATELIER, M2 = window.MER2, {btn, row, item} = K, cache = AT.cache;
  /* les univers du jeu, chacun avec son emoji */
  const EMOJI = {origine: '🌳', cosmos: '🚀', abyssal: '🐠', sable: '🏜️', celeste: '☁️', sucre: '🍭', jungle: '🌴', glace: '❄️', ombre: '🦇', pirate: '🏴‍☠️', fee: '🧚', dino: '🦖', meca: '⚙️', info: '💻', arcane: '🔮', enfer: '🔥', olympe: '🏛️', nippon: '⛩️', micro: '🐞', western: '🤠', jouets: '🧸'};
  const STYLES0 = Object.keys(UNIVERSES).filter(u => HUB_STYLE[u] && WORLDS[UNIVERSES[u].hub]), estStyle = u => STYLES0.includes(u), PORT = {normal: 'boat', nuit: 'boat', lave: 'boat', espace: 'space', eau: 'sub', ciel: 'air'}, HUB_MIN = 34;
  AT.styles = () => STYLES0.map(u => [u, `${EMOJI[u] || '🌌'} ${UNIVERSES[u].name}`]);
  AT.styleDe = u => (u && estStyle(u.data.style) ? u.data.style : 'origine');
  const mondes = u => [UNIVERSES[u].hub].concat(UNIVERSES[u].portals.filter(w => WORLDS[w])), copiable = id => { const w = WORLDS[id]; return !!w && !w.ax && estStyle(w.uni) && mondes(w.uni).includes(id); };
  const LISTE = () => STYLES0.flatMap(u => mondes(u).map(w => [w, `${EMOJI[u] || '🌌'} ${UNIVERSES[u].name} · ${WORLDS[w].name}`]));

  /* ================= une île copiée sur un monde du jeu ================= */
  const couleurs = T => ({ground: T.ground, sand: T.sand == null ? 0xe8d6a0 : T.sand, sea: T.sea == null ? 0x3aa8e6 : T.sea, sky: T.sky == null ? 0x9fdcff : T.sky});
  AT.ambiance = id => { const w = WORLDS[id], T = THEMES[w.theme], l = w.lvl || [1, 10]; return Object.assign({kind: T.lava ? 'lave' : T.space ? 'espace' : T.water ? 'eau' : T.sky2 ? 'ciel' : T.dim ? 'nuit' : 'normal'}, couleurs(T), {size: w.R, lmin: l[0], lmax: l[1], deco: null, relief: !w.flat, like: id, vie: true}); };
  /* complète le monde d'une île créée : son modèle, son univers, et si c'est l'île principale */
  AX.regleIle = i => {
    const w = WORLDS[i.world], d = i.data; if (!w) return; const o = copiable(d.like) ? WORLDS[d.like] : null, u = AT.univers(d.univ), h = u && AT.maison(u);
    if (o) { const T = THEMES[o.theme], c = couleurs(T); w.modele = d.like; w.mg = o.mg; if (Object.keys(c).every(k => c[k] === d[k])) w.theme = o.theme; else { w.theme = i.world; THEMES[i.world] = Object.assign({}, T, {ground: d.ground, sand: d.sand, sea: d.sea, sky: d.sky}, T.fam || T.deco ? {} : {deco: o.theme}); } }
    w.hub = !!(h && h.world === i.world); w.R = w.hub ? Math.max(HUB_MIN, d.size) : d.size; w.req = o && !w.hub ? Math.max(1, Math.min(o.req || 1, d.lmin)) : 1; w.univ = u ? 'crea_u' + u.id : undefined; w.uni = u ? AT.styleDe(u) : 'origine'; w.genre = w.uni;
  };
  /* chaque univers créé a son entrée à part : les listes du jeu (fêtes, œufs, étoiles…) ne la voient pas */
  const regleUnivers = () => { AT.de('univers').forEach(u => { const k = 'crea_u' + u.id, h = AT.maison(u), s = AT.styleDe(u); if (!h) return; const copie = copiable(h.data.like);
    cache(UNIVERSES, k, {name: u.name, hub: h.world, portals: AT.iles(u.id).filter(i => i.id !== h.id && WORLDS[i.world]).map(i => i.world)}); cache(HUB_STYLE, k, Object.assign({}, HUB_STYLE[s], copie ? {} : {inner: u.data.color, dock: PORT[h.data.kind] || 'boat'})); cache(HUB_PLANS, k, HUB_PLANS[s]); }); };
  const toutRegler = () => { AX.isles.l.forEach(AX.regleIle); regleUnivers(); };
  /* tout ce qui se voit sur l'île où l'on est et qui dépend du reste de l'univers */
  const signe = id => { const w = WORLDS[id], U = w && w.univ && UNIVERSES[w.univ]; return JSON.stringify(w && [w.hub, w.uni, w.R, w.theme, U && WORLDS[U.hub] && [U.hub, WORLDS[U.hub].name, THEMES[WORLDS[U.hub].theme].ground], w.hub && U && [HUB_STYLE[w.univ].inner, HUB_STYLE[w.univ].dock, U.portals.map(p => [p, WORLDS[p].name, WORLDS[p].lvl, WORLDS[p].req, THEMES[WORLDS[p].theme].ground])]]); };
  let bati = null;
  AT.refais = () => { toutRegler(); if (!S || !running || voyage || !W || !W.ax || !WORLDS[worldId] || signe(worldId) === bati) return; const p = player.pos.clone(); buildWorld(worldId); player.pos.copy(p); player.jy = 0; player.portalLock = 2; updateBanner(); };
  /* le temps de construire l'île, elle fait partie de son univers créé, comme les îles du jeu font partie du leur */
  const dans = (plus, f) => { const w = W; W = Object.assign({}, w, plus); try { f(); } finally { W = w; } };
  WORLD_BUILDERS.ax_isle = rand => {
    toutRegler(); bati = signe(worldId); const o = W.modele && WORLDS[W.modele], U = W.univ && UNIVERSES[W.univ], h = U && WORLDS[U.hub];
    if (W.hub && U) { dans({uni: W.univ}, () => buildHub(rand, THEMES[W.theme])); return; }
    if (o && o.enemies && W.ax.data.vie !== false) dans({uni: U ? W.univ : o.uni, enemies: o.enemies, extra: o.extra, tame: o.tame, ore: o.ore}, () => { buildZone(rand, [{x: 0, z: 0, r: 9}]); if (isLastWorld(W.modele)) spawnMiniBoss(rand, W.modele); });
    else if (h) makePortal(0, -6, THEMES[h.theme].ground, 'Retour', h.name, U.hub, false);
    if (!h) K.exit(0, R - 5, 0x7ee0ff);
  };
  /* le bateau mène aussi aux îles principales des univers créés */
  AT.ports = () => AT.de('univers').map(AT.maison).filter(i => i && WORLDS[i.world]).map(i => i.world);

  /* ---------- dans la fenêtre d'une île ---------- */
  AX.modeleIle = hex => { const v = AX.v; if (v.like === v.like0) return; v.like0 = v.like; if (!copiable(v.like)) return; const a = AT.ambiance(v.like); ['ground', 'sand', 'sea', 'sky'].forEach(k => { v[k] = hex(a[k]); }); Object.assign(v, {kind: a.kind, size: String(a.size), lmin: String(a.lmin), lmax: String(a.lmax), relief: a.relief, deco: ''}); if (!String(v.name || '').trim()) v.name = WORLDS[v.like].name; };
  AX.choixModele = () => row(AX.sel('like', 'Quel monde ?', [['', 'Aucun : je la crée moi-même']].concat(LISTE()), '', true)) + (AX.v.like && WORLDS[AX.v.like] && WORLDS[AX.v.like].enemies ? row(AX.box('vie', '🐾 Avec ses monstres, ses animaux et ses minerais')) : '');

  /* ================= les grands décors des îles principales, à poser où l'on veut ================= */
  const NOMS = {puits: '🪣 Le puits du village', fusee: '🚀 Fusée', perle: '🦪 Perle géante', oasis: '🌴 Oasis', arcenciel: '🌈 Arc-en-ciel', gateau: '🎂 Gâteau géant', totem: '🗿 Totem', igloo: '🧊 Igloo', manoir: '🏚️ Manoir hanté', mat: '🏴‍☠️ Mât de navire', champignons: '🍄 Maison-champignon', squelette: '🦴 Squelette de dinosaure', horloge: '🕰️ Grande horloge', serveurs: '🖥️ Tours d’ordinateur', cristal: '🔮 Cristal des arcanes', demon: '😈 Statue de démon', colonnes: '🏛️ Colonnes du temple', torii: '⛩️ Porte torii', geantes: '🌼 Fleurs géantes', saloon: '🤠 Saloon', cubes: '🧸 Cubes géants'};
  const teint = (g, c) => { if (c === '' || c == null) return; const q = new THREE.Color(+c), vus = new Map(); g.traverse(m => { if (!m.isMesh || !m.material || !m.material.color) return; let n = vus.get(m.material); if (!n) { n = m.material.clone(); n.color.lerp(q, 0.7); vus.set(m.material, n); } m.material = n; }); };
  /* certains morceaux du jeu se posent tout seuls dans le monde : le temps de les faire, le monde est notre groupe */
  const capte = (g, f) => { const wg = worldGroup, n = colliders.length; worldGroup = g; try { f(); } finally { worldGroup = wg; } return colliders.splice(n).map(c => [c.x, c.z, c.r]); };
  Object.entries(NOMS).forEach(([k, n]) => { if (HUB_DECOR[k]) AX.DEC['grand_' + k] = [n, (g, c) => { const l = HUB_DECOR[k](g, (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; }); teint(g, c); return {r: 2, l}; }]; });
  ['⚒️ Étal du forgeron', '🔮 Étal de l’enchanteur', '📜 Étal des quêtes', '🐴 Étal de l’écurie'].forEach((n, i) => { AX.DEC['etal_' + i] = [n, (g, c) => ({r: 1, l: capte(g, () => hubEtal(0, -1.5, {inner: c === '' || c == null ? 0xff6b5a : +c}, i))})]; });
  AX.DEC.phare = ['🗼 Phare', (g, c) => { const l = capte(g, () => makeLighthouse(0, 0, 'boat')); teint(g, c); return {r: 3.2, l}; }];

  /* ================= copier un univers entier ================= */
  AT.copie = async (style, nom, dit) => {
    const U = UNIVERSES[style], l = mondes(style), stop = () => { throw new Error('arrêt'); }; dit('L’univers…'); await AX.isles.load(); /* pour ne jamais se poser sur une île qu’un autre admin vient de créer */
    const corps = (n, home) => ({kind: 'univers', name: n, data: Object.assign({icon: EMOJI[style] || '🌌', color: HUB_STYLE[style].inner, text: `Un univers pareil que ${U.name}.`, style}, home ? {home} : {})}), n = nom || `${U.name} bis`.slice(0, 40), d0 = await AX.post('/atelier', corps(n)); if (!d0) stop(); AT.set(d0.list); const id = d0.id;
    for (let k = 0; k < l.length; k++) {
      dit(`${WORLDS[l[k]].name} (${k + 1} sur ${l.length})…`); const a = AT.ambiance(l[k]), u = AT.univers(id), d = await AX.post('/iles', {name: WORLDS[l[k]].name, universe: n, data: Object.assign(a, {music: null, welcome: null, univ: id, mer: AT.place(a.size, a.relief, null, u)})}); if (!d) stop(); AX.isles.set(d.list);
      if (!k) { const e = await AX.post('/atelier/' + id, corps(n, d.id)); if (!e) stop(); AT.set(e.list); }
    }
    return AT.univers(id);
  };
  PANELS.cr_copie = {title: () => '🪐 Copier un univers du jeu', html: () => { const v = AX.v, s = AX.sel('style', 'Lequel ?', AT.styles(), 'origine', true), u = v.style, z = UNIVERSES[u].portals.length; return `<div class="item"><b>Exactement le même, mais à toi</b><small>Son île principale avec sa place, ses marchands et ses portails, puis tous ses mondes avec leurs décors, leurs monstres, leurs animaux et leurs minerais. Tout reste secret, et tu peux ensuite tout changer : les noms, les couleurs, les niveaux, et ce que tu poses dessus.</small>${row(s + AX.in('name', 'Son nom (facultatif)', 'maxlength="40"'))}<small>${EMOJI[u] || ''} 1 île principale et ${z} mondes : ${UNIVERSES[u].portals.map(w => esc(WORLDS[w].name)).join(', ')}.</small>${row(btn('cr_copiok', '🪐 Copier cet univers', '', 'green') + btn('cr_liste', '← Mes univers', ' data-k="univers"', 'alt'))}<small id="crCopT" role="status"></small></div>`; }};
  ACTS.cr_copie = () => AX.open('cr_copie');
  ACTS.cr_copiok = async b => { const v = AX.v, el = () => document.getElementById('crCopT'); b.disabled = true; try { const u = await AT.copie(v.style, String(v.name || '').trim(), t => { const q = el(); if (q) q.textContent = '⏳ ' + t; }); sfx('level', 0.4); K.ok(`🪐 ${u.name} est prêt !`); AX.open('cr_univ', {uid: u.id}); } catch (e) { if (e.message !== 'arrêt') console.warn('univers', e); b.disabled = false; const q = el(); if (q) q.textContent = 'Ça s’est arrêté en route : regarde dans tes univers ce qui est déjà créé.'; } };
  AX.cmd('/copierunivers', '🪐 Copier un univers du jeu', 'Refait un univers du jeu à l’identique (île principale, portails, mondes, monstres et animaux), pour en faire le tien.', () => { AX.open('cr_copie'); AT.load(); AX.isles.load(); }, 'Créer de zéro');
  toutRegler();
  K.tests.pareils = () => ({mondes, copiable, signe, STYLES0});
})();
