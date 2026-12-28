/* ===== L'atelier (1/2) : ce que les admins créent de zéro (univers, armes, monstres, personnages, minerais) prend vie dans le jeu ===== */
(() => {
  'use strict';
  const K = window.K2, M2 = window.MER2, {btn, row, item} = K, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const AT = window.ATELIER = {l: [], sig: null}, LETTRE = {arme: 'a', monstre: 'm', minerai: 'o'}, RX = /crea_([amo])(\d+)/g;
  AT.cle = c => 'crea_' + LETTRE[c.kind] + c.id; AT.de = kind => AT.l.filter(c => c.kind === kind && !c.gone); AT.par = id => AT.l.find(c => c.id === +id);
  AT.univers = id => AT.l.find(c => c.kind === 'univers' && c.id === +id); AT.iles = u => AX.isles.l.filter(i => i.data.univ === u);
  AT.maison = u => { const l = AT.iles(u.id); return l.find(i => i.id === u.data.home) || l[0] || null; };
  /* rangées à part : les listes du jeu (coffres au hasard, boutiques, bestiaire…) ne les voient pas */
  const cache = AT.cache = (o, k, v, vu) => Object.defineProperty(o, k, {value: v, enumerable: !!vu, configurable: true, writable: true});

  /* ================= les armes ================= */
  /* modèle : [nom, type, icône, nom qui donne sa forme 3D, largeur du coup] */
  AT.MODELES = {
    epee: ['🗡️ Épée', 'melee', 'sword', 'epee', 2], sabre: ['🏴‍☠️ Sabre', 'melee', 'sword', 'sabre', 2.2], katana: ['⛩️ Katana', 'melee', 'sword', 'katana', 2.2], dague: ['🔪 Dague', 'melee', 'sword', 'dague', 1.6], hache: ['🪓 Hache (coupe les arbres)', 'melee', 'axe', 'hache', 1.8], marteau: ['🔨 Marteau', 'melee', 'club', 'marteau', 2], pioche: ['⛏️ Pioche (casse les rochers)', 'melee', 'pick', 'pioche', 1.6], lance: ['🔱 Lance', 'melee', 'spear', 'lance', 0.9], hallebarde: ['⚜️ Hallebarde', 'melee', 'halberd', 'hallebarde', 2.2], fouet: ['➰ Fouet', 'melee', 'whip', 'fouet', 0.9], nunchaku: ['🥋 Nunchaku', 'melee', 'nunchaku', 'nunchaku', 2.2], poing: ['🥊 Poing', 'melee', 'fist', 'poing', 1.6],
    arc: ['🏹 Arc', 'bow', 'bow', 'arc'], arbalete: ['🎯 Arbalète', 'bow', 'bow', 'arbalete'], pistolet: ['🔫 Pistolet', 'bow', 'bow', 'pistolet'], fusil: ['💥 Fusil', 'bow', 'bow', 'fusil'], canon: ['🧨 Canon', 'bow', 'bow', 'canon'], blaster: ['🛸 Blaster', 'bow', 'bow', 'blaster'], harpon: ['🪝 Harpon', 'bow', 'bow', 'harpon'], fronde: ['🪨 Fronde', 'bow', 'bow', 'fronde'],
    baton: ['🪄 Bâton magique', 'staff', 'staff', 'baton'], boomerang: ['🪃 Boomerang', 'boomerang', 'boomerang', 'boomerang'], bombe: ['💣 Bombes', 'bomb', 'bomb', 'bombe']
  };
  AT.EFFETS = {burn: '🔥 Brûle', root: '🌿 Bloque sur place', pull: '🧲 Attire', wave: '🌊 Ralentit et repousse', pierce: '➶ Traverse les monstres'};
  AT.SPE = {
    shock: ['💥 Onde de choc', {r: 6.5, mult: 2.4, fx: 'lift'}], charge: ['🐗 Charge', {mult: 2.6}], breath: ['🐲 Souffle devant soi', {r: 9, mult: 2, fx: 'burn'}], volley: ['🎆 Salve de projectiles', {n: 7, mult: 1.5}], bolt: ['⚡ Éclairs du ciel', {n: 5, mult: 2}], pull: ['🌀 Aspiration', {r: 10, mult: 1.5, fx: 'root'}], heal: ['💚 Soin', {heal: 0.35, r: 5, mult: 0.8}]
  };
  const speDe = (d, col) => { const s = d.special && AT.SPE[d.special]; return s ? Object.assign({name: d.spname || s[0].replace(/^\S+\s/, ''), type: d.special, color: col}, s[1]) : undefined; };
  /* « like » : une vraie arme du jeu, dont elle prend le modèle 3D et les gestes */
  AT.vraieArme = d => (d.like && WEAPONS[d.like] && !WEAPONS[d.like].crea ? WEAPONS[d.like] : null);
  AT.armeDef = c => {
    const d = c.data, w0 = AT.vraieArme(d), m = w0 ? ['', w0.type, w0.icon, w0.name, w0.arc || 2] : AT.MODELES[d.model] || AT.MODELES.epee, o = {name: c.name, type: m[1], icon: m[2], look: m[3], dmg: d.dmg, cd: d.cd, color: d.color, uni: 'origine', price: d.price || 0, glow: !!d.glow, crea: c}; if (w0) ['short', 'crystal'].forEach(k => { if (w0[k]) o[k] = w0[k]; }); else if (d.model === 'dague') o.short = true;
    if (m[1] === 'melee') { o.range = d.range; o.arc = m[4]; } else if (m[1] === 'bow' || m[1] === 'staff') o.speed = Math.max(16, d.range / 0.9); else if (m[1] === 'boomerang') { o.range = d.range; o.speed = 22; } else { o.speed = clamp(d.range, 9, 24); o.radius = 4; }
    if (m[1] === 'staff') o.mana = d.mana == null ? 10 : d.mana; if (d.effect) o.effect = d.effect; const s = speDe(d, d.color); if (s) o.special = s; return o;
  };
  /* la forme et les gestes d'une arme dépendent de son nom dans le jeu : le temps du calcul, elle porte le nom de son modèle */
  const sousNom = (w, f) => { if (!w || !w.crea) return f(); const n = w.name; w.name = w.look; try { return f(); } finally { w.name = n; } };
  /* les quatre lames partagent un même dessin : on l'étire et on le courbe pour qu'on les reconnaisse */
  const LAMES = {dague: [1, 0.62, 0], katana: [0.62, 1.2, 0.07], sabre: [1.25, 1, 0.2]}, lame = (g, m) => {
    const l = LAMES[m]; if (!l) return; g.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), v = V3(0, 0, 0);
    g.traverse(o => {
      if (!o.isMesh || !o.geometry.attributes.position) return; const loc = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), ret = loc.clone().invert(), geo = o.geometry.clone(), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(loc); if (v.y > 0.25) { const h = v.y - 0.25; v.x = v.x * l[0] + l[2] * h * h; v.y = 0.25 + h * l[1]; } v.applyMatrix4(ret); p.setXYZ(i, v.x, v.y, v.z); }
      p.needsUpdate = true; geo.computeBoundingBox(); geo.computeBoundingSphere(); o.geometry = geo;
    });
  };
  const mw0 = makeWeaponMesh; makeWeaponMesh = function (id) {
    const w = WEAPONS[id]; if (!w || !w.crea) return mw0.apply(this, arguments); const d = w.crea.data, w0 = AT.vraieArme(d), vraie = () => { const p = Object.getOwnPropertyDescriptor(w0, 'color'); Object.defineProperty(w0, 'color', {value: d.color, enumerable: true, configurable: true, writable: true}); try { return mw0(d.like); } finally { if (p) Object.defineProperty(w0, 'color', p); else delete w0.color; } };
    const out = w0 ? (d.color === w0.color ? mw0(d.like) : vraie()) : sousNom(w, () => mw0(id)), g = out.children[0]; if (!g) return out; if (!w0) lame(g, d.model); if (d.scale && d.scale !== 1) g.scale.multiplyScalar(d.scale);
    if (d.color2 != null) { const j = mesh(new THREE.OctahedronGeometry(0.075, 0), d.color2, {basic: true}); j.scale.y = 1.4; j.position.set(0, 0.24, 0.07); g.add(j); const b = mesh(new THREE.TorusGeometry(0.07, 0.022, 6, 14), d.color2); b.position.y = 0.17; b.rotation.x = Math.PI / 2; g.add(b); }
    if (d.glow) { const h = glowSprite(d.color2 == null ? d.color : d.color2, 1.1); h.position.y = w.type === 'staff' ? 2.1 : 0.6; h.material.opacity = 0.45; g.add(h); } return out;
  };
  const as0 = atkStyle; atkStyle = function (w) { return sousNom(w, () => as0.apply(this, arguments)); };
  const ra0 = releaseAttack; releaseAttack = function (id, w) { return sousNom(w, () => ra0.apply(this, arguments)); };

  /* ================= les monstres ================= */
  AT.FORMES = {blob: '🫧 Boule de gelée', quad: '🐺 Quatre pattes', humanoid: '🧍 Debout, comme toi', dragon: '🐉 Dragon', dino: '🦖 Dinosaure', bird: '🦅 Oiseau', beetle: '🪲 Insecte', scorpion: '🦂 Scorpion', worm: '🪱 Ver géant', octo: '🐙 Pieuvre', jelly: '🪼 Méduse', fish: '🐟 Poisson', ray: '🛸 Raie volante', frog: '🐸 Grenouille', mush: '🍄 Champignon', tree: '🌳 Arbre vivant', ghost: '👻 Fantôme', twister: '🌪️ Tornade', spiky: '🦠 Boule à pics', cube: '📦 Cube'};
  AT.PEAUX = {'': 'Celle du corps', fur: '🦊 Poils', scales: '🐍 Écailles', chitin: '🪲 Carapace', rock: '🪨 Pierre', metal: '🤖 Métal', skin: '🐷 Peau lisse', bark: '🪵 Bois', cloth: '🧻 Tissu', feather: '🪶 Plumes', bone: '🦴 Os', gel: '🫧 Gelée', crystal: '💎 Cristal', ghost: '👻 Transparent', wet: '💧 Mouillé'};
  AT.PARTIES = {cornes: '😈 Cornes', licorne: '🦄 Corne de licorne', ailes: '🪽 Ailes', couronne: '👑 Couronne', pics: '🦔 Pics sur le dos', antennes: '🐜 Antennes', chapeau: '🎩 Chapeau', aura: '🌟 Aura'};
  const HAUT = {}; const hautDe = s => { if (!HAUT[s]) { const l = Object.values(ENEMIES).filter(e => e.shape === s && e.h && e.size).map(e => e.h / e.size).sort((a, b) => a - b); HAUT[s] = l.length ? l[l.length >> 1] : 2; } return HAUT[s]; };
  /* « like » : la vraie créature du jeu dont il prend le modèle 3D ; « simple » : la forme toute simple, avec sa peau. Sans rien (les premières créations) : la plus proche */
  const PROCHE = {blob: 'slime', quad: 'loup', humanoid: 'golem', dragon: 'dragon', dino: 'raptor', bird: 'perroquet', beetle: 'scarabee', scorpion: 'scorpion', worm: 'ver', octo: 'pieuvre', jelly: 'meduse', fish: 'requin', ray: 'raie', frog: 'grenouille', mush: 'champi', tree: 'ent', ghost: 'fantome', twister: 'tornade', spiky: 'virus', cube: 'slimepixel'};
  const PROCHE2 = {dragon_crystal: 'dragoncristal', dragon_metal: 'dragonmeca', dragon_rock: 'gargouille', quad_metal: 'chienmeca', quad_crystal: 'cerfastral', humanoid_metal: 'robot', humanoid_crystal: 'golemcristal', humanoid_bone: 'squelette', humanoid_cloth: 'momie', bird_metal: 'drone', bird_feather: 'phenix', beetle_metal: 'tank', scorpion_metal: 'araigneemeca', beetle_fur: 'coccinelle'};
  const vraiM = k => !!(k && ENEMIES[k] && !ENEMIES[k].crea && !ENEMIES[k].boss && !ENEMIES[k].baseDef);
  AT.modeleDe = d => (d.like === 'simple' ? null : [d.like, PROCHE2[d.shape + '_' + d.skin], PROCHE[d.shape]].find(vraiM) || null);
  AT.vrais = shape => Object.keys(ENEMIES).filter(k => vraiM(k) && ENEMIES[k].shape === shape).map(k => [k, ENEMIES[k].name]).sort((a, b) => a[1].localeCompare(b[1]));
  AT.accentDe = k => (ENEMIES[k] && ENEMIES[k].accent != null ? ENEMIES[k].accent : 0xffc933);
  AT.monstreDef = c => { const d = c.data, k = AT.modeleDe(d), b = k && ENEMIES[k], h = b ? (b.h || 2) / (b.size || 1) : hautDe(d.shape); return {name: c.name, shape: b ? b.shape : d.shape, color: d.color, accent: d.color2, size: d.size, hp: d.hp, dmg: d.dmg, speed: d.speed, h: +(h * d.size).toFixed(2), peau: b ? '' : d.skin || '', crea: c}; };
  /* on l'apprivoise comme les autres : la monture garde les pouvoirs de l'animal dont elle a le modèle */
  const monture = c => { const d = c.data, k = AT.modeleDe(d) || PROCHE[d.shape], m = MOUNTS[k] || MOUNTS.loup, s = (ENEMIES[k] || {}).size || 1; return Object.assign({}, m, {name: c.name, seat: +((m.seat || 1) * d.size / s).toFixed(2), crea: c}); };
  const sk0 = skinOf; skinOf = function (def) { return def && def.peau || sk0.apply(this, arguments); };
  /* le point le plus haut de la bête : c'est là que vont la couronne, les cornes… */
  /* un point d'un modèle, dans le monde ; avec un squelette, là où ses os l'emmènent (les poids de certains modèles vont jusqu'à 255 au lieu de 1) */
  const pointe = (m, i, v) => { if (!m.isSkinnedMesh) return v.fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.matrixWorld); const w = m.geometry.attributes.skinWeight; m.boneTransform(i, v); return v.applyMatrix4(m.matrixWorld).divideScalar(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) || 1); };
  const V = V3(0, 0, 0), sommet = g => { let t = null; const B3 = new THREE.Box3(); g.updateMatrixWorld(true); g.traverse(m => { if (!m.isMesh || !m.geometry || !m.geometry.attributes.position || m.isSprite) return; const p = m.geometry.attributes.position, pas = Math.max(1, Math.floor(p.count / 160)); for (let i = 0; i < p.count; i += pas) { pointe(m, i, V); B3.expandByPoint(V); if (!m.userData.trait && Math.abs(V.x) < 0.45 && (!t || V.y > t.y + 0.02)) t = {x: V.x, y: V.y, z: V.z, m}; } }); return t && {t, B3}; };
  AT.boite = g => { const q = sommet(g); return q ? q.B3 : new THREE.Box3().setFromObject(g); }; /* juste aussi pour les animaux qui ont un squelette */
  const cone = (r, h, c, n) => mesh(new THREE.ConeGeometry(r, h, n || 10), c), pose = (g, m, x, y, z, rx, rz) => { m.position.set(x, y, z); m.rotation.set(rx || 0, 0, rz || 0); g.add(m); return m; };
  const habille = (cr, def) => {
    const l = def.crea.data.parts || [], c2 = def.crea.data.color2, g = cr.g; if (!l.length) return cr; const pere = g.parent, s0 = g.scale.clone(), p0 = g.position.clone(), r0 = g.rotation.y; g.parent = null; g.scale.set(1, 1, 1); g.position.set(0, 0, 0); g.rotation.y = 0; const remet = () => { g.scale.copy(s0); g.position.copy(p0); g.rotation.y = r0; g.parent = pere; g.updateMatrixWorld(true); }, q = sommet(g); if (!q) { remet(); return cr; }
    const {t, B3} = q, larg = Math.max(0.6, Math.min(2.2, B3.max.x - B3.min.x)), k = clamp(larg * 0.42, 0.45, 0.85), tete = new THREE.Group(), dos = new THREE.Group(), long = B3.max.z - B3.min.z, anims = [];
    let y = 0; tete.position.set(0, t.y - 0.05, t.z);
    if (l.includes('chapeau')) { pose(tete, CYL(0.55 * k, 0.55 * k, 0.06, c2, 18), 0, 0.05, 0); pose(tete, CYL(0.32 * k, 0.34 * k, 0.55 * k, c2, 18), 0, 0.05 + 0.28 * k, 0); pose(tete, CYL(0.35 * k, 0.35 * k, 0.09 * k, 0xffffff, 18), 0, 0.05 + 0.1 * k, 0); y = 0.6 * k; }
    if (l.includes('couronne')) { pose(tete, CYL(0.36 * k, 0.32 * k, 0.2 * k, 0xffc933, 16), 0, y + 0.1 * k, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; pose(tete, cone(0.08 * k, 0.26 * k, 0xffc933, 6), Math.cos(a) * 0.31 * k, y + 0.3 * k, Math.sin(a) * 0.31 * k); pose(tete, mesh(new THREE.OctahedronGeometry(0.05 * k, 0), c2, {basic: true}), Math.cos(a + 0.5) * 0.36 * k, y + 0.1 * k, Math.sin(a + 0.5) * 0.36 * k); } }
    if (l.includes('cornes')) [-1, 1].forEach(s => { pose(tete, CYL(0.09 * k, 0.15 * k, 0.4 * k, 0xf0e2c4, 9), s * 0.36 * k, 0.08 * k, 0, 0, -s * 0.75); pose(tete, cone(0.09 * k, 0.55 * k, 0xe0cda4, 9), s * 0.56 * k, 0.45 * k, 0, 0, -s * 0.12); });
    if (l.includes('licorne')) { pose(tete, cone(0.11 * k, 1.1 * k, 0xffe9a8, 10), 0, 0.3 * k, 0.32 * k, 0.75); [0.15, 0.35, 0.55].forEach(u => pose(tete, mesh(new THREE.TorusGeometry(0.1 * k * (1 - u * 0.7), 0.016, 5, 12), c2), 0, 0.02 + u * 0.75 * k, (0.06 + u * 0.72) * k, 0.75 + Math.PI / 2)); }
    if (l.includes('antennes')) [-1, 1].forEach(s => { pose(tete, CYL(0.025 * k, 0.03 * k, 0.8 * k, 0x2a2233, 6), s * 0.2 * k, 0.32 * k, 0.05, 0.25, -s * 0.35); pose(tete, SPH(0.1 * k, c2, {basic: true}, 10, 8), s * 0.34 * k, 0.7 * k, 0.15 * k); });
    if (l.includes('pics')) { const dosY = new Array(7).fill(-1); g.traverse(m => { if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return; const n = m.geometry.attributes.position.count, pas = Math.max(1, Math.floor(n / 1500)); for (let i = 0; i < n; i += pas) { pointe(m, i, V); const u = Math.round(((B3.max.z - V.z) / long - 0.3) * 10); if (u >= 0 && u < 7 && Math.abs(V.x) < larg * 0.2) dosY[u] = Math.max(dosY[u], V.y); } }); dosY.forEach((h, i) => { if (h > B3.max.y * 0.25) pose(dos, cone(0.12 * k, 0.6 * k, c2, 7), 0, h + 0.2 * k, B3.max.z - long * (0.3 + i * 0.1), -0.45); }); }
    if (l.includes('ailes')) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(0.5, 0.95, 1.7, 1.05); sh.quadraticCurveTo(1.45, 0.55, 1.5, 0.1); sh.quadraticCurveTo(1.05, 0.3, 0.95, -0.25); sh.quadraticCurveTo(0.55, 0.1, 0.4, -0.35); sh.quadraticCurveTo(0.2, -0.05, 0, 0); const geo = new THREE.ShapeGeometry(sh, 8), y1 = B3.min.y + (B3.max.y - B3.min.y) * 0.62, zc = (B3.max.z + B3.min.z) / 2 - long * 0.12; const w = [-1, 1].map(s => { const p = new THREE.Group(), m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({color: c2, side: THREE.DoubleSide})); m.castShadow = true; m.scale.set(s * k * 1.7, k * 1.7, 1); p.position.set(s * 0.1, y1, zc); p.add(m); dos.add(p); return p; }); anims.push(tt => { const a = Math.sin(tt * 7) * 0.4; w[0].rotation.y = 0.45 + a; w[1].rotation.y = -0.45 - a; }); }
    if (l.includes('aura')) { const h = glowSprite(c2, Math.max(2.4, (B3.max.y - B3.min.y) * 1.8)); h.position.set(0, (B3.max.y + B3.min.y) / 2, 0); dos.add(h); anims.push(tt => { h.material.opacity = 0.34 + Math.sin(tt * 3) * 0.14; }); }
    g.add(dos); g.add(tete); g.updateMatrixWorld(true);
    /* elle suit la tête quand la bête bouge : l'os le plus proche, ou le morceau qui la porte */
    if (t.m.isSkinnedMesh) { let os = null, dm = 1e9; const c = V3(t.x, t.y, t.z), v = V3(0, 0, 0); t.m.skeleton.bones.forEach(b => { const d = b.getWorldPosition(v).distanceTo(c) - (/head|tete/i.test(b.name) ? 0.6 : 0); if (d < dm) { dm = d; os = b; } }); if (os) os.attach(tete); } else if (t.m.parent && t.m.parent !== g && t.m.parent.attach) t.m.parent.attach(tete);
    remet(); const a0 = cr.anim; cr.anim = function (tt) { const r = a0.apply(this, arguments); anims.forEach(f => f(tt)); return r; }; return cr;
  };
  const mc0 = makeCreature; makeCreature = function (def) { if (!def || !def.crea) return mc0.apply(this, arguments); 
    const d = def.crea.data, k = AT.modeleDe(d), b = k && ENEMIES[k], pare = cr => { try { habille(cr, def); } catch (e) { console.warn('atelier parties', e); } return cr; };
    if (!b) return pare(mc0(Object.assign({}, def, {name: '', baseDef: undefined, plainDragon: true, plainAnimal: true})));
    /* le vrai modèle, à ses couleurs : celles qu'on n'a pas changées restent exactement celles du jeu */
    const cr = mc0(Object.assign({}, b, {color: def.color, accent: def.accent === AT.accentDe(k) ? b.accent : def.accent, size: def.size, h: def.h, baseDef: b, name: b.name}, def.lowpoly ? {lowpoly: true} : {}));
    if (!(d.parts || []).length || !ANIMAL_MODELS[k]) return pare(cr);
    /* le modèle de certains animaux arrive un peu après : on attend qu'il soit là pour poser les cornes */
    const n0 = cr.g.children[0], a0 = cr.anim; let t0 = null; const attend = function () { if (t0 === null) t0 = performance.now(); const r = a0.apply(this, arguments); if (cr.g.children[0] !== n0 || performance.now() - t0 > 6000) { cr.anim = a0; pare(cr); fini = cr.anim; } return r; }; let fini = attend; const pret = GLTF.cache[ANIMAL_MODELS[k].f]; if (pret) return pare(cr); return {g: cr.g, get mats() { return cr.mats; }, anim: function () { return fini.apply(cr, arguments); }};
  };

  /* ---------- leur attaque spéciale : un cercle rouge prévient, puis ça tombe. On a une seconde pour en sortir ---------- */
  const ronds = [], rond = (x, z, r, c, t, fin) => { const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.86, r, 36), new THREE.MeshBasicMaterial({color: 0xff4a3a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false})), f = new THREE.Mesh(new THREE.CircleGeometry(r, 36), new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false})), g = new THREE.Group(); g.add(m, f); g.rotation.x = -Math.PI / 2; g.position.set(x, groundAt(x, z) + 0.12, z); worldGroup.add(g); ronds.push({g, f, t, t0: t, fin, w: worldGroup, x, z, r}); };
  HOOK.tick.push(dt => { for (let i = ronds.length - 1; i >= 0; i--) { const q = ronds[i]; q.t -= dt; q.f.scale.setScalar(Math.max(0.05, 1 - q.t / q.t0)); if (q.t > 0 && q.w === worldGroup) continue; if (q.g.parent) q.g.parent.remove(q.g); ronds.splice(i, 1); if (q.w === worldGroup) q.fin(q); } });
  const touche = (q, e, mult, plus) => { if (!e.dead && Math.hypot(player.pos.x - q.x, player.pos.z - q.z) < q.r + 0.3 && (player.jy || 0) < 2.2) { hurtPlayer(Math.max(1, Math.round(e.dmg * mult)), e); if (plus) plus(); } };
  AT.attaque = e => {
    const sp = e.def.crea.data.special, c = e.def.crea.data.color2, px = player.pos.x, pz = player.pos.z, ex = e.pos.x, ez = e.pos.z, a = Math.atan2(px - ex, pz - ez), nom = e.def.crea.data.spname; if (!sp) return; if (nom) dmgNum(e.pos, nom + ' !', '#ffe27a', (e.def.h || 2) + 1);
    const boum = (q, m, plus) => { spRing(q.x, q.z, q.r, c, 0.4); touche(q, e, m, plus); };
    if (sp === 'shock') rond(ex, ez, 5 + e.def.size, c, 1.1, q => { boum(q, 1.8); camShake = Math.max(camShake, 0.3); });
    else if (sp === 'charge') { const d = Math.min(12, Math.hypot(px - ex, pz - ez) + 3); for (let i = 1; i <= 3; i++) rond(ex + Math.sin(a) * d * i / 3, ez + Math.cos(a) * d * i / 3, 1.8 + e.def.size * 0.4, c, 0.8 + i * 0.12, q => { if (!e.dead) { e.pos.x = q.x; e.pos.z = q.z; puff(q.x, q.z, 0xe0d0b0); } touche(q, e, 1.6); }); }
    else if (sp === 'breath') for (let i = 1; i <= 4; i++) rond(ex + Math.sin(a) * i * 2.6, ez + Math.cos(a) * i * 2.6, 1 + i * 0.45, c, 0.8 + i * 0.12, q => { sparks(V3(q.x, 0.8, q.z), c, 14, 2); touche(q, e, 1.5); });
    else if (sp === 'volley') for (let i = 0; i < 6; i++) { const b = a + i / 6 * Math.PI * 2; rond(ex + Math.sin(b) * 5, ez + Math.cos(b) * 5, 1.7, c, 0.95, q => { sparks(V3(q.x, 0.8, q.z), c, 10, 2); touche(q, e, 1.4); }); }
    else if (sp === 'bolt') for (let i = 0; i < 4; i++) rond(px + (i ? Math.cos(i * 2.1) * 3.4 : 0), pz + (i ? Math.sin(i * 2.1) * 3.4 : 0), 1.7, c, 1 + i * 0.22, q => { const m = CYL(0.12, 0.3, 14, 0xffffff, 6, {basic: true}); m.position.set(q.x, 7, q.z); worldGroup.add(m); setTimeout(() => m.parent && m.parent.remove(m), 130); boum(q, 1.7); });
    else if (sp === 'pull') rond(ex, ez, 9, c, 1, q => { spRing(q.x, q.z, 9, c, 0.5, true); touche(q, e, 0.6, () => { player.kbv = V3(-Math.sin(a) * 24, 0, -Math.cos(a) * 24); }); });
    else if (sp === 'heal') { e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.18); updateEnemyLabel(e); spRing(ex, ez, 3, 0x7ee0a1, 0.6); dmgNum(e.pos, '💚', '#7ee0a1', (e.def.h || 2)); }
  };
  HOOK.enemyTick.push((e, dt) => { const c = e.def.crea; if (!c || !c.data.special || e.dead || !e.aggro || e.tame || e.hp <= 0) return; e.crT = (e.crT === undefined ? 2.5 : e.crT) - dt; if (e.crT > 0 || e.root > 0 || Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z) > 13 || S.hp <= 0) return; if (c.data.special === 'heal' && e.hp > e.maxHp * 0.7) { e.crT = 1; return; } e.crT = 5.5 + Math.random() * 2.5; AT.attaque(e); });

  /* ================= les quêtes et les marchands : deux fonctions de plus pour les personnages et les monstres ================= */
  const Q = () => K.data('creaQuetes', {}), rien = k => k && k !== 'or' && k !== 'niveau';
  const univL = () => AT.de('univers').filter(u => AT.de('arme').some(a => a.data.univ === u.id)).map(u => ['tout.' + u.id, `🌌 Toutes les armes de ${u.name}`]);
  AX.FN.vendre = ['🛒 Vendre quelque chose', [{l: 'Quoi ?', list: () => univL().concat(AX.gifts().filter(([k]) => rien(k)))}, {l: 'Prix (pas pour « Toutes les armes »)', list: () => [['100', '100 $'], ['1000', '1 000 $'], ['10000', '10 000 $'], ['100000', '100 000 $']], def: '1000', free: {min: 1, max: 100000000, unit: '$'}}]];
  AX.FN.quete = ['📜 Donner une quête de chasse', [{l: 'Quel monstre battre ?', list: () => AX.kinds(false)}, {l: 'Combien ?', list: () => [['3', '3'], ['5', '5'], ['10', '10'], ['25', '25']], def: '5', free: {min: 1, max: 500, unit: ''}}, {l: 'Récompense', list: () => AX.gifts()}, {l: 'Quantité', list: () => [['1', '1'], ['5', '5'], ['500', '500'], ['5000', '5 000']], def: '1', free: {min: 1, max: 10000000, unit: ''}}]];
  const MAXI = {egg: 9, niveau: 100, weapon: 20}, decode = (s, n) => { const [k0, key] = String(s || 'or').split('.'), kind = k0 === 'bois' || k0 === 'pierre' ? 'res' : k0 === 'niveau' ? 'level' : k0, what = key || (kind === 'res' ? k0 : kind === 'egg' ? 'origine' : kind), q = clamp(Math.round(+n || 1), 1, k0 === 'or' ? 1e7 : MAXI[k0] || 1000); return {or: k0 === 'or', kind, what, q, nom: k0 === 'or' ? fmt(q) + ' $' : k0 === 'niveau' ? `${q} niveau${q > 1 ? 'x' : ''}` : `${q} × ${mkName(kind, what, 1)}`}; };
  const donne = g => { if (g.or) S.gold += g.q; else mkGive(g.kind, g.what, 1, g.q); };
  AT.boutique = {nom: '', l: []};
  PANELS.crea_vente = {title: () => `🛒 ${AT.boutique.nom}`, html: () => `<small>Ton argent : <b>${fmt(Math.floor(S.gold))} $</b></small>` + AT.boutique.l.map((x, i) => { const w = x.kind === 'weapon' && WEAPONS[x.what]; return `<div class="item"><b>${esc(w ? w.name : mkName(x.kind, x.what, 1))}</b>${w ? `<div class="wtbig" style="height:90px">${wThumb(x.what, wIconSvg(x.what))}</div><small>${fmt(w.dmg)} dégâts${w.effect ? ' · ' + AT.EFFETS[w.effect] : ''}${w.special ? ' · ⭐ ' + esc(w.special.name) : ''}${w.crea && w.crea.data.desc ? '<br>' + esc(w.crea.data.desc) : ''}</small>` : ''}${row(btn('crea_achat', `Acheter · ${fmt(x.prix)} $`, ` data-k="${i}"${S.gold < x.prix ? ' disabled' : ''}`, 'green'))}</div>`; }).join('')};
  ACTS.crea_achat = b => { const x = AT.boutique.l[+b.dataset.k]; if (!x) return; if (S.gold < x.prix) { K.bad(`Il te faut ${fmt(x.prix)} $`); return; } S.gold -= x.prix; mkGive(x.kind, x.what, 1, 1); sfx('coin', 0.3); toast(`🛒 Acheté : ${mkName(x.kind, x.what, 1)}`, '#7ee0a1'); refreshHud(true); K.save(); renderPanel(); };
  const rf0 = AX.runFns; AX.runFns = function (o, data) {
    rf0.apply(this, arguments); const wait = (data.fns || []).some(f => f.k === 'parler') && (data.lines || []).length ? 1300 : 50;
    (data.fns || []).forEach(f => { const R = String(f.v || '').split(':');
      if (f.k === 'vendre') { const u = /^tout\.(\d+)$/.exec(R[0]), g = decode(R[0]), l = u ? AT.de('arme').filter(a => a.data.univ === +u[1]).map(a => ({kind: 'weapon', what: AT.cle(a), prix: Math.max(1, a.data.price)})) : [{kind: g.kind, what: g.what, prix: Math.max(1, Math.round(+R[1] || 1000))}]; setTimeout(() => { if (mgOpen || voyage || panelOpen) return; AT.boutique = {nom: o.name, l}; if (l.length) openPanel('crea_vente'); }, wait); }
      if (f.k === 'quete') { const id = o.id + '|' + f.v, q = Q()[id], n = Math.max(1, +R[1] || 5), cible = ENEMIES[R[0]], g = decode(R[2], R[3]); if (!cible) return;
        if (q && q.fini) { toast(`📜 ${o.name} : merci encore pour ton aide !`, '#c9bfff'); return; }
        if (!q) { Q()[id] = {k: R[0], n: 0, m: n, de: o.name}; toast(`📜 Quête de ${o.name} : bats ${n} × ${cible.name}. Récompense : ${g.nom}`, '#ffe27a'); sfx('level', 0.2); }
        else if (q.n >= n) { q.fini = 1; donne(g); toast(`🎉 Quête réussie ! ${o.name} te donne : ${g.nom}`, '#ffd84a'); sfx('chest', 0.3); } else toast(`📜 ${o.name} : encore ${n - q.n} × ${cible.name}`, '#ffe27a'); suivi(); K.save(); } });
  };
  const suivi = () => { const l = Object.values(Q()).filter(q => !q.fini && ENEMIES[q.k]).slice(-2); K.hud('creaQ', l.map(q => q.n >= q.m ? `📜 Retourne voir ${esc(q.de)}` : `📜 ${esc(ENEMIES[q.k].name)} : ${q.n} / ${q.m}`).join('<br>'), '#ffe27a'); };
  HOOK.kill.push(e => {
    let vu = false; Object.values(Q()).forEach(q => { if (!q.fini && q.k === e.kind && q.n < q.m) { q.n++; vu = true; if (q.n === q.m) toast(`📜 C’est fait ! Retourne voir ${q.de}`, '#7ee0a1'); } }); if (vu) suivi();
    const c = e.def.crea; if (!c || e.tame) return; const d = c.data; if (d.gold) { S.gold += d.gold; dmgNum(e.pos, `+${fmt(d.gold)} $`, '#ffd84a', 3.4); }
    if (d.item && Math.random() * 100 < d.item.pct) { mkGive(d.item.kind, d.item.key, 1, d.item.qty); toast(`🎁 ${c.name} a laissé : ${d.item.qty} × ${mkName(d.item.kind, d.item.key, 1)}`, '#ffd84a'); sfx('item', 0.2); }
  });
  HOOK.world.push(() => setTimeout(() => { if (S && running) suivi(); }, 1200));

  /* ================= la liste, reçue du serveur ================= */
  const CLE = 'arcane_atelier', mystere = (k, n) => ({id: +n, kind: {a: 'arme', m: 'monstre', o: 'minerai'}[k], name: {a: 'Arme mystérieuse', m: 'Monstre mystérieux', o: 'Minerai mystérieux'}[k], gone: true, data: {type: 'melee', model: 'epee', color: 0x9aa0ad, dmg: 10, range: 2.8, cd: 0.5, price: 40, scale: 1, shape: 'blob', color2: 0xffffff, size: 1, hp: 30, speed: 2}});
  const pose1 = c => { const k = AT.cle(c); if (c.kind === 'arme') { cache(WEAPONS, k, AT.armeDef(c)); if (typeof WTHUMB !== 'undefined') delete WTHUMB.cache[k]; } else if (c.kind === 'monstre') { cache(ENEMIES, k, AT.monstreDef(c)); cache(MOUNTS, k, monture(c)); } else if (c.kind === 'minerai') { cache(ORES, k, {name: c.name, color: c.data.color, crea: c}, ORES[k] && Object.keys(ORES).includes(k)); cache(ORE_PRICE, k, c.data.price, Object.keys(ORES).includes(k)); } };
  /* une arme qu'on ne connaît pas encore (liste pas encore reçue) garde sa place dans le sac : elle ne disparaît jamais */
  const reserve = t => { String(t).replace(RX, (m, k, n) => { if (!({a: WEAPONS, m: ENEMIES, o: ORES})[k][m]) pose1(mystere(k, n)); return m; }); };
  AT.reserve = reserve; MOUNT_RESOLVERS.push(t => { if (/^crea_m\d+$/.test(t)) reserve(t); }); const sg0 = startGame; startGame = function (u, save) { try { if (save) reserve(JSON.stringify(save)); } catch (e) { void e; } return sg0.apply(this, arguments); };
  const mg0 = mkGive; mkGive = function (kind, key) { reserve(key); return mg0.apply(this, arguments); }; const mn0 = mkName; mkName = function (kind, key) { reserve(key); return mn0.apply(this, arguments); };
  AT.set = l => {
    const vieux = new Map(AT.l.map(c => [c.id, JSON.stringify([c.name, c.data])])), change = new Set(l.filter(c => LETTRE[c.kind] && vieux.get(c.id) !== JSON.stringify([c.name, c.data])).map(AT.cle)), pub = new Set(AT.l.filter(c => c.public).map(c => c.id)); AT.l = l; l.filter(c => LETTRE[c.kind]).forEach(c => { if (change.has(AT.cle(c))) pose1(c); }); try { localStorage.setItem(CLE, JSON.stringify(l)); } catch (e) { void e; }
    if (S && running) { if (change.has(curWeaponId()) && !player.riding) equip(); else if (change.size) renderHotbar(); if (change.size) AX.refaire(t => change.has(t.data.base) || change.has(t.data.ore)); AT.refais(); const vu = K.data('univVus', {l: []}); l.filter(c => c.kind === 'univers' && c.public && !pub.has(c.id) && !vu.l.includes(c.id)).forEach(c => { vu.l.push(c.id); toast(`🌌 Nouvel univers : ${c.data.icon} ${esc(c.name)} ! Tape /univers pour y aller`, '#ffd84a'); sfx('level', 0.3); }); vu.l = vu.l.slice(-60); }
    if (/^(cr_|k2_univers|ax_home)/.test(String(panelOpen || '')) && panelOpen !== 'cr_ed') renderPanel();
  };
  try { const l = JSON.parse(localStorage.getItem(CLE) || '[]').filter(c => c && c.data && c.kind); AT.l = l; l.filter(c => LETTRE[c.kind]).forEach(pose1); } catch (e) { void e; }
  AT.load = async () => { let r; try { r = await api('GET', '/atelier'); } catch (e) { return; } if (r.ok && r.data && Array.isArray(r.data.list)) AT.set(r.data.list); };
  AX.on.push(st => { if (st.creations !== undefined && st.creations !== AT.sig && S && running) { AT.sig = st.creations; AT.load(); } });
  /* un minerai créé se voit dans le sac dès qu'on en a */
  let mt = 0; HOOK.tick.push(dt => { mt -= dt; if (mt > 0 || !S) return; mt = 1; AT.l.forEach(c => { if (c.kind !== 'minerai') return; const k = AT.cle(c), a = (S.ores[k] || 0) > 0; if (a !== Object.prototype.propertyIsEnumerable.call(ORES, k)) { cache(ORES, k, ORES[k], a); cache(ORE_PRICE, k, ORE_PRICE[k], a); } }); });
  /* dans les listes de choix des admins */
  const kd0 = AX.kinds; AX.kinds = b => (b ? [] : AT.de('monstre').map(c => [AT.cle(c), '✨ ' + c.name])).concat(kd0(b));
  const lo0 = AX.loots; AX.loots = () => { const l = lo0(); return l.slice(0, 1).concat(AT.de('arme').map(c => ['weapon:' + AT.cle(c), '✨ ⚔️ ' + c.name]), AT.de('minerai').map(c => ['ore:' + AT.cle(c), '✨ ⛏️ ' + c.name]), l.slice(1)); };
  AX.oresCrees = () => AT.de('minerai').map(c => [AT.cle(c), '✨ ' + c.name]);

  /* ================= les îles d'un univers : leur place dans la Grande Mer (leur place centrale et leurs portails : z301) ================= */
  AT.refais = () => {};
  const enMer = l => { M2.tout().forEach(o => { if (/^ile_a\d+$/.test(o.id) && !l.some(i => i.world === o.id && i.data.mer)) M2.retire(o.id); }); l.forEach(i => { const m = i.data.mer, o = M2.ile(i.world); if (m && WORLDS[i.world]) { const s = [m.x, m.z, i.data.size, i.data.relief, i.data.kind, i.data.ground, i.data.sand].join(); if (!o || o.sig !== s) { M2.ajoute(i.world, m.x, m.z); M2.ile(i.world).sig = s; } } }); };
  const is0 = AX.isles.set; AX.isles.set = l => { is0(l); enMer(l); AT.refais(); if (/^cr_/.test(String(panelOpen || ''))) renderPanel(); }; enMer(AX.isles.l);
  /* une place libre dans la mer : la même qu'avant si elle est encore bonne, sinon la plus proche, près de l'île principale de son univers */
  /* une côte découpée dépasse du rond de 34 m au plus (makeShape) */
  AT.rayon = (size, relief) => size + (relief ? Math.ceil(Math.min(34, size * 0.95)) : 0) + 2;
  AT.place = (size, relief, ile, u) => { const r = AT.rayon(size, relief), m = ile && ile.data.mer, w = ile && ile.world; if (m && M2.libre(m.x, m.z, r, w)) return m; const h = u && AT.maison(u), p = m || (h && h !== ile && h.data.mer), q = M2.cherche(r, w, p ? [p.x, p.z] : null); return q ? {x: q[0], z: q[1]} : null; };
  /* ================= pour les joueurs : la liste des univers ================= */
  PANELS.k2_univers = {title: () => '🌌 Les univers des admins', html: () => { const l = AT.de('univers').filter(u => u.public && AT.maison(u)); return l.map(u => { const h = AT.maison(u), c = '#' + u.data.color.toString(16).padStart(6, '0'); return `<div class="item" style="border-left:10px solid ${c}"><b>${esc(u.data.icon)} ${esc(u.name)}</b>${u.data.text ? `<small>${esc(u.data.text)}</small>` : ''}<small>${AT.iles(u.id).map(i => esc(i.name)).join(' · ')}</small>${row(btn('nx_isgo', '🚀 Y aller', ` data-k="${h.id}"`, 'green'))}</div>`; }).join('') || item('Aucun univers pour l’instant', 'Les admins en préparent peut-être un en secret…'); }};
  K.add({cmd: '/univers', alias: ['/lesunivers'], panel: 'k2_univers', cat: 'aventure', title: '🌌 Les univers des admins', desc: 'Va dans les univers créés par les admins : leurs îles, leurs monstres et leurs armes.'});
  K.tests.atelier = () => ({AT, ronds, Q});
})();
