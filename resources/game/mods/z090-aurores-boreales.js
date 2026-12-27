/* Brouillon 90 : Aurores boréales (/aurores)
   Sur les îles froides (univers de glace, thèmes glace/neige/toundra/blizzard…, et toutes les îles en plein air l'hiver),
   2 nuits du jeu sur 3 (tirées avec srvNow() : les mêmes pour tous), des aurores boréales dansent dans le ciel la nuit.
   Bonus : XP des monstres +30 % tant que tu es dessous.
   Fonction de la page enveloppée : wxKind (ajoute « +aurore » à la météo automatique ; jamais quand un admin a choisi la météo). */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const st = () => { S.b090 = Object.assign({nights: 0, last: null, kills: 0}, S.b090 || {}); return S.b090; };
  SAVE_MAPS.push('b090');
  const A = {force: 0, t: 0, was: false};

  function cold() {
    if (!W || W.interior || W.arena || W.tower || typeof wxEnv !== 'function' || wxEnv() !== 'air') return false;
    const T = THEMES[W.theme] || {}, k = String(W.theme) + ' ' + String(T.v || '') + ' ' + String(T.fam || '') + ' ' + String(T.deco || '');
    if (W.uni === 'glace' || /glace|neige|blizzard|toundra|givre|banquise|hiver/.test(k)) return true;
    try { return wxSeasonal() && seasonIdx2() === 3; } catch (e) { return false; }
  }
  /* numéro de la nuit du jeu : la nuit va de 18 h à 6 h, on la compte avec le jour où elle commence */
  const nightId = () => Math.floor((srvNow() - DAY_MS / 2) / DAY_MS);
  const auroraNight = () => strHash('b090:' + nightId()) % 3 !== 0;
  /* un autre grand phénomène passe : les aurores attendent leur tour (la neige et la pluie, elles, restent) */
  const attend = () => PHENO.pendant(5, srvNow()) || !!eclipseAmount();
  function active() {
    if (A.force > srvNow()) return cold() || !!(W && !W.interior);
    return cold() && auroraNight() && nightAmount() > 0.6 && !attend();
  }
  try {
    if (typeof wxKind === 'function') {
      const base = wxKind;
      wxKind = function () {
        const k = base.apply(this, arguments);
        try { if (!k || wxSel(wxEnv())) return k; if (active() && !/aurore/.test(k)) return k + '+aurore'; } catch (e) { void e; }
        return k;
      };
    }
  } catch (e) { console.warn('b090 wxKind', e); }

  HOOK.xp.push(() => { try { return S && active() ? 1.3 : 1; } catch (e) { return 1; } });
  HOOK.kill.push(() => { try { if (active()) st().kills++; } catch (e) { void e; } });
  HOOK.tick.push(dt => {
    if (!S || !W) return;
    A.t -= dt; if (A.t > 0) return; A.t = 2;
    const on = active() && !voyage;
    if (on && !A.was) {
      const o = st(), id = W.uni + ':' + nightId(); if (o.last !== id) { o.last = id; o.nights++; persist(); achCheck(); }
      toast('🌌 Des aurores boréales dansent dans le ciel ! XP des monstres +30 % tant qu’elles brillent', '#6affb0'); sfx('magic', 0.35);
    }
    if (!on && A.was && nightAmount() < 0.6) toast('🌌 Les aurores boréales s’effacent…', '#9fdcff');
    A.was = on;
  });
  HOOK.world.push(() => { A.was = false; A.t = 0.5; });

  /* temps avant la prochaine nuit à aurores (en ms réelles) */
  function nextNight() {
    const now = srvNow(); let n = nightId();
    for (let i = 0; i < 6; i++, n++) { if (strHash('b090:' + n) % 3 !== 0) { const s = n * DAY_MS + DAY_MS / 2 + DAY_MS / 24; if (s + DAY_MS / 2 > now) return Math.max(0, s - now); } }
    return null;
  }
  PANELS.b090 = {
    title: () => '🌌 Aurores boréales',
    html: () => {
      const o = st(), nx = nextNight();
      return item('Comment ça marche ?', 'Sur les îles froides (l’univers de glace, et toutes les îles en hiver), des aurores boréales brillent 2 nuits sur 3. Tant qu’elles dansent dans le ciel, les monstres donnent 30 % d’XP en plus !')
        + item('En ce moment', active() ? '🌌 Aurores boréales ! XP +30 %' : cold() && auroraNight() && nightAmount() > 0.6 ? 'Un autre grand phénomène passe dans le ciel : les aurores reviennent juste après.' : !cold() ? 'Cette île n’est pas assez froide. Va sur l’Île Gelée, la Toundra ou le Pic du Blizzard !' : auroraNight() && nightAmount() <= 0.6 ? `Ce soir, il y aura des aurores ! Attends la nuit (il est ${clockLabel()}).` : nx != null ? `Prochaine nuit à aurores dans ${mmss(nx / 1000)}` : 'Pas cette nuit.')
        + item('Tes nuits', `${o.nights} nuit${o.nights > 1 ? 's' : ''} sous les aurores · ${o.kills} monstre${o.kills > 1 ? 's' : ''} battu${o.kills > 1 ? 's' : ''} dessous`);
    }
  };
  CMDS['/aurores'] = () => openPanel('b090');
  CMDS['/auroresvite'] = () => { if (!admin()) return; A.force = A.force > srvNow() ? 0 : srvNow() + 3 * 60000; A.t = 0; log(A.force ? 'Admin : aurores boréales ici pendant 3 minutes (même de jour, pour toi seul).' : 'Admin : aurores de test arrêtées.', '#c9bfff'); };

  ACT_INFO['/aurores'] = ['aventure', '🌌 Aurores boréales', 'Sur les îles froides, 2 nuits sur 3, des aurores brillent dans le ciel : XP des monstres +30 %.'];
  HELP_EXTRA.push('<div class="item"><b>🌌 Aurores boréales</b><small>Sur les îles froides (Île Gelée, Toundra, Pic du Blizzard… et toutes les îles en plein air l’hiver), des aurores boréales dansent dans le ciel 2 nuits sur 3, les mêmes pour tous les joueurs. Tant qu’elles brillent, les monstres donnent 30 % d’XP en plus. /aurores dit quand arrive la prochaine nuit à aurores.</small></div>');
  AIDE_EXTRA.push('🌌 Aurores boréales (/aurores) : la nuit sur les îles froides, XP +30 %');
  ACTIVITIES.push(['🌌 Aurores boréales', '/aurores']);
  CMD_EXTRA.push(['Aurores boréales (quand ?)', '/aurores', false], ['Aurores : 3 minutes ici tout de suite / arrêter (test)', '/auroresvite', true]);
  ACH.push({id: 'b090_nuits', name: 'Veilleur polaire', what: 'nuits passées sous les aurores', t: [1, 10, 30], title: 'Veilleur polaire', get: () => (S.b090 && S.b090.nights) || 0});
})();
