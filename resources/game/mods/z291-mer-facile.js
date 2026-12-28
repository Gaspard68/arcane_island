/* ===== Module z291 : la Grande Mer plus facile (liste 12, n° 24 à 28) =====
   La carte de la mer se zoome et se cherche. Le bateau suit son cap tout seul en évitant les îles. Un premier voyage guidé de deux minutes.
   Trois musiques pour le large. Le carnet de bord garde une photo de chaque îlot trouvé et le trajet du bateau. */
(() => {
  'use strict';
  const K = window.K2, NX = window.NX, M2 = window.MER2, {item, btn, row} = K, MER = M2.MER, TAU = Math.PI * 2, {sin, cos, hypot, atan2, max, min, round, abs} = Math, ecart = (a, b) => atan2(sin(a - b), cos(a - b)), BT = M2.barreur;
  const auLarge = () => worldId === MER || !!M2.large, D = () => { const d = M2.carnet(); if (!Array.isArray(d.rt)) d.rt = []; return d; };

  /* ================= n° 25 : le bateau suit le cap tout seul ================= */
  const AU = {on: false, arr: false};
  /* le chemin est cherché une fois sur une grille (des carreaux de 16 m), en contournant les îles, les îlots et le phare ; ensuite le bateau vise le point le plus loin qu'il voit */
  const PAS_G = 16, NG = 224, OFF = NG * PAS_G / 2, gene = o => M2.iles().filter(q => q !== o).map(q => ({X: q.X, Z: q.Z, r: q.Rr, id: q.id})).concat(M2.ilots.map(([X, Z], i) => ({X, Z, r: 8, id: 'ilot' + i})), [{X: 0, Z: 0, r: 17, id: 'phare'}]);
  const CH = {o: null, n: -1, l: [], cout: null, p: null, i: 0}, carreau = v => max(0, min(NG - 1, Math.floor((v + OFF) / PAS_G))), milieu = c => (c + 0.5) * PAS_G - OFF;
  function preparer(o) {
    CH.o = o; CH.n = M2.iles().length + M2.ver / 1e4; CH.l = gene(o); CH.p = null; const C = CH.cout = new Uint8Array(NG * NG).fill(1);
    CH.l.forEach(q => { const R2 = q.r + 30, a0 = carreau(q.X - R2), a1 = carreau(q.X + R2), b0 = carreau(q.Z - R2), b1 = carreau(q.Z + R2); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const d = hypot(milieu(a) - q.X, milieu(b) - q.Z) - q.r, v = d < 8 ? 60 : d < 26 ? 4 : 1; if (v > C[b * NG + a]) C[b * NG + a] = v; } });
  }
  function chercher(x, z, o) {
    const C = CH.cout, N = NG * NG, dep = carreau(z) * NG + carreau(x), arr = carreau(o.Z) * NG + carreau(o.X), g = new Float32Array(N).fill(1e9), de = new Int32Array(N).fill(-1), T = [], f = []; const h = n => hypot(n % NG - arr % NG, Math.floor(n / NG) - Math.floor(arr / NG));
    const pousse = (n, v) => { let i = T.length; T.push(n); f.push(v); while (i) { const q = i - 1 >> 1; if (f[q] <= v) break; T[i] = T[q]; f[i] = f[q]; i = q; } T[i] = n; f[i] = v; }, tire = () => { const n = T[0], a = T.pop(), v = f.pop(), l = T.length; if (l) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= l) break; if (c + 1 < l && f[c + 1] < f[c]) c++; if (f[c] >= v) break; T[i] = T[c]; f[i] = f[c]; i = c; } T[i] = a; f[i] = v; } return n; };
    g[dep] = 0; pousse(dep, h(dep)); const fait = new Uint8Array(N); while (T.length) { const n = tire(); if (n === arr) break; if (fait[n]) continue; fait[n] = 1; const a = n % NG, b = (n - a) / NG; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v) continue; const A = a + u, B = b + v; if (A < 0 || B < 0 || A >= NG || B >= NG) continue; const m = B * NG + A, w = g[n] + (u && v ? 1.4142 : 1) * C[m]; if (w < g[m]) { g[m] = w; de[m] = n; pousse(m, w + h(m)); } } }
    const P = []; for (let n = arr; n >= 0 && P.length < 2000; n = de[n]) P.push([milieu(n % NG), milieu(Math.floor(n / NG))]); P.reverse(); P[P.length - 1] = [o.X, o.Z]; return P;
  }
  /* rien entre ces deux points ? (marge de 13 m autour de chaque rivage) */
  const libre = (x, z, u, v) => { const dx = u - x, dz = v - z, L = dx * dx + dz * dz || 1; return !CH.l.some(q => { const t = max(0, min(1, ((q.X - x) * dx + (q.Z - z) * dz) / L)), e = hypot(x + dx * t - q.X, z + dz * t - q.Z); return e < q.r + 13 && !(t === 0 && e < q.r + 20); }); };
  function route(x, z, o) {
    if (CH.o !== o || CH.n !== M2.iles().length + M2.ver / 1e4) preparer(o); if (CH.p) { let b = CH.i, m = 1e9; for (let i = max(0, CH.i - 3); i < min(CH.p.length, CH.i + 14); i++) { const d = hypot(CH.p[i][0] - x, CH.p[i][1] - z); if (d < m) { m = d; b = i; } } CH.i = b; if (m > 70) CH.p = null; } if (!CH.p) { CH.p = chercher(x, z, o); CH.i = 0; }
    const P = CH.p; let c = min(P.length - 1, CH.i + 2); for (let i = min(P.length - 1, CH.i + 26); i > c; i--) if (libre(x, z, P[i][0], P[i][1])) { c = i; break; } return atan2(P[c][0] - x, P[c][1] - z);
  }
  M2.auto = B => {
    if (!AU.on || !M2.cap) return null; const o = M2.ile(M2.cap), I = M2.ici(); if (!o || !I) return null; const d = M2.rive(o, I[0], I[1]);
    if (d < 46 && !M2.ok(o.id)) { if (!AU.arr) { AU.arr = true; toast(__tt`🔒 ${esc(WORLDS[o.id].name)} est fermée pour toi (niveau ${WORLDS[o.id].req || 1}) : ton bateau s’arrête devant.`, '#ff9a8b'); } return null; }
    /* une île sous l'eau, dans le ciel ou dans l'espace : arrivé à l'aplomb, on quitte le bateau et on y va */
    if (/^(eau|ciel|espace)$/.test(o.k) && hypot(o.X - I[0], o.Z - I[1]) < 24) { if (!AU.arr) { AU.arr = true; setTimeout(() => { if (!BT.on || voyage || M2.part) return; M2.laisse(); M2.entre(o); }, 0); } return null; }
    return {a: route(I[0], I[1], o), k: d < 70 ? max(0.5, d / 70) : 1, B};
  };
  M2.autoOn = () => AU.on; const barre = () => M2.barre();
  M2.main = () => { if (!AU.on) return; AU.on = false; toast(__t('🧭 Tu reprends la barre. Le bouton 🧭 rend le cap au bateau.'), '#9fdcff'); barre(); };
  M2.bascule = () => { AU.on = !AU.on; AU.arr = false; toast(AU.on ? __t('🧭 Ton bateau suit le cap tout seul. Bouge pour reprendre la barre.') : __t('🧭 Tu reprends la barre.'), '#9fdcff'); barre(); };
  /* touche ou bouton de manette : rend la barre au bateau, ou la reprend */
  M2.rendre = () => { if (!BT.on) toast(__t('⛵ Prends d’abord la barre de ton bateau (/monbateau).'), '#ff9a8b'); else if (!M2.cap) toast(__t('🧭 Choisis d’abord une île sur la carte de la mer (/cartemer).'), '#ff9a8b'); else M2.bascule(); };
  const vise0 = M2.vise; M2.vise = id => { const r = vise0(id); AU.on = !!id; AU.arr = false; if (id && BT.on) toast(__t('🧭 Ton bateau suit le cap tout seul. Bouge pour reprendre la barre.'), '#9fdcff'); barre(); return r; };
  /* arrivé : le cap s'efface tout seul */
  let tA = 0; HOOK.tick.push(dt => { tA -= dt; if (tA > 0 || !S || !W) return; tA = 0.5; if (M2.cap && worldId === M2.cap && !M2.large && !BT.on && !voyage) { const n = WORLDS[M2.cap].name; vise0(null); AU.on = false; barre(); toast(__tt`🧭 Tu es arrivé : ${esc(n)}`, '#7ee0a1'); } });

  /* ================= n° 28 : le trajet du bateau, gardé dans le carnet ================= */
  let tT = 0; HOOK.tick.push(dt => {
    tT -= dt; if (tT > 0 || !S || !W || !BT.on || !auLarge()) return; tT = 1; const I = M2.ici(); if (!I) return; const r = D().rt, x = round(I[0]), z = round(I[1]), n = r.length; if (n >= 2 && r[n - 2] != null && hypot(r[n - 2] - x, r[n - 1] - z) < 26) return;
    if (n >= 2 && r[n - 2] != null && hypot(r[n - 2] - x, r[n - 1] - z) > 140) r.push(null, null); r.push(x, z); if (r.length > 480) r.splice(0, r.length - 480); /* les 240 derniers points : quelques kilomètres */
  });
  M2.sousCarte = (c, P) => { const r = D().rt; if (S.k2 && D().sansRt || r.length < 4) return; c.save(); c.setLineDash([2, 5]); c.lineCap = 'round'; c.lineWidth = 2.5; c.strokeStyle = '#ffffffcc'; c.beginPath(); let av = false; for (let i = 0; i + 1 < r.length; i += 2) { if (r[i] == null) { av = false; continue; } const [a, b] = P(r[i], r[i + 1]); if (av) c.lineTo(a, b); else c.moveTo(a, b); av = true; } c.stroke(); c.restore(); };

  /* ================= n° 24 : la carte se zoome, se glisse et se cherche ================= */
  const Z = M2.zoom = {x: 0, z: 0, k: 1}, borne = () => { Z.k = max(1, min(6, Z.k)); const l = 1720 * (1 - 1 / Z.k); const d = hypot(Z.x, Z.z); if (d > l) { Z.x *= d ? l / d : 0; Z.z *= d ? l / d : 0; } };
  const sansAcc = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ');
  const va = (id, k) => { const o = M2.ile(id); if (!o) return; Z.k = max(Z.k, k || 3); Z.x = o.X; Z.z = o.Z; borne(); };
  M2.carte = ({EQ}) => {
    if (!Z.vu) { Z.vu = 1; const o = M2.pres(worldId), I = M2.ici() || [o.X, o.Z]; Object.assign(Z, {x: I[0], z: I[1], k: 2.6}); borne(); } /* on ouvre la carte autour de soi : les noms se lisent */ const d = D(), pet = M2.iles().some(o => o.po), sur = BT.on || EQ.on; setTimeout(peindre, 0); M2.sansPetites = !!d.sansPet;
    return `<div class="row" style="gap:6px;align-items:center;flex-wrap:nowrap"><input id="ch291" type="search" placeholder="${__t('Chercher une île')}" aria-label="${__t('Chercher une île')}" autocomplete="off" style="flex:1;min-width:0;min-height:44px;font:inherit;padding:6px 12px;border-radius:12px;border:3px solid var(--ink)">${btn('z291', '➖', ` data-k="-" data-pzoom="-" aria-label="${__t('Dézoomer')}"`, 'alt')}${btn('z291', '➕', ` data-k="+" data-pzoom="+" aria-label="${__t('Zoomer')}"`, 'alt')}</div><div id="rs291" class="row" style="gap:6px;flex-wrap:wrap" aria-live="polite"></div>`
      + `<canvas id="cv286" data-pgrid="25,25" data-psurvol role="img" aria-label="${__t('Carte de la Grande Mer')}" style="display:block;margin:6px auto;border-radius:50%;cursor:grab;max-width:100%;touch-action:none"></canvas><small style="text-align:center;display:block">${__t('Touche une île pour mettre le cap. Glisse la carte pour te déplacer. Zoome pour lire tous les noms.')}</small>`
      + row(btn('z291', __t('📍 Où suis-je ?'), ' data-k="moi"', 'alt') + btn('z291', __t('🌍 Toute la mer'), ' data-k="tout"', 'alt') + (pet ? btn('z291', d.sansPet ? __t('🏝️ Montrer les petites îles') : __t('🏝️ Cacher les petites îles'), ' data-k="pet"', 'alt') : ''))
      + row((sur ? btn('bt286', __t('Descendre du bateau'), '', 'red') : btn('bt286', __t('⛵ Piloter mon bateau'), '', 'green')) + btn('sm253go', __t('🤿 Mon sous-marin')) + btn('boatdeco', __t('🎨 Personnaliser le bateau')) + (M2.cap ? btn('cap286', __t('Effacer le cap')) : '') + btn('ca291', __t('📖 Carnet de bord')) + btn('pv291', __t('🎓 Premier voyage guidé')));
  };
  const cotes = () => { const cv = document.getElementById('cv286'); return cv ? Math.floor(max(220, min(620, cv.parentElement.clientWidth - 4, innerHeight * 0.62))) : 0; };
  function peindre() { const cv = document.getElementById('cv286'); if (!cv) return; M2.dessine(cv, cotes()); if (!cv._ok) { cv._ok = true; brancher(cv); } const e = document.getElementById('ch291'); if (e && !e._ok) { e._ok = true; e.addEventListener('input', () => cherche(e.value)); e.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') { const b = document.querySelector('#rs291 button'); if (b) b.click(); } }); } }
  function brancher(cv) {
    const T = new Map(); let g = 0, ec = 0; const ech = () => 1720 * 2 / cv.getBoundingClientRect().width / Z.k, zoomer = (f, ev) => { const r = cv.getBoundingClientRect(), a = (ev.clientX - r.left - r.width / 2) * ech(), b = (ev.clientY - r.top - r.height / 2) * ech(), k0 = Z.k; Z.k = max(1, min(6, Z.k * f)); const q = 1 - k0 / Z.k; Z.x += a * q; Z.z += b * q; borne(); peindre(); };
    cv.addEventListener('pointerdown', ev => { T.set(ev.pointerId, [ev.clientX, ev.clientY]); if (T.size === 1) g = 0; try { cv.setPointerCapture(ev.pointerId); } catch (e) { void e; } if (T.size === 2) { const [a, b] = [...T.values()]; ec = hypot(a[0] - b[0], a[1] - b[1]); g = 99; } });
    cv.addEventListener('pointermove', ev => { const p = T.get(ev.pointerId); if (!p) { M2.survole(cv, ev); return; } const dx = ev.clientX - p[0], dy = ev.clientY - p[1]; T.set(ev.pointerId, [ev.clientX, ev.clientY]); if (T.size === 2) { const [a, b] = [...T.values()], e = hypot(a[0] - b[0], a[1] - b[1]); if (ec > 10 && e > 10) zoomer(e / ec, {clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2}); ec = e; return; } g += abs(dx) + abs(dy); if (g < 7) return; const k = ech(); Z.x -= dx * k; Z.z -= dy * k; borne(); peindre(); });
    const fin = ev => { if (!T.delete(ev.pointerId)) return; if (ev.type === 'pointerup' && !T.size && g < 7 && M2.touche(cv, ev)) { sfx('click', 0.1); renderPanel(); } }; cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin); cv.addEventListener('pointerleave', ev => M2.survole(cv, ev)); cv.addEventListener('wheel', ev => { ev.preventDefault(); zoomer(ev.deltaY < 0 ? 1.25 : 0.8, ev); }, {passive: false});
  }
  function cherche(t) { const q = sansAcc(t.trim()), e = document.getElementById('rs291'); if (!e) return; if (q.length < 2) { e.innerHTML = ''; return; } const l = M2.iles().filter(o => sansAcc(WORLDS[o.id].name).includes(q)).slice(0, 6); e.innerHTML = l.length ? l.map(o => btn('il291', `${M2.ok(o.id) ? '🏝️' : '🔒'} ${esc(WORLDS[o.id].name)}`, ` data-k="${o.id}"`, M2.cap === o.id ? 'green' : 'alt')).join('') : `<small>${__t('Aucune île ne porte ce nom.')}</small>`; }
  ACTS.il291 = b => { const id = b.dataset.k; if (!M2.ile(id)) return; if (M2.cap !== id) M2.vise(id); va(id); renderPanel(); };
  ACTS.z291 = b => { const k = b.dataset.k, d = D(); if (k === '+' || k === '-') { Z.k *= k === '+' ? 1.6 : 1 / 1.6; borne(); peindre(); return; } if (k === 'tout') { Object.assign(Z, {x: 0, z: 0, k: 1}); peindre(); return; } if (k === 'moi') { const I = M2.ici() || (() => { const o = M2.pres(worldId); return [o.X, o.Z]; })(); Z.k = max(Z.k, 3); Z.x = I[0]; Z.z = I[1]; borne(); peindre(); return; } if (k === 'pet') d.sansPet = d.sansPet ? 0 : 1; if (k === 'rt') d.sansRt = d.sansRt ? 0 : 1; if (k === 'rt0') d.rt = []; K.save(); renderPanel(); };
  ACTS.pv291 = () => { closePanel(); guide(0); }; ACTS.ca291 = () => openPanel('carnet291');

  /* ================= n° 28 : le carnet de bord, avec une photo par îlot ================= */
  const NOMS = [__t('L’îlot du palmier bavard'), __t('L’îlot de l’épave'), __t('L’îlot au coffre'), __t('L’îlot du grand palmier'), __t('L’îlot du mât cassé'), __t('L’îlot de la caisse perdue'), __t('L’îlot de la bouteille'), __t('L’îlot du naufragé'), __t('L’îlot du bout du monde')], PHO = {};
  /* la photo souvenir : ton bateau et toi devant l'îlot, dessinés une seule fois */
  function photo(i) {
    if (PHO[i]) return PHO[i]; const F3 = K.tests.fen220, r = F3.scene3().lr, m = new THREE.Vector2(), pr = r.getPixelRatio(), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 16 / 10, 0.1, 400), soir = i % 3 === 2; r.getSize(m);
    sc.background = new THREE.Color(soir ? 0xffc48a : 0xa8dcff); sc.fog = new THREE.Fog(sc.background.getHex(), 40, 190); sc.add(new THREE.HemisphereLight(0xffffff, 0x5a9ac0, 0.85)); const so = new THREE.DirectionalLight(soir ? 0xffb070 : 0xfff2d8, 0.75); so.position.set(6, 12, 9); sc.add(so); const mer = new THREE.Mesh(new THREE.PlaneGeometry(600, 600, 1, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({color: soir ? 0x3a7fb0 : 0x2f9fe0})); mer.position.y = -0.55; sc.add(mer); sc.add(M2.ilot3D(i));
    const s = i % 2 ? 1 : -1, b = M2.bateau(); b.g.position.set(s * 11, -0.75, -1); b.g.rotation.y = s * 0.7 + (s > 0 ? Math.PI : 0); sc.add(b.g); const h = F3.heros(); h.g.position.set(1.4 - s * 0.5, 0.95, 3.4); h.g.rotation.y = 0.15 * s; if (h.armR) h.armR.rotation.x = -2.7; sc.add(h.g);
    try { r.setPixelRatio(1); r.setSize(384, 240, false); cam.position.set(-s * 3.4, 4.2, 19); cam.lookAt(s * 2.2, 2.3, 0); r.render(sc, cam); PHO[i] = r.domElement.toDataURL('image/jpeg', 0.86); } catch (e) { console.warn('photo 291', e); } r.setPixelRatio(pr); r.setSize(m.x, m.y, false); return PHO[i] || '';
  }
  const jolie = d => { const q = String(d).split('-'); return q.length === 3 ? `${+q[2]}/${+q[1]}/${q[0]}` : ''; };
  M2.trouve = i => { const u = photo(i); if (!u || panelOpen) return; const e = document.createElement('div'); e.className = 'ph291 pop291'; e.innerHTML = `<img src="${u}" alt=""><b>${NOMS[i]}</b>`; document.body.appendChild(e); setTimeout(() => e.remove(), 6000); };
  PANELS.carnet291 = {title: () => __t('📖 Ton carnet de bord'), html: () => { const d = D(), n = Object.keys(d.il).length; setTimeout(() => { let i = 0; const suite = () => { const e = document.querySelector('#panelBody img[data-ph291]:not([src])'); if (!e || i++ > 20) return; const u = photo(+e.dataset.ph291); if (u) e.src = u; else e.remove(); setTimeout(suite, 0); }; suite(); }, 0);
    return item(__tt`Îlots découverts : ${n} / ${M2.ilots.length}`, __tt`Distance en bateau : ${round(d.km * 10) / 10} km · Bateau fantôme suivi : ${d.ft} fois. Chaque îlot trouvé laisse une photo ici.`) + `<div class="al291">${M2.ilots.map((q, i) => d.il[i] ? `<div class="ph291"><img data-ph291="${i}" alt="${NOMS[i]}"><b>${NOMS[i]}</b><small>${jolie(d.il[i])}</small></div>` : `<div class="ph291 vide"><i>❓</i><b>${__t('Pas encore trouvé')}</b><small>${__tt`Cherche vers ${[__t('l’est'), __t('le sud-est'), __t('le sud'), __t('le sud-ouest'), __t('l’ouest'), __t('le nord-ouest'), __t('le nord'), __t('le nord-est')][(round(atan2(q[1], q[0]) / (TAU / 8)) + 8) % 8]} du phare`}</small></div>`).join('')}</div>` + item(__t('Ton trajet'), __t('La ligne blanche sur la carte montre le chemin de ton bateau.')) + row(btn('z291', d.sansRt ? __t('Montrer mon trajet') : __t('Cacher mon trajet'), ' data-k="rt"', 'alt') + btn('z291', __t('Effacer mon trajet'), ' data-k="rt0"', 'alt') + btn('es286', __t('🗺️ La carte'), ' data-k="c"', 'green')); }};
  { const st = document.createElement('style'); st.textContent = '.al291{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:8px 0}.ph291{background:#fff;color:#1d2340;border:3px solid var(--ink,#1d2340);border-radius:10px;padding:7px 7px 9px;display:flex;flex-direction:column;gap:3px;text-align:center;font-size:13px}.ph291 img,.ph291 i{width:100%;aspect-ratio:16/10;border-radius:5px;display:block;background:#dbe8f5;object-fit:cover}.ph291 i{display:grid;place-items:center;font-size:26px;font-style:normal}.ph291.vide{opacity:.75}.ph291 small{color:#5a6285}.pop291{position:fixed;right:16px;top:calc(240px + env(safe-area-inset-top));width:200px;z-index:31;transform:rotate(3deg);pointer-events:none;animation:pop291 6s both}body.touch .pop291{width:140px;right:10px}@keyframes pop291{0%{opacity:0;transform:translateX(60px) rotate(12deg)}8%,88%{opacity:1;transform:rotate(3deg)}100%{opacity:0}}@media (prefers-reduced-motion:reduce){.pop291{animation:none}}#voy291{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));z-index:31;width:min(430px,calc(100vw - 24px));box-sizing:border-box;padding:10px 14px;text-align:center;font-size:14px}#voy291 .pts{display:flex;gap:5px;justify-content:center;margin:0 0 6px}#voy291 .pts i{width:26px;height:6px;border-radius:4px;background:#cfd5ea}#voy291 .pts i.ok{background:#3fae6a}#voy291 .pts i.on{background:#ffc933}#voy291 .row{justify-content:center;margin-top:8px}body.touch.voyage291 #tstack{top:calc(345px + env(safe-area-inset-top));bottom:calc(210px + env(safe-area-inset-bottom))}@media (max-height:480px){body.touch.voyage291 #tstack{top:215px;bottom:8px}}body.touch #voy291{bottom:auto;top:calc(206px + env(safe-area-inset-top));font-size:13px;padding:8px 10px}@media (max-height:480px){body.touch #voy291{top:calc(92px + env(safe-area-inset-top));width:min(330px,46vw)}}body.k2pan #voy291,body.lv286 #voy291{display:none}'; document.head.appendChild(st); }

  /* ================= n° 26 : le premier voyage guidé ================= */
  const VO = {on: false, i: 0, t: 0, h: ''}, place = () => document.body.classList.toggle('voyage291', VO.on);
  const PAS = [
    {t: __t('⛵ Prends la barre'), d: () => __t('Ton bateau t’attend. Appuie sur le bouton pour monter à bord.'), b: () => btn('', __t('⛵ Monter à bord'), ' data-v="bat"', 'green'), ok: () => BT.on},
    {t: __t('🕹️ Avance un peu'), d: () => IS_TOUCH ? __t('Pousse le joystick dans la direction où tu veux aller.') : __t('Tiens une flèche ou ZQSD : le bateau tourne et prend de la vitesse.'), ok: dt => { if (BT.on && BT.v > 5) VO.t += dt; return VO.t > 1.5; }},
    {t: __t('💨 Trouve le vent'), d: () => __tt`Tourne jusqu’à avoir le vent dans le dos. En ce moment, il te donne ${round((M2.pousse(BT.h) - 1) * 100)} % de vitesse. Il faut au moins +10 %.`, ok: dt => { VO.t = BT.on && BT.v > 3 && M2.pousse(BT.h) > 1.1 ? VO.t + dt : 0; return VO.t > 1.2; }},
    {t: __t('🔭 Regarde au loin'), d: () => __t('La longue-vue montre les îles et leur niveau. Regarde autour de toi, puis ferme-la.'), b: () => btn('', __t('🔭 Ouvrir la longue-vue'), ' data-v="lon"', 'green'), ok: () => { if (M2.longueOn()) VO.t = 1; return VO.t === 1 && !M2.longueOn(); }},
    {t: __t('🧭 Mets le cap'), d: () => __t('Ouvre la carte et touche une île. Ton bateau ira tout seul, sans rien cogner.'), b: () => btn('', __t('🗺️ Ouvrir la carte'), ' data-v="car"', 'green'), ok: dt => { if (M2.cap && BT.on && BT.v > 4 && !panelOpen) VO.t += dt; return VO.t > 2; }}
  ];
  function guide(i) { if (!S || !W) return; VO.on = true; VO.i = i; VO.t = 0; VO.h = ''; place(); if (window.tutoStop && document.getElementById('tutoBox')) { /* un seul guide à la fois */ try { tutoStop(true); } catch (e) { void e; } } affiche(); }
  function fin(ok) { VO.on = false; place(); const e = document.getElementById('voy291'); if (e) e.remove(); const d = D(); d.pv = d.pv === 2 || ok ? 2 : 1; if (ok) { sfx('level'); let g = 0; if (!d.pvg) { d.pvg = 1; g = 1500; S.gold += g; } toast(__tt`🎓 Tu sais naviguer !${g ? ` +${fmt(g)} $` : ''} Neuf îlots secrets t’attendent au large.`, '#7ee0a1'); } K.save(); }
  function affiche() {
    if (!VO.on) return; const p = PAS[VO.i], h = `<div class="pts" aria-hidden="true">${PAS.map((_, i) => `<i class="${i < VO.i ? 'ok' : i === VO.i ? 'on' : ''}"></i>`).join('')}</div><b>${p.t}</b><div>${p.d()}</div><div class="row" style="gap:6px;flex-wrap:wrap">${p.b ? p.b() : ''}${btn('', __t('Passer'), ' data-v="non"', 'alt')}</div>`; if (h === VO.h) return; VO.h = h;
    let e = document.getElementById('voy291'); if (!e) { e = document.createElement('div'); e.id = 'voy291'; e.className = 'card'; e.setAttribute('role', 'status'); e.addEventListener('click', ev => { const b = ev.target.closest('[data-v]'); if (!b) return; ev.stopPropagation(); const v = b.dataset.v; if (v === 'non') fin(false); else if (v === 'bat') { if (!BT.on) M2.appeler(); } else if (v === 'lon') { if (BT.on) { BT.v = 0; M2.longue(BT.x, 9, BT.z); } } else if (v === 'car') openPanel('mer286'); }); document.body.appendChild(e); } e.innerHTML = h;
  }
  let cache = null; HOOK.tick.push(() => { const l = M2.longueOn() && BT.on ? BT.g : null; if (l === cache) return; if (cache) cache.visible = true; cache = l; if (l) l.visible = false; }); /* le bateau ne bouche pas la vue de la longue-vue */
  let tV = 0; HOOK.tick.push(dt => {
    if (!S || !W || !running) return; if (!VO.on) { const d = D(); if (BT.on && BT.t > 1.5 && !d.pv && !panelOpen && !voyage) { d.pv = 1; if ((d.km || 0) < 0.5) guide(1); } return; }
    if (voyage) return; VO.sans = BT.on || M2.longueOn() ? 0 : (VO.sans || 0) + dt; /* d'une carte à l'autre, le bateau disparaît un court instant : on patiente */ if (VO.i > 0 && VO.sans > 3 && !(VO.i === 4 && M2.cap)) { VO.i = 0; VO.t = 0; } if (PAS[VO.i].ok(dt)) { VO.i++; VO.t = 0; sfx('quest', 0.2); if (VO.i >= PAS.length) { fin(true); return; } } tV -= dt; if (tV <= 0) { tV = 0.3; affiche(); }
  });

  /* ================= n° 27 : trois musiques pour le large ================= */
  Object.assign(STYLES, {
    large_jour: {name: __t('Grand large'), bpm: 84, root: 62, sc: 'maj', prog: [0, 4, 5, 3], lead: 'triangle', bass: 'sine', pad: 'sine', dr: 'soft', dens: 0.36, arp: true},
    large_nuit: {name: __t('Nuit en mer'), bpm: 60, root: 57, sc: 'pent', prog: [0, 3, 0, 4], lead: 'sine', bass: 'sine', pad: 'sine', dr: null, dens: 0.24, arp: true, oct: 1},
    large_fantome: {name: __t('La brume du fantôme'), bpm: 66, root: 47, sc: 'phr', prog: [0, 1, 0, 6], lead: 'sine', bass: 'sawtooth', pad: 'sawtooth', dr: 'slow', dens: 0.28, lf: 700}
  });
  const mus0 = musicFor; musicFor = function () {
    const w = mus0.apply(this, arguments); try { if (!S || !running || !W || voyage || mgOpen && !M2.longueOn() || !auLarge() || typeof UW !== 'undefined' && UW.on || !M2.longueOn() && w !== window.musiqueDuLieu()) return w; /* la radio, le juke-box et les boss passent avant */ return M2.fantome() < 170 ? 'large_fantome' : nightAmount() > 0.55 ? 'large_nuit' : 'large_jour'; } catch (e) { return w; }
  };

  K.add({cmd: '/carnetbord', alias: ['/carnetdebord', '/ilots'], panel: 'carnet291', cat: 'aventure', title: __t('📖 Carnet de bord'), desc: __t('Une photo de chaque îlot que tu as trouvé, et le trajet de ton bateau.')});
  K.add({cmd: '/premiervoyage', alias: ['/apprendrelamer'], run: () => { closePanel(); guide(0); }, cat: 'aventure', title: __t('🎓 Premier voyage guidé'), desc: __t('Deux minutes pour apprendre le bateau, le vent, la longue-vue et le cap. Tu peux le passer.')});
  K.tests.mer291 = () => ({AU, route, Z, VO, guide, fin, photo, D, cherche, gene});
})();
