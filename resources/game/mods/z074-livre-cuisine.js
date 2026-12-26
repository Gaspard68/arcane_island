/* ===== Brouillon 074 « Livre de cuisine » : chaque recette que tu cuisines pour la première fois s'écrit dans ton livre (/livrecuisine) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b074');
  function K() {
    if (!S) return null;
    if (!S.b074 || typeof S.b074 !== 'object' || Array.isArray(S.b074)) S.b074 = {};
    const c = S.b074;
    ['got', 'rw', 'titles'].forEach(k => { if (!c[k] || typeof c[k] !== 'object' || Array.isArray(c[k])) c[k] = {}; });
    return c;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const hud = () => { try { refreshHud(true); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const lv = () => Math.max(1, (S && S.level) || 1);
  const rer = () => { if (panelOpen === 'b074') renderPanel(); };
  const NEW_RW = () => 500 + lv() * 10, PAGE_RW = () => 6000 + lv() * 50, ALL_RW = 80000;
  const bar = (pc, col) => `<div style="height:12px;border-radius:6px;background:#e3e0f5;overflow:hidden;border:2px solid var(--ink)"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, pc))}%;background:${col}"></i></div>`;

  /* ---------- les recettes (mêmes noms que le feu de camp, le restaurant et les plats à bonus) ---------- */
  const RESTO = {
    soupe: ['Soupe de carottes', '🥣', '2 carottes'], salade: ['Salade magique', '🥗', '1 herbe magique, 1 carotte'], grille: ['Poisson grillé', '🐟', '1 poisson'],
    tarte: ['Tarte aux fraises', '🥧', '2 fraises, 1 carotte'], potion: ['Potion-citrouille', '🎃', '1 citrouille, 1 herbe magique'], lune: ['Plat de la lune', '🌙', '1 fleur de lune, 1 poisson rare'],
    omelette: ['Omelette', '🍳', '2 œufs'], crepes: ['Crêpes', '🥞', '1 lait, 1 œuf'], gateau: ['Gâteau au lait', '🎂', '1 lait, 2 œufs, 1 fraise']
  };
  const PLATS = {
    brochette: ['Brochette du guerrier', '🍢', '1 poisson, 1 carotte'], smoothie: ['Smoothie éclair', '🥤', '2 fraises, 1 lait'], ragout: ['Ragoût du géant', '🍲', '2 carottes, 1 citrouille'],
    gaufre: ['Gaufre au miel', '🧇', '1 miel, 2 œufs'], festin: ['Festin royal', '🍱', '1 fleur de lune, 1 poisson rare, 2 miels']
  };
  const FEU = {c: ['Poisson commun au feu de bois', '🔥'], r: ['Poisson rare à la braise', '🔥'], e: ['Poisson épique flambé', '🔥'], l: ['Poisson légendaire du chef', '🔥']};
  let LIST = null;
  function recipes() {
    if (LIST) return LIST;
    const out = [];
    Object.entries(FEU).forEach(([k, [name, ico]]) => out.push({k: 'feu_' + k, page: 'feu', name, ico, need: `1 poisson ${FISH_RAR && FISH_RAR[k] ? String(FISH_RAR[k][0]).toLowerCase() : ''}`}));
    Object.entries(CROPS || {}).forEach(([k, C]) => out.push({k: 'jar_' + k, page: 'feu', name: `${C.name} rôti(e)`, ico: C.ico || '🥕', need: `1 ${String(C.name).toLowerCase()} du potager`}));
    Object.entries(RESTO).forEach(([k, [name, ico, need]]) => out.push({k: 'resto_' + k, page: 'resto', name, ico, need}));
    Object.entries(PLATS).forEach(([k, [name, ico, need]]) => out.push({k: 'plat_' + k, page: 'plat', name, ico, need}));
    LIST = out; return out;
  }
  const PAGES = {
    feu: ['🔥 Au feu de camp', 'Cuisine un poisson (inventaire des poissons) ou un légume du potager sur une île principale, l’île Base ou l’Île du Commerce.'],
    resto: ['🍽️ Au restaurant', 'Sers les clients du restaurant de l’Île du Commerce (/restaurant).'],
    plat: ['⭐ Plats à bonus', 'Cuisine et mange un plat à bonus avec les ingrédients du restaurant.']
  };
  const recOf = k => recipes().find(r => r.k === k);

  function learn(k) {
    const c = K(), r = recOf(k); if (!r) return;
    const first = !(c.got[k] > 0); c.got[k] = (c.got[k] || 0) + 1;
    if (first) { S.gold += NEW_RW(); sfx('item'); toast(`📖 Nouvelle recette dans ton livre : ${r.ico} ${r.name} ! +${fmt(NEW_RW())} $`, '#7ee0a1'); }
    const row = recipes().filter(x => x.page === r.page);
    if (!c.rw[r.page] && row.every(x => c.got[x.k] > 0)) { c.rw[r.page] = 1; S.gold += PAGE_RW(); sfx('level'); toast(`📖 Page « ${PAGES[r.page][0]} » complète ! +${fmt(PAGE_RW())} $`, '#ffd84a'); }
    if (!c.rw.all && recipes().every(x => c.got[x.k] > 0)) { c.rw.all = 1; S.gold += ALL_RW; if (!c.titles['Grand chef']) { c.titles['Grand chef'] = 1; if (!S.title) S.title = 'Grand chef'; } toast(`📖 Livre de cuisine complet ! +${fmt(ALL_RW)} $ · titre « Grand chef »`, '#ffd84a'); }
    hud(); save(); rer();
  }

  /* ---------- on regarde ce que le joueur cuisine (le feu de camp, le restaurant et les plats à bonus restent comme avant) ---------- */
  let wrapped = false;
  function wrapAll() {
    if (wrapped) return; wrapped = true;
    if (typeof fishCook === 'function') {
      const o = fishCook;
      fishCook = function (k) {
        const n0 = (S.fish && S.fish[k]) || 0, Fd = FISH_DB[String(k).replace('*', '')];
        const r = o.apply(this, arguments);
        try { if (Fd && ((S.fish && S.fish[k]) || 0) < n0) learn('feu_' + Fd.rar); } catch (e) { void e; }
        return r;
      };
    }
    if (typeof gardenCook === 'function') {
      const o = gardenCook;
      gardenCook = function (k) {
        const G = gardenS(), n0 = (G && G.crops[k]) || 0;
        const r = o.apply(this, arguments);
        try { const G2 = gardenS(); if (((G2 && G2.crops[k]) || 0) < n0) learn('jar_' + k); } catch (e) { void e; }
        return r;
      };
    }
    if (typeof ACTS.resto_serve === 'function') {
      const o = ACTS.resto_serve;
      ACTS.resto_serve = function (b) {
        const R0 = S.resto || {}, ord = Array.isArray(R0.orders) ? R0.orders[+b.dataset.k] : null, n0 = +R0.served || 0, d = ord && ord.d;
        const r = o.apply(this, arguments);
        try { if (d && S.resto && (+S.resto.served || 0) > n0) learn('resto_' + d); } catch (e) { void e; }
        return r;
      };
    }
    if (typeof ACTS.metiers_manger === 'function') {
      const o = ACTS.metiers_manger;
      ACTS.metiers_manger = function (b) {
        const n0 = (S.metiers && +S.metiers.plats) || 0, k = b.dataset.k;
        const r = o.apply(this, arguments);
        try { if (S.metiers && (+S.metiers.plats || 0) > n0) learn('plat_' + k); } catch (e) { void e; }
        return r;
      };
    }
  }
  /* les autres modules sont tous chargés quand la partie commence */
  HOOK.start.push(() => { try { wrapAll(); } catch (e) { console.warn('b074 cuisine', e); } });

  /* ---------- le livre ---------- */
  PANELS.b074 = {
    title: () => '📖 Livre de cuisine',
    html: () => {
      const c = K(), L = recipes(), n = L.filter(r => c.got[r.k] > 0).length;
      let h = `<div class="item"><b>Recettes : ${n} / ${L.length}</b>${bar(n / L.length * 100, '#ff8a3d')}<small>Chaque fois que tu cuisines un plat pour la première fois, sa recette s’écrit dans ton livre : +${fmt(NEW_RW())} $. Une page complète : ${fmt(PAGE_RW())} $. Le livre entier : ${fmt(ALL_RW)} $ et le titre « Grand chef ».</small></div>`;
      Object.entries(PAGES).forEach(([p, [title, how]]) => {
        const row = L.filter(r => r.page === p), m = row.filter(r => c.got[r.k] > 0).length;
        h += `<div class="item" style="background:#fffaf0;border-color:#c9a26a"><b>${title} · ${m} / ${row.length}${c.rw[p] ? ' ✓' : ''}</b><small>${how}</small><div class="row" style="gap:6px;flex-wrap:wrap">`;
        row.forEach(r => { const k = c.got[r.k] || 0; h += `<div style="width:140px;border:2px ${k ? 'solid #c9a26a' : 'dashed #b8b4cc'};border-radius:10px;padding:5px;background:#fff;text-align:center">${window.dessinPlat ? dessinPlat(r.k, !k) : `<span style="font-size:24px">${r.ico}</span>`}<br><b style="font-size:12px">${k ? esc(r.name) : '???'}</b><br><small style="font-size:12px">${k ? `${esc(r.need)} · cuisiné ${k} fois` : 'Recette à découvrir'}</small></div>`; });
        h += '</div></div>';
      });
      return h;
    }
  };
  CMDS['/livrecuisine'] = () => openPanel('b074');
  CMDS['/recettes'] = () => openPanel('b074');
  CMDS['/livrecuisineok'] = () => { if (!adminOk()) return; const c = K(); recipes().filter(r => !(c.got[r.k] > 0)).slice(0, 5).forEach(r => learn(r.k)); log('📖 5 recettes de plus dans le livre (test).', '#7ee0a1'); openPanel('b074'); };

  HELP_EXTRA.push('<div class="item"><b>📖 Livre de cuisine</b><small>Au feu de camp, au restaurant de l’Île du Commerce ou avec les plats à bonus : chaque plat que tu cuisines pour la première fois s’écrit dans ton livre (/livrecuisine), avec ses ingrédients. Chaque nouvelle recette et chaque page complète rapportent de l’argent.</small></div>');
  AIDE_EXTRA.push('📖 Livre de cuisine (/livrecuisine) : les recettes que tu as déjà cuisinées, avec leurs ingrédients');
  ACT_INFO['/livrecuisine'] = ['collection', '📖 Livre de cuisine', 'Cuisine au feu de camp, au restaurant ou un plat à bonus : chaque nouvelle recette s’écrit dans ton livre.'];
  ACTIVITIES.push(['📖 Livre de cuisine', '/livrecuisine']);
  CMD_EXTRA.push(['Livre de cuisine', '/livrecuisine', false], ['Test : 5 recettes de plus', '/livrecuisineok', true]);
  ACH.push({id: 'b074', name: 'Cuisinier', what: 'recettes découvertes', t: [3, 10, 23], title: 'Cuisinier', get: () => { const c = K(); return c ? Object.keys(c.got).filter(k => c.got[k] > 0).length : 0; }});
})();
