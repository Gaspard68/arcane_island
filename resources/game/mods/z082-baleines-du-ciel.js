/* Brouillon 82 : Baleines du ciel (/baleines)
   Toutes les 15 minutes, il y a une chance (45 %) qu'un groupe de 1 à 3 baleines géantes traverse le ciel pendant 80 secondes.
   L'heure, la direction et le nombre se calculent avec srvNow() : tous les joueurs les voient en même temps.
   Reste 4 secondes sous leur ombre : « Chant des baleines » = XP des monstres +25 % pendant 5 minutes. */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const st = () => { S.b082 = Object.assign({seen: 0, blessUntil: 0, last: -1}, S.b082 || {}); return S.b082; };
  SAVE_MAPS.push('b082');
  const SLOT = 15 * 60000, DUR = 80000, Y = 38;
  const BW = {force: null, g: null, whales: [], under: 0, t: 0};

  /* passage du créneau n : {start, n, a} ou null */
  function plan(n) {
    const h = strHash('b082:' + n); if (h % 100 >= 45) return null;
    const start = n * SLOT + 60000 + (Math.floor(h / 100) % 9) * 60000; if (PHENO.pris(4, start, start + DUR)) return null;
    return {start, n: 1 + Math.floor(h / 900) % 3, a: (Math.floor(h / 2700) % 628) / 100, id: n};
  }
  PHENO.add(4, (a, b) => { if (BW.force && BW.force.start < b && BW.force.start + DUR > a) return true; const p = plan(Math.floor(a / SLOT)); return !!p && p.start < b && p.start + DUR > a; });
  function current() {
    const now = srvNow();
    if (BW.force && now < BW.force.start + DUR) return BW.force;
    const p = plan(Math.floor(now / SLOT)); return p && now >= p.start && now < p.start + DUR ? p : null;
  }
  function next() {
    const now = srvNow(); let n = Math.floor(now / SLOT);
    for (let i = 0; i < 12; i++, n++) { const p = plan(n); if (p && p.start + DUR > now) return p; }
    return null;
  }
  const skyOk = () => W && !W.interior && !voyage && typeof wxEnv === 'function' && wxEnv() === 'air';

  function makeWhale(i) {
    const g = new THREE.Group(), col = [0x4a6fa8, 0x5a7fc0, 0x3d5f94][i % 3];
    const body = SPH(1, col, null, 14, 10); body.scale.set(7, 3, 3.2); g.add(body);
    const belly = SPH(1, 0xdfe8f5, null, 12, 8); belly.scale.set(6.2, 2.2, 2.6); belly.position.set(0.3, -0.9, 0); g.add(belly);
    const tail = new THREE.Group(); tail.position.x = -6.5; g.add(tail);
    const stem = SPH(1, col, null, 10, 8); stem.scale.set(2.6, 1.2, 1.2); stem.position.x = -1.5; tail.add(stem);
    const fin = B(1.6, 0.25, 5, col); fin.position.x = -3.6; tail.add(fin);
    [-1, 1].forEach(s => { const f = B(2.4, 0.25, 1.4, col); f.position.set(1.6, -1.4, s * 3); f.rotation.x = s * 0.5; g.add(f); });
    [-1, 1].forEach(s => { const e = SPH(0.28, 0x10131c); e.position.set(5.2, 0.3, s * 1.9); g.add(e); });
    const glow = glowSprite(0x9fdcff, 16); g.add(glow);
    if (window.K3D && K3D.baleineCiel) K3D.baleineCiel(g, tail, i);
    g.userData.tail = tail; g.scale.setScalar(1.4 + (i % 2) * 0.4);
    return g;
  }
  function build(p) {
    clear(); const g = new THREE.Group(); BW.whales = [];
    for (let i = 0; i < p.n; i++) { const w = makeWhale(i); w.userData.off = new THREE.Vector3((i - (p.n - 1) / 2) * 6, i * 4, (i % 2 ? 1 : -1) * i * 9); g.add(w); BW.whales.push(w); }
    worldGroup.add(g); BW.g = g; BW.id = p.id;
  }
  function clear() { if (BW.g && BW.g.parent) BW.g.parent.remove(BW.g); BW.g = null; BW.whales = []; BW.id = null; }

  HOOK.xp.push(() => (S && S.b082 && S.b082.blessUntil > srvNow() ? 1.25 : 1));
  HOOK.tick.push(dt => {
    if (!S || !W) return;
    const p = skyOk() ? current() : null;
    if (!p) { if (BW.g) clear(); return; }
    if (!BW.g || BW.g.parent !== worldGroup || BW.id !== p.id) {
      build(p); const o = st();
      if (o.last !== p.id) { o.last = p.id; o.seen++; persist(); achCheck(); toast('🐋 Des baleines géantes passent dans le ciel ! Va sous leur ombre pour entendre leur chant.', '#9fdcff'); sfx('magic', 0.4); }
    }
    /* trajet : d'un bord du ciel à l'autre, en passant au-dessus de l'île */
    const k = (srvNow() - p.start) / DUR, L = shapeMax() + 90, dx = Math.cos(p.a), dz = Math.sin(p.a), t = performance.now() / 1000;
    const cx = dx * L * (k * 2 - 1), cz = dz * L * (k * 2 - 1);
    BW.whales.forEach((w, i) => {
      const o = w.userData.off, ox = o.x * dx - o.z * dz, oz = o.x * dz + o.z * dx;
      w.position.set(cx + ox, Y + o.y + Math.sin(t * 0.6 + i) * 1.5, cz + oz);
      w.rotation.y = -p.a; w.rotation.z = Math.sin(t * 0.6 + i) * 0.06;
      w.userData.tail.rotation.z = Math.sin(t * 1.4 + i) * 0.35;
    });
    /* sous leur ombre ? */
    BW.t -= dt; if (BW.t > 0) return; BW.t = 0.5;
    const under = BW.whales.some(w => Math.hypot(w.position.x - player.pos.x, w.position.z - player.pos.z) < 18);
    BW.under = under ? BW.under + 0.5 : 0;
    const o = st();
    if (BW.under >= 4 && o.blessUntil < srvNow() + 60000) {
      o.blessUntil = srvNow() + 5 * 60000; persist();
      toast('🎶 Le chant des baleines ! XP des monstres +25 % pendant 5 minutes', '#9fdcff'); sfx('level', 0.25);
    }
  });
  HOOK.world.push(() => { BW.g = null; BW.whales = []; BW.id = null; });

  PANELS.b082 = {
    title: () => '🐋 Baleines du ciel',
    html: () => {
      const o = st(), c = skyOk() ? current() : null, nx = next(), now = srvNow();
      let h = item('Comment ça marche ?', 'Parfois, des baleines géantes traversent le ciel de toutes les îles en plein air, au même moment pour tous les joueurs. Cours sous leur ombre et restes-y 4 secondes : leur chant te donne +25 % d’XP pendant 5 minutes !');
      h += item('En ce moment', c ? '🐋 Elles passent ! Lève les yeux !' : nx ? `Prochain passage dans ${mmss((nx.start - now) / 1000)} (${nx.n} baleine${nx.n > 1 ? 's' : ''})` : 'Pas de passage prévu pour l’instant.');
      if (o.blessUntil > now) h += item('🎶 Chant des baleines', `XP +25 % encore ${mmss((o.blessUntil - now) / 1000)}`);
      return h + item('Tes observations', `${o.seen} passage${o.seen > 1 ? 's' : ''} de baleines vu${o.seen > 1 ? 's' : ''}`);
    }
  };
  CMDS['/baleines'] = () => openPanel('b082');
  CMDS['/baleinesvite'] = () => {
    if (!admin()) return;
    BW.force = {start: srvNow(), n: 3, a: Math.random() * 6.28, id: 'test' + Date.now()};
    log('Admin : baleines dans le ciel tout de suite (80 secondes, pour toi seul).', '#c9bfff');
  };

  ACT_INFO['/baleines'] = ['aventure', '🐋 Baleines du ciel', 'Parfois, des baleines géantes traversent le ciel. Reste sous leur ombre 4 secondes : +25 % d’XP pendant 5 minutes.'];
  HELP_EXTRA.push('<div class="item"><b>🐋 Baleines du ciel</b><small>De temps en temps, 1 à 3 baleines géantes traversent le ciel des îles, au même moment pour tout le monde. Cours sous leur ombre et restes-y 4 secondes pour entendre leur chant : +25 % d’XP des monstres pendant 5 minutes. /baleines dit quand elles reviennent.</small></div>');
  AIDE_EXTRA.push('🐋 Baleines du ciel (/baleines) : reste sous leur ombre pour +25 % d’XP');
  ACTIVITIES.push(['🐋 Baleines du ciel', '/baleines']);
  CMD_EXTRA.push(['Baleines du ciel (prochain passage)', '/baleines', false], ['Baleines : les faire passer tout de suite (test)', '/baleinesvite', true]);
  ACH.push({id: 'b082_baleines', name: 'Ami des baleines', what: 'passages de baleines vus', t: [1, 10, 40], title: 'Ami des baleines', get: () => (S.b082 && S.b082.seen) || 0});
})();
