/* ===== Module 198 (liste 5, 2.262) : lire et entendre plus facilement (réglages dans Compte) —
   🌓 contraste fort : textes noirs sur fond blanc, bords épais, noms au-dessus des personnages sur fond sombre (/contraste) ;
   💬 sous-titres des sons : les bruits importants s’écrivent à l’écran (coup, pièces, coffre, portail…), et un monstre qui arrive derrière toi est signalé (/soustitres) ===== */
(() => {
  'use strict';

  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { void e; } };
  SAVE_MAPS.push('lis198');
  const L = () => { if (!S.lis198 || typeof S.lis198 !== 'object' || Array.isArray(S.lis198)) S.lis198 = {}; return S.lis198; };
  const get = k => (S && S.lis198 && S.lis198[k] != null ? !!S.lis198[k] : lsGet('lis198_' + k, '0') === '1');
  const set = (k, v) => { lsSet('lis198_' + k, v ? '1' : '0'); if (S) { L()[k] = v ? 1 : 0; persist(); } };

  /* ================= contraste fort ================= */
  const st = document.createElement('style');
  st.textContent = [
    'html.hc198 .card,html.hc198 #panel,html.hc198 .item{background:#fff!important;color:#000!important;border-color:#000!important}',
    'html.hc198 .item,html.hc198 .card{border-width:3px!important}',
    'html.hc198 small,html.hc198 .item small{color:#111!important;opacity:1!important}',
    'html.hc198 .btn{border:3px solid #000!important;color:#000!important;font-weight:800!important;text-shadow:none!important}',
    'html.hc198 .btn.alt{background:#fff!important}html.hc198 .btn.green{background:#5dff9f!important}html.hc198 .btn.red{background:#ff8f8f!important}',
    'html.hc198 #panelHead{background:#000!important}html.hc198 #panelTitle{color:#fff!important;text-shadow:none!important}',
    'html.hc198 .lbl{background:rgba(0,0,0,.82);padding:1px 6px;border-radius:6px;text-shadow:none!important;color:#fff!important}',
    'html.hc198 #log{background:rgba(0,0,0,.88)!important;color:#fff!important}html.hc198 #log *{opacity:1!important}',
    'html.hc198 #toast>*{border:3px solid #000!important;color:#000!important;font-weight:800!important}',
    'html.hc198 .bar{border:2px solid #000!important}html.hc198 .bar span{color:#000!important;text-shadow:0 0 3px #fff!important}',
    'html.hc198 :focus-visible{outline:4px solid #ffbf00!important;outline-offset:2px}',
    'html.hc198 .dmg{text-shadow:0 0 4px #000,0 0 4px #000,0 2px 0 #000!important}'
  ].join('');
  document.head.appendChild(st);
  const hcApply = v => document.documentElement.classList.toggle('hc198', !!v);
  hcApply(lsGet('lis198_hc', '0') === '1');
  CMDS['/contraste'] = rest => {
    const a = norm(rest || ''), v = a === 'oui' || a === 'on' ? true : a === 'non' || a === 'off' ? false : !get('hc');
    set('hc', v); hcApply(v);
    toast(v ? __t('🌓 Contraste fort : textes noirs sur fond blanc et bords épais') : __t('🌓 Contraste normal'), '#c9bfff');
    if (panelOpen === 'account') renderPanel();
  };

  /* ================= sous-titres des sons ================= */
  const CAP = {
    level: '🎉 ' + __t('Fanfare'), error: '❌ ' + __t('Bip d’erreur'), coin: '💰 ' + __t('Pièces'), item: '✨ ' + __t('Objet ramassé'), chest: '📦 ' + __t('Coffre qui s’ouvre'),
    heavy: '💥 ' + __t('Gros coup'), special: '🌟 ' + __t('Attaque spéciale'), magic: '🔮 ' + __t('Magie'), hit: '⚔️ ' + __t('Coup'), splash: '💦 ' + __t('Plouf'),
    hurt: '🤕 ' + __t('Tu es touché'), tame: '🐾 ' + __t('Animal apprivoisé'), potion: '🧪 ' + __t('Potion bue'), portal: '🌀 ' + __t('Portail'), meteor: '☄️ ' + __t('Météorite qui tombe'),
    die: '💀 ' + __t('Défaite'), thunder: '⛈️ ' + __t('Tonnerre'), horn: '📯 ' + __t('Cor'), win: '🏆 ' + __t('Victoire'), seaRumble: '🌊 ' + __t('La mer gronde'),
    windHowl: '🌬️ ' + __t('Le vent hurle'), impact: '💥 ' + __t('Choc'), kill: '✅ ' + __t('Monstre battu'), crack: '🪨 ' + __t('Craquement'), mount: '🐴 ' + __t('Monture'), mgstart: '🎮 ' + __t('Le mini-jeu commence')
  };
  const cst = document.createElement('style');
  cst.textContent = '#cap198{position:fixed;left:50%;bottom:calc(250px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;display:flex;flex-direction:column;align-items:center;gap:3px;pointer-events:none}'
    + '#cap198 div{background:rgba(0,0,0,.8);color:#fff;font-weight:700;font-size:14px;padding:2px 10px;border-radius:8px;white-space:nowrap}'
    + 'body.touch #cap198{bottom:auto;top:calc(120px + env(safe-area-inset-top))}';
  document.head.appendChild(cst);
  let box = null;
  const lines = new Map(); /* texte → {el, n, t} */
  function caption(txt) {
    if (!box) { box = document.createElement('div'); box.id = 'cap198'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    let l = lines.get(txt);
    if (l) { l.n++; l.el.textContent = `[${txt}] ×${l.n}`; clearTimeout(l.t); }
    else {
      if (lines.size >= 3) { const [k, o] = lines.entries().next().value; clearTimeout(o.t); o.el.remove(); lines.delete(k); }
      l = {el: document.createElement('div'), n: 1}; l.el.textContent = `[${txt}]`; box.appendChild(l.el); lines.set(txt, l);
    }
    l.t = setTimeout(() => { l.el.remove(); lines.delete(txt); }, 2500);
  }
  window.caption198 = caption;
  let capOn = lsGet('lis198_cap', '0') === '1';
  const sfx0 = sfx;
  sfx = function (name) { try { if (capOn && running && CAP[name]) caption(CAP[name]); } catch (e) { void e; } return sfx0.apply(this, arguments); };
  /* un monstre en colère juste derrière toi (on ne le voit pas, on ne l’entend peut-être pas) */
  let behindT = 0, behindLast = 0;
  HOOK.tick.push(dt => {
    if (!capOn || !running || !player || panelOpen) return;
    behindT -= dt; if (behindT > 0) return; behindT = 0.5;
    const fx = Math.sin(player.rot), fz = Math.cos(player.rot);
    const e = enemies.find(m => !m.dead && !m.tame && m.aggro && m.pos.distanceTo(player.pos) < 7 && ((m.pos.x - player.pos.x) * fx + (m.pos.z - player.pos.z) * fz) < -1);
    if (e && performance.now() - behindLast > 4000) { behindLast = performance.now(); caption('⚠️ ' + __tt`${e.def.name} arrive derrière toi`); }
  });
  CMDS['/soustitres'] = rest => {
    const a = norm(rest || ''), v = a === 'oui' || a === 'on' ? true : a === 'non' || a === 'off' ? false : !capOn;
    capOn = v; set('cap', v);
    toast(v ? __t('💬 Sous-titres des sons : les bruits importants s’écrivent à l’écran') : __t('💬 Sous-titres des sons désactivés'), '#c9bfff');
    if (panelOpen === 'account') renderPanel();
  };

  /* ================= dans Compte ================= */
  const accHtml = () => {
    const hc = document.documentElement.classList.contains('hc198');
    return `<div class="item" id="lis198_acc"><b>👓 ${__t('Lire et entendre')}</b>`
      + `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:4px"><button class="btn ${hc ? 'green' : 'alt'}" data-act="cmd" data-cmd="/contraste" aria-pressed="${hc}">🌓 ${__t('Contraste fort')} : ${hc ? __t('oui') : __t('non')}</button>`
      + `<button class="btn ${capOn ? 'green' : 'alt'}" data-act="cmd" data-cmd="/soustitres" aria-pressed="${capOn}">💬 ${__t('Sous-titres des sons')} : ${capOn ? __t('oui') : __t('non')}</button></div>`
      + `<small>${__t('Contraste fort : textes noirs sur fond blanc, bords épais et noms des personnages sur fond sombre. Sous-titres des sons : les bruits importants (coups, pièces, coffres, portails…) s’écrivent à l’écran, et un monstre qui arrive derrière toi est signalé.')}</small></div>`;
  };
  const rp0 = window.renderPanel;
  window.renderPanel = function () {
    const r = rp0.apply(this, arguments);
    try {
      if (panelOpen === 'account' && S && !document.getElementById('lis198_acc')) {
        const body = document.getElementById('panelBody');
        const ref = document.getElementById('b095_acc') || document.getElementById('c122_acc');
        if (ref) ref.insertAdjacentHTML('afterend', accHtml()); else if (body) body.insertAdjacentHTML('afterbegin', accHtml());
      }
    } catch (e) { void e; }
    return r;
  };
  HOOK.start.push(() => { try { if (S.lis198) { if (S.lis198.hc != null) lsSet('lis198_hc', S.lis198.hc ? '1' : '0'); if (S.lis198.cap != null) lsSet('lis198_cap', S.lis198.cap ? '1' : '0'); } hcApply(lsGet('lis198_hc', '0') === '1'); capOn = lsGet('lis198_cap', '0') === '1'; } catch (e) { void e; } });

  HELP_EXTRA.push(`<div class="item"><b>👓 ${__t('Lire et entendre')}</b><small>${__t('Dans Compte : contraste fort (/contraste) pour des textes noirs sur fond blanc et des bords épais, et sous-titres des sons (/soustitres) pour voir les bruits importants écrits à l’écran. La taille du texte (/texte) va maintenant jusqu’à « Énorme » et peut aussi grossir les noms, les quêtes et les dégâts.')}</small></div>`);
  AIDE_EXTRA.push(__t('🌓 Contraste fort (/contraste) et 💬 sous-titres des sons (/soustitres), dans Compte'));
  ACT_INFO['/contraste'] = ['jeux', '🌓 ' + __t('Contraste fort'), __t('Textes noirs sur fond blanc et bords épais. Réglage aussi dans Compte.')];
  ACT_INFO['/soustitres'] = ['jeux', '💬 ' + __t('Sous-titres des sons'), __t('Les bruits importants s’écrivent à l’écran. Réglage aussi dans Compte.')];
  CMD_EXTRA.push([__t('Contraste fort (oui / non)'), '/contraste', false], [__t('Sous-titres des sons (oui / non)'), '/soustitres', false]);
})();
