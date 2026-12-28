/* Brouillon 86 : Faible gravité (/gravite)
   Chaque heure, il y a 35 % de chances que la gravité baisse pendant 10 minutes (minutes 20 à 30), pour tout le monde (srvNow()).
   Pendant ce temps, on saute 3 fois plus haut : la hauteur d'un saut vaut JUMP_V² / (2 × gravité),
   donc on rend les 2/3 de la gravité du jeu (GRAVITY) au joueur quand il est en l'air. On retombe aussi doucement :
   on touche le sol à la même vitesse qu'un saut normal, donc pas de dégâts de chute en plus.
   Pas dans la Montagne géante ni dans les parcours (sinon c'est trop facile), ni sous l'eau, ni en vol. */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const st = () => { S.b086 = Object.assign({n: 0, last: null, best: 0}, S.b086 || {}); return S.b086; };
  SAVE_MAPS.push('b086');
  const HOUR = 3600000, OFF = 20 * 60000, DUR = 10 * 60000, KEEP = 2 / 3;
  const NO_WORLDS = ['montagne'];
  const G = {force: 0, t: 0, hud: null, fx: null, jump0: null, best: 0};

  function win(n) { return strHash('b086:' + n) % 100 < 35 && !PHENO.pris(2, n * HOUR + OFF, n * HOUR + OFF + DUR) ? {start: n * HOUR + OFF, end: n * HOUR + OFF + DUR, id: 'h' + n} : null; }
  PHENO.add(2, (a, b) => { if (G.force > srvNow() && G.force - DUR < b && G.force > a) return true; const w = win(Math.floor(a / HOUR)); return !!w && w.start < b && w.end > a; });
  function current() {
    const now = srvNow(); if (G.force > now) return {start: G.force - DUR, end: G.force, id: 'test'};
    const w = win(Math.floor(now / HOUR)); return w && now >= w.start && now < w.end ? w : null;
  }
  function next() { const now = srvNow(); let n = Math.floor(now / HOUR); for (let i = 0; i < 48; i++, n++) { const w = win(n); if (w && w.end > now) return w; } return null; }
  const here = () => W && !W.arena && !W.tower && !voyage && NO_WORLDS.indexOf(worldId) < 0 && !(typeof OB !== 'undefined' && OB && OB.on);

  function hud(html) {
    let el = document.getElementById('b086Hud');
    if (!html) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'b086Hud'; el.style.cssText = 'position:fixed;left:50%;bottom:calc(150px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;pointer-events:none;background:#1d2340d9;color:#fff;border:2px solid #9fdcff;border-radius:12px;padding:4px 10px;font:700 12px system-ui,sans-serif'; document.body.appendChild(el); }
    el.innerHTML = html;
  }
  /* petits cailloux qui flottent autour du joueur */
  function fxTick(on, t) {
    if (!on) { if (G.fx) { if (G.fx.parent) G.fx.parent.remove(G.fx); G.fx = null; } return; }
    if (!G.fx || G.fx.parent !== worldGroup) {
      const g = new THREE.Group();
      for (let i = 0; i < 10; i++) { const r = B(0.25 + (i % 3) * 0.1, 0.2, 0.25, [0x8a8f9a, 0x6b625a, 0x9fdcff][i % 3]); r.userData.ph = i * 0.63; r.userData.d = 2.5 + (i % 4); g.add(r); }
      worldGroup.add(g); G.fx = g;
    }
    G.fx.position.set(player.pos.x, 0, player.pos.z);
    G.fx.children.forEach(r => { const p = r.userData.ph + t * 0.3; r.position.set(Math.cos(p) * r.userData.d, 0.6 + Math.sin(t * 0.8 + r.userData.ph) * 0.5 + (r.userData.ph % 1.5), Math.sin(p) * r.userData.d); r.rotation.x = t + r.userData.ph; r.rotation.y = t * 0.7; });
  }

  HOOK.tick.push(dt => {
    if (!S || !W) return;
    const w = current(), on = !!w && here(), t = performance.now() / 1000;
    if (on && !player.soar && !player.swim && !player.dying) {
      const gH = groundAt(player.pos.x, player.pos.z), air = (player.jy || 0) > gH + 0.05 || (player.vy || 0) > 0;
      if (air && !player.glide) {
        player.vy = (player.vy || 0) + GRAVITY * KEEP * dt;
        if (G.jump0 == null) G.jump0 = player.jy || 0;
        const hgt = (player.jy || 0) - G.jump0; if (hgt > G.best) G.best = hgt;
      } else if (G.jump0 != null) {
        const o = st(); if ((G.best || 0) > o.best) { o.best = Math.round(G.best * 10) / 10; persist(); }
        G.jump0 = null; G.best = 0;
      }
    }
    fxTick(on, t);
    G.t -= dt; if (G.t > 0) return; G.t = 1;
    const o = st();
    if (w && o.last !== w.id) { o.last = w.id; o.n++; persist(); achCheck(); toast('🪐 Faible gravité pendant 10 minutes ! Tu sautes 3 fois plus haut !', '#9fdcff'); sfx('magic', 0.35); }
    hud(on ? `🪐 Faible gravité · saut ×3 · ${mmss((w.end - srvNow()) / 1000)}` : null);
  });
  HOOK.world.push(() => { G.fx = null; G.jump0 = null; });
  HOOK.start.push(() => { hud(null); G.jump0 = null; });

  PANELS.b086 = {
    title: () => '🪐 Faible gravité',
    html: () => {
      const w = current(), n = next(), now = srvNow(), o = st();
      return item('Comment ça marche ?', 'Parfois, la gravité baisse pendant 10 minutes, pour tout le monde en même temps : tu sautes 3 fois plus haut et tu retombes tout doucement. Profites-en pour grimper sur les toits et les rochers !')
        + item('En ce moment', w ? `🪐 Faible gravité ! Encore ${mmss((w.end - now) / 1000)}${here() ? '' : ' (mais pas dans ce monde)'}` : n ? `Prochaine fois dans ${mmss((n.start - now) / 1000)}` : 'Pas prévu pour l’instant.')
        + item('Ton record', `Saut le plus haut : ${o.best} m · ${o.n} fois en faible gravité`);
    }
  };
  CMDS['/gravite'] = () => openPanel('b086');
  CMDS['/gravitevite'] = () => { if (!admin()) return; G.force = G.force > srvNow() ? 0 : srvNow() + 2 * 60000; G.t = 0; log(G.force ? 'Admin : faible gravité pendant 2 minutes (pour toi seul).' : 'Admin : faible gravité de test arrêtée.', '#c9bfff'); };

  ACT_INFO['/gravite'] = ['aventure', '🪐 Faible gravité', 'Parfois, pendant 10 minutes, la gravité baisse pour tout le monde : tu sautes 3 fois plus haut.'];
  HELP_EXTRA.push('<div class="item"><b>🪐 Faible gravité</b><small>Certaines heures, de la minute 20 à la minute 30, la gravité baisse pour tous les joueurs : tu sautes 3 fois plus haut et tu retombes doucement, sans te faire mal. Des cailloux flottent autour de toi. Ça ne marche pas dans la Montagne géante. /gravite dit quand ça revient et montre ton record de saut.</small></div>');
  AIDE_EXTRA.push('🪐 Faible gravité (/gravite) : 10 minutes où tu sautes 3 fois plus haut');
  ACTIVITIES.push(['🪐 Faible gravité', '/gravite']);
  CMD_EXTRA.push(['Faible gravité (quand ?)', '/gravite', false], ['Faible gravité : 2 minutes tout de suite / arrêter (test)', '/gravitevite', true]);
})();
