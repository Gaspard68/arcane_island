/* ===== Module 112 : 👀 Joueurs de ta session en direct (/direct, ou Multijoueur → « En direct »)
   Une carte par monde où se trouvent les joueurs de ta session : leurs points bougent en temps réel,
   avec la liste de ce que fait chacun (marche, immobile, combat, à cheval, en vol), sa vie et sa distance. ===== */
(() => {
  'use strict';
  const SM = new Map(); /* id → position lissée {x, z, px, pz, t} pour que les points glissent au lieu de sauter */
  let sel = null; /* monde affiché en grand (null = celui où il y a le plus de monde, ou le mien) */
  let acc = 0;

  const visible = p => p && (!p.iv || IS_ADMIN) && !p.sp;
  const others = () => (typeof MP !== 'undefined' && MP.on ? MP.players : []).filter(visible);
  const meKey = () => (typeof voyage !== 'undefined' && voyage) ? 'voyage' : mpWorldKey();
  const hidePos = () => !!(W && W.arena); /* en arène, les positions restent cachées (comme sur la carte) */

  /* la position la plus fraîche : celle du monde 3D (temps réel) si le joueur est dans mon monde, sinon celle du serveur */
  function posOf(p) {
    const R = MP.remotes && MP.remotes.get(p.id);
    if (R && p.world === meKey()) return {x: R.x, z: R.z, live: true};
    return {x: +p.x || 0, z: +p.z || 0, live: false};
  }
  function smooth(p, dt) {
    const t = posOf(p); let s = SM.get(p.id);
    if (!s) { s = {x: t.x, z: t.z, px: t.x, pz: t.z, sp: 0}; SM.set(p.id, s); }
    const k = t.live ? 1 : 1 - Math.pow(0.004, dt);
    const ox = s.x, oz = s.z; s.x += (t.x - s.x) * k; s.z += (t.z - s.z) * k;
    const v = dt > 0 ? Math.hypot(s.x - ox, s.z - oz) / dt : 0; s.sp = s.sp * 0.85 + v * 0.15;
    return s;
  }
  function action(p, s) {
    if (p.hp === 0) return '💀 K.O.';
    const mt = p.mt && MOUNTS[p.mt];
    if (mt && mt.fly && (p.m || s.sp > 0.5)) return `🕊️ vole (${mt.name || p.mt})`;
    if (mt) return (p.m || s.sp > 0.5) ? `🐴 à cheval, avance (${mt.name || p.mt})` : `🐴 à cheval, arrêté (${mt.name || p.mt})`;
    if (p.em) return '💃 fait une emote';
    if (s.lastA !== undefined && p.a !== s.lastA) { s.atkT = performance.now(); }
    s.lastA = p.a;
    if (s.atkT && performance.now() - s.atkT < 1500) return '⚔️ attaque';
    if (s.sp > 6) return '🏃 court';
    if (p.m || s.sp > 0.5) return '🚶 marche';
    return '🧍 immobile';
  }
  const worldsNow = () => { const g = new Map(); others().forEach(p => { const k = p.world || '?'; if (!g.has(k)) g.set(k, []); g.get(k).push(p); }); return g; };
  function pickWorld(g) {
    if (sel && g.has(sel)) return sel;
    if (g.has(meKey())) return meKey();
    let best = null; g.forEach((l, k) => { if (!best || l.length > g.get(best).length) best = k; }); return best;
  }

  window.b112Btn = () => MP.on ? `<button class="btn green" data-act="cmd" data-cmd="/direct" style="align-self:flex-start">👀 Voir les joueurs de la session en direct</button>` : '';

  PANELS.b112 = {
    title: () => '👀 Ta session en direct',
    html: () => {
      if (!mkOnline()) return '<small>Il faut un <b>compte en ligne</b> pour jouer avec les autres (bouton Compte).</small>';
      if (!MP.on) return '<small>Connexion au multijoueur…</small>';
      return '<small>Les points bougent en direct. Ton monde est mis à jour en temps réel, les autres mondes environ toutes les secondes. Touche un monde pour l’afficher en grand.</small>'
        + '<div id="b112tabs" class="row" style="gap:6px;flex-wrap:wrap"></div>'
        + '<div style="display:flex;justify-content:center"><canvas id="b112map" width="360" height="360" style="width:min(360px,100%);aspect-ratio:1;border:3px solid var(--ink);border-radius:50%;background:#2b5f8a"></canvas></div>'
        + '<div id="b112list" style="display:flex;flex-direction:column;gap:6px"></div>';
    }
  };

  function drawTabs(g, cur) {
    const el = document.getElementById('b112tabs'); if (!el) return;
    const sig = [...g.entries()].map(([k, l]) => k + ':' + l.length).join('|') + '#' + cur;
    if (el.dataset.sig === sig) return; el.dataset.sig = sig;
    el.innerHTML = [...g.entries()].map(([k, l]) => `<button class="btn ${k === cur ? 'green' : 'alt'}" data-act="b112_w" data-k="${esc(k)}" style="min-height:30px;padding:0 10px">${k === meKey() ? '📍 ' : ''}${esc(mpWorldName(k))} (${l.length})</button>`).join('') || '';
  }
  function drawMapLive(cur, list) {
    const c = document.getElementById('b112map'); if (!c) return; const x = c.getContext('2d'), S0 = c.width;
    const mine = cur === meKey() && W && !voyage;
    x.clearRect(0, 0, S0, S0);
    if (!cur) { x.fillStyle = '#fff'; x.font = '700 16px Fredoka, sans-serif'; x.textAlign = 'center'; x.fillText('Personne d’autre en ligne', S0 / 2, S0 / 2); return; }
    if (hidePos()) { x.fillStyle = '#fff'; x.font = '700 15px Fredoka, sans-serif'; x.textAlign = 'center'; x.fillText('Dans l’arène, les positions sont cachées', S0 / 2, S0 / 2); return; }
    let k;
    if (mine) { try { drawMap(x, S0, true); } catch (e) { void e; } k = (S0 / 2 - 6) / Math.max(shapeMax() + 6, W.interior ? 0 : Math.hypot(player.pos.x, player.pos.z) + 4); }
    else {
      let r = 40; list.forEach(p => { const s = SM.get(p.id); if (s) r = Math.max(r, Math.hypot(s.x, s.z) + 8); });
      k = (S0 / 2 - 10) / r;
      x.fillStyle = '#3d8f4e'; x.beginPath(); x.arc(S0 / 2, S0 / 2, S0 / 2 - 6, 0, 7); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 1; [0.33, 0.66].forEach(f => { x.beginPath(); x.arc(S0 / 2, S0 / 2, (S0 / 2 - 6) * f, 0, 7); x.stroke(); });
      x.fillStyle = 'rgba(255,255,255,.75)'; x.font = '700 14px Fredoka, sans-serif'; x.textAlign = 'center'; x.fillText(mpWorldName(cur), S0 / 2, 24);
    }
    const P = (px, pz) => [S0 / 2 + px * k, S0 / 2 + pz * k];
    list.forEach(p => {
      const s = SM.get(p.id); if (!s) return; const [a, b] = P(s.x, s.z);
      x.fillStyle = p.hp === 0 ? '#888' : '#3a8dff'; x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.arc(a, b, 7, 0, 7); x.fill(); x.stroke();
      const rot = +p.rot || 0; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.sin(rot) * 13, b + Math.cos(rot) * 13); x.stroke();
      x.font = '700 13px Fredoka, sans-serif'; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(20,24,48,.9)'; x.strokeText(p.pseudo, a, b - 12); x.fillStyle = '#fff'; x.fillText(p.pseudo, a, b - 12);
    });
    if (mine) { const [a, b] = P(player.pos.x, player.pos.z); x.fillStyle = '#ffc933'; x.strokeStyle = '#1d2340'; x.lineWidth = 2; x.beginPath(); x.arc(a, b, 6, 0, 7); x.fill(); x.stroke(); }
  }
  function drawList(all) {
    const el = document.getElementById('b112list'); if (!el) return;
    if (!all.length) { el.innerHTML = '<div class="item"><small>Personne d’autre n’est connecté dans ta session pour le moment. Partage le code de ta session pour inviter tes amis.</small></div>'; return; }
    el.innerHTML = all.map(p => {
      const s = SM.get(p.id) || {x: 0, z: 0, sp: 0}, same = p.world === meKey() && !voyage;
      const d = same ? Math.round(Math.hypot(s.x - player.pos.x, s.z - player.pos.z)) : null;
      const hp = p.max ? Math.max(0, Math.min(100, Math.round((p.hp || 0) / p.max * 100))) : null;
      return `<div class="item" style="gap:3px"><div class="row" style="justify-content:space-between;align-items:center;gap:6px"><b>${esc(p.pseudo)}${p.lvl ? ` <small>niv ${fmt(p.lvl)}</small>` : ''}</b><small>${esc(action(p, s))}</small></div>`
        + `<small>📍 ${esc(mpWorldName(p.world))}${same ? ` · à <b>${fmt(d)} m</b> de toi` : ''}${hidePos() ? '' : ` · position ${Math.round(s.x)}, ${Math.round(s.z)}`}</small>`
        + (hp != null ? `<div style="height:7px;border:2px solid var(--ink);border-radius:6px;overflow:hidden;background:#f3f1fb"><div style="height:100%;width:${hp}%;background:${hp > 50 ? '#7ee0a1' : hp > 20 ? '#ffc933' : '#ff6b7a'}"></div></div>` : '')
        + '</div>';
    }).join('');
  }

  HOOK.tick.push(dt => {
    if (typeof panelOpen === 'undefined' || panelOpen !== 'b112' || !MP.on) { if (SM.size && !(MP && MP.on)) SM.clear(); return; }
    const all = others(); const ids = new Set(all.map(p => p.id));
    SM.forEach((v, id) => { if (!ids.has(id)) SM.delete(id); });
    all.forEach(p => smooth(p, dt));
    const g = worldsNow(), cur = pickWorld(g);
    drawTabs(g, cur); drawMapLive(cur, cur ? g.get(cur) || [] : []);
    acc += dt; if (acc > 0.5) { acc = 0; drawList(all); }
  });

  ACTS.b112_w = b => { sel = b.dataset.k; const t = document.getElementById('b112tabs'); if (t) t.dataset.sig = ''; };
  CMDS['/direct'] = () => { if (!mkOnline()) { log('Il faut un compte en ligne pour voir les joueurs de ta session.', '#ff9a8b'); return; } sel = null; acc = 1; openPanel('b112'); if (!MP.on) mpStart(); };
  CMDS['/endirect'] = CMDS['/direct'];
  CMDS['/suivi'] = CMDS['/direct'];

  HELP_EXTRA.push('<div class="item"><b>👀 Ta session en direct (/direct)</b><small>Dans le Multijoueur, le bouton « Voir les joueurs de la session en direct » (ou /direct) ouvre une carte où les autres joueurs de ta session bougent en temps réel, avec un onglet par monde où il y a quelqu’un. En dessous, la liste dit pour chacun où il est, ce qu’il fait (marche, court, immobile, attaque, à cheval, en vol), sa vie et sa distance s’il est dans ton monde. Dans l’arène, les positions sont cachées.</small></div>');
  AIDE_EXTRA.push('👀 /direct : voir en direct les déplacements des joueurs de ta session (carte et liste)');
  ACTIVITIES.push(['👀 Session en direct', '/direct']);
  ACT_INFO['/direct'] = ['joueurs', '👀 Session en direct', 'Une carte où les autres joueurs de ta session bougent en temps réel, avec ce que fait chacun.'];
  CMD_EXTRA.push(['Voir les joueurs de ta session en direct', '/direct', false]);
})();
