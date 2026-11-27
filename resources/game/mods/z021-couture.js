/* Brouillon 21 : Couture — avec la laine de la ferme (S.ferme.stock.laine), couds des tenues personnalisées */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const row = h => `<div class="row" style="gap:6px;flex-wrap:wrap">${h}</div>`;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  SAVE_MAPS.push('b021');
  const st = () => { S.b021 = Object.assign({made: 0}, obj(S.b021)); return S.b021; };
  /* la laine vient du module Ferme */
  const fStock = () => { if (!S.ferme || typeof S.ferme !== 'object') S.ferme = {}; S.ferme.stock = obj(S.ferme.stock); return S.ferme.stock; };
  const laine = () => Math.floor(+fStock().laine || 0);

  /* ================= Les tenues à coudre ================= */
  /* prix en boutique (profil) très élevé : la couture est le bon moyen de les avoir */
  const SEW = {
    b021_bonnet: {ico: '🧢', laine: 3, gold: 500, o: {name: 'Bonnet à pompon', custom: true, shirt: 0x7b6cff, pants: 0x2e3561, arms: null, gloves: null, hair: true, parts: [['elfHat', 0x2f6fd8], ['scarf', 0x2f6fd8]]}},
    b021_pull: {ico: '🧶', laine: 4, gold: 1000, o: {name: 'Pull de laine', custom: true, shirt: 0xd1405a, pants: 0x2e3561, arms: 0xd1405a, gloves: null, hair: true, parts: [['stripes', 0xf4f1ea], ['socks', 0xf4f1ea, 0x6b4a2e]]}},
    b021_robe: {ico: '👗', laine: 5, gold: 1500, o: {name: 'Robe de laine', custom: true, shirt: 0x9b6bff, pants: 0x9b6bff, arms: null, gloves: null, hair: true, parts: [['robe', 0x9b6bff], ['belt', 0xffc933, 0xffffff], ['shoes', 0x3a2a20]]}},
    b021_berger: {ico: '🐑', laine: 6, gold: 2500, o: {name: 'Tenue de berger', custom: true, shirt: 0xc9a46a, pants: 0x6b5a3c, arms: 0xc9a46a, gloves: null, hair: true, parts: [['vest', 0xf4f1ea], ['fur', 0xf4f1ea], ['belt', 0x5b4636, 0xb7b7c2], ['boots', 0x6b4a2e]]}},
    b021_ourson: {ico: '🧸', laine: 6, gold: 3000, o: {name: 'Pyjama ourson', custom: true, shirt: 0x8b5a2b, pants: 0x8b5a2b, arms: 0x8b5a2b, gloves: 0x8b5a2b, hair: false, parts: [['hood', 0x8b5a2b], ['bearEars', 0x6b4a2e], ['belly', 0xe8c89a], ['pompomTail', 0x6b4a2e], ['socks', 0x6b4a2e, 0x3a2a20]]}},
    b021_hiver: {ico: '🧥', laine: 8, gold: 5000, o: {name: 'Grand manteau d’hiver', custom: true, shirt: 0x8b5a3c, pants: 0x3a3a52, arms: 0x8b5a3c, gloves: 0xd1405a, hair: true, parts: [['jacket', 0x6b3a2a], ['fur', 0xffffff], ['scarf', 0xd1405a], ['boots', 0x3a2a20]]}}
  };
  try {
    Object.entries(SEW).forEach(([k, R2]) => {
      if (!OUTFITS[k]) OUTFITS[k] = R2.o;
      if (typeof OUTFIT_PRICES === 'object') OUTFIT_PRICES[k] = Math.max(8000, R2.gold * 6);
    });
  } catch (e) { console.warn('couture tenues', e); }
  const owns = k => typeof hasOutfit === 'function' && hasOutfit(k);
  const canSew = R2 => laine() >= R2.laine && S.gold >= R2.gold;

  PANELS.b021 = {
    title: () => '🧵 Couture',
    html: () => {
      const n = Object.keys(SEW).filter(owns).length;
      let h = item(`🧶 Ta laine : ${fmt(laine())} pelote(s) · ${n} / ${Object.keys(SEW).length} tenues cousues`, 'Avec la laine de tes moutons (ferme de l’île Base, /ferme), couds des tenues personnalisées ! Ensuite, mets-les dans ton profil (Tenues personnalisées) : elles remplacent ta tenue de base.');
      h += '<div class="bgrid">' + Object.entries(SEW).map(([k, R2]) => {
        const own = owns(k), ok = canSew(R2);
        return `<div class="item"><b>${R2.ico} ${esc(R2.o.name)}</b><small>${R2.laine} 🧶 laines (tu en as ${laine()}) · ${fmt(R2.gold)} $${own ? '<br><span style="color:#7ee0a1">Déjà cousue !</span>' : ''}</small>${own ? '' : ok ? btn('b021_sew', 'Coudre', ` data-k="${k}"`, 'green') : '<small style="color:#ff9a8b">Il te manque de la laine ou de l’argent</small>'}</div>`;
      }).join('') + '</div>';
      if (!laine()) h += item('Pas de laine ?', 'Achète des moutons à la ferme (/ferme) : chacun donne 1 pelote de laine toutes les heures, même quand tu ne joues pas.');
      if (PANELS.ferme) h += row(btn('b021_ferme', '🐑 Voir ma ferme', '', 'alt'));
      return h;
    }
  };
  ACTS.b021_ferme = () => { if (PANELS.ferme) openPanel('ferme'); };
  ACTS.b021_sew = b => {
    const k = b.dataset.k, R2 = SEW[k]; if (!R2 || !OUTFITS[k]) return;
    if (owns(k)) { toast('Tu as déjà cette tenue', '#ff9a8b'); return; }
    if (laine() < R2.laine) { toast(`Il te faut ${R2.laine} 🧶 laines`, '#ff9a8b'); sfx('error', 0.2); return; }
    if (S.gold < R2.gold) { toast(`Il te manque ${fmt(R2.gold - S.gold)} $`, '#ff9a8b'); sfx('error', 0.2); return; }
    fStock().laine = laine() - R2.laine; S.gold -= R2.gold; S.outfits = S.outfits || {}; S.outfits[k] = true; st().made++;
    sfx('magic', 0.3); toast(`🧵 Tu as cousu : ${R2.o.name} ! Mets-la dans ton profil (Tenues personnalisées).`, '#7ee0a1');
    persist(); renderPanel(); refreshHud(true); achCheck();
  };

  CMDS['/couture'] = () => openPanel('b021');
  CMDS['/coutureok'] = () => { if (!admin()) return; fStock().laine = laine() + 30; S.gold += 20000; persist(); openPanel('b021'); log('Admin : +30 laines et +20 000 $ pour la couture.', '#c9bfff'); };

  ACT_INFO['/couture'] = ['collection', '🧵 Couture', 'Avec la laine des moutons de ta ferme, couds des tenues personnalisées : bonnet, pull, robe, tenue de berger, pyjama ourson et grand manteau.'];
  ACTIVITIES.push(['🧵 Couture', '/couture']);
  HELP_EXTRA.push(item('🧵 Couture', `Tes moutons (/ferme) donnent de la laine 🧶. Avec elle, couds ${Object.keys(SEW).length} tenues personnalisées (de 3 à 8 laines), puis mets-les dans ton profil. (/couture)`));
  AIDE_EXTRA.push('🧵 Couture (/couture) : couds des tenues avec la laine de ta ferme');
  CMD_EXTRA.push(['Couture', '/couture', false], ['Couture : +30 laines et argent', '/coutureok', true]);
  ACH.push({id: 'b021', name: 'Couturier', what: 'tenues cousues', t: [1, 3, 6], title: 'Grand couturier', get: () => Object.keys(SEW).filter(owns).length});
})();
