/* ===== Brouillon 98 : Recherche (/cherche mot) — trouver une activité, une commande, un objet, un monstre ou une île ===== */
(() => {
  'use strict';

  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const strip = h => String(h || '').replace(/<[^>]*>/g, '');
  const wName = id => (WORLDS[id] && WORLDS[id].name) || id;
  const uName = u => (UNIVERSES[u] && UNIVERSES[u].name) || '';

  /* l’index est construit une fois (les modules ont fini de se charger quand on cherche) */
  let IDX = null;
  function build() {
    const out = [], seenCmd = new Set();
    const add = (type, ico, name, txt, cmd) => { const o = {type, ico, name: strip(name), txt: strip(txt), cmd: cmd || null, k: norm(strip(name) + ' ' + strip(txt) + ' ' + (cmd || ''))}; out.push(o); return o; }; /* on rend l’entrée (pas la longueur de la liste) pour pouvoir lui ajouter .id, .kind… */
    try { Object.entries(ACT_INFO).forEach(([cmd, v]) => { seenCmd.add(cmd); add('Activité', '🎯', v[1], v[2], cmd); }); } catch (e) { void e; }
    ACTIVITIES.forEach(([l, c]) => { if (!seenCmd.has(c)) { seenCmd.add(c); add('Activité', '🎯', l, '', c); } });
    CMD_EXTRA.forEach(([l, c, adm]) => { if (adm && !(typeof IS_ADMIN !== 'undefined' && IS_ADMIN)) return; const cc = String(c).trim(); if (seenCmd.has(cc)) return; seenCmd.add(cc); add(adm ? 'Commande admin' : 'Commande', '⌨️', l, cc, /\s/.test(cc) ? null : cc); });
    [['Sac', '/sac'], ['Écurie (montures)', '/ecurie'], ['Défis du jour', '/defis'], ['Bateau (voyager)', '/bateau'], ['Profil', '/profil'], ['Compte et réglages', '/compte'], ['Toutes les commandes', '/commandes'], ['Aide', '/aide'], ['Son et musique', '/son'], ['Succès', '/succes'], ['Bestiaire', '/bestiaire'], ['Poissons', '/poissons'], ['Potions', '/potions'], ['Maison', '/maison'], ['Jardin', '/jardin']]
      .forEach(([l, c]) => { if (!seenCmd.has(c)) { seenCmd.add(c); add('Commande', '⌨️', l, '', c); } });
    /* où trouver les choses : armes, monstres, montures, minerais, poissons, îles */
    const enemyWorlds = {};
    Object.entries(WORLDS).forEach(([id, w]) => { if (!w || w.interior) return; (w.enemies || []).forEach(k => { (enemyWorlds[k] = enemyWorlds[k] || []).push(id); }); if (w.boss) (enemyWorlds[w.boss] = enemyWorlds[w.boss] || []).push(id); });
    Object.entries(WEAPONS).forEach(([id, w]) => {
      if (!w || !w.name || w.outfitWeapon) return;
      const where = w.quest ? 'Récompense de quête ou de boss' : w.treasure ? 'Trésor caché' : w.forged ? 'Se forge' : w.price > 0 ? `À la forge${w.uni && w.uni !== 'all' ? ' de ' + uName(w.uni) : ''} : ${fmt(w.price)} $` : '';
      add('Arme', '🗡️', w.name, `${where}${w.dmg ? ` · ${w.dmg} dégâts au niveau 1` : ''}`, null).id = id;
    });
    Object.entries(ENEMIES).forEach(([k, e]) => { if (!e || !e.name) return; const ws = (enemyWorlds[k] || []).slice(0, 3).map(wName); add(e.boss ? 'Boss' : 'Monstre', e.boss ? '💀' : '👾', e.name, ws.length ? 'Où : ' + ws.join(', ') : '', null).kind = k; });
    Object.entries(MOUNTS).forEach(([k, m]) => { if (!m || !m.name || /^hyb_/.test(k)) return; const ws = (enemyWorlds[k] || []).slice(0, 2).map(wName); add('Monture', '🐴', m.name, (m.perk || '') + (ws.length ? ' · à apprivoiser : ' + ws.join(', ') : ''), null); });
    Object.entries(ORES).forEach(([k, o]) => { const w = Object.entries(WORLDS).find(([, x]) => x && x.ore === k); add('Minerai', '⛏️', o.name, w ? 'À miner : ' + wName(w[0]) : '', null).ore = k; });
    Object.values(FISH_DB).forEach(f => { if (f && f.name) add('Poisson', '🐟', f.name, `${f.rar === 'r' ? 'Rare' : 'Commun'} · ${uName(f.uni)}`, null); });
    Object.entries(WORLDS).forEach(([id, w]) => { if (!w || !w.name || w.interior) return; add('Île', '🏝️', w.name, [uName(w.uni), w.req > 1 ? `niveau ${w.req}` : '', w.sub || ''].filter(Boolean).join(' · '), null).world = id; });
    return out;
  }
  const typeOrder = {'Activité': 0, 'Commande': 1, 'Île': 2, 'Arme': 3, 'Monture': 4, 'Monstre': 5, 'Boss': 5, 'Minerai': 6, 'Poisson': 7, 'Commande admin': 8};
  function find(q) {
    if (!IDX) IDX = build();
    const words = norm(q).split(' ').filter(w => w.length >= 2); if (!words.length) return [];
    return IDX.map(x => {
      if (!words.every(w => x.k.includes(w))) return null;
      const nn = norm(x.name); let sc = typeOrder[x.type] != null ? typeOrder[x.type] : 9;
      if (words.every(w => nn.includes(w))) sc -= 10; if (nn.startsWith(words[0])) sc -= 5;
      return [sc, x];
    }).filter(Boolean).sort((a, b) => a[0] - b[0]).map(a => a[1]);
  }
  const mine = x => {
    try {
      if (x.id) return S.weapons && S.weapons.includes(x.id) ? ' · ✅ tu l’as' : '';
      if (x.kind) { const n = huntN(x.kind); return n ? ` · battu ${fmt(n)} fois` : ''; }
      if (x.ore) return ` · tu en as ${fmt((S.ores && S.ores[x.ore]) || 0)}`;
      if (x.world) return x.world === worldId ? ' · 📍 tu es ici' : '';
    } catch (e) { void e; }
    return '';
  };
  let Q = '', LAST = [];
  function resHtml() {
    if (norm(Q).length < 2) return '<small>Tape au moins 2 lettres : une activité (« pêche »), une commande, une arme (« épée »), un monstre, une monture, un minerai, un poisson ou une île.</small>';
    LAST = find(Q).slice(0, 30);
    if (!LAST.length) return `<small>Rien trouvé pour « ${esc(Q)} ». Essaie un autre mot.</small>`;
    return LAST.map((x, i) => `<div class="item" style="flex-direction:row;align-items:center;gap:10px;flex-wrap:wrap"><span style="font-size:24px">${x.ico}</span><div style="flex:1;min-width:150px;display:flex;flex-direction:column"><b>${esc(x.name)}</b><small>${esc(x.type)}${x.txt ? ' · ' + esc(x.txt) : ''}${esc(mine(x))}</small></div>`
      + (x.cmd ? btn('b098_go', 'Ouvrir', ` data-i="${i}"`, 'green') : '') + '</div>').join('');
  }
  PANELS.b098 = {
    title: () => '🔍 Recherche',
    html: () => `<div class="row" style="gap:6px"><label for="b098_q" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Chercher</label><input id="b098_q" value="${esc(Q)}" placeholder="Tape un mot : pêche, épée, dragon, boss…" autocomplete="off" style="flex:1;min-width:0;height:44px"></div><div id="b098_res" style="display:flex;flex-direction:column;gap:8px">${resHtml()}</div>`
  };
  document.addEventListener('input', ev => { if (ev.target && ev.target.id === 'b098_q' && panelOpen === 'b098') { Q = ev.target.value; const r = document.getElementById('b098_res'); if (r) r.innerHTML = resHtml(); } });
  document.addEventListener('keydown', ev => {
    if (!ev.target || ev.target.id !== 'b098_q' || ev.key === 'Escape') return;
    ev.stopPropagation();
    if (ev.key === 'Enter') { ev.preventDefault(); const i = LAST.findIndex(x => x.cmd); if (i >= 0) go(LAST[i]); }
  });
  function go(x) { if (!x || !x.cmd) return; closePanel(); runCommand(x.cmd); }
  ACTS.b098_go = b => go(LAST[+b.dataset.i]);
  function open(q) { Q = String(q || '').trim(); openPanel('b098'); setTimeout(() => { const i = document.getElementById('b098_q'); if (i) { i.focus(); try { i.setSelectionRange(i.value.length, i.value.length); } catch (e) { void e; } } }, 40); }

  CMDS['/cherche'] = rest => open(rest);
  CMDS['/recherche'] = CMDS['/cherche'];
  CMDS['/cherchetest'] = () => {
    if (!adminOk()) return;
    IDX = null; const n = build().length, r = find('epee');
    log(`Admin : index de recherche reconstruit (${n} éléments). « épée » → ${r.length} résultat(s).`, '#c9bfff'); open('épée');
  };

  ACT_INFO['/cherche'] = ['jeux', '🔍 Recherche', 'Tape un mot pour trouver une activité, une commande, une arme, un monstre, une monture, un minerai, un poisson ou une île (et où les trouver).'];
  ACTIVITIES.push(['🔍 Recherche', '/cherche']);
  HELP_EXTRA.push('<div class="item"><b>🔍 Recherche</b><small>Tape /cherche suivi d’un mot (ex : /cherche pêche) : le jeu trouve les activités et commandes (avec un bouton pour les ouvrir), et aussi les armes, monstres, montures, minerais, poissons et îles, avec où les trouver.</small></div>');
  AIDE_EXTRA.push('🔍 Recherche (/cherche mot) : trouve une activité, une commande ou un objet');
  CMD_EXTRA.push(['Recherche', '/cherche', false], ['Test : reconstruire la recherche', '/cherchetest', true]);
})();
