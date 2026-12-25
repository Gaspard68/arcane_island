/* ===== Brouillon 040 : Mur de photos — accroche tes photos chez toi (/murphotos) ===== */
(() => {
  'use strict';

  /* Les photos du mode photo (touche Y) sont téléchargées, pas gardées dans la partie : ici on garde de petites
     images (environ 5 Ko chacune) dans la sauvegarde, pour les retrouver depuis n'importe quel appareil.
     Trois façons d'en ajouter : le bouton « Accrocher chez moi » du mode photo, « Prendre une photo maintenant »,
     ou une de tes photos partagées dans la galerie (/galerie, compte en ligne). */
  SAVE_MAPS.push('b040');
  const MAX = 6, TW = 192, TH = 108, MAX_LEN = 14000, PRICE = 1500;
  const ROOMS_OK = {salon: 'Salon', chambre: 'Chambre', cuisine: 'Cuisine', atelier: 'Atelier'};
  function D() {
    if (!S.b040 || typeof S.b040 !== 'object' || Array.isArray(S.b040)) S.b040 = {};
    const d = S.b040; if (!Array.isArray(d.pics)) d.pics = [];
    d.pics = d.pics.filter(p => p && typeof p.d === 'string' && p.d.startsWith('data:image/jpeg;base64,') && p.d.length <= MAX_LEN).slice(0, MAX);
    if (!ROOMS_OK[d.room]) d.room = 'salon';
    return d;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const visiting = () => typeof MP !== 'undefined' && !!MP.visit && !window.__visitBuild; /* 2.239 : chez un ami, on dessine quand même ses objets */
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const btn = (act, k, txt, cls) => `<button class="btn ${cls || ''}" data-act="${act}" data-k="${k}">${txt}</button>`;
  const hasAcc = () => typeof online !== 'undefined' && online && typeof account !== 'undefined' && !!account;
  const inRoom = () => { try { return !visiting() && inMyHouse() && curRoom() === D().room; } catch (e) { return false; } };
  const rebuild = () => { try { if (!inMyHouse()) return; } catch (e) { return; } const pos = player.pos.clone(), rot = player.rot; buildWorld(worldId); player.pos.copy(pos); player.rot = rot; };
  const rer = () => { if (panelOpen === 'b040') { const pb = document.getElementById('panelBody'), sc = pb ? pb.scrollTop : 0; renderPanel(); if (pb) pb.scrollTop = sc; } };

  /* ---------- petite image JPEG à partir d'une source (le jeu ou une image) ---------- */
  function thumb(src, sw, sh, filter) {
    const c = document.createElement('canvas'); c.width = TW; c.height = TH; const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, TW, TH);
    /* on recadre au centre en 16/9 */
    const want = TW / TH, have = sw / sh; let cw = sw, ch = sh; if (have > want) cw = sh * want; else ch = sw / want;
    if (filter && filter !== 'none' && 'filter' in x) x.filter = filter;
    x.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, TW, TH); x.filter = 'none';
    for (let q = 0.65; q >= 0.25; q -= 0.1) { const u = c.toDataURL('image/jpeg', q); if (u.startsWith('data:image/jpeg;base64,') && u.length <= MAX_LEN) return u; }
    return null;
  }
  function addPic(url, cap) {
    if (!url) { toast('La photo n’a pas pu être préparée', '#ff9a8b'); return false; }
    const d = D();
    if (d.pics.length >= MAX) { toast(`Ton mur est plein (${MAX} photos) : décroches-en une d’abord (/murphotos)`, '#ff9a8b'); return false; }
    d.pics.push({d: url, c: String(cap || '').slice(0, 40)}); save(); sfx('click', 0.3);
    toast(`🖼️ Photo accrochée sur ton mur (${d.pics.length} / ${MAX}) !`, '#7ee0a1');
    rebuild(); return true;
  }
  /* la photo de l'écran se prend juste après le rendu du jeu (sinon l'image est vide) */
  const SNAP = {want: false};
  {
    const prev = renderer.render;
    renderer.render = function (sc, cam) {
      const out = prev.apply(this, arguments);
      if (SNAP.want && cam === camera) {
        SNAP.want = false; let url = null;
        try { depPhoto(); const el = renderer.domElement; url = thumb(el, el.width, el.height, el.style.filter || 'none'); } catch (e) { url = null; }
        setTimeout(() => addPic(url, ''), 20);
      }
      return out;
    };
  }
  /* un bouton dans la barre du mode photo */
  let barAcc = 0;
  HOOK.tick.push(dt => {
    barAcc += dt; if (barAcc < 0.5) return; barAcc = 0;
    const bar = document.getElementById('mj_photoBar');
    if (!bar || !document.body.classList.contains('mj-photo') || bar.querySelector('[data-a="b040"]')) return;
    const b = document.createElement('button'); b.dataset.a = 'b040'; b.textContent = '🏠 Accrocher chez moi'; b.style.background = '#8b5a2b'; b.style.borderColor = '#ffc933'; bar.appendChild(b);
  });
  document.addEventListener('click', ev => {
    const t = ev.target; if (!t || !t.closest || !t.closest('#mj_photoBar [data-a="b040"]')) return;
    if (!D().bought) { toast('Achète d’abord ton mur de photos (/murphotos)', '#ff9a8b'); return; }
    SNAP.want = true;
  }, true);

  /* ---------- le panneau de photos dans la maison ---------- */
  const TEX = new Map();
  const texOf = url => { let t = TEX.get(url); if (!t) { t = new THREE.TextureLoader().load(url); TEX.set(url, t); } return t; };
  const clearIn = (x, z, rad) => Math.abs(x) < 6.5 - rad && z > -5.3 && z < 5.0
    && !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + rad)
    && !interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < rad + 0.8);
  function buildWall() {
    const d = D(); if (!d.bought || !inRoom()) return;
    const sp = [[-1.2, -4.9], [1.2, -4.9], [0.2, -4.8], [-2.2, 4.3], [5.4, -0.6], [-5.4, 1.6], [3.6, 4.6]].find(([x, z]) => clearIn(x, z, 1.4)); if (!sp) return;
    const g = new THREE.Group(); g.position.set(sp[0], 0, sp[1]); worldGroup.add(g);
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    [-1.45, 1.45].forEach(x => add(B(0.12, 2.9, 0.12, 0x6b4a2e), x, 1.45, 0));
    add(B(3.2, 2.0, 0.1, 0xc9a26a), 0, 1.95, 0);
    add(B(3.3, 0.1, 0.16, 0x6b4a2e), 0, 3.0, 0); add(B(3.3, 0.1, 0.16, 0x6b4a2e), 0, 0.9, 0);
    for (let i = 0; i < MAX; i++) {
      const cx = -1.0 + (i % 3) * 1.0, cy = 2.42 - Math.floor(i / 3) * 0.92, p = d.pics[i];
      add(B(0.92, 0.56, 0.04, p ? 0xffffff : 0xe8dcc0), cx, cy, 0.07);
      if (p) { const ph = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.47), new THREE.MeshBasicMaterial({map: texOf(p.d)})); ph.position.set(cx, cy, 0.1); g.add(ph); add(SPH(0.03, 0xd12a2a, {basic: true}), cx, cy + 0.26, 0.12); }
    }
    colliders.push({x: sp[0] - 0.8, z: sp[1], r: 0.7}, {x: sp[0] + 0.8, z: sp[1], r: 0.7});
    addLabel(g, 3.4, `Mur de photos<br><span style="font-size:11px">${d.pics.length} / ${MAX}</span>`, 'portal');
    interactables.push({pos: new THREE.Vector3(sp[0], 0, sp[1] + 1.3), r: 1.5, label: 'Regarder ton mur de photos (E)', action: () => openPanel('b040')});
  }
  HOOK.world.push(() => { try { buildWall(); } catch (e) { console.warn('b040', e); } });

  /* ---------- tes photos de la galerie (compte en ligne) ---------- */
  const GAL = {list: null, busy: false};
  function loadGallery() {
    if (!hasAcc()) { toast('Il faut un compte en ligne pour voir tes photos de la galerie', '#ff9a8b'); return; }
    if (GAL.busy) return; GAL.busy = true; rer();
    api('GET', '/galerie?tri=mine&page=1').then(r => { GAL.list = r.ok && r.data && Array.isArray(r.data.photos) ? r.data.photos : []; if (!r.ok) toast(apiError(r.data), '#ff9a8b'); })
      .catch(() => { GAL.list = null; toast('Pas de connexion : réessaie plus tard', '#ff9a8b'); })
      .finally(() => { GAL.busy = false; rer(); });
  }
  function hangGallery(i) {
    const p = GAL.list && GAL.list[i]; if (!p || typeof p.data !== 'string' || !p.data.startsWith('data:image/jpeg;base64,')) return;
    const img = new Image();
    img.onload = () => { let url = null; try { url = thumb(img, img.naturalWidth, img.naturalHeight); } catch (e) { url = null; } if (addPic(url, p.caption || '')) rer(); };
    img.onerror = () => toast('Cette photo n’a pas pu être lue', '#ff9a8b');
    img.src = p.data;
  }

  /* ---------- menu ---------- */
  PANELS.b040 = {
    title: () => '🖼️ Mur de photos',
    html: () => {
      const d = D();
      let h = item('Tes photos chez toi', `Un grand panneau en liège dans ta maison, avec ${MAX} cadres. Accroche tes plus beaux souvenirs : dans le mode photo (touche Y), appuie sur « 🏠 Accrocher chez moi ».`);
      if (!d.bought) return h + `<div class="item"><b>Acheter le mur de photos</b><small>Il se place dans le salon (tu pourras changer de pièce).</small>${btn('b040_buy', 1, `Acheter (${fmt(PRICE)} $)`, 'green')}</div>`;
      h += `<div class="item"><b>Ajouter une photo (${d.pics.length} / ${MAX})</b><div class="row" style="gap:6px;flex-wrap:wrap">${btn('b040_snap', 0, '📸 Prendre une photo maintenant', 'green')}${btn('b040_mode', 0, '📷 Ouvrir le mode photo', 'alt')}${btn('b040_gal', 0, GAL.busy ? '⏳ Chargement…' : '🌐 Mes photos de la galerie', 'alt')}</div></div>`;
      if (GAL.list) h += GAL.list.length ? `<div class="item"><b>Tes photos de la galerie</b><div class="bgrid">${GAL.list.map((p, i) => `<div class="item"><img src="${esc(p.data)}" alt="" style="width:100%;border-radius:8px;display:block">${p.caption ? `<small>${esc(p.caption)}</small>` : ''}${btn('b040_hang', i, '📌 Accrocher', 'green')}</div>`).join('')}</div></div>` : item('Galerie', 'Tu n’as pas encore partagé de photo dans la galerie (/galerie).');
      if (d.pics.length) h += `<div class="item"><b>Sur ton mur</b><div class="bgrid">${d.pics.map((p, i) => `<div class="item"><img src="${esc(p.d)}" alt="" style="width:100%;border-radius:8px;display:block"><small>${p.c ? esc(p.c) : 'Sans titre'}</small><div class="row" style="gap:4px;flex-wrap:wrap">${i ? btn('b040_left', i, '⬅️', 'alt') : ''}${btn('b040_name', i, '✏️ Titre', 'alt')}${btn('b040_del', i, '🗑️ Décrocher', 'red')}</div></div>`).join('')}</div></div>`;
      h += `<div class="item"><b>Pièce du mur</b><div class="row" style="gap:6px;flex-wrap:wrap">${Object.entries(ROOMS_OK).map(([k, n]) => btn('b040_room', k, n, d.room === k ? 'green' : 'alt')).join('')}</div><small>S’il n’y a plus de place libre dans la pièce (meubles), le mur ne s’affiche pas : essaie une autre pièce.</small></div>`;
      return h;
    }
  };
  ACTS.b040_buy = () => {
    const d = D(); if (d.bought || visiting()) return;
    if (S.gold < PRICE) { toast(`Il te faut ${fmt(PRICE)} $ (tu as ${fmt(Math.floor(S.gold))} $)`, '#ff9a8b'); sfx('error'); return; }
    S.gold = Math.round((S.gold - PRICE) * 100) / 100; d.bought = 1; sfx('coin'); refreshHud(true); save(); toast('🖼️ Ton mur de photos est installé dans le salon !', '#7ee0a1'); rebuild(); rer();
  };
  ACTS.b040_snap = () => { if (D().pics.length >= MAX) { toast(`Ton mur est plein (${MAX} photos)`, '#ff9a8b'); return; } closePanel(); setTimeout(() => { SNAP.want = true; }, 120); };
  ACTS.b040_mode = () => { closePanel(); if (CMDS['/photo']) CMDS['/photo']('', []); };
  ACTS.b040_gal = () => loadGallery();
  ACTS.b040_hang = b => hangGallery(+b.dataset.k);
  ACTS.b040_del = b => { const d = D(), i = +b.dataset.k; if (!d.pics[i] || visiting()) return; if (!confirm('Décrocher cette photo de ton mur ?')) return; d.pics.splice(i, 1); save(); rebuild(); rer(); };
  ACTS.b040_left = b => { const d = D(), i = +b.dataset.k; if (i < 1 || !d.pics[i]) return; const t = d.pics[i - 1]; d.pics[i - 1] = d.pics[i]; d.pics[i] = t; save(); rebuild(); rer(); };
  ACTS.b040_name = b => { const d = D(), p = d.pics[+b.dataset.k]; if (!p) return; const v = prompt('Titre de la photo (40 lettres au plus) :', p.c || ''); if (v == null) return; p.c = String(v).replace(/[<>]/g, '').slice(0, 40); save(); rer(); };
  ACTS.b040_room = b => { const d = D(); if (!ROOMS_OK[b.dataset.k] || visiting()) return; d.room = b.dataset.k; save(); toast(`🖼️ Ton mur de photos est maintenant dans : ${ROOMS_OK[d.room]}`, '#7ee0a1'); rebuild(); rer(); };

  CMDS['/murphotos'] = () => openPanel('b040');
  CMDS['/murphotosok'] = () => { if (!adminOk()) return; D().bought = 1; save(); log('Mur de photos installé (test) : une photo de l’écran va être accrochée.', '#7ee0a1'); SNAP.want = true; };
  ACT_INFO['/murphotos'] = ['collection', '🖼️ Mur de photos', 'Accroche jusqu’à 6 photos sur un panneau dans ta maison : depuis le mode photo (Y), une photo de l’écran, ou tes photos de la galerie.'];
  ACTIVITIES.push(['🖼️ Mur de photos', '/murphotos']);
  HELP_EXTRA.push('<div class="item"><b>🖼️ Mur de photos (/murphotos)</b><small>Achète un panneau de photos pour ta maison (salon, chambre, cuisine ou atelier). Dans le mode photo (touche Y), appuie sur « 🏠 Accrocher chez moi », ou prends une photo de l’écran depuis /murphotos. Avec un compte en ligne, tu peux aussi accrocher tes photos de la galerie. 6 photos au maximum, gardées avec ta partie.</small></div>');
  AIDE_EXTRA.push('🖼️ Mur de photos (/murphotos) : accroche tes photos sur un panneau dans ta maison');
  CMD_EXTRA.push(['Mur de photos', '/murphotos', false], ['Mur de photos : installer et accrocher l’écran', '/murphotosok', true]);
})();
