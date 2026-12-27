/* ===== Commandes admin (1/4) : l’état du serveur (maintenance, tchat, îles fermées, bonus, règles) et tout ce qui aide ou surveille les joueurs ===== */
(() => {
  'use strict';
  const K = K2, {item, btn, row} = K;
  const AX = window.AX = {st: null, list: [], v: {}, on: [], remote: {}, undo: []};
  const adm = () => IS_ADMIN && !!S && S.cheats;
  AX.mod = () => !!(AX.st && AX.st.mod) || adm();

  /* ---------- petits outils ---------- */
  AX.cmd = (cmd, title, desc, run, cat) => {
    CMDS[cmd] = (rest, parts) => { if (K.admin()) run(String(rest || '').trim(), parts); };
    CMD_EXTRA.push([title, cmd, true]); AX.list.push({cmd, title, desc, cat: cat || 'Gérer'});
  };
  /* /historique_Bob marche comme /historique Bob */
  AX.pseudo = ['historique', 'surveiller', 'moderateur'];
  CMD_PRE.push(p => { const m = String(p[0] || '').match(/^\/([a-z]+)_(.+)$/i); if (!m || !AX.pseudo.includes(m[1].toLowerCase())) return false; CMDS['/' + m[1].toLowerCase()](m[2], ['/' + m[1], m[2]]); return true; });
  const ip = 'min-height:40px;border:3px solid var(--ink);border-radius:10px;font:inherit;padding:0 8px;width:100%;box-sizing:border-box';
  AX.lab = (l, h) => `<label style="display:flex;flex-direction:column;gap:3px;flex:1;min-width:150px"><small>${l}</small>${h}</label>`;
  AX.in = (key, l, more, def) => { if (AX.v[key] === undefined) AX.v[key] = def === undefined ? '' : def; return AX.lab(l, `<input id="ax_${key}" ${more || ''} value="${esc(String(AX.v[key]))}" oninput="AX.v.${key} = this.value" autocomplete="off" style="${ip}">`); };
  AX.sel = (key, l, list, def, redraw) => { if (AX.v[key] === undefined) AX.v[key] = def === undefined ? String(list[0][0]) : def; return AX.lab(l, `<select id="ax_${key}" onchange="AX.v.${key} = this.value;${redraw ? 'renderPanel()' : ''}" style="${ip}">${list.map(([k, n]) => `<option value="${esc(String(k))}"${String(k) === String(AX.v[key]) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`); };
  /* un choix tout prêt, ou « Autre… » pour écrire ce qu'on veut. o : {min, max, unit} pour un nombre, {color: true} pour une couleur, {get, set} si la valeur n'est pas dans AX.v */
  const FREE = {};
  AX.free = (key, l, list, def, o) => {
    const get = o.get || (() => AX.v[key]), set = o.set || (v => { AX.v[key] = v; }); if (get() === undefined) set(def === undefined ? String(list[0][0]) : String(def));
    const v = String(get()), X = AX.v.libre || (AX.v.libre = {}), on = X[key] || !list.some(([k]) => String(k) === v); FREE[key] = {get, set, o};
    const s = `<select aria-label="${esc(l)}" onchange="AX.freeSel('${key}', this.value)" style="${ip}">${list.map(([k, n]) => `<option value="${esc(String(k))}"${!on && String(k) === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}<option value="libre"${on ? ' selected' : ''}>✏️ Autre…</option></select>`;
    const q = !on ? '' : o.color ? `<input type="color" aria-label="${esc(l)}" value="#${(+v || 0).toString(16).padStart(6, '0')}" oninput="AX.freeIn('${key}', parseInt(this.value.slice(1), 16))" style="${ip}">` : `<input aria-label="${esc(l)}" inputmode="decimal" maxlength="9" value="${esc(v)}" oninput="AX.freeIn('${key}', this.value)" autocomplete="off" style="${ip}"><small>${`De ${o.min} à ${o.max}${o.unit ? ' ' + o.unit : ''}`}</small>`;
    return AX.lab(l, s + q);
  };
  AX.freeSel = (key, v) => { const X = AX.v.libre || (AX.v.libre = {}), f = FREE[key]; X[key] = v === 'libre'; if (v !== 'libre') f.set(v); else if (f.o.color) f.set('16777215'); else if (!(+f.get() >= f.o.min)) f.set(String(f.o.min)); /* « Jamais », « Normal »… ne sont pas des nombres à écrire */ renderPanel(); };
  AX.freeIn = (key, v) => { const o = FREE[key].o; if (o.color) { FREE[key].set(String(v)); return; } const n = +String(v).replace(/\s/g, '').replace(',', '.'); if (String(v).trim() !== '' && isFinite(n)) FREE[key].set(String(clamp(n, o.min, o.max))); };
  /* une durée en secondes : la choisir (0 = jamais) et l'écrire en mots */
  AX.TEMPS_MAX = 604800;
  AX.delai = (l, def, more) => AX.free('delay', l, (more || []).concat([['1', '1 seconde'], ['5', '5 secondes'], ['30', '30 secondes'], ['60', '1 minute'], ['300', '5 minutes'], ['3600', '1 heure'], ['86400', '1 jour'], ['0', '🚫 Jamais']]), def, {min: 1, max: AX.TEMPS_MAX, unit: 'secondes'});
  AX.duree = s => { const n = Math.max(1, Math.ceil(s)), m = Math.ceil(n / 60), h = Math.ceil(n / 3600), j = Math.ceil(n / 86400); return n < 60 ? (n > 1 ? `${n} secondes` : '1 seconde') : n < 3600 ? (m > 1 ? `${m} minutes` : '1 minute') : n < 86400 ? (h > 1 ? `${h} heures` : '1 heure') : j > 1 ? `${j} jours` : '1 jour'; };
  AX.box = (key, l) => `<button class="btn ${AX.v[key] ? 'green' : 'alt'}" data-act="ax_box" data-k="${key}" aria-pressed="${!!AX.v[key]}">${AX.v[key] ? '☑' : '☐'} ${l}</button>`;
  ACTS.ax_box = b => { AX.v[b.dataset.k] = !AX.v[b.dataset.k]; renderPanel(); };
  AX.open = (name, v) => { AX.v = v || {}; openPanel(name); };
  AX.worlds = () => Object.keys(WORLDS).filter(k => !isBasePlace(k) && !k.startsWith('k2')).map(k => [k, WORLDS[k].name]).sort((a, b) => a[1].localeCompare(b[1]));
  AX.durations = [['0', 'Jusqu’à ce que je l’arrête'], ['10', '10 minutes'], ['30', '30 minutes'], ['60', '1 heure'], ['180', '3 heures'], ['1440', '1 jour'], ['10080', '1 semaine']];
  AX.when = d => new Date(String(d).includes('T') ? d : String(d).replace(' ', 'T') + 'Z').toLocaleString([], {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});
  AX.players = () => `<datalist id="axPl">${(MP.players || []).map(p => `<option value="${esc(p.pseudo)}">`).join('')}</datalist>`;
  AX.name = (key, l) => AX.in(key, l || 'Pseudo du joueur', 'list="axPl" maxlength="16"') + AX.players();
  const enc = encodeURIComponent;
  AX.goTo = (world, x, z, msg) => {
    const put = () => { player.pos.x = +x; player.pos.z = +z; player.jy = groundAt(+x, +z); player.vy = 0; };
    if (!WORLDS[world]) { K.bad('Cette île n’existe pas'); return; }
    closePanel(); if (worldId === world) { puff(player.pos.x, player.pos.z, 0xc9bfff); put(); sfx('portal'); if (msg) toast(msg, '#c9bfff'); } else travel(world, 'center', msg || WORLDS[world].name, put, 'portal');
  };

  /* ---------- la liste « Donner », réutilisée pour les cadeaux et les prix ---------- */
  AX.basket = (who, o) => { ADM.bk = {who, take: false, list: [], kind: 'gold', key: '', lvl: 1, qty: '', msg: '', ax: o}; openPanel('ax_basket'); };
  AX.payload = () => {
    const B1 = ADM.bk, sum = k => B1.list.filter(x => x.kind === k).reduce((a, x) => a + x.qty, 0);
    const items = B1.list.filter(x => x.kind !== 'gold' && x.kind !== 'power').map(x => Object.assign({kind: x.kind, key: x.key, qty: Math.min(100, x.qty)}, x.level ? {level: x.level} : {}));
    return {gold: Math.round(sum('gold') * 100) / 100 || undefined, power: sum('power') || undefined, items: items.length ? items : undefined, note: B1.msg.trim() || undefined};
  };
  PANELS.ax_basket = {
    title: () => (ADM.bk && ADM.bk.ax ? ADM.bk.ax.title : 'Cadeau'),
    html: () => {
      const B1 = ADM.bk; if (!B1 || !B1.ax) return item('Rien à afficher', 'Recommence la commande.');
      let h = admBasketHtml().replace(/<button[^>]*data-act="admopen"[^>]*>[^<]*<\/button>/, '').replace(/data-act="admbksend"/, 'data-act="ax_send"');
      h = h.replace(/(data-act="ax_send"[^>]*>)[^<]*</, (m, a) => a + esc(B1.ax.ok) + ` (${B1.list.length})<`);
      const cut = h.indexOf('</div>') + 6;
      return h.slice(0, cut) + `<div class="item" style="border-width:3px">${B1.ax.top ? B1.ax.top() : ''}${B1.ax.free ? row(btn('ax_send', esc(B1.ax.free), ' data-free="1"', 'green')) : ''}</div>` + h.slice(cut).replace(/^<small>[\s\S]*?<\/small>/, '');
    }
  };
  ACTS.ax_send = async b => {
    const B1 = ADM.bk; if (!B1 || !B1.ax || !K.admin()) return;
    if (!B1.list.length && !b.dataset.free) { K.bad('Ajoute au moins une chose à la liste'); return; }
    b.disabled = true; const done = await B1.ax.send(AX.payload()); b.disabled = false; if (done) ADM.bk = null;
  };

  /* ---------- l’état du serveur, lu par tous les joueurs ---------- */
  let busy = false, again = false;
  AX.poll = async () => {
    if (busy) { again = true; return; } busy = true;
    try { const r = await api('GET', '/serveur'); if (r.ok) { const old = AX.st; AX.st = r.data; apply(old); AX.on.forEach(f => { try { f(r.data, old); } catch (e) { console.warn('ax', e); } }); } } catch (e) { void e; }
    busy = false; if (again) { again = false; setTimeout(AX.poll, 300); }
  };
  K.poke.serveur = () => AX.poll();
  setInterval(() => { if (!document.hidden) AX.poll(); }, 15000); setTimeout(AX.poll, 1200); HOOK.start.push(() => setTimeout(AX.poll, 1500));

  const mult = k => { const b = AX.st && AX.st.bonus && AX.st.bonus[k]; return b && (!b.until || b.until > srvNow()) ? b.mult : 1; };
  AX.mult = mult;
  const BONUS = {or: '💰 Argent', xp: '⭐ Expérience', butin: '🎁 Butin des monstres'};
  function apply(old) {
    for (const k in BONUS) { const a = old && old.bonus[k] ? old.bonus[k].mult : 1, b = mult(k); if (a !== b && running) { if (b > 1) { toast(`${BONUS[k]} × ${b} pour tout le monde !`, '#ffd84a'); sfx('level', 0.3); } else toast(`${BONUS[k]} : le bonus est fini`, '#c9bfff'); } }
    if (old && old.slow !== AX.st.slow && running) log(AX.st.slow ? `🐢 Tchat au ralenti : un message toutes les ${AX.st.slow} secondes` : '💬 Le tchat est revenu à la normale', '#ffc933');
    (AX.st.gone || []).forEach(erase); maint();
    if (old && old.mod !== AX.st.mod && panelOpen === 'ax_mod') renderPanel();
  }
  HOOK.gold.push(() => mult('or')); HOOK.xp.push(() => mult('xp'));
  HOOK.kill.push(e => { const m = mult('butin'); if (m <= 1 || e.tame || Math.random() > 0.3 * (m - 1)) return; const ores = Object.keys(ORES).slice(0, 4), g = [['potion', 'potion'], ['mpotion', 'mpotion'], ['res', 'bois'], ['res', 'pierre'], ['ore', ores[Math.floor(Math.random() * ores.length)]]][Math.floor(Math.random() * 5)]; mkGive(g[0], g[1], 1, 1); dmgNum(e.pos, '🎁 ' + mkName(g[0], g[1], 1), '#ffd84a', 2.6); });

  /* maintenance : compte à rebours, puis une page qui attend la fin toute seule */
  let saved = false;
  function maint() {
    const m = AX.st && AX.st.maintenance, left = m ? m.at - srvNow() : 0, shut = !!m && left <= 0 && !IS_ADMIN && !AX.enter;
    K.hud('axMt', m && running && !shut ? (left > 0 ? `🔧 Le jeu ferme dans ${K.mmss(left / 1000)} : ${esc(m.message)}` : '🔧 Maintenance : seuls les admins peuvent jouer (/maintenance)') : '', '#ffc933');
    if (m && left < 4000 && !saved && S && running) { saved = true; try { persist(); syncNow(true); } catch (e) { void e; } } if (!m) { saved = false; AX.enter = false; }
    let el = document.getElementById('axShut');
    if (shut && !el) {
      el = document.createElement('div'); el.id = 'axShut'; el.setAttribute('role', 'alertdialog');
      el.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:linear-gradient(#27408b,#1d2340);padding:16px;box-sizing:border-box';
      el.innerHTML = `<div class="card" style="max-width:420px;text-align:center;padding:20px"><div style="font-size:46px">🔧</div><h2>Le jeu revient bientôt</h2><p id="axShutT"></p><small>Ta partie est enregistrée. Cette page se rouvre toute seule.</small><p>${btn('ax_enter', 'Je suis admin', ' id="axShutB"', 'alt')}</p></div>`;
      document.body.appendChild(el); document.getElementById('axShutB').onclick = () => { AX.enter = true; el.remove(); };
      if (running) { mgOpen = true; el._mg = true; }
    } else if (!shut && el) { if (el._mg) mgOpen = false; el.remove(); }
    if (shut) document.getElementById('axShutT').textContent = m.message;
  }
  setInterval(maint, 1000);
  /* « Je suis admin » ne sert qu’à se connecter : un joueur qui n’est pas admin revoit la page */
  HOOK.start.push(() => { AX.enter = false; setTimeout(maint, 50); });

  /* îles fermées */
  const closed = w => { const c = !IS_ADMIN && AX.st && AX.st.closed && AX.st.closed[w]; return c && (!c.until || c.until > srvNow()) ? c : null; };
  const why = (w, c) => `🚧 ${WORLDS[w].name} est fermée${c.reason ? ' : ' + c.reason : ''}`;
  const travel0 = travel;
  travel = function (target) { const c = closed(target); if (c) { player.portalLock = 2; toast(why(target, c), '#ff9a8b'); return; } return travel0.apply(this, arguments); };

  /* règles d’une île : gravité, vitesse, nuit, taille des monstres */
  const rule = () => (W && AX.st && AX.st.rules && AX.st.rules[worldId]) || null;
  HOOK.speed.push(() => { const r = rule(); return r ? r.speed : 1; });
  AX.night = () => { const r = rule(); return !!(r && r.night); };
  let slowT = 0, told = null;
  HOOK.tick.push(dt => {
    const r = rule();
    if (r && r.grav !== 1 && !player.soar && !player.swim && !player.glide && player.vy && (player.jy || 0) > groundAt(player.pos.x, player.pos.z) + 0.02) player.vy += GRAVITY * (1 - r.grav) * dt;
    slowT -= dt; if (slowT > 0) return; slowT = 0.5;
    const c = !voyage && closed(worldId); if (c) { const w = worldId; travel0('ile_depart', 'center', why(w, c), null, 'portal'); toast(why(w, c), '#ff9a8b'); return; }
    const g = r ? r.giant : 1;
    for (const e of enemies) { if (e.dead || e.D || e.sboss) continue; const want = g * (e.axScale || 1); if ((e.axG || 1) !== want) { e.axG = want; e.g.scale.setScalar(e.def.size * want); } }
    if (r && told !== worldId) { told = worldId; const t = [r.grav < 1 ? '🪶 gravité légère' : r.grav > 1 ? '🪨 gravité lourde' : '', r.speed > 1 ? '💨 tu cours plus vite' : r.speed < 1 ? '🐌 tu cours moins vite' : '', r.night ? '🌙 toujours la nuit' : '', r.giant > 1 ? '👹 monstres géants' : r.giant < 1 ? '🐜 mini-monstres' : ''].filter(Boolean).join(', '); toast(`Ici, les règles changent : ${t}`, '#ffd84a'); } else if (!r) told = null;
  });
  const re0 = resetEnemy; resetEnemy = function (e) { re0(e); e.axG = 1; };

  /* messages du tchat effacés */
  const chatIn0 = mpChatIn;
  mpChatIn = function (m) {
    const seen = m && MP.chatSeen.has(m.id); chatIn0(m); if (!m || seen) return;
    const L = $('#log'), t = `${m.pseudo} : ${m.text}`, d = [...L.children].reverse().find(x => !x.dataset.mid && x.textContent === t); if (d) d.dataset.mid = m.id;
  };
  const erased = new Set();
  function erase(id) {
    if (erased.has(id)) return; erased.add(id); MP.chatSeen.add(id);
    document.querySelectorAll(`#log [data-mid="${+id}"]`).forEach(d => { const text = d.textContent; d.remove(); MP.remotes.forEach(R => { if (R.bubble && text === `${R.p.pseudo} : ${R.bubble}`) { R.bubble = ''; mpLabel(R); } }); });
  }

  /* ordres reçus d’un admin */
  const rem0 = window.adm124remote;
  window.adm124remote = cmd => { const f = AX.remote[cmd.k]; if (f) { f(cmd); return true; } return rem0(cmd); };
  AX.remote.resync = cmd => { toast('↩️ ' + cmd.text, '#ffc933'); if (online) syncNow(true); };

  /* =========================== fenêtres : gérer le serveur =========================== */
  const post = (url, body) => K.call('POST', '/admin' + url, body);
  AX.post = post;
  const setting = async (url, body, old, label) => { const d = await post(url, body); if (!d) return false; if (old) AX.did(label, () => post(url, old)); await AX.poll(); if (panelOpen) renderPanel(); return true; };
  AX.did = (label, fn) => { AX.undo.unshift({label, fn, at: Date.now()}); AX.undo.length = Math.min(AX.undo.length, 15); };

  AX.cmd('/cadeautous', '🎁 Cadeau à tous les joueurs', 'Donne de l’argent, des objets, des œufs ou des montures à tous les joueurs d’un coup, même à ceux qui ne sont pas connectés.', () => {
    AX.v = {online: false};
    AX.basket('tous les joueurs', {title: '🎁 Cadeau à tous', ok: '🎁 Donner à tout le monde', top: () => `<b>Pour qui ?</b>${row(AX.box('online', 'Seulement les joueurs connectés'))}<small>Sinon, tous les comptes le reçoivent, et les invités venus depuis 30 jours.</small>`,
      send: async p => {
        const d = await post('/cadeautous', Object.assign({online: !!AX.v.online}, p)); if (!d) return false;
        AX.did(`Cadeau à tous (${d.players} joueurs)`, async () => { const r = await post(`/cadeautous/${d.batch}/annuler`, {}); if (r) toast(`${r.n} cadeaux pas encore ouverts sont annulés`, '#c9bfff'); return r; });
        K.ok(`🎁 Cadeau envoyé à ${d.players} joueurs et ${d.guests} invités`); closePanel(); return true;
      }});
  });

  PANELS.ax_maint = {title: () => '🔧 Maintenance', html: () => {
    const m = AX.st && AX.st.maintenance;
    if (m) return item(m.at > srvNow() ? `Le jeu ferme dans ${K.mmss((m.at - srvNow()) / 1000)}` : 'Le jeu est fermé', `« ${esc(m.message)} »<br>Par ${esc(m.by)}. Seuls les admins peuvent jouer.`) + row(btn('ax_maintoff', '✅ Rouvrir le jeu', '', 'green'));
    return item('Fermer le jeu aux joueurs', 'Les joueurs voient ton message et un compte à rebours, leur partie est enregistrée, puis le jeu se ferme. Les admins peuvent toujours entrer.')
      + `<div class="item">${row(AX.in('msg', 'Ton message', 'maxlength="300" placeholder="Mise à jour : on revient dans 10 minutes !"') + AX.sel('min', 'Quand ?', [['0', 'Tout de suite'], ['1', 'Dans 1 minute'], ['5', 'Dans 5 minutes'], ['10', 'Dans 10 minutes'], ['30', 'Dans 30 minutes']], '5'))}${row(btn('ax_mainton', '🔧 Fermer le jeu', '', 'red'))}</div>`;
  }};
  ACTS.ax_mainton = async () => { if (await setting('/serveur/maintenance', {on: true, message: AX.v.msg, minutes: +AX.v.min}, {on: false}, 'Maintenance')) K.ok('Les joueurs sont prévenus'); };
  ACTS.ax_maintoff = async () => { if (await setting('/serveur/maintenance', {on: false})) K.ok('Le jeu est rouvert'); };
  AX.cmd('/maintenance', '🔧 Mode maintenance', 'Ferme le jeu aux joueurs pendant une mise à jour, avec ton message et un compte à rebours. Les admins peuvent quand même entrer.', () => { AX.open('ax_maint'); AX.poll(); });

  PANELS.ax_slow = {title: () => '🐢 Tchat au ralenti', html: () => { const s = (AX.st && AX.st.slow) || 0; return item(s ? `Un message toutes les ${s} secondes` : 'Le tchat est normal', 'Chaque joueur doit attendre entre deux messages. Les admins et les aide-admins ne sont pas ralentis.') + row([[0, 'Normal'], [5, '5 s'], [10, '10 s'], [30, '30 s'], [60, '1 min']].map(([n, l]) => btn('ax_slow', l, ` data-n="${n}"`, s === n ? 'green' : 'alt')).join('')); }};
  ACTS.ax_slow = b => setting('/serveur/tchat', {seconds: +b.dataset.n}, {seconds: (AX.st && AX.st.slow) || 0}, 'Tchat au ralenti');
  AX.cmd('/tchatlent', '🐢 Tchat au ralenti', 'Chaque joueur ne peut écrire qu’un message toutes les 5, 10, 30 ou 60 secondes.', r => { if (/^\d+$/.test(r)) setting('/serveur/tchat', {seconds: Math.min(300, +r)}, {seconds: AX.st.slow}, 'Tchat au ralenti').then(ok => { if (ok) K.ok(+r ? `Un message toutes les ${Math.min(300, +r)} secondes` : 'Tchat normal'); }); else AX.open('ax_slow'); });

  const CH = {list: null};
  const loadChat = async () => { const d = await K.call('GET', '/admin/tchat'); if (d) { CH.list = d.messages; if (['ax_chat', 'ax_mod'].includes(panelOpen)) renderPanel(); } };
  const chatHtml = () => (!CH.list ? item('Chargement…', '') : !CH.list.length ? item('Le tchat est vide', '') : row(btn('ax_chatall', '🧹 Vider tout le tchat', '', 'red')) + CH.list.map(m => `<div class="item"><b>${esc(m.pseudo)}</b><small>${esc(m.text)}</small>${btn('ax_chatdel', '🗑️ Effacer', ` data-k="${m.id}"`, 'alt')}</div>`).join(''));
  PANELS.ax_chat = {title: () => '🧽 Effacer des messages', html: () => item('Tchat de ta session', 'Touche « Effacer » : le message disparaît chez tout le monde en quelques secondes.') + chatHtml()};
  const wipe = async url => { const d = await post(url, {}); if (d) { d.ids.forEach(erase); loadChat(); } };
  ACTS.ax_chatdel = b => wipe('/tchat/effacer/' + +b.dataset.k); ACTS.ax_chatall = () => wipe('/tchat/effacer');
  AX.cmd('/effacer', '🧽 Effacer des messages du tchat', 'Choisis un message pour le faire disparaître chez tout le monde, ou vide tout le tchat.', () => { CH.list = null; AX.open('ax_chat'); loadChat(); });

  PANELS.ax_fermer = {title: () => '🚧 Fermer ou ouvrir une île', html: () => {
    const c = Object.entries((AX.st && AX.st.closed) || {});
    return `<div class="item">${row(AX.sel('w', 'Quelle île ?', AX.worlds().filter(x => x[0] !== 'ile_depart'), worldId === 'ile_depart' ? undefined : worldId) + AX.sel('min', 'Combien de temps ?', AX.durations))}${row(AX.in('why', 'La raison (les joueurs la voient)', 'maxlength="200"'))}${row(btn('ax_close', '🚧 Fermer cette île', '', 'red'))}</div>`
      + (c.length ? c.map(([w, x]) => `<div class="item"><b>🚧 ${esc(WORLDS[w] ? WORLDS[w].name : w)}</b><small>${esc(x.reason || 'Sans raison')} · ${x.until ? 'jusqu’à ' + new Date(x.until).toLocaleString() : 'jusqu’à ce qu’un admin l’ouvre'} · par ${esc(x.by)}</small>${btn('ax_reopen', '✅ Rouvrir', ` data-w="${esc(w)}"`, 'green')}</div>`).join('') : item('Toutes les îles sont ouvertes', 'Les joueurs présents sur une île que tu fermes reviennent à l’Île de départ.'));
  }};
  ACTS.ax_close = () => setting('/serveur/ile', {world: AX.v.w, closed: true, reason: AX.v.why, minutes: +AX.v.min}, {world: AX.v.w, closed: false}, 'Île fermée');
  ACTS.ax_reopen = b => setting('/serveur/ile', {world: b.dataset.w, closed: false});
  AX.cmd('/fermerile', '🚧 Fermer ou ouvrir une île', 'Ferme un monde pendant un moment, avec la raison. Les joueurs qui y sont rentrent à l’Île de départ.', () => AX.open('ax_fermer'));

  PANELS.ax_bonus = {title: () => '🎉 Bonus du serveur', html: () => {
    const on = Object.keys(BONUS).filter(k => mult(k) > 1);
    return `<div class="item">${row(AX.sel('k', 'Quel bonus ?', Object.entries(BONUS)) + AX.sel('m', 'Combien ?', [[1.5, '× 1,5'], ['2', '× 2'], ['3', '× 3'], ['4', '× 4'], ['5', '× 5']], '2') + AX.sel('min', 'Pendant', [['10', '10 minutes'], ['30', '30 minutes'], ['60', '1 heure'], ['180', '3 heures'], ['1440', '1 jour'], ['10080', '1 semaine']], '60'))}${row(btn('ax_bonus', '🎉 Lancer pour tout le monde', '', 'green'))}</div>`
      + (on.length ? on.map(k => { const b = AX.st.bonus[k]; return `<div class="item"><b>${BONUS[k]} × ${b.mult}</b><small>Jusqu’à ${new Date(b.until).toLocaleString()} · par ${esc(b.by)}</small>${btn('ax_bonoff', '⛔ Arrêter', ` data-k="${k}"`, 'red')}</div>`; }).join('') : item('Aucun bonus en ce moment', 'Tu peux en lancer plusieurs en même temps.'));
  }};
  ACTS.ax_bonus = () => setting('/serveur/bonus', {k: AX.v.k, mult: +AX.v.m, minutes: +AX.v.min}, {k: AX.v.k, mult: 1}, 'Bonus du serveur');
  ACTS.ax_bonoff = b => setting('/serveur/bonus', {k: b.dataset.k, mult: 1});
  AX.cmd('/bonus', '🎉 Bonus du serveur', 'Lance un bonus pour tous : argent, expérience ou butin, de × 1,5 à × 5, pendant le temps que tu veux.', () => AX.open('ax_bonus'));

  PANELS.ax_rules = {title: () => '⚖️ Règles d’une île', html: () => {
    const all = (AX.st && AX.st.rules) || {}, w = AX.v.w || worldId, r = all[w] || {grav: 1, speed: 1, night: false, giant: 1};
    if (AX.v.for !== w) { AX.v = {w, for: w, grav: String(r.grav), speed: String(r.speed), giant: String(r.giant), night: r.night}; }
    return `<div class="item">${row(AX.sel('w', 'Quelle île ?', AX.worlds(), w, true))}${row(AX.sel('grav', 'Gravité', [[0.3, '🌙 Comme sur la Lune'], [0.6, '🪶 Légère'], ['1', 'Normale'], [1.6, '🪨 Lourde']]) + AX.sel('speed', 'Vitesse des joueurs', [[0.6, '🐌 Lente'], ['1', 'Normale'], [1.5, '💨 Rapide'], ['2', '⚡ Très rapide']]) + AX.sel('giant', 'Taille des monstres', [[0.5, '🐜 Mini'], ['1', 'Normale'], ['2', '👹 Géants'], ['3', '🏔️ Énormes']]))}${row(AX.box('night', '🌙 Toujours la nuit'))}${row(btn('ax_rules', '✅ Appliquer pour tous', '', 'green') + (all[w] ? btn('ax_rulesoff', '↩️ Règles normales', '', 'alt') : ''))}</div>`
      + (Object.keys(all).length ? item('Îles changées', Object.keys(all).map(k => esc(WORLDS[k] ? WORLDS[k].name : k)).join(', ')) : '');
  }};
  const rulesOf = w => { const r = AX.st && AX.st.rules && AX.st.rules[w]; return Object.assign({world: w}, r || {grav: 1, speed: 1, night: false, giant: 1}); };
  ACTS.ax_rules = () => setting('/serveur/regles', {world: AX.v.w, grav: +AX.v.grav, speed: +AX.v.speed, night: !!AX.v.night, giant: +AX.v.giant}, rulesOf(AX.v.w), 'Règles d’une île');
  ACTS.ax_rulesoff = () => { const w = AX.v.w; setting('/serveur/regles', {world: w, grav: 1, speed: 1, night: false, giant: 1}, rulesOf(w), 'Règles d’une île').then(() => { AX.v.for = null; if (panelOpen === 'ax_rules') renderPanel(); }); };
  AX.cmd('/reglesile', '⚖️ Règles d’une île', 'Sur une île, choisis la gravité, la vitesse, la nuit permanente ou la taille des monstres, pour tous.', () => AX.open('ax_rules', {w: isBasePlace(worldId) ? 'ile_depart' : worldId}), 'Construire');

  /* =========================== fenêtres : aider et surveiller =========================== */
  const H = {p: '', list: null, f: 'tout'};
  const KI = {echange: '🤝 Échange', vente: '💰 Vente', achat: '🛒 Achat', cadeau: '🎁 Cadeau d’un admin', retrait: '➖ Retiré par un admin', envoi: '📤 Courrier envoyé', courrier: '📥 Courrier reçu', jeu: '🎮 En jouant'};
  const what = o => { const l = [+o.gold ? `${fmt(o.gold)} $` : '', +o.power ? `${fmt(o.power)} de force` : '', ...(o.items || []).map(i => `${i.qty} × ${i.label || mkName(i.kind, i.key, i.level || 1)}`)].filter(Boolean); return l.length ? esc(l.join(', ')) : 'rien'; };
  const askName = (act, txt) => item('Quel joueur ?', txt) + `<div class="item">${row(AX.name('p') + btn(act, '🔎 Voir', '', 'green'))}</div>`;
  const loadH = async p => { H.p = p; H.list = null; AX.open('ax_hist', {p}); const d = await K.call('GET', `/admin/user/${enc(p)}/historique`); if (d) { H.p = d.pseudo; H.list = d.history; } else H.p = ''; K.refresh('ax_hist'); };
  PANELS.ax_hist = {title: () => '📜 Historique' + (H.p ? ` de ${esc(H.p)}` : ''), html: () => {
    if (!H.p) return askName('ax_hist', 'Tu verras ce qu’il a gagné, acheté, vendu et échangé.'); if (!H.list) return item('Chargement…', '');
    const L = H.list.filter(o => H.f === 'tout' || o.k === H.f);
    return row(AX.sel('hf', 'Montrer', [['tout', 'Tout']].concat(Object.entries(KI)), H.f) + btn('ax_histf', 'OK', '', 'alt') + btn('ax_histx', 'Autre joueur', '', 'alt')) + (L.length ? L.map(o => `<div class="item"><b>${KI[o.k]}${o.who ? ' · ' + esc(o.who) : ''}</b><small>${AX.when(o.at)}<br>${o.k === 'echange' ? `Il a donné : ${what(o.gave)}<br>Il a reçu : ${what(o.got)}` : o.k === 'jeu' ? `${o.gold >= 0 ? '+' : ''}${fmt(o.gold)} $${o.levels ? ` · ${o.levels > 0 ? '+' : ''}${o.levels} niveau(x)` : ''} depuis la sauvegarde d’avant` : o.item ? `${what({items: [o.item]})} pour ${what(o)}` : what(o) + (o.note ? `<br>« ${esc(o.note)} »` : '') + (o.waiting ? '<br>Pas encore reçu' : '')}</small>${o.k === 'echange' ? (o.undone ? '<b>↩️ Annulé</b>' : btn('ax_untrade', '↩️ Annuler cet échange', ` data-k="${o.id}"`, 'red')) : ''}</div>`).join('') : item('Rien ici', 'Le serveur garde seulement une partie du passé.'));
  }};
  ACTS.ax_hist = () => { if (AX.v.p.trim()) loadH(AX.v.p.trim()); }; ACTS.ax_histf = () => { H.f = AX.v.hf; renderPanel(); }; ACTS.ax_histx = () => { H.p = ''; AX.open('ax_hist'); };
  ACTS.ax_untrade = async b => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sûr ? Touche encore'; return; } b.disabled = true; const d = await post(`/echange/${+b.dataset.k}/annuler`, {}); b.disabled = false; if (d) { K.ok('Échange annulé : chacun a retrouvé ses objets'); loadH(H.p); } };
  AX.cmd('/historique', '📜 Historique d’un joueur', 'Tout ce qu’il a gagné, acheté, vendu et échangé, avec la date et l’autre joueur. Exemple : /historique_Bob', r => { H.f = 'tout'; H.p = ''; if (r) loadH(r); else AX.open('ax_hist'); }, 'Joueurs');
  AX.cmd('/annulerechange', '↩️ Annuler un échange', 'Un joueur s’est fait avoir ? Remets les objets et l’argent chez chacun, s’ils les ont encore.', r => { H.f = 'echange'; H.p = ''; if (r) loadH(r); else AX.open('ax_hist'); }, 'Joueurs');

  /* une liste lue sur le serveur, montrée dans une fenêtre */
  const lists = {};
  AX.listPanel = (name, title, url, key, draw, empty, top) => {
    lists[name] = async () => { const d = await K.call('GET', url); if (d) { lists[name].all = d; lists[name].data = d[key]; K.refresh(name); } };
    PANELS[name] = {title: () => title, html: () => (top ? top() : '') + (!lists[name].data ? item('Chargement…', '') : lists[name].data.length ? lists[name].data.map(draw).join('') : item(empty, ''))};
    return () => { lists[name].data = null; AX.open(name); lists[name](); };
  };
  AX.cmd('/doubles', '👥 Comptes liés', 'Repère les comptes qui jouent sur le même appareil, pour trouver ceux qui contournent un ban.', AX.listPanel('ax_twins', '👥 Comptes liés', '/admin/doubles', 'groups', g => `<div class="item"><b>${g.accounts.map(a => (a.banned ? '🔨 ' : a.admin ? '👑 ' : '') + esc(a.pseudo)).join(' · ')}</b><small>Même appareil · dernière fois : ${AX.when(g.last)}${g.accounts.some(a => a.banned) ? '<br>⚠️ Un de ces comptes est banni' : ''}</small></div>`, 'Aucun appareil n’a servi à deux comptes', () => item('À savoir', 'Deux frères et sœurs peuvent jouer sur le même ordinateur : ce n’est pas une preuve de triche.')), 'Joueurs');
  HOOK.start.push(() => { if (!K.online()) return; let id = null; try { id = localStorage.getItem('arcane_appareil'); if (!id) { id = Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join(''); localStorage.setItem('arcane_appareil', id); } } catch (e) { return; } setTimeout(() => api('POST', '/appareil', {id}).catch(() => {}), 4000); });

  /* questions aux admins */
  const QS = {new: '🔴 Nouvelle', open: '🟡 En cours', done: '🟢 Réglée'};
  const qa = AX.listPanel('ax_quest', '💬 Questions des joueurs', '/admin/questions', 'questions', q => `<div class="item"><b>${QS[q.status]} · ${esc(q.pseudo)}</b><small>${AX.when(q.created_at)}<br>« ${esc(q.text)} »${q.reply ? `<br><b>Réponse de ${esc(q.handled_by)} :</b> ${esc(q.reply)}` : ''}</small>${q.status === 'done' ? '' : row(K.input('axq' + q.id, 'Ta réponse', 500) + btn('ax_qok', '📨 Répondre', ` data-k="${q.id}"`, 'green') + (q.status === 'new' ? btn('ax_qst', '🟡 Je m’en occupe', ` data-k="${q.id}" data-s="open"`, 'alt') : '') + btn('ax_qst', '🟢 Réglée', ` data-k="${q.id}" data-s="done"`, 'alt'))}</div>`, 'Aucune question');
  const qset = async (id, body) => { const d = await post('/questions/' + id, body); if (d) { lists.ax_quest.data = d.questions; K.refresh('ax_quest'); } };
  ACTS.ax_qok = b => { const t = K.val('axq' + b.dataset.k); if (!t) { K.bad('Écris ta réponse'); return; } qset(+b.dataset.k, {status: 'done', reply: t}); }; ACTS.ax_qst = b => qset(+b.dataset.k, {status: b.dataset.s});
  const mine = AX.listPanel('ax_ask', '💬 Question aux admins', '/questions', 'questions', q => `<div class="item"><b>${QS[q.status]}</b><small>« ${esc(q.text)} »${q.reply ? `<br><b>${esc(q.handled_by)} :</b> ${esc(q.reply)}` : ''}</small></div>`, 'Tu n’as pas encore posé de question', () => `<div class="item"><b>Pose ta question</b><small>Un bug, un problème avec un joueur, une idée ? Un admin te répond ici.</small>${row(AX.in('q', 'Ta question', 'maxlength="500"') + btn('ax_ask', '📨 Envoyer', '', 'green'))}</div>`);
  ACTS.ax_ask = async () => { const t = String(AX.v.q || '').trim(); if (t.length < 3) { K.bad('Écris ta question'); return; } const d = await K.call('POST', '/questions', {text: t}); if (d) { AX.v.q = ''; lists.ax_ask.data = d.questions; K.ok('Question envoyée aux admins'); renderPanel(); } };
  K.add({cmd: '/question', run: () => { if (K.needAccount()) mine(); }, cat: 'amis', title: '💬 Question aux admins', desc: 'Écris aux admins pour signaler un bug ou poser une question. Leur réponse arrive dans ton jeu.'});
  AX.cmd('/questions', '💬 Boîte à questions', 'Les joueurs écrivent aux admins avec /question. Chaque question est nouvelle, en cours ou réglée, et ta réponse arrive dans leur jeu.', qa, 'Joueurs');

  /* demandes de pardon */
  const PS = {new: '🔴 À lire', yes: '🟢 Acceptée', no: '⚫ Refusée'};
  AX.cmd('/pardons', '🙏 Demandes de pardon', 'Un joueur banni peut écrire une seule demande par ban. Tu la lis, puis tu acceptes ou tu refuses.', AX.listPanel('ax_pard', '🙏 Demandes de pardon', '/admin/pardons', 'appeals', a => `<div class="item"><b>${PS[a.status]} · ${esc(a.pseudo)}</b><small>${AX.when(a.at)}<br>« ${esc(a.text)} »<br>${a.banned ? `Banni par ${esc(a.banned_by || '?')}${a.reason ? ' : ' + esc(a.reason) : ''}` : 'Il n’est plus banni'}${a.by ? `<br>Réponse de ${esc(a.by)}` : ''}</small>${a.status === 'new' ? row(btn('ax_judge', '✅ Pardonner', ` data-k="${a.id}" data-ok="1"`, 'green') + btn('ax_judge', '⛔ Refuser', ` data-k="${a.id}"`, 'red')) : ''}</div>`, 'Aucune demande'), 'Joueurs');
  ACTS.ax_judge = async b => { const d = await post('/pardons/' + +b.dataset.k, {ok: !!b.dataset.ok}); if (d) { lists.ax_pard.data = d.appeals; renderPanel(); } };

  /* joueurs à surveiller ; liste 8 : le serveur y met tout seul ceux qui gagnent trop, trop vite */
  const SF = {gold: ['💰 Argent', n => fmt(n) + ' $'], power: ['💪 Force', n => fmt(n)], level: ['⭐ Niveau', n => fmt(n)]};
  const sfWhen = m => (m < 1 ? 'en moins d’une minute' : m >= 600 ? 'en plusieurs heures' : `en ${m} minute${m > 1 ? 's' : ''}`);
  const suspects = () => {
    const L = (lists.ax_watch.all || {}).suspects || [];
    return `<div class="item"><b>🚨 Triche possible (${L.length})</b><small>Le serveur met ici les joueurs dont l’argent, la force ou le niveau a trop monté d’un coup. Rien n’est bloqué : regarde leur partie avant de décider.</small></div>`
      + L.map(p => `<div class="item" style="background:#fff1e6"><b>🚨 ${esc(p.pseudo)}</b><small>${p.flags.map(f => { const k = SF[f.field] || [f.field, fmt]; return `${k[0]} : ${k[1](f.before)} → <b>${k[1](f.sent)}</b> ${sfWhen(f.minutes)} · ${AX.when(f.at)}`; }).join('<br>')}</small>${row(btn('ax_run', '🔎 Voir le joueur', ` data-c="/user_${esc(p.pseudo)}"`) + btn('ax_watchp', '👀 Me prévenir', ` data-p="${esc(p.pseudo)}"`, 'alt') + btn('ax_normal', '✅ C’est normal', ` data-p="${esc(p.pseudo)}"`, 'green'))}</div>`).join('');
  };
  ACTS.ax_watchp = b => watch(b.dataset.p, true);
  ACTS.ax_normal = async b => { const d = await post(`/user/${enc(b.dataset.p)}/normal`, {}); if (d) { lists.ax_watch.all = d; lists.ax_watch.data = d.players; K.ok(`✅ ${b.dataset.p} n’est plus dans la liste`); K.refresh('ax_watch'); } };
  const watch = async (p, on) => { const d = await post(`/user/${enc(p)}/surveiller`, {on}); if (d) { lists.ax_watch.all = d; lists.ax_watch.data = d.players; K.ok(on ? `👀 Tu seras prévenu quand ${p} arrive` : `Tu ne surveilles plus ${p}`); K.refresh('ax_watch'); } };
  const openWatch = AX.listPanel('ax_watch', '👀 Joueurs à surveiller', '/admin/surveiller', 'players', p => `<div class="item"><b>${esc(p.pseudo)}</b><small>Vu : ${p.last_seen_at ? AX.when(p.last_seen_at) : 'jamais'}</small>${btn('ax_unwatch', 'Ne plus surveiller', ` data-p="${esc(p.pseudo)}"`, 'alt')}</div>`, 'Tu ne surveilles personne', () => suspects() + `<div class="item"><b>👀 Ceux que tu surveilles</b><small>Tu reçois une notification quand ce joueur se connecte.</small>${row(AX.name('p') + btn('ax_watch', '👀 Surveiller', '', 'green'))}</div>`);
  ACTS.ax_watch = () => { if (AX.v.p.trim()) watch(AX.v.p.trim(), true); }; ACTS.ax_unwatch = b => watch(b.dataset.p, false);
  AX.cmd('/surveiller', '👀 Joueurs à surveiller', 'Les joueurs qui trichent peut-être (gains impossibles), et ceux dont tu veux être prévenu quand ils se connectent. Exemple : /surveiller_Bob', r => { openWatch(); if (r) watch(r, true); }, 'Joueurs');

  /* aide-admins : nommés par les admins et les rois */
  const MO = {list: null}; const loadMo = async () => { const d = await K.call('GET', '/admin/moderateurs'); if (d) { MO.list = d.players; K.refresh('ax_mod'); } };
  const setMod = async (p, on) => { const d = await post(`/user/${enc(p)}/moderateur`, {on}); if (d) { K.ok(on ? `🛡️ ${d.pseudo} est maintenant aide-admin` : `${d.pseudo} n’est plus aide-admin`); AX.did(on ? `Aide-admin : ${d.pseudo}` : `Aide-admin retiré : ${d.pseudo}`, () => post(`/user/${enc(d.pseudo)}/moderateur`, {on: !on})); loadMo(); } };
  PANELS.ax_mod = {title: () => '🛡️ Aide-admin', html: () => {
    if (!AX.mod()) return item('Réservé aux aide-admins', 'Un admin ou un roi peut te nommer.');
    let h = item('Ce qu’un aide-admin peut faire', 'Avertir un joueur, effacer des messages du tchat et répondre aux questions. Il ne peut pas bannir, donner des objets ni supprimer un compte.');
    if (adm()) h += `<div class="item"><b>Nommer un aide-admin</b>${row(AX.name('mp') + btn('ax_modadd', '🛡️ Nommer', '', 'green'))}${(MO.list || []).map(p => row(`<b>🛡️ ${esc(p)}</b>` + btn('ax_moddel', 'Retirer', ` data-p="${esc(p)}"`, 'red'))).join('') || '<small>Aucun aide-admin pour l’instant.</small>'}</div>`;
    return h + `<div class="item"><b>⚠️ Avertir un joueur</b>${row(AX.name('wp') + AX.in('wr', 'La raison', 'maxlength="300"') + btn('ax_warn', '⚠️ Avertir', '', 'red'))}</div>` + row(btn('ax_modq', '💬 Questions des joueurs', '', 'violet')) + '<b>🧽 Messages du tchat</b>' + chatHtml();
  }};
  ACTS.ax_modadd = () => { if (AX.v.mp.trim()) setMod(AX.v.mp.trim(), true); }; ACTS.ax_moddel = b => setMod(b.dataset.p, false); ACTS.ax_modq = () => qa();
  ACTS.ax_warn = async () => { const p = AX.v.wp.trim(), r = AX.v.wr.trim(); if (!p || r.length < 2) { K.bad('Écris le pseudo et la raison'); return; } const d = await post(`/user/${enc(p)}/warn`, {reason: r}); if (d) { AX.v.wr = ''; K.ok(`⚠️ ${p} a reçu son avertissement n° ${d.n}`); renderPanel(); } };
  const openMod = () => { CH.list = null; AX.open('ax_mod'); if (!AX.mod()) return; loadChat(); if (adm()) loadMo(); };
  AX.cmd('/moderateur', '🛡️ Aide-admin', 'Un rôle entre joueur et admin : il peut avertir, effacer des messages et répondre aux questions. Les admins et les rois peuvent en nommer. Exemple : /moderateur_Bob', r => { openMod(); if (r) setMod(r, true); }, 'Joueurs');
  { const f = CMDS['/moderateur']; CMDS['/moderateur'] = (r, p) => (adm() ? f(r, p) : openMod()); } /* l’aide-admin ouvre aussi cette fenêtre */

  /* agir sur plusieurs joueurs */
  const PL = {list: null, on: new Set()};
  PANELS.ax_many = {title: () => '☑️ Agir sur plusieurs joueurs', html: () => {
    if (!PL.list) return item('Chargement…', ''); const f = norm(String(AX.v.f || ''));
    const L = PL.list.filter(u => !u.admin && (!f || norm(u.pseudo).includes(f))).slice(0, 60), n = PL.on.size;
    return `<div class="item">${row(AX.in('f', 'Chercher un pseudo') + btn('ax_manyf', '🔎', ' aria-label="Chercher"', 'alt') + btn('ax_manyon', '🟢 Cocher les connectés', '', 'alt') + btn('ax_manyno', 'Tout décocher', '', 'alt'))}</div>`
      + row(L.map(u => btn('ax_manyt', `${PL.on.has(u.pseudo) ? '☑' : '☐'} ${u.online ? '🟢 ' : ''}${u.banned ? '🔨 ' : ''}${esc(u.pseudo)}`, ` data-p="${esc(u.pseudo)}" aria-pressed="${PL.on.has(u.pseudo)}"`, PL.on.has(u.pseudo) ? 'green' : 'alt')).join('') || 'Aucun joueur')
      + `<div class="item"><b>${n} joueur${n > 1 ? 's' : ''} coché${n > 1 ? 's' : ''}</b>${row(AX.sel('a', 'Que faire ?', [['warn', '⚠️ Avertir'], ['freeze', '🧊 Geler'], ['ban', '🔨 Bannir'], ['kick', '👢 Déconnecter'], ['gift', '🎁 Récompenser']], 'warn', true) + (['freeze', 'ban'].includes(AX.v.a) ? AX.sel('t', 'Combien de temps ?', [['60', '1 minute'], ['600', '10 minutes'], ['3600', '1 heure'], ['86400', '1 jour'], ['604800', '1 semaine']], '600') : '') + (AX.v.a === 'gift' ? '' : AX.in('r', 'La raison', 'maxlength="200"')))}${row(btn('ax_manygo', n > 1 ? `✅ Faire pour ces ${n} joueurs` : '✅ Faire', n ? '' : ' disabled', AX.v.a === 'gift' ? 'green' : 'red'))}</div>`;
  }};
  ACTS.ax_manyf = () => renderPanel(); ACTS.ax_manyt = b => { const p = b.dataset.p; if (!PL.on.delete(p)) { if (PL.on.size >= 30) { K.bad('30 joueurs au plus à la fois'); return; } PL.on.add(p); } renderPanel(); };
  ACTS.ax_manyno = () => { PL.on.clear(); renderPanel(); }; ACTS.ax_manyon = () => { PL.list.filter(u => u.online && !u.admin).slice(0, 30).forEach(u => PL.on.add(u.pseudo)); renderPanel(); };
  const each = async (url, body) => { let ok = 0; for (const p of [...PL.on]) { const r = await api('POST', `/admin/user/${enc(p)}/${url}`, body); if (r.ok) ok++; else log(`${p} : ${apiError(r.data)}`, '#ff9a8b'); } K.ok(`✅ Fait pour ${ok} joueur${ok > 1 ? 's' : ''} sur ${PL.on.size}`); PL.on.clear(); closePanel(); return true; };
  ACTS.ax_manygo = async b => {
    const a = AX.v.a, r = String(AX.v.r || '').trim(), t = +AX.v.t || 600; if (!PL.on.size) return;
    if (a === 'gift') { AX.basket(`${PL.on.size} joueur(s)`, {title: '🎁 Récompenser plusieurs joueurs', ok: '🎁 Donner à chacun', send: p => each('money', p)}); return; }
    if (a === 'warn' && r.length < 2) { K.bad('Écris la raison'); return; }
    b.disabled = true; await each(a, a === 'freeze' ? {seconds: t, reason: r || undefined} : a === 'ban' ? {seconds: t, reason: r || undefined} : {reason: r || undefined});
  };
  AX.cmd('/plusieurs', '☑️ Agir sur plusieurs joueurs', 'Coche plusieurs joueurs, puis avertis, gèle, bannis, déconnecte ou récompense-les ensemble.', async () => { PL.on.clear(); PL.list = null; AX.open('ax_many'); const d = await K.call('GET', '/admin/users'); if (d) { PL.list = d.users.sort((a, b) => b.online - a.online || a.pseudo.localeCompare(b.pseudo)); K.refresh('ax_many'); } }, 'Joueurs');

  /* un joueur banni demande pardon depuis l’écran de connexion */
  const api0 = api;
  api = async function (method, url, body) {
    const r = await api0.apply(this, arguments);
    if (url === '/login' && r.data && r.data.banned && body) askPardon(body, r.data.message);
    if (r.status === 503 && r.data && r.data.maintenance) AX.poll();
    if (AX.after && method === 'POST' && r.ok) try { AX.after(url, body, r.data); } catch (e) { console.warn('ax', e); }
    return r;
  };
  function askPardon(who, msg) {
    if (document.getElementById('axPar')) return;
    const el = document.createElement('div'); el.id = 'axPar'; el.className = 'pe'; el.setAttribute('role', 'dialog');
    el.style.cssText = 'position:fixed;inset:0;z-index:9998;display:flex;align-items:center;justify-content:center;background:rgba(20,24,48,.72);padding:12px;box-sizing:border-box';
    el.innerHTML = `<div class="card pe" style="max-width:440px;width:100%;padding:16px;box-sizing:border-box"><h2 style="margin:0 0 6px">🙏 Demander pardon</h2><p id="axParM"></p><small>Tu peux écrire une seule demande. Explique ce qui s’est passé : un admin la lira.</small><textarea id="axParT" maxlength="500" rows="4" style="width:100%;box-sizing:border-box;font:inherit;border:3px solid var(--ink);border-radius:10px;padding:8px;margin:8px 0" aria-label="Ta demande"></textarea>${row('<button class="btn green" id="axParO">📨 Envoyer</button><button class="btn alt" id="axParX">Fermer</button>')}</div>`;
    document.body.appendChild(el); document.getElementById('axParM').textContent = msg; document.getElementById('axParX').onclick = () => el.remove();
    document.getElementById('axParO').onclick = async () => { const text = document.getElementById('axParT').value.trim(); if (text.length < 5) { document.getElementById('axParM').textContent = 'Écris quelques mots de plus.'; return; } const r = await api0('POST', '/pardon', {pseudo: who.pseudo, password: who.password, text}); document.getElementById('axParM').textContent = r.ok ? '✅ Ta demande est envoyée. Reviens plus tard pour voir si tu es pardonné.' : apiError(r.data); if (r.ok) document.getElementById('axParO').remove(); };
  }
})();
