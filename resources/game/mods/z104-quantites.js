/* ===== Module 104 : Quantités (admins) — /karma +58, /karma -58, /argent =5000… : se donner ou s’enlever la quantité qu’on veut de tout ce qui se compte (/quantites pour la liste) ===== */
(() => {
  'use strict';

  const box = k => { if (!S[k] || typeof S[k] !== 'object' || Array.isArray(S[k])) S[k] = {}; return S[k]; };
  const isNum = v => typeof v === 'number' && isFinite(v);

  /* les quantités connues, avec leurs noms en français (plusieurs noms possibles) */
  function known() {
    const Q = {}, add = (names, label, get, set, min, max) => { const q = {label, get, set, min, max, cmd: names[0]}; names.forEach(n => { Q[norm(n).replace(/\s+/g, '')] = q; }); };
    add(['argent', 'gold', 'dollars'], 'argent', () => S.gold || 0, v => { S.gold = v; }, 0);
    add(['force', 'power'], 'force', () => S.power || 0, v => { S.power = v; }, 0);
    add(['niveau', 'level', 'lvl'], 'niveau', () => S.level || 1, v => { S.level = v; }, 1);
    add(['xp', 'experience'], 'expérience', () => S.xp || 0, v => { S.xp = v; }, 0);
    add(['banque', 'bank'], 'argent en banque', () => (S.banque && S.banque.solde) || 0, v => { const B = box('banque'); B.solde = v; if (!B.last) B.last = srvNow(); }, 0);
    add(['karma'], 'points de karma', () => (S.karma && S.karma.p) || 0, v => { box('karma').p = v; }, -100, 100);
    add(['potions', 'potion'], 'potions de soin', () => (S.inv && S.inv.potion) || 0, v => { box('inv').potion = v; }, 0);
    add(['potionscoffre'], 'potions dans le coffre', () => S.chestPotions || 0, v => { S.chestPotions = v; }, 0);
    add(['vie', 'hp'], 'vie', () => S.hp || 0, v => { S.hp = v; }, 1);
    add(['mana', 'ki'], 'mana', () => S.mana || 0, v => { S.mana = v; }, 0);
    add(['niveauxachetes'], 'niveaux achetés', () => S.lvlBought || 0, v => { S.lvlBought = v; }, 0);
    add(['roititan', 'bosskills'], 'victoires contre le Roi Titan', () => S.bossKills || 0, v => { S.bossKills = v; }, 0);
    Object.keys(ORES).forEach(k => add([k, ORES[k].name], ORES[k].name, () => (S.ores && S.ores[k]) || 0, v => { box('ores')[k] = v; }, 0));
    Object.keys(RES_NAMES).forEach(k => add([k, RES_NAMES[k]], RES_NAMES[k], () => (S.res && S.res[k]) || 0, v => { box('res')[k] = v; }, 0));
    if (typeof ELIXIRS !== 'undefined') Object.keys(ELIXIRS).forEach(k => add([k, ELIXIRS[k].name], ELIXIRS[k].name, () => (S.elixirs && S.elixirs[k]) || 0, v => { box('elixirs')[k] = v; }, 0));
    return Q;
  }
  /* sinon : n’importe quel nombre de la partie, par son nom (/bossKills +1) ou son chemin (/b014.perles +5) */
  function byPath(name) {
    const path = String(name).split('.').filter(Boolean); if (!path.length) return null;
    let o = S; for (let i = 0; i < path.length - 1; i++) { o = o && typeof o === 'object' ? o[path[i]] : null; if (!o || typeof o !== 'object') return null; }
    const last = path[path.length - 1]; if (!isNum(o[last])) return null;
    return {label: path.map(p => (typeof SAVE_LABELS !== 'undefined' && SAVE_LABELS[p]) || p).join(' → '), get: () => o[last], set: v => { o[last] = v; }, cmd: path.join('.')};
  }
  function find(name) { return known()[norm(name).replace(/\s+/g, '')] || byPath(name); }

  /* tous les nombres de la partie (3 niveaux de profondeur), pour la fenêtre /quantites */
  function leaves() {
    const out = [], seen = new Set(Object.values(known()).map(q => q.cmd));
    const walk = (o, path, d) => Object.keys(o).forEach(k => { const v = o[k], p = path.concat(k); if (isNum(v) && !(v > 1e12)) out.push(p.join('.')); else if (v && typeof v === 'object' && !Array.isArray(v) && d < 3) walk(v, p, d + 1); });
    walk(S, [], 1);
    return out.filter(p => !seen.has(p) && !/^(gold$|power$|level$|xp$|banque\.solde$|karma\.p$|inv\.potion$|chestPotions$|lvlBought$|bossKills$|ores\.|res\.|elixirs\.|uid$|_|hp$|mana$)/.test(p));
  }

  const amount = s => { const m = String(s).toLowerCase().replace(',', '.').match(/^([+\-=])(\d+(?:\.\d+)?)([km]?)$/); if (!m) return null; return {op: m[1], n: +m[2] * (m[3] === 'k' ? 1000 : m[3] === 'm' ? 1e6 : 1)}; };
  function apply(q, op, n) {
    const before = +q.get() || 0;
    let v = op === '=' ? n : op === '+' ? before + n : before - n;
    if (q.min != null) v = Math.max(q.min, v); if (q.max != null) v = Math.min(q.max, v);
    v = Math.round(v * 100) / 100; q.set(v);
    try { persist(); refreshHud(true); } catch (e) { void e; }
    const d = v - before;
    log(`✓ ${q.label} : ${fmt(before)} → ${fmt(v)} (${d >= 0 ? '+' : ''}${fmt(d)})`, d >= 0 ? '#7ee0a1' : '#ffc933');
    if (panelOpen === 'b104') renderPanel();
  }

  CMD_PRE.push(parts => {
    if (parts.length !== 2 || !IS_ADMIN || !S) return false;
    const a = amount(parts[1]); if (!a) return false;
    const q = find(parts[0].slice(1)); if (!q) return false;
    if (!S.cheats) { log('Commandes admins désactivées. Tapez /activate.', '#ff9a8b'); return true; }
    apply(q, a.op, a.n); return true;
  });

  PANELS.b104 = {
    title: () => '🔢 Quantités (admins)',
    html: () => {
      if (!IS_ADMIN) return '<small>Réservé aux admins du jeu.</small>';
      let h = `<div class="item" style="background:#efeaff;border-width:3px"><b>Se donner ou s’enlever ce qu’on veut</b><small>Dans le chat : <b>/karma +58</b> ajoute 58 points de karma, <b>/karma -58</b> en enlève 58, <b>/karma =58</b> met exactement 58. Ça marche avec tout ce qui se compte : /argent +5000, /force +2k, /niveau +10, /banque +1m, /potions +20, /fer +100, /bois +500… Les boutons ci-dessous font pareil.${S.cheats ? '' : ' <b style="color:#c22a3a">Tape d’abord /activate.</b>'}</small></div>`;
      const btns = c => ['-100', '-10', '-1', '+1', '+10', '+100'].map(x => `<button class="btn ${x[0] === '+' ? 'green' : 'alt'}" style="padding:2px 8px;font-size:12px;min-height:30px" data-act="b104_go" data-c="${esc(c)}" data-x="${x}">${x}</button>`).join('');
      const row = (q, c) => `<div class="item" style="flex-direction:row;flex-wrap:wrap;align-items:center;gap:6px"><div style="flex:1;min-width:160px;display:flex;flex-direction:column"><b>${esc(q.label)} : ${fmt(+q.get() || 0)}</b><code style="font-size:11px;opacity:.7">/${esc(c)} +N</code></div>${btns(c)}</div>`;
      const seen = new Set(), list = Object.values(known()).filter(q => !seen.has(q) && seen.add(q));
      h += '<b>Les principales</b>' + list.map(q => row(q, q.cmd)).join('');
      const more = leaves();
      if (more.length) h += `<b style="display:block;margin-top:8px">Tous les autres nombres de ta partie (${more.length})</b>` + more.map(p => { const q = byPath(p); return q ? row(q, p) : ''; }).join('');
      return h;
    }
  };
  ACTS.b104_go = b => { if (!S.cheats) { toast('Tape d’abord /activate', '#ff9a8b'); return; } const q = find(b.dataset.c), a = amount(b.dataset.x); if (q && a) apply(q, a.op, a.n); };
  CMDS['/quantites'] = () => { if (!IS_ADMIN) { log('Commande réservée aux admins du jeu.', '#ff9a8b'); return; } openPanel('b104'); };
  CMDS['/quantite'] = CMDS['/quantites'];

  CMD_EXTRA.push(['Se donner ou s’enlever une quantité : /karma +58, /argent -500, /niveau =50…', '/quantites', true]);
  AIDE_EXTRA.push('🔢 Admins : /nom +N, /nom -N ou /nom =N pour se donner, s’enlever ou fixer la quantité de tout ce qui se compte (ex. /karma +58, /argent +5000, /fer +100) · /quantites pour tout voir et changer d’un clic');
})();
