/* ===== Brouillon 041 « Toilettage » : brosse et lave ta monture (petit mini-jeu), bonus de vitesse pendant 10 minutes ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b041');
  function T() {
    if (!S) return null;
    if (!S.b041 || typeof S.b041 !== 'object' || Array.isArray(S.b041)) S.b041 = {};
    const t = S.b041; if (!(t.until > 0)) t.until = 0; if (!(t.pct > 0)) t.pct = 0; if (!(t.n >= 0)) t.n = 0;
    return t;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const today = () => { const n = now(); let off = 0; try { off = parisOff(n); } catch (e) { void e; } return Math.floor((n + off) / 864e5); };
  const lvl = () => Math.max(1, (S && S.level) || 1);
  const DUR = 10 * 60000, TIME = 30, NCELL = 12;
  const mName = m => (m && m.name) || ((MOUNTS[m.type] && MOUNTS[m.type].name) || (ENEMIES[m.type] && ENEMIES[m.type].name) || m.type) + (m.gold ? ' doré' : '');
  const curM = () => { try { return S && S.selMount != null ? findMount(S.selMount) : null; } catch (e) { return null; } };
  const left = () => { const t = T(); return t ? Math.max(0, t.until - now()) : 0; };

  /* ---------- le mini-jeu : boue → brosse → mousse → eau → brillant ---------- */
  const G = {on: false, cells: [], tool: 'brosse', t: TIME, uid: null, msg: ''};
  const ICO = {boue: '🟤', mousse: '🫧', propre: '✨'};
  function start() {
    const m = curM(); if (!m) { toast('Choisis d’abord une monture à l’écurie (B)', '#ff9a8b'); sfx('error'); return; }
    G.on = true; G.uid = m.uid; G.t = TIME; G.tool = 'brosse'; G.msg = 'Prends la brosse 🪮 pour enlever la boue, puis l’eau 💧 pour rincer la mousse !';
    G.cells = Array.from({length: NCELL}, () => Math.random() < 0.8 ? 'boue' : 'mousse');
    sfx('open'); renderPanel();
  }
  function cleanFrac() { return G.cells.filter(c => c === 'propre').length / NCELL; }
  function finish(all) {
    if (!G.on) return; G.on = false;
    const t = T(), fr = all ? 1 : cleanFrac();
    if (fr < 0.5) { G.msg = 'Trop tard ! Ta monture est encore toute sale. Réessaie !'; sfx('error'); renderPanel(); return; }
    const pct = all ? (G.t >= 15 ? 0.2 : 0.15) : Math.round((0.05 + 0.1 * fr) * 100) / 100;
    t.until = now() + DUR; t.pct = pct; t.uid = G.uid; t.n++;
    let extra = '';
    if (t.day !== today()) { t.day = today(); const g = Math.round(100 + lvl() * 10); S.gold += g; extra = ` · cadeau du jour : +${fmt(g)} $`; try { refreshHud(true); } catch (e) { void e; } }
    const m = curM(); G.msg = `✨ ${m ? esc(mName(m)) : 'Ta monture'} brille ! +${Math.round(pct * 100)} % de vitesse sur elle pendant 10 minutes${extra}.`;
    toast(`🧽 Monture toute propre : +${Math.round(pct * 100)} % de vitesse pendant 10 min${extra}`, '#7ee0a1'); sfx('level');
    if (player.riding) sparks(player.pos.clone(), 0xbfe8ff, 16, 1.4);
    save(); try { achCheck(); } catch (e) { void e; } renderPanel();
  }
  setInterval(() => {
    if (!G.on) return;
    if (panelOpen !== 'b041') { G.on = false; G.msg = 'Toilettage arrêté.'; return; }
    G.t = Math.max(0, G.t - 0.25);
    const el = document.getElementById('b041t'); if (el) el.textContent = Math.ceil(G.t) + ' s';
    if (G.t <= 0) finish(false);
  }, 250);

  PANELS.b041 = {
    title: () => '🧽 Toilettage de ta monture',
    html: () => {
      const m = curM(), t = T();
      let h = '<div class="item"><b>Brosse et lave ta monture</b><small>Enlève la boue avec la brosse, puis rince la mousse avec l’eau avant la fin du temps. Une monture toute propre court plus vite pendant 10 minutes (quand tu es dessus).</small></div>';
      if (!m) return h + '<div class="item"><b>Pas de monture</b><small>Choisis une monture à l’écurie (touche B) puis reviens ici.</small></div>';
      const L = left();
      if (L > 0 && t.uid != null) { const bm = findMount(t.uid); h += `<div class="item" style="background:#e8ffe4"><b>✨ Bonus actif : +${Math.round(t.pct * 100)} % de vitesse</b><small>Sur ${bm ? esc(mName(bm)) : 'ta monture'} · encore ${Math.ceil(L / 60000)} min</small></div>`; }
      if (!G.on) {
        if (G.msg) h += `<div class="item"><small>${G.msg}</small></div>`;
        return h + `<div class="item"><b>🐴 ${esc(mName(m))}</b><small>Tu as déjà fait ${fmt(t.n)} toilettage${t.n > 1 ? 's' : ''}. ${TIME} secondes pour tout nettoyer !</small><button class="btn green" data-act="b041_go">Commencer le toilettage</button></div>`;
      }
      h += `<div class="item"><b>🐴 ${esc(mName(m))} · ⏱️ <span id="b041t">${Math.ceil(G.t)} s</span></b><small>${G.msg}</small>`;
      h += `<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn ${G.tool === 'brosse' ? 'green' : 'alt'}" data-act="b041_tool" data-k="brosse">🪮 Brosse</button><button class="btn ${G.tool === 'eau' ? 'green' : 'alt'}" data-act="b041_tool" data-k="eau">💧 Eau</button></div></div>`;
      h += '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">' + G.cells.map((c, i) => `<button class="btn ${c === 'propre' ? 'green' : 'alt'}" style="font-size:24px;min-height:52px" data-act="b041_cell" data-k="${i}">${ICO[c]}</button>`).join('') + '</div>';
      return h;
    }
  };
  ACTS.b041_go = () => start();
  ACTS.b041_tool = b => { if (!G.on) return; G.tool = b.dataset.k === 'eau' ? 'eau' : 'brosse'; sfx('click'); renderPanel(); };
  ACTS.b041_cell = b => {
    if (!G.on) return; const i = +b.dataset.k, c = G.cells[i]; if (!c || c === 'propre') return;
    if (c === 'boue' && G.tool === 'brosse') { G.cells[i] = 'mousse'; sfx('click'); G.msg = 'Bien brossé ! Maintenant rince la mousse 💧'; }
    else if (c === 'mousse' && G.tool === 'eau') { G.cells[i] = 'propre'; sfx('splash', 0.3); G.msg = 'Tout propre ici ✨'; }
    else { G.t = Math.max(0, G.t - 1); sfx('error'); G.msg = c === 'boue' ? 'Il faut d’abord la brosse 🪮 sur la boue ! (−1 s)' : 'La mousse se rince avec l’eau 💧 ! (−1 s)'; }
    if (G.cells.every(x => x === 'propre')) { finish(true); return; }
    renderPanel();
  };

  /* ---------- le bonus ---------- */
  HOOK.speed.push(() => {
    const t = S && S.b041; if (!t || !player.riding || !(t.until > now())) return 1;
    const m = curM(); return m && m.uid === t.uid ? 1 + (+t.pct || 0) : 1;
  });
  let fxT = 0;
  HOOK.tick.push(dt => {
    if (!S || !player.riding) return; const t = S.b041; if (!t || !(t.until > now())) return;
    const m = curM(); if (!m || m.uid !== t.uid) return;
    fxT -= dt; if (fxT <= 0) { fxT = 1.2; sparks(player.pos.clone(), 0xbfe8ff, 3, 1.2); }
  });
  HOOK.start.push(() => { G.on = false; G.msg = ''; });

  /* ---------- commandes, aide, activités ---------- */
  CMDS['/toilettage'] = () => openPanel('b041');
  CMDS['/toilettageok'] = () => {
    if (!adminOk()) return; const m = curM(); if (!m) { log('Choisis d’abord une monture.', '#ff9a8b'); return; }
    const t = T(); t.until = now() + DUR; t.pct = 0.2; t.uid = m.uid; save(); log('🧽 Bonus de toilettage +20 % actif 10 minutes (test).', '#7ee0a1');
  };
  HELP_EXTRA.push('<div class="item"><b>🧽 Toilettage</b><small>Tape /toilettage : brosse la boue 🪮 puis rince la mousse 💧 sur ta monture en 30 secondes. Si elle est toute propre, elle court jusqu’à 20 % plus vite pendant 10 minutes.</small></div>');
  AIDE_EXTRA.push('🧽 Toilettage (/toilettage) : brosse et lave ta monture pour qu’elle coure plus vite 10 minutes');
  ACT_INFO['/toilettage'] = ['collection', '🧽 Toilettage', 'Brosse puis rince ta monture dans un petit jeu de 30 secondes. Toute propre, elle court plus vite pendant 10 minutes.'];
  ACTIVITIES.push(['🧽 Toilettage', '/toilettage']);
  CMD_EXTRA.push(['Toilettage de la monture', '/toilettage', false]);
  CMD_EXTRA.push(['Toilettage : bonus de vitesse tout de suite (test)', '/toilettageok', true]);
})();
