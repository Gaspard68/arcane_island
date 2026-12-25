/* ===== 2.252 : beaux graphismes : éclat des lumières, ombres douces, rayons du soleil, eau vivante, nuits éclairées =====
   Normaux : aucun effet d'image (le plus fluide). Élevés : éclat des lumières et image plus nette ; sur téléphone, sans l'éclat (on peut le remettre).
   Ultra : en plus, ombres douces dans les coins, rayons du soleil et vraies lumières la nuit.
   Si l'appareil peine, « Réglage automatique » (z177) enlève les effets un par un. */
(() => {
  'use strict';
  
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;

  /* ---------- les réglages : gardés sur l'appareil, comme la qualité des graphismes ---------- */
  const KEY = 'arcane_effets', DEF = {eclat: !PHONE /* téléphone : à choisir dans /graphismes, pour garder un jeu fluide */, ombres: true, rayons: true, eau: true};
  let E = Object.assign({}, DEF);
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); Object.keys(DEF).forEach(k => { if (typeof v[k] === 'boolean') E[k] = v[k]; }); } catch (e) { void e; }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(E)); } catch (e) { void e; } };
  const lvl = () => (window.nxQualite ? window.nxQualite.lvl : 0), eco = () => !!(window.ECO98 && window.ECO98.on);
  const GL2 = renderer.capabilities.isWebGL2;
  let broken = false; /* une carte graphique qui refuse les effets : le jeu continue sans */
  /* ce qui est vraiment dessiné maintenant */
  const active = () => {
    const ok = GL2 && !broken && HQ() && !eco(), l = lvl();
    return {eclat: ok && E.eclat && l < (PHONE ? 1 : 2), ombres: ok && ULTRA() && E.ombres && l < 2, rayons: ok && ULTRA() && E.rayons && l < 1};
  };

  /* ---------- les passes d'image ---------- */
  const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null), qScene = new THREE.Scene(), qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.frustumCulled = false; qScene.add(quad); qScene.autoUpdate = false;
  const pass = (frag, u) => new THREE.ShaderMaterial({uniforms: u, vertexShader: VERT, fragmentShader: 'varying vec2 vUv;\n' + frag, depthTest: false, depthWrite: false, toneMapped: false});
  const T0 = () => ({value: null}), V2 = () => ({value: new THREE.Vector2()});
  /* 1. les parties lumineuses de l'image, en petit (les couleurs vives brillent plus que la neige ou les nuages) */
  const mBright = pass('uniform sampler2D t; uniform vec2 px; uniform float lo;\nvoid main(){ vec3 c = (texture2D(t, vUv + px * vec2(-1.0, -1.0)).rgb + texture2D(t, vUv + px * vec2(1.0, -1.0)).rgb + texture2D(t, vUv + px * vec2(-1.0, 1.0)).rgb + texture2D(t, vUv + px).rgb) * 0.25;\n float m = max(c.r, max(c.g, c.b)), s = (m - min(c.r, min(c.g, c.b))) / max(m, 0.001); gl_FragColor = vec4(c * smoothstep(lo, 1.0, m) * mix(0.45, 1.0, s), 1.0); }', {t: T0(), px: V2(), lo: {value: 0.8}});
  /* 2. le flou, dans un sens puis dans l'autre */
  const mBlur = pass('uniform sampler2D t; uniform vec2 d;\nvoid main(){ vec3 c = texture2D(t, vUv).rgb * 0.227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * 0.316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }', {t: T0(), d: V2()});
  /* 3. les ombres douces dans les coins et sous les objets, d'après la distance de chaque point */
  const DEPTH = 'uniform highp sampler2D dt; uniform vec2 nf;\nfloat lin(vec2 u){ float z = texture2D(dt, u).r * 2.0 - 1.0; return 2.0 * nf.x * nf.y / (nf.y + nf.x - z * (nf.y - nf.x)); }\n';
  const mAo = pass(DEPTH + 'uniform vec2 pr; uniform vec2 res;\nvec3 vp(vec2 u){ float z = lin(u); return vec3((u * 2.0 - 1.0) * pr * z, -z); }\n'
    + 'void main(){ vec3 p = vp(vUv); float z = -p.z; if (z > 90.0) { gl_FragColor = vec4(1.0); return; }\n vec2 e = 1.0 / res; vec3 r = vp(vUv + vec2(e.x, 0.0)), l = vp(vUv - vec2(e.x, 0.0)), t = vp(vUv + vec2(0.0, e.y)), b = vp(vUv - vec2(0.0, e.y));\n'
    + ' vec3 dx = abs(r.z - p.z) < abs(p.z - l.z) ? r - p : p - l, dy = abs(t.z - p.z) < abs(p.z - b.z) ? t - p : p - b, n = normalize(cross(dx, dy));\n'
    + ' float a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, R = 1.1, o = 0.0; vec2 sc = min(R / (pr * z * 2.0), vec2(0.12));\n'
    + ' for (int i = 0; i < 10; i++) { float k = (float(i) + 0.5) / 10.0, a = a0 + float(i) * 2.39996; vec3 v = vp(vUv + vec2(cos(a), sin(a)) * sc * sqrt(k)) - p; float d2 = dot(v, v); o += max(0.0, dot(n, v) - 0.03 - z * 0.0015) / (d2 + 0.05) * smoothstep(R * R * 1.6, 0.0, d2); }\n'
    + ' gl_FragColor = vec4(vec3(clamp(1.0 - o / 10.0 * 2.8, 0.0, 1.0)), 1.0); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0), smoothstep(45.0, 90.0, z)); }', {dt: T0(), nf: V2(), pr: V2(), res: V2()});
  const mAoBlur = pass(DEPTH + 'uniform sampler2D t; uniform vec2 px;\nvoid main(){ float z = lin(vUv), s = 0.0, w = 0.0; for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) { vec2 u = vUv + (vec2(float(i), float(j)) - 1.5) * px; float k = max(0.0001, 1.0 - abs(lin(u) - z) / (0.12 + z * 0.02)); s += texture2D(t, u).r * k; w += k; } gl_FragColor = vec4(vec3(s / w), 1.0); }', {dt: T0(), nf: V2(), t: T0(), px: V2()});
  /* 4. les rayons : la lumière du ciel étirée depuis le soleil */
  const mRays = pass('uniform sampler2D t; uniform highp sampler2D dt; uniform vec2 s; uniform float as;\nvoid main(){ vec2 d = (s - vUv) / 22.0, u = vUv; float a = 0.0, k = 1.0; for (int i = 0; i < 22; i++) { u += d; vec2 q = (u - s) * vec2(as, 1.0); float in1 = step(0.0, u.x) * step(u.x, 1.0) * step(0.0, u.y) * step(u.y, 1.0); a += step(0.99999, texture2D(dt, clamp(u, 0.0, 1.0)).r) * smoothstep(0.55, 0.0, length(q)) * k * in1; k *= 0.95; } gl_FragColor = vec4(vec3(a / 15.0), 1.0); }', {t: T0(), dt: T0(), s: V2(), as: {value: 1}});
  /* 5. l'image finale */
  const mOut = pass('uniform sampler2D t; uniform sampler2D b1; uniform sampler2D b2; uniform sampler2D ao; uniform sampler2D ry; uniform vec2 px; uniform vec4 fx; uniform vec3 rc; uniform float net;\n'
    + 'void main(){ vec3 c = texture2D(t, vUv).rgb; vec3 f = (texture2D(t, vUv + vec2(px.x, 0.0)).rgb + texture2D(t, vUv - vec2(px.x, 0.0)).rgb + texture2D(t, vUv + vec2(0.0, px.y)).rgb + texture2D(t, vUv - vec2(0.0, px.y)).rgb) * 0.25; c = clamp(c + (c - f) * net, 0.0, 1.0);\n'
    + ' if (fx.y > 0.0) c *= mix(vec3(0.2, 0.18, 0.32), vec3(1.0), mix(1.0, texture2D(ao, vUv).r, fx.y));\n'
    + ' if (fx.x > 0.0) { vec3 b = (texture2D(b1, vUv).rgb * 0.55 + texture2D(b2, vUv).rgb * 0.75) * fx.x; c = 1.0 - (1.0 - c) * (1.0 - clamp(b, 0.0, 1.0)); }\n'
    + ' if (fx.z > 0.0) c += rc * texture2D(ry, vUv).r * fx.z * (1.0 - c * 0.6);\n'
    + ' vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * fx.w; c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; gl_FragColor = vec4(c, texture2D(t, vUv).a); }', /* le dernier nombre : transparent à la place des tableaux nets (depNet) */
    {t: T0(), b1: T0(), b2: T0(), ao: T0(), ry: T0(), px: V2(), fx: {value: new THREE.Vector4()}, rc: {value: new THREE.Color(0xffe2a8)}, net: {value: 0.2}});

  let RT = null; const size = new THREE.Vector2(), sv = new THREE.Vector3(), sd = new THREE.Vector3();
  const small = (w, h) => new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), {depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter});
  const free = () => { if (!RT) return; Object.values(RT).forEach(o => { if (o && o.dispose) { if (o.depthTexture) o.depthTexture.dispose(); o.dispose(); } }); RT = null; };
  function targets(w, h, deep) {
    const k = w + 'x' + h + (deep ? 'u' : ''); if (RT && RT.k === k) return RT; free();
    const main = new THREE.WebGLMultisampleRenderTarget(w, h, {stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter}); main.samples = Math.min(renderer.capabilities.maxSamples || 4, !ULTRA() || lvl() > 0 || renderer.getPixelRatio() >= 1.75 ? 2 : 4);
    { /* 24 bits : sinon les chemins clignotent sur le sol */ main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); main.depthTexture.format = THREE.DepthFormat; }
    RT = {k, main, a1: small(w / 4, h / 4), a2: small(w / 4, h / 4), b1: small(w / 10, h / 10), b2: small(w / 10, h / 10)};
    if (deep) Object.assign(RT, {o1: small(w / 2, h / 2), o2: small(w / 2, h / 2), r1: small(w / 4, h / 4)});
    return RT;
  }
  const run = (draw0, m, to) => { quad.material = m; renderer.setRenderTarget(to); draw0.call(renderer, qScene, qCam); };
  const blur = (draw0, from, a, b, k) => { mBlur.uniforms.t.value = from.texture; mBlur.uniforms.d.value.set(k / a.width, 0); run(draw0, mBlur, b); mBlur.uniforms.t.value = b.texture; mBlur.uniforms.d.value.set(0, k / a.height); run(draw0, mBlur, a); };
  let infoR = null;
  function draw(sc, cam, draw0) {
    const A = active();
    if ((sc !== scene && sc !== vScene) || !cam.isPerspectiveCamera || !(A.eclat || A.ombres || A.rayons)) { draw0.call(renderer, sc, cam); return; }
    renderer.getDrawingBufferSize(size); const deep = A.ombres || A.rayons, R0 = targets(size.x, size.y, deep), clear = renderer.autoClear, sh = renderer.shadowMap.autoUpdate;
    try {
      renderer.setRenderTarget(R0.main); draw0.call(renderer, sc, cam); infoR = Object.assign({}, renderer.info.render); renderer.shadowMap.autoUpdate = false;
      const w = size.x, h = size.y, u = mOut.uniforms, dt = R0.main.depthTexture; u.t.value = R0.main.texture; u.px.value.set(1 / w, 1 / h); u.fx.value.set(0, 0, 0, 0.32);
      const night = sc === scene && HQ() && W && !W.interior ? nightAmount() : 0;
      if (A.eclat) {
        mBright.uniforms.t.value = R0.main.texture; mBright.uniforms.px.value.set(1 / w, 1 / h); mBright.uniforms.lo.value = 0.9 - night * 0.4; run(draw0, mBright, R0.a1);
        blur(draw0, R0.a1, R0.a1, R0.a2, 1); blur(draw0, R0.a1, R0.b1, R0.b2, 1.2); u.b1.value = R0.a1.texture; u.b2.value = R0.b1.texture; u.fx.value.x = 0.24 + night * 0.5;
      }
      if (A.ombres) {
        const tn = Math.tan(cam.fov * Math.PI / 360), q = mAo.uniforms; q.dt.value = dt; q.nf.value.set(cam.near, cam.far); q.pr.value.set(tn * cam.aspect, tn); q.res.value.set(R0.o1.width, R0.o1.height); run(draw0, mAo, R0.o1);
        const b = mAoBlur.uniforms; b.dt.value = dt; b.nf.value.set(cam.near, cam.far); b.t.value = R0.o1.texture; b.px.value.set(1 / R0.o1.width, 1 / R0.o1.height); run(draw0, mAoBlur, R0.o2); u.ao.value = R0.o2.texture; u.fx.value.y = 0.85;
      }
      if (A.rayons && sc === scene && W && !W.interior && skyDome.visible) {
        const force = skyMat.uniforms.glowAmt.value; sd.copy(skyMat.uniforms.sunDir.value); sv.copy(cam.position).addScaledVector(sd, 200).project(cam);
        const front = sd.dot(cam.getWorldDirection(new THREE.Vector3())); if (front > 0.05 && Math.abs(sv.x) < 1.6 && Math.abs(sv.y) < 1.8 && force > 0.05) { const q = mRays.uniforms; q.dt.value = dt; q.t.value = R0.main.texture; q.s.value.set(sv.x * 0.5 + 0.5, sv.y * 0.5 + 0.5); q.as.value = w / h; run(draw0, mRays, R0.r1); u.ry.value = R0.r1.texture; u.fx.value.z = Math.min(1, force * 1.3) * clamp(2.4 - Math.max(Math.abs(sv.x), Math.abs(sv.y)) * 1.2, 0, 1) * 0.42; }
      }
      run(draw0, mOut, null); Object.assign(renderer.info.render, {calls: infoR.calls, triangles: infoR.triangles});
    } catch (e) { broken = true; console.warn('effets', e); renderer.setRenderTarget(null); free(); draw0.call(renderer, sc, cam); } finally { renderer.setRenderTarget(null); renderer.autoClear = clear; renderer.shadowMap.autoUpdate = sh; }
  }
  GFXFX.draw = draw;
  /* la carte graphique refuse le grand dessin (rare, vieux téléphones) : on le voit une fois, au début, et on s'en passe */
  let checked = 0;
  HOOK.tick.push(() => { if (checked > 2 || !RT) return; if (++checked < 2) return; checked = 9; try { const gl = renderer.getContext(); renderer.setRenderTarget(RT.main); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { broken = true; free(); } renderer.setRenderTarget(null); } catch (e) { void e; } });
  const sg0 = setGfx; setGfx = function () { free(); const r = sg0.apply(this, arguments); lampSet(); return r; };

  /* ---------- l'eau : petites vagues qui brillent, reflet du ciel et écume qui arrive sur la plage ---------- */
  const WN = 'varying vec3 vWm; uniform float uWm; uniform vec3 uCiel;\nfloat wh(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }\nfloat wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1.0, 0.0)), f.x), mix(wh(i + vec2(0.0, 1.0)), wh(i + vec2(1.0, 1.0)), f.x), f.y); }\nfloat wr(vec2 p){ return wn(p * 0.9 + vec2(uWm * 0.5, uWm * 0.28)) + wn(p * 1.9 - vec2(uWm * 0.42, uWm * 0.6)) * 0.55; }\n';
  const uWm = {value: 0};
  HOOK.world.push(() => {
    const T = W && THEMES[W.theme]; if (!T || !HQ() || !E.eau || W.interior || !worldGroup) return;
    /* les vagues près de l'île, et la mer plate au loin (les mêmes reflets : pas de trait à l'horizon) */
    if (worldGroup.children.some(o => o.userData.isWaves)) worldGroup.children.filter(o => o.userData.isWaves || o.userData.isSea).forEach(o => vivante(o.material, T));
  });
  function vivante(m, T) {
    if (!m || !m.isMeshPhongMaterial) return;
    const prev = m.onBeforeCompile, ck = m.customProgramCacheKey, lave = !!T.lava, ul = ULTRA(), ciel = {value: skyMat.uniforms.bottom.value};
    m.flatShading = false; if (!lave) { m.shininess = ul ? 160 : 110; m.specular.set(0xcfe8ff); }
    m.onBeforeCompile = sh => {
      if (prev) prev(sh); sh.uniforms.uWm = uWm; sh.uniforms.uCiel = ciel;
      sh.vertexShader = 'varying vec3 vWm;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWm = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = WN + sh.fragmentShader;
      if (lave) { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ vec2 lp = vWm.xz * 0.16 + vec2(uWm * 0.03, uWm * 0.02); float l1 = wn(lp + wn(lp * 1.7 + uWm * 0.05) * 1.6), l2 = wn(lp * 3.1 - uWm * 0.04); float cr = smoothstep(0.34, 0.62, l1 * 0.7 + l2 * 0.3); diffuseColor.rgb *= mix(1.0, 0.16, cr); totalEmissiveRadiance = mix(vec3(1.0, 0.5, 0.12), vec3(0.24, 0.03, 0.01), cr); }'); return; }
      const nrm = 'float wx = 0.18 * 0.22 * cos(vWm.x * 0.18 + uWm * 1.4) + 0.09 * 0.15 * cos((vWm.x + vWm.z) * 0.09 + uWm * 0.7), wz = -0.21 * 0.2 * sin(vWm.z * 0.21 + uWm * 1.1) + 0.09 * 0.15 * cos((vWm.x + vWm.z) * 0.09 + uWm * 0.7); float wd = smoothstep(120.0, 12.0, length(vViewPosition)); float r0 = wr(vWm.xz), rx = wr(vWm.xz + vec2(0.3, 0.0)) - r0, rz = wr(vWm.xz + vec2(0.0, 0.3)) - r0; normal = normalize((viewMatrix * vec4(normalize(vec3(-wx * 1.6 - rx * ' + (ul ? '0.95' : '0.7') + ' * wd, 1.0, -wz * 1.6 - rz * ' + (ul ? '0.95' : '0.7') + ' * wd)), 0.0)).xyz);';
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + nrm)
        .replace('#include <tonemapping_fragment>', 'float fw = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uCiel, clamp(fw * ' + (ul ? '0.75' : '0.55') + ', 0.0, 0.75));\n#include <tonemapping_fragment>');
      if (/varying float vShore;/.test(sh.fragmentShader)) sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n').replace('diffuseColor.a = mix(0.42, diffuseColor.a, sw);', 'diffuseColor.a = mix(0.42, diffuseColor.a, sw);\nfloat fb = wn(vWm.xz * 1.6 + uWm * 0.2), fo = smoothstep(0.72, 0.95, sin(vShore * 34.0 + uWm * 1.1 + fb * 3.2)) * smoothstep(0.42, 0.0, vShore) * smoothstep(0.3, 0.62, fb); diffuseColor = mix(diffuseColor, vec4(1.0, 1.0, 1.0, 0.95), fo * 0.8);');
    };
    if (prev && prev.g7) m.onBeforeCompile.g7 = true; /* monde en gris (z18x) : déjà peint, ne pas repeindre */
    m.customProgramCacheKey = function () { return 'eau190' + (lave ? 'l' : 'e') + GFX + (ck ? ck.call(this) : ''); }; m.needsUpdate = true;
  }

  /* ---------- ultra : la nuit, les lampes, cristaux et portails éclairent vraiment autour d'eux ---------- */
  const lamps = []; let spots = [], spotT = 0;
  function lampSet() {
    const n = ULTRA() && !DUO_SLOT ? 4 : ULTRA() ? 2 : 0;
    while (lamps.length > n) scene.remove(lamps.pop()); while (lamps.length < n) { const l = new THREE.PointLight(0xffd9a0, 0, 15, 1.6); l.position.set(0, -500, 0); scene.add(l); lamps.push(l); }
  }
  const scan = () => { spots = []; if (!worldGroup) return; const p = new THREE.Vector3(); worldGroup.traverse(o => { if (o.isSprite && o.visible && o.material && o.material.map === glowTex && o.scale.x > 0.9 && o.scale.x < 12 && spots.length < 160) { o.getWorldPosition(p); spots.push({x: p.x, y: p.y, z: p.z, c: o.material.color, o}); } }); };
  function lampTick(dt) {
    if (!lamps.length) return; const n = W && !W.interior ? nightAmount() : 0;
    if (n < 0.05) { lamps.forEach(l => { l.intensity = 0; }); spots = []; spotT = 0; return; }
    spotT -= dt; if (spotT <= 0) { spotT = 2.5; scan(); spots = spots.filter(s => Math.hypot(s.x - player.pos.x, s.z - player.pos.z) > 3); const d = s => (s.x - player.pos.x) ** 2 + (s.z - player.pos.z) ** 2; spots.sort((a, b) => d(a) - d(b)); }
    /* la première suit le joueur (une petite lanterne), les autres vont aux lampes les plus proches */
    lamps[0].color.set(0xffcf8a); lamps[0].distance = 13; lamps[0].position.set(player.pos.x, (player.pos.y || 0) + 3.4, player.pos.z + 1.2); lamps[0].intensity = 0.75 * n;
    for (let i = 1; i < lamps.length; i++) { const l = lamps[i], s = spots[i - 1]; if (!s) { l.intensity *= 0.9; continue; } const same = l.userData.s === s.o; if (!same && l.intensity > 0.05) { l.intensity *= 0.8; continue; } l.userData.s = s.o; l.color.copy(s.c); l.position.set(s.x, s.y + 1.6, s.z); l.intensity += (1.15 * n - l.intensity) * 0.08; }
  }
  /* la nuit reste belle mais on voit où on marche */
  const nt0 = nightTick; nightTick = function (dt) { const r = nt0.apply(this, arguments); const n = HQ() && W && !W.interior && NIGHT.lastN > 0 ? NIGHT.lastN : 0; if (n > 0 && NIGHT.base) { hemi.intensity *= 1 + 0.55 * n; sun.intensity *= 1 + 0.35 * n; } return r; };

  /* ---------- ombres qui ne tremblent plus : la lumière avance d'un point d'ombre entier à la fois ---------- */
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), off = new THREE.Vector3();
  function snap() {
    const cam = sun.shadow.camera, t = (cam.right - cam.left) / sun.shadow.mapSize.x; Z.copy(sun.position).sub(sun.target.position); if (Z.lengthSq() < 1) return; Z.normalize(); X.set(0, 1, 0).cross(Z).normalize(); Y.copy(Z).cross(X);
    const a = sun.target.position.dot(X), b = sun.target.position.dot(Y); off.copy(X).multiplyScalar(Math.round(a / t) * t - a).addScaledVector(Y, Math.round(b / t) * t - b); sun.target.position.add(off); sun.position.add(off);
  }

  /* ---------- moins de travail, sans que ça se voie (surtout sur téléphone) ---------- */
  /* petits objets lointains : pas dessinés (ils sont dans la brume) ; les ombres sont refaites une image sur deux */
  let far = []; const fv = new THREE.Vector3(), box = new THREE.Box3(), sph = new THREE.Sphere();
  /* les tout petits morceaux (yeux, griffes, boutons) : pas d'ombre à eux, et pas dessinés de très loin, où ils font moins de deux points à l'écran */
  let farI = 0, farAt = 0;
  const farAdd = o => {
    if (!o || o.isInstancedMesh || o.isPoints || o.isLight || o.userData.noRelief || o === RELIEF) return; box.setFromObject(o); if (box.isEmpty()) return; box.getBoundingSphere(sph); if (!(sph.radius < 7)) return;
    const L = [], tiny = ULTRA() ? 0.13 : 0.2; o.traverse(m => { if (!m.isMesh && !m.isSprite) return; let r = 99; if (m.isMesh && !m.isSkinnedMesh && !m.isInstancedMesh && m.geometry) { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); r = m.geometry.boundingSphere.radius * m.matrixWorld.getMaxScaleOnAxis(); if (r < tiny) m.castShadow = false; } L.push({m, d: r > 0.02 && r < 0.3 ? r * 400 : 1e4, on: true}); });
    if (L.length) far.push({o, r: sph.radius, L});
  };
  const farBuild = () => { far = []; if (worldGroup) worldGroup.children.slice().forEach(farAdd); enemies.forEach(e => { if (e.g && e.g.parent !== worldGroup) farAdd(e.g); }); };
  function farTick() {
    if (!far.length) return; const n = Math.ceil(far.length / 12);
    for (let i = 0; i < n && far.length; i++) {
      farI = (farI + 1) % far.length; const q = far[farI]; if (!q.o.parent) { q.L.forEach(p => p.m.layers.enable(0)); far.splice(farI, 1); continue; }
      q.o.getWorldPosition(fv); const d = fv.distanceTo(camera.position), all = d < (PHONE || !HQ() ? 34 + q.r * 20 : 48 + q.r * 24);
      for (const p of q.L) { const on = all && d < p.d; if (on !== p.on) { p.on = on; if (on) p.m.layers.enable(0); else p.m.layers.disable(0); } }
    }
  }
  HOOK.spawn.push(e => { if (farAt <= 0 && e && e.g) farNew.push(e); }); const farNew = [];
  HOOK.world.push(() => { far = []; farAt = 40; spotT = 0; });
  /* si l'appareil peine : moins de brins d'herbe (ils sont posés au hasard, donc on en enlève partout) */
  let grass = null, gl0 = -1; HOOK.world.push(() => { grass = worldGroup ? worldGroup.children.find(o => o.userData.herbe) || null : null; gl0 = -1; });
  const grassTick = () => { const l = lvl(); if (!grass || l === gl0) return; gl0 = l; grass.count = Math.round(grass.userData.herbe * [1, 0.7, 0.45, 0.25][l]); };
  let half = false;
  HOOK.tick.push(dt => {
    uWm.value = time; grassPl.value.copy(player.pos); lampTick(dt); grassTick();
    if (farAt > 0 && --farAt === 0) { farNew.length = 0; farBuild(); } else if (farNew.length && !farAt) farAdd(farNew.pop().g); farTick();
    const want = lvl() < 3 && !eco(); if (want) { half = true; renderer.shadowMap.autoUpdate = false; if (frame % 2 === 0) renderer.shadowMap.needsUpdate = true; } else if (half) { half = false; if (lvl() < 3) renderer.shadowMap.autoUpdate = true; }
  });
  /* juste avant de dessiner : le soleil du ciel est du même côté que les ombres (ultra) */
  const up0 = GFXFX.draw; GFXFX.draw = function (sc, cam, d) { if (sc === scene) { if (W && ULTRA() && !W.interior) skyMat.uniforms.sunDir.value.copy(sun.position).sub(sun.target.position).normalize(); snap(); } up0(sc, cam, d); };
  /* ---------- la fenêtre Graphismes (/graphismes), aussi à la manette et dans chaque moitié à 2 joueurs ---------- */
  const NAMES = {ultra: () => 'Ultra (réalisme)', haute: () => 'Élevés', normal: () => 'Normaux', bas: () => 'Bas'};
  const INFO = {
    ultra: () => 'Le plus beau : ombres douces dans les coins, rayons du soleil, lampes et cristaux qui éclairent la nuit, herbe très dense. Pour un bon ordinateur.',
    haute: () => 'Beau et rapide : lumières qui brillent, eau avec reflets et écume, herbe dense, nuit et couchers de soleil. Sur téléphone, les effets les plus lourds sont enlevés au début, et tu peux les remettre.',
    normal: () => 'Fluide : arbres, rochers et sol détaillés, belles couleurs, sans effets d’image. Pour les téléphones et petits ordinateurs.',
    bas: () => 'Le plus léger, pour les vieux ordinateurs et téléphones : pas d’ombres, moins d’herbe, image un peu moins fine et décor lointain caché par la brume. Le jeu reste fluide.'
  };
  const FX = [['eclat', () => '✨ Lumières qui brillent', () => 'Élevés et Ultra'], ['eau', () => '🌊 Eau vivante', () => 'Élevés et Ultra'], ['ombres', () => '🌑 Ombres douces', () => 'Ultra'], ['rayons', () => '☀️ Rayons du soleil', () => 'Ultra']];
  PANELS.nx_gfx = {title: () => '🎨 Graphismes', html: () => {
    const AQ = window.nxQualite;
    let h = Object.keys(NAMES).map(q => `<div class="item"${GFX === q ? ' style="border-width:3px;background:#f0fff4"' : ''}><b>${NAMES[q]()}</b><small>${INFO[q]()}</small>${row(`<button class="btn ${GFX === q ? 'green' : 'alt'}" data-act="nx_gfxq" data-id="${q}" aria-pressed="${GFX === q}">${GFX === q ? '✅ Choisi' : 'Choisir'}</button>`)}</div>`).join('');
    h += `<div class="item"><b>Effets</b><small>Touche un effet pour l’enlever ou le remettre.</small>${row(FX.map(([k, n, w]) => `<button class="btn ${E[k] ? 'green' : 'alt'}" data-act="nx_gfxe" data-id="${k}" aria-pressed="${E[k]}">${E[k] ? '✅ ' : ''}${n()} (${w()})</button>`).join(''))}</div>`;
    if (AQ) h += `<div class="item"><b>Si le jeu rame</b><small>En quelques secondes, le réglage automatique enlève des effets et baisse un peu l’image. Il s’en souvient pour la prochaine fois, et remet tout quand le jeu va bien.</small>${row(`<button class="btn ${AQ.on ? 'green' : 'alt'}" data-act="nx_auto" aria-pressed="${AQ.on}">${AQ.on ? '✅ Réglage automatique' : 'Réglage automatique'}</button>`)}</div>`;
    if (DUO_SLOT) h += '<div class="item"><b>À 2 joueurs</b><small>Chaque moitié de l’écran a ses propres graphismes. En Ultra, les ombres et l’herbe sont un peu allégées, car l’ordinateur dessine deux jeux à la fois.</small></div>';
    return h;
  }};
  ACTS.nx_gfxq = b => { const q = b.dataset.id; if (!NAMES[q]) return; if (GFX !== q) setGfx(q); toast(`🎨 Graphismes : ${NAMES[q]()}`, '#7ee0a1'); renderPanel(); };
  ACTS.nx_gfxe = b => { const k = b.dataset.id; if (!(k in DEF)) return; E[k] = !E[k]; keep(); if (k === 'eau' && S && HQ()) buildWorld(worldId); renderPanel(); };
  CMDS['/graphismes'] = rest => { const q = {ultra: 'ultra', eleves: 'haute', eleve: 'haute', haute: 'haute', normaux: 'normal', normal: 'normal', bas: 'bas', basse: 'bas', leger: 'bas', tresbas: 'bas'}[norm(rest || '').replace(/[^a-z]/g, '')]; if (q) { setGfx(q); toast(`🎨 Graphismes : ${NAMES[q]()}`, '#7ee0a1'); } else openPanel('nx_gfx'); };
  CMDS['/graphisme'] = CMDS['/graphismes'];
  /* un raccourci dans Compte, à côté des trois boutons */
  const rp0 = renderPanel; renderPanel = function () { const r = rp0.apply(this, arguments); if (panelOpen === 'account') { const b = document.querySelector('#panelBody [data-act="gfx"]'), it = b && b.closest('.item'); if (it && !it.querySelector('[data-act="nx_gfxo"]')) it.insertAdjacentHTML('beforeend', row('<button class="btn alt" data-act="nx_gfxo">🎨 Choisir les effets</button>')); } return r; };
  ACTS.nx_gfxo = () => openPanel('nx_gfx');
  HELP_EXTRA.push('<div class="item"><b>🎨 Graphismes (/graphismes)</b><small>Quatre réglages : <b>Bas</b> (le plus léger, pour les vieux ordinateurs : sans ombres, moins d’herbe), <b>Normaux</b> (fluide, pour les téléphones), <b>Élevés</b> (lumières qui brillent, eau avec reflets et écume, nuit) et <b>Ultra</b> (en plus : ombres douces, rayons du soleil, lampes qui éclairent la nuit, herbe très dense). Dans la même fenêtre, tu peux enlever un effet ou laisser le jeu régler tout seul : s’il rame, il s’allège en quelques secondes et s’en souvient. À la manette : choisis l’action « Graphismes » dans /manette. À 2 joueurs, chaque moitié a son réglage.</small></div>');
  AIDE_EXTRA.push('🎨 Graphismes (/graphismes) : Bas, Normaux, Élevés ou Ultra, et les effets à garder');
  ACTIVITIES.push(['🎨 Graphismes', '/graphismes']);
  ACT_INFO['/graphismes'] = ['jeux', '🎨 Graphismes', 'Choisis entre Bas, Normaux, Élevés et Ultra, enlève les effets que tu ne veux pas, ou laisse le jeu régler tout seul.'];
  CMD_EXTRA.push(['Graphismes : qualité et effets', '/graphismes', false]);
  lampSet();
})();
