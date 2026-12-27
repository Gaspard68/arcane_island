/* ===== Liste 11 (étape 1) : réparations — une fenêtre de choix quand deux activités ont le même nom, l'herbe ne pousse plus sur les dalles, nouveautés faciles à lire, fenêtre Quantités rangée et mode sans flashs (/sansflashs) ===== */
(() => {
  'use strict';
  const K = window.K2, {item, btn, row} = K;

  /* ================= n° 1 et 6 : deux activités du même nom = une seule entrée, avec le choix dedans ================= */
  /* K.choix(commande, catégorie, titre, description, [[emoji, nom, description, commande directe ou fonction], …], [entrées à retirer des Activités]) */
  K.choix = (cmd, cat, title, desc, L, retire) => {
    const id = 'choix265_' + cmd.slice(1);
    PANELS[id] = {title: () => __t(title), html: () => item('Que veux-tu ouvrir ?', desc) + '<div class="choix265">' + L.map(([e, n, d], i) => `<button data-act="choix265" data-c="${id}" data-k="${i}"><i>${e}</i><b>${__t(n)}</b><small>${__t(d)}</small></button>`).join('') + '</div>'};
    PANELS[id].liste = L;
    (retire || []).forEach(c => { for (let i = ACTIVITIES.length - 1; i >= 0; i--) if (ACTIVITIES[i][1] === c) ACTIVITIES.splice(i, 1); delete ACT_INFO[c]; });
    for (let i = ACTIVITIES.length - 1; i >= 0; i--) if (ACTIVITIES[i][1] === cmd) ACTIVITIES.splice(i, 1);
    ACT_INFO[cmd] = [cat, title, desc]; ACTIVITIES.push([title, cmd]); CMDS[cmd] = (rest, parts) => (L.garde && L.garde(rest, parts)) || openPanel(id); K.infos[id] = {cmd, title, desc, cat};
  };
  ACTS.choix265 = b => { const L = (PANELS[b.dataset.c] || {}).liste, o = L && L[+b.dataset.k]; if (!o) return; closePanel(); if (typeof o[3] === 'function') o[3](); else if (CMDS[o[3]]) CMDS[o[3]]('', [o[3]]); };
  { const memo = CMDS['/memory'], golf = CMDS['/golf'], luge = CMDS['/luge'], tailles = CMDS['/tailleboutons'];
    K.choix('/memory', 'jeux', '🃏 Memory', 'Deux jeux de paires, chacun avec son record.', [['🐲', 'Memory des monstres', 'Dix paires à retrouver en peu d’essais.', () => memo()], ['💀', 'Memory des boss', 'Trois niveaux en 150 secondes. Les boss valent double.', '/memoire']], ['/memoire']);
    K.choix('/golf', 'jeux', '⛳ Golf', 'Deux parcours de neuf trous, chacun avec son record.', [['🏌️', 'Golf d’Arcane', 'Vu de dessus : tire en arrière et lâche pour frapper.', () => golf()], ['🌀', 'Mini-golf rigolo', 'Avec un moulin, des téléporteurs et de la glace.', '/minigolf']], ['/minigolf']);
    K.choix('/luge', 'jeux', '🛷 Luge', 'Deux descentes, chacune avec son record.', [['🧊', 'Glissade sur la glace', 'Saute les rochers et va le plus loin possible.', () => luge()], ['🏔️', 'Descente en luge', 'Une piste en 3D : passe entre les drapeaux, le plus vite possible.', '/descente']], ['/descente']);
    K.choix('/statistiques', 'joueurs', '📊 Mes statistiques', 'Tous tes chiffres, rangés en deux pages.', [['⏱️', 'Mes chiffres', 'Temps de jeu, boss vaincus, argent gagné, distance parcourue.', '/stats'], ['🗺️', 'Mon aventure', 'Monstres battus, poissons, compagnons et bien plus.', () => openPanel('compa2_stats')]], ['/stats']);
    K.choix('/dressage', 'collection', '🎓 Le dressage', 'Apprends des tours à tes compagnons.', [['🎯', 'Clique au bon moment', 'S’asseoir, faire le beau, rapporter des pièces, porter un chapeau.', () => openPanel('compa2_dr')], ['🦴', 'La leçon du jour', 'Assis, saute, fais le mort et tourne : cinq minutes par jour.', '/apprendretour']], ['/apprendretour']);
    K.choix('/bataille', 'combat', '⚔️ Les batailles', 'Sur terre ou sur mer ?', [['🛡️', 'La grande bataille', 'Trente soldats contre trente : donne tes ordres.', '/grandebataille'], ['🏴‍☠️', 'Les batailles en mer', 'Au canon contre un navire pirate, puis à l’abordage.', '/batailles']], ['/grandebataille', '/batailles']);
    K.choix('/casse', 'jeux', '🧱 Casse', 'Des briques ou un coffre ?', [['🧱', 'Le casse-briques', 'Casse toutes les briques avec ta balle.', '/cassebriques'], ['🏦', 'Le casse de la banque', 'Évite les gardes des gobelins et ressors avec l’or.', '/braquage']]);
    K.choix('/amitie', 'amis', '💞 Amitié', 'Avec tes amis ou avec tes compagnons ?', [['📔', 'Le journal d’amitié', 'Vos boss battus ensemble et vos photos.', '/journalami'], ['🐾', 'L’amitié de tes compagnons', 'Leur niveau d’amitié et leurs tours.', () => openPanel('pets')]]);
    const L = [['📌', 'Choisir mes boutons', 'Garde tes boutons préférés en haut de l’écran.', '/menus'], ['🔠', 'La taille des boutons', 'Petits, normaux, grands ou très grands.', () => openPanel('account')], ['⚙️', 'Les boutons des machines', 'Dans ta maison : relie un bouton à une lampe ou à une porte.', '/machines']]; L.garde = rest => { const n = parseInt(rest, 10); if (n >= 70 && n <= 150) { tailles(rest); return true; } return false; };
    K.choix('/boutons', 'reglages', '🔘 Les boutons', 'Trois réglages différents parlent de boutons.', L);
  }

  /* ================= n° 3 : pas d'herbe sur les dalles, les chemins et l'eau ================= */
  /* on cherche les formes plates posées au sol (disques, rectangles, anneaux) et on enlève les brins qui tombent dessus */
  K.tondre = () => {
    const he = []; worldGroup.traverse(o => { if (o.userData.herbe) he.push(o); }); if (!he.length) return 0;
    worldGroup.updateMatrixWorld(true); const Z = [], bb = new THREE.Box3(), sz = new THREE.Vector3();
    worldGroup.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry || !o.visible || !o.material || Array.isArray(o.material) || (o.material.transparent && o.material.opacity < 0.75)) return;
      const g = o.geometry, t = g.type, q = g.parameters; if (!q || !/^(Circle|Plane|Box|Cylinder|Ring|Shape)(Buffer)?Geometry$/.test(t)) return;
      if (!g.boundingBox) g.computeBoundingBox(); bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld); bb.getSize(sz); if (sz.y > 0.35 || bb.max.y < 0.015 || bb.max.y > 0.45 || bb.min.y > 0.25 || Math.min(sz.x, sz.z) < 0.7 || Math.max(sz.x, sz.z) > R * 2.6) return;
      if (/Circle|Cylinder/.test(t) && Math.min(sz.x, sz.z) / 2 > R - 1.5) return; /* le sol de l'île lui-même */
      let test = null; const inv = o.matrixWorld.clone().invert(), h = Math.PI * 2;
      if (/Circle/.test(t)) { if (q.thetaLength != null && q.thetaLength < h - 0.01) return; test = p => p.x * p.x + p.y * p.y < q.radius * q.radius; }
      else if (/Ring/.test(t)) test = p => { const d = Math.hypot(p.x, p.y); return d < q.outerRadius && d > q.innerRadius; };
      else if (/Cylinder/.test(t)) test = p => Math.hypot(p.x, p.z) < q.radiusTop;
      else if (/Shape/.test(t)) { const s = q.shapes; if (!s || Array.isArray(s) || !s.getPoints) return; const P = s.getPoints(12); test = p => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].y > p.y) !== (P[j].y > p.y) && p.x < (P[j].x - P[i].x) * (p.y - P[i].y) / (P[j].y - P[i].y) + P[i].x) c = !c; return c; }; }
      else { const b = g.boundingBox; test = p => p.x > b.min.x && p.x < b.max.x && (b.max.y - b.min.y < 0.01 || p.y > b.min.y - 2 && p.y < b.max.y + 2) && (b.max.z - b.min.z < 0.01 || p.z > b.min.z - 2 && p.z < b.max.z + 2) && (b.max.y - b.min.y < 1e-6 || Math.abs(inv.elements[5]) > 0.5 || p.y > b.min.y && p.y < b.max.y) && (b.max.z - b.min.z < 1e-6 || Math.abs(inv.elements[9]) > 0.5 || p.z > b.min.z && p.z < b.max.z); }
      Z.push({x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z, y: bb.max.y, inv, test});
    });
    if (!Z.length) return 0; const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Vector3(), nul = new THREE.Matrix4().makeScale(0, 0, 0); let n = 0;
    he.forEach(im => { for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); p.setFromMatrixPosition(m); for (const z of Z) { if (p.x < z.x0 || p.x > z.x1 || p.z < z.z0 || p.z > z.z1) continue; q.set(p.x, z.y, p.z).applyMatrix4(z.inv); if (z.test(q)) { im.setMatrixAt(i, nul); n++; break; } } } im.instanceMatrix.needsUpdate = true; });
    return n;
  };
  HOOK.world.push(() => { try { K.tondre(); } catch (e) { console.warn('herbe 265', e); } });

  /* ================= n° 4 : les nouveautés, en vraies phrases ================= */
  const THEMES265 = [[/boss|monstre|combat|bataille/i, '⚔️'], [/monture|animal|animaux|dragon|compagnon/i, '🐴'], [/maison|meuble/i, '🏡'], [/lune|espace|planète/i, '🌙'], [/mer\b|sous-marin|bateau|pêch/i, '🌊'], [/portail|île|monde|lieu/i, '🏝️'], [/fête|noël|saison/i, '🎉'], [/protég|sécur|trich/i, '🛡️'], [/admin|apparaître|régler/i, '🎛️'], [/corrig|répar|bug|plante|retrouve/i, '🔧'], [/jeu/i, '🎮']];
  K.phrases = t => { /* « a : b, c et d (#37) » devient une vraie phrase, sans numéro de travail */
    t = String(t).replace(/\s*\(#\d+\)/g, '').replace(/\s*\([0-9a-f]{7,40}\)/g, '').replace(/\s+/g, ' ').trim(); if (!t) return [];
    return t.split(/(?<=[.!?…])\s+(?=[A-ZÀÂÇÉÈÊÎÔÙ«])|\s*;\s+/).map(p => p.trim()).filter(Boolean).map(p => p.charAt(0).toUpperCase() + p.slice(1) + (/[.!?…»]$/.test(p) ? '' : '.'));
  };
  const dit = t => { try { return __t(t); } catch (e) { return t; } };
  PANELS.confort_news = {title: () => '📰 Journal des nouveautés', html: () => {
    /* liste 12, n° 1 : les vraies nouveautés d'abord ; les versions techniques (sans rien de neuf pour toi) sont repliées tout en bas */
    const technique = t => /^\s*(?:améliorations techniques|sécurité et entretien|note de la version)/i.test(String(t)), tout = VERSIONS.slice(-40).reverse(), neuves = tout.filter(q => !technique(q[1])), L = (neuves.length ? neuves : tout).slice(0, 14), tech = tout.filter(q => technique(q[1]));
    const P = t => K.phrases(dit(String(t))), ic = t => (THEMES265.find(q => q[0].test(t)) || [0, '✨'])[1], d = L[0];
    let h = `<div class="une265"><small>${__t('La dernière mise à jour')}</small>${P(d[1]).map(p => `<p><i>${ic(p)}</i><span>${esc(p)}</span></p>`).join('')}<small>${__tt`Version ${esc(d[0])}`}</small></div><h3>${__t('Avant')}</h3>`;
    h += L.slice(1).map(([v, t]) => `<div class="item" style="flex-direction:row;gap:10px;align-items:flex-start"><span style="font-size:26px;line-height:1.2">${ic(String(t))}</span><div style="flex:1">${P(t).map(p => `<div style="font-size:15px;line-height:1.45">${esc(p)}</div>`).join('')}<small style="opacity:.65">${__tt`Version ${esc(v)}`}</small></div></div>`).join('');
    if (tech.length) h += `<details class="plie288"><summary>🔧 ${__tt`Petites versions techniques (${tech.length})`}</summary><small>${__t('Elles rendent le jeu plus solide et plus rapide, sans rien changer pour toi.')}<br>${tech.map(q => __tt`Version ${esc(q[0])}`).join(' · ')}</small></details>`;
    return h + row(btn('versions', '📚 Toutes les versions', '', 'alt'));
  }};

  /* ================= n° 10 : la fenêtre Quantités rangée ================= */
  const Q = {f: '', q: '', n: '10'}, FAM = [['argent', '💰', 'Argent et niveau'], ['sac', '🧪', 'Potions et élixirs'], ['minerai', '⛏️', 'Minerais'], ['res', '🪵', 'Ressources']];
  const lis = t => { /* « 50 » ajoute, « -50 » enlève, « =50 » met exactement 50 ; k et m marchent aussi */ const m = String(t).toLowerCase().replace(/\s/g, '').replace(',', '.').replace(/[−–]/g, '-').match(/^([+\-=]?)(\d+(?:\.\d+)?)([km]?)$/); if (!m) return null; const n = +m[2] * (m[3] === 'k' ? 1e3 : m[3] === 'm' ? 1e6 : 1); return isFinite(n) && n <= 1e15 ? {op: m[1] || '+', n} : null; };
  const quoi = () => { const a = lis(Q.n); return !a ? '…' : a.op === '=' ? `= ${fmt(a.n)}` : a.op === '-' ? `➖ ${fmt(a.n)}` : `➕ ${fmt(a.n)}`; }, coul = () => { const a = lis(Q.n); return !a ? 'alt' : a.op === '-' ? 'red' : a.op === '=' ? 'violet' : 'green'; };
  function familles() { const A = window.QTE104, vu = new Set(), F = new Map(), met = (k, e, n, q, c) => { if (!F.has(k)) F.set(k, {e, n, l: []}); F.get(k).l.push([q, c]); };
    Object.values(A.known()).forEach(q => { if (vu.has(q)) return; vu.add(q); const k = ORES[q.cmd] ? 'minerai' : RES_NAMES[q.cmd] ? 'res' : /^(potions|potionscoffre)$/.test(q.cmd) || (typeof ELIXIRS !== 'undefined' && ELIXIRS[q.cmd]) ? 'sac' : 'argent', f = FAM.find(x => x[0] === k); met(k, f[1], __t(f[2]), q, q.cmd); });
    A.leaves().forEach(p => { const q = A.byPath(p); if (!q) return; const s = p.split('.'), nom = typeof SAVE_LABELS !== 'undefined' && SAVE_LABELS[s[0]]; if (s.length === 1) met('divers', '🔢', __t('Compteurs du jeu'), q, p); else if (nom && s[0] !== 'k2') met(s[0], '📁', __t(nom), q, p); else met('jeux', '🎮', __t('Jeux et activités'), Object.assign(q, {label: q.label.replace(/^.*?k2 → /, '').replace(/(\D)\d{3}(?= →)/, '$1')}), p); });
    return F; }
  const ligne = ([q, c]) => `<div class="qte265"><div><b>${esc(q.label)}</b><code>/${esc(c)}</code></div><strong>${fmt(+q.get() || 0)}</strong><button class="btn ${coul()}" data-act="qte265" data-c="${esc(c)}">${quoi()}</button></div>`;
  const liste = () => { const F = familles(), t = norm(Q.q).trim(); if (t) { const L = [...F.values()].flatMap(f => f.l).filter(([q, c]) => norm(q.label + ' ' + c).includes(t)); return L.length ? L.slice(0, 60).map(ligne).join('') + (L.length > 60 ? `<small>${__tt`Et ${L.length - 60} autres : écris un mot plus précis.`}</small>` : '') : item('Rien trouvé', 'Essaie un autre mot, par exemple « fer » ou « karma ».'); }
    return [...F].map(([k, f]) => `<button class="fam265" data-act="qte265f" data-k="${esc(k)}" aria-expanded="${Q.f === k}"><span>${f.e}</span><b>${esc(f.n)}</b><small>${f.l.length}</small><i>${Q.f === k ? '▾' : '▸'}</i></button>${Q.f === k ? f.l.map(ligne).join('') : ''}`).join(''); };
  const refait = () => { const e = document.getElementById('qte265l'); if (e) e.innerHTML = liste(); };
  PANELS.b104 = {title: () => '🔢 Quantités (admins)', html: () => { if (!IS_ADMIN) return '<small>Réservé aux admins du jeu.</small>';
    return `<div class="haut265"><input id="qte265q" type="search" maxlength="40" value="${esc(Q.q)}" placeholder="${__t('🔎 Chercher : fer, karma…')}" aria-label="${__t('Chercher une quantité')}"><div class="row" style="flex-wrap:nowrap;gap:6px"><button class="btn alt" data-act="qte265s" aria-label="${__t('Ajouter ou enlever')}" style="min-width:48px">±</button><input id="qte265n" maxlength="16" autocomplete="off" value="${esc(Q.n)}" aria-label="${__t('Le nombre')}"></div><small>${__t('Écris un nombre, puis touche le bouton d’une ligne. Un « - » devant enlève, un « = » met exactement ce nombre. 5k veut dire 5 000.')}${S.cheats ? '' : ` <b style="color:#c22a3a">${__t('Tape d’abord /activate.')}</b>`}</small></div><div id="qte265l">${liste()}</div>`; }};
  document.addEventListener('input', e => { const i = e.target && e.target.id; if (i === 'qte265q') { Q.q = e.target.value; refait(); } else if (i === 'qte265n') { Q.n = e.target.value; const t = quoi(), c = coul(); document.querySelectorAll('#qte265l .qte265 .btn').forEach(b => { b.textContent = t; b.className = 'btn ' + c; }); e.target.style.borderColor = lis(Q.n) ? '' : '#e0403a'; } });
  ACTS.qte265f = b => { Q.f = Q.f === b.dataset.k ? '' : b.dataset.k; refait(); };
  ACTS.qte265s = () => { const v = String(Q.n).trim(); Q.n = v[0] === '-' ? v.slice(1) : '-' + v.replace(/^[+=]/, ''); const e = document.getElementById('qte265n'); if (e) { e.value = Q.n; e.dispatchEvent(new Event('input', {bubbles: true})); } };
  ACTS.qte265 = b => { if (!IS_ADMIN) return; if (!S.cheats) { toast('Tape d’abord /activate', '#ff9a8b'); return; } const a = lis(Q.n), q = window.QTE104.find(b.dataset.c); if (!a) { K.bad('Écris d’abord un nombre, par exemple 50 ou -50'); return; } if (!q) return; window.QTE104.apply(q, a.op, a.n); refait(); };

  /* ================= n° 58 : sans flashs ================= */
  const CLE = 'arcane_sansflashs'; let doux = false; try { const v = localStorage.getItem(CLE); doux = v == null ? matchMedia('(prefers-reduced-motion: reduce)').matches : v === '1'; } catch (e) { void e; }
  window.DOUX = () => doux; const pose = () => document.body.classList.toggle('doux265', doux); pose();
  const change = v => { doux = v; try { localStorage.setItem(CLE, v ? '1' : '0'); } catch (e) { void e; } pose(); toast(v ? '🌤️ Mode sans flashs allumé : les éclairs, les explosions et les clignotements sont adoucis' : '⚡ Mode sans flashs éteint', '#c9bfff'); if (panelOpen) renderPanel(); };
  { const g0 = glowSprite, r0 = spRing; void g0; spRing = function (x, z, r, c, l, s) { if (!doux) return r0.apply(this, arguments); return r0.call(this, x, z, r, new THREE.Color(c).lerp(new THREE.Color(0x8a90a8), 0.45).getHex(), Math.max(0.7, l || 0.5), s); }; }
  HOOK.tick.push(() => { if (!doux) return; for (const e of enemies) if (e.flash > 0.03) e.flash = 0.03; if (WX.bolt) WX.bolt.material.color.setHex(0x9aa4c4); });
  K.add({cmd: '/sansflashs', alias: ['/doux', '/sansflash'], run: () => change(!doux), cat: 'reglages', title: '🌤️ Mode sans flashs', desc: 'Adoucit les éclairs, les explosions, les tremblements et tout ce qui clignote.', help: 'Pour les yeux sensibles. Tape la commande ou touche le bouton dans Compte. Il s’allume tout seul si ton appareil demande moins d’animations.'});
  { const p0 = window.renderPanel; window.renderPanel = function () { const r = p0.apply(this, arguments); try { const a = panelOpen === 'account' && document.getElementById('c122_acc'); if (a && !document.getElementById('doux265b')) a.insertAdjacentHTML('beforeend', `<div class="row"><button id="doux265b" class="btn ${doux ? 'green' : 'alt'}" data-act="cmd" data-cmd="/sansflashs" aria-pressed="${doux}">🌤️ ${__t('Sans flashs')} : ${doux ? __t('oui') : __t('non')}</button></div><small>${__t('Les éclairs, les explosions et les lumières qui clignotent deviennent doux.')}</small>`); } catch (e) { void e; } return r; }; }

  const st = document.createElement('style'); st.textContent = `
.choix265{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}.choix265 button{all:unset;cursor:pointer;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding:16px 12px;border:3px solid #1d2340;border-radius:16px;background:#fff;color:#1d2340;box-shadow:0 4px 0 #1d2340}.choix265 button:hover,.choix265 button:focus-visible{background:#fff3c4}.choix265 i{font:normal 46px/1.1 system-ui}.choix265 b{font-size:18px}.choix265 small{font-size:14px;opacity:.8}
.une265{border:3px solid #1d2340;border-radius:16px;padding:14px 16px;background:linear-gradient(135deg,#fff3c4,#ffd98a);color:#1d2340}.une265 p{display:flex;gap:12px;align-items:center;margin:8px 0;font-size:18px;line-height:1.4;font-weight:700}.une265 p i{font:normal 38px/1 system-ui}
.haut265{position:sticky;top:0;z-index:3;display:flex;flex-direction:column;gap:6px;background:#efeaff;color:#1d2340;border:3px solid #1d2340;border-radius:14px;padding:10px}.haut265 input{box-sizing:border-box;width:100%;min-height:44px;border:3px solid #1d2340;border-radius:10px;padding:4px 10px;font:700 17px system-ui,sans-serif;background:#fff;color:#1d2340}
#qte265l{display:flex;flex-direction:column;gap:6px;margin-top:8px}.fam265{all:unset;cursor:pointer;box-sizing:border-box;display:flex;align-items:center;gap:10px;min-height:48px;padding:6px 12px;border:3px solid #1d2340;border-radius:12px;background:#fff;color:#1d2340}.fam265:focus-visible,.fam265:hover{background:#f3efff}.fam265 span{font-size:22px}.fam265 b{flex:1;font-size:16px}.fam265 b::first-letter{text-transform:uppercase}.fam265 i{font-style:normal;font-size:18px}
.qte265{display:flex;align-items:center;gap:10px;padding:6px 10px 6px 14px;border-radius:10px;background:rgba(143,123,255,.13)}.qte265>div{flex:1;min-width:0;display:flex;flex-direction:column}.qte265 b{overflow-wrap:anywhere;font-size:15px}.qte265 code{font-size:12px;opacity:.65;overflow-wrap:anywhere}.qte265 .btn{min-height:44px;min-width:78px;white-space:nowrap}
body.doux265 #voyFlash{display:none}body.doux265 #lvlFx .rays{opacity:.35;animation:none!important}body.doux265 :is(.btn,#panel,#hud,#topr) *{animation-iteration-count:1!important}`; document.head.append(st);
  K.tests = K.tests || {}; K.tests.reparations265 = () => ({lis, Q, familles, doux: () => doux, change});
})();
