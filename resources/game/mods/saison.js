/* ===== Module « saison » : passe de saison gratuit (un mois = une saison) et montures qui grandissent ===== */
(() => {
  'use strict';

  /* ---------- outils ---------- */
  SAVE_MAPS.push('saison', 'monturesNiv', 'montEquip');
  const save = () => { try { persist(); } catch (e) { void e; } };
  let dirty = false, dirtyT = 0;
  const later = () => { dirty = true; };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const hud = () => { try { refreshHud(true); } catch (e) { void e; } };
  const rer = name => { if (panelOpen === name) renderPanel(); };
  const bar = (pc, col) => `<div style="height:12px;border-radius:6px;background:#e3e0f5;overflow:hidden;border:2px solid var(--ink)"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, pc))}%;background:${col};transition:width .6s ease"></i></div>`;
  const item = (t, d) => `<div class="item"><b>${t}</b><small>${d}</small></div>`;

  /* =========================================================
     1. PASSE DE SAISON GRATUIT (/saison)
     ========================================================= */
  const TIERS = 50, PER = 100;
  const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const NAMES = ['Saison de l’hiver', 'Saison des glaces', 'Saison du printemps', 'Saison des fleurs', 'Saison des cerisiers', 'Saison de l’été', 'Saison du soleil', 'Saison des vagues', 'Saison de l’automne', 'Saison des citrouilles', 'Saison des feuilles', 'Saison des neiges'];
  const pDate = () => { const n = srvNow(); return new Date(n + parisOff(n)); };
  const curId = () => { const d = pDate(); return d.getUTCFullYear() * 100 + d.getUTCMonth() + 1; };
  const idMonth = id => ((id % 100) + 11) % 12;
  const seasonName = id => NAMES[idMonth(id)];
  const seasonLabel = id => `${seasonName(id)} (${MONTHS[idMonth(id)]} ${Math.floor(id / 100)})`;
  const titleOf = (id, big) => (big ? 'Légende ' : 'Héros ') + seasonName(id).replace(/^Saison /, '');
  function daysLeft() {
    const d = pDate(), end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
    return Math.max(0, Math.ceil((end - d.getTime()) / 864e5));
  }
  function seasonMount(id) {
    const L = Object.keys(MOUNTS).filter(k => MOUNTS[k] && ENEMIES[k] && !k.startsWith('hyb_') && k !== 'dragon_ancien').sort();
    if (!L.length) return null;
    const y = Math.floor(id / 100), m = id % 100;
    return L[(y * 12 + m) % L.length];
  }
  const mountName = t => (MOUNTS[t] && MOUNTS[t].name) || (ENEMIES[t] && ENEMIES[t].name) || t;

  let SID = 0, sidT = 0;
  function SN() {
    if (!S) return null;
    if (!S.saison || typeof S.saison !== 'object' || Array.isArray(S.saison)) S.saison = {};
    const s = S.saison;
    ['got', 'hist', 'titles'].forEach(k => { if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {}; });
    if (typeof s.ps !== 'number' || !isFinite(s.ps)) s.ps = 0;
    if (!SID) SID = curId();
    if (s.id !== SID) {
      if (s.id && (s.ps > 0 || Object.keys(s.got).length)) {
        s.hist[s.id] = {t: tierOf(s.ps), ps: s.ps};
        toast(`🎟️ Nouvelle saison : ${seasonName(SID)} ! Ton passe repart au palier 0 (/saison)`, '#c9bfff');
      }
      s.id = SID; s.ps = 0; s.got = {}; later();
    }
    return s;
  }
  const tierOf = ps => Math.min(TIERS, Math.floor(ps / PER));
  /* 2.241 : pour « le prochain objectif » (module z135) */
  window.saison135 = () => { const s = SN(); return s ? {ps: s.ps, per: PER, tiers: TIERS, days: daysLeft(), name: seasonName(SID)} : null; };
  const bestTier = () => { const s = SN(); if (!s) return 0; return Math.max(tierOf(s.ps), ...Object.values(s.hist).map(h => (h && h.t) || 0)); };

  function addPs(n, why) {
    const s = SN(); if (!s || !(n > 0)) return;
    const t0 = tierOf(s.ps); s.ps = Math.min(TIERS * PER, s.ps + Math.round(n)); const t1 = tierOf(s.ps);
    if (t1 > t0) {
      toast(`🎟️ Passe de saison : palier ${t1} atteint ! Récupère ta récompense (/saison)`, '#ffd84a'); sfx('level');
      try { achCheck(); } catch (e) { void e; }
      save(); rer('saison');
    } else later();
    void why;
  }

  /* ---------- récompenses ---------- */
  const goldFor = t => Math.round((500 + 60 * (S.level || 1)) * (1 + t / 10) / 10) * 10;
  function gemList() { try { return GIFT_KINDS.gem ? GIFT_KINDS.gem.list() : []; } catch (e) { return []; } }
  function reward(t) {
    const id = SN().id;
    if (t === TIERS) {
      const mt = seasonMount(id);
      return {ico: '🏆', txt: `${mt ? mountName(mt) + ' doré (monture exclusive)' : 'Grand trésor'} + titre « ${titleOf(id, true)} »`, give: () => {
        if (mt) { if (addMount(mt, true) < 0) { toast('Tes boîtes de l’écurie sont pleines : libère une place (B) puis reviens', '#ff9a8b'); sfx('error'); return false; } }
        else S.gold += goldFor(t) * 10;
        giveTitle(titleOf(id, true)); return true;
      }};
    }
    if (t === 25) return {ico: '🏅', txt: `Titre « ${titleOf(id, false)} » + ${fmt(goldFor(t))} $`, give: () => { giveTitle(titleOf(id, false)); S.gold += goldFor(t); return true; }};
    if (t % 10 === 0) {
      const gold = t >= 30;
      return {ico: gold ? '✨' : '🥚', txt: gold ? 'Œuf doré de compagnon' : 'Œuf de compagnon', give: () => {
        if (S.eggs && S.eggs.length >= 9) { toast('Tu as déjà 9 œufs : fais-en éclore avant de récupérer celui-ci', '#ff9a8b'); sfx('error'); return false; }
        eggGive((W && W.uni) || 'origine', gold); return true;
      }};
    }
    if (t % 5 === 0) {
      if (GIFT_KINDS.card) return {ico: '🃏', txt: 'Paquet de 5 cartes à collectionner', give: () => {
        const L = GIFT_KINDS.card.list(); if (!L.length) { S.gold += goldFor(t) * 2; return true; }
        for (let i = 0; i < 5; i++) GIFT_KINDS.card.give(L[Math.floor(Math.random() * L.length)][0], 1);
        return true;
      }};
      return {ico: '💰', txt: `${fmt(goldFor(t) * 2)} $`, give: () => { S.gold += goldFor(t) * 2; return true; }};
    }
    if (t % 3 === 0) {
      const G = gemList();
      if (G.length) { const g = G[t % G.length], n = 1 + Math.floor(t / 20); return {ico: '💎', txt: `${n} × ${g[1]}`, give: () => { GIFT_KINDS.gem.give(g[0], n); return true; }}; }
    }
    if (t % 2 === 0) {
      const p = 2 + Math.floor(t / 10), m = 1 + Math.floor(t / 15);
      return {ico: '🧪', txt: `${p} potions de vie + ${m} potion${m > 1 ? 's' : ''} de mana`, give: () => { S.inv.potion = (S.inv.potion || 0) + p; S.inv.mpotion = (S.inv.mpotion || 0) + m; return true; }};
    }
    return {ico: '💰', txt: `${fmt(goldFor(t))} $`, give: () => { S.gold += goldFor(t); return true; }};
  }
  function giveTitle(t) { const s = SN(); s.titles[t] = 1; S.title = t; }
  function claim(t, quiet) {
    const s = SN(); if (!s || s.got[t] || t > tierOf(s.ps) || t < 1) return false;
    const r = reward(t); let ok = false;
    try { ok = r.give() !== false; } catch (e) { console.warn(e); ok = false; }
    if (!ok) return false;
    s.got[t] = 1;
    if (!quiet) { toast(`🎟️ ${__t('Palier')} ${t} : ${r.txt} !`, '#7ee0a1'); sfx(t === TIERS ? 'chest' : 'coin'); }
    return true;
  }
  function claimable() { const s = SN(); const out = []; for (let t = 1; t <= tierOf(s.ps); t++) if (!s.got[t]) out.push(t); return out; }

  PANELS.saison = {
    title: () => '🎟️ Passe de saison',
    html: () => {
      const s = SN(); if (!s) return '';
      const tr = tierOf(s.ps), inT = s.ps - tr * PER, C = claimable(), mt = seasonMount(s.id);
      let h = `<div class="item"><b>${esc(seasonLabel(s.id))}</b><small>Passe GRATUIT : gagne des points de saison (PS) en jouant. Monstre +2 (doré, élite, boss : plus), poisson +5, filon miné +3, coffre au trésor +10, niveau gagné +20, défi du jour réussi +50. Encore ${daysLeft()} jour${daysLeft() > 1 ? 's' : ''} avant la nouvelle saison.</small>`;
      h += `<div class="row" style="gap:8px;align-items:center;margin:6px 0"><b>${__t('Palier')} ${tr} / ${TIERS}</b><small>${fmt(s.ps)} PS au total</small></div>`;
      h += tr >= TIERS ? bar(100, '#ffd84a') + '<small>Passe terminé, bravo !</small>' : bar(inT, '#7b6cff') + `<small>${inT} / ${PER} PS pour le palier ${tr + 1}</small>`;
      if (mt) h += `<small>🏆 Palier 50 : <b>${esc(mountName(mt))} doré</b>, la monture exclusive de ce mois !</small>`;
      h += `<div class="row" style="gap:6px;margin-top:6px"><button class="btn green" data-act="saison_all" ${C.length ? '' : 'disabled'}>Tout récupérer (${C.length})</button></div></div>`;
      const row = t => {
        const r = reward(t), got = !!s.got[t], can = !got && t <= tr;
        const st = got ? '<b style="color:#2e9e5b">✓</b>' : can ? `<button class="btn green" style="padding:3px 10px" data-act="saison_claim" data-k="${t}">Récupérer</button>` : '<span>🔒</span>';
        return `<div class="item" style="display:flex;flex-direction:row;gap:8px;align-items:center;padding:6px 10px;opacity:${got ? 0.6 : can ? 1 : 0.75};${t === 25 || t === TIERS ? 'border-color:#d98a00' : ''}"><span style="font-size:22px">${r.ico}</span><div style="flex:1"><b>${__t('Palier')} ${t}</b> <small>${esc(r.txt)}</small></div>${st}</div>`;
      };
      /* liste 8 : par groupes de 10 paliers ; seul celui où tu es est ouvert */
      const now = Math.min(TIERS, C.length ? C[0] : tr + 1);
      for (let a = 1; a <= TIERS; a += 10) {
        const L = []; for (let t = a; t <= Math.min(TIERS, a + 9); t++) L.push(t);
        const got = L.filter(t => s.got[t]).length, can = L.filter(t => !s.got[t] && t <= tr).length;
        h += K2.fold('saison:' + a, `${__t('Paliers')} ${a} – ${L[L.length - 1]} · ${got === L.length ? '✅' : got + ' / ' + L.length}${can ? ' · 🎁 ' + can : ''}`, `<div class="bgrid" style="grid-template-columns:1fr;gap:6px">${L.map(row).join('')}</div>`, L.includes(now));
      }
      const T = Object.keys(s.titles);
      if (T.length) h += `<div class="item"><b>🏅 Titres de saison</b><div class="row" style="gap:6px;flex-wrap:wrap">` + T.map(x => `<button class="btn ${S.title === x ? '' : 'alt'}" style="padding:4px 10px" data-act="saison_title" data-t="${esc(x)}">${esc(x)}</button>`).join('') + '</div></div>';
      const H = Object.keys(s.hist).sort().reverse();
      if (H.length) h += item('📜 Saisons passées', H.map(k => `${esc(seasonLabel(+k))} : palier ${s.hist[k].t}`).join('<br>'));
      return h;
    }
  };
  ACTS.saison_claim = b => { if (claim(+b.dataset.k)) { hud(); save(); } renderPanel(); };
  ACTS.saison_all = () => {
    let n = 0; claimable().forEach(t => { if (claim(t, true)) n++; });
    if (n) { toast(`🎟️ ${n} récompense${n > 1 ? 's' : ''} du passe récupérée${n > 1 ? 's' : ''} !`, '#7ee0a1'); sfx('chest'); hud(); save(); }
    renderPanel();
  };
  ACTS.saison_title = b => { S.title = b.dataset.t || ''; save(); renderPanel(); toast('Ton titre : ' + S.title, '#c9bfff'); };

  function openSaison() { if (!S) return; SN(); openPanel('saison'); }
  /* /saison sans mot = le passe ; /saison printemps|ete|automne|hiver|auto = la météo, comme avant */
  CMDS['/saison'] = CMDS['/saisons'] = rest => {
    const k = norm(rest || '').split(' ')[0];
    if (!k || k === 'passe') { openSaison(); return; }
    if (k === 'meteo') { openPanel('meteo'); return; }
    if (k === 'auto' || k === 'automatique') setSeason(null);
    else {
      const f = SEASONS.find(x => norm(x[0]) === k || norm(x[2]) === k || norm(x[0]).startsWith(k));
      if (!f) { log('Saisons : printemps, ete, automne, hiver, auto (ou /saison tout court pour le passe de saison)', '#ff9a8b'); return; }
      setSeason(f[0]);
    }
    if (panelOpen === 'cmds' || panelOpen === 'meteo') renderPanel();
  };
  CMDS['/passe'] = CMDS['/passedesaison'] = () => openSaison();
  CMDS['/saisonplus'] = () => { if (!adminOk()) return; addPs(1000, 'admin'); save(); log('Admin : +1 000 points de saison.', '#c9bfff'); openSaison(); };

  /* ---------- gains de points ---------- */
  HOOK.kill.push(e => {
    if (!S || !e) return;
    let n = 2;
    if (e.gold != null) n += 6;
    if (e.elite) n += 5;
    if (e.def && e.def.miniboss) n += 10;
    if ((e.def && e.def.boss) || e.sboss) n += 25;
    addPs(n, 'monstre');
  });
  HOOK.fish.push(() => { addPs(5, 'poisson'); });
  HOOK.ore.push(() => { addPs(3, 'filon'); return 1; });

  let pollT = 0;
  function poll() {
    const s = SN(); if (!s) return;
    if (typeof s.lv !== 'number') s.lv = S.level || 1;
    if ((S.level || 1) > s.lv) { addPs(20 * Math.min(10, S.level - s.lv), 'niveau'); s.lv = S.level; later(); }
    else if ((S.level || 1) < s.lv) s.lv = S.level || 1;
    const trs = (S.stats && S.stats.treasure) || 0;
    if (typeof s.tr !== 'number' || trs < s.tr) s.tr = trs;
    if (trs > s.tr) { addPs(10 * Math.min(5, trs - s.tr), 'trésor'); s.tr = trs; later(); }
    const D = S.daily;
    if (D && Array.isArray(D.list)) {
      const n = D.list.filter(c => c && c.done).length;
      if (!s.dd || s.dd.day !== D.day) s.dd = {day: D.day, n};
      else if (n > s.dd.n) { addPs(50 * (n - s.dd.n), 'défi'); s.dd.n = n; later(); }
    }
  }

  /* =========================================================
     2. MONTURES QUI GRANDISSENT (/montures)
     ========================================================= */
  const MAXN = 30;
  const need = n => 100 + 40 * n;
  const EQ = {
    selle_cuir: {slot: 'selle', name: 'Selle de cuir', ico: '🟫', price: 5000, spd: 0.05, dmg: 0, col: 0x8a5a2b, d: '+5 % de vitesse'},
    selle_or: {slot: 'selle', name: 'Selle dorée', ico: '🟨', price: 40000, spd: 0.10, dmg: 0, col: 0xffc933, d: '+10 % de vitesse'},
    selle_dragon: {slot: 'selle', name: 'Selle de dragon', ico: '🟥', price: 200000, spd: 0.15, dmg: 0.10, col: 0xc0283a, d: '+15 % de vitesse et +10 % de dégâts'},
    armure_cuir: {slot: 'armure', name: 'Armure de cuir', ico: '🛡️', price: 8000, def: 0.10, col: 0x6b4426, d: '−10 % de dégâts reçus'},
    armure_ecailles: {slot: 'armure', name: 'Armure d’écailles', ico: '🐲', price: 60000, def: 0.20, col: 0x2f9e7a, d: '−20 % de dégâts reçus'},
    armure_etoile: {slot: 'armure', name: 'Armure d’étoile', ico: '⭐', price: 150000, def: 0.30, col: 0xbfd8ff, d: '−30 % de dégâts reçus'}
  };
  function MN() { if (!S) return null; if (!S.monturesNiv || typeof S.monturesNiv !== 'object' || Array.isArray(S.monturesNiv)) S.monturesNiv = {}; return S.monturesNiv; }
  function ME() { if (!S) return null; if (!S.montEquip || typeof S.montEquip !== 'object' || Array.isArray(S.montEquip)) S.montEquip = {}; return S.montEquip; }
  function rec(uid) {
    const M = MN(); if (!M || uid == null) return null;
    let r = M[uid]; if (!r || typeof r !== 'object') r = M[uid] = {xp: 0, niv: 1, selle: '', armure: ''};
    if (!(r.niv >= 1)) r.niv = 1; if (!(r.xp >= 0)) r.xp = 0;
    if (r.selle && !EQ[r.selle]) r.selle = ''; if (r.armure && !EQ[r.armure]) r.armure = '';
    return r;
  }
  const mName = m => (m && m.name) || ((MOUNTS[m.type] && MOUNTS[m.type].name) || (ENEMIES[m.type] && ENEMIES[m.type].name) || m.type) + (m.gold ? ' doré' : '');
  function ridingRec() {
    if (!S || !player || !player.riding || !mountObj) return null;
    const m = findMount(S.selMount); if (!m) return null;
    return rec(m.uid);
  }
  window.nxMountRec = uid => rec(uid);
  window.nxMountXp = (uid, n) => mountXp(n, uid); /* l'hôtel des montures (z185) */
  function mountXp(n, uid) {
    if (!(n > 0)) return; const m = findMount(uid == null ? S.selMount : uid); if (!m) return; const r = rec(m.uid);
    if (r.niv >= MAXN) return;
    r.xp += n; let up = false;
    while (r.niv < MAXN && r.xp >= need(r.niv)) { r.xp -= need(r.niv); r.niv++; up = true; }
    if (r.niv >= MAXN) r.xp = 0;
    if (up) { toast(`🐴 ${mName(m)} passe au niveau ${r.niv} !`, '#ffd84a'); sfx('level'); try { achCheck(); } catch (e) { void e; } save(); rer('montures'); }
    else later();
  }

  HOOK.speed.push(() => { const r = ridingRec(); if (!r) return 1; return 1 + 0.01 * r.niv + (r.selle ? EQ[r.selle].spd : 0); });
  HOOK.hit.push(() => { const r = ridingRec(); if (!r) return 1; return 1 + 0.01 * r.niv + (r.selle ? EQ[r.selle].dmg : 0); });
  HOOK.hurt.push(() => { const r = ridingRec(); if (!r || !r.armure) return 1; return 1 - EQ[r.armure].def; });
  HOOK.kill.push(e => {
    if (!S || !player.riding || !mountObj || !e) return;
    mountXp((e.def && (e.def.boss || e.def.miniboss)) || e.sboss ? 40 : 10);
  });

  /* ---------- selle et armure visibles sur la monture ---------- */
  const VIS = {obj: null, key: '', g: null};
  function clearVis() { if (VIS.g && VIS.g.parent) VIS.g.parent.remove(VIS.g); VIS.g = null; }
  function buildVis(r) {
    clearVis();
    if (!mountObj || !mountObj.g || !r || (!r.selle && !r.armure)) return;
    /* 2.169 : tout est mesuré sur la monture elle-même (sa taille, la hauteur de son dos, le sens de son corps) */
    const g = mountObj.g, sc = g.scale.y || 1, G = new THREE.Group();
    G.userData.saison = true; G.scale.setScalar(1 / sc);
    const own = []; g.traverse(o => { if (o.isMesh) own.push(o); });
    const rot = g.rotation.y; g.rotation.y = 0; g.updateMatrixWorld(true);
    const box = new THREE.Box3(); own.forEach(o => box.expandByObject(o));
    const gp = new THREE.Vector3(); g.getWorldPosition(gp);
    const hit = new THREE.Raycaster(new THREE.Vector3(gp.x, gp.y + 20, gp.z), new THREE.Vector3(0, -1, 0)).intersectObjects(own, false)[0];
    g.rotation.y = rot; g.updateMatrixWorld(true);
    const pb = new THREE.Box3().setFromObject(P.g), riderY = isFinite(pb.min.y) ? pb.min.y : gp.y + 1;
    const backY = hit ? Math.min(hit.point.y, riderY) : riderY - 0.3;
    const sx = isFinite(box.min.x) ? box.max.x - box.min.x : 1, sz = isFinite(box.min.z) ? box.max.z - box.min.z : 1;
    const longX = sx > sz, L = Math.min(1.6, Math.max(sx, sz)), Wd = Math.min(1.1, Math.min(sx, sz));
    /* une boîte orientée dans le sens du corps : l = le long du corps, w = en travers */
    const tag = (l, h, w, c, y, along = 0, across = 0) => { const o = longX ? B(l, h, w, c) : B(w, h, l, c); o.position.set(longX ? along : across, y - gp.y, longX ? across : along); o.userData.saison = true; G.add(o); return o; };
    if (r.selle) {
      const c = EQ[r.selle].col, st = 0x333333;
      tag(L * 0.5, 0.06, Wd * 1.05, 0x2a2440, backY + 0.03);
      tag(L * 0.5, Math.min(0.3, Math.max(0.06, backY - (gp.y + 0.1))), 0.04, 0x2a2440, backY - 0.12, 0, Wd * 0.53);
      tag(L * 0.5, Math.min(0.3, Math.max(0.06, backY - (gp.y + 0.1))), 0.04, 0x2a2440, backY - 0.12, 0, -Wd * 0.53);
      tag(0.6, 0.12, 0.55, c, riderY - 0.04);
      tag(0.12, 0.22, 0.56, c, riderY + 0.08, -0.32);
      tag(0.1, 0.2, 0.4, c, riderY + 0.06, 0.3);
      tag(0.05, Math.max(0.1, riderY - backY), 0.05, st, (riderY + backY) / 2, 0, 0.3);
      tag(0.05, Math.max(0.1, riderY - backY), 0.05, st, (riderY + backY) / 2, 0, -0.3);
      if (r.selle === 'selle_dragon') tag(0.08, 0.3, 0.08, 0xffe9a8, riderY + 0.3, 0.3);
    }
    if (r.armure) {
      const c = EQ[r.armure].col, hY = Math.max(gp.y + 0.15, backY - 0.3);
      tag(L * 0.7, 0.05, Wd * 0.9, c, backY + 0.01);
      [-1, 1].forEach(sd => { tag(L * 0.6, 0.38, 0.05, c, hY, 0, sd * Wd * 0.5); tag(L * 0.6, 0.05, 0.08, 0xffe08a, hY - 0.19, 0, sd * Wd * 0.5); });
      if (r.armure === 'armure_etoile') { const s = glowSprite(0xbfd8ff, 0.6); s.userData.saison = true; s.position.set(0, backY + 0.2 - gp.y, 0); G.add(s); }
    }
    g.add(G); VIS.g = G;
  }
  function visTick() {
    const r = ridingRec(), key = r ? (r.selle || '-') + '|' + (r.armure || '-') : '';
    const obj = player && player.riding ? mountObj : null;
    if (obj !== VIS.obj || key !== VIS.key || (VIS.g && obj && VIS.g.parent !== obj.g)) {
      VIS.obj = obj; VIS.key = key;
      try { if (obj && r) buildVis(r); else clearVis(); } catch (e) { console.warn('saison vis', e); clearVis(); }
    }
  }

  /* ---------- tick ---------- */
  let last = null, distAcc = 0;
  HOOK.tick.push(dt => {
    if (!S) return;
    sidT -= dt; if (sidT <= 0) { sidT = 5; SID = curId(); SN(); }
    pollT -= dt; if (pollT <= 0) { pollT = 1; poll(); }
    if (player && player.riding && mountObj && player.pos) {
      if (last) {
        const d = Math.hypot(player.pos.x - last.x, player.pos.z - last.z);
        if (d < 6) { distAcc += d; if (distAcc >= 5) { const n = Math.floor(distAcc); distAcc -= n; mountXp(n); } }
      }
      last = {x: player.pos.x, z: player.pos.z};
    } else last = null;
    visTick();
    if (dirty) { dirtyT -= dt; if (dirtyT <= 0) { dirtyT = 10; dirty = false; save(); } }
  });
  HOOK.start.push(() => { SID = curId(); SN(); poll(); VIS.obj = null; VIS.key = ''; });

  /* ---------- panneau ---------- */
  PANELS.montures = {
    title: () => '🐴 Montures qui grandissent',
    html: () => {
      if (!S) return '';
      const E = ME(), L = allMounts();
      let h = item('Comment ça marche', `Ta monture gagne de l’XP quand tu la montes : en te déplaçant et en battant des monstres. Chaque niveau (max ${MAXN}) donne +1 % de vitesse et +1 % de dégâts quand tu la montes. Achète des selles et des armures et équipe-les sur tes montures !`);
      h += '<div class="item"><b>🛒 Sellerie</b><div class="bgrid">';
      Object.entries(EQ).forEach(([k, q]) => {
        h += `<div class="item"><b>${q.ico} ${esc(q.name)}</b><small>${q.d} · en stock : ${E[k] || 0}</small><button class="btn ${S.gold >= q.price ? 'green' : 'alt'}" data-act="montures_buy" data-k="${k}">Acheter ${fmt(q.price)} $</button></div>`;
      });
      h += '</div></div>';
      if (!L.length) return h + item('Aucune monture', 'Apprivoise une monture puis reviens ici.');
      L.forEach(({m}) => {
        const r = rec(m.uid), sel = m.uid === S.selMount, pc = r.niv >= MAXN ? 100 : r.xp / need(r.niv) * 100;
        h += `<div class="item" style="${sel ? 'border-color:#7b6cff' : ''}"><b>${sel ? '⭐ ' : ''}${esc(mName(m))} · Nv ${r.niv}${r.niv >= MAXN ? ' (max)' : ''}</b>`;
        h += bar(pc, r.niv >= MAXN ? '#ffd84a' : '#7ee0a1') + `<small>${r.niv >= MAXN ? 'Niveau maximum !' : `${Math.floor(r.xp)} / ${need(r.niv)} XP`} · bonus : +${r.niv} % vitesse et dégâts</small>`;
        ['selle', 'armure'].forEach(slot => {
          const cur = r[slot];
          h += `<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-top:4px"><small>${slot === 'selle' ? 'Selle' : 'Armure'} : <b>${cur ? esc(EQ[cur].name) : 'aucune'}</b></small>`;
          Object.entries(EQ).filter(([, q]) => q.slot === slot).forEach(([k, q]) => {
            if (k !== cur && (E[k] || 0) > 0) h += `<button class="btn alt" style="padding:3px 8px" data-act="montures_eq" data-u="${m.uid}" data-s="${slot}" data-k="${k}">${q.ico} ${esc(q.name)}</button>`;
          });
          if (cur) h += `<button class="btn red" style="padding:3px 8px" data-act="montures_eq" data-u="${m.uid}" data-s="${slot}" data-k="">Retirer</button>`;
          h += '</div>';
        });
        h += '</div>';
      });
      return h;
    }
  };
  ACTS.montures_buy = b => {
    const k = b.dataset.k, q = EQ[k]; if (!q) return;
    if (S.gold < q.price) { toast(`Il te faut ${fmt(q.price)} $ pour ${q.name}`, '#ff9a8b'); sfx('error'); return; }
    S.gold -= q.price; const E = ME(); E[k] = (E[k] || 0) + 1;
    toast(`${q.ico} ${q.name} achetée ! Équipe-la sur une monture.`, '#7ee0a1'); sfx('coin'); hud(); save(); renderPanel();
  };
  ACTS.montures_eq = b => {
    const uid = +b.dataset.u, slot = b.dataset.s, k = b.dataset.k || '', E = ME();
    if (slot !== 'selle' && slot !== 'armure') return;
    const m = findMount(uid); if (!m) return; const r = rec(uid);
    if (k && (!EQ[k] || EQ[k].slot !== slot || !((E[k] || 0) > 0))) return;
    if (r[slot]) E[r[slot]] = (E[r[slot]] || 0) + 1;
    if (k) E[k]--;
    r[slot] = k; sfx('item'); save(); renderPanel();
  };
  CMDS['/montures'] = CMDS['/monturesniveau'] = () => { if (S) openPanel('montures'); };
  CMDS['/montureniv30'] = () => {
    if (!adminOk()) return; const m = findMount(S.selMount); if (!m) { log('Choisis d’abord une monture à l’écurie (B).', '#ff9a8b'); return; }
    const r = rec(m.uid); r.niv = MAXN; r.xp = 0; save(); toast(`🐴 ${mName(m)} passe au niveau ${MAXN} !`, '#ffd84a'); sfx('level');
    try { achCheck(); } catch (e) { void e; } openPanel('montures');
  };

  /* =========================================================
     Aide, activités, commandes, succès, cadeaux
     ========================================================= */
  ACT_INFO['/saison'] = ['collection', '🎟️ Passe de saison', 'Un passe GRATUIT chaque mois : gagne des points en jouant (monstres, pêche, mine, défis) et récupère 50 paliers de récompenses, jusqu’à une monture dorée exclusive !'];
  ACT_INFO['/montures'] = ['aventure', '🐴 Montures qui grandissent', 'Tes montures gagnent des niveaux quand tu les montes. Achète-leur des selles et des armures pour aller plus vite et prendre moins de dégâts.'];
  ACTIVITIES.push(['🎟️ Passe de saison', '/saison'], ['🐴 Montures (niveaux)', '/montures']);
  HELP_EXTRA.push(item('🎟️ Passe de saison', 'Chaque mois est une nouvelle saison avec un passe GRATUIT de 50 paliers (100 points par palier). Gagne des points en battant des monstres, en pêchant, en minant, en gagnant des niveaux et en réussissant les défis du jour. Récompenses : argent, potions, gemmes, œufs, cartes, un titre au palier 25 et une monture dorée exclusive au palier 50 ! (/saison)'));
  HELP_EXTRA.push(item('🐴 Montures qui grandissent', 'Ta monture gagne de l’XP quand tu te déplaces dessus et quand tu bats des monstres en la montant. Jusqu’au niveau 30 : +1 % de vitesse et de dégâts par niveau. Achète des selles (vitesse) et des armures (moins de dégâts reçus) et vois-les sur ta monture ! (/montures)'));
  AIDE_EXTRA.push('🎟️ Passe de saison (/saison) : un passe gratuit par mois, 50 paliers de récompenses');
  AIDE_EXTRA.push('🐴 Montures (/montures) : tes montures montent de niveau, équipe-les de selles et d’armures');
  CMD_EXTRA.push(['Passe de saison', '/saison', false], ['Montures qui grandissent', '/montures', false]);
  CMD_EXTRA.push(['Passe de saison : +1 000 PS', '/saisonplus', true], ['Monture actuelle niveau 30', '/montureniv30', true]);
  TUTO_EXTRA.push({t: '🎟️ Passe de saison', d: 'Chaque mois, un passe de saison gratuit ! Joue pour gagner des points et récupère tes récompenses avec /saison. Tes montures grandissent aussi quand tu les montes (/montures).'});
  ACH.push({id: 'saison_palier', name: 'Passe de saison', what: 'meilleur palier atteint dans une saison', t: [10, 25, 50], title: 'Champion des Saisons', get: () => bestTier()});
  ACH.push({id: 'monture_niv', name: 'Monture de légende', what: 'niveau de ta meilleure monture', t: [10, 20, 30], title: 'Grand Cavalier', get: () => Math.max(0, ...Object.values(MN() || {}).map(r => (r && r.niv) || 0))});
  GIFT_KINDS.saisonps = {label: '🎟️ Points de saison (par 100)', max: 50, list: () => [['ps', '100 points de saison']], name: () => '🎟️ 100 points de saison', give: (k, n) => { addPs(n * 100, 'cadeau'); }};
})();
