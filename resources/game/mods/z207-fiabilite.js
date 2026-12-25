/* ===== Module 207 : fiabilité (liste 6, étape 8) —
   🐢 graphismes « Bas » pour les vieux ordinateurs : pas d’ombres, moins d’herbe, image moins fine, décor lointain dans la brume ;
   💬 erreurs du serveur en clair : un message simple dit ce qui se passe et quoi faire ;
   ☁️ sauvegarde affichée : un petit nuage à côté de l’heure montre si la partie est bien enregistrée. ===== */
(() => {
  'use strict';
  const low = () => GFX === 'bas';

  /* ================= 33. graphismes « Bas » ================= */
  const spr0 = renderer.setPixelRatio.bind(renderer);
  renderer.setPixelRatio = v => spr0(low() ? Math.min(v, 0.8) : v);
  function lowGrass() { /* l’herbe : un quart des touffes */
    if (!low() || !worldGroup) return;
    worldGroup.traverse(o => { if (o.isInstancedMesh && o.userData.herbe) o.count = Math.round(o.userData.herbe * 0.25); });
  }
  let farSet = null;
  function applyLow() {
    const on = low();
    if (sun.castShadow === on) sun.castShadow = !on; /* sans ombres : la carte graphique n’a plus à les dessiner */
    if (typeof playerBlob !== 'undefined' && on) playerBlob.visible = true; /* une petite ombre ronde sous le héros, presque gratuite */
    const far = on ? 240 : 600;
    if (farSet !== far) { farSet = far; camera.far = far; camera.updateProjectionMatrix(); }
    if (on && scene.fog && scene.fog.far > 200) { scene.fog.far = 200; scene.fog.near = Math.min(scene.fog.near, 110); }
  }
  const g0 = setGfx;
  setGfx = function (q) { const r = g0.apply(this, arguments); applyLow(); renderer.setPixelRatio(pxRatio()); resize(); setTimeout(lowGrass, 300); return r; };
  HOOK.world.push(() => { applyLow(); setTimeout(lowGrass, 300); setTimeout(lowGrass, 2500); });
  HOOK.start.push(() => { applyLow(); if (low()) { renderer.setPixelRatio(pxRatio()); resize(); } });
  let gt = 0;
  HOOK.tick.push(dt => { gt += dt; if (gt < 3) return; gt = 0; if (low()) { applyLow(); lowGrass(); } });

  /* ================= 35. erreurs du serveur en clair ================= */
  Object.assign(SRV_MSG, {
    'Server Error': __t('Le serveur a eu un problème. Réessaie dans un instant ; si ça recommence, préviens un admin.'),
    'Too Many Requests': SRV_MSG['Too Many Attempts.'],
    'Forbidden': __t('Tu n’as pas le droit de faire ça.'),
    'Page Expired': __t('La page est trop vieille : recharge-la.'),
    'Payload Too Large': __t('C’est trop gros à envoyer : essaie avec moins de choses à la fois.'),
    'The given data was invalid.': __t('Il manque quelque chose ou une case est mal remplie : vérifie et réessaie.'),
    'Bad Gateway': __t('Le serveur ne répond pas pour le moment. Réessaie dans une minute.'),
    'Gateway Timeout': __t('Le serveur met trop de temps à répondre. Réessaie dans une minute.'),
    'Unauthenticated.': __t('Ta connexion a expiré : reconnecte-toi (ta partie est gardée sur cet appareil).')
  });
  const BY_STATUS = {
    401: () => SRV_MSG['Unauthenticated.'], 403: () => SRV_MSG.Forbidden, 404: () => __t('Introuvable : ça n’existe plus.'), 413: () => SRV_MSG['Payload Too Large'],
    419: () => SRV_MSG['Page Expired'], 422: () => SRV_MSG['The given data was invalid.'], 429: () => SRV_MSG['Too Many Attempts.'],
    500: () => SRV_MSG['Server Error'], 502: () => SRV_MSG['Bad Gateway'], 503: () => SRV_MSG['Service Unavailable'], 504: () => SRV_MSG['Gateway Timeout']
  };
  const api0 = api;
  api = async function () {
    const r = await api0.apply(this, arguments);
    try {
      if (r && !r.ok && r.status) {
        const d = r.data && typeof r.data === 'object' ? r.data : (r.data = {});
        const hasMsg = typeof d.message === 'string' && d.message.trim();
        if (!hasMsg && !(d.errors && Object.keys(d.errors).length) && BY_STATUS[r.status]) d.message = BY_STATUS[r.status]();
        else if (!hasMsg && !BY_STATUS[r.status] && r.status >= 500) d.message = SRV_MSG['Server Error'];
      }
    } catch (e) { void e; }
    return r;
  };
  window.srvExplain207 = status => (BY_STATUS[status] ? BY_STATUS[status]() : '');

  /* ================= 36. sauvegarde affichée (z-index 4 : sous l’interface, sinon le nuage passe devant les menus ouverts) ================= */
  const cl = document.createElement('button');
  cl.id = 'save207'; cl.type = 'button';
  cl.style.cssText = 'position:fixed;z-index:4;display:none;width:28px;height:22px;padding:0;border:2px solid #1d2340;border-radius:11px;background:#fff;font-size:13px;line-height:18px;cursor:pointer;box-shadow:0 2px 0 #1d2340';
  const badge = document.createElement('span');
  badge.style.cssText = 'position:absolute;right:-2px;bottom:-3px;font-size:10px;font-weight:900;line-height:12px;min-width:12px;height:12px;border-radius:7px;color:#fff;text-align:center';
  cl.textContent = '☁️'; cl.appendChild(badge); document.body.appendChild(cl);
  const ago = s => (s < 60 ? __tt`il y a ${s} s` : __tt`il y a ${Math.round(s / 60)} min`);
  let dirtySince = 0;
  function saveState() {
    if (typeof SYNC === 'undefined') return 'ok';
    if (SYNC.busy) return 'busy';
    if (SYNC.error && SYNC.dirty) return 'bad';
    if (SYNC.dirty) { if (!dirtySince) dirtySince = Date.now(); return Date.now() - dirtySince > 90000 ? 'bad' : 'wait'; }
    dirtySince = 0; return 'ok';
  }
  function saveText(s) {
    const t = SYNC.lastOk ? ago(Math.max(0, Math.round((Date.now() - SYNC.lastOk) / 1000))) : '';
    if (s === 'ok') return __t('☁️ Partie bien sauvegardée sur ton compte') + (t ? ' (' + t + ')' : '');
    if (s === 'busy') return __t('☁️ Sauvegarde en cours…');
    if (s === 'wait') return __t('☁️ Tes derniers progrès partent dans quelques secondes');
    return __t('☁️ La sauvegarde n’arrive pas au serveur : ta partie reste gardée sur cet appareil, et elle partira dès que la connexion revient.') + (SYNC.error ? ' (' + srvMsg(String(SYNC.error)) + ')' : '');
  }
  function placeCloud() {
    const show = running && typeof online !== 'undefined' && online && account && !SPEC_ON && !VIEW_ONLY && !(S && S.save207 === 0);
    const c = document.getElementById('clock'), dot = document.getElementById('net196');
    if (!show || !c || c.offsetParent === null) { cl.style.display = 'none'; return; }
    const r = c.getBoundingClientRect(), dr = dot && dot.style.display !== 'none' ? dot.getBoundingClientRect() : null;
    const right = dr && dr.width ? dr.left - 4 : r.left - 4;
    let x = right - 28, y = r.top + r.height / 2 - 11;
    /* téléphone : si un bouton est déjà là (😀, tchat, 🎯, 💥…), le nuage passe sous le point, puis à gauche, puis sous l’heure ; 2.271 : aucun bouton n’est caché, même sur un iPhone SE */
    const busy = ['stats', 'bMenu', 'mini', 'confortWheel', 'bChat', 'net196'].map(id => document.getElementById(id)).concat([...document.querySelectorAll('#mbtns button')]).map(b => (b && b.style.display !== 'none' ? b.getBoundingClientRect() : null)).filter(q => q && q.width);
    const free = ([a, b]) => a >= 0 && !busy.some(q => a < q.right && a + 28 > q.left && b < q.bottom && b + 22 > q.top);
    const under = r.bottom + 5, spots = [[x, y], [(dr && dr.width ? dr.left : r.left) - 6, under], [x - 34, y], [x - 68, y]];
    for (const h of [under, under + 26, y]) for (let g = r.right - 32; g > r.left - 120; g -= 8) spots.push([g, h]); /* sinon : la première petite place libre sous l’heure */
    [x, y] = spots.find(free) || spots[1];
    cl.style.display = 'block'; cl.style.left = Math.round(x) + 'px'; cl.style.top = Math.round(y) + 'px';
    const s = saveState();
    cl.style.opacity = s === 'wait' ? '0.65' : '1';
    badge.textContent = s === 'ok' ? '✓' : s === 'bad' ? '!' : s === 'busy' ? '…' : '';
    badge.style.background = s === 'ok' ? '#2fb36b' : s === 'bad' ? '#e5484d' : s === 'busy' ? '#4f7cff' : 'transparent';
    badge.style.display = badge.textContent ? 'block' : 'none';
    cl.title = saveText(s); cl.setAttribute('aria-label', cl.title);
    if (s === 'bad' && last207 !== 'bad') toast(__t('☁️ La sauvegarde n’arrive pas au serveur : ta partie est gardée sur cet appareil'), '#ffd84a');
    if (s === 'ok' && last207 === 'bad') toast(__t('☁️ Partie de nouveau sauvegardée'), '#7ee081');
    last207 = s;
  }
  let last207 = 'ok';
  setInterval(placeCloud, 1000); addEventListener('resize', placeCloud);
  cl.addEventListener('click', ev => { ev.stopPropagation(); const s = saveState(); toast(saveText(s), s === 'bad' ? '#ffd84a' : '#7ee081'); if (s !== 'busy' && typeof syncNow === 'function') try { syncNow(); } catch (e) { void e; } });
  CMDS['/nuage'] = rest => { const a = norm(rest || ''); S.save207 = a === 'non' || a === 'off' ? 0 : a === 'oui' || a === 'on' ? 1 : S.save207 === 0 ? 1 : 0; persist(); placeCloud(); toast(S.save207 === 0 ? __t('☁️ Nuage de sauvegarde caché') : __t('☁️ Nuage de sauvegarde affiché à côté de l’heure'), '#7ee0a1'); };
  CMDS['/sauvegarde'] = () => { const s = saveState(); toast(saveText(s), s === 'bad' ? '#ffd84a' : '#7ee081'); if (typeof syncNow === 'function') try { syncNow(); } catch (e) { void e; } };

  HELP_EXTRA.push('<div class="item"><b>☁️ Sauvegarde affichée</b><small>Le petit nuage à gauche de l’heure montre ta sauvegarde : ✓ vert = bien enregistrée sur ton compte, … = en cours, ! rouge = elle n’arrive pas au serveur (ta partie reste gardée sur l’appareil et part dès le retour du réseau). Touche-le pour sauvegarder tout de suite. /nuage pour le cacher.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🐢 Graphismes « Bas »</b><small>Pour un vieil ordinateur ou un téléphone qui rame : pas d’ombres, moins d’herbe, image un peu moins fine et décor lointain dans la brume. Dans Compte → Graphismes, ou /graphismes bas.</small></div>');
  AIDE_EXTRA.push('☁️ /sauvegarde : savoir si ta partie est bien enregistrée, et l’envoyer tout de suite (/nuage pour cacher le nuage)');
  AIDE_EXTRA.push('🐢 /graphismes bas : le réglage le plus léger, pour les vieux ordinateurs');
  CMD_EXTRA.push(['Ma sauvegarde (/sauvegarde)', '/sauvegarde', false], ['Graphismes bas (vieux ordinateurs)', '/graphismes bas', false]);
})();
