/* =========================================================
   Module « quetes » : Enquête du détective (/enquete)
   et Gentil ou bandit (/karma)
   ========================================================= */
(() => {
  'use strict';

  /* ---------- outils ---------- */
  const DAY = () => Math.floor(srvNow() / 86400000);
  const lvl = () => Math.max(1, (S && S.level) || 1);
  const adm = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const box = (k) => { if (!S[k] || typeof S[k] !== 'object' || Array.isArray(S[k])) S[k] = {}; return S[k]; };
  const obj = (o, k) => { if (!o[k] || typeof o[k] !== 'object' || Array.isArray(o[k])) o[k] = {}; return o[k]; };
  SAVE_MAPS.push('enquete', 'karma');

  function freePlace(seed, rMin, rMax) {
    const rand = rng(strHash(String(seed)));
    for (let i = 0; i < 60; i++) {
      const a = rand() * Math.PI * 2, d = rMin + rand() * (rMax - rMin), x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + 2.5)) continue;
      if (interactables.some(it => it.pos && Math.hypot(it.pos.x - x, it.pos.z - z) < 4)) continue;
      if (Math.hypot(x, z) > edgeAt(x, z) - 5) continue;
      return {x, z};
    }
    return {x: rMin, z: 0};
  }
  function dropLabel(L) { if (!L) return; L.el.remove(); const i = labels.indexOf(L); if (i >= 0) labels.splice(i, 1); }
  function dropIt(it) { const i = interactables.indexOf(it); if (i >= 0) interactables.splice(i, 1); }
  /* un personnage qu’on peut retirer ensuite (comme makeNPC, mais on garde les poignées) */
  function npc(x, z, colors, name, action, label) {
    const y = hAt(x, z), h = makeHumanoid(colors); h.g.position.set(x, y, z); h.g.lookAt(0, y, 0); worldGroup.add(h.g); /* sur une butte, il a les pieds sur l’herbe */
    animated.push(t => { h.head.rotation.y = Math.sin(t * 0.8 + x) * 0.3; h.armL.rotation.z = Math.sin(t * 2 + z) * 0.1; });
    const col = {x, z, r: 0.6}; colliders.push(col);
    const L = addLabel(h.g, 3.4, name, 'npc'); h.g.userData.npcName = String(name).replace(/<[^>]*>/g, '');
    const it = {pos: new THREE.Vector3(x, 0, z), r: 3.2, label, action}; interactables.push(it);
    return {h, L, it, col, wg: worldGroup};
  }
  function npcDrop(n) {
    if (!n) return; if (n.wg) n.wg.remove(n.h ? n.h.g : n.g); dropLabel(n.L); dropIt(n.it);
    const i = colliders.indexOf(n.col); if (i >= 0) colliders.splice(i, 1);
  }
  const playable = () => W && !W.arena && !W.boss && !W.race && !W.interior && !W.depart && !W.sanct && worldId !== 'base' && (W.hub || (W.lvl && W.enemies && W.enemies.length));

  /* =========================================================
     1. ENQUÊTE DU DÉTECTIVE (Île de départ)
     ========================================================= */
  const ENQ_WORLD = attrIsle('hub_origine'); /* l’enquête se passe sur l’Île de départ */
  const CATS = ['shoes', 'color', 'hair', 'powder'];
  const SUS = {
    marcel: {name: '🥖 Marcel le boulanger', c: {skin: 0xf2c49b, shirt: 0xc0392b, pants: 0x3a2a20, hair: 0x5a3a1a, hat: 0xf2f2f2}, shoes: 'bottes', color: 'rouge', hair: 'brun', powder: 'blanc',
      who: 'Je suis le boulanger : j’ai toujours de la <b>farine</b> (poudre blanche) sur les mains, je porte mes grosses <b>bottes</b>, mon tablier <b>rouge</b>, et tu vois bien mes cheveux <b>bruns</b> !'},
    odette: {name: '🎣 Odette la pêcheuse', c: {skin: 0xd9a880, shirt: 0x2f5fa8, pants: 0x1d4a6a, hair: 0xe8c860}, shoes: 'bottes', color: 'bleu', hair: 'blond', powder: 'blanc',
      who: 'Moi, je pêche toute la journée : mes <b>bottes</b> en caoutchouc, mon ciré <b>bleu</b>, mes cheveux <b>blonds</b>… et du <b>sel</b> de mer (poudre blanche) partout sur moi !'},
    rose: {name: '🧵 Rose la couturière', c: {skin: 0xf5d0b0, shirt: 0xc0392b, pants: 0x7b3fbf, hair: 0xe8c860}, shoes: 'sandales', color: 'rouge', hair: 'blond', powder: 'brun',
      who: 'Je couds des habits dans mon grenier plein de <b>poussière brune</b>. J’aime ma robe <b>rouge</b>, mes <b>sandales</b> légères, et mes cheveux sont <b>blonds</b>.'},
    felix: {name: '🎻 Félix le musicien', c: {skin: 0xe0b08a, shirt: 0x2f5fa8, pants: 0x2a2f45, hair: 0x5a3a1a}, shoes: 'sandales', color: 'bleu', hair: 'brun', powder: 'brun',
      who: 'Je joue du violon ! Je frotte mon archet avec de la résine, ça laisse de la <b>poussière brune</b>. Je porte ma veste <b>bleue</b>, mes <b>sandales</b>, et j’ai les cheveux <b>bruns</b>.'},
    basile: {name: '🌻 Basile le jardinier', c: {skin: 0xb07a50, shirt: 0x2f5fa8, pants: 0x3f6a2a, hair: 0xe8c860, hat: 0xe8c070}, shoes: 'bottes', color: 'bleu', hair: 'blond', powder: 'brun',
      who: 'Je jardine du matin au soir : de la <b>terre brune</b> partout, mes <b>bottes</b> de jardin, ma salopette <b>bleue</b> et mes cheveux <b>blonds</b> sous mon chapeau.'}
  };
  const SUS_IDS = Object.keys(SUS);
  const CLUE_TXT = {
    shoes: {bottes: '👢 Une grosse empreinte de <b>bottes</b> dans la boue.', sandales: '🩴 Une petite empreinte de <b>sandales</b> dans le sable.'},
    color: {rouge: '🧵 Un bout de tissu <b>rouge</b> accroché à un buisson.', bleu: '🧵 Un bout de tissu <b>bleu</b> accroché à une barrière.'},
    hair: {brun: '💇 Un <b>cheveu brun</b> tombé sur le sol.', blond: '💇 Un <b>cheveu blond</b> tombé sur le sol.'},
    powder: {blanc: '🧂 Un peu de <b>poudre blanche</b> par terre.', brun: '🟤 Des traces de <b>poussière brune</b> sur une pierre.'}
  };
  const CASES = [
    {obj: '🔔 la Cloche dorée du port', story: 'Cette nuit, quelqu’un a décroché la Cloche dorée du port ! Les bateaux ne savent plus quand partir.'},
    {obj: '🎂 le Gâteau de la fête', story: 'Le grand gâteau préparé pour la fête de l’île a disparu de la table de la place !'},
    {obj: '🗺️ la Vieille carte au trésor', story: 'La vieille carte au trésor de la mairie a été volée dans son cadre !'},
    {obj: '👑 la Couronne du maire', story: 'Le maire s’est réveillé sans sa couronne en or. Il est tout triste !'},
    {obj: '🥚 l’Œuf de dragon en cristal', story: 'L’œuf de dragon en cristal, exposé sur la place, a disparu pendant la nuit !'},
    {obj: '🎺 la Trompette du héraut', story: 'Le héraut ne peut plus annoncer les nouvelles : sa trompette a été volée !'},
    {obj: '🧸 l’Ours en peluche géant', story: 'L’ours en peluche géant, gagné à la foire par les enfants, a disparu !'},
    {obj: '💎 le Saphir de la fontaine', story: 'Le saphir bleu au milieu de la fontaine a été arraché. L’eau ne brille plus !'}
  ];
  const ALIBIS = [
    'Hier soir ? J’étais chez moi, je dormais comme un bébé.',
    'J’ai fait une promenade au bord de l’eau, tout seul.',
    'J’étais à la taverne, mais je suis parti tôt…',
    'J’ai regardé les étoiles sur la colline toute la nuit.',
    'Je rangeais ma maison, il y avait un de ces désordres !',
    'J’ai cherché mon chat partout, il s’était encore enfui.',
    'J’étais en train de lire un livre d’aventure, c’était passionnant !'
  ];
  const ENQ_CLUE_N = 3;

  /* combinaisons de 3 indices qui ne désignent qu’une seule personne */
  function combosFor(cul) {
    const out = [];
    for (let skip = 0; skip < CATS.length; skip++) {
      const cs = CATS.filter((c, i) => i !== skip);
      const left = SUS_IDS.filter(id => cs.every(c => SUS[id][c] === SUS[cul][c]));
      if (left.length === 1) out.push(cs);
    }
    return out;
  }
  function caseOf(day) {
    const r = rng(strHash('enquete:' + day) % 2147483000 + 11);
    const tpl = CASES[Math.floor(r() * CASES.length)], cul = SUS_IDS[Math.floor(r() * SUS_IDS.length)];
    const cb = combosFor(cul), cs = cb.length ? cb[Math.floor(r() * cb.length)] : CATS.slice(0, 3);
    const order = cs.slice().sort(() => r() - 0.5);
    const clues = order.map(c => ({cat: c, val: SUS[cul][c], txt: CLUE_TXT[c][SUS[cul][c]]}));
    const alibi = {}; SUS_IDS.forEach(id => { alibi[id] = ALIBIS[Math.floor(r() * ALIBIS.length)]; });
    return {tpl, cul, clues, alibi};
  }

  function E() {
    const e = box('enquete'); obj(e, 'asked'); obj(e, 'clues'); obj(e, 'titles');
    if (typeof e.solved !== 'number') e.solved = 0;
    if (typeof e.fails !== 'number') e.fails = 0;
    if (e.day !== DAY()) { e.day = DAY(); e.acc = 0; e.asked = {}; e.clues = {}; e.res = ''; clueDropAll(); if (worldId === ENQ_WORLD) cluePlace(); }
    return e;
  }
  const enqGold = () => 1000 + lvl() * 50;
  const enqXp = () => Math.round(30 * Math.pow(lvl(), 1.1));
  const DET_TITLES = [[1, '🕵️ Apprenti détective'], [5, '🕵️ Détective'], [15, '🕵️ Grand détective']];

  /* --- objets posés sur l’Île de départ --- */
  const ENQ = {wg: null, clues: []};
  let enqTalk = null, enqAccuse = null;

  function clueDropAll() {
    ENQ.clues.forEach(c => { if (c.wg) c.wg.remove(c.g); dropLabel(c.L); dropIt(c.it); });
    ENQ.clues = [];
  }
  function cluePlace() {
    clueDropAll();
    if (worldId !== ENQ_WORLD || !S) return;
    const e = box('enquete'); if (!e.acc || e.res || e.day !== DAY()) return;
    const cs = caseOf(e.day);
    cs.clues.forEach((cl, i) => {
      if (e.clues[i]) return;
      const p = freePlace('enqclue:' + e.day + ':' + i, 9, Math.max(12, R - 6));
      const g = new THREE.Group(); g.position.set(p.x, hAt(p.x, p.z), p.z);
      const mag = mesh(new THREE.TorusGeometry(0.28, 0.06, 6, 14), 0xffc933); mag.position.y = 0.6; g.add(mag);
      const gl = glowSprite(0xffe27a, 1.4); gl.position.y = 0.6; g.add(gl);
      worldGroup.add(g);
      animated.push(t => { mag.rotation.y = t * 2; mag.position.y = 0.6 + Math.sin(t * 3 + i) * 0.12; gl.material.opacity = 0.6 + Math.sin(t * 4 + i) * 0.3; });
      const L = addLabel(g, 1.6, '🔍', 'tame');
      const c = {g, L, wg: worldGroup, i};
      c.it = {pos: new THREE.Vector3(p.x, 0, p.z), r: 2.4, label: 'Examiner l’indice (touche E)', action: () => clueTake(c)};
      interactables.push(c.it); ENQ.clues.push(c);
    });
  }
  function clueTake(c) {
    const e = E(); if (!e.acc || e.res) return;
    const cs = caseOf(e.day), cl = cs.clues[c.i]; if (!cl) return;
    e.clues[c.i] = 1; persist();
    if (c.wg) c.wg.remove(c.g); dropLabel(c.L); dropIt(c.it); ENQ.clues = ENQ.clues.filter(x => x !== c);
    sparks(new THREE.Vector3(c.it.pos.x, 0.6, c.it.pos.z), 0xffe27a, 14, 0.4); sfx('item');
    const n = Object.keys(e.clues).length;
    toast('🔍 Indice ' + n + '/' + ENQ_CLUE_N + ' : ' + cl.txt.replace(/<[^>]*>/g, ''), '#ffe27a');
    if (n >= ENQ_CLUE_N) setTimeout(() => toast('🕵️ Tu as les 3 indices ! Questionne tout le monde puis accuse le coupable (/enquete)', '#7ee0a1'), 1200);
    if (panelOpen === 'enquete') renderPanel();
  }
  function enqPlace() {
    if (worldId !== ENQ_WORLD || ENQ.wg === worldGroup) return;
    ENQ.wg = worldGroup; ENQ.clues = [];
    const d = (W.depart && depSpot('inspecteur')) || freePlace('enq:detective', 6, 11);
    makeNPC(d.x, d.z, {skin: 0xf2c49b, shirt: 0x6b4a2e, pants: 0x3a2a20, hair: 0x2a2a2a, hat: 0x6b4a2e}, '🕵️ Inspecteur Loupe', () => { enqTalk = 'det'; openPanel('enquete'); }, 'Parler à l’inspecteur (enquête)');
    SUS_IDS.forEach((id, i) => {
      const p = (W.depart && depSpot('sus' + i)) || freePlace('enq:sus:' + id + i, 9, Math.max(14, Math.min(R - 7, 24)));
      makeNPC(p.x, p.z, SUS[id].c, SUS[id].name, () => susTalk(id), 'Questionner ' + SUS[id].name.replace(/^\S+\s/, ''));
    });
    cluePlace();
  }
  function susTalk(id) {
    const e = E();
    if (e.acc && !e.res && !e.asked[id]) { e.asked[id] = 1; persist(); sfx('click'); }
    enqTalk = id; enqAccuse = null; openPanel('enquete');
  }

  function enqTitlesCheck() {
    const e = E(); DET_TITLES.forEach(([n, t]) => { if (e.solved >= n && !e.titles[t]) { e.titles[t] = 1; if (!S.title) S.title = t; setTimeout(() => toast('🏅 Nouveau titre : ' + t, '#c9bfff'), 1500); } });
  }
  function enqWin() {
    const e = E(); e.res = 'win'; e.solved++;
    const g = enqGold(), xp = enqXp(); S.gold += g; gainXp(xp);
    enqTitlesCheck(); clueDropAll(); persist(); refreshHud(true); achCheck();
    sfx('level'); toast('🕵️ Bravo, détective ! Affaire résolue : +' + fmt(g) + ' $', '#7ee0a1');
  }

  PANELS.enquete = {title: () => '🕵️ Enquête du détective', html: () => {
    const e = E(), cs = caseOf(e.day), nA = SUS_IDS.filter(id => e.asked[id]).length, nC = Object.keys(e.clues).length;
    let h = '';
    if (enqTalk === 'det') {
      h += '<div class="item"><b>🕵️ Inspecteur Loupe</b><small>' + (e.res === 'win' ? 'Excellent travail ! Grâce à toi, le voleur rend l’objet. Reviens demain, il y aura une nouvelle affaire.' : e.res === 'fail' ? 'Zut… on a accusé la mauvaise personne et le vrai voleur s’est enfui. Reviens demain pour une nouvelle affaire !' : e.acc ? 'Alors, l’enquête avance ? Questionne les 5 habitants et trouve les 3 indices qui brillent sur l’île.' : 'Ah, te voilà ! J’ai besoin d’un détective malin. ' + cs.tpl.story) + '</small></div>';
    } else if (enqTalk && SUS[enqTalk]) {
      const s = SUS[enqTalk];
      h += '<div class="item"><b>' + s.name + '</b><small>' + (e.acc && !e.res ? '« ' + cs.alibi[enqTalk] + ' »<br>« ' + s.who + ' »' : 'Bonjour ! Belle journée sur l’Île de départ, hein ?' + (e.acc ? '' : ' (Parle d’abord à l’<b>Inspecteur Loupe</b> pour mener l’enquête.)')) + '</small></div>';
    }
    h += '<div class="item"><b>📁 Affaire du jour : ' + cs.tpl.obj + '</b><small>' + cs.tpl.story + '</small></div>';
    if (!e.acc && !e.res) {
      h += '<div class="item"><small>Mission : questionne les <b>5 habitants</b> de l’Île de départ, trouve les <b>3 indices</b> 🔍 cachés sur l’île, puis accuse le coupable. Récompense : <b>' + fmt(enqGold()) + ' $</b> et de l’expérience. Attention : si tu te trompes, l’affaire est ratée jusqu’à demain !</small><div class="row" style="justify-content:center"><button class="btn green" data-act="enquete_go">🕵️ Accepter l’enquête</button></div></div>';
    } else if (e.res === 'win') {
      h += '<div class="item" style="background:#e9fbe9"><b>✅ Affaire résolue !</b><small>Le coupable était ' + SUS[cs.cul].name + '. Nouvelle affaire demain.</small></div>';
    } else if (e.res === 'fail') {
      h += '<div class="item" style="background:#fff0f0"><b>❌ Affaire ratée</b><small>Ce n’était pas la bonne personne… Le vrai voleur s’est enfui. Réessaie demain avec une nouvelle affaire !</small></div>';
    } else {
      h += '<div class="item"><b>📒 Carnet d’enquête</b><small>Habitants questionnés : <b>' + nA + '/5</b> · Indices trouvés : <b>' + nC + '/' + ENQ_CLUE_N + '</b>' + (worldId === ENQ_WORLD ? '' : ' · Va sur l’<b>Île de départ</b> pour enquêter.') + '</small>';
      h += '<small><b>Indices :</b><br>' + cs.clues.map((c, i) => e.clues[i] ? c.txt : '❔ Un indice brille quelque part sur l’île…').join('<br>') + '</small>';
      h += '<small><b>Témoins :</b><br>' + SUS_IDS.map(id => e.asked[id] ? SUS[id].name + ' : ' + SUS[id].shoes + ', ' + SUS[id].color + ', cheveux ' + SUS[id].hair + ', poussière ' + (SUS[id].powder === 'blanc' ? 'blanche' : 'brune') : SUS[id].name + ' : pas encore questionné').join('<br>') + '</small></div>';
      if (nA >= 5 && nC >= ENQ_CLUE_N) {
        h += '<div class="item"><b>⚖️ Qui est le coupable ?</b><small>Compare les indices avec ce que chaque habitant t’a dit. Un seul correspond aux 3 indices !</small><div class="row" style="gap:6px;flex-wrap:wrap;justify-content:center">';
        h += SUS_IDS.map(id => '<button class="btn ' + (enqAccuse === id ? 'red' : 'alt') + '" data-act="enquete_acc" data-k="' + id + '">' + (enqAccuse === id ? 'Sûr ? Accuser ' : '') + SUS[id].name + '</button>').join('') + '</div></div>';
      } else h += '<div class="item"><small>Pour accuser quelqu’un, il faut avoir questionné les <b>5 habitants</b> et trouvé les <b>3 indices</b>.</small></div>';
    }
    h += '<div class="item"><small>Affaires résolues : <b>' + e.solved + '</b> · ratées : ' + e.fails + ' · Titres : Apprenti détective (1), Détective (5), Grand détective (15).</small>';
    const T = Object.keys(e.titles);
    if (T.length) h += '<div class="row" style="gap:6px;flex-wrap:wrap">' + T.map(t => '<button class="btn ' + (S.title === t ? '' : 'alt') + '" style="padding:4px 10px" data-act="enquete_title" data-t="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div>';
    h += '</div>';
    return h;
  }};
  ACTS.enquete_go = () => {
    const e = E(); if (e.acc || e.res) return;
    e.acc = 1; persist(); enqTalk = 'det'; sfx('open');
    toast('🕵️ Enquête acceptée ! Questionne les habitants et cherche les 3 indices 🔍', '#ffe27a');
    if (worldId === ENQ_WORLD) cluePlace(); else toast('Va sur l’Île de départ pour enquêter', '#c9bfff');
    renderPanel();
  };
  ACTS.enquete_acc = b => {
    const e = E(), id = b.dataset.k; if (!e.acc || e.res || !SUS[id]) return;
    if (enqAccuse !== id) { enqAccuse = id; renderPanel(); return; }
    enqAccuse = null; enqTalk = null;
    if (id === caseOf(e.day).cul) enqWin();
    else { e.res = 'fail'; e.fails++; clueDropAll(); persist(); sfx('error'); toast('❌ Ce n’était pas ' + SUS[id].name + '… Le voleur s’est enfui ! Nouvelle affaire demain.', '#ff9a8b'); }
    renderPanel();
  };
  ACTS.enquete_title = b => { S.title = b.dataset.t || ''; persist(); renderPanel(); toast('Ton titre : ' + S.title, '#c9bfff'); };
  CMDS['/enquete'] = () => { enqTalk = null; enqAccuse = null; E(); openPanel('enquete'); };
  CMDS['/enqueteok'] = () => {
    if (!adm()) return; const e = E();
    if (e.res === 'win') { log('Affaire déjà résolue aujourd’hui (/enquetereset pour recommencer).', '#c9bfff'); return; }
    e.acc = 1; e.res = ''; SUS_IDS.forEach(id => { e.asked[id] = 1; }); [0, 1, 2].forEach(i => { e.clues[i] = 1; });
    enqWin(); log('Enquête résolue (coupable : ' + SUS[caseOf(e.day).cul].name + ')', '#7ee0a1');
    if (panelOpen === 'enquete') renderPanel();
  };
  CMDS['/enquetereset'] = () => {
    if (!adm()) return; const e = E();
    e.acc = 0; e.res = ''; e.asked = {}; e.clues = {}; persist(); clueDropAll();
    log('Enquête du jour remise à zéro.', '#7ee0a1'); if (panelOpen === 'enquete') renderPanel();
  };

  /* =========================================================
     2. GENTIL OU BANDIT (karma de −100 à +100)
     ========================================================= */
  const HERO = 30, BANDIT = -30, ENC_MAX = 4, PICK_CD = 180000;
  function K() {
    const k = box('karma'); obj(k, 'items'); obj(k, 'wear'); obj(k, 'titles');
    if (typeof k.p !== 'number') k.p = 0;
    if (k.day !== DAY()) { k.day = DAY(); k.n = 0; }
    return k;
  }
  const side = () => { const p = K().p; return p >= HERO ? 'heros' : p <= BANDIT ? 'bandit' : 'neutre'; };
  const sideName = s => s === 'heros' ? '💙 Héros' : s === 'bandit' ? '🔴 Bandit' : '⚪ Neutre';
  const KT = [['💙 Ami du peuple', 30], ['💙 Héros du peuple', 70], ['💙 Champion de la justice', 100], ['🔴 Petit filou', -30], ['🔴 Bandit des ruelles', -70], ['🔴 Roi des voleurs', -100]];
  const tSide = t => t.indexOf('💙') === 0 ? 'heros' : 'bandit';
  const baseGold = () => 20 + lvl() * 4;

  function karmaAdd(d) {
    const k = K(), before = side();
    k.p = Math.max(-100, Math.min(100, Math.round(k.p + d)));
    KT.forEach(([t, v]) => { if (((v > 0 && k.p >= v) || (v < 0 && k.p <= v)) && !k.titles[t]) { k.titles[t] = 1; setTimeout(() => toast('🏅 Nouveau titre : ' + t, v > 0 ? '#7ec8ff' : '#ff8a8a'), 900); } });
    const now = side();
    if (S.title && KT.some(x => x[0] === S.title) && tSide(S.title) !== now) S.title = '';
    if (now !== before) setTimeout(() => toast(now === 'heros' ? '💙 Tu es maintenant un Héros ! Les gardes te saluent.' : now === 'bandit' ? '🔴 Tu es maintenant un Bandit… Attention aux gardes !' : '⚪ Tu redeviens neutre.', now === 'bandit' ? '#ff8a8a' : '#7ec8ff'), 400);
    persist(); refreshHud(true);
    if (panelOpen === 'karma') renderPanel();
  }

  /* --- rencontres pendant l’exploration --- */
  const ENC = [
    {id: 'bourse', name: '👵 Mamie Jeanne', c: {skin: 0xf2d0b0, shirt: 0x9a6bbf, pants: 0x5a3a6a, hair: 0xe8e8e8},
      txt: 'Oh là là, j’ai perdu ma bourse ! … Tiens, elle est juste à tes pieds. Tu me la rends ?',
      good: {t: '👛 Rendre la bourse', k: 10, g: 1, msg: 'Mamie Jeanne te remercie et te donne un petit cadeau.'},
      bad: {t: '💰 Garder la bourse', k: -10, g: 3, msg: 'Tu files avec la bourse de Mamie Jeanne…'}},
    {id: 'marchand', name: '🧳 Marchand en panne', c: {skin: 0xe0b08a, shirt: 0xe8c070, pants: 0x6b4a2e, hair: 0x3a2a20, hat: 0x8b5a2b},
      txt: 'Ma charrette a perdu une roue et des voleurs rôdent par ici… Tu peux m’aider ?',
      good: {t: '🔧 L’aider à réparer', k: 10, g: 1, pot: 1, msg: 'La charrette repart ! Le marchand t’offre une potion.'},
      bad: {t: '🦹 Voler sa marchandise', k: -15, g: 4, msg: 'Tu voles la marchandise du pauvre marchand…'}},
    {id: 'chat', name: '🧒 Petite Lou', c: {skin: 0xf5d0b0, shirt: 0xff9ac0, pants: 0x2f5fa8, hair: 0xc0612a},
      txt: 'Snif… Mon chat Pompon s’est perdu ! Je l’entends miauler derrière les buissons…',
      good: {t: '🐱 Ramener Pompon', k: 8, xp: 1, msg: 'Lou serre Pompon dans ses bras. Elle te fait un gros câlin !'},
      bad: {t: '😼 Garder Pompon pour le vendre', k: -10, g: 3, msg: 'Tu vends le chat de Lou au marché… pas très gentil.'}},
    {id: 'blesse', name: '🤕 Voyageur blessé', c: {skin: 0xd9a880, shirt: 0x8a8a8a, pants: 0x4a4a4a, hair: 0x1d1d28},
      txt: 'Aïe… Un monstre m’a attaqué. Je n’ai plus de forces…',
      good: {t: '🧪 Le soigner', k: 12, xp: 1, cost: 'potion', msg: 'Le voyageur se relève et te dit merci du fond du cœur.'},
      bad: {t: '👝 Lui faire les poches', k: -12, g: 3, msg: 'Tu prends l’argent du voyageur blessé…'}},
    {id: 'pommes', name: '🍎 Petit chapardeur', c: {skin: 0xf2c49b, shirt: 0x3f8a5a, pants: 0x6b4a2e, hair: 0xd9a040},
      txt: 'Psst ! Le verger du fermier est plein de pommes. On les vole ensemble ?',
      good: {t: '🙅 Refuser et prévenir le fermier', k: 8, g: 1, msg: 'Le fermier te remercie avec quelques pièces.'},
      bad: {t: '🍏 Voler les pommes avec lui', k: -8, g: 2, msg: 'Vous filez avec un sac de pommes volées…'}},
    {id: 'cartes', name: '🃏 Joueur de cartes', c: {skin: 0xe0b08a, shirt: 0x1d1d28, pants: 0x3a2a20, hair: 0x1d1d28, hat: 0x1d1d28},
      txt: 'Hé hé, j’ai des cartes truquées. Aide-moi à plumer les touristes, on partage !',
      good: {t: '📣 Dénoncer la triche', k: 6, xp: 1, msg: 'Les touristes récupèrent leur argent. Tout le monde t’applaudit !'},
      bad: {t: '🎴 Tricher avec lui', k: -8, g: 3, msg: 'Vous plumez les touristes… et tu prends ta part.'}},
    {id: 'fermiere', name: '🧺 Fermière Margot', c: {skin: 0xf2c49b, shirt: 0xd98a2a, pants: 0x6b4a2e, hair: 0x8b5a2b, hat: 0xf2ead2},
      txt: 'Oh non, mon panier s’est renversé ! Mes œufs roulent partout !',
      good: {t: '🥚 Ramasser les œufs', k: 6, g: 1, msg: 'Margot te donne quelques pièces pour ton aide.'},
      bad: {t: '🍳 Garder des œufs', k: -6, g: 2, msg: 'Tu caches des œufs dans ton sac…'}},
    {id: 'racket', name: '🗡️ Chef de bande', c: {skin: 0xb07a50, shirt: 0x3a2a20, pants: 0x1d1d28, hair: 0x1d1d28, hat: 0x5a1a1a},
      txt: 'Toi, tu as l’air costaud ! Rejoins ma bande, on va racketter les voyageurs…',
      good: {t: '✋ Refuser', k: 5, xp: 1, msg: 'Le chef de bande ronchonne et s’en va.'},
      bad: {t: '🤝 Accepter', k: -15, g: 5, msg: 'Tu rackettes des voyageurs avec la bande…'}}
  ];
  const KS = {enc: null, encDef: null, wg: null, guards: [], shopWg: null, mobs: [], chaseT: 0, smokeUntil: 0};

  function encPlace() {
    if (!playable() || KS.enc || (typeof SPEC_ON !== 'undefined' && SPEC_ON)) return; /* 2.200 : un roi qui observe voit l’habitant du joueur observé, pas le sien */
    const k = K(); if (k.n >= ENC_MAX) return;
    const def = ENC[Math.floor(Math.random() * ENC.length)];
    const p = freePlace('enc:' + Math.random(), 8, Math.max(12, Math.min(R - 6, 30)));
    KS.encDef = def;
    KS.enc = npc(p.x, p.z, def.c, '❗ ' + def.name, () => openPanel('karma_renc'), 'Parler à ' + def.name.replace(/^\S+\s/, ''));
  }
  function encChoose(good) {
    const def = KS.encDef; if (!def || !KS.enc) return;
    const o = good ? def.good : def.bad, k = K();
    if (o.cost === 'potion') {
      if ((S.inv.potion || 0) > 0) { S.inv.potion--; renderHotbar(); } else toast('Tu n’as pas de potion : tu le soignes avec un bandage.', '#c9bfff');
    }
    let msg = o.msg;
    if (o.g) { const g = Math.round(baseGold() * o.g); S.gold += g; msg += ' +' + fmt(g) + ' $'; sfx('coin'); }
    if (o.pot) { S.inv.potion = (S.inv.potion || 0) + o.pot; renderHotbar(); msg += ' +' + o.pot + ' potion'; }
    if (o.xp) gainXp(Math.round(10 * Math.pow(lvl(), 1.05)));
    k.n = (k.n || 0) + 1;
    const pos = KS.enc.it.pos; puff(pos.x, pos.z, good ? 0x7ec8ff : 0x5a2a3a);
    npcDrop(KS.enc); KS.enc = null; KS.encDef = null;
    toast((good ? '💙 ' : '🔴 ') + msg + ' (karma ' + (o.k > 0 ? '+' : '') + o.k + ')', good ? '#7ec8ff' : '#ff8a8a');
    karmaAdd(o.k);
    closePanel();
  }
  PANELS.karma_renc = {title: () => KS.encDef ? KS.encDef.name : '❗ Rencontre', html: () => {
    const d = KS.encDef; if (!d || !KS.enc) return '<div class="item"><small>Il n’y a plus personne ici.</small></div>';
    return '<div class="item"><b>' + d.name + '</b><small>« ' + d.txt + ' »</small></div>'
      + '<div class="row" style="gap:6px;flex-wrap:wrap;justify-content:center">'
      + '<button class="btn" style="background:#3f7fd9;color:#fff" data-act="karma_choix" data-k="1">' + d.good.t + ' <small>(gentil)</small></button>'
      + '<button class="btn red" data-act="karma_choix" data-k="0">' + d.bad.t + ' <small>(bandit)</small></button></div>'
      + '<small>Ton camp : ' + sideName(side()) + ' (karma ' + K().p + ')</small>';
  }};
  ACTS.karma_choix = b => encChoose(b.dataset.k === '1');

  /* --- gardes, boutique des héros, marchand de l’ombre (Île de départ et autres îles principales) --- */
  const HERO_SHOP = {
    h_pot: {n: '🧪 5 potions de soin', p: 220, give: () => { S.inv.potion = (S.inv.potion || 0) + 5; renderHotbar(); }},
    h_mp: {n: '🔷 5 potions de mana', p: 300, give: () => { S.inv.mpotion = (S.inv.mpotion || 0) + 5; renderHotbar(); }},
    h_halo: {n: '😇 Auréole dorée (cosmétique)', p: 4000, cos: 'halo'},
    h_star: {n: '✨ Traînée d’étoiles bleues (cosmétique)', p: 6000, cos: 'star'},
    h_bleu: {n: '💙 Lueur des héros (cosmétique)', p: 8000, cos: 'bleu'}
  };
  const DARK_SHOP = {
    d_pot: {n: '🧪 4 potions louches (soin)', p: 160, give: () => { S.inv.potion = (S.inv.potion || 0) + 4; renderHotbar(); }},
    d_smoke: {n: '💨 Bombe fumigène (fait fuir les gardes)', p: 300, give: () => { const k = K(); k.smoke = (k.smoke || 0) + 1; }},
    d_gloves: {n: '🧤 Gants de voleur (vols ×2, pour toujours)', p: 5000, perm: 'gloves'},
    d_mist: {n: '🌫️ Brume d’ombre (cosmétique)', p: 4000, cos: 'mist'},
    d_red: {n: '🔴 Aura rouge (cosmétique)', p: 6000, cos: 'red'}
  };
  const COS = {halo: '😇 Auréole dorée', star: '✨ Étoiles bleues', bleu: '💙 Lueur des héros', mist: '🌫️ Brume d’ombre', red: '🔴 Aura rouge'};
  let shopKind = null;

  function shopHtml(kind) {
    const L = kind === 'heros' ? HERO_SHOP : DARK_SHOP, k = K(), ok = kind === side();
    let h = '<div class="item"><small>' + (kind === 'heros' ? 'Bienvenue, héros ! Ici, on ne vend qu’à ceux qui ont un grand cœur (karma 30 ou plus).' : 'Chut… Ici, on ne vend qu’aux vrais bandits (karma −30 ou moins). Personne ne t’a vu entrer, hein ?') + '</small>'
      + (ok ? '' : '<small style="color:#c0392b"><b>' + (kind === 'heros' ? 'Tu n’es pas encore un héros : aide les gens pour monter ton karma !' : 'Tu es bien trop gentil pour mes affaires…') + '</b></small>') + '</div><div class="bgrid">';
    Object.entries(L).forEach(([id, it]) => {
      const own = (it.cos && k.items[it.cos]) || (it.perm && k.items[it.perm]);
      h += '<div class="item"><b>' + it.n + '</b><small>' + fmt(it.p) + ' $</small>' + (own ? '<small>✅ Déjà à toi</small>' : '<button class="btn ' + (kind === 'heros' ? 'green' : 'red') + '" data-act="karma_buy" data-k="' + id + '" ' + (ok && S.gold >= it.p ? '' : 'disabled') + '>Acheter</button>') + '</div>';
    });
    return h + '</div>';
  }
  PANELS.karma_shop = {title: () => shopKind === 'heros' ? '⭐ Boutique des héros' : '🕶️ Marchand de l’ombre', html: () => shopHtml(shopKind)};
  ACTS.karma_buy = b => {
    const id = b.dataset.k, it = HERO_SHOP[id] || DARK_SHOP[id], kind = HERO_SHOP[id] ? 'heros' : 'bandit', k = K();
    if (!it) return;
    if (KS.shopWg !== worldGroup) { toast('Le marchand est trop loin !', '#ff9a8b'); return; }
    if (side() !== kind) { toast('Ce marchand refuse de te vendre ça.', '#ff9a8b'); sfx('error'); return; }
    if (S.gold < it.p) { toast('Pas assez d’argent (il faut ' + fmt(it.p) + ' $)', '#ff9a8b'); sfx('error'); return; }
    if ((it.cos && k.items[it.cos]) || (it.perm && k.items[it.perm])) return;
    S.gold -= it.p; sfx('coin');
    if (it.give) it.give();
    if (it.cos) { k.items[it.cos] = 1; k.wear[it.cos] = 1; cosRefresh(); }
    if (it.perm) k.items[it.perm] = 1;
    persist(); refreshHud(true); renderPanel(); toast('Acheté : ' + it.n, '#ffc933');
  };

  function guardLabel(g) {
    const s = side(), near = player && player.pos && Math.hypot(player.pos.x - g.x, player.pos.z - g.z) < 10;
    if (s === 'heros') return '💂 Garde' + (near ? ' — <span style="color:#7ec8ff">« Salut, héros ! » 🫡</span>' : '');
    if (s === 'bandit') return '💂 Garde' + (near ? ' — <span style="color:#ff8a8a">« Je t’ai à l’œil… »</span>' : '');
    return '💂 Garde';
  }
  function hubPlace() {
    if (!W || !attrHere() || KS.wg === worldGroup) return;
    KS.wg = worldGroup; KS.guards = [];
    const gc = {skin: 0xf2c49b, shirt: 0x2f5fa8, pants: 0x1d1d28, hair: 0x3a2a20, hat: 0xc9cfda};
    [0, 1].forEach(i => {
      const p = (W.depart && depSpot('garde' + i)) || freePlace(worldId + ':garde:' + i, 5 + i * 3, 12 + i * 4);
      const n = npc(p.x, p.z, gc, '💂 Garde', () => {
        const s = side();
        toast(s === 'heros' ? '💂 « Merci pour tout ce que tu fais, héros ! L’île est plus belle grâce à toi. »' : s === 'bandit' ? '💂 « Hé toi ! On dit que tu voles les gens… Tiens-toi bien ! »' : '💂 « Bonjour, voyageur. Sois gentil avec les habitants ! »', s === 'bandit' ? '#ff8a8a' : '#7ec8ff');
      }, 'Parler au garde');
      KS.guards.push({n, x: p.x, z: p.z});
    });
    const hp = (W.depart && depSpot('heros')) || freePlace(worldId + ':heroshop', 7, 14);
    npc(hp.x, hp.z, {skin: 0xf5d0b0, shirt: 0xffd84a, pants: 0x2f5fa8, hair: 0xe8c860, hat: 0x7ec8ff}, '⭐ Boutique des héros', () => { shopKind = 'heros'; KS.shopWg = worldGroup; openPanel('karma_shop'); }, 'Voir la boutique des héros');
    /* marchand de l’ombre : caché au bord de l’île, sous une petite tente sombre */
    const dp = (W.depart && depSpot('ombre')) || freePlace(worldId + ':ombre', Math.max(10, R - 12), Math.max(12, R - 7));
    const tent = new THREE.Group(); tent.position.set(dp.x, hAt(dp.x, dp.z), dp.z); tent.lookAt(0, tent.position.y, 0);
    const roof = mesh(new THREE.ConeGeometry(2.2, 1.6, 4), 0x2a1d33); roof.position.y = 3.4; roof.rotation.y = Math.PI / 4; tent.add(roof);
    [-1, 1].forEach(s2 => { const w = B(0.15, 2.8, 2.6, 0x3a2a40); w.position.set(s2 * 1.4, 1.4, -0.3); tent.add(w); });
    const back = B(2.9, 2.8, 0.15, 0x3a2a40); back.position.set(0, 1.4, -1.5); tent.add(back);
    const lan = glowSprite(0x9a4aff, 1.2); lan.position.set(1.1, 2.4, 0.9); tent.add(lan);
    worldGroup.add(tent);
    const ip = new THREE.Vector3(0, 0, -0.6).applyQuaternion(tent.quaternion);
    npc(dp.x + ip.x, dp.z + ip.z, {skin: 0xb0a090, shirt: 0x1d1d28, pants: 0x1d1d28, hair: 0x1d1d28, hat: 0x2a1d33}, '❔ Silhouette dans l’ombre', () => {
      if (side() !== 'bandit') { toast('🕶️ « Je ne parle pas aux gentils. Passe ton chemin… »', '#c9bfff'); return; }
      shopKind = 'bandit'; KS.shopWg = worldGroup; openPanel('karma_shop');
    }, 'Approcher la silhouette');
  }

  /* --- gardes qui te poursuivent (côté bandit) --- */
  function guardChase(why) {
    if (!playable() || voyage || srvNow() < KS.smokeUntil) return;
    KS.mobs = KS.mobs.filter(e => !e.dead && enemies.includes(e)); if (KS.mobs.length >= 2) return;
    const e = spawnMonster('sentinelle'); if (!e) return;
    const a = Math.random() * Math.PI * 2, d = 14;
    let x = player.pos.x + Math.cos(a) * d, z = player.pos.z + Math.sin(a) * d;
    const lim = Math.max(6, R - 6), dd = Math.hypot(x, z); if (dd > lim) { x *= lim / dd; z *= lim / dd; }
    e.pos.set(x, 0, z); e.home.copy(e.pos); if (e.wander) e.wander.copy(e.pos);
    e.def = Object.assign({}, e.def, {name: '💂 Garde de la ville'});
    const R0 = sbRefDef(), L = Math.max(0, lvl() - 1); e.level = lvl();
    e.maxHp = Math.max(20, Math.round(R0.hp * (1 + L * 0.3))); e.hp = e.maxHp;
    e.dmg = Math.max(2, Math.min(Math.round(R0.dmg * (1 + L * 0.22)), Math.round(maxHp() * 0.05)));
    e.spawned = true; e.aggro = true; e.qGuard = true; updateEnemyLabel(e); puff(x, z, 0x2f5fa8);
    KS.mobs.push(e); sfx('special', 0.3);
    toast('🚨 ' + (why || 'Un garde t’a reconnu !') + ' Il te poursuit !', '#ff6b6b');
  }
  function smokeUse() {
    const k = K(); if (!(k.smoke > 0)) { toast('Tu n’as pas de bombe fumigène (marchand de l’ombre).', '#ff9a8b'); return; }
    k.smoke--; KS.smokeUntil = srvNow() + 180000;
    KS.mobs.forEach(e => { if (!e.dead) { puff(e.pos.x, e.pos.z, 0x888888); enemySilentDeath(e, 1e9); if (e.g) e.g.visible = false; if (e.label) e.label.el.style.display = 'none'; } });
    KS.mobs = []; puff(player.pos.x, player.pos.z, 0xaaaaaa); sfx('magic');
    toast('💨 Pouf ! Les gardes te perdent de vue pendant 3 minutes.', '#c9bfff'); persist();
    if (panelOpen === 'karma') renderPanel();
  }

  /* --- faire les poches (côté bandit) --- */
  function nearNpc() {
    let best = null, bd = 3.6;
    worldGroup.children.forEach(o => { if (!o.userData || !o.userData.npcName) return; const d = Math.hypot(o.position.x - player.pos.x, o.position.z - player.pos.z); if (d < bd) { bd = d; best = o; } });
    return best;
  }
  function pickpocket() {
    const k = K();
    if (side() !== 'bandit') { toast('Seuls les bandits font les poches des gens (karma −30 ou moins).', '#ff9a8b'); return; }
    const left = (k.pick || 0) + PICK_CD - srvNow();
    if (left > 0) { toast('Attends encore ' + Math.ceil(left / 1000) + ' s avant de recommencer.', '#ff9a8b'); return; }
    const o = nearNpc(); if (!o) { toast('Approche-toi tout près d’un habitant pour lui faire les poches.', '#ff9a8b'); return; }
    k.pick = srvNow();
    const nm = o.userData.npcName, isGuard = /Garde/.test(nm);
    if (!isGuard && Math.random() < 0.75) {
      const g = Math.round((15 + lvl() * 3) * (k.items.gloves ? 2 : 1)); S.gold += g; sfx('coin');
      toast('🤫 Tu fais les poches de ' + nm + ' : +' + fmt(g) + ' $', '#ff8a8a'); karmaAdd(-3);
    } else {
      sfx('error'); toast('😱 ' + nm + ' : « Au voleur ! »', '#ff6b6b'); karmaAdd(-2); guardChase('Pris la main dans le sac !');
    }
    persist(); refreshHud(true);
  }

  /* --- cosmétiques portés --- */
  const COSG = {g: null, parts: {}, t: 0};
  function cosRefresh() {
    if (!COSG.g) {
      COSG.g = new THREE.Group(); playerGroup.add(COSG.g);
      const halo = new THREE.Group(); const ring = mesh(new THREE.TorusGeometry(0.42, 0.06, 6, 20), 0xffd84a, {basic: true}); ring.rotation.x = Math.PI / 2; halo.add(ring);
      const hg = glowSprite(0xffe27a, 1.2); halo.add(hg); halo.position.y = 3.0; COSG.parts.halo = halo;
      const bl = glowSprite(0x4aa8ff, 3); bl.position.y = 1.3; bl.material.opacity = 0.45; COSG.parts.bleu = bl;
      const rd = glowSprite(0xff2a2a, 3); rd.position.y = 1.3; rd.material.opacity = 0.45; COSG.parts.red = rd;
      Object.values(COSG.parts).forEach(p => COSG.g.add(p));
    }
    const k = S ? K() : {items: {}, wear: {}};
    Object.entries(COSG.parts).forEach(([id, p]) => { p.visible = !!(k.items[id] && k.wear[id]); });
  }
  const wearing = id => { const k = K(); return !!(k.items[id] && k.wear[id]); };

  /* --- fenêtre du karma --- */
  PANELS.karma = {title: () => '⚖️ Gentil ou bandit', html: () => {
    const k = K(), p = k.p, s = side(), pct = (p + 100) / 2;
    let h = '<div class="item"><b>Ton camp : <span style="color:' + (s === 'heros' ? '#2f7fd9' : s === 'bandit' ? '#c0392b' : '#777') + '">' + sideName(s) + '</span> · karma ' + (p > 0 ? '+' : '') + p + '</b>'
      + '<div style="position:relative;height:18px;border-radius:9px;background:linear-gradient(90deg,#c0392b,#999 50%,#2f7fd9);margin:6px 0">'
      + '<div style="position:absolute;top:-4px;left:calc(' + pct + '% - 4px);width:8px;height:26px;border-radius:4px;background:#fff;border:2px solid #222"></div></div>'
      + '<div class="row" style="justify-content:space-between"><small>🔴 Bandit −100</small><small>⚪ 0</small><small>Héros +100 💙</small></div>'
      + '<small>Pendant ton exploration, des habitants avec un <b>❗</b> ont besoin de toi (' + (k.n || 0) + '/' + ENC_MAX + ' rencontres aujourd’hui). Choisis : aider (karma +) ou en profiter (karma −). Tu peux toujours changer de camp !</small></div>';
    h += '<div class="item" style="border-left:4px solid #2f7fd9"><b>💙 Côté héros (karma 30+)</b><small>Les gardes te saluent, la <b>⭐ Boutique des héros</b> (sur l’Île de départ) te vend des potions et des objets qui brillent, et tu gagnes des titres bleus.</small></div>';
    h += '<div class="item" style="border-left:4px solid #c0392b"><b>🔴 Côté bandit (karma −30 ou moins)</b><small>Le <b>marchand de l’ombre</b> se cache dans une tente sombre au bord de l’Île de départ. Tu peux <b>faire les poches</b> des habitants (toutes les 3 minutes)… mais parfois les <b>gardes te poursuivent</b> !</small>'
      + (s === 'bandit' ? '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn red" data-act="karma_poche">🤫 Faire les poches (habitant tout près)</button><button class="btn alt" data-act="karma_smoke" ' + ((k.smoke || 0) > 0 ? '' : 'disabled') + '>💨 Bombe fumigène (' + (k.smoke || 0) + ')</button></div>' : '') + '</div>';
    const own = Object.keys(COS).filter(id => k.items[id]);
    if (own.length) h += '<div class="item"><b>✨ Tes objets qui brillent</b><div class="row" style="gap:6px;flex-wrap:wrap">' + own.map(id => '<button class="btn ' + (k.wear[id] ? '' : 'alt') + '" style="padding:4px 10px" data-act="karma_wear" data-k="' + id + '">' + COS[id] + (k.wear[id] ? ' ✔' : '') + '</button>').join('') + '</div></div>';
    const T = KT.filter(x => k.titles[x[0]]);
    if (T.length) h += '<div class="item"><b>🏅 Titres de karma</b><small>Un titre bleu ne marche que si tu es héros, un rouge que si tu es bandit.</small><div class="row" style="gap:6px;flex-wrap:wrap">' + T.map(([t]) => '<button class="btn ' + (S.title === t ? '' : 'alt') + '" style="padding:4px 10px;color:' + (tSide(t) === 'heros' ? '#2f7fd9' : '#c0392b') + '" data-act="karma_title" data-t="' + esc(t) + '" ' + (tSide(t) === s ? '' : 'disabled') + '>' + esc(t) + '</button>').join('') + '</div></div>';
    return h;
  }};
  ACTS.karma_poche = () => { pickpocket(); if (panelOpen === 'karma') renderPanel(); };
  ACTS.karma_smoke = () => smokeUse();
  ACTS.karma_wear = b => { const k = K(), id = b.dataset.k; if (!k.items[id]) return; k.wear[id] = k.wear[id] ? 0 : 1; cosRefresh(); persist(); renderPanel(); };
  ACTS.karma_title = b => { const t = b.dataset.t || ''; if (t && tSide(t) !== side()) return; S.title = t; persist(); renderPanel(); toast('Ton titre : ' + S.title, tSide(t) === 'heros' ? '#7ec8ff' : '#ff8a8a'); };
  CMDS['/karma'] = () => openPanel('karma');
  CMDS['/camp'] = () => openPanel('karma');
  CMDS['/poches'] = () => pickpocket();
  CMDS['/karma+'] = () => { if (!adm()) return; karmaAdd(25); log('Karma : ' + K().p, '#7ec8ff'); };
  CMDS['/karma-'] = () => { if (!adm()) return; karmaAdd(-25); log('Karma : ' + K().p, '#ff8a8a'); };
  CMDS['/rencontre'] = () => { if (!adm()) return; if (KS.enc) { npcDrop(KS.enc); KS.enc = null; } const k = K(); k.n = 0; encPlace(); log(KS.enc ? 'Rencontre posée : ' + KS.encDef.name : 'Pas de rencontre possible ici.', '#7ee0a1'); };
  CMDS['/gardes'] = () => { if (!adm()) return; KS.smokeUntil = 0; guardChase('Test admin :'); };

  GIFT_KINDS.karma = {label: '⚖️ Karma (par 10)', max: 20, list: () => [['heros', 'Vers héros (+10)'], ['bandit', 'Vers bandit (−10)']], name: x => x === 'bandit' ? '🔴 −10 karma' : '💙 +10 karma', give: (x, n) => karmaAdd((x === 'bandit' ? -10 : 10) * n)};

  /* =========================================================
     Branchements au jeu
     ========================================================= */
  /* 2.200 : mode observer : le joueur regardé envoie son habitant ❗ (qui, où) ; le roi voit le même, au même endroit */
  const SPX = {n: null, key: ''};
  if (HOOK.specOut) HOOK.specOut.push(o => { if (KS.enc && KS.encDef && KS.enc.wg === worldGroup) o.enc = [KS.encDef.id, +KS.enc.it.pos.x.toFixed(1), +KS.enc.it.pos.z.toFixed(1)]; });
  if (HOOK.specIn) HOOK.specIn.push(sx => {
    const def = sx && Array.isArray(sx.enc) ? ENC.find(d => d.id === sx.enc[0]) : null, key = def ? sx.enc.join(',') + '@' + worldId : '';
    if (key === SPX.key && (!SPX.n || SPX.n.wg === worldGroup)) return; SPX.key = key;
    if (SPX.n) { npcDrop(SPX.n); SPX.n = null; }
    if (sx !== null && KS.enc) { npcDrop(KS.enc); KS.enc = null; KS.encDef = null; } /* pendant l’observation, on cache le sien */
    if (def) SPX.n = npc(+sx.enc[1] || 0, +sx.enc[2] || 0, def.c, '❗ ' + def.name, () => toast('C’est l’habitant que voit le joueur observé : il doit lui parler lui-même.', '#c9bfff'), 'Habitant du joueur observé');
  });
  HOOK.world.push(() => {
    if (!S || !W) return;
    KS.enc = null; KS.encDef = null; KS.mobs = []; SPX.n = null; SPX.key = '';
    if (worldId === ENQ_WORLD) { try { E(); enqPlace(); } catch (e) { console.warn('enquete', e); } }
    if (attrHere()) { try { hubPlace(); } catch (e) { console.warn('karma hub', e); } }
    try { if (Math.random() < 0.5) encPlace(); } catch (e) { console.warn('karma rencontre', e); }
    cosRefresh();
  });
  HOOK.kill.push(e => {
    if (!e || !e.qGuard) return;
    KS.mobs = KS.mobs.filter(x => x !== e);
    toast('💂 Tu as échappé au garde… mais ce n’est pas très gentil (karma −1)', '#ff8a8a'); karmaAdd(-1);
  });
  let tAcc = 0, encT = 0, sparkT = 0;
  HOOK.tick.push(dt => {
    if (!S) return;
    /* cosmétiques qui laissent une trace quand on bouge */
    sparkT += dt;
    if (sparkT > 0.3 && player && player.pos) {
      sparkT = 0;
      const mv = KS.lastP ? Math.hypot(player.pos.x - KS.lastP.x, player.pos.z - KS.lastP.z) : 0;
      KS.lastP = {x: player.pos.x, z: player.pos.z};
      if (mv > 0.2 && !voyage) {
        if (wearing('star')) sparks(new THREE.Vector3(player.pos.x, 1.2 + (player.jy || 0), player.pos.z), 0x7ec8ff, 3, 0.3);
        if (wearing('mist')) puff(player.pos.x, player.pos.z, 0x3a2a4a);
      }
    }
    tAcc += dt; if (tAcc < 1) return; tAcc = 0;
    /* les gardes saluent les héros */
    if (KS.wg === worldGroup) KS.guards.forEach(g => {
      const html = guardLabel(g); if (g.n.L && g.n.L.el.innerHTML !== html) g.n.L.el.innerHTML = html;
      const near = Math.hypot(player.pos.x - g.x, player.pos.z - g.z) < 10;
      g.n.h.armR.rotation.x = side() === 'heros' && near ? -2.7 : 0;
    });
    if (voyage) return;
    /* une rencontre de temps en temps */
    encT += 1;
    if (encT >= 60) { encT = 0; if (!KS.enc && Math.random() < 0.2) { try { encPlace(); } catch (e) { void e; } } }
    /* les gardes poursuivent parfois les bandits */
    if (side() === 'bandit' && playable()) {
      KS.chaseT += 1;
      if (KS.chaseT >= 150) { KS.chaseT = 0; const p = Math.abs(K().p); if (Math.random() < (p - 20) / 160) guardChase(); }
    }
  });
  HOOK.start.push(() => {
    ENQ.wg = null; KS.wg = null; KS.enc = null; KS.mobs = [];
    setTimeout(() => { if (S && W) { if (worldId === ENQ_WORLD) { E(); enqPlace(); } if (attrHere()) hubPlace(); cosRefresh(); } }, 1500);
  });

  ACT_INFO['/enquete'] = ['aventure', '🕵️ Enquête du détective', 'Chaque jour, un objet est volé sur l’Île de départ. Questionne 5 habitants, trouve 3 indices, puis accuse le bon coupable pour gagner de l’argent et des titres de détective.'];
  ACT_INFO['/karma'] = ['aventure', '⚖️ Gentil ou bandit', 'Aide (ou embête) les habitants marqués d’un ❗ pendant tes explorations. Héros : boutique et saluts des gardes. Bandit : marchand de l’ombre et vols… mais gare aux gardes !'];
  HELP_EXTRA.push('<div class="item"><b>🕵️ Enquête du détective (/enquete)</b><small>Sur l’Île de départ, l’Inspecteur Loupe te confie une affaire chaque jour (un objet volé). Questionne les 5 habitants (ils te disent leurs bottes ou sandales, la couleur de leurs habits, leurs cheveux et la poussière qu’ils laissent), trouve les 3 indices 🔍 qui brillent sur l’île, puis accuse le coupable. Bonne réponse : de l’argent, de l’expérience et des titres (Apprenti détective, Détective, Grand détective). Mauvaise réponse : l’affaire est ratée jusqu’à demain.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>⚖️ Gentil ou bandit (/karma)</b><small>Ton karma va de −100 (bandit) à +100 (héros). Quelques fois par jour, un habitant avec un ❗ apparaît pendant ton exploration (bourse perdue, marchand en panne, chat perdu…) : aide-le (karma +) ou profite de lui (karma −, plus d’argent). Héros (30+) : les gardes te saluent, Boutique des héros (potions, objets qui brillent), titres bleus. Bandit (−30 ou moins) : marchand de l’ombre caché au bord de l’Île de départ, faire les poches (/poches, toutes les 3 minutes), titres rouges… mais des gardes te poursuivent parfois (jamais sur l’Île de départ, où rien ne fait mal) ! Tu peux changer de camp quand tu veux.</small></div>');
  AIDE_EXTRA.push('🕵️ Enquête (/enquete) : trouve le voleur du jour sur l’Île de départ avec 3 indices');
  AIDE_EXTRA.push('⚖️ Gentil ou bandit (/karma, /poches) : tes choix font de toi un héros ou un bandit');
  ACTIVITIES.push(['🕵️ Enquête du détective', '/enquete'], ['⚖️ Gentil ou bandit', '/karma']);
  CMD_EXTRA.push(['Enquête du détective', '/enquete', false], ['Gentil ou bandit (karma)', '/karma', false], ['Faire les poches (bandit)', '/poches', false],
    ['Résoudre l’enquête du jour', '/enqueteok', true], ['Recommencer l’enquête du jour', '/enquetereset', true],
    ['Karma +25', '/karma+', true], ['Karma −25', '/karma-', true], ['Faire apparaître une rencontre', '/rencontre', true], ['Faire venir un garde', '/gardes', true]);
  TUTO_EXTRA.push({t: '🕵️ Détective ou bandit ?', d: 'Sur l’Île de départ, l’Inspecteur Loupe a une enquête pour toi chaque jour (/enquete). Et pendant tes balades, aide les habitants marqués d’un ❗ pour devenir un héros… ou deviens un bandit (/karma) !'});
  ACH.push({id: 'enquete_res', name: 'Fin limier', what: 'enquêtes résolues', t: [1, 10, 30], title: 'Fin limier', get: () => (S && S.enquete && S.enquete.solved) || 0});
})();
