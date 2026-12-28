/* ===== Le village et les amis : la radio (/radio), la gazette (/gazette) et les épreuves entre villages (/epreuves) ===== */
(() => {
  'use strict';
  const K = window.K2, NX = window.NX, {item, btn, row} = K, put = (g, m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };

  /* ================= 33. la radio de l'île ================= */
  const RA = window.nxRadio = {l: [], id: 0, t: 0}, RD = () => K.data('radio', {on: 0, n: 0});
  const styles = () => Object.keys(STYLES).filter(k => /^[a-zA-Z0-9_]{1,20}$/.test(k) && STYLES[k].name).map(k => [k, STYLES[k].name]).sort((a, b) => a[1].localeCompare(b[1]));
  const styleName = k => (STYLES[k] ? STYLES[k].name : 'Musique');
  RA.now = () => { const n = srvNow(); return RA.l.find(r => r.starts <= n && r.ends > n) || null; };
  RA.load = async () => { if (!K.online()) return; let r; try { r = await api('GET', '/radio'); } catch (e) { return; } if (r.ok) { RA.l = r.data.list; K.refresh('k2_radio'); } };
  K.poke.radio = () => RA.load();
  const mus0 = musicFor; musicFor = function () { const r = S && running && RD().on && !mgOpen ? RA.now() : null; return r && STYLES[r.style] ? r.style : mus0.apply(this, arguments); };
  /* une musique commence : on affiche la dédicace quelques secondes (à celui qui la reçoit, même s'il n'écoute pas) */
  HOOK.tick.push(dt => {
    RA.t -= dt; if (RA.t > 0) return; RA.t = 0.5; RA.full = (RA.full || 0) - 0.5; if (RA.full <= 0) { RA.full = 90; RA.load(); }
    const r = RA.now(); if ((r ? r.id : 0) !== RA.id) { RA.id = r ? r.id : 0; K.refresh('k2_radio'); if (r) { const me = r.to && account && r.to === account; if (RD().on || me) { RA.show = performance.now() + 9000; sfx('item', 0.15); } if (me && !RD().on) toast(`📻 ${r.by} te dédicace une musique : tape /radio pour l’écouter`, '#ffc933'); } }
    const on = r && RA.show > performance.now() && !panelOpen && !mgOpen; K.hud('nxradio', on ? `📻 <b>${esc(styleName(r.style))}</b><br>${esc(r.by)}${r.to ? ` pour <b>${esc(r.to)}</b>` : ''}${r.message ? `<br>« ${esc(r.message)} »` : ''}` : '', '#ff7aa8');
  });
  PANELS.k2_radio = {title: () => '📻 La radio de l’île', html: () => {
    if (!K.online()) return item('Il faut un compte en ligne', 'La radio passe la même musique chez tous les joueurs, au même moment.');
    const r = RA.now(), on = !!RD().on, mine = RA.l.some(x => x.by === account), next = RA.l.filter(x => x.starts > srvNow());
    return `<div class="item"><b>${r ? `🎵 ${esc(styleName(r.style))}` : '🎵 Rien ne passe pour l’instant'}</b><small>${r ? `Mise par ${esc(r.by)}${r.to ? ` pour ${esc(r.to)}` : ''}${r.message ? ` : « ${esc(r.message)} »` : ''} · encore ${K.mmss((r.ends - srvNow()) / 1000)}` : 'Choisis la première musique !'}</small>${row(btn('nx_raon', on ? '🔊 Tu écoutes la radio' : '🔈 Écouter la radio', '', on ? 'green' : ''))}</div>`
      + (mine ? item('Ta musique est dans la file', 'Tu pourras en remettre une quand elle sera finie.') : `<div class="item"><b>Dédicacer une musique</b>${row(K.select('nxrast', styles(), 'village'))}${row(K.input('nxrato', 'Pour qui ? (pseudo, facultatif)', 32) + K.input('nxramsg', 'Ton petit mot (facultatif)', 80))}${row(btn('nx_raput', '💌 Envoyer à la radio', '', 'green'))}<small>Elle dure 1 minute 30. Tous ceux qui écoutent l’entendent en même temps.</small></div>`)
      + `<div class="item"><b>À suivre (${next.length})</b>${next.map((x, i) => row(`<small style="flex:1">${i + 1}. ${esc(styleName(x.style))} · ${esc(x.by)}${x.to ? ` pour ${esc(x.to)}` : ''}</small>`)).join('') || '<small>Personne n’attend.</small>'}${RA.l.filter(x => x.by === account || IS_ADMIN).map(x => row(btn('nx_radel', `🗑️ Enlever « ${esc(styleName(x.style))} »`, ` data-k="${x.id}"`, 'alt'))).join('')}</div>`;
  }};
  ACTS.nx_raon = () => { RD().on = RD().on ? 0 : 1; K.save(); if (RD().on) RA.show = performance.now() + 9000; renderPanel(); };
  ACTS.nx_raput = async b => { b.disabled = true; const d = await K.call('POST', '/radio', {style: K.val('nxrast'), to: K.val('nxrato') || null, message: K.val('nxramsg') || null}); b.disabled = false; if (!d) return; RA.l = d.list; RD().on = 1; RD().n++; K.save(); achCheck(); toast('💌 Ta musique est à la radio !', '#7ee0a1'); renderPanel(); };
  ACTS.nx_radel = async b => { const d = await K.call('POST', `/radio/${b.dataset.k}/enlever`, {}); if (d) { RA.l = d.list; renderPanel(); } };
  K.add({cmd: '/radio', alias: ['/dedicace'], panel: 'k2_radio', cat: 'amis', title: '📻 La radio de l’île', desc: 'Dédicace une musique à un ami : tous ceux qui écoutent l’entendent en même temps.'});

  /* ================= 34. la gazette du village ================= */
  const GZ = window.nxGazette = {d: null, no: 0}, GD = () => K.data('gazette', {seen: ''});
  GZ.load = async quiet => {
    if (!K.online()) return; let r; try { r = await api('GET', '/village/journal'); } catch (e) { GZ.err = true; K.refresh('k2_gazette'); return; } GZ.no = r.status === 404 ? 1 : 0; const bon = r.ok && r.data && Array.isArray(r.data.records); GZ.d = bon ? r.data : null; GZ.err = !bon && !GZ.no;
    if (GZ.d && quiet && GD().seen !== String(GZ.d.week)) toast('🗞️ La gazette du village est sortie : tape /gazette', '#ffc933'); K.refresh('k2_gazette');
  };
  const GAMES = {duels: 'aux duels'}, gname = g => GAMES[g] || (NX.gname && NX.gname[g]) || g;
  const col = (t, h) => `<div style="break-inside:avoid;margin:0 0 12px"><div style="font:800 17px Georgia,serif;border-bottom:2px solid #3a2a18;margin-bottom:4px">${t}</div><div style="font:15px/1.4 Georgia,serif">${h}</div></div>`;
  ACTS.gaz288 = () => { GZ.err = false; renderPanel(); GZ.load(); };
  PANELS.k2_gazette = {title: () => '🗞️ La gazette du village', html: () => {
    if (!K.online()) return item('Il faut un compte en ligne', 'La gazette raconte la semaine de ton village.'); if (GZ.no) return item('Tu n’as pas encore de village', 'Rejoins un village avec /village : sa gazette sort chaque dimanche matin.'); const d = GZ.d; if (!d) return GZ.err ? K.panne('gaz288') : item('Chargement…', '');
    const names = l => l.map(esc).join(', '), s = n => (n > 1 ? 's' : ''), w = d.war;
    let h = d.photo ? col('📷 La photo de la semaine', `<img src="${esc(d.photo.data)}" alt="Photo de ${esc(d.photo.pseudo)}" style="width:100%;border:3px solid #3a2a18;box-sizing:border-box"><i>${esc(d.photo.caption || '')} (${esc(d.photo.pseudo)})</i>`) : '';
    if (w) h += col('⚔️ Village contre village', w === d.village ? 'Notre village a gagné les épreuves ! La statue est sur la place.' : `Le village ${esc(w)} a gagné cette fois. La revanche est pour le mois prochain !`);
    h += col('🏆 Les records', d.records.length ? d.records.map(r => `<b>${esc(r.pseudo)}</b> : ${fmt(r.score)} (${esc(gname(r.game))})`).join('<br>') : 'Aucun record cette semaine. Qui se lance ?');
    h += col('⚔️ Nos combattants', `${d.kills ? `Le village a battu ${fmt(d.kills)} monstre${s(d.kills)}.` : 'Les monstres ont été tranquilles.'}${d.duels ? ` <b>${esc(d.duels.pseudo)}</b> a gagné ${d.duels.n} duel${s(d.duels.n)}.` : ''}`);
    if (d.falls) h += col('🙈 La bêtise de la semaine', `<b>${esc(d.falls.pseudo)}</b> s’est fait battre ${d.falls.n} fois par des monstres. On ne se moque pas (enfin, un peu).`);
    if (d.mayor) h += col('🎖️ La mairie', `<b>${esc(d.mayor)}</b> aide le chef du village.`);
    if (d.arrivals && d.arrivals.length) h += col('👋 Bienvenue', `${names(d.arrivals)} ${d.arrivals.length > 1 ? 'ont rejoint' : 'a rejoint'} le village.`);
    if (d.bingo && d.bingo.length) h += col('🎱 Le bingo', `Bravo à ${names(d.bingo.map(b => b.pseudo || b))} !`);
    return `<div style="background:#f5ead0;color:#2a1c0e;border:3px solid #3a2a18;padding:14px;border-radius:4px"><div style="text-align:center;border-bottom:4px double #3a2a18;padding-bottom:8px;margin-bottom:10px"><div style="font:900 clamp(22px,6vw,34px) Georgia,serif">La Gazette · ${esc(d.village)}</div><small style="color:#5a4630">Numéro du ${new Date(d.out_ms).toLocaleDateString(window.LANG === 'en' ? 'en-GB' : 'fr-FR', {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris'})} · prochain numéro dans ${Math.max(1, Math.ceil((d.next_ms - srvNow()) / 864e5))} jour${s(Math.ceil((d.next_ms - srvNow()) / 864e5))}</small></div><div style="columns:240px 2;column-gap:18px">${h}</div></div>`;
  }};
  K.add({cmd: '/gazette', alias: ['/journalduvillage'], panel: 'k2_gazette', cat: 'amis', title: '🗞️ La gazette du village', desc: 'Chaque dimanche matin, un petit journal raconte la semaine de ton village.'});

  /* ================= 35. village contre village ================= */
  const EP = window.nxEpreuves = {d: null, n: 0, t: 5}, TR = {chasse: ['⚔️ La grande chasse', 'Bats des monstres : 1 point chacun.'], recolte: ['🪓 La récolte', 'Coupe du bois, casse des rochers et récolte ton potager : 1 point chacun.'], jeux: ['🎮 La journée des jeux', 'Finis des mini-jeux : 8 points chacun.'], peche: ['🎣 La grande pêche', 'Attrape des poissons : 4 points chacun.'], tout: ['🌟 Le grand final', 'Aujourd’hui, tout rapporte des points !']};
  const PT = {kill: ['chasse', 1], ore: ['recolte', 1], wood: ['recolte', 1], fish: ['peche', 4], mg: ['jeux', 8]};
  EP.load = async () => { if (!K.online()) return; let r; try { r = await api('GET', '/village/epreuves'); } catch (e) { return; } if (r.ok) { EP.d = r.data; statue(); K.refresh('k2_epreuves'); } };
  K.poke.epreuves = () => EP.load();
  const live = () => EP.d && EP.d.war && !EP.d.war.done && EP.d.war.trial ? EP.d.war : null;
  EP.add = (kind, n) => { const w = live(), p = PT[kind]; if (!w || !p || (w.trial !== p[0] && w.trial !== 'tout') || w.mine + EP.n >= EP.d.max) return; EP.n += p[1] * (n || 1); };
  const dev0 = dailyEv; dailyEv = function (ev, n) { try { EP.add(ev, n); } catch (e) { void e; } return dev0.apply(this, arguments); };
  let lastG = 0; const game = () => { if (performance.now() - lastG < 8000) return; lastG = performance.now(); EP.add('mg', 1); }; /* un mini-jeu fini donne parfois un score et une récompense : on ne compte qu'une fois */
  const sc0 = NX.score; NX.score = function () { game(); return sc0.apply(this, arguments); }; const py0 = NX.pay; NX.pay = function () { const g = py0.apply(this, arguments); if (g) game(); return g; };
  const gh0 = gardenHarvest; gardenHarvest = function () { const a = (S.garden && S.garden.harvests) || 0, r = gh0.apply(this, arguments); if (((S.garden && S.garden.harvests) || 0) > a) EP.add('wood', 1); return r; };
  EP.send = async () => { const w = live(); if (!w || EP.n < 1 || EP.busy) return; EP.busy = 1; const n = Math.min(60, Math.floor(EP.n)); EP.n -= n; let r; try { r = await api('POST', '/village/epreuves', {trial: w.trial, n}); } catch (e) { EP.n += n; } EP.busy = 0; if (!r) return; if (r.ok) { EP.d = r.data; toast(`🏘️ +${n} point${n > 1 ? 's' : ''} pour ton village`, '#7ee0a1'); K.refresh('k2_epreuves'); } else { EP.n = 0; EP.load(); } };
  HOOK.tick.push(dt => { EP.t -= dt; if (EP.t > 0) return; EP.t = 12; EP.send(); EP.full = (EP.full || 0) - 12; if (EP.full <= 0) { EP.full = 600; EP.load(); if (K.online() && !GZ.d && !GZ.no) GZ.load(true); } });
  /* la statue du village gagnant, sur la place */
  const statue = () => {
    if (EP.g) { if (EP.g.parent) EP.g.parent.remove(EP.g); if (EP.lb) { EP.lb.el.remove(); const i = labels.indexOf(EP.lb); if (i >= 0) labels.splice(i, 1); } EP.g = EP.lb = null; }
    if (worldId !== 'base' || !window.vil131 || !window.vil131.on || (MP.visit && MP.visit.vguest) || !EP.d || !EP.d.statue) return; const p = EP.p || (EP.p = K.spot('statue', [[8, 12], [-8, 12], [11, 4], [-11, 4], [10, -10], [-10, -10], [0, 18]], 1.6)); if (!p) return;
    const g = EP.g = new THREE.Group(), au = 0xffc933; worldGroup.add(g); g.position.set(p.x, hAt(p.x, p.z), p.z); g.rotation.y = Math.atan2(-p.x, -p.z) + Math.PI; put(g, CYL(1.5, 1.7, 0.5, 0x8a8f9f, 8), 0, 0.25, 0); put(g, CYL(1.1, 1.3, 0.7, 0xc9ccd6, 8), 0, 0.85, 0);
    const h = makeHumanoid({skin: au, shirt: au, pants: 0xe0a51c, hair: au, eyes: 0x8a5f00}); h.g.userData.isHuman = false; h.armL.rotation.x = h.armR.rotation.x = -2.9; put(g, h.g, 0, 1.2, 0); const c = put(g, new THREE.Group(), 0, 4.7, 0); put(c, CYL(0.55, 0.22, 0.7, 0xffe27a, 14), 0, 0.3, 0); put(c, CYL(0.3, 0.36, 0.16, 0xe0a51c, 12), 0, -0.12, 0); [-1, 1].forEach(s => { put(c, mesh(new THREE.TorusGeometry(0.22, 0.06, 6, 14), 0xffe27a), s * 0.56, 0.36, 0); }); const gl = put(g, glowSprite(0xffe27a, 3.4), 0, 5, 0); gl.material.opacity = 0.45;
    EP.lb = addLabel(g, 6.4, '🏆 Village gagnant', 'npc'); if (!EP.col || !colliders.includes(EP.col)) { EP.col = {x: p.x, z: p.z, r: 1.7}; colliders.push(EP.col); }
  };
  EP.statue = statue; HOOK.world.push(() => { EP.g = EP.lb = EP.p = EP.col = null; if (worldId === 'base') statue(); });
  const days = ms => { const h = Math.max(1, Math.ceil((ms - srvNow()) / 36e5)); return h > 48 ? `${Math.ceil(h / 24)} jours` : `${h} heure${h > 1 ? 's' : ''}`; };
  PANELS.k2_epreuves = {title: () => '🏘️ Village contre village', html: () => {
    if (!K.online()) return item('Il faut un compte en ligne', 'Les épreuves opposent deux villages.'); const d = EP.d; if (!d) return item('Chargement…', ''); if (!d.village) return item('Tu n’as pas encore de village', 'Rejoins ou crée un village avec /village pour participer.');
    const w = d.war, adm = IS_ADMIN && S.cheats && (!w || w.done) ? row(btn('nx_epstart', '👑 Lancer les épreuves maintenant', '', 'violet')) : '', rule = item('Comment ça marche ?', `Une fois par mois, du premier mercredi au dimanche, deux villages s’affrontent. Il y a une épreuve par jour, et ${d.max} points au plus par joueur et par jour. Le score est compté par habitant : un petit village peut gagner. Le gagnant reçoit une statue sur sa place.`);
    if (!w) return item('📅 Prochaines épreuves', `Elles commencent dans ${days(d.next_ms)}.`) + rule + adm;
    const side = (v, c) => `<div style="flex:1;min-width:130px;background:${c};color:#fff;border-radius:12px;padding:10px;text-align:center"><b>${esc(v.name)}</b><div style="font-size:30px;font-weight:900">${v.score}</div><small style="color:#fff">${v.best.map((b, i) => `${i + 1}. ${esc(b.pseudo)} · ${b.points}`).join('<br>') || 'Pas encore de points'}</small></div>`;
    return `<div class="item">${row(side(w.us, '#2456b8') + '<b>contre</b>' + side(w.them, '#a8323c'))}</div>` + (w.done ? item(w.winner === w.us.id ? '🏆 Ton village a gagné !' : w.winner ? '🥈 L’autre village a gagné' : '🤝 Égalité', `Prochaines épreuves dans ${days(d.next_ms)}.`)
      : `<div class="item"><b>Jour ${w.day + 1} sur 5 : ${TR[w.trial][0]}</b><small>${TR[w.trial][1]}</small><div style="height:14px;border-radius:8px;background:#d9dcea;overflow:hidden;border:2px solid #1d2340"><div style="height:100%;width:${Math.min(100, w.mine / d.max * 100)}%;background:#3f8a5a"></div></div><small>Tes points aujourd’hui : ${w.mine} sur ${d.max} · fin des épreuves dans ${days(w.ends_ms)}</small></div>`) + rule + adm;
  }};
  ACTS.nx_epstart = async () => { const d = await K.call('POST', '/admin/epreuves', {}); if (d) { EP.d = d; renderPanel(); toast('⚔️ Les épreuves commencent !', '#ffc933'); } };
  K.add({cmd: '/epreuves', alias: ['/villagecontrevillage'], panel: 'k2_epreuves', cat: 'amis', title: '🏘️ Village contre village', desc: 'Cinq jours d’épreuves par mois contre un autre village, avec une statue pour le gagnant.'});

  const op0 = openPanel; openPanel = function (n) { if (n === 'k2_radio') RA.load(); if (n === 'k2_epreuves') EP.load(); if (n === 'k2_gazette') { GZ.load().then(() => { if (GZ.d) { GD().seen = String(GZ.d.week); K.save(); } }); } return op0.apply(this, arguments); };
  TUTO_EXTRA.push({t: '📻 La radio', d: 'Tape /radio, choisis une musique et dédicace-la à un ami.'}, {t: '🗞️ La gazette', d: 'Chaque dimanche matin, /gazette raconte la semaine de ton village.'}, {t: '🏘️ Village contre village', d: 'Une fois par mois, gagne des points pour ton village pendant 5 jours. Tape /epreuves.'});
  ACH.push({id: 'nx_radio', name: 'Animateur radio', what: 'musiques dédicacées', t: [1, 10, 50], title: 'Voix de l’île', get: () => (S.k2 && S.k2.radio && S.k2.radio.n) || 0});
})();
