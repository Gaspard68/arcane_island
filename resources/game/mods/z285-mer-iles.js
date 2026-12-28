/* ===== La Grande Mer, partie 1 : la carte des îles à leur vraie place et à leur vraie taille, leurs maquettes, le passage de la mer aux îles sans chargement, la vue vers le large et le décor des cinématiques en bateau ===== */
(() => {
  'use strict';
  const K = window.K2, NX = window.NX, MER = 'k2_mer', TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, hyp = Math.hypot, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  /* la place de chaque île, en mètres depuis le phare du large ; un troisième mot : c'est un monde des portails, posé près de son île principale (à partir de « Élevés »).
     Tout le monde a la même carte : ne pas déplacer une île sans raison, et garder 92 m d'eau entre deux rivages. */
  const PLAN = {ile_depart: [336, 0], base: [-248, 227], hub_origine: [29, -335], plaines: [243, -272, 'hub_origine'], foret: [-194, -304, 'hub_origine'], desert: [166, -501, 'hub_origine'], volcan: [-80, -525, 'hub_origine'], commerce: [211, 230], hub_sucre: [42, 345], guimauve: [-165, 443, 'hub_sucre'], sucettes: [258, 446, 'hub_sucre'], chocolat: [40, 576, 'hub_sucre'], sanctuaire: [-312, 16], hub_pirate: [-374, -163], crique: [-515, -2, 'hub_pirate'], epave: [-460, -371, 'hub_pirate'], tresor: [-657, -198, 'hub_pirate'], bac_a_sable: [404, 211], hub_abysses: [460, -175], abysses: [571, 14, 'hub_abysses'], recif: [468, -401, 'hub_abysses'], fosse: [678, -227, 'hub_abysses'], hippodrome: [-489, 304], hub_fee: [-300, -534], prairie_fee: [-203, -723, 'hub_fee'], bois_fee: [-483, -665, 'hub_fee'], palais: [-365, -909, 'hub_fee'], arene: [541, 418], hub_jungle: [-364, 536], jungle: [-223, 696, 'hub_jungle'], marais: [-586, 558, 'hub_jungle'], temple: [-456, 778, 'hub_jungle'], regate: [-644, 146], hub_desert: [59, -706], canyon: [276, -713, 'hub_desert'], pyramides: [-40, -907, 'hub_desert'], tempete: [223, -956, 'hub_desert'], combat3_baie: [265, 682], hub_glace: [721, 184], toundra: [818, -18, 'hub_glace'], blizzard: [819, 388, 'hub_glace'], ile_mystere: [-791, 30], hub_dino: [-4, 804], vallee: [195, 918, 'hub_dino'], volcan_prim: [-185, 954, 'hub_dino'], marecage: [34, 1106, 'hub_dino'], temple_enigmes: [480, -630], hub_cosmos: [-728, 311], montagne: [-692, -455], hub_ombre: [495, 678], hantee: [721, 640, 'hub_ombre'], cimetiere: [452, 902, 'hub_ombre'], chateau: [711, 882, 'hub_ombre'], ville_engloutie: [670, -526], hub_info: [-891, -196], circuits: [-1028, -7, 'hub_info'], reseau: [-929, -419, 'hub_info'], pixel: [-1125, -267, 'hub_info'], cloud: [-1275, -60, 'hub_info'], firewall: [-1150, -527, 'hub_info'], codesource: [-940, 235, 'hub_info'], arene_marbre: [888, -396], hub_celeste: [478, -846], nuages: [702, -765, 'hub_celeste'], aurore: [447, -1082, 'hub_celeste'], tonnerre: [703, -1022, 'hub_celeste'], arene_cristal: [-877, 496], hub_meca: [939, 200], usine: [1057, 14, 'hub_meca'], horlogerie: [1075, 381, 'hub_meca'], forteresse: [1241, 176, 'hub_meca'], ile_boss: [931, -180], hub_enfer: [-743, -682], fournaise: [-618, -874, 'hub_enfer'], riviere: [-973, -692, 'hub_enfer'], citadelle: [-861, -905, 'hub_enfer'], ile_goliath: [-711, 748], hub_arcane: [-415, 1023], runes: [-652, 983, 'hub_arcane'], tour: [-255, 1202, 'hub_arcane'], mana: [-534, 1232, 'hub_arcane'], sablier: [-791, 1198, 'hub_arcane'], cristallerie: [-361, 1440, 'hub_arcane'], illusions: [-892, 885, 'hub_arcane'], sanctum: [-44, 1364, 'hub_arcane'], ile_freres: [875, -633], hub_olympe: [-179, -1089], oliviers: [38, -1163, 'hub_olympe'], labyrinthe_mino: [-394, -1166, 'hub_olympe'], temple_dieux: [-174, -1315, 'hub_olympe'], sommet_olympe: [-415, -1423, 'hub_olympe'], ile_dragon: [1128, -236], hub_nippon: [949, 609], bambous: [989, 840, 'hub_nippon'], sakura: [1183, 616, 'hub_nippon'], chateau_shogun: [1242, 884, 'hub_nippon'], mont_sacre: [1335, 418, 'hub_nippon'], ile_double: [355, 1108], hub_micro: [-1128, 372], potager: [-1125, 608, 'hub_micro'], mare: [-1290, 200, 'hub_micro'], hub_western: [1063, -583], ville_west: [1018, -809, 'hub_western'], prairie_bisons: [1262, -467, 'hub_western'], canyon_serpent: [1268, -733, 'hub_western'], hub_jouets: [575, 1094], chateau_cubes: [805, 1125, 'hub_jouets'], circuit: [488, 1305, 'hub_jouets']};
  const SORTIE = 38, ENTREE = 31, ALT = 38;
  const M2 = window.MER2 = {MER, SORTIE, ALT, large: false, enCours: false, veh: window.MER2_VEH, vue: false};
  const T_ = id => THEMES[(WORLDS[id] || {}).theme] || {}, lv = () => Math.max(1, S.level || 1);
  const genre = id => { const T = T_(id); return T.space ? 'espace' : T.water ? 'eau' : T.sky2 ? 'ciel' : T.lava ? 'lave' : 'mer'; };
  M2.ok = id => { const w = WORLDS[id]; return !!w && (!w.sanct || sanctActive()) && (lv() >= (w.req || 1) || (S.unlockedCosmos && id === 'hub_cosmos')); };
  const refus = id => { const w = WORLDS[id]; return lv() < (w.req || 1) ? __tt`🔒 ${w.name} : niveau ${w.req} requis` : __tt`🔒 ${w.name} : il faut louer le Sanctuaire ou avoir le VIP`; };

  /* ================= les îles : leur vraie côte ================= */
  const TOUT = new Map();
  const place = (id, [X, Z, po], i) => {
    if (!WORLDS[id]) return; const w = WORLDS[id]; let s = null, fait = false; const forme = () => { if (!fait) { fait = true; s = makeShape(id, w); } return s; };
    const o = {id, i, X, Z, po: po || null, k: genre(id), get Rr() { const f = forme(); return w.R + (f ? f.max : 0); }, bord: a => { const f = forme(); if (!f) return w.R; const t = ((a / TAU) % 1 + 1) % 1 * f.ext.length, n = Math.floor(t) % f.ext.length, u = t - Math.floor(t); return w.R + f.ext[n] * (1 - u) + f.ext[(n + 1) % f.ext.length] * u; }};
    TOUT.set(id, o);
  };
  Object.entries(PLAN).forEach(([id, q], i) => place(id, q, i));
  /* les îles créées par les admins : leur place est choisie dans /ilesmer */
  M2.ver = 0; M2.ajoute = (id, X, Z) => { place(id, [X, Z], 200 + TOUT.size); CACHE.delete(id); M2.ver++; }; M2.retire = id => { if (!PLAN[id] && TOUT.delete(id)) { CACHE.delete(id); M2.ver++; } };
  /* vrai si une île de rayon Rr tient là : 92 m d'eau autour, loin du phare et des îlots, et pas au bord du monde */
  M2.libre = (X, Z, Rr, sauf) => hyp(X, Z) + Rr < 1640 && hyp(X, Z) > Rr + 120 && !M2.tout().some(o => o.id !== sauf && hyp(o.X - X, o.Z - Z) < o.Rr + Rr + 92) && !(M2.ilots || []).some(q => hyp(q[0] - X, q[1] - Z) < Rr + 40);
  M2.cherche = (Rr, sauf, pres) => { const [x0, z0] = pres || [0, 0]; for (let d = pres ? 0 : 200; d < 3200; d += 24) for (let i = 0, n = Math.max(1, Math.round(d / 9)); i < n; i++) { const a = i / n * TAU + d, X = Math.round(x0 + cos(a) * d), Z = Math.round(z0 + sin(a) * d); if (M2.libre(X, Z, Rr, sauf)) return [X, Z]; } return null; };
  M2.ile = id => TOUT.get(id) || null; M2.tout = () => [...TOUT.values()]; M2.iles = () => M2.tout().filter(o => !o.po || HQ()); M2.mains = () => M2.tout().filter(o => !o.po);
  /* l'île d'où l'on part quand on est ailleurs (une mine, un jeu) : l'île principale du même univers */
  M2.pres = id => { const w = WORLDS[id], u = w && UNIVERSES[w.uni]; return TOUT.get(id) || (w && w.uni !== 'origine' && u && TOUT.get(u.hub)) || TOUT.get('ile_depart'); };
  window.ILES_ARCHIPEL = () => M2.mains().map(o => ({id: o.id, i: o.i, x: o.X, z: o.Z, r: o.Rr}));
  /* distance jusqu'au rivage (négative sur l'île) */
  M2.rive = (o, x, z) => { const dx = x - o.X, dz = z - o.Z, d = hyp(dx, dz); return d > o.Rr + 260 ? d - o.Rr : d - o.bord(Math.atan2(dz, dx)); };
  M2.proche = (x, z, f) => { let b = null, m = 1e9; for (const o of M2.iles()) { if (f && !f(o)) continue; const d = M2.rive(o, x, z); if (d < m) { m = d; b = o; } } return b ? {o: b, d: m} : null; };
  /* où l'on est dans la Grande Mer, même sur une île */
  M2.ici = () => { if (worldId === MER) return [player.pos.x, player.pos.z]; const o = W && !W.interior && TOUT.get(worldId); return o ? [player.pos.x + o.X, player.pos.z + o.Z] : null; };
  M2.HQ = () => HQ(); M2.relie = () => HQ() && !!W && !W.interior && TOUT.has(worldId) && canSwim() && !(typeof MP !== 'undefined' && MP.visit);

  /* ================= les maquettes : une seule forme par île, avec ses couleurs, son port, son phare et ses maisons ================= */
  const mat = new THREE.MeshLambertMaterial({vertexColors: true}), feuM = new THREE.MeshBasicMaterial({vertexColors: true}), rayM = new THREE.MeshBasicMaterial({color: 0xfff0b0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false});
  const G0 = {}, geo = (k, f) => G0[k] || (G0[k] = f().toNonIndexed()), cyl = n => geo('c' + n, () => new THREE.CylinderGeometry(1, 1, 1, n)), con = n => geo('k' + n, () => new THREE.ConeGeometry(1, 1, n)), box = () => geo('b', () => new THREE.BoxGeometry(1, 1, 1)), bou = () => geo('s', () => new THREE.SphereGeometry(1, 10, 7)), ico = () => geo('i', () => new THREE.IcosahedronGeometry(1, 0)), tor = () => geo('t', () => new THREE.TorusGeometry(1, 0.16, 6, 18));
  class Fonte {
    constructor() { this.p = []; this.n = []; this.c = []; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.nm = new THREE.Matrix3(); this.v = V3(0, 0, 0); this.k = new THREE.Color(); }
    pose(g, col, x, y, z, sx, sy, sz, ry, rx, rz) {
      this.e.set(rx || 0, ry || 0, rz || 0); this.q.setFromEuler(this.e); this.m.compose(V3(x, y, z), this.q, V3(sx, sy == null ? sx : sy, sz == null ? sx : sz)); if (this.base) this.m.premultiply(this.base); this.nm.getNormalMatrix(this.m); this.k.set(col);
      const P = g.attributes.position, N = g.attributes.normal, v = this.v; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(this.m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(this.nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(this.k.r, this.k.g, this.k.b); }
    }
    tri(a, b, c, ca, cb, cc) { const u = V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(V3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize(); [[a, ca], [b, cb], [c, cc]].forEach(([q, k]) => { this.p.push(q[0], q[1], q[2]); this.n.push(u.x, u.y, u.z); this.c.push(k.r, k.g, k.b); }); }
    fin() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); this.p = this.n = this.c = null; return g; }
  }
  M2.Fonte = Fonte; M2.mat = mat; M2.formes = {cyl, con, box, bou, ico, tor}; /* pour les modules suivants */
  const TOITS = {origine: 0xd9475b, sucre: 0xff8fc0, pirate: 0x8b5a2b, fee: 0xb48cff, jungle: 0x8a6a3a, sable: 0xe0a860, glace: 0x7ab8e0, dino: 0x9a7a4a, ombre: 0x4a3a5a, info: 0x39ff88, meca: 0xb07a44, arcane: 0x7a4fd0, olympe: 0xe8e0d0, nippon: 0xc0392b, micro: 0xe5484d, western: 0xa0623a, jouets: 0x3f8fd9, enfer: 0x7a2a1a, celeste: 0xffe27a, abyssal: 0x5ff0ff, cosmos: 0x8d8ac0};
  /* un arbre du pays */
  function arbre(F, uni, T, x, z, s, r, i) {
    const tr = 0x6b4a2e, P = (g, c, y, sx, sy, dx, dz, ry, rx, rz) => F.pose(g, c, x + (dx || 0) * s, y * s, z + (dz || 0) * s, sx * s, sy * s, sx * s, ry, rx, rz), f = new THREE.Color(T.ground || 0x7ccf5a).offsetHSL(0.01, 0.05, -0.13).getHex();
    if (uni === 'pirate' || uni === 'jungle' || uni === 'sable' || T.fam === 'sable') { P(cyl(5), 0x9b7a4a, 2.2, 0.22, 4.4, 0, 0, 0, 0, 0.1); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + i; F.pose(con(4), uni === 'sable' ? 0x7aa84a : 0x3a9a4a, x + (0.4 + cos(a) * 1.3) * s, 4.4 * s, z + sin(a) * 1.3 * s, 0.4 * s, 3 * s, 0.16 * s, -a, 0, -1.85); } }
    else if (uni === 'glace' || T.fam === 'glace') { P(cyl(5), tr, 0.8, 0.3, 1.6); P(con(7), 0x5a8a8a, 2.6, 1.6, 2.6); P(con(7), 0xf4fbff, 4.1, 1.15, 2.1); }
    else if (uni === 'sucre') { if (i % 2) { P(cyl(5), 0xffffff, 1.8, 0.16, 3.6); P(bou(), [0xff6b8a, 0x7ee0ff, 0xffc933][i % 3], 4.2, 1.15, 1.15); } else { P(cyl(5), 0xa0623a, 0.8, 0.3, 1.6); P(bou(), 0xffc4dc, 2.6, 1.6, 1.3); } }
    else if (uni === 'ombre') { P(cyl(5), 0x3a3040, 1.8, 0.28, 3.6); [0.8, -0.7].forEach((q, k) => P(cyl(4), 0x3a3040, 3 + k * 0.4, 0.13, 1.9, q * 0.8, 0, k * 2, 0, -q)); }
    else if (uni === 'western' || /desert/.test(String((T || {}).deco || ''))) { P(cyl(7), 0x4f8a4a, 1.6, 0.42, 3.2); [1, -1].forEach(k => { P(cyl(6), 0x4f8a4a, 1.7, 0.26, 1, k * 0.7, 0, 0, 0, Math.PI / 2); P(cyl(6), 0x4f8a4a, 2.4, 0.26, 1.4, k * 1.1, 0); }); }
    else if (uni === 'nippon' || uni === 'fee') { P(cyl(5), tr, 1.1, 0.3, 2.2); const c = uni === 'nippon' ? 0xff9ac0 : [0xc48cff, 0xff9ad9, 0x8ae0c0][i % 3]; P(ico(), c, 3.1, 1.6, 1.25); P(ico(), c, 3.7, 1.1, 0.9, 0.9, 0.3); }
    else if (uni === 'micro') { P(cyl(7), 0xf2ead2, 1.4, 0.42, 2.8); P(con(10), [0xe5484d, 0xffa03d][i % 2], 3.3, 1.8, 1.5); }
    else if (uni === 'info' || uni === 'jouets') { const c = uni === 'info' ? [0x1f8a5a, 0x2fd08a] : [0xe5484d, 0xffc933, 0x3f8fd9, 0x5fbf4a]; for (let k = 0; k < 3; k++) P(box(), c[(i + k) % c.length], 0.8 + k * 1.5, 1.5 - k * 0.3, 1.5, 0, 0, k * 0.4); }
    else if (uni === 'arcane') { P(con(5), 0xb48cff, 1.9, 0.75, 3.8, 0, 0, i, 0, 0.12); P(con(5), 0x7ad8ff, 1.2, 0.5, 2.3, 0.8, 0.3, i, 0, -0.35); }
    else if (uni === 'meca') { P(cyl(8), 0x8a7a60, 1.7, 0.45, 3.4); P(cyl(8), 0xc98a3a, 3.5, 0.65, 0.4); }
    else if (T.lava) { P(con(5), 0x4a2a24, 1.6, 0.9, 3.4, 0, 0, i); }
    else { P(cyl(5), tr, 1, 0.3, 2); if (i % 3) { P(ico(), f, 3.1, 1.75, 1.6, 0, 0, r * 6); } else { P(con(7), f, 3, 1.7, 3); P(con(7), f, 4.5, 1.2, 2.3); } }
  }
  /* ce qui fait reconnaître l'île de loin */
  function repere(F, L, o, w, T, r) {
    const id = o.id, u = w.uni, P = (g, c, x, y, z, sx, sy, sz, ry, rx, rz) => F.pose(g, c, x, y, z, sx, sy, sz, ry, rx, rz), tour = (x, z, h, ra, c, t) => { P(cyl(10), c, x, h / 2, z, ra, h, ra); P(con(10), t, x, h + ra * 0.9, z, ra * 1.35, ra * 1.9, ra * 1.35); L.pose(box(), 0xffd98a, x, h * 0.72, z + ra * 0.98, 0.5, 0.8, 0.1); }, mont = (x, z, ra, h, c, c2) => { P(con(9), c, x, h / 2 - 0.3, z, ra, h, ra, 0.4); if (c2 != null) P(con(9), c2, x, h * 0.84 - 0.3, z, ra * 0.345, h * 0.345, ra * 0.345, 0.4); }, volcan = (x, z, ra, h) => { P(cyl(9), 0x5a4038, x, h * 0.18, z, ra, h * 0.4, ra); P(con(9), 0x6a4a40, x, h * 0.5, z, ra * 0.95, h, ra * 0.95); L.pose(cyl(9), 0xff7a2a, x, h * 0.83, z, ra * 0.33, h * 0.34, ra * 0.33); };
    if (id === 'base') { P(box(), 0xf2e6c8, 0, 3, -9, 12, 6, 9); P(con(4), 0xc0392b, 0, 8, -9, 10.5, 5, 9, Math.PI / 4); [-3.5, 3.5].forEach(x => L.pose(box(), 0xffd98a, x, 3.4, -4.4, 1.6, 1.8, 0.2)); }
    else if (id === 'montagne') { mont(0, -4, 27, 40, 0x8a8f9a, 0xffffff); mont(18, 8, 13, 17, 0x7a8088); }
    else if (id === 'arene' || id === 'arene_marbre' || id === 'arene_cristal') { const c = id === 'arene' ? 0x8a7464 : id === 'arene_marbre' ? 0xf0ece0 : 0x9fe8ff; for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; P(box(), c, cos(a) * w.R * 0.6, 4, sin(a) * w.R * 0.6, 3, 8 + (k * 7 % 5), 6, -a); } }
    else if (id === 'hippodrome') { for (let k = 0; k < 40; k++) { const a = k / 40 * TAU; P(box(), 0xd8b98a, cos(a) * 44, 0.12, sin(a) * 30, 10, 0.2, 8, -a); } P(box(), 0xf4f4f4, 0, 3, -42, 34, 6, 7); P(box(), 0xd9475b, 0, 6.6, -42, 36, 0.7, 9); }
    else if (id === 'commerce') { for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; P(box(), 0xb07a44, cos(a) * 19, 1.1, sin(a) * 19, 3.4, 2.2, 3); P(con(4), [0xd9475b, 0x3f8fd9, 0xffc933, 0x5fbf4a][k % 4], cos(a) * 19, 3.4, sin(a) * 19, 3.3, 2.2, 3.3, a); } tour(0, 0, 13, 2.6, 0xf2e6c8, 0x3f8fd9); }
    else if (id === 'sanctuaire') { P(tor(), 0x8d8a80, 0, 5, -4, 5, 5, 5); L.pose(cyl(20), 0xc9a8ff, 0, 5, -4, 4.2, 0.2, 4.2, 0, Math.PI / 2); }
    else if (id === 'temple_enigmes' || u === 'sable') { const n = id === 'temple_enigmes' ? 5 : 1; if (n > 1) for (let k = 0; k < n; k++) P(box(), k % 2 ? 0xd8b05a : 0xc89a48, 0, 1.4 + k * 2.6, -3, 20 - k * 3.8, 2.8, 20 - k * 3.8); else { P(con(4), 0xe0b870, -9, 8, -14, 15, 17, 15, Math.PI / 4); P(con(4), 0xd0a860, 13, 5, -17, 9, 10, 9, Math.PI / 4); } }
    else if (id === 'ile_boss' || id === 'ile_goliath' || id === 'ile_freres' || id === 'ile_double') { for (let k = 0; k < 11; k++) { const a = k / 11 * TAU + 0.3; if (sin(a) > 0.8) continue; mont(cos(a) * (w.R - 5), sin(a) * (w.R - 5), 4 + k % 3, 9 + (k * 5 % 9), 0x6a6570); } L.pose(bou(), 0xff5a3a, 0, 1.5, 0, 2.4, 1.6, 2.4); }
    else if (id === 'ile_dragon' || T.lava) { volcan(0, -w.R * 0.35, w.R * 0.42, w.R * 0.6); if (T.lava) { volcan(w.R * 0.42, w.R * 0.1, w.R * 0.2, w.R * 0.26); volcan(-w.R * 0.45, 0, w.R * 0.17, w.R * 0.22); } }
    else if (id === 'ile_mystere') { mont(0, -8, 15, 18, new THREE.Color(T.ground || 0x7ccf5a).offsetHSL(0, 0, -0.1).getHex()); L.pose(bou(), 0xd8a0ff, 0, 21, -8, 1.6); }
    else if (id === 'regate') { for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; P(cyl(5), 0xffffff, cos(a) * 11, 3, sin(a) * 11, 0.16, 6, 0.16); P(box(), [0xd9475b, 0x3f8fd9, 0xffc933][k % 3], cos(a) * 11 + 1.1, 5.2, sin(a) * 11, 2.2, 1.3, 0.1); } }
    else if (id === 'bac_a_sable') { for (let k = 0; k < 26; k++) P(box(), [0xe5484d, 0xffc933, 0x3f8fd9, 0x5fbf4a, 0xb48cff][k % 5], (r() - 0.5) * 32, 1.2 + Math.floor(r() * 3) * 2.2, (r() - 0.5) * 30 - 3, 2.4); }
    else if (id === 'ile_depart') { tour(0, -14, 12, 3, 0xf2e6c8, 0xd9475b); [-13, 13].forEach(x => { P(box(), 0xfff2d8, x, 2, -8, 6, 4, 5); P(con(4), 0x3f8fd9, x, 5.4, -8, 5.2, 3, 4.6, Math.PI / 4); }); }
    else if (u === 'sucre') { [0, 1, 2].forEach(k => { P(cyl(18), [0xffe6a8, 0xff9ac0, 0xfff6e0][k], 0, 2 + k * 3.6, -13, 9 - k * 2.6, 3.6, 9 - k * 2.6); P(cyl(18), 0xffffff, 0, 3.9 + k * 3.6, -13, 9.2 - k * 2.6, 0.5, 9.2 - k * 2.6); }); P(bou(), 0xe5484d, 0, 13, -13, 1.5); }
    else if (u === 'pirate') { P(bou(), 0xe8e0d0, 0, 7, -15, 8, 7, 7); [-2.8, 2.8].forEach(x => P(bou(), 0x1d1d28, x, 7.5, -8.6, 1.9)); P(box(), 0xe8e0d0, 0, 1.6, -10.5, 6, 3, 4); }
    else if (u === 'fee') { tour(0, -14, 16, 2.6, 0xfff0ff, 0xff9ad9); tour(-6, -12, 10, 2, 0xf2e6ff, 0xb48cff); tour(6, -12, 11, 2, 0xf2e6ff, 0x8ae0ff); }
    else if (u === 'jungle') { [0, 1, 2, 3].forEach(k => P(box(), k % 2 ? 0x7a8a5a : 0x8a8a68, 0, 1.5 + k * 3, -14, 17 - k * 4, 3, 17 - k * 4)); P(box(), 0x5a6a4a, 0, 14, -14, 4, 4, 4); }
    else if (u === 'glace') { mont(-8, -14, 11, 20, 0xb8dcf0, 0xffffff); mont(9, -16, 9, 15, 0xa8d0ea, 0xffffff); P(bou(), 0xf4fbff, 13, 0.5, 4, 3.4, 3.2, 3.4); }
    else if (u === 'dino') { mont(0, -15, 13, 20, 0x8a6a4a); [-10, 10].forEach(x => { for (let k = 0; k < 4; k++) P(tor(), 0xf2ead2, x, 0, -2 + k * 2.4, 3, 4, 3, 0); }); }
    else if (u === 'ombre') { P(box(), 0x4a4058, 0, 5, -15, 12, 10, 8); [-7, 7].forEach(x => tour(x, -13, 15, 2.2, 0x544866, 0x2a2238)); tour(0, -17, 20, 2.6, 0x544866, 0x2a2238); }
    else if (u === 'info') { [[-7, 14], [0, 21], [7, 11]].forEach(([x, h]) => { P(box(), 0x16223a, x, h / 2, -14, 5, h, 5); for (let k = 0; k < h / 2 - 1; k++) L.pose(box(), k % 2 ? 0x39ff88 : 0x5ff0ff, x, 1.6 + k * 2, -11.4, 4, 0.35, 0.15); }); }
    else if (u === 'meca') { P(box(), 0x9a7a5a, 0, 4, -14, 16, 8, 9); [-5, 0, 5].forEach((x, k) => P(cyl(9), 0x6a5a4a, x, 9 + k, -15, 1.3, 9, 1.3)); P(tor(), 0xc98a3a, 0, 5, -9, 3.6, 3.6, 3.6); }
    else if (u === 'arcane') { P(cyl(8), 0x3a3070, 0, 10, -14, 3.4, 20, 3.4); P(con(8), 0x7a4fd0, 0, 23.5, -14, 5, 7, 5); L.pose(ico(), 0x9ad8ff, 0, 30, -14, 2.2); }
    else if (u === 'olympe') { P(box(), 0xf4efe2, 0, 0.8, -14, 19, 1.6, 12); for (let k = 0; k < 6; k++) [-9, -19].forEach(z => P(cyl(8), 0xffffff, -7.5 + k * 3, 5, z, 0.75, 7, 0.75)); P(box(), 0xf4efe2, 0, 9, -14, 18, 1.2, 12); P(con(4), 0xe8dcc0, 0, 11, -14, 13, 3.4, 8.4, Math.PI / 4); }
    else if (u === 'nippon') { [0, 1, 2, 3].forEach(k => { P(box(), 0xf4ead8, 0, 2 + k * 4, -14, 8.6 - k * 1.5, 3, 8.6 - k * 1.5); P(con(4), 0xc0392b, 0, 4.4 + k * 4, -14, 8.8 - k * 1.5, 2, 8.8 - k * 1.5, Math.PI / 4); }); [-3, 3].forEach(x => P(cyl(7), 0xd9343f, x, 3, 12, 0.4, 6, 0.4)); P(box(), 0xd9343f, 0, 6.2, 12, 9, 0.7, 0.9); }
    else if (u === 'micro') { P(cyl(12), 0xf6eed8, 0, 6, -14, 3, 12, 3); P(bou(), 0xe5484d, 0, 12, -14, 9.5, 6, 9.5); for (let k = 0; k < 7; k++) P(bou(), 0xffffff, cos(k * 0.9) * 6.6, 15.5, -14 + sin(k * 0.9) * 6.6, 1.2, 0.8, 1.2); }
    else if (u === 'western') { mont(-13, -16, 7, 9, 0xb0623a); P(cyl(9), 0xb86a40, 12, 7, -16, 6, 14, 6); P(cyl(9), 0xc87a4a, 12, 14.5, -16, 6.6, 1.4, 6.6); P(box(), 0x9a6a40, 0, 3, -11, 9, 6, 6); P(box(), 0xb07a4a, 0, 5.4, -7.8, 10, 5, 0.5); }
    else if (u === 'jouets') { [[-5, 0xe5484d], [0, 0xffc933], [5, 0x3f8fd9]].forEach(([x, c], k) => { P(box(), c, x, 2.5, -14, 4.8); if (k < 2) P(box(), 0x5fbf4a, x + 2.5, 7.3, -14, 4.8); }); P(box(), 0xff8a3d, 0, 12.1, -14, 4.8); }
    else if (id === 'volcan') volcan(0, -8, 17, 26);
    else if (id === 'hub_origine') { tour(0, -15, 14, 3, 0xe8e4f4, 0x7b6cff); P(tor(), 0xa99bff, 0, 3.6, -3, 3, 3, 3); }
    else mont(-4, -w.R * 0.3, w.R * 0.32, w.R * 0.3, new THREE.Color(T.ground || 0x7ccf5a).offsetHSL(0, -0.04, -0.09).getHex());
  }
  const CACHE = new Map(); let nCache = 0;
  M2.forme = id => {
    let c = CACHE.get(id); if (c) { c.t = ++nCache; return c; }
    const o = TOUT.get(id), w = WORLDS[id], T = T_(id), F = new Fonte(), L = new Fonte(), r = rng(strHash('maquette:' + id) % 2147483000 + 3), sol = new THREE.Color(T.ground || 0x7ccf5a), sab = new THREE.Color(T.sand || 0xf2dc94), ciel = o.k === 'ciel', n = IS_TOUCH ? 72 : 120, R0 = w.R;
    /* le sol : la vraie côte, avec un peu de relief et des couleurs qui varient */
    const AN = [0, 0.3, 0.55, 0.78, 0.93], ph = r() * 6, pt = (a, k) => { const e = o.bord(a), x = cos(a) * e * k, z = sin(a) * e * k; return [x, k > 0.9 ? 0.02 : 0.12 + (1 - k) * 0.5 + (sin(x * 0.1 + ph) + cos(z * 0.11 - ph) + 1.2) * 0.42 * Math.min(1, (1 - k) * 3), z]; }, tei = (a, k) => sol.clone().offsetHSL(0, 0, sin(a * 5 + k * 9 + ph) * 0.02 + cos(a * 11 - k * 6) * 0.015), bande = (a, b, ya, yb, f1, f2, c1, c2) => { const p = (an, f, y) => { const e = o.bord(an) + f; return [cos(an) * e, y, sin(an) * e]; }, A = p(a, f1, ya), B0 = p(b, f1, ya), C = p(b, f2, yb), D0 = p(a, f2, yb); F.tri(A, B0, C, c1, c1, c2); F.tri(A, C, D0, c1, c2, c2); };
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, b = (i + 1) / n * TAU; for (let k = 0; k < AN.length; k++) { const k1 = AN[k], k2 = AN[k + 1] || 1, A = pt(a, k1), B0 = pt(b, k1), C = pt(b, k2), D0 = pt(a, k2), cA = tei(a, k1), cB = tei(b, k1), cC = tei(b, k2), cD = tei(a, k2); if (k) F.tri(A, B0, C, cA, cB, cC); F.tri(A, C, D0, cA, cC, cD); }
      const mou = sab.clone().multiplyScalar(0.82); if (ciel) { bande(a, b, 0, -3, 0, 0, sab, sab); const p = an => { const e = o.bord(an); return [cos(an) * e, -3, sin(an) * e]; }, roc = new THREE.Color(0x9b8466); F.tri(p(a), p(b), [0, -26, 0], sab, sab, roc); }
      else { bande(a, b, 0.02, -0.15, 0, 0.6, sol, sab); bande(a, b, -0.15, -0.15, 0.6, 4, sab, sab); bande(a, b, -0.15, -3.2, 4, 7.4, sab, mou); }
    }
    const port = !!(w.hub || w.boss || w.sanct || w.baseIsle || w.arena || w.market || w.depart || w.race), TX = TOITS[w.uni] || 0xd9475b, plein = w.hub || w.depart || w.baseIsle || w.market;
    if (w.hub) { const H = HUB_STYLE[w.uni] || {}; F.pose(cyl(28), H.plaza || 0xc2b48f, 0, 0.16, 0, 12, 0.3, 12); for (let k = 0; k < 7; k++) { const a = 0.35 + k * 0.42 - (k > 3 ? -0.9 : 0), d = R0 * 0.66, x = cos(a + Math.PI) * d, z = sin(a + Math.PI) * d; if (Math.abs(x) < 9 && z < -6) continue; F.pose(box(), 0xfff2d8, x, 1.7, z, 4.4, 3.4, 4, -a); F.pose(con(4), TX, x, 4.6, z, 3.9, 2.6, 3.7, -a + Math.PI / 4); L.pose(box(), 0xffd98a, x * 0.86, 1.9, z * 0.86, 1.1, 1.1, 1.1, -a); } }
    repere(F, L, o, w, T, r);
    { const nb = Math.round((IS_TOUCH ? 16 : 28) * (o.Rr / 60)); for (let i = 0; i < nb; i++) { const a = r() * TAU; if (port && sin(a) > 0.93) continue; const k = plein ? 0.8 + r() * 0.14 : 0.45 + r() * 0.48, d = o.bord(a) * k; arbre(F, w.uni, T, cos(a) * d, sin(a) * d, 0.85 + r() * 0.7, r(), i); } }
    const phare = port || o.k === 'lave' && w.hub; if (port && !ciel) { /* le ponton et le phare des voyages, exactement où ils sont sur l'île */
      for (let i = 0; i < 6; i++) F.pose(box(), 0xa0773f, 0, 0.1, R0 - 2 + i * 1.7, 4, 0.25, 1.6); [-1, 1].forEach(k => { for (let i = 0; i < 4; i++) F.pose(cyl(5), 0x6b4a2e, k * 2, -0.2, R0 - 1 + i * 3, 0.15, 2, 0.15); });
    }
    const PH = port ? [-11.5, R0 + 2.5] : null; if (PH && !ciel) { const s = 1.25, [x, z] = PH, q = (g, c, y, ra, h) => F.pose(g, c, x, y * s, z, ra * s, h * s, ra * s); q(cyl(9), 0x8d8f99, -0.45, 2.5, 1.6); for (let k = 0; k < 6; k++) q(cyl(12), k % 2 ? 0xd1405a : 0xffffff, 0.8 + k, 1.45 - k * 0.08, 1); q(cyl(12), 0x2a3040, 6.4, 1.4, 0.25); L.pose(bou(), 0xffe27a, x, 7.3 * s, z, 0.7 * s); q(con(12), 0xd1405a, 8.4, 1.15, 1); }
    if (CACHE.size > (IS_TOUCH ? 24 : 44)) { const v = [...CACHE.entries()].sort((a, b) => a[1].t - b[1].t)[0]; v[1].g.dispose(); v[1].l && v[1].l.dispose(); CACHE.delete(v[0]); }
    c = {g: F.fin(), l: L.p.length ? L.fin() : null, ph: PH && !ciel ? [PH[0], 9.1, PH[1]] : null, t: ++nCache}; CACHE.set(id, c); return c;
  };
  /* la hauteur du sol d'une maquette (même calcul que plus haut) */
  M2.sol = (id, x, z) => { const o = TOUT.get(id), ph = rng(strHash('maquette:' + id) % 2147483000 + 3)() * 6, k = hyp(x, z) / o.bord(Math.atan2(z, x)); return k > 1 ? -0.15 : k > 0.9 ? 0.05 : 0.12 + (1 - k) * 0.5 + (sin(x * 0.1 + ph) + cos(z * 0.11 - ph) + 1.2) * 0.42 * Math.min(1, (1 - k) * 3); };
  const RAY = new THREE.ConeGeometry(5, 60, 12, 1, true).translate(0, -30, 0);
  M2.maquette = id => { const c = M2.forme(id), g = new THREE.Group(), m = new THREE.Mesh(c.g, mat); m.matrixAutoUpdate = true; g.add(m); if (c.l) g.add(new THREE.Mesh(c.l, feuM)); if (c.ph) { const t = new THREE.Group(); t.position.set(...c.ph); [-1, 1].forEach(s => { const f = new THREE.Mesh(RAY, rayM); f.rotation.z = s * Math.PI / 2; t.add(f); }); g.add(t); g.userData.tour = t; } g.userData.noRelief = true; g.userData.garde230 = true; g.traverse(q => { q.castShadow = q.receiveShadow = false; q.userData.noRelief = true; q.userData.garde230 = true; }); return g; };

  /* la ville de corail, posée au fond de la mer */
  function sousLaMer(o) {
    const g = new THREE.Group(), F = new Fonte(), L = new Fonte(), r = rng(strHash('corail:' + o.id) % 2147483000), C = [0xff7a8a, 0xffc933, 0xb48cff, 0x5fd8c8]; for (let k = 0; k < 26; k++) { const a = r() * TAU, d = 9 + r() * 22; F.pose(k % 3 ? con(6) : bou(), C[k % 4], cos(a) * d, 1.4, sin(a) * d, 1 + r() * 1.4, 2 + r() * 4, 1 + r() * 1.4); } for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, d = k ? 7 : 0, h = k ? 5 + k % 3 * 2 : 11; F.pose(cyl(10), 0xe6cf92, cos(a) * d, h / 2, sin(a) * d, 1.7, h, 1.7); F.pose(con(10), C[k % 4], cos(a) * d, h + 1.4, sin(a) * d, 2.3, 3, 2.3); L.pose(bou(), 0x8af6ff, cos(a) * d * 1.18, h * 0.6, sin(a) * d * 1.18, 0.6); }
    g.add(new THREE.Mesh(F.fin(), mat), new THREE.Mesh(L.fin(), feuM)); const dome = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 12, 0, TAU, 0, Math.PI / 2), new THREE.MeshPhongMaterial({color: 0xbfe8ff, transparent: true, opacity: 0.25, shininess: 120, depthWrite: false})); dome.userData.noRelief = true; g.add(dome); const halo = glowSprite(0x5ff0ff, 60); halo.position.y = 9; g.add(halo); return g;
  }
  /* la rampe de la fusée, sur un petit îlot de métal */
  function rampe() { const g = new THREE.Group(), F = new Fonte(), L = new Fonte(); F.pose(cyl(16), 0x8d93a8, 0, -1, 0, 9, 3, 9); F.pose(cyl(16), 0xc9cfda, 0, 0.6, 0, 7, 0.3, 7); F.pose(cyl(12), 0xf0f2f8, 0, 6, 0, 1.7, 8, 1.7); F.pose(con(12), 0xe5484d, 0, 11.6, 0, 1.7, 3.4, 1.7); [0, 1, 2].forEach(k => F.pose(box(), 0xe5484d, cos(k * 2.09) * 2, 2.6, sin(k * 2.09) * 2, 2.2, 3, 0.3, -k * 2.09)); F.pose(box(), 0x5b6282, 4.6, 6, 0, 0.7, 11, 0.7); F.pose(box(), 0x5b6282, 3.2, 8.4, 0, 2.6, 0.4, 0.6); L.pose(bou(), 0x5ff0ff, 0, 7.6, 1.5, 0.7); L.pose(bou(), 0xff5a5a, 4.6, 11.8, 0, 0.4); g.add(new THREE.Mesh(F.fin(), mat), new THREE.Mesh(L.fin(), feuM)); return g; }

  /* ================= les îles autour de soi ================= */
  const VUS = new Map(); let grp = null, t0 = 0;
  const portee = () => M2.loin ? M2.loin : worldId === MER ? (HQ() ? (IS_TOUCH ? 430 : 560) : 250) : IS_TOUCH ? 400 : 540;
  const origine = () => { if (worldId === MER) return [0, 0]; const o = TOUT.get(worldId); return o ? [o.X, o.Z] : null; };
  function autour(tout) {
    const O = origine(); if (!O || !grp || grp.parent !== worldGroup) return; const x = player.pos.x + O[0], z = player.pos.z + O[1], P = portee(), garde = new Set(); let neuf = 0;
    const l = M2.iles().filter(o => o.id !== worldId).map(o => ({o, d: Math.max(0, hyp(o.X - x, o.Z - z) - o.Rr)})).filter(q => q.d < P).sort((a, b) => a.d - b.d).slice(0, M2.loin ? 26 : IS_TOUCH ? 9 : 16);
    for (const {o} of l) { garde.add(o.id); if (VUS.has(o.id)) continue; if (!tout && neuf) continue; neuf++;
      const g = o.k === 'espace' ? rampe() : o.k === 'eau' ? sousLaMer(o) : M2.maquette(o.id); g.position.set(o.X - O[0], o.k === 'ciel' ? ALT : o.k === 'eau' ? (worldId === MER ? W.mer.fond(o.X, o.Z) - 0.5 : -34) : 0, o.Z - O[1]); g.userData.noRelief = true; g.userData.garde230 = true; grp.add(g); VUS.set(o.id, g); }
    VUS.forEach((g, id) => { if (!garde.has(id)) { grp.remove(g); VUS.delete(id); } });
  }
  M2.autour = autour; M2.vus = VUS; M2.force = () => { if (!grp && worldGroup && M2.ile(worldId)) { grp = new THREE.Group(); grp.userData.noRelief = true; worldGroup.add(grp); M2.prete = grp; } autour(true); if (!M2.loin && M2.prete) { if (M2.prete === grp) { worldGroup.remove(grp); grp = null; VUS.clear(); } M2.prete = null; } };
  HOOK.world.push(id => {
    VUS.clear(); grp = null; if (!S || !W || W.interior || !(id === MER || M2.relie())) return;
    grp = new THREE.Group(); grp.userData.noRelief = true; worldGroup.add(grp);
    if (HQ()) { /* on voit loin : le brouillard recule et la mer va jusqu'à l'horizon */
      const T = T_(id), sombre = T.dim || T.storm || T.fog; if (scene.fog) { scene.fog.near = Math.max(scene.fog.near, sombre ? 60 : IS_TOUCH ? 110 : 150); scene.fog.far = Math.max(scene.fog.far, sombre ? 300 : IS_TOUCH ? 420 : 560); } const m = worldGroup.children.find(c => c.userData.isSea); if (m) m.scale.set(1.7, 1.7, 1); }
    if (id === MER) { M2.large = false; W.mapIsles = []; M2.iles().forEach(o => { const q = WORLDS[o.id], T = T_(o.id); W.mapIsles.push({id: o.id, x: o.X, z: o.Z, r: o.Rr * 0.86, ground: T.ground || 0x7ccf5a, sand: T.sand || 0xf2dc94, name: q.name, po: o.po, lock: () => !M2.ok(o.id)}); if (o.po) return; const p = new THREE.Group(); p.position.set(o.X, o.k === 'ciel' ? ALT : 0, o.Z); worldGroup.add(p); addLabel(p, o.Rr * 0.3 + 12, (o.k === 'eau' ? '🪸 ' : o.k === 'ciel' ? '☁️ ' : o.k === 'espace' ? '🚀 ' : '🏝️ ') + esc(q.name) + (M2.ok(o.id) ? '' : '<br><span style="font-size:11px">' + (q.sanct && lv() >= (q.req || 1) ? '🔒' : __t('🔒 niveau ') + (q.req || 1)) + '</span>'), 'portal'); });
      const f = TOUT.get('hub_cosmos'); if (f) interactables.push({pos: V3(f.X, 0, f.Z), r: 15, label: __t('Décoller vers la Station Orbitale'), action: () => entre(f)}); colliders.push(...M2.iles().filter(o => o.k === 'espace').map(o => ({x: o.X, z: o.Z, r: 8.6}))); teinte.k = -1; teinte.b = null; }
    t0 = 0;
  });
  /* les îles qui n'ont pas de mer autour : une porte vers le large, près du port */
  HOOK.world.push(id => { const o = TOUT.get(id); if (!S || !W || !o || o.k === 'mer' || W.interior) return; const x = 8, z = R - 4, g = new THREE.Group(); g.position.set(x, hAt(x, z), z); worldGroup.add(g); const p = CYL(0.12, 0.14, 2.6, 0x6b4a2e, 6); p.position.y = 1.3; g.add(p); const b = B(2.6, 1, 0.14, 0x3aa8e6); b.position.y = 2.3; g.add(b); addLabel(g, 3.4, __t('🌊 Vers la Grande Mer'), 'portal'); interactables.push({pos: V3(x, 0, z), r: 2.8, label: __t('Rejoindre la Grande Mer'), action: () => sors(o, null)}); });

  /* les couleurs du ciel et de l'eau changent doucement quand on s'approche d'une île : elles sont déjà les bonnes au moment où l'on y entre */
  const teinte = {k: -1, b: null, id: null}, tc = new THREE.Color();
  function couleurs() {
    if (worldId !== MER || !HQ() || !NIGHT.base || UW.on) return; const B0 = NIGHT.base, va = worldGroup.children.find(c => c.userData.isWaves), me = worldGroup.children.find(c => c.userData.isSea); if (!teinte.b || teinte.B0 !== B0) { teinte.B0 = B0; teinte.b = {bg: B0.bg && B0.bg.clone(), fog: B0.fog && B0.fog.clone(), top: B0.top.clone(), bottom: B0.bottom.clone(), hc: B0.hemiC.clone(), h: B0.hemiI, s: B0.sunI, va: va && va.material.color.clone(), me: me && me.material.color.clone()}; teinte.k = -1; }
    const p = M2.proche(player.pos.x, player.pos.z, o => o.k === 'mer'); if (!p) return; let k = Math.max(0, Math.min(1, (150 - p.d) / 112)); k = Math.round(k * 50) / 50; if (k === teinte.k && (p.o.id === teinte.id || !k)) return; teinte.k = k; teinte.id = p.o.id; const T = T_(p.o.id), b = teinte.b, sky = new THREE.Color(T.sky || 0xa8dcff), hsl = {}; sky.getHSL(hsl); const top = sky.clone(); if (T.dim) top.offsetHSL(0, 0, -0.12); else top.setHSL((hsl.h + 0.02) % 1, Math.min(1, hsl.s * 1.1 + 0.15), Math.max(0.25, hsl.l - 0.22));
    if (B0.bg) B0.bg.copy(b.bg).lerp(sky, k); if (B0.fog) B0.fog.copy(b.fog).lerp(sky, k); B0.top.copy(b.top).lerp(top, k); B0.bottom.copy(b.bottom).lerp(sky, k); B0.hemiC.copy(b.hc).lerp(tc.set(T.fam === 'ombre' ? 0xc8b0ff : T.dim ? 0xb8c4ff : 0xffffff), k); B0.hemiI = b.h + ((T.dim ? 0.55 : T.fam === 'sucre' ? 0.55 : 0.8) - b.h) * k; B0.sunI = b.s + ((T.dim || T.fam === 'sucre' ? 0.5 : 0.8) * (ULTRA() ? 1.08 : 1) - b.s) * k;
    if (va && b.va) va.material.color.copy(b.va).lerp(tc.set(T.sea || 0x3aa8e6), k); if (me && b.me) me.material.color.copy(b.me).lerp(tc.set(T.sea || 0x3aa8e6).multiplyScalar(0.85), k); NIGHT.lastW = null;
  }

  /* ================= passer d'un monde à l'autre sans rien voir ================= */
  /* chaque véhicule dit s'il est en route, ce qu'il faut garder et comment le remettre de l'autre côté */
  const etat = () => ({jy: player.jy || 0, dy: player.diveY, so: player.soar, sy: player.soarY, rot: player.rot, vy: player.vy, air: player.air, gl: player.glide, v: M2.veh.map(v => v.on() ? v.garde() : null)});
  const remet = (e, x, z) => { player.jy = e.jy; player.diveY = e.dy; player.vy = e.vy || 0; player.air = e.air; player.glide = e.gl; player.rot = e.rot; if (e.so && canFlyNow()) { player.soar = true; player.soarY = e.sy; } M2.veh.forEach((v, i) => { if (e.v[i]) v.remet(e.v[i], x, z, e); }); };
  let gT = -9; M2.glisse = (id, x, z) => {
    gT = time; const e = etat(), dx = x - player.pos.x, dz = z - player.pos.z; M2.enCours = true; try { travel(id, 'center', '', () => { player.pos.set(x, 0, z); }, 'glisse'); } finally { M2.enCours = false; }
    if (worldId !== id) return false; player.pos.set(x, 0, z); M2.enCours = true; try { remet(e, x, z); } finally { M2.enCours = false; }
    /* la caméra, le personnage et les compagnons font le même saut : à l'écran, rien ne bouge */
    camera.position.x += dx; camera.position.z += dz; camPos.x += dx; camPos.z += dz; camera.updateMatrixWorld(); playerGroup.position.x += dx; playerGroup.position.z += dz; skyDome.position.copy(camera.position); sun.position.x += dx; sun.position.z += dz; sun.target.position.x += dx; sun.target.position.z += dz; if (typeof PET !== 'undefined') { (PET.objs || []).forEach(p => { p.g.position.x += dx; p.g.position.z += dz; }); if (PET.lastX != null) { PET.lastX = x; PET.lastZ = z; } }
    M2.large = id !== MER; autour(true); updateBanner(); return true;
  };
  /* sortir d'une île vers la Grande Mer, ou y arriver d'ailleurs */
  function sors(o, ang, sansV) {
    if (voyage || M2.part || player.dying) return; const a = ang == null ? Math.atan2(-o.Z, -o.X) : ang, d = (o.k === 'espace' ? 14 : o.bord(a) + SORTIE), x = o.X + cos(a) * d, z = o.Z + sin(a) * d, e = etat(), quoi = {ciel: 'nuages', eau: 'bulles', espace: 'fusee'}[o.k], la = () => { player.pos.set(x, 0, z); if (ang == null) player.rot = Math.PI / 2 - a; if (o.k === 'ciel' && e.so) { e.jy = Math.max(12, ALT); e.sy = e.jy; } remet(e, x, z); if (sansV) return; if (!e.so && !e.v.some(Boolean) && !(inSea(player.pos.x, player.pos.z) && e.jy < -1)) (M2.defaut || (() => {}))(x, z); };
    K.data('retour', {}).w = o.id; if (quoi) passage(quoi, MER, la); else { M2.part = true; travel(MER, 'center', __t('🌊 Cap sur le large…'), () => { M2.part = false; la(); }, 'boat'); setTimeout(() => { M2.part = false; }, 3000); }
  }
  M2.sors = sors;
  /* une plongée, une montée dans les nuages ou un décollage, à la place du chargement */
  const PAS = {bulles: ['#1d6a96', '#06203c', 'rgba(223,246,255,.85)', 'monte'], nuages: ['#bfe6ff', '#ffffff', 'rgba(255,255,255,.95)', 'descend'], fusee: ['#1a1440', '#05060f', '#ffffff', 'file'], feu: ['#ff8a3d', '#5a1408', '#ffe27a', 'monte']};
  { const st = document.createElement('style'); st.textContent = '#pas285{position:fixed;inset:0;z-index:60;opacity:0;transition:opacity .6s ease;pointer-events:none;overflow:hidden}#pas285.on{opacity:1}#pas285 i{position:absolute;border-radius:50%}@keyframes p285monte{from{transform:translateY(110vh)}to{transform:translateY(-20vh)}}@keyframes p285descend{from{transform:translateY(-40vh) scale(1)}to{transform:translateY(130vh) scale(1.6)}}@keyframes p285file{from{transform:translateY(-20vh) scaleY(1)}to{transform:translateY(120vh) scaleY(14)}}#pas285 b{position:absolute;left:0;right:0;top:42%;text-align:center;color:#fff;font:700 26px Fredoka,system-ui,sans-serif;text-shadow:0 2px 0 #1d2340,0 0 12px #1d234099}@media (prefers-reduced-motion:reduce){#pas285 i{animation:none!important}}'; document.head.appendChild(st); }
  function passage(k, id, la) {
    if (M2.part || voyage) return; M2.part = true; const [c1, c2, c3, an] = PAS[k], el = document.createElement('div'); el.id = 'pas285'; let h = ''; for (let i = 0; i < 40; i++) { const s = k === 'nuages' ? 120 + Math.random() * 220 : k === 'fusee' ? 2 + Math.random() * 3 : 6 + Math.random() * 26; h += `<i style="left:${Math.random() * 104 - 6}%;top:0;width:${s}px;height:${k === 'nuages' ? s * 0.55 : s}px;background:${c3};opacity:${0.4 + Math.random() * 0.6};animation:p285${an} ${(0.7 + Math.random()).toFixed(2)}s ${(-Math.random()).toFixed(2)}s linear infinite"></i>`; }
    el.style.background = `linear-gradient(180deg,${an === 'monte' ? c1 : c2},${an === 'monte' ? c2 : c1})`; el.innerHTML = h + `<b>${esc(WORLDS[id].name)}</b>`; document.body.appendChild(el); void el.offsetWidth; el.classList.add('on'); sfx(k === 'bulles' ? 'bubbles' : k === 'fusee' ? 'rocket' : 'swish'); M2.anim = {k, t: 0};
    setTimeout(() => { M2.anim = null; M2.part = false; travel(id, 'center', '', la, 'glisse'); if (worldId === id) { M2.large = false; updateBanner(); } el.classList.remove('on'); setTimeout(() => el.remove(), 700); }, 1000);
  }
  /* arriver sur une île, depuis la mer */
  function entre(o, a) {
    if (voyage || M2.part || player.dying) return; if (!M2.ok(o.id)) { toast(refus(o.id), '#ff9a8b'); return; } if (o.k === 'espace') { passage('fusee', o.id); return; } if (o.k === 'eau') { passage('bulles', o.id); return; } if (o.k === 'ciel') { passage('nuages', o.id); return; }
    const so = player.soar, jy = player.jy, la = () => { const d = edgeR(a) + 2.2; player.pos.set(cos(a) * d, 0, sin(a) * d); player.jy = -0.15; player.vy = 0; player.rot = Math.atan2(-cos(a), -sin(a)); if (so && canFlyNow()) { player.soar = true; player.soarY = Math.max(9, jy); } terre(); };
    if (o.k === 'lave') { passage('feu', o.id, la); return; } M2.part = true; travel(o.id, 'center', '🏝️ ' + WORLDS[o.id].name, () => { M2.part = false; la(); }, 'boat'); setTimeout(() => { M2.part = false; }, 3000);
  }
  M2.entre = entre;
  /* on vient de toucher la terre : c'est là seulement que l'île se présente */
  function terre() { M2.large = false; updateBanner(); if (!W) return; K.data('retour', {}).w = worldId; toast('🏝️ ' + esc(W.name), '#7ee0a1'); sfx('step', 0.1); if (!outfitOk(W)) toast(__tt`Attention : il te faut ${tenueLe(outfitFor(W))} ici !`, '#ff9a8b'); if (W.arena) setTimeout(() => { if (W && W.arena && !panelOpen && !M2.large) openPanel('arena'); }, 700); }
  const ub0 = updateBanner; updateBanner = function () { const r = ub0.apply(this, arguments); if (M2.large && W && worldId !== MER) { $('#wTitle').textContent = WORLDS[MER].name; $('#wSub').textContent = __tt`🏝️ ${W.name} : touche le rivage pour y aller`; } return r; };
  const nonV = o => { if (time - (M2.av || -9) > 4) { M2.av = time; toast(refus(o.id), '#ff9a8b'); } };
  function bords(dt) {
    if (!S || !W || !running || voyage || player.dying || M2.part || SPEC.on || time - gT < 0.4 && time >= gT) return; const px = player.pos.x, pz = player.pos.z, jy = player.jy || 0;
    if (worldId === MER) {
      for (const o of M2.iles()) {
        const q = hyp(px - o.X, pz - o.Z); if (q > o.Rr + 60) continue; const a = Math.atan2(pz - o.Z, px - o.X), d = q - o.bord(a);
        if (o.k === 'espace') continue; if (o.k === 'eau') { if (q < 30 && jy < -17) { if (M2.ok(o.id)) entre(o, a); else { nonV(o); player.jy = -15; player.diveY = -15; } return; } continue; }
        if (o.k === 'ciel') { if (d < 3 && jy > ALT - 14 && jy < ALT + 26) { if (M2.ok(o.id)) { entre(o, a); return; } nonV(o); pousse(o, a, 4); } continue; }
        const lim = o.k === 'mer' && HQ() ? ENTREE : 6; if (d > lim || (lim === 6 && jy > 7)) continue; if (!M2.ok(o.id)) { nonV(o); pousse(o, a, lim + 0.5); return; }
        if (lim === ENTREE) { if (!M2.glisse(o.id, px - o.X, pz - o.Z)) pousse(o, a, lim + 1); } else entre(o, a); return;
      }
      return;
    }
    const o = TOUT.get(worldId); if (!o || W.interior) return; const q = hyp(px, pz), d = q - edgeAt(px, pz);
    if (M2.large && d < 4.4 && (!inSea(px, pz) || d < 0)) { if (jy < 6) terre(); }
    if (!M2.large && d > 9 && canSwim() && M2.relie()) { M2.large = true; updateBanner(); }
    if (M2.relie()) { if (d > SORTIE) M2.glisse(MER, px + o.X, pz + o.Z); return; }
    /* graphismes normaux ou bas : on insiste un instant contre le bord, puis un petit chargement ; une île du ciel : seulement en volant */
    if (typeof MP !== 'undefined' && MP.visit) return; const bord = canSwim() ? 38.4 : o.k === 'ciel' && player.soar ? 2.8 : 1e9; if (d > bord) { M2.b = (M2.b || 0) + dt; if (M2.b > 0.35) { M2.b = 0; sors(o, Math.atan2(pz, px)); } } else M2.b = 0;
  }
  const pousse = (o, a, d) => { const r = o.bord(a) + d; player.pos.x = o.X + cos(a) * r; player.pos.z = o.Z + sin(a) * r; };

  /* ================= la vue vers le large ================= */
  let vue0 = null;
  M2.regarde = on => {
    if (on === M2.vue) return; if (on) { vue0 = {fpv, tpv, orb, y: orbYaw, p: orbPitch}; fpv = tpv = false; orb = true; const I = M2.ici(), o = TOUT.get(worldId); let a = player.rot; if (o && I) a = Math.atan2(player.pos.x, player.pos.z); else if (worldId === MER) { const p = M2.proche(player.pos.x, player.pos.z); if (p && p.d < 300) a = Math.atan2(p.o.X - player.pos.x, p.o.Z - player.pos.z); } orbYaw = a + Math.PI; orbPitch = ORB_MIN; M2.vue = true; if (!M2.dejaVu) { M2.dejaVu = true; toast(IS_TOUCH ? __t('🌅 Glisse le doigt pour regarder autour de toi') : __t('🌅 Flèches ← → pour regarder autour de toi'), '#9fdcff'); } }
    else { M2.vue = false; if (vue0) { fpv = vue0.fpv; tpv = vue0.tpv; orb = vue0.orb; orbYaw = vue0.y; orbPitch = vue0.p; } vue0 = null; } boutons();
  };
  const tv0 = toggleView; toggleView = function () { if (M2.vue) M2.regarde(false); return tv0.apply(this, arguments); };
  const presEau = () => !!grp && !W.interior && !mgOpen && !voyage && (worldId === MER || hyp(player.pos.x, player.pos.z) > edgeAt(player.pos.x, player.pos.z) - 9);
  M2.bouton = () => `<button class="btn" data-b="vue285" title="${__t('Vue vers le large')}">${M2.vue ? '⬇️' : '🌅'}${IS_TOUCH ? '' : ' ' + (M2.vue ? __t('Vue de haut') : __t('Vue vers le large'))}</button>`;
  function boutons() { const seul = presEau() && !panelOpen && !M2.veh.some(v => v.on()); NX.bar('vue285', seul ? M2.bouton() : null, () => M2.regarde(!M2.vue)); M2.veh.forEach(v => v.barre && v.on() && v.barre()); }
  { const st = document.createElement('style'); st.textContent = 'body:not(.touch) #vue285{left:auto!important;right:16px;transform:none!important;bottom:16px!important}body.touch #vue285{bottom:auto!important;left:12px!important;transform:none!important;top:calc(112px + env(safe-area-inset-top))}'; document.head.appendChild(st); }

  /* ================= à chaque image ================= */
  const up0 = update; update = function (dt) {
    const r = up0(dt); if (!S || !W) return r; bords(dt); if (M2.anim) { const A = M2.anim; A.t += dt; if (A.k === 'nuages') player.jy = (player.jy || 0) + dt * 9; }
    if (grp) { t0 -= dt; if (t0 <= 0) { t0 = 0.35; autour(false); boutons(); if (M2.vue && !presEau() && !M2.veh.some(v => v.on())) M2.regarde(false); } const n = nightAmount(); rayM.opacity = 0.13 * n; feuM.color.setScalar(0.62 + 0.38 * n); VUS.forEach((g, id) => { const t = g.userData.tour; if (t) { t.visible = n > 0.06; t.rotation.y = time * 0.55 + (TOUT.get(id).i % 7); } }); couleurs(); } else if (document.getElementById('vue285')) boutons();
    if (M2.vue && !presEau()) M2.regarde(false); return r;
  };

  /* ================= la carte : on touche une île pour choisir son cap ================= */
  const dm0 = drawMini; drawMini = function () { if (worldId !== MER) return dm0.apply(this, arguments); const c = mini, s = 150, vue = [900, 330, 165][MINI_Z.i] || 330, /* les trois tailles du bouton 🔍 : loin, normale, tout près */ k = 69 / vue, X = player.pos.x, Z = player.pos.z; c.clearRect(0, 0, s, s); c.save(); c.beginPath(); c.arc(75, 75, 75, 0, 7); c.clip(); c.fillStyle = '#2a8fd0'; c.fillRect(0, 0, s, s); const rond = (x, z, r, f, t) => { c.fillStyle = f; c.beginPath(); c.arc(75 + (x - X) * k, 75 + (z - Z) * k, r, 0, 7); c.fill(); if (t) c.stroke(); };
    for (const o of M2.iles()) { if (hyp(o.X - X, o.Z - Z) > vue * 1.1 + o.Rr * 1.3) continue; const T = T_(o.id); [[5, T.sand || 0xf2dc94], [0, T.ground || 0x7ccf5a]].forEach(([m, col]) => { c.fillStyle = '#' + tc.set(col).getHexString(); c.beginPath(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, e = (o.bord(a) + m); c.lineTo(75 + (o.X - X + cos(a) * e) * k, 75 + (o.Z - Z + sin(a) * e) * k); } c.closePath(); c.fill(); }); } c.strokeStyle = '#1d2340'; c.lineWidth = 1; rond(0, 0, 3, '#ffe27a', 1); (W.mapMarks || []).forEach(m => { if (hyp(m.x - X, m.z - Z) < vue) { c.font = '13px sans-serif'; c.textAlign = 'center'; c.fillText(m.t, 75 + (m.x - X) * k, 80 + (m.z - Z) * k); } }); MP.remotes.forEach(q => { if (q.p && !q.p.iv && !q.p.sp) rond(q.x, q.z, 3.4, '#3a8dff', 1); }); const b = M2.cap && TOUT.get(M2.cap); if (b) { const a = Math.atan2(b.Z - Z, b.X - X); c.save(); c.translate(75 + cos(a) * 62, 75 + sin(a) * 62); c.rotate(a); c.fillStyle = '#ffc933'; c.beginPath(); c.moveTo(9, 0); c.lineTo(-5, -6); c.lineTo(-5, 6); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    c.translate(75, 75); c.rotate(-player.rot + Math.PI); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 5); c.lineTo(-5, 5); c.closePath(); c.fill(); c.stroke(); c.restore(); };
  /* la carte de la mer, dans une fenêtre ou en grand */
  M2.dessine = (cv, css) => { const dpr = Math.min(2, devicePixelRatio || 1); if (cv.width !== css * dpr) { cv.width = cv.height = css * dpr; cv.style.width = cv.style.height = css + 'px'; } const c = cv.getContext('2d'), V = cv.id === 'cv286' && M2.zoom || {x: 0, z: 0, k: 1}, k = css / 2 / 1720 * V.k, m = css / 2, P = (x, z) => [m + (x - V.x) * k, m + (z - V.z) * k]; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, css, css); c.fillStyle = '#2a8fd0'; c.save(); c.beginPath(); c.arc(m, m, m, 0, 7); c.clip(); c.fillRect(0, 0, css, css); { const [a, b] = P(0, 0); c.strokeStyle = '#ffffff33'; c.lineWidth = 1; [500, 1000, 1500].forEach(r => { c.beginPath(); c.arc(a, b, r * k, 0, 7); c.stroke(); }); } if (M2.sousCarte) M2.sousCarte(c, P);
    const l = M2.iles().filter(o => !o.po || !M2.sansPetites || M2.cap === o.id); l.forEach(o => { const T = T_(o.id), ok = M2.ok(o.id); [[14, T.sand || 0xf2dc94], [0, T.ground || 0x7ccf5a]].forEach(([mm, col]) => { c.globalAlpha = ok ? 1 : 0.55; c.fillStyle = '#' + tc.set(col).getHexString(); c.beginPath(); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, e = o.bord(a) + mm, q = P(o.X + cos(a) * e, o.Z + sin(a) * e); c.lineTo(q[0], q[1]); } c.closePath(); c.fill(); }); c.globalAlpha = 1; if (M2.cap === o.id) { const q = P(o.X, o.Z); c.strokeStyle = '#ffc933'; c.lineWidth = 3; c.beginPath(); c.arc(q[0], q[1], (o.Rr + 30) * k, 0, 7); c.stroke(); } });
    const pl = [], loin = V.k < 1.4, txt = (x, z, t, px, col, o) => { const [a, b0] = P(x, z); c.font = `700 ${px}px Fredoka, sans-serif`; const w = c.measureText(t).width, e = o ? o.Rr * k : 0; for (const dy of o ? [e + px, -e - 4, px * 0.35] : [px * 0.35, px * 1.7, -px * 1.2]) { const b = b0 + dy, q = [a - w / 2, b - px, a + w / 2, b + 2]; if (pl.some(r => r[0] < q[2] && q[0] < r[2] && r[1] < q[3] && q[1] < r[3]) || o && cache(o, q, dy === px * 0.35)) continue; pl.push(o ? [q[0] - 12, q[1] - 12, q[2] + 12, q[3] + 12] : q); c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(29,35,64,.9)'; c.strokeText(t, a, b); c.fillStyle = col; c.fillText(t, a, b); return true; } return false; }, px = css < 480 ? (loin ? 9 : 10) : loin ? 10.5 : 12,
      /* un nom se met sous son île ou au-dessus s'il n'y cache pas une autre île, sinon sur la sienne ; jamais hors de la carte */ cache = (o, q, sur) => [[q[0], q[1]], [q[2], q[1]], [q[0], q[3]], [q[2], q[3]]].some(p => hyp(p[0] - m, p[1] - m) > m - 4) || !sur && l.some(i => { if (i === o) return false; const [a, b] = P(i.X, i.Z); return hyp(a - Math.max(q[0], Math.min(q[2], a)), b - Math.max(q[1], Math.min(q[3], b))) < i.Rr * k; }), court = n => css < 480 ? n.replace(/^(?:Île|Pays|Cité|Station) (?:de la |de l’|des |du |de )?/, '') : n;
    const I = M2.ici(); if (M2.cap && TOUT.get(M2.cap)) { const b = TOUT.get(M2.cap); if (I) { c.setLineDash([6, 5]); c.strokeStyle = '#ffc933'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(...P(I[0], I[1])); c.lineTo(...P(b.X, b.Z)); c.stroke(); c.setLineDash([]); } txt(b.X, b.Z, court(WORLDS[b.id].name), px + 2, '#ffe27a'); } c.font = `${Math.round(px * 1.5)}px sans-serif`; c.textAlign = 'center'; { const [a, b] = P(0, 0); c.fillText('🗼', a, b + 5); } (worldId === MER && W.mapMarks || []).forEach(q => { const [a, b] = P(q.x, q.z); c.fillText(q.t, a, b + 5); }); if (M2.fanCarte) M2.fanCarte(c, P);
    const nom = o => (M2.ok(o.id) ? '' : '🔒 ') + court(WORLDS[o.id].name), su = M2.survol && M2.survol !== M2.cap && l.find(o => o.id === M2.survol); if (su) txt(su.X, su.Z, nom(su), px + 2, '#ffe27a');
    if (loin) { /* toute la mer d'un coup : quelques grands noms bien espacés, à côté de leur île. Les autres se lisent en passant la souris dessus ou en zoomant */
      const pr = I && M2.proche(I[0], I[1], o => !o.po), rang = o => pr && pr.o === o ? -1 : ['ile_depart', 'base', 'commerce'].includes(o.id) ? 0 : M2.ok(o.id) ? 1 : 2; let n = css < 480 ? 9 : 13; [[0, 0], ...(I ? [I] : []), ...(worldId === MER && W.mapMarks || []).map(q => [q.x, q.z])].forEach(q => { const [a, b] = P(q[0], q[1]); pl.push([a - 9, b - 10, a + 9, b + 10]); });
      l.filter(o => !o.po && o.id !== M2.cap && o !== su).sort((a, b) => rang(a) - rang(b)).forEach(o => { if (n > 0 && txt(o.X, o.Z, nom(o), px, M2.ok(o.id) ? '#fff' : '#dfe4f5', o)) n--; });
    } else { l.filter(o => !o.po && o.id !== M2.cap && o !== su).forEach(o => txt(o.X, o.Z, nom(o), px, M2.ok(o.id) ? '#fff' : '#dfe4f5')); if (V.k > 1.9) l.filter(o => o.po && o.id !== M2.cap && o !== su).forEach(o => txt(o.X, o.Z, (M2.ok(o.id) ? '' : '🔒 ') + WORLDS[o.id].name, px - 1.5, '#d8ecff')); }
    if (I) { const [a, b] = P(I[0], I[1]); c.save(); c.translate(a, b); c.rotate(-player.rot + Math.PI); c.fillStyle = '#ff3b4e'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -9); c.lineTo(7, 7); c.lineTo(-7, 7); c.closePath(); c.fill(); c.stroke(); c.restore(); } c.restore(); };
  M2.sous = (cv, ev) => { const r = cv.getBoundingClientRect(), V = cv.id === 'cv286' && M2.zoom || {x: 0, z: 0, k: 1}, k = 1720 * 2 / r.width / V.k, x = V.x + (ev.clientX - r.left - r.width / 2) * k, z = V.z + (ev.clientY - r.top - r.height / 2) * k; let b = null, m = 60 / Math.min(2, V.k); M2.iles().filter(o => !o.po || !M2.sansPetites || M2.cap === o.id).forEach(o => { const d = hyp(o.X - x, o.Z - z) - o.Rr; if (d < m) { m = d; b = o; } }); return b; };
  M2.touche = (cv, ev) => { const b = M2.sous(cv, ev); if (!b) return null; M2.vise(M2.cap === b.id ? null : b.id); return b; };
  M2.vise = id => { M2.cap = id; window.MER2_SM.SM.but = id; if (id) { const o = TOUT.get(id), I = M2.ici(); toast(`🧭 ${esc(WORLDS[id].name)}${I ? ' · ' + Math.max(0, Math.round(M2.rive(o, I[0], I[1]))) + ' m' : ''}${M2.ok(id) ? '' : ' · ' + __t('🔒 niveau ') + (WORLDS[id].req || 1)}`, '#ffe27a'); } };
  /* la souris passe sur une île : son nom s'affiche (au doigt, on touche l'île) */
  M2.survole = (cv, ev) => { const b = ev.pointerType === 'mouse' && ev.type === 'pointermove' ? M2.sous(cv, ev) : null, id = b ? b.id : null; if (id === M2.survol) return; M2.survol = id; M2.dessine(cv, Math.round(parseFloat(cv.style.width))); };
  const db0 = drawBigMap; drawBigMap = function () { if (worldId !== MER) return db0.apply(this, arguments); const cv = $('#bigMapC'), b = cv.parentElement.getBoundingClientRect(); M2.dessine(cv, Math.floor(Math.max(200, Math.min(b.width, b.height, 900)))); };
  ['pointermove', 'pointerleave'].forEach(t => $('#bigMapC').addEventListener(t, ev => { if (worldId === MER) M2.survole(ev.currentTarget, ev); }));
  $('#bigMapC').addEventListener('click', ev => { if (worldId !== MER) return; ev.stopPropagation(); if (M2.touche(ev.currentTarget, ev)) drawBigMap(); });
  K.tests.mer285 = () => ({M2, TOUT, bords, passage, etat});
})();
