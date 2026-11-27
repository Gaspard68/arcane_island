/* Brouillon 64 : Défis entre amis (/batsmoi) — envoie un de tes records (course, tour, mini-jeux) à un ami : « bats-moi si tu peux ! ».
   Pas de nouveau serveur : le défi part par le courrier existant (POST /mail) avec une petite marque [defi:clé:score] à la fin.
   Ce module relit la boîte (GET /mail), retrouve les défis reçus, compare avec ton record et te laisse réclamer la victoire. */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const logged = () => !!(online && account);
  const fail = r => { toast(apiError(r.data) || 'Oups, ça n’a pas marché', '#ff9a8b'); sfx('error', 0.2); };
  const net = () => toast('Pas de connexion au serveur', '#ff9a8b');
  const today = () => new Date(srvNow()).toISOString().slice(0, 10);
  const st = () => { S.b064 = Object.assign({sent: 0, wins: 0, won: [], day: '', paid: 0}, S.b064 || {}); return S.b064; };
  SAVE_MAPS.push('b064');
  const ms = v => (typeof fmtMs === 'function' ? fmtMs(v) : (v / 1000).toFixed(1) + ' s');
  const mg = id => () => (S.minijeux2 && S.minijeux2.best && S.minijeux2.best[id]) || 0;
  /* clé → [nom, lire mon record (0 = aucun), plus petit = mieux ?, affichage, commande pour jouer] */
  const RECS = {
    race_sol: ['🏁 Circuit au sol', () => (S.race && S.race.sol && S.race.sol.best) || 0, true, ms, '/course'],
    race_ciel: ['☁️ Circuit du ciel', () => (S.race && S.race.ciel && S.race.ciel.best) || 0, true, ms, '/course'],
    race_bateau: ['⛵ Régate', () => (S.race && S.race.bateau && S.race.bateau.best) || 0, true, ms, '/regate'],
    tour: ['🏰 Tour des épreuves', () => (S.tower && S.tower.best) || 0, false, v => `étage ${fmt(v)}`, '/tour'],
    billard: ['🎱 Billard', () => (S.billardBest && S.billardBest < 999 ? S.billardBest : 0), true, v => `${fmt(v)} coups`, null],
    golf: ['⛳ Golf', mg('golf'), true, v => `${fmt(v)} coups`, '/golf'],
    bowling: ['🎳 Bowling', mg('bowling'), false, v => `${fmt(v)} points`, '/bowling'],
    cristaux: ['💎 Puzzle de cristaux', mg('cristaux'), false, v => `${fmt(v)} points`, '/cristaux'],
    memory: ['🃏 Memory', mg('memory'), true, v => `${fmt(v)} essais`, '/memory'],
    tirarc: ['🏹 Tir à l’arc', mg('tirarc'), false, v => `${fmt(v)} points`, '/tirarc'],
    rythme: ['🎵 Jeu de rythme', mg('rythme'), false, v => `${fmt(v)} points`, '/rythme'],
    luge: ['🛷 Glissade', mg('luge'), false, v => `${fmt(v)} m`, '/luge']
  };
  const beats = (k, mine, theirs) => mine > 0 && (RECS[k][2] ? mine < theirs : mine > theirs);
  const D = {mails: null, busy: false, tab: 'envoyer', pick: '', to: ''};
  const TAG = /\[defi:([a-z_]+):(\d{1,12})\]/;
  const gift = () => 300 + Math.max(1, S.level || 1) * 15;

  function loadMail() {
    if (!logged()) return;
    api('GET', '/mail').then(r => { if (r.ok) D.mails = r.data.mails || []; }).catch(() => {}).finally(() => { if (panelOpen === 'b064') renderPanel(); });
  }
  const received = () => (D.mails || []).map(m => { const t = TAG.exec(m.text || ''); return t && RECS[t[1]] ? {id: m.id, from: m.from, k: t[1], v: +t[2]} : null; }).filter(Boolean);
  function send() {
    const k = D.pick, to = D.to.trim(), R = RECS[k];
    if (!R) { toast('Choisis d’abord un record', '#ff9a8b'); return; }
    const v = Math.round(R[1]()); if (!v) { toast('Tu n’as pas encore de record ici : joue d’abord !', '#ff9a8b'); return; }
    if (!to) { toast('Écris le pseudo de ton ami', '#ff9a8b'); return; }
    if (D.busy) return; D.busy = true;
    const text = `🔥 Défi : bats mon record au ${R[0]} (${R[3](v)}) si tu peux ! Ouvre /batsmoi pour relever le défi. [defi:${k}:${v}]`;
    api('POST', '/mail', {to, text, gold: 0, items: []}).then(r => {
      if (!r.ok) { fail(r); return; }
      st().sent++; persist(); sfx('item', 0.2); toast(`🔥 Défi envoyé à ${r.data.to} !`, '#7ee0a1'); D.to = '';
    }).catch(net).finally(() => { D.busy = false; if (panelOpen === 'b064') renderPanel(); });
  }
  function claim(id) {
    const c = received().find(x => x.id === id), s = st(); if (!c || s.won.includes(id)) return;
    const mine = Math.round(RECS[c.k][1]());
    if (!beats(c.k, mine, c.v)) { toast('Pas encore ! Ton record ne bat pas le sien.', '#ff9a8b'); return; }
    s.won = s.won.concat([id]).slice(-80); s.wins++;
    if (s.day !== today()) { s.day = today(); s.paid = 0; }
    let msg = `🏆 Tu as battu le défi de ${c.from} !`;
    if (s.paid < 3) { s.paid++; const g = gift(); S.gold += g; msg += ` +${fmt(g)} $`; refreshHud(true); }
    persist(); sfx('level', 0.3); toast(msg, '#ffc933');
    /* on prévient l'ami (sans marque [defi:…], pour ne pas faire de boucle) */
    api('POST', '/mail', {to: c.from, text: `🏆 J’ai battu ton défi au ${RECS[c.k][0]} : ${RECS[c.k][3](mine)} contre ${RECS[c.k][3](c.v)} ! À toi de rejouer 😄`, gold: 0, items: []}).catch(() => {});
    renderPanel();
  }

  PANELS.b064 = {
    title: () => '🔥 Défis entre amis',
    html: () => {
      if (!logged()) return item('Il faut un compte', 'Les défis passent par le courrier : connecte-toi avec un compte en ligne.');
      const tabs = row(btn('b064_tab', '📤 Lancer un défi', ' data-k="envoyer"', D.tab === 'envoyer' ? '' : 'alt') + btn('b064_tab', `📥 Défis reçus${received().length ? ` (${received().length})` : ''}`, ' data-k="recus"', D.tab === 'recus' ? '' : 'alt'));
      if (D.tab === 'envoyer') {
        const mine = Object.entries(RECS).filter(([, R]) => R[1]() > 0);
        let h = tabs + item('Comment ça marche ?', 'Choisis un de tes records et le pseudo d’un ami : il reçoit une lettre « bats-moi si tu peux ». S’il fait mieux, il gagne un petit cadeau.');
        if (!mine.length) return h + item('Pas encore de record', 'Fais une course (/course), monte la tour (/tour) ou joue aux mini-jeux de la Salle de jeux, puis reviens ici.');
        h += `<div class="bgrid">${mine.map(([k, R]) => btn('b064_pick', `${R[0]}<br><small>${R[3](R[1]())}</small>`, ` data-k="${k}"`, D.pick === k ? 'green' : 'alt')).join('')}</div>`;
        const fr = typeof MP !== 'undefined' && MP.friends ? MP.friends.friends || [] : [];
        if (fr.length) h += row('<small>Mes amis :</small>' + fr.slice(0, 12).map(f => btn('b064_to', esc(f.pseudo), ` data-k="${esc(f.pseudo)}"`, D.to === f.pseudo ? 'green' : 'alt')).join(''));
        h += `<div class="item"><b>À qui ?</b><div class="row" style="gap:6px;flex-wrap:wrap"><input id="b064To" maxlength="40" placeholder="Pseudo de ton ami" value="${esc(D.to)}" style="flex:1;min-width:120px;height:40px;border:3px solid var(--ink);border-radius:10px;font:inherit;padding:0 8px">${btn('b064_send', '🔥 Envoyer le défi', '', 'green')}</div></div>`;
        return h;
      }
      if (D.mails == null) return tabs + item('Chargement…', 'Un instant.');
      const L = received(); if (!L.length) return tabs + item('Aucun défi reçu', 'Quand un ami te lance un défi, il arrive ici (et dans ton courrier).');
      const s = st();
      return tabs + L.map(c => {
        const R = RECS[c.k], mine = Math.round(R[1]()), won = s.won.includes(c.id), ok = beats(c.k, mine, c.v);
        const me = mine > 0 ? R[3](mine) : 'pas encore joué';
        return `<div class="item"${ok && !won ? ' style="background:#eaffef"' : ''}><b>${R[0]} · défi de ${esc(c.from)}</b><small>Son record : <b>${R[3](c.v)}</b> · le tien : <b>${me}</b>${won ? ' · ✅ battu !' : ''}</small>`
          + row((won ? '' : ok ? btn('b064_claim', '🏆 J’ai gagné !', ` data-k="${c.id}"`, 'green') : (R[4] ? btn('b064_play', '▶️ Relever le défi', ` data-k="${R[4]}"`, '') : '')) + btn('b064_mail', '✉️ Répondre', ` data-k="${esc(c.from)}"`, 'alt')) + '</div>';
      }).join('');
    }
  };
  const keepTo = () => { const el = document.getElementById('b064To'); if (el) D.to = el.value; };
  ACTS.b064_tab = b => { keepTo(); D.tab = b.dataset.k; if (D.tab === 'recus') loadMail(); renderPanel(); };
  ACTS.b064_pick = b => { keepTo(); D.pick = b.dataset.k; renderPanel(); };
  ACTS.b064_to = b => { D.to = b.dataset.k; renderPanel(); };
  ACTS.b064_send = () => { keepTo(); send(); };
  ACTS.b064_claim = b => claim(+b.dataset.k);
  ACTS.b064_play = b => { closePanel(); runCommand(b.dataset.k); };
  ACTS.b064_mail = b => { const c = CMDS['/courrier']; if (c) c(b.dataset.k); };
  CMDS['/batsmoi'] = rest => { if ((rest || '').trim()) D.to = rest.trim(); openPanel('b064'); if (logged() && typeof mpLoadFriends === 'function') mpLoadFriends().then(() => { if (panelOpen === 'b064') renderPanel(); }).catch(() => {}); loadMail(); };
  /* admin : un faux défi reçu (seulement chez toi) que ton record actuel bat */
  CMDS['/batsmoitest'] = () => {
    if (!admin()) return;
    const k = Object.keys(RECS).find(x => RECS[x][1]() > 0) || 'tour', v = RECS[k][1]() || 1, worse = RECS[k][2] ? v + 1000 : Math.max(0, v - 1);
    D.mails = [{id: -Date.now() % 1e9, from: account || 'Test', text: `Défi de test [defi:${k}:${worse}]`}].concat(D.mails || []);
    D.tab = 'recus'; openPanel('b064'); log('Admin : faux défi reçu ajouté (la réponse part quand même par courrier si tu réclames).', '#c9bfff');
  };

  ACH.push({id: 'b064_wins', name: 'Relève le défi', what: 'défis d’amis battus', t: [3, 15, 50], title: 'Champion des défis', get: () => (S.b064 && S.b064.wins) || 0});
  ACT_INFO['/batsmoi'] = ['joueurs', '🔥 Défis entre amis', 'Envoie un de tes records (course, tour, mini-jeux) à un ami : « bats-moi si tu peux ! ». S’il fait mieux, il gagne un cadeau.'];
  HELP_EXTRA.push('<div class="item"><b>🔥 Défis entre amis</b><small>Tape /batsmoi, choisis un de tes records et le pseudo d’un ami : il reçoit une lettre de défi. Dans « Défis reçus », compare ton record au sien et réclame ta victoire quand tu fais mieux (3 cadeaux par jour).</small></div>');
  AIDE_EXTRA.push('🔥 Défis entre amis (/batsmoi pseudo) : envoie ton record à un ami, « bats-moi si tu peux »');
  ACTIVITIES.push(['🔥 Défis entre amis', '/batsmoi']);
  CMD_EXTRA.push(['Défis entre amis', '/batsmoi', false], ['Test : faux défi reçu', '/batsmoitest', true]);
})();
