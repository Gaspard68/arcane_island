/* ===== Brouillon 050 « Carnet de santé » : poids, âge, nourriture préférée et souvenirs de chaque compagnon ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b050');
  function C() {
    if (!S) return null;
    if (!S.b050 || typeof S.b050 !== 'object' || Array.isArray(S.b050)) S.b050 = {};
    if (!S.b050.p || typeof S.b050.p !== 'object' || Array.isArray(S.b050.p)) S.b050.p = {};
    return S.b050;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const rer = () => { if (panelOpen === 'b050') { const pb = document.getElementById('panelBody'), sc = pb ? pb.scrollTop : 0; renderPanel(); if (pb) pb.scrollTop = sc; } };
  const day = ms => { const d = new Date(ms); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };
  const petBy = uid => (S.pets || []).find(p => p.uid === uid) || null;
  const withMe = () => { try { return petsCur(); } catch (e) { return []; } };
  /* même liste et même formule que le brouillon 042 « Nourrir » : le plat préféré est le même partout */
  const FOODS = {croquettes: '🦴 Croquettes', viande: '🍖 Viande', poisson: '🐟 Poisson', gateau: '🧁 Petit gâteau'};
  const FAV = pt => ['croquettes', 'viande', 'poisson', 'gateau'][strHash('fav' + pt.uid) % 4];
  const TRAITS = ['😜 Joueur', '😋 Gourmand', '🦁 Courageux', '🙈 Timide et câlin', '🔎 Curieux', '😴 Un peu paresseux', '🃏 Farceur'];
  const trait = pt => TRAITS[strHash('trait' + pt.uid) % TRAITS.length];
  window.trait050 = uid => { const i = strHash('trait' + uid) % TRAITS.length; return [i, __t(TRAITS[i])]; };
  const MILES = [5, 10, 20, 25, 30, 40, 50];

  function rec(pt, fresh) {
    const c = C(); let r = c.p[pt.uid];
    if (!r || typeof r !== 'object') {
      r = c.p[pt.uid] = {born: now(), kills: 0, worlds: [], mem: [], lvl: pt.lvl || 1, boss: [], evo: 0};
      r.mem.push({d: now(), t: fresh ? 'Arrivée dans ta famille 💖' : 'Début du carnet de santé 📒'});
    }
    ['worlds', 'mem', 'boss'].forEach(k => { if (!Array.isArray(r[k])) r[k] = []; });
    if (!(r.kills >= 0)) r.kills = 0;
    return r;
  }
  function memo(r, t) { r.mem.push({d: now(), t: String(t).slice(0, 80)}); if (r.mem.length > 40) r.mem.splice(1, r.mem.length - 40); }
  function weight(pt) {
    let sz = 1; try { const sp = petSpecies(pt); sz = (ENEMIES[sp.k] && ENEMIES[sp.k].size) || 1; } catch (e) { void e; }
    const fed = pt.b042 && +pt.b042.fed > 0 ? Math.min(3, pt.b042.fed * 0.05) : 0;
    return Math.round(((2 + sz * 6) * (1 + (pt.lvl || 1) * 0.02) * (pt.gold ? 1.1 : 1) + fed) * 10) / 10;
  }
  function age(r) { const d = Math.floor((now() - r.born) / 864e5); return d <= 0 ? 'arrivé aujourd’hui' : d === 1 ? '1 jour' : `${fmt(d)} jours`; }

  /* ---------- souvenirs notés tout seuls ---------- */
  let known = null, acc = 0;
  HOOK.tick.push(dt => {
    if (!S || !running) return; acc += dt; if (acc < 2) return; acc = 0;
    const pets = S.pets || []; let ch = false;
    if (known === null) { known = new Set(pets.map(p => p.uid)); pets.forEach(p => rec(p, false)); }
    pets.forEach(pt => {
      const isNew = !known.has(pt.uid); if (isNew) { known.add(pt.uid); rec(pt, true); ch = true; }
      const r = rec(pt, false), L = pt.lvl || 1;
      if (L > r.lvl) { MILES.filter(m => m > r.lvl && m <= L).forEach(m => memo(r, `Passe au niveau ${m} ⭐`)); r.lvl = L; ch = true; }
      const evo = !!(pt.c2evo || (typeof petEvo === 'function' && petEvo(pt))); if (evo && !r.evo) { r.evo = 1; memo(r, 'Devient plus grand et plus fort (évolution) 👑'); ch = true; }
    });
    if (ch) save();
  });
  HOOK.kill.push(e => {
    if (!S || !e || e.tame) return; const L = withMe(); if (!L.length) return;
    const boss = (e.def && (e.def.boss || e.def.miniboss)) || e.sboss, nm = (e.def && e.def.name) || 'un monstre';
    L.forEach(pt => { const r = rec(pt, false); r.kills++; if (boss && !r.boss.includes(nm) && r.boss.length < 60) { r.boss.push(nm); memo(r, `A battu ${nm} avec toi ⚔️`); } });
  });
  HOOK.world.push(() => {
    if (!S || !W || W.interior) return; const L = withMe(); if (!L.length) return; const nm = W.name || worldId;
    L.forEach(pt => { const r = rec(pt, false); if (!r.worlds.includes(nm) && r.worlds.length < 80) { r.worlds.push(nm); if (r.worlds.length > 1) memo(r, `Premier voyage : ${nm} 🗺️`); } });
    save();
  });
  HOOK.start.push(() => { known = null; acc = 1.5; SEL.uid = null; });

  const SEL = {uid: null};
  PANELS.b050 = {
    title: () => '📒 Carnet de santé',
    html: () => {
      const pets = S.pets || [];
      let h = '<div class="item"><b>Le carnet de tes compagnons</b><small>Pour chaque compagnon : son poids, son âge, son plat préféré, son caractère et tous ses souvenirs avec toi.</small></div>';
      if (!pets.length) return h + '<div class="item"><small>Tu n’as pas encore de compagnon : fais éclore un œuf !</small></div>';
      let pt = petBy(SEL.uid); if (!pt) { pt = withMe()[0] || pets[0]; SEL.uid = pt.uid; }
      h += '<div class="row" style="gap:6px;flex-wrap:wrap">' + pets.slice(0, 40).map(p => `<button class="btn ${p.uid === pt.uid ? 'green' : 'alt'}" data-act="b050_sel" data-k="${p.uid}">${esc(p.name)}</button>`).join('') + '</div>';
      const r = rec(pt, false);
      h += `<div class="item"><b>🐾 ${esc(pt.name)}${pt.gold ? ' ✨' : ''} · niveau ${pt.lvl || 1}</b><small>⚖️ Poids : ${weight(pt)} kg<br>🎂 Âge : ${age(r)} (depuis le ${day(r.born)})<br>🍽️ Plat préféré : ${FOODS[FAV(pt)]}<br>💭 Caractère : ${trait(pt)}<br>⚔️ Monstres battus ensemble : ${fmt(r.kills)}<br>🗺️ Mondes visités ensemble : ${fmt(r.worlds.length)}${pt.b042 ? `<br>🍗 Faim ${Math.round(pt.b042.f || 0)} / 100 · 💖 Joie ${Math.round(pt.b042.j || 0)} / 100` : ''}</small></div>`;
      h += '<div class="item"><b>📸 Souvenirs</b><small>' + r.mem.slice().reverse().map(m => `<b>${day(m.d)}</b> · ${esc(m.t)}`).join('<br>') + '</small>';
      h += `<div class="row" style="gap:6px"><input id="b050note" maxlength="60" placeholder="Écris un souvenir…" style="flex:1;min-width:0"><button class="btn" data-act="b050_note" data-k="${pt.uid}">Ajouter</button></div></div>`;
      return h;
    }
  };
  ACTS.b050_sel = b => { SEL.uid = +b.dataset.k; renderPanel(); };
  ACTS.b050_note = b => {
    const pt = petBy(+b.dataset.k), inp = document.getElementById('b050note'); if (!pt || !inp) return;
    const t = inp.value.trim().slice(0, 60); if (!t) return; memo(rec(pt, false), '✏️ ' + t); save(); sfx('click'); rer();
  };

  CMDS['/sante'] = () => openPanel('b050');
  CMDS['/santeok'] = () => {
    if (!adminOk()) return; const pt = withMe()[0] || (S.pets || [])[0]; if (!pt) { log('Pas de compagnon.', '#ff9a8b'); return; }
    const r = rec(pt, false); r.born = now() - 30 * 864e5; memo(r, 'A battu Roi Slime avec toi ⚔️'); memo(r, 'Premier voyage : Île test 🗺️'); save(); rer();
    log(`📒 ${pt.name} a 30 jours et 2 souvenirs de test.`, '#7ee0a1');
  };
  HELP_EXTRA.push('<div class="item"><b>📒 Carnet de santé</b><small>Tape /sante : le poids, l’âge, le plat préféré, le caractère et les souvenirs de chaque compagnon (niveaux, boss battus ensemble, premiers voyages…). Tu peux aussi écrire tes propres souvenirs.</small></div>');
  AIDE_EXTRA.push('📒 Carnet de santé (/sante) : poids, âge, plat préféré et souvenirs de tes compagnons');
  ACT_INFO['/sante'] = ['collection', '📒 Carnet de santé', 'Regarde le poids, l’âge, le plat préféré et tous les souvenirs de chacun de tes compagnons.'];
  ACTIVITIES.push(['📒 Carnet de santé', '/sante']);
  CMD_EXTRA.push(['Carnet de santé des compagnons', '/sante', false]);
  CMD_EXTRA.push(['Carnet : 30 jours et souvenirs de test', '/santeok', true]);
})();
