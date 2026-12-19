/* ===== Module 110 : jouer à la manette (Xbox, PlayStation, ou toute manette « standard » branchée à l’ordinateur) =====
   Joystick gauche : se déplacer · A / Croix : sauter · X / Carré et RT / R2 : attaquer · B / Rond : roulade (ou fermer la fenêtre)
   Y / Triangle : interagir · LB / L1 : potion · RB / R1 : attaque spéciale · LT / L2 : parade · Select : monture · Start : fermer
   Clic du joystick gauche : voler · clic du joystick droit : auto-clic (VIP) · croix : ↑ vue · ↓ emotes · ← → changer d’arme */
(() => {
  'use strict';

  if (!navigator.getGamepads) return;
  const DEAD = 0.22;
  const MAP = {0: ' ', 1: 'k', 3: 'e', 4: 'h', 5: 'g', 6: 'o', 8: 'r', 9: 'escape', 10: 'f', 11: 'n', 12: 'v', 13: '0'};
  const prev = {};
  let usingJoy = false, seen = false;
  const key = (k, down) => { try { window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {key: k === ' ' ? ' ' : k === 'escape' ? 'Escape' : k, bubbles: true})); } catch (e) { void e; } };
  const pressed = b => !!b && (b.pressed || b.value > 0.5);

  window.addEventListener('gamepadconnected', e => { if (!seen) { seen = true; try { toast(`🎮 Manette branchée : ${String(e.gamepad.id || 'manette').slice(0, 40)} (aide : /manette)`, '#7ee0a1'); } catch (er) { void er; } } });

  let raf = 0;
  function loop() {
    raf = requestAnimationFrame(loop);
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = Array.from(pads || []).find(p => p && p.connected);
    if (!gp) { if (usingJoy) { joy.active = false; joy.x = joy.y = 0; usingJoy = false; } return; }
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, m = Math.hypot(ax, ay);
    /* déplacement : on ne touche pas au joystick tactile s'il est utilisé */
    if (!joy.active || joy.id === 'pad') {
      if (m > DEAD && running && !panelOpen) { const k = Math.min(1, (m - DEAD) / (1 - DEAD)) / m; joy.active = true; joy.id = 'pad'; joy.x = ax * k; joy.y = ay * k; usingJoy = true; try { mouse.active = false; } catch (e) { void e; } }
      else if (usingJoy) { joy.active = false; joy.x = joy.y = 0; joy.id = null; usingJoy = false; }
    }
    /* boutons */
    gp.buttons.forEach((b, i) => {
      const p = pressed(b); if (p === !!prev[i]) return; prev[i] = p;
      if (p) try { mouse.active = false; } catch (e) { void e; }
      if (i === 2 || i === 7) { atkHeld = p && running && !panelOpen; return; } /* attaque */
      if (i === 14 || i === 15) { if (p && running && !panelOpen && S) { const n = handCount(); if (n > 0) { const s = ((S.slot || 0) + (i === 15 ? 1 : n - 1)) % n; key(String(s + 1), true); key(String(s + 1), false); } } return; }
      let k = MAP[i]; if (!k) return;
      if (i === 1 && panelOpen) k = 'escape'; /* B / Rond ferme la fenêtre ouverte */
      key(k, p);
    });
  }
  window.addEventListener('gamepadconnected', () => { if (!raf) loop(); });
  try { if (Array.from(navigator.getGamepads() || []).some(p => p)) loop(); } catch (e) { void e; }

  PANELS.b110 = {
    title: () => '🎮 Jouer à la manette',
    html: () => {
      const L = (b, d) => `<div style="display:flex;justify-content:space-between;gap:10px;border-top:1px dashed #d8d2f0;padding:4px 0"><kbd style="font-weight:800">${b}</kbd><small style="text-align:right">${d}</small></div>`;
      let ok = false; try { ok = Array.from(navigator.getGamepads() || []).some(p => p && p.connected); } catch (e) { void e; }
      return `<div class="item" style="background:${ok ? '#eafbe9' : '#fff3e0'}"><b>${ok ? '🎮 Une manette est branchée' : 'Aucune manette détectée'}</b><small>Branche une manette (Xbox, PlayStation…) à l’ordinateur, en fil ou en Bluetooth, puis appuie sur un de ses boutons. Elle marche sur ordinateur dans Chrome, Edge et Firefox.</small></div><div class="item" style="gap:0">`
        + L('Joystick gauche', 'se déplacer') + L('A / Croix', 'sauter') + L('X / Carré ou RT / R2', 'attaquer (maintenu : en boucle)') + L('B / Rond', 'roulade (fenêtre ouverte : la fermer)') + L('Y / Triangle', 'parler, interagir, câlin pour apprivoiser')
        + L('LB / L1', 'boire une potion') + L('RB / R1', 'attaque spéciale') + L('LT / L2', 'parade') + L('Select / Share', 'monter ou descendre de sa monture') + L('Start / Options', 'fermer la fenêtre')
        + L('Clic joystick gauche', 'voler') + L('Clic joystick droit', 'auto-clic (VIP)') + L('Croix ↑', 'changer de vue') + L('Croix ↓', 'roue des emotes') + L('Croix ← →', 'arme précédente / suivante') + '</div><small>À la manette, tu vises tout seul le monstre le plus proche quand tu attaques.</small>';
    }
  };
  CMDS['/manette'] = () => openPanel('b110');
  CMDS['/gamepad'] = CMDS['/manette'];

  HELP_EXTRA.push('<div class="item"><b>🎮 Jouer à la manette (/manette)</b><small>Branche une manette Xbox ou PlayStation à l’ordinateur : joystick gauche pour bouger, A pour sauter, X ou RT pour attaquer, Y pour interagir, B pour la roulade, LB potion, RB attaque spéciale, LT parade… La liste complète : /manette.</small></div>');
  AIDE_EXTRA.push('🎮 /manette : jouer avec une manette Xbox ou PlayStation (liste des boutons)');
  ACTIVITIES.push(['🎮 Jouer à la manette', '/manette']);
  ACT_INFO['/manette'] = ['jeux', '🎮 Jouer à la manette', 'Branche une manette Xbox ou PlayStation à l’ordinateur et joue sans clavier.'];
  CMD_EXTRA.push(['Jouer à la manette (liste des boutons)', '/manette', false]);
})();
