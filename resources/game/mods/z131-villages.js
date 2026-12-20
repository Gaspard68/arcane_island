/* ===== Module 131 : 🏘️ Villages entre amis (/village) =====
   Une grande île qui sert de base à plusieurs amis (8 maisons au plus). Chaque membre y a sa maison (la même que sur sa Base),
   les autres peuvent la visiter, et chacun peut noter les maisons des autres au tableau du port. On invite ses amis,
   et on peut quitter le village à tout moment. Il faut un compte en ligne. */
(() => {
  'use strict';
  const VID = 'village_amis', MAX = 8;
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const hasAccount = () => !!(online && account);
  const needAccount = () => { if (hasAccount()) return true; toast('Il faut un compte en ligne pour ça', '#ff9a8b'); sfx('error', 0.2); return false; };
  const fail = r => { toast(apiError(r.data) || 'Oups, ça n’a pas marché', '#ff9a8b'); sfx('error', 0.2); };
  const net = () => toast('Pas de connexion au serveur', '#ff9a8b');
  const refresh = () => { if (panelOpen === 'village') renderPanel(); };
  const VIL = {data: null, friends: null, busy: false, confirm: false, board: false, ret: null, seen: new Set(), sentHouse: '', poll: 8};
  const V = () => VIL.data && VIL.data.village;
  const me = () => V() && V().members.find(m => m.pseudo === account);
  const starsTxt = n => n == null ? 'pas encore de note' : '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n)) + ` ${String(n).replace('.', ',')} / 5`;

  /* ---------- l'île ---------- */
  WORLDS[VID] = {name: 'Village', uni: 'origine', builder: 'village_amis', theme: VID, R: 70, req: 1, sub: 'Le village que tu partages avec tes amis'};
  THEMES[VID] = {ground: 0x7cc85a, sand: 0xf0dfa8, sea: 0x3aa8e6, sky: 0xb4e2ff};
  /* 8 terrains : 4 au nord (porte vers le sud), 4 au sud (porte vers le nord), autour de la grande place */
  const SLOTS = [[-36, -30, 0], [-12, -30, 0], [12, -30, 0], [36, -30, 0], [-36, 20, Math.PI], [-12, 20, Math.PI], [12, 20, Math.PI], [36, 20, Math.PI]];
  const doorOf = i => { const [x, z, a] = SLOTS[i]; return [x + Math.sin(a) * 4.6, z + Math.cos(a) * 4.6]; };
  /* une maison de membre : la maison de sa partie, dessinée comme sur sa Base, puis déplacée sur son terrain */
  function placeHouse(m) {
    const [px, pz, a] = SLOTS[m.slot], c = Math.cos(a), s = Math.sin(a);
    const tr = (x, z) => { const lx = x, lz = z + 11; return [px + lx * c + lz * s, pz - lx * s + lz * c]; };
    const n0 = worldGroup.children.length, c0 = colliders.length, i0 = interactables.length;
    const own = S.house, H = JSON.parse(JSON.stringify(m.house || {}));
    H.style = Object.assign({}, H.style || {}); if (!H.style.name) H.style.name = `Maison de ${m.pseudo}`;
    S.house = H;
    try { buildHouse(); } catch (e) { void e; } finally { S.house = own; }
    const moved = new Set(), kids = worldGroup.children.slice(n0);
    kids.forEach(o => { const [x, z] = tr(o.position.x, o.position.z); o.position.x = x; o.position.z = z; o.rotation.y += a; moved.add(o.position); });
    colliders.slice(c0).forEach(k => { const [x, z] = tr(k.x, k.z); k.x = x; k.z = z; });
    for (let i = interactables.length - 1; i >= i0; i--) {
      const it = interactables[i];
      if (it.action === enterMyHouse) {
        if (!moved.has(it.pos)) { const [x, z] = tr(it.pos.x, it.pos.z); it.pos = new THREE.Vector3(x, 0, z); }
        it.label = m.pseudo === account ? 'Entrer dans ta maison' : `Visiter la maison de ${m.pseudo}`;
        it.action = () => visit(m);
      } else {
        /* le panneau du chantier reste sur sa Base : on l'enlève du village */
        const k = kids.find(o => o.position === it.pos);
        if (k) { worldGroup.remove(k); labels = labels.filter(l => { if (l.obj !== k) return true; l.el.remove(); return false; }); }
        interactables.splice(i, 1);
      }
    }
    if (!H.porte && (H.fond || H.murs)) { const [x, z] = doorOf(m.slot); interactables.push({pos: new THREE.Vector3(x, 0, z), r: 2.2, label: m.pseudo === account ? 'Ta maison n’a pas encore de porte' : `La maison de ${m.pseudo} n’a pas encore de porte`, action: () => visit(m)}); }
    if (!H.fond && !H.murs) plot(m.slot, `Terrain de ${m.pseudo}<br><span style="font-size:11px">maison pas encore construite</span>`);
  }
  function plot(i, txt) {
    const [x, z] = SLOTS[i], g = new THREE.Group(); g.position.set(x, 0, z); worldGroup.add(g);
    const at = (o, a, b, c) => { o.position.set(a, b, c); g.add(o); return o; };
    at(B(8, 0.08, 6, 0xd8c08a), 0, 0.04, 0).castShadow = false;
    [[-4, -3], [4, -3], [-4, 3], [4, 3]].forEach(([a, b]) => at(CYL(0.12, 0.12, 1, 0x8a6a40, 5), a, 0.5, b));
    addLabel(g, 2.4, txt, 'npc');
  }
  WORLD_BUILDERS.village_amis = () => {
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; };
    const v = V();
    /* grande place, fontaine et nom du village */
    add(CYL(14, 14, 0.1, 0xd9cfb8, 32), 0, 0.05, -5).castShadow = false;
    add(CYL(2.4, 2.7, 0.8, 0xbfc6cc, 18), 0, 0.4, -5); add(CYL(2, 2, 0.1, 0x5fc8ff, 18), 0, 0.82, -5); add(CYL(0.35, 0.4, 2, 0xbfc6cc, 8), 0, 1.6, -5);
    const gs = glowSprite(0x8fd8ff, 1.8); gs.position.set(0, 2.7, -5); worldGroup.add(gs);
    colliders.push({x: 0, z: -5, r: 2.8});
    addLabel(add(new THREE.Group(), 0, 0, -5), 4.6, v ? `🏘️ ${esc(v.name)}` : 'Village', 'portal');
    /* chemins vers les maisons */
    SLOTS.forEach(([x, z]) => { const d = Math.hypot(x, z + 5), mx = x / 2, mz = (z - 5) / 2; const p = add(B(2.4, 0.06, d, 0xd9cfb8), mx, 0.03, mz); p.rotation.y = Math.atan2(x, z + 5); p.castShadow = false; });
    /* terrains plats sous les maisons (le relief de l'île les contourne) */
    SLOTS.forEach(([x, z]) => { const f = add(B(15, 0.05, 13, 0x7cc85a), x, -0.5, z); f.visible = false; });
    /* maisons des membres et terrains libres */
    const taken = new Set();
    if (v) v.members.forEach(m => { if (m.slot >= 0 && m.slot < MAX) { taken.add(m.slot); placeHouse(m); } });
    for (let i = 0; i < MAX; i++) if (!taken.has(i)) plot(i, 'Terrain libre<br><span style="font-size:11px">invite un ami (/village)</span>');
    /* le port : ponton, bateau du retour et tableau des notes */
    const ed = typeof edgeAt === 'function' ? edgeAt(0, R) : R, pz = ed - 7;
    { const len = pz - 5 - 9; const p = add(B(2.4, 0.06, len, 0xd9cfb8), 0, 0.03, 9 + len / 2); p.castShadow = false; }
    add(B(5, 0.3, 15, 0x9a6a3a), 0, 0.15, pz + 5.5).castShadow = false;
    const boat = add(new THREE.Group(), 4.5, 0, pz + 9); const at = (o, a, b, c) => { o.position.set(a, b, c); boat.add(o); return o; };
    at(B(2.2, 0.9, 5, 0x7a4a2a), 0, 0.3, 0); at(CYL(0.09, 0.09, 4, 0xeeeeee, 6), 0, 2.4, 0); at(B(0.06, 2.4, 2, 0xffffff), 0.1, 2.8, 0);
    addLabel(boat, 4.6, 'Bateau pour la Base', 'portal');
    interactables.push({pos: new THREE.Vector3(2, 0, pz + 5.5), r: 3, label: 'Prendre le bateau pour ta Base', action: () => travel('base', 'dock', 'En bateau vers ta Base', null, 'boat')});
    const bd = add(new THREE.Group(), -5, 0, pz - 2);
    const bt = (o, a, b, c) => { o.position.set(a, b, c); bd.add(o); return o; };
    bt(B(0.25, 2.6, 0.25, 0x6b4a2e), -1.4, 1.3, 0); bt(B(0.25, 2.6, 0.25, 0x6b4a2e), 1.4, 1.3, 0); bt(B(3.4, 2, 0.18, 0x9a6a3a), 0, 2.2, 0); bt(B(3, 1.6, 0.05, 0xf3e6c4), 0, 2.2, 0.1);
    colliders.push({x: -5, z: pz - 2, r: 1.2});
    addLabel(bd, 3.8, '⭐ Tableau des notes', 'npc');
    interactables.push({pos: new THREE.Vector3(-5, 0, pz - 0.6), r: 2.4, label: 'Tableau des notes des maisons', action: () => { VIL.board = true; openPanel('village'); load(); }});
  };

  /* ---------- visiter une maison ---------- */
  function visit(m) {
    if (!m.house || !m.house.porte) { toast(m.pseudo === account ? 'Construis d’abord la porte de ta maison (chantier de ta Base)' : `${m.pseudo} n’a pas encore construit la porte de sa maison`, '#ff9a8b'); return; }
    VIL.ret = m.slot;
    if (m.pseudo === account) { MP.visit = null; visitSave(); }
    else { MP.visit = {host: m.id, pseudo: m.pseudo, house: JSON.parse(JSON.stringify(m.house)), village: 1}; visitSave(); }
    enterMyHouse();
  }
  /* en sortant d'une maison visitée depuis le village, on revient devant cette maison, au village */
  const origLeave = leaveMyHouse;
  leaveMyHouse = function () {
    if (VIL.ret == null || !V()) return origLeave.apply(this, arguments);
    const slot = VIL.ret; VIL.ret = null; MP.visit = null; visitSave();
    const [x, z] = doorOf(slot), a = SLOTS[slot][2];
    travel(VID, 'center', `🏘️ ${V().name}`, () => { player.pos.set(x, 0, z); player.rot = a ? 0 : Math.PI; }, 'door');
  };

  /* ---------- serveur ---------- */
  function set(d) {
    VIL.data = d || null;
    (d && d.invites || []).forEach(iv => { if (!VIL.seen.has(iv.id)) { VIL.seen.add(iv.id); toast(`🏘️ ${iv.by} t’invite dans son village « ${iv.name} » : /village`, '#c9bfff'); } });
    const mm = me();
    if (mm && S && S.house) { const j = JSON.stringify(S.house); if (j !== JSON.stringify(mm.house) && j !== VIL.sentHouse) { VIL.sentHouse = j; api('POST', '/village/house', {house: S.house}).catch(() => {}); } }
    refresh();
  }
  function load(after) {
    if (!hasAccount()) return;
    api('GET', '/village').then(r => { if (r.ok) { set(r.data); if (after) after(); } }).catch(() => {});
  }
  function act(method, url, body, ok) {
    if (VIL.busy || !needAccount()) return; VIL.busy = true;
    api(method, url, body).then(r => {
      if (!r.ok) { fail(r); if (r.data && 'village' in r.data) set(r.data); return; }
      set(r.data); if (ok) ok(r.data);
    }).catch(net).finally(() => { VIL.busy = false; refresh(); });
  }
  function loadFriends() {
    if (!hasAccount()) return;
    api('GET', '/mp/friends').then(r => { if (r.ok) { VIL.friends = r.data.friends || []; refresh(); } }).catch(() => {});
  }
  function go() {
    if (!needAccount()) return;
    load(() => {
      if (!V()) { toast('Crée ou rejoins d’abord un village (/village)', '#ff9a8b'); return; }
      closePanel(); if (worldId === VID) return;
      travel(VID, 'center', `🏘️ ${V().name}`, null, 'boat');
    });
  }

  /* ---------- fenêtre ---------- */
  PANELS.village = {
    title: () => VIL.board ? '⭐ Tableau des notes' : '🏘️ Village entre amis',
    html: () => {
      let h = '';
      if (!hasAccount()) return item('Il faut un compte', 'Les villages marchent avec un compte en ligne.');
      const d = VIL.data;
      if (!d) return item('Chargement…', 'Un instant.');
      const v = d.village;
      if (VIL.board && v) {
        h += item('Note les maisons des autres', 'Visite leurs maisons, puis donne à chacune de 1 à 5 étoiles. Tu peux changer ta note quand tu veux.');
        v.members.slice().sort((a, b) => (b.stars || 0) - (a.stars || 0)).forEach((m, i) => {
          const mine = m.pseudo === account;
          h += `<div class="item"><b>${i + 1}. ${esc(m.house && m.house.style && m.house.style.name ? m.house.style.name : `Maison de ${m.pseudo}`)}</b><small>${esc(m.pseudo)} · ${starsTxt(m.stars)} (${m.votes} ${m.votes > 1 ? 'votes' : 'vote'})</small>`
            + (mine ? '<small>C’est ta maison : tu ne peux pas la noter.</small>' : row([1, 2, 3, 4, 5].map(n => btn('vilrate', (m.mine && n <= m.mine ? '★' : '☆') + ' ' + n, ` data-u="${m.id}" data-n="${n}"`, m.mine === n ? 'green' : 'alt')).join(''))) + '</div>';
        });
        return h + row(btn('vilmain', '🏘️ Mon village', '', 'alt'));
      }
      h += item('Comment ça marche ?', `Un village est une grande île que tu partages avec des amis (${MAX} maisons au plus). Ta maison de la Base y est aussi, et chacun peut visiter les maisons des autres et les noter au tableau du port. Tu peux quitter le village à tout moment.`);
      (d.invites || []).forEach(iv => { h += `<div class="item"><b>📩 ${esc(iv.by)} t’invite dans « ${esc(iv.name)} »</b>${row(btn('vilaccept', '✅ Rejoindre', ` data-v="${iv.id}"`, 'green') + btn('vildecline', '❌ Refuser', ` data-v="${iv.id}"`, 'red'))}</div>`; });
      if (!v) {
        return h + `<div class="item"><b>🏘️ Fonder un village</b><div class="field"><label for="vilName">Nom du village (2 à 32 lettres)</label><input id="vilName" maxlength="32"></div>${btn('vilcreate', 'Fonder le village', ' style="align-self:flex-start"', 'green')}</div>`;
      }
      h += item(`🏘️ ${esc(v.name)}`, `${v.members.length} / ${MAX} maisons · ${v.members.map(m => esc(m.pseudo) + (m.id === v.owner ? ' 👑' : '')).join(', ')}` + (v.pending.length ? `<br>Invitations en attente : ${v.pending.map(esc).join(', ')}` : ''));
      h += row(btn('vilgo', worldId === VID ? '🏘️ Tu es au village' : '🏘️ Aller au village', '', 'green') + btn('vilboard', '⭐ Tableau des notes', '', 'alt'));
      if (v.members.length < MAX) {
        const inV = new Set(v.members.map(m => m.pseudo).concat(v.pending));
        const fr = (VIL.friends || []).filter(f => !inV.has(f.pseudo));
        h += `<div class="item"><b>➕ Inviter un ami</b>` + (VIL.friends == null ? '<small>Chargement de tes amis…</small>' : fr.length ? row(fr.map(f => btn('vilinvite', '📩 ' + esc(f.pseudo), ` data-u="${f.user}"`, 'alt')).join('')) : '<small>Tous tes amis sont déjà invités, ou tu n’as pas encore d’amis (Multijoueur → Amis).</small>') + '</div>';
      }
      h += VIL.confirm ? `<div class="item"><b>Quitter « ${esc(v.name)} » ?</b><small>Tes notes partent avec toi. Ta maison reste sur ta Base.</small>${row(btn('villeave', 'Oui, quitter le village', '', 'red') + btn('vilnoleave', 'Non, rester', '', 'alt'))}</div>` : row(btn('vilask', '🚪 Quitter le village', '', 'red'));
      return h;
    }
  };
  ACTS.vilgo = () => go();
  ACTS.vilboard = () => { VIL.board = true; renderPanel(); };
  ACTS.vilmain = () => { VIL.board = false; renderPanel(); loadFriends(); };
  ACTS.vilcreate = () => { const el = document.getElementById('vilName'), name = el ? el.value.trim() : ''; if (name.length < 2) { toast('Donne un nom à ton village (2 lettres au moins)', '#ff9a8b'); return; } act('POST', '/village', {name}, d => { toast(`🏘️ Village « ${d.village.name} » fondé ! Invite tes amis.`, '#7ee0a1'); sfx('item', 0.4); loadFriends(); }); };
  ACTS.vilinvite = b => act('POST', '/village/invite', {user: +b.dataset.u}, () => toast('📩 Invitation envoyée', '#7ee0a1'));
  ACTS.vilaccept = b => act('POST', '/village/accept', {village: +b.dataset.v}, d => { toast(`🏘️ Bienvenue au village « ${d.village.name} » !`, '#7ee0a1'); sfx('item', 0.4); });
  ACTS.vildecline = b => act('POST', '/village/decline', {village: +b.dataset.v});
  ACTS.vilask = () => { VIL.confirm = true; renderPanel(); };
  ACTS.vilnoleave = () => { VIL.confirm = false; renderPanel(); };
  ACTS.villeave = () => act('POST', '/village/leave', {}, () => { VIL.confirm = false; toast('Tu as quitté le village', '#c9bfff'); if (worldId === VID || VIL.ret != null) { VIL.ret = null; travel('base', 'dock', 'Retour à ta Base', null, 'boat'); } });
  ACTS.vilrate = b => act('POST', '/village/rate', {user: +b.dataset.u, stars: +b.dataset.n}, () => { toast(`⭐ Note donnée : ${b.dataset.n} / 5`, '#ffc933'); sfx('click', 0.3); });
  CMDS['/village'] = () => { VIL.board = false; VIL.confirm = false; openPanel('village'); load(); loadFriends(); };
  CMDS['/villages'] = CMDS['/village'];

  /* ---------- boucle : invitations reçues, maisons à jour ---------- */
  HOOK.tick.push(dt => {
    VIL.poll -= dt; if (VIL.poll > 0) return;
    VIL.poll = worldId === VID ? 30 : 90;
    if (hasAccount()) load(() => { if (worldId === VID && W && !W.interior) rebuildIfChanged(); });
  });
  let lastSig = '';
  const sig = () => JSON.stringify(V() ? V().members.map(m => [m.id, m.slot, m.house]) : null);
  function rebuildIfChanged() { const s = sig(); if (s === lastSig) return; lastSig = s; const p = player.pos.clone(), r = player.rot; travel(VID, 'center', '', () => { player.pos.copy(p); player.rot = r; }, 'portal'); }
  HOOK.world.push(id => { if (id === VID) lastSig = sig(); else if (!(WORLDS[id] && WORLDS[id].interior === 'chez_moi')) VIL.ret = null; });
  HOOK.start.push(() => { VIL.data = null; VIL.friends = null; VIL.seen = new Set(); VIL.sentHouse = ''; VIL.poll = 8; VIL.ret = null; });

  /* ---------- aide, activités, commandes ---------- */
  ACT_INFO['/village'] = ['joueurs', '🏘️ Village entre amis', 'Une grande île partagée avec tes amis : chacun y a sa maison, on visite celles des autres et on les note au tableau du port.'];
  HELP_EXTRA.push('<div class="item"><b>🏘️ Villages entre amis</b><small>Menu → Activités ou /village. Fonde un village (ou accepte une invitation) et invite tes amis : 8 maisons au plus. Le village est une grande île : la maison de ta Base y apparaît, et tu peux entrer dans les maisons des autres membres (E devant leur porte). Au port, le tableau des notes permet de donner de 1 à 5 étoiles à chaque maison des autres ; le bateau te ramène à ta Base. Tu peux quitter le village à tout moment (tes notes partent avec toi). Il faut un compte en ligne.</small></div>');
  AIDE_EXTRA.push('🏘️ Village (/village) : une grande île avec tes amis, visite et note leurs maisons');
  ACTIVITIES.push(['🏘️ Village entre amis', '/village']);
  CMD_EXTRA.push(['Village entre amis', '/village', false]);
  TUTO_EXTRA.push({t: '🏘️ Villages entre amis', d: 'Fonde un village avec tes amis (/village) : une grande île où chacun a sa maison. Visite les maisons des autres et note-les au tableau du port !'});
})();
