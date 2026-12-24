/* ===== Module 195 (liste 5, 2.259) : 🧭 Je suis perdu (/perdu) —
   une fenêtre qui ramène à l’Île de départ en un clic et dit quoi faire ensuite :
   finir le tutoriel, l’île de ton niveau, et ce qui est presque fini dans Mon suivi ===== */
(() => {
  'use strict';

  const P = 'perdu195';
  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;

  /* l’île de ton niveau : la plus haute dont le niveau conseillé te va */
  function bestIsland() {
    const L = S.level || 1;
    const ok = Object.entries(WORLDS).filter(([, w]) => w.enemies && w.enemies.length && w.lvl && !w.arena && !w.boss && !w.interior && !w.sanct && (w.req || 1) <= L);
    const fit = ok.filter(([, w]) => L >= w.lvl[0] && L <= w.lvl[1] + 3);
    const pool = fit.length ? fit : ok;
    if (!pool.length) return null;
    return pool.sort((a, b) => b[1].lvl[0] - a[1].lvl[0])[0];
  }

  function steps() {
    const out = [];
    if (!S.tutoDone) out.push({ico: '🎓', t: __t('Finis le tutoriel'), d: __t('Il t’apprend à te déplacer, te battre et gagner de l’argent.'), b: btn('perdu195c', __t('Lancer le tutoriel'), ' data-c="/tuto"', 'green')});
    const bi = bestIsland();
    if (bi) {
      const [id, w] = bi, here = worldId === id;
      out.push({ico: '🏝️', t: __tt`Va sur l’île de ton niveau : ${w.name}`, d: __tt`Monstres du niveau ${w.lvl[0]} au niveau ${w.lvl[1]}. Bats-les pour gagner de l’argent et de l’XP.`, b: here ? `<small><b>${__t('✅ Tu y es déjà !')}</b></small>` : btn('sail', __t('⛵ Y aller en bateau'), ` data-id="${id}"`, 'green')});
    }
    try {
      const L = typeof window.entries192 === 'function' ? window.entries192().filter(e => !e.done) : [];
      L.slice(0, 2).forEach(e => out.push({ico: e.ico, t: e.name, d: `${e.kind} · ${fmt(e.got)} / ${fmt(e.n)}${e.desc ? ' · ' + e.desc : ''}`, b: btn('j192go', __t('Y aller'), e.open ? ` data-o="${e.open}"` : ` data-c="${esc(e.cmd || '')}"`)}));
    } catch (e) { void e; }
    return out;
  }

  PANELS[P] = {title: () => __t('🧭 Je suis perdu'), html: () => {
    const home = worldId === 'ile_depart';
    let h = `<div class="item" style="gap:6px"><b>🏠 ${__t('Retourner à l’Île de départ')}</b><small>${home ? __t('Tu es déjà sur l’Île de départ. Les portails mènent aux autres îles, le niveau conseillé est écrit dessus.') : __t('Un clic et tu es de retour au centre de l’Île de départ, là où tout commence.')}</small>`
      + (home ? '' : `<div class="row">${btn('perdu195home', __t('🏝️ Me ramener à l’Île de départ'), '', 'green')}</div>`) + '</div>';
    h += `<b style="display:block;margin-top:8px">${__t('Ce que tu peux faire maintenant')}</b>`;
    h += steps().map((s, i) => `<div class="item" style="gap:5px"><b>${i + 1}. ${s.ico} ${esc(s.t)}</b><small>${esc(s.d)}</small><div class="row" style="gap:6px;flex-wrap:wrap">${s.b}</div></div>`).join('');
    h += `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${btn('perdu195c', __t('🗺️ La carte'), ' data-c="/carte"', 'alt')}${btn('perdu195c', __t('🔎 Chercher une commande'), ' data-c="/chercher"', 'alt')}${btn('perdu195c', __t('❓ Aide'), ' data-c="/aide"', 'alt')}</div>`;
    return h;
  }};
  ACTS.perdu195home = () => {
    closePanel();
    if (worldId === 'ile_depart') return;
    travel('ile_depart', 'center', WORLDS.ile_depart.name, () => setTimeout(() => toast(__t('🧭 Te voilà à l’Île de départ. Tape /perdu pour revoir quoi faire.'), '#c9bfff'), 900), 'portal');
  };
  ACTS.perdu195c = b => { closePanel(); runCommand(b.dataset.c); };
  const open = () => openPanel(P);
  CMDS['/perdu'] = open;
  CMDS['/jesuisperdu'] = open;
  CMDS['/quoifaire'] = open;

  /* bouton dans le menu, avant Aide, et en haut de la fenêtre d’aide */
  function addBtn() {
    if (document.getElementById('b195')) return;
    const help = document.querySelector('#menuBtns [data-open="help"]'); if (!help) return;
    const b = document.createElement('button'); b.className = 'btn alt'; b.id = 'b195'; b.textContent = __t('🧭 Je suis perdu'); b.title = __t('Retour à l’Île de départ et quoi faire ensuite');
    b.addEventListener('click', () => open()); help.parentNode.insertBefore(b, help);
  }
  addBtn(); HOOK.start.push(addBtn);
  const rp0 = window.renderPanel;
  window.renderPanel = function () {
    const r = rp0.apply(this, arguments);
    try {
      if (panelOpen === 'help' && S && !document.getElementById('perdu195_help')) {
        const body = document.getElementById('panelBody');
        if (body) body.insertAdjacentHTML('afterbegin', `<div class="row" id="perdu195_help" style="margin-bottom:6px">${btn('perdu195c', __t('🧭 Je suis perdu : quoi faire maintenant ?'), ' data-c="/perdu"', 'green')}</div>`);
      }
    } catch (e) { void e; }
    return r;
  };

  HELP_EXTRA.push(`<div class="item"><b>🧭 ${__t('Je suis perdu')}</b><small>${__t('Menu → 🧭 Je suis perdu (ou /perdu) : un bouton te ramène à l’Île de départ, et la fenêtre te dit quoi faire ensuite (tutoriel, île de ton niveau, quêtes presque finies).')}</small></div>`);
  AIDE_EXTRA.push(__t('🧭 Je suis perdu (/perdu) : retour à l’Île de départ et quoi faire ensuite'));
  ACT_INFO['/perdu'] = ['aventure', __t('🧭 Je suis perdu'), __t('Retour à l’Île de départ en un clic, et ce que tu peux faire maintenant.')];
  CMD_EXTRA.push([__t('Je suis perdu : quoi faire maintenant'), '/perdu', false]);
})();
