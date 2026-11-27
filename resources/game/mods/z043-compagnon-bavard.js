/* ===== Brouillon 043 « Compagnon qui parle » : petites phrases drôles dans une bulle au-dessus de ton compagnon, selon ce que tu fais ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b043');
  function B() {
    if (!S) return null;
    if (!S.b043 || typeof S.b043 !== 'object' || Array.isArray(S.b043)) S.b043 = {};
    const b = S.b043; if (!['peu', 'normal', 'beaucoup'].includes(b.freq)) b.freq = 'normal'; if (!(b.n >= 0)) b.n = 0;
    return b;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const pickOne = a => a[Math.floor(Math.random() * a.length)];

  /* ---------- les phrases ({n} = nom du compagnon, {j} = ton pseudo) ---------- */
  const LINES = {
    kill: ['Bien joué ! On fait une super équipe !', 'Hop, un de moins !', 'Il n’avait aucune chance contre nous !', 'J’ai aidé un peu, hein ?', 'Trop fort ! Tu m’apprends ?'],
    boss: ['WAOUH ! On a battu un boss !', 'Je tremble encore… mais on a gagné !', 'Raconte-le à tout le monde !'],
    lowhp: ['Attention, tu n’as presque plus de vie !', 'Bois une potion, vite !', 'Je m’inquiète pour toi…'],
    fish: ['Miam, un poisson ! Tu le partages ?', 'Il est plus gros que moi !', 'Ça sent bon la mer…'],
    ore: ['Ça brille ! Je peux le garder ?', 'Encore un caillou magique !', 'Tu creuses mieux qu’une taupe !'],
    ride: ['Pas si vite, j’ai des petites pattes !', 'Attends-moi !', 'Je préfère quand on marche ensemble…'],
    swim: ['Je n’aime pas trop l’eau…', 'Glou glou… au secours !', 'On est des poissons maintenant ?'],
    night: ['Il fait tout noir… tu me tiens la patte ?', 'J’ai vu une ombre bouger !', 'C’est l’heure de dormir, non ?'],
    idle: ['On s’ennuie… on va explorer ?', 'Tu dors debout ?', 'Je compte les nuages : 1, 2, 3…', 'Et si on cherchait un trésor ?'],
    travel: ['Un nouveau monde ! Trop bien !', 'C’est où ici ?', 'Ça sent l’aventure !'],
    level: ['Tu as gagné un niveau ! Bravo {j} !', 'Tu deviens super fort !', 'Moi aussi je veux grandir !'],
    house: ['Ah, la maison ! Mon endroit préféré.', 'On fait une sieste ?', 'Il est où mon coussin ?'],
    any: ['Je t’aime bien, tu sais.', 'J’ai faim… tu as un biscuit ?', 'Tu as vu ma nouvelle coiffure ?', 'Je suis le meilleur compagnon du monde !', 'On est les meilleurs amis !', 'Psst… j’ai entendu un bruit bizarre.', 'Je m’appelle {n}, et je suis génial !']
  };
  const GAP = {peu: [80, 150], normal: [40, 80], beaucoup: [18, 35]};
  const ST = {cd: 10, rnd: 30, idle: 0, lvl: null, bub: null, wasNight: false, wasSwim: false, wasRide: false, lowT: 0};

  function bubbleOff() {
    const b = ST.bub; ST.bub = null; if (!b) return;
    try { b.L.el.remove(); const i = labels.indexOf(b.L); if (i >= 0) labels.splice(i, 1); } catch (e) { void e; }
  }
  function say(kind, force) {
    const b = B(); if (!b || (b.off && !force)) return false;
    if (!force && ST.cd > 0) return false;
    let L = []; try { L = petsCur(); } catch (e) { void e; } if (!L.length) return false;
    const pt = pickOne(L), o = (PET.objs || []).find(x => x.uid === pt.uid); if (!o) return false;
    const me = (typeof account === 'string' && account) || 'toi';
    const txt = pickOne(LINES[kind] || LINES.any).replace('{n}', pt.name).replace('{j}', me);
    bubbleOff();
    const html = `<span style="display:inline-block;background:#fff;color:#1d2340;border:2px solid #1d2340;border-radius:12px;padding:3px 9px;text-shadow:none;font-size:12px;box-shadow:0 2px 0 #1d2340">💬 ${esc(txt)}</span>`;
    const Lb = addLabel(o.g, o.fly ? 2.2 : 1.4, html, 'tame');
    ST.bub = {L: Lb, t: 4 + txt.length / 25};
    const g = GAP[b.freq]; ST.cd = g[0] * 0.5; ST.rnd = g[0] + Math.random() * (g[1] - g[0]);
    b.n++; return true;
  }

  HOOK.tick.push(dt => {
    if (!S || !running) return;
    ST.cd -= dt; ST.rnd -= dt; ST.lowT -= dt;
    if (ST.bub) { ST.bub.t -= dt; if (ST.bub.t <= 0 || !ST.bub.L.el.isConnected) bubbleOff(); }
    let L = []; try { L = petsCur(); } catch (e) { void e; } if (!L.length) return;
    /* changements de situation */
    const night = (() => { try { return nightAmount() > 0.7; } catch (e) { return false; } })();
    if (night && !ST.wasNight) say('night'); ST.wasNight = night;
    if (player.swim && !ST.wasSwim) say('swim'); ST.wasSwim = !!player.swim;
    if (player.riding && !ST.wasRide && Math.random() < 0.5) say('ride'); ST.wasRide = !!player.riding;
    if (ST.lvl != null && S.level > ST.lvl) say('level', true); ST.lvl = S.level;
    try { if (S.hp < maxHp() * 0.25 && ST.lowT <= 0 && !player.dying) { ST.lowT = 30; say('lowhp', true); } } catch (e) { void e; }
    /* immobile */
    const still = !(player.vel && player.vel.lengthSq() > 0.01) && player.combatT <= 0;
    ST.idle = still ? ST.idle + dt : 0; if (ST.idle > 25) { ST.idle = -40; say('idle'); }
    if (ST.rnd <= 0) { ST.rnd = 20; say(W && W.interior === 'chez_moi' ? 'house' : 'any'); }
  });
  HOOK.kill.push(e => { if (!e || e.tame) return; const boss = (e.def && (e.def.boss || e.def.miniboss)) || e.sboss; if (boss) say('boss', true); else if (Math.random() < 0.25) say('kill'); });
  HOOK.fish.push(() => { if (Math.random() < 0.5) say('fish'); });
  HOOK.ore.push(() => { if (Math.random() < 0.2) say('ore'); return 1; });
  HOOK.world.push(() => { ST.bub = null; if (Math.random() < 0.4) setTimeout(() => say('travel'), 1500); });
  HOOK.start.push(() => { ST.bub = null; ST.lvl = null; ST.cd = 10; ST.rnd = 30; ST.idle = 0; });

  PANELS.b043 = {
    title: () => '💬 Compagnon qui parle',
    html: () => {
      const b = B(), lbl = {peu: '🤫 Un peu', normal: '🙂 Normal', beaucoup: '🗣️ Beaucoup'};
      let h = `<div class="item"><b>Ton compagnon parle !</b><small>Il dit de petites phrases drôles dans une bulle au-dessus de sa tête : quand tu combats, pêches, nages, quand il fait nuit, quand tu ne bouges plus… Il a déjà dit ${fmt(b.n)} phrase${b.n > 1 ? 's' : ''}.</small></div>`;
      h += `<div class="item"><b>${b.off ? '🔇 Il ne parle pas' : '🔊 Il parle'}</b><button class="btn ${b.off ? 'green' : 'red'}" data-act="b043_onoff">${b.off ? 'Le laisser parler' : 'Lui demander de se taire'}</button></div>`;
      h += '<div class="item"><b>Combien il parle</b><div class="row" style="gap:6px;flex-wrap:wrap">' + Object.entries(lbl).map(([k, t]) => `<button class="btn ${b.freq === k ? 'green' : 'alt'}" data-act="b043_freq" data-k="${k}">${t}</button>`).join('') + '</div></div>';
      h += '<div class="item"><button class="btn" data-act="b043_now">💬 Dis-moi quelque chose !</button></div>';
      return h;
    }
  };
  ACTS.b043_onoff = () => { const b = B(); b.off = !b.off; if (b.off) bubbleOff(); save(); renderPanel(); };
  ACTS.b043_freq = b => { const s = B(); if (GAP[b.dataset.k]) s.freq = b.dataset.k; save(); renderPanel(); };
  ACTS.b043_now = () => { if (!say('any', true)) toast('Emmène un compagnon avec toi pour qu’il te parle', '#ff9a8b'); };

  CMDS['/bavard'] = () => openPanel('b043');
  CMDS['/bavardtest'] = () => { if (!adminOk()) return; const ks = Object.keys(LINES); if (!say(pickOne(ks), true)) log('Pas de compagnon avec toi.', '#ff9a8b'); };
  HELP_EXTRA.push('<div class="item"><b>💬 Compagnon qui parle</b><small>Ton compagnon dit de petites phrases drôles dans une bulle selon ce que tu fais (combat, pêche, nuit, nage…). Tape /bavard pour le faire taire ou le faire parler plus.</small></div>');
  AIDE_EXTRA.push('💬 Compagnon qui parle (/bavard) : ton compagnon commente tes aventures dans une bulle');
  ACT_INFO['/bavard'] = ['collection', '💬 Compagnon qui parle', 'Ton compagnon dit de petites phrases drôles selon ce que tu fais. Tu choisis s’il parle peu, normalement ou beaucoup.'];
  ACTIVITIES.push(['💬 Compagnon qui parle', '/bavard']);
  CMD_EXTRA.push(['Compagnon qui parle', '/bavard', false]);
  CMD_EXTRA.push(['Compagnon : dire une phrase au hasard (test)', '/bavardtest', true]);
})();
