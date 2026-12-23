/* ===== 2.180 : monter à deux sur les grandes montures (bouton « Monter » de la carte de visite, /monte, /descends) =====
   Le joueur qui veut monter s'approche d'un joueur assis sur une grande monture (taille 1,3 et plus, ou le Dragon Ancien),
   clique sur le bouton « Monter » qui apparaît au-dessus de « Voir la carte de visite » (ou tape /monter pseudo). Le propriétaire de la monture tape /monte pour le laisser monter :
   il s'assoit derrière lui et se laisse porter.
   Pas de serveur : l'invitation passe par le canal des effets multijoueur (mpFx / mpFxIn, k = 'b102_ask' (je demande), 'b102_go' (oui), 'b102_off' (on descend)).
   Les autres joueurs voient le passager assis grâce à l'état multijoueur (MP_STATE) : « m2p » = le passager du propriétaire, « m2d » = le propriétaire du passager.
   Le passager suit aussi le propriétaire quand il s'envole vers une autre île (comme « Aller voir » dans Multijoueur). */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const mpOn = () => typeof MP !== 'undefined' && MP.on && MP.remotes;
  const REACH = 8, WAIT = 30000, GRACE = 6000, LOST = 25000, BIG = 1.3;
  /* une grande monture : le Dragon Ancien, ou une espèce de taille 1,3 et plus (les espèces de l'élevage comptent aussi) */
  const isBig = type => type === 'dragon_ancien' || !!(type && mountResolve(type) && ENEMIES[type] && (ENEMIES[type].size || 1) >= BIG);
  const bigNames = () => Object.keys(MOUNTS).filter(k => isBig(k) && MOUNTS[k].name).map(k => MOUNTS[k].name);
  /* hauteur de la selle (même calcul que setRiding) et place du passager, un peu derrière */
  const seatOf = (g, type) => ((HQ() || (g && g.userData.k3d)) && ((g && g.userData.seat) || SEAT_HD[ENEMIES[type].shape]) || MOUNTS[type].seat) * ENEMIES[type].size;
  const backOf = type => type === 'dragon_ancien' ? 1.3 : Math.max(0.6, Math.min(1.4, 0.5 * ((ENEMIES[type] && ENEMIES[type].size) || 1)));
  const myBig = () => player.riding && mountObj && isBig(mountObj.type);
  const pseudoOf = id => { const R = MP.remotes && MP.remotes.get(id); return (R && R.p && R.p.pseudo) || ((MP.players || []).find(p => +p.id === +id) || {}).pseudo || '?'; };
  /* Q.sent : ma demande pour monter · Q.reqs : les demandes reçues (je suis le propriétaire) · Q.pass : mon passager · Q.ride : je suis assis derrière quelqu'un */
  const Q = {sent: null, pass: null, passMiss: 0, reqs: [], ride: null, test: null};

  /* jambes de chaque côté de la monture, mains vers celui de devant */
  const sitPose = (h, attacking) => {
    h.g.rotation.set(0, 0, 0); h.g.position.z = 0;
    h.legL.rotation.x = h.legR.rotation.x = -1.2; h.legL.rotation.z = 0.5; h.legR.rotation.z = -0.5;
    if (!attacking) { h.armL.rotation.x = -1.05; h.armL.rotation.z = 0.15; h.armR.rotation.x = -1.05; h.armR.rotation.z = -0.15; }
  };

  const near = () => {
    const L = []; if (!mpOn()) return L;
    MP.remotes.forEach((R, id) => { if (!R.p || !R.root) return; const d = Math.hypot(R.x - player.pos.x, R.z - player.pos.z); if (d <= REACH) L.push({id, R, d, pseudo: R.p.pseudo}); });
    return L.sort((a, b) => a.d - b.d);
  };

  /* ----- le passager : bouton « Monter » de la carte de visite (ou /monter pseudo) → il demande ----- */
  /* le joueur assis sur une grande monture, tout près (pour le bouton de la carte de visite) */
  const riderNear = pseudo => { const nm = String(pseudo || '').trim().toLowerCase(); return near().find(x => (!nm || String(x.pseudo).toLowerCase() === nm) && x.R.p.mt && isBig(x.R.p.mt)); };
  function request(pseudo) {
    if (!mpOn()) { toast('Il faut jouer en multijoueur (avec d’autres joueurs) pour monter à deux', '#ff9a8b'); return; }
    if (Q.ride) { toast('Tu es déjà assis derrière quelqu’un : tape /descends d’abord', '#ff9a8b'); return; }
    const tg = riderNear(pseudo);
    if (!tg) { toast(pseudo ? `${pseudo} n’est pas sur une grande monture à côté de toi (${REACH} m)` : `Approche-toi d’un joueur assis sur une grande monture (${REACH} m)`, '#ff9a8b'); return; }
    Q.sent = {id: tg.id, at: performance.now()};
    mpFx({k: 'b102_ask', to: tg.id});
    toast(`🐉 Tu demandes à ${tg.pseudo} de monter derrière lui… (il doit taper /monte)`, '#c9bfff'); sfx('click', 0.1);
  }
  /* ----- le propriétaire : /monte accepte la demande ----- */
  function allow(rest) {
    const arg = String(rest || '').trim();
    if (/^(stop|non|descends?)$/i.test(arg)) { dropPassenger(true); return; }
    if (!mpOn()) { toast('Il faut jouer en multijoueur (avec d’autres joueurs) pour monter à deux', '#ff9a8b'); return; }
    if (!myBig()) { toast(`Monte d’abord sur une grande monture. Grandes montures : ${bigNames().join(', ')}`, '#ff9a8b'); return; }
    if (Q.pass) { toast(`${pseudoOf(Q.pass)} est déjà assis derrière toi. Tape /monte stop pour le faire descendre`, '#ffc933'); return; }
    const nm = arg.toLowerCase();
    Q.reqs = Q.reqs.filter(v => performance.now() - v.at < WAIT && MP.remotes.has(v.id));
    const v = nm ? Q.reqs.find(x => String(x.pseudo).toLowerCase() === nm) : Q.reqs[Q.reqs.length - 1];
    if (!v) { toast(nm ? `${arg} ne t’a pas demandé à monter` : 'Personne ne demande à monter : le joueur doit s’approcher de toi et cliquer sur « Monter »', '#ff9a8b'); return; }
    const R = MP.remotes.get(v.id); Q.reqs = Q.reqs.filter(x => x !== v);
    if (!R || Math.hypot(R.x - player.pos.x, R.z - player.pos.z) > REACH + 4) { toast(`${v.pseudo} est trop loin maintenant`, '#ff9a8b'); return; }
    Q.pass = v.id; Q.passMiss = 0;
    mpFx({k: 'b102_go', to: v.id, e: mountObj.type});
    log(`🐉 ${v.pseudo} s’assoit derrière toi ! Tu conduis. (/monte stop pour le faire descendre)`, '#c9bfff'); sfx('mount', 0.3);
  }
  function dropPassenger(say) {
    if (!Q.pass) { if (say) toast('Personne n’est assis derrière toi', '#ff9a8b'); return; }
    const id = Q.pass; Q.pass = null; Q.passMiss = 0;
    mpFx({k: 'b102_off', to: id});
    if (say) toast(`${pseudoOf(id)} descend de ta monture`, '#c9bfff');
  }
  /* le passager s'assoit quand le propriétaire a dit oui */
  function sit(id, pseudo) {
    if (Q.pass) dropPassenger(false);
    if (player.riding) setRiding(false);
    if (player.soar) soarSet(false);
    player.emote = null;
    Q.ride = {owner: id, pseudo, at: performance.now(), miss: 0, tr: false};
    log(`🐉 Tu montes derrière ${pseudo} ! Il conduit. Saute ou tape /descends pour descendre.`, '#c9bfff'); sfx('mount', 0.3);
  }
  function leave(msg, quiet) {
    const r = Q.ride; if (!r) return; Q.ride = null;
    if (!quiet && mpOn()) mpFx({k: 'b102_off', to: r.owner});
    /* on saute sur le côté, en planant si la monture était en l'air */
    const R = MP.remotes && MP.remotes.get(r.owner), side = 1.6 + (R && R.mount ? backOf(R.mount.type) : 0);
    player.pos.x += Math.cos(player.rot) * side; player.pos.z -= Math.sin(player.rot) * side;
    if ((player.jy || 0) > groundAt(player.pos.x, player.pos.z) + 0.8) player.glide = true;
    player.vy = 0; P.g.position.set(0, 0, 0); P.g.rotation.set(0, 0, 0); P.legL.rotation.z = P.legR.rotation.z = 0; jointsReset(P);
    if (msg) toast(msg, '#c9bfff');
  }

  /* ----- chaque image, juste après les autres joueurs (avant la caméra) ----- */
  function rideFrame(dt) {
    const r = Q.ride; if (!r) return;
    if (!mpOn() || SPEC.on) { leave('', true); return; }
    if (player.riding) { leave(`Tu descends de la monture de ${r.pseudo}`); return; } /* il a pris sa propre monture */
    const O = MP.remotes.get(r.owner), now = performance.now();
    if (!O || !O.p || !O.root) { /* il est parti : on le suit sur l'autre île, ou on abandonne au bout d'un moment */
      r.miss += dt * 1000;
      if (r.miss > LOST) { leave(`${r.pseudo} est trop loin : tu descends`, true); return; }
      const p = (MP.players || []).find(x => +x.id === +r.owner);
      if (p && !r.tr && !voyage && p.world && p.world !== 'voyage' && p.world !== mpWorldKey()) {
        const [w, owner] = String(p.world).split('@'), ww = WORLDS[w];
        if (owner || !ww || (ww.interior && ww.interior !== 'mine')) { leave(`${r.pseudo} est entré chez lui : tu descends`, true); return; }
        if (S.level < (ww.req || 1)) { leave(`${ww.name} : niveau ${ww.req} requis, tu descends de la monture de ${r.pseudo}`, true); return; }
        r.tr = true; travel(w, 'center', `Sur la monture de ${r.pseudo}`, () => { player.pos.set((p.x || 0) - 1, 0, (p.z || 0) - 1); });
      }
      return;
    }
    r.miss = 0; r.tr = false;
    const ok = O.p.mt && O.mount && isBig(O.mount.type) && +O.p.m2p === +MP.me;
    if (!ok) {
      if (now - r.at > GRACE) { leave(O.p.mt ? `${r.pseudo} t’a fait descendre` : `${r.pseudo} est descendu de sa monture`, true); return; }
      if (!O.mount) return; /* il n'a pas encore reçu mon « oui » : on attend un peu, assis quand même s'il est sur sa monture */
    }
    const sn = Math.sin(O.rot), cs = Math.cos(O.rot), back = backOf(O.mount.type);
    player.pos.set(O.x - sn * back, 0, O.z - cs * back); player.rot = O.rot;
    player.jy = O.jy || 0; player.vy = 0; player.glide = false; player.emote = null; player.kbv = null;
    playerGroup.position.set(player.pos.x, O.root.position.y, player.pos.z); playerGroup.rotation.y = O.rot;
    P.g.position.set(0, O.mount.seat - 0.05, 0); sitPose(P, player.atkT < 1);
  }
  /* les passagers des autres joueurs (et le mien quand c'est moi qui conduis) */
  function seatRemotes() {
    MP.remotes.forEach((R, id) => {
      const d = R.p && +R.p.m2d; if (!d || !R.root) return;
      let base, rot, seat, type;
      if (d === +MP.me) { if (Q.pass !== id || !myBig()) return; base = playerGroup.position; rot = player.rot; type = mountObj.type; seat = seatOf(mountObj.g, type); }
      else { const O = MP.remotes.get(d); if (!O || !O.mount || !O.root || +(O.p && O.p.m2p) !== +id) return; base = O.root.position; rot = O.rot; type = O.mount.type; seat = O.mount.seat; }
      const back = backOf(type);
      R.root.position.set(base.x - Math.sin(rot) * back, base.y, base.z - Math.cos(rot) * back); R.root.rotation.y = rot;
      if (R.h) { R.h.g.position.set(0, seat - 0.05, 0); sitPose(R.h, R.atkT < 1); }
    });
  }
  /* le propriétaire : il descend, change de monture ou son passager s'en va → plus de passager */
  function ownerFrame(dt) {
    if (!Q.pass) return;
    if (!mpOn() || !myBig()) { dropPassenger(false); return; }
    const R = MP.remotes.get(Q.pass);
    if (R && R.p && +R.p.m2d === +MP.me) { Q.passMiss = 0; return; }
    Q.passMiss += dt * 1000;
    if (Q.passMiss > (R ? GRACE : LOST)) { const id = Q.pass; Q.pass = null; Q.passMiss = 0; toast(`${pseudoOf(id)} est descendu de ta monture`, '#c9bfff'); }
  }
  /* admin : un passager de test (un mannequin) assis derrière soi, pour voir la place */
  function testFrame() {
    const t = Q.test; if (!t) return;
    if (!myBig() || t.g.parent !== playerGroup) { if (t.g.parent) t.g.parent.remove(t.g); Q.test = null; return; }
    const type = mountObj.type; t.h.g.position.set(0, seatOf(mountObj.g, type) - 0.05, 0); sitPose(t.h, false); t.g.position.set(0, 0, -backOf(type));
  }

  const mpFrame0 = window.mpFrame;
  if (typeof mpFrame0 === 'function') {
    window.mpFrame = function (dt) {
      const out = mpFrame0.apply(this, arguments);
      try { ownerFrame(dt); rideFrame(dt); if (mpOn() && MP.remotes.size) seatRemotes(); testFrame(); } catch (e) { console.warn(e); }
      return out;
    };
  }
  /* sauter = descendre (même en plein vol : on plane jusqu'au sol) */
  const tryJump0 = window.tryJump;
  if (typeof tryJump0 === 'function') window.tryJump = function () { if (Q.ride && !SPEC.on) { leave(`Tu sautes de la monture de ${Q.ride.pseudo}`); return; } return tryJump0.apply(this, arguments); };
  MP_STATE.push(() => ({m2p: Q.pass || 0, m2d: Q.ride ? Q.ride.owner : 0}));

  /* ----- le canal des effets : on garde les autres effets du jeu ----- */
  const mpFxIn0 = window.mpFxIn;
  if (typeof mpFxIn0 === 'function') {
    window.mpFxIn = function (id, d) {
      if (d && (d.k === 'b102_ask' || d.k === 'b102_go' || d.k === 'b102_off')) {
        const R = MP.remotes.get(id); if (!R || !d.i || d.i <= (R.fxSeen || 0)) return;
        R.fxSeen = d.i;
        if (d.to !== MP.me) return;
        const ps = (R.p && R.p.pseudo) || '?';
        if (d.k === 'b102_ask') {
          Q.reqs = Q.reqs.filter(v => v.id !== id && performance.now() - v.at < WAIT).concat([{id, pseudo: ps, at: performance.now()}]);
          toast(myBig() ? `🐉 ${ps} veut monter derrière toi ! Tape /monte pour le laisser monter` : `🐉 ${ps} veut monter derrière toi : monte sur une grande monture puis tape /monte`, '#ffc933'); sfx('item', 0.2);
        } else if (d.k === 'b102_go') {
          const R2 = MP.remotes.get(id);
          if (Q.sent && Q.sent.id === id && performance.now() - Q.sent.at < WAIT + 5000 && !Q.ride && R2 && Math.hypot(R2.x - player.pos.x, R2.z - player.pos.z) <= REACH + 4) { Q.sent = null; sit(id, ps); }
          else mpFx({k: 'b102_off', to: id}); /* trop tard ou trop loin : je ne monte pas */
        } else if (Q.pass === id) { Q.pass = null; Q.passMiss = 0; toast(`${ps} est descendu de ta monture`, '#c9bfff'); }
        else if (Q.ride && Q.ride.owner === id) leave(`${ps} t’a fait descendre de sa monture`, true);
        return;
      }
      return mpFxIn0.apply(this, arguments);
    };
  }

  CMDS['/monte'] = rest => allow(rest);
  CMDS['/monter'] = rest => request(rest);
  CMDS['/descends'] = () => { if (Q.ride) leave(`Tu descends de la monture de ${Q.ride.pseudo}`); else if (Q.pass) dropPassenger(true); else toast('Tu n’es assis derrière personne', '#ff9a8b'); };
  /* le bouton « Monter », juste au-dessus de « Voir la carte de visite de… », près d'un joueur assis sur une grande monture */
  const CARD = 2.6; /* même distance que la carte de visite (z068) */
  const st = document.createElement('style');
  st.textContent = '#b102Up{position:absolute;left:50%;bottom:214px;transform:translateX(-50%);display:none;cursor:pointer;pointer-events:auto;font-weight:700;font-size:15px;padding:7px 18px;background:#7ee0a1;border-radius:24px;white-space:nowrap;z-index:5}'
    + 'body.touch #tstack > #b102Up{position:static;transform:none;align-self:flex-end;font-size:14px}';
  document.head.appendChild(st);
  const upBtn = document.createElement('div'); upBtn.id = 'b102Up'; upBtn.className = 'card'; upBtn.textContent = '🐉 Monter';
  upBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (upBtn._p) request(upBtn._p); });
  HOOK.tick.push(() => {
    const pr = document.getElementById('prompt'); let who = null;
    if (pr && pr.style.display !== 'none' && mpOn() && !voyage && !Q.ride && !player.riding && !panelOpen) {
      let bd = CARD; MP.remotes.forEach(R => { if (!R.p || !R.root || R.root.visible === false) return; const d = Math.hypot(R.x - player.pos.x, R.z - player.pos.z); if (d < bd) { bd = d; who = R; } });
      if (who && !(who.p.mt && isBig(who.p.mt) && !+who.p.m2p)) who = null; /* le plus proche (celui de la carte de visite) doit être sur une grande monture, sans passager */
    }
    if (who) { if (pr.parentNode && (upBtn.parentNode !== pr.parentNode || upBtn.nextSibling !== pr)) pr.parentNode.insertBefore(upBtn, pr); upBtn._p = who.p.pseudo; if (upBtn.style.display !== 'block') upBtn.style.display = 'block'; }
    else if (upBtn.style.display !== 'none') { upBtn.style.display = 'none'; upBtn._p = null; }
  });
  CMDS['/montetest'] = () => {
    if (!admin()) return;
    if (Q.test) { if (Q.test.g.parent) Q.test.g.parent.remove(Q.test.g); Q.test = null; log('Admin : passager de test retiré.', '#c9bfff'); return; }
    if (!myBig()) { toast(`Monte d’abord sur une grande monture. Grandes montures : ${bigNames().join(', ')}`, '#ff9a8b'); return; }
    const h = makeHumanoid({skin: 0xf1c8a0, shirt: 0x4a7bd0, pants: 0x2f3550, hair: 0x5a3a20, eyes: 0x222222}), g = new THREE.Group(); g.add(h.g); playerGroup.add(g);
    Q.test = {g, h}; testFrame(); log('Admin : un passager de test est assis derrière toi (/montetest pour le retirer).', '#c9bfff');
  };

  ACT_INFO['/monte'] = ['joueurs', '🐉 Monter à deux', 'Approche-toi d’un joueur sur une grande monture et clique sur le bouton « Monter » au-dessus de « Voir la carte de visite ». Il tape /monte pour te laisser monter derrière lui (ou non).'];
  HELP_EXTRA.push('<div class="item"><b>🐉 Monter à deux</b><small>On peut s’asseoir à deux sur une grande monture (Dragon, Griffon, Wyverne, Phénix, Raie, Requin, Pieuvre, Sphinx, Chameau, golems, Ent, Colosse, Titan, Dragon Ancien…). Celui qui veut monter s’approche du joueur sur sa monture : un bouton « 🐉 Monter » apparaît au-dessus de « Voir la carte de visite ». Il clique dessus (ou tape /monter pseudo). Le propriétaire de la monture décide : s’il tape /monte, l’autre monte : il s’assoit derrière lui et part avec lui partout, même en volant vers une autre île. Pour descendre : sauter ou /descends. /monte stop fait descendre ton passager.</small></div>');
  AIDE_EXTRA.push('🐉 Monter à deux (bouton « Monter » près du joueur ou /monter, puis /monte par le propriétaire, /descends, /monte stop) : s’asseoir derrière un joueur sur sa grande monture');
  ACTIVITIES.push(['🐉 Monter à deux', '/monte']);
  CMD_EXTRA.push(['Laisser monter le joueur qui le demande (grande monture)', '/monte', false], ['Demander à monter derrière un joueur', '/monter', false], ['Descendre de la monture d’un autre joueur', '/descends', false], ['Test : passager assis derrière toi', '/montetest', true]);
})();
