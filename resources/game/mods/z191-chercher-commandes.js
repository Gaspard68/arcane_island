/* ===== Module 191 (liste 5, 2.255) : 🔎 Chercher (Ctrl+K ou /chercher) — trouver une fenêtre, une activité ou une commande en tapant un mot,
   l’épingler dans la barre de favoris ⭐, et des commandes qui se complètent pendant qu’on écrit et corrigent les fautes de frappe ===== */
(() => {
  'use strict';

  const P = 'chercher191';
  const Q = {q: '', sel: 0};
  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const words = s => norm(s).split(' ').filter(Boolean);

  /* ---------- tout ce qu’on peut trouver ---------- */
  function catalog() {
    const out = [], seen = new Set();
    const add = (label, run, desc, kind) => {
      const key = run; if (!label || !run || seen.has(key)) return; seen.add(key);
      out.push({label: String(label).replace(/<[^>]+>/g, ''), run: String(run), desc: String(desc || '').replace(/<[^>]+>/g, ''), kind});
    };
    /* les boutons du menu (Sac, Quêtes, Compte, Aide…) */
    document.querySelectorAll('#menuBtns button, #quickBtns button').forEach(b => {
      const t = (b.textContent || '').trim(); if (!t || b.id === 'bMenu' || b.offsetParent === null && b.style.display === 'none') return;
      add(t, b.dataset.open ? 'open:' + b.dataset.open : b.id ? 'id:' + b.id : '', b.title || '', 'menu');
    });
    try { Object.entries(ACT_INFO).forEach(([cmd, v]) => add(v[1], cmd, v[2], 'act')); } catch (e) { void e; }
    ACTIVITIES.forEach(([l, c]) => add(l, c, '', 'act'));
    CMD_EXTRA.forEach(([l, c, adm]) => { if (!adm || (IS_ADMIN && S && S.cheats)) add(l, c, adm ? __t('Commande admin') : '', adm ? 'adm' : 'cmd'); });
    return out;
  }
  function search(q) {
    const w = words(q); if (!w.length) return [];
    return catalog().map(it => {
      const hay = norm(it.label + ' ' + it.run + ' ' + it.desc), lab = norm(it.label);
      if (!w.every(x => hay.includes(x))) return null;
      const score = (lab.startsWith(w[0]) ? 0 : lab.includes(w[0]) ? 1 : 2) + (it.kind === 'menu' ? -0.5 : it.kind === 'adm' ? 0.5 : 0);
      return Object.assign({score}, it);
    }).filter(Boolean).sort((a, b) => a.score - b.score || a.label.length - b.label.length).slice(0, 40);
  }
  function runIt(run) {
    closePanel();
    if (run.startsWith('open:')) { const b = document.querySelector(`#menuBtns [data-open="${CSS.escape(run.slice(5))}"], #quickBtns [data-open="${CSS.escape(run.slice(5))}"]`); if (b) b.click(); else openPanel(run.slice(5)); return; }
    if (run.startsWith('id:')) { const b = document.getElementById(run.slice(3)); if (b) b.click(); return; }
    const parts = run.split(' '); if (CMDS[parts[0]]) { try { CMDS[parts[0]](parts.slice(1).join(' '), parts); } catch (e) { console.warn(e); } return; }
    try { runCommand(run); } catch (e) { console.warn(e); }
  }
  const favs = () => (S && S.b093 && Array.isArray(S.b093.list)) ? S.b093.list : null;

  PANELS[P] = {title: () => __t('🔎 Chercher'), html: () => {
    let h = `<div class="field"><label for="q191">${__t('Une fenêtre, une activité, une commande… (ex. forge, pêche, maison, monture)')}</label><input id="q191" autocomplete="off" value="${esc(Q.q)}" placeholder="${__t('Tape un mot…')}"></div><div id="r191">${results()}</div>`;
    h += `<small>${__t('Astuce : Ctrl+K ouvre cette fenêtre de partout. ⭐ épingle une activité dans ta barre de favoris.')}</small>`;
    return h;
  }};
  function results() {
    if (!Q.q.trim()) return `<small>${__t('Commence à écrire : les résultats s’affichent tout de suite.')}</small>`;
    const r = search(Q.q); if (!r.length) return `<small>${__tt`Rien trouvé pour « ${esc(Q.q)} ».`}</small>` + suggestHtml(Q.q.startsWith('/') ? Q.q.split(' ')[0] : '/' + words(Q.q).join(''));
    const fl = favs() || [];
    Q.sel = Math.min(Q.sel, r.length - 1);
    return r.map((it, i) => {
      const pinned = fl.some(f => f[1] === it.run), cmd = it.run.startsWith('/');
      const tag = it.kind === 'menu' ? __t('Menu') : it.kind === 'adm' ? __t('Admin') : it.kind === 'act' ? __t('Activité') : __t('Commande');
      return `<div class="item" style="flex-direction:row;align-items:center;gap:8px;${i === Q.sel ? 'outline:3px solid #7a6cff' : ''}"><div style="flex:1;min-width:0"><b>${esc(it.label)}</b> <small style="opacity:.7">· ${tag}${cmd ? ' · ' + esc(it.run) : ''}</small>${it.desc ? `<small style="display:block">${esc(it.desc)}</small>` : ''}</div>`
        + (cmd && favs() ? btn('q191pin', pinned ? '★' : '☆', ` data-c="${esc(it.run)}" data-l="${esc(it.label)}" title="${pinned ? __t('Retirer des favoris') : __t('Épingler dans la barre de favoris')}"`, pinned ? 'green' : 'alt') : '')
        + btn('q191go', __t('Ouvrir'), ` data-r="${esc(it.run)}"`, 'violet') + '</div>';
    }).join('');
  }
  function refresh() { const r = document.getElementById('r191'); if (r) r.innerHTML = results(); }
  document.addEventListener('input', ev => { if (ev.target && ev.target.id === 'q191') { Q.q = ev.target.value; Q.sel = 0; refresh(); } });
  document.addEventListener('keydown', ev => {
    if (ev.target && ev.target.id === 'q191') {
      const r = search(Q.q);
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); Q.sel = clamp(Q.sel + (ev.key === 'ArrowDown' ? 1 : -1), 0, Math.max(0, r.length - 1)); refresh(); }
      else if (ev.key === 'Enter' && r[Q.sel]) { ev.preventDefault(); runIt(r[Q.sel].run); }
      return;
    }
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'k' || ev.key === 'K') && running && !REMOTE_EXEC) { ev.preventDefault(); open(); }
  }, true);
  function open() { Q.sel = 0; openPanel(P); setTimeout(() => { const i = document.getElementById('q191'); if (i) { i.focus(); i.select(); } }, 30); }
  ACTS.q191go = b => runIt(b.dataset.r);
  ACTS.q191pin = b => {
    const fl = favs(); if (!fl) return;
    const i = fl.findIndex(f => f[1] === b.dataset.c);
    if (i >= 0) fl.splice(i, 1);
    else if (fl.length >= 8) { toast(__t('Ta barre de favoris est pleine (8 au maximum) : retire d’abord une activité.'), '#ff9a8b'); return; }
    else { fl.push([String(b.dataset.l).slice(0, 40), b.dataset.c]); S.b093.on = 1; toast(__tt`⭐ ${b.dataset.l} est dans ta barre de favoris`, '#7ee0a1'); }
    persist(); refresh();
  };
  CMDS['/chercher'] = rest => { Q.q = rest || ''; open(); };
  CMDS['/recherche'] = CMDS['/chercher'];

  /* bouton 🔎 dans le menu (groupe Réglages) */
  function addMenuBtn() {
    if (document.getElementById('b191')) return;
    const help = document.querySelector('#menuBtns [data-open="help"]'); if (!help) return;
    const b = document.createElement('button'); b.className = 'btn alt'; b.id = 'b191'; b.textContent = __t('🔎 Chercher'); b.title = __t('Trouver une fenêtre, une activité ou une commande (Ctrl+K)');
    b.addEventListener('click', () => open()); help.parentNode.insertBefore(b, help);
  }
  addMenuBtn(); HOOK.start.push(addMenuBtn);

  /* ---------- commandes : fautes de frappe ---------- */
  /* commandes du jeu lui-même (pas des modules) que les joueurs peuvent taper */
  const CORE = /*fr*/'/acheterlot /acheterniveau /activites /aide /alchimie /armures /base /bateau /bestiaire /carte /cartetresor /chaudron /coffre /combiner /commandes /compagnons /compte /couleurs /courses /defis /ecurie /emotes /enchant /enleverarmure /expeditions /forge /guilde /help /heure /hippodrome /jardin /louersanctuaire /maison /menu /meteo /mondes /monstres /musique /peche /personnage /poissons /potager /potions /profil /reinitialiser /relacher /sac /saisons /sanctuaire /son /succes /synchro /tenues /tourdesepreuves /tresor /trophees /tuto /vendre /version /versions /vip'.split(' ');
  function known() {
    const set = new Set([...Object.keys(CMDS), ...CORE]);
    CMD_EXTRA.forEach(([, c, adm]) => { if (!adm || IS_ADMIN) set.add(String(c).split(' ')[0]); });
    try { Object.keys(ACT_INFO).forEach(c => set.add(c.split(' ')[0])); } catch (e) { void e; }
    ACTIVITIES.forEach(([, c]) => set.add(String(c).split(' ')[0]));
    [...HELP_EXTRA, ...AIDE_EXTRA].forEach(t => { for (const m of String(t).matchAll(/\/[a-zà-ÿ0-9_]{2,}/gi)) set.add(m[0].toLowerCase()); });
    if (!IS_ADMIN) CMD_EXTRA.forEach(([, c, adm]) => { if (adm) set.delete(String(c).split(' ')[0]); }); /* les commandes admin restent cachées aux joueurs */
    return [...set].filter(c => c.startsWith('/') && c.length > 2);
  }
  function dist(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 9;
    const d = Array.from({length: a.length + 1}, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); /* deux lettres inversées */
    }
    return d[a.length][b.length];
  }
  function closest(c) {
    c = norm(c).replace(/\s/g, ''); if (!c.startsWith('/')) c = '/' + c;
    const max = c.length <= 5 ? 1 : 2;
    return known().map(k => [k, dist(c, norm(k))]).filter(([, d]) => d > 0 && d <= max).sort((a, b) => a[1] - b[1] || a[0].length - b[0].length).slice(0, 3).map(x => x[0]);
  }
  function suggestHtml(c) {
    const s = closest(c); if (!s.length) return '';
    return `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><small>${__t('Tu voulais dire :')}</small>${s.map(k => btn('q191go', esc(k), ` data-r="${esc(k)}"`, 'alt')).join('')}</div>`;
  }
  /* appelé par le jeu quand une commande est inconnue : propose les plus proches */
  window.cmdUnknown191 = c => {
    const s = closest(c);
    if (s.length) log(__tt`Commande inconnue : ${c} · Tu voulais dire ${s.join(__t(' ou '))} ?`, '#ff9a8b');
    else log(__t('Commande inconnue : ') + c + __t(' · tape /chercher pour trouver ce que tu veux'), '#ff9a8b');
    return true;
  };

  /* ---------- commandes : la liste se complète pendant qu’on écrit ---------- */
  let box = null, cur = [], pick = -1;
  function ensureBox() {
    if (box) return box;
    box = document.createElement('div'); box.id = 'ac191'; box.className = 'pe';
    box.style.cssText = 'position:fixed;z-index:70;display:none;flex-direction:column;gap:2px;padding:4px;background:#fffdf5;border:3px solid #1d2340;border-radius:12px;box-shadow:0 3px 0 #1d2340;font:600 13px Fredoka,system-ui,sans-serif;color:#1d2340;max-height:40vh;overflow:auto';
    box.addEventListener('pointerdown', ev => { const it = ev.target.closest('[data-c]'); if (!it) return; ev.preventDefault(); fill(it.dataset.c); });
    document.body.appendChild(box); return box;
  }
  const inputOk = el => el && (el.id === 'chatInput' || el.id === 'cmdIn');
  function hide() { if (box) box.style.display = 'none'; cur = []; pick = -1; }
  function fill(c) { const el = document.activeElement && inputOk(document.activeElement) ? document.activeElement : document.getElementById('chatInput'); if (!el) return; el.value = c + ' '; el.focus(); hide(); }
  function show(el) {
    const v = el.value; if (!v.startsWith('/') || v.includes(' ') || v.length < 2) { hide(); return; }
    const n = norm(v), list = known();
    cur = list.filter(k => norm(k).startsWith(n)).sort((a, b) => a.length - b.length || a.localeCompare(b)).slice(0, 8);
    if (!cur.length) cur = closest(v);
    if (!cur.length || (cur.length === 1 && cur[0] === v)) { hide(); return; }
    const b = ensureBox(); pick = -1;
    b.innerHTML = cur.map((k, i) => `<div data-c="${esc(k)}" data-i="${i}" style="padding:4px 8px;border-radius:8px;cursor:pointer">${esc(k)}</div>`).join('') + `<small style="opacity:.6;padding:0 6px">${__t('Tab pour compléter')}</small>`;
    const r = el.getBoundingClientRect(); b.style.left = Math.max(6, r.left) + 'px'; b.style.minWidth = Math.min(260, r.width) + 'px';
    b.style.display = 'flex'; b.style.top = Math.max(6, r.top - b.offsetHeight - 4) + 'px';
  }
  function mark() { if (!box) return; [...box.querySelectorAll('[data-i]')].forEach(d => { d.style.background = +d.dataset.i === pick ? '#e4dcff' : ''; }); }
  document.addEventListener('input', ev => { if (inputOk(ev.target)) show(ev.target); });
  document.addEventListener('focusout', ev => { if (inputOk(ev.target)) setTimeout(hide, 150); });
  document.addEventListener('keydown', ev => {
    if (!inputOk(ev.target) || !cur.length || !box || box.style.display === 'none') return;
    if (ev.key === 'Tab') { ev.preventDefault(); ev.stopPropagation(); fill(cur[Math.max(0, pick)]); }
    else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); ev.stopPropagation(); pick = (pick + (ev.key === 'ArrowDown' ? 1 : cur.length - 1) + (pick < 0 && ev.key === 'ArrowUp' ? 1 : 0)) % cur.length; mark(); }
    else if (ev.key === 'Enter' && pick >= 0) { ev.preventDefault(); ev.stopPropagation(); fill(cur[pick]); }
    else if (ev.key === 'Escape') hide();
  }, true);

  HELP_EXTRA.push(__t('<div class="item"><b>🔎 Chercher</b><small>Ctrl+K (ou Menu → 🔎 Chercher, ou /chercher) : tape un mot comme « forge », « pêche » ou « maison » et ouvre tout de suite la bonne fenêtre, activité ou commande. Le bouton ☆ l’épingle dans ta barre de favoris. Quand tu écris une commande, la liste se complète toute seule (touche Tab) et le jeu te propose la bonne commande si tu fais une faute de frappe.</small></div>'));
  AIDE_EXTRA.push(__t('🔎 Chercher (/chercher ou Ctrl+K) : trouve une fenêtre, une activité ou une commande en tapant un mot'));
  ACT_INFO['/chercher'] = ['aventure', __t('🔎 Chercher'), __t('Trouve une fenêtre, une activité ou une commande en tapant un mot, et épingle-la dans tes favoris.')];
  CMD_EXTRA.push([__t('Chercher une fenêtre, une activité ou une commande'), '/chercher', false]);
})();
