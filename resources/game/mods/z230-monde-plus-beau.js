/* ===== Liste 9 (étape 1) : portails qui montrent l'île, décor qui s'efface, volcans vivants, nuages doux, traces dans l'eau, lanterne de nuit ===== */
(() => {
  'use strict';
  const K = window.K2, V = THREE.Vector3, PI = Math.PI, hex = c => '#' + new THREE.Color(c).getHexString();
  const teinte = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString(), melange = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
  const lent = () => IS_TOUCH || !HQ();

  /* ================= 2. chaque portail montre l'île d'arrivée ================= */
  const IMG = new Map();
  /* petite peinture de l'île : ciel, mer, île et silhouettes selon son monde */
  function peinture(id) {
    if (IMG.has(id)) return IMG.get(id);
    const w = WORLDS[id] || {}, T = THEMES[w.theme] || {}, L = structLook(id), th = (w.theme || '') + ' ' + (T.fam || '') + ' ' + (w.uni || ''), c = document.createElement('canvas'); c.width = 384; c.height = 192;
    const x = c.getContext('2d'), r = rng(strHash('portail:' + id) % 2147483000 + 5), sky = T.sky || 0x9fdcff, espace = !!T.space, eau = !!T.water, lave = !!T.lava || /volcan|enfer/.test(th);
    const g = x.createLinearGradient(0, 0, 0, 130); g.addColorStop(0, teinte(sky, espace ? 1 : 0.82)); g.addColorStop(1, espace ? melange(sky, 0x7a4ad8, 0.35) : melange(sky, 0xffffff, 0.45)); x.fillStyle = g; x.fillRect(0, 0, 384, 192);
    const rond = (a, b, d, col) => { x.fillStyle = col; x.beginPath(); x.arc(a, b, d, 0, 7); x.fill(); }, tri = (a, b, l, h, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(a - l, b); x.lineTo(a, b - h); x.lineTo(a + l, b); x.fill(); };
    if (espace) { for (let i = 0; i < 90; i++) rond(r() * 384, r() * 150, 0.4 + r() * 1.3, `rgba(255,255,255,${0.4 + r() * 0.6})`); rond(290, 46, 22, melange(sky, 0xffc08a, 0.7)); x.strokeStyle = 'rgba(255,230,190,.8)'; x.lineWidth = 4; x.beginPath(); x.ellipse(290, 46, 36, 9, -0.3, 0, 7); x.stroke(); }
    else if (eau) { for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(255,255,255,.09)'; x.beginPath(); x.moveTo(40 + i * 60, 0); x.lineTo(60 + i * 60, 0); x.lineTo(20 + i * 60, 192); x.lineTo(-20 + i * 60, 192); x.fill(); } for (let i = 0; i < 26; i++) { x.strokeStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.arc(r() * 384, r() * 160, 1 + r() * 4, 0, 7); x.stroke(); } }
    else { rond(300, 42, 17, 'rgba(255,248,215,.95)'); rond(300, 42, 27, 'rgba(255,248,215,.3)'); for (let i = 0; i < 6; i++) { const a = r() * 384, b = 20 + r() * 50; for (let k = 0; k < 4; k++) rond(a + k * 11, b - (k % 2) * 5, 8 + r() * 5, 'rgba(255,255,255,.7)'); } }
    /* montagnes au loin, puis la mer, puis l'île */
    for (let i = 0; i < 8; i++) tri(i * 55 + r() * 20, 128, 40 + r() * 22, 28 + r() * 34, melange(L.rock, sky, 0.6));
    if (!espace && !eau) { x.fillStyle = hex(lave ? 0xd8481c : T.sea || 0x3aa8e6); x.fillRect(0, 126, 384, 66); x.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 30; i++) x.fillRect(r() * 384, 130 + r() * 58, 8 + r() * 18, 1.5); }
    x.fillStyle = hex(L.sand); x.beginPath(); x.ellipse(192, 170, 205, 40, 0, 0, 7); x.fill(); x.fillStyle = hex(L.grass); x.beginPath(); x.ellipse(192, 164, 185, 34, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.14)'; x.beginPath(); x.ellipse(170, 150, 120, 12, 0, 0, 7); x.fill();
    const tronc = hex(L.wood[0]), bois2 = hex(L.wood[1]), F1 = hex(L.leaf), F2 = melange(L.leaf, 0xffffff, 0.22);
    const palmier = (a, b, s) => { x.strokeStyle = tronc; x.lineWidth = 4 * s; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + 4 * s, b - 20 * s, a + 10 * s, b - 38 * s); x.stroke(); for (let i = 0; i < 7; i++) { const q = -PI + i / 6 * PI; x.strokeStyle = i % 2 ? F1 : F2; x.lineWidth = 3.5 * s; x.beginPath(); x.moveTo(a + 10 * s, b - 38 * s); x.quadraticCurveTo(a + (10 + Math.cos(q) * 14) * s, b + (-46 + Math.sin(q) * 8) * s, a + (10 + Math.cos(q) * 22) * s, b + (-32 + Math.sin(q) * 6) * s); x.stroke(); } };
    const sapin = (a, b, s) => { x.fillStyle = tronc; x.fillRect(a - 2 * s, b - 8 * s, 4 * s, 8 * s); [0, 1, 2].forEach(i => tri(a, b - (6 + i * 11) * s, (15 - i * 4) * s, 19 * s, i % 2 ? F2 : F1)); };
    const boule = (a, b, s) => { x.fillStyle = tronc; x.fillRect(a - 2.5 * s, b - 20 * s, 5 * s, 20 * s); rond(a - 8 * s, b - 24 * s, 10 * s, F1); rond(a + 8 * s, b - 24 * s, 10 * s, F1); rond(a, b - 32 * s, 12 * s, F2); };
    const cactus = (a, b, s) => { x.strokeStyle = '#3f8a4a'; x.lineCap = 'round'; x.lineWidth = 7 * s; x.beginPath(); x.moveTo(a, b); x.lineTo(a, b - 32 * s); x.moveTo(a, b - 14 * s); x.lineTo(a - 11 * s, b - 14 * s); x.lineTo(a - 11 * s, b - 24 * s); x.moveTo(a, b - 18 * s); x.lineTo(a + 11 * s, b - 18 * s); x.lineTo(a + 11 * s, b - 29 * s); x.stroke(); x.lineCap = 'butt'; };
    const cristal = (a, b, s) => { x.fillStyle = melange(L.leaf, 0xbfe8ff, 0.6); x.beginPath(); x.moveTo(a - 6 * s, b); x.lineTo(a - 8 * s, b - 22 * s); x.lineTo(a, b - 36 * s); x.lineTo(a + 8 * s, b - 22 * s); x.lineTo(a + 6 * s, b); x.fill(); x.fillStyle = 'rgba(255,255,255,.45)'; x.beginPath(); x.moveTo(a, b); x.lineTo(a, b - 36 * s); x.lineTo(a + 8 * s, b - 22 * s); x.lineTo(a + 6 * s, b); x.fill(); };
    const bonbon = (a, b, s) => { x.fillStyle = '#fff'; x.fillRect(a - 2 * s, b - 28 * s, 4 * s, 28 * s); rond(a, b - 34 * s, 13 * s, F1); x.strokeStyle = '#fff'; x.lineWidth = 3 * s; x.beginPath(); for (let i = 0; i < 40; i++) x.lineTo(a + Math.cos(i * 0.4) * i * 0.28 * s, b - 34 * s + Math.sin(i * 0.4) * i * 0.28 * s); x.stroke(); };
    const tour = (a, b, s) => { x.fillStyle = bois2; x.fillRect(a - 9 * s, b - 44 * s, 18 * s, 44 * s); tri(a, b - 44 * s, 14 * s, 22 * s, tronc); x.fillStyle = '#ffe9a8'; x.fillRect(a - 3 * s, b - 34 * s, 6 * s, 9 * s); };
    const corail = (a, b, s) => { x.strokeStyle = ['#ff7a9a', '#ffb04a', '#c98aff'][Math.floor(r() * 3)]; x.lineCap = 'round'; x.lineWidth = 5 * s; x.beginPath(); for (const d of [-14, -5, 6, 15]) { x.moveTo(a, b); x.quadraticCurveTo(a + d * 0.4 * s, b - 15 * s, a + d * s, b - 30 * s); } x.stroke(); x.lineCap = 'butt'; };
    if (lave || /volcan|dino/.test(th)) { x.fillStyle = melange(L.rock, 0x3a2a26, 0.5); x.beginPath(); x.moveTo(110, 150); x.quadraticCurveTo(165, 120, 178, 66); x.lineTo(208, 66); x.quadraticCurveTo(222, 120, 278, 150); x.fill(); x.fillStyle = '#ff7a2a'; x.beginPath(); x.ellipse(193, 66, 15, 4, 0, 0, 7); x.fill(); x.strokeStyle = '#ff8a2a'; x.lineWidth = 5; x.beginPath(); x.moveTo(190, 66); x.quadraticCurveTo(182, 100, 196, 118); x.quadraticCurveTo(206, 134, 196, 150); x.stroke(); for (let i = 0; i < 6; i++) rond(196 + i * 8, 54 - i * 8, 7 + i * 2.5, 'rgba(80,66,66,.55)'); }
    if (/pyram|sablier|sable/.test(th)) { tri(200, 152, 62, 74, '#d8a860'); x.fillStyle = 'rgba(0,0,0,.16)'; x.beginPath(); x.moveTo(200, 78); x.lineTo(262, 152); x.lineTo(214, 152); x.fill(); }
    if (/olympe|celeste|arcane|ombre|fee|nippon|meca|info|western|ville/.test(th)) { tour(178, 150, 1); tour(206, 153, 1.35); tour(236, 150, 0.9); }
    const quoi = eau || /corail|abys/.test(th) ? corail : /desert|canyon|western|sable|pyram|tempete/.test(th) ? cactus : /glace|neige|cristal|cosmos|astral|lune|info/.test(th) || espace ? cristal : /sucre|sucette|guimauve|jouet|chocolat/.test(th) ? bonbon : /jungle|dino|pirate|plage|ile|base/.test(th) ? palmier : /foret|ombre|celeste|nuage/.test(th) ? sapin : boule;
    for (let i = 0; i < 9; i++) { const a = 30 + i * 41 + r() * 14, d = Math.abs(a - 192) / 190; quoi(a, 154 + r() * 14 - d * d * 4, 1 + r() * 0.6); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; IMG.set(id, t); return t;
  }
  /* le cadre change selon l'univers : pierre moussue, corail, sable et or, nuages, anneau de métal… */
  function cadre(g, id, ferme) {
    const w = WORLDS[id] || {}, T = THEMES[w.theme] || {}, L = structLook(id), f = (T.fam || '') + ' ' + (w.uni || '') + ' ' + (w.theme || ''), k = ferme ? 0.55 : 1, m = (c, o) => new THREE.MeshLambertMaterial(Object.assign({color: new THREE.Color(c).multiplyScalar(k)}, o));
    const G = new THREE.Group(); G.position.y = 2; g.add(G); const tour = (n, fn) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + PI / 2, e = fn(i, a); if (!e) continue; e.position.set(Math.cos(a) * 1.68, Math.sin(a) * 1.68, 0); G.add(e); } };
    const M1 = (geo, mat) => { const e = new THREE.Mesh(geo, mat); e.castShadow = true; return e; };
    if (T.space || /cosmos|info|meca/.test(f)) { const a = m(0xaab4c8), b = new THREE.MeshBasicMaterial({color: new THREE.Color(0x6ff0ff).multiplyScalar(k)}), G1 = new THREE.BoxGeometry(0.62, 0.42, 0.6), G2 = new THREE.BoxGeometry(0.16, 0.5, 0.64); tour(12, (i, q) => { const e = M1(i % 3 ? G1 : G2, i % 3 ? a : b); e.rotation.z = q + PI / 2; return e; }); }
    else if (T.water || /abys|corail/.test(f)) { const C = [m(0xff7a9a), m(0xffb04a), m(0xc98aff)], G1 = new THREE.SphereGeometry(0.3, 10, 8), G2 = new THREE.CylinderGeometry(0.06, 0.13, 0.7, 7); tour(16, (i, q) => { const e = M1(i % 2 ? G1 : G2, C[i % 3]); e.rotation.z = q - PI / 2; return e; }); }
    else if (T.lava || /enfer|volcan/.test(f)) { const a = m(0x3a2e2c), b = m(0x2a2020, {emissive: ferme ? 0 : 0xc83a10}), G1 = new THREE.DodecahedronGeometry(0.36, 0), G2 = new THREE.ConeGeometry(0.17, 0.72, 6); tour(16, (i, q) => { const e = M1(i % 2 ? G1 : G2, i % 2 ? a : b); e.rotation.z = q - PI / 2; return e; }); }
    else if (/sucre|sucette|guimauve|chocolat|jouet/.test(f)) { const C = [m(0xff6bb5), m(0xffffff), m(0xffc933), m(0x7ee0ff)], G1 = new THREE.SphereGeometry(0.3, 12, 9); tour(16, i => M1(G1, C[i % 4])); }
    else if (/celeste|nuage|olympe|aurore/.test(f)) { const a = m(0xffffff, {emissive: 0x8fa8c8, emissiveIntensity: 0.3 * k}), b = m(0xffc933), G1 = new THREE.SphereGeometry(0.42, 12, 9), G2 = new THREE.SphereGeometry(0.17, 10, 8); tour(18, i => { const e = M1(i % 3 ? G1 : G2, i % 3 ? a : b); e.scale.setScalar(i % 2 ? 0.8 : 1); return e; }); }
    else if (/desert|sable|canyon|pyram|western|tempete/.test(f)) { const a = m(0xd8a860), b = m(0xffc933), G1 = new THREE.BoxGeometry(0.66, 0.46, 0.56); tour(12, (i, q) => { const e = M1(G1, i % 4 ? a : b); e.rotation.z = q + PI / 2; return e; }); }
    else if (/glace|neige|cristal/.test(f)) { const a = m(0xbfe8ff, {emissive: 0x3a78b0, emissiveIntensity: 0.35 * k}), G1 = new THREE.ConeGeometry(0.2, 0.8, 5); tour(18, (i, q) => { const e = M1(G1, a); e.rotation.z = q - PI / 2; e.scale.setScalar(i % 2 ? 0.75 : 1.1); return e; }); }
    else { const a = m(L.rock), b = m(L.leaf), G1 = new THREE.DodecahedronGeometry(0.38, 1), G2 = new THREE.SphereGeometry(0.2, 8, 6); tour(16, (i, q) => { const e = M1(i % 4 === 2 ? G2 : G1, i % 4 === 2 ? b : a); e.rotation.set(q, q * 2, 0); return e; }); }
    if (ferme) { const c = m(0xffc933), b = new THREE.Group(); const corps = M1(new THREE.BoxGeometry(0.7, 0.55, 0.2), c), anse = M1(new THREE.TorusGeometry(0.22, 0.06, 8, 16, PI), m(0xd0d6e4)); corps.position.y = -0.15; anse.position.y = 0.12; b.add(corps, anse); b.position.z = 0.2; G.add(b); const b2 = b.clone(); b2.position.z = -0.2; G.add(b2); }
    G.children.forEach(e => { e.userData.noRelief = true; });
  }
  const mp0 = window.makePortal;
  window.makePortal = function (x, z, color, title, sub, target, locked) {
    const n = worldGroup.children.length, r = mp0.apply(this, arguments);
    try {
      const g = worldGroup.children[n]; if (!g || !WORLDS[target]) return r;
      const [, anneau, disc, tourb] = g.children; anneau.visible = false; tourb.visible = false; disc.visible = false;
      const t = peinture(target).clone(); t.needsUpdate = true; t.repeat.set(0.5, 1); t.wrapS = THREE.MirroredRepeatWrapping;
      /* l'image ondule un peu, comme vue à travers de l'eau, et glisse doucement : on dirait une fenêtre */
      const u = {t: {value: 0}}, m = new THREE.MeshBasicMaterial({map: t, side: THREE.DoubleSide, color: locked ? 0x6a6f80 : 0xffffff}); m.onBeforeCompile = s => { s.uniforms.ond230 = u.t; s.fragmentShader = 'uniform float ond230;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec2 q230 = vUv + vec2(sin(vUv.y * 26.0 + ond230 * 2.2), cos(vUv.x * 40.0 + ond230 * 1.7)) * 0.0045; vec4 texelColor = mapTexelToLinear(texture2D(map, q230)); diffuseColor *= texelColor;'); }; m.customProgramCacheKey = () => 'portail230';
      const vue = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), m); vue.position.y = 2; vue.userData.portail230 = target; g.add(vue);
      const halo = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.52, 40), new THREE.MeshBasicMaterial({color, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false})); halo.position.set(0, 2, 0.02); g.add(halo); const h2 = halo.clone(); h2.position.z = -0.02; g.add(h2);
      cadre(g, target, locked); const ph = x * 0.7 + z;
      animated.push(q => { u.t.value = q; t.offset.x = 0.25 + Math.sin(q * 0.12 + ph) * 0.24; halo.material.opacity = (locked ? 0.15 : 0.4) + Math.sin(q * 3 + ph) * 0.1; });
    } catch (e) { console.warn('portail', target, e); }
    return r;
  };

  /* ================= 3. ce qui cache le joueur devient transparent ================= */
  const EF = {t: 0, wg: null, b: new WeakMap(), L: new Map(), n: 0}, bx = new THREE.Box3(), rayon = new THREE.Ray(), but = new V(), pt = new V(), sz = new V();
  const exclu = o => { const u = o.userData; return !o.visible || u.isSea || u.isWaves || u.isHuman || u.npcName || u.lot35 || u.trace230 || u.garde230 || o.isLight || o.isSprite || o.isPoints || o.isInstancedMesh || o.isMesh && u.noRelief; };
  function boite(o) {
    let q = EF.b.get(o); if (q && q.x === o.position.x && q.z === o.position.z) return q.b; if (EF.n <= 0) return null; EF.n--;
    q = {x: o.position.x, z: o.position.z, b: null}; EF.b.set(o, q); let simple = false; o.traverse(m => { if (m.isMesh && !m.isInstancedMesh) simple = true; }); if (!simple) return null;
    bx.setFromObject(o); bx.getSize(sz); if (isFinite(sz.x) && sz.y > 1.6 && sz.x < 26 && sz.z < 26 && sz.x + sz.z > 0.8) q.b = bx.clone(); return q.b;
  }
  function voile(o) {
    const M = new Map(), P = []; o.traverse(m => { if (!m.isMesh || m.isInstancedMesh || !m.material || Array.isArray(m.material) || m.material.isShaderMaterial) return; const a = m.material; let c = M.get(a); if (!c) { c = a.clone(); c.onBeforeCompile = a.onBeforeCompile; c.customProgramCacheKey = a.customProgramCacheKey; c.transparent = true; c.userData = Object.assign({}, a.userData, {voile230: 1}); M.set(a, c); } P.push({m, a, c}); });
    return {P, M, k: 1, but: 0.2};
  }
  const rendre = e => { e.P.forEach(q => { if (q.m.material === q.c) q.m.material = q.a; }); e.M.forEach(c => c.dispose()); };
  function chercher() {
    const vus = new Set(); EF.n = 90; P.g.getWorldPosition(but); but.y += 1.4; pt.copy(but).sub(camera.position); const d = pt.length(); if (d < 2) return vus; rayon.origin.copy(camera.position); rayon.direction.copy(pt).normalize();
    for (const o of worldGroup.children) { if (exclu(o)) continue; const b = boite(o); if (!b) continue; if (b.containsPoint(camera.position) || rayon.intersectBox(b, pt) && pt.distanceTo(camera.position) < d - 0.9 && b.max.y > but.y + 0.2) vus.add(o); }
    enemies.forEach(e => vus.delete(e.g)); if (typeof mountObj !== 'undefined' && mountObj) vus.delete(mountObj.g); return vus;
  }
  function effacer(dt) {
    if (EF.wg !== worldGroup) { EF.L.forEach(rendre); EF.L.clear(); EF.wg = worldGroup; }
    EF.t -= dt; if (EF.t <= 0) { EF.t = 0.15; const vus = running && !voyage && !fpv && W && player ? chercher() : new Set(); vus.forEach(o => { if (!EF.L.has(o) && EF.L.size < 24) EF.L.set(o, voile(o)); }); EF.L.forEach((e, o) => { e.but = vus.has(o) ? 0.2 : 1; }); }
    EF.L.forEach((e, o) => { e.k += (e.but - e.k) * Math.min(1, dt * 9); if (e.but === 1 && e.k > 0.97) { rendre(e); EF.L.delete(o); return; } e.P.forEach(q => { if (q.m.material === q.a) q.m.material = q.c; }); e.M.forEach((c, a) => { c.opacity = a.opacity * e.k; c.depthWrite = e.k > 0.85 && a.depthWrite; if (a.color && c.color) c.color.copy(a.color); }); });
  }

  /* ================= 4. des volcans vivants : vraie pente, cratère creux, coulées de lave et fumée ================= */
  const laveT = {value: 0}, laveMat = new THREE.ShaderMaterial({uniforms: {t: laveT}, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float t; varying vec2 v; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); } void main(){ vec2 p = vec2(v.x * 3.0, v.y * 9.0 + t * 0.5); float a = n(p) * 0.6 + n(p * 2.3 + 4.0) * 0.4; float bord = 1.0 - abs(v.x - 0.5) * 2.0; vec3 c = mix(vec3(0.55, 0.06, 0.02), vec3(1.0, 0.42, 0.06), smoothstep(0.25, 0.55, a)); c = mix(c, vec3(1.0, 0.88, 0.35), smoothstep(0.6, 0.85, a) * bord); gl_FragColor = vec4(c, smoothstep(0.0, 0.3 + a * 0.25, bord)); }'}); laveMat.userData.shared = true;
  function refaireVolcan(Vo) {
    const o = Vo.o, p = o.geometry && o.geometry.parameters; if (!p) return; const cone = p.radius != null, H = p.height, rh = cone ? p.radius * 0.17 : p.radiusTop, rb = cone ? p.radius : p.radiusBottom, r = rng(Math.round(Math.abs(o.position.x * 31 + o.position.z * 17)) + 11), a1 = r() * 6, a2 = r() * 6, seg = 48, rows = 18;
    /* profil : une pente douce en bas, raide en haut, puis le bord et le creux du cratère */
    const ray = (a, u) => { const k = rh + (rb - rh) * Math.pow(u, 1.45), bos = 1 + u * (1 - u) * 0.42 * Math.sin(a * 5 + a1) + 0.07 * Math.sin(a * 11 + u * 9 + a2) * Math.sqrt(u) + 0.04 * Math.sin(a * 19 + u * 21); return k * (u > 0.96 ? 1 + (bos - 1) * 0.6 : bos); };
    const haut = (a, u) => H / 2 - u * H + (1 - u) ** 6 * H * 0.05 * Math.sin(a * 3 + a2), Po = [], Co = [], I = [], c = new THREE.Color(), roche = o.material.color ? o.material.color.clone() : new THREE.Color(0x4a3a36);
    for (let j = -4; j <= rows; j++) for (let i = 0; i <= seg; i++) { const a = i / seg * PI * 2; let R1, y; if (j < 0) { const q = -j / 4; R1 = ray(a, 0) * (1 - q * 0.45); y = haut(a, 0) - q * H * 0.09; } else { R1 = ray(a, j / rows); y = haut(a, j / rows); } Po.push(Math.cos(a) * R1, y, Math.sin(a) * R1); const u = Math.max(0, j / rows); c.copy(roche).multiplyScalar(0.75 + 0.5 * u + 0.16 * Math.sin(a * 7 + u * 13 + a1)); if (j <= 1) c.lerp(new THREE.Color(0x8a2a14), j < 0 ? 0.6 : 0.3); Co.push(c.r, c.g, c.b); }
    for (let j = 0; j < rows + 4; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Po, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Co, 3)); g.setIndex(I); g.computeVertexNormals();
    o.geometry = g; o.material = new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide}); o.userData.garde230 = true;
    const lac = new THREE.Mesh(new THREE.CircleGeometry(rh * 0.85, 28).rotateX(-PI / 2), laveMat); lac.position.y = H / 2 - H * 0.055; o.add(lac);
    /* l'ancien disque plat du cratère est caché : le lac de lave le remplace */
    const top = o.position.y + H / 2; for (const q of worldGroup.children) if (q !== o && q.isMesh && q.geometry.type === 'CircleGeometry' && Math.hypot(q.position.x - o.position.x, q.position.z - o.position.z) < 1 && Math.abs(q.position.y - top) < 3) q.visible = false;
    /* coulées qui serpentent sur la pente */
    const nb = H > 20 ? 5 : 3; for (let k = 0; k < nb; k++) { const a0 = k / nb * PI * 2 + r() * 1.1, fin = 0.6 + r() * 0.38, P2 = [], U2 = [], I2 = [], n = 26; for (let j = 0; j <= n; j++) { const u = j / n * fin, a = a0 + Math.sin(u * 9 + k * 2) * 0.1, w = (0.1 + 0.05 * Math.sin(u * 14 + k)) * (1 - u * 0.55); for (const s of [-1, 1]) { const b = a + s * w * (1 + 1.2 * (1 - u)), R1 = ray(b, u) + H * 0.012; P2.push(Math.cos(b) * R1, haut(b, u) + H * 0.012, Math.sin(b) * R1); U2.push(s < 0 ? 0 : 1, 1 - j / n); } } for (let j = 0; j < n; j++) { const b = j * 2; I2.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U2, 2)); q.setIndex(I2); const m = new THREE.Mesh(q, laveMat); m.material.side = THREE.DoubleSide; o.add(m); }
    const lu = glowSprite(0xff6a1a, rh * 4.5); lu.position.y = H / 2 + rh * 0.3; o.add(lu);
    /* fumée douce, tout le temps */
    const F = []; for (let i = 0, nf = lent() ? 5 : 10; i < nf; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({alphaMap: doux(), color: 0x6a5f5e, transparent: true, depthWrite: false, fog: true})); o.add(m); F.push({m, p: i / nf, x: r() - 0.5, z: r() - 0.5}); }
    animated.push(t => { const e = WX.eruptA || 0; F.forEach(f => { const u = (t * 0.07 * (1 + e) + f.p) % 1; f.m.position.set(f.x * rh + u * u * rh * 3.2, H / 2 + u * rh * 6.5, f.z * rh); f.m.scale.setScalar(rh * (1.1 + u * 3.6)); f.m.material.opacity = (0.5 + e * 0.35) * Math.min(1, u * 6) * (1 - u); }); lu.material.opacity = 0.55 + Math.sin(t * 2.3) * 0.12 + e * 0.3; });
  }
  let douxT = null; function doux() { if (douxT) return douxT; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = rng(91); x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 26; i++) { const a = r() * 6.3, d = r() * 34, q = 16 + r() * 16, X = 64 + Math.cos(a) * d, Y = 64 + Math.sin(a) * d, g = x.createRadialGradient(X, Y, 0, X, Y, q); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } return (douxT = new THREE.CanvasTexture(c)); }

  /* ================= 5. des nuages doux : les bords se fondent dans le ciel ================= */
  const NU = new THREE.MeshLambertMaterial({color: 0xffffff, emissive: 0xb8c8dc, emissiveIntensity: 0.38, transparent: true, depthWrite: false}); NU.userData.shared = true; NU.customProgramCacheKey = () => 'nuage230';
  NU.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vN230; varying vec3 vP230;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vN230 = normalize(normalMatrix * normal); vP230 = (modelViewMatrix * vec4(position, 1.0)).xyz;'); s.fragmentShader = 'varying vec3 vN230; varying vec3 vP230;\n' + s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n float b230 = abs(dot(normalize(vN230), normalize(-vP230))); gl_FragColor.a *= smoothstep(0.0, 0.95, b230) * 0.85;'); };
  const NG = {}; const formeNuage = v => { if (NG[v]) return NG[v]; const r = rng(300 + v), P1 = [], N1 = [], I = []; for (let k = 0; k < 13; k++) { const u = k / 12 * 2 - 1, q = (1 - u * u) * 0.75 + 0.42 + r() * 0.2, g = new THREE.SphereGeometry(q, 14, 10), p = g.attributes.position, n = g.attributes.normal, o = P1.length / 3, x = u * 2.3, y = (r() - 0.35) * 0.55 * (1 - Math.abs(u)), z = (r() - 0.5) * 1.3; for (let i = 0; i < p.count; i++) { const yy = p.getY(i); P1.push(p.getX(i) + x, (yy < 0 ? yy * 0.45 : yy) + y, p.getZ(i) + z); N1.push(n.getX(i), n.getY(i), n.getZ(i)); } for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + o); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P1, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N1, 3)); g.setIndex(I); g.userData.shared = true; return (NG[v] = g); };
  if (window.K3D && window.K3D.D) window.K3D.D.nuage = (g, p) => { const m = new THREE.Mesh(formeNuage(Math.floor(p.s * 10) % 3), NU); m.scale.setScalar(p.s); m.userData.nuage230 = 1; g.add(m); };

  /* les nuages du ciel et ceux qui flottent autour des îles célestes, au lieu de galets blancs */
  HOOK.world.push(() => {
    const c = WX.cloudMat; if (c && !c.userData.doux230) { c.userData.doux230 = 1; c.transparent = true; c.depthWrite = false; if (c.emissive.getHex() === 0x6a7080) c.emissive.setHex(0x98a4b8); c.onBeforeCompile = NU.onBeforeCompile; c.customProgramCacheKey = NU.customProgramCacheKey; }
    for (const g of worldGroup.children) { const L = g.children; if (!g.isGroup || L.length !== 4 || !L.every(m => m.isMesh && m.geometry.type === 'SphereGeometry' && m.geometry.parameters.widthSegments === 8 && m.material.color && m.material.color.getHex() >= 0xf0f0f0)) continue; const k = L[0].geometry.parameters.radius, m = new THREE.Mesh(formeNuage(Math.floor(k * 10) % 3), NU); m.scale.setScalar(k * 0.95); m.userData.nuage230 = 1; L.forEach(q => { q.visible = false; }); g.add(m); }
  });

  /* ================= 6. vagues et écume derrière les nageurs, radeaux, montures et bateaux ================= */
  const TR = {L: [], q: new Map(), wg: null}, MAXT = () => (lent() ? 26 : 60); let vagT = null;
  function vagueTex() { if (vagT) return vagT; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 3; i++) { x.strokeStyle = `rgba(255,255,255,${0.95 - i * 0.28})`; x.lineWidth = 9 - i * 2.5; x.lineCap = 'round'; x.beginPath(); x.arc(64, 78, 48 - i * 15, PI * 1.1, PI * 1.9); x.stroke(); } const r = rng(8); for (let i = 0; i < 46; i++) { const a = PI * (1.05 + r() * 0.9), d = 38 + r() * 18; x.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.5})`; x.beginPath(); x.arc(64 + Math.cos(a) * d, 78 + Math.sin(a) * d, 1 + r() * 3, 0, 7); x.fill(); } return (vagT = new THREE.CanvasTexture(c)); }
  const plan = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2); plan.userData.shared = true;
  function trace(x, z, a, k) { let e = TR.L.find(q => q.t >= q.d); if (!e) { if (TR.L.length >= MAXT()) return; const m = new THREE.Mesh(plan, new THREE.MeshBasicMaterial({alphaMap: vagueTex(), transparent: true, depthWrite: false})); m.userData.trace230 = m.userData.noRelief = true; m.renderOrder = 3; worldGroup.add(m); e = {m}; TR.L.push(e); } e.t = 0; e.d = 1.7 + k * 0.4; e.k = k; e.m.position.set(x, -0.62, z); e.m.rotation.y = a; e.m.visible = true; }
  function suivre(cle, x, z, y, gros) { let q = TR.q.get(cle); if (!q) TR.q.set(cle, q = {x, z}); q.vu = 1; const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); if (d > 12 || !inSea(x, z) || y > 0.4 || y < -2.6) { q.x = x; q.z = z; return; } if (d < 1.1 + gros * 0.35) return; q.x = x; q.z = z; trace(x, z, Math.atan2(dx, dz) + PI, gros); }
  function sillages(dt) {
    if (TR.wg !== worldGroup) { TR.L = []; TR.q.clear(); TR.wg = worldGroup; } const T = W && THEMES[W.theme]; if (!T || T.space || T.water || W.interior || voyage) return;
    TR.q.forEach(q => { q.vu = 0; }); suivre('moi', player.pos.x, player.pos.z, player.jy || 0, player.riding ? 1.5 : player.swim ? 1 : 1.8); MP.remotes.forEach((r, id) => { if (r.root) suivre(id, r.root.position.x, r.root.position.z, r.root.position.y, 1); }); TR.q.forEach((q, k) => { if (!q.vu) TR.q.delete(k); });
    for (const e of TR.L) { if (e.t >= e.d) continue; e.t += dt; const u = Math.min(1, e.t / e.d); e.m.scale.set((2.4 + u * 5) * e.k, 1, (2.2 + u * 2) * e.k); e.m.material.opacity = 0.95 * (1 - u) * Math.min(1, u * 8); if (u >= 1) e.m.visible = false; }
  }
  /* pendant la traversée : un grand V d'écume derrière le bateau */
  const vv0 = window.vVehicle; if (vv0) window.vVehicle = function (kind) { const v = vv0.apply(this, arguments); try { if (kind === 'sub' || kind === 'air' || kind === 'space') return v; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const m = new THREE.Mesh(plan, new THREE.MeshBasicMaterial({alphaMap: doux(), transparent: true, depthWrite: false, opacity: 0.85 * (1 - i / 9)})); m.position.set(2.2 - i * 1.25, 0.12, s * (0.7 + i * 0.42)); m.scale.set(2.2 + i * 0.25, 1, 0.9 + i * 0.2); m.renderOrder = 3; v.h.add(m); } } catch (e) { console.warn('sillage', e); } return v; };

  /* ================= 7. une petite lanterne éclaire autour de toi la nuit ================= */
  const LU = () => K.data('lum230', {v: 2}), NOMS = [__t('éteinte'), __t('douce'), __t('normale'), __t('forte')], FORCE = [0, 0.55, 1, 1.7], lamp = new THREE.PointLight(0xffd9a0, 0, 26, 1.4); scene.add(lamp);
  const boule = glowSprite(0xffd9a0, 0.9); boule.visible = false; scene.add(boule);
  function lanterne(dt) { const v = S ? LU().v : 0, T = W && THEMES[W.theme] || {}, n = !W || voyage || W.interior && W.interior !== 'mine' ? 0 : W.interior === 'mine' || T.dim ? 0.8 : T.space ? 0 : nightAmount(), but2 = FORCE[v] * n * 1.25; lamp.intensity += (but2 - lamp.intensity) * Math.min(1, dt * 3); if (lamp.intensity < 0.004) lamp.intensity = 0; const y = P.g.position.y, q = player.rot || 0; lamp.position.set(player.pos.x + Math.sin(q) * 1.2, y + 3.6, player.pos.z + Math.cos(q) * 1.2); boule.visible = lamp.intensity > 0.05 && !fpv; if (boule.visible) { boule.position.set(player.pos.x - Math.cos(q) * 1.1, y + 2.9 + Math.sin(time * 2) * 0.12, player.pos.z + Math.sin(q) * 1.1); boule.material.opacity = Math.min(1, lamp.intensity); } }
  const regler = v => { LU().v = v; K.save && K.save(); toast('🏮 ' + __tt`Lanterne : ${NOMS[v]}`, '#ffd9a0'); };
  ACTS.lum230 = b => { regler(Math.max(0, Math.min(3, +b.dataset.v || 0))); renderPanel(); };
  PANELS.lum230 = {title: () => '🏮 ' + __t('Ma lanterne de nuit'), html: () => K.item(__t('Une petite lumière te suit la nuit'), __t('Elle s’allume toute seule quand le soleil se couche, et dans la mine. Choisis sa force.')) + K.row(NOMS.map((n, i) => K.btn('lum230', n, `data-v="${i}" aria-pressed="${LU().v === i}"`, LU().v === i ? 'green' : 'alt')).join(''))};
  K.add({cmd: '/malanterne', alias: ['/lumierenuit'], cat: 'reglages', title: '🏮 ' + __t('Ma lanterne de nuit'), desc: __t('règle la petite lumière qui te suit la nuit'), help: __t('une petite lanterne éclaire autour de toi dès que la nuit tombe. Choisis : éteinte, douce, normale ou forte.'), panel: 'lum230'});

  HOOK.tick.push(dt => {
    try { effacer(dt); } catch (e) { console.warn('décor effacé', e); EF.L.forEach(rendre); EF.L.clear(); }
    try { sillages(dt); lanterne(dt); laveT.value = time % 1000; for (const Vo of VOLCANOS) if (!Vo.v230) { Vo.v230 = 1; refaireVolcan(Vo); } } catch (e) { console.warn('monde plus beau', e); }
  });
  K.tests = K.tests || {}; K.tests.monde230 = () => ({efface: EF.L.size, traces: TR.L.filter(e => e.t < e.d).length, lampe: lamp.intensity, peinture, refaireVolcan, nuage: NU});
})();
