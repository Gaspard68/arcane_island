/* ===== Brouillon 072 « Timbres » : un timbre par univers dans un joli carnet, gagné en faisant quelque chose dans cet univers (/timbres) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b072');
  function T() {
    if (!S) return null;
    if (!S.b072 || typeof S.b072 !== 'object' || Array.isArray(S.b072)) S.b072 = {};
    const t = S.b072;
    ['got', 'p', 'titles'].forEach(k => { if (!t[k] || typeof t[k] !== 'object' || Array.isArray(t[k])) t[k] = {}; });
    return t;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const hud = () => { try { refreshHud(true); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const lv = () => Math.max(1, (S && S.level) || 1);
  const rer = () => { if (panelOpen === 'b072') renderPanel(); };
  const STAMP_RW = () => 3000 + lv() * 30, ALL_RW = 60000;
  const COLS = ['#e0674f', '#2f6fd8', '#d8a030', '#7b6cff', '#3fbf7a', '#ff6bd5', '#1fa8a0', '#c0392b', '#8a3ad8', '#ff8a3d'];
  const ICOS = {origine: '🌳', abyssal: '🐙', sable: '🏜️', celeste: '☁️', cosmos: '🪐', arcane: '📚', sucre: '🍭', jungle: '🌴', glace: '❄️', ombre: '🌑'};

  /* ---------- les mondes et la mission de chaque univers ---------- */
  const unis = () => Object.keys(UNIVERSES).filter(u => Object.values(WORLDS).some(w => w && w.uni === u && w.enemies));
  const portalsOf = u => (UNIVERSES[u].portals || []).filter(id => WORLDS[id]);
  const hasOre = u => portalsOf(u).some(id => WORLDS[id].ore && ORES[WORLDS[id].ore]);
  /* trois sortes de missions, à tour de rôle : battre des monstres, visiter tous les mondes, miner */
  function task(u) {
    const i = unis().indexOf(u), kind = i % 3 === 1 && portalsOf(u).length ? 'visit' : i % 3 === 2 && hasOre(u) ? 'ore' : 'kill';
    if (kind === 'visit') return {kind, need: portalsOf(u).length, txt: `Visite les ${portalsOf(u).length} mondes de cet univers`};
    if (kind === 'ore') return {kind, need: 25, txt: 'Casse 25 rochers de minerai dans cet univers'};
    return {kind, need: 30, txt: 'Bats 30 monstres dans cet univers'};
  }
  function prog(u) { const t = T(); if (!t.p[u] || typeof t.p[u] !== 'object') t.p[u] = {kill: 0, ore: 0, vis: {}}; if (!t.p[u].vis || typeof t.p[u].vis !== 'object') t.p[u].vis = {}; return t.p[u]; }
  function cur(u) { const k = task(u), p = prog(u); return k.kind === 'visit' ? Object.keys(p.vis).filter(id => portalsOf(u).includes(id)).length : (+p[k.kind] || 0); }
  function check(u) {
    const t = T(); if (!UNIVERSES[u] || t.got[u]) return;
    if (cur(u) < task(u).need) return;
    t.got[u] = 1; S.gold += STAMP_RW(); sfx('level'); hud();
    toast(`📮 Nouveau timbre : ${UNIVERSES[u].name} ! +${fmt(STAMP_RW())} $ · regarde ton carnet (/timbres)`, '#ffd84a');
    if (!t.all && unis().every(x => t.got[x])) { t.all = 1; S.gold += ALL_RW; if (!t.titles['Grand voyageur']) { t.titles['Grand voyageur'] = 1; if (!S.title) S.title = 'Grand voyageur'; } toast(`📮 Carnet de timbres complet ! +${fmt(ALL_RW)} $ · titre « Grand voyageur »`, '#ffd84a'); hud(); }
    save(); rer(); try { achCheck(); } catch (e) { void e; }
  }
  const here = () => (W && W.uni && UNIVERSES[W.uni] && !W.interior ? W.uni : null);

  HOOK.kill.push(() => { const u = here(); if (!S || !u || T().got[u]) return; prog(u).kill++; check(u); });
  HOOK.ore.push(() => { const u = here(); if (S && u && !T().got[u]) { prog(u).ore++; check(u); } return 1; });
  HOOK.world.push(id => { const u = here(); if (!S || !u || T().got[u]) return; if (portalsOf(u).includes(id)) { prog(u).vis[id] = 1; check(u); save(); } });

  /* ---------- le carnet ---------- */
  function stampHtml(u, i) {
    const t = T(), ok = !!t.got[u], k = task(u), c = Math.min(cur(u), k.need), col = COLS[i % COLS.length];
    const face = ok
      ? `<div style="background:${col};color:#fff;border-radius:4px;padding:8px 4px;display:flex;flex-direction:column;align-items:center;gap:2px"><span style="font-size:30px">${ICOS[u] || '✉️'}</span><b style="font-size:12px;line-height:1.1">${esc(UNIVERSES[u].name)}</b><small style="font-size:12px;opacity:.85">Arcane Island · ${i + 1}</small></div>`
      : `<div style="background:#ece9f5;border-radius:4px;padding:8px 4px;display:flex;flex-direction:column;align-items:center;gap:2px"><span style="font-size:30px;filter:grayscale(1);opacity:.35">✉️</span><b style="font-size:12px">${esc(UNIVERSES[u].name)}</b></div>`;
    return `<div style="width:130px;display:flex;flex-direction:column;gap:4px;align-items:center;text-align:center"><div style="padding:5px;background:#fff;border:3px dotted ${ok ? col : '#b8b4cc'};border-radius:6px;transform:rotate(${(i % 3 - 1) * 2}deg);width:112px">${face}</div><small style="font-size:12px">${ok ? '✓ Collé dans ton carnet' : `${esc(k.txt)} · ${c} / ${k.need}`}</small></div>`;
  }
  PANELS.b072 = {
    title: () => '📮 Carnet de timbres',
    html: () => {
      const t = T(), L = unis(), n = L.filter(u => t.got[u]).length;
      let h = `<div class="item"><b>Timbres : ${n} / ${L.length}</b><small>Chaque univers a son timbre. Pour le gagner, fais sa mission dans les mondes de cet univers. Chaque timbre : ${fmt(STAMP_RW())} $. Le carnet complet : ${fmt(ALL_RW)} $ et le titre « Grand voyageur ».</small></div>`;
      h += `<div class="item" style="background:#fff8e8;border-color:#c9a26a"><div class="row" style="gap:10px;flex-wrap:wrap;justify-content:center">${L.map(stampHtml).join('')}</div></div>`;
      return h;
    }
  };
  CMDS['/timbres'] = () => openPanel('b072');
  CMDS['/timbresok'] = () => { if (!adminOk()) return; const u = here() || 'origine', p = prog(u), k = task(u); if (k.kind === 'visit') portalsOf(u).forEach(id => { p.vis[id] = 1; }); else p[k.kind] = k.need; check(u); save(); log('📮 Timbre de cet univers gagné (test).', '#7ee0a1'); openPanel('b072'); };
  CMDS['/timbresreset'] = () => { if (!adminOk()) return; S.b072 = {}; save(); log('📮 Carnet de timbres remis à zéro (test).', '#7ee0a1'); rer(); };

  HELP_EXTRA.push('<div class="item"><b>📮 Timbres</b><small>Un timbre par univers, à coller dans ton carnet (/timbres). Pour le gagner, fais la mission de cet univers : battre des monstres, visiter tous ses mondes ou miner des minerais. Chaque timbre rapporte de l’argent, le carnet complet un titre.</small></div>');
  AIDE_EXTRA.push('📮 Timbres (/timbres) : une mission par univers, un timbre à gagner dans ton carnet');
  ACT_INFO['/timbres'] = ['collection', '📮 Carnet de timbres', 'Chaque univers a un timbre. Fais sa petite mission (monstres, visites ou minerais) pour le coller dans ton carnet.'];
  ACTIVITIES.push(['📮 Timbres', '/timbres']);
  CMD_EXTRA.push(['Carnet de timbres', '/timbres', false], ['Test : timbre de cet univers', '/timbresok', true], ['Test : vider le carnet de timbres', '/timbresreset', true]);
  ACH.push({id: 'b072', name: 'Philatéliste', what: 'timbres collés', t: [1, 4, 10], title: 'Philatéliste', get: () => { const t = T(); return t ? Object.keys(t.got).length : 0; }});
})();
