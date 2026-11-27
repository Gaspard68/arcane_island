/* ===== Brouillon 080 « Autographes » : quand tu parles à un PNJ qui a un nom (touche E), il signe ton carnet (/autographes) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b080');
  function A() {
    if (!S) return null;
    if (!S.b080 || typeof S.b080 !== 'object' || Array.isArray(S.b080)) S.b080 = {};
    const a = S.b080;
    ['sig', 'seen', 'rw', 'titles'].forEach(k => { if (!a[k] || typeof a[k] !== 'object' || Array.isArray(a[k])) a[k] = {}; });
    return a;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const hud = () => { try { refreshHud(true); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const lv = () => Math.max(1, (S && S.level) || 1);
  const rer = () => { if (panelOpen === 'b080') renderPanel(); };
  const STEP = 10, STEP_RW = () => 2500 + lv() * 25, BIG = 50;
  const FONTS = ['"Brush Script MT", cursive', '"Segoe Script", cursive', '"Comic Sans MS", cursive', 'cursive'];
  const INKS = ['#1d2340', '#2f5fa8', '#7b3fbf', '#c0392b', '#2f7a3a'];

  /* nom propre d'un PNJ : sans balises, sans émojis, sans ce qui suit « — » */
  function clean(name) {
    let s = String(name == null ? '' : name).replace(/<[^>]*>/g, '').split(' — ')[0];
    s = s.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();
    return s.length >= 2 && s.length <= 40 ? s : '';
  }
  const keyOf = s => norm(s).replace(/[^a-z0-9 ]/g, '').trim().replace(/ /g, '_').slice(0, 40);

  function sign(name) {
    const a = A(); if (!a) return; const nm = clean(name), k = nm && keyOf(nm); if (!k || a.sig[k]) return;
    a.sig[k] = {n: nm, w: worldId, t: Date.now()}; a.seen[k] = nm;
    sfx('item'); toast(`✍️ ${nm} a signé ton carnet d’autographes !`, '#c9bfff');
    const n = Object.keys(a.sig).length;
    if (n % STEP === 0 && !a.rw['s' + n]) { a.rw['s' + n] = 1; S.gold += STEP_RW(); sfx('level'); toast(`✍️ ${n} autographes ! +${fmt(STEP_RW())} $`, '#ffd84a'); hud(); }
    if (n >= BIG && !a.titles['Ami de tout le monde']) { a.titles['Ami de tout le monde'] = 1; if (!S.title) S.title = 'Ami de tout le monde'; toast('✍️ 50 autographes : titre « Ami de tout le monde » !', '#ffd84a'); }
    save(); rer(); try { achCheck(); } catch (e) { void e; }
  }

  /* ---------- chaque PNJ créé par makeNPC signe la première fois qu'on lui parle (son action ne change pas) ---------- */
  if (typeof makeNPC === 'function') {
    const orig = makeNPC;
    makeNPC = function (x, z, colors, name, action, label) {
      const nm = clean(name);
      if (nm && S) { const a = A(), k = keyOf(nm); if (k && !a.seen[k]) a.seen[k] = nm; }
      const act = nm ? function () { try { sign(nm); } catch (e) { void e; } return typeof action === 'function' ? action.apply(this, arguments) : undefined; } : action;
      return orig.call(this, x, z, colors, name, act, label);
    };
  }

  /* ---------- le carnet ---------- */
  function sigHtml(k, s) {
    const h = strHash(k), f = FONTS[h % FONTS.length], ink = INKS[(h >> 3) % INKS.length], rot = (h % 11) - 5, w = WORLDS[s.w];
    return `<div style="width:150px;min-height:74px;border-bottom:2px dashed #c9a26a;padding:6px 4px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center"><span style="font-family:${f};font-size:20px;color:${ink};transform:rotate(${rot}deg);line-height:1.1">${esc(s.n)}</span><small style="font-size:9px;opacity:.7">${esc(w ? w.name : '')}</small></div>`;
  }
  PANELS.b080 = {
    title: () => '✍️ Carnet d’autographes',
    html: () => {
      const a = A(), K = Object.keys(a.sig), seen = Object.keys(a.seen), miss = seen.filter(k => !a.sig[k]);
      const next = (Math.floor(K.length / STEP) + 1) * STEP;
      let h = `<div class="item"><b>Autographes : ${K.length}${seen.length ? ` · PNJ rencontrés : ${seen.length}` : ''}</b><small>Parle à un personnage qui a un nom (approche-toi et appuie sur E) : il signe ton carnet la première fois. Tous les ${STEP} autographes : ${fmt(STEP_RW())} $ (prochain à ${next}). À ${BIG} : le titre « Ami de tout le monde ».</small></div>`;
      h += `<div class="item" style="background:#fffaf0;border-color:#c9a26a"><b>📒 Mon carnet</b><div class="row" style="gap:4px;flex-wrap:wrap;justify-content:center">${K.length ? K.sort((x, y) => (a.sig[x].t || 0) - (a.sig[y].t || 0)).map(k => sigHtml(k, a.sig[k])).join('') : '<small>Pas encore de signature. Va parler aux habitants des îles !</small>'}</div></div>`;
      if (miss.length) h += `<div class="item"><b>👀 Vus, mais pas encore signés (${miss.length})</b><small>${miss.slice(0, 40).map(k => esc(a.seen[k])).join(' · ')}${miss.length > 40 ? ' …' : ''}</small></div>`;
      return h;
    }
  };
  CMDS['/autographes'] = () => openPanel('b080');
  CMDS['/autographesok'] = () => { if (!adminOk()) return; const a = A(); let n = 0; Object.keys(a.seen).forEach(k => { if (!a.sig[k] && n < 10) { sign(a.seen[k]); n++; } }); log(n ? `✍️ ${n} PNJ rencontrés ont signé (test).` : '✍️ Aucun PNJ rencontré sans signature : va sur une île avec des PNJ.', '#7ee0a1'); openPanel('b080'); };

  HELP_EXTRA.push('<div class="item"><b>✍️ Autographes</b><small>Chaque personnage qui a un nom (le Conservateur, le Chef, la Bibliothécaire…) signe ton carnet la première fois que tu lui parles avec E. Regarde tes signatures avec /autographes. Tous les 10 autographes, tu gagnes de l’argent !</small></div>');
  AIDE_EXTRA.push('✍️ Autographes (/autographes) : parle aux PNJ avec E, ils signent ton carnet');
  ACT_INFO['/autographes'] = ['collection', '✍️ Carnet d’autographes', 'Parle aux personnages des îles avec E : chacun signe ton carnet la première fois. Tous les 10 autographes, une récompense.'];
  ACTIVITIES.push(['✍️ Autographes', '/autographes']);
  CMD_EXTRA.push(['Carnet d’autographes', '/autographes', false], ['Test : 10 PNJ vus signent', '/autographesok', true]);
  ACH.push({id: 'b080', name: 'Chasseur d’autographes', what: 'autographes', t: [5, 25, 60], title: 'Fan numéro 1', get: () => { const a = A(); return a ? Object.keys(a.sig).length : 0; }});
})();
