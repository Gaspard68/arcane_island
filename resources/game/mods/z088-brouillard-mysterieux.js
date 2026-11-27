/* Brouillon 88 : Brouillard mystérieux (/brume)
   Quand il y a du brouillard dehors (météo « brouillard », ou la brume du matin d'automne WX.mfog), une créature timide,
   le Brumelin, se cache quelque part sur l'île. Sa cachette dépend du monde et du créneau météo de 6 minutes (srvNow()) :
   la même pour tous les joueurs du monde. On ne la voit que de près ; un indice « chaud / froid » aide à la trouver.
   Touche E près d'elle pour la trouver : récompense, une fois par brouillard. */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const st = () => { S.b088 = Object.assign({n: 0, done: {}}, S.b088 || {}); return S.b088; };
  SAVE_MAPS.push('b088');
  const SLOT = 360000, SEE = 13;
  const C = {g: null, it: null, key: null, x: 0, z: 0, force: 0, t: 0, warned: null};
  const slotKey = () => worldId + ':' + Math.floor(srvNow() / SLOT);

  function foggy() {
    if (!W || W.interior || voyage || W.arena || W.tower || typeof WX === 'undefined' || typeof wxEnv !== 'function' || wxEnv() !== 'air') return false;
    if (C.force > srvNow()) return true;
    const k = String(wxKind() || '');
    return /brouillard/.test(k) || (WX.mfog || 0) > 0.4;
  }
  function hint(html) {
    let el = document.getElementById('b088Hud');
    if (!html) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'b088Hud'; el.style.cssText = 'position:fixed;left:50%;bottom:calc(178px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;pointer-events:none;background:#2a3040d9;color:#fff;border:2px solid #c9d4e8;border-radius:12px;padding:4px 10px;font:700 12px system-ui,sans-serif'; document.body.appendChild(el); }
    el.innerHTML = html;
  }
  function remove() {
    if (C.g && C.g.parent) C.g.parent.remove(C.g);
    if (C.it) { const i = interactables.indexOf(C.it); if (i >= 0) interactables.splice(i, 1); }
    C.g = C.it = null; C.key = null;
  }
  function make() {
    remove();
    const k = slotKey(), r = rng(strHash('b088:' + k) % 2147483000 + 9), p = freeSpot(r, 8, Math.max(10, R - 4), [{x: 0, z: 0, r: 8}]);
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({color: 0xe8eef8, transparent: true, opacity: 0});
    [[0, 0.7, 0, 0.75], [0.5, 0.55, 0.2, 0.45], [-0.5, 0.55, -0.1, 0.45], [0, 1.35, 0, 0.5], [0.2, 0.3, 0.5, 0.35]].forEach(([x, y, z, s]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 8), mat); m.position.set(x, y, z); g.add(m); });
    const eyeM = new THREE.MeshBasicMaterial({color: 0x5ff0ff, transparent: true, opacity: 0});
    [-1, 1].forEach(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), eyeM); e.position.set(s * 0.18, 1.42, 0.45); g.add(e); });
    const glow = glowSprite(0x9fdcff, 2.5); glow.position.y = 1; glow.material.opacity = 0; g.add(glow);
    g.position.set(p.x, hAt(p.x, p.z), p.z); g.userData = {mat, eyeM, glow};
    worldGroup.add(g); C.g = g; C.x = p.x; C.z = p.z; C.key = k;
    C.it = {pos: new THREE.Vector3(p.x, 0, p.z), r: 2.4, label: '👻 Attraper le Brumelin (touche E)', action: found};
    interactables.push(C.it);
  }
  function found() {
    const o = st(), k = C.key; if (!k || o.done[k]) { remove(); return; }
    o.done[k] = 1; o.n++; const ks = Object.keys(o.done); if (ks.length > 40) ks.slice(0, ks.length - 40).forEach(q => delete o.done[q]);
    const lv = S.level || 1, gold = 1200 + lv * 70; S.gold += gold; gainXp(Math.round(xpNeed() * 0.06));
    let extra = ''; if (Math.random() < 0.12) { S.inv.mpotion = (S.inv.mpotion || 0) + 3; renderHotbar(); extra = ' · 3 potions de mana'; }
    puff(C.x, C.z, 0xe8eef8); puff(C.x, C.z, 0xffffff); sparks(new THREE.Vector3(C.x, 0, C.z), 0x9fdcff, 14, 1);
    toast(`👻 Tu as trouvé le Brumelin ! Il rigole et s’envole… +${fmt(gold)} $ et de l’XP${extra}`, '#c9d4e8'); sfx('magic', 0.4);
    remove(); hint(null); refreshHud(true); persist(); achCheck();
  }

  HOOK.tick.push(dt => {
    if (!S || !W) return;
    if (C.g) {
      /* on ne le voit que de près */
      const d = Math.hypot(player.pos.x - C.x, player.pos.z - C.z), a = Math.max(0, Math.min(1, (SEE - d) / 6)), t = performance.now() / 1000, u = C.g.userData;
      u.mat.opacity = a * 0.75; u.eyeM.opacity = Math.max(a, d < 24 ? 0.25 : 0); u.glow.material.opacity = a * 0.6;
      C.g.position.y = hAt(C.x, C.z) + Math.sin(t * 1.5) * 0.15; C.g.rotation.y = Math.atan2(player.pos.x - C.x, player.pos.z - C.z);
    }
    C.t -= dt; if (C.t > 0) return; C.t = 0.5;
    const on = foggy(), k = slotKey(), o = st();
    if (on && !o.done[k] && (!C.g || C.g.parent !== worldGroup || C.key !== k)) {
      make(); if (C.warned !== k) { C.warned = k; toast('🌫️ Dans le brouillard, quelque chose se cache… Trouve le Brumelin !', '#c9d4e8'); sfx('special', 0.2); }
    }
    if (C.g && (!on || C.key !== k)) { remove(); }
    if (C.g) {
      const d = Math.hypot(player.pos.x - C.x, player.pos.z - C.z);
      hint(d < 6 ? '👻 Il est là, tout près ! Appuie sur E' : d < 14 ? '🔥 Brûlant ! Tu y es presque' : d < 25 ? '🌡️ Chaud…' : d < 40 ? '😐 Tiède' : '❄️ Froid… cherche ailleurs');
    } else hint(null);
  });
  HOOK.world.push(() => { C.g = C.it = null; C.key = null; hint(null); });

  PANELS.b088 = {
    title: () => '👻 Brouillard mystérieux',
    html: () => {
      const o = st();
      return item('Comment ça marche ?', 'Quand le brouillard tombe sur une île, le Brumelin vient s’y cacher. On ne le voit que de tout près ! Suis l’indice en bas de l’écran (froid, tiède, chaud, brûlant) et appuie sur E quand tu le trouves. Une fois par brouillard.')
        + item('En ce moment', C.g ? '🌫️ Le Brumelin se cache ici !' : foggy() ? 'Tu as déjà trouvé le Brumelin dans ce brouillard.' : 'Pas de brouillard ici. Le matin en automne, ou par temps de brouillard, reviens chercher !')
        + item('Tes trouvailles', `Brumelin trouvé ${o.n} fois`);
    }
  };
  CMDS['/brume'] = () => openPanel('b088');
  CMDS['/brumevite'] = () => {
    if (!admin()) return;
    C.force = srvNow() + 3 * 60000; delete st().done[slotKey()]; remove(); C.t = 0;
    log('Admin : le Brumelin se cache ici pendant 3 minutes (sans changer la météo).', '#c9bfff');
  };

  ACT_INFO['/brume'] = ['aventure', '👻 Brouillard mystérieux', 'Quand il y a du brouillard, une créature se cache sur l’île. Suis l’indice chaud / froid et trouve-la !'];
  HELP_EXTRA.push('<div class="item"><b>👻 Brouillard mystérieux</b><small>Quand le brouillard tombe sur une île, le Brumelin s’y cache (au même endroit pour tous les joueurs). Il est presque invisible : on ne le voit que de tout près. L’indice en bas de l’écran te dit si tu es froid, tiède, chaud ou brûlant. Trouve-le et appuie sur E pour gagner de l’argent et de l’XP (/brume).</small></div>');
  AIDE_EXTRA.push('👻 Brouillard mystérieux (/brume) : trouve la créature cachée dans le brouillard');
  ACTIVITIES.push(['👻 Brouillard mystérieux', '/brume']);
  CMD_EXTRA.push(['Brouillard mystérieux', '/brume', false], ['Brouillard : cacher le Brumelin ici (test)', '/brumevite', true]);
  ACH.push({id: 'b088_brumelin', name: 'Chasseur de brume', what: 'Brumelins trouvés', t: [1, 10, 30], title: 'Chasseur de brume', get: () => (S.b088 && S.b088.n) || 0});
})();
