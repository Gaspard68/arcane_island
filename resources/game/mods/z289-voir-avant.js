/* ===== Liste 12, étape 2 : voir avant d'acheter ou de jouer : essayer un bouclier ou une teinture, la ferme animée, l'aperçu transparent sur la Base,
   choisir ses montures par leur portrait, les trophées en 3D et une vraie photo dans chaque fenêtre de jeu ===== */
(() => {
  'use strict';
  const K = window.K2, NX = window.NX, {btn, row} = K, F3 = K.tests.fen220, sin = Math.sin, cos = Math.cos;

  /* ================= les petites images en 3D, dessinées une par une ================= */
  const IMG = {}, SOMBRE = new THREE.MeshBasicMaterial({color: 0x2b2f4a});
  const MODELES = {
    tr: (k, on) => { const T = window.trophees289, t = T.liste.find(q => q.id === k), g = T.faire(t); g.traverse(o => { if (!on) { if (o.isSprite) o.visible = false; else if (o.isMesh) o.material = SOMBRE; } }); return {g, a: 0.45, z: 1}; },
    bo: k => { const g = window.bouclier289.faire(k); g.position.set(0, 0, 0); return {g, a: -1.05, z: 1}; }
  };
  function image(cle) {
    if (IMG[cle]) return IMG[cle]; const [t, k, on] = cle.split(':'), o = MODELES[t](k, on === '1'), B3 = F3.scene3(), r = B3.lr, sc = B3.ls, cam = new THREE.PerspectiveCamera(30, 1, 0.05, 100), vif = F3.V3.on, m = new THREE.Vector2(), pr = r.getPixelRatio(); r.getSize(m);
    if (vif) vif.g.visible = false; sc.add(o.g);
    try { const b = F3.boite(o.g), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), d = Math.max(s.x, s.y, s.z, 0.2) * 2.15; r.setPixelRatio(1); r.setSize(160, 160, false); cam.position.set(c.x + sin(o.a) * d, c.y + d * 0.18, c.z + cos(o.a) * d); cam.lookAt(c); r.render(sc, cam); IMG[cle] = r.domElement.toDataURL('image/png'); }
    catch (e) { console.warn('image 289', cle, e); IMG[cle] = ''; }
    sc.remove(o.g); if (vif) vif.g.visible = true; r.setPixelRatio(pr); r.setSize(m.x, m.y, false); return IMG[cle];
  }
  const remplir = () => { const e = document.querySelector('#panelBody img[data-i289]:not([src])'); if (!e) return; const u = image(e.dataset.i289); if (u) e.src = u; else e.remove(); setTimeout(remplir, 0); };

  /* ================= n° 11 : essayer un bouclier ou une teinture ================= */
  function essaie(t, k0) {
    const av = panelOpen, L = Object.keys(t === 'bo' ? window.bouclier289.liste : window.teinte289.liste); let k = k0, h, w, objets, arc = null;
    const vire = () => { if (F3.V3.on) { BESTI.ls.remove(F3.V3.on.g); F3.V3.on = null; } };
    const o = K.overlay('essai289', '<span data-t></span>', '<div class="vue220" data-v></div><div data-i style="margin:8px 0;text-align:center"></div><div class="row" data-b style="gap:6px;flex-wrap:wrap;justify-content:center"></div>', () => { vire(); if (av && !panelOpen) openPanel(av); });
    const q = s => o.wrap.querySelector(s);
    function dessine() {
      vire(); h = F3.heros(); const g = new THREE.Group(); g.add(h.g); const id = curWeaponId(); w = null; if (id && WEAPONS[id]) { w = makeWeaponMesh(id); (w.userData.left ? h.handL : h.hand).add(w); if (w.userData.rest != null) w.rotation.x = w.userData.rest; }
      if (t === 'bo') h.armL.add(window.bouclier289.faire(k)); else { const pieces = []; h.g.traverse(x => { if (x.isMesh && x.userData.armorPiece) pieces.push(x); }); objets = window.teinte289.met((w ? [w] : []).concat(pieces), k); arc = k === 'arc' ? objets : null; }
      const c = new THREE.Color(); window.montrer220(q('[data-v]'), {g, yaw: t === 'bo' ? -0.75 : 0.55, y: 1.2, rad: 1.75, anim: s => { walkAnim(h, s, 0); if (t === 'bo') { const p = Math.max(0, sin(s * 1.6)); h.armL.rotation.x = -1.15 * p; h.armL.rotation.y = 0.5 * p; } if (arc) arc.forEach((x, i) => x.material.color.copy(c.setHSL((s / 4 + i * 0.03) % 1, 0.85, 0.55))); }});
    }
    function textes() {
      let nom, info, act;
      if (t === 'bo') { const d = window.bouclier289.liste[k], a = window.bouclier289.a(), own = a.own[k]; nom = `🛡️ ${__t(d.name)}`; info = __tt`Bloque ${Math.round(d.pct * 100)} % de chaque coup.`; act = own ? (a.on === k ? `<b>${__t('✅ Tu le portes')}</b>` : btn('', __t('Le porter'), ' data-k="prend"', 'green')) : btn('', __tt`Acheter (${fmt(d.price)} $)`, ` data-k="achete"${S.gold >= d.price ? '' : ' disabled'}`, 'green'); }
      else { const d = window.teinte289.liste[k], a = window.teinte289.a(), own = a.owned[k]; nom = `🎨 ${__t(d[0])}`; info = __t('Ton arme et ton armure avec cette couleur.'); act = own ? `<b>${__t('✅ Tu as cette teinture')}</b>` : btn('', __tt`Acheter (${fmt(window.teinte289.prix)} $)`, ` data-k="achete"${S.gold >= window.teinte289.prix ? '' : ' disabled'}`, 'green'); }
      q('[data-t]').innerHTML = nom; q('[data-i]').innerHTML = `<small>${info}</small>`; q('[data-b]').innerHTML = btn('', '◀', ` data-k="av" aria-label="${__t('Celui d’avant')}"`, 'alt') + act + btn('', '▶', ` data-k="ap" aria-label="${__t('Celui d’après')}"`, 'alt');
    }
    const tout = () => { dessine(); textes(); }; tout();
    o.wrap.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b || b.disabled) return; e.stopPropagation(); const a = b.dataset.k; if (a === 'av' || a === 'ap') { k = L[(L.indexOf(k) + (a === 'av' ? L.length - 1 : 1)) % L.length]; tout(); return; } if (t === 'bo') ACTS[a === 'achete' ? 'sh117buy' : 'sh117']({dataset: {k}}); else ACTS.teint_buy({dataset: {k}}); textes(); });
  }
  ACTS.ess289 = b => essaie(b.dataset.t, b.dataset.k);

  /* ================= n° 12 : ta ferme, animée, avec ce qu'il y a à ramasser ================= */
  const FE = {sig: '', o: null, yaw: 0.35};
  function ferme() {
    const vue = document.getElementById('ferme289'); if (!vue) return; const R3 = window.ferme289, ks = Object.keys(R3.AN), sig = ks.map(k => R3.cnt(k) + '/' + Math.min(8, R3.ready(k))).join();
    if (FE.sig !== sig || !FE.o) {
      FE.sig = sig; const g = new THREE.Group(), A = [], put = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; }; put(CYL(5.4, 5.6, 0.3, 0x7ccf5a, 40), 0, -0.15, 0); put(CYL(5.6, 5.1, 0.5, 0x9b7a4a, 40), 0, -0.5, 0);
      for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2; put(B(0.14, 0.7, 0.14, 0xf4efe2), cos(a) * 5.15, 0.35, sin(a) * 5.15); const l = put(B(1.08, 0.09, 0.07, 0xf4efe2), cos(a + 0.105) * 5.15, 0.45, sin(a + 0.105) * 5.15); l.rotation.y = -a - 0.105 + Math.PI / 2; }
      ks.forEach((k, z) => { const n = R3.cnt(k), cz = (z - 1) * 2.7; for (let i = 0; i < Math.max(1, n); i++) { const a = R3.faire(k); a.x = a.x0 = (i - (Math.max(1, n) - 1) / 2) * (k === 'poule' ? 1.05 : 1.8) - 0.8; a.z0 = cz; a.ph = i * 1.9 + z; if (!n) a.g.traverse(m => { if (m.isMesh) m.material = SOMBRE; }); a.vide = !n; a.g.scale.multiplyScalar(k === 'poule' ? 1.5 : 1.1); put(a.g, a.x0, 0, cz); A.push(a); }
        const q = Math.min(8, R3.ready(k)); if (q) { put(B(1.3, 0.3, 0.9, 0x9b6a3a), 3.6, 0.15, cz); for (let i = 0; i < q; i++) { const x = 3.15 + i % 4 * 0.3, y = 0.42, dz = cz - 0.18 + (i > 3 ? 0.36 : 0); if (k === 'poule') put(SPH(0.13, 0xfff3dc), x, y, dz).scale.y = 1.3; else if (k === 'vache') { put(CYL(0.1, 0.1, 0.32, 0xffffff, 10), x, y + 0.08, dz); put(CYL(0.05, 0.05, 0.1, 0x3a8dff, 8), x, y + 0.28, dz); } else put(SPH(0.17, 0xf4f1ea), x, y + 0.03, dz); } } });
      FE.o = {g, yaw: FE.yaw, y: 0.6, rad: 3.1, anim: t => A.forEach(a => { if (a.vide) return; const s = sin(t * 0.35 + a.ph), v = cos(t * 0.35 + a.ph); a.g.position.x = a.x0 + s * 0.5; a.g.position.z = a.z0 + sin(t * 0.23 + a.ph) * 0.5; a.g.rotation.y = v > 0 ? 0 : Math.PI; if (a.legs) a.legs.forEach((l, i) => { l.rotation.z = sin(t * 7 + i * Math.PI) * 0.35 * Math.min(1, Math.abs(v) * 2); }); if (a.head) a.head.rotation.z = Math.max(0, sin(t * 0.9 + a.ph)) * (a.kind === 'poule' ? -0.7 : -0.35); })};
    }
    window.montrer220(vue, FE.o);
  }

  /* ================= n° 15 : choisir une monture en touchant son portrait ================= */
  const CH = {i: 0, v: {}, L: {}};
  K.portraits = (id, slots, montures, nom) => {
    const cle = montures.length + ':' + id; if (!CH.v[id] || CH.cle !== cle || !document.getElementById('por289')) { CH.v[id] = slots ? [0, 1, 2].map(i => String(slots[i] || '')) : ['']; CH.cle = cle; CH.i = 0; } CH.L[id] = {slots, montures, nom}; return `<div id="por289" data-id="${id}">${corps(id)}</div>`;
  };
  function corps(id) {
    const {slots, montures, nom} = CH.L[id], v = CH.v[id], im = m => monImg(m.type, m, ''), ici = slots ? v[CH.i] : v[0], trouve = u => montures.find(m => String(m.uid) === String(u));
    let h = v.map((u, i) => `<input type="hidden" id="${id}${slots ? i : ''}" value="${esc(u)}">`).join('');
    if (slots) h += `<div class="soc289">${v.map((u, i) => { const m = trouve(u); return `<button class="btn ${i === CH.i ? 'gold' : 'alt'}" data-act="por289s" data-i="${i}" aria-pressed="${i === CH.i}"><b>${nom(i)}</b>${m ? im(m) + `<small>${mountNm(m)}</small>` : `<span class="vid289">＋</span><small>${__t('Vide')}</small>`}</button>`; }).join('')}</div>`;
    h += `<div class="gal220 por289">${slots && ici ? `<button class="btn red" data-act="por289" data-u=""><span class="vid289">✕</span>${__t('Laisser vide')}</button>` : ''}${montures.slice().sort((a, b) => (MOUNTS[b.type].speed || 0) - (MOUNTS[a.type].speed || 0)).slice(0, 200).map(m => { const pris = v.includes(String(m.uid)); return `<button class="btn ${String(m.uid) === String(ici) ? 'green' : 'alt'}" data-act="por289" data-u="${m.uid}" aria-pressed="${pris}"${pris && String(m.uid) !== String(ici) ? ' disabled' : ''}>${im(m)}<span>${mountNm(m)}</span></button>`; }).join('')}</div>`; return h;
  }
  const revoir = () => { const e = document.getElementById('por289'); if (e) { const g = e.querySelector('.por289'), y = g ? g.scrollTop : 0; e.innerHTML = corps(e.dataset.id); const g2 = e.querySelector('.por289'); if (g2) g2.scrollTop = y; monFill(); } };
  ACTS.por289s = b => { CH.i = +b.dataset.i; revoir(); };
  ACTS.por289 = b => { const id = document.getElementById('por289').dataset.id, s = CH.L[id].slots; CH.v[id][s ? CH.i : 0] = b.dataset.u; sfx('click', 0.15); revoir(); };

  /* ================= n° 13 : l'aperçu transparent sur ta Base, avant de payer ================= */
  const AP = {k: null, g: [], att: null}, NOM = {b031: '🎏 Le bassin', b034: '🌳 La cabane dans l’arbre', b035: '🏊 La piscine', b036: '🤸 Le trampoline', b039: '🌿 La serre'};
  const achete = k => { const d = window.APERCU[k].D(); return k === 'b039' ? d.lvl : d.bought; };
  function retire() { AP.g.forEach(g => g.parent && g.parent.remove(g)); AP.g = []; AP.k = null; NX.bar('ap289', null); }
  function pose(k) {
    retire(); if (!W || !W.baseIsle || MP.visit || achete(k)) return; const A = window.APERCU[k], d = A.D(), n = [colliders.length, interactables.length, animated.length], avant = new Set(worldGroup.children), ch = k === 'b039' ? 'lvl' : 'bought', v0 = d[ch];
    /* on construit pour de vrai, puis on ne garde que l'image : ni murs, ni boutons, et rien n'est acheté */
    try { d[ch] = 1; A.build(); } finally { d[ch] = v0; colliders.length = n[0]; interactables.length = n[1]; animated.length = n[2]; } AP.g = worldGroup.children.filter(o => !avant.has(o)); A.build();
    if (!AP.g.length) { K.bad('Il n’y a plus de place près de ta maison : range un peu ta Base.'); return; } AP.k = k;
    AP.g.forEach(g => g.traverse(o => { if (o.isSprite) o.visible = false; if (!o.isMesh || !o.material) return; o.castShadow = false; o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = Math.min(0.55, (o.material.opacity || 1) * 0.55); if (o.material.emissive) o.material.emissive.setHex(0x1c4a70); o.material.depthWrite = false; }));
    const b = new THREE.Box3().setFromObject(AP.g[0]), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), l = Math.max(s.x, s.z) / 2 + 2.2; let best = null; for (let i = 0; i < 16; i++) { const a = Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4, x = c.x + cos(a) * l, z = c.z + sin(a) * l; if (!colliders.some(q => Math.hypot(q.x - x, q.z - z) < (q.r || 0.5) + 0.6) && !portals.some(q => q.pos && Math.hypot(q.pos.x - x, q.pos.z - z) < 4)) { best = [x, z]; break; } } if (best) { if (player.riding) setRiding(false); player.pos.set(best[0], 0, best[1]); player.jy = groundAt(best[0], best[1]); player.rot = Math.atan2(c.x - best[0], c.z - best[1]); }
    NX.bar('ap289', `<span class="et289">👻 ${__t(NOM[k])} · ${fmt(A.prix)} $</span><button class="btn green" data-b="oui"${S.gold >= A.prix ? '' : ' disabled'}>${__t('✅ Je l’achète')}</button><button class="btn alt" data-b="non">${__t('Enlever l’aperçu')}</button>`, r => { const q = AP.k; if (r === 'non') { retire(); return; } if (!q || S.gold < window.APERCU[q].prix) return; retire(); openPanel(q); ACTS[q + '_buy']({dataset: {k: '1'}}); }); K.ok('👻 Voilà ce que ça donnera. Rien n’est encore acheté !');
  }
  ACTS.ap289 = b => { const k = b.dataset.k; if (!window.APERCU[k] || achete(k)) return; if (MP.visit) { K.bad('Tu es en visite : reviens d’abord sur ta Base.'); return; } closePanel(); if (W.baseIsle) pose(k); else travel('base', 'center', '🏝️ ' + WORLDS.base.name, () => { AP.att = [k, 0.6]; }); };
  HOOK.travel.push(retire); HOOK.world.push(() => { if (AP.k) retire(); }); HOOK.tick.push(dt => { if (AP.att && !voyage && W && W.baseIsle && (AP.att[1] -= dt) <= 0) { const k = AP.att[0]; AP.att = null; pose(k); } if (AP.k) { const o = 0.36 + 0.14 * sin(time * 2.4); AP.g.forEach(g => g.traverse(q => { if (q.isMesh) q.material.opacity = o; })); } });
  Object.keys(NOM).forEach(k => { const h0 = PANELS[k].html; PANELS[k].html = function () { const h = h0.apply(this, arguments); return achete(k) ? h : h + `<div class="item"><b>${__t('👻 Voir avant d’acheter')}</b><small>${__t('Regarde-le en transparent sur ta Base, à sa vraie place, sans rien payer.')}</small>${row(btn('ap289', __t('👀 Voir sur ma Base'), ` data-k="${k}"`, 'violet'))}</div>`; }; });

  /* ================= n° 17 : une vraie photo dans chaque fenêtre de jeu ================= */
  const PH = new Set(/*fr*/'k2_sac k2_bouee k2_ninja k2_foot nx_banque nx_kite k2_chaises k2_prisonnier k2_hockey k2_oie k2_ricochet k2_dominos k2_ski k2_des k2_babyfoot k2_petanque k2_relais k2_escape k2_jetski k2_orchestre k2_pyramide k2_joute k2_escrime k2_soleil k2_lave k2_patate k2_objet k2_pistolets k2_maquette k2_soiree k2_chevaux k2_tourblocs k2_adeux k2_dragon k2_ciel k2_train k2_maestro k2_cuisine k2_mur k2_gendarmes k2_glace k2_toupies k2_mikado k2_wagonnet k2_slalom'.split(' '));
  const rp0 = renderPanel; renderPanel = function () {
    const r = rp0.apply(this, arguments); try { if (!panelOpen) return r; const b = $('#panelBody');
      if (PH.has(panelOpen) && !b.querySelector('.jeu289')) { const i = new Image(); i.className = 'jeu289'; i.alt = ''; i.loading = 'lazy'; i.src = `/images/jeux/${panelOpen}.webp`; i.onerror = () => i.remove(); b.prepend(i); }
      if (panelOpen === 'ferme') ferme(); if (b.querySelector('img[data-i289]')) setTimeout(remplir, 0);
    } catch (e) { console.warn('289', e); } return r;
  };
  const st = document.createElement('style'); st.textContent = /*fr*/'.im289{width:84px;height:84px;object-fit:contain;display:block;margin:0 auto}.ph289{width:100%;max-width:440px;aspect-ratio:16/9;object-fit:cover;border:3px solid var(--ink);border-radius:12px;display:block;margin:6px auto}.jeu289{width:100%;max-height:min(34vh,300px);object-fit:cover;border:3px solid var(--ink);border-radius:14px;display:block;box-sizing:border-box;margin-bottom:8px;flex:none}.vue289{height:min(34vh,270px)!important;flex:none}.soc289{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px 0}.soc289 .btn{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px;white-space:normal}.soc289 .monph,.por289 .monph{width:62px;height:62px;object-fit:contain}.vid289{font-size:30px;line-height:62px;height:62px}.por289{max-height:46vh;overflow:auto;padding:2px}.et289{background:#1d2340e6;color:#fff;border-radius:12px;padding:8px 12px;font-weight:700}'; document.head.appendChild(st);
  K.tests.voir289 = {image, essaie, pose, retire, AP, MODELES, PH};
})();
