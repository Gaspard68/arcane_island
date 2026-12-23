/* ===== Brouillon 046 « Compagnon chercheur » : en balade, ton compagnon creuse parfois le sol et trouve un petit trésor ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b046');
  function C() {
    if (!S) return null;
    if (!S.b046 || typeof S.b046 !== 'object' || Array.isArray(S.b046)) S.b046 = {};
    const c = S.b046; if (!(c.n >= 0)) c.n = 0; if (!(c.gold >= 0)) c.gold = 0; if (!Array.isArray(c.log)) c.log = []; if (!(c.last >= 0)) c.last = 0;
    return c;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const lvl = () => Math.max(1, (S && S.level) || 1);
  const rer = () => { if (panelOpen === 'b046') renderPanel(); };
  const MANUAL_CD = 10 * 60000, DIG_T = 2.4;
  const D = {walk: 0, need: 300 + Math.random() * 200, lx: null, lz: null, dig: null, chests: []};

  const outdoors = () => !!(W && !W.jeu && !W.interior && !W.arena);
  function pets() { try { return petsCur(); } catch (e) { return []; } }

  function startDig(manual) {
    if (D.dig) return false;
    if (!outdoors()) { if (manual) toast('Ton compagnon ne peut pas creuser ici : sors dehors !', '#ff9a8b'); return false; }
    if (player.swim) return false;
    const L = pets(); if (!L.length) { if (manual) toast('Emmène un compagnon avec toi (Menu → Compagnons)', '#ff9a8b'); return false; }
    const pt = L[Math.floor(Math.random() * L.length)], o = (PET.objs || []).find(x => x.uid === pt.uid); if (!o) return false;
    D.dig = {uid: pt.uid, name: pt.name, gold: !!pt.gold, o, t: 0, x: o.g.position.x, z: o.g.position.z, w: worldId};
    toast(`🐾 ${pt.name} renifle le sol… et se met à creuser !`, '#c9bfff'); sfx('click');
    return true;
  }
  function endDig() {
    const d = D.dig; D.dig = null; if (!d || d.w !== worldId) return;
    if (d.o && d.o.g) d.o.g.rotation.x = 0;
    const x = d.x, z = d.z, y = groundAt(x, z), g = new THREE.Group();
    const box = B(0.6, 0.38, 0.42, 0x8b5a2b); box.position.y = 0.19; g.add(box);
    const lid = B(0.64, 0.12, 0.46, 0xffc933); lid.position.y = 0.43; g.add(lid);
    const gl = glowSprite(0xffd84a, 1.6); gl.position.y = 0.6; g.add(gl);
    g.position.set(x, y, z); worldGroup.add(g);
    for (let i = 0; i < 4; i++) puff(x, z, 0x8b6a4e);
    const ch = {g, done: false, name: d.name, gold: d.gold};
    const it = {pos: new THREE.Vector3(x, 0, z), r: 2, label: `Ouvrir le trésor trouvé par ${d.name}`, action: () => openChest(ch, it)};
    interactables.push(it); D.chests.push(ch);
    animated.push(t => { if (!ch.done) { gl.material.opacity = 0.5 + Math.sin(t * 4) * 0.3; lid.rotation.z = Math.sin(t * 6) * 0.05; } });
    toast(`💰 ${d.name} a trouvé un petit coffre ! Approche-toi et appuie sur E`, '#ffd84a'); sfx('chest', 0.3);
  }
  function openChest(ch, it) {
    if (ch.done) return; ch.done = true;
    const i = interactables.indexOf(it); if (i >= 0) interactables.splice(i, 1);
    if (ch.g.parent) ch.g.parent.remove(ch.g);
    const c = C(), r = Math.random(), L = lvl(); let txt = '';
    if (r < 0.45) { const g = Math.round((80 + L * 12) * (1 + Math.random()) * (ch.gold ? 1.5 : 1)); S.gold += g; c.gold += g; txt = `+${fmt(g)} $`; }
    else if (r < 0.65) { const own = Object.keys(S.ores || {}).filter(k => ORES[k] && S.ores[k] > 0), k = own.length ? own[Math.floor(Math.random() * own.length)] : 'fer', n = 1 + Math.floor(L / 40); S.ores = S.ores || {}; S.ores[k] = (S.ores[k] || 0) + n; txt = `${n} ${ORES[k] ? ORES[k].name : k}`; }
    else if (r < 0.8) { const b = 5 + Math.floor(Math.random() * 6), p = 5 + Math.floor(Math.random() * 6); S.res = S.res || {}; S.res.bois = (S.res.bois || 0) + b; S.res.pierre = (S.res.pierre || 0) + p; txt = `${b} bois et ${p} pierres`; }
    else if (r < 0.92) { const n = 1 + (Math.random() < 0.4 ? 1 : 0); S.inv.potion = (S.inv.potion || 0) + n; txt = `${n} potion${n > 1 ? 's' : ''} de soin`; }
    else if (r < 0.97) { S.inv.mpotion = (S.inv.mpotion || 0) + 1; txt = '1 potion de mana'; }
    else { eggGive(W && W.uni, Math.random() < 0.1); txt = 'un œuf !'; }
    c.n++; c.log.unshift(`${ch.name} : ${txt}`); c.log = c.log.slice(0, 8);
    toast(`🎁 Trésor de ${ch.name} : ${txt}`, '#7ee0a1'); sfx('coin'); sparks(player.pos.clone(), 0xffd84a, 12, 1);
    try { refreshHud(true); renderHotbar(); } catch (e) { void e; } save(); try { achCheck(); } catch (e) { void e; } rer();
  }

  /* la marche fait monter l'envie de creuser */
  HOOK.tick.push(dt => {
    if (!S || !running) return;
    if (D.dig) { D.dig.t += dt; if (D.dig.w !== worldId) D.dig = null; else if (D.dig.t >= DIG_T) endDig(); return; }
    if (D.lx != null && outdoors() && pets().length && player.combatT <= 0) { const d = Math.hypot(player.pos.x - D.lx, player.pos.z - D.lz); if (d > 0 && d < 5) D.walk += d; }
    D.lx = player.pos.x; D.lz = player.pos.z;
    if (D.walk >= D.need) { D.walk = 0; D.need = 300 + Math.random() * 200; startDig(false); }
  });
  /* pendant qu'il creuse, il reste sur place et gigote (après le suivi normal des compagnons) */
  function digFrame() {
    const d = D.dig; if (!d || !d.o || !d.o.g || d.w !== worldId) return;
    const g = d.o.g; g.position.x = d.x; g.position.z = d.z; g.rotation.x = 0.35 + Math.sin(d.t * 22) * 0.15;
    if (Math.random() < 0.25) puff(d.x + Math.sin(g.rotation.y) * 0.4, d.z + Math.cos(g.rotation.y) * 0.4, 0x8b6a4e);
  }
  HOOK.world.push(() => { D.chests = []; D.dig = null; animated.push(digFrame); });
  HOOK.start.push(() => { D.walk = 0; D.lx = null; D.dig = null; D.chests = []; });

  PANELS.b046 = {
    title: () => '🐾 Compagnon chercheur',
    html: () => {
      const c = C(), wait = Math.max(0, MANUAL_CD - (now() - c.last));
      let h = `<div class="item"><b>Il a du flair !</b><small>Quand tu te promènes dehors avec un compagnon, il s’arrête parfois pour creuser et trouve un petit coffre : argent, minerais, bois, potions… et très rarement un œuf ! Trésors trouvés : ${fmt(c.n)} · argent trouvé : ${fmt(c.gold)} $.</small></div>`;
      h += `<div class="item"><b>🔎 Cherche ici !</b><small>Demande à ton compagnon de creuser tout de suite (une fois toutes les 10 minutes).</small>${wait > 0 ? `<button class="btn alt" disabled>Encore ${Math.ceil(wait / 60000)} min</button>` : '<button class="btn green" data-act="b046_dig">Cherche !</button>'}</div>`;
      if (c.log.length) h += '<div class="item"><b>Dernières trouvailles</b><small>' + c.log.map(esc).join('<br>') + '</small></div>';
      return h;
    }
  };
  ACTS.b046_dig = () => { const c = C(); if (now() - c.last < MANUAL_CD) return; if (startDig(true)) { c.last = now(); save(); closePanel(); } };

  CMDS['/chercheur'] = () => openPanel('b046');
  CMDS['/chercheurok'] = () => { if (!adminOk()) return; D.dig = null; if (!startDig(true)) log('Il faut être dehors avec un compagnon.', '#ff9a8b'); };
  HELP_EXTRA.push('<div class="item"><b>🐾 Compagnon chercheur</b><small>En te promenant dehors avec un compagnon, il creuse parfois et trouve un petit coffre : approche-toi et appuie sur E pour l’ouvrir. Tape /chercheur pour lui demander de chercher tout de suite (toutes les 10 minutes).</small></div>');
  AIDE_EXTRA.push('🐾 Compagnon chercheur (/chercheur) : ton compagnon creuse et trouve des trésors');
  ACT_INFO['/chercheur'] = ['aventure', '🐾 Compagnon chercheur', 'Promène-toi dehors avec un compagnon : il creuse parfois et trouve un petit trésor. Tu peux aussi lui demander de chercher.'];
  ACTIVITIES.push(['🐾 Compagnon chercheur', '/chercheur']);
  CMD_EXTRA.push(['Compagnon chercheur', '/chercheur', false]);
  CMD_EXTRA.push(['Compagnon : creuser tout de suite (test)', '/chercheurok', true]);
})();
