/* Brouillon 65 : Emotes à deux (/tope, /calin, /dansedeux, /accepte, panneau /duo) — tope-là, câlin ou danse à deux avec un joueur proche.
   Pas de serveur : l'invitation et le « oui » passent par le canal des effets multijoueur (mpFx / mpFxIn, k = 'b065_ask' et 'b065_go').
   Les poses sont des emotes (EMOTES + EMOTE_EXTRA) : les autres joueurs les voient grâce au champ « em » de l'état multijoueur. */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const mpOn = () => typeof MP !== 'undefined' && MP.on && MP.remotes;
  const REACH = 6, WAIT = 20000;
  /* type → [nom, emoji, clé de l'emote, distance entre les deux joueurs] */
  const DUO = {tope: ['Tope-là', '✋', 'b065_tope', 1.2], calin: ['Câlin', '🤗', 'b065_calin', 0.85], danse: ['Danse à deux', '💃', 'b065_duo', 1.6]};
  const st = () => { S.b065 = Object.assign({tope: 0, calin: 0, danse: 0}, S.b065 || {}); return S.b065; };
  SAVE_MAPS.push('b065');
  const Q = {inv: [], sent: null, fxT: 0, partner: null};

  /* ----- les poses (coudes eL/eR et genoux kL/kR) ----- */
  EMOTES.b065_tope = {name: 'Tope-là', alias: []};
  EMOTES.b065_calin = {name: 'Câlin', alias: []};
  EMOTES.b065_duo = {name: 'Danse à deux', alias: []};
  Object.assign(EMOTE_EXTRA, {
    b065_tope: (t, s, P) => { const up = Math.min(1, t / 0.45), hit = t > 0.45 && t < 0.7 ? s((t - 0.45) / 0.25 * Math.PI) : 0; P.aR.x = -2.5 * up - hit * 0.25; P.aR.z = -0.25 * up; P.eR.x = -0.35 * up; P.T.x = -0.05 - hit * 0.08; P.H.x = -0.12; P.aL.z = 0.12; P.kL.x = P.kR.x = 0.1 * hit; },
    b065_calin: (t, s, P) => { const sway = s(t * 2.2) * 0.06; P.aL.x = P.aR.x = -1.3; P.aL.z = -0.5; P.aR.z = 0.5; P.eL.x = P.eR.x = -0.5; P.eL.z = -0.8; P.eR.z = 0.8; P.T.x = 0.12; P.T.z = sway; P.H.x = 0.1; P.H.z = sway * 1.5; P.gz = sway * 0.4; },
    b065_duo: (t, s, P) => { const b = s(t * 6), sw = s(t * 3), dip = (1 - Math.cos(t * 12)) / 2; P.aL.x = -1.1 - b * 0.3; P.aR.x = -1.1 + b * 0.3; P.aL.z = 0.6; P.aR.z = -0.6; P.eL.x = P.eR.x = -0.9; P.lL.x = P.lR.x = -0.2 * dip; P.kL.x = P.kR.x = 0.4 * dip; P.T.y = sw * 0.35; P.H.z = -sw * 0.1; P.gz = sw * 0.05; }
  });

  const near = () => {
    const L = []; if (!mpOn()) return L;
    MP.remotes.forEach((R, id) => { if (!R.p || !R.root) return; const d = Math.hypot(R.x - player.pos.x, R.z - player.pos.z); if (d <= REACH) L.push({id, R, d, pseudo: R.p.pseudo}); });
    return L.sort((a, b) => a.d - b.d);
  };
  function ask(type, name) {
    const T = DUO[type]; if (!T) return;
    if (!mpOn()) { toast('Il faut jouer en multijoueur (avec d’autres joueurs) pour ça', '#ff9a8b'); return; }
    if (player.riding) { toast('Descends de ta monture d’abord', '#ff9a8b'); return; }
    const L = near(), nm = String(name || '').trim().toLowerCase();
    const tg = nm ? L.find(x => String(x.pseudo).toLowerCase() === nm) : L[0];
    if (!tg) { toast(nm ? `${name} n’est pas assez près de toi (${REACH} m)` : 'Personne n’est assez près de toi : approche-toi d’un joueur', '#ff9a8b'); return; }
    Q.sent = {id: tg.id, type, at: performance.now()};
    mpFx({k: 'b065_ask', to: tg.id, e: type});
    toast(`${T[1]} Tu proposes un ${T[0].toLowerCase()} à ${tg.pseudo}… (il doit accepter)`, '#c9bfff'); sfx('click', 0.1);
  }
  function accept(idx) {
    Q.inv = Q.inv.filter(v => performance.now() - v.at < WAIT);
    const v = idx == null ? Q.inv[Q.inv.length - 1] : Q.inv[idx];
    if (!v) { toast('Personne ne t’a rien proposé (ou c’était il y a trop longtemps)', '#ff9a8b'); return; }
    const R = MP.remotes.get(v.id); Q.inv = Q.inv.filter(x => x !== v);
    if (!R || Math.hypot(R.x - player.pos.x, R.z - player.pos.z) > REACH + 2) { toast(`${v.pseudo} est trop loin maintenant`, '#ff9a8b'); return; }
    if (player.riding) setRiding(false);
    /* je me place devant lui, à la bonne distance, et on se regarde */
    const T = DUO[v.type], dx = player.pos.x - R.x, dz = player.pos.z - R.z, d = Math.hypot(dx, dz) || 1;
    player.pos.set(R.x + dx / d * T[3], 0, R.z + dz / d * T[3]);
    mpFx({k: 'b065_go', to: v.id, e: v.type});
    play(v.type, R, v.pseudo);
  }
  function play(type, R, pseudo) {
    const T = DUO[type]; if (!T || !R) return;
    player.rot = Math.atan2(R.x - player.pos.x, R.z - player.pos.z); player.vy = 0;
    player.emote = {k: T[2], t: 0};
    Q.partner = {R, type, t: 0, fx: false};
    st()[type]++; persist();
    log(`${T[1]} ${T[0]} avec ${pseudo} ! (bouge pour arrêter)`, '#c9bfff');
  }
  /* l'effet au milieu des deux joueurs : claque et étincelles pour le tope-là, cœurs roses pour le câlin */
  HOOK.tick.push(dt => {
    const p = Q.partner; if (!p) return;
    if (!player.emote || player.emote.k !== DUO[p.type][2]) { Q.partner = null; return; }
    p.t += dt;
    const mid = new THREE.Vector3((player.pos.x + p.R.x) / 2, 0, (player.pos.z + p.R.z) / 2);
    if (p.type === 'tope' && !p.fx && p.t > 0.55) { p.fx = true; mid.y = 2.4; sparks(mid, 0xffe27a, 16, 1); dmgNum(mid, 'Tope-là !', '#ffe27a', 0.5); sfx('hit', 0.25); }
    if (p.type === 'calin' && p.t > 0.6) { p.hT = (p.hT || 0) - dt; if (p.hT <= 0) { p.hT = 0.5; mid.y = 2.3; sparks(mid, 0xff7fb0, 4, 0.6); } }
    if (p.type !== 'danse' && p.t > 4) { player.emote = null; P.g.rotation.set(0, 0, 0); P.g.position.y = 0; jointsReset(P); Q.partner = null; }
  });

  /* ----- le canal des effets : on garde les autres effets du jeu ----- */
  const mpFxIn0 = window.mpFxIn;
  if (typeof mpFxIn0 === 'function') {
    window.mpFxIn = function (id, d) {
      if (d && (d.k === 'b065_ask' || d.k === 'b065_go')) {
        const R = MP.remotes.get(id); if (!R || !d.i || d.i <= (R.fxSeen || 0)) return;
        R.fxSeen = d.i;
        if (d.to !== MP.me || !DUO[d.e]) return;
        const T = DUO[d.e], ps = (R.p && R.p.pseudo) || '?';
        if (d.k === 'b065_ask') {
          Q.inv = Q.inv.filter(v => v.id !== id && performance.now() - v.at < WAIT).concat([{id, type: d.e, pseudo: ps, at: performance.now()}]);
          toast(`${T[1]} ${ps} te propose un ${T[0].toLowerCase()} ! Tape /accepte (ou ouvre /duo)`, '#ffc933'); sfx('item', 0.2);
          if (panelOpen === 'b065') renderPanel();
        } else if (Q.sent && Q.sent.id === id && Q.sent.type === d.e && performance.now() - Q.sent.at < WAIT + 5000) {
          Q.sent = null; play(d.e, R, ps);
        }
        return;
      }
      return mpFxIn0.apply(this, arguments);
    };
  }

  PANELS.b065 = {
    title: () => '🤝 Emotes à deux',
    html: () => {
      let h = item('Comment ça marche ?', `Approche-toi d’un joueur (moins de ${REACH} m) et propose-lui un tope-là, un câlin ou une danse à deux. S’il accepte, vous le faites ensemble !`);
      if (!mpOn()) return h + item('Personne autour', 'Il faut jouer en multijoueur, avec d’autres joueurs dans le même monde.');
      Q.inv = Q.inv.filter(v => performance.now() - v.at < WAIT);
      if (Q.inv.length) h += `<div class="item" style="background:#fff7d6"><b>📬 On te propose</b>${Q.inv.map((v, i) => row(`<span style="flex:1;min-width:120px">${DUO[v.type][1]} <b>${esc(v.pseudo)}</b> : ${DUO[v.type][0]}</span>` + btn('b065_ok', '✅ Accepter', ` data-k="${i}"`, 'green'))).join('')}</div>`;
      const L = near();
      if (!L.length) return h + item('Personne assez près', 'Approche-toi d’un autre joueur, puis rouvre /duo.');
      return h + L.map(x => `<div class="item"><b>${esc(x.pseudo)}</b><small>à ${x.d.toFixed(1)} m</small>${row(Object.entries(DUO).map(([k, T]) => btn('b065_ask', `${T[1]} ${T[0]}`, ` data-k="${k}" data-p="${esc(x.pseudo)}"`, 'alt')).join(''))}</div>`).join('');
    }
  };
  ACTS.b065_ask = b => { closePanel(); ask(b.dataset.k, b.dataset.p); };
  ACTS.b065_ok = b => { closePanel(); accept(+b.dataset.k); };
  CMDS['/tope'] = rest => ask('tope', rest);
  CMDS['/calin'] = rest => ask('calin', rest);
  CMDS['/dansedeux'] = rest => ask('danse', rest);
  CMDS['/accepte'] = () => accept();
  CMDS['/duo'] = () => openPanel('b065');
  /* admin : jouer l'emote à deux tout seul, face au joueur le plus proche (ou devant toi) */
  CMDS['/duotest'] = rest => {
    if (!admin()) return;
    const type = DUO[(rest || '').trim()] ? rest.trim() : 'tope', L = near();
    const R = L[0] ? L[0].R : {x: player.pos.x + Math.sin(player.rot) * DUO[type][3], z: player.pos.z + Math.cos(player.rot) * DUO[type][3]};
    play(type, R, L[0] ? L[0].pseudo : 'personne (test)'); log('Admin : emote à deux de test (/duotest tope, calin ou danse).', '#c9bfff');
  };

  ACH.push({id: 'b065_duo', name: 'Copains comme cochons', what: 'emotes à deux', t: [5, 25, 100], title: 'Super copain', get: () => { const s = S.b065 || {}; return (s.tope || 0) + (s.calin || 0) + (s.danse || 0); }});
  ACT_INFO['/duo'] = ['joueurs', '🤝 Emotes à deux', 'Tope-là, câlin ou danse à deux avec un joueur proche : il reçoit ta proposition et accepte avec /accepte.'];
  HELP_EXTRA.push('<div class="item"><b>🤝 Emotes à deux</b><small>Près d’un autre joueur, tape /tope, /calin ou /dansedeux (ou ouvre /duo). Il reçoit ta proposition : s’il tape /accepte, vous faites l’emote ensemble, face à face. Bouge pour arrêter.</small></div>');
  AIDE_EXTRA.push('🤝 Emotes à deux (/tope, /calin, /dansedeux, /accepte, /duo) : tope-là, câlin ou danse avec un joueur proche');
  ACTIVITIES.push(['🤝 Emotes à deux', '/duo']);
  CMD_EXTRA.push(['Tope-là', '/tope', false], ['Câlin', '/calin', false], ['Danse à deux', '/dansedeux', false], ['Accepter une emote à deux', '/accepte', false], ['Test : emote à deux', '/duotest', true]);
})();
