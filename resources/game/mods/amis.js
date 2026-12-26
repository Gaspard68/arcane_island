/* Module Amis : liste d'amis, stand de vente perso, parrainage, livre d'or de la maison, statues des légendes sur l’Île de départ */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const input = (id, ph, attrs, v) => `<input id="${id}" placeholder="${ph}" ${attrs || ''} value="${esc(v == null ? '' : v)}" style="flex:1;min-width:120px;height:40px;border:3px solid var(--ink);border-radius:10px;font:inherit;padding:0 8px">`;
  const val = id => { const el = document.getElementById(id); return el ? el.value : ''; };
  const logged = () => !!(online && account);
  const needAccount = () => { if (logged()) return true; toast('Il faut un compte en ligne pour ça', '#ff9a8b'); sfx('error', 0.2); return false; };
  const fail = r => { toast(apiError(r.data) || 'Oups, ça n’a pas marché', '#ff9a8b'); sfx('error', 0.2); };
  const net = () => toast('Pas de connexion au serveur', '#ff9a8b');
  const refresh = name => { if (panelOpen === name) { const pb = document.getElementById('panelBody'), sc = pb ? pb.scrollTop : 0; renderPanel(); if (pb) pb.scrollTop = sc; } };
  const am = () => { S.amis = Object.assign({achats: 0, ventes: 0, filleuls: 0, mots: 0}, S.amis || {}); return S.amis; };
  SAVE_MAPS.push('amis');
  const hasMP = () => typeof MP !== 'undefined';

  /* ================= 18. LISTE D'AMIS ================= */
  const F = {sig: '', t: 0};
  const friendsData = () => (hasMP() && MP.friends) || null;
  const loadFriends = () => { if (logged() && typeof mpLoadFriends === 'function') mpLoadFriends().then(() => refresh('amis')); };
  PANELS.amis = {
    title: () => { const d = friendsData(); const n = d ? d.friends.filter(f => f.online).length : 0; return `👫 Mes amis${n ? ` (${n} en ligne)` : ''}`; },
    html: () => {
      if (!logged()) return item('Il faut un compte', 'La liste d’amis marche avec un compte en ligne : crée-le ou connecte-toi (Compte, en haut).');
      const d = friendsData();
      let h = `<div class="item"><b>➕ Ajouter un ami</b><small>Tape son pseudo exact. Ton pseudo à donner à tes amis : <b style="user-select:all">${esc(account || '')}</b></small>`
        + `<div class="row" style="gap:6px;flex-wrap:wrap">${input('frPseudo', 'Pseudo d’un joueur', 'maxlength="32" data-enter="#frGo"')}<button class="btn" id="frGo" data-act="frreq">Demander en ami</button></div>`;
      if (hasMP() && MP.frSuggest && MP.frSuggest.length) h += row('<small>Tu voulais dire :</small>' + MP.frSuggest.map(p => btn('frsug', esc(p), ` data-ps="${esc(p)}"`, 'alt')).join(''));
      h += '</div>';
      if (!d) return h + item('Chargement…', 'Un instant.');
      if (d.incoming.length) {
        h += `<div class="item" style="background:#fff7d6"><b>📬 Demandes reçues (${d.incoming.length})</b>` + d.incoming.map(f => row(`<span style="flex:1;min-width:120px">${f.online ? '🟢' : '⚪'} <b>${esc(f.pseudo)}</b></span>`
          + btn('fracc', '✅ Accepter', ` data-id="${f.id}"`, 'green') + btn('frdel', '❌ Refuser', ` data-id="${f.id}"`, 'alt'))).join('') + '</div>';
      }
      if (!d.friends.length) h += item('Pas encore d’amis', 'Ajoute tes copains avec leur pseudo : tu verras quand ils jouent, où ils sont, et tu pourras les rejoindre.');
      else h += d.friends.map(f => {
        const where = f.online ? `${st39Ico(f)} ${st39Name(f.status)} · ${esc(mpWorldName(f.world))}` : '⚪ Hors ligne'; /* 2.209 : statut choisi (en ligne, occupé, ne pas déranger) */
        const sess = f.session ? ` · session « ${esc(f.session)} »` : '';
        const join = f.same_session ? '<small>✅ Dans ta session</small>' : f.session ? btn('frjoin', '🚀 Rejoindre', ` data-id="${f.id}"`, 'green') : '';
        return `<div class="item"><b>${esc(f.pseudo)}</b><small>${where}${sess}</small>${row(join + btn('amis_mail', '✉️ Écrire', ` data-k="${esc(f.pseudo)}"`, 'alt')
          + btn('amis_book', '📖 Livre d’or', ` data-k="${esc(f.pseudo)}"`, 'alt') + btn('c57open', '📦 Coffre partagé', ` data-k="${esc(f.pseudo)}"`, 'alt') + btn('l56ask', '🤝 Demander un prêt', ` data-k="${esc(f.pseudo)}"`, 'alt') + btn('frdel', '🗑️ Retirer', ` data-id="${f.id}"`, 'red'))}</div>`;
      }).join('');
      if (d.outgoing.length) h += item('Demandes envoyées', d.outgoing.map(f => `${esc(f.pseudo)} ${btn('frdel', 'annuler', ` data-id="${f.id}"`, 'alt')}`).join(' · '));
      return h;
    }
  };
  ACTS.amis_mail = b => { const c = CMDS['/courrier']; if (c) c(b.dataset.k); else toast('Le courrier n’est pas disponible', '#ff9a8b'); };
  ACTS.amis_book = b => openBook(b.dataset.k);
  CMDS['/amis'] = () => { if (!needAccount()) return; F.sig = ''; openPanel('amis'); loadFriends(); };
  CMDS['/ami'] = rest => {
    if (!needAccount()) return; const ps = (rest || '').trim();
    if (!ps) { CMDS['/amis'](); return; }
    api('POST', '/mp/friends', {pseudo: ps}).then(r => { if (r.ok) toast(r.data.message || 'Demande envoyée', '#7ee0a1'); else fail(r); loadFriends(); }).catch(net);
  };

  /* ================= 20. STAND DE VENTE PERSO ================= */
  const KINDS = () => window.SOCIAL_KINDS || {};
  const itName = (kind, key) => { const K = KINDS()[kind]; if (K && K.name) return K.name(key); try { return mkName(kind, key, 1); } catch (e) { return key; } };
  /* le vrai nom de l'objet, jamais celui écrit par le vendeur (sinon il vendrait du bois sous le nom d'une épée) */
  const itReal = it => { let n = ''; try { n = itName(it.kind, it.key); } catch (e) { void e; } return n && n !== it.key ? n : it.label || it.key; };
  const itIco = kind => (KINDS()[kind] || {}).ico || '🎁';
  const have = (kind, key) => { const K = KINDS()[kind]; if (!K) return 0; const f = K.list().find(x => x.key === key); return f ? f.n : 0; };
  const takeItem = (kind, key, n) => { const K = KINDS()[kind]; if (!K || have(kind, key) < n) return false; K.take(key, n); return true; };
  const myItems = () => Object.keys(KINDS()).flatMap(kind => KINDS()[kind].list().filter(x => x.n > 0).map(x => ({kind, key: x.key, n: x.n})));
  const T = {stalls: [], mine: [], max: 6, tab: 'voir', q: '', sel: '', busy: false, loaded: false};
  const tSet = d => { T.stalls = d.stalls || []; T.mine = d.mine || []; T.max = d.max || 6; T.loaded = true; const sold = T.mine.filter(s => s.sold).length; if (sold > am().ventes) am().ventes = sold; };
  function standLoad() { if (!logged()) return; api('GET', '/stalls' + (T.q ? '?q=' + encodeURIComponent(T.q) : '')).then(r => { if (r.ok) { tSet(r.data); refresh('amis_stand'); } }).catch(() => {}); }
  const sRow = (s, who) => `<div class="item"><b>${itIco(s.kind)} ${esc(itReal(s))} ×${fmt(s.qty)}</b><small>${fmt(s.price)} $${s.mine ? (s.sold ? ` · ✅ vendu à ${esc(s.buyer || '?')} (l’argent est dans ton courrier)` : ' · en vente') : who === true ? ` · stand de ${esc(s.seller)}` : ''}</small>`
    + (s.mine ? (s.sold ? '' : row(btn('amis_scancel', '↩️ Retirer', ` data-k="${s.id}"`, 'alt'))) : row(btn('amis_sbuy', `🛒 Acheter ${fmt(s.price)} $`, ` data-k="${s.id}" data-n="${s.price}"`, 'green'))) + '</div>';
  PANELS.amis_stand = {
    title: () => '🏪 Stands de vente',
    html: () => {
      if (!logged()) return item('Il faut un compte', 'Les stands marchent avec un compte en ligne.');
      let h = row(btn('amis_stab', '🔎 Les stands', ' data-k="voir"', T.tab === 'voir' ? '' : 'alt') + btn('amis_stab', '🏪 Mon stand', ' data-k="mien"', T.tab === 'mien' ? '' : 'alt'));
      if (!T.loaded) return h + item('Chargement…', 'Un instant.');
      if (T.tab === 'mien') {
        const open = T.mine.filter(s => !s.sold);
        h += item('Mon stand', `Pose jusqu’à ${T.max} objets à prix fixe. Les autres joueurs peuvent les acheter même quand tu n’es pas là : l’argent arrive dans ton courrier. (${open.length}/${T.max})`);
        h += T.mine.map(sRow).join('');
        if (open.length < T.max) {
          const L = myItems();
          h += '<div class="item"><b>➕ Poser un objet</b><small>Choisis un objet, combien, et son prix.</small>'
            + (L.length ? `<div class="bgrid">${L.map(x => btn('amis_spick', `${itIco(x.kind)} ${esc(itName(x.kind, x.key))} (${fmt(x.n)})`, ` data-k="${x.kind}|${esc(x.key)}"`, T.sel === x.kind + '|' + x.key ? 'green' : 'alt')).join('')}</div>` : '<small>Tu n’as pas de potions, minerais, poissons ou œufs.</small>')
            + row(input('amisSQty', 'Combien ?', 'type="number" min="1"', 1) + input('amisSPrice', 'Prix ($)', 'type="number" min="1"', 100)) + row(btn('amis_ssell', '🏪 Poser sur mon stand', '', 'green')) + '</div>';
        }
        return h;
      }
      h += row(input('amisSQ', 'Chercher (fer, potion, pseudo…)', '', T.q) + btn('amis_ssearch', '🔎')) + (window.sort227 ? window.sort227.bar() : '');
      if (window.sort227 && window.sort227.on() && T.stalls.length) return h + T.stalls.filter(s => window.sort227.ok(s.price)).sort((a, b) => window.sort227.cmp(a.price / a.qty, b.price / b.qty)).map(s => sRow(s, true)).join('');
      if (!T.stalls.length) return h + item('Aucun stand', 'Personne ne vend ça pour l’instant. Ouvre ton propre stand !');
      const by = {}; T.stalls.forEach(s => { (by[s.seller] = by[s.seller] || []).push(s); });
      return h + Object.keys(by).map(p => `<div class="item" style="background:#f6f7fb"><b>🏪 Stand de ${esc(p)}</b></div>` + by[p].map(sRow).join('')).join('');
    }
  };
  ACTS.amis_stab = b => { T.tab = b.dataset.k; standLoad(); renderPanel(); };
  ACTS.amis_ssearch = () => { T.q = val('amisSQ').trim(); standLoad(); };
  ACTS.amis_spick = b => { const q = val('amisSQty'), p = val('amisSPrice'); T.sel = b.dataset.k; renderPanel(); const eq = document.getElementById('amisSQty'), ep = document.getElementById('amisSPrice'); if (eq) eq.value = q; if (ep) ep.value = p; };
  ACTS.amis_ssell = () => {
    if (!needAccount() || T.busy) return;
    if (!T.sel) { toast('Choisis d’abord un objet', '#ff9a8b'); return; }
    const [kind, key] = T.sel.split('|'), qty = Math.max(1, Math.floor(+val('amisSQty') || 1)), price = Math.max(1, Math.floor(+val('amisSPrice') || 1));
    if (have(kind, key) < qty) { toast('Tu n’en as pas assez', '#ff9a8b'); return; }
    T.busy = true;
    api('POST', '/stalls', {kind, key, qty, label: itName(kind, key), price}).then(r => {
      if (!r.ok) { fail(r); return; }
      if (!takeItem(kind, key, qty)) payLost(); persist(); renderHotbar(); sfx('coin', 0.2);
      toast(`🏪 ${itName(kind, key)} ×${qty} est sur ton stand pour ${fmt(price)} $ !`, '#7ee0a1');
      tSet(r.data); T.sel = ''; renderPanel();
    }).catch(net).finally(() => { T.busy = false; });
  };
  ACTS.amis_sbuy = b => {
    if (!needAccount() || T.busy) return; const n = +b.dataset.n;
    if (S.gold < n) { toast(`Il te manque ${fmt(n - S.gold)} $`, '#ff9a8b'); sfx('error', 0.2); return; }
    T.busy = true;
    api('POST', `/stalls/${+b.dataset.k}/buy`).then(r => {
      if (!r.ok) { fail(r); standLoad(); return; }
      S.gold -= r.data.paid; am().achats++; persist(); refreshHud(true); sfx('coin', 0.2); achCheck();
      toast('🛒 Acheté ! L’objet t’attend dans ton courrier (/courrier).', '#7ee0a1');
      tSet(r.data); renderPanel();
    }).catch(net).finally(() => { T.busy = false; });
  };
  ACTS.amis_scancel = b => {
    if (T.busy) return; T.busy = true;
    api('POST', `/stalls/${+b.dataset.k}/cancel`).then(r => { if (!r.ok) { fail(r); return; } toast('↩️ Objet retiré : il revient par courrier (/courrier).', '#c9bfff'); tSet(r.data); renderPanel(); })
      .catch(net).finally(() => { T.busy = false; });
  };
  CMDS['/stand'] = () => { if (!needAccount()) return; openPanel('amis_stand'); standLoad(); };
  CMDS['/stands'] = CMDS['/stand'];

  /* ================= 23. PARRAINAGE ================= */
  const P = {d: null, busy: false, sent: false};
  function refLoad() { if (!logged()) return; api('GET', '/referral').then(r => { if (r.ok) { P.d = r.data; am().filleuls = (r.data.godsons || []).filter(g => g.rewarded).length; refresh('amis_parrain'); } }).catch(() => {}); }
  const refLevel = force => {
    if (!logged() || (S.level || 1) < 10 || (P.sent && !force)) return; P.sent = true;
    /* la partie part d'abord : le serveur regarde le niveau enregistré */
    syncNow(true).then(() => api('POST', '/referral/level', {level: Math.min(400, S.level)})).then(r => {
      if (r.ok && r.data.rewarded) { toast('🎁 Niveau 10 : ton cadeau de parrainage est dans ton courrier (/courrier) !', '#ffc933'); sfx('chest', 0.2); refLoad(); }
    }).catch(() => { P.sent = false; });
  };
  PANELS.amis_parrain = {
    title: () => '🤝 Parrainage',
    html: () => {
      if (!logged()) return item('Il faut un compte', 'Le parrainage marche avec un compte en ligne.');
      const d = P.d; if (!d) return item('Chargement…', 'Un instant.');
      let h = item('Comment ça marche ?', `Donne ton code à un copain qui commence le jeu. Il le tape dans les 3 premiers jours de son compte. Quand il arrive au niveau ${d.level}, il reçoit ${fmt(d.godson_gold)} $ et toi ${fmt(d.godfather_gold)} $, par courrier !`);
      h += `<div class="item" style="background:#fff7d6"><b>Ton code : <span style="user-select:all;font-size:1.3em;letter-spacing:2px">${esc(d.code)}</span></b><small>Donne-le à tes copains.</small></div>`;
      if (d.godfather) h += item(`Ton parrain : ${esc(d.godfather.pseudo)}`, d.godfather.rewarded ? '🎁 Récompense reçue !' : `Arrive au niveau ${d.level} pour gagner ton cadeau (tu es niveau ${fmt(S.level)}).`);
      else if (d.can_enter) h += `<div class="item"><b>Tu as un code de parrain ?</b><small>Tu peux le taper une seule fois, pendant les 3 premiers jours.</small>${row(input('amisRef', 'Code (6 lettres)', 'maxlength="12" data-enter="#amisRefGo"') + `<button class="btn green" id="amisRefGo" data-act="amis_ref">Valider</button>`)}</div>`;
      h += item(`Tes filleuls (${d.godsons.length})`, d.godsons.length ? d.godsons.map(g => `${g.rewarded ? '🎁' : '⏳'} ${esc(g.pseudo)}`).join(' · ') : 'Personne pour l’instant. Partage ton code !');
      return h;
    }
  };
  ACTS.amis_ref = () => {
    const code = val('amisRef').trim(); if (!code) { toast('Tape le code de ton parrain', '#ff9a8b'); return; }
    if (P.busy) return; P.busy = true;
    api('POST', '/referral', {code}).then(r => {
      if (!r.ok) { fail(r); return; }
      P.d = r.data; sfx('item', 0.2); toast(`🤝 ${r.data.godfather} est ton parrain ! Arrive au niveau 10 pour votre cadeau.`, '#7ee0a1'); renderPanel(); refLevel(true);
    }).catch(net).finally(() => { P.busy = false; });
  };
  CMDS['/parrainage'] = () => { if (!needAccount()) return; openPanel('amis_parrain'); refLoad(); };
  CMDS['/parrain'] = CMDS['/parrainage'];

  /* ================= 24. LIVRE D'OR DE LA MAISON ================= */
  const G = {d: null, who: '', busy: false};
  const visiting = () => hasMP() && MP.visit && isBasePlace(worldId) ? MP.visit : null;
  function bookLoad() { if (!logged()) return; api('GET', '/guestbook' + (G.who ? '?pseudo=' + encodeURIComponent(G.who) : '')).then(r => { if (r.ok) { G.d = r.data; refresh('amis_livre'); } else fail(r); }).catch(() => {}); }
  function openBook(who) { if (!needAccount()) return; G.who = who || ''; G.d = null; openPanel('amis_livre'); bookLoad(); }
  PANELS.amis_livre = {
    title: () => G.d ? (G.d.mine ? '📖 Mon livre d’or' : `📖 Livre d’or de ${esc(G.d.owner)}`) : '📖 Livre d’or',
    html: () => {
      if (!logged()) return item('Il faut un compte', 'Le livre d’or marche avec un compte en ligne.');
      const d = G.d; if (!d) return item('Chargement…', 'Un instant.');
      let h = '';
      if (d.mine) h += item('Ton livre d’or', 'Les amis qui visitent ta maison y laissent un petit mot. Tu peux effacer ceux qui ne te plaisent pas.');
      else {
        h += `<div class="item"><b>✍️ Laisse un mot à ${esc(d.owner)}</b><small>120 lettres au maximum, et sois gentil !</small>`
          + `<textarea id="amisBook" maxlength="120" rows="2" style="width:100%;border:3px solid var(--ink);border-radius:10px;font:inherit;padding:6px"></textarea>${row(btn('amis_bwrite', '✍️ Écrire', '', 'green'))}</div>`;
      }
      if (!d.messages.length) return h + item('Aucun mot', d.mine ? 'Personne n’a encore écrit. Invite tes amis chez toi !' : 'Sois le premier à écrire !');
      return h + d.messages.map(m => `<div class="item"><b>✉️ ${esc(m.from)}</b><small>${esc(m.text)} · ${new Date(m.at).toLocaleDateString()}</small>${m.can_delete ? row(btn('amis_bdel', '🗑️ Effacer', ` data-k="${m.id}"`, 'red')) : ''}</div>`).join('');
    }
  };
  ACTS.amis_bwrite = () => {
    const text = val('amisBook').trim(); if (!text) { toast('Écris d’abord ton mot', '#ff9a8b'); return; }
    if (G.busy || !G.d) return; G.busy = true;
    api('POST', '/guestbook', {pseudo: G.d.owner, text}).then(r => { if (!r.ok) { fail(r); return; } G.d = r.data; am().mots++; persist(); achCheck(); sfx('item', 0.2); toast('📖 Ton mot est dans le livre d’or !', '#7ee0a1'); renderPanel(); })
      .catch(net).finally(() => { G.busy = false; });
  };
  ACTS.amis_bdel = b => api('POST', `/guestbook/${+b.dataset.k}/delete`).then(r => { if (r.ok) { G.d = r.data; renderPanel(); } else fail(r); }).catch(net);
  CMDS['/livredor'] = rest => { const v = visiting(), who = (rest || '').trim(); openBook(who || (v ? v.pseudo : '')); };
  CMDS['/livre'] = CMDS['/livredor'];

  /* ================= 43. STATUES DES LÉGENDES (Île de départ) ================= */
  const L = {list: null, at: 0, busy: false};
  const GOLD = 0xffc933;
  function legendsLoad(then) {
    if (L.busy) { if (then) then(); return; }
    if (L.list && Date.now() - L.at < 300000) { if (then) then(); return; }
    L.busy = true;
    api('GET', '/legends').then(r => { if (r.ok) { L.list = r.data.legends || []; L.at = Date.now(); refresh('amis_legendes'); } }).catch(() => {}).finally(() => { L.busy = false; if (then) then(); });
  }
  const rankTxt = i => i === 0 ? '🥇 1er' : i === 1 ? '🥈 2e' : i === 2 ? '🥉 3e' : `${i + 1}e`;
  function buildLegends() {
    const grp = worldGroup, rand = rng(strHash('amis:legendes') || 11), avoid = [{x: 0, z: R - 4, r: 7}, {x: 0, z: 0, r: 6}];
    const c = (W.depart && depSpot('legendes')) || freeSpot(rand, 9, Math.max(11, R - 9), avoid); if (!c) return;
    const base = new THREE.Group(); base.position.set(c.x, hAt(c.x, c.z), c.z); base.rotation.y = Math.atan2(-c.x, -c.z); grp.add(base);
    const plate = B(13, 0.4, 4.2, 0xe9e2cf); plate.position.y = 0.2; base.add(plate);
    const ORDER = [3, 1, 0, 2, 4], H = [2.4, 1.8, 1.4, 1.0, 1.0];
    const spots = ORDER.map((rank, k) => ({rank, x: (k - 2) * 2.5}));
    spots.forEach(s => {
      const ped = B(2, H[s.rank], 2, s.rank === 0 ? GOLD : s.rank === 1 ? 0xd9dbe6 : s.rank === 2 ? 0xd08a4a : 0xb8b2a0, {shininess: 110}); ped.position.set(s.x, 0.4 + H[s.rank] / 2, 0); base.add(ped);
    });
    const ca = Math.cos(base.rotation.y), sa = Math.sin(base.rotation.y);
    colliders.push({x: c.x, z: c.z, r: 3.2}, {x: c.x + ca * 5, z: c.z - sa * 5, r: 1.6}, {x: c.x - ca * 5, z: c.z + sa * 5, r: 1.6});
    const sign = B(3.6, 1, 0.2, 0x6b4a2e); sign.position.set(0, 1.1, 2.6); base.add(sign);
    addLabel(sign, 1.2, '🏆 Statues des légendes', 'portal');
    const fill = () => {
      if (worldGroup !== grp) return;
      const list = L.list || [];
      spots.forEach(s => {
        const p = list[s.rank], look = (p && p.look) || {};
        const h = makeHumanoid(p ? {skin: look.skin != null ? look.skin : GOLD, shirt: look.shirt != null ? look.shirt : GOLD, pants: look.pants != null ? look.pants : GOLD, hair: look.hair != null ? look.hair : GOLD, eyes: look.eyes} : {skin: GOLD, shirt: GOLD, pants: GOLD, hair: GOLD});
        h.g.traverse(o => { if (o.isMesh && o.material && o.material.color) { o.material = o.material.clone(); o.material.color.lerp(new THREE.Color(GOLD), p ? 0.45 : 1); if ('shininess' in o.material) o.material.shininess = 120; } });
        h.g.scale.setScalar(s.rank === 0 ? 1.35 : 1.15); h.g.position.set(s.x, 0.4 + H[s.rank], 0); base.add(h.g);
        h.armR.rotation.x = s.rank === 0 ? -2.8 : -0.4;
        const glow = glowSprite(GOLD, s.rank === 0 ? 3.2 : 2.2); glow.position.set(s.x, 0.4 + H[s.rank] + 1.6, 0); base.add(glow);
        addLabel(h.g, 3.2, p ? `${rankTxt(s.rank)} · <b>${esc(p.pseudo)}</b><br><small>niv. ${fmt(p.level)}</small>` : `${rankTxt(s.rank)} · ?`, 'tame');
      });
      animated.push(t => { base.children.forEach(o => { if (o.isSprite) o.material.opacity = 0.6 + Math.sin(t * 2 + o.position.x) * 0.25; }); });
    };
    legendsLoad(fill);
    interactables.push({pos: new THREE.Vector3(c.x, 0, c.z), r: 4.5, label: 'Voir les légendes (touche E)', action: () => CMDS['/legendes']()});
  }
  PANELS.amis_legendes = {
    title: () => '🏆 Statues des légendes',
    html: () => {
      let h = item('Qui sont les légendes ?', 'Les 5 meilleurs joueurs (niveau, puis force) ont leur statue dorée sur l’Île de départ. Monte de niveau pour y avoir la tienne !');
      if (!logged()) return h + item('Il faut un compte', 'Connecte-toi pour voir les légendes.');
      if (!L.list) return h + item('Chargement…', 'Un instant.');
      return h + (L.list.length ? L.list.map((p, i) => item(`${rankTxt(i)} ${esc(p.pseudo)}`, `Niveau ${fmt(p.level)} · force ${fmt(Math.round(p.power))}`)).join('') : item('Personne', 'Aucune légende pour le moment.'));
    }
  };
  CMDS['/legendes'] = () => { openPanel('amis_legendes'); legendsLoad(); };
  CMDS['/statues'] = CMDS['/legendes'];

  /* ================= Mondes et boucle ================= */
  HOOK.world.push(id => {
    if (id === attrIsle('hub_origine')) { try { buildLegends(); } catch (e) { console.warn(e); } }
    const v = visiting(); if (v && id === 'base') setTimeout(() => toast(`📖 Laisse un mot dans le livre d’or de ${v.pseudo} : /livredor`, '#c9bfff'), 1500);
  });
  HOOK.start.push(() => { P.sent = false; F.sig = ''; setTimeout(() => refLevel(), 8000); });
  let lvlSeen = 0;
  HOOK.tick.push(dt => {
    if (!logged()) return;
    if ((S.level || 1) !== lvlSeen) { lvlSeen = S.level || 1; if (lvlSeen >= 10) refLevel(); }
    if (panelOpen !== 'amis') return;
    F.t -= dt; if (F.t > 0) return; F.t = 0.8;
    const d = friendsData(), sig = d ? JSON.stringify(d) + (MP.frSuggest || []).join(',') : '';
    if (sig === F.sig) return; F.sig = sig;
    const ae = document.activeElement, keep = val('frPseudo'), typing = ae && ae.id === 'frPseudo';
    refresh('amis');
    const e = document.getElementById('frPseudo'); if (e && keep && !e.value) { e.value = keep; if (typing) e.focus(); }
  });

  /* ================= Test (admins) ================= */
  CMDS['/amistest'] = () => {
    if (!admin()) return;
    S.inv.potion = (S.inv.potion || 0) + 5; S.ores.fer = (S.ores.fer || 0) + 10; L.at = 0; P.sent = false;
    persist(); renderHotbar(); log('Admin : +5 potions et +10 fer pour tester le stand ; statues des légendes et parrainage rechargés.', '#c9bfff');
    legendsLoad(); refLevel(true);
  };

  /* ================= Aide, activités, succès ================= */
  HELP_EXTRA.push(
    item('👫 Liste d’amis', 'Ajoute tes copains avec leur pseudo (/amis). Tu vois qui est en ligne, sur quelle île et dans quelle session, et tu peux les rejoindre en un clic avec « Rejoindre ».'),
    item('🏪 Stand de vente', 'Pose jusqu’à 6 objets à prix fixe sur ton stand (/stand). Les autres les achètent même si tu n’es pas connecté : l’objet part par courrier, et l’argent arrive dans ton courrier.'),
    item('🤝 Parrainage', 'Chaque compte a un code (/parrainage). Un nouveau joueur le tape dans ses 3 premiers jours ; quand il arrive au niveau 10, vous recevez tous les deux un cadeau par courrier.'),
    item('📖 Livre d’or', 'Quand tu visites la maison d’un ami, laisse-lui un petit mot (/livredor). Chez toi, lis les mots de tes visiteurs et efface ceux que tu ne veux pas garder.'),
    item('🏆 Statues des légendes', 'Sur l’Île de départ, les 5 meilleurs joueurs ont leur statue dorée sur un podium (/legendes).')
  );
  AIDE_EXTRA.push(
    '👫 Amis (/amis, /ami Pseudo) : ajoute des amis, vois où ils jouent et rejoins-les',
    '🏪 Stand (/stand) : vends tes objets à prix fixe, même quand tu n’es pas là',
    '🤝 Parrainage (/parrainage) : un cadeau pour toi et ton filleul quand il arrive au niveau 10',
    '📖 Livre d’or (/livredor) : laisse un mot chez un ami, lis ceux de tes visiteurs',
    '🏆 Légendes (/legendes) : les 5 meilleurs joueurs ont leur statue sur l’Île de départ'
  );
  ACT_INFO['/amis'] = ['joueurs', '👫 Liste d’amis', 'Ajoute tes copains avec leur pseudo. Tu vois qui est en ligne et où, et tu peux rejoindre leur session.'];
  ACT_INFO['/stand'] = ['joueurs', '🏪 Stand de vente', 'Pose jusqu’à 6 objets à prix fixe. Les autres les achètent même si tu es hors ligne, et l’argent arrive par courrier.'];
  ACT_INFO['/parrainage'] = ['joueurs', '🤝 Parrainage', 'Donne ton code à un nouveau joueur. Quand il arrive au niveau 10, vous gagnez tous les deux un cadeau.'];
  ACT_INFO['/livredor'] = ['joueurs', '📖 Livre d’or', 'Laisse un petit mot quand tu visites la maison d’un ami, et lis ceux de tes visiteurs.'];
  ACT_INFO['/legendes'] = ['joueurs', '🏆 Statues des légendes', 'Les 5 meilleurs joueurs ont leur statue dorée sur l’Île de départ.'];
  ACTIVITIES.push(['👫 Amis', '/amis'], ['🏪 Stand de vente', '/stand'], ['🤝 Parrainage', '/parrainage'], ['📖 Livre d’or', '/livredor'], ['🏆 Légendes', '/legendes']);
  CMD_EXTRA.push(['Liste d’amis', '/amis', false], ['Demander en ami', '/ami Pseudo', false], ['Stand de vente', '/stand', false], ['Parrainage', '/parrainage', false],
    ['Livre d’or', '/livredor', false], ['Livre d’or d’un joueur', '/livredor Pseudo', false], ['Statues des légendes', '/legendes', false], ['Objets de test (stand), recharger légendes et parrainage', '/amistest', true]);
  TUTO_EXTRA.push({t: '👫 Amis et stand', d: 'Ajoute tes copains (/amis) pour les rejoindre en un clic, vends tes objets sur ton stand même quand tu n’es pas là (/stand), et donne ton code de parrainage aux nouveaux joueurs (/parrainage).'});
  ACH.push({id: 'amis_amis', name: 'Bande de copains', what: 'amis', t: [1, 5, 20], title: 'Copain de Tous', get: () => { const d = friendsData(); return d ? d.friends.length : 0; }});
  ACH.push({id: 'amis_stand', name: 'Marchand ambulant', what: 'ventes sur ton stand', t: [1, 10, 50], title: 'Marchand Ambulant', get: () => am().ventes || 0});
  ACH.push({id: 'amis_parrain', name: 'Grand parrain', what: 'filleuls arrivés au niveau 10', t: [1, 3, 10], title: 'Grand Parrain', get: () => am().filleuls || 0});
  ACH.push({id: 'amis_livre', name: 'Plume d’or', what: 'mots laissés dans des livres d’or', t: [1, 10, 50], title: 'Plume d’Or', get: () => am().mots || 0});
})();
