/* Brouillon 70 : Badges (/badges) — des badges à gagner en jouant, et 3 à épingler sur ton profil.
   Les badges épinglés sont envoyés aux autres joueurs (clé « b70 » de l’état multijoueur, MP_STATE) et s’affichent sous ton pseudo.
   La carte de visite (brouillon 68) les montre aussi : elle lit window.B070_BADGES, et le serveur lit S.b070.pins dans la partie.
   Pas de serveur à part ça : les badges se gagnent dans la partie (S.b070.got). */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const PINS = 3;
  const st = () => { S.b070 = Object.assign({got: {}, pins: []}, S.b070 || {}); if (!Array.isArray(S.b070.pins)) S.b070.pins = []; return S.b070; };
  SAVE_MAPS.push('b070');
  const n = v => +v || 0;
  const sum = o => Object.values(o || {}).reduce((a, v) => a + n(v), 0);
  const mounts = () => (S.boxes || []).reduce((a, b) => a + (Array.isArray(b) ? b.length : 0), 0);
  /* id → [emoji, nom, comment l'avoir, condition] (des badges des brouillons 62 à 69 marchent seulement si ces brouillons sont là) */
  const LIST = {
    premier_pas: ['🌱', 'Premiers pas', 'Atteindre le niveau 10', () => n(S.level) >= 10],
    aventurier: ['🎒', 'Aventurier', 'Atteindre le niveau 100', () => n(S.level) >= 100],
    legende: ['👑', 'Légende', 'Atteindre le niveau 300', () => n(S.level) >= 300],
    chasseur: ['⚔️', 'Chasseur', 'Battre 1 000 monstres', () => sum(S.hunt) >= 1000],
    tour: ['🗼', 'Grimpeur', 'Atteindre l’étage 25 de la Tour des épreuves', () => n(S.tower && S.tower.best) >= 25],
    course: ['🏁', 'Pilote', 'Finir une course de montures', () => !!(S.race && (S.race.sol || S.race.ciel || S.race.bateau))],
    peche: ['🎣', 'Pêcheur', 'Pêcher 10 sortes de poissons', () => Object.keys(S.fish || {}).length >= 10],
    dompteur: ['🐾', 'Dompteur', 'Avoir 5 familiers', () => (S.pets || []).length >= 5],
    cavalier: ['🐎', 'Cavalier', 'Avoir 10 montures', () => mounts() >= 10],
    riche: ['💰', 'Millionnaire', 'Avoir 1 000 000 $', () => n(S.gold) >= 1e6],
    copain: ['🤝', 'Copain', 'Faire 10 emotes à deux', () => { const s = S.b065 || {}; return n(s.tope) + n(s.calin) + n(s.danse) >= 10; }],
    fidele: ['🎂', 'Fidèle', 'Fêter l’anniversaire de ton compte', () => n(S.b062 && S.b062.n) >= 1],
    votant: ['🗳️', 'Citoyen', 'Voter à 10 sondages du jour', () => n(S.b063 && S.b063.n) >= 10],
    campeur: ['🔥', 'Campeur', 'Rester 10 minutes près du feu de camp', () => n(S.b066 && S.b066.secs) >= 600],
    defi: ['🔥', 'Relève', 'Battre 3 défis d’amis', () => n(S.b064 && S.b064.wins) >= 3],
    fantome: ['👻', 'Plus rapide qu’un fantôme', 'Battre un fantôme en course', () => n(S.b069 && S.b069.beat) >= 1]
  };
  window.B070_BADGES = {};
  Object.entries(LIST).forEach(([id, b]) => { window.B070_BADGES[id] = {ico: b[0], name: b[1], how: b[2]}; });
  const has = id => !!st().got[id];

  /* on regarde de temps en temps si un nouveau badge est gagné */
  let T = 3;
  function check(quiet) {
    const s = st(); let news = 0;
    Object.entries(LIST).forEach(([id, b]) => {
      if (s.got[id]) return; let ok = false; try { ok = !!b[3](); } catch (e) { ok = false; }
      if (!ok) return; s.got[id] = srvNow(); news++;
      if (!quiet) { toast(`🎖️ Nouveau badge : ${b[0]} ${b[1]} ! Épingle-le sur ton profil avec /badges`, '#ffc933'); sfx('item', 0.3); }
      if (s.pins.length < PINS) s.pins.push(id);
    });
    s.pins = s.pins.filter(id => s.got[id] && LIST[id]).slice(0, PINS);
    if (news) { persist(); if (panelOpen === 'b070') renderPanel(); }
  }
  HOOK.tick.push(dt => { T -= dt; if (T > 0) return; T = 5; if (S && running) check(false); });
  HOOK.start.push(() => { T = 3; try { check(true); } catch (e) { void e; } });

  /* les autres joueurs voient tes badges épinglés sous ton pseudo */
  MP_STATE.push(() => { const p = S && S.b070 && S.b070.pins; return p && p.length ? {b70: p.slice(0, PINS)} : {}; });
  HOOK.remote.push((R, p) => {
    if (!R || !R.label || !R.label.el) return;
    const ids = Array.isArray(p.b70) ? p.b70.filter(id => LIST[id]).slice(0, PINS) : [];
    const txt = ids.map(id => LIST[id][0]).join(' ');
    let sp = R.label.el.querySelector('.b070');
    if (!txt) { if (sp) sp.remove(); return; }
    if (!sp) { sp = document.createElement('div'); sp.className = 'b070'; sp.style.cssText = 'font-size:13px;line-height:1.1'; R.label.el.appendChild(sp); }
    if (sp.textContent !== txt) { sp.textContent = txt; sp.title = ids.map(id => LIST[id][1]).join(', '); }
  });

  PANELS.b070 = {
    title: () => { const s = st(); return `🎖️ Badges (${Object.keys(s.got).filter(id => LIST[id]).length} / ${Object.keys(LIST).length})`; },
    html: () => {
      const s = st();
      let h = item('Comment ça marche ?', `Gagne des badges en jouant. Épingle-en ${PINS} (au plus) : les autres joueurs les voient sous ton pseudo et sur ta carte de visite.`);
      h += item('📌 Épinglés', s.pins.length ? s.pins.map(id => `${LIST[id][0]} ${esc(LIST[id][1])}`).join(' · ') : 'Aucun pour l’instant.');
      h += '<div class="bgrid">' + Object.entries(LIST).map(([id, b]) => {
        const got = has(id), pin = s.pins.includes(id);
        return `<div class="item" style="${got ? (pin ? 'background:#fff7d6;border-color:#c08a00' : '') : 'opacity:.55'}"><b>${got ? b[0] : '🔒'} ${esc(b[1])}</b><small>${esc(b[2])}</small>`
          + (got ? btn('b070_pin', pin ? '📌 Retirer' : '📌 Épingler', ` data-k="${id}"`, pin ? 'alt' : 'green') : '') + '</div>';
      }).join('') + '</div>';
      return h;
    }
  };
  ACTS.b070_pin = b => {
    const s = st(), id = b.dataset.k; if (!has(id)) return;
    if (s.pins.includes(id)) s.pins = s.pins.filter(x => x !== id);
    else if (s.pins.length >= PINS) { toast(`Tu peux épingler ${PINS} badges au plus : retires-en un d’abord`, '#ff9a8b'); return; }
    else s.pins.push(id);
    persist(); sfx('click', 0.1); renderPanel();
  };
  CMDS['/badges'] = () => { check(false); openPanel('b070'); };
  CMDS['/badge'] = CMDS['/badges'];
  /* admin : tous les badges d'un coup (pour tester l'affichage) */
  CMDS['/badgestest'] = () => {
    if (!admin()) return;
    const s = st(); Object.keys(LIST).forEach(id => { if (!s.got[id]) s.got[id] = srvNow(); }); persist();
    openPanel('b070'); log('Admin : tous les badges sont gagnés (pour tester).', '#c9bfff');
  };

  ACH.push({id: 'b070_badges', name: 'Collection de badges', what: 'badges gagnés', t: [3, 8, 16], title: 'Couvert de badges', get: () => Object.keys((S.b070 && S.b070.got) || {}).filter(id => LIST[id]).length});
  ACT_INFO['/badges'] = ['collection', '🎖️ Badges', 'Gagne des badges en jouant et épingles-en 3 : les autres joueurs les voient sous ton pseudo et sur ta carte de visite.'];
  HELP_EXTRA.push('<div class="item"><b>🎖️ Badges</b><small>Tape /badges : chaque badge se gagne en faisant quelque chose (niveau, tour, pêche, montures, amis…). Épingle jusqu’à 3 badges : ils s’affichent sous ton pseudo pour les autres joueurs.</small></div>');
  AIDE_EXTRA.push('🎖️ Badges (/badges) : gagne des badges et épingles-en 3, visibles par les autres joueurs');
  ACTIVITIES.push(['🎖️ Badges', '/badges']);
  CMD_EXTRA.push(['Badges', '/badges', false], ['Test : tous les badges', '/badgestest', true]);
})();
