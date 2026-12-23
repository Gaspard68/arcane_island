/* ===== Commandes admin (2/4) : les animations en direct (rassembler, quiz, trésor, boss joué par l’admin, tirage au sort, compte à rebours, faire parler) ===== */
(() => {
  'use strict';
  const K = K2, {item, btn, row} = K;
  const post = AX.post;
  const st0 = document.createElement('style');
  st0.textContent = `.axCard{position:fixed;left:50%;top:calc(96px + env(safe-area-inset-top));transform:translateX(-50%);z-index:29;width:min(430px,calc(100vw - 24px));box-sizing:border-box;background:#fffdf6;color:#1d2340;border:4px solid #1d2340;border-radius:18px;padding:10px 12px;font:600 15px system-ui,sans-serif;text-align:center;box-shadow:0 6px 0 #1d2340}
.axCard h3{margin:2px 0 8px;font-size:18px;line-height:1.25}.axCard .btn{min-height:46px}.axAns{display:grid;grid-template-columns:1fr 1fr;gap:8px}.axAns .btn{white-space:normal;color:#1d2340}
.axBar{height:8px;border-radius:9px;background:#d9dcec;overflow:hidden;margin-top:9px}.axBar i{display:block;height:100%;background:#8f7bff}
#axBoss{position:fixed;left:50%;top:calc(92px + env(safe-area-inset-top));transform:translateX(-50%);z-index:28;width:min(560px,calc(100vw - 24px));pointer-events:none;text-align:center;font:800 17px system-ui,sans-serif;color:#fff;text-shadow:0 2px 0 #1d2340,0 0 6px #1d2340}
#axBoss div{height:24px;border:4px solid #1d2340;border-radius:14px;background:#3a2233;overflow:hidden;margin-top:4px}#axBoss i{display:block;height:100%;background:linear-gradient(#ff8a6b,#e2382f);transition:width .3s}
#axCount{position:fixed;inset:0;z-index:28;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;color:#fff;text-align:center;padding:16px;box-sizing:border-box;text-shadow:0 5px 0 #1d2340,0 0 22px #1d2340}
#axCount b{font:900 min(46vw,250px)/1 system-ui,sans-serif}#axCount span{font:800 24px system-ui,sans-serif}@media(prefers-reduced-motion:no-preference){#axCount b.pop{animation:axpop .9s ease-out}}@keyframes axpop{0%{transform:scale(1.6);opacity:.2}30%{transform:scale(1);opacity:1}100%{opacity:.85}}
@media(max-height:480px){.axCard,#axBoss{top:8px}#axCount b{font-size:48vh}}`;
  document.head.appendChild(st0);
  const card = (id, html) => { let el = document.getElementById(id); if (!html) { if (el) el.remove(); return null; } if (!el) { el = document.createElement('div'); el.id = id; el.className = 'axCard pe'; el.setAttribute('role', 'status'); document.body.appendChild(el); } if (el._h !== html) { el._h = html; el.innerHTML = html; } return el; };
  const shows = () => (AX.st && AX.st.shows) || [];
  const show = (type, on) => shows().find(s => s.type === type && (on === undefined || s.on === on));
  const names = l => (l.length ? l.map(esc).join(', ') : 'personne');
  const prize = g => (g ? [g.gold ? `${fmt(g.gold)} $` : '', g.power ? `${fmt(g.power)} de force` : '', ...(g.items || []).map(i => `${i.qty} × ${i.label || mkName(i.kind, i.key, i.level || 1)}`)].filter(Boolean).join(', ') : '');
  AX.prize = prize;
  const start = async (body, ok) => { const d = await post('/direct', body); if (!d) return false; AX.did(ok, () => post(`/direct/${d.id}/stop`, {})); K.ok(ok + ' : c’est parti !'); closePanel(); AX.poll(); return true; };
  const stopBtn = s => item(`En cours, lancé par ${esc(s.by)}`, 'Il faut l’arrêter ou attendre la fin pour en lancer un autre.') + row(btn('ax_stop', '⛔ Arrêter', ` data-k="${s.id}"`, 'red'));
  ACTS.ax_stop = async b => { if (await post(`/direct/${+b.dataset.k}/stop`, {})) { K.ok('Arrêté'); await AX.poll(); renderPanel(); } };
  const nWin = () => AX.sel('win', 'Combien de gagnants ?', [1, 2, 3, 5, 10].map(n => [String(n), String(n)]));
  const giftTo = (title, ok, free, top, send) => AX.basket('gagnants', {title, ok, free, top, send});

  /* =========================== 19 : rassembler =========================== */
  let call = null;
  AX.remote.gather = c => { call = Object.assign({until: performance.now() + 60000}, c); sfx('level', 0.3); };
  const drawCall = () => {
    if (call && performance.now() > call.until) call = null;
    const busy = ['axQuiz', 'axWheel'].some(i => document.getElementById(i)); /* une seule carte à la fois */
    const ok = call && !busy && running && !mgOpen && !voyage && !panelOpen;
    card('axCall', ok ? `<h3>📣 ${esc(call.by)} rassemble tout le monde</h3>${call.text ? `<p style="margin:0 0 8px">« ${esc(call.text)} »</p>` : ''}<small>Sur ${esc(WORLDS[call.world] ? WORLDS[call.world].name : 'une île')}</small>${row('<button class="btn green" style="flex:1" onclick="AX.come(true)">✅ J’y vais</button><button class="btn alt" style="flex:1" onclick="AX.come(false)">Non merci</button>')}` : '');
  };
  AX.come = yes => { const c = call; call = null; drawCall(); if (!c || !yes) return; if (player.riding) setRiding(false); const a = Math.random() * 6.28, p = {x: c.x + Math.cos(a) * 3, z: c.z + Math.sin(a) * 3}; AX.goTo(c.world, p.x, p.z, `📣 Avec ${c.by}`); };
  AX.cmd('/rassembler', '📣 Rassembler les joueurs', 'Envoie une invitation à tous les joueurs de ta session : chacun choisit de venir près de toi ou de refuser.', async r => {
    if (isBasePlace(worldId) || String(worldId).startsWith('k2')) { K.bad('Pas depuis une maison ou un jeu : va sur une île'); return; }
    const d = await post('/rassembler', {world: worldId, x: +player.pos.x.toFixed(1), z: +player.pos.z.toFixed(1), text: r.slice(0, 120)}); if (d) K.ok(`📣 Invitation envoyée à ${d.n} joueur${d.n > 1 ? 's' : ''}`);
  }, 'Animer');

  /* =========================== 20 : quiz en direct =========================== */
  const LET = ['🔴', '🔵', '🟡', '🟢'], COL = ['#ffb3a7', '#a9d1ff', '#ffe59a', '#b6efb0'], mine = {};
  PANELS.ax_quiz = {title: () => '❓ Quiz en direct', html: () => {
    const s = show('quiz', true); if (s) return stopBtn(s);
    return `<div class="item">${row(AX.in('question', 'Ta question', 'maxlength="160"'))}${row([0, 1, 2, 3].map(i => AX.in('a' + i, `${LET[i]} Réponse ${i + 1}`, 'maxlength="60"')).join(''))}${row(AX.sel('good', 'La bonne réponse', LET.map((l, i) => [String(i), `${l} Réponse ${i + 1}`])) + AX.sel('seconds', 'Temps pour répondre', [['10', '10 secondes'], ['20', '20 secondes'], ['30', '30 secondes'], ['60', '1 minute']], '20') + nWin())}${row(btn('ax_quiz', '➡️ Choisir le prix', '', 'green'))}</div>` + item('Comment ça marche', 'La question s’affiche chez tous les joueurs du serveur. Les plus rapides à trouver la bonne réponse gagnent le prix.');
  }};
  ACTS.ax_quiz = () => {
    const v = AX.v, a = [0, 1, 2, 3].map(i => String(v['a' + i] || '').trim()); if (String(v.question || '').trim().length < 3 || a.some(x => !x)) { K.bad('Écris la question et les 4 réponses'); return; }
    const body = {type: 'quiz', question: v.question.trim(), answers: a, good: +v.good, seconds: +v.seconds, winners: +v.win};
    giftTo('❓ Le prix du quiz', '❓ Lancer le quiz', 'Lancer sans prix', () => `<b>${esc(body.question)}</b><small>Choisis ce que gagnent les plus rapides.</small>`, p => start(Object.assign(body, p), 'Quiz en direct'));
  };
  AX.cmd('/quizdirect', '❓ Quiz en direct', 'Pose une question avec 4 réponses à tout le serveur. Les plus rapides gagnent ce que tu as choisi.', () => { AX.open('ax_quiz'); AX.poll(); }, 'Animer');
  AX.answer = async i => { const s = show('quiz', true); if (!s || s.mine || mine[s.id] !== undefined) return; mine[s.id] = i; sfx('select', 0.2); draw(); const d = await K.call('POST', `/direct/${s.id}/jouer`, {v: i}); if (!d) delete mine[s.id]; draw(); };
  K.pad.push((i, p) => { const s = show('quiz', true), a = {12: 0, 15: 1, 13: 2, 14: 3}[i]; if (a === undefined || !s || s.mine || mine[s.id] !== undefined || srvNow() < s.start || srvNow() > s.end) return false; if (p) AX.answer(a); return true; });
  const hasPad = () => { try { return [...navigator.getGamepads()].some(Boolean); } catch (e) { return false; } };
  function drawQuiz(now) {
    const s = show('quiz'); if (!s || !running) return card('axQuiz', '');
    if (s.on && now < s.start) return card('axQuiz', `<h3>❓ Quiz en direct !</h3><small>Prépare-toi, la question arrive…</small>`);
    if (s.on) {
      const left = s.end - now, my = mine[s.id], pad = hasPad() ? ['⬆️ ', '➡️ ', '⬇️ ', '⬅️ '] : ['', '', '', ''];
      const el = card('axQuiz', `<h3>${esc(s.data.question)}</h3><div class="axAns">${s.data.answers.map((a, i) => `<button class="btn" style="background:${COL[i]};${my === undefined || my === i ? '' : 'opacity:.4'}" ${my !== undefined || s.mine || left <= 0 ? 'disabled' : ''} onclick="AX.answer(${i})">${pad[i]}${LET[i]} ${esc(a)}</button>`).join('')}</div><small>${s.mine ? 'C’est ton quiz : tu ne joues pas.' : my !== undefined ? 'Réponse envoyée !' : s.gift ? '🎁 À gagner : ' + esc(prize(s.gift)) : 'Sois le plus rapide !'}</small><div class="axBar"><i></i></div>`);
      el.querySelector('i').style.width = Math.max(0, 100 * left / (s.end - s.start)) + '%'; return el;
    }
    if (!s.result) return card('axQuiz', '');
    const ok = s.data.good === mine[s.id];
    return card('axQuiz', `<h3>${LET[s.data.good]} ${esc(s.data.answers[s.data.good])}</h3><p style="margin:0">${mine[s.id] === undefined ? '' : ok ? '✅ Bonne réponse !<br>' : '❌ Raté !<br>'}🏆 ${names(s.result.won)}</p><small>${s.result.n} réponse${s.result.n > 1 ? 's' : ''}</small>`);
  }

  /* =========================== 21 : cacher un trésor =========================== */
  const chest = {id: 0, g: null, it: null, world: null};
  const dropChest = () => { if (!chest.g) return; if (chest.g.parent) chest.g.parent.remove(chest.g); const i = interactables.indexOf(chest.it); if (i >= 0) interactables.splice(i, 1); chest.g = null; chest.id = 0; };
  const openChest = async () => { const s = show('tresor', true); if (!s) return; if (s.mine) { K.bad('C’est toi qui l’as caché !'); return; } const d = await K.call('POST', `/direct/${s.id}/jouer`, {v: 1}); if (d && d.won) { sfx('chest', 0.4); sparks(chest.g.position, 0xffd84a, 30, 2); toast('🎉 Tu as trouvé le trésor ! Le prix arrive.', '#ffd84a'); AX.poll(); } };
  function placeChest() {
    const s = show('tresor', true), here = s && s.data.world === worldId && s.data.x !== undefined && W && !voyage;
    if (!here || (chest.g && (chest.id !== s.id || chest.world !== worldGroup))) dropChest(); if (!here || chest.g) return;
    const g = new THREE.Group(), {x, z} = s.data; g.position.set(x, groundAt(x, z), z);
    const b1 = B(1.3, 0.7, 0.85, 0x8b5a2b); b1.position.y = 0.35; g.add(b1); const lid = CYL(0.43, 0.43, 1.3, 0x6b4a2e, 12); lid.rotation.z = Math.PI / 2; lid.position.y = 0.7; g.add(lid);
    [-0.45, 0.45].forEach(bx => { const r = CYL(0.46, 0.46, 0.12, 0xffc933, 12); r.rotation.z = Math.PI / 2; r.position.set(bx, 0.7, 0); g.add(r); const f = B(0.12, 0.72, 0.89, 0xffc933); f.position.set(bx, 0.35, 0); g.add(f); });
    const lock = B(0.24, 0.3, 0.1, 0xffe27a); lock.position.set(0, 0.62, 0.45); g.add(lock); const gl = glowSprite(0xffe27a, 2.2); gl.position.y = 0.9; g.add(gl);
    worldGroup.add(g); animated.push(t => { gl.material.opacity = 0.35 + Math.sin(t * 3) * 0.25; });
    chest.id = s.id; chest.g = g; chest.world = worldGroup; chest.it = {pos: new THREE.Vector3(x, 0, z), r: 3, label: 'Ouvrir le trésor caché', action: openChest}; interactables.push(chest.it);
  }
  const hudChest = now => {
    const s = show('tresor'); if (!s || !running) { K.hud('axTr', ''); return; }
    if (s.on) K.hud('axTr', `🗝️ Trésor caché ! Indice : « ${esc(s.data.hint)} »<br><small>${s.gift ? '🎁 ' + esc(prize(s.gift)) + ' · ' : ''}encore ${K.mmss((s.end - now) / 1000)}</small>`, '#ffd84a');
    else K.hud('axTr', s.result ? (s.result.won.length ? `🏆 ${names(s.result.won)} a trouvé le trésor !` : '🗝️ Personne n’a trouvé le trésor') : '', '#ffd84a');
  };
  PANELS.ax_chest = {title: () => '🗝️ Cacher un trésor', html: () => {
    const s = show('tresor', true); if (s) return stopBtn(s);
    return `<div class="item"><small>Le coffre apparaît exactement là où tu es (${esc(WORLDS[worldId] ? WORLDS[worldId].name : '')}). Le premier joueur qui l’ouvre gagne.</small>${row(AX.in('hint', 'Ton indice', 'maxlength="160" placeholder="Cherche près du grand arbre…"') + AX.sel('seconds', 'Temps pour trouver', [['300', '5 minutes'], ['900', '15 minutes'], ['1800', '30 minutes'], ['3600', '1 heure']], '900'))}${row(btn('ax_chest', '➡️ Choisir ce qu’il contient', '', 'green'))}</div>`;
  }};
  ACTS.ax_chest = () => {
    const hint = String(AX.v.hint || '').trim(); if (hint.length < 3) { K.bad('Écris un indice'); return; }
    const body = {type: 'tresor', hint, seconds: +AX.v.seconds, world: worldId, x: +player.pos.x.toFixed(1), z: +player.pos.z.toFixed(1)};
    giftTo('🗝️ Dans le coffre', '🗝️ Cacher le trésor ici', null, () => `<b>« ${esc(hint)} »</b>`, p => start(Object.assign(body, p), 'Trésor caché'));
  };
  AX.cmd('/cachertresor', '🗝️ Cacher un trésor', 'Pose un coffre là où tu es et donne un indice à tous. Le premier qui le trouve gagne ce que tu as mis dedans.', () => { if (isBasePlace(worldId) || String(worldId).startsWith('k2')) { K.bad('Pas dans une maison ou un jeu : va sur une île'); return; } AX.open('ax_chest'); AX.poll(); }, 'Animer');

  /* =========================== 23 : l’admin devient un boss =========================== */
  const BIG = 3.2, boss = {hits: 0, t: 0, atk: null, ratk: null, left: null, big: null};
  const bossShow = () => { const s = show('boss', true), n = srvNow(); return s && n >= s.start && n <= s.end ? s : null; };
  const bossAt = s => { if (s.data.world !== worldId || voyage) return null; if (s.mine) return {pos: player.pos, scale: P.g.scale}; const R1 = MP.remotes.get(s.host); return R1 ? {pos: R1.root.position, scale: R1.root.scale, R: R1} : null; };
  const slam = p => { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; puff(p.x + Math.cos(a) * 5, p.z + Math.sin(a) * 5, 0xffb38a); } sfx('meteor', 0.25); };
  function tickBoss(dt) {
    const s = bossShow(), at = s && bossAt(s), sc = at ? at.scale : null;
    if (boss.big && boss.big !== sc) { boss.big.setScalar(1); boss.big = null; }
    if (!at) { boss.atk = null; boss.ratk = null; return; }
    if (!boss.big || Math.abs(sc.x - BIG) > 0.01) { sc.setScalar(lerp(sc.x, BIG, Math.min(1, dt * 4))); boss.big = sc; }
    if (s.mine) { if (MP.atk !== boss.atk) { if (boss.atk !== null) slam(at.pos); boss.atk = MP.atk; } return; }
    const d = Math.hypot(at.pos.x - player.pos.x, at.pos.z - player.pos.z), w = WEAPONS[curWeaponId()] || {range: 3};
    if (at.R.a !== boss.ratk) { if (boss.ratk !== null) { slam(at.pos); if (d < 8 && !W.depart) hurtPlayer(Math.max(3, maxHp() * 0.09), {pos: at.pos}); } boss.ratk = at.R.a; }
    if (MP.atk !== boss.atk) { if (boss.atk !== null && d < Math.max(6, (w.range || 3) + 3.5)) { boss.hits += Math.min(5, (MP.atk - boss.atk + 1000) % 1000); dmgNum(at.pos, '💥', '#ffd84a', 6); } boss.atk = MP.atk; }
    boss.t -= dt;
    if (boss.hits && boss.t <= 0) { const v = Math.min(5, boss.hits); boss.hits = 0; boss.t = 1; api('POST', `/direct/${s.id}/jouer`, {v}).then(r => { if (r.ok && r.data.left !== undefined) { boss.left = {id: s.id, n: r.data.left}; if (r.data.left <= 0) AX.poll(); } else if (r.status >= 500) boss.hits += v; }).catch(() => { boss.hits += v; }); }
  }
  HOOK.hurt.push(() => { const s = show('boss', true); return s && s.mine ? 0 : 1; }); /* le boss ne perd que sa grande barre de vie */
  function drawBoss(now) {
    let el = document.getElementById('axBoss'); const s = show('boss'); if (!s || !running || (s.on && now > s.end)) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'axBoss'; document.body.appendChild(el); }
    if (!s.on) { el.innerHTML = s.result ? (s.result.beaten ? `🏆 ${esc(s.data.name)} est battu ! Bravo ${names(s.result.won)}` : `👹 ${esc(s.data.name)} a gagné…`) : ''; return; }
    const left = boss.left && boss.left.id === s.id ? Math.min(boss.left.n, s.data.left) : s.data.left, pc = Math.max(0, 100 * left / s.data.hp);
    el.innerHTML = now < s.start ? `👹 ${esc(s.data.name)} arrive…` : `👹 ${esc(s.data.name)}${s.data.world === worldId ? '' : ' · sur ' + esc(WORLDS[s.data.world] ? WORLDS[s.data.world].name : '?')}<div><i style="width:${pc}%"></i></div><small>${left} / ${s.data.hp} coups · ${K.mmss((s.end - now) / 1000)}</small>`;
  }
  PANELS.ax_boss = {title: () => '👹 Devenir un boss', html: () => {
    const s = show('boss', true); if (s) return stopBtn(s);
    return `<div class="item"><small>Tu deviens géant, avec une énorme barre de vie que tout le monde voit. Chaque coup d’un joueur compte pour 1. Tes attaques blessent les joueurs autour de toi.</small>${row(AX.in('name', 'Nom du boss', 'maxlength="30"', account ? 'Le terrible ' + account : '') + AX.sel('hp', 'Sa vie', [['50', '50 coups'], ['100', '100 coups'], ['200', '200 coups'], ['500', '500 coups'], ['1000', '1 000 coups'], ['3000', '3 000 coups']], '200') + AX.sel('seconds', 'Durée', [['180', '3 minutes'], ['300', '5 minutes'], ['600', '10 minutes'], ['1200', '20 minutes']], '600'))}${row(btn('ax_boss', '➡️ Choisir la récompense', '', 'green'))}</div>`;
  }};
  ACTS.ax_boss = () => { const body = {type: 'boss', name: String(AX.v.name || '').trim(), hp: +AX.v.hp, seconds: +AX.v.seconds, world: worldId}; giftTo('👹 S’ils te battent', '👹 Devenir le boss', 'Commencer sans récompense', () => '<b>Chaque joueur qui t’a touché la reçoit.</b>', p => { if (player.riding) setRiding(false); return start(Object.assign(body, p), 'Boss'); }); };
  AX.cmd('/devenirboss', '👹 Devenir un boss', 'Tu deviens un boss géant avec une énorme barre de vie, et les joueurs de ta session doivent te battre ensemble.', () => { if (W.depart || isBasePlace(worldId) || String(worldId).startsWith('k2')) { K.bad('Va d’abord sur une île où on peut se battre'); return; } AX.open('ax_boss'); AX.poll(); }, 'Animer');

  /* =========================== 24 : tirage au sort =========================== */
  PANELS.ax_draw = {title: () => '🎡 Tirage au sort', html: () => { const s = show('tirage', true); return s ? stopBtn(s) : `<div class="item"><small>Une roue tourne chez tous les joueurs, puis montre les gagnants. Les admins ne participent pas.</small>${row(nWin())}${row(btn('ax_draw', '➡️ Choisir le prix', '', 'green'))}</div>`; }};
  ACTS.ax_draw = () => { const winners = +AX.v.win; giftTo('🎡 Le prix du tirage', '🎡 Faire tourner la roue', null, () => `<b>${winners} gagnant${winners > 1 ? 's' : ''} parmi les joueurs connectés</b>`, p => start(Object.assign({type: 'tirage', winners}, p), 'Tirage au sort')); };
  AX.cmd('/tirage', '🎡 Tirage au sort', 'Choisit un ou plusieurs gagnants au hasard parmi les joueurs connectés. Une roue tourne devant tout le monde.', () => { AX.open('ax_draw'); AX.poll(); }, 'Animer');
  const WC = ['#ff8a6b', '#ffd84a', '#7ee0a1', '#7cc7ff', '#b48cff', '#ff9ac0'];
  function drawWheel(now) {
    const s = show('tirage'); if (!s || !running || document.getElementById('axQuiz')) return card('axWheel', '');
    const end = now >= s.end, el = card('axWheel', `<h3>${end ? '🏆 ' + names(s.data.won) : '🎡 Tirage au sort'}</h3><canvas width="440" height="440" style="width:min(220px,40vh)" aria-label="Roue"></canvas><br><small>${s.gift ? '🎁 ' + esc(prize(s.gift)) : ''}</small>`), c = el.querySelector('canvas'), g = c.getContext('2d');
    const L = s.data.names.length ? s.data.names : ['?'], n = L.length, seg = 2 * Math.PI / n, target = L.indexOf(s.data.won[0]), u = clamp((now - s.start) / (s.end - s.start - 400), 0, 1), e = 1 - Math.pow(1 - u, 3), a = e * (12 * Math.PI) + e * (-Math.PI / 2 - (Math.max(0, target) + 0.5) * seg);
    g.clearRect(0, 0, 440, 440); g.save(); g.translate(220, 228); g.rotate(a);
    for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 200, i * seg, (i + 1) * seg); g.fillStyle = WC[i % 6 === 0 && i === n - 1 && n > 1 ? 1 : i % 6]; g.fill(); g.lineWidth = 4; g.strokeStyle = '#1d2340'; g.stroke(); g.save(); g.rotate((i + 0.5) * seg); g.fillStyle = '#1d2340'; g.font = `800 ${Math.min(26, 12 + 90 / n)}px system-ui,sans-serif`; g.textAlign = 'right'; g.fillText(L[i], 188, 8); g.restore(); }
    g.restore(); g.fillStyle = '#1d2340'; g.beginPath(); g.moveTo(196, 2); g.lineTo(244, 2); g.lineTo(220, 48); g.fill(); g.beginPath(); g.arc(220, 228, 22, 0, 7); g.fill();
    return el;
  }

  /* =========================== 25 : compte à rebours géant, la fin au choix =========================== */
  const END = {feux: '🎆 Feu d’artifice', message: '💬 Message géant', cadeau: '🎁 Cadeau pour tous', musique: '🎵 Musique', etoiles: '🌠 Pluie d’étoiles', monstres: '👾 Vague de monstres', boss: '👑 Un boss apparaît', coffre: '🧰 Coffre au trésor', nuit: '🌙 La nuit tombe', voyage: '🌀 Voyage sur une île'};
  const kinds = b => Object.keys(ENEMIES).filter(k => !!ENEMIES[k].boss === b && !ENEMIES[k].miniboss && ENEMIES[k].name && !ENEMIES[k].hidden).map(k => [k, ENEMIES[k].name]).sort((a, c) => a[1].localeCompare(c[1]));
  AX.kinds = kinds;
  PANELS.ax_count = {title: () => '⏳ Compte à rebours', html: () => {
    const s = show('rebours', true); if (s) return stopBtn(s); const e = AX.v.e || (AX.v.e = ['feux']), has = k => e.includes(k);
    return `<div class="item">${row(AX.sel('seconds', 'Combien de temps ?', [['5', '5 secondes'], ['10', '10 secondes'], ['30', '30 secondes'], ['60', '1 minute'], ['300', '5 minutes'], ['900', '15 minutes'], ['3600', '1 heure']], '10') + AX.in('text', 'Ton message (pendant et à la fin)', 'maxlength="160"'))}</div>`
      + `<div class="item"><b>Que se passe-t-il à la fin ?</b><small>Choisis une ou plusieurs choses.</small>${row(Object.entries(END).map(([k, l]) => `<button class="btn ${has(k) ? 'green' : 'alt'}" data-act="ax_end" data-k="${k}" aria-pressed="${has(k)}">${has(k) ? '☑' : '☐'} ${l}</button>`).join(''))}${row((has('monstres') || has('boss') ? AX.sel('monster', has('boss') ? 'Quel boss ?' : 'Quel monstre ?', has('boss') ? kinds(true) : kinds(false)) : '') + (has('musique') ? AX.sel('music', 'Quelle musique ?', Object.keys(STYLES).map(k => [k, STYLES[k].name])) : '') + (has('voyage') ? AX.sel('to', 'Quelle île ?', AX.worlds()) : ''))}</div>` + row(btn('ax_count', has('cadeau') ? '➡️ Choisir le cadeau' : '⏳ Lancer', '', 'green'));
  }};
  ACTS.ax_end = b => { const e = AX.v.e, k = b.dataset.k, i = e.indexOf(k); if (i >= 0) e.splice(i, 1); else { e.push(k); if (k === 'boss' && e.includes('monstres')) e.splice(e.indexOf('monstres'), 1); if (k === 'monstres' && e.includes('boss')) e.splice(e.indexOf('boss'), 1); delete AX.v.monster; } renderPanel(); };
  ACTS.ax_count = () => {
    const v = AX.v, has = k => v.e.includes(k), body = {type: 'rebours', seconds: +v.seconds, endings: v.e.slice(), text: String(v.text || '').trim(), monster: has('monstres') || has('boss') ? v.monster : '', music: has('musique') ? v.music : '', to: has('voyage') ? v.to : ''};
    if (has('message') && !body.text) { K.bad('Écris ton message'); return; }
    if (has('cadeau')) giftTo('⏳ Le cadeau de la fin', '⏳ Lancer', null, () => '<b>Tous les joueurs connectés de ta session le reçoivent.</b>', p => start(Object.assign(body, p), 'Compte à rebours')); else start(body, 'Compte à rebours');
  };
  AX.cmd('/rebours', '⏳ Compte à rebours géant', 'Un grand 3, 2, 1 chez tout le monde. Tu choisis ce qui se passe à la fin : feu d’artifice, message, cadeau, musique, monstres, boss, coffre, nuit, voyage…', () => { AX.open('ax_count'); AX.poll(); }, 'Animer');
  const ends = {}, fx = {msg: null, music: null, night: 0, fw: 0, fwN: 0};
  const music0 = musicFor; musicFor = function () { if (fx.music && fx.music.until > performance.now() && STYLES[fx.music.k]) return fx.music.k; return music0(); };
  const night0 = AX.night; AX.night = () => fx.night > performance.now() || night0();
  function finale(s) {
    const d = s.data, has = k => d.endings.includes(k), t = performance.now(), wild = W && !W.interior && !voyage && !isBasePlace(worldId) && !String(worldId).startsWith('k2'); sfx('level', 0.4);
    if (has('feux')) { fx.fwN = 16; fx.fw = 0; } if (has('message') || d.text) fx.msg = {t: d.text, until: t + 7000};
    if (has('musique')) fx.music = {k: d.music, until: t + 60000}; if (has('nuit')) fx.night = t + 300000; if (has('etoiles') && window.m121) window.m121.startShower(true);
    if (has('cadeau')) toast('🎁 Un cadeau pour tout le monde arrive !', '#ffd84a');
    if (has('voyage') && WORLDS[d.to] && !mgOpen && worldId !== d.to) { travel(d.to, 'center', '🌀 ' + WORLDS[d.to].name, null, 'portal'); return; }
    if (!wild || mgOpen) return; const f = freeSpot(Math.random, 4, 12, [{x: 0, z: 0, r: 0}]);
    const near = k => { const a = k * 1.05 + 0.6, x = player.pos.x + Math.cos(a) * 8, z = player.pos.z + Math.sin(a) * 8; return Math.hypot(x, z) < edgeAt(x, z) - 3 ? {x, z} : f; };
    if (has('monstres') && ENEMIES[d.monster]) for (let i = 0; i < 6; i++) { const p = near(i); applySpawn({world: worldId, what: 'm:' + d.monster, n: 1, x: p.x, z: p.z, seed: s.id * 10 + i + 1, at: srvNow()}, i ? undefined : s.by); }
    if (has('boss') && ENEMIES[d.monster]) { const p = near(0); applySpawn({world: worldId, what: 'm:' + d.monster, n: 1, x: p.x, z: p.z, seed: s.id * 10 + 1, at: srvNow()}, s.by); }
    if (has('coffre')) { const p = near(1); applySpawn({world: worldId, what: 'coffre', n: 1, x: p.x, z: p.z, seed: s.id * 10 + 7, at: srvNow()}, s.by); }
  }
  function drawCount(now) {
    const s = show('rebours'), t = performance.now(); let el = document.getElementById('axCount'), big = '', small = '';
    if (s && s.on && running && now < s.end) { ends[s.id] = 1; const l = Math.ceil((s.end - now) / 1000); if (l <= 10) big = String(l); else K.hud('axRb', `⏳ ${s.data.text ? esc(s.data.text) + ' · ' : ''}${K.mmss(l)}`, '#ffd84a'); small = l <= 10 ? s.data.text : ''; }
    if (!s || !s.on || now >= s.end || s.end - now <= 10000) K.hud('axRb', '');
    if (s && now >= s.end && ends[s.id] === 1 && (s.on || !s.result || s.end - s.start > 0)) { ends[s.id] = 2; if (running) finale(s); }
    if (fx.msg && fx.msg.until > t && !big) small = fx.msg.t || '';
    if (!big && !small) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'axCount'; el.innerHTML = '<b></b><span></span>'; document.body.appendChild(el); }
    const b1 = el.firstChild, s1 = el.lastChild; if (b1.textContent !== big) { b1.textContent = big; b1.className = ''; void b1.offsetWidth; b1.className = 'pop'; if (big) sfx('select', 0.35); }
    if (s1.textContent !== small) s1.textContent = small; s1.style.fontSize = big ? '' : 'min(9vw,56px)';
  }

  /* =========================== 28 : faire parler =========================== */
  const say = {list: []};
  AX.sayBubble = (obj, y, text, secs) => {
    const old = say.list.find(b => b.obj === obj); if (old) { old.t = 0; clean(); }
    const l = addLabel(obj, y, `<div style="background:#fff;color:#1d2340;border:3px solid #1d2340;border-radius:14px;padding:5px 12px;width:max-content;max-width:240px;white-space:normal;font-size:14px;text-shadow:none">${esc(text)}</div>`, ''); say.list.push({l, obj, t: performance.now() + (secs || 7) * 1000});
  };
  const clean = () => { for (let i = say.list.length - 1; i >= 0; i--) { const b = say.list[i]; if (b.t > performance.now()) continue; const j = labels.indexOf(b.l); if (j >= 0) labels.splice(j, 1); b.l.el.remove(); say.list.splice(i, 1); } };
  const talkers = (x, z, r) => {
    const L = []; for (const e of enemies) if (!e.dead && e.g.visible) L.push({obj: e.g, name: e.def.name, y: (e.def.h || 2) + 1.6, d: Math.hypot(e.pos.x - x, e.pos.z - z)});
    worldGroup.children.forEach(o => { if (o.userData.npcName) L.push({obj: o, name: o.userData.npcName, y: 4.6, d: Math.hypot(o.position.x - x, o.position.z - z)}); });
    return L.filter(o => o.d < r).sort((a, b) => a.d - b.d);
  };
  const speak = (c, quiet) => { if (c.world !== worldId || voyage) return; const L = talkers(c.x, c.z, 25), o = L.find(q => q.name === c.name) || L[0]; if (o) AX.sayBubble(o.obj, o.y, c.text); log(`${c.name} : ${c.text}`, '#fff3b0'); if (!quiet) sfx('select', 0.15); };
  AX.remote.speak = c => speak(c);
  PANELS.ax_talk = {title: () => '🗣️ Faire parler', html: () => {
    const L = AX.v.L || (AX.v.L = talkers(player.pos.x, player.pos.z, 25).slice(0, 12).map(o => ({name: o.name, x: o.obj.position.x, z: o.obj.position.z, d: o.d}))); if (!L.length) return item('Personne près de toi', 'Approche-toi d’un personnage ou d’un monstre, puis recommence.');
    return `<div class="item">${row(AX.sel('who', 'Qui parle ?', L.map((o, i) => [String(i), `${o.name} (à ${Math.round(o.d)} pas)`])) + AX.in('text', 'Ce qu’il dit', 'maxlength="160"'))}${row(btn('ax_talk', '🗣️ Parler', '', 'green'))}</div>`;
  }};
  const doTalk = async (o, text) => { const c = {world: worldId, x: +o.x.toFixed(1), z: +o.z.toFixed(1), name: o.name.slice(0, 40), text: text.slice(0, 160)}; if (await post('/fairedire', c)) { speak(c, true); return true; } return false; };
  ACTS.ax_talk = async () => { const o = AX.v.L[+AX.v.who], t = String(AX.v.text || '').trim(); if (!t) { K.bad('Écris une phrase'); return; } if (await doTalk(o, t)) { AX.v.text = ''; closePanel(); } };
  AX.cmd('/fairedire', '🗣️ Faire parler un personnage', 'Le personnage ou le monstre près de toi dit ta phrase dans une bulle que tous les joueurs voient. Exemple : /fairedire Attention au dragon !', r => { if (!r) { AX.open('ax_talk'); return; } const o = talkers(player.pos.x, player.pos.z, 25)[0]; if (!o) { K.bad('Personne près de toi'); return; } doTalk({name: o.name, x: o.obj.position.x, z: o.obj.position.z}, r); }, 'Animer');

  /* =========================== tout dessiner =========================== */
  function draw() { const now = srvNow(); drawQuiz(now); drawWheel(now); drawCall(); hudChest(now); drawBoss(now); drawCount(now); clean(); }
  let dT = 0, pT = 0;
  HOOK.tick.push(dt => {
    tickBoss(dt); if (fx.fwN > 0 && window.fwLaunch && W && !W.interior) { fx.fw -= dt; if (fx.fw <= 0) { fx.fw = 0.45; fx.fwN--; const a = Math.random() * 6.28, d = 8 + Math.random() * 14; window.fwLaunch(player.pos.x + Math.cos(a) * d, player.pos.z + Math.sin(a) * d, Math.floor(Math.random() * 1e6)); } }
    dT -= dt; if (dT > 0) return; dT = show('tirage', true) ? 0.03 : 0.2; placeChest(); draw();
    /* quand une animation vient de finir, on demande vite le résultat */
    pT -= dT; if (pT <= 0 && shows().some(s => s.on && srvNow() > s.end)) { pT = 2; AX.poll(); }
    if (pT <= 0 && show('boss', true)) { pT = 3; AX.poll(); }
  });
  setInterval(() => { if (mgOpen || panelOpen) draw(); }, 500);
  AX.on.push(() => { if (panelOpen && /^ax_(quiz|chest|boss|draw|count)$/.test(panelOpen) && !document.activeElement.matches('#panelBody input, #panelBody select')) renderPanel(); });
})();
