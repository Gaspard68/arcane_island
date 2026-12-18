/* Brouillon 68 : Profil public (/cartevisite) — approche-toi d’un joueur et appuie sur E pour voir sa carte de visite
   (niveau, titre, guilde, badges épinglés, record de la tour, familiers, montures, date d’arrivée).
   Serveur : brouillons/serveur/068 (ProfileCardController, GET /carte?pseudo=…). Sans serveur : ce que le multijoueur montre déjà
   (niveau, titre, guilde, et les badges du brouillon 70 grâce à la clé « b70 »). Les badges sont décrits par window.B070_BADGES (brouillon 70). */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const logged = () => !!(online && account);
  const mpOn = () => typeof MP !== 'undefined' && MP.on && MP.remotes;
  const REACH = 2.6;
  const C = {pseudo: '', card: null, err: '', it: null, near: null};
  const badgeOf = id => { const L = window.B070_BADGES || {}; const b = L[id]; return b ? `<span title="${esc(b.name)}" style="display:inline-block;background:#fff7d6;border:2px solid #1d2340;border-radius:10px;padding:2px 7px;margin:2px;font-size:13px">${b.ico} ${esc(b.name)}</span>` : ''; };
  const dstr = ms => { try { return new Date(ms).toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric'}); } catch (e) { return ''; } };

  /* la carte : depuis le serveur, ou depuis l'état multijoueur du joueur s'il est à côté */
  function fromRemote(pseudo) {
    if (!mpOn()) return null; let c = null;
    MP.remotes.forEach(R => { if (R.p && String(R.p.pseudo).toLowerCase() === String(pseudo).toLowerCase()) c = {pseudo: R.p.pseudo, level: R.p.lvl || 1, title: R.p.ti || '', guild: R.p.gt ? {tag: R.p.gt, name: ''} : null, badges: Array.isArray(R.p.b70) ? R.p.b70.slice(0, 3) : [], online: true, local: true}; });
    return c;
  }
  function mine() {
    const pins = (S.b070 && Array.isArray(S.b070.pins)) ? S.b070.pins.slice(0, 3) : [];
    return {pseudo: account || 'Toi', me: true, level: S.level || 1, title: S.title || '', guild: typeof guildTag === 'function' && guildTag() ? {tag: guildTag(), name: ''} : null, badges: pins,
      tower: (S.tower && S.tower.best) || 0, pets: (S.pets || []).length, mounts: (S.boxes || []).reduce((n, b) => n + (Array.isArray(b) ? b.length : 0), 0), online: true, local: true};
  }
  function show(pseudo) {
    pseudo = String(pseudo || '').trim();
    C.pseudo = pseudo; C.err = '';
    C.card = !pseudo || (account && pseudo.toLowerCase() === String(account).toLowerCase()) ? mine() : fromRemote(pseudo);
    openPanel('b068');
    if (!logged() || !pseudo) return;
    api('GET', '/carte?pseudo=' + encodeURIComponent(pseudo)).then(r => {
      if (C.pseudo !== pseudo) return;
      if (r.ok) C.card = r.data.card; else if (!C.card) C.err = apiError(r.data) || 'Joueur introuvable';
    }).catch(() => { if (!C.card) C.err = 'Pas de connexion au serveur'; }).finally(() => { if (panelOpen === 'b068') renderPanel(); });
  }

  PANELS.b068 = {
    title: () => '🪪 Carte de visite',
    html: () => {
      const c = C.card;
      if (!c) return item(C.err || 'Chargement…', C.err ? 'Vérifie le pseudo (majuscules comprises).' : 'Un instant.');
      const g = c.guild ? `<b style="color:#c08a00">[${esc(String(c.guild.tag).slice(0, 5))}]</b>${c.guild.name ? ' ' + esc(c.guild.name) : ''}` : '<i>sans guilde</i>';
      /* 2.180 : boutons au-dessus de la carte, ajoutés par d'autres modules (ex. « Monter » derrière un joueur sur sa grande monture) */
      let h = (window.B068_TOP || []).map(f => { try { return f(c) || ''; } catch (e) { return ''; } }).join('');
      h += `<div class="item" style="background:linear-gradient(135deg,#fff7d6,#e6f4ff);border-width:3px"><b style="font-size:20px">${c.online ? '🟢' : '⚪'} ${esc(c.pseudo)}${c.admin ? ' 🛡️' : ''}</b>`
        + `<small style="font-size:14px">⭐ Niveau <b>${fmt(c.level)}</b>${c.title ? ` · 🏅 ${esc(c.title)}` : ''}<br>🏰 ${g}${c.world && typeof mpWorldName === 'function' ? `<br>📍 ${esc(mpWorldName(c.world))}` : ''}</small></div>`;
      const bs = (c.badges || []).map(badgeOf).join('');
      h += item('🎖️ Badges épinglés', bs || '<i>Aucun badge épinglé</i>');
      const facts = [];
      if (c.tower != null) facts.push(`🗼 Tour : étage ${fmt(c.tower)}`);
      if (c.pets != null) facts.push(`🐾 ${fmt(c.pets)} familier${c.pets > 1 ? 's' : ''}`);
      if (c.mounts != null) facts.push(`🐎 ${fmt(c.mounts)} monture${c.mounts > 1 ? 's' : ''}`);
      if (c.since) facts.push(`📅 Arrivé le ${dstr(c.since)}`);
      if (facts.length) h += item('📊 En bref', facts.join('<br>'));
      if (c.local && !c.me) h += item('Astuce', 'Connecte-toi avec un compte pour voir la carte complète.');
      if (!c.me && logged()) h += row(btn('b068_mail', '✉️ Écrire', ` data-k="${esc(c.pseudo)}"`, 'alt') + btn('b068_friend', '👫 Ajouter en ami', ` data-k="${esc(c.pseudo)}"`, 'alt')
        + (CMDS['/duo'] ? btn('b068_duo', '🤝 Emote à deux', '', 'alt') : ''));
      if (c.me) h += row((CMDS['/badges'] ? btn('b068_badges', '🎖️ Choisir mes badges', '', 'green') : ''));
      return h;
    }
  };
  ACTS.b068_mail = b => { const f = CMDS['/courrier']; if (f) f(b.dataset.k); };
  ACTS.b068_friend = b => api('POST', '/mp/friends', {pseudo: b.dataset.k}).then(r => toast(r.ok ? (r.data.message || 'Demande d’ami envoyée') : (apiError(r.data) || 'Oups'), r.ok ? '#7ee0a1' : '#ff9a8b')).catch(() => toast('Pas de connexion au serveur', '#ff9a8b'));
  ACTS.b068_duo = () => CMDS['/duo']();
  ACTS.b068_badges = () => CMDS['/badges']();

  /* E près d'un joueur : un seul « interactable » qui suit le joueur le plus proche */
  HOOK.world.push(() => {
    C.it = {pos: new THREE.Vector3(1e5, 0, 1e5), r: 0, label: 'Voir la carte de visite (touche E)', action: () => { if (C.near) show(C.near); }};
    interactables.push(C.it);
  });
  HOOK.tick.push(() => {
    const it = C.it; if (!it) return;
    let best = null, bd = REACH;
    if (mpOn() && !voyage) MP.remotes.forEach(R => { if (!R.p || !R.root || R.root.visible === false) return; const d = Math.hypot(R.x - player.pos.x, R.z - player.pos.z); if (d < bd) { bd = d; best = R; } });
    if (best) { it.pos.set(best.x, 0, best.z); it.r = REACH; C.near = best.p.pseudo; it.label = `Voir la carte de visite de ${best.p.pseudo} (touche E)`; }
    else { it.r = 0; it.pos.set(1e5, 0, 1e5); C.near = null; }
  });

  CMDS['/cartevisite'] = rest => show(rest);
  /* admin : ta propre carte, comme les autres la voient (depuis le serveur) */
  CMDS['/cartevisitetest'] = () => { if (!admin()) return; show(account || ''); log('Admin : ta carte de visite telle que les autres la voient.', '#c9bfff'); };

  ACT_INFO['/cartevisite'] = ['joueurs', '🪪 Carte de visite', 'Approche-toi d’un joueur et appuie sur E pour voir sa carte : niveau, titre, guilde, badges… (/cartevisite pseudo marche aussi de loin).'];
  HELP_EXTRA.push('<div class="item"><b>🪪 Carte de visite</b><small>Approche-toi d’un autre joueur et appuie sur E (ou tape /cartevisite pseudo) : tu vois son niveau, son titre, sa guilde, ses 3 badges épinglés et quelques records. /cartevisite tout seul montre ta propre carte.</small></div>');
  AIDE_EXTRA.push('🪪 Carte de visite (/cartevisite pseudo, ou E près d’un joueur) : niveau, titre, guilde, badges d’un joueur');
  ACTIVITIES.push(['🪪 Ma carte de visite', '/cartevisite']);
  CMD_EXTRA.push(['Carte de visite', '/cartevisite', false], ['Test : ma carte vue par les autres', '/cartevisitetest', true]);
})();
