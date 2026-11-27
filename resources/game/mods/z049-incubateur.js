/* ===== Brouillon 049 « Incubateur » : il réchauffe tes œufs pour qu'ils éclosent plus vite, même quand tu ne marches pas (et même hors ligne) ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b049');
  function I() {
    if (!S) return null;
    if (!S.b049 || typeof S.b049 !== 'object' || Array.isArray(S.b049)) S.b049 = {};
    const c = S.b049; c.lvl = Math.max(0, Math.min(3, +c.lvl || 0)); if (!(c.n >= 0)) c.n = 0;
    return c;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const rer = () => { if (panelOpen === 'b049') { const pb = document.getElementById('panelBody'), sc = pb ? pb.scrollTop : 0; renderPanel(); if (pb) pb.scrollTop = sc; } };
  /* niveau : places, minutes pour un œuf normal (un œuf doré prend 2 fois plus), prix */
  const SLOTS = [0, 1, 2, 3], MIN = [0, 30, 25, 15], PRICE = [0, 3000, 15000, 50000];
  const eggs = () => (S && S.eggs) || [];
  const inInc = () => eggs().filter(e => e.b049);
  const uniName = u => UNIVERSES[u] ? UNIVERSES[u].name.replace(/^Univers /, '') : u;

  function warm() {
    const c = I(); if (!c || !c.lvl) return; const n = now();
    eggs().forEach(eg => {
      if (!eg.b049) return; if (eg.steps >= eg.need) { eg.b049 = n; return; }
      const ms = MIN[c.lvl] * 60000 * (eg.gold ? 2 : 1), dt = Math.max(0, n - eg.b049);
      eg.steps = Math.min(eg.need, eg.steps + dt * eg.need / ms); eg.b049 = n;
      if (eg.steps >= eg.need) { toast(`🐣 Un œuf${eg.gold ? ' doré' : ''} de l’incubateur est prêt à éclore ! Tape /incubateur`, '#7ee0a1'); sfx('item', 0.3); }
    });
  }
  let acc = 0, svT = 0;
  HOOK.tick.push(dt => {
    if (!S || !running) return; acc += dt; if (acc < 1) return; acc = 0;
    if (!inInc().length) return; warm(); svT++; if (svT >= 30) { svT = 0; save(); }
    if (panelOpen === 'b049') { const el = document.querySelectorAll('[data-b049pc]'); el.forEach(x => { const eg = eggs()[+x.dataset.b049pc]; if (eg) x.style.width = Math.round(eg.steps / eg.need * 100) + '%'; }); }
  });
  HOOK.start.push(() => { acc = 1; try { warm(); } catch (e) { void e; } });

  const bar = (eg, i) => `<div style="height:8px;border-radius:5px;background:#e3e0f5;overflow:hidden"><i data-b049pc="${i}" style="display:block;height:100%;width:${Math.round(eg.steps / eg.need * 100)}%;background:${eg.steps >= eg.need ? '#3fbf7a' : '#ff9a3d'}"></i></div>`;
  function minsLeft(eg) { const c = I(); if (!c.lvl) return 0; return Math.ceil((eg.need - eg.steps) / eg.need * MIN[c.lvl] * (eg.gold ? 2 : 1)); }

  PANELS.b049 = {
    title: () => '🔥 Incubateur à œufs',
    html: () => {
      const c = I(), E = eggs(), used = inInc().length;
      let h = `<div class="item"><b>Un nid tout chaud</b><small>Pose tes œufs dans l’incubateur : ils éclosent tout seuls avec le temps, même si tu ne marches pas et même quand tu ne joues pas. Ils avancent aussi quand tu marches. Œufs éclos grâce à lui : ${fmt(c.n)}.</small></div>`;
      if (!c.lvl) return h + `<div class="item"><b>Acheter un incubateur</b><small>1 place · un œuf éclot en ${MIN[1]} minutes (${MIN[1] * 2} pour un œuf doré).</small><button class="btn green" data-act="b049_buy">Acheter (${fmt(PRICE[1])} $)</button></div>`;
      h += `<div class="item"><b>🔥 Incubateur niveau ${c.lvl} · ${used} / ${SLOTS[c.lvl]} place${SLOTS[c.lvl] > 1 ? 's' : ''}</b><small>Un œuf éclot en ${MIN[c.lvl]} minutes (${MIN[c.lvl] * 2} pour un œuf doré).</small>`;
      if (c.lvl < 3) h += `<button class="btn alt" data-act="b049_buy">Améliorer : ${SLOTS[c.lvl + 1]} places, ${MIN[c.lvl + 1]} min (${fmt(PRICE[c.lvl + 1])} $)</button>`;
      h += '</div>';
      if (!E.length) return h + '<div class="item"><small>Tu n’as pas d’œuf : ouvre des coffres au trésor !</small></div>';
      h += '<div class="bgrid">' + E.map((eg, i) => {
        const ready = eg.steps >= eg.need, inside = !!eg.b049;
        const btn = ready ? `<button class="btn green" data-act="b049_hatch" data-k="${i}">Faire éclore</button>`
          : inside ? `<small>🔥 encore ${minsLeft(eg)} min</small><button class="btn alt" data-act="b049_out" data-k="${i}">Retirer</button>`
            : used < SLOTS[c.lvl] ? `<button class="btn" data-act="b049_in" data-k="${i}">Mettre au chaud</button>` : '<small>Incubateur plein</small>';
        return `<div class="item" style="gap:4px;padding:8px${inside ? ';background:#fff1e0;border-color:#ff9a3d' : ''}"><b>${eg.gold ? '✨ Œuf doré' : '🥚 Œuf'} · ${esc(uniName(eg.u))}</b>${bar(eg, i)}${btn}</div>`;
      }).join('') + '</div>';
      return h;
    }
  };
  ACTS.b049_buy = () => {
    const c = I(); if (c.lvl >= 3) return; const p = PRICE[c.lvl + 1];
    if (S.gold < p) { toast(`Il te faut ${fmt(p)} $ (tu as ${fmt(Math.floor(S.gold))} $)`, '#ff9a8b'); sfx('error'); return; }
    S.gold -= p; c.lvl++; sfx('coin'); try { refreshHud(true); } catch (e) { void e; } toast(c.lvl === 1 ? '🔥 Ton incubateur est prêt : mets-y un œuf !' : `🔥 Incubateur amélioré (niveau ${c.lvl}) !`, '#7ee0a1'); save(); rer();
  };
  ACTS.b049_in = b => { const c = I(), eg = eggs()[+b.dataset.k]; if (!eg || eg.b049 || inInc().length >= SLOTS[c.lvl]) return; eg.b049 = now(); sfx('click'); save(); rer(); };
  ACTS.b049_out = b => { const eg = eggs()[+b.dataset.k]; if (!eg) return; warm(); delete eg.b049; save(); rer(); };
  ACTS.b049_hatch = b => {
    const i = +b.dataset.k, eg = eggs()[i]; if (!eg || eg.steps < eg.need) return;
    const was = !!eg.b049, before = (S.pets || []).length; eggHatch(i);
    if (was && (S.pets || []).length > before) { I().n++; save(); }
    rer();
  };

  CMDS['/incubateur'] = () => openPanel('b049');
  CMDS['/incubateurok'] = () => {
    if (!adminOk()) return; const c = I(); c.lvl = 3; eggs().forEach(eg => { if (eg.b049) eg.steps = eg.need; }); save(); rer();
    log('🔥 Incubateur niveau 3, et les œufs dedans sont prêts (test).', '#7ee0a1');
  };
  HELP_EXTRA.push('<div class="item"><b>🔥 Incubateur</b><small>Tape /incubateur : achète un incubateur et mets-y tes œufs. Ils éclosent tout seuls en 30 minutes (15 minutes au niveau 3), même quand tu ne joues pas. Un œuf doré prend 2 fois plus de temps.</small></div>');
  AIDE_EXTRA.push('🔥 Incubateur (/incubateur) : tes œufs éclosent plus vite, même sans marcher');
  ACT_INFO['/incubateur'] = ['collection', '🔥 Incubateur', 'Mets tes œufs au chaud : ils éclosent tout seuls avec le temps, même sans marcher et même hors ligne.'];
  ACTIVITIES.push(['🔥 Incubateur', '/incubateur']);
  CMD_EXTRA.push(['Incubateur à œufs', '/incubateur', false]);
  CMD_EXTRA.push(['Incubateur : niveau 3 et œufs prêts (test)', '/incubateurok', true]);
})();
