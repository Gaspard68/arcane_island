/* ===== Améliorations : menus rangés, beauté réglée toute seule, ciel et mer, visages vivants, gestes d'attaque, fin des mini-jeux ===== */
(() => {
  'use strict';
  const K = window.K2, {item, btn, row} = K, $id = id => document.getElementById(id);
  const css = document.createElement('style'); document.head.appendChild(css);

  /* ================= 1. moins de boutons : cinq menus et les boutons choisis ================= */
  const MB = $id('menuBtns'), PC = 'body.m177:not(.touch):not(.calm90):not(.simple134):not(.duo137)';
  const pins = () => { const d = K.data('menu', {}); if (!Array.isArray(d.pins)) d.pins = ['bag', 'quests', 'stable', 'bNotif129']; return d.pins; };
  const keyOf = b => b.dataset.open || b.id, plain = b => b.textContent.replace(/\d+\+?$/, '').trim();
  const homes = new Map(); let groups = [], pinBox = null;
  const wide = () => !document.body.matches('.touch,.calm90,.simple134,.duo137');
  const shut = () => groups.forEach(g => { g.el.classList.remove('open'); g.head.setAttribute('aria-expanded', 'false'); });
  /* la liste ouverte reste entière à l'écran, même si le menu a été déplacé tout à gauche ou plus bas */
  const garder = list => {
    list.style.translate = list.style.maxHeight = ''; if (!wide()) return; const r = list.getBoundingClientRect(), sc = r.width / list.offsetWidth || 1;
    if (r.left < 8) list.style.translate = Math.ceil((8 - r.left) / sc) + 'px 0'; if (r.bottom > innerHeight - 8) list.style.maxHeight = Math.max(120, Math.floor((innerHeight - 12 - r.top) / sc)) + 'px';
  };
  const setup = () => {
    if (!MB) return; document.body.classList.add('m177');
    if (!pinBox) {
      pinBox = document.createElement('div'); pinBox.id = 'pins177'; MB.prepend(pinBox);
      const adm = document.createElement('div'); adm.className = 'mgrp'; adm.id = 'adm177'; adm.innerHTML = '<b>Admin</b>'; MB.appendChild(adm);
      const dash = document.createElement('button'); dash.className = 'btn violet'; dash.id = 'bDash177'; dash.textContent = '🧭 Tableau de bord'; dash.onclick = () => runCommand('/admin'); adm.append(dash); const sp = $id('bSpawn'); if (sp) adm.append(sp);
      const cog = document.createElement('button'); cog.className = 'btn alt'; cog.id = 'bPins177'; cog.textContent = '📌 Choisir mes boutons'; cog.onclick = () => openPanel('nx_menu'); MB.querySelector('#logout').before(cog);
      MB.querySelectorAll('.mgrp').forEach(el => {
        const t = el.querySelector('b'), head = document.createElement('button'), list = document.createElement('div'); head.className = 'btn violet mcat177'; head.type = 'button'; head.textContent = t.textContent + ' ▾'; head.setAttribute('aria-expanded', 'false'); list.className = 'mlist177';
        Array.from(el.querySelectorAll('.btn')).forEach(b => list.appendChild(b)); el.append(head, list); const g = {el, head, list, name: t.textContent}; groups.push(g);
        head.addEventListener('click', ev => { ev.stopPropagation(); const on = !el.classList.contains('open'); shut(); el.classList.toggle('open', on); head.setAttribute('aria-expanded', String(on)); if (on) { garder(list); const b = Array.from(list.children).find(x => x.offsetParent); if (b && ev.detail === 0) b.focus(); } });
      });
      document.addEventListener('pointerdown', ev => { if (!ev.target.closest('.mgrp')) shut(); }, true);
      MB.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b && !b.classList.contains('mcat177')) shut(); });
      document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && groups.some(g => g.el.classList.contains('open'))) { ev.stopImmediatePropagation(); shut(); } }, true);
    }
    place();
  };
  /* les boutons choisis sortent de leur menu sur ordinateur ; ailleurs, chacun reprend sa place */
  const place = () => {
    if (!pinBox) return; const want = wide() ? pins() : [];
    Array.from(pinBox.children).forEach(b => { if (!want.includes(keyOf(b))) { const h = homes.get(b); if (h) h.list.insertBefore(b, h.next && h.next.parentNode === h.list ? h.next : null); } });
    want.forEach(k => { const b = Array.from(MB.querySelectorAll('.mlist177 .btn')).find(x => keyOf(x) === k); if (b) { homes.set(b, {list: b.parentNode, next: b.nextSibling}); pinBox.appendChild(b); } });
    pinBox.classList.toggle('trois', pinBox.children.length > 4); MB.classList.toggle('adm177on', IS_ADMIN);
    $id('adm177').style.display = IS_ADMIN ? '' : 'none';
  };
  css.textContent = `#pins177{display:none}.mcat177{display:none!important}.mlist177{display:contents}
/* des lignes de même largeur, bien alignées : 5 ou 6 boutons choisis sur deux lignes de trois, puis tous les menus sur une seule ligne */
${PC} #menuBtns{width:min(430px,calc((100vw - 24px) / var(--bz96,1)));max-width:none;box-sizing:border-box;align-items:flex-start}${PC} #menuBtns.adm177on{width:min(470px,calc((100vw - 24px) / var(--bz96,1)))}
${PC} #pins177{display:flex;gap:6px;flex-wrap:wrap;width:100%}${PC} #pins177.trois{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}${PC} #pins177 .btn{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}
${PC} #menuBtns .mgrp{display:block;position:relative;flex:1 1 auto}${PC} .mcat177{display:block!important;width:100%;white-space:nowrap}
${PC} .mlist177{display:none;position:absolute;right:0;top:calc(100% + 6px);z-index:46;flex-direction:column;gap:6px;width:max-content;max-width:280px;max-height:calc(100vh - 150px);overflow:auto;padding:10px;background:#fff;border:3px solid var(--ink);border-radius:14px;box-shadow:0 4px 0 var(--ink)}
${PC} .mgrp.open .mlist177{display:flex}${PC} .mlist177 .btn{width:100%;text-align:left;font-size:14px;min-height:38px}${PC} #menuBtns .mlist177 [data-open="activites"]{display:block}
${PC} #topr:has(.mgrp.open){z-index:45}`;
  PANELS.nx_menu = {title: () => '📌 Choisir mes boutons', html: () => {
    const all = Array.from(MB.querySelectorAll('.mlist177 .btn,#pins177 .btn')).filter(b => b.id !== 'bPins177' && b.id !== 'logout' && (b.id !== 'bSpawn' && b.id !== 'bDash177' || IS_ADMIN)), p = pins();
    return item('Tes boutons toujours visibles', 'Sur ordinateur, touche les boutons que tu veux garder en haut à droite (6 au plus). Les autres sont rangés dans les menus.') + row(all.map(b => btn('nx_pin', (p.includes(keyOf(b)) ? '✅ ' : '') + esc(plain(b)), ` data-k="${esc(keyOf(b))}" aria-pressed="${p.includes(keyOf(b))}"`, p.includes(keyOf(b)) ? 'green' : 'alt')).join('')) + row(btn('nx_pin0', '↩️ Remettre comme au début', '', 'alt'));
  }};
  ACTS.nx_pin = b => { const p = pins(), k = b.dataset.k, i = p.indexOf(k); if (i >= 0) p.splice(i, 1); else if (p.length >= 6) { K.bad('6 boutons au plus : enlèves-en un d’abord'); return; } else p.push(k); place(); K.save(); renderPanel(); };
  ACTS.nx_pin0 = () => { K.data('menu', {}).pins = null; pins(); place(); K.save(); renderPanel(); };
  K.add ? K.add({cmd: '/menus', run: () => openPanel('nx_menu'), cat: 'reglages', title: '📌 Choisir mes boutons', desc: 'Garde tes boutons préférés en haut de l’écran, les autres sont rangés dans les menus'}) : (CMDS['/menus'] = () => openPanel('nx_menu'));
  HOOK.start.push(() => setTimeout(setup, 60)); let wasWide = null; HOOK.tick.push(() => { if (!pinBox || frame % 30) return; const w = wide(); if (w !== wasWide) { wasWide = w; shut(); place(); } });

  /* ================= 4. beauté réglée toute seule ================= */
  const AQ = window.nxQualite = {on: true, lvl: 0, n: 0, t: 0, good: 0, wait: 12, tried: 0, stop: 0};
  try { AQ.on = localStorage.getItem('arcane_auto_beaute') !== '0'; } catch (e) { void e; }
  const RATIO = [1, 0.82, 0.68, 0.55];
  const apply = () => {
    const base = pxRatio(); renderer.setPixelRatio(Math.max(0.6, base * RATIO[AQ.lvl])); resize();
    const sz = Math.min(shadowSize(), AQ.lvl >= 2 ? 1024 : 4096); if (sun.shadow.mapSize.x !== sz) { sun.shadow.mapSize.set(sz, sz); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    renderer.shadowMap.autoUpdate = AQ.lvl < 3;
  };
  const setLvl = l => { AQ.lvl = clamp(l, 0, 3); apply(); };
  /* le niveau trouvé est gardé pour cette qualité : au prochain lancement, le jeu commence déjà fluide */
  const KL = 'arcane_auto_niveau', keepL = () => { try { localStorage.setItem(KL, GFX + ':' + AQ.lvl); } catch (e) { void e; } };
  const fresh = () => { AQ.stop = 0; AQ.good = 0; AQ.from = null; AQ.skip = 1; AQ.wait = 12; AQ.n = AQ.t = 0; };
  const g0 = setGfx; setGfx = function (q) { AQ.lvl = 0; fresh(); renderer.shadowMap.autoUpdate = true; const r = g0.apply(this, arguments); keepL(); return r; };
  HOOK.start.push(() => { fresh(); try { const [q, l] = (localStorage.getItem(KL) || '').split(':'); if (AQ.on && q === GFX && +l > 0) setLvl(+l); } catch (e) { void e; } });
  addEventListener('resize', () => { if (Math.abs(renderer.getPixelRatio() - Math.max(0.6, pxRatio() * RATIO[AQ.lvl])) > 0.02) apply(); });
  let lastQ = 0;
  HOOK.tick.push(() => {
    const now = performance.now(), d = now - lastQ; lastQ = now; if (AQ.lvl === 3 && frame % 3 === 0) renderer.shadowMap.needsUpdate = true;
    if (!AQ.on || document.hidden || d > 1000 || voyage) { AQ.n = AQ.t = 0; return; }
    AQ.n++; AQ.t += d; if (AQ.t < 2000) return; const fps = AQ.fps = AQ.n * 1000 / AQ.t; AQ.n = AQ.t = 0;
    if (AQ.skip > 0) { AQ.skip--; return; } /* juste après un changement, la carte graphique se prépare : on ne compte pas */
    if (AQ.stop > now) return;
    if (fps < 48 && AQ.lvl < 3) { if (AQ.up && now - AQ.up < 30000) AQ.wait = Math.min(300, AQ.wait * 2); if (!AQ.from) AQ.from = fps; AQ.good = 0; AQ.skip = 1; setLvl(AQ.lvl + (fps < 28 ? 2 : 1)); keepL(); return; }
    /* tout baissé, et rien n'a changé : ce n'est pas la faute de l'image, on remet presque tout */
    if (AQ.lvl === 3 && AQ.from && fps < AQ.from * 1.08) { AQ.from = null; AQ.stop = now + 120000; AQ.skip = 1; setLvl(1); keepL(); return; }
    if (fps >= 48) AQ.from = null;
    if (fps > 56 && AQ.lvl > 0) { AQ.good += 2; if (AQ.good >= AQ.wait) { AQ.good = 0; AQ.up = now; AQ.skip = 1; setLvl(AQ.lvl - 1); keepL(); } } else AQ.good = 0;
  });
  const rp0 = renderPanel; renderPanel = function () { const r = rp0.apply(this, arguments); if (panelOpen === 'account') { const b = document.querySelector('#panelBody [data-act="gfx"]'), it = b && b.closest('.item'); if (it && !it.querySelector('[data-act="nx_auto"]')) it.insertAdjacentHTML('beforeend', `<div class="row" style="flex-wrap:wrap;align-items:center;gap:8px"><button class="btn ${AQ.on ? 'green' : 'alt'}" data-act="nx_auto" aria-pressed="${AQ.on}">${AQ.on ? '✅ Réglage automatique' : 'Réglage automatique'}</button><small style="flex:1;min-width:160px">Si le jeu rame, il baisse un peu l’image et les ombres. S’il va bien, il les remonte.</small></div>`); } return r; };
  ACTS.nx_auto = () => { AQ.on = !AQ.on; try { localStorage.setItem('arcane_auto_beaute', AQ.on ? '1' : '0'); } catch (e) { void e; } if (!AQ.on) setLvl(0); AQ.stop = 0; renderPanel(); };

  /* ================= 5. ciel et mer ================= */
  const skyU = {uT: {value: 0}, uCl: {value: 1}, uSet: {value: 0}};
  Object.assign(skyMat.uniforms, skyU);
  skyMat.fragmentShader = 'uniform float uT; uniform float uCl; uniform float uSet;\nfloat kh(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }\nfloat kn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(kh(i), kh(i + vec2(1.0, 0.0)), f.x), mix(kh(i + vec2(0.0, 1.0)), kh(i + vec2(1.0, 1.0)), f.x), f.y); }\nfloat kf(vec2 p){ return kn(p) * 0.55 + kn(p * 2.1 + 3.0) * 0.28 + kn(p * 4.3 + 9.0) * 0.17; }\n'
    + skyMat.fragmentShader.replace(/\}\s*$/, ' if (vP.y > 0.02) { vec2 q = vP.xz / (vP.y + 0.18) * 1.6 + vec2(uT * 0.012, uT * 0.005); float a = kf(q), b = kf(q + sunDir.xz * 0.16), k = smoothstep(0.5, 0.72, a) * smoothstep(0.02, 0.2, vP.y) * uCl; vec3 cl = mix(vec3(0.72, 0.77, 0.88), vec3(1.0), clamp(0.55 + (a - b) * 3.2, 0.0, 1.0)); cl = mix(cl, cl * vec3(1.0, 0.72, 0.6), uSet); gl_FragColor.rgb = mix(gl_FragColor.rgb, cl, k * 0.85); } }');
  skyMat.needsUpdate = true;
  const ORANGE = new THREE.Color(0xff8a4c), PINK = new THREE.Color(0xe06a9a), GOLD = new THREE.Color(0xffa860);
  /* 0 en journée et la nuit, 1 au milieu du coucher (ou du lever) du soleil */
  const dusk = () => { const T = W && THEMES[W.theme]; if (!T || W.interior || T.space || T.water || T.dim || !HQ()) return 0; const n = nightAmount(); return n > 0 && n < 1 ? Math.sin(n * Math.PI) : 0; };
  const nt0 = nightTick; let wasK = 0;
  nightTick = function (dt) {
    const k = dusk(); if (wasK > 0 && k === 0) NIGHT.lastN = -1; wasK = k; const r = nt0.apply(this, arguments); skyU.uT.value = time;
    const T = W && THEMES[W.theme]; skyU.uCl.value = T && !T.space && !T.water && !sansCiel(worldId) ? (1 - (HQ() ? nightAmount() : 0) * 0.75) * (T.dim ? 0.4 : 1) : 0; skyU.uSet.value = k;
    if (k > 0) { const c = 1 - (WX.c ? WX.c.cov * 0.7 : 0), u = k * c; skyMat.uniforms.bottom.value.lerp(ORANGE, u * 0.8); skyMat.uniforms.top.value.lerp(PINK, u * 0.4); if (scene.background && scene.background.isColor) scene.background.lerp(ORANGE, u * 0.5); if (scene.fog) scene.fog.color.lerp(ORANGE, u * 0.45); sun.color.lerp(GOLD, u * 0.75); hemi.color.lerp(PINK, u * 0.22); }
    return r;
  };
  /* l'eau devient claire près de la plage : on voit le sable en dessous */
  HOOK.world.push(() => {
    const T = W && THEMES[W.theme]; if (!T || T.lava || T.space || T.water || T.sky2) return;
    const w = worldGroup.children.find(o => o.userData.isWaves); if (!w || !w.material.isMeshPhongMaterial) return;
    const p = w.geometry.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); a[i] = clamp((Math.hypot(x, z) - edgeAt(x, z) - 5) / 13, 0, 1); }
    w.geometry.setAttribute('shore', new THREE.BufferAttribute(a, 1)); const prev = w.material.onBeforeCompile, light = {value: new THREE.Color(T.sea).lerp(new THREE.Color(0x9ff5e6), 0.55)};
    w.material.onBeforeCompile = sh => { if (prev) prev(sh); sh.uniforms.uLight = light; sh.vertexShader = 'attribute float shore;\nvarying float vShore;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvShore = shore;').replace('vec3 transformed = vec3(position);', 'vShore = shore;\nvec3 transformed = vec3(position);'); sh.fragmentShader = 'uniform vec3 uLight;\nvarying float vShore;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat sw = smoothstep(0.0, 1.0, vShore);\ndiffuseColor.rgb = mix(uLight, diffuseColor.rgb, sw);\ndiffuseColor.a = mix(0.42, diffuseColor.a, sw);'); };
    w.material.customProgramCacheKey = () => 'mer177' + GFX; w.material.needsUpdate = true;
    /* le sable sous l'eau, qui s'enfonce vers le large */
    const n = 120, P = [], C = [], I = [], sand = new THREE.Color(T.sand), sea = new THREE.Color(T.sea).multiplyScalar(0.85);
    for (let i = 0; i <= n; i++) { const an = i / n * Math.PI * 2, cx = Math.cos(an), cz = Math.sin(an), e = edgeAt(cx * R, cz * R); [[3, 0], [9, 0.35], [17, 1]].forEach(([d, k]) => { P.push(cx * (e + d), -1.52 - k * 0.08, /* plus bas que le creux des vagues */ cz * (e + d)); const c = sand.clone().lerp(sea, k); C.push(c.r, c.g, c.b); }); if (i < n) for (let j = 0; j < 2; j++) { const o = i * 3 + j; I.push(o, o + 3, o + 1, o + 1, o + 3, o + 4); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide})); m.userData.noRelief = true; m.receiveShadow = true; worldGroup.add(m);
  });

  /* ================= 6. visages vivants ================= */
  const faces = new Set(), mouthMat = new THREE.MeshBasicMaterial({color: 0x7a2b2b}), mouthGeo = new THREE.BoxGeometry(1, 1, 0.03);
  const face = h => {
    if (!h || !h.head || !h.eyes || h.face) return h; const g = new THREE.Group(); g.position.set(0, -0.17, 0.368);
    const mk = (x, y, w, hh) => { const m = new THREE.Mesh(mouthGeo, mouthMat); m.position.set(x, y, 0); m.scale.set(w, hh, 1); g.add(m); return m; };
    h.face = {g, mid: mk(0, 0, 0.18, 0.045), l: mk(-0.11, 0.025, 0.05, 0.05), r: mk(0.11, 0.025, 0.05, 0.05), next: Math.random() * 4, blink: 0, mood: '', until: 0, on: false}; h.head.add(g); faces.add(h); return h;
  };
  const mh0 = makeHumanoid; makeHumanoid = function () { return face(mh0.apply(this, arguments)); }; face(P);
  const mood = window.nxHumeur = (h, m, s) => { if (h && h.face) { h.face.mood = m; h.face.until = time + (s || 1); } };
  const alive = h => { let o = h.g, i = 0; while (o && i++ < 12) { if (o === scene) return true; o = o.parent; } return false; };
  HOOK.world.push(() => setTimeout(() => faces.forEach(h => { if (h !== P && !alive(h)) faces.delete(h); }), 400));
  HOOK.tick.push(dt => {
    faces.forEach(h => {
      const f = h.face; f.next -= dt; if (f.blink > 0) { f.blink -= dt; if (f.blink <= 0) h.eyes.forEach(e => { e.scale.y = 1; }); } else if (f.next <= 0) { f.next = 1.8 + Math.random() * 4; f.blink = 0.13; h.eyes.forEach(e => { e.scale.y = 0.12; }); }
      const m = time < f.until ? f.mood : h === P && S && S.hp < maxHp() * 0.25 ? 'mal' : ''; if (m === f.now) return; f.now = m;
      const up = m === 'mal' ? -0.03 : m === 'joie' ? 0.045 : 0.025; f.l.position.y = f.r.position.y = up; f.mid.scale.set(m === 'joie' ? 0.24 : m === 'aie' ? 0.13 : 0.18, m === 'aie' ? 0.15 : m === 'joie' ? 0.08 : 0.045, 1); f.l.position.x = m === 'joie' ? -0.14 : -0.11; f.r.position.x = -f.l.position.x; f.l.visible = f.r.visible = m !== 'aie';
    });
  });
  HOOK.kill.push(() => mood(P, 'joie', 1.6)); HOOK.hurt.push(d => { if (d > 0) mood(P, 'aie', 0.6); return 1; });

  /* ================= 7. les monstres prennent leur élan ================= */
  const FAM = {humanoid: 'griffe', quad: 'charge', dino: 'griffe', dragon: 'griffe', beetle: 'charge', scorpion: 'griffe', cube: 'saut', mush: 'saut', tree: 'griffe', blob: 'saut', frog: 'saut', jelly: 'saut', spiky: 'saut', fish: 'charge', ray: 'charge', octo: 'crache', worm: 'crache', ghost: 'crache', bird: 'pique', twister: 'charge'};
  const ringGeo = new THREE.RingGeometry(0.82, 1, 28).rotateX(-Math.PI / 2), rings = [];
  const ring = () => { let r = rings.find(q => !q.visible); if (!r) { if (rings.length > 14) return null; r = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({color: 0xff3b30, transparent: true, opacity: 0.8, depthWrite: false})); r.visible = false; rings.push(r); } if (r.parent !== scene) scene.add(r); return r; };
  window.nxElan = e => { if (e.def.boss || e.k2dojo || (e.tgt && e.tgt !== (MP.me || 1)) || SPEC.on || !(S.hp > 0)) return false; e.wu = e.wuM = 0.38; e.wuG = FAM[e.def.shape || (e.def.baseDef || {}).shape] || 'saut'; e.wuR = ring(); if (e.wuR) { e.wuR.visible = true; } return true; };
  const done = e => { if (e.wuR) { e.wuR.visible = false; e.wuR = null; } };
  window.nxGeste = (e, dt, d, reach) => {
    const g = e.g;
    if (e.wu > 0) {
      if (e.root > 0 || !e.aggro || S.hp <= 0) { e.wu = 0; done(e); return; }
      e.wu -= dt; const u = clamp(1 - e.wu / e.wuM, 0, 1), q = Math.sin(u * Math.PI / 2);
      if (e.wuR) { e.wuR.position.set(e.pos.x, hAt(e.pos.x, e.pos.z) + 0.08, e.pos.z); const k = reach * (0.5 + 0.55 * u); e.wuR.scale.set(k, 1, k); e.wuR.material.opacity = 0.25 + 0.6 * u; }
      if (e.wuG === 'griffe') g.rotation.x -= 0.42 * q; else if (e.wuG === 'charge') { g.rotation.x += 0.2 * q; g.scale.z *= 1 - 0.18 * q; } else if (e.wuG === 'saut') { g.scale.y *= 1 - 0.32 * q; g.scale.x *= 1 + 0.16 * q; g.scale.z *= 1 + 0.16 * q; } else if (e.wuG === 'pique') { e.pos.y += 0.8 * q; g.rotation.x -= 0.3 * q; } else { const k = 1 + 0.16 * q; g.scale.multiplyScalar(k); g.rotation.x -= 0.2 * q; }
      if (e.wu <= 0) {
        done(e); e.wa = 0.26; e.cd = 0.85; e.lunge = 0.2;
        if (d > reach + 1) dmgNum(player.pos, 'esquivé !', '#7ee0a1', 2.4); else if (e.blind > 0 && Math.random() < 0.5) dmgNum(player.pos, 'raté', '#e0b060', 2.4); else hurtPlayer(e.dmg, e);
        if (e.wuG === 'crache') sparks(new THREE.Vector3(player.pos.x, player.pos.y || 0, player.pos.z), e.def.color || 0x9adf6a, 7, 1.2); else if (e.wuG === 'saut') puff(e.pos.x, e.pos.z, 0xe8e0d0);
      }
    } else if (e.wa > 0) {
      e.wa -= dt; const u = Math.sin(clamp(e.wa / 0.26, 0, 1) * Math.PI), f = 0.55 * u, a = g.rotation.y;
      if (e.wuG === 'griffe') g.rotation.x += 0.5 * u; else if (e.wuG === 'saut') { g.scale.y *= 1 + 0.2 * u; e.pos.y += 0.9 * u; } else if (e.wuG === 'pique') g.rotation.x += 0.6 * u; else if (e.wuG === 'charge') g.rotation.x += 0.12 * u; else g.scale.multiplyScalar(1 - 0.1 * u);
      if (e.wuG !== 'crache') { e.pos.x += Math.sin(a) * f * dt * 6; e.pos.z += Math.cos(a) * f * dt * 6; }
    }
  };
  HOOK.kill.push(e => { if (e) { e.wu = e.wa = 0; done(e); } }); HOOK.world.push(() => rings.forEach(r => { r.visible = false; })); HOOK.tick.push(() => { if (frame % 20 === 0) rings.forEach(r => { if (r.visible && !enemies.some(e => !e.dead && e.wuR === r && e.wu > 0)) r.visible = false; }); });

  /* ================= 8. mini-jeux : décor peint, grand compte à rebours, confettis ================= */
  window.nxFete = () => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.getElementById('fete177')) return; const c = document.createElement('canvas'), x = c.getContext('2d'), w = c.width = innerWidth, h = c.height = innerHeight; c.id = 'fete177'; c.style.cssText = 'position:fixed;inset:0;z-index:60;pointer-events:none'; document.body.appendChild(c);
    const col = ['#ffc933', '#7ee0a1', '#ff8a8a', '#7fd6ff', '#c9a8ff'], L = Array.from({length: 90}, (_, i) => ({x: w * (i % 2 ? 0.2 : 0.8), y: h * 0.75, vx: (i % 2 ? 1 : -1) * (60 + Math.random() * 340), vy: -320 - Math.random() * 480, r: Math.random() * 6, s: 6 + Math.random() * 7, c: col[i % 5]})), t0 = performance.now(); let l = t0;
    const go = n => { const dt = Math.min(0.05, (n - l) / 1000), t = (n - t0) / 1000; l = n; x.clearRect(0, 0, w, h); x.globalAlpha = clamp(2.4 - t, 0, 1); L.forEach(p => { p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 7; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }); if (t < 2.4) requestAnimationFrame(go); else c.remove(); }; requestAnimationFrame(go);
  };
  const hx = c => '#' + new THREE.Color(c).getHexString();
  const land = T => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="${hx(new THREE.Color(T.sky).multiplyScalar(0.55))}"/><stop offset="1" stop-color="${hx(T.sky)}"/></linearGradient></defs><path fill="url(#a)" d="M0 0h400v240H0z"/><circle cx="310" cy="60" r="24" fill="#fff4cd" opacity=".85"/><path fill="${hx(T.sea)}" d="M0 160h400v80H0z"/><path fill="${hx(new THREE.Color(T.ground).multiplyScalar(0.6))}" d="M0 178q60-60 130-20t120-14 150 20v76H0z"/><path fill="${hx(T.ground)}" d="M0 205q90-36 190-8t210-10v53H0z"/><path fill="${hx(T.sand)}" d="M0 228q120-14 400-4v16H0z"/></svg>`)}")`;
  css.textContent += '#mgCard.th177{background-size:cover;background-position:bottom}#mgCard.th177>.row:first-child,#mgCard.th177 .mgrules,#mgCard.th177 .mgreward,#mgCard.th177 .mghint{background:#fffffff2;border-radius:12px;padding:8px 10px}#mgCard.th177 .mgcount{background:transparent}#mgCd{display:inline-grid;place-items:center;width:1.7em;height:1.7em;border-radius:50%;background:#ffc933;color:#1d2340;border:5px solid #1d2340;animation:cd177 .65s ease-out infinite}@keyframes cd177{0%{transform:scale(1.35)}40%{transform:scale(1)}}#mgCard.th177 .mgresult{box-shadow:0 5px 0 #1d2340}@media (prefers-reduced-motion:reduce){#mgCd{animation:none}}';
  const sm0 = startMinigame; startMinigame = function () { const r = sm0.apply(this, arguments), c = $id('mgCard'), T = W && THEMES[W.theme]; if (c && T) { c.classList.add('th177'); c.style.backgroundImage = land(T); if (!c._o177) { c._o177 = new MutationObserver(() => { const w = c.querySelector('.mgresult[data-win="1"]'); if (w && !w._f) { w._f = 1; window.nxFete(); } }); c._o177.observe(c, {childList: true}); } } return r; };
})();
