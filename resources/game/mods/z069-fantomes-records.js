/* Brouillon 69 : Fantômes des records (/fantome) — dans les courses de montures (circuit au sol et circuit du ciel),
   tu cours contre le fantôme du meilleur joueur (ou contre ton propre fantôme). Ton trajet est enregistré (un point toutes les 200 ms)
   et envoyé au serveur quand tu bats ton record. Serveur : brouillons/serveur/069 (RaceGhostController).
   Remplace (en gardant l’original) les fonctions du jeu raceStart et raceFinish. La régate en bateau n’est pas encore branchée. */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const logged = () => !!(online && account);
  const STEP = 200, COURSES = ['sol', 'ciel'];
  const st = () => { S.b069 = Object.assign({mode: 'best', beat: 0, day: '', paid: 0}, S.b069 || {}); return S.b069; };
  SAVE_MAPS.push('b069');
  const G = {rec: [], k: null, ghost: null, info: {}, mesh: null, label: null, beaten: false};
  const tms = v => (typeof fmtMs === 'function' ? fmtMs(v) : (v / 1000).toFixed(1) + ' s');
  const today = () => new Date(srvNow()).toISOString().slice(0, 10);

  function load(k, cb) {
    if (!logged()) { if (cb) cb(); return; }
    const who = st().mode === 'mine' ? 'mine' : 'best';
    api('GET', `/fantome?course=${k}&who=${who}`).then(r => { if (r.ok) { G.info[k] = r.data; if (cb) cb(r.data); } })
      .catch(() => {}).finally(() => { if (panelOpen === 'b069') renderPanel(); });
  }
  /* le fantôme : un petit bonhomme violet transparent, avec son pseudo et son temps */
  function makeMesh(gh) {
    hideMesh();
    const g = new THREE.Group(), body = CYL(0.32, 0.42, 1.1, 0xb48cff, 10), head = SPH(0.3, 0xd8c8ff);
    body.position.y = 0.9; head.position.y = 1.75; g.add(body, head);
    const glow = glowSprite(0xb48cff, 2.2); glow.position.y = 1.2; g.add(glow);
    g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.45; o.material.depthWrite = false; } });
    worldGroup.add(g); G.mesh = g;
    G.label = addLabel(g, 2.6, `👻 ${esc(gh.pseudo)} · ${tms(gh.ms)}`, 'tame');
  }
  function hideMesh() {
    if (G.mesh && G.mesh.parent) G.mesh.parent.remove(G.mesh);
    if (G.label) { G.label.el.remove(); const i = labels.indexOf(G.label); if (i >= 0) labels.splice(i, 1); }
    G.mesh = null; G.label = null;
  }

  /* départ : on remet l'enregistrement à zéro et on va chercher le fantôme */
  const origStart = raceStart;
  raceStart = function (k) {
    const r = origStart.apply(this, arguments);
    if (RACE.on === k && COURSES.includes(k)) {
      G.rec = []; G.k = k; G.ghost = null; G.beaten = false; hideMesh();
      if (st().mode !== 'off') load(k, d => { if (RACE.on === k && d && d.ghost && d.ghost.path && d.ghost.path.length > 1) { G.ghost = d.ghost; makeMesh(d.ghost); toast(`👻 Fantôme de ${d.ghost.pseudo} (${tms(d.ghost.ms)}) : bats-le !`, '#c9bfff'); } });
    }
    return r;
  };
  /* arrivée : on envoie le trajet si c'est un nouveau record, et on regarde si on a battu le fantôme */
  const origFinish = raceFinish;
  raceFinish = function (ms) {
    const k = RACE.on, old = S.race && S.race[k] && S.race[k].best, path = G.rec.slice(), gh = G.ghost;
    if (k && path.length) { const p = player.pos; path.push([+p.x.toFixed(1), +((player.jy || 0)).toFixed(1), +p.z.toFixed(1)]); }
    const res = origFinish.apply(this, arguments);
    try {
      if (k && COURSES.includes(k)) {
        if (gh && ms < gh.ms) {
          const s = st(); s.beat++; if (s.day !== today()) { s.day = today(); s.paid = 0; }
          let msg = `👻 Tu as battu le fantôme de ${gh.pseudo} !`;
          if (s.paid < 3 && gh.pseudo !== account) { s.paid++; const g = 500 + Math.max(1, S.level || 1) * 20; S.gold += g; msg += ` +${fmt(g)} $`; refreshHud(true); }
          persist(); setTimeout(() => toast(msg, '#ffc933'), 2500);
        }
        if ((!old || ms < old) && logged() && path.length >= 10) {
          const n = Math.floor(ms / STEP) + 1, P2 = path.slice(0, n + 2);
          api('POST', '/fantome', {course: k, ms: Math.round(ms), mount: RACE.mount || '', path: P2}).then(r => {
            if (r.ok && r.data.ok) setTimeout(() => toast(`👻 Ton fantôme est enregistré${r.data.rank ? ` (n°${r.data.rank} de la course)` : ''} !`, '#c9bfff'), 4500);
          }).catch(() => {});
        }
      }
    } catch (e) { console.warn('fantome', e); }
    G.ghost = null; G.rec = []; hideMesh();
    return res;
  };

  HOOK.tick.push(() => {
    if (!RACE.on || !COURSES.includes(RACE.on)) { if (G.mesh) { hideMesh(); G.ghost = null; } return; }
    if (!RACE.t0) return;
    const el = performance.now() - RACE.t0, p = player.pos;
    while (G.rec.length * STEP <= el && G.rec.length < 1500) G.rec.push([+p.x.toFixed(1), +((player.jy || 0)).toFixed(1), +p.z.toFixed(1)]);
    const gh = G.ghost; if (!gh || !G.mesh) return;
    const P2 = gh.path, f = el / (gh.step || STEP), i = Math.min(P2.length - 1, Math.floor(f)), j = Math.min(P2.length - 1, i + 1), u = Math.min(1, f - i);
    const a = P2[i], b = P2[j], x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, z = a[2] + (b[2] - a[2]) * u;
    G.mesh.position.set(x, hAt(x, z) + y, z);
    if (Math.hypot(b[0] - a[0], b[2] - a[2]) > 0.01) G.mesh.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
    if (i >= P2.length - 1 && !G.beaten) { G.beaten = true; toast(`👻 Le fantôme de ${gh.pseudo} est arrivé !`, '#c9bfff'); }
  });

  PANELS.b069 = {
    title: () => '👻 Fantômes des records',
    html: () => {
      const s = st();
      let h = item('Comment ça marche ?', 'Pendant les courses de montures (Hippodrome des Vents), un fantôme violet refait le trajet du record. Bats-le ! Quand tu bats ton propre record, ton trajet devient ton fantôme.');
      h += `<div class="item"><b>Contre qui ?</b>${row([['best', '🏆 Le meilleur joueur'], ['mine', '🙋 Mon propre fantôme'], ['off', '🚫 Pas de fantôme']].map(([k, t]) => btn('b069_mode', t, ` data-k="${k}"`, s.mode === k ? 'green' : 'alt')).join(''))}</div>`;
      if (!logged()) return h + item('Il faut un compte', 'Les fantômes sont gardés sur le serveur : connecte-toi avec un compte en ligne.');
      h += COURSES.map(k => {
        const C = RACES[k], d = G.info[k], gh = d && d.ghost;
        const info = !d ? 'Chargement…' : `${gh ? `👻 ${esc(gh.pseudo)} : <b>${tms(gh.ms)}</b>${gh.mount ? ` (${esc(gh.mount)})` : ''}` : 'Pas encore de fantôme'}<br>🙋 Ton fantôme : ${d.mine_ms ? `<b>${tms(d.mine_ms)}</b> · n°${d.rank}` : 'aucun'}`;
        return `<div class="item"><b>${C ? C.ico + ' ' + C.name : k}</b><small>${info}</small>${row(btn('b069_go', '🏁 Courir contre le fantôme', ` data-k="${k}"`, 'green'))}</div>`;
      }).join('');
      return h + item('Récompense', 'Battre le fantôme d’un autre joueur : un bonus d’argent (3 fois par jour).');
    }
  };
  ACTS.b069_mode = b => { st().mode = b.dataset.k; persist(); COURSES.forEach(k => load(k)); renderPanel(); };
  ACTS.b069_go = b => { closePanel(); raceStart(b.dataset.k); };
  CMDS['/fantome'] = () => { openPanel('b069'); COURSES.forEach(k => load(k)); };
  /* admin : un faux fantôme qui tourne autour de toi pendant 20 s (sans course, sans serveur) */
  CMDS['/fantometest'] = () => {
    if (!admin()) return;
    const cx = player.pos.x, cz = player.pos.z, path = [];
    for (let i = 0; i <= 100; i++) { const a = i / 100 * Math.PI * 4; path.push([+(cx + Math.cos(a) * 6).toFixed(1), 0, +(cz + Math.sin(a) * 6).toFixed(1)]); }
    const gh = {pseudo: 'Fantôme test', ms: 20000, step: STEP, path}; makeMesh(gh);
    const t0 = performance.now(), fn = () => {
      if (!G.mesh) return; const f = (performance.now() - t0) / STEP, i = Math.min(path.length - 1, Math.floor(f)), p = path[i];
      G.mesh.position.set(p[0], hAt(p[0], p[2]), p[2]); if (i < path.length - 1) requestAnimationFrame(fn); else hideMesh();
    };
    requestAnimationFrame(fn); log('Admin : faux fantôme pendant 20 secondes.', '#c9bfff');
  };

  ACH.push({id: 'b069_beat', name: 'Chasseur de fantômes', what: 'fantômes battus en course', t: [1, 10, 50], title: 'Plus rapide qu’un fantôme', get: () => (S.b069 && S.b069.beat) || 0});
  ACT_INFO['/fantome'] = ['jeux', '👻 Fantômes des records', 'Dans les courses de montures, cours contre le fantôme du meilleur joueur (ou contre le tien) et essaie de le battre.'];
  HELP_EXTRA.push('<div class="item"><b>👻 Fantômes des records</b><small>Tape /fantome puis « Courir contre le fantôme » : pendant la course, un fantôme violet refait le trajet du record. Arrive avant lui ! Quand tu bats ton record, ton trajet devient ton fantôme, que les autres pourront affronter.</small></div>');
  AIDE_EXTRA.push('👻 Fantômes des records (/fantome) : course contre le fantôme du meilleur joueur');
  ACTIVITIES.push(['👻 Fantômes des records', '/fantome']);
  CMD_EXTRA.push(['Fantômes des records', '/fantome', false], ['Test : faux fantôme', '/fantometest', true]);
})();
