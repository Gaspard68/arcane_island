/* Brouillon 67 : Petites annonces (/annonces) — un tableau pour chercher un ami, une guilde ou un échange.
   Un panneau d'affichage sur l’Île de départ (touche E) et la commande /annonces. Modéré : gros mots cachés, 3 par jour,
   une annonce par sorte (la nouvelle remplace l’ancienne), elles expirent après 3 jours, 3 signalements la cachent.
   Serveur : brouillons/serveur/067 (ClassifiedController). */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const logged = () => !!(online && account);
  const fail = r => { toast(apiError(r.data) || 'Oups, ça n’a pas marché', '#ff9a8b'); sfx('error', 0.2); };
  const net = () => toast('Pas de connexion au serveur', '#ff9a8b');
  const KINDS = {ami: ['👫', 'Cherche un ami', 'Ex. : « Niveau 30, j’aime la pêche et les courses, qui joue avec moi le soir ? »'],
    guilde: ['🏰', 'Guilde', 'Ex. : « Ma guilde [LUNE] recrute des joueurs sympas, niveau 20 et plus ! »'],
    echange: ['🔁', 'Échange', 'Ex. : « J’échange 10 rubis contre un œuf de dragon. »']};
  const MAX = 100;
  const A = {tab: 'ami', ads: null, busy: false, draft: '', err: false};
  const st = () => { S.b067 = Object.assign({posted: 0}, S.b067 || {}); return S.b067; };
  SAVE_MAPS.push('b067');
  const left = ms => { const h = Math.max(0, (ms - srvNow()) / 3600000); return h >= 24 ? `${Math.floor(h / 24)} j` : `${Math.ceil(h)} h`; };

  function load() {
    if (!logged()) return;
    const k = A.tab;
    api('GET', '/annonces?kind=' + k).then(r => { if (r.ok && A.tab === k) { A.ads = r.data.ads || []; A.err = false; } }).catch(() => { A.err = true; })
      .finally(() => { if (panelOpen === 'b067') renderPanel(); });
  }
  const keep = () => { const el = document.getElementById('b067Txt'); if (el) A.draft = el.value; };

  PANELS.b067 = {
    title: () => '📌 Petites annonces',
    html: () => {
      if (!logged()) return item('Il faut un compte', 'Les petites annonces sont partagées entre tous les joueurs : connecte-toi avec un compte en ligne.');
      const K = KINDS[A.tab];
      let h = row(Object.entries(KINDS).map(([k, v]) => btn('b067_tab', `${v[0]} ${v[1]}`, ` data-k="${k}"`, A.tab === k ? '' : 'alt')).join(''));
      h += `<div class="item"><b>✏️ Ton annonce « ${K[1]} »</b><small>${K[2]} (${MAX} lettres au plus, 3 jours, pas de mots méchants ni d’infos perso comme ton adresse).</small>`
        + `<div class="row" style="gap:6px;flex-wrap:wrap"><input id="b067Txt" maxlength="${MAX}" value="${esc(A.draft)}" placeholder="Ton annonce…" style="flex:1;min-width:140px;height:40px;border:3px solid var(--ink);border-radius:10px;font:inherit;padding:0 8px">${btn('b067_post', '📌 Afficher', '', 'green')}</div></div>`;
      if (A.ads == null) return h + item(A.err ? 'Pas de connexion au serveur' : 'Chargement…', A.err ? 'Réessaie dans un moment.' : 'Un instant.');
      if (!A.ads.length) return h + item('Aucune annonce ici', 'Sois le premier à en afficher une !');
      return h + A.ads.map(a => `<div class="item"${a.mine ? ' style="background:#fff7d6"' : ''}><b>${KINDS[a.kind] ? KINDS[a.kind][0] : '📌'} ${esc(a.pseudo)} <span style="font-weight:400;font-size:12px">· niveau ${fmt(a.level)} · encore ${left(a.ends_at)}</span></b><small>${esc(a.text)}</small>`
        + row((a.mine ? '' : btn('b067_mail', '✉️ Écrire', ` data-k="${esc(a.pseudo)}"`, 'alt') + btn('b067_friend', '👫 Ajouter en ami', ` data-k="${esc(a.pseudo)}"`, 'alt'))
          + (a.can_delete ? btn('b067_del', '🗑️', ` data-k="${a.id}"`, 'red') : btn('b067_report', '🚩', ` data-k="${a.id}" title="Signaler"`, 'alt'))) + '</div>').join('');
    }
  };
  ACTS.b067_tab = b => { keep(); A.tab = b.dataset.k; A.ads = null; renderPanel(); load(); };
  ACTS.b067_post = () => {
    keep(); const text = A.draft.trim();
    if (text.length < 3) { toast('Écris ton annonce d’abord', '#ff9a8b'); return; }
    if (A.busy) return; A.busy = true;
    api('POST', '/annonces', {kind: A.tab, text}).then(r => {
      if (!r.ok) { fail(r); return; }
      A.ads = r.data.ads || []; A.draft = ''; st().posted++; persist();
      toast('📌 Ton annonce est affichée pour 3 jours !', '#7ee0a1'); sfx('item', 0.2);
    }).catch(net).finally(() => { A.busy = false; if (panelOpen === 'b067') renderPanel(); });
  };
  ACTS.b067_del = b => api('POST', `/annonces/${+b.dataset.k}/delete?kind=${A.tab}`).then(r => { if (r.ok) { A.ads = r.data.ads || []; renderPanel(); } else fail(r); }).catch(net);
  ACTS.b067_report = b => api('POST', `/annonces/${+b.dataset.k}/report?kind=${A.tab}`).then(r => { if (r.ok) { A.ads = r.data.ads || []; toast('Merci ! Les admins vont regarder cette annonce.', '#7ee0a1'); renderPanel(); } else fail(r); }).catch(net);
  ACTS.b067_mail = b => { const c = CMDS['/courrier']; if (c) c(b.dataset.k); else toast('Le courrier n’est pas disponible', '#ff9a8b'); };
  ACTS.b067_friend = b => api('POST', '/mp/friends', {pseudo: b.dataset.k}).then(r => { if (r.ok) toast(r.data.message || 'Demande d’ami envoyée', '#7ee0a1'); else fail(r); }).catch(net);
  CMDS['/annonces'] = () => { openPanel('b067'); load(); };
  CMDS['/annonce'] = CMDS['/annonces'];
  /* admin : remplir le tableau d'annonces de test (seulement chez toi, rien n'est envoyé) */
  CMDS['/annoncestest'] = () => {
    if (!admin()) return;
    const now = srvNow();
    A.ads = [['Lina', 12, 'Je cherche un copain pour faire la tour des épreuves !'], ['Max', 80, 'Ma guilde recrute, venez nombreux'], ['Zoé', 5, 'J’échange des poissons contre des potions']]
      .map(([p, l, t], i) => ({id: -1 - i, kind: A.tab, pseudo: p, level: l, text: t, at: now, ends_at: now + 3 * 86400000, mine: false, can_delete: false}));
    openPanel('b067'); log('Admin : annonces de test affichées (seulement chez toi).', '#c9bfff');
  };

  /* le panneau d'affichage sur l’Île de départ */
  const SPOTS = [[22, -10], [-22, 8], [14, 6], [-16, -6]];
  HOOK.world.push(id => {
    const w = WORLDS[id]; if (!w || !w.depart) return;
    const p = SPOTS.find(([x, z]) => !colliders.some(c => Math.hypot(c.x - x, c.z - z) < 3 + (c.r || 0))) || SPOTS[0], [x, z] = p, y = hAt(x, z);
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(-x, -z); worldGroup.add(g);
    [-1.3, 1.3].forEach(dx => { const post = CYL(0.1, 0.1, 2.6, 0x6b4a2e, 6); post.position.set(dx, 1.3, 0); g.add(post); });
    const board = B(2.8, 1.6, 0.12, 0x8b5a2b); board.position.y = 1.7; g.add(board);
    [[-0.8, 1.9, 0xfff7d6], [0.3, 2.0, 0xffe27a], [0.9, 1.5, 0xc9f0ff], [-0.3, 1.4, 0xffd6e8]].forEach(([px, py, c]) => { const n = B(0.55, 0.45, 0.02, c); n.position.set(px, py, 0.08); n.rotation.z = (px * 7 % 3 - 1) * 0.08; g.add(n); });
    const roof = B(3.2, 0.12, 0.6, 0xc0392b); roof.position.y = 2.6; g.add(roof);
    colliders.push({x, z, r: 1.5});
    addLabel(g, 3.2, '📌 Petites annonces', 'portal');
    interactables.push({pos: new THREE.Vector3(x, 0, z), r: 3, label: 'Lire les petites annonces (touche E)', action: () => CMDS['/annonces']()});
  });

  ACT_INFO['/annonces'] = ['joueurs', '📌 Petites annonces', 'Un tableau pour chercher un ami, une guilde ou un échange. Ton annonce reste 3 jours, les autres peuvent t’écrire ou t’ajouter en ami.'];
  HELP_EXTRA.push('<div class="item"><b>📌 Petites annonces</b><small>Sur l’Île de départ, un panneau d’affichage (touche E), ou la commande /annonces. Choisis : chercher un ami, une guilde ou un échange, écris ton annonce (100 lettres). Elle reste 3 jours. Les autres peuvent t’écrire ou t’ajouter en ami. Une annonce méchante ? Signale-la avec 🚩.</small></div>');
  AIDE_EXTRA.push('📌 Petites annonces (/annonces) : chercher un ami, une guilde ou un échange (3 jours)');
  ACTIVITIES.push(['📌 Petites annonces', '/annonces']);
  CMD_EXTRA.push(['Petites annonces', '/annonces', false], ['Test : annonces de test', '/annoncestest', true]);
})();
