/* Brouillon 003 : ralenti du coup final. Le coup qui bat un boss (ou un mini-boss) passe au ralenti et la caméra tourne autour un instant (/ralenti) */
(() => {
  'use strict';
  const adm = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  SAVE_MAPS.push('b003');
  const ST = () => { S.b003 = Object.assign({off: false, n: 0}, S.b003 || {}); return S.b003; };

  const DUR = 2.2;
  /* O.at : début (ms réelles), O.c : centre (le boss), O.r : distance de la caméra */
  const O = {on: false, at: 0, c: new THREE.Vector3(), r: 10, a0: 0, h: 5, bars: null};

  const isBig = e => !!(e && e.def && (e.def.boss || e.def.miniboss || e.sboss));

  /* bandes noires de cinéma en haut et en bas */
  function bars(on) {
    if (!O.bars) {
      O.bars = [0, 1].map(i => { const d = document.createElement('div'); d.style.cssText = `position:fixed;left:0;right:0;${i ? 'bottom' : 'top'}:0;height:0;background:#000;z-index:24;pointer-events:none;transition:height .3s`; document.body.appendChild(d); return d; });
    }
    O.bars.forEach(d => { d.style.height = on ? '11vh' : '0'; });
  }

  function start(e) {
    if (ST().off || O.on) return;
    O.on = true; O.at = performance.now();
    O.c.set(e.pos.x, 0, e.pos.z);
    const sz = (e.def && e.def.size) || 1;
    O.r = 7 + sz * 3.2; O.h = 2.5 + sz * 1.6;
    O.a0 = Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
    /* hitStop : le temps du jeu passe à 12 % pendant DUR secondes (voir loop() dans le jeu) */
    hitStop = Math.max(hitStop, DUR);
    camShake = Math.max(camShake, 0.3);
    sparks(e.pos.clone(), 0xffd84a, 24, ((e.def && e.def.h) || 2) * sz * 0.5);
    sfx('special', 0.2); bars(true);
    ST().n++; persist();
  }
  function stop() { O.on = false; bars(false); }

  HOOK.kill.push(e => { if (isBig(e) && !e.b008) start(e); });
  HOOK.world.push(() => { if (O.on) stop(); });
  HOOK.travel.push(() => { if (O.on) stop(); });

  /* la caméra : placée juste avant le rendu, comme le mode photo du jeu */
  {
    const orig = renderer.render.bind(renderer), look = new THREE.Vector3();
    renderer.render = (sc, cam) => {
      if (O.on && cam === camera && !voyage) {
        const u = (performance.now() - O.at) / 1000;
        if (u >= DUR) stop();
        else {
          const ease = u / DUR, a = O.a0 + ease * Math.PI * 0.9;
          look.set(O.c.x, O.c.y + O.h * 0.45, O.c.z);
          camera.position.set(O.c.x + Math.sin(a) * O.r, O.c.y + O.h + Math.sin(ease * Math.PI) * 1.5, O.c.z + Math.cos(a) * O.r);
          camera.lookAt(look);
          if (typeof skyDome !== 'undefined') skyDome.position.copy(camera.position);
        }
      }
      orig(sc, cam);
    };
  }

  /* ---------- fenêtre ---------- */
  PANELS.b003_ralenti = {
    title: () => '🎬 Ralenti du coup final',
    html: () => {
      const s = ST();
      let h = item('Comment ça marche', 'Quand tu bats un boss ou un mini-boss, le dernier coup passe au <b>ralenti</b> et la caméra tourne autour de lui pendant un instant. Comme dans un film !');
      h += item('🎬 Ralentis vus', fmt(s.n) + ' · ' + (s.off ? 'effet <b>désactivé</b>' : 'effet <b>activé</b>'));
      h += `<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn${s.off ? ' green' : ' alt'}" data-act="b003_toggle">${s.off ? 'Activer le ralenti' : 'Désactiver le ralenti'}</button></div>`;
      return h;
    }
  };
  ACTS.b003_toggle = () => { ST().off = !ST().off; persist(); renderPanel(); };

  CMDS['/ralenti'] = () => openPanel('b003_ralenti');
  CMDS['/ralentiok'] = () => {
    if (!adm()) return;
    let best = null, bd = 30;
    for (const e of enemies) { if (e.dead) continue; const d = e.pos.distanceTo(player.pos); if (d < bd) { bd = d; best = e; } }
    if (!best) { log('Admin : aucun monstre proche pour tester le ralenti.', '#ff9a8b'); return; }
    const off = ST().off; ST().off = false; start(best); ST().off = off;
    log('Admin : ralenti testé sur le monstre le plus proche (sans le battre).', '#c9bfff');
  };

  HELP_EXTRA.push('<div class="item"><b>🎬 Ralenti du coup final (/ralenti)</b><small>Le coup qui bat un boss ou un mini-boss passe au ralenti, et la caméra tourne autour de lui. Tu peux couper l’effet avec /ralenti.</small></div>');
  AIDE_EXTRA.push('🎬 Ralenti du coup final (/ralenti) : le dernier coup sur un boss passe au ralenti');
  ACT_INFO['/ralenti'] = ['combat', '🎬 Ralenti du coup final', 'Le coup qui bat un boss passe au ralenti et la caméra tourne autour de lui. Tu peux l’activer ou le couper.'];
  ACTIVITIES.push(['🎬 Ralenti du coup final', '/ralenti']);
  CMD_EXTRA.push(['Ralenti du coup final', '/ralenti', false], ['Ralenti : tester sur le monstre proche', '/ralentiok', true]);
})();
