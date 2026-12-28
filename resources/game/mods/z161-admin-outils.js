/* ===== Commandes admin (4/4) : les outils rapides (tableau de bord, traverser les murs, lieux, raccourcis, annuler, voir comme un joueur, infos techniques) ===== */
(() => {
  'use strict';
  const K = K2, {item, btn, row} = K;
  const enc = encodeURIComponent;

  /* =========================== 35 : traverser les murs =========================== */
  AX.ghost = false;
  const ghostHud = () => K.hud('axGh', AX.ghost ? `👻 Tu traverses tout · ${IS_TOUCH ? '▲ monter, ▼ descendre' : 'Maj pour monter, Alt pour descendre'} · /traverser pour arrêter` : '', '#b48cff');
  const setGhost = on => { if (on && player.riding) setRiding(false); AX.ghost = !!on; AX.auSol = false; soarSet(!!on); updateFlyBtn(); ghostHud(); if (on) K.ok('👻 Tu voles à travers les murs'); else K.ok('Tu ne traverses plus les murs'); };
  AX.cmd('/traverser', '👻 Traverser les murs', 'Tu voles librement et tu passes à travers les murs, les arbres et les maisons. Retape la commande pour arrêter.', () => { closePanel(); setGhost(!AX.ghost); }, 'Outils');
  HOOK.tick.push(() => { if (!AX.ghost) return; if (!IS_ADMIN || !S.cheats) { setGhost(false); return; } if (!player.soar && !voyage && (!AX.auSol || ((keys['shift'] || FLY_UP) && !(player.inSeaB && (player.jy || 0) < SWIM_Y - 0.1)))) soarSet(true); }); /* posé par terre exprès : on y reste, Maj / ▲ pour redécoller */

  /* =========================== 36 : lieux enregistrés =========================== */
  const LI = () => K.data('axLieux', {l: []}).l;
  const go = p => AX.goTo(p.w, p.x, p.z, '📍 ' + p.n);
  PANELS.ax_places = {title: () => '📍 Mes lieux', html: () => { const L = LI(); return `<div class="item">${row(AX.in('n', 'Nom de cet endroit', 'maxlength="30" placeholder="Ma cachette"') + btn('ax_padd', '➕ Garder l’endroit où je suis', '', 'green'))}</div>` + (L.length ? L.map((p, i) => row(btn('ax_pgo', `📍 ${esc(p.n)}`, ` data-k="${i}" style="flex:1;min-width:150px"`, 'violet') + `<small>${esc(WORLDS[p.w] ? WORLDS[p.w].name : '?')}</small>` + btn('ax_pdel', '🗑️', ` data-k="${i}" aria-label="Oublier ${esc(p.n)}"`, 'alt'))).join('') : item('Aucun lieu gardé', 'Va quelque part, donne-lui un nom, puis reviens-y quand tu veux.')); }};
  const addPlace = n => { if (isBasePlace(worldId) || String(worldId).startsWith('k2')) { K.bad('Pas dans une maison ou un jeu : va sur une île'); return; } const L = LI(); n = n.slice(0, 30) || WORLDS[worldId].name; if (L.length >= 40) { K.bad('40 lieux au plus : oublies-en un'); return; } L.push({n, w: worldId, x: +player.pos.x.toFixed(1), z: +player.pos.z.toFixed(1)}); K.save(); K.ok(`📍 « ${n} » est gardé`); };
  ACTS.ax_padd = () => { addPlace(String(AX.v.n || '').trim()); AX.v.n = ''; renderPanel(); };
  ACTS.ax_pgo = b => { const p = LI()[+b.dataset.k]; if (p) go(p); }; ACTS.ax_pdel = b => { LI().splice(+b.dataset.k, 1); K.save(); renderPanel(); };
  AX.cmd('/lieux', '📍 Lieux enregistrés', 'Garde un endroit avec un nom, puis retournes-y en un clic, même sur une autre île. Exemple : /lieux Ma cachette', r => { if (!r) { AX.open('ax_places'); return; } const p = LI().find(x => norm(x.n) === norm(r)); if (p) go(p); else addPlace(r); }, 'Outils');

  /* =========================== 37 : raccourcis =========================== */
  const RA = () => K.data('axRac', {l: []}).l;
  const play = async r => { closePanel(); for (const c of r.c) { runCommand(c); await new Promise(f => setTimeout(f, 350)); } };
  PANELS.ax_short = {title: () => '⚡ Mes raccourcis', html: () => { const L = RA(); return `<div class="item">${row(AX.in('n', 'Nom du bouton', 'maxlength="30" placeholder="Fête"'))}${row([0, 1, 2, 3, 4, 5].map(i => AX.in('c' + i, `Commande ${i + 1}`, `maxlength="120"${i ? '' : ' placeholder="/bonus"'}`)).join(''))}${row(btn('ax_radd', AX.v.i === undefined ? '➕ Créer ce bouton' : '✅ Enregistrer', '', 'green'))}</div>` + (L.length ? L.map((r, i) => `<div class="item">${row(btn('ax_rgo', `⚡ ${esc(r.n)}`, ` data-k="${i}" style="flex:1;min-width:150px"`, 'violet') + btn('ax_redit', '✏️', ` data-k="${i}" aria-label="Modifier ${esc(r.n)}"`, 'alt') + btn('ax_rdel', '🗑️', ` data-k="${i}" aria-label="Supprimer ${esc(r.n)}"`, 'alt'))}<small>${r.c.map(esc).join(' · ')}</small></div>`).join('') : item('Aucun raccourci', 'Écris jusqu’à 6 commandes : elles se lancent l’une après l’autre avec un seul bouton. Tes raccourcis sont aussi dans /admin.')); }};
  ACTS.ax_radd = () => { const v = AX.v, c = [0, 1, 2, 3, 4, 5].map(i => String(v['c' + i] || '').trim()).filter(Boolean).map(x => (x.startsWith('/') ? x : '/' + x)), n = String(v.n || '').trim(); if (!n || !c.length) { K.bad('Écris un nom et au moins une commande'); return; } if (c.some(x => /^\/raccourcis/i.test(x))) { K.bad('Un raccourci ne peut pas lancer un raccourci'); return; } const L = RA(); if (v.i === undefined && L.length >= 20) { K.bad('20 raccourcis au plus'); return; } if (v.i === undefined) L.push({n, c}); else L[v.i] = {n, c}; K.save(); AX.v = {}; renderPanel(); };
  ACTS.ax_rgo = b => { const r = RA()[+b.dataset.k]; if (r) play(r); }; ACTS.ax_rdel = b => { RA().splice(+b.dataset.k, 1); K.save(); AX.v = {}; renderPanel(); };
  ACTS.ax_redit = b => { const i = +b.dataset.k, r = RA()[i], v = {i, n: r.n}; r.c.forEach((c, j) => { v['c' + j] = c; }); AX.v = v; renderPanel(); };
  AX.cmd('/raccourcis', '⚡ Mes raccourcis', 'Lance plusieurs commandes d’un coup avec un seul bouton que tu crées toi-même. Exemple : /raccourcis Fête', r => { if (!r) { AX.open('ax_short'); return; } const x = RA().find(q => norm(q.n) === norm(r)); if (x) play(x); else K.bad('Ce raccourci n’existe pas'); }, 'Outils');

  /* =========================== 38 : annuler =========================== */
  AX.after = (url, body, d) => {
    const m = /^\/admin\/user\/([^/]+)\/(money|ban|freeze|warn)$/.exec(url); if (!m || !d) return; const p = decodeURIComponent(m[1]);
    if (m[2] === 'money' && d.gift) AX.did(`Donné à ${p} : ${AX.prize(body || {}) || 'des choses'}`, async () => { const r = await AX.post(`/cadeau/${d.gift}/annuler`, {}); if (r) toast(r.taken ? `Ce que ${p} avait reçu est repris` : `${p} ne l’avait pas encore reçu : c’est annulé`, '#c9bfff'); return r; });
    else if (m[2] === 'ban') AX.did(`Ban de ${p}`, () => AX.post(`/user/${enc(p)}/unban`, {}));
    else if (m[2] === 'freeze' && body && body.seconds) AX.did(`${p} gelé`, () => AX.post(`/user/${enc(p)}/freeze`, {seconds: 0}));
    else if (m[2] === 'warn' && d.id) AX.did(`Avertissement de ${p}`, () => AX.post(`/avertissement/${d.id}/annuler`, {}));
  };
  /* argent, force et niveaux que l’admin se donne à lui-même */
  const run0 = runCommand; runCommand = function (raw) {
    const own = IS_ADMIN && S && S.cheats && /^\/(argent|power|force|niveau|plusniveau|xp|experience)/i.test(String(raw).trim()), b = own && {gold: S.gold, power: S.power, level: S.level, xp: S.xp}, out = run0.apply(this, arguments);
    if (b && ['gold', 'power', 'level'].some(k => S[k] !== b[k])) AX.did(`Pour toi : ${String(raw).trim()}`, () => { Object.assign(S, b); S.hp = Math.min(S.hp, maxHp()); K.save(); return true; }); return out;
  };
  const undo = async i => { const u = AX.undo[i]; if (!u) { K.bad('Rien à annuler'); return; } AX.undo.splice(i, 1); const r = await u.fn(); if (r) K.ok(`↩️ Annulé : ${u.label}`); else AX.undo.splice(i, 0, u); await AX.poll(); K.refresh('ax_undo'); };
  PANELS.ax_undo = {title: () => '↩️ Annuler', html: () => (AX.undo.length ? AX.undo.map((u, i) => `<div class="item"><b>${esc(u.label)}</b><small>${new Date(u.at).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}</small>${btn('ax_undo1', '↩️ Annuler ça', ` data-k="${i}"`, i ? 'alt' : 'red')}</div>`).join('') : item('Rien à annuler', 'Tes 15 dernières actions d’admin depuis que tu as ouvert le jeu apparaissent ici : cadeaux, bans, gels, avertissements, règles, choses posées…'))};
  ACTS.ax_undo1 = b => { b.disabled = true; undo(+b.dataset.k); };
  AX.cmd('/annuler', '↩️ Annuler ma dernière action', 'Une erreur ? Annule ce que tu viens de faire : trop d’argent donné, un mauvais ban, une île fermée, un décor posé…', () => AX.open('ax_undo'), 'Outils');

  /* =========================== 39 : voir comme un joueur =========================== */
  let kept = null;
  const backBtn = on => { let el = document.getElementById('axBackAdm'); if (!on) { if (el) el.remove(); return; } if (el) return; el = document.createElement('button'); el.id = 'axBackAdm'; el.className = 'btn violet'; el.textContent = '↩️ Redevenir admin'; el.style.cssText = 'position:fixed;left:50%;bottom:calc(150px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:29'; el.onclick = () => AX.viewBack(); document.body.appendChild(el); };
  AX.viewBack = () => { if (!kept) return; const k = kept; kept = null; IS_ADMIN = k.a; IS_OWNER = k.o; IS_ROOT = k.r; S.cheats = k.c; const bs = document.getElementById('bSpawn'); if (bs) bs.style.display = IS_ADMIN ? '' : 'none'; renderChips(); refreshHud(true); backBtn(false); K.ok('👑 Tu es de nouveau admin'); };
  const asPlayer = () => { if (kept) return; if (AX.ghost) setGhost(false); if (player.soar && !(player.riding && mountObj && mountObj.def.fly)) soarSet(false); kept = {a: IS_ADMIN, o: IS_OWNER, r: IS_ROOT, c: S.cheats}; IS_OWNER = IS_ROOT = IS_ADMIN = false; const bs = document.getElementById('bSpawn'); if (bs) bs.style.display = 'none'; closePanel(); renderChips(); refreshHud(true); backBtn(true); toast('👀 Tu vois le jeu comme un joueur normal', '#c9bfff'); };
  /* débutant : une vraie nouvelle partie dans un cadre à part, qui n’enregistre rien */
  const asNew = () => {
    if (document.getElementById('axNew')) return; closePanel(); mgOpen = true; Object.keys(keys).forEach(k => { keys[k] = false; });
    const el = document.createElement('div'); el.id = 'axNew'; el.style.cssText = 'position:fixed;inset:0;z-index:9000;background:#1d2340;display:flex;flex-direction:column';
    el.innerHTML = `<div class="row" style="padding:6px 10px;gap:8px;align-items:center;color:#fff"><b style="flex:1">🐣 Le jeu d’un débutant : rien n’est enregistré</b><button class="btn red" style="min-height:44px">Fermer</button></div><iframe name="arcane-debutant" title="Le jeu d’un débutant" allow="gamepad; autoplay; fullscreen" style="flex:1;border:0;width:100%"></iframe>`;
    el.querySelector('button').onclick = () => { el.remove(); mgOpen = false; }; document.body.appendChild(el); const f = el.querySelector('iframe'); f.src = location.pathname === '/duo' ? '/' : location.pathname; f.onload = () => { try { f.contentWindow.focus(); } catch (e) { void e; } };
  };
  if (window.AX_NEW) { let n = 0; const t = setInterval(() => { const g = document.getElementById('guestGo'); if (running || ++n > 40) { clearInterval(t); return; } if (g && g.offsetParent) g.click(); }, 500); }
  PANELS.ax_view = {title: () => '👀 Voir comme un joueur', html: () => `<div class="item"><b>Un joueur normal</b><small>Ta partie, mais sans aucun pouvoir d’admin : les boutons, les commandes et le nom d’admin disparaissent. Un bouton te rend tes pouvoirs.</small>${btn('ax_asp', '👀 Voir comme un joueur', '', 'green')}</div><div class="item"><b>Un débutant</b><small>Une nouvelle partie au niveau 1, avec le tutoriel. Ta partie à toi ne change pas.</small>${btn('ax_asn', '🐣 Voir comme un débutant', '', 'green')}</div>`};
  ACTS.ax_asp = asPlayer; ACTS.ax_asn = asNew;
  AX.cmd('/vuejoueur', '👀 Voir comme un joueur', 'Cache tes pouvoirs d’admin pour voir le jeu comme un joueur normal, ou ouvre la partie d’un débutant.', () => AX.open('ax_view'), 'Outils');

  /* =========================== 40 : infos techniques =========================== */
  const T = {on: false, n: 0, fps: 0, t: performance.now(), ping: null, errs: 0};
  window.addEventListener('error', () => { T.errs++; });
  const lines = () => { const r = renderer.info.render; return [['Jeu', 'v' + GAME_VERSION], ['Images par seconde', T.fps], ['Position', `x ${player.pos.x.toFixed(1)} · y ${(player.jy || 0).toFixed(1)} · z ${player.pos.z.toFixed(1)}`], ['Île', `${WORLDS[worldId] ? WORLDS[worldId].name : '?'} (${worldId})`], ['Monstres', `${enemies.filter(e => !e.dead).length} vivants sur ${enemies.length}`], ['Joueurs ici', MP.remotes.size + 1], ['Réponse du serveur', T.ping === null ? 'pas de connexion' : `${T.ping} ms`], ['Dessin', `${r.calls} appels · ${r.triangles.toLocaleString()} triangles`], ['Mémoire', `${renderer.info.memory.geometries} formes · ${renderer.info.memory.textures} images${performance.memory ? ` · ${Math.round(performance.memory.usedJSHeapSize / 1048576)} Mo` : ''}`], ['Écran', `${innerWidth} × ${innerHeight} · ×${devicePixelRatio}`], ['Erreurs', T.errs]]; };
  const drawInfo = () => {
    let el = document.getElementById('axInfo'); if (!T.on || !running || !W) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'axInfo'; el.style.cssText = 'position:fixed;left:calc(10px + env(safe-area-inset-left));bottom:calc(120px + env(safe-area-inset-bottom));z-index:29;background:#1d2340ee;color:#fff;border:3px solid #7cc7ff;border-radius:12px;padding:8px 10px;font:600 12px/1.5 ui-monospace,Menlo,Consolas,monospace;max-width:min(330px,calc(100vw - 20px));box-sizing:border-box'; el.innerHTML = `<div data-t></div>${row('<button class="btn green" style="min-height:36px;margin-top:6px" onclick="AX.copyInfo()">📋 Tout copier</button><button class="btn alt" style="min-height:36px;margin-top:6px" onclick="AX.info(false)">Fermer</button>')}`; document.body.appendChild(el); }
    el.querySelector('[data-t]').innerHTML = lines().map(([a, b]) => `<b style="color:#9fdcff">${a}</b> ${esc(String(b))}`).join('<br>');
  };
  AX.info = on => { T.on = on; drawInfo(); };
  AX.copyInfo = async () => { const t = lines().map(l => l.join(' : ')).concat(['Navigateur : ' + navigator.userAgent, 'Heure : ' + new Date().toLocaleString()]).join('\n'); try { await navigator.clipboard.writeText(t); K.ok('📋 Copié : colle-le dans ton message'); } catch (e) { const o = K.overlay('axCopy', 'Copie ce texte', `<textarea rows="12" style="width:100%;box-sizing:border-box" readonly>${esc(t)}</textarea>`); o.body.querySelector('textarea').select(); } };
  HOOK.tick.push(() => { T.n++; });
  setInterval(() => { const n = performance.now(); T.fps = Math.round(T.n * 1000 / (n - T.t)); T.n = 0; T.t = n; if (T.on) drawInfo(); }, 1000);
  setInterval(async () => { if (!T.on || document.hidden) return; const a = performance.now(); try { const r = await fetch('/api/serveur', {cache: 'no-store', headers: {Accept: 'application/json'}}); T.ping = r.ok ? Math.round(performance.now() - a) : null; } catch (e) { T.ping = null; } }, 5000);
  AX.cmd('/infos', '📊 Infos techniques', 'Images par seconde, position, nombre de monstres, temps de réponse du serveur, avec un bouton pour tout copier et me signaler un bug.', () => { closePanel(); AX.info(!T.on); }, 'Outils');

  CMDS['/creationsavalider'] = () => { if (!K.admin()) return; runCommand('/quetesjoueurs'); ACTS.k2_qtab({dataset: {k: 'admin'}}); };

  /* =========================== 8 : le tableau de bord =========================== */
  const D = {d: null}, FAV = () => K.data('axFav', {l: ['/bonus', '/quizdirect', '/poser', '/annuler']}).l;
  const load = async () => { const d = await K.call('GET', '/admin/tableau'); if (d) { D.d = d; K.refresh('ax_home'); } };
  const run1 = (cmd, txt, cls) => btn('ax_run', txt, ` data-c="${esc(cmd)}"`, cls || 'alt');
  /* liste 8 : chercher un bouton, les préférés tout en haut, et les autres rangés dans des tiroirs fermés */
  const HQ = {q: ''}, hn = t => norm(String(t || ''));
  const line = (x, f) => { const on = f.includes(x.cmd); return `<div class="axl"><div class="row" style="flex-wrap:nowrap;gap:6px">${btn('ax_star', on ? '★' : '☆', ` data-c="${x.cmd}" aria-label="Préféré : ${esc(x.title)}" aria-pressed="${on}"`, on ? 'green' : 'alt')}<button class="btn alt" data-act="ax_run" data-c="${esc(x.cmd)}" style="flex:1;min-width:0;text-align:left">${x.title}</button></div><small>${x.desc}</small></div>`; };
  const all = () => AX.list.filter(x => x.cmd !== '/admin');
  const found = () => {
    const q = hn(HQ.q.trim()), f = FAV(); if (!q) return '';
    const L = all().filter(x => hn(x.title + ' ' + x.cmd + ' ' + x.desc).includes(q)).sort((a, b) => hn(b.title).includes(q) - hn(a.title).includes(q));
    return `<div class="item"><b>🔎 ${L.length} résultat${L.length > 1 ? 's' : ''}</b>${L.map(x => line(x, f)).join('') || '<small>Aucun bouton de ce nom.</small>'}</div>`;
  };
  const drawers = () => { const f = FAV(); return [...new Set(all().map(x => x.cat))].map(c => { const L = all().filter(x => x.cat === c); return K.fold('ax_' + c, `${c} (${L.length})`, L.map(x => line(x, f)).join('')); }).join(''); };
  const st = document.createElement('style'); st.textContent = '.axl{padding:6px 0;border-top:1px solid rgba(29,35,64,.14)}.axl small{display:block;margin-top:4px}@media(min-width:700px){#axRest details[open] .axl,#axRest .item>.axl{display:grid;grid-template-columns:minmax(260px,2fr) 3fr;gap:12px;align-items:center}.axl small{margin:0}}'; document.head.appendChild(st);
  PANELS.ax_home = {title: () => '🧭 Tableau de bord', html: () => {
    const d = D.d, wait = (n, txt, cmd) => run1(cmd, `${n ? '🔴' : '🟢'} ${txt} : ${n}`, n ? 'red' : 'alt'), f = FAV();
    return `<input id="axq" type="search" autocomplete="off" value="${esc(HQ.q)}" placeholder="🔎 Chercher un bouton : ban, cadeau, météo…" aria-label="Chercher un bouton d’admin" style="flex:none;width:100%;box-sizing:border-box;height:44px;border:3px solid var(--ink);border-radius:12px;padding:0 12px;font:inherit;font-size:16px">`
      + `<div id="axFound">${found()}</div>`
      + (AX.creer ? AX.creer() : '')
      + `<div class="item"><b>⭐ Mes boutons préférés</b>${row(f.map(c => { const x = AX.list.find(q => q.cmd === c); return x ? run1(c, x.title, 'violet') : ''; }).join('') + RA().map((r, i) => btn('ax_rgo', `⚡ ${esc(r.n)}`, ` data-k="${i}"`, 'violet')).join('') || '<small>Touche une étoile en dessous.</small>')}</div>`
      + (d ? `<div class="item"><b>À traiter</b>${row(wait(d.reports, 'Signalements', '/signalements') + wait(d.questions, 'Questions', '/questions') + wait(d.appeals, 'Demandes de pardon', '/pardons') + wait(d.creations, 'Créations à valider', '/creationsavalider') + wait(d.cheats || 0, 'Triche possible', '/surveiller') + run1('/suspects', '🕵️ Comptes suspects'))}</div>
      <div class="item"><b>🟢 ${d.online.length} joueur${d.online.length > 1 ? 's' : ''} connecté${d.online.length > 1 ? 's' : ''} · ${d.guests} invité${d.guests > 1 ? 's' : ''}</b><small>${d.accounts} comptes, ${d.new_today} nouveau${d.new_today > 1 ? 'x' : ''} aujourd’hui</small>${row(d.online.slice(0, 30).map(p => run1('/user_' + p.pseudo, `${esc(p.pseudo)} · ${esc(WORLDS[p.world] ? WORLDS[p.world].name : 'maison')}`)).join('') || '<small>Personne d’autre pour l’instant.</small>')}</div>` : item('Chargement…', ''))
      + `<div id="axRest" style="display:flex;flex-direction:column;gap:8px">${drawers()}</div>`;
  }};
  document.addEventListener('input', e => { if (!e.target || e.target.id !== 'axq') return; HQ.q = e.target.value; const r = document.getElementById('axFound'); if (r) r.innerHTML = found(); });
  document.addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target || e.target.id !== 'axq') return; const b = document.querySelector('#axFound [data-act="ax_run"]'); if (b) b.click(); });
  ACTS.ax_run = b => { const c = b.dataset.c; closePanel(); runCommand(c); };
  ACTS.ax_star = b => { const f = FAV(), c = b.dataset.c, i = f.indexOf(c); if (i >= 0) f.splice(i, 1); else if (f.length >= 12) { K.bad('12 boutons préférés au plus'); return; } else f.push(c); K.save(); renderPanel(); };
  ACTS.ax_home = () => runCommand('/admin');
  AX.cmd('/admin', '🧭 Tableau de bord', 'Une seule page pour chercher un bouton d’admin, retrouver tes préférés, voir ce qu’il y a à traiter et qui est connecté.', r => { if (r) { runCommand('/admin_' + r); return; } D.d = null; HQ.q = ''; AX.open('ax_home'); load(); }, 'Gérer');
})();
