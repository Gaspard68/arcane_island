/* ===== Petits trésors : graver son arme (/graver), capsule temporelle (/capsule), langue des anciens (/anciens) ===== */
(() => {
  'use strict';
  const K = window.K2, {item, btn, row} = K;

  /* ================= Graver son arme ================= */
  const PRICE = 500, GR = () => K.data('grav', {});
  const engOf = id => GR()[id] || '';
  PANELS.k2_graver = {
    title: () => '✒️ Graver son arme',
    html: () => {
      const id = curWeaponId(), w = WEAPONS[id]; if (!w) return item('Pas d’arme', 'Prends une arme en main.');
      return item('Un petit mot sur ton arme', 'Les autres joueurs le voient quand ils regardent ta carte de visite (E près de toi).')
        + `<div class="item"><b>${esc(w.name)}</b><small>${engOf(id) ? '« ' + esc(engOf(id)) + ' »' : 'Rien de gravé pour l’instant.'}</small>${row(K.input('k2grav', 'Ton mot (24 lettres au plus)', 24, engOf(id)) + btn('k2_grav', `Graver (${fmt(PRICE)} $)`, '', 'green') + (engOf(id) ? btn('k2_gravx', 'Effacer', '', 'red') : ''))}</div>`;
    }
  };
  ACTS.k2_grav = async () => {
    const id = curWeaponId(); let t = K.val('k2grav').replace(/\s+/g, ' ').slice(0, 24); if (!t) { K.bad('Écris d’abord un mot'); return; }
    if (S.gold < PRICE) { K.bad(`Il te faut ${fmt(PRICE)} $`); return; }
    if (K.online()) { const d = await K.call('POST', '/words', {text: t}); if (!d) return; t = d.text; }
    S.gold -= PRICE; GR()[id] = t; sfx('mine', 0.2); K.ok(`✒️ « ${t} » est gravé sur ton arme !`); K.save(); K.refresh('k2_graver');
  };
  ACTS.k2_gravx = () => { delete GR()[curWeaponId()]; K.save(); renderPanel(); };
  HOOK.state.push(st => { const t = engOf(curWeaponId()); if (t) st.gv = t; });
  /* sur la carte de visite */
  const card = PANELS.b068, cardHtml = card.html;
  card.html = () => {
    let h = cardHtml(); const title = /<b style="font-size:20px">(?:🟢|⚪) ([^<]*?)( 🛡️)?<\/b>/.exec(h); if (!title) return h;
    let t = '', w = ''; if (!account || title[1] === esc(account)) { t = engOf(curWeaponId()); w = curWeaponId(); }
    else if (MP.on) MP.remotes.forEach(R1 => { if (R1.p && esc(R1.p.pseudo) === title[1] && R1.p.gv) { t = String(R1.p.gv).slice(0, 40); w = R1.p.w || ''; } });
    return t ? h + item('✒️ Gravé sur son arme' + (WEAPONS[w] ? ` (${esc(WEAPONS[w].name)})` : ''), `« ${esc(t)} »`) : h;
  };
  K.add({cmd: '/graver', panel: 'k2_graver', cat: 'collection', title: '✒️ Graver son arme', desc: 'Écris un petit mot sur ton arme : les autres joueurs le lisent sur ta carte de visite.'});

  /* ================= Capsule temporelle ================= */
  const TIMES = [[1, '1 mois', 1], [3, '3 mois', 4], [6, '6 mois', 10]], CA = () => K.data('capsules', {l: []}).l;
  const kinds = () => window.SOCIAL_KINDS || {};
  const nameOf = (kind, key) => { const Q = kinds()[kind]; return Q && Q.name ? Q.name(key) : mkName(kind, key, 1); };
  const mine = () => Object.keys(kinds()).flatMap(k => kinds()[k].list().filter(x => x.n > 0).map(x => [`${k}|${x.key}`, `${nameOf(k, x.key)} (${fmt(x.n)})`]));
  const dstr = ms => new Date(ms).toLocaleDateString(window.__LANG ? 'en-GB' : 'fr-FR', {day: 'numeric', month: 'long', year: 'numeric'});
  const outside = () => W && !W.interior && !W.arena && !String(worldId).startsWith('k2') && !MP.visit && worldId !== 'raid_guilde';
  PANELS.k2_capsule = {
    title: () => '⏳ Capsule temporelle',
    html: () => {
      const L = CA(), now = srvNow();
      let h = item('Un message pour plus tard', 'Enterre un message et un objet ici, là où tu es. Dans 1, 3 ou 6 mois, reviens au même endroit pour l’ouvrir : tu retrouves ton objet, avec un cadeau en plus !');
      L.forEach(c => { h += item(`${now >= c.at ? '🎁 Prête à ouvrir' : '⏳ Fermée'} · ${esc(WORLDS[c.w] ? WORLDS[c.w].name : c.w)}`, now >= c.at ? 'Va à l’endroit où tu l’as enterrée et appuie sur E.' : `Elle s’ouvrira le ${dstr(c.at)}.`); });
      if (L.length >= 3) return h + item('3 capsules au plus', 'Attends d’en ouvrir une pour en enterrer une autre.');
      if (!outside()) return h + item('Pas ici', 'Va dehors, sur une île, pour enterrer une capsule.');
      return h + `<div class="item"><b>Enterrer une capsule ici</b>${row(K.input('k2capt', 'Ton message', 200))}${row(K.select('k2capo', [['', 'Sans objet']].concat(mine())) + K.select('k2capm', TIMES.map(t => [t[0], t[1]])))}${row(btn('k2_cap', '⛏️ Enterrer', '', 'green'))}</div>`;
    }
  };
  ACTS.k2_cap = () => {
    const t = K.val('k2capt').slice(0, 200), it = K.val('k2capo'), m = +K.val('k2capm') || 1; if (!t) { K.bad('Écris d’abord ton message'); return; }
    if (!outside() || CA().length >= 3) return;
    let o = null; if (it) { const [kind, ...r] = it.split('|'), key = r.join('|'), Q = kinds()[kind], f = Q && Q.list().find(x => x.key === key && x.n > 0); if (!f) { K.bad('Tu n’as plus cet objet'); return; } Q.take(key, 1); o = {kind, key}; }
    const d = new Date(srvNow()); d.setUTCMonth(d.getUTCMonth() + m);
    CA().push({t, o, m, at: d.getTime(), from: srvNow(), w: worldId, x: +player.pos.x.toFixed(1), z: +player.pos.z.toFixed(1)});
    sfx('mine', 0.2); puff(player.pos.x, player.pos.z, 0xb08a5a); K.ok(`⏳ Capsule enterrée ! Elle s’ouvrira le ${dstr(d.getTime())}.`); K.save(); closePanel(); mounds();
  };
  function mounds() {
    if (!outside()) return;
    CA().forEach(c => {
      if (c.w !== worldId || (c._g && c._g.parent === worldGroup)) return;
      const g = new THREE.Group(), s = SPH(0.7, 0x8b6a3e, undefined, 9, 6); s.scale.y = 0.4; g.add(s); const st = B(0.12, 0.9, 0.12, 0x6b4a2e), sg = B(0.6, 0.4, 0.08, 0xd9a55c); st.position.y = 0.5; sg.position.y = 0.95; g.add(st, sg); g.position.set(c.x, hAt(c.x, c.z), c.z); worldGroup.add(g);
      Object.defineProperty(c, '_g', {value: g, writable: true, enumerable: false, configurable: true}); addLabel(g, 1.8, '⏳ Capsule temporelle', 'npc');
      interactables.push({pos: new THREE.Vector3(c.x, 0, c.z), r: 1.8, label: 'Ouvrir la capsule temporelle (E)', action: () => dig(c)});
    });
  }
  function dig(c) {
    if (srvNow() < c.at) { toast(`⏳ Patience : elle s’ouvrira le ${dstr(c.at)}.`, '#c9bfff'); return; }
    const l = CA(), i = l.indexOf(c); if (i < 0) return; l.splice(i, 1);
    const bonus = Math.round((2000 + S.level * 100) * (TIMES.find(t => t[0] === c.m) || TIMES[0])[2]); S.gold += bonus; let it = '';
    if (c.o) { const Q = kinds()[c.o.kind]; if (Q && Q.give) Q.give(c.o.key, 1); else mkGive(c.o.kind, c.o.key, 1, 1); it = `<br>Ton objet : <b>${esc(nameOf(c.o.kind, c.o.key))}</b>`; }
    if (c._g && c._g.parent) c._g.parent.remove(c._g); interactables = interactables.filter(q => !(q.pos.x === c.x && q.pos.z === c.z)); sfx('chest', 0.4); sparks(new THREE.Vector3(c.x, 1, c.z), 0xffe27a, 20, 1); K.save();
    K.overlay('k2capw', '⏳ Ta capsule temporelle', item(`Message du ${dstr(c.from)}`, `<span style="font-size:18px">« ${esc(c.t)} »</span>`) + item('Dans la capsule', `+${fmt(bonus)} $${it}`));
  }
  HOOK.world.push(mounds);
  K.add({cmd: '/capsule', panel: 'k2_capsule', cat: 'aventure', title: '⏳ Capsule temporelle', desc: 'Enterre un message et un objet, puis rouvre la capsule dans 1, 3 ou 6 mois.', test: ['/capsuleok', 'Mes capsules s’ouvrent tout de suite', () => { CA().forEach(c => { c.at = srvNow() - 1; }); K.save(); log('Tes capsules sont prêtes à ouvrir.', '#7ee0a1'); }]});

  /* ================= Langue des anciens : 26 signes gravés sur les ruines, une lettre à la fois ================= */
  const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', AN = () => K.data('anciens', {k: '', read: {}, day: {}});
  /* un signe = des traits entre 9 points, tirés de la lettre (toujours les mêmes) */
  const DOTS = [[4, 4], [12, 4], [20, 4], [4, 14], [12, 14], [20, 14], [4, 24], [12, 24], [20, 24]];
  const GLY = {}; { const used = new Set(); for (let i = 0; i < 26; i++) { let sig = '', seg = [], n = 0; do { const r = rng(i * 7919 + 31 + n++ * 104729); seg = []; let at = Math.floor(r() * 9); for (let k = 0; k < 4; k++) { let to = Math.floor(r() * 9); if (to === at) to = (to + 4) % 9; seg.push([at, to]); at = to; } sig = seg.map(s => Math.min(...s) + '-' + Math.max(...s)).sort().join(' '); } while (used.has(sig)); used.add(sig); GLY[AZ[i]] = seg; } }
  const glyph = (c, s, col) => `<svg viewBox="0 0 24 28" width="${s || 26}" height="${(s || 26) * 28 / 24}" style="vertical-align:middle"><path d="${GLY[c].map(([a, b]) => `M${DOTS[a].join(' ')}L${DOTS[b].join(' ')}`).join('')}" fill="none" stroke="${col || '#5a3a9a'}" stroke-width="2.6" stroke-linecap="round"/></svg>`;
  const MSGS = ['LA MER GARDE LES SECRETS DES ANCIENS', 'LE PREMIER DRAGON DORT SOUS LA MONTAGNE', 'TOUTES LES ILES ETAIENT UNE SEULE ILE', 'LE FEU ET LA GLACE SONT DES FRERES', 'QUI AIDE UN AMI DEVIENT PLUS FORT', 'LES ETOILES SONT DES PORTES FERMEES', 'NOUS AVONS CACHE LE TRESOR DANS LE TEMPS', 'LE VENT CONNAIT LE NOM DE CHAQUE JOUEUR'];
  const hubs = () => Object.keys(UNIVERSES).map(u => UNIVERSES[u].hub).filter(h => WORLDS[h]);
  const steleOf = id => hubs().indexOf(id);
  const lettersOf = i => { const n = hubs().length; return AZ.split('').filter((c, k) => k % n === i % n); };
  const msgOf = i => MSGS[i % MSGS.length];
  const known = c => AN().k.includes(c);
  const write = (m, s) => m.split(' ').map(w => `<span style="white-space:nowrap;margin-right:10px">${w.split('').map(c => AZ.includes(c) ? (known(c) ? `<b style="font-size:${s}px">${c}</b>` : glyph(c, s)) : c).join('')}</span>`).join(' ');
  let ST = -1, QZ = null;
  PANELS.k2_anciens = {
    title: () => '🗿 Langue des anciens',
    html: () => {
      const d = AN(); let h = item('Des signes sur les ruines', 'Sur chaque île principale, une grande pierre porte un message secret. Chaque pierre t’apprend une lettre par jour. Quand tu connais toutes les lettres d’un message, tu peux le lire et gagner une récompense !');
      if (ST >= 0) {
        const m = msgOf(ST), all = m.split('').every(c => c === ' ' || known(c)), next = lettersOf(ST).find(c => !known(c)), done = d.read[ST];
        h += `<div class="item"><b>Le message de cette pierre</b><div style="line-height:2.4;margin:6px 0">${write(m, 22)}</div>${done ? '<small>✅ Message lu</small>' : all ? btn('k2_anread', '📖 J’ai tout lu !', '', 'green') : '<small>Il te manque des lettres : apprends-les sur les pierres des autres îles.</small>'}</div>`;
        if (QZ) h += `<div class="item"><b>Quel signe est la lettre ${QZ.c} ?</b><small>Regarde bien le modèle : il disparaît vite.</small><div style="text-align:center;min-height:70px">${QZ.show ? glyph(QZ.c, 56) : '❓'}</div>${QZ.show ? '' : `<div class="row" style="gap:8px">${QZ.l.map(c => `<button class="btn alt" data-act="k2_anpick" data-k="${c}" style="min-height:64px;background:#fff">${glyph(c, 40)}</button>`).join('')}</div>`}</div>`;
        else if (!next) h += item('Lettres de cette pierre', 'Tu les connais toutes !');
        else if (d.day[ST] === K.ymd()) h += item('Reviens demain', 'Cette pierre t’a déjà appris une lettre aujourd’hui. Essaie celle d’une autre île !');
        else h += `<div class="item"><b>Une lettre à apprendre</b>${btn('k2_anlearn', '👁️ Regarder le signe', '', 'green')}</div>`;
      }
      h += `<div class="item"><b>Ton alphabet (${d.k.length} / 26)</b><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:4px">${AZ.split('').map(c => `<div style="text-align:center;border:2px solid #1d234033;border-radius:8px;padding:3px">${known(c) ? glyph(c, 24) + '<br><b>' + c + '</b>' : '<span style="opacity:.4">?</span><br>·'}</div>`).join('')}</div></div>`;
      return h + item('Messages lus', `${Object.keys(d.read).length} / ${hubs().length}`);
    }
  };
  const ask = c => { const o = [c]; while (o.length < 4) { const x = AZ[Math.floor(Math.random() * 26)]; if (!o.includes(x)) o.push(x); } o.sort(() => Math.random() - 0.5); QZ = {c, l: o, show: true}; renderPanel(); const q = QZ; setTimeout(() => { if (QZ === q) { q.show = false; K.refresh('k2_anciens'); } }, 2500); };
  ACTS.k2_anlearn = () => { const c = lettersOf(ST).find(x => !known(x)); if (c && AN().day[ST] !== K.ymd()) ask(c); };
  ACTS.k2_anpick = b => {
    if (!QZ) return; const c = QZ.c; if (b.dataset.k !== c) { K.bad('Ce n’est pas le bon signe : regarde encore'); ask(c); return; }
    const d = AN(); d.k += c; d.day[ST] = K.ymd(); QZ = null; gainXp(Math.round(xpNeed() * 0.05)); sfx('level', 0.2); K.ok(`🗿 Tu connais la lettre ${c} !`); K.save(); renderPanel();
  };
  ACTS.k2_anread = () => { const d = AN(); if (d.read[ST] || !msgOf(ST).split('').every(c => c === ' ' || known(c))) return; d.read[ST] = 1; const g = 5000 + S.level * 200; S.gold += g; sfx('chest', 0.3); toast(`📖 « ${msgOf(ST)} » · +${fmt(g)} $`, '#ffc933'); K.save(); renderPanel(); };
  HOOK.world.push(id => {
    ST = -1; QZ = null; const i = steleOf(id); if (i < 0 || !W || W.interior) return;
    const p = K.spot('anciens' + id, [[16, -14], [-17, -12], [18, 10], [-18, 12]], 1.8); if (!p) return;
    const y = hAt(p.x, p.z), g = new THREE.Group(); g.position.set(p.x, y, p.z); g.lookAt(0, y, 0); worldGroup.add(g);
    const st = B(2.2, 3.6, 0.6, 0x7a7488); st.position.y = 1.7; st.rotation.z = 0.05; g.add(st); const b = B(2.8, 0.5, 1.2, 0x5a5468); b.position.y = 0.2; g.add(b);
    const cv = K.canvasMesh(1.9, 2.8, 190, 280); cv.g.fillStyle = '#6a6478'; cv.g.fillRect(0, 0, 190, 280); cv.g.strokeStyle = '#c9a8ff'; cv.g.lineWidth = 4; cv.g.lineCap = 'round';
    msgOf(i).replace(/ /g, '').slice(0, 24).split('').forEach((c, k) => { const ox = 14 + (k % 4) * 42, oy = 10 + Math.floor(k / 4) * 44; if (!GLY[c]) return; cv.g.beginPath(); GLY[c].forEach(([a, q]) => { cv.g.moveTo(ox + DOTS[a][0] * 1.4, oy + DOTS[a][1] * 1.4); cv.g.lineTo(ox + DOTS[q][0] * 1.4, oy + DOTS[q][1] * 1.4); }); cv.g.stroke(); });
    cv.tex.needsUpdate = true; cv.mesh.position.set(-0.06, 1.75, 0.32); cv.mesh.rotation.z = 0.05; g.add(cv.mesh);
    const gl = glowSprite(0xb48cff, 3); gl.position.y = 2; g.add(gl); animated.push(t => { gl.material.opacity = 0.3 + Math.sin(t * 1.5) * 0.15; });
    colliders.push({x: p.x, z: p.z, r: 1.3}); addLabel(g, 4.4, '🗿 Pierre des anciens', 'npc');
    interactables.push({pos: new THREE.Vector3(p.x, 0, p.z), r: 3, label: 'Lire la pierre des anciens (E)', action: () => { ST = i; QZ = null; openPanel('k2_anciens'); }});
  });
  K.add({cmd: '/anciens', cat: 'collection', title: '🗿 Langue des anciens', desc: 'Des pierres gravées sur chaque île principale : apprends une lettre à la fois et lis leurs messages secrets.', run: () => { openPanel('k2_anciens'); },
    test: ['/anciensok', 'Je connais toutes les lettres', () => { AN().k = AZ; K.save(); log('Tu connais les 26 signes.', '#7ee0a1'); }]});
  ACH.push({id: 'k2_anciens', name: 'Traducteur des ruines', what: 'lettres anciennes apprises', t: [5, 15, 26], title: 'Voix des anciens', get: () => (S.k2 && S.k2.anciens && S.k2.anciens.k || '').length});
  TUTO_EXTRA.push({t: '🗿 Les pierres des anciens', d: 'Cherche la grande pierre gravée sur chaque île principale : elle t’apprend une lettre par jour (/anciens). Tu peux aussi graver ton arme (/graver) et enterrer une capsule temporelle (/capsule).'});
})();
