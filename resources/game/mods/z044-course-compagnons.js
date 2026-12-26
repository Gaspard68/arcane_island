/* ===== Brouillon 044 « Course de compagnons » : ton compagnon court contre 3 autres sur une petite piste, tu l'encourages en tapant ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b044');
  function C() {
    if (!S) return null;
    if (!S.b044 || typeof S.b044 !== 'object' || Array.isArray(S.b044)) S.b044 = {};
    const c = S.b044; ['wins', 'runs', 'paid'].forEach(k => { if (!(c[k] >= 0)) c[k] = 0; });
    return c;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const today = () => { const n = now(); let off = 0; try { off = parisOff(n); } catch (e) { void e; } return Math.floor((n + off) / 864e5); };
  const lvl = () => Math.max(1, (S && S.level) || 1);
  const $id = id => document.getElementById(id);

  const ICO = {loup: '🐺', pieuvre: '🐙', fennec: '🦊', harpie: '🐦', meduse: '🪼', oursguimauve: '🐻', panthere: '🐆', manchot: '🐧', fantome: '👻', perroquet: '🦜', licorne: '🦄', raptor: '🦖', chienmeca: '🤖', dragon: '🐉'};
  const icoOf = pt => { try { return ICO[petSpecies(pt).k] || '🐾'; } catch (e) { return '🐾'; } };
  const LEVELS = {facile: {name: '🟢 Facile', v: 5.2, mult: 1}, moyen: {name: '🟡 Moyen', v: 6.2, mult: 2}, dur: {name: '🔴 Difficile', v: 7.1, mult: 3.5}};
  const LEN = 100, DAILY = 10;
  const prize = (place, mult) => Math.round((150 + lvl() * 25) * mult * [1, 0.4, 0.15, 0][place]);
  const RV_NAMES = ['Éclair', 'Patapouf', 'Fusée', 'Biscotte', 'Tornade', 'Grignote', 'Zigzag', 'Pompon', 'Turbo', 'Caramel'];

  const R = {on: false, sel: null, lvl: 'facile', run: null, msg: ''};
  const petBy = uid => (S.pets || []).find(p => p.uid === uid) || null;
  function selPet() { let pt = petBy(R.sel); if (!pt) { let L = []; try { L = petsCur(); } catch (e) { void e; } pt = L[0] || (S.pets || [])[0] || null; R.sel = pt ? pt.uid : null; } return pt; }

  function start() {
    const pt = selPet(); if (!pt) { toast('Il te faut un compagnon : fais éclore un œuf !', '#ff9a8b'); return; }
    const D = LEVELS[R.lvl], keys = Object.keys(PET_UNI).filter(k => PET_UNI[k][0] !== petSpecies(pt).k);
    const rv = [0, 1, 2].map(i => { const u = keys[Math.floor(Math.random() * keys.length)], k = PET_UNI[u][0]; return {name: RV_NAMES[Math.floor(Math.random() * RV_NAMES.length)], ico: ICO[k] || '🐾', x: 0, v: D.v * (0.9 + Math.random() * 0.18) * (1 + i * 0.02), end: 0}; });
    R.run = {pt: pt.uid, rv, me: {x: 0, boost: 0, nrg: 100, tired: 0, end: 0}, t: -3, done: false, order: []};
    R.msg = ''; R.on = true; sfx('open'); renderPanel();
  }
  function finishRun() {
    const r = R.run; if (!r || r.done) return; r.done = true; R.on = false;
    const all = [{me: true, end: r.me.end || 1e9}].concat(r.rv.map(x => ({me: false, end: x.end || 1e9})));
    all.sort((a, b) => a.end - b.end); const place = all.findIndex(x => x.me), c = C(), D = LEVELS[R.lvl], pt = petBy(r.pt);
    c.runs++; if (place === 0) c.wins++;
    if (c.day !== today()) { c.day = today(); c.paid = 0; }
    let g = 0; if (c.paid < DAILY) { g = prize(place, D.mult); if (g > 0) { c.paid++; S.gold += g; try { refreshHud(true); } catch (e) { void e; } } }
    if (pt && place === 0) { pt.xp = (pt.xp || 0) + Math.round(10 * D.mult); try { petLevelUp(pt); } catch (e) { void e; } }
    const medal = ['🥇 1er', '🥈 2e', '🥉 3e', '4e'][place];
    R.msg = `${medal} ! ${pt ? esc(pt.name) : 'Ton compagnon'} finit ${place === 0 ? 'premier, bravo !' : 'la course.'}${g > 0 ? ` +${fmt(g)} $` : c.paid >= DAILY && place < 3 ? ' (plus de prix aujourd’hui, reviens demain)' : ''}`;
    sfx(place === 0 ? 'level' : place < 3 ? 'coin' : 'error'); save(); try { achCheck(); } catch (e) { void e; } renderPanel();
  }
  setInterval(() => {
    const r = R.run; if (!R.on || !r || r.done) return;
    if (panelOpen !== 'b044') { R.on = false; R.run = null; R.msg = 'Course abandonnée.'; return; }
    const dt = 0.05; r.t += dt;
    if (r.t < 0) { const el = $id('b044cd'); if (el) el.textContent = String(Math.ceil(-r.t)); return; }
    const el = $id('b044cd'); if (el && el.textContent !== 'C’est parti !') el.textContent = 'C’est parti !';
    const pt = petBy(r.pt), m = r.me, base = 4.6 + Math.min(50, (pt && pt.lvl) || 1) * 0.03;
    m.boost = Math.max(0, m.boost - dt * 2.2); m.nrg = Math.min(100, m.nrg + dt * 14); m.tired = Math.max(0, m.tired - dt);
    if (!m.end) { m.x += (base + m.boost) * (m.tired > 0 ? 0.5 : 1) * dt; if (m.x >= LEN) { m.x = LEN; m.end = r.t; } }
    r.rv.forEach(x => { if (x.end) return; x.x += x.v * (0.8 + Math.random() * 0.4) * dt; if (x.x >= LEN) { x.x = LEN; x.end = r.t; } });
    const pc = v => (Math.min(LEN, v) / LEN * 88).toFixed(1) + '%';
    const me = $id('b044me'); if (me) { me.style.left = pc(m.x); me.textContent = (m.tired > 0 ? '🥵' : '') + icoOf(pt || {u: 'origine'}); }
    r.rv.forEach((x, i) => { const e2 = $id('b044r' + i); if (e2) e2.style.left = pc(x.x); });
    const en = $id('b044nrg'); if (en) en.style.width = Math.round(m.nrg) + '%';
    if (m.end && r.rv.every(x => x.end)) finishRun();
    else if (m.end && r.t > m.end + 4) { r.rv.forEach(x => { if (!x.end) x.end = r.t + (LEN - x.x); }); finishRun(); }
  }, 50);
  function cheer() {
    const r = R.run; if (!R.on || !r || r.t < 0 || r.me.end) return; const m = r.me;
    if (m.tired > 0) return;
    m.nrg -= 8; m.boost = Math.min(7, m.boost + 2.4); sfx('click', 0.2);
    if (m.nrg <= 0) { m.nrg = 0; m.tired = 1.6; toast('🥵 Trop vite ! Ton compagnon est essoufflé, tape moins fort', '#ffc933'); }
  }

  PANELS.b044 = {
    title: () => '🏁 Course de compagnons',
    html: () => {
      const c = C(), pt = selPet(), r = R.run;
      if (R.on && r) {
        const lane = (id, ico, name, x, me) => `<div style="position:relative;height:34px;border-bottom:2px dashed #c9bfff;background:${me ? '#fff7d6' : '#f4f1ff'}"><small style="position:absolute;left:4px;top:1px;font-size:10px;opacity:.7">${esc(name)}</small><span id="${id}" style="position:absolute;left:${(x / LEN * 88).toFixed(1)}%;top:6px;font-size:22px;transition:left .05s linear">${ico}</span><span style="position:absolute;right:4px;top:6px;font-size:20px">🏁</span></div>`;
        let h = `<div class="item"><b>⏱️ <span id="b044cd">${r.t < 0 ? Math.ceil(-r.t) : 'C’est parti !'}</span></b><small>Tape vite sur « Allez ! » pour qu’il accélère… mais pas trop, sinon il s’essouffle !</small></div>`;
        h += '<div style="border:2px solid var(--ink);border-radius:10px;overflow:hidden">' + lane('b044me', icoOf(petBy(r.pt) || {u: 'origine'}), (petBy(r.pt) || {}).name || 'Toi', r.me.x, true) + r.rv.map((x, i) => lane('b044r' + i, x.ico, x.name, x.x, false)).join('') + '</div>';
        h += '<div class="item"><small>Énergie</small><div style="height:10px;border-radius:5px;background:#e3e0f5;overflow:hidden"><i id="b044nrg" style="display:block;height:100%;width:100%;background:#3fbf7a"></i></div></div>';
        h += '<button class="btn green" style="width:100%;font-size:22px;min-height:64px" data-act="b044_cheer">📣 Allez !</button>';
        return h;
      }
      let h = `<div class="item"><b>La piste des compagnons</b><small>Ton compagnon court contre 3 autres. Tape sur « Allez ! » pour l’encourager. Plus il a de niveaux, plus il est rapide. Victoires : ${fmt(c.wins)} sur ${fmt(c.runs)} courses · prix aujourd’hui : ${c.day === today() ? c.paid : 0} / ${DAILY}.</small></div>`;
      if (R.msg) h += `<div class="item" style="background:#e8ffe4"><small>${R.msg}</small></div>`;
      if (!pt) return h + '<div class="item"><small>Il te faut un compagnon : fais éclore un œuf !</small></div>';
      h += '<div class="item"><b>Ton coureur</b><div class="row" style="gap:6px;flex-wrap:wrap">' + (S.pets || []).slice(0, 30).map(p => `<button class="btn ${p.uid === pt.uid ? 'green' : 'alt'}" data-act="b044_sel" data-k="${p.uid}">${icoOf(p)} ${esc(p.name)} (niv. ${p.lvl || 1})</button>`).join('') + '</div></div>';
      h += '<div class="item"><b>Difficulté</b><div class="row" style="gap:6px;flex-wrap:wrap">' + Object.entries(LEVELS).map(([k, D]) => `<button class="btn ${R.lvl === k ? 'green' : 'alt'}" data-act="b044_lvl" data-k="${k}">${D.name} · 1er : ${fmt(prize(0, D.mult))} $</button>`).join('') + '</div></div>';
      return h + '<button class="btn green" data-act="b044_go">🏁 Lancer la course</button>';
    }
  };
  ACTS.b044_go = () => start();
  ACTS.b044_cheer = () => cheer();
  ACTS.b044_sel = b => { R.sel = +b.dataset.k; renderPanel(); };
  ACTS.b044_lvl = b => { if (LEVELS[b.dataset.k]) R.lvl = b.dataset.k; renderPanel(); };
  HOOK.start.push(() => { R.on = false; R.run = null; R.msg = ''; R.sel = null; });

  CMDS['/courseanimaux'] = () => openPanel('b044');
  CMDS['/courseanimauxok'] = () => {
    if (!adminOk()) return; if (!R.on || !R.run) { log('Lance d’abord une course (/courseanimaux).', '#ff9a8b'); return; }
    const r = R.run; r.t = Math.max(0, r.t); r.me.x = LEN; r.me.end = r.t; finishRun(); log('🏁 Ton compagnon gagne la course (test).', '#7ee0a1');
  };
  HELP_EXTRA.push('<div class="item"><b>🏁 Course de compagnons</b><small>Tape /courseanimaux : ton compagnon court contre 3 autres. Tape sur « Allez ! » pour qu’il accélère, mais attention à son énergie ! Gagne de l’argent (10 prix par jour) et de l’expérience pour ton compagnon.</small></div>');
  AIDE_EXTRA.push('🏁 Course de compagnons (/courseanimaux) : encourage ton compagnon en tapant pour gagner la course');
  ACT_INFO['/courseanimaux'] = ['jeux', '🏁 Course de compagnons', 'Ton compagnon court contre 3 autres sur une piste. Tape pour l’encourager sans l’essouffler, et gagne des prix.'];
  ACTIVITIES.push(['🏁 Course de compagnons', '/courseanimaux']);
  CMD_EXTRA.push(['Course de compagnons', '/courseanimaux', false]);
  CMD_EXTRA.push(['Course de compagnons : gagner tout de suite (test)', '/courseanimauxok', true]);
})();
