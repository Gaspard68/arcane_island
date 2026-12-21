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
  const VIL = {on: false, skip: false, data: null, friends: null, busy: false, confirm: false, board: false, ret: null, seen: new Set(), sentHouse: '', poll: 8};
  const V = () => VIL.data && VIL.data.village;
  const me = () => V() && V().members.find(m => m.pseudo === account);
  const starsTxt = n => n == null ? 'pas encore de note' : '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n)) + ` ${String(n).replace('.', ',')} / 5`;

  /* ---------- le village, c'est la Base de ses habitants ----------
     Quand on est dans un village, l'île Base grandit (rayon 84 au lieu de 62) : tout ce qu'il y a sur la Base reste
     (forge, maisons des PNJ, grotte, portail…) et les maisons des habitants sont rangées côte à côte au nord, sur un
     arc de cercle, porte tournée vers le centre. Le centre (où était ta maison) devient la place du village. */
  const BASE_R = 62, VIL_R = 84, RING = 70, STEP = 16 / RING;
  const SLOTS = Array.from({length: MAX}, (_, i) => { const t = -Math.PI / 2 + (i - (MAX - 1) / 2) * STEP, x = Math.cos(t) * RING, z = Math.sin(t) * RING; return [x, z, Math.atan2(-x, -z)]; });
  /* ancienne île du village (2.229.0) : on est renvoyé sur la Base */
  WORLDS[VID] = {name: 'Village', uni: 'origine', builder: 'village_amis', theme: 'base', R: 30, req: 1, sub: 'Le village que tu partages avec tes amis'};
  WORLD_BUILDERS.village_amis = () => { setTimeout(() => travel('base', 'portal', 'Base'), 300); };
  const inVil = () => !!(V() && hasAccount());
  const doorOf = i => { const [x, z, a] = SLOTS[i]; return [x + Math.sin(a) * 4.6, z + Math.cos(a) * 4.6]; };
  /* une maison de membre : la maison de sa partie, dessinée comme sur sa Base, puis déplacée sur son terrain */
  function placeHouse(m) {
    const [px, pz, a] = SLOTS[m.slot], c = Math.cos(a), s = Math.sin(a);
    const tr = (x, z) => { const lx = x, lz = z + 11; return [px + lx * c + lz * s, pz - lx * s + lz * c]; };
    const n0 = worldGroup.children.length, c0 = colliders.length, i0 = interactables.length;
    const self = m.pseudo === account, own = S.house, H = JSON.parse(JSON.stringify(self ? S.house : m.house || {}));
    H.style = Object.assign({}, H.style || {}); if (!H.style.name) H.style.name = `Maison de ${m.pseudo}`;
    S.house = H;
    try { origBuildHouse(); } catch (e) { void e; } finally { S.house = own; }
    const moved = new Set(), kids = worldGroup.children.slice(n0);
    kids.forEach(o => { const [x, z] = tr(o.position.x, o.position.z); o.position.x = x; o.position.z = z; o.rotation.y += a; moved.add(o.position); });
    colliders.slice(c0).forEach(k => { const [x, z] = tr(k.x, k.z); k.x = x; k.z = z; });
    for (let i = interactables.length - 1; i >= i0; i--) {
      const it = interactables[i];
      if (it.action === enterMyHouse) {
        if (!moved.has(it.pos)) { const [x, z] = tr(it.pos.x, it.pos.z); it.pos = new THREE.Vector3(x, 0, z); }
        it.label = m.pseudo === account ? 'Entrer dans ta maison' : `Visiter la maison de ${m.pseudo}`;
        it.action = () => visit(m);
      } else if (!self) {
        /* le panneau du chantier : seulement devant sa propre maison */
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
  function placeVillage() {
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; };
    const v = V();
    /* les arbres et les fleurs de la Base laissent la place aux terrains des maisons */
    const near = (x, z) => SLOTS.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 9);
    worldGroup.children.slice().forEach(o => { if (o !== RELIEF && !o.userData.noRelief && near(o.position.x, o.position.z)) worldGroup.remove(o); });
    for (let i = colliders.length - 1; i >= 0; i--) if (near(colliders[i].x, colliders[i].z)) colliders.splice(i, 1);
    /* la place du village, là où était ta maison */
    add(CYL(2.4, 2.7, 0.8, 0xbfc6cc, 18), 0, 0.4, -11); add(CYL(2, 2, 0.1, 0x5fc8ff, 18), 0, 0.82, -11); add(CYL(0.35, 0.4, 2, 0xbfc6cc, 8), 0, 1.6, -11);
    const gs = glowSprite(0x8fd8ff, 1.8); gs.position.set(0, 2.7, -11); worldGroup.add(gs);
    colliders.push({x: 0, z: -11, r: 2.8});
    addLabel(add(new THREE.Group(), 0, 0, -11), 4.6, `🏘️ ${esc(v.name)}`, 'portal');
    /* le chemin du quartier des habitants, devant leurs portes */
    const path = new THREE.Mesh(new THREE.RingGeometry(RING - 7.4, RING - 5.6, 120, 1, -Math.PI / 2 - STEP * 4.3, STEP * 8.6), M(0xc9a26a)); path.rotation.x = -Math.PI / 2; path.position.y = 0.03; path.scale.z = -1; worldGroup.add(path);
    { const p = add(B(1.8, 0.06, RING - 7 - 50, 0xc9a26a), 0, 0.03, -(50 + (RING - 7)) / 2); p.castShadow = false; }
    /* terrains plats sous les maisons */
    SLOTS.forEach(([x, z]) => { const f = add(B(15, 0.05, 13, 0x7cc85a), x, -0.5, z); f.visible = false; });
    const taken = new Set();
    v.members.forEach(m => { if (m.slot >= 0 && m.slot < MAX) { taken.add(m.slot); placeHouse(m); } });
    for (let i = 0; i < MAX; i++) if (!taken.has(i)) plot(i, 'Terrain libre<br><span style="font-size:11px">invite un ami (/village)</span>');
    /* au port : le tableau des notes */
    const bd = add(new THREE.Group(), -7, 0, R - 9);
    const bt = (o, a, b, c) => { o.position.set(a, b, c); bd.add(o); return o; };
    bt(B(0.25, 2.6, 0.25, 0x6b4a2e), -1.4, 1.3, 0); bt(B(0.25, 2.6, 0.25, 0x6b4a2e), 1.4, 1.3, 0); bt(B(3.4, 2, 0.18, 0x9a6a3a), 0, 2.2, 0); bt(B(3, 1.6, 0.05, 0xf3e6c4), 0, 2.2, 0.1);
    colliders.push({x: -7, z: R - 9, r: 1.2});
    addLabel(bd, 3.8, '⭐ Tableau des notes', 'npc');
    interactables.push({pos: new THREE.Vector3(-7, 0, R - 7.6), r: 2.4, label: 'Tableau des notes des maisons', action: () => { VIL.board = true; openPanel('village'); load(); }});
  }
  /* la Base d'un habitant : plus grande, sans sa maison au centre, avec le village autour */
  const origBuildHouse = buildHouse;
  buildHouse = function () { if (VIL.skip) return; return origBuildHouse.apply(this, arguments); };
  const origBuildBase = buildBase;
  buildBase = function () { const r = origBuildBase.apply(this, arguments); if (VIL.on) { VIL.skip = false; placeVillage(); } return r; };
  const origBW0 = buildWorld0;
  buildWorld0 = function (id) {
    VIL.on = id === 'base' && inVil() && !(typeof MP !== 'undefined' && MP.visit); VIL.skip = VIL.on;
    WORLDS.base.R = VIL.on ? VIL_R : BASE_R;
    try { return origBW0.apply(this, arguments); } finally { VIL.skip = false; }
  };
  /* en multijoueur, tous les habitants sont sur la même Base et dans la même grotte */
  const origKey = mpWorldKey;
  mpWorldKey = function () { if (W && inVil() && !(MP && MP.visit && !MP.visit.village) && (worldId === 'base' || worldId === 'mine_base' || /^maison_/.test(worldId || ''))) return worldId + '@v' + V().id; return origKey.apply(this, arguments); };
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
    const mm = me();
    if (!inVil() || (VIL.ret == null && !mm) || (MP.visit && !MP.visit.village)) return origLeave.apply(this, arguments);
    const slot = VIL.ret != null ? VIL.ret : mm.slot; VIL.ret = null; MP.visit = null; visitSave();
    const [x, z] = doorOf(slot), a = SLOTS[slot][2];
    travel('base', 'portal', 'Base', () => { player.pos.set(x + Math.sin(a) * 0.8, 0, z + Math.cos(a) * 0.8); player.rot = a; }, 'door');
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
      closePanel();
      const [x, z] = doorOf((me() || {slot: 0}).slot);
      travel('base', 'portal', `🏘️ ${V().name}`, () => { player.pos.set(x * 0.9, 0, z * 0.9); }, 'portal');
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
      h += item('Comment ça marche ?', `Un village, c’est ta Base partagée avec des amis (${MAX} maisons au plus) : elle s’agrandit, vos maisons sont côte à côte au nord, et la grotte, la forge et les maisons des PNJ sont à tout le monde. Chacun peut visiter les maisons des autres et les noter au tableau du port. Tu peux quitter le village à tout moment.`);
      (d.invites || []).forEach(iv => { h += `<div class="item"><b>📩 ${esc(iv.by)} t’invite dans « ${esc(iv.name)} »</b>${row(btn('vilaccept', '✅ Rejoindre', ` data-v="${iv.id}"`, 'green') + btn('vildecline', '❌ Refuser', ` data-v="${iv.id}"`, 'red'))}</div>`; });
      if (!v) {
        return h + `<div class="item"><b>🏘️ Fonder un village</b><div class="field"><label for="vilName">Nom du village (2 à 32 lettres)</label><input id="vilName" maxlength="32"></div>${btn('vilcreate', 'Fonder le village', ' style="align-self:flex-start"', 'green')}</div>`;
      }
      h += item(`🏘️ ${esc(v.name)}`, `${v.members.length} / ${MAX} maisons · ${v.members.map(m => esc(m.pseudo) + (m.id === v.owner ? ' 👑' : '')).join(', ')}` + (v.pending.length ? `<br>Invitations en attente : ${v.pending.map(esc).join(', ')}` : ''));
      h += row(btn('vilgo', worldId === 'base' && VIL.on ? '🏘️ Tu es au village' : '🏘️ Aller au village', '', 'green') + btn('vilboard', '⭐ Tableau des notes', '', 'alt'));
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
  ACTS.villeave = () => act('POST', '/village/leave', {}, () => { VIL.confirm = false; toast('Tu as quitté le village', '#c9bfff'); VIL.ret = null; if (worldId === 'base' || isBasePlace(worldId)) travel('base', 'portal', 'Retour à ta Base', null, 'portal'); });
  ACTS.vilrate = b => act('POST', '/village/rate', {user: +b.dataset.u, stars: +b.dataset.n}, () => { toast(`⭐ Note donnée : ${b.dataset.n} / 5`, '#ffc933'); sfx('click', 0.3); });
  CMDS['/village'] = () => { VIL.board = false; VIL.confirm = false; openPanel('village'); load(); loadFriends(); };
  CMDS['/villages'] = CMDS['/village'];

  /* ---------- boucle : invitations reçues, maisons à jour ---------- */
  HOOK.tick.push(dt => {
    VIL.poll -= dt; if (VIL.poll > 0) return;
    VIL.poll = worldId === 'base' ? 30 : 90;
    if (hasAccount()) load(() => { if (worldId === 'base' && W && !W.interior && !(MP && MP.visit)) rebuildIfChanged(); });
  });
  let lastSig = '';
  const sig = () => JSON.stringify(inVil() ? V().members.map(m => [m.id, m.slot, m.pseudo === account ? 0 : m.house]) : null);
  function rebuildIfChanged() { const s = sig(); if (s === lastSig) return; lastSig = s; const p = player.pos.clone(), r = player.rot; travel('base', 'portal', '', () => { player.pos.copy(p); player.rot = r; }, 'portal'); }
  HOOK.world.push(id => { if (id === 'base') lastSig = VIL.on ? sig() : 'null'; else if (!(WORLDS[id] && WORLDS[id].interior === 'chez_moi')) VIL.ret = null; });
  HOOK.start.push(() => { VIL.poll = 2; VIL.data = null; VIL.friends = null; VIL.seen = new Set(); VIL.sentHouse = ''; VIL.ret = null; });

  /* ---------- aide, activités, commandes ---------- */
  ACT_INFO['/village'] = ['joueurs', '🏘️ Village entre amis', 'Ta Base devient un village partagé avec tes amis : chacun y a sa maison, on visite celles des autres et on les note au tableau du port.'];
  HELP_EXTRA.push('<div class="item"><b>🏘️ Villages entre amis</b><small>Menu → Activités ou /village. Fonde un village (ou accepte une invitation) et invite tes amis : 8 maisons au plus. Le village devient la Base de tous ses habitants : l’île s’agrandit, vos maisons sont rangées côte à côte au nord, la place du centre a une fontaine, et la grotte, la forge et les maisons des PNJ sont partagées (en multijoueur, vous êtes sur la même Base et dans la même grotte). Entre chez les autres avec E devant leur porte. Au port, le tableau des notes permet de donner de 1 à 5 étoiles à chaque maison des autres. Tu peux quitter le village à tout moment : ta Base redevient la tienne seule. Il faut un compte en ligne.</small></div>');
  AIDE_EXTRA.push('🏘️ Village (/village) : ta Base partagée avec tes amis, visite et note leurs maisons');
  ACTIVITIES.push(['🏘️ Village entre amis', '/village']);
  CMD_EXTRA.push(['Village entre amis', '/village', false]);
  TUTO_EXTRA.push({t: '🏘️ Villages entre amis', d: 'Fonde un village avec tes amis (/village) : ta Base devient celle de tous, avec la maison de chacun. Visite les maisons des autres et note-les au tableau du port !'});
})();
