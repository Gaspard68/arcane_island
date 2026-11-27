/* ===== Brouillon 96 : Quête épinglée (/epingle) — garder une quête (spéciale ou histoire) affichée à l’écran ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b096');
  /* S.b096.pin = 'q:<id de QUESTS>' ou 'histoire' ou '' */
  const B = () => { if (!S.b096 || typeof S.b096 !== 'object' || Array.isArray(S.b096)) S.b096 = {}; if (typeof S.b096.pin !== 'string') S.b096.pin = ''; return S.b096; };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const strip = h => { const d = document.createElement('div'); d.innerHTML = String(h || ''); return (d.textContent || '').trim(); };

  function qProg(id) {
    const q = QUESTS[id]; if (!q) return null;
    let p = 0; try { p = q.minigames ? mgQuestProg() : ((S.quests && S.quests[id]) || 0); } catch (e) { p = 0; }
    return {name: strip(q.name), desc: strip(q.desc), p: Math.min(p, q.count), n: q.count, done: !!(S.done && S.done[id])};
  }
  /* l’histoire est dans un autre module : on lit sa fenêtre pour trouver l’étape en cours (ligne avec 👉) */
  let hCache = null, hT = 0;
  function storyInfo(force) {
    if (!PANELS.histoire) return null;
    if (!force && hCache && performance.now() - hT < 2000) return hCache;
    hT = performance.now();
    try {
      const d = document.createElement('div'); d.innerHTML = PANELS.histoire.html();
      const head = d.querySelector('.item b'), smalls = [...d.querySelectorAll('small')];
      const now = smalls.find(s => /👉/.test(s.textContent)), all = smalls.filter(s => /^(✅|👉|⬜)/.test(s.textContent.trim()));
      const ok = all.filter(s => /^✅/.test(s.textContent.trim())).length;
      const H = S.histoire || {};
      let goal = now ? now.textContent.replace('👉', '').trim() : '';
      if (!goal && d.querySelector('[data-act="histoire_claim"]')) goal = 'Chapitre fini : récupère ta récompense (/histoire) !';
      if (!goal) goal = (smalls[0] && smalls[0].textContent.trim()) || 'Ouvre /histoire pour continuer.';
      hCache = {name: '📖 ' + (head ? head.textContent.trim() : 'Histoire'), desc: goal, p: ok, n: all.length || 1, done: !!(H.ch && H.ch > 8 && !now)};
    } catch (e) { hCache = {name: '📖 Histoire', desc: 'Ouvre /histoire pour continuer.', p: 0, n: 1, done: false}; }
    return hCache;
  }
  function pinned() {
    const pin = S ? B().pin : '';
    if (pin === 'histoire') return storyInfo();
    if (pin.startsWith('q:')) return qProg(pin.slice(2));
    return null;
  }

  /* ---------- la petite carte à l’écran ---------- */
  const card = document.createElement('div');
  card.id = 'b096_card'; card.className = 'card';
  card.setAttribute('role', 'status');
  card.style.cssText = 'position:fixed;z-index:6;display:none;width:230px;max-width:46vw;padding:7px 9px;font-size:12px;line-height:1.25;cursor:pointer;opacity:.94';
  document.body.appendChild(card);
  card.addEventListener('click', e => {
    e.stopPropagation();
    if (e.target.closest && e.target.closest('[data-x]')) { B().pin = ''; persist(); card.style.display = 'none'; toast('Quête désépinglée', '#c9bfff'); return; }
    const pin = B().pin; if (pin === 'histoire' && CMDS['/histoire']) CMDS['/histoire'](); else openPanel('quests');
  });
  ['touchstart', 'pointerdown'].forEach(ev => card.addEventListener(ev, e => e.stopPropagation(), {passive: true}));
  let sig = '', cT = 0, doneSaid = '';
  function place() {
    const ph = document.body.classList.contains('phone'), r = el => { const e = document.getElementById(el); return e && e.offsetParent !== null ? e.getBoundingClientRect() : null; };
    if (ph) { const s = r('stats'); card.style.left = '8px'; card.style.right = ''; card.style.top = ((s ? s.bottom : 80) + 6) + 'px'; }
    else { const t = r('topr'); card.style.right = '12px'; card.style.left = ''; card.style.top = ((t ? t.bottom : 200) + 8) + 'px'; }
  }
  HOOK.tick.push(dt => {
    cT -= dt; if (cT > 0) return; cT = 0.5;
    const info = S && running ? pinned() : null;
    const show = !!(info && !panelOpen && !mgOpen && !(typeof voyage !== 'undefined' && voyage) && !(typeof mapOpen !== 'undefined' && mapOpen) && !document.body.classList.contains('chatting'));
    card.style.display = show ? 'block' : 'none';
    if (!info) return;
    if (info.done && doneSaid !== B().pin) { doneSaid = B().pin; toast(`📌 Quête épinglée terminée : ${info.name}`, '#7ee0a1'); }
    if (!show) return;
    place();
    const s = JSON.stringify(info); if (s === sig) return; sig = s;
    const pc = Math.round(100 * Math.min(1, info.p / Math.max(1, info.n)));
    card.innerHTML = `<div style="display:flex;justify-content:space-between;gap:6px;align-items:flex-start"><b style="font-size:13px">📌 ${esc(info.name)}</b><span data-x="1" title="Désépingler" aria-label="Désépingler" style="cursor:pointer;font-weight:700;padding:0 4px">✕</span></div>`
      + `<div style="color:var(--muted);margin:2px 0 4px">${info.done ? '✅ Terminée !' : esc(info.desc)}</div>`
      + `<div class="bar" style="height:9px"><i style="width:${pc}%;background:${info.done ? 'var(--xp)' : 'var(--mana)'}"></i></div>`
      + `<small style="font-size:11px">${info.p} / ${info.n}</small>`;
  });

  /* ---------- la fenêtre pour choisir ---------- */
  PANELS.b096 = {
    title: () => '📌 Quête épinglée',
    html: () => {
      const c = B();
      let h = '<small>Choisis une quête : elle reste affichée dans un coin de l’écran avec ce qu’il faut faire et ta progression. Touche-la pour ouvrir la quête, ✕ pour l’enlever.</small>';
      const S1 = storyInfo(true);
      if (S1) h += `<div class="item"${c.pin === 'histoire' ? ' style="background:#fff7d6"' : ''}><b>${esc(S1.name)}</b><small>${esc(S1.desc)}</small>${c.pin === 'histoire' ? btn('b096_pin', '📌 Épinglée (enlever)', ' data-k=""', 'alt') : btn('b096_pin', '📌 Épingler', ' data-k="histoire"', 'green')}</div>`;
      h += '<b>Quêtes spéciales</b><div class="bgrid">' + Object.keys(QUESTS).map(id => {
        const q = qProg(id); if (!q) return '';
        const on = c.pin === 'q:' + id;
        return `<div class="item"${on ? ' style="background:#fff7d6"' : ''}><b>${esc(q.name)}${q.done ? ' ✅' : ''}</b><small>${esc(q.desc)}</small><small>${q.p} / ${q.n}</small>`
          + (q.done ? '<small>Terminée</small>' : on ? btn('b096_pin', '📌 Épinglée (enlever)', ' data-k=""', 'alt') : btn('b096_pin', '📌 Épingler', ` data-k="q:${esc(id)}"`, 'green')) + '</div>';
      }).join('') + '</div>';
      return h;
    }
  };
  ACTS.b096_pin = b => {
    const k = b.dataset.k || '';
    B().pin = k; doneSaid = ''; sig = ''; hCache = null; persist();
    toast(k ? '📌 Quête épinglée à l’écran' : 'Quête désépinglée', '#c9bfff'); renderPanel();
  };

  CMDS['/epingle'] = () => openPanel('b096');
  CMDS['/epingler'] = CMDS['/epingle'];
  CMDS['/epingletest'] = () => {
    if (!adminOk()) return;
    const id = Object.keys(QUESTS).find(k => !(S.done && S.done[k]));
    B().pin = id ? 'q:' + id : (PANELS.histoire ? 'histoire' : ''); sig = ''; doneSaid = ''; persist();
    log('Admin : quête épinglée → ' + (B().pin || 'aucune'), '#c9bfff');
  };

  ACT_INFO['/epingle'] = ['aventure', '📌 Quête épinglée', 'Garde une quête spéciale ou l’histoire affichée dans un coin de l’écran, avec ce qu’il faut faire et ta progression.'];
  ACTIVITIES.push(['📌 Quête épinglée', '/epingle']);
  HELP_EXTRA.push('<div class="item"><b>📌 Quête épinglée</b><small>Tape /epingle et choisis une quête spéciale ou l’histoire : elle reste affichée dans un coin de l’écran (ce qu’il faut faire et ta progression). Touche la carte pour ouvrir la quête, ✕ pour l’enlever.</small></div>');
  AIDE_EXTRA.push('📌 Quête épinglée (/epingle) : une quête toujours affichée à l’écran');
  CMD_EXTRA.push(['Épingler une quête', '/epingle', false], ['Test : épingler une quête', '/epingletest', true]);
})();
