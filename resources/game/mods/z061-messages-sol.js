/* Brouillon 61 : Messages au sol (/motsol) — laisse un petit mot à un endroit, les autres joueurs le voient là.
   Serveur : brouillons/serveur/061 (GroundMessageController). Filtre de gros mots, 3 mots par jour, ils disparaissent après 7 jours,
   et un mot signalé par 3 joueurs est caché. */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const logged = () => !!(online && account);
  const fail = r => { toast(apiError(r.data) || 'Oups, ça n’a pas marché', '#ff9a8b'); sfx('error', 0.2); };
  const net = () => toast('Pas de connexion au serveur : les messages au sol reviendront plus tard', '#ff9a8b');
  const MAX = 80, PER_DAY = 3;
  /* G.list : les mots du monde où on est ; G.objs : leurs panneaux dans le monde */
  const G = {list: [], objs: [], world: null, open: null, busy: false, fake: 0};
  const okWorld = () => W && !W.arena && !W.tower && !W.race && !voyage;

  function clearObjs() {
    G.objs.forEach(o => {
      if (o.g.parent) o.g.parent.remove(o.g);
      if (o.L) { o.L.el.remove(); const i = labels.indexOf(o.L); if (i >= 0) labels.splice(i, 1); }
      const j = interactables.indexOf(o.it); if (j >= 0) interactables.splice(j, 1);
    });
    G.objs = [];
  }
  function buildObjs() {
    clearObjs();
    if (G.world !== worldId) return;
    G.list.forEach(m => {
      const g = new THREE.Group(), y = hAt(m.x, m.z);
      g.position.set(m.x, y, m.z);
      const post = CYL(0.06, 0.06, 0.8, 0x8b5a2b, 5); post.position.y = 0.4; g.add(post);
      const plate = B(0.7, 0.45, 0.06, m.mine ? 0xffe27a : 0xfff7d6); plate.position.y = 0.95; plate.rotation.x = -0.4; g.add(plate);
      const gl = glowSprite(0xffe27a, 0.9); gl.position.y = 1.3; g.add(gl);
      worldGroup.add(g);
      const L = addLabel(g, 1.7, '💬', 'tame');
      const it = {pos: new THREE.Vector3(m.x, 0, m.z), r: 2, label: `Lire le mot de ${m.pseudo} (touche E)`, action: () => { G.open = m.id; openPanel('b061_lire'); }};
      interactables.push(it);
      animated.push(t => { gl.scale.setScalar(0.8 + Math.sin(t * 3 + m.id) * 0.15); });
      G.objs.push({g, L, it, id: m.id});
    });
  }
  function setList(d, wid) { G.list = (d && d.messages) || []; G.world = wid; buildObjs(); if (panelOpen === 'b061' || panelOpen === 'b061_lire') renderPanel(); }
  function load() {
    const wid = worldId; if (!logged() || !okWorld()) return;
    api('GET', '/motsol?world=' + encodeURIComponent(wid)).then(r => { if (r.ok && worldId === wid) setList(r.data, wid); }).catch(() => {});
  }
  function post(text) {
    if (!logged()) { toast('Il faut un compte en ligne pour laisser un mot', '#ff9a8b'); return; }
    if (!okWorld()) { toast('Pas de mot au sol ici : essaie sur une île', '#ff9a8b'); return; }
    text = String(text || '').trim().slice(0, MAX);
    if (text.length < 2) { toast('Écris ton mot après la commande : /motsol Coucou les amis !', '#ff9a8b'); return; }
    if (G.busy) return; G.busy = true;
    const wid = worldId, x = +player.pos.x.toFixed(1), z = +player.pos.z.toFixed(1);
    api('POST', '/motsol', {world: wid, x, z, text}).then(r => {
      if (!r.ok) { fail(r); return; }
      S.b061 = Object.assign({posted: 0}, S.b061 || {}); S.b061.posted++; persist();
      toast('💬 Ton mot est posé ici. Les autres joueurs le verront pendant 7 jours !', '#7ee0a1'); sfx('item', 0.2);
      if (worldId === wid) setList(r.data, wid);
    }).catch(net).finally(() => { G.busy = false; });
  }
  SAVE_MAPS.push('b061');

  PANELS.b061 = {
    title: () => '💬 Messages au sol',
    html: () => {
      let h = item('Comment ça marche ?', `Va à l’endroit de ton choix et tape <b>/motsol ton message</b> (${MAX} lettres au plus). Les autres joueurs verront un petit panneau 💬 là où tu étais. ${PER_DAY} mots par jour, ils disparaissent après 7 jours. Les gros mots sont cachés.`);
      if (!logged()) return h + item('Il faut un compte', 'Les messages au sol marchent avec un compte en ligne.');
      h += `<div class="item"><b>✏️ Écrire un mot ici</b><div class="row" style="gap:6px;flex-wrap:wrap"><input id="b061Txt" maxlength="${MAX}" placeholder="Ton petit mot…" data-enter="#b061Go" style="flex:1;min-width:140px;height:40px;border:3px solid var(--ink);border-radius:10px;font:inherit;padding:0 8px">${btn('b061_post', '📌 Poser ici', ' id="b061Go"', 'green')}</div></div>`;
      if (G.world !== worldId) return h + item('Chargement…', 'Un instant.');
      if (!G.list.length) return h + item('Aucun mot dans ce monde', 'Sois le premier à en laisser un !');
      return h + G.list.map(m => `<div class="item"><b>💬 ${esc(m.pseudo)}</b><small>${esc(m.text)}</small>${row(btn('b061_open', '👀 Lire', ` data-k="${m.id}"`, 'alt') + (m.can_delete ? btn('b061_del', '🗑️', ` data-k="${m.id}"`, 'red') : ''))}</div>`).join('');
    }
  };
  PANELS.b061_lire = {
    title: () => '💬 Un mot au sol',
    html: () => {
      const m = G.list.find(x => x.id === G.open);
      if (!m) return item('Ce mot n’est plus là', 'Il a peut-être été effacé.');
      return `<div class="item" style="background:#fff7d6"><b>💬 ${esc(m.pseudo)} a écrit :</b><small style="font-size:15px">${esc(m.text)}</small></div>`
        + row((m.can_delete ? btn('b061_del', '🗑️ Effacer', ` data-k="${m.id}"`, 'red') : btn('b061_report', '🚩 Signaler (méchant ou bizarre)', ` data-k="${m.id}"`, 'alt')) + btn('b061_list', '📜 Tous les mots ici', '', 'alt'));
    }
  };
  ACTS.b061_post = () => { const el = document.getElementById('b061Txt'); post(el ? el.value : ''); };
  ACTS.b061_open = b => { G.open = +b.dataset.k; openPanel('b061_lire'); };
  ACTS.b061_list = () => { openPanel('b061'); load(); };
  ACTS.b061_del = b => {
    const wid = worldId;
    api('POST', `/motsol/${+b.dataset.k}/delete`).then(r => { if (r.ok) { toast('Mot effacé', '#c9bfff'); if (worldId === wid) setList(r.data, wid); if (panelOpen === 'b061_lire') closePanel(); } else fail(r); }).catch(net);
  };
  ACTS.b061_report = b => {
    const wid = worldId;
    api('POST', `/motsol/${+b.dataset.k}/report`).then(r => { if (r.ok) { toast('Merci ! Les admins vont regarder ce mot.', '#7ee0a1'); if (worldId === wid) setList(r.data, wid); closePanel(); } else fail(r); }).catch(net);
  };
  CMDS['/motsol'] = rest => { if ((rest || '').trim()) post(rest); else { openPanel('b061'); load(); } };
  /* admin : un faux mot (seulement chez toi, sans serveur) pour voir à quoi ressemble le panneau */
  CMDS['/motsoltest'] = () => {
    if (!admin()) return;
    G.fake++; G.world = worldId;
    G.list = G.list.concat([{id: -G.fake, pseudo: 'Test', text: 'Ceci est un mot de test (seulement chez toi).', x: +(player.pos.x + 2).toFixed(1), z: +player.pos.z.toFixed(1), mine: true, can_delete: false}]);
    buildObjs(); log('Admin : faux mot posé à côté de toi (pas envoyé au serveur).', '#c9bfff');
  };
  HOOK.world.push(id => { G.objs = []; G.list = []; G.world = null; setTimeout(() => { if (worldId === id) load(); }, 1500); });

  ACT_INFO['/motsol'] = ['joueurs', '💬 Messages au sol', 'Laisse un petit mot à l’endroit où tu es : les autres joueurs voient un panneau 💬 et peuvent le lire (3 par jour, 7 jours).'];
  HELP_EXTRA.push('<div class="item"><b>💬 Messages au sol</b><small>Tape /motsol suivi de ton message pour le poser là où tu es. Les autres joueurs voient un petit panneau 💬 : approche-toi et appuie sur E pour le lire. 3 mots par jour, ils disparaissent après 7 jours. Un mot méchant ? Signale-le.</small></div>');
  AIDE_EXTRA.push('💬 Messages au sol (/motsol texte) : laisse un petit mot à un endroit, les autres le lisent avec E');
  ACTIVITIES.push(['💬 Messages au sol', '/motsol']);
  CMD_EXTRA.push(['Messages au sol', '/motsol', false], ['Test : faux mot au sol', '/motsoltest', true]);
})();
