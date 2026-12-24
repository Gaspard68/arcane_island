/* 2.214 : outils des admins
   101 : geler un joueur sur place (de 10 secondes à 1 mois) ;
   102 : son tchat dans la fiche Infos (admins seulement) ;
   104 : événements programmés (on choisit ce qu'il y a dedans ; une fois, ou « officiel » chaque semaine à la même heure) ;
   105 : notes sur un joueur (vues seulement par les admins) ;
   106 : joueurs suspects (gains trop rapides) ;
   108 : remettre la partie d'un joueur à une sauvegarde d'avant (on choisit laquelle) ;
   109 : statistiques des objets ;
   110 : avertissements officiels (« 1er avertissement ») avant le ban. */
(() => {
  const $id = id => document.getElementById(id);
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s, bg) => `<div class="item"${bg ? ` style="background:${bg}"` : ''}><b>${t}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  const nth = n => (typeof __LANG_CODE !== 'undefined' && __LANG_CODE === 'en' ? n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th') : n === 1 ? '1er' : n + 'e');
  const fmtWhen = iso => { try { return new Date(String(iso).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(String(iso)) ? '' : 'Z')).toLocaleString(undefined, {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}); } catch (e) { return String(iso); } };
  const fmtLeft = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60; return d ? `${d} j ${h} h` : h ? `${h} h ${String(m).padStart(2, '0')}` : `${m}:${String(ss).padStart(2, '0')}`; };
  const css = document.createElement('style'); css.id = 'z124_css';
  css.textContent = '#frz124{position:fixed;left:50%;top:calc(var(--st-top,64px) + 4px);transform:translateX(-50%);z-index:9;background:#dff4ff;color:#1d2340;border:3px solid #3a8dff;border-radius:14px;padding:5px 14px;font-weight:700;text-align:center;pointer-events:none;max-width:90vw}'
    + '#warn124{position:fixed;inset:0;z-index:80;background:rgba(29,35,64,.6);display:flex;align-items:center;justify-content:center;padding:16px}'
    + '#warn124 .box{background:#fff;border:4px solid #e8364a;border-radius:18px;padding:18px;max-width:420px;text-align:center;box-shadow:0 6px 0 #1d2340;display:flex;flex-direction:column;gap:10px}'
    + '#warn124 h2{margin:0;color:#c22a3a}'
    + '#notif124{position:fixed;inset:0;z-index:80;background:rgba(29,35,64,.45);display:flex;align-items:center;justify-content:center;padding:16px}'
    + '#notif124 .box{background:#fff;border:4px solid var(--nc,#7c5cff);border-radius:18px;padding:18px;max-width:420px;width:100%;text-align:center;box-shadow:0 6px 0 #1d2340;display:flex;flex-direction:column;gap:10px;animation:n124in .35s ease-out}'
    + '#notif124 h2{margin:0;color:var(--nc,#5b3fd9)}#notif124 p{margin:0;white-space:pre-wrap;word-break:break-word}'
    + '@keyframes n124in{from{transform:scale(.7) translateY(-30px);opacity:0}to{transform:none;opacity:1}}';
  document.head.appendChild(css);

  /* =========================== côté joueur : gel et avertissements =========================== */
  const F = {until: 0, reason: null, by: null, pos: null, world: null, ice: null};
  let chip = null;
  function iceShow(on) {
    try {
      if (on && !F.ice && P && P.g) { F.ice = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 1.4), new THREE.MeshLambertMaterial({color: 0x9fe3ff, transparent: true, opacity: 0.35})); F.ice.position.y = 1.1; P.g.add(F.ice); }
      if (!on && F.ice) { if (F.ice.parent) F.ice.parent.remove(F.ice); F.ice = null; }
    } catch (e) { void e; }
  }
  function setFreeze(until, reason, by, quiet) {
    const was = F.until > srvNow();
    F.until = +until || 0; F.reason = reason || null; F.by = by || null;
    if (F.until > srvNow()) {
      F.pos = {x: player.pos.x, z: player.pos.z}; F.world = worldId;
      if (!was && !quiet) { toast(__tt`🧊 ${by || __t('Un admin')} t’a gelé sur place${reason ? ' : ' + reason : ''}`, '#9fe3ff'); sfx('hit', 0.3); }
    } else if (was && !quiet) toast(__t('🧊 Tu n’es plus gelé : tu peux bouger'), '#7ee081');
  }
  const frozen = () => F.until > srvNow();
  HOOK.speed.push(() => (frozen() ? 0 : 1));
  const travel0 = travel;
  travel = function () { if (frozen()) { toast(__t('🧊 Tu es gelé : impossible de partir'), '#9fe3ff'); return; } return travel0.apply(this, arguments); };
  HOOK.tick.push(() => {
    const on = frozen() && running;
    if (on) {
      if (F.world !== worldId || !F.pos) { F.pos = {x: player.pos.x, z: player.pos.z}; F.world = worldId; }
      player.pos.x = F.pos.x; player.pos.z = F.pos.z;
      if (!chip) { chip = document.createElement('div'); chip.id = 'frz124'; document.body.appendChild(chip); }
      chip.style.display = 'block';
      chip.textContent = __tt`🧊 Gelé par ${F.by || __t('un admin')} : encore ${fmtLeft(F.until - srvNow())}` + (F.reason ? ' · ' + F.reason : '');
    } else if (chip && chip.style.display !== 'none') { chip.style.display = 'none'; if (F.until && F.until <= srvNow()) { F.until = 0; toast(__t('🧊 Tu n’es plus gelé : tu peux bouger'), '#7ee081'); } }
    iceShow(on);
  });

  const W_SEEN = new Set();
  let warnQ = [];
  function showWarn(w) {
    if (!w || W_SEEN.has(w.id)) return; W_SEEN.add(w.id); warnQ.push(w);
    try { if (window.nc129) window.nc129.push('admin', `⚠️ ${__t('Avertissement officiel')} : ${w.reason}`); } catch (e) { void e; }
    if (!$id('warn124')) nextWarn();
  }
  function nextWarn() {
    const w = warnQ.shift(); if (!w) return;
    const o = document.createElement('div'); o.id = 'warn124'; o.setAttribute('role', 'alertdialog');
    o.innerHTML = `<div class="box"><div style="font-size:40px">⚠️</div><h2>${esc(__tt`Ton ${nth(+w.n || 1)} avertissement officiel`)}</h2>`
      + `<p style="margin:0"><b>${esc(__t('Raison :'))}</b> ${esc(w.reason || '')}</p>`
      + `<small>${esc(__tt`Donné par ${w.by || __t('un admin')}.`)} ${esc(__t('Si tu continues, un admin pourra te bannir.'))}</small>`
      + `<button class="btn red" id="warn124ok">${esc(__t('J’ai compris'))}</button></div>`;
    document.body.appendChild(o); sfx('hit', 0.4);
    $id('warn124ok').onclick = () => { o.remove(); if (online && w.id) api('POST', `/avertissements/${w.id}/vu`).catch(() => {}); setTimeout(nextWarn, 200); };
  }
  /* 2.221 : notification personnalisée envoyée par un admin (fiche Infos) : grande fenêtre dans le jeu, et sur l'ordinateur si le jeu est caché */
  const N_SEEN = new Set(); let notifQ = [];
  function showNotif(n) {
    if (!n || N_SEEN.has(n.id)) return; N_SEEN.add(n.id); notifQ.push(n);
    try { if (window.nc129) window.nc129.push('admin', `${n.emoji || '🔔'} ${n.title ? n.title + ' : ' : ''}${n.text}`); } catch (e) { void e; }
    try { if (document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification((n.emoji ? n.emoji + ' ' : '') + (n.title || 'Arcane Island'), {body: n.text || '', tag: 'notif124-' + n.id}); } catch (e) { void e; }
    if (!$id('notif124') && !$id('warn124')) nextNotif();
  }
  function nextNotif() {
    const n = notifQ.shift(); if (!n) return;
    const o = document.createElement('div'); o.id = 'notif124'; o.setAttribute('role', 'alertdialog');
    const col = /^#[0-9a-f]{6}$/i.test(n.color || '') ? n.color : '#7c5cff'; o.style.setProperty('--nc', col);
    o.innerHTML = `<div class="box"><div style="font-size:44px">${esc(n.emoji || '🔔')}</div><h2>${esc(n.title || __t('Notification'))}</h2><p>${esc(n.text || '')}</p>`
      + `<button class="btn" id="notif124ok" style="background:${col};color:#fff">${esc(__t('OK'))}</button></div>`;
    document.body.appendChild(o); sfx('special', 0.4);
    $id('notif124ok').onclick = () => { o.remove(); if (online && n.id) api('POST', `/notifications/${n.id}/vue`).catch(() => {}); setTimeout(nextNotif, 200); };
  }
  async function pollStatus() {
    if (!online || !session || typeof SPEC_ON !== 'undefined' && SPEC_ON) return;
    try {
      const r = await api('GET', '/statut'); if (!r.ok) return;
      setFreeze(r.data.frozen_until, r.data.frozen_reason, r.data.frozen_by, F.until === (+r.data.frozen_until || 0));
      (r.data.warnings || []).forEach(showWarn);
      (r.data.notifications || []).forEach(showNotif);
    } catch (e) { void e; }
  }
  /* ordres envoyés tout de suite par un admin (comme les autres ordres) */
  window.adm124remote = cmd => {
    if (cmd.k === 'freeze') { setFreeze(cmd.until, cmd.reason, cmd.by); return true; }
    if (cmd.k === 'warn') { showWarn({id: cmd.id, n: cmd.n, reason: cmd.reason, by: cmd.by}); return true; }
    if (cmd.k === 'notif') { showNotif(cmd); return true; }
    if (cmd.k === 'pseudo' && cmd.pseudo) { /* 2.222 : un admin a changé mon pseudo : on garde la partie, puis le jeu se recharge avec le nouveau */
      toast(__tt`✏️ Un admin a changé ton pseudo : ton nouveau pseudo est ${cmd.pseudo}. Le jeu se recharge…`, '#ffc933');
      (async () => {
        try { if (online) await syncNow(true); } catch (e) { void e; }
        if (session && session.token) setSession(session.token, cmd.pseudo);
        setTimeout(() => location.reload(), 3500);
      })();
      return true;
    }
    if (cmd.k === 'restore') {
      toast(__t('⏪ Un admin a remis ta partie à une sauvegarde d’avant : elle est rechargée'), '#ffc933');
      try { closePanel(); } catch (e) { void e; }
      if (online) syncNow(true);
      return true;
    }
    return false;
  };

  /* =========================== événements programmés (tous les joueurs) =========================== */
  const EV = {list: [], seen: {}, at: 0, fw: 0};
  const EFF = {xp2: __t('⭐ Expérience × 2'), or2: __t('💰 Argent × 2'), dores: __t('✨ Plus de monstres dorés'), etoiles: __t('🌠 Pluie d’étoiles filantes'), feux: __t('🎆 Feu d’artifice')};
  const active = () => { const t = srvNow(); return EV.list.filter(e => e.start <= t && t < e.end); };
  const has = k => active().some(e => (e.effects || []).includes(k));
  window.m124ev = {EV, active}; /* 2.216 : z126 (invasion, boss géant, dorés sur une île) */
  HOOK.xp.push(() => (has('xp2') ? 2 : 1));
  HOOK.gold.push(() => (has('or2') ? 2 : 1));
  async function pollEvents() {
    try { const r = await api('GET', '/evenements'); if (r.ok && Array.isArray(r.data.events)) { EV.list = r.data.events; EV.at = srvNow(); } } catch (e) { void e; }
  }
  const claimKey = e => 'ev124_' + e.id + '_' + e.start;
  async function enter(e) {
    const effs = (e.effects || []).map(k => EFF[k]).filter(Boolean).concat((e.extras || []).map(x => xTxt(x).replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')));
    toast(`🎉 ${e.name}${e.message ? ' : ' + e.message : ''}${effs.length ? ' (' + effs.join(', ') + ')' : ''}`, '#ffd84a'); sfx('level', 0.4);
    log(`🎉 ${esc(e.name)}${e.message ? ' — ' + esc(e.message) : ''}`, '#ffd84a');
    if ((e.effects || []).includes('dores') && S) S.goldBoost = Math.max(S.goldBoost || 0, e.end);
    if ((e.effects || []).includes('etoiles') && window.m121) try { window.m121.startShower(false); } catch (x) { void x; }
    if (e.gift > 0 && S) {
      let ok = false;
      if (online) { try { const r = await api('POST', `/evenements/${e.id}/cadeau`); ok = r.ok; } catch (x) { void x; } }
      else { try { ok = !localStorage.getItem(claimKey(e)); localStorage.setItem(claimKey(e), '1'); } catch (x) { ok = false; } }
      if (ok) { S.gold += e.gift; persist(); try { refreshHud(true); } catch (x) { void x; } toast(__tt`🎁 Cadeau de l’événement : ${fmt(e.gift)} $`, '#7ee081'); }
    }
  }
  let evAt = 0;
  HOOK.tick.push(dt => {
    if (!running || !S) return;
    const nowP = performance.now(); if (nowP - evAt > 2000) { evAt = nowP; for (const e of active()) { const k = e.id + ':' + e.start; if (!EV.seen[k]) { EV.seen[k] = 1; enter(e); } } }
    if (has('feux') && typeof window.fwLaunch === 'function' && W && !W.interior && !(UW && UW.on)) {
      EV.fw -= dt; if (EV.fw <= 0) { EV.fw = 1.4 + Math.random() * 1.2; const a = Math.random() * Math.PI * 2, d = 8 + Math.random() * 14; window.fwLaunch(player.pos.x + Math.cos(a) * d, player.pos.z + Math.sin(a) * d, Math.floor(Math.random() * 1e9) + 1); }
    }
  });
  setInterval(() => { if (running) pollEvents(); }, 60000);
  setInterval(() => { if (running) pollStatus(); }, 60000);
  HOOK.start.push(() => { setTimeout(() => { pollEvents(); pollStatus(); }, 2500); });

  /* 2.216 : ce qu'il y a sur une île (invasion, boss géant, monstres dorés) */
  const XK = {inv: __t('👹 Invasion'), boss: __t('💀 Boss géant'), dores: __t('✨ Monstres dorés')};
  const isleName = w => (w === '*' ? __t('toutes les îles') : WORLDS[w] ? WORLDS[w].name : w);
  const xTxt = x => `${XK[x.k] || x.k} : ${esc(isleName(x.w))}${x.k !== 'dores' && x.m && ENEMIES[x.m] ? ' (' + esc(ENEMIES[x.m].name) + (x.k === 'inv' ? ' × ' + (x.n || 8) : '') + ')' : x.k === 'inv' ? ' (× ' + (x.n || 8) + ')' : ''}`;
  window.m124xTxt = xTxt;
  const DAYS = [__t('dimanche'), __t('lundi'), __t('mardi'), __t('mercredi'), __t('jeudi'), __t('vendredi'), __t('samedi')];
  const whenTxt = e => {
    const t = srvNow();
    if (e.start != null && e.start <= t && t < e.end) return __tt`🟢 En cours, encore ${fmtLeft(e.end - t)}`;
    if (e.start != null) return __tt`Dans ${fmtLeft(e.start - t)} (${new Date(e.start).toLocaleString(undefined, {weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'})})`;
    return __t('Terminé');
  };
  const ruleTxt = e => (e.official ? __tt`⭐ Officiel : chaque ${String(e.days || '').split(',').filter(x => x !== '').map(d => DAYS[+d]).join(', ')} à ${String(e.hour).padStart(2, '0')} h ${String(e.minute || 0).padStart(2, '0')} (heure de Paris)` : __t('Une seule fois'));
  const evCard = (e, admin) => `<div class="item" style="gap:4px${e.start != null && e.start <= srvNow() && srvNow() < e.end ? ';background:#fff7d6' : ''}"><b>🎉 ${esc(e.name)}${e.official ? ' ⭐' : ''}</b>`
    + (e.message ? `<small>${esc(e.message)}</small>` : '')
    + `<small>${[...(e.effects || []).map(k => EFF[k]), ...(e.extras || []).map(xTxt), e.gift ? __tt`🎁 Cadeau : ${fmt(e.gift)} $` : ''].filter(Boolean).join(' · ') || ''}</small>`
    + `<small><b>${whenTxt(e)}</b>${admin ? ' · ' + ruleTxt(e) + __tt` · ${e.duration_min} min · par ${esc(e.created_by || '?')}` : ''}</small>`
    + (admin ? `<div class="row">${btn('ev124del', '🗑️ ' + __t('Supprimer'), ` data-id="${e.id}"`, 'red')}</div>` : '') + '</div>';

  PANELS.ev124 = {
    title: () => __t('🎉 Événements'),
    html: () => {
      let h = '<small>' + __t('Les événements préparés par les admins : pendant l’événement, les bonus marchent pour tout le monde.') + '</small>';
      const L = EV.list.filter(e => e.end > srvNow());
      h += L.length ? L.map(e => evCard(e, false)).join('') : item(__t('Aucun événement prévu pour l’instant'), '');
      if (IS_ADMIN) h += btn('cmd', '🛠️ ' + __t('Programmer un événement (admins)'), ' data-cmd="/evenementsprogrammes"', 'violet');
      return h;
    }
  };
  CMDS['/evenements'] = () => { openPanel('ev124'); pollEvents().then(() => { if (panelOpen === 'ev124') renderPanel(); }); };

  /* ---- admins : programmer ---- */
  const AE = {list: null, err: '', form: {name: '', message: '', effects: ['xp2'], extras: [], x: {k: 'inv', w: '', m: '', n: 8}, gift: 0, dur: 60, official: false, date: '', days: [], hour: 14, minute: 0}};
  async function loadAdminEvents() { try { const r = await api('GET', '/admin/evenements'); if (r.ok) { AE.list = r.data.events; AE.err = ''; } else AE.err = apiError(r.data); } catch (e) { AE.err = __t('Impossible de joindre le serveur.'); } if (panelOpen === 'ev124adm') renderPanel(); }
  PANELS.ev124adm = {
    title: () => __t('🛠️ Événements programmés'),
    html: () => {
      const f = AE.form;
      let h = `<div class="item" style="gap:6px;background:#f4f0ff"><b>➕ ${__t('Nouvel événement')}</b>`
        + `<input id="e124name" maxlength="60" placeholder="${esc(__t('Nom (ex. Jeudi magique)'))}" value="${esc(f.name)}">`
        + `<input id="e124msg" maxlength="300" placeholder="${esc(__t('Message pour les joueurs (facultatif)'))}" value="${esc(f.message)}">`
        + `<small><b>${__t('Dedans :')}</b></small><div class="row" style="flex-wrap:wrap;gap:6px">${Object.entries(EFF).map(([k, n]) => `<button class="btn ${f.effects.includes(k) ? 'green' : 'alt'}" style="padding:4px 10px;font-size:13px" data-act="e124eff" data-k="${k}" aria-pressed="${f.effects.includes(k)}">${n}</button>`).join('')}</div>`
        + xForm(f)
        + `<label class="row" style="gap:6px;align-items:center"><small>🎁 ${__t('Cadeau pour chaque joueur ($, 0 = aucun)')}</small><input id="e124gift" type="number" min="0" max="100000000" value="${f.gift}" style="width:120px"></label>`
        + `<label class="row" style="gap:6px;align-items:center"><small>⏱️ ${__t('Durée (minutes)')}</small><input id="e124dur" type="number" min="1" max="10080" value="${f.dur}" style="width:90px"></label>`
        + `<div class="row" style="flex-wrap:wrap;gap:6px">${btn('e124type', __t('Une seule fois'), ' data-k="0"', f.official ? 'alt' : 'green')}${btn('e124type', '⭐ ' + __t('Officiel (chaque semaine)'), ' data-k="1"', f.official ? 'green' : 'alt')}</div>`;
      if (!f.official) h += `<label class="row" style="gap:6px;align-items:center"><small>📅 ${__t('Date et heure (heure de Paris)')}</small><input id="e124date" type="datetime-local" value="${esc(f.date)}"></label>`;
      else h += `<small>${__t('Les jours :')}</small><div class="row" style="flex-wrap:wrap;gap:6px">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button class="btn ${f.days.includes(d) ? 'green' : 'alt'}" style="padding:4px 10px;font-size:13px" data-act="e124day" data-d="${d}">${DAYS[d]}</button>`).join('')}</div>`
        + `<label class="row" style="gap:6px;align-items:center"><small>🕑 ${__t('À (heure de Paris)')}</small><input id="e124h" type="number" min="0" max="23" value="${f.hour}" style="width:60px"> h <input id="e124m" type="number" min="0" max="59" value="${f.minute}" style="width:60px"></label>`;
      h += `<div class="row">${btn('e124save', '✅ ' + __t('Programmer'), '', 'green')}</div></div>`;
      if (AE.err) h += `<small style="color:#c22a3a">${esc(AE.err)}</small>`;
      h += AE.list ? (AE.list.length ? AE.list.map(e => evCard(e, true)).join('') : item(__t('Aucun événement programmé'), '')) : '<small>' + __t('Chargement…') + '</small>';
      return h;
    }
  };
  /* les îles et les monstres qu'on peut choisir */
  const isleIds = () => Object.keys(WORLDS).filter(id => !WORLDS[id].interior).sort((a, b) => (UNI_ORDER.indexOf(WORLDS[a].uni) - UNI_ORDER.indexOf(WORLDS[b].uni)) || String(WORLDS[a].name).localeCompare(String(WORLDS[b].name)));
  const monIds = () => Object.keys(ENEMIES).filter(k => !/^mb_/.test(k)).sort((a, b) => String(ENEMIES[a].name).localeCompare(String(ENEMIES[b].name)));
  function xForm(f) {
    const x = f.x, opt = (v, l, sel) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(l)}</option>`;
    let h = `<small><b>${__t('🏝️ Sur une île :')}</b> ${__t('une invasion de monstres, un boss géant ou des monstres dorés, sur l’île de ton choix.')}</small>`;
    h += (f.extras || []).map((it, i) => `<div class="row" style="gap:6px;align-items:center"><small style="flex:1">${xTxt(it)}</small>${btn('e124xdel', '✖', ` data-i="${i}"`, 'red')}</div>`).join('');
    h += `<div class="row" style="flex-wrap:wrap;gap:6px;align-items:center"><select id="e124xk">${Object.entries(XK).map(([k, n]) => opt(k, n, x.k === k)).join('')}</select>`
      + `<select id="e124xw" style="max-width:220px">${opt('', __t('— Choisis l’île —'), !x.w)}${opt('*', '🌍 ' + __t('Toutes les îles'), x.w === '*')}${isleIds().map(id => opt(id, WORLDS[id].name + (WORLDS[id].hub ? ' ⭐' : ''), x.w === id)).join('')}</select>`
      + (x.k !== 'dores' ? `<select id="e124xm" style="max-width:200px">${opt('', __t('Monstre : au hasard (ceux de l’île)'), !x.m)}${monIds().map(k => opt(k, ENEMIES[k].name, x.m === k)).join('')}</select>` : '')
      + (x.k === 'inv' ? `<label class="row" style="gap:4px;align-items:center"><small>${__t('En même temps')}</small><input id="e124xn" type="number" min="1" max="30" value="${x.n || 8}" style="width:60px"></label>` : '')
      + btn('e124xadd', '➕ ' + __t('Ajouter'), '', 'green') + '</div>';
    return h;
  }
  const readForm = () => {
    const f = AE.form, v = id => { const e = $id(id); return e ? e.value : null; };
    if (v('e124name') != null) f.name = v('e124name'); if (v('e124msg') != null) f.message = v('e124msg');
    if (v('e124gift') != null) f.gift = Math.max(0, parseInt(v('e124gift'), 10) || 0); if (v('e124dur') != null) f.dur = Math.max(1, parseInt(v('e124dur'), 10) || 60);
    if (v('e124xk') != null) f.x.k = v('e124xk'); if (v('e124xw') != null) f.x.w = v('e124xw'); if (v('e124xm') != null) f.x.m = v('e124xm'); if (v('e124xn') != null) f.x.n = Math.min(30, Math.max(1, parseInt(v('e124xn'), 10) || 8));
    if (v('e124date') != null) f.date = v('e124date'); if (v('e124h') != null) f.hour = Math.min(23, Math.max(0, parseInt(v('e124h'), 10) || 0)); if (v('e124m') != null) f.minute = Math.min(59, Math.max(0, parseInt(v('e124m'), 10) || 0));
  };
  ACTS.e124eff = b => { readForm(); const f = AE.form, k = b.dataset.k; f.effects = f.effects.includes(k) ? f.effects.filter(x => x !== k) : f.effects.concat([k]); renderPanel(); };
  ACTS.e124xadd = () => {
    readForm(); const f = AE.form, x = f.x;
    if (!x.w) { toast(__t('Choisis d’abord l’île.'), '#ff9a8b'); return; }
    if ((f.extras || []).length >= 10) { toast(__t('10 au plus.'), '#ff9a8b'); return; }
    f.extras = (f.extras || []).concat([{k: x.k, w: x.w, m: x.k === 'dores' ? '' : x.m, n: x.k === 'inv' ? x.n : 8}]); renderPanel();
  };
  document.addEventListener('change', ev => { if (ev.target && ev.target.id === 'e124xk' && panelOpen === 'ev124adm') { readForm(); renderPanel(); } });
  ACTS.e124xdel = b => { readForm(); AE.form.extras.splice(+b.dataset.i, 1); renderPanel(); };
  ACTS.e124type = b => { readForm(); AE.form.official = b.dataset.k === '1'; renderPanel(); };
  ACTS.e124day = b => { readForm(); const d = +b.dataset.d, f = AE.form; f.days = f.days.includes(d) ? f.days.filter(x => x !== d) : f.days.concat([d]); renderPanel(); };
  /* « 2027-01-07T14:00 » écrit en heure de Paris -> millisecondes */
  function parisMs(local) {
    const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(local || ''); if (!m) return null;
    const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    return guess - parisOff(guess - parisOff(guess));
  }
  ACTS.e124save = async b => {
    readForm(); const f = AE.form;
    if (f.name.trim().length < 2) { toast(__t('Donne un nom à l’événement.'), '#ff9a8b'); return; }
    const body = {name: f.name.trim(), message: f.message.trim() || null, effects: f.effects, extras: f.extras || [], gift: f.gift, duration_min: f.dur, official: f.official};
    if (f.official) Object.assign(body, {days: f.days, hour: f.hour, minute: f.minute});
    else { const ms = parisMs(f.date); if (!ms) { toast(__t('Choisis la date et l’heure.'), '#ff9a8b'); return; } body.once_at = ms; }
    b.disabled = true;
    try {
      const r = await api('POST', '/admin/evenements', body);
      if (r.ok) { toast(__tt`🎉 Événement « ${body.name} » programmé`, '#7ee081'); AE.form = Object.assign(AE.form, {name: '', message: '', extras: []}); pollEvents(); await loadAdminEvents(); }
      else toast(apiError(r.data), '#ff9a8b');
    } catch (e) { toast(__t('Impossible de joindre le serveur.'), '#ff9a8b'); }
    b.disabled = false;
  };
  ACTS.ev124del = async b => {
    if (!confirm(__t('Supprimer cet événement ?'))) return;
    try { const r = await api('POST', `/admin/evenements/${+b.dataset.id}/delete`); if (r.ok) { toast(__t('🗑️ Événement supprimé'), '#c9bfff'); pollEvents(); loadAdminEvents(); } else toast(apiError(r.data), '#ff9a8b'); } catch (e) { toast(__t('Impossible de joindre le serveur.'), '#ff9a8b'); }
  };
  CMDS['/evenementsprogrammes'] = () => { if (!IS_ADMIN) { toast(__t('Commande réservée aux admins du jeu.'), '#ff9a8b'); return; } openPanel('ev124adm'); loadAdminEvents(); };

  /* =========================== fiche Infos : modération =========================== */
  const DUR = [['10 s', 10], ['1 min', 60], ['10 min', 600], ['1 h', 3600], ['1 j', 86400], ['1 sem', 604800], ['1 mois', 2592000]];
  const UNITS = {s: 1, min: 60, h: 3600, j: 86400, sem: 604800, mois: 2592000};
  const MOD = {saves: null, savesFor: null, busy: false, showChat: false};
  window.admModHtml = (v, U) => {
    if (!v || !U) return '';
    const me = U.pseudo === account, pa = ` data-p="${esc(U.pseudo)}"`;
    let h = '';
    if (!me && !U.admin) {
      const fz = (+v.frozen_until || 0) > srvNow();
      h += `<div class="item" style="gap:6px${fz ? ';background:#dff4ff' : ''}"><b>🧊 ${__t('Geler sur place')}</b>`
        + (fz ? `<small><b>${__tt`Gelé encore ${fmtLeft(v.frozen_until - srvNow())}`}</b>${v.frozen_reason ? ' · ' + esc(v.frozen_reason) : ''}${v.frozen_by ? __t(' · par ') + esc(v.frozen_by) : ''}</small>` : `<small>${__t('Il ne peut plus bouger ni changer d’île pendant ce temps (de 10 secondes à 1 mois).')}</small>`)
        + `<div class="row" style="flex-wrap:wrap;gap:6px">${DUR.map(([l, s]) => btn('m124frz', '🧊 ' + l, `${pa} data-s="${s}"`, 'alt')).join('')}</div>`
        + `<div class="row" style="flex-wrap:wrap;gap:6px;align-items:center"><input id="m124n" type="number" min="1" value="5" style="width:70px"><select id="m124u">${Object.keys(UNITS).map(u => `<option value="${u}"${u === 'min' ? ' selected' : ''}>${u}</option>`).join('')}</select>${btn('m124frz', __t('Geler'), `${pa} data-s="custom"`, 'violet')}${fz ? btn('m124frz', __t('Dégeler'), `${pa} data-s="0"`, 'green') : ''}</div>`
        + `<input id="m124fr" maxlength="300" placeholder="${esc(__t('Raison (facultatif, il la verra)'))}"></div>`;
      const W_ = v.warnings || [];
      h += `<div class="item" style="gap:6px${W_.length ? ';background:#fff0f0' : ''}"><b>⚠️ ${__t('Avertissements officiels')} (${W_.length})</b>`
        + (W_.length ? W_.map(w => `<small>${nth(+w.n)} · ${fmtWhen(w.created_at)} · ${esc(w.reason)} · ${__t('par')} ${esc(w.by)}${w.seen_at ? ' · 👁️ ' + __t('lu') : ' · ' + __t('pas encore lu')}</small>`).join('') : `<small>${__t('Un message officiel s’affiche en grand sur son écran (« 1er avertissement », « 2e avertissement »…) avant un ban.')}</small>`)
        + `<div class="row" style="gap:6px;flex-wrap:wrap"><input id="m124wr" maxlength="300" placeholder="${esc(__t('Raison de l’avertissement'))}" style="flex:1;min-width:160px">${btn('m124warn', '⚠️ ' + __tt`Donner le ${nth(W_.length + 1)} avertissement`, pa, 'red')}</div></div>`;
    }
    if (me || !U.admin || IS_OWNER) { /* 2.222 : changer son pseudo sans son mot de passe */
      h += `<div class="item" style="gap:6px;background:#eefaf2"><b>✏️ ${__t('Changer son pseudo')}</b><small>${__t('Sans son mot de passe. S’il essaie de se connecter avec l’ancien pseudo et le bon mot de passe, le jeu lui dit son nouveau pseudo.')}</small>`
        + `<div class="row" style="gap:6px;flex-wrap:wrap"><input id="m124ps" maxlength="16" placeholder="${esc(__t('Nouveau pseudo'))}" value="${esc(U.pseudo)}" style="flex:1;min-width:140px">${btn('m124ps', '✏️ ' + __t('Changer le pseudo'), pa, 'green')}</div></div>`;
    }
    { /* 2.221 : notification personnalisée */
      const NN = v.notifications || [], EM = ['🔔', '🎉', '🏆', '🎁', '⭐', '❤️', '⚠️', '📢', '🛠️', '👋'], CO = ['#7c5cff', '#1f8a4c', '#e8364a', '#ff9a3d', '#2b8cff', '#ff4fb8', '#1d2340'];
      h += `<div class="item" style="gap:6px;background:#f3efff"><b>🔔 ${__t('Notification personnalisée')}</b><small>${__t('Elle s’ouvre en grand sur son écran. S’il ne joue pas, il la verra à sa prochaine connexion. S’il a activé les notifications (Compte → Notifications), elle arrive aussi sur son téléphone ou son ordinateur, écran verrouillé compris, même jeu fermé.')}</small>`
        + `<small><b>${(+v.push_devices || 0) ? __tt`📱 Notifications activées sur ${+v.push_devices} appareil(s) : elle arrivera aussi sur son téléphone, même jeu fermé.` : __t('📱 Il n’a pas activé les notifications sur son téléphone : il la verra dans le jeu.')}</b></small>`
        + `<div class="row" style="gap:5px;flex-wrap:wrap">${EM.map(e => `<button class="btn ${MOD.nEmo === e ? 'green' : 'alt'}" data-act="m124nemo" data-e="${e}" style="min-width:0;padding:4px 8px;font-size:20px">${e}</button>`).join('')}</div>`
        + `<div class="row" style="gap:5px;flex-wrap:wrap">${CO.map(c => `<button class="btn alt" data-act="m124ncol" data-c="${c}" style="min-width:0;width:32px;height:32px;padding:0;background:${c};${MOD.nCol === c ? 'outline:4px solid #ffc933;outline-offset:1px;' : ''}"></button>`).join('')}</div>`
        + `<input id="m124nt" maxlength="80" placeholder="${esc(__t('Titre (facultatif)'))}" value="${esc(MOD.nTitle || '')}">`
        + `<textarea id="m124nx" maxlength="500" rows="3" placeholder="${esc(__t('Ton message…'))}" style="width:100%;box-sizing:border-box">${esc(MOD.nText || '')}</textarea>`
        + `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('m124nsend', '📨 ' + __t('Envoyer la notification'), pa, 'green')}</div>`
        + (NN.length ? `<small><b>${__t('Dernières envoyées')}</b></small>` + NN.map(n => `<small>${fmtWhen(n.created_at)} · ${esc(n.emoji || '🔔')} ${n.title ? '<b>' + esc(n.title) + '</b> · ' : ''}${esc(n.text)} · ${__t('par')} ${esc(n.by)}${n.seen_at ? ' · 👁️ ' + __t('vue') : ' · ' + __t('pas encore vue')}</small>`).join('') : '') + '</div>';
    }
    const N = v.notes || [];
    h += `<div class="item" style="gap:6px;background:#fffbe6"><b>📝 ${__t('Notes des admins')} (${N.length})</b><small>${__t('Vues seulement par les admins.')}</small>`
      + N.map(n => `<div class="row" style="gap:6px;align-items:flex-start"><small style="flex:1"><b>${esc(n.author)}</b> · ${fmtWhen(n.created_at)}<br>${esc(n.text)}</small>${n.author === account || IS_OWNER ? btn('m124ndel', '🗑️', ` data-id="${n.id}"${pa}`, 'alt') : ''}</div>`).join('')
      + `<div class="row" style="gap:6px;flex-wrap:wrap"><input id="m124note" maxlength="1000" placeholder="${esc(__t('Écrire une note…'))}" style="flex:1;min-width:160px">${btn('m124nadd', '➕ ' + __t('Ajouter'), pa, 'green')}</div></div>`;
    const C = v.chat || [];
    h += `<div class="item" style="gap:4px"><b>💬 ${__t('Ses messages')} (${C.length})</b><small>${__t('Tchat (7 derniers jours) et tchat de guilde. Admins seulement.')}</small>`
      + (C.length ? (MOD.showChat ? C : C.slice(0, 8)).map(c => `<small>${fmtWhen(c.at)} · ${c.where === 'guilde' ? '🛡️ ' + __t('guilde') : '💬 ' + __t('tchat')} : ${esc(c.text)}</small>`).join('') + (C.length > 8 ? btn('m124chat', MOD.showChat ? __t('Voir moins') : __tt`Voir les ${C.length} messages`, '', 'alt') : '') : `<small>${__t('Aucun message.')}</small>`) + '</div>';
    if (IS_OWNER && !me && !U.admin) { /* 2.216 : affichée s'il essaie de se reconnecter après la suppression du compte */
      h += `<div class="item" style="gap:6px;background:#fff0f0"><b>🗑️ ${__t('Raison de la suppression du compte')}</b><small>${__t('À écrire avant de supprimer son compte : s’il essaie de se reconnecter, il verra « Compte supprimé » et cette raison. Vide : pas de raison.')}</small>`
        + `<div class="row" style="gap:6px;flex-wrap:wrap"><input id="m124dr" maxlength="300" value="${esc(v.delete_reason || '')}" placeholder="${esc(__t('Raison (ex. triche)'))}" style="flex:1;min-width:160px">${btn('m124dr', '💾 ' + __t('Enregistrer'), pa, 'alt')}</div></div>`;
    }
    if (IS_OWNER && !me && !U.root && (IS_ROOT || !U.king)) {
      h += `<div class="item" style="gap:6px"><b>⏪ ${__t('Sauvegardes d’avant')}</b><small>${__t('Une copie de sa partie est gardée chaque heure (toutes celles des 2 derniers jours, puis une par jour pendant 30 jours). Choisis celle à remettre.')} ${__t('🔑 : un roi a joué sur son compte (une copie est aussi gardée juste avant qu’il arrive).')}</small>`;
      if (MOD.savesFor !== U.pseudo || !MOD.saves) h += `<div class="row">${btn('m124saves', '📂 ' + __t('Voir ses sauvegardes'), pa, 'alt')}</div>`;
      else h += MOD.saves.length ? MOD.saves.map(s => `<div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><small style="flex:1">${fmtWhen(s.created_at)} · ${__t('niveau')} ${fmt(s.level)} · ${fmtG(s.gold)} $${s.note ? ' · ' + saveNote(s.note) : ''}</small>${btn('m124restore', '⏪ ' + __t('Remettre'), `${pa} data-id="${s.id}" data-w="${esc(fmtWhen(s.created_at))}"`, 'red')}</div>`).join('') : `<small>${__t('Aucune sauvegarde gardée pour l’instant.')}</small>`;
      h += '</div>';
    }
    return h;
  };
  /* 2.255 : la note dit qui a changé la partie (le joueur, ou un roi connecté sur son compte) */
  function saveNote(n) {
    let m = /^avant la visite de (.+)$/.exec(n); if (m) return __tt`🔑 juste avant la visite de <b>${esc(m[1])}</b>`;
    m = /^pendant la visite de (.+)$/.exec(n); if (m) return __tt`🔑 jouée par <b>${esc(m[1])}</b> sur son compte`;
    if (n === 'avant retour') return __t('⏪ avant une remise en arrière');
    return esc(n);
  }
  const reloadInfo = p => { try { admInfoLoad(p); } catch (e) { void e; } };
  async function call(method, url, body, okMsg, p) {
    if (MOD.busy) return null; MOD.busy = true;
    try { const r = await api(method, url, body); if (r.ok) { if (okMsg) toast(okMsg, '#7ee081'); if (p) reloadInfo(p); return r; } toast(apiError(r.data), '#ff9a8b'); }
    catch (e) { toast(__t('Impossible de joindre le serveur.'), '#ff9a8b'); }
    finally { MOD.busy = false; }
    return null;
  }
  ACTS.m124frz = b => {
    const p = b.dataset.p; let s = b.dataset.s;
    if (s === 'custom') { const n = Math.max(1, parseInt(($id('m124n') || {}).value, 10) || 0), u = ($id('m124u') || {}).value || 'min'; s = n * (UNITS[u] || 60); }
    s = Math.min(2592000, Math.max(0, +s || 0)); if (s > 0 && s < 10) s = 10;
    const reason = (($id('m124fr') || {}).value || '').trim();
    call('POST', `/admin/user/${encodeURIComponent(p)}/freeze`, {seconds: s, reason: reason || null}, s ? __tt`🧊 ${p} est gelé pendant ${fmtLeft(s * 1000)}` : __tt`🧊 ${p} est dégelé`, p);
  };
  const keepN = () => { MOD.nTitle = (($id('m124nt') || {}).value || ''); MOD.nText = (($id('m124nx') || {}).value || ''); };
  ACTS.m124nemo = b => { keepN(); MOD.nEmo = b.dataset.e; renderPanel(); };
  ACTS.m124ncol = b => { keepN(); MOD.nCol = b.dataset.c; renderPanel(); };
  ACTS.m124nsend = async b => {
    keepN(); const p = b.dataset.p, text = MOD.nText.trim();
    if (!text) { toast(__t('Écris le message de la notification.'), '#ff9a8b'); return; }
    const r = await call('POST', `/admin/user/${encodeURIComponent(p)}/notification`, {text, title: MOD.nTitle.trim() || null, emoji: MOD.nEmo || '🔔', color: MOD.nCol || '#7c5cff'}, __tt`🔔 Notification envoyée à ${p}`, p);
    if (r) {
      MOD.nText = ''; MOD.nTitle = '';
      const d = r.data || {}, errs = d.push_errors || [];
      if (errs.length) toast(__tt`📱 Téléphone : envoyée sur ${+d.pushed || 0} appareil(s), refusée sur ${errs.length} (code ${errs.join(', ')})`, '#ffc857');
      else if (+d.pushed) toast(__tt`📱 Envoyée aussi sur ${+d.pushed} téléphone(s) ou ordinateur(s)`, '#7ee081');
    }
  };
  ACTS.m124ps = async b => {
    const p = b.dataset.p, np = (($id('m124ps') || {}).value || '').trim();
    if (!np || np === p) { toast(__t('Écris le nouveau pseudo.'), '#ff9a8b'); return; }
    await call('POST', `/admin/user/${encodeURIComponent(p)}/pseudo`, {pseudo: np}, __tt`✏️ ${p} s’appelle maintenant ${np}`, np);
  };
  ACTS.m124warn = b => {
    const p = b.dataset.p, reason = (($id('m124wr') || {}).value || '').trim();
    if (reason.length < 2) { toast(__t('Écris la raison de l’avertissement.'), '#ff9a8b'); return; }
    call('POST', `/admin/user/${encodeURIComponent(p)}/warn`, {reason}, __tt`⚠️ Avertissement envoyé à ${p}`, p);
  };
  ACTS.m124nadd = b => {
    const p = b.dataset.p, text = (($id('m124note') || {}).value || '').trim(); if (!text) { toast(__t('Écris d’abord la note.'), '#ff9a8b'); return; }
    call('POST', `/admin/user/${encodeURIComponent(p)}/notes`, {text}, __t('📝 Note ajoutée'), p);
  };
  ACTS.m124ndel = b => { if (!confirm(__t('Effacer cette note ?'))) return; call('POST', `/admin/notes/${+b.dataset.id}/delete`, null, __t('🗑️ Note effacée'), b.dataset.p); };
  ACTS.m124dr = b => { const p = b.dataset.p, reason = (($id('m124dr') || {}).value || '').trim(); call('POST', `/admin/user/${encodeURIComponent(p)}/delete-reason`, {reason: reason || null}, reason ? __t('🗑️ Raison de la suppression enregistrée') : __t('🗑️ Plus de raison de suppression'), p); };
  ACTS.m124chat = () => { MOD.showChat = !MOD.showChat; renderPanel(); };
  ACTS.m124saves = async b => {
    const p = b.dataset.p; const r = await call('GET', `/admin/user/${encodeURIComponent(p)}/saves`, null, null, null);
    if (r) { MOD.saves = r.data.saves || []; MOD.savesFor = p; if (panelOpen === 'accounts') { const sc = $('#panelBody').scrollTop; renderPanel(); $('#panelBody').scrollTop = sc; } }
  };
  ACTS.m124restore = async b => {
    const p = b.dataset.p;
    if (!confirm(__tt`Remettre la partie de ${p} comme elle était le ${b.dataset.w} ? (Sa partie actuelle est gardée dans la liste : tu pourras y revenir.)`)) return;
    const r = await call('POST', `/admin/user/${encodeURIComponent(p)}/restore`, {id: +b.dataset.id}, __tt`⏪ Partie de ${p} remise au ${b.dataset.w}`, p);
    if (r) { MOD.saves = null; MOD.savesFor = null; }
  };

  /* =========================== suspects et statistiques des objets =========================== */
  const SUS = {d: null, err: ''}, OBJ = {d: null, err: '', tab: 'weapons'};
  PANELS.sus124 = {
    title: () => __t('🕵️ Joueurs suspects'),
    html: () => {
      if (SUS.err) return `<small style="color:#c22a3a">${esc(SUS.err)}</small>`;
      if (!SUS.d) return '<small>' + __t('Chargement…') + '</small>';
      const d = SUS.d;
      let h = `<small>${__tt`Gains des dernières 24 heures, comparés aux autres joueurs (la moitié des joueurs gagne moins de ${fmt(d.median_gold_h)} $ et ${d.median_levels_h} niveau par heure). ⚠️ = 10 fois plus vite que les autres.`}</small>`;
      if (!d.players.length) h += item(__t('Pas encore assez de sauvegardes pour comparer.'), '');
      h += d.players.map(p => `<div class="item" style="gap:2px${p.suspect ? ';background:#fff0f0' : ''}"><b>${p.suspect ? '⚠️ ' : ''}${esc(p.pseudo)}${p.admin ? ' 🛡️' : ''} · ${__t('niveau')} ${fmt(p.level)}</b>`
        + `<small>💰 ${fmt(p.gold_h)} $ ${__t('par heure')} (× ${p.x_gold}) · ⭐ ${p.levels_h} ${__t('niveau par heure')} (× ${p.x_levels}) · ${__tt`sur ${p.hours} h`}</small>`
        + `<div class="row">${btn('m124info', '🔎 ' + __t('Infos'), ` data-p="${esc(p.pseudo)}"`, 'alt')}</div></div>`).join('');
      return h;
    }
  };
  ACTS.m124info = b => { const p = b.dataset.p; openPanel('accounts'); setTimeout(() => admInfoLoad(p), 50); };
  CMDS['/suspects'] = async () => {
    if (!IS_ADMIN) { toast(__t('Commande réservée aux admins du jeu.'), '#ff9a8b'); return; }
    SUS.d = null; SUS.err = ''; openPanel('sus124');
    try { const r = await api('GET', '/admin/suspects'); if (r.ok) SUS.d = r.data; else SUS.err = apiError(r.data); } catch (e) { SUS.err = __t('Impossible de joindre le serveur.'); }
    if (panelOpen === 'sus124') renderPanel();
  };
  const nameOf = (tab, k) => {
    try {
      if (tab === 'weapons') return (WEAPONS[k] && WEAPONS[k].name) || k;
      if (tab === 'ores') return (ORES[k] && ORES[k].name) || k;
      if (tab === 'res') return ({bois: __t('Bois'), pierre: __t('Pierre'), cristalmine: __t('Cristal')})[k] || (WOODS[k] && WOODS[k].name) || k;
      if (tab === 'inv') return ITEMS[k] || k;
      if (tab === 'mounts') return (MOUNTS[k] && MOUNTS[k].name) || k;
      if (tab === 'pets') return (UNIVERSES[k] && __tt`Compagnon ${UNIVERSES[k].name}`) || k;
    } catch (e) { void e; }
    return k;
  };
  const TABS = {weapons: __t('⚔️ Armes'), ores: __t('⛏️ Minerais'), res: __t('🪵 Ressources'), inv: __t('🧪 Objets'), mounts: __t('🐎 Montures'), pets: __t('🐾 Compagnons')};
  PANELS.obj124 = {
    title: () => __t('📦 Statistiques des objets'),
    html: () => {
      if (OBJ.err) return `<small style="color:#c22a3a">${esc(OBJ.err)}</small>`;
      if (!OBJ.d) return '<small>' + __t('Chargement…') + '</small>';
      const d = OBJ.d, L = Object.entries(d[OBJ.tab] || {});
      const total = L.reduce((a, [, n]) => a + n, 0);
      let h = `<small>${__tt`Dans les ${fmt(d.players)} parties des comptes (calculé au plus toutes les 10 minutes) : ${fmtG(d.gold)} $ en tout, ${fmt(d.power)} de force.`}</small>`;
      h += `<div class="row" style="flex-wrap:wrap;gap:6px">${Object.entries(TABS).map(([k, n]) => btn('obj124tab', n, ` data-k="${k}"`, OBJ.tab === k ? 'green' : 'alt')).join('')}</div>`;
      h += `<small><b>${__tt`${L.length} sortes · ${fmt(total)} en tout`}</b></small>`;
      h += L.map(([k, n]) => `<div class="row" style="justify-content:space-between;border-bottom:1px solid #eee;padding:3px 0"><span>${esc(nameOf(OBJ.tab, k))}</span><b>${fmt(n)}</b></div>`).join('');
      return h;
    }
  };
  ACTS.obj124tab = b => { OBJ.tab = TABS[b.dataset.k] ? b.dataset.k : 'weapons'; renderPanel(); };
  CMDS['/statsobjets'] = async () => {
    if (!IS_ADMIN) { toast(__t('Commande réservée aux admins du jeu.'), '#ff9a8b'); return; }
    OBJ.d = null; OBJ.err = ''; openPanel('obj124');
    try { const r = await api('GET', '/admin/objets'); if (r.ok) OBJ.d = r.data; else OBJ.err = apiError(r.data); } catch (e) { OBJ.err = __t('Impossible de joindre le serveur.'); }
    if (panelOpen === 'obj124') renderPanel();
  };

  ACTIVITIES.push(['🎉 Événements', '/evenements']);
  HELP_EXTRA.push(`<div class="item"><b>🎉 ${__t('Événements')}</b><small>${__t('/evenements : les événements préparés par les admins (bonus d’expérience ou d’argent, monstres dorés, étoiles filantes, feu d’artifice, cadeau). Certains reviennent chaque semaine à la même heure.')}</small></div>`);
  CMD_EXTRA.push([__t('Événements prévus'), '/evenements', false], [__t('Événements programmés (admins)'), '/evenementsprogrammes', true], [__t('Joueurs suspects (admins)'), '/suspects', true], [__t('Statistiques des objets (admins)'), '/statsobjets', true]);
  window.m124 = {F, EV, setFreeze, showWarn, pollEvents, pollStatus, parisMs, AE, MOD};
})();
