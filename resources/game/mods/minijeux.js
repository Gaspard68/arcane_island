/* =========================================================
   Module minijeux : Régate (course de bateaux sur l'eau), Concours de pêche de la semaine,
   Mode photo et Île bac à sable (construction avec des cubes)
   ========================================================= */
(() => {
  'use strict';

  const isAdm = () => { if (IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };

  /* ---------- classement commun (fetch /api/leaderboard, gardé 30 s) ---------- */
  const LB = {d: null, at: 0, busy: false};
  async function lbLoad(force) {
    if (LB.busy) return LB.d;
    if (!force && LB.at && Date.now() - LB.at < 30000) return LB.d;
    LB.busy = true; LB.at = Date.now();
    try { const r = await fetch('/api/leaderboard', {headers: {Accept: 'application/json'}}); if (r.ok) LB.d = await r.json(); } catch (e) { /* hors ligne */ }
    LB.busy = false;
    fishSeeRank();
    if (panelOpen === 'minijeux_regate' || panelOpen === 'minijeux_peche') renderPanel();
    return LB.d;
  }
  const medal = i => ['🥇', '🥈', '🥉'][i] || (i + 1) + '.';

  /* =========================================================
     31. RÉGATE : la Baie des Régates, 12 bouées sur la mer autour d'une petite île
     ========================================================= */
  const REG_N = 12, REG = {on: false, i: 0, t0: 0, go: 0, rings: [], mount: ''};
  WORLDS.regate = {name: 'Baie des Régates', uni: 'origine', builder: 'minijeux_regate', theme: 'regate', R: 18, req: 1, sub: 'Course sur l’eau : passe dans les 12 bouées'};
  THEMES.regate = {ground: 0x86d36a, sand: 0xf0dca0, sea: 0x2f9be0, sky: 0xbfe6ff};
  BOAT_DESTS.splice(Math.max(0, BOAT_DESTS.indexOf('ile_boss')), 0, 'regate');

  function regPath() {
    const pts = [];
    for (let i = 0; i < REG_N; i++) {
      const a = -Math.PI / 2 + (i + 1) / REG_N * Math.PI * 2;
      let d = edgeR(a) + 14 + Math.sin(i * 1.9) * 5;
      /* on évite le bateau du port (côté z positif) */
      if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.35) d += 9;
      pts.push({x: Math.cos(a) * d, z: Math.sin(a) * d, y: -0.6});
    }
    return pts;
  }
  const regStartPos = () => { const e = edgeAt(0, -R); return {x: 0, z: -(e + 7)}; };

  WORLD_BUILDERS.minijeux_regate = rand => {
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; };
    REG.rings = [];
    const pts = regPath();
    pts.forEach((p, i) => {
      const nx = pts[(i + 1) % REG_N], g = new THREE.Group(); g.userData.noRelief = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.25, 8, 30), new THREE.MeshBasicMaterial({color: i === REG_N - 1 ? 0xffffff : 0xff7a3d, transparent: true, opacity: 0.5}));
      g.add(ring);
      [-1, 1].forEach(k => { const b = CYL(0.55, 0.7, 1.4, i % 2 ? 0xffffff : 0xe23b3b, 10); b.position.set(k * 3.2, 0.2, 0); g.add(b); const t = CYL(0.08, 0.08, 1.6, 0x333333, 5); t.position.set(k * 3.2, 1.6, 0); g.add(t); const f = B(0.05, 0.5, 0.8, 0xffc933); f.position.set(k * 3.2, 2.1, 0.4); g.add(f); });
      g.position.set(p.x, p.y, p.z); g.rotation.y = Math.atan2(nx.x - p.x, nx.z - p.z) + Math.PI / 2; worldGroup.add(g);
      const gl = glowSprite(0xffc933, 3); gl.position.set(p.x, 1, p.z); gl.visible = false; worldGroup.add(gl);
      REG.rings.push({p, ring, g, gl});
    });
    animated.push(t => REG.rings.forEach((R2, i) => {
      const cur = REG.on && REG.i === i; R2.ring.material.opacity = cur ? 0.95 : REG.on && i < REG.i ? 0.12 : 0.5;
      R2.ring.scale.setScalar(cur ? 1.12 + Math.sin(t * 6) * 0.07 : 1); R2.gl.visible = !!cur; R2.g.position.y = R2.p.y + Math.sin(t * 1.3 + i) * 0.12;
    }));
    /* ponton de départ (côté z négatif) */
    const e = edgeAt(0, -R);
    for (let i = 0; i < 7; i++) { const pl = B(3.4, 0.25, 1.5, 0xa0773f); pl.userData.noRelief = true; add(pl, 0, 0.1, -(e - 2 + i * 1.6)); }
    [-1, 1].forEach(k => { for (let i = 0; i < 4; i++) { const po = CYL(0.14, 0.14, 2.2, 0x6b4a2e, 6); po.userData.noRelief = true; add(po, k * 1.7, -0.3, -(e - 1 + i * 2.6)); } });
    const arch = new THREE.Group(); arch.userData.noRelief = true;
    [-1, 1].forEach(k => { const c = CYL(0.15, 0.15, 3.4, 0xffffff, 6); c.position.set(k * 1.9, 1.7, 0); arch.add(c); });
    const ban = B(4.2, 0.7, 0.1, 0x1d2340); ban.position.y = 3.3; arch.add(ban);
    add(arch, 0, 0, -(e + 8.5)); addLabel(arch, 4.4, '🚤 Départ / Arrivée', 'portal');
    /* petit décor : palmiers sur l'île */
    for (let i = 0; i < 6; i++) { const a = rand() * Math.PI * 2, d = 4 + rand() * (R - 9); const tr = CYL(0.2, 0.3, 3.2, 0x8b5a2b, 6); add(tr, Math.cos(a) * d, 1.6, Math.sin(a) * d); const lf = SPH(1.3, 0x3fa34d); add(lf, Math.cos(a) * d, 3.4, Math.sin(a) * d); colliders.push({x: Math.cos(a) * d, z: Math.sin(a) * d, r: 0.5}); }
    makeNPC(3, -(e - 4), {skin: 0xf5c99b, shirt: 0x2f5fa8, pants: 0xffffff, hair: 0x5a3a22, hat: 0xffffff}, 'Juge de la régate', () => openPanel('minijeux_regate'), 'Voir la régate');
    interactables.push({pos: new THREE.Vector3(0, 0, -(e + 5)), r: 3, label: 'Départ de la régate', action: () => regStart()});
    makeDock('boat');
  };

  function regStart() {
    closePanel();
    if (worldId !== 'regate') { travel('regate', 'center', 'Baie des Régates', () => setTimeout(regStart, 900)); return; }
    const s = regStartPos(), p0 = REG.rings[0] ? REG.rings[0].p : {x: 0, z: 0};
    player.soar = false; player.pos.set(s.x, 0, s.z); player.rot = Math.atan2(p0.x - s.x, p0.z - s.z);
    REG.on = true; REG.i = 0; REG.t0 = 0; REG.go = performance.now() + 3000;
    REG.mount = player.riding && mountObj && MOUNTS[mountObj.type] ? MOUNTS[mountObj.type].name : 'À la nage';
    toast('🚤 Régate : 3… 2… 1… Passe dans les 12 bouées sur l’eau (pas en volant !)', '#9fdcff'); sfx('item', 0.3);
  }
  function regStop(msg) { if (!REG.on) return; REG.on = false; regHud(); if (msg) toast(msg, '#ff9a8b'); }
  function regTick() {
    if (!REG.on) return;
    if (worldId !== 'regate') { regStop(); return; }
    const now = performance.now();
    if (now < REG.go) { regHud(); return; }
    if (!REG.t0) { REG.t0 = now; toast('🏁 C’est parti !', '#7ee0a1'); sfx('level', 0.25); }
    const el = now - REG.t0; if (el > 360000) { regStop('Régate annulée : plus de 6 minutes'); return; }
    if (player.riding && mountObj && MOUNTS[mountObj.type]) REG.mount = MOUNTS[mountObj.type].name;
    const R2 = REG.rings[REG.i]; if (!R2) return; const p = R2.p;
    if (Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 3.7 && (player.jy || 0) < 3) {
      REG.i++; sfx('splash', 0.25); sfx('coin', 0.2); sparks(new THREE.Vector3(p.x, 0.5, p.z), 0xffc933, 12, 1);
      if (REG.i >= REG_N) { regFinish(el); return; }
    }
    regHud();
  }
  function regFinish(ms) {
    REG.on = false; regHud();
    S.race = S.race || {}; const old = S.race.bateau && S.race.bateau.best, rec = !old || ms < old, first = !old;
    let gold = first ? 2000 : 0; if (rec) { S.race.bateau = {best: Math.round(ms), mount: REG.mount}; if (!first) gold += 1000; }
    S.stats = S.stats || {}; S.stats.races = (S.stats.races || 0) + 1; S.gold += gold;
    toast(`🚤 Arrivée en ${fmtMs(ms)} !${rec ? (first ? ' Premier record' : ' Nouveau record') : ` (record : ${fmtMs(old)})`}${gold ? ` · +${fmt(gold)} $` : ''}`, '#ffc933');
    sfx('chest', 0.3); persist(); achCheck(); refreshHud(true);
    if (rec) setTimeout(() => lbLoad(true), 8000);
  }
  function regHud() {
    let el = document.getElementById('mj_regHud');
    if (!REG.on) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'mj_regHud'; el.style.cssText = 'position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;pointer-events:none;background:#1d2340e6;color:#fff;border:3px solid #5fc8ff;border-radius:14px;padding:5px 14px;font:800 15px system-ui,sans-serif;white-space:nowrap'; document.body.appendChild(el); }
    const now = performance.now();
    el.textContent = now < REG.go ? `🚤 Régate · départ dans ${Math.ceil((REG.go - now) / 1000)}…` : `🚤 Bouée ${Math.min(REG_N, REG.i + 1)} / ${REG_N} · ⏱️ ${fmtMs(now - REG.t0)}`;
  }
  PANELS.minijeux_regate = {title: () => '🚤 Régate', html: () => {
    lbLoad(); S.race = S.race || {}; const me = S.race.bateau, B2 = LB.d ? LB.d.race_bateau || [] : null;
    let h = '<small>Va dans la <b>Baie des Régates</b> et passe dans les <b>12 bouées</b> sur l’eau, dans l’ordre, le plus vite possible (la bouée à passer brille). Tu peux nager ou rester sur ta monture, mais pas voler au-dessus ! Première arrivée : <b>2 000 $</b>, chaque nouveau record : <b>1 000 $</b>.</small>';
    h += `<div class="item"><b>🚤 Ton record</b><small>${me ? `${fmtMs(me.best)} (${esc(me.mount || '?')})` : 'aucun pour l’instant'}</small><button class="btn green" style="align-self:flex-start" data-act="minijeux_reggo">Départ !</button></div>`;
    h += '<div class="item"><b>🏆 Classement de la régate</b>' + (B2 == null ? '<small>Chargement…</small>' : !B2.length ? '<small>Personne n’a encore de record ici.</small>'
      : B2.map((r, i) => `<div class="row" style="justify-content:space-between"><span>${medal(i)} ${esc(r.pseudo)}${r.mount ? ` <small>(${esc(r.mount)})</small>` : ''}</span><b>${fmtMs(r.value)}</b></div>`).join('')) + '</div>';
    if (REG.on) h += '<button class="btn red" data-act="minijeux_regstop">Abandonner la régate</button>';
    return h;
  }};
  ACTS.minijeux_reggo = () => regStart();
  ACTS.minijeux_regstop = () => { regStop('Régate abandonnée'); renderPanel(); };
  CMDS['/regate'] = () => openPanel('minijeux_regate');
  CMDS['/regateok'] = () => { if (!isAdm()) return; if (worldId !== 'regate') { log('Va d’abord dans la Baie des Régates (/regate).', '#ff9a8b'); return; } if (!REG.on) regStart(); REG.go = 0; REG.t0 = performance.now() - 61000; REG.i = REG_N - 1; const p = REG.rings[REG_N - 1].p; player.pos.set(p.x, 0, p.z); log('Régate : arrivée forcée.', '#7ee0a1'); };

  /* =========================================================
     32. CONCOURS DE PÊCHE DE LA SEMAINE
     ========================================================= */
  SAVE_MAPS.push('fishWeek');
  const FISH_PRIZE = [30000, 20000, 10000];
  function isoWeek(ms) {
    const d = new Date(ms), t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())), day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day); const y = t.getUTCFullYear();
    return y * 100 + Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  }
  const curWeek = () => isoWeek(typeof srvNow === 'function' ? srvNow() : Date.now());
  /* nouvelle semaine : on donne le prix de la semaine finie (une seule fois), puis on repart à zéro */
  function fishRoll() {
    if (!S) return;
    const w = curWeek(), F = S.fishWeek;
    if (F && F.week && F.week !== w) {
      const rk = F.rank | 0;
      if (rk >= 1 && rk <= 3 && F.kg > 0 && S.fishWeekPrize !== F.week) {
        const g = FISH_PRIZE[rk - 1]; S.fishWeekPrize = F.week; S.gold += g;
        toast(`🎣 Concours de pêche fini : tu étais ${rk}${rk === 1 ? 'er' : 'e'} avec ${F.kg} kg ! +${fmt(g)} $`, '#ffc933'); sfx('chest', 0.35); refreshHud(true);
      }
      S.fishWeek = {week: w, kg: 0, fish: ''}; persist();
    } else if (!F || !F.week) S.fishWeek = {week: w, kg: 0, fish: ''};
  }
  /* ta place dans le dernier classement vu (pour le prix de fin de semaine) */
  function fishSeeRank() {
    if (!S || !S.fishWeek || !LB.d || !Array.isArray(LB.d.fish_week)) return;
    if (LB.d.fish_week_id && LB.d.fish_week_id !== S.fishWeek.week) return;
    const i = account ? LB.d.fish_week.findIndex(r => r.pseudo === account) : -1;
    const rk = i >= 0 && i < 3 ? i + 1 : 0;
    if ((S.fishWeek.rank | 0) !== rk) { S.fishWeek.rank = rk; persist(); }
  }
  HOOK.fish.push((k, kg, gold) => {
    fishRoll(); const F = S.fishWeek;
    if (kg > (F.kg || 0)) {
      F.kg = kg; F.fish = ((FISH_DB[k] && FISH_DB[k].name) || k) + (gold ? ' doré' : '');
      toast(`🏆 Concours de pêche : nouveau record de la semaine (${kg} kg) !`, '#9fdcff'); persist();
      if (online && account) setTimeout(() => lbLoad(true), 12000);
    }
  });
  let fishT = 0;
  PANELS.minijeux_peche = {title: () => '🎣 Concours de pêche', html: () => {
    fishRoll(); lbLoad(); const F = S.fishWeek, B2 = LB.d ? LB.d.fish_week || [] : null;
    let h = '<small>Chaque semaine (du lundi au dimanche), le <b>plus gros poisson</b> pêché compte. Quand la semaine se termine, le <b>top 3</b> gagne un prix : 🥇 30 000 $ · 🥈 20 000 $ · 🥉 10 000 $. Il faut un compte en ligne pour être dans le classement.</small>';
    h += `<div class="item"><b>🐟 Ton plus gros poisson cette semaine</b><small>${F.kg ? `${esc(F.fish)} : <b>${F.kg} kg</b>` : 'Aucun pour l’instant : va pêcher !'}${F.rank ? ` · tu es ${F.rank}${F.rank === 1 ? 'er' : 'e'}` : ''}</small></div>`;
    h += '<div class="item"><b>🏆 Top 6 de la semaine</b>' + (B2 == null ? '<small>Chargement…</small>' : !B2.length ? '<small>Personne n’a encore pêché cette semaine.</small>'
      : B2.map((r, i) => `<div class="row" style="justify-content:space-between"><span>${medal(i)} ${esc(r.pseudo)}${r.fish ? ` <small>(${esc(r.fish)})</small>` : ''}</span><b>${r.value} kg</b></div>`).join('')) + '</div>';
    if (!(online && account)) h += '<small>Tu joues sans compte : ton record ne compte pas dans le classement.</small>';
    return h;
  }};
  CMDS['/concourspeche'] = () => openPanel('minijeux_peche');
  CMDS['/peche'] = CMDS['/concourspeche'];
  CMDS['/pecheok'] = () => { if (!isAdm()) return; fishRoll(); const k = Object.keys(FISH_DB)[0]; HOOK.fish.forEach(f => { try { f(k, Math.round((S.fishWeek.kg + 5) * 10) / 10, false); } catch (e) { console.warn(e); } }); log('Concours : +5 kg ajoutés à ton record de la semaine.', '#7ee0a1'); };
  CMDS['/pecheprix'] = () => { if (!isAdm()) return; fishRoll(); S.fishWeek.week = S.fishWeek.week - 1; S.fishWeek.rank = 1; S.fishWeek.kg = S.fishWeek.kg || 10; S.fishWeekPrize = 0; fishRoll(); log('Concours : fin de semaine simulée (1re place).', '#7ee0a1'); };

  /* =========================================================
     35. MODE PHOTO
     ========================================================= */
  const PH = {on: false, yaw: 0, pitch: 0.6, dist: 12, filter: 0, shot: false, drag: null, keys: {}, fpv: false, pose: ''};
  const PH_FILTERS = [['Aucun', 'none'], ['Sépia', 'sepia(0.85)'], ['Noir et blanc', 'grayscale(1) contrast(1.1)'], ['Vintage', 'sepia(0.45) contrast(1.1) saturate(0.8) brightness(1.05)'],
    ['Néon', 'saturate(2.2) contrast(1.25) hue-rotate(-15deg)'], ['Rêve', 'saturate(1.35) brightness(1.12) hue-rotate(20deg) blur(0.6px)']];
  const PH_POSES = [['', 'Aucune'], ['wave', 'Coucou'], ['dance', 'Danse'], ['flex', 'Muscles'], ['salute', 'Salut'], ['clap', 'Bravo'], ['sit', 'Assis'], ['laugh', 'Rire']];
  {
    const st = document.createElement('style');
    st.textContent = 'body.mj-photo > *:not(#c):not(#mj_photoBar):not(#mj_photoCd){display:none !important}'
      + '#mj_photoBar{position:fixed;left:50%;bottom:calc(10px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9999;background:#1d2340ee;color:#fff;border:3px solid #ffc933;border-radius:14px;padding:6px 10px;font:700 13px system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center;max-width:calc(100vw - 32px);box-sizing:border-box}'
      + '#mj_photoBar button,#mj_photoBar select{font:700 13px system-ui,sans-serif;border-radius:9px;border:2px solid #ffffff55;background:#2f3a6a;color:#fff;padding:5px 9px;cursor:pointer}'
      + '#mj_photoBar .mj-shot{background:#3f8a5a;border-color:#7ee0a1}#mj_photoBar .mj-quit{background:#a83a3a}'
      + '#mj_bacBar{position:fixed;left:50%;top:calc(130px + env(safe-area-inset-top));transform:translateX(-50%);z-index:25;background:#1d2340e6;color:#fff;border:3px solid #7ee0a1;border-radius:14px;padding:5px 8px;font:700 12px system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:4px;align-items:center;justify-content:center;max-width:calc(100vw - 32px);box-sizing:border-box}'
      + '#mj_bacBar button{font:700 12px system-ui,sans-serif;border-radius:8px;border:2px solid #ffffff44;background:#2f3a6a;color:#fff;padding:4px 7px;cursor:pointer;min-height:28px}'
      + '#mj_bacBar button.on{border-color:#ffc933;background:#4a5aa0}#mj_bacBar .sw{width:22px;height:22px;padding:0;min-height:22px}';
    document.head.appendChild(st);
  }
  function phBar() {
    let el = document.getElementById('mj_photoBar');
    if (!PH.on) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'mj_photoBar'; document.body.appendChild(el);
      el.addEventListener('click', ev => {
        const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.a;
        if (a === 'shot') PH.shot = true;
        else if (a === 'timer') phTimer();
        else if (a === 'quit') phSet(false);
        else if (a === 'zin') PH.dist = clamp(PH.dist * 0.85, 2.5, 45);
        else if (a === 'zout') PH.dist = clamp(PH.dist / 0.85, 2.5, 45);
        else if (a === 'left') PH.yaw += 0.25;
        else if (a === 'right') PH.yaw -= 0.25;
        else if (a === 'up') PH.pitch = clamp(PH.pitch + 0.12, -0.25, 1.45);
        else if (a === 'down') PH.pitch = clamp(PH.pitch - 0.12, -0.25, 1.45);
      });
      el.addEventListener('change', ev => {
        const s = ev.target;
        if (s.dataset.a === 'filter') { PH.filter = +s.value; canvas.style.filter = PH_FILTERS[PH.filter][1]; }
        if (s.dataset.a === 'pose') phPose(s.value);
      });
    }
    el.innerHTML = '<b>📷 Mode photo</b>'
      + '<button data-a="left" title="Tourner (←)">⟲</button><button data-a="right" title="Tourner (→)">⟳</button><button data-a="up" title="Plus haut (↑)">⤒</button><button data-a="down" title="Plus bas (↓)">⤓</button>'
      + '<button data-a="zin" title="Zoomer (+)">➕</button><button data-a="zout" title="Dézoomer (−)">➖</button>'
      + '<select data-a="filter" title="Filtre">' + PH_FILTERS.map((f, i) => `<option value="${i}"${i === PH.filter ? ' selected' : ''}>🎨 ${f[0]}</option>`).join('') + '</select>'
      + '<select data-a="pose" title="Pose">' + PH_POSES.map(p => `<option value="${p[0]}"${p[0] === PH.pose ? ' selected' : ''}>🕺 ${p[1]}</option>`).join('') + '</select>'
      + '<button class="mj-shot" data-a="shot">📸 Prendre la photo</button><button data-a="timer" title="Retardateur (T)">⏱️ Dans 5 secondes</button><button class="mj-quit" data-a="quit">✖ Quitter (Échap)</button>';
  }
  /* retardateur : l'appareil reste posé là, on peut courir se mettre devant, et la photo part toute seule au bout de 5 secondes */
  function phTimer() {
    if (PH.tim) { phTimerEnd(); return; }
    PH.tim = {t: performance.now() + 5000, p: camera.position.clone(), q: camera.quaternion.clone(), n: 9}; PH.keys = {}; PH.drag = null;
    let el = document.getElementById('mj_photoCd'); if (!el) { el = document.createElement('div'); el.id = 'mj_photoCd'; el.setAttribute('role', 'status'); el.style.cssText = 'position:fixed;left:0;right:0;top:12%;z-index:9998;pointer-events:none;text-align:center;color:#fff;font:900 88px system-ui,sans-serif;text-shadow:0 4px 0 #1d2340,0 0 14px #000a'; document.body.appendChild(el); }
    document.body.classList.remove('mj-photo'); /* les boutons reviennent pour marcher : ils ne sont jamais sur la photo */
    phTimerTick();
  }
  function phTimerEnd() { if (PH.tim && PH.on) document.body.classList.add('mj-photo'); PH.tim = null; const el = document.getElementById('mj_photoCd'); if (el) el.remove(); }
  function phTimerTick() {
    const T = PH.tim, el = document.getElementById('mj_photoCd'); if (!T || !el) return; const n = Math.ceil((T.t - performance.now()) / 1000);
    if (n !== T.n) { T.n = n; if (n > 0) { el.innerHTML = `${n}<div style="font-size:20px">Va te placer devant l’appareil, et prends la pose !</div>`; sfx('click', n === 1 ? 0.6 : 0.3); } }
    if (n <= 0) { el.textContent = ''; PH.shot = true; }
  }
  HOOK.state.push(st => { if (PH.tim) st.ph31 = 1; });
  HOOK.remote.push((R, p) => { if (!R) return; if (p.ph31 && !R.ph31) toast(`📸 ${p.pseudo || 'Un joueur'} prend une photo de groupe dans 5 secondes : souris !`, '#ffc933'); R.ph31 = !!p.ph31; });
  function phPose(k) {
    PH.pose = k;
    if (!k) { if (player.emote) { player.emote = null; P.g.rotation.set(0, 0, 0); P.g.position.y = 0; } return; }
    if (player.riding) setRiding(false);
    if (typeof EMOTES !== 'undefined' && EMOTES[k]) startEmote(k);
  }
  function phSet(on) {
    if (on === PH.on) return;
    if (on) {
      if (!running || !S) return;
      closePanel(); for (const k in keys) keys[k] = false;
      const look = P.g.getWorldPosition(new THREE.Vector3()); look.y += 1.2;
      const d = camera.position.clone().sub(look), L = Math.max(3, d.length());
      PH.dist = clamp(L, 3, 40); PH.yaw = Math.atan2(d.x, d.z); PH.pitch = clamp(Math.asin(clamp(d.y / L, -1, 1)), -0.25, 1.45);
      if (fpv) { PH.dist = 7; PH.yaw = player.rot + Math.PI; PH.pitch = 0.35; }
      PH.fpv = fpv; fpv = false; PH.on = true; document.body.classList.add('mj-photo');
      canvas.style.filter = PH_FILTERS[PH.filter][1];
      toast('📷 Mode photo : flèches ou glisser pour tourner, molette ou +/− pour zoomer, Échap pour sortir', '#c9bfff');
    } else {
      phTimerEnd(); PH.on = false; PH.drag = null; PH.keys = {}; document.body.classList.remove('mj-photo'); canvas.style.filter = ''; fpv = PH.fpv;
      if (PH.pose && player.emote) { player.emote = null; P.g.rotation.set(0, 0, 0); P.g.position.y = 0; } PH.pose = '';
    }
    phBar();
  }
  /* ouvrir une fenêtre quitte le mode photo (sinon la fenêtre restait cachée et le jeu semblait bloqué) */
  { const op0 = window.openPanel; window.openPanel = function () { if (PH.on) phSet(false); return op0.apply(this, arguments); }; }
  function phSave() {
    try {
      const src = renderer.domElement, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
      const x = c.getContext('2d'), f = PH_FILTERS[PH.filter][1];
      if (f !== 'none' && 'filter' in x) x.filter = f;
      x.drawImage(src, 0, 0); x.filter = 'none';
      const fs = Math.max(14, Math.round(c.height / 40)); x.font = `800 ${fs}px system-ui,sans-serif`; x.textAlign = 'right'; x.fillStyle = '#ffffffcc'; x.shadowColor = '#000a'; x.shadowBlur = 4;
      x.fillText('Arcane Island', c.width - fs, c.height - fs);
      const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'arcane-island-photo.png'; document.body.appendChild(a); a.click(); a.remove();
      sfx('click', 0.4); toast('📸 Photo enregistrée !', '#7ee0a1');
    } catch (e) { console.warn(e); toast('La photo n’a pas pu être enregistrée', '#ff9a8b'); }
  }
  /* la caméra du mode photo : on la place juste avant le rendu (après la caméra du jeu) */
  {
    const orig = renderer.render.bind(renderer), look = new THREE.Vector3();
    renderer.render = (sc, cam) => {
      if (PH.on && cam === camera) {
        if (PH.tim) { camera.position.copy(PH.tim.p); camera.quaternion.copy(PH.tim.q); camera.updateMatrixWorld(); phTimerTick(); orig(sc, cam); if (PH.shot) { PH.shot = false; phSave(); phTimerEnd(); } return; }
        const dt = 1 / 60, k = PH.keys;
        PH.yaw += ((k.arrowleft || k.q || k.a ? 1 : 0) - (k.arrowright || k.d ? 1 : 0)) * 1.6 * dt;
        PH.pitch = clamp(PH.pitch + ((k.arrowup || k.z || k.w ? 1 : 0) - (k.arrowdown || k.s ? 1 : 0)) * 1.1 * dt, -0.25, 1.45);
        if (k['+'] || k['='] || k.e) PH.dist = clamp(PH.dist * (1 - 1.2 * dt), 2.5, 45);
        if (k['-'] || k['_'] || k.r) PH.dist = clamp(PH.dist * (1 + 1.2 * dt), 2.5, 45);
        P.g.getWorldPosition(look); look.y += 1.2;
        camera.position.set(look.x + Math.sin(PH.yaw) * Math.cos(PH.pitch) * PH.dist, look.y + Math.sin(PH.pitch) * PH.dist, look.z + Math.cos(PH.yaw) * Math.cos(PH.pitch) * PH.dist);
        camera.lookAt(look); if (typeof skyDome !== 'undefined') skyDome.position.copy(camera.position);
        orig(sc, cam);
        if (PH.shot) { PH.shot = false; phSave(); }
        return;
      }
      orig(sc, cam);
    };
  }
  window.addEventListener('keydown', ev => {
    if (!PH.on) return;
    if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
    const k = ev.key.toLowerCase(); if (PH.tim && k !== 'escape' && k !== 'y') return; /* pendant le retardateur, on marche normalement */
    ev.preventDefault(); ev.stopImmediatePropagation();
    if (k === 't') { if (!ev.repeat) phTimer(); return; }
    if (k === 'escape' || (k === 'y' && !ev.repeat)) { phSet(false); return; }
    if (k === ' ' || k === 'enter') { if (!ev.repeat) PH.shot = true; return; }
    PH.keys[k] = true;
  }, true);
  window.addEventListener('keyup', ev => { if (PH.on && !PH.tim) { PH.keys[ev.key.toLowerCase()] = false; ev.stopImmediatePropagation(); } }, true);
  const onCanvas = ev => PH.on && !PH.tim && ev.target === canvas;
  ['mousedown', 'mouseup', 'click', 'contextmenu', 'touchstart', 'touchmove', 'touchend'].forEach(t => window.addEventListener(t, ev => { if (onCanvas(ev)) { ev.stopImmediatePropagation(); if (ev.cancelable && t !== 'touchend') ev.preventDefault(); } }, {capture: true, passive: false}));
  window.addEventListener('pointerdown', ev => { if (!onCanvas(ev)) return; ev.stopImmediatePropagation(); PH.drag = {x: ev.clientX, y: ev.clientY, id: ev.pointerId}; }, true);
  window.addEventListener('pointermove', ev => {
    if (!PH.on || !PH.drag || PH.drag.id !== ev.pointerId) return; ev.stopImmediatePropagation();
    PH.yaw -= (ev.clientX - PH.drag.x) * 0.008; PH.pitch = clamp(PH.pitch + (ev.clientY - PH.drag.y) * 0.006, -0.25, 1.45); PH.drag.x = ev.clientX; PH.drag.y = ev.clientY;
  }, true);
  window.addEventListener('pointerup', ev => { if (PH.drag && PH.drag.id === ev.pointerId) PH.drag = null; }, true);
  window.addEventListener('wheel', ev => { if (!onCanvas(ev)) return; ev.stopImmediatePropagation(); PH.dist = clamp(PH.dist * (ev.deltaY > 0 ? 1.1 : 0.9), 2.5, 45); }, {capture: true, passive: true});
  CMDS['/photo'] = () => phSet(!PH.on);
  CMDS['/modephoto'] = CMDS['/photo'];

  /* =========================================================
     36. ÎLE BAC À SABLE : construire avec des cubes
     ========================================================= */
  SAVE_MAPS.push('bacasable');
  const BAC_MAX = 1500;
  const BAC_COLORS = [0xffffff, 0x9a9a9a, 0x333333, 0xe23b3b, 0xff8a3d, 0xffd84a, 0x7ee05a, 0x2f9e4a, 0x5fc8ff, 0x2f5fa8, 0xa66bff, 0x8b5a2b];
  const BAC_MATS = [['pierre', '🪨 Pierre'], ['bois', '🪵 Bois'], ['verre', '🧊 Verre'], ['lumiere', '💡 Lumière']];
  const BAC = {mode: 'poser', c: 3, m: 0, meshes: null, ghost: null, map: new Map(), cols: new Map(), base: 0, target: null, saveT: 0};
  WORLDS.bac_a_sable = {name: 'Île bac à sable', uni: 'origine', builder: 'minijeux_bac', theme: 'bac_a_sable', R: 34, req: 1, sub: 'Construis ce que tu veux avec des cubes'};
  THEMES.bac_a_sable = {ground: 0x6fcf5a, sand: 0xeedc9a, sea: 0x3aa8e6, sky: 0xbfe6ff};
  BOAT_DESTS.splice(Math.max(0, BOAT_DESTS.indexOf('ile_boss')), 0, 'bac_a_sable');

  function bacTex(kind) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64);
    if (kind === 'pierre') { for (let i = 0; i < 90; i++) { const v = 190 + Math.floor(Math.random() * 60); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(Math.random() * 64, Math.random() * 64, 3 + Math.random() * 6, 3 + Math.random() * 6); } }
    else if (kind === 'bois') { for (let y = 0; y < 64; y += 4) { const v = 200 + Math.floor(Math.random() * 45); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(0, y, 64, 3); } x.fillStyle = '#b0b0b0'; x.fillRect(0, 31, 64, 2); }
    else if (kind === 'verre') { x.fillStyle = '#e8e8e8'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#ffffff'; x.fillRect(8, 8, 10, 3); x.fillRect(8, 8, 3, 10); }
    x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, 61, 61);
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t;
  }
  function bacMeshes() {
    const geo = new THREE.BoxGeometry(1, 1, 1), out = {};
    BAC_MATS.forEach(([k]) => {
      const mat = k === 'lumiere' ? new THREE.MeshBasicMaterial({map: bacTex(k)})
        : k === 'verre' ? new THREE.MeshPhongMaterial({map: bacTex(k), transparent: true, opacity: 0.5, shininess: 80, depthWrite: false})
          : new THREE.MeshLambertMaterial({map: bacTex(k)});
      const m = new THREE.InstancedMesh(geo, mat, BAC_MAX); m.frustumCulled = false; m.castShadow = k !== 'verre'; m.receiveShadow = true; m.userData.noRelief = true;
      m.setColorAt(0, new THREE.Color(0xffffff)); m.count = 0; out[k] = m;
    });
    return out;
  }
  const bacKey = (x, y, z) => x + ',' + y + ',' + z, colKey = (x, z) => x + ',' + z;
  function bacColTop(x, z) { let t = -1; for (let y = 0; y < 64; y++) if (BAC.map.has(bacKey(x, y, z))) t = y; return t; }
  function bacRefreshCol(x, z) {
    const top = bacColTop(x, z), ck = colKey(x, z); let c = BAC.cols.get(ck);
    if (top < 0) { if (c) { const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); BAC.cols.delete(ck); } return; }
    if (!c) { c = {x, z, r: 0.62, top: 0}; colliders.push(c); BAC.cols.set(ck, c); }
    c.top = BAC.base + top + 1;
  }
  function bacRebuild() {
    if (!BAC.meshes) return;
    const cnt = {}, mtx = new THREE.Matrix4(), col = new THREE.Color();
    BAC_MATS.forEach(([k]) => cnt[k] = 0);
    for (const b of BAC.map.values()) {
      const mk = (BAC_MATS[b[4]] || BAC_MATS[0])[0], m = BAC.meshes[mk], i = cnt[mk]++;
      mtx.makeTranslation(b[0], BAC.base + b[1] + 0.5, b[2]); m.setMatrixAt(i, mtx); col.setHex(BAC_COLORS[b[3]] || 0xffffff); m.setColorAt(i, col);
    }
    BAC_MATS.forEach(([k]) => { const m = BAC.meshes[k]; m.count = cnt[k]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  }
  function bacSaveSoon() { BAC.saveT = 1.5; }
  function bacStore() { S.bacasable = {blocks: Array.from(BAC.map.values()).map(b => b.slice())}; persist(); }

  WORLD_BUILDERS.minijeux_bac = rand => {
    const add = (m, x, y, z) => { m.position.set(x, y, z); worldGroup.add(m); return m; };
    /* une grande pelouse plate (elle aplatit aussi le relief) avec un quadrillage de 1 m */
    let minE = R; for (let i = 0; i < 64; i++) minE = Math.min(minE, edgeR(i / 64 * Math.PI * 2));
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64); x.strokeStyle = 'rgba(0,0,0,0.12)'; x.lineWidth = 2; x.strokeRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; const rr = Math.max(8, Math.floor(minE - 8)); tex.repeat.set(rr * 2, rr * 2); tex.offset.set(0.5, 0.5);
    const lawn = new THREE.Mesh(new THREE.CircleGeometry(rr, 64), new THREE.MeshLambertMaterial({color: 0x7fd86a, map: tex}));
    lawn.rotation.x = -Math.PI / 2; lawn.receiveShadow = true; add(lawn, 0, 0.04, 0);
    /* panneau et portail de retour */
    const sign = new THREE.Group(); const post = CYL(0.12, 0.12, 2, 0x6b4a2e, 6); post.position.y = 1; sign.add(post); const pl = B(2.4, 1.1, 0.12, 0xa0773f); pl.position.y = 2.2; sign.add(pl);
    add(sign, -4, 0, R - 8); addLabel(sign, 3.2, '🧱 Bac à sable', 'portal');
    interactables.push({pos: new THREE.Vector3(-4, 0, R - 8), r: 2.6, label: 'Comment construire ?', action: () => openPanel('minijeux_bac')});
    const gate = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.18, 8, 24), new THREE.MeshBasicMaterial({color: 0x9fdcff})); ring.position.y = 1.7; gate.add(ring);
    const gl = glowSprite(0x9fdcff, 3); gl.position.y = 1.7; gate.add(gl); add(gate, 5, 0, R - 8); addLabel(gate, 3.6, 'Retour à l’Île de départ', 'portal');
    animated.push(t => { ring.rotation.y = t; });
    interactables.push({pos: new THREE.Vector3(5, 0, R - 8), r: 2.4, label: 'Retour à l’Île de départ', action: () => travel('ile_depart', 'center', 'Retour à l’Île de départ')});
    makeDock('boat', undefined, edgeR(Math.PI / 2)); /* au bout de la presqu'île : la côte ne change pas, des cubes de joueurs y sont peut-être posés */
  };
  /* les cubes sont posés après le relief (le monde est construit) */
  HOOK.world.push(id => {
    BAC.meshes = null; BAC.ghost = null; BAC.map.clear(); BAC.cols.clear(); BAC.target = null;
    if (id !== 'bac_a_sable') { bacBar(); return; }
    BAC.base = hAt(0, 0) + 0.04;
    BAC.meshes = bacMeshes(); Object.values(BAC.meshes).forEach(m => worldGroup.add(m));
    const blocks = S.bacasable && Array.isArray(S.bacasable.blocks) ? S.bacasable.blocks : [];
    for (const b of blocks.slice(0, BAC_MAX)) { if (!Array.isArray(b) || b.length < 4) continue; const v = [b[0] | 0, b[1] | 0, b[2] | 0, (b[3] | 0) % 12, (b[4] | 0) % 4]; BAC.map.set(bacKey(v[0], v[1], v[2]), v); }
    const seen = new Set(); for (const v of BAC.map.values()) { const ck = colKey(v[0], v[2]); if (!seen.has(ck)) { seen.add(ck); bacRefreshCol(v[0], v[2]); } }
    bacRebuild();
    const g = new THREE.Group(); g.userData.noRelief = true;
    const gm = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.02, 1.02), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false}));
    const ln = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.04, 1.04, 1.04)), new THREE.LineBasicMaterial({color: 0xffffff}));
    g.add(gm); g.add(ln); g.visible = false; worldGroup.add(g); BAC.ghost = {g, gm, ln};
    bacBar();
  });
  function bacTarget() {
    const sn = Math.sin(player.rot), cs = Math.cos(player.rot);
    const x = Math.round(player.pos.x + sn * 2.2), z = Math.round(player.pos.z + cs * 2.2);
    if (Math.hypot(x, z) > edgeAt(x, z) - 1.5) return null;
    const top = bacColTop(x, z);
    return BAC.mode === 'poser' ? {x, y: top + 1, z, ok: top + 1 < 64} : top >= 0 ? {x, y: top, z, ok: true} : null;
  }
  function bacPlace() {
    const t = bacTarget(); if (!t || !t.ok) { sfx('error', 0.2); return; }
    if (BAC.mode === 'casser') { bacBreak(); return; }
    if (BAC.map.size >= BAC_MAX) { toast(`Tu as déjà ${BAC_MAX} cubes : casse-en avant d’en poser d’autres`, '#ff9a8b'); return; }
    if (Math.hypot(player.pos.x - t.x, player.pos.z - t.z) < 0.9 && t.y <= (player.jy || 0) - BAC.base + 2) { sfx('error', 0.2); return; }
    BAC.map.set(bacKey(t.x, t.y, t.z), [t.x, t.y, t.z, BAC.c, BAC.m]); bacRefreshCol(t.x, t.z); bacRebuild(); bacSaveSoon();
    sfx('click', 0.25); puff(t.x, t.z, BAC_COLORS[BAC.c]); bacBar();
  }
  function bacBreak() {
    const sn = Math.sin(player.rot), cs = Math.cos(player.rot), x = Math.round(player.pos.x + sn * 2.2), z = Math.round(player.pos.z + cs * 2.2), top = bacColTop(x, z);
    if (top < 0) { sfx('error', 0.2); return; }
    const b = BAC.map.get(bacKey(x, top, z)); BAC.map.delete(bacKey(x, top, z)); bacRefreshCol(x, z); bacRebuild(); bacSaveSoon();
    sfx('hit', 0.2); sparks(new THREE.Vector3(x, BAC.base + top + 0.5, z), BAC_COLORS[b ? b[3] : 0], 8, 0.6); bacBar();
  }
  function bacBar() {
    let el = document.getElementById('mj_bacBar');
    if (worldId !== 'bac_a_sable' || !BAC.meshes) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'mj_bacBar'; document.body.appendChild(el);
      el.addEventListener('click', ev => {
        const b = ev.target.closest('button'); if (!b) return; ev.stopPropagation();
        if (b.dataset.mode) BAC.mode = b.dataset.mode;
        else if (b.dataset.c != null) { BAC.c = +b.dataset.c; BAC.mode = 'poser'; }
        else if (b.dataset.m != null) { BAC.m = +b.dataset.m; BAC.mode = 'poser'; }
        else if (b.dataset.go) bacPlace();
        sfx('click', 0.15); bacBar();
      });
    }
    el.innerHTML = `<button data-mode="poser" class="${BAC.mode === 'poser' ? 'on' : ''}">🧱 Poser</button><button data-mode="casser" class="${BAC.mode === 'casser' ? 'on' : ''}">⛏️ Casser</button>`
      + BAC_COLORS.map((c, i) => `<button class="sw${i === BAC.c ? ' on' : ''}" data-c="${i}" style="background:#${c.toString(16).padStart(6, '0')}" title="Couleur ${i + 1}"></button>`).join('')
      + BAC_MATS.map((m, i) => `<button data-m="${i}" class="${i === BAC.m ? 'on' : ''}">${m[1]}</button>`).join('')
      + `<button data-go="1" style="background:#3f8a5a">${BAC.mode === 'poser' ? '✅ Poser (E)' : '💥 Casser (E ou K)'}</button><small>${BAC.map.size} / ${BAC_MAX}</small>`;
  }
  function bacTick(dt) {
    if (BAC.saveT > 0) { BAC.saveT -= dt; if (BAC.saveT <= 0) bacStore(); }
    if (!BAC.ghost || worldId !== 'bac_a_sable') return;
    const t = bacTarget(), G = BAC.ghost;
    if (!t || PH.on) { G.g.visible = false; return; }
    G.g.visible = true; G.g.position.set(t.x, BAC.base + t.y + 0.5, t.z);
    const col = BAC.mode === 'casser' ? 0xff4d4d : BAC_COLORS[BAC.c]; G.gm.material.color.setHex(col); G.ln.material.color.setHex(BAC.mode === 'casser' ? 0xff4d4d : 0xffffff);
    G.gm.material.opacity = BAC.mode === 'casser' ? 0.45 : 0.3; G.g.scale.setScalar(BAC.mode === 'casser' ? 1.03 : 1);
  }
  HOOK.key.push(k => {
    if (k === 'y') { phSet(!PH.on); return true; }
    if (worldId !== 'bac_a_sable' || !BAC.meshes) return false;
    if (k === 'e') { if (curInteract) return false; bacPlace(); return true; }
    if (k === 'k') { bacBreak(); return true; }
    return false;
  });
  HOOK.travel.push(() => { if (BAC.saveT > 0) { BAC.saveT = 0; bacStore(); } if (PH.on) phSet(false); });
  PANELS.minijeux_bac = {title: () => '🧱 Île bac à sable', html: () => {
    const n = S.bacasable && Array.isArray(S.bacasable.blocks) ? S.bacasable.blocks.length : 0;
    let h = '<small>Sur l’Île bac à sable, construis ce que tu veux avec des cubes ! Le cube fantôme devant toi montre où il va aller (il s’empile sur les autres cubes). Choisis une <b>couleur</b> (12) et une <b>matière</b> (pierre, bois, verre, lumière) dans la barre en haut.</small>';
    h += '<div class="item"><b>Touches</b><small><b>E</b> : poser un cube (ou casser en mode « Casser ») · <b>K</b> : casser le cube visé · sur mobile, le bouton vert de la barre.</small></div>';
    h += `<div class="item"><b>Tes cubes : ${n} / ${BAC_MAX}</b><small>Tes constructions sont gardées dans ta partie.</small></div>`;
    h += '<div class="row" style="gap:6px;flex-wrap:wrap">' + (worldId === 'bac_a_sable' ? '' : '<button class="btn green" data-act="minijeux_bacgo">Aller sur l’île</button>') + '<button class="btn red" data-act="minijeux_bacclear">Tout casser</button></div>';
    return h;
  }};
  ACTS.minijeux_bacgo = () => { closePanel(); travel('bac_a_sable', 'center', 'Île bac à sable'); };
  ACTS.minijeux_bacclear = b => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sûr ? Clique encore'; return; }
    S.bacasable = {blocks: []}; persist();
    if (worldId === 'bac_a_sable' && BAC.meshes) { for (const c of BAC.cols.values()) { const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); } BAC.cols.clear(); BAC.map.clear(); bacRebuild(); bacBar(); }
    toast('Tous tes cubes ont été cassés', '#ffc933'); renderPanel();
  };
  CMDS['/bacasable'] = () => { if (worldId === 'bac_a_sable') openPanel('minijeux_bac'); else travel('bac_a_sable', 'center', 'Île bac à sable'); };
  CMDS['/bacmur'] = () => {
    if (!isAdm()) return; if (worldId !== 'bac_a_sable' || !BAC.meshes) { log('Va d’abord sur l’Île bac à sable (/bacasable).', '#ff9a8b'); return; }
    let n = 0; for (let x = -5; x <= 5; x++) for (let y = 0; y < 4; y++) { if (BAC.map.size >= BAC_MAX) break; const k = bacKey(x, y, -6); if (!BAC.map.has(k)) { BAC.map.set(k, [x, y, -6, (x + 6 + y) % 12, y % 4]); n++; } }
    for (let x = -5; x <= 5; x++) bacRefreshCol(x, -6); bacRebuild(); bacStore(); bacBar(); log(`Bac à sable : mur de test (${n} cubes).`, '#7ee0a1');
  };

  /* ---------- boucle et démarrage ---------- */
  HOOK.tick.push(dt => {
    regTick(); bacTick(dt);
    fishT -= dt; if (fishT <= 0) { fishT = 30; fishRoll(); if (online && account && (panelOpen === 'minijeux_peche' || Math.random() < 0.05)) lbLoad(); }
  });
  HOOK.start.push(() => { fishRoll(); if (online && account) setTimeout(() => lbLoad(true), 5000); });

  /* ---------- aide, activités, commandes, tutoriel ---------- */
  HELP_EXTRA.push('<div class="item"><b>🚤 Régate</b><small>Prends le bateau pour la Baie des Régates (ou tape /regate) et passe dans les 12 bouées sur l’eau le plus vite possible, à la nage ou sur ta monture (pas en volant). Première arrivée : 2 000 $, nouveau record : 1 000 $. Classement des 6 meilleurs.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🎣 Concours de pêche</b><small>Chaque semaine, ton plus gros poisson compte (/concourspeche). À la fin de la semaine, le top 3 gagne 30 000 $, 20 000 $ ou 10 000 $. Il faut un compte en ligne.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>📷 Mode photo</b><small>Touche Y ou /photo : l’écran se vide, tourne la caméra (flèches ou glisser), zoome (molette, + et −), choisis un filtre et une pose, puis « 📸 Prendre la photo » pour l’enregistrer. Échap pour sortir.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🧱 Île bac à sable</b><small>Prends le bateau ou tape /bacasable : pose des cubes avec E (ils s’empilent), casse-les avec K, choisis 12 couleurs et 4 matières (pierre, bois, verre, lumière). Jusqu’à 1 500 cubes, gardés dans ta partie.</small></div>');
  AIDE_EXTRA.push('🚤 Régate (/regate) : course de 12 bouées sur l’eau, record et classement');
  AIDE_EXTRA.push('🎣 Concours de pêche (/concourspeche) : le plus gros poisson de la semaine, prix pour le top 3');
  AIDE_EXTRA.push('📷 Mode photo (/photo ou touche Y) : cache l’écran, caméra libre, filtres, poses, photo PNG');
  AIDE_EXTRA.push('🧱 Île bac à sable (/bacasable) : construis avec des cubes (E poser, K casser)');
  ACTIVITIES.push(['🚤 Régate', '/regate'], ['🎣 Concours de pêche', '/concourspeche'], ['📷 Mode photo', '/photo'], ['🧱 Bac à sable', '/bacasable']);
  CMD_EXTRA.push(['Régate (course sur l’eau)', '/regate', false], ['Concours de pêche de la semaine', '/concourspeche', false], ['Mode photo', '/photo', false], ['Île bac à sable', '/bacasable', false],
    ['Régate : arrivée forcée', '/regateok', true], ['Concours de pêche : +5 kg', '/pecheok', true], ['Concours de pêche : simuler la fin de semaine', '/pecheprix', true], ['Bac à sable : mur de test', '/bacmur', true]);
  TUTO_EXTRA.push({t: '📷 Photo, régate et bac à sable', d: 'Appuie sur Y pour le mode photo, tape /regate pour la course sur l’eau, /concourspeche pour le concours de pêche de la semaine et /bacasable pour construire avec des cubes.'});
})();
