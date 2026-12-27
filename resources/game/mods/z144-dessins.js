/* ===== Dessiner et composer : son drapeau (/drapeau), le mur de graffitis (/graffitis), sa mélodie (/melodie), cartes postales (/cartepostale) ===== */
(() => {
  'use strict';
  const K = window.K2, {item, btn, row} = K;
  const houseNow = () => (MP.visit ? MP.visit.house : S.house) || {}; /* en visite : la maison de l'autre joueur */
  const thumb = (px, w, s) => { const c = document.createElement('canvas'), h = px.length / w; c.width = w * 8; c.height = h * 8; K.draw(c.getContext('2d'), px, w, 0, 0, 8); return `<img src="${c.toDataURL()}" alt="" style="width:${w * s}px;max-width:100%;image-rendering:pixelated;border:3px solid #1d2340;border-radius:8px">`; };

  /* ================= Drapeau : 12 × 8 carrés ================= */
  const FW = 12, FH = 8, okFlag = f => typeof f === 'string' && /^[0-9a-f]{96}$/.test(f), DR = () => K.data('drapeau', {px: ''});
  const texs = new Map();
  const flagTex = px => { if (!texs.has(px)) { const c = document.createElement('canvas'); c.width = 96; c.height = 64; K.draw(c.getContext('2d'), px, FW, 0, 0, 8); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; if (texs.size > 40) { const k = texs.keys().next().value; texs.get(k).dispose(); texs.delete(k); } texs.set(px, t); } return texs.get(px); };
  /* un drapeau sur son mât, qui ondule */
  function flagPole(px, high, w) {
    const g = new THREE.Group(), pole = CYL(0.07, 0.09, high, 0xc9cfda, 6); pole.position.y = high / 2; g.add(pole); const top = SPH(0.14, 0xffc933); top.position.y = high; g.add(top);
    const geo = new THREE.PlaneGeometry(w, w * FH / FW, 10, 1), m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({map: flagTex(px), side: THREE.DoubleSide})); m.position.set(w / 2 + 0.06, high - w * 0.36, 0); g.add(m);
    const base = geo.attributes.position.array.slice(); g.userData.wave = t => { const a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const x = base[i * 3] + w / 2; a.setZ(i, Math.sin(t * 4 - x * 2.4) * 0.12 * x / w); } a.needsUpdate = true; };
    return g;
  }
  PANELS.k2_drapeau = {
    title: () => '🏴 Mon drapeau',
    html: () => { const f = DR().px; return item('Dessine ton drapeau', 'Il flotte sur ton bateau et devant ta maison, sur ta Base. Les joueurs qui viennent te voir le voient aussi.') + `<div class="item" style="text-align:center"><b>${okFlag(f) ? 'Ton drapeau' : 'Pas encore de drapeau'}</b>${okFlag(f) ? thumb(f, FW, 18) : ''}</div>` + row(btn('k2_flag', okFlag(f) ? '✏️ Modifier' : '✏️ Dessiner', '', 'green') + (okFlag(f) ? btn('k2_flagx', 'Enlever', '', 'red') : '')); }
  };
  const hoist = () => { S.house.k2flag = DR().px || undefined; K.save(); if (W && (W.baseIsle || W.depart)) { const p = player.pos.clone(), r = player.rot; buildWorld(worldId); player.pos.copy(p); player.rot = r; } };
  ACTS.k2_flag = () => K.pixelEditor('🏴 Mon drapeau', FW, FH, DR().px, 'Choisis une couleur, puis touche les carrés.', px => { DR().px = px; hoist(); sfx('level', 0.2); K.ok('🏴 Ton drapeau flotte sur ton bateau et devant ta maison !'); });
  ACTS.k2_flagx = () => { DR().px = ''; hoist(); renderPanel(); };
  /* sur le bateau (le vrai modèle est refait à chaque voyage) */
  const origVeh = makeVehicleMesh;
  makeVehicleMesh = function (kind) {
    const v = origVeh.apply(this, arguments), f = S && DR().px;
    if (okFlag(f) && (!kind || kind === 'boat')) { const p = flagPole(f, 3.2, 2.1); p.position.set(0, 0.9, -3); v.g.add(p); const an = v.anim; v.anim = t => { an(t); p.userData.wave(t); }; }
    return v;
  };
  HOOK.world.push(() => {
    if (!W || !W.baseIsle) return; const f = houseNow().k2flag; if (!okFlag(f)) return;
    const p = K.spot('drapeau', [[5.4, -6.4], [-5.4, -6.4], [6, -5], [-6, -5]], 0.4); if (!p) return;
    const g = flagPole(f, 5.2, 2.6); g.position.set(p.x, hAt(p.x, p.z), p.z); worldGroup.add(g); animated.push(g.userData.wave); colliders.push({x: p.x, z: p.z, r: 0.25});
  });
  HOOK.start.push(() => { if (S.house && DR().px) S.house.k2flag = DR().px; });
  K.add({cmd: '/drapeau', panel: 'k2_drapeau', cat: 'collection', title: '🏴 Mon drapeau', desc: 'Dessine ton drapeau, carré par carré : il flotte sur ton bateau et devant ta maison.'});

  /* ================= Mur de graffitis : 12 × 6 dessins de 12 × 12 points, un par joueur et par mois ================= */
  const COLS = 12, ROWS = 6, WL = {d: null, at: 0, cv: null, admin: false};
  const drawWall = (g, d, s) => { g.fillStyle = '#d8d2c4'; g.fillRect(0, 0, COLS * 12 * s, ROWS * 12 * s); ((d && d.tiles) || []).forEach(t => K.draw(g, t.pixels, 12, (t.slot % COLS) * 12 * s, Math.floor(t.slot / COLS) * 12 * s, s)); g.strokeStyle = 'rgba(60,50,40,.35)'; for (let x = 0; x <= COLS; x++) g.strokeRect(x * 12 * s, 0, 0, ROWS * 12 * s); for (let y = 0; y <= ROWS; y++) g.strokeRect(0, y * 12 * s, COLS * 12 * s, 0); };
  const paintWall = () => { if (WL.cv && WL.d && WL.d.month === WL.d.now) { drawWall(WL.cv.g, WL.d, 6); WL.cv.tex.needsUpdate = true; } };
  const loadWall = async m => { let r; try { r = await api('GET', '/wall' + (m ? '?month=' + m : '')); } catch (e) { return; } if (r.ok) { WL.d = r.data; WL.at = performance.now(); paintWall(); K.refresh('k2_graffitis'); } };
  const monthTxt = m => new Date(Date.UTC(Math.floor(m / 100), m % 100 - 1, 1)).toLocaleDateString(window.__LANG ? 'en-GB' : 'fr-FR', {month: 'long', year: 'numeric', timeZone: 'UTC'});
  PANELS.k2_graffitis = {
    title: () => '🎨 Mur de graffitis',
    html: () => {
      if (!K.online()) return item('Il faut un compte', 'Le mur est le même pour tous les joueurs : connecte-toi avec un compte en ligne.');
      const d = WL.d; if (!d) return item('Chargement…', 'Un instant.');
      const now = d.month === d.now, c = document.createElement('canvas'); c.width = COLS * 48; c.height = ROWS * 48; drawWall(c.getContext('2d'), d, 4); const mine = d.tiles.find(t => t.mine);
      return item(now ? `Le mur de ${monthTxt(d.month)}` : `📷 Souvenir : ${monthTxt(d.month)}`, now ? 'Un petit carré par joueur et par mois. Touche un carré vide pour dessiner. Le 1er du mois, le mur est effacé, et la photo reste ici en souvenir.' : 'Le mur de ce mois-là, comme il était à la fin.')
        + `<div class="item"><img id="k2wall" ${now ? `data-pgrid="${COLS},${ROWS}"` : ""} src="${c.toDataURL()}" alt="" style="width:100%;image-rendering:pixelated;cursor:pointer;touch-action:manipulation"><small id="k2wallt">${now ? (mine ? 'Ton dessin est sur le mur. Touche-le pour le changer.' : 'Touche un carré vide pour dessiner.') : ''}</small></div>`
        + (now && IS_ADMIN && S.cheats ? row(btn('k2_muradm', WL.admin ? '🧽 Touche le dessin à effacer…' : '🧽 Effacer un dessin (admin)', '', WL.admin ? 'red' : 'alt')) : '')
        + (d.months.length || !now ? `<div class="item"><b>Les murs d’avant</b><div class="bgrid">${(now ? [] : [btn('k2_murm', 'Le mur de ce mois', ` data-k="${d.now}"`, 'green')]).concat(d.months.map(m => btn('k2_murm', '📷 ' + monthTxt(m), ` data-k="${m}"`, 'alt'))).join('')}</div></div>` : '');
    }
  };
  ACTS.k2_murm = b => loadWall(+b.dataset.k); ACTS.k2_muradm = () => { WL.admin = !WL.admin; renderPanel(); };
  document.addEventListener('click', async ev => {
    if (!ev.target || ev.target.id !== 'k2wall' || !WL.d || WL.d.month !== WL.d.now) return;
    const r = ev.target.getBoundingClientRect(), slot = Math.min(COLS - 1, Math.floor((ev.clientX - r.left) / r.width * COLS)) + COLS * Math.min(ROWS - 1, Math.floor((ev.clientY - r.top) / r.height * ROWS)), t = WL.d.tiles.find(x => x.slot === slot);
    if (WL.admin) { if (!t) return; const d = await K.call('POST', `/admin/wall/${slot}/clear`); if (d) { WL.d = d; WL.admin = false; paintWall(); K.refresh('k2_graffitis'); } return; }
    if (t && !t.mine) { const el = document.getElementById('k2wallt'); if (el) el.textContent = `Dessin de ${t.pseudo}`; return; }
    const mine = WL.d.tiles.find(x => x.mine);
    K.pixelEditor('🎨 Mon graffiti', 12, 12, mine ? mine.pixels : '', 'Un seul carré par mois : tu peux le changer quand tu veux.', async px => { const d = await K.call('POST', '/wall', {slot, pixels: px}); if (d) { WL.d = d; paintWall(); K.ok('🎨 Ton dessin est sur le mur de l’Île de départ !'); openPanel('k2_graffitis'); } });
  });
  HOOK.world.push(() => {
    WL.cv = null; if (!W || !W.depart) return;
    const x = -46, z = 2, y = hAt(x, z), a = Math.atan2(-x, 8 - z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = a; worldGroup.add(g);
    const w = B(12.8, 7, 0.6, 0x9a8f80); w.position.y = 3.5; g.add(w); const cap = B(13.4, 0.5, 1, 0x6b5a4a); cap.position.y = 7.2; g.add(cap);
    WL.cv = K.canvasMesh(12, 6, COLS * 72, ROWS * 72); WL.cv.mesh.position.set(0, 3.5, 0.33); g.add(WL.cv.mesh); drawWall(WL.cv.g, WL.d && WL.d.month === WL.d.now ? WL.d : null, 6); WL.cv.tex.needsUpdate = true;
    for (let k = -5; k <= 5; k++) colliders.push({x: x + Math.cos(a) * k * 1.2, z: z - Math.sin(a) * k * 1.2, r: 0.7});
    addLabel(g, 8.4, '🎨 Mur de graffitis', 'portal');
    interactables.push({pos: new THREE.Vector3(x + Math.sin(a) * 2.5, 0, z + Math.cos(a) * 2.5), r: 5, label: 'Dessiner sur le mur (E)', action: () => CMDS['/graffitis']()});
    if (K.online() && performance.now() - WL.at > 60000) setTimeout(() => loadWall(), 1500);
  });
  K.add({cmd: '/graffitis', cat: 'joueurs', title: '🎨 Mur de graffitis', desc: 'Un grand mur sur l’Île de départ : chacun y dessine un petit carré. Il est effacé chaque mois, avec une photo souvenir.', run: () => { WL.admin = false; openPanel('k2_graffitis'); if (K.online()) loadWall(); }});

  /* ================= Mélodie : 16 temps, 8 notes ================= */
  const NOTES = [60, 62, 64, 65, 67, 69, 71, 72], NAMES = ['do', 'ré', 'mi', 'fa', 'sol', 'la', 'si', 'do'], ML = () => K.data('melodie', {n: '................', bell: 0});
  const COL = ['#e53935', '#ff8a3d', '#ffc933', '#5fbf4a', '#1f9a8a', '#3a8dff', '#7b3fbf', '#ff6ba8'], okMel = m => typeof m === 'string' && /^[0-7.]{16}$/.test(m) && /[0-7]/.test(m);
  let timer = null;
  function play(m, mark) {
    clearInterval(timer); try { if (!actx) audioInit(); } catch (e) { void e; } let i = 0;
    timer = setInterval(() => { if (i >= 16) { clearInterval(timer); if (mark) mark(-1); return; } if (mark) mark(i); const c = m[i++]; if (c !== '.' && actx) { const f = 440 * Math.pow(2, (NOTES[+c] - 69) / 12); try { tone(f, 0.7, {type: 'triangle', vol: 0.22, rev: 0.3}); tone(f * 2, 0.35, {type: 'sine', vol: 0.06}); } catch (e) { void e; } } }, 210);
  }
  function compose() {
    let m = ML().n.split('');
    const o = K.overlay('k2mel', '🎼 Ma mélodie', `<small>Touche une case pour poser une note : en bas c’est grave, en haut c’est aigu. Une note par colonne.</small><div data-g style="display:grid;grid-template-columns:34px repeat(16,1fr);gap:2px;margin:8px 0;touch-action:manipulation"></div><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn" data-p>▶️ Écouter</button><button class="btn green" data-s>🔔 En faire ma sonnerie</button><button class="btn alt" data-c>Tout effacer</button></div>`, () => clearInterval(timer));
    const g = o.body.querySelector('[data-g]');
    const paint = at => { g.innerHTML = ''; for (let r = 7; r >= 0; r--) { const l = document.createElement('small'); l.textContent = NAMES[r]; g.appendChild(l); for (let c = 0; c < 16; c++) { const b = document.createElement('button'); b.dataset.r = r; b.dataset.col = c; b.setAttribute('aria-label', `${NAMES[r]} ${c + 1}`); const on = m[c] === String(r); b.style.cssText = `height:32px;min-width:0;padding:0;border-radius:5px;border:1px solid #1d234055;background:${on ? COL[r] : c === at ? '#fff1b8' : c % 4 < 2 ? '#f4f1ea' : '#e6e1d6'}`; g.appendChild(b); } } };
    g.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; const c = +b.dataset.col, r = b.dataset.r; m[c] = m[c] === r ? '.' : r; if (m[c] !== '.') { try { if (!actx) audioInit(); tone(440 * Math.pow(2, (NOTES[+r] - 69) / 12), 0.5, {type: 'triangle', vol: 0.2}); } catch (e) { void e; } } paint(); });
    o.body.querySelector('[data-p]').onclick = () => { ML().n = m.join(''); play(m.join(''), paint); };
    o.body.querySelector('[data-c]').onclick = () => { m = '................'.split(''); paint(); };
    o.body.querySelector('[data-s]').onclick = () => { const s = m.join(''); if (!okMel(s)) { K.bad('Pose au moins une note'); return; } ML().n = s; ML().bell = 1; S.house.k2mel = s; K.save(); K.ok('🔔 C’est la sonnerie de ta maison !'); o.close(); };
    paint();
  }
  HOOK.start.push(() => { if (S.house && ML().bell && okMel(ML().n)) S.house.k2mel = ML().n; });
  HOOK.world.push(() => {
    const H = houseNow(); if (!W || !W.baseIsle || !H.porte || !okMel(H.k2mel)) return; const m = H.k2mel, x = 1.9, z = -7.6, y = hAt(x, z);
    const post = B(0.16, 1.3, 0.16, 0x6b4a2e), bell = mesh(new THREE.ConeGeometry(0.26, 0.36, 10), 0xffc933, {shininess: 120}); post.position.set(x, y + 0.65, z); bell.position.set(x, y + 1.45, z); worldGroup.add(post, bell); let ring = 0; animated.push(() => { ring = Math.max(0, ring - 0.02); bell.rotation.z = Math.sin(time * 18) * 0.5 * Math.min(1, ring); });
    interactables.push({pos: new THREE.Vector3(x, 0, z), r: 1.3, label: 'Sonner (E)', action: () => { ring = 3.4; play(m); }});
  });
  K.add({cmd: '/melodie', run: compose, cat: 'collection', title: '🎼 Ma mélodie', desc: 'Pose des notes sur une ligne, écoute, et fais-en la sonnerie de ta maison.'});

  /* ================= Cartes postales ================= */
  const PC = {img: null, list: null, to: '', text: ''}, MX = () => K.data('carte', {show: null, seen: 0});
  const loadCards = async quiet => { let r; try { r = await api('GET', '/postcards'); } catch (e) { return; } if (!r.ok || !r.data || !Array.isArray(r.data.cards)) return; PC.list = r.data.cards; const top = PC.list[0]; if (top && top.id > MX().seen) { if (!quiet || MX().seen >= 0) toast(`💌 Carte postale de ${top.from} ! (/cartepostale)`, '#ffc933'); MX().seen = top.id; persist(); } K.refresh('k2_cartes'); };
  PANELS.k2_cartes = {
    title: () => '💌 Cartes postales',
    html: () => {
      if (!K.online()) return item('Il faut un compte', 'Les cartes postales marchent avec un compte en ligne.');
      let h = item('Une photo, un mot', 'Place-toi devant un beau paysage, prends la photo, écris ton mot au dos, et envoie la carte à un ami.');
      h += `<div class="item"><b>Envoyer une carte</b>${PC.img ? `<img src="${PC.img}" alt="" style="width:100%;border:6px solid #fff;box-shadow:0 2px 8px #0004;box-sizing:border-box">` : ''}${row(btn('k2_cphoto', PC.img ? '📸 Reprendre la photo' : '📸 Prendre la photo ici', '', PC.img ? 'alt' : 'green') + (PC.img ? btn('k2_cdeco', '🎨 Décorer') : ''))}${PC.img ? row(K.input('k2cpto', 'À qui ? (pseudo)', 40, PC.to)) + row(K.input('k2cptx', 'Ton mot au dos de la carte', 160, PC.text)) + row(btn('k2_cpsend', '💌 Envoyer', '', 'green')) : ''}</div>`;
      if (!PC.list) return h + item('Chargement…', 'Un instant.');
      h += `<b>Mes cartes reçues (${PC.list.length})</b>`;
      PC.list.forEach(c => { const on = MX().show && MX().show.id === c.id; h += `<div class="item"><img src="${esc(c.image)}" alt="" style="width:100%;border:6px solid #fff;box-shadow:0 2px 8px #0004;box-sizing:border-box"><b>${esc(c.from)}</b><small>« ${esc(c.text)} »<br>${new Date(c.at).toLocaleDateString(window.__LANG ? 'en-GB' : 'fr-FR')}</small>${row(btn('k2_cpshow', on ? '✅ Affichée chez moi' : '🖼️ Afficher chez moi', ` data-k="${c.id}"`, on ? 'green' : 'alt') + btn('k2_cpdel', '🗑️', ` data-k="${c.id}" aria-label="Jeter la carte"`, 'red'))}</div>`; });
      return h;
    }
  };
  ACTS.k2_cphoto = () => { PC.to = K.val('k2cpto') || PC.to; PC.text = K.val('k2cptx') || PC.text; PC.img = K.photo(); if (!PC.img) K.bad('La photo n’a pas pu être prise'); else sfx('click'); renderPanel(); };
  ACTS.k2_cdeco = () => { PC.to = K.val('k2cpto') || PC.to; PC.text = K.val('k2cptx') || PC.text; const p = panelOpen; if (PC.img) window.decore244(PC.img, u => { PC.img = u; openPanel(p); }); }; /* liste 9 : cadres et autocollants */
  ACTS.k2_cpsend = async b => { PC.to = K.val('k2cpto'); PC.text = K.val('k2cptx'); if (!PC.to || !PC.text) { K.bad('Écris le pseudo de ton ami et ton mot'); return; } b.disabled = true; const d = await K.call('POST', '/postcards', {to: PC.to, text: PC.text, image: PC.img}); b.disabled = false; if (d) { PC.img = null; PC.text = ''; sfx('item', 0.2); K.ok(`💌 Carte envoyée à ${d.to} !`); renderPanel(); } };
  ACTS.k2_cpdel = async b => { const id = +b.dataset.k, d = await K.call('POST', `/postcards/${id}/delete`); if (d) { PC.list = d.cards; if (MX().show && MX().show.id === id) MX().show = null; K.save(); renderPanel(); } };
  ACTS.k2_cpshow = b => { const c = PC.list.find(x => x.id === +b.dataset.k), on = MX().show && MX().show.id === c.id; MX().show = on ? null : {id: c.id, from: c.from}; K.save(); if (!on) K.ok('🖼️ Ta carte est accrochée dans ton salon !'); if (inMyHouse()) buildWorld(worldId); renderPanel(); };
  HOOK.world.push(id => {
    if (id !== 'chez_moi' || MP.visit || !MX().show) return; const s = MX().show;
    const hang = () => { const c = (PC.list || []).find(x => x.id === s.id); if (!c || worldId !== 'chez_moi') return; const im = new Image(); im.onload = () => { const t = new THREE.Texture(im); t.needsUpdate = true; const g = new THREE.Group(), fr = B(1.9, 1.3, 0.08, 0x8b5a2b), ph = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.08), new THREE.MeshBasicMaterial({map: t})); ph.position.z = 0.05; g.add(fr, ph); g.position.set(4.2, 2.6, -5.72); worldGroup.add(g); addLabel(g, 0.95, `💌 ${esc(c.from)}`, 'npc'); }; im.src = c.image; };
    if (PC.list) hang(); else if (K.online()) loadCards(true).then(hang);
  });
  K.poke.carte = () => loadCards();
  HOOK.start.push(() => { PC.list = null; setTimeout(() => { if (S && K.online()) loadCards(true); }, 9000); });
  K.add({cmd: '/cartepostale', cat: 'joueurs', title: '💌 Cartes postales', desc: 'Prends une photo, écris un mot au dos et envoie la carte à un ami. Il peut l’afficher chez lui.', run: () => { openPanel('k2_cartes'); if (K.online()) loadCards(true); }});
  TUTO_EXTRA.push({t: '🎨 Dessine, compose, écris', d: 'Dessine ton drapeau (/drapeau), un graffiti sur le grand mur de l’Île de départ (/graffitis), compose la sonnerie de ta maison (/melodie) et envoie des cartes postales (/cartepostale).'});
})();
