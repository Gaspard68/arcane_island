/* ===== Module 205 : jouer ensemble (liste 6, étape 6) —
   📍 marquer un endroit que ton groupe voit (« Viens ici », « Boss ici »…) ;
   ❤️ la vie de ton groupe à gauche pendant les combats ;
   💬 @pseudo dans le tchat prévient le joueur avec un son et une couleur ;
   📨 invitations claires (base, duel, ami) avec Accepter / Refuser et un compte à rebours ;
   🚫 joueurs bloqués : leurs messages et invitations n’arrivent plus, et une liste pour les débloquer.
   Ton groupe = les joueurs de ta session privée, tes amis et les membres de ta guilde, dans le même monde. ===== */
(() => {
  'use strict';
  const el = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; };
  const me = () => norm(account || '');

  /* ================= 27. joueurs bloqués ================= */
  SAVE_MAPS.push('blk205');
  const BL = () => { if (!Array.isArray(S && S.blk205)) { if (S) S.blk205 = []; } return S ? S.blk205 : []; };
  const isBlocked = who => { const n = norm(who || ''); return !!n && BL().some(b => norm(b.p) === n); };
  window.isBlocked205 = isBlocked;
  function block(who) {
    who = String(who || '').trim().replace(/^@/, '').slice(0, 40);
    if (!who) { openPanel('blk205'); return; }
    if (norm(who) === me()) { toast(__t('Tu ne peux pas te bloquer toi-même'), '#ff9a8b'); return; }
    if (isBlocked(who)) { toast(__tt`${who} est déjà bloqué`, '#c9bfff'); return; }
    BL().push({p: who, at: Date.now()}); if (BL().length > 200) BL().shift(); persist();
    MP.invites = (MP.invites || []).filter(i => norm(i.pseudo) !== norm(who));
    toast(__tt`🚫 ${who} est bloqué : tu ne verras plus ses messages ni ses invitations`, '#c9bfff');
    if (panelOpen === 'blk205') renderPanel();
  }
  function unblock(who) {
    const n = norm(who || ''), L = BL(), i = L.findIndex(b => norm(b.p) === n);
    if (i < 0) { toast(__tt`${who} n’est pas bloqué`, '#c9bfff'); return; }
    L.splice(i, 1); persist(); toast(__tt`✅ ${who} est débloqué`, '#7ee0a1');
    if (panelOpen === 'blk205') renderPanel();
  }
  CMDS['/bloquer'] = rest => block(rest);
  CMDS['/debloquer'] = rest => { if (!(rest || '').trim()) { openPanel('blk205'); return; } unblock(rest.trim().replace(/^@/, '')); };
  CMDS['/bloques'] = () => openPanel('blk205');
  CMDS['/joueursbloques'] = CMDS['/bloques'];
  PANELS.blk205 = {title: () => '🚫 ' + __t('Joueurs bloqués'), html: () => {
    const L = BL().slice().sort((a, b) => b.at - a.at);
    let h = `<div class="item"><small>${__t('Tu ne vois plus les messages, les bulles, les invitations, les demandes d’ami ni les duels des joueurs bloqués. Eux ne savent pas qu’ils sont bloqués.')}</small>`
      + `<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><input id="blk205in" maxlength="40" autocomplete="off" data-enter="[data-act=blk205add]" placeholder="${__t('Pseudo du joueur')}" style="flex:1;min-width:150px;height:40px;border:3px solid var(--ink);border-radius:10px;font:inherit;padding:0 8px"><button class="btn red" data-act="blk205add">🚫 ${__t('Bloquer')}</button></div></div>`;
    if (!L.length) return h + `<div class="item"><small>${__t('Personne n’est bloqué. Pour bloquer un joueur : « ⋯ » à côté de son nom dans Multijoueur, ou /bloquer Pseudo.')}</small></div>`;
    h += `<div class="item"><b>${__tt`${L.length} joueur(s) bloqué(s)`}</b>`;
    L.forEach(b => {
      const d = new Date(b.at).toLocaleDateString(typeof __LANG_CODE !== 'undefined' && __LANG_CODE === 'en' ? 'en-GB' : 'fr-FR');
      h += `<div class="row" style="gap:8px;align-items:center;border-top:2px dashed #d9dbe6;padding-top:6px;margin-top:6px"><div style="flex:1"><b>${esc(b.p)}</b><br><small>${__tt`bloqué le ${d}`}</small></div><button class="btn green" data-act="blk205del" data-k="${esc(b.p)}" style="padding:6px 12px">${__t('Débloquer')}</button></div>`;
    });
    if (L.length > 1) h += `<div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn alt" data-act="blk205all" style="padding:4px 10px;font-size:13px">${__t('Tout débloquer')}</button></div>`;
    return h + '</div>';
  }};
  ACTS.blk205add = () => { const i = document.getElementById('blk205in'); block(i ? i.value : ''); };
  ACTS.blk205del = b => unblock(b.dataset.k);
  ACTS.blk205all = () => { if (S) { S.blk205 = []; persist(); } toast(__t('✅ Tous les joueurs sont débloqués'), '#7ee0a1'); renderPanel(); };
  /* « ⋯ » d’un joueur : bouton Bloquer / Débloquer */
  if (PANELS.pl196) {
    const p0 = PANELS.pl196.html, t0 = PANELS.pl196.title;
    PANELS.pl196.html = function () {
      const h = p0.apply(this, arguments), who = String(typeof t0 === 'function' ? t0() : '').replace(/^👤\s*/, '');
      if (!who) return h;
      const b = isBlocked(who) ? `<button class="btn green" data-act="pl196c" data-c="/debloquer ${esc(who)}">✅ ${__t('Débloquer')}</button>` : `<button class="btn alt" data-act="pl196c" data-c="/bloquer ${esc(who)}">🚫 ${__t('Bloquer')}</button>`;
      return h.replace(/<\/div><\/div>$/, b + '</div></div>');
    };
  }

  /* ================= 25. @pseudo + filtre des joueurs bloqués dans le tchat ================= */
  const mentions = text => { const m = me(); if (!m) return false; const t = norm(String(text || '')); return t.includes('@' + m) && !new RegExp('@' + m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[a-z0-9_]').test(t); };
  const chatIn0 = mpChatIn;
  mpChatIn = function (m) {
    if (m && !m.mine && m.pseudo && isBlocked(m.pseudo) && !(MP.chatSeen && MP.chatSeen.has(m.id))) {
      MP.chatSeen.add(m.id); MP.chatSince = Math.max(MP.chatSince, m.id || 0); return;
    }
    const fresh = m && !m.mine && MP.chatInit && !(MP.chatSeen && MP.chatSeen.has(m.id));
    const r = chatIn0.apply(this, arguments);
    try {
      if (fresh && S && S.men205 !== 0 && mentions(m.text)) {
        const L = document.getElementById('log'), last = L && L.lastElementChild;
        if (last) { last.style.color = '#ffd34d'; last.style.fontWeight = '800'; last.textContent = '💬 ' + last.textContent; }
        toast(__tt`💬 ${m.pseudo} parle de toi : ${String(m.text).slice(0, 90)}`, '#ffd34d');
        sfx('special', 0.18);
      }
    } catch (e) { void e; }
    return r;
  };
  CMDS['/mentions'] = rest => { const a = norm(rest || ''); S.men205 = a === 'non' || a === 'off' ? 0 : a === 'oui' || a === 'on' ? 1 : S.men205 === 0 ? 1 : 0; persist(); toast(S.men205 === 0 ? __t('💬 Mentions @pseudo : coupées') : __t('💬 Mentions @pseudo : un son et une couleur quand on écrit @ton pseudo'), '#7ee0a1'); };
  /* autocomplétion : « @ » + début du pseudo, puis Tab */
  addEventListener('keydown', ev => {
    const i = ev.target; if (!i || i.id !== 'chatInput' || ev.key !== 'Tab') return;
    const m = /@([^\s@]{1,20})$/.exec(i.value); if (!m) return;
    const q = norm(m[1]), p = (MP.players || []).map(x => x.pseudo).find(x => x && norm(x).startsWith(q) && norm(x) !== me());
    if (p) { ev.preventDefault(); i.value = i.value.slice(0, m.index) + '@' + p + ' '; }
  }, true);

  /* ================= 26. invitations claires ================= */
  const Q = []; let cur = null, box = null, quiet = false;
  function fireAct(act, data) {
    const pb = document.getElementById('panelBody'); if (!pb) return;
    const b = document.createElement('button'); b.dataset.act = act; Object.entries(data || {}).forEach(([k, v]) => { b.dataset[k] = String(v); });
    b.style.display = 'none'; pb.appendChild(b); try { b.click(); } finally { b.remove(); }
  }
  function invite(o) { /* o = {key, icon, who, what, ok, no, sec} */
    if (isBlocked(o.who)) { if (o.no) try { o.no(true); } catch (e) { void e; } return; }
    if ((cur && cur.key === o.key) || Q.some(x => x.key === o.key)) return;
    Q.push(o); if (!cur) next();
  }
  window.invite205 = invite;
  function next() {
    cur = Q.shift() || null;
    if (!cur) { if (box) box.style.display = 'none'; return; }
    if (!box) {
      box = el('div', 'position:fixed;left:50%;transform:translateX(-50%);' + (typeof DUO_SLOT === 'number' && DUO_SLOT ? 'top:64px;' : 'bottom:calc(env(safe-area-inset-bottom, 0px) + 190px);') + 'z-index:19;width:min(400px,94vw);padding:12px 14px;display:flex;flex-direction:column;gap:6px');
      box.id = 'inv205'; box.className = 'card nxbar'; /* nxbar : à la manette, la croix choisit le bouton et Y appuie */ box.setAttribute('role', 'alertdialog'); document.body.appendChild(box);
    }
    box.textContent = '';
    const top = el('div', 'display:flex;gap:10px;align-items:center');
    top.appendChild(el('div', 'font-size:30px', cur.icon));
    const tx = el('div', 'flex:1;min-width:0'); tx.appendChild(el('b', 'display:block;font-size:16px;overflow:hidden;text-overflow:ellipsis', cur.who)); tx.appendChild(el('small', 'display:block', cur.what));
    top.appendChild(tx); box.appendChild(top);
    const bar = el('div', 'height:6px;border-radius:4px;background:#e3e6f3;overflow:hidden'), fill = el('i', 'display:block;height:100%;width:100%;background:#ffc933;transition:width 1s linear'); bar.appendChild(fill); box.appendChild(bar);
    const row = el('div', 'display:flex;gap:6px;flex-wrap:wrap;align-items:center');
    const ok = el('button', 'flex:1', '✅ ' + __t('Accepter')), no = el('button', 'flex:1', '❌ ' + __t('Refuser')), bl = el('button', 'padding:6px 10px', '🚫');
    ok.className = 'btn green'; no.className = 'btn alt'; bl.className = 'btn alt'; bl.title = __t('Bloquer ce joueur'); bl.setAttribute('aria-label', __t('Bloquer ce joueur'));
    const left = el('small', 'min-width:44px;text-align:right');
    row.append(ok, no, bl, left); box.appendChild(row);
    box.style.display = 'flex'; sfx('item', 0.12);
    const c = cur, total = c.sec || 30; let t = total;
    const tickT = () => { left.textContent = t + ' s'; fill.style.width = Math.max(0, t / total * 100) + '%'; };
    tickT();
    c.iv = setInterval(() => { t--; tickT(); if (t <= 0) done(null); }, 1000);
    function done(ans) {
      if (cur !== c) return; clearInterval(c.iv);
      try { if (ans === true && c.ok) c.ok(); else if (ans === false && c.no) c.no(); } catch (e) { void e; }
      if (ans === null) toast(__tt`⏳ Invitation de ${c.who} mise de côté : tu peux encore répondre dans Multijoueur (P)`, '#c9bfff');
      next();
    }
    ok.addEventListener('click', () => done(true));
    no.addEventListener('click', () => done(false));
    bl.addEventListener('click', () => { const who = c.who; done(false); block(who); });
  }
  /* base (et village) */
  const ev0 = mpEventIn;
  mpEventIn = function (e) {
    if (e && e.type === 'invite' && e.payload && isBlocked(e.payload.pseudo)) { if (e.id) MP.seenEv.add(e.id); return; }
    const fresh = e && e.type === 'invite' && e.payload && !(e.id && MP.seenEv.has(e.id));
    quiet = !!fresh; let r; try { r = ev0.apply(this, arguments); } finally { quiet = false; }
    if (fresh && !(S && S.st39 === 'dnd')) {
      const p = e.payload, host = p.host;
      invite({key: 'base:' + host, icon: p.village ? '🏘️' : '🏠', who: p.pseudo || '?', what: p.village ? __t('t’invite dans son village') : __t('t’invite dans sa base'),
        ok: () => { const i = MP.invites.findIndex(x => x.host === host); if (i >= 0) fireAct('mpvisit', {i}); },
        no: () => { const i = MP.invites.findIndex(x => x.host === host); if (i >= 0) fireAct('mpnoinv', {i}); }});
    }
    return r;
  };
  /* amis */
  const lf0 = mpLoadFriends;
  mpLoadFriends = async function () {
    const before = MP.friends ? MP.friends.incoming.map(f => f.id) : null;
    quiet = !!before; let r; try { r = await lf0.apply(this, arguments); } finally { quiet = false; }
    try {
      if (before && MP.friends) MP.friends.incoming.filter(f => !before.includes(f.id)).forEach(f => {
        invite({key: 'ami:' + f.id, icon: '🤝', who: f.pseudo, what: __t('veut être ton ami'),
          ok: () => fireAct('fracc', {id: f.id}), no: () => fireAct('frdel', {id: f.id})});
      });
    } catch (e) { void e; }
    return r;
  };
  /* duel : le module des duels l’annonce par un message */
  const toast0 = toast;
  toast = function (text, color) {
    try {
      const s = String(text || ''), d = /^⚔️ (.+?) (?:te défie en duel|challenges you)/.exec(s);
      if (d && ACTS.social_danswer) {
        invite({key: 'duel:' + d[1], icon: '⚔️', who: d[1], what: __t('te défie en duel amical (personne ne perd rien)'),
          ok: () => ACTS.social_danswer({dataset: {k: '1'}}), no: () => ACTS.social_danswer({dataset: {k: '0'}})});
        return;
      }
      if (quiet && /(t’invite dans|invites you|veu(t|lent) être ton ami|wants? to be your friend)/.test(s)) return; /* la carte d’invitation le dit déjà */
    } catch (e) { void e; }
    return toast0.apply(this, arguments);
  };

  /* ================= groupe ================= */
  const myTag = () => { try { return guildTag(); } catch (e) { return ''; } };
  HOOK.state.push(st => { const g = myTag(); if (g) st.g205 = g; if (PING.mine && Date.now() - PING.mine.at < 60000) st.pg = {k: PING.mine.k, x: PING.mine.x, z: PING.mine.z, t: PING.mine.t}; });
  /* à 2 joueurs sur le même écran : l’autre moitié fait toujours partie du groupe */
  const duoMate = () => { try { if (typeof DUO_SLOT !== 'number' || !DUO_SLOT) return ''; const o = window.parent.frames[DUO_SLOT === 1 ? 'arcane-slot2' : 'arcane-slot1']; return o && typeof o.duo137info === 'function' ? norm(o.duo137info().account || '') : ''; } catch (e) { return ''; } };
  function inGroup(p) {
    if (!p || isBlocked(p.pseudo)) return false;
    { const dm = duoMate(); if (dm && norm(p.pseudo) === dm) return true; }
    if (MP.session && (MP.session.public === false || MP.session.public === 0)) return true;
    const F = MP.friends && MP.friends.friends;
    if (F && F.some(f => +f.id === +p.id || norm(f.pseudo) === norm(p.pseudo))) return true;
    const g = myTag(); return !!(g && p.g205 && p.g205 === g);
  }
  window.inGroup205 = inGroup;
  const group = () => (typeof MP !== 'undefined' && MP.on ? [...MP.remotes.values()].map(R => R.p).filter(p => p && !p.sp && !(p.iv && !IS_ADMIN) && inGroup(p)) : []);

  /* ================= 23. marquer un endroit ================= */
  const KINDS = {ici: ['📍', 'Viens ici', '#3a8dff'], boss: ['👹', 'Boss ici', '#ff3b4e'], danger: ['⚠️', 'Attention', '#ff9a1f'], tresor: ['💰', 'Trésor', '#ffc933']};
  const PING = {mine: null, shown: new Map()};
  const kindName = k => __t(KINDS[k][1]);
  function beam(k) {
    const g = new THREE.Group(), col = new THREE.Color(KINDS[k][2]);
    const m1 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 26, 10, 1, true), new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide}));
    m1.position.y = 13; g.add(m1);
    const m2 = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.6, 24), new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide}));
    m2.rotation.x = -Math.PI / 2; m2.position.y = 0.08; g.add(m2); g.userData.ring = m2;
    return g;
  }
  function showPing(id, who, pg) {
    let P = PING.shown.get(id);
    if (P && P.t === pg.t) return;
    if (P) dropPing(id);
    if (!KINDS[pg.k] || !isFinite(pg.x) || !isFinite(pg.z)) return;
    const g = beam(pg.k); g.position.set(+pg.x, 0, +pg.z); worldGroup.add(g);
    const L = addLabel(g, 3.2, '', 'npc'); L.el.style.fontSize = '14px';
    P = {t: pg.t, g, L, who, k: pg.k, at: Date.now(), wg: worldGroup}; PING.shown.set(id, P);
    if (id !== 'me') { toast(__tt`${KINDS[pg.k][0]} ${who} : ${kindName(pg.k)}`, KINDS[pg.k][2]); sfx('item', 0.1); }
  }
  function dropPing(id) {
    const P = PING.shown.get(id); if (!P) return;
    if (P.g.parent) P.g.parent.remove(P.g); P.g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    P.L.el.remove(); const i = labels.indexOf(P.L); if (i >= 0) labels.splice(i, 1);
    PING.shown.delete(id);
  }
  function place(k) {
    if (!S || !W) return;
    if (!KINDS[k]) { openPanel('ping205'); return; }
    const t = Math.round(srvNow() / 1000);
    PING.mine = {k, x: +player.pos.x.toFixed(1), z: +player.pos.z.toFixed(1), t, at: Date.now()};
    showPing('me', account || __t('Toi'), PING.mine);
    try { MP.forceHttp = true; } catch (e) { void e; }
    const n = group().length;
    toast(n ? __tt`${KINDS[k][0]} Repère posé : ton groupe le voit (${n} joueur(s) ici)` : __tt`${KINDS[k][0]} Repère posé (personne de ton groupe dans ce monde pour l’instant)`, KINDS[k][2]);
    if (panelOpen === 'ping205') closePanel();
  }
  window.ping205 = place;
  PANELS.ping205 = {title: () => '📍 ' + __t('Marquer un endroit'), html: () => {
    const g = group();
    let h = `<div class="item"><small>${__t('Un repère est posé là où tu es, pendant 1 minute. Les joueurs de ton groupe dans ce monde le voient : session privée, amis et guilde.')}</small><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">`;
    Object.entries(KINDS).forEach(([k, v]) => { h += `<button class="btn alt" data-act="ping205" data-k="${k}" style="border-color:${v[2]}">${v[0]} ${__t(v[1])}</button>`; });
    h += `</div><small style="display:block;margin-top:6px">${g.length ? __tt`Ton groupe ici : ${g.map(p => esc(p.pseudo)).join(', ')}` : __t('Personne de ton groupe dans ce monde pour l’instant.')}</small></div>`;
    if (PING.mine && Date.now() - PING.mine.at < 60000) h += `<div class="item"><button class="btn red" data-act="ping205off">${__t('Enlever mon repère')}</button></div>`;
    return h;
  }};
  ACTS.ping205 = b => place(b.dataset.k);
  ACTS.ping205off = () => { PING.mine = null; dropPing('me'); closePanel(); };
  CMDS['/repere'] = rest => { const a = norm(rest || '').replace(/[^a-z]/g, ''); place(a === 'viens' ? 'ici' : a === 'tresor' || a === 'tresors' ? 'tresor' : a === 'attention' ? 'danger' : a); };
  CMDS['/marquer'] = CMDS['/repere'];
  CMDS['/ping'] = CMDS['/repere'];
  /* bouton 📍 quand quelqu’un de ton groupe est là */
  const pbtn = el('button', 'position:fixed;z-index:6;width:44px;height:44px;border-radius:50%;padding:0;font-size:21px;display:none', '📍');
  pbtn.id = 'ping205b'; pbtn.className = 'btn alt'; pbtn.title = __t('Marquer un endroit pour ton groupe'); pbtn.setAttribute('aria-label', pbtn.title);
  pbtn.addEventListener('click', ev => { ev.stopPropagation(); openPanel('ping205'); });
  document.body.appendChild(pbtn);
  HOOK.world.push(() => { [...PING.shown.keys()].forEach(dropPing); PING.mine = null; });

  /* ================= 24. vie du groupe ================= */
  const hud = el('div', 'position:fixed;left:8px;z-index:5;display:none;flex-direction:column;gap:4px;width:158px;pointer-events:none');
  hud.id = 'grp205'; document.body.appendChild(hud);
  let fightAt = 0;
  HOOK.hit.push(() => { fightAt = performance.now(); });
  HOOK.hurt.push(() => { fightAt = performance.now(); });
  const hudMode = () => (S && S.grp205) || 'combat'; /* combat | toujours | jamais */
  CMDS['/viegroupe'] = rest => {
    const a = norm(rest || ''); S.grp205 = a.startsWith('touj') || a === 'on' ? 'toujours' : a.startsWith('jam') || a === 'non' || a === 'off' ? 'jamais' : a.startsWith('comb') ? 'combat' : ({combat: 'toujours', toujours: 'jamais', jamais: 'combat'})[hudMode()];
    persist(); toast(({combat: __t('❤️ Vie du groupe : affichée pendant les combats'), toujours: __t('❤️ Vie du groupe : toujours affichée'), jamais: __t('❤️ Vie du groupe : cachée')})[S.grp205], '#7ee0a1');
  };
  let acc = 0;
  HOOK.tick.push(dt => {
    acc += dt; if (acc < 0.25) return; acc = 0;
    if (!S || !W) return;
    const g = group();
    /* repères reçus */
    const live = new Set(['me']);
    g.forEach(p => { if (p.pg && Math.round(srvNow() / 1000) - p.pg.t < 60) { live.add(p.id); showPing(p.id, p.pseudo, p.pg); } });
    if (PING.mine && Date.now() - PING.mine.at >= 60000) PING.mine = null;
    PING.shown.forEach((P, id) => {
      if (!live.has(id) || (id === 'me' && !PING.mine) || P.wg !== worldGroup) { dropPing(id); return; }
      const d = Math.round(Math.hypot(player.pos.x - P.g.position.x, player.pos.z - P.g.position.z));
      P.L.el.textContent = `${KINDS[P.k][0]} ${P.who} : ${kindName(P.k)} · ${d} m`;
      const s = 1 + 0.15 * Math.sin(performance.now() / 250); P.g.userData.ring.scale.set(s, s, s);
    });
    /* bouton 📍 */
    const wb = document.getElementById('confortWheel'), wr = wb && wb.style.display !== 'none' ? wb.getBoundingClientRect() : null;
    const showB = g.length > 0 && !panelOpen;
    pbtn.style.display = showB ? 'block' : 'none';
    if (showB) {
      if (wr && wr.height) { pbtn.style.left = Math.round(wr.left) + 'px'; pbtn.style.top = Math.round(wr.bottom + 8) + 'px'; }
      else { pbtn.style.left = '10px'; pbtn.style.top = '52%'; }
    }
    /* vie du groupe */
    const mode = hudMode(), hurt = g.some(p => p.max && p.hp < p.max);
    const on = g.length && mode !== 'jamais' && (mode === 'toujours' || performance.now() - fightAt < 9000 || hurt);
    if (!on) { hud.style.display = 'none'; return; }
    let topY = 120;
    ['stats', 'mountBtns'].forEach(id => { const e = document.getElementById(id), r = e ? e.getBoundingClientRect() : null; if (r && r.height && r.left < 200 && r.top < innerHeight / 2) topY = Math.max(topY, r.bottom + 8); });
    hud.style.top = Math.round(topY) + 'px';
    if (wr && wr.height && wr.left < 200 && wr.top < topY + 150 && wr.bottom > topY) hud.style.left = Math.round(wr.right + 8) + 'px'; else hud.style.left = '8px';
    hud.textContent = '';
    g.slice(0, 5).forEach(p => {
      const pc = p.max ? Math.max(0, Math.min(1, p.hp / p.max)) : 1, d = Math.round(Math.hypot(player.pos.x - p.x, player.pos.z - p.z));
      const c = el('div', 'background:rgba(20,24,48,.72);border-radius:10px;padding:4px 7px;color:#fff;font:700 12px inherit;font-family:inherit');
      const top = el('div', 'display:flex;justify-content:space-between;gap:6px');
      top.appendChild(el('span', 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap', (pc <= 0 ? '💀 ' : '') + p.pseudo));
      top.appendChild(el('span', 'opacity:.75;font-weight:600', d + ' m'));
      const bar = el('div', 'height:7px;border-radius:4px;background:#433;overflow:hidden;margin-top:3px');
      bar.appendChild(el('i', `display:block;height:100%;width:${Math.round(pc * 100)}%;background:${pc > 0.5 ? '#7ee0a1' : pc > 0.25 ? '#ffc933' : '#ff4d5e'}`));
      c.append(top, bar); hud.appendChild(c);
    });
    hud.style.display = 'flex';
  });

  /* ================= aide ================= */
  HELP_EXTRA.push('<div class="item"><b>🤝 Jouer ensemble</b><small>Ton groupe, ce sont les joueurs de ta session privée, tes amis et ta guilde, dans le même monde (et l’autre joueur, à 2 sur le même écran). 📍 Marque un endroit pour eux (/repere, ou le bouton 📍 quand ils sont là). ❤️ Leur vie s’affiche à gauche pendant les combats (/viegroupe). 💬 Écris @Pseudo dans le tchat pour prévenir un joueur (Tab complète le pseudo). 📨 Une invitation (base, ami, duel) s’affiche avec Accepter / Refuser et un compte à rebours. 🚫 /bloques : la liste des joueurs bloqués.</small></div>');
  AIDE_EXTRA.push('📍 /repere : marquer un endroit pour ton groupe (/repere boss, /repere ici, /repere danger, /repere tresor)');
  AIDE_EXTRA.push('❤️ /viegroupe : la vie de ton groupe à gauche (pendant les combats, toujours ou jamais)');
  AIDE_EXTRA.push('💬 @Pseudo dans le tchat : le joueur entend un son et voit ton message en couleur (/mentions pour couper)');
  AIDE_EXTRA.push('🚫 /bloquer Pseudo, /debloquer Pseudo et /bloques : la liste des joueurs bloqués');
  ACT_INFO['/repere'] = ['joueurs', __t('📍 Marquer un endroit'), __t('Un repère « Viens ici », « Boss ici »… que ton groupe voit pendant 1 minute.')];
  ACT_INFO['/bloques'] = ['joueurs', __t('🚫 Joueurs bloqués'), __t('Leurs messages et invitations n’arrivent plus. Débloque-les en un clic.')];
  CMD_EXTRA.push(['Marquer un endroit (/repere boss)', '/repere', false], ['Vie du groupe à l’écran', '/viegroupe', false], ['Joueurs bloqués', '/bloques', false], ['Bloquer un joueur (/bloquer Pseudo)', '/bloquer', false], ['Mentions @pseudo (oui ou non)', '/mentions', false]);
})();
