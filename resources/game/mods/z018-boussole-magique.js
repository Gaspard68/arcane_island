/* Brouillon 018 : Boussole magique — une flèche à l'écran montre le coffre ou le secret le plus proche */
(() => {
  'use strict';

  /* ---------- outils ---------- */
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const PRICE = 5000;

  SAVE_MAPS.push('b018');
  const X = () => { if (!S.b018 || typeof S.b018 !== 'object') S.b018 = {own: false, on: true, n: 0}; return S.b018; };

  /* ce que la boussole cherche :
     - les interactions marquées « secret: true » (avec « done() » qui dit si c'est déjà pris), comme dans les autres brouillons ;
     - sinon, les interactions dont le texte parle d'un coffre, d'un trésor, de creuser ou d'une bouteille (pas celles déjà vides). */
  const WANT = /coffre|trésor|tresor|creuser|bouteille|secret/i, EMPTY = /vide|déjà|deja|ouvert ✅|reviens demain/i;
  function targets() {
    const out = [];
    for (const it of interactables) {
      if (!it || !it.pos) continue;
      if (it.secret) { let done = false; try { done = typeof it.done === 'function' ? !!it.done() : !!it.done; } catch (e) { void e; } if (!done) out.push(it); continue; }
      let lb = ''; try { lb = String(it.label || ''); } catch (e) { void e; }
      if (WANT.test(lb) && !EMPTY.test(lb)) out.push(it);
    }
    return out;
  }

  /* ---------- la flèche ---------- */
  const BS = {el: null, acc: 0, best: null, dist: 0};
  function hud() {
    if (BS.el && document.body.contains(BS.el)) return BS.el;
    const el = document.createElement('div'); el.id = 'b018_hud';
    el.style.cssText = 'position:fixed;right:calc(12px + env(safe-area-inset-right));top:38%;z-index:24;width:74px;padding:6px 0;border-radius:16px;background:rgba(29,35,64,.82);color:#fff;font:bold 13px system-ui,sans-serif;text-align:center;pointer-events:none';
    el.innerHTML = '<div style="font-size:12px">🧭</div><div id="b018_arr" style="font-size:34px;line-height:38px;color:#ffd84a;transition:transform .12s linear">⬆</div><div id="b018_txt">…</div>';
    document.body.appendChild(el); BS.el = el; return el;
  }
  function hide() { if (BS.el) { BS.el.remove(); BS.el = null; } }

  function tick(dt) {
    const o = S && S.b018;
    if (!o || !o.own || !o.on || !W || (typeof voyage !== 'undefined' && voyage)) { hide(); return; }
    BS.acc -= dt;
    if (BS.acc <= 0) {
      BS.acc = 0.3; let best = null, bd = 1e9;
      for (const it of targets()) { const d = Math.hypot(it.pos.x - player.pos.x, it.pos.z - player.pos.z); if (d < bd) { bd = d; best = it; } }
      BS.best = best; BS.dist = bd;
    }
    const el = hud(), arr = el.querySelector('#b018_arr'), txt = el.querySelector('#b018_txt');
    if (!BS.best) { arr.style.transform = 'rotate(0rad)'; arr.textContent = '·'; txt.textContent = 'Rien ici'; return; }
    /* direction du secret par rapport à la caméra : haut de l'écran = devant la caméra */
    const f = new THREE.Vector3(); camera.getWorldDirection(f); f.y = 0; if (f.lengthSq() < 1e-6) f.set(0, 0, -1); f.normalize();
    const dx = BS.best.pos.x - player.pos.x, dz = BS.best.pos.z - player.pos.z;
    const ang = Math.atan2(dx * -f.z + dz * f.x, dx * f.x + dz * f.z);
    arr.textContent = '⬆'; arr.style.transform = `rotate(${ang.toFixed(3)}rad)`;
    const d = Math.hypot(dx, dz);
    txt.textContent = d < 3 ? 'Ici !' : `${Math.round(d)} m`;
  }
  HOOK.tick.push(dt => { try { tick(dt || 0.016); } catch (e) { void e; } });
  HOOK.travel.push(() => { BS.best = null; BS.acc = 0; });

  /* ---------- fenêtre ---------- */
  PANELS.b018 = {title: () => '🧭 Boussole magique', html: () => {
    const o = X();
    let h = '<div class="item"><b>Elle montre les secrets !</b><small>La boussole magique affiche une flèche à droite de l’écran. Elle pointe vers le coffre, le trésor ou le secret le plus proche sur l’île où tu es, avec la distance. Quand tout est pris, elle dit « Rien ici ».</small></div>';
    if (!o.own) h += `<div class="item"><b>🧭 Acheter la boussole</b><small>${fmt(PRICE)} $ (une seule fois)</small><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn green" data-act="b018_buy">Acheter (${fmt(PRICE)} $)</button></div></div>`;
    else h += `<div class="item"><b>${o.on ? '✅ Boussole allumée' : '⏸️ Boussole rangée'}</b><small>La flèche est ${o.on ? 'affichée' : 'cachée'}.</small><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn" data-act="b018_toggle">${o.on ? 'Ranger la boussole' : 'Sortir la boussole'}</button></div></div>`;
    return h;
  }};
  ACTS.b018_buy = () => {
    const o = X(); if (o.own) return;
    if ((S.gold || 0) < PRICE) { sfx('error'); toast(`Il te faut ${fmt(PRICE)} $.`, '#ff9a8b'); return; }
    S.gold -= PRICE; o.own = true; o.on = true; refreshHud(true); sfx('magic');
    toast('🧭 Boussole magique achetée ! Suis la flèche jaune.', '#ffd84a'); persist(); renderPanel();
  };
  ACTS.b018_toggle = () => { const o = X(); o.on = !o.on; sfx('click'); persist(); renderPanel(); };
  CMDS['/boussole'] = () => openPanel('b018');
  CMDS['/boussoleok'] = () => {
    if (!admin()) return;
    const o = X(); o.own = true; o.on = true; persist();
    const n = targets().length; log(`Boussole donnée. Secrets trouvés sur cette île : ${n}.`, '#9fdcff');
  };

  ACT_INFO['/boussole'] = ['aventure', '🧭 Boussole magique', 'Achète la boussole magique (5 000 $) : une flèche à l’écran te montre le coffre ou le secret le plus proche.'];
  ACTIVITIES.push(['🧭 Boussole magique', '/boussole']);
  HELP_EXTRA.push('<div class="item"><b>🧭 Boussole magique</b><small>Tape /boussole pour l’acheter (5 000 $, une seule fois). Une flèche jaune apparaît à droite de l’écran : elle montre le coffre, le trésor ou le secret le plus proche, avec la distance. Tu peux la ranger ou la ressortir dans la même fenêtre.</small></div>');
  AIDE_EXTRA.push('🧭 Boussole magique (/boussole) : une flèche montre le coffre ou le secret le plus proche');
  CMD_EXTRA.push(['Boussole magique', '/boussole', false], ['Boussole : donnée gratuitement (test)', '/boussoleok', true]);
})();
