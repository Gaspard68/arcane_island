/* ===== Module 193 (liste 5, 2.255) : combats plus lisibles —
   🎯 viser un monstre (touche Tab ou /viser) : tes attaques vont toujours vers lui, un anneau rouge le montre ;
   barre de vie en haut de l’écran pour tous les boss, mini-boss et monstres d’élite proches, avec la ligne de la phase 2 ===== */
(() => {
  'use strict';

  const LOCK = {e: null, ring: null, t: 0};
  const RANGE = 22;

  /* ---------- viser ---------- */
  function ring() {
    if (LOCK.ring) return LOCK.ring;
    const g = new THREE.Group();
    const m1 = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 40), new THREE.MeshBasicMaterial({color: 0xff3b4e, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide}));
    m1.rotation.x = -Math.PI / 2; g.add(m1);
    for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 3), new THREE.MeshBasicMaterial({color: 0xff3b4e})); const a = i * Math.PI / 2; t.position.set(Math.sin(a) * 1.45, 0, Math.cos(a) * 1.45); t.rotation.set(Math.PI / 2, 0, -a); g.add(t); }
    g.renderOrder = 3; LOCK.ring = g; return g;
  }
  function release(silent) {
    if (LOCK.ring && LOCK.ring.parent) LOCK.ring.parent.remove(LOCK.ring);
    if (LOCK.e && !silent) toast(__t('🎯 Plus de cible'), '#c9bfff');
    LOCK.e = null;
    if (tb) tb.classList.remove('on193');
  }
  const alive = e => e && !e.dead && !e.tame && !e.released && enemies.includes(e);
  function lockNext() {
    if (!running || !S) return;
    const list = enemies.filter(e => alive(e) && e.pos.distanceTo(player.pos) < RANGE).sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos));
    if (!list.length) { release(true); toast(__t('🎯 Aucun monstre à viser près de toi'), '#ff9a8b'); return; }
    const i = LOCK.e ? list.indexOf(LOCK.e) : -1;
    if (LOCK.e && i === list.length - 1) { release(); return; } /* après le dernier : on arrête de viser */
    LOCK.e = list[(i + 1) % list.length];
    scene.add(ring()); sfx('open', 0.06);
    toast(IS_TOUCH ? __tt`🎯 Tu vises : ${LOCK.e.def.name} (touche 🎯 encore pour changer)` : __tt`🎯 Tu vises : ${LOCK.e.def.name} (Tab pour changer)`, '#ffc2c8');
    if (tb) tb.classList.add('on193');
  }
  /* appelé par attack() : la direction vers la cible, ou null */
  window.lockAim193 = () => {
    if (!alive(LOCK.e)) return null;
    if (LOCK.e.pos.distanceTo(player.pos) > RANGE + 6) { release(); return null; }
    return LOCK.e.pos;
  };
  HOOK.key.push((k, ev) => { if (k === 'tab' && running && !panelOpen && !(ev && (ev.ctrlKey || ev.altKey || ev.metaKey))) { lockNext(); return true; } return false; });
  CMDS['/viser'] = () => lockNext();
  /* téléphone : un petit bouton 🎯 au-dessus de Roulade (pas de touche Tab sur un écran tactile) */
  let tb = null;
  function touchBtn() {
    const box = document.getElementById('mbtns');
    if (!IS_TOUCH || tb || !box) return;
    tb = document.createElement('button');
    tb.id = 'bAim193'; tb.textContent = '🎯'; tb.setAttribute('aria-label', __t('Viser le monstre le plus proche (Tab)'));
    tb.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); lockNext(); });
    tb.addEventListener('touchstart', ev => ev.stopPropagation(), {passive: true});
    box.appendChild(tb);
    const st = document.createElement('style');
    st.textContent = '#bAim193{right:128px;bottom:200px;width:44px;height:44px;font-size:20px!important;background:#ffe3e6;touch-action:none}#bAim193.on193{background:#ff3b4e;box-shadow:0 0 0 3px #fff}';
    document.head.appendChild(st);
  }
  HOOK.tick.push(dt => {
    touchBtn();
    if (!LOCK.e) return;
    if (!alive(LOCK.e) || LOCK.e.pos.distanceTo(player.pos) > RANGE + 6) { release(!alive(LOCK.e)); return; }
    LOCK.t += dt; const r = ring(), e = LOCK.e;
    r.position.set(e.pos.x, (e.pos.y || 0) + 0.12, e.pos.z); r.rotation.y = LOCK.t * 1.6;
    r.scale.setScalar(Math.max(0.8, (e.def.size || 1) * 0.9) * (1 + Math.sin(LOCK.t * 6) * 0.05));
  });
  HOOK.travel.push(() => release(true));
  HOOK.start.push(() => release(true));

  /* ---------- barre de vie des boss partout ---------- */
  /* sur ordinateur, hors de l’île du boss, la barre se met au-dessus de la barre d’armes (en haut, les messages la cacheraient) */
  { const st = document.createElement('style'); st.textContent = 'body:not(.touch) #bossBar.near193{top:auto;bottom:232px}'; document.head.appendChild(st); }
  const bar = () => document.getElementById('bossBar');
  let mark = null, shown = false;
  function phaseMark() {
    if (mark) return mark;
    const b = document.querySelector('#bossBar .bar'); if (!b) return null;
    mark = document.createElement('div'); mark.title = __t('Phase 2 : le boss se met en colère');
    mark.style.cssText = 'position:absolute;left:50%;top:-3px;bottom:-3px;width:3px;background:#1d2340;border-radius:2px;pointer-events:none';
    b.style.position = 'relative'; b.appendChild(mark); return mark;
  }
  const big = e => e.def.boss || e.def.miniboss || e.elite || e.sboss;
  let acc = 0;
  HOOK.tick.push(dt => {
    acc += dt; if (acc < 0.15) return; acc = 0;
    const el = bar(); if (!el || !running) return;
    const m = phaseMark(); if (m) m.style.display = CMDS['/phases'] ? '' : 'none'; /* les boss à phases (module 007) changent à la moitié de leur vie */
    if (W && W.boss) { shown = false; el.classList.remove('near193'); return; } /* île du boss : le jeu gère déjà la barre */
    let best = null, bd = 28;
    const target = alive(LOCK.e) && big(LOCK.e) ? LOCK.e : null;
    if (target) best = target;
    else for (const e of enemies) { if (!alive(e) || !big(e)) continue; const d = e.pos.distanceTo(player.pos); if (d < bd && (e.aggro || d < 14)) { bd = d; best = e; } }
    if (!best) { if (shown) { el.style.display = 'none'; el.classList.remove('near193'); shown = false; } return; }
    el.style.display = ''; el.classList.add('near193'); shown = true;
    const tag = best.def.boss ? '' : best.def.miniboss ? __t('Mini-boss · ') : best.elite ? '' /* son nom le dit déjà */ : __t('Élite · ');
    $('#bossName').textContent = tag + best.nmEl.textContent /* le même nom qu'au-dessus de sa tête : doré, paisible… */;
    $('#bossHp').style.width = (100 * Math.max(0, best.hp) / (best.maxHp || 1)) + '%';
    $('#bossTxt').textContent = `${fmt(Math.max(0, best.hp))} / ${fmt(best.maxHp || 0)}`;
  });

  HELP_EXTRA.push(__t('<div class="item"><b>🎯 Viser un monstre</b><small>Touche Tab (ou /viser) : un anneau rouge entoure le monstre le plus proche et toutes tes attaques partent vers lui. Tab encore pour passer au suivant, puis pour arrêter. Les boss, mini-boss et monstres d’élite proches ont maintenant leur barre de vie en haut de l’écran sur toutes les îles, avec un trait au milieu : c’est là que commence la phase 2.</small></div>'));
  AIDE_EXTRA.push(__t('🎯 Viser (Tab ou /viser) : tes attaques vont toujours vers le monstre choisi'));
  CMD_EXTRA.push([__t('Viser le monstre le plus proche (Tab)'), '/viser', false]);
})();
