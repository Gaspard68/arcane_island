/* ===== Outils partagés par les nouveautés de décembre 2026 (z141 et suivants) : sauvegarde, fenêtres, aide, dates de Paris, mondes à part ===== */
(() => {
  'use strict';
  SAVE_MAPS.push('k2');
  const K2 = window.K2 = {tests: {}, poke: {}, infos: {}};

  /* une case de sauvegarde par nouveauté (S.k2.planeur, S.k2.avent…) */
  K2.data = (key, def) => {
    if (!S.k2 || typeof S.k2 !== 'object' || Array.isArray(S.k2)) S.k2 = {};
    if (!S.k2[key] || typeof S.k2[key] !== 'object') S.k2[key] = {};
    const o = S.k2[key]; for (const k in def) if (o[k] === undefined || o[k] === null) o[k] = JSON.parse(JSON.stringify(def[k]));
    return o;
  };
  K2.save = () => { try { refreshHud(true); persist(); achCheck(); } catch (e) { console.warn('k2', e); } };
  K2.admin = () => { if (IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  K2.bad = t => { toast(t, '#ff9a8b'); sfx('error', 0.2); };
  K2.ok = t => toast(t, '#7ee0a1');

  /* ---------- petits morceaux de fenêtre ---------- */
  K2.item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  K2.btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  K2.row = h => `<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">${h}</div>`;
  K2.input = (id, ph, max, val) => `<input id="${id}" class="k2in" maxlength="${max || 40}" placeholder="${ph}" value="${esc(val || '')}" autocomplete="off" style="flex:1;min-width:130px;min-height:40px;border:2px solid #1d2340;border-radius:10px;padding:4px 10px;font:600 16px system-ui,sans-serif">`;
  K2.select = (id, list, val) => `<select id="${id}" style="flex:1;min-width:130px;min-height:40px;border:2px solid #1d2340;border-radius:10px;padding:4px 8px;font:600 15px system-ui,sans-serif">${list.map(([k, n]) => `<option value="${esc(k)}"${String(k) === String(val) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  K2.val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
  K2.mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  K2.refresh = name => { if (panelOpen === name) renderPanel(); };
  K2.hud = (id, html, col) => {
    let el = document.getElementById(id);
    if (!html) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = id; el.style.cssText = 'position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;pointer-events:none;width:max-content;max-width:min(420px,calc(100vw - 32px));box-sizing:border-box;background:#1d2340e6;color:#fff;border:3px solid;border-radius:14px;padding:6px 12px;font:700 13px system-ui,sans-serif;text-align:center'; document.body.appendChild(el); }
    el.style.borderColor = col || '#b48cff'; if (el._h !== html) { el._h = html; el.innerHTML = html; }
  };

  /* ---------- compte en ligne ---------- */
  K2.online = () => !!(online && account);
  K2.needAccount = () => { if (K2.online()) return true; K2.bad('Il faut un compte en ligne pour ça'); return false; };
  /* appel au serveur : montre l'erreur, renvoie les données ou null */
  K2.call = async (method, url, body) => {
    let r; try { r = await api(method, url, body); } catch (e) { K2.bad('Pas de connexion au serveur'); return null; }
    if (!r.ok) { K2.bad(apiError(r.data)); return null; }
    return r.data;
  };
  /* liste 12, n° 3 : le serveur ne répond pas (ou mal) : un message clair et un bouton pour réessayer */
  K2.panne = act => K2.item('📡 Le serveur ne répond pas bien', 'Ce n’est pas ta faute, et ta partie est bien gardée. Réessaie dans un petit moment.') + K2.row(K2.btn(act, '🔄 Réessayer', '', 'green'));
  /* le serveur prévient tout de suite (carte reçue, coup joué…) */
  const origPoke = rtPoke;
  rtPoke = function (d) { origPoke(d); const f = d && K2.poke[d.what]; if (f && S) try { f(d); } catch (e) { console.warn('k2 poke', e); } };

  /* ---------- dates de Paris (à lire avec getUTC…) ---------- */
  K2.fake = null; /* essai d'une date par un admin (cette session seulement) */
  K2.paris = () => { if (K2.fake) return new Date(K2.fake); const n = srvNow(); return new Date(n + parisOff(n)); };
  K2.ymd = () => K2.paris().toISOString().slice(0, 10);
  /* n fois par jour au plus */
  K2.daily = (key, max) => { const d = K2.data('jour', {}), t = K2.ymd(); if (d.d !== t) { Object.keys(d).forEach(k => delete d[k]); d.d = t; } if ((d[key] || 0) >= max) return false; d[key] = (d[key] || 0) + 1; return true; };

  /* ---------- grande fenêtre de jeu, par-dessus l'écran ---------- */
  K2.pad = []; /* manette : (bouton, appuyé) => true si le jeu en cours s’en occupe */
  K2.overlay = (id, title, html, onClose) => {
    if (panelOpen) closePanel();
    mgOpen = true; atkHeld = false; Object.keys(keys).forEach(k => { keys[k] = false; });
    const wrap = document.createElement('div'); wrap.id = id; wrap.className = 'pe k2ov';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(20,24,48,.72);padding:8px;box-sizing:border-box';
    wrap.innerHTML = `<div class="card pe" style="max-width:min(560px,100%);width:100%;max-height:100%;overflow:auto;padding:12px;box-sizing:border-box"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:nowrap"><h2 style="margin:0;font-size:19px">${title}</h2><button class="btn red" data-x style="min-height:40px">Fermer</button></div><div data-body style="margin-top:8px">${html || ''}</div></div>`;
    document.body.appendChild(wrap);
    const o = {wrap, body: wrap.querySelector('[data-body]'), open: true, close() { if (!o.open) return; o.open = false; mgOpen = false; document.removeEventListener('keydown', esc2, true); wrap.remove(); if (onClose) onClose(); }};
    const esc2 = ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); o.close(); } };
    document.addEventListener('keydown', esc2, true);
    wrap.querySelector('[data-x]').addEventListener('click', () => o.close());
    return o;
  };

  /* ---------- un monde à part, avec un portail de sortie et le retour là où on était ---------- */
  K2.world = (id, name, sub, radius, theme, build) => {
    WORLDS[id] = {name, uni: 'origine', builder: 'k2_' + id, theme: id, R: radius, req: 1, sub, flat: true, jeu: true}; /* flat : sol tout plat ; jeu : ni trésor, ni plante, ni insecte, ni plume à ramasser */
    THEMES[id] = theme;
    WORLD_BUILDERS['k2_' + id] = build;
  };
  K2.go = (id, msg, after) => {
    closePanel(); if (worldId === id) { if (after && !voyage) after(); return; } /* pendant un voyage, on attend : sinon le jeu tournait en rond */
    if (W && !W.interior && !String(worldId).startsWith('k2')) K2.data('retour', {}).w = worldId;
    if (player.riding) setRiding(false);
    travel(id, 'center', msg, after, 'portal');
  };
  K2.back = () => { const b = K2.data('retour', {}).w, to = b && WORLDS[b] && !b.startsWith('k2') ? b : 'ile_depart'; travel(to, 'center', 'Retour : ' + WORLDS[to].name, null, 'portal'); };
  K2.exit = (x, z, col) => {
    const y = hAt(x, z), add = (m, dx, dy) => { m.position.set(x + dx, y + dy, z); worldGroup.add(m); return m; };
    add(B(0.6, 4.2, 0.6, 0x3a3450), -1.9, 2.1); add(B(0.6, 4.2, 0.6, 0x3a3450), 1.9, 2.1); add(B(4.6, 0.6, 0.7, 0x3a3450), 0, 4.4); add(B(3.2, 3.8, 0.1, col || 0x7ee0ff, {basic: true, transparent: true, opacity: 0.45}), 0, 1.95);
    addLabel(add(new THREE.Group(), 0, 0), 5.2, 'Sortie', 'portal');
    interactables.push({pos: new THREE.Vector3(x, 0, z), r: 2.4, label: 'Sortir', action: K2.back});
  };
  /* pendant un jeu en plein écran, on cache les boutons du jeu (nojoy : aussi le joystick) */
  { const st = document.createElement('style'); st.textContent = 'body.k2clean :is(#stats,#mountBtns,#topr,#quests,#hotbar,#banner,#wname,#prompt){display:none!important}body.k2clean:not(.k2keep) #mbtns,body.k2keep #mbtns>:not(.k2k){display:none!important}body.k2keep #mbtns>.k2k{display:block!important}body.k2pan :is(#k2bar,#k2cat,#k2kb,#k2gr,#k2ctrl,#k2eb){display:none!important}body.k2clean :is(#k2eh,#k2ka,#k2rv,#k2ch,#groupeJeuHud){top:calc(8px + env(safe-area-inset-top))!important}body.k2nojoy:not(.k2keep) #mobile,body.k2nojoy :is(#joyzone,#chat){display:none!important}@media (orientation:landscape) and (max-height:500px){body.touch.k2clean #tstack{top:64px}}'; document.head.appendChild(st); }
  /* keep : sur téléphone, les boutons à garder (ex. ['bJump']) */
  K2.clean = (on, nojoy, keep) => { document.body.classList.toggle('k2clean', !!on); const k = on && keep || []; document.body.classList.toggle('k2keep', k.length > 0); document.querySelectorAll('#mbtns>*').forEach(b => b.classList.toggle('k2k', k.includes(b.id))); document.body.classList.toggle('k2nojoy', !!(on && nojoy)); };
  HOOK.travel.push(() => K2.clean(false));
  HOOK.tick.push(() => { const o = !!(panelOpen || mapOpen); if (o !== K2.pan) { K2.pan = o; document.body.classList.toggle('k2pan', o); } });
  /* le jeu peut être en pause dès que la fenêtre s'ouvre : les boutons du jeu se cachent tout de suite, sans attendre l'image suivante */
  const ouvre0 = openPanel; openPanel = function () { const r = ouvre0.apply(this, arguments); if (panelOpen && !K2.pan) { K2.pan = true; document.body.classList.add('k2pan'); } return r; };
  /* la page a été rechargée pendant un de ces jeux : on revient sur une vraie île */
  HOOK.start.push(() => { K2.clean(false); if (String(worldId).startsWith('k2_')) { const b = K2.data('retour', {}).w; buildWorld(b && WORLDS[b] && !b.startsWith('k2') ? b : 'ile_depart'); player.pos.set(0, 0, 6); player.jy = groundAt(0, 6); player.vy = 0; persist(); } });
  /* une place libre près de ces endroits */
  K2.spot = (seed, cands, rad) => {
    const free = (x, z) => Math.hypot(x, z) < edgeAt(x, z) - rad - 2 && !(Math.abs(x) < 5 && z > R - 16)
      && !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0) + rad) && !interactables.some(i => i.pos && Math.hypot(i.pos.x - x, i.pos.z - z) < rad + 1.5) && !portals.some(p => p.pos && Math.hypot(p.pos.x - x, p.pos.z - z) < rad + 2.5);
    for (const [x, z] of cands) if (free(x, z)) return {x, z};
    const h = strHash(seed); for (let k = 0; k < 260; k++) { const a = (h % 628) / 100 + k * 0.77, d = 9 + (k * 1.3) % Math.max(10, R - 16), x = Math.cos(a) * d, z = Math.sin(a) * d; if (free(x, z)) return {x, z}; }
    return null;
  };
  K2.canvasMesh = (w, h, pw, ph) => { const cv = document.createElement('canvas'); cv.width = pw; cv.height = ph; const tex = new THREE.CanvasTexture(cv); return {cv, tex, g: cv.getContext('2d'), mesh: new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: tex, side: THREE.DoubleSide}))}; };

  /* ---------- dessins en petits carrés : 16 couleurs, une lettre par point ---------- */
  K2.pal = ['#ffffff', '#1d1d28', '#8a8a96', '#e53935', '#ff8a3d', '#ffc933', '#5fbf4a', '#1f7a4d', '#5ff0ff', '#3a8dff', '#27408b', '#b48cff', '#7b3fbf', '#ff9ac0', '#8b5a2b', '#f5c99b'];
  K2.draw = (g, px, w, x, y, s) => { for (let i = 0; i < px.length; i++) { g.fillStyle = K2.pal[parseInt(px[i], 16)] || '#ffffff'; g.fillRect(x + (i % w) * s, y + Math.floor(i / w) * s, s, s); } };
  K2.pixelEditor = (title, w, h, start, help, done) => {
    let px = (start && start.length === w * h ? start : '0'.repeat(w * h)).split(''), col = 1, down = false;
    const o = K2.overlay('k2px', title, `<small>${help}</small><div style="display:flex;flex-wrap:wrap;gap:4px;margin:8px 0">${K2.pal.map((c, i) => `<button data-c="${i}" aria-label="Couleur ${i + 1}" style="width:34px;height:34px;border-radius:8px;border:3px solid #1d2340;background:${c}"></button>`).join('')}</div><canvas data-pgrid="${w},${h}" width="${w * 32}" height="${h * 32}" style="width:100%;max-height:52vh;object-fit:contain;touch-action:none;display:block;cursor:crosshair"></canvas><div class="row" style="gap:6px;margin-top:8px"><button class="btn green" data-ok>✅ Valider le dessin</button><button class="btn alt" data-fill>🪣 Tout remplir</button></div>`);
    const cv = o.body.querySelector('canvas'), g = cv.getContext('2d');
    const paint = () => { K2.draw(g, px, w, 0, 0, 32); g.strokeStyle = 'rgba(29,35,64,.25)'; for (let i = 0; i <= w; i++) g.strokeRect(i * 32, 0, 0, h * 32); for (let i = 0; i <= h; i++) g.strokeRect(0, i * 32, w * 32, 0); o.body.querySelectorAll('[data-c]').forEach(b => { b.style.outline = +b.dataset.c === col ? '3px solid #ffc933' : 'none'; }); };
    const put = ev => { const r = cv.getBoundingClientRect(), k = Math.min(r.width / (w * 32), r.height / (h * 32)), ox = (r.width - w * 32 * k) / 2, oy = (r.height - h * 32 * k) / 2, x = Math.floor((ev.clientX - r.left - ox) / (32 * k)), y = Math.floor((ev.clientY - r.top - oy) / (32 * k)); if (x >= 0 && y >= 0 && x < w && y < h) { px[y * w + x] = col.toString(16); paint(); } };
    cv.addEventListener('pointerdown', ev => { down = true; try { cv.setPointerCapture(ev.pointerId); } catch (e) { void e; } put(ev); }); cv.addEventListener('pointermove', ev => { if (down) put(ev); }); cv.addEventListener('pointerup', () => { down = false; }); cv.addEventListener('pointercancel', () => { down = false; });
    o.body.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.c != null) { col = +b.dataset.c; paint(); } else if ('fill' in b.dataset) { px = px.map(() => col.toString(16)); paint(); } else if ('ok' in b.dataset) { o.close(); done(px.join('')); } });
    paint(); return o;
  };

  /* ---------- une photo de l'écran, en petit (JPEG de moins de 80 Ko) ---------- */
  K2.photo = (w = 480, h = 300) => {
    renderer.render(scene, camera);
    const s = renderer.domElement, c = document.createElement('canvas'); c.width = w; c.height = h;
    const k = Math.max(w / s.width, h / s.height), sw = w / k, sh = h / k; c.getContext('2d').drawImage(s, (s.width - sw) / 2, (s.height - sh) / 2, sw, sh, 0, 0, w, h);
    for (let q = 0.7; q >= 0.2; q -= 0.1) { const u = c.toDataURL('image/jpeg', q); if (u.startsWith('data:image/jpeg;base64,/9j/') && u.length <= 80 * 1024 * 4 / 3) return u; }
    return null;
  };

  /* ---------- ajoute une nouveauté partout : aide, /aide, activités, commandes, tutoriel ---------- */
  K2.add = f => {
    CMDS[f.cmd] = f.run || (() => openPanel(f.panel));
    if (f.panel) K2.infos[f.panel] = f; /* liste 9 : le « ? » de chaque fenêtre */
    (f.alias || []).forEach(c => { CMDS[c] = CMDS[f.cmd]; });
    ACT_INFO[f.cmd] = [f.cat, f.title, f.desc];
    ACTIVITIES.push([f.title, f.cmd]);
    HELP_EXTRA.push(`<div class="item"><b>${f.title} (${f.cmd})</b><small>${f.help || f.desc}</small></div>`);
    AIDE_EXTRA.push(`${f.title} (${f.cmd}) : ${f.desc}`);
    CMD_EXTRA.push([f.title, f.cmd, false]);
    if (f.test) { CMDS[f.test[0]] = (rest, parts) => { if (K2.admin()) f.test[2](rest, parts); }; CMD_EXTRA.push([f.test[1], f.test[0], true]); }
  };
})();
