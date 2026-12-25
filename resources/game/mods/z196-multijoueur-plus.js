/* ===== Module 196 (liste 5, 2.260) : jouer à plusieurs plus facilement —
   📶 un point à côté de l’heure montre la connexion (vert, orange, rouge) et le jeu se reconnecte tout seul ;
   « ⋯ » dans la liste des joueurs de la session : carte de visite, courrier, duel, inviter, signaler ;
   🚩 un signalement joint les derniers messages du joueur dans le tchat, et « Mes signalements » montre ce qu’ils sont devenus ;
   🌐 les messages rapides et les petites phrases courantes s’affichent dans ta langue (français ou anglais) ===== */
(() => {
  'use strict';

  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;

  /* ================= connexion (z-index 4 : sous l’interface, sinon le point passe devant les menus ouverts) ================= */
  const st = document.createElement('style');
  st.textContent = '#net196{position:fixed;z-index:4;width:15px;height:15px;border-radius:50%;border:2px solid #1d2340;box-shadow:0 0 0 2px #fff;cursor:pointer;display:none;padding:0}'
    + '#net196.ok{background:#2ecc71}#net196.mid{background:#ffb020;animation:net196 1s infinite alternate}#net196.bad{background:#ff4d4d;animation:net196 .8s infinite alternate}'
    + '@keyframes net196{to{opacity:.5}}';
  document.head.appendChild(st);
  const dot = document.createElement('button');
  dot.id = 'net196'; dot.type = 'button';
  document.body.appendChild(dot);

  function state() {
    if (!navigator.onLine) return 'bad';
    if (typeof SYNC !== 'undefined' && SYNC.dirty && SYNC.error) return 'bad';
    const rt = typeof RT !== 'undefined' && RT.pusher && RT.pusher.connection ? RT.pusher.connection.state : null;
    if (rt && rt !== 'connected') return rt === 'failed' ? 'bad' : 'mid';
    return 'ok';
  }
  const label = s => s === 'ok' ? __t('📶 Connexion bonne') : s === 'mid' ? __t('📶 Reconnexion en cours…') : __t('📶 Pas de connexion : ta partie est gardée sur cet appareil et sera envoyée dès le retour du réseau');
  let last = 'ok';
  function place() {
    const show = running && typeof online !== 'undefined' && online && typeof account !== 'undefined' && account && !SPEC_ON;
    const c = document.getElementById('clock');
    if (!show || !c || c.offsetParent === null) { dot.style.display = 'none'; return; }
    const r = c.getBoundingClientRect();
    let x = r.left - 20, y = r.top + r.height / 2 - 7;
    /* 2.271 : petit écran : le bouton du tchat ou 😀 est déjà là, le point passe sous l’heure */
    if (['bChat', 'confortWheel'].some(id => { const b = document.getElementById(id), q = b && b.style.display !== 'none' ? b.getBoundingClientRect() : null; return q && q.width && x - 2 < q.right && x + 17 > q.left && y - 2 < q.bottom && y + 17 > q.top; })) { x = r.left + 8; y = r.bottom + 8; }
    dot.style.display = 'block'; dot.style.left = x + 'px'; dot.style.top = y + 'px';
    const s = state();
    if (dot.className !== s) { dot.className = s; dot.title = label(s); dot.setAttribute('aria-label', label(s)); }
    if (s !== last) {
      if (s === 'bad') toast(label(s), '#ff9a8b');
      else if (last === 'bad') { toast(__t('📶 Connexion retrouvée !'), '#7ee081'); reconnect(); }
      last = s;
    }
  }
  setInterval(place, 1000);
  addEventListener('resize', place);
  /* reconnexion : le tchat et les joueurs reviennent, et la partie est envoyée */
  function reconnect() {
    try { if (typeof RT !== 'undefined' && RT.pusher && RT.pusher.connection && RT.pusher.connection.state !== 'connected') RT.pusher.connect(); } catch (e) { void e; }
    try { if (typeof RT !== 'undefined' && !RT.pusher && typeof rtStart === 'function') rtStart(); } catch (e) { void e; }
    try { if (typeof syncNow === 'function') syncNow(); } catch (e) { void e; }
  }
  addEventListener('online', () => setTimeout(() => { reconnect(); place(); }, 800));
  addEventListener('offline', place);
  /* revenir sur l’onglet après un long moment : on vérifie tout de suite */
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => { if (state() !== 'ok') reconnect(); place(); }, 500); });
  dot.addEventListener('click', () => {
    const s = state(), ago = typeof SYNC !== 'undefined' && SYNC.lastOk ? Math.round((Date.now() - SYNC.lastOk) / 1000) : null;
    toast(label(s) + (ago != null ? ' · ' + __tt`partie envoyée il y a ${fmt(ago)} s` : ''), s === 'ok' ? '#7ee081' : '#ffd84a');
    if (s !== 'ok') reconnect();
  });

  /* ================= les derniers messages de chacun (pour les signalements) ================= */
  const REC = [];
  /* ================= traduction des petites phrases ================= */
  /* français=anglais ; les 8 messages rapides de base et des phrases courtes qu’on écrit souvent */
  const PHRASES = /*fr*/'Viens ici !=Come here!|Merci !=Thanks!|Attention !=Watch out!|Aide-moi !=Help me!|Suis-moi=Follow me|Bien joué !=Well played!|J’arrive=On my way|Au revoir=Goodbye|Bonjour=Hello|Salut=Hi|Oui=Yes|Non=No|Merci beaucoup=Thank you very much|De rien=You’re welcome|On échange ?=Trade?|Tu veux être mon ami ?=Do you want to be my friend?|Je dois partir=I have to go|Attends-moi=Wait for me|On fait équipe ?=Team up?|Bonne nuit=Good night|Désolé=Sorry|D’accord=OK|Bonne chance=Good luck|Bravo=Congrats|Tu es où ?=Where are you?|Je suis là=I am here'
    .split('|').map(p => p.split('='));
  const key = t => norm(String(t || '')).replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
  const FR = new Map(), EN = new Map();
  PHRASES.forEach(([f, e]) => { FR.set(key(f), [f, e]); EN.set(key(e), [f, e]); });
  const meEn = () => !!window.__LANG;
  /* la phrase dans ma langue si elle a été écrite dans l’autre, sinon null */
  function translate(text) {
    const k = key(text); if (!k) return null;
    if (meEn() && FR.has(k) && !EN.has(k)) return FR.get(k)[1];
    if (!meEn() && EN.has(k) && !FR.has(k)) return EN.get(k)[0];
    return null;
  }
  window.translate196 = translate;
  const chatIn0 = mpChatIn;
  mpChatIn = function (m) {
    try {
      if (m && m.pseudo && typeof m.text === 'string' && !m.mine && !(MP.chatSeen && MP.chatSeen.has(m.id))) {
        REC.push({p: m.pseudo, t: m.text, at: Date.now()}); if (REC.length > 80) REC.shift();
        const tr = translate(m.text);
        if (tr) m = Object.assign({}, m, {text: m.text + ' (🌐 ' + tr + ')'});
      }
    } catch (e) { void e; }
    return chatIn0.apply(this, [m].concat([].slice.call(arguments, 1)));
  };
  const lastOf = who => { const n = norm(who || ''); return REC.filter(r => norm(r.p) === n).slice(-10).map(r => `${r.p} : ${r.t}`.slice(0, 220)); };

  /* ================= signalement : joindre le tchat, et mes signalements ================= */
  if (PANELS.rp48) {
    const h0 = PANELS.rp48.html;
    PANELS.rp48.html = function () {
      const h = h0.apply(this, arguments);
      if (!/rp48send/.test(h)) return h; /* pas encore de compte : rien à ajouter */
      const box = `<div id="rp196" style="display:flex;flex-direction:column;gap:2px;margin-top:6px"><label class="row" style="gap:8px;align-items:center"><input type="checkbox" id="rp196chat" checked> <small>${__t('Joindre ses derniers messages du tchat (la preuve pour les admins)')}</small></label><small id="rp196n" style="opacity:.75"></small></div>`;
      /* la case juste avant le bouton « Envoyer » */
      const i = h.lastIndexOf('<div class="row" style="margin-top:8px">');
      return (i > 0 ? h.slice(0, i) + box + h.slice(i) : h + box) + `<div class="row" style="margin-top:6px">${btn('rp196mine', __t('📋 Mes signalements'), '', 'alt')}</div>`;
    };
  }
  const rpCount = () => { const i = document.getElementById('rp48who'), n = document.getElementById('rp196n'); if (!i || !n) return; const L = lastOf(i.value); n.textContent = L.length ? __tt`${L.length} message(s) de ce joueur trouvé(s) depuis que tu es connecté.` : __t('Aucun message de ce joueur dans ton tchat pour l’instant.'); };
  document.addEventListener('input', e => { if (e.target && e.target.id === 'rp48who') rpCount(); });
  const rp0 = window.renderPanel;
  window.renderPanel = function () { const r = rp0.apply(this, arguments); try { if (panelOpen === 'rp48') rpCount(); } catch (e) { void e; } return r; };
  /* le jeu envoie le signalement avec api('POST', '/report', …) : on y ajoute le tchat si la case est cochée */
  const api0 = window.api;
  window.api = function (method, path, body) {
    try {
      if (method === 'POST' && path === '/report' && body && typeof body === 'object') {
        const c = document.getElementById('rp196chat');
        if (!c || c.checked) { const L = lastOf(body.pseudo); if (L.length) body = Object.assign({}, body, {chat: L}); }
      }
    } catch (e) { void e; }
    return api0.apply(this, [method, path, body].concat([].slice.call(arguments, 3)));
  };
  const MINE = {list: null};
  const REASON = {insultes: __t('Insultes ou méchanceté'), triche: __t('Triche'), arnaque: __t('Arnaque (vente, échange, prêt)'), spam: __t('Spam ou pub'), autre: __t('Autre chose')};
  PANELS.rp196mine = {title: () => __t('📋 Mes signalements'), html: () => {
    if (MINE.list === null) { api('GET', '/report/mine').then(r => { MINE.list = r && r.ok ? r.data.reports : []; if (panelOpen === 'rp196mine') renderPanel(); }).catch(() => { MINE.list = []; }); return `<small>${__t('Chargement…')}</small>`; }
    if (!MINE.list.length) return `<div class="item"><b>${__t('Aucun signalement')}</b><small>${__t('Tu n’as signalé personne. Si un joueur est méchant ou triche, utilise 🚩 dans la liste des joueurs.')}</small></div>`;
    return `<small>${__t('Les admins lisent chaque signalement. « Traité » veut dire qu’un admin s’en est occupé.')}</small>` + MINE.list.map(x => `<div class="item"><b>${x.status === 'open' ? '⏳' : '✅'} ${esc(x.target)} <small style="font-weight:600;opacity:.7">· ${esc(REASON[x.reason] || x.reason)}</small></b><small>${x.status === 'open' ? __t('En attente : un admin va le regarder.') : __t('Traité par un admin.')} ${new Date(x.at).toLocaleDateString()}</small></div>`).join('');
  }};
  ACTS.rp196mine = () => { MINE.list = null; openPanel('rp196mine'); };
  CMDS['/messignalements'] = () => ACTS.rp196mine();

  /* les admins voient le tchat joint et le nombre de signalements dans la fenêtre 🚩 Signalements (module 119) */

  /* ================= « ⋯ » dans la liste des joueurs de la session ================= */
  const PL = {who: '', id: null};
  if (typeof mpPlayersListHtml === 'function') {
    const pl0 = mpPlayersListHtml;
    mpPlayersListHtml = function () {
      const h = pl0.apply(this, arguments);
      return h.replace(/<button class="btn alt" data-act="rp48open" data-k="([^"]*)"/g, (all, k) => {
        const p = (MP.players || []).find(x => esc(x.pseudo) === k);
        return `<button class="btn alt" data-act="pl196" data-k="${k}" data-id="${p ? p.id : ''}" style="padding:3px 9px;font-size:13px" title="${__t('Plus d’actions')}" aria-label="${__t('Plus d’actions')}">⋯</button>` + all;
      });
    };
  }
  PANELS.pl196 = {title: () => '👤 ' + PL.who, html: () => {
    const a = [];
    if (CMDS['/cartevisite']) a.push(btn('pl196c', __t('🪪 Sa carte de visite'), ` data-c="/cartevisite ${esc(PL.who)}"`));
    if (CMDS['/courrier']) a.push(btn('pl196c', __t('📬 Lui écrire'), ` data-c="/courrier ${esc(PL.who)}"`));
    if (CMDS['/duel']) a.push(btn('pl196c', __t('⚔️ Duel amical'), ` data-c="/duel ${esc(PL.who)}"`));
    if (PL.id) a.push(btn('mpgoto', __t('🧭 Aller le voir'), ` data-id="${PL.id}"`, 'green'), btn('mpinvite', __t('🏠 Inviter dans ma base'), ` data-id="${PL.id}"`, 'alt'));
    a.push(btn('pl196c', __t('🚩 Signaler'), ` data-c="/signaler ${esc(PL.who)}"`, 'red'));
    return `<div class="item"><small>${__t('Tout ce que tu peux faire avec ce joueur.')}</small><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${a.join('')}</div></div>`;
  }};
  ACTS.pl196 = b => { PL.who = b.dataset.k || ''; PL.id = b.dataset.id || null; openPanel('pl196'); };
  ACTS.pl196c = b => { closePanel(); runCommand(b.dataset.c); };

  HELP_EXTRA.push(`<div class="item"><b>📶 ${__t('Jouer à plusieurs')}</b><small>${__t('Le point à gauche de l’heure montre ta connexion : vert = bonne, orange = reconnexion, rouge = pas de réseau (ta partie est gardée sur l’appareil et envoyée au retour). Dans la liste des joueurs, « ⋯ » ouvre toutes les actions (carte de visite, courrier, duel, signaler). Un signalement joint les derniers messages du joueur, et /messignalements montre ce qu’ils sont devenus. Les messages rapides et les petites phrases courantes s’affichent dans ta langue.')}</small></div>`);
  AIDE_EXTRA.push(__t('📋 Mes signalements (/messignalements) : ce que les admins ont fait de tes signalements'));
  ACT_INFO['/messignalements'] = ['joueurs', __t('📋 Mes signalements'), __t('Les joueurs que tu as signalés, et si un admin s’en est occupé.')];
  CMD_EXTRA.push([__t('Mes signalements'), '/messignalements', false]);
})();
