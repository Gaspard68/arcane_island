/* ===== Module 131 : 🏘️ Villages entre amis (/village, ou Multijoueur → 🏘️ Village) =====
   2.229 : un village réunit des amis. 2.230 : il devient la Base de ses habitants.
   2.231 : vraie Base commune (50 habitants au plus) : l'île grandit avec les habitants, une fontaine au centre de la place,
   la forge, 2 tables d'échange et un marché de 5 stands tenus par des PNJ au centre, des PNJ qui se promènent, les tableaux
   des meilleurs habitants, des événements spéciaux, une session multijoueur du village (rejointe en arrivant, l'ancienne
   retrouvée en partant), des visiteurs autorisés (pour une visite ou pour toujours), un coffre commun, le niveau du village,
   le défi de la semaine, un chef et ses adjoints, le tchat du village, un blason, un livre d'or, la liste des villages et
   les demandes pour en rejoindre un. Il faut un compte en ligne. */
(() => {
  'use strict';
  const VID = 'village_amis', MAX = 50;
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const bar = (pct, col) => `<div style="height:12px;border-radius:7px;background:#e8e2f8;overflow:hidden;margin:4px 0"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, pct))}%;background:${col}"></i></div>`;
  const hasAccount = () => !!(online && account);
  const needAccount = () => { if (hasAccount()) return true; toast('Il faut un compte en ligne pour ça', '#ff9a8b'); sfx('error', 0.2); return false; };
  const fail = r => { toast(apiError(r.data) || 'Oups, ça n’a pas marché', '#ff9a8b'); sfx('error', 0.2); };
  const net = () => toast('Pas de connexion au serveur', '#ff9a8b');
  const refresh = () => { if (panelOpen === 'village' || panelOpen === 'vilstall') renderPanel(); };
  const VIL = {on: false, skip: false, data: null, guest: null, friends: null, list: null, busy: false, confirm: false, tab: 'main', ret: null, seen: new Set(), reqSeen: new Set(), sentHouse: '', poll: 8,
    sess: 0, sessBusy: false, board: null, stall: 0, kills: 0, sold: 0, xpT: 60, chatSeen: 0, ev: null, stars: [], sellList: []};
  window.vil131 = VIL; // pour les tests
  const V = () => VIL.data && VIL.data.village;
  const me = () => V() && V().members.find(m => m.pseudo === account);
  const lead = () => !!(V() && V().lead);
  const inVil = () => !!(V() && hasAccount());
  const guestVisit = () => typeof MP !== 'undefined' && MP.visit && MP.visit.vguest ? MP.visit.vguest : 0;
  /* le village affiché sur la Base : le sien, ou celui qu'on visite avec une autorisation */
  const SV = () => guestVisit() && VIL.guest && VIL.guest.id === guestVisit() ? VIL.guest : V();
  const starsTxt = n => n == null ? 'pas encore de note' : '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n)) + ` ${String(n).replace('.', ',')} / 5`;
  const vLevel = xp => Math.min(30, 1 + Math.floor(Math.sqrt((xp || 0) / 200)));
  const lvlXp = l => 200 * (l - 1) * (l - 1);
  const EMBLEMS = ['🏘️', '🦁', '🐉', '🦅', '🐺', '🌲', '⚓', '⚔️', '🛡️', '👑', '⭐', '🌙', '🔥', '❄️', '🌸', '🍀'];
  const COLORS = ['#7b6cff', '#e74c3c', '#2ecc71', '#3498db', '#f1c40f', '#e67e22', '#9b59b6', '#1abc9c', '#34495e', '#ff6fb5'];
  const giveAll = items => (items || []).forEach(it => { try { mkGive(it.kind, it.key, it.level || 1, it.qty || 1); } catch (e) { void e; } });

  /* ---------- l'île du village : la Base, plus grande ----------
     L'île est juste assez grande pour ses habitants : les 6 premières maisons vont à côté de celles des PNJ, puis les suivantes
     font le tour de l'île, côte à côte (16 m entre deux maisons), porte tournée vers le centre : un cercle de 24 maisons, puis un second. */
  const BASE_R = 62, R1 = 70, R2 = 88, N1 = 24;
  /* 2.240 : 6 terrains de plus (n° 51 à 56), à côté des maisons des PNJ : là où étaient les maisons des PNJ enlevées du village */
  const NEAR_N = 6, NEAR_POS = (() => { try { return [OUTER_HOUSES[6], RING3[6], RING3[7], RING3[8], RING3[11], RING3[14]].map(h => [Math.cos(h.a) * h.r, Math.sin(h.a) * h.r]); } catch (e) { return []; } })();
  const isNear = i => i >= MAX && i < MAX + NEAR_N;
  function slotPos(i) {
    if (isNear(i) && NEAR_POS[i - MAX]) { const [x, z] = NEAR_POS[i - MAX]; return [x, z, Math.atan2(-x, -z)]; }
    const r = i < N1 ? R1 : R2, j = i < N1 ? i : i - N1, k = Math.ceil(j / 2) * (j % 2 ? 1 : -1), t = -Math.PI / 2 + k * 16 / r;
    const x = Math.cos(t) * r, z = Math.sin(t) * r; return [x, z, Math.atan2(-x, -z)];
  }
  const doorOf = i => { const [x, z, a] = slotPos(i); return [x + Math.sin(a) * 4.6, z + Math.cos(a) * 4.6]; };
  /* le rayon de l'île : la dernière maison touche presque la plage. Environ 62 m pour 1 habitant, 65 m pour 6, 80 m pour 7, 86 m pour 30, 104 m pour 50 */
  function islandR(v) {
    const n = v ? v.members.length : 1, top = v ? Math.max(-1, ...v.members.map(m => m.slot).filter(s => s < MAX)) : -1;
    return top < 0 ? BASE_R + 0.5 * (n - 1) : top < N1 ? 78 + 0.25 * n : 96 + 0.15 * n;
  }
  /* les sentiers où l'on se promène : celui du 1er cercle n'existe que si quelqu'un y habite */
  const trails = () => WORLDS.base.R > R1 ? [17, 32, 48.4, R1 - 6.5] : [17, 32, 48.4, 48.4];
  /* ancienne île du village (2.229.0) : on est renvoyé sur la Base */
  WORLDS[VID] = {name: 'Village', uni: 'origine', builder: 'village_amis', theme: 'base', R: 30, req: 1, sub: 'Le village que tu partages avec tes amis'};
  WORLD_BUILDERS.village_amis = () => { setTimeout(() => travel('base', 'portal', 'Base'), 300); };

  /* une maison d'habitant : la maison de sa partie, dessinée comme sur sa Base, puis déplacée sur son terrain */
  /* passer du repère de la maison de la Base (centre en 0, -11) au terrain d'une maison du village */
  const frame = slot => { const [px, pz, a] = slotPos(slot), c = Math.cos(a), s = Math.sin(a); return {a, tr: (x, z) => { const lx = x, lz = z + 11; return [px + lx * c + lz * s, pz - lx * s + lz * c]; }}; };
  const myFrame = () => VIL.on && worldId === 'base' && !guestVisit() && me() ? frame(me().slot) : null;
  /* déplace tout ce qui a été ajouté depuis « st » (objets, obstacles, actions) vers ce terrain */
  const snap = () => ({n0: worldGroup.children.length, c0: colliders.length, i0: interactables.length});
  function moveAdded(st, F) {
    const moved = new Set(), kids = worldGroup.children.slice(st.n0);
    kids.forEach(o => { const [x, z] = F.tr(o.position.x, o.position.z); o.position.x = x; o.position.z = z; o.rotation.y += F.a; moved.add(o.position); });
    colliders.slice(st.c0).forEach(k => { const [x, z] = F.tr(k.x, k.z); k.x = x; k.z = z; });
    interactables.slice(st.i0).forEach(it => { if (!moved.has(it.pos)) { const [x, z] = F.tr(it.pos.x, it.pos.z); it.pos = new THREE.Vector3(x, it.pos.y || 0, z); } });
    return {moved, kids};
  }
  /* pour les autres modules : un point du repère de ta maison (x, z autour de son centre), au village ; sinon null */
  window.vilHomeXf = (lx, lz) => { const F = myFrame(); return F ? F.tr(lx, lz - 11) : null; };
  /* le jardin de fleurs et les guirlandes suivent ta maison au village */
  HOOK.world.forEach((fn, i) => {
    if (!/buildFlowers|buildLights/.test(String(fn))) return;
    HOOK.world[i] = function () { const st = snap(), r = fn.apply(this, arguments), F = myFrame(); if (F) moveAdded(st, F); return r; };
  });
  function placeHouse(m) {
    const F = frame(m.slot), a = F.a, tr = F.tr;
    const n0 = worldGroup.children.length, c0 = colliders.length, i0 = interactables.length;
    const self = m.pseudo === account && !guestVisit(), own = S.house, H = JSON.parse(JSON.stringify(self ? S.house : m.house || {}));
    H.style = Object.assign({}, H.style || {}); if (!H.style.name) H.style.name = `Maison de ${m.pseudo}`;
    S.house = H;
    try { origBuildHouse(); if (H.murs && typeof window.__styleHouse === 'function') window.__styleHouse(H); if (window.vitrine220) window.vitrine220(H, tr, self); /* les montures exposées, devant sa maison */ } catch (e) { void e; } finally { S.house = own; }
    const moved = new Set(), kids = worldGroup.children.slice(n0);
    kids.forEach(o => { const [x, z] = tr(o.position.x, o.position.z); o.position.x = x; o.position.z = z; o.rotation.y += a; moved.add(o.position); });
    colliders.slice(c0).forEach(k => { const [x, z] = tr(k.x, k.z); k.x = x; k.z = z; });
    for (let i = interactables.length - 1; i >= i0; i--) {
      const it = interactables[i];
      if (it.action === enterMyHouse) {
        if (!moved.has(it.pos)) { const [x, z] = tr(it.pos.x, it.pos.z); it.pos = new THREE.Vector3(x, 0, z); }
        it.label = self ? 'Entrer dans ta maison' : `Visiter la maison de ${m.pseudo}`;
        it.action = () => visit(m);
      } else if (!self) {
        /* le panneau du chantier : seulement devant sa propre maison */
        const k = kids.find(o => o.position === it.pos);
        if (k) { worldGroup.remove(k); labels = labels.filter(l => { if (l.obj !== k) return true; l.el.remove(); return false; }); }
        interactables.splice(i, 1);
      }
    }
    if (!H.porte && (H.fond || H.murs)) { const [x, z] = doorOf(m.slot); interactables.push({pos: new THREE.Vector3(x, 0, z), r: 2.2, label: self ? 'Ta maison n’a pas encore de porte' : `La maison de ${m.pseudo} n’a pas encore de porte`, action: () => visit(m)}); }
    if (!H.fond && !H.murs) plot(m.slot, `Terrain de ${esc(m.pseudo)}<br><span style="font-size:11px">maison pas encore construite</span>`);
  }
  /* 2.235 : les terrains libres où l'on peut déplacer sa maison (d'abord à côté des PNJ, puis le 1er cercle, puis le 2e), et leur direction */
  const DIRS = () => [__t('nord'), __t('nord-est'), __t('est'), __t('sud-est'), __t('sud'), __t('sud-ouest'), __t('ouest'), __t('nord-ouest')];
  const dirOf = i => { const [x, z] = slotPos(i); return DIRS()[Math.round(((Math.atan2(x, -z) * 180 / Math.PI) + 360) % 360 / 45) % 8]; };
  /* pas de bande de terrains vides autour du village : on propose les places à côté des PNJ et les trous entre deux maisons ; s'il n'y en a plus, les 2 places suivantes */
  const freeSlots = v => {
    const used = new Set(v.members.map(m => m.slot)), top = Math.max(-1, ...[...used].filter(i => i < MAX)), near = [], holes = [], next = [];
    for (let i = MAX; i < MAX + NEAR_N; i++) if (!used.has(i) && NEAR_POS[i - MAX]) near.push(i);
    for (let i = 0; i < MAX; i++) if (!used.has(i)) (i < top ? holes : next).push(i);
    const out = near.concat(holes); return out.length ? out : next.slice(0, 2);
  };
  function plot(i, txt) {
    const [x, z, a] = slotPos(i), g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = a; worldGroup.add(g);
    const at = (o, a, b, c) => { o.position.set(a, b, c); g.add(o); return o; };
    at(B(8, 0.08, 6, 0xd8c08a), 0, 0.04, 0).castShadow = false;
    [[-4, -3], [4, -3], [-4, 3], [4, 3]].forEach(([a, b]) => at(CYL(0.12, 0.12, 1, 0x8a6a40, 5), a, 0.5, b));
    addLabel(g, 2.4, txt, 'npc');
  }
  const hexCol = c => /^#[0-9a-f]{6}$/i.test(c || '') ? parseInt(c.slice(1), 16) : 0x7b6cff;
  /* drapeau au blason du village */
  function flag(x, z, v, h) {
    const g = new THREE.Group(); g.position.set(x, 0, z); worldGroup.add(g);
    const p = CYL(0.1, 0.12, h, 0xdddddd, 6); p.position.y = h / 2; g.add(p);
    const f = B(2, 1.3, 0.08, hexCol(v.color)); f.position.set(1, h - 0.8, 0); g.add(f);
    animated.push(t => { f.rotation.y = Math.sin(t * 2 + x) * 0.25; });
    colliders.push({x, z, r: 0.4});
    addLabel(g, h + 0.9, `${esc(v.emblem || '🏘️')} ${esc(v.name)}`, 'portal');
  }
  /* la fontaine, au centre de la place */
  function fountain() {
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; }, cz = -2;
    add(CYL(2.4, 2.7, 0.8, 0xbfc6cc, 18), 0, 0.4, cz); add(CYL(2, 2, 0.1, 0x5fc8ff, 18), 0, 0.82, cz); add(CYL(0.35, 0.4, 2, 0xbfc6cc, 8), 0, 1.6, cz);
    const gs = glowSprite(0x8fd8ff, 1.8); gs.position.set(0, 2.7, cz); worldGroup.add(gs);
    colliders.push({x: 0, z: cz, r: 2.8});
  }
  /* les PNJ du village se promènent sur les chemins */
  const WALKERS = [['Villageoise Lise', 0xf5c99b, 0xff8fb1], ['Villageois Tom', 0xd9a77a, 0x6fb7ff], ['Mamie Jeanne', 0xf0c8a0, 0xb48cff], ['Petit Hugo', 0xe8b48a, 0xffd84a],
    ['Facteur Paul', 0xf5c99b, 0x3a6fd8], ['Jardinière Rose', 0xc98d64, 0x7ee0a1], ['Musicien Léo', 0xf0c8a0, 0xff7a3d], ['Garde Marc', 0xd9a77a, 0x8a8a9a]];
  /* 2.231.4 : des villageois qui se promènent comme Bertille la bûcheronne : sur les sentiers et sur l'herbe,
     ils s'arrêtent de temps en temps, se tournent vers toi quand tu approches, et on peut leur parler (E) */
  const WANDER_LINES = {
    'Facteur Paul': ['Une lettre pour toi ? Non… pas aujourd’hui !', 'Je connais toutes les maisons du village par cœur.', 'Le livre d’or du port se remplit, c’est beau à voir.'],
    'Garde Marc': ['Je veille sur le village jour et nuit.', 'Les visiteurs ont besoin d’une autorisation, ici !', 'Rien à signaler… pour l’instant.'],
    'Jardinière Rose': ['Les fleurs poussent mieux près de la fontaine.', 'As-tu vu le marché ? Les stands sont jolis aujourd’hui.', 'Un village fleuri, c’est un village heureux !']
  };
  function walkers() {
    const R = WORLDS.base.R, ok = (x, z) => Math.hypot(x, z) < R - 6 && !colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 0.6) + 1.2);
    const clear = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0) || 1; for (let k = 1; k <= 12; k++) { const u = k / 12; if (u * L < 1.8) continue; if (!ok(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u)) return false; } return true; };
    function pick(x0, z0, rnd) {
      for (let n = 0; n < 24; n++) {
        const kind = rnd(), a0 = Math.atan2(z0, x0), r0 = Math.hypot(x0, z0);
        let x, z;
        if (kind < 0.45) { const r = trails().reduce((b, q) => Math.abs(q - r0) < Math.abs(b - r0) ? q : b), a = a0 + (rnd() - 0.5) * 18 / r; x = Math.cos(a) * r; z = Math.sin(a) * r; } // le long d'un sentier
        else { const d = 5 + rnd() * 12, a = rnd() * Math.PI * 2; x = x0 + Math.cos(a) * d; z = z0 + Math.sin(a) * d; } // à travers l'herbe
        if (ok(x, z) && clear(x0, z0, x, z)) return [x, z];
      }
      /* coincé : il repart vers un point libre d'un sentier */
      for (let n = 0; n < 40; n++) { const r = trails()[n % 4], a = rnd() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; if (ok(x, z)) return [x, z]; }
      return null;
    }
    /* 2.240 : un PNJ qui se promène suit un trajet calculé à partir du village et de son nom, et sa place dépend de l'heure du serveur :
       tous les joueurs présents sur l'île du village voient donc les mêmes PNJ au même endroit, avec les mêmes déplacements.
       Le trajet est un aller-retour (aller par 6 points, puis retour par les mêmes), avec des pauses. Il se tourne vers toi quand il est arrêté près de toi. */
    const seedOf = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
    const rngOf = seed => () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const vid = (SV() && SV().id) || 0;
    function roam(h, x, z, pos, key) {
      const rnd = rngOf(seedOf(vid + '|' + key + '|' + Math.round(x * 10) + ',' + Math.round(z * 10)));
      const pts = [[x, z]];
      for (let n = 0; n < 6; n++) { const q = pick(pts[pts.length - 1][0], pts[pts.length - 1][1], rnd); if (!q) break; pts.push(q); }
      const route = pts.concat(pts.slice(1, -1).reverse()), legs = []; let T = 0;
      for (let n = 0; n < route.length; n++) {
        const a = route[n], b = route[(n + 1) % route.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const wait = 2 + rnd() * 5; legs.push({a, b, t0: T, w: wait, d, mv: d / 1.4}); T += wait + d / 1.4;
      }
      h.g.userData.walk = 1; h.g.userData.route = route;
      const off = rnd() * 1000;
      animated.push(t => {
        let x1 = x, z1 = z, moving = false, rot = null;
        if (legs.length > 1 && T > 0) {
          let u = ((srvNow() / 1000 + off) % T + T) % T, L = legs[0];
          for (let n = 0; n < legs.length; n++) { if (u < legs[n].t0 + legs[n].w + legs[n].mv) { L = legs[n]; break; } }
          u -= L.t0;
          if (u < L.w) { x1 = L.a[0]; z1 = L.a[1]; }
          else { const k = Math.min(1, (u - L.w) / (L.mv || 1)); x1 = L.a[0] + (L.b[0] - L.a[0]) * k; z1 = L.a[1] + (L.b[1] - L.a[1]) * k; moving = L.d > 0.01; rot = Math.atan2(L.b[0] - L.a[0], L.b[1] - L.a[1]); }
        }
        h.g.position.set(x1, hAt(x1, z1), z1); pos.set(x1, 0, z1);
        if (moving) { h.g.rotation.y = rot; walkAnim(h, t, 1); return; }
        if (player.pos.distanceTo(h.g.position) < 3.2) h.g.lookAt(player.pos.x, h.g.position.y, player.pos.z);
        walkAnim(h, t, 0);
      });
    }
    [WALKERS[4], WALKERS[7], WALKERS[5]].forEach(([name, skin, shirt], i) => {
      const h = makeHumanoid({skin, shirt, pants: 0x3a3f5c}); worldGroup.add(h.g); h.g.userData.npcName = name;
      const a0 = i * 2.1, r0 = [17, 28, trails()[3]][i], x = Math.cos(a0) * r0, z = Math.sin(a0) * r0; let n = 0;
      h.g.position.set(x, 0, z);
      addLabel(h.g, 3.2, name, 'npc');
      const pos = new THREE.Vector3(x, 0, z), lines = WANDER_LINES[name] || ['Bonjour !'];
      interactables.push({get pos() { return pos; }, r: 3, label: `Parler à ${name}`, action: () => { toast(`${name} : « ${lines[n % lines.length]} »`, '#fff7d6'); n++; }});
      roam(h, x, z, pos, name);
    });
    /* 2.239 : tous les autres PNJ de l'île se promènent aussi, sauf les 4 principaux (forgeron, enchanteresse, druidesse, palefrenier)
       et le Gardien du Sanctuaire, qui reste à côté de son portail. On parle avec eux là où ils sont. */
    const STAY = [__t('Forgeron du hameau'), __t('Enchanteresse'), __t('Druidesse — quêtes'), __t('Palefrenier — écurie'), __t('Gardien du Sanctuaire')].map(n => String(n).split(' — ')[0]);
    let k = 0;
    worldGroup.children.slice().forEach(g => {
      const nm = g.userData && g.userData.npcName; if (!nm || g.userData.walk || STAY.includes(nm)) return;
      const x = g.position.x, z = g.position.z;
      if (Math.hypot(x, z) > 60) return; // le capitaine du port et ta boutique restent à leur place
      const it = interactables.find(e => { const d = Object.getOwnPropertyDescriptor(e, 'pos'); return d && !d.get && e.pos && e.pos.isVector3 && Math.abs(e.pos.x - x) < 0.01 && Math.abs(e.pos.z - z) < 0.01; });
      if (!it || typeof NPC_HUM === 'undefined' || !NPC_HUM.get(g)) return;
      const ci = colliders.findIndex(c => Math.abs(c.x - x) < 0.01 && Math.abs(c.z - z) < 0.01 && c.r === 0.6); if (ci >= 0) colliders.splice(ci, 1);
      const h = typeof NPC_HUM !== 'undefined' ? NPC_HUM.get(g) : null; if (!h) return;
      roam(h, x, z, it.pos, nm + '#' + (k++));
    });
  }
  /* les tableaux des meilleurs habitants (comme ceux de l'Île de départ) */
  /* deux petites places pavées : au nord (derrière la forge) les tableaux et le blason, à l'est (le long du sentier du hameau) le marché */
  const BD = [0, -21], MK = [22, 2];
  const around = (c, th, r) => [c[0] + Math.cos(th) * r, c[1] + Math.sin(th) * r];
  const BOARDS = [['level', '⭐ Niveau', ...around(BD, -Math.PI * 0.8, 4.6)], ['power', '💪 Force', ...around(BD, -Math.PI / 2, 4.6)], ['gold', '💰 Argent', ...around(BD, -Math.PI * 0.2, 4.6)]];
  const facing = (x, z, c) => Math.atan2(c[0] - x, c[1] - z);
  function pave(c, r) { const m = CYL(r, r + 0.2, 0.12, 0xd9c9a0, 24); m.position.set(c[0], 0.03, c[1]); m.castShadow = false; worldGroup.add(m); }
  function boards() {
    VIL.boardLbl = {};
    pave(BD, 6.4);
    BOARDS.forEach(([k, t, x, z]) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = facing(x, z, BD); worldGroup.add(g);
      const at = (o, a, b, c) => { o.position.set(a, b, c); g.add(o); return o; };
      at(B(0.25, 3.2, 0.25, 0x6b4a2e), -1.7, 1.6, 0); at(B(0.25, 3.2, 0.25, 0x6b4a2e), 1.7, 1.6, 0); at(B(4, 2.4, 0.2, 0x9a6a3a), 0, 2.4, 0); at(B(3.6, 2, 0.05, 0xf3e6c4), 0, 2.4, 0.12);
      colliders.push({x, z, r: 1.6});
      VIL.boardLbl[k] = addLabel(g, 4.4, `${t}<br><span style="font-size:11px">…</span>`, 'npc');
      interactables.push({pos: new THREE.Vector3(x + Math.sin(g.rotation.y) * 1.6, 0, z + Math.cos(g.rotation.y) * 1.6), r: 2.6, label: 'Meilleurs habitants du village', action: () => { VIL.tab = 'best'; openPanel('village'); loadBoard(); }});
    });
    loadBoard();
  }
  function boardHtml() {
    const B0 = VIL.board; if (!B0 || !VIL.boardLbl) return;
    BOARDS.forEach(([k, t]) => { const L = VIL.boardLbl[k]; if (!L) return; L.el.innerHTML = `${t}<br><span style="font-size:11px;font-weight:600">${(B0[k] || []).map((r, i) => `${i + 1}. ${esc(r.pseudo)} — ${fmt(r.value)}`).join('<br>') || '—'}</span>`; });
  }
  function loadBoard() {
    const v = SV(); if (!v || !hasAccount()) return;
    api('GET', `/village/${v.id}/board`).then(r => { if (r.ok) { VIL.board = r.data; boardHtml(); refresh(); } }).catch(() => {});
  }
  /* le marché : 5 stands tenus par des PNJ, en fer à cheval autour de la place du marché (ouverte côté chemin) */
  const STALLS = [-0.5, -0.25, 0, 0.25, 0.5].map(k => around(MK, k * Math.PI, 5.3));
  const stallOf = i => ((SV() && SV().stalls) || []).find(s => s.slot === i);
  function stalls() {
    VIL.stallLbl = [];
    pave(MK, 7.2);
    STALLS.forEach(([x, z], i) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = facing(x, z, MK); worldGroup.add(g);
      const at = (o, p, q, r) => { o.position.set(p, q, r); g.add(o); return o; };
      at(B(3, 1, 1.2, 0x9a6a3a), 0, 0.5, 0); at(B(3.2, 0.1, 1.4, 0x7a4a2a), 0, 1.05, 0);
      [-1.4, 1.4].forEach(p => at(B(0.15, 2.6, 0.15, 0x6b4a2e), p, 1.3, -0.9));
      const aw = at(B(3.4, 0.12, 1.8, [0xe74c3c, 0x3498db, 0x2ecc71, 0xf1c40f, 0x9b59b6][i]), 0, 2.6, -0.3); aw.rotation.x = 0.25;
      const npc = makeHumanoid({skin: [0xf5c99b, 0xd9a77a, 0xe8b48a, 0xc98d64, 0xf0c8a0][i], shirt: [0xffffff, 0xfff3c4, 0xe8f4ff, 0xffe0ec, 0xe9ffe8][i], pants: 0x5a4a3a});
      npc.g.position.set(0, 0, -1.1); g.add(npc.g);
      animated.push(t => { npc.head.rotation.y = Math.sin(t * 0.9 + i) * 0.4; });
      colliders.push({x, z, r: 1.7});
      VIL.stallLbl[i] = addLabel(g, 3.6, '', 'tame');
      const fx = x + Math.sin(g.rotation.y) * 1.9, fz = z + Math.cos(g.rotation.y) * 1.9;
      interactables.push({pos: new THREE.Vector3(fx, 0, fz), r: 2.4, label: 'Stand du marché (E)', action: () => { VIL.stall = i; openPanel('vilstall'); reloadShown(); }});
    });
    /* 2.232.1 : 2 stands tenus par des marchands PNJ qui vendent leurs propres marchandises */
    VENDORS.forEach((V0, j) => {
      const [x, z] = around(MK, (j ? 0.72 : -0.72) * Math.PI, 5.3);
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = facing(x, z, MK); worldGroup.add(g);
      const at = (o, p, q, r) => { o.position.set(p, q, r); g.add(o); return o; };
      at(B(2.6, 1, 1.2, 0x7a5230), 0, 0.5, 0); at(B(2.8, 0.1, 1.4, 0x5a3a20), 0, 1.05, 0);
      [-1.2, 1.2].forEach(p => at(B(0.15, 2.6, 0.15, 0x6b4a2e), p, 1.3, -0.9));
      const aw = at(B(3, 0.12, 1.8, V0.col), 0, 2.6, -0.3); aw.rotation.x = 0.25;
      V0.show.forEach((c, k) => at(SPH(0.2, c), -0.8 + k * 0.55, 1.3, 0.2));
      const npc = makeHumanoid(V0.look); npc.g.position.set(0, 0, -1.1); g.add(npc.g);
      animated.push(t => { npc.head.rotation.y = Math.sin(t * 0.8 + j * 2) * 0.4; });
      colliders.push({x, z, r: 1.6});
      addLabel(g, 3.6, `${esc(V0.name)}<br><span style="font-size:11px">${V0.sub}</span>`, 'npc');
      interactables.push({pos: new THREE.Vector3(x + Math.sin(g.rotation.y) * 1.9, 0, z + Math.cos(g.rotation.y) * 1.9), r: 2.4, label: `Acheter chez ${V0.name} (E)`, action: () => { VIL.vendor = j; openPanel('vilvendor'); }});
    });
    /* le panneau du marché */
    const sg = new THREE.Group(); sg.position.set(MK[0] - 4.4, 0, MK[1] - 6.4); sg.rotation.y = Math.PI / 2; worldGroup.add(sg);
    [[-0.9, 0x6b4a2e], [0.9, 0x6b4a2e]].forEach(([q, c]) => { const pp = B(0.2, 2.4, 0.2, c); pp.position.set(q, 1.2, 0); sg.add(pp); });
    const pl = B(2.4, 1, 0.15, 0xf1c40f); pl.position.set(0, 2.1, 0); sg.add(pl); colliders.push({x: sg.position.x, z: sg.position.z, r: 1});
    addLabel(sg, 3.2, '🛒 Marché du village', 'portal');
    stallLabels();
  }
  /* les marchands PNJ du marché et leurs marchandises (prix à l'unité) */
  const VENDORS = [
    {name: 'Marchande Rosalie', sub: '🧪 potions et provisions', col: 0xff8fb1, show: [0xff4d5e, 0x5f8bff, 0xff4d5e, 0xffc933], look: {skin: 0xf5c99b, shirt: 0xff8fb1, pants: 0x5a4a3a, hair: 0x8b4a22},
      items: [['potion', 'potion', 60]]},
    {name: 'Marchand Gustave', sub: '🪵 bois, pierre et minerais', col: 0x8b5a2b, show: [0x8b5a2b, 0x9a9aa6, 0xb7b7c2, 0x8fd8ff], look: {skin: 0xd9a066, shirt: 0x8b5a2b, pants: 0x3a3a42, hat: 0x5b4636},
      items: [['res', 'bois', 3], ['res', 'pierre', 4], ['ore', 'fer', 27], ['res', 'cristalmine', 24]]}
  ];
  PANELS.vilvendor = {
    title: () => `🛒 ${VENDORS[VIL.vendor || 0].name}`,
    html: () => {
      const V0 = VENDORS[VIL.vendor || 0];
      return item(V0.name, `« Bonjour ! Regarde mes marchandises. » Tu as ${fmt(S.gold)} $.`) + V0.items.map(([kind, key, price], i) => `<div class="item"><b>${esc(mkName(kind, key, 1))}</b><small>${fmt(price)} $ l’unité</small>${row([1, 10].map(n => btn('vilvbuy', `Acheter ${n} (${fmt(price * n)} $)`, ` data-i="${i}" data-n="${n}"`, S.gold >= price * n ? 'green' : 'alt')).join(''))}</div>`).join('');
    }
  };
  ACTS.vilvbuy = b => {
    const V0 = VENDORS[VIL.vendor || 0], it = V0.items[+b.dataset.i], n = +b.dataset.n; if (!it) return;
    const [kind, key, price] = it, cost = price * n;
    if (S.gold < cost) { toast(`Il te faut ${fmt(cost)} $`, '#ff9a8b'); sfx('error', 0.2); return; }
    S.gold -= cost; mkGive(kind, key, 1, n); refreshHud(true); renderHotbar(); persist(); sfx('coin', 0.4);
    toast(`🛒 Acheté : ${mkName(kind, key, 1)} × ${n} (−${fmt(cost)} $)`, '#7ee0a1'); renderPanel();
  };
  function stallLabels() {
    (VIL.stallLbl || []).forEach((L, i) => { if (!L) return; const s = stallOf(i); L.el.innerHTML = s ? `🛒 Stand de ${esc(s.pseudo)}<br><span style="font-size:11px">${s.items.length} ${s.items.length > 1 ? 'objets' : 'objet'} en vente</span>` : `🛒 Stand ${i + 1}<br><span style="font-size:11px">libre</span>`; });
  }
  /* 2e table d'échange (la 1re est celle de la Base) */
  function secondTable(x, z) {
    const n = interactables.length; origTable(x, z); const it = interactables[n]; if (!it) return;
    const a = 0.5, T = {n: BASE_TABLE_NO + 1, x, z, a, seats: [-1, 1].map(s2 => new THREE.Vector3(x + Math.cos(a) * s2 * 1.35, 0, z - Math.sin(a) * s2 * 1.35)), label: 'la 2e table d’échange du village'};
    Object.defineProperty(it, 'label', {get: () => MP.table === T.n ? 'Se lever de la table' : 'S’asseoir à la table d’échange du village', configurable: true});
    it.action = () => MP.table === T.n ? mpStand() : mpSit(T);
  }
  function placeVillage() {
    const v = SV(), add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; };
    const used = v.members.map(m => m.slot), free = guestVisit() ? [] : freeSlots(v).filter(i => Math.hypot(...slotPos(i).slice(0, 2)) < WORLDS.base.R - 5); // pas de terrain dans la mer : quand tout est pris près des PNJ, il se choisit dans /village et l'île grandit
    const lots = used.concat(free), near = (x, z) => lots.some(i => { const [sx, sz] = slotPos(i); return Math.hypot(x - sx, z - sz) < 9; });
    /* les arbres et les fleurs de la Base laissent la place aux terrains des maisons */
    worldGroup.children.slice().forEach(o => { if (o !== RELIEF && !o.userData.noRelief && near(o.position.x, o.position.z)) worldGroup.remove(o); });
    for (let i = colliders.length - 1; i >= 0; i--) if (near(colliders[i].x, colliders[i].z)) colliders.splice(i, 1);
    /* chemins devant les portes des habitants */
    [[R1, 0, N1], [R2, N1, MAX]].forEach(([r, a, b]) => {
      if (!lots.some(i => i >= a && i < b)) return;
      const path = new THREE.Mesh(new THREE.RingGeometry(r - 7.4, r - 5.6, 160), M(0xc9a26a)); path.rotation.x = -Math.PI / 2; path.position.y = 0.03; worldGroup.add(path);
    });
    lots.forEach(i => { const [x, z] = slotPos(i), f = add(B(15, 0.05, 13, 0x7cc85a), x, -0.5, z); f.visible = false; }); // terrains plats sous les maisons
    v.members.forEach(m => { if (m.slot >= 0 && (m.slot < MAX || isNear(m.slot))) placeHouse(m); });
    const want = guestVisit() ? null : V() && V().want;
    free.forEach(i => {
      plot(i, want === i ? `🏠 Terrain n°${i + 1}<br><span style="font-size:11px">demandé : en attente du chef</span>` : `Terrain libre n°${i + 1}${isNear(i) ? ' · à côté des PNJ' : ''}<br><span style="font-size:11px">E : y mettre ta maison</span>`);
      const [x, z] = slotPos(i);
      interactables.push({pos: new THREE.Vector3(x, 0, z), r: 4, label: `Choisir le terrain n°${i + 1} pour ta maison`, action: () => { VIL.moveTo = i; openPanel('vilmove'); }});
    });
    /* les arbres et les rochers laissent la place aux stands, aux tableaux et au drapeau (jamais un PNJ ni un objet utile) */
    const spots = [[MK[0], MK[1], 8.2], [BD[0], BD[1], 7.4], [MK[0] - 4.4, MK[1] - 6.4, 1.6]];
    const busy = (x, z) => interactables.some(it => Math.hypot(it.pos.x - x, it.pos.z - z) < 1.6);
    const inSpot = (x, z) => spots.some(([a, b, r]) => Math.hypot(x - a, z - b) < r) && !busy(x, z);
    worldGroup.children.slice().forEach(o => { if (o !== RELIEF && !o.userData.noRelief && !o.userData.npcName && inSpot(o.position.x, o.position.z)) worldGroup.remove(o); });
    for (let i = colliders.length - 1; i >= 0; i--) if (inSpot(colliders[i].x, colliders[i].z)) colliders.splice(i, 1);
    /* au centre : la fontaine, la forge, le blason, les tableaux, les tables d'échange et le marché */
    fountain(); flag(BD[0], BD[1], v, 6); // un seul drapeau, sur la place des tableaux
    boards(); stalls(); secondTable(6.5, 6.5); walkers();
    /* des arbres là où il n'y a pas encore de maison, autour du village : ils laissent la place aux nouveaux habitants */
    if (WORLDS.base.R > R1) {
      const R0 = WORLDS.base.R, rnd = rng(strHash('vtrees:' + v.id)), ring = used.filter(i => i < MAX).length, nT = Math.round(Math.max(24, ((R0 > R2 + 8 ? MAX : N1) - ring) * 2));
      for (let k = 0, tries = 0; k < nT && tries < nT * 12; tries++) {
        const a = rnd() * Math.PI * 2, d = 66.5 + rnd() * (R0 - 73), x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (Math.hypot(x, z - (R0 - 4)) < 10 || near(x, z) || Math.abs(d - (R2 - 6.5)) < 2 || colliders.some(c => Math.hypot(c.x - x, c.z - z) < Math.max(c.air || 0, (c.r || 0.6) + 2))) continue;
        tree(x, z, 0.8 + rnd() * 0.5, rnd() < 0.4 ? 'pine' : 'round', rnd); k++;
      }
    }
    /* au port : le tableau des notes et le livre d'or */
    const R = WORLDS.base.R, pz = R - 9;
    [[-7, '⭐ Tableau des notes', 'Tableau des notes des maisons', 'notes'], [7, '📖 Livre d’or', 'Lire et écrire dans le livre d’or', 'book']].forEach(([x, t, lab, tab]) => {
      const bd = add(new THREE.Group(), x, 0, pz), bt = (o, a, b, c) => { o.position.set(a, b, c); bd.add(o); return o; };
      bt(B(0.25, 2.6, 0.25, 0x6b4a2e), -1.4, 1.3, 0); bt(B(0.25, 2.6, 0.25, 0x6b4a2e), 1.4, 1.3, 0); bt(B(3.4, 2, 0.18, 0x9a6a3a), 0, 2.2, 0); bt(B(3, 1.6, 0.05, 0xf3e6c4), 0, 2.2, 0.1);
      colliders.push({x, z: pz, r: 1.2}); addLabel(bd, 3.8, t, 'npc');
      interactables.push({pos: new THREE.Vector3(x, 0, pz + 1.4), r: 2.4, label: lab, action: () => { VIL.tab = tab; openPanel('village'); reloadShown(); }});
    });
    eventProps();
  }

  /* la Base d'un habitant (ou d'un visiteur autorisé) : plus grande, sans maison au centre, avec le village autour */
  const origBuildHouse = buildHouse;
  buildHouse = function () { if (VIL.skip) return; return origBuildHouse.apply(this, arguments); };
  const origForge = buildBaseForge;
  buildBaseForge = function (x, z) { return VIL.on ? origForge(0, -12) : origForge(x, z); };
  const origTable = buildBaseTradeTable;
  /* 2.232.1 : au village, les trois quarts des PNJ de la Base gardent leur maison (23 sur 30) : on enlève Gaston le pêcheur, Usopp,
     le Cartographe, le Musicien, l'Astronome, la Potière et l'Artiste, pour faire de la place à la place du marché et aux maisons des habitants */
  const origOuter = buildOuterHouses, origRing3 = buildRing3Houses, origHamlet = buildVillage;
  const without = (arr, idx, fn) => { const keep = arr.slice(); for (let i = arr.length - 1; i >= 0; i--) if (idx.includes(i)) arr.splice(i, 1); try { return fn(); } finally { arr.length = 0; keep.forEach(x => arr.push(x)); } };
  buildOuterHouses = function () { return VIL.on ? without(OUTER_HOUSES, [6], () => origOuter.apply(this, arguments)) : origOuter.apply(this, arguments); };
  buildRing3Houses = function () { return VIL.on ? without(RING3, [6, 7, 8, 11, 14], () => origRing3.apply(this, arguments)) : origRing3.apply(this, arguments); };
  buildVillage = function () {
    if (!VIL.on) return origHamlet.apply(this, arguments);
    const st = snap(), l0 = labels.length, r = origHamlet.apply(this, arguments);
    const gone = [[20.8, 3.1, 3.6], [-10.5, 8.5, 1.2], [13, 5, 2]]; // la maison de Gaston, Gaston, le puits (place du marché)
    const hit = (x, z) => gone.some(([a, b, rr]) => Math.hypot(x - a, z - b) < rr);
    const kids = worldGroup.children.slice(st.n0);
    kids.forEach((o, k) => {
      if (!hit(o.position.x, o.position.z)) return;
      worldGroup.remove(o);
      /* la fumée de la cheminée d'une chaumière enlevée (les 3 objets suivants) */
      if (o.isGroup && o.children.length > 8) for (let j = 1; j <= 3; j++) if (kids[k + j] && !kids[k + j].isGroup) worldGroup.remove(kids[k + j]);
    });
    for (let i = colliders.length - 1; i >= st.c0; i--) if (hit(colliders[i].x, colliders[i].z)) colliders.splice(i, 1);
    for (let i = interactables.length - 1; i >= st.i0; i--) { const it = interactables[i]; if (hit(it.pos.x, it.pos.z)) interactables.splice(i, 1); }
    labels = labels.filter((L, i) => { if (i < l0) return true; let o = L.obj; while (o && o.parent && o.parent !== scene) o = o.parent; if (o === worldGroup || (L.obj && L.obj.parent)) return true; L.el.remove(); return false; });
    return r;
  };
  const origBuildBase = buildBase;
  buildBase = function () { const r = origBuildBase.apply(this, arguments); if (VIL.on) { VIL.skip = false; placeVillage(); } return r; };
  const origBW0 = buildWorld0;
  buildWorld0 = function (id) {
    /* 2.240 : visite d'une maison du village restée en mémoire (page rechargée pendant une mise à jour) : dehors, on est au village, pas chez l'autre */
    if (id === 'base' && typeof MP !== 'undefined' && MP.visit && MP.visit.village && !MP.visit.vguest) { MP.visit = null; visitSave(); }
    const g = guestVisit();
    VIL.on = id === 'base' && ((inVil() && !(typeof MP !== 'undefined' && MP.visit)) || !!(g && VIL.guest && VIL.guest.id === g)); VIL.skip = VIL.on;
    WORLDS.base.R = VIL.on ? islandR(SV()) : BASE_R;
    if (!VIL.on) { VIL.boardLbl = null; VIL.stallLbl = null; }
    try { return origBW0.apply(this, arguments); } finally { VIL.skip = false; }
  };
  /* est-on dans un lieu du village ? (sa Base, la grotte, les maisons) */
  const villagePlace = id => isBasePlace(id) && !!(guestVisit() ? VIL.guest : inVil() && !(MP && MP.visit && !MP.visit.village));
  /* en multijoueur, tous les habitants sont sur la même Base et dans la même grotte */
  const origKey = mpWorldKey;
  mpWorldKey = function () { if (W && villagePlace(worldId) && SV() && (worldId === 'base' || worldId === 'mine_base' || /^maison_/.test(worldId || ''))) return worldId + '@v' + SV().id; return origKey.apply(this, arguments); };
  /* le blason du village à côté du pseudo des habitants */
  HOOK.state.push(st => { const v = V(); if (v) st.vb = String(v.emblem || '🏘️').slice(0, 4); });
  const origLabel = mpLabel;
  mpLabel = function (Rm) { const r = origLabel.apply(this, arguments); try { const vb = Rm.p && Rm.p.vb; if (vb && Rm.label && Rm.html && Rm.label.el.innerHTML === Rm.html) Rm.label.el.innerHTML = `<span>${esc(String(vb).slice(0, 4))}</span> ` + Rm.html; } catch (e) { void e; } return r; };
  /* bouton « 🏘️ Village » en haut du panneau Multijoueur */
  const origMpPanel = mpPanel;
  mpPanel = function () { const h = origMpPanel.apply(this, arguments); return hasAccount() ? row(btn('vilmp', inVil() ? `🏘️ Village : ${esc(V().name)}` : '🏘️ Village', '', 'green')) + h : h; };
  ACTS.vilmp = () => { VIL.tab = inVil() ? 'main' : 'list'; VIL.confirm = false; openPanel('village'); load(); if (!inVil()) loadList(); };

  /* ---------- visiter une maison ---------- */
  function visit(m) {
    if (!m.house || !m.house.porte) { toast(m.pseudo === account && !guestVisit() ? 'Construis d’abord la porte de ta maison (chantier de ta Base)' : `${m.pseudo} n’a pas encore construit la porte de sa maison`, '#ff9a8b'); return; }
    VIL.ret = m.slot;
    if (m.pseudo === account && !guestVisit()) { MP.visit = null; visitSave(); }
    else { MP.visit = {host: m.id, pseudo: m.pseudo, house: JSON.parse(JSON.stringify(m.house)), village: 1, vguest: guestVisit() || undefined}; visitSave(); }
    enterMyHouse();
  }
  function guestBack() { const g = VIL.guest; return g ? {host: g.owner, pseudo: g.name, house: {}, village: 1, vguest: g.id} : null; }
  /* en sortant d'une maison visitée depuis le village, on revient devant cette maison, au village */
  const origLeave = leaveMyHouse;
  leaveMyHouse = function () {
    const mm = me(), g = guestVisit();
    if (!g && (!inVil() || (VIL.ret == null && !mm) || (MP.visit && !MP.visit.village))) return origLeave.apply(this, arguments);
    const slot = VIL.ret != null ? VIL.ret : mm ? mm.slot : 0; VIL.ret = null; MP.visit = g ? guestBack() : null; visitSave();
    const [x, z] = doorOf(slot), a = slotPos(slot)[2];
    travel('base', 'portal', 'Base', () => { player.pos.set(x + Math.sin(a) * 0.8, 0, z + Math.cos(a) * 0.8); player.rot = a; }, 'door');
  };
  /* visiteur autorisé : aller sur l'île d'un autre village */
  function goGuest(id, onFail) {
    if (!needAccount()) return;
    api('GET', `/village/${id}/guest`).then(r => {
      if (!r.ok) return onFail ? onFail(r) : fail(r);
      VIL.guest = r.data.village; MP.visit = guestBack(); visitSave(); closePanel();
      travel('base', 'dock', `🏘️ ${VIL.guest.name}`, null, 'boat');
    }).catch(net);
  }

  /* 2.239 : invité par un habitant d'un village : on va sur l'île du village (pas sur une Base ordinaire) */
  window.vilInviteGo = iv => {
    if (!iv || !iv.village || !hasAccount()) return false;
    const mine = V() && V().id === iv.village;
    if (mine) { closePanel(); go(); return true; }
    closePanel();
    goGuest(iv.village, () => { // pas d'autorisation pour ce village : on visite seulement sa maison
      MP.visit = {host: iv.host, pseudo: iv.pseudo, house: iv.house || {}}; visitSave();
      toast(`Il te faut l’autorisation d’un habitant pour aller sur l’île du village de ${iv.pseudo} : tu visites seulement sa maison`, '#ff9a8b');
      travel('base', 'portal', `Base de ${iv.pseudo}`, () => { player.pos.set(0, 0, 4); player.rot = Math.PI; });
    });
    return true;
  };
  /* ---------- session multijoueur du village ---------- */
  function sessionCheck() {
    if (typeof MP === 'undefined' || !MP.on || !hasAccount() || VIL.sessBusy) return;
    const want = villagePlace(worldId) && SV() ? SV().id : 0;
    if (want === VIL.sess) return;
    VIL.sessBusy = true;
    const keep = MP.visit;
    api('POST', want ? '/mp/village' : '/mp/village/back', want ? {village: want} : {}).then(r => {
      if (!r.ok) { VIL.sess = want; if (want) fail(r); return; }
      VIL.sess = want; mpAfterSwitch(r.data, {quiet: true}); MP.visit = keep; visitSave(); // 2.239 : sans tout reconstruire (avant, un visiteur se retrouvait sur une Base ordinaire)
      toast(want ? `🏘️ Session du village « ${SV().name} » : tu retrouves les habitants présents` : 'Tu retrouves ta session d’avant', '#c9bfff');
    }).catch(() => {}).finally(() => { VIL.sessBusy = false; });
  }

  /* ---------- événements spéciaux sur l'île du village ----------
     Chaque village a ses événements, les mêmes pour tous ses habitants : à certaines heures, pendant 15 minutes,
     une pluie d'étoiles (à ramasser), une chasse au trésor (5 coffres cachés) ou une fête (+50 % d'argent et d'expérience). */
  const EV_TYPES = {etoiles: ['🌟 Pluie d’étoiles', 'Des étoiles tombent sur le village : ramasse-les en marchant dessus !'],
    tresor: ['🗝️ Chasse au trésor', '5 coffres sont cachés dans le village : trouve-les et ouvre-les (E) !'],
    fete: ['🎉 Fête au village', '+50 % d’argent et d’expérience pour tout le monde dans le village !']};
  const H_MS = 3600000;
  function eventAt(ms, v) {
    if (!v) return null;
    const h = Math.floor(ms / H_MS), x = strHash(`vev:${v.id}:${h}`);
    if (x % 3) return null;
    const start = h * H_MS + 30 * 60000;
    return {type: ['etoiles', 'tresor', 'fete'][Math.floor(x / 3) % 3], start, end: start + 15 * 60000, h};
  }
  function curEvent() { const v = SV(), now = Date.now(), e = eventAt(now, v); return e && now >= e.start && now < e.end ? e : null; }
  function nextEvent() { const v = SV(); if (!v) return null; const now = Date.now(); for (let k = 0; k < 48; k++) { const e = eventAt(now + k * H_MS, v); if (e && e.end > now) return e; } return null; }
  const vilMult = () => (VIL.on && worldId === 'base' && curEvent() && curEvent().type === 'fete' ? 1.5 : 1) * (inVil() ? 1 + (vLevel(V().xp) - 1) * 0.01 : 1);
  HOOK.gold.push(vilMult);
  HOOK.xp.push(vilMult);
  const evKey = e => `${SV() ? SV().id : 0}:${e.h}`;
  function evGot(i) { const e = curEvent(); if (!e) return; const k = evKey(e); if (!S.vilEv || S.vilEv.k !== k) S.vilEv = {k, got: []}; S.vilEv.got.push(i); }
  function eventProps() {
    VIL.stars = []; const R = WORLDS.base.R, e = curEvent(); VIL.ev = e ? evKey(e) : null; if (!e) return;
    const rnd = rng(strHash('vevp:' + evKey(e))), got = (S.vilEv && S.vilEv.k === evKey(e)) ? S.vilEv.got : [];
    if (e.type === 'etoiles') for (let i = 0; i < 25; i++) {
      const a = rnd() * Math.PI * 2, d = 12 + rnd() * (R - 22), x = Math.cos(a) * d, z = Math.sin(a) * d; if (got.includes(i)) continue;
      const s = glowSprite(0xffe27a, 1.4); s.position.set(x, 1, z); worldGroup.add(s); VIL.stars.push({i, x, z, s});
    }
    if (e.type === 'tresor') for (let i = 0; i < 5; i++) {
      const a = rnd() * Math.PI * 2, d = 15 + rnd() * (R - 26), x = Math.cos(a) * d, z = Math.sin(a) * d; if (got.includes(i)) continue;
      const g = new THREE.Group(); g.position.set(x, 0, z); worldGroup.add(g);
      const box = B(1, 0.7, 0.7, 0x8b5a2b); box.position.y = 0.35; g.add(box); const lid = B(1.05, 0.25, 0.75, 0xffc933); lid.position.y = 0.8; g.add(lid);
      const it = {pos: new THREE.Vector3(x, 0, z), r: 2, label: 'Ouvrir le coffre du village (E)', action: () => {
        const k = interactables.indexOf(it); if (k >= 0) interactables.splice(k, 1); worldGroup.remove(g); evGot(i);
        const gold = 300 + 40 * (S.level || 1); S.gold += gold; S.inv.potion = (S.inv.potion || 0) + 1; refreshHud(true); renderHotbar(); persist(); sfx('chest', 0.4); toast(`🗝️ Coffre du village : +${fmt(gold)} $ et 1 potion`, '#ffc933'); }};
      interactables.push(it);
    }
  }
  function evTick() {
    if (!VIL.on || worldId !== 'base') return;
    const e = curEvent(), k = e ? evKey(e) : null;
    if (k !== VIL.ev) { VIL.stars.forEach(s => worldGroup.remove(s.s)); eventProps(); if (e) { sfx('level', 0.4); toast(`${EV_TYPES[e.type][0]} : ${EV_TYPES[e.type][1]}`, '#ffe27a'); } }
    for (let n = VIL.stars.length - 1; n >= 0; n--) {
      const s = VIL.stars[n]; s.s.position.y = 1 + Math.sin(performance.now() / 300 + s.i) * 0.3;
      if (Math.hypot(player.pos.x - s.x, player.pos.z - s.z) < 1.6) { worldGroup.remove(s.s); VIL.stars.splice(n, 1); evGot(s.i); const gold = 40 + 6 * (S.level || 1); S.gold += gold; refreshHud(true); sfx('coin', 0.3); toast(`🌟 +${fmt(gold)} $`, '#ffe27a'); }
    }
  }

  /* ---------- serveur ---------- */
  function set(d) {
    VIL.data = d || null;
    (d && d.invites || []).forEach(iv => { if (!VIL.seen.has(iv.id)) { VIL.seen.add(iv.id); toast(`🏘️ ${iv.by} t’invite dans son village « ${iv.name} » : /village`, '#c9bfff'); } });
    const mm = me(), v = V();
    if (mm && S && S.house) { const j = JSON.stringify(S.house); if (j !== JSON.stringify(mm.house) && j !== VIL.sentHouse) { VIL.sentHouse = j; api('POST', '/village/house', {house: S.house}).catch(() => {}); } }
    /* demandes pour rejoindre le village (chef et adjoints) */
    (v && v.moves || []).forEach(q => { const k = 'm' + q.id + ':' + q.to; if (!VIL.reqSeen.has(k)) { VIL.reqSeen.add(k); toast(`🏘️ ${q.pseudo} veut déplacer sa maison sur le terrain n°${q.to + 1} : accepte ou refuse dans /village`, '#c9bfff'); } });
    (v && v.requests || []).forEach(q => { if (!VIL.reqSeen.has(q.id)) { VIL.reqSeen.add(q.id); toast(`🏘️ ${q.pseudo} demande à rejoindre ton village : accepte ou refuse dans /village`, '#c9bfff'); } });
    /* messages du tchat du village arrivés depuis la dernière fois */
    if (v && v.chat && v.chat.length) {
      const last = v.chat[v.chat.length - 1].id;
      if (VIL.chatSeen && last > VIL.chatSeen) v.chat.filter(c => c.id > VIL.chatSeen && c.pseudo !== account).slice(-3).forEach(c => toast(`💬 Village · ${c.pseudo} : ${c.text} (/village)`, '#c9bfff'));
      VIL.chatSeen = last;
    }
    if (!guestVisit()) stallLabels();
    refresh();
  }
  function load(after) {
    if (!hasAccount()) return;
    api('GET', '/village').then(r => {
      if (r.ok) { set(r.data); if (after) after(); return; }
      if (panelOpen === 'village' && !VIL.data) { VIL.data = {village: null, invites: [], max: MAX, allowed: [], earned: 0, err: apiError(r.data) || 'erreur du serveur'}; refresh(); }
    }).catch(() => { if (panelOpen === 'village' && !VIL.data) { VIL.data = {village: null, invites: [], max: MAX, allowed: [], earned: 0, err: 'pas de connexion au serveur'}; refresh(); } });
  }
  function loadList() {
    if (!hasAccount()) return;
    api('GET', '/villages').then(r => { if (r.ok) { VIL.list = r.data.villages || []; refresh(); } }).catch(() => {});
  }
  /* le village affiché (le sien, ou celui qu'on visite) */
  function reloadShown() {
    const g = guestVisit();
    if (!g) return load();
    api('GET', `/village/${g}/guest`).then(r => { if (r.ok) { VIL.guest = r.data.village; stallLabels(); refresh(); } }).catch(() => {});
  }
  function act(method, url, body, ok, undo) {
    if (VIL.busy || !needAccount()) { if (undo) undo(); return; } VIL.busy = true;
    api(method, url, body).then(r => {
      if (!r.ok) { if (undo) undo(); fail(r); if (r.data && 'village' in r.data && 'invites' in r.data) set(r.data); return; }
      if (r.data && 'village' in r.data && 'invites' in r.data) set(r.data);
      if (ok) ok(r.data);
    }).catch(() => { if (undo) undo(); net(); }).finally(() => { VIL.busy = false; refresh(); });
  }
  function loadFriends() {
    if (!hasAccount()) return;
    api('GET', '/mp/friends').then(r => { if (r.ok) { VIL.friends = r.data.friends || []; refresh(); } }).catch(() => {});
  }
  function go() {
    if (!needAccount()) return;
    load(() => {
      if (!V()) { toast('Crée ou rejoins d’abord un village (/village)', '#ff9a8b'); return; }
      closePanel(); if (MP && MP.visit) { MP.visit = null; visitSave(); }
      const [x, z] = doorOf((me() || {slot: 0}).slot);
      travel('base', 'portal', `🏘️ ${V().name}`, () => { player.pos.set(x * 0.95, 0, z * 0.95); }, 'portal');
    });
  }

  /* ---------- fenêtre du village ---------- */
  const TABS = [['main', '🏘️ Village'], ['people', '👥 Habitants'], ['chat', '💬 Tchat'], ['bank', '🏦 Coffre'], ['notes', '⭐ Notes'], ['best', '🏆 Meilleurs'], ['book', '📖 Livre d’or']];
  function tabsHtml() { return row(TABS.map(([k, t]) => btn('viltab', t, ` data-k="${k}"`, VIL.tab === k ? 'green' : 'alt')).join('')); }
  function listHtml(d) {
    let h = item('Les villages', `Demande à rejoindre un village : son chef (ou un adjoint) reçoit ta demande et l’accepte ou la refuse. ${MAX} habitants au plus par village.`);
    if (VIL.list == null) return h + item('Chargement…', 'Un instant.');
    h += VIL.list.map(v => `<div class="item"><b>${esc(v.emblem)} ${esc(v.name)} · niveau ${v.level}</b><small>chef : ${esc(v.chef)} · ${v.members} / ${MAX} habitants</small>${row(v.asked ? '<small>✅ Demande envoyée</small>' : v.members >= MAX ? '<small>Complet</small>' : btn('vilask2', '🙋 Demander à rejoindre', ` data-v="${v.id}"`, 'green'))}</div>`).join('') || item('Aucun village', 'Il n’y a pas encore de village : fonde le premier !');
    return h + row(btn('viltab', '🏘️ Fonder un village', ' data-k="main"', 'alt'));
  }
  function mainHtml(d, v) {
    let h = '';
    if (!v) {
      h += item('Comment ça marche ?', `Un village, c’est ta Base partagée avec tes amis (${MAX} habitants au plus) : l’île grandit avec eux. Les 6 premières maisons sont à côté de celles des PNJ, les suivantes font le tour de l’île. La grotte, la forge, le marché et les maisons des PNJ sont à tout le monde. En arrivant, tu rejoins la session du village. Tu peux quitter le village à tout moment.`);
      (d.invites || []).forEach(iv => { h += `<div class="item"><b>📩 ${esc(iv.by)} t’invite dans « ${esc(iv.name)} »</b>${row(btn('vilaccept', '✅ Rejoindre', ` data-v="${iv.id}"`, 'green') + btn('vildecline', '❌ Refuser', ` data-v="${iv.id}"`, 'red'))}</div>`; });
      h += row(btn('viltab', '🔎 Voir les villages et demander à rejoindre', ' data-k="list"', 'green'));
      h += allowedHtml(d);
      return h + `<div class="item"><b>🏘️ Fonder un village</b><div class="field"><label for="vilName">Nom du village (2 à 32 lettres)</label><input id="vilName" maxlength="32"></div>${btn('vilcreate', 'Fonder le village', ' style="align-self:flex-start"', 'green')}</div>`;
    }
    const lv = vLevel(v.xp), w = v.week || {kills: 0, target: 500, gold: 0, claimed: false}, cur = curEvent(), e = cur || nextEvent();
    h += `<div class="item"><b>${esc(v.emblem || '🏘️')} ${esc(v.name)} · niveau ${lv}</b><small>${v.members.length} / ${MAX} habitants · bonus de niveau : +${lv - 1} % d’argent et d’expérience partout</small>${bar(lv >= 30 ? 100 : 100 * (v.xp - lvlXp(lv)) / (lvlXp(lv + 1) - lvlXp(lv)), '#7b6cff')}</div>`;
    h += row(btn('vilgo', villagePlace(worldId) && !guestVisit() ? '🏘️ Tu es au village' : '🏘️ Aller sur l’île du village', '', 'green'));
    if ((v.moves || []).length) h += `<div class="item"><b>🏠 Déménagements demandés</b>${v.moves.map(q => `<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:3px 0"><span>${esc(q.pseudo)} : terrain n°${q.from + 1} → n°${q.to + 1} (${dirOf(q.to)})</span>${btn('vilmoveans', '✅ Accepter', ` data-u="${q.id}" data-ok="1"`, 'green')}${btn('vilmoveans', '❌ Refuser', ` data-u="${q.id}" data-ok="0"`, 'red')}</div>`).join('')}</div>`;
    {
      const mm = me(), chef = mm && v.owner === mm.id, fs = freeSlots(v).slice(0, 24);
      h += `<div class="item"><b>🏠 Ta maison : terrain n°${mm ? mm.slot + 1 : '?'}${mm ? ` (${dirOf(mm.slot)})` : ''}</b><small>${chef ? 'Choisis un terrain libre pour y déplacer ta maison.' : 'Pour changer de place, choisis un terrain libre : le chef doit accepter.'} Tu peux aussi aller sur un terrain libre de l’île et appuyer sur E.</small>`
        + (v.want != null ? `<small>⏳ Demande pour le terrain n°${v.want + 1} : en attente du chef.</small>${row(btn('vilmovecancel', 'Annuler la demande', '', 'red'))}` : '')
        + row(fs.map(i => btn('vilmovepick', `n°${i + 1} · ${dirOf(i)}${isNear(i) ? __t(' · 🏡 PNJ') : ''}`, ` data-s="${i}"`, 'alt')).join('')) + '</div>';
    }
    if ((v.requests || []).length) h += `<div class="item"><b>🙋 Demandes pour rejoindre le village</b>${v.requests.map(q => `<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:3px 0"><span>${esc(q.pseudo)}</span>${btn('vilans', '✅ Accepter', ` data-u="${q.id}" data-ok="1"`, 'green')}${btn('vilans', '❌ Refuser', ` data-u="${q.id}" data-ok="0"`, 'red')}</div>`).join('')}</div>`;
    h += `<div class="item"><b>🎯 Défi de la semaine : ${fmt(w.kills)} / ${fmt(w.target)} monstres</b><small>Tous les monstres battus par les habitants comptent. S’il est réussi, chaque habitant récupère ${fmt(w.gold)} $.</small>${bar(100 * w.kills / w.target, '#2ecc71')}`
      + (w.claimed ? '<small>✅ Récompense récupérée cette semaine.</small>' : w.kills >= w.target ? row(btn('vilclaim', `🎁 Récupérer ${fmt(w.gold)} $`, '', 'green')) : '') + '</div>';
    if (e) h += item(cur ? `${EV_TYPES[e.type][0]} : en ce moment !` : `Prochain événement : ${EV_TYPES[e.type][0]}`, cur ? EV_TYPES[e.type][1] : `${new Date(e.start).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})} (15 minutes) · ${EV_TYPES[e.type][1]}`);
    if (d.earned > 0) h += `<div class="item"><b>🛒 Tes ventes au marché : ${fmt(d.earned)} $</b>${row(btn('vilcollect', 'Récupérer', '', 'green'))}</div>`;
    (d.invites || []).forEach(iv => { h += `<div class="item"><b>📩 ${esc(iv.by)} t’invite dans « ${esc(iv.name)} »</b><small>Quitte d’abord ton village pour le rejoindre.</small>${row(btn('vildecline', '❌ Refuser', ` data-v="${iv.id}"`, 'red'))}</div>`; });
    h += allowedHtml(d);
    if (lead()) h += `<div class="item"><b>🚩 Blason du village</b><small>Il flotte sur la place des tableaux, derrière la forge, et s’affiche à côté du pseudo des habitants.</small>${row(EMBLEMS.map(x => btn('vilemb', x, ` data-e="${x}"`, x === v.emblem ? 'green' : 'alt')).join(''))}${row(COLORS.map(c => `<button class="btn" data-act="vilcol" data-c="${c}" style="background:${c};min-width:34px">${c === v.color ? '✓' : '&nbsp;'}</button>`).join(''))}</div>`;
    h += VIL.confirm ? `<div class="item"><b>Quitter « ${esc(v.name)} » ?</b><small>Tes notes partent avec toi, et ton stand du marché ferme (tes objets te reviennent). Ta Base redevient la tienne seule.</small>${row(btn('villeave', 'Oui, quitter le village', '', 'red') + btn('vilnoleave', 'Non, rester', '', 'alt'))}</div>` : row(btn('vilask', '🚪 Quitter le village', '', 'red'));
    return h;
  }
  function allowedHtml(d) {
    const own = V() ? V().id : 0, list = (d.allowed || []).filter(a => a.id !== own);
    return list.length ? `<div class="item"><b>🎟️ Villages où tu peux aller</b>${row(list.map(a => btn('vilguest', `⛵ ${esc(a.name)}${a.permanent ? '' : ' (24 h)'}`, ` data-v="${a.id}"`, 'alt')).join(''))}</div>` : '';
  }
  function peopleHtml(v) {
    const meId = (me() || {}).id, chefMe = v.owner === meId;
    let h = `<div class="item"><b>👥 Habitants (${v.members.length} / ${MAX})</b>`;
    v.members.forEach(m => {
      const chef = m.id === v.owner, isMe = m.pseudo === account;
      let b = '';
      if (!isMe && chefMe && !chef) b += btn('vilrole', m.adjoint ? 'Retirer adjoint' : 'Nommer adjoint', ` data-u="${m.id}" data-a="${m.adjoint ? 0 : 1}"`, 'alt');
      if (!isMe && lead() && !chef && !(m.adjoint && !chefMe)) b += btn('vilkick', 'Renvoyer', ` data-u="${m.id}"`, 'red');
      h += `<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:3px 0"><span>${esc(m.pseudo)} · <small>${chef ? '👑 chef' : m.adjoint ? '⭐ adjoint' : 'habitant'}</small></span>${b}</div>`;
    });
    h += '</div>';
    if (v.pending.length) h += item('Invitations en attente', v.pending.map(esc).join(', '));
    if (!lead()) return h + item('Inviter et autoriser', 'Seuls le chef et ses adjoints invitent des amis, acceptent les demandes et autorisent des visiteurs.');
    if (v.members.length < MAX) {
      const inV = new Set(v.members.map(m => m.pseudo).concat(v.pending)), fr = (VIL.friends || []).filter(f => !inV.has(f.pseudo));
      h += `<div class="item"><b>➕ Inviter un ami</b>` + (VIL.friends == null ? '<small>Chargement de tes amis…</small>' : fr.length ? row(fr.map(f => btn('vilinvite', '📩 ' + esc(f.pseudo), ` data-u="${f.user}"`, 'alt')).join('')) : '<small>Tous tes amis sont déjà invités, ou tu n’as pas encore d’amis (Multijoueur → Amis).</small>') + '</div>';
    }
    h += `<div class="item"><b>🎟️ Autoriser un visiteur</b><small>Un joueur qui n’habite pas le village a besoin d’une autorisation pour venir sur l’île : pour une visite (24 heures) ou permanente.</small><div class="field"><label for="vilPass">Pseudo du joueur</label><input id="vilPass" maxlength="32"></div>${row(btn('vilpass', '🎟️ Pour une visite (24 h)', ' data-p="0"', 'alt') + btn('vilpass', '♾️ Permanente', ' data-p="1"', 'green'))}`
      + (v.passes.length ? '<small>' + v.passes.map(p => `${esc(p.pseudo)} · ${p.permanent ? 'permanente' : `jusqu’à ${new Date(p.until).toLocaleString([], {weekday: 'short', hour: '2-digit', minute: '2-digit'})}`}`).join('<br>') + '</small>' + row(v.passes.map(p => btn('vilunpass', `❌ ${esc(p.pseudo)}`, ` data-p="${esc(p.pseudo)}"`, 'red')).join('')) : '') + '</div>';
    return h;
  }
  function chatHtml(v) {
    return `<div class="item"><b>💬 Tchat du village</b><small>Seuls les habitants le lisent, même loin du village.</small><div style="max-height:220px;overflow:auto;display:flex;flex-direction:column;gap:2px">${(v.chat || []).map(c => `<small><b>${esc(c.pseudo)}</b> : ${esc(c.text)}</small>`).join('') || '<small>Pas encore de message.</small>'}</div>`
      + `<div class="row" style="gap:6px;margin-top:6px"><input id="vilChat" maxlength="300" style="flex:1" placeholder="Ton message">${btn('vilsay', 'Envoyer', '', 'green')}</div></div>`;
  }
  function bankHtml(v) {
    const b = v.bank || {gold: 0, items: []};
    let h = `<div class="item"><b>🏦 Coffre commun : ${fmt(b.gold)} $</b><small>Tout le monde dépose ; le chef et ses adjoints retirent (pour aider un habitant, par exemple).</small>`;
    h += b.items.length ? '<small>' + b.items.map((it, i) => `${esc(mkName(it.kind, it.key, it.level))} × ${it.qty}` + (lead() ? ` ${btn('vilwd', 'Retirer 1', ` data-i="${i}" data-q="1"`, 'alt')} ${btn('vilwd', 'Tout', ` data-i="${i}" data-q="${it.qty}"`, 'alt')}` : '')).join('<br>') + '</small>' : '<small>Pas encore d’objets.</small>';
    h += `<div class="row" style="gap:6px;margin-top:6px;align-items:center"><input id="vilGold" type="number" min="0" style="width:120px" placeholder="Argent">${btn('vildepg', '⬇️ Déposer', '', 'green')}${lead() ? btn('vilwdg', '⬆️ Retirer', '', 'alt') : ''}</div></div>`;
    const sell = mkSellable().filter(x => x.kind !== 'mount' && x.kind !== 'pet').slice(0, 30);
    h += `<div class="item"><b>⬇️ Déposer un objet</b>${sell.length ? row(sell.map(x => btn('vildepi', `${esc(mkName(x.kind, x.key, x.lvl))} (${x.have})`, ` data-k="${x.kind}" data-key="${esc(x.key)}" data-l="${x.lvl}"`, 'alt')).join('')) : '<small>Rien à déposer.</small>'}<small>Chaque clic dépose 1 exemplaire.</small></div>`;
    return h;
  }
  function notesHtml(v) {
    let h = item('Note les maisons des autres', 'Visite leurs maisons, puis donne à chacune de 1 à 5 étoiles. Tu peux changer ta note quand tu veux.');
    v.members.slice().sort((a, b) => (b.stars || 0) - (a.stars || 0)).forEach((m, i) => {
      const mine = m.pseudo === account;
      h += `<div class="item"><b>${i + 1}. ${esc(m.house && m.house.style && m.house.style.name ? m.house.style.name : `Maison de ${m.pseudo}`)}</b><small>${esc(m.pseudo)} · ${starsTxt(m.stars)} (${m.votes} ${m.votes > 1 ? 'votes' : 'vote'})</small>`
        + (mine ? '<small>C’est ta maison : tu ne peux pas la noter.</small>' : row([1, 2, 3, 4, 5].map(n => btn('vilrate', (m.mine && n <= m.mine ? '★' : '☆') + ' ' + n, ` data-u="${m.id}" data-n="${n}"`, m.mine === n ? 'green' : 'alt')).join(''))) + '</div>';
    });
    return h;
  }
  function bestHtml() {
    const B0 = VIL.board;
    if (!B0) return item('Chargement…', 'Un instant.');
    return BOARDS.map(([k, t]) => item(t, (B0[k] || []).map((r, i) => `${i + 1}. ${esc(r.pseudo)} — ${fmt(r.value)}`).join('<br>') || '—')).join('');
  }
  function bookHtml(v, guest) {
    let h = `<div class="item"><b>📖 Livre d’or de « ${esc(v.name)} »</b><small>Les visiteurs y laissent un petit mot pour les habitants.</small><div style="max-height:220px;overflow:auto;display:flex;flex-direction:column;gap:2px">${(v.book || []).map(c => `<small><b>${esc(c.pseudo)}</b> : ${esc(c.text)}</small>`).join('') || '<small>Pas encore de mot.</small>'}</div>`;
    if (guest) h += `<div class="row" style="gap:6px;margin-top:6px"><input id="vilBook" maxlength="300" style="flex:1" placeholder="Ton petit mot">${btn('vilbook', 'Écrire', '', 'green')}</div>`;
    return h + '</div>';
  }
  PANELS.village = {
    title: () => '🏘️ Village entre amis',
    html: () => {
      try { return villageHtml(); } catch (e) {
        console.warn('village', e);
        return item('Le village n’a pas pu s’afficher', `Réessaie dans un instant. Si ça continue, envoie ce message : ${esc(String(e && e.message || e)).slice(0, 160)}`) + row(btn('vilretry', '🔄 Réessayer', '', 'green'));
      }
    }
  };
  ACTS.vilretry = () => { VIL.data = null; renderPanel(); load(); loadList(); };
  function villageHtml() {
    {
      if (!hasAccount()) return item('Il faut un compte', 'Les villages marchent avec un compte en ligne.');
      const d = VIL.data;
      if (!d) return item('Chargement…', 'Un instant.');
      const g = guestVisit() && VIL.guest;
      if (g) {
        if (VIL.tab === 'best') return item(`${esc(g.emblem)} ${esc(g.name)}`, 'Tu es en visite.') + bestHtml();
        return item(`${esc(g.emblem)} ${esc(g.name)} · niveau ${g.level}`, `Tu es en visite sur l’île de ce village (${g.members.length} habitants). Entre dans leurs maisons (E devant la porte), achète au marché et laisse un mot dans le livre d’or. Le bateau du port te ramène chez toi.`) + bookHtml(g, true);
      }
      const v = d.village;
      if (d.err) return item('Le village n’a pas pu se charger', `Réessaie dans un instant (${esc(d.err)}).`) + row(btn('vilretry', '🔄 Réessayer', '', 'green'));
      if (!v) return VIL.tab === 'list' ? listHtml(d) : mainHtml(d, v);
      const h = tabsHtml();
      if (VIL.tab === 'people') return h + peopleHtml(v);
      if (VIL.tab === 'chat') return h + chatHtml(v);
      if (VIL.tab === 'bank') return h + bankHtml(v);
      if (VIL.tab === 'notes') return h + notesHtml(v);
      if (VIL.tab === 'best') return h + bestHtml();
      if (VIL.tab === 'book') return h + bookHtml(v, false);
      return h + mainHtml(d, v);
    }
  }
  ACTS.viltab = b => { VIL.tab = b.dataset.k; VIL.confirm = false; if (VIL.tab === 'people') loadFriends(); if (VIL.tab === 'best') loadBoard(); if (VIL.tab === 'list') loadList(); renderPanel(); };
  ACTS.vilgo = () => go();
  ACTS.vilguest = b => goGuest(+b.dataset.v);
  ACTS.vilask2 = b => act('POST', '/village/ask', {village: +b.dataset.v}, () => { toast('🙋 Demande envoyée au chef du village', '#7ee0a1'); loadList(); });
  ACTS.vilans = b => act('POST', '/village/answer', {user: +b.dataset.u, ok: b.dataset.ok === '1'}, () => toast(b.dataset.ok === '1' ? '✅ Nouvel habitant accepté' : 'Demande refusée', '#7ee0a1'));
  ACTS.vilcreate = () => { const el = document.getElementById('vilName'), name = el ? el.value.trim() : ''; if (name.length < 2) { toast('Donne un nom à ton village (2 lettres au moins)', '#ff9a8b'); return; } act('POST', '/village', {name}, d => { toast(`🏘️ Village « ${d.village.name} » fondé ! Invite tes amis.`, '#7ee0a1'); sfx('item', 0.4); loadFriends(); }); };
  ACTS.vilinvite = b => act('POST', '/village/invite', {user: +b.dataset.u}, () => toast('📩 Invitation envoyée', '#7ee0a1'));
  ACTS.vilaccept = b => act('POST', '/village/accept', {village: +b.dataset.v}, d => { VIL.tab = 'main'; toast(`🏘️ Bienvenue au village « ${d.village.name} » !`, '#7ee0a1'); sfx('item', 0.4); });
  ACTS.vildecline = b => act('POST', '/village/decline', {village: +b.dataset.v});
  ACTS.vilask = () => { VIL.confirm = true; renderPanel(); };
  ACTS.vilnoleave = () => { VIL.confirm = false; renderPanel(); };
  ACTS.villeave = () => act('POST', '/village/leave', {}, d => {
    VIL.confirm = false; giveAll(d.items); if (d.gold > 0) { S.gold += d.gold; refreshHud(true); } persist();
    toast('Tu as quitté le village', '#c9bfff'); VIL.ret = null; if (isBasePlace(worldId)) travel('base', 'portal', 'Retour à ta Base', null, 'portal');
  });
  ACTS.vilrate = b => act('POST', '/village/rate', {user: +b.dataset.u, stars: +b.dataset.n}, () => { toast(`⭐ Note donnée : ${b.dataset.n} / 5`, '#ffc933'); sfx('click', 0.3); });
  ACTS.vilrole = b => act('POST', '/village/role', {user: +b.dataset.u, adjoint: b.dataset.a === '1'});
  ACTS.vilkick = b => act('POST', '/village/kick', {user: +b.dataset.u}, () => toast('Habitant renvoyé du village', '#c9bfff'));
  ACTS.vilpass = b => { const el = document.getElementById('vilPass'), p = el ? el.value.trim() : ''; if (!p) { toast('Écris le pseudo du joueur', '#ff9a8b'); return; } act('POST', '/village/pass', {pseudo: p, permanent: b.dataset.p === '1'}, () => toast(`🎟️ ${p} peut venir sur l’île du village`, '#7ee0a1')); };
  ACTS.vilunpass = b => act('POST', '/village/unpass', {pseudo: b.dataset.p});
  ACTS.vilsay = () => { const el = document.getElementById('vilChat'), t = el ? el.value.trim() : ''; if (t) act('POST', '/village/chat', {text: t}); };
  ACTS.vilbook = () => { const el = document.getElementById('vilBook'), t = el ? el.value.trim() : ''; if (t) act('POST', '/village/chat', {text: t, village: guestVisit()}, d => { if (VIL.guest && d.book) VIL.guest.book = d.book; toast('📖 Merci pour ton mot !', '#7ee0a1'); }); };
  ACTS.vilemb = b => act('POST', '/village/emblem', {emblem: b.dataset.e, color: V().color || '#7b6cff'});
  ACTS.vilcol = b => act('POST', '/village/emblem', {emblem: V().emblem || '🏘️', color: b.dataset.c});
  ACTS.vilclaim = () => act('POST', '/village/claim', {}, d => { S.gold += d.gold; refreshHud(true); persist(); sfx('chest', 0.4); toast(`🎯 Défi de la semaine réussi : +${fmt(d.gold)} $`, '#ffc933'); });
  ACTS.vilcollect = () => act('POST', '/village/collect', {}, d => { S.gold += d.gold; VIL.sold += d.gold; refreshHud(true); persist(); sfx('coin', 0.4); toast(`🛒 Ventes du marché : +${fmt(d.gold)} $`, '#ffc933'); });
  ACTS.vildepg = () => {
    const el = document.getElementById('vilGold'), g = Math.floor(+(el && el.value) || 0); if (g <= 0) return;
    if (S.gold < g) { toast(`Tu n’as que ${fmt(S.gold)} $`, '#ff9a8b'); return; }
    S.gold -= g; refreshHud(true); persist();
    act('POST', '/village/deposit', {gold: g, items: []}, () => toast(`🏦 ${fmt(g)} $ déposés au coffre commun`, '#7ee0a1'), () => { S.gold += g; refreshHud(true); persist(); });
  };
  ACTS.vilwdg = () => { const el = document.getElementById('vilGold'), g = Math.floor(+(el && el.value) || 0); if (g > 0) act('POST', '/village/withdraw', {gold: g, idx: null, qty: 0}, d => { S.gold += d.gold; refreshHud(true); persist(); toast(`🏦 ${fmt(d.gold)} $ retirés du coffre commun`, '#7ee0a1'); }); };
  ACTS.vildepi = b => {
    const k = b.dataset.k, key = b.dataset.key, l = +b.dataset.l; if (!mkTake(k, key, l, 1)) return; persist();
    act('POST', '/village/deposit', {gold: 0, items: [{kind: k, key, level: l, qty: 1}]}, () => toast('🏦 Déposé au coffre commun', '#7ee0a1'), () => { mkGive(k, key, l, 1); persist(); });
  };
  ACTS.vilwd = b => act('POST', '/village/withdraw', {gold: 0, idx: +b.dataset.i, qty: +b.dataset.q}, d => { giveAll(d.items); persist(); toast('🏦 Retiré du coffre commun', '#7ee0a1'); });

  /* ---------- fenêtre d'un stand du marché ---------- */
  PANELS.vilstall = {
    title: () => `🛒 Stand ${VIL.stall + 1} du marché`,
    html: () => {
      if (!hasAccount()) return item('Il faut un compte', 'Les villages marchent avec un compte en ligne.');
      const s = stallOf(VIL.stall), v = SV();
      if (!v) return item('Chargement…', 'Un instant.');
      if (s) {
        const mine = s.pseudo === account && !guestVisit();
        let h = item(`Stand de ${esc(s.pseudo)}`, mine ? 'Le marchand vend tes objets même quand tu n’es pas là. Récupère tes ventes dans /village.' : `Le marchand vend les objets de ${esc(s.pseudo)}. Tu as ${fmt(S.gold)} $.`);
        s.items.forEach((it, i) => { h += `<div class="item"><b>${esc(mkName(it.kind, it.key, it.level))} × ${it.qty}</b><small>${fmt(it.price)} $ l’unité</small>${mine ? '' : row(btn('vilbuy', 'Acheter 1', ` data-i="${i}" data-q="1"`, S.gold >= it.price ? 'green' : 'alt') + (it.qty > 1 ? btn('vilbuy', `Tout (${fmt(it.price * it.qty)} $)`, ` data-i="${i}" data-q="${it.qty}"`, S.gold >= it.price * it.qty ? 'green' : 'alt') : ''))}</div>`; });
        return h + (mine ? row(btn('vilclose', '📦 Reprendre mes objets (fermer le stand)', '', 'red')) : '');
      }
      if (guestVisit() || !inVil()) return item('Stand libre', 'Seuls les habitants du village peuvent y mettre des objets en vente.');
      if ((v.stalls || []).some(x => x.pseudo === account)) return item('Stand libre', 'Tu as déjà un stand au marché (un par habitant).');
      const list = mkSellable().slice(0, 40); VIL.sellList = list;
      let h = item('Stand libre', 'Confie jusqu’à 6 objets au marchand, avec leur prix à l’unité. Il les vend même quand tu n’es pas là, jusqu’à ce que tout soit vendu ou que tu les reprennes.');
      h += list.map((x, i) => `<div class="item" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><label style="flex:1;min-width:140px"><input type="checkbox" class="vilSel" data-i="${i}"> ${esc(mkName(x.kind, x.key, x.lvl))} (${x.have})</label><input class="vilQty" data-i="${i}" type="number" min="1" max="${x.have}" value="1" style="width:60px"><input class="vilPrice" data-i="${i}" type="number" min="1" value="100" style="width:90px"> $</div>`).join('') || item('Rien à vendre', 'Tu n’as pas d’objets à vendre.');
      return h + row(btn('vilopen', '🛒 Ouvrir mon stand', '', 'green'));
    }
  };
  ACTS.vilopen = () => {
    const list = VIL.sellList || [], items = [];
    document.querySelectorAll('.vilSel').forEach(c => {
      if (!c.checked || items.length >= 6) return; const i = +c.dataset.i, x = list[i]; if (!x) return;
      const q = Math.max(1, Math.min(x.have, Math.floor(+document.querySelector(`.vilQty[data-i="${i}"]`).value || 1))), p = Math.max(1, Math.floor(+document.querySelector(`.vilPrice[data-i="${i}"]`).value || 1));
      items.push({kind: x.kind, key: x.key, level: x.lvl, qty: q, price: p});
    });
    if (!items.length) { toast('Coche au moins un objet', '#ff9a8b'); return; }
    const taken = items.filter(it => mkTake(it.kind, it.key, it.level, it.qty));
    if (taken.length !== items.length) { giveAll(taken); toast('Tu n’as plus ces objets', '#ff9a8b'); return; }
    persist();
    act('POST', '/village/stall', {slot: VIL.stall, items}, () => { sfx('item', 0.4); toast('🛒 Ton stand est ouvert : le marchand vend tes objets', '#7ee0a1'); }, () => { giveAll(items); persist(); });
  };
  ACTS.vilclose = () => act('POST', '/village/stall/close', {}, d => { giveAll(d.items); persist(); toast('📦 Tes objets invendus sont revenus dans ton sac', '#7ee0a1'); });
  ACTS.vilbuy = b => {
    const s = stallOf(VIL.stall), it = s && s.items[+b.dataset.i], q = +b.dataset.q; if (!it) return;
    if (S.gold < it.price * q) { toast(`Il te faut ${fmt(it.price * q)} $`, '#ff9a8b'); sfx('error', 0.2); return; }
    act('POST', '/village/stall/buy', {village: SV().id, slot: VIL.stall, idx: +b.dataset.i, qty: q}, d => {
      S.gold -= d.cost; giveAll([d.item]); refreshHud(true); persist(); sfx('coin', 0.4);
      toast(`🛒 Acheté : ${mkName(d.item.kind, d.item.key, d.item.level)} × ${d.item.qty} (−${fmt(d.cost)} $)`, '#7ee0a1'); reloadShown();
    }, () => reloadShown());
  };
  PANELS.vilmove = {
    title: () => `🏠 Terrain n°${(VIL.moveTo || 0) + 1}`,
    html: () => {
      const v = V(), i = VIL.moveTo || 0, chef = v && me() && v.owner === me().id;
      if (!v) return item('Il faut un village', 'Rejoins d’abord un village (/village).');
      if (v.members.some(m => m.slot === i)) return item('Terrain déjà pris', 'Choisis un autre terrain libre.');
      return item(`Terrain n°${i + 1} (${dirOf(i)} de l’île${isNear(i) ? ', à côté des maisons des PNJ' : ''})`, chef ? 'Tu es le chef : ta maison peut s’y installer tout de suite.' : 'Pour changer de place, il faut l’accord du chef du village. Il reçoit ta demande et l’accepte ou la refuse.')
        + (v.want != null && !chef ? item('Demande en cours', `Tu as déjà demandé le terrain n°${v.want + 1}. Une nouvelle demande la remplace.`) : '')
        + row(btn('vilmovego', chef ? '🏠 Déplacer ma maison ici' : '🙋 Demander au chef', '', 'green'));
    }
  };
  ACTS.vilmovego = () => act('POST', '/village/move', {slot: VIL.moveTo || 0}, d => { closePanel(); toast(d.moved ? `🏠 Ta maison est maintenant sur le terrain n°${(VIL.moveTo || 0) + 1}` : '🙋 Demande envoyée au chef du village', '#7ee0a1'); });
  ACTS.vilmovecancel = () => act('POST', '/village/move/cancel', {}, () => toast('Demande de déménagement annulée', '#c9bfff'));
  ACTS.vilmoveans = b => act('POST', '/village/move/answer', {user: +b.dataset.u, ok: b.dataset.ok === '1'}, () => toast(b.dataset.ok === '1' ? '🏠 Déménagement accepté' : 'Déménagement refusé', '#7ee0a1'));
  ACTS.vilmovepick = b => { VIL.moveTo = +b.dataset.s; openPanel('vilmove'); };
  CMDS['/village'] = () => { VIL.tab = 'main'; VIL.confirm = false; openPanel('village'); load(); loadFriends(); };
  CMDS['/villages'] = () => { VIL.tab = 'list'; openPanel('village'); load(); loadList(); };

  /* ---------- boucle ---------- */
  HOOK.kill.push(() => { if (inVil()) VIL.kills++; });
  HOOK.tick.push(dt => {
    evTick();
    VIL.xpT -= dt;
    if (VIL.xpT <= 0) { VIL.xpT = 60; if (inVil() && (VIL.kills || VIL.sold)) { const k = Math.min(500, VIL.kills), s = Math.min(1e7, Math.floor(VIL.sold)); VIL.kills -= k; VIL.sold = 0; api('POST', '/village/xp', {kills: k, sold: s}).then(r => { if (r.ok) set(r.data); }).catch(() => {}); } }
    VIL.poll -= dt; if (VIL.poll > 0) return;
    VIL.poll = villagePlace(worldId) ? 25 : 45;
    if (hasAccount()) load(() => {
      sessionCheck();
      if (worldId !== 'base' || !W || W.interior || guestVisit()) return;
      /* 2.240 : page rechargée (mise à jour du jeu) : la Base s'est construite avant que le village soit chargé ; on reconstruit l'île du village */
      const want = inVil() && !(typeof MP !== 'undefined' && MP.visit);
      if (want !== VIL.on) { lastSig = ''; rebuildIfChanged(); } else if (VIL.on) rebuildIfChanged();
    });
    guestCheck();
  });
  /* 2.239 : visiteur revenu dans le jeu (page rechargée) : on retrouve l'île du village, ou sa Base si l'autorisation a expiré */
  let gcBusy = false;
  function guestCheck() {
    const g = guestVisit(); if (!g || !hasAccount() || gcBusy || (VIL.guest && VIL.guest.id === g)) return;
    gcBusy = true;
    api('GET', `/village/${g}/guest`).then(r => {
      const p = player.pos.clone(), rot = player.rot;
      if (r.ok) { VIL.guest = r.data.village; if (worldId === 'base') travel('base', 'portal', '', () => { player.pos.copy(p); player.rot = rot; }, 'portal'); return; }
      if (r.status === 403 || r.status === 404) { MP.visit = null; visitSave(); toast('Ton autorisation pour ce village est terminée : retour sur ta Base', '#ff9a8b'); if (worldId === 'base') travel('base', 'portal', 'Base'); }
    }).catch(() => {}).finally(() => { gcBusy = false; });
  }
  let lastSig = '';
  const sig = () => JSON.stringify(inVil() ? [V().emblem, V().color, V().want, (V().stalls || []).length, V().members.map(m => [m.id, m.slot, m.pseudo === account ? 0 : m.house])] : null);
  function rebuildIfChanged() { const s = sig(); if (s === lastSig || panelOpen || mgOpen || document.querySelector('.k2ov')) return; /* pas pendant qu'une fenêtre est ouverte : reconstruire la fermerait (on réessaie au passage suivant) */ lastSig = s; const p = player.pos.clone(), r = player.rot; travel('base', 'portal', '', () => { player.pos.copy(p); player.rot = r; }, 'portal'); }
  HOOK.world.push(id => {
    if (id === 'base') lastSig = VIL.on && !guestVisit() ? sig() : 'null'; else if (!(WORLDS[id] && WORLDS[id].interior === 'chez_moi')) VIL.ret = null;
    setTimeout(sessionCheck, 500);
  });
  HOOK.start.push(() => { VIL.poll = 2; VIL.data = null; VIL.guest = null; VIL.friends = null; VIL.list = null; VIL.seen = new Set(); VIL.reqSeen = new Set(); VIL.sentHouse = ''; VIL.ret = null; VIL.sess = 0; VIL.chatSeen = 0; VIL.kills = 0; VIL.sold = 0; });

  /* ---------- aide, activités, commandes ---------- */
  ACT_INFO['/village'] = ['joueurs', '🏘️ Village entre amis', 'Ta Base devient un village partagé avec tes amis (50 habitants au plus) : maisons de chacun, marché, coffre commun, défi de la semaine, événements et visiteurs autorisés.'];
  HELP_EXTRA.push('<div class="item"><b>🏘️ Villages entre amis</b><small>Multijoueur → 🏘️ Village, Menu → Activités ou /village. Fonde un village, accepte une invitation ou demande à rejoindre un village de la liste (son chef ou un adjoint accepte ou refuse) : 50 habitants au plus. Le village devient la Base de tous ses habitants : l’île grandit à chaque habitant (les 6 premières maisons sont à côté de celles des PNJ, les suivantes font le tour de l’île), et au centre il y a la fontaine, la forge, le blason et 2 tables d’échange. Derrière la forge, la place des tableaux des meilleurs habitants ; le long du sentier du hameau, le marché de 5 stands tenus par des PNJ. Les trois quarts des PNJ de la Base gardent leur maison, des villageois se promènent, et la grotte est partagée. En arrivant, tu rejoins la session du village (50 joueurs) ; en partant, tu retrouves ta session d’avant. Le chef et ses adjoints invitent, renvoient, acceptent les demandes, autorisent des visiteurs (pour une visite de 24 h ou pour toujours) et retirent du coffre commun. Le niveau du village (monstres battus et ventes des habitants) donne un bonus d’argent et d’expérience. Défi de la semaine, tchat du village, événements spéciaux (pluie d’étoiles, chasse au trésor, fête), tableau des notes et livre d’or au port. Il faut un compte en ligne.</small></div>');
  AIDE_EXTRA.push('🏘️ Village (/village, /villages) : ta Base partagée avec tes amis, marché, coffre, défi, événements');
  ACTIVITIES.push(['🏘️ Village entre amis', '/village']);
  CMD_EXTRA.push(['Village entre amis', '/village', false], ['Liste des villages', '/villages', false]);
  TUTO_EXTRA.push({t: '🏘️ Villages entre amis', d: 'Fonde un village avec tes amis (/village) ou demande à en rejoindre un (/villages) : ta Base devient celle de tous, avec la maison de chacun, un marché, un coffre commun et des événements. Visite les maisons des autres et note-les au port !'});
})();
