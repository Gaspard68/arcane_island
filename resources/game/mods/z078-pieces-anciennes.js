/* ===== Brouillon 078 « Pièces anciennes » : des pièces rares de chaque univers, laissées par les monstres (/pieces) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b078');
  function Q() {
    if (!S) return null;
    if (!S.b078 || typeof S.b078 !== 'object' || Array.isArray(S.b078)) S.b078 = {};
    const q = S.b078;
    ['got', 'rw', 'titles'].forEach(k => { if (!q[k] || typeof q[k] !== 'object' || Array.isArray(q[k])) q[k] = {}; });
    return q;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const hud = () => { try { refreshHud(true); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const lv = () => Math.max(1, (S && S.level) || 1);
  const rer = () => { if (panelOpen === 'b078') renderPanel(); };
  const UNI_RW = () => 10000 + lv() * 80, ALL_RW = 100000;
  const bar = (pc, col) => `<div style="height:12px;border-radius:6px;background:#e3e0f5;overflow:hidden;border:2px solid var(--ink)"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, pc))}%;background:${col}"></i></div>`;

  /* ---------- 3 pièces par univers : bronze, argent, or (de plus en plus rares) ---------- */
  const METALS = [
    {m: 'b', name: 'Pièce de bronze', col: '#cd7f32', hex: 0xcd7f32, ch: 1 / 70, sell: 250},
    {m: 'a', name: 'Pièce d’argent', col: '#9aa4b8', hex: 0xd8dde8, ch: 1 / 220, sell: 900},
    {m: 'o', name: 'Pièce d’or', col: '#d9a000', hex: 0xffc933, ch: 1 / 650, sell: 3500}
  ];
  const FACES = {origine: '🌳', abyssal: '🐙', sable: '🐪', celeste: '🦅', cosmos: '🪐', arcane: '📜', sucre: '🍬', jungle: '🐆', glace: '🐧', ombre: '👻'};
  const unis = () => Object.keys(UNIVERSES).filter(u => Object.values(WORLDS).some(w => w && w.uni === u && w.enemies));
  const coins = () => { const out = []; unis().forEach(u => METALS.forEach(M => out.push({k: u + '_' + M.m, u, M, name: `${M.name} · ${UNIVERSES[u].name}`}))); return out; };
  const coinOf = k => coins().find(c => c.k === k);

  function coinAdd(k, n, pos) {
    const q = Q(), c = coinOf(k); if (!c) return;
    const first = !(q.got[k] > 0); q.got[k] = (q.got[k] || 0) + (n || 1);
    if (pos) { try { sparks(pos.clone().add(new THREE.Vector3(0, 1, 0)), c.M.hex, 14, 0.35); dmgNum(pos, '🪙', c.M.col, 2.8); } catch (e) { void e; } }
    sfx('coin'); toast(`🪙 ${first ? 'Nouvelle pièce ancienne' : 'Pièce ancienne'} : ${c.name} !`, first ? '#ffd84a' : '#c9bfff');
    const row = coins().filter(x => x.u === c.u);
    if (!q.rw[c.u] && row.every(x => q.got[x.k] > 0)) { q.rw[c.u] = 1; S.gold += UNI_RW(); sfx('level'); toast(`🪙 Les 3 pièces de l’${UNIVERSES[c.u].name} ! +${fmt(UNI_RW())} $`, '#ffd84a'); }
    if (!q.rw.all && coins().every(x => q.got[x.k] > 0)) { q.rw.all = 1; S.gold += ALL_RW; if (!q.titles['Numismate']) { q.titles['Numismate'] = 1; if (!S.title) S.title = 'Numismate'; } toast(`🪙 Collection de pièces complète ! +${fmt(ALL_RW)} $ · titre « Numismate »`, '#ffd84a'); }
    hud(); save(); rer();
  }
  /* un monstre battu peut laisser tomber une pièce de son univers (les monstres dorés et les boss : 3 fois plus) */
  HOOK.kill.push(e => {
    if (!S || !e || !W || W.interior || !UNIVERSES[W.uni] || e.spawned) return;
    const mult = e.gold != null || (e.def && (e.def.boss || e.def.miniboss)) ? 3 : 1;
    for (let i = METALS.length - 1; i >= 0; i--) if (Math.random() < METALS[i].ch * mult) { coinAdd(W.uni + '_' + METALS[i].m, 1, e.pos); return; }
  });

  /* ---------- panneau ---------- */
  function coinHtml(c, n) {
    const own = n > 0;
    return `<div style="width:112px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:3px"><div style="width:62px;height:62px;border-radius:50%;border:4px double ${own ? c.M.col : '#b8b4cc'};background:${own ? `radial-gradient(circle at 35% 30%, #fff8, ${c.M.col})` : '#ece9f5'};display:flex;align-items:center;justify-content:center;font-size:28px;${own ? '' : 'filter:grayscale(1);opacity:.4'}">${FACES[c.u] || '⭐'}</div><b style="font-size:12px;color:${own ? c.M.col : 'inherit'}">${own ? c.M.name : '???'}</b>${own ? `<small>× ${n}</small>` : ''}${n > 1 ? `<button class="btn alt" style="padding:2px 6px;font-size:12px" data-act="b078_sell" data-k="${c.k}">Vendre 1 double (${fmt(c.M.sell)} $)</button>` : ''}</div>`;
  }
  PANELS.b078 = {
    title: () => '🪙 Pièces anciennes',
    html: () => {
      const q = Q(), L = coins(), n = L.filter(c => q.got[c.k] > 0).length;
      let h = `<div class="item"><b>Pièces : ${n} / ${L.length}</b>${bar(n / Math.max(1, L.length) * 100, '#d9a000')}<small>Les monstres de chaque univers cachent parfois une pièce ancienne : bronze (assez rare), argent (rare) ou or (très rare). Les monstres dorés et les boss en laissent 3 fois plus souvent. Les 3 pièces d’un univers : ${fmt(UNI_RW())} $ · toutes : ${fmt(ALL_RW)} $ et le titre « Numismate ». Les doubles se vendent.</small></div>`;
      unis().forEach(u => {
        const row = L.filter(c => c.u === u), m = row.filter(c => q.got[c.k] > 0).length;
        h += K2.fold('b078:' + u, `${esc(UNIVERSES[u].name)} · ${m} / ${row.length}${q.rw[u] ? ' ✓' : ''}`, `<div class="row" style="gap:8px;flex-wrap:wrap">${row.map(c => coinHtml(c, q.got[c.k] || 0)).join('')}</div>`, u === ((W && W.uni) || 'origine') || m > 0);
      });
      return h;
    }
  };
  ACTS.b078_sell = b => { const q = Q(), c = coinOf(b.dataset.k); if (!c || (q.got[c.k] || 0) < 2) return; q.got[c.k]--; S.gold += c.M.sell; sfx('coin'); hud(); save(); renderPanel(); };
  CMDS['/pieces'] = () => openPanel('b078');
  CMDS['/piecesok'] = () => { if (!adminOk()) return; const u = W && UNIVERSES[W.uni] ? W.uni : 'origine'; METALS.forEach(M => coinAdd(u + '_' + M.m, 1, player.pos)); log('🪙 Les 3 pièces de cet univers ajoutées (test).', '#7ee0a1'); openPanel('b078'); };

  HELP_EXTRA.push('<div class="item"><b>🪙 Pièces anciennes</b><small>Les monstres de chaque univers laissent parfois tomber une pièce ancienne : bronze, argent ou or (la plus rare). Les monstres dorés et les boss en donnent plus souvent. Complète les 3 pièces de chaque univers dans /pieces pour de grosses récompenses.</small></div>');
  AIDE_EXTRA.push('🪙 Pièces anciennes (/pieces) : des pièces rares laissées par les monstres de chaque univers');
  ACT_INFO['/pieces'] = ['collection', '🪙 Pièces anciennes', 'Bats des monstres : ils laissent parfois une pièce ancienne de leur univers (bronze, argent ou or). Complète chaque univers.'];
  ACTIVITIES.push(['🪙 Pièces anciennes', '/pieces']);
  CMD_EXTRA.push(['Pièces anciennes', '/pieces', false], ['Test : les 3 pièces de cet univers', '/piecesok', true]);
  ACH.push({id: 'b078', name: 'Numismate', what: 'pièces anciennes différentes', t: [3, 12, 30], title: 'Collectionneur de pièces', get: () => { const q = Q(); return q ? Object.keys(q.got).filter(k => q.got[k] > 0).length : 0; }});
  GIFT_KINDS.b078 = {label: '🪙 Pièce ancienne', max: 20, list: () => coins().map(c => [c.k, c.name]), name: k => '🪙 ' + ((coinOf(k) || {}).name || k), give: (k, n) => coinAdd(k, n)};
})();
