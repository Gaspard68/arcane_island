/* ===== Module 222 : pour les rois (liste 7) —
   🧪 les nouveaux modèles 3D sont d'abord vus par les rois, avec un bouton pour les montrer à tous (/nouveauxmodeles) ;
   📊 le bilan de la semaine, écrit chaque dimanche à 20 h par le serveur (/bilan). ===== */
(() => {
  'use strict';
  const K = window.K2, K3 = window.K3D, CLE = 'arcane_modeles38';
  const roi = () => typeof IS_OWNER !== 'undefined' && !!IS_OWNER, date = (v, o) => new Date(v).toLocaleDateString(typeof __LANG_CODE !== 'undefined' && __LANG_CODE === 'en' ? 'en-GB' : 'fr-FR', o);

  /* ================= 38. nouveaux modèles : les rois d'abord ================= */
  const N8 = {tous: false, joueur: false, busy: false}; try { N8.tous = localStorage.getItem(CLE) === '1'; } catch (e) { void e; } /* la dernière réponse du serveur, pour ne pas attendre au démarrage */
  K3.neufs = () => K3.essai === true || N8.tous || (roi() && !N8.joueur);
  const recu = on => { if (on === N8.tous) return; N8.tous = on; try { localStorage.setItem(CLE, on ? '1' : '0'); } catch (e) { void e; } if (panelOpen === 'mod222') renderPanel(); };
  if (window.AX) AX.on.push(st => { if (typeof st.models === 'boolean') recu(st.models); });
  const refaire = () => { if (running && W && !(typeof voyage !== 'undefined' && voyage)) travel(worldId); };
  PANELS.mod222 = {title: () => '🧪 Nouveaux modèles 3D', html: () => {
    if (!roi()) return '<div class="item"><small>Réservé aux rois.</small></div>';
    return `<div class="item"><b>${N8.tous ? '✅ Tout le monde voit les nouveaux modèles' : '👑 Seuls les rois voient les nouveaux modèles'}</b><small>${N8.tous ? 'Si quelque chose ne va pas, tu peux revenir aux anciens modèles pour les joueurs.' : 'Les autres joueurs voient encore les anciens. Regarde bien, puis montre-les à tous quand tu es content.'}</small>`
      + K.row(N8.tous ? K.btn('mod222', '↩️ Garder pour les rois', 'data-on="0"', 'red') : K.btn('mod222', '🌍 Montrer à tous', 'data-on="1"', 'green')) + '</div>'
      + `<div class="item"><b>👀 Voir comme un joueur</b><small>${N8.joueur ? 'Tu vois en ce moment ce que voient les joueurs.' : 'Pour comparer : ton jeu montre ce que voient les joueurs, jusqu’à ce que tu rappuies.'}</small>${K.row(K.btn('mod222j', N8.joueur ? '👑 Revoir comme un roi' : '👀 Voir comme un joueur'))}</div>`
      + '<div class="item"><b>🗿 Galerie des modèles</b><small>Tous les monstres, armes et véhicules, à faire tourner.</small>' + K.row(K.btn('mod222g', '🗿 Ouvrir')) + '</div>'
      + '<small>Cela concerne les monstres, montures, compagnons, armes et décors. Les personnages ont leur nouveau modèle pour tout le monde. Un joueur voit le changement en arrivant sur une île.</small>';
  }};
  ACTS.mod222 = async b => { if (!roi() || N8.busy) return; N8.busy = true; const on = b.dataset.on === '1'; try { const r = await api('POST', '/admin/serveur/modeles', {on}); if (r.ok) { recu(on); K.ok(on ? '🌍 Tout le monde voit maintenant les nouveaux modèles' : '👑 Les nouveaux modèles sont de nouveau réservés aux rois'); } else K.bad(apiError(r.data)); } catch (e) { K.bad('Impossible de joindre le serveur.'); } N8.busy = false; if (panelOpen === 'mod222') renderPanel(); };
  ACTS.mod222j = () => { N8.joueur = !N8.joueur; closePanel(); refaire(); };
  ACTS.mod222g = () => openPanel('gal220');
  const pourRoi = (cmd, f) => { CMDS[cmd] = () => { if (!roi()) { log('Commande réservée à Gaspard et aux rois.', '#ff9a8b'); return; } f(); }; };
  pourRoi('/nouveauxmodeles', () => openPanel('mod222'));

  /* ================= 39. bilan de la semaine ================= */
  const B9 = {d: null, err: '', busy: false, i: -1};
  async function charger() { if (B9.busy) return; B9.busy = true; try { const r = await api('GET', '/admin/bilans'); if (r.ok && r.data && r.data.now) { B9.d = r.data; B9.err = ''; } else B9.err = apiError(r.data) || 'Impossible de charger'; } catch (e) { B9.err = 'Impossible de joindre le serveur.'; } B9.busy = false; if (panelOpen === 'bilan222') renderPanel(); }
  const ile = w => esc((WORLDS[w] && WORLDS[w].name) || w), duree = m => (m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0')), jour = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  PANELS.bilan222 = {title: () => '📊 Bilan de la semaine', html: () => {
    if (!roi()) return '<div class="item"><small>Réservé aux rois.</small></div>';
    if (!B9.d) { if (!B9.err) { charger(); return '<small>Chargement…</small>'; } return `<div class="item"><small>${esc(B9.err)}</small>${K.row(K.btn('bilan222r', 'Réessayer'))}</div>`; }
    const L = B9.d.reports || [], r = L[B9.i] || B9.d.now, av = L.find(q => q.week < r.week), fin = jour(r.week); fin.setDate(fin.getDate() + 6); const O = {day: 'numeric', month: 'long'};
    const ecart = k => { if (!av || L[B9.i] !== r) return ''; const e = r[k] - av[k]; return e ? `<small>${e > 0 ? '▲ +' : '▼ '}${e} sur la semaine d’avant</small>` : '<small>comme la semaine d’avant</small>'; };
    const case1 = (ic, l, v, sous) => `<div class="item" style="flex:1;min-width:130px;margin:0"><small>${ic} ${l}</small><b style="display:block;font-size:24px">${v}</b>${sous || ''}</div>`, max = Math.max(1, ...r.islands.map(i => i.minutes));
    return `<div class="row" style="gap:6px;flex-wrap:wrap">${[-1, ...L.keys()].map(i => K.btn('bilan222', i < 0 ? 'Cette semaine' : date(jour(L[i].week), {day: 'numeric', month: 'short'}), `data-i="${i}" aria-pressed="${B9.i === i}"`, B9.i === i ? 'green' : 'alt')).join('')}</div>`
      + `<div class="item"><b>Du ${date(jour(r.week), O)} au ${date(fin, O)}</b><small>${L[B9.i] ? 'Bilan écrit le dimanche à 20 h.' : 'La semaine n’est pas finie : ces chiffres montent encore.'}</small></div>`
      + `<div class="row" style="gap:6px;flex-wrap:wrap">${case1('🧑', 'Joueurs venus', r.players, ecart('players'))}${case1('👋', 'Invités venus', r.guests, ecart('guests'))}${case1('🆕', 'Nouveaux comptes', r.accounts, ecart('accounts'))}${case1('📈', 'Record en même temps', r.peak, r.peak_day ? `<small>${date(jour(r.peak_day), {weekday: 'long'})}</small>` : '')}</div>`
      + `<div class="item"><b>🏝️ Îles où l’on a le plus joué</b>${r.islands.length ? r.islands.map(i => `<div style="margin-top:6px"><div class="row" style="justify-content:space-between"><small>${ile(i.world)}</small><small>${duree(i.minutes)}</small></div><div style="height:8px;border-radius:4px;background:#4f7cff;width:${Math.max(2, i.minutes / max * 100)}%"></div></div>`).join('') : '<small>Pas encore de chiffres.</small>'}</div>`
      + `<div class="item"><b>🐞 Erreurs du jeu : ${r.errors}</b><small>Nouvelles cette semaine : ${r.errors_new}.</small>${r.worst.map(e => `<small style="display:block">• ${esc(e.message)} (${e.count} fois)</small>`).join('')}${K.row(K.btn('bilan222e', '🐞 Voir les erreurs'))}</div>`
      + `<div class="item"><b>🚩 Signalements : ${r.reports}</b><small>${r.reports_open} encore à regarder quand ce bilan a été fait.</small></div>`;
  }};
  ACTS.bilan222 = b => { B9.i = +b.dataset.i; renderPanel(); }; ACTS.bilan222r = () => { B9.err = ''; renderPanel(); }; ACTS.bilan222e = () => openPanel('err197');
  pourRoi('/bilan', () => { B9.d = null; B9.err = ''; B9.i = -1; openPanel('bilan222'); });
  /* un nouveau bilan est arrivé : on le dit une fois */
  async function nouveau() { if (!roi() || !(K.online && K.online())) return; await charger(); const r = B9.d && B9.d.reports && B9.d.reports[0]; if (!r) return; const D = K.data('bilan', {vu: ''}); if (D.vu === r.week) return; D.vu = r.week; K.save(); toast('📊 Le bilan de la semaine est prêt : écris /bilan', '#ffd84a'); log('📊 Le bilan de la semaine est prêt : écris /bilan', '#ffd84a'); }
  HOOK.start.push(() => setTimeout(nouveau, 9000));

  HELP_EXTRA.push({toString: () => (roi() ? '<div class="item"><b>👑 Modèles et bilan</b><small>🧪 /nouveauxmodeles : les nouveaux modèles 3D sont d’abord vus par les rois ; un bouton les montre à tous. 📊 /bilan : chaque dimanche à 20 h, les joueurs venus, les nouveaux comptes, les îles où l’on joue le plus, les erreurs et les signalements, sur une seule page.</small></div>' : '')});
  if (typeof CMD_EXTRA !== 'undefined') CMD_EXTRA.push(['Nouveaux modèles 3D (rois)', '/nouveauxmodeles', true], ['Bilan de la semaine (rois)', '/bilan', true]);
  K.tests.rois222 = () => ({N8, B9, nouveau});
})();
