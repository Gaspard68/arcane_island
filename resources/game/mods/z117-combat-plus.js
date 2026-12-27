/* ===== Module 117 : ⚔️ Combat en plus (2.206)
   13. Coup chargé : garde le clic droit (PC) ou le bouton 💥 (téléphone) appuyé, puis lâche : jusqu'à ×2,5 de dégâts.
   16. Boucliers : un bouclier au bras gauche bloque une partie des dégâts (en plus de la parade). /boucliers ===== */
(() => {
  'use strict';
  SAVE_MAPS.push('shields');
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;

  /* ---------- 13. coup chargé ---------- */
  const MAX_T = 1.2, MIN_T = 0.3;
  const CH = {on: false, t: 0, mult: 1, until: 0, el: null};
  const bar = () => { if (!CH.el) { CH.el = document.createElement('div'); CH.el.id = 'chargeBar'; CH.el.style.cssText = 'position:fixed;left:50%;top:40%;transform:translate(-50%,-100%);width:110px;height:12px;border:3px solid #1d2340;border-radius:10px;background:#fff;z-index:40;display:none;overflow:hidden;pointer-events:none;box-shadow:0 2px 0 rgba(29,35,64,.25)'; CH.el.innerHTML = '<i style="display:block;height:100%;width:0;background:linear-gradient(90deg,#ffc933,#ff5a3c)"></i>'; document.body.appendChild(CH.el); } return CH.el; };
  const start = () => { if (!S || !running || mgOpen || panelOpen || player.riding && player.soar) return; CH.on = true; CH.t = 0; };
  const release = () => {
    if (!CH.on) return; CH.on = false; bar().style.display = 'none';
    if (CH.t < MIN_T) return;
    CH.mult = 1 + 1.5 * Math.min(1, CH.t / MAX_T); CH.until = performance.now() + 900;
    player.atkCd = 0; player.pending = null; attack();
    if (CH.mult >= 2.4) { camShake = Math.max(camShake, 0.25); sfx('heavy', 0.4); toast(__t('💥 COUP CHARGÉ AU MAXIMUM !'), '#ffc933'); }
  };
  /* 2.229 : la barre se place juste au-dessus de la tête de ton personnage (avant, elle était fixe au milieu de l'écran, sous les noms
     des objets et sur d'autres boutons), devant tout le reste ; elle se cache si une fenêtre s'ouvre */
  const proj = new THREE.Vector3();
  function place(el) {
    try {
      const gp = typeof playerGroup !== 'undefined' && playerGroup ? playerGroup.position : player.pos; proj.set(gp.x, gp.y + (player.riding ? 4 : 2.7), gp.z).project(camera);
      if (proj.z > 1) return;
      el.style.left = Math.round((proj.x + 1) / 2 * innerWidth) + 'px'; el.style.top = Math.round((1 - proj.y) / 2 * innerHeight) + 'px';
    } catch (e) { void e; }
  }
  HOOK.tick.push(dt => {
    if (!CH.on) { if (CH.el && CH.el.style.display !== 'none') CH.el.style.display = 'none'; return; }
    if (panelOpen || mgOpen || !running) { CH.on = false; bar().style.display = 'none'; return; }
    CH.t += dt;
    const el = bar(); el.style.display = CH.t > 0.12 ? 'block' : 'none'; el.firstChild.style.width = Math.round(Math.min(1, CH.t / MAX_T) * 100) + '%'; place(el);
  });
  addEventListener('blur', () => { CH.on = false; if (CH.el) CH.el.style.display = 'none'; });
  HOOK.hit.push(() => { if (CH.mult > 1 && performance.now() < CH.until) return CH.mult; return 1; });
  canvasEl().addEventListener('mousedown', e => { if (e.button === 2) start(); });
  addEventListener('mouseup', e => { if (e.button === 2) release(); });
  function canvasEl() { return document.querySelector('canvas'); }
  // téléphone : un petit bouton 💥 au-dessus des boutons d'action
  const b = document.createElement('button'); b.id = 'bCharge'; b.textContent = '💥'; b.setAttribute('aria-label', __t('Coup chargé (garder appuyé)'));
  b.style.cssText = 'width:52px;height:52px;background:#ffe1c2;font-size:22px!important';
  /* la place vient d’une règle CSS (le mode gaucher retourne les « right » du style) */
  { const st = document.createElement('style'); st.textContent = '#bCharge{right:0;bottom:184px}'; document.head.appendChild(st); }
  const mb = document.getElementById('mbtns'); if (mb) mb.appendChild(b);
  b.addEventListener('pointerdown', e => { e.preventDefault(); start(); });
  b.addEventListener('pointerup', release); b.addEventListener('pointercancel', release); b.addEventListener('pointerleave', release);

  /* ---------- 16. boucliers ---------- */
  const SHIELDS = {
    bois: {name: 'Bouclier en bois', pct: 0.06, price: 800, color: 0x9b6a3a},
    fer: {name: 'Bouclier en fer', pct: 0.1, price: 8000, color: 0xb8c2d0},
    or: {name: 'Bouclier en or', pct: 0.14, price: 80000, color: 0xffc933},
    diamant: {name: 'Bouclier en diamant', pct: 0.18, price: 600000, color: 0x7fe6ff},
    dragon: {name: 'Bouclier du dragon', pct: 0.24, price: 5000000, color: 0xd23a3a}
  };
  const SH = () => { S.shields = Object.assign({own: {}, on: null}, S.shields || {}); return S.shields; };
  HOOK.hurt.push(dmg => { const s = S && SH().on && SHIELDS[SH().on]; return s ? 1 - s.pct : 1; });
  /* liste 12, n° 11 : chaque bouclier a sa forme (rond en bois, écu en fer, soleil en or, cristal, tête de dragon) */
  function faire(k) {
    const d = SHIELDS[k], g = new THREE.Group(), L = (c, e) => new THREE.MeshLambertMaterial(Object.assign({color: c}, e ? {emissive: e} : {})), met = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; };
    const m = L(d.color, k === 'diamant' ? 0x1c5a78 : k === 'dragon' ? 0x3a0808 : 0), or = L(0xffd45a), nuit = L(0x1d2340), rond = (r, e, mat, x) => { const q = met(new THREE.CylinderGeometry(r, r, e, k === 'diamant' ? 6 : 20), mat, x, 0, 0); q.rotation.z = Math.PI / 2; return q; };
    if (k === 'fer') { const f = new THREE.Shape(); f.moveTo(-0.36, 0.42); f.quadraticCurveTo(0, 0.52, 0.36, 0.42); f.lineTo(0.34, -0.05); f.quadraticCurveTo(0.26, -0.42, 0, -0.58); f.quadraticCurveTo(-0.26, -0.42, -0.34, -0.05); f.closePath(); const geo = new THREE.ExtrudeGeometry(f, {depth: 0.07, bevelEnabled: false}); met(geo, m, 0.03, 0, 0).rotation.y = -Math.PI / 2; met(new THREE.BoxGeometry(0.04, 0.86, 0.09), L(0x5b6b8c), -0.05, -0.02, 0); met(new THREE.BoxGeometry(0.04, 0.09, 0.62), L(0x5b6b8c), -0.05, 0.12, 0); }
    else { rond(0.44, 0.08, m, 0); rond(0.47, 0.05, k === 'bois' ? L(0x5a3a20) : k === 'or' ? L(0xc98a1a) : k === 'diamant' ? L(0xe8fbff) : or, 0.02); }
    if (k === 'bois') [-0.26, 0, 0.26].forEach(z => met(new THREE.BoxGeometry(0.02, 0.8 - Math.abs(z), 0.03), L(0x6b4424), -0.045, 0, z));
    if (k === 'or') for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = met(new THREE.BoxGeometry(0.03, 0.2, 0.05), L(0xfff0b0), -0.05, Math.cos(a) * 0.27, Math.sin(a) * 0.27); r.rotation.x = a; }
    if (k === 'diamant') [[0, 0, 0.17], [0.2, 0.2, 0.09], [0.2, -0.2, 0.09], [-0.2, 0.2, 0.09], [-0.2, -0.2, 0.09]].forEach(([y, z, r]) => met(new THREE.OctahedronGeometry(r), L(0xc8f6ff, 0x2a7fa0), -0.07, y, z));
    else if (k === 'dragon') { met(new THREE.BoxGeometry(0.16, 0.2, 0.26), m, -0.1, 0.02, 0); met(new THREE.BoxGeometry(0.14, 0.1, 0.18), m, -0.2, -0.05, 0); [-1, 1].forEach(s => { const c = met(new THREE.ConeGeometry(0.05, 0.28, 5), or, -0.08, 0.22, s * 0.14); c.rotation.x = s * 0.5; met(new THREE.SphereGeometry(0.04, 6, 5), new THREE.MeshBasicMaterial({color: 0xffe25a}), -0.19, 0.07, s * 0.09); }); }
    else met(new THREE.SphereGeometry(0.11, 10, 8), k === 'or' ? or : nuit, -0.06, 0, 0);
    g.position.set(-0.22, -0.45, 0.05); return g;
  }
  window.bouclier289 = {liste: SHIELDS, faire, a: SH};
  let mesh = null, meshFor = null;
  HOOK.tick.push(() => {
    if (!S || !P || !P.armL) return; const on = SH().on && SHIELDS[SH().on] ? SH().on : null;
    if (on === meshFor && (!mesh || mesh.parent === P.armL)) return;
    if (mesh && mesh.parent) mesh.parent.remove(mesh); mesh = null; meshFor = on; if (!on) return;
    mesh = faire(on); P.armL.add(mesh);
  });
  PANELS.shields117 = {
    title: () => '🛡️ Boucliers',
    html: () => {
      const s = SH(); /* une image par bouclier, sur ton personnage */ let h = item('Comment ça marche', 'Un bouclier se porte au bras gauche et <b>bloque une partie de chaque coup</b> que tu reçois, tout le temps (en plus de la parade). Tu en portes un seul à la fois ; ceux que tu as achetés restent à toi.');
      Object.entries(SHIELDS).forEach(([k, d]) => {
        const own = !!s.own[k], on = s.on === k;
        h += `<div class="item"><img class="im289" data-i289="bo:${k}:1" alt=""><b>🛡️ ${esc(d.name)} · −${Math.round(d.pct * 100)} % de dégâts</b><small>${own ? (on ? 'Tu le portes.' : 'À toi.') : fmt(d.price) + ' $'}</small><div class="row" style="gap:6px">${btn('ess289', '👀 Essayer', ` data-t="bo" data-k="${k}"`, 'alt')}${own ? (on ? btn('sh117', 'Le retirer', ` data-k="off"`, 'alt') : btn('sh117', 'Le porter', ` data-k="${k}"`, 'green')) : btn('sh117buy', `Acheter (${fmt(d.price)} $)`, ` data-k="${k}"`, S.gold >= d.price ? '' : 'alt')}</div></div>`;
      });
      return h;
    }
  };
  ACTS.sh117buy = b2 => { const k = b2.dataset.k, d = SHIELDS[k]; if (!d || SH().own[k]) return; if (S.gold < d.price) { toast(__t('Pas assez d’argent'), '#ff9a8b'); return; } S.gold -= d.price; SH().own[k] = 1; SH().on = k; sfx('coin', 0.3); toast(`🛡️ ${d.name} : tu le portes !`, '#7ee0a1'); persist(); refreshHud(true); renderPanel(); };
  ACTS.sh117 = b2 => { const k = b2.dataset.k; SH().on = k === 'off' ? null : (SH().own[k] ? k : SH().on); persist(); renderPanel(); };
  CMDS['/boucliers'] = () => openPanel('shields117'); CMDS['/bouclier'] = CMDS['/boucliers'];
  if (typeof ACTIVITIES !== 'undefined') ACTIVITIES.push(['🛡️ Boucliers', '/boucliers']);
})();
