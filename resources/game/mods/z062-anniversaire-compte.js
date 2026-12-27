/* Brouillon 62 : Anniversaire du compte (/anniversaire) — chaque année à la date de création du compte : un gâteau et un cadeau.
   Serveur : brouillons/serveur/062 (BirthdayController) : la date vient du compte, le cadeau ne se prend qu’une fois par an (7 jours pour le prendre).
   Sans compte : la date de la première partie avec ce module (S.b062.since), et le cadeau noté dans la sauvegarde. */
(() => {
  'use strict';
  const admin = () => { if (IS_ADMIN && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  const logged = () => !!(online && account);
  const DAY = 86400000, WINDOW = 7;
  const st = () => { S.b062 = Object.assign({since: 0, got: {}, n: 0}, S.b062 || {}); if (!S.b062.since) S.b062.since = srvNow(); return S.b062; };
  SAVE_MAPS.push('b062');
  const A = {d: null, cake: null, busy: false, test: false};
  const dstr = ms => { try { return new Date(ms).toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris'}); } catch (e) { return new Date(ms).toDateString(); } };
  const giftGold = years => Math.min(10, years) * 1000 + Math.max(1, Math.min(400, S.level || 1)) * 50;

  /* hors ligne : on calcule tout seul à partir de S.b062.since */
  function localView() {
    const s = st(), born = new Date(s.since), now = new Date(srvNow());
    for (const y of [now.getFullYear(), now.getFullYear() - 1]) {
      if (y <= born.getFullYear()) continue;
      let d = born.getDate(); if (born.getMonth() === 1 && d === 29 && new Date(y, 1, 29).getMonth() !== 1) d = 28;
      const at = new Date(y, born.getMonth(), d).getTime(), diff = (now.getTime() - at) / DAY;
      if (diff >= 0 && diff < WINDOW) { const years = y - born.getFullYear(); return {created_at: s.since, birthday: true, years, claimed: !!s.got[y], gold: giftGold(years), cur_year: y, local: true}; }
    }
    let ny = Math.max(now.getFullYear(), born.getFullYear() + 1), na = new Date(ny, born.getMonth(), born.getDate()).getTime();
    if (na <= now.getTime()) { ny++; na = new Date(ny, born.getMonth(), born.getDate()).getTime(); }
    return {created_at: s.since, birthday: false, years: 0, claimed: false, gold: 0, next_at: na, next_years: ny - born.getFullYear(), local: true};
  }
  function load() {
    if (!logged()) { setData(localView()); return; }
    api('GET', '/anniversaire').then(r => { setData(r.ok && r.data && isFinite(+new Date(r.data.created_at || NaN)) ? r.data : {err: true}); }).catch(() => setData(localView()));
  }
  function setData(d) {
    A.d = d;
    if (d && d.birthday && !d.claimed) { placeCake(); if (!A.told) { A.told = true; toast(`🎂 Joyeux anniversaire ! Ton compte a ${d.years} an${d.years > 1 ? 's' : ''}. Un gâteau t’attend à côté de toi !`, '#ffc933'); sfx('level', 0.3); } }
    if (panelOpen === 'b062') renderPanel();
  }

  /* le gâteau : 2 étages, des bougies (une par année, 10 au plus) et un cadeau à côté */
  function placeCake() {
    if (A.cake && A.cake.g.parent) return;
    if (!W || W.arena || voyage) return;
    const n = Math.max(1, Math.min(10, (A.d && A.d.years) || 1)), x = player.pos.x + Math.sin(player.rot) * 2.5, z = player.pos.z + Math.cos(player.rot) * 2.5;
    const g = new THREE.Group(); g.position.set(x, hAt(x, z), z);
    const t1 = CYL(0.7, 0.7, 0.45, 0xf5c99b, 20); t1.position.y = 0.23; g.add(t1);
    const c1 = CYL(0.72, 0.72, 0.08, 0xff7fb0, 20); c1.position.y = 0.47; g.add(c1);
    const t2 = CYL(0.48, 0.48, 0.35, 0xfff7d6, 20); t2.position.y = 0.68; g.add(t2);
    const flames = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, cx = Math.cos(a) * 0.32, cz = Math.sin(a) * 0.32;
      const cd = CYL(0.03, 0.03, 0.22, [0x7fd0ff, 0xffc933, 0x7ee0a1, 0xb48cff][i % 4], 5); cd.position.set(cx, 0.97, cz); g.add(cd);
      const f = glowSprite(0xffb347, 0.35); f.position.set(cx, 1.14, cz); g.add(f); flames.push(f);
    }
    const box = B(0.5, 0.5, 0.5, 0x2f5fa8); box.position.set(1.1, 0.25, 0); g.add(box);
    const rib = B(0.52, 0.52, 0.1, 0xffc933); rib.position.set(1.1, 0.25, 0); g.add(rib);
    worldGroup.add(g);
    animated.push(t => flames.forEach((f, i) => f.scale.setScalar(0.3 + Math.sin(t * 12 + i) * 0.06)));
    const it = {pos: new THREE.Vector3(x, 0, z), r: 2.4, label: '🎂 Souffler les bougies et ouvrir le cadeau (touche E)', action: blow};
    interactables.push(it);
    A.cake = {g, it, flames};
  }
  function removeCake() {
    const c = A.cake; A.cake = null; if (!c) return;
    c.flames.forEach(f => { f.visible = false; });
    sparks(c.g.position.clone().setY(1.2), 0xffc933, 30, 2);
    setTimeout(() => { if (c.g.parent) c.g.parent.remove(c.g); }, 1500);
    const i = interactables.indexOf(c.it); if (i >= 0) interactables.splice(i, 1);
  }
  function give(years, gold) {
    S.gold += gold; S.inv.potion = (S.inv.potion || 0) + 5; S.inv.mpotion = (S.inv.mpotion || 0) + 5;
    st().n++; persist(); refreshHud(true); renderHotbar(); sfx('chest', 0.3); camShake = Math.max(camShake, 0.2);
    toast(`🎁 Cadeau d’anniversaire : +${fmt(gold)} $, 5 potions de vie et 5 potions de mana !`, '#ffc933');
    log(`🎂 Joyeux anniversaire ! ${years} an${years > 1 ? 's' : ''} d’aventures sur Arcane Island.`, '#ffc933');
  }
  function blow() {
    const d = A.d; if (!d || A.busy) return;
    if (A.test) { A.test = false; removeCake(); give(Math.max(1, d.years), giftGold(Math.max(1, d.years))); return; }
    if (!d.birthday || d.claimed) { removeCake(); return; }
    if (d.local) { st().got[d.cur_year] = 1; d.claimed = true; removeCake(); give(d.years, d.gold); return; }
    A.busy = true;
    api('POST', '/anniversaire/claim').then(r => {
      if (r.ok) { removeCake(); give(r.data.years || d.years, r.data.gold || d.gold); A.d = r.data; }
      else { toast(apiError(r.data) || 'Oups', '#ff9a8b'); if (r.data && r.data.created_at) A.d = r.data; removeCake(); }
    }).catch(() => toast('Pas de connexion au serveur : réessaie dans un moment', '#ff9a8b')).finally(() => { A.busy = false; if (panelOpen === 'b062') renderPanel(); });
  }

  PANELS.b062 = {
    title: () => '🎂 Anniversaire du compte',
    html: () => {
      const d = A.d; if (!d) return item('Chargement…', 'Un instant.'); if (d.err) return window.K2.panne('b062_re');
      let h = item(logged() ? '📅 Ton compte est né le' : '📅 Ta première partie avec cette nouveauté', dstr(d.created_at));
      if (d.birthday && !d.claimed) h += `<div class="item" style="background:#fff7d6"><b>🎉 C’est ton anniversaire ! (${d.years} an${d.years > 1 ? 's' : ''})</b><small>Un gâteau t’attend : souffle les bougies pour gagner ${fmt(d.gold)} $ et 10 potions.</small><div class="row">${btn('b062_cake', '🎂 Faire venir le gâteau ici', '', 'green')}</div></div>`;
      else if (d.birthday) h += item('🎂 Bougies soufflées', 'Tu as déjà ouvert ton cadeau cette année. Rendez-vous l’an prochain !');
      else if (d.next_at) { const days = Math.max(0, Math.ceil((d.next_at - srvNow()) / DAY)); h += item(`⏳ Prochain anniversaire : ${dstr(d.next_at)}`, `Dans ${days} jour${days > 1 ? 's' : ''} : ton compte aura ${d.next_years} an${d.next_years > 1 ? 's' : ''}.`); }
      if (!logged()) h += item('Astuce', 'Avec un compte en ligne, la date est celle de la création de ton compte, et elle te suit sur tous tes appareils.');
      return h;
    }
  };
  ACTS.b062_re = () => { A.d = null; renderPanel(); load(); };
  ACTS.b062_cake = () => { if (A.cake) removeCake(); placeCake(); closePanel(); };
  CMDS['/anniversaire'] = () => { openPanel('b062'); load(); };
  CMDS['/anniversairetest'] = () => {
    if (!admin()) return;
    A.test = true; A.d = Object.assign({}, A.d || localView(), {years: Math.max(1, (A.d && A.d.years) || 1)}); if (A.cake) removeCake(); placeCake();
    log('Admin : gâteau de test posé devant toi (le cadeau n’est pas noté sur le serveur).', '#c9bfff');
  };
  HOOK.start.push(() => { A.d = null; A.cake = null; A.told = false; st(); setTimeout(load, 6000); });
  HOOK.world.push(() => { A.cake = null; if (A.d && A.d.birthday && !A.d.claimed) setTimeout(placeCake, 1500); });

  ACT_INFO['/anniversaire'] = ['joueurs', '🎂 Anniversaire du compte', 'Chaque année, le jour où ton compte est né, un gâteau apparaît : souffle les bougies pour ouvrir ton cadeau.'];
  HELP_EXTRA.push('<div class="item"><b>🎂 Anniversaire du compte</b><small>Chaque année, à la date de création de ton compte, un gâteau apparaît à côté de toi. Approche-toi et appuie sur E pour souffler les bougies : de l’argent et des potions ! Tu as 7 jours pour le prendre. /anniversaire pour voir la date.</small></div>');
  AIDE_EXTRA.push('🎂 Anniversaire du compte (/anniversaire) : un gâteau et un cadeau chaque année à la date de ton compte');
  ACTIVITIES.push(['🎂 Anniversaire', '/anniversaire']);
  CMD_EXTRA.push(['Anniversaire du compte', '/anniversaire', false], ['Test : gâteau d’anniversaire', '/anniversairetest', true]);
})();
