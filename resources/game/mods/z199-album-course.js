/* ===== Module 199 (liste 5, 2.263) :
   📸 Mon album (/monalbum) : le jeu prend tout seul une photo des grands moments (boss battu, quête spéciale finie, tous les 10 niveaux),
      gardée sur l’appareil (30 photos au plus), à revoir et à télécharger ;
   ⏱️ Course du jour (/coursedujour) : bats le plus de monstres en 3 minutes, et regarde ta place dans le classement de tous les joueurs ===== */
(() => {
  'use strict';

  const btn = (act, txt, extra, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };

  /* ======================= 📸 album ======================= */
  const KEY = 'album199', MAXN = 30;
  const list = () => { try { const l = JSON.parse(lsGet(KEY, '[]')); return Array.isArray(l) ? l.filter(p => p && typeof p.img === 'string') : []; } catch (e) { return []; } };
  /* trop plein (le navigateur garde peu de place) : on enlève les plus vieilles photos jusqu’à ce que ça rentre */
  const keep = l => { l = l.slice(-MAXN); while (l.length && !lsSet(KEY, JSON.stringify(l))) l.shift(); return l; };
  const autoOn = () => lsGet('album199_auto', '1') !== '0';
  let want = null; /* le texte de la photo à prendre à la prochaine image */
  function shoot(txt) {
    depPhoto();
    const src = renderer.domElement; if (!src.width || !src.height) return;
    const w = 360, h = Math.round(src.height * w / src.width), c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.drawImage(src, 0, 0, w, h);
    x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, h - 22, w, 22); x.fillStyle = '#fff'; x.font = /*fr*/'700 13px system-ui,sans-serif'; x.fillText(txt.slice(0, 48), 8, h - 7);
    const img = c.toDataURL('image/jpeg', 0.62);
    if (!img.startsWith('data:image/jpeg')) return;
    const l = list(); l.push({t: Date.now(), txt, img, w: typeof worldId !== 'undefined' && WORLDS[worldId] ? WORLDS[worldId].name : ''}); keep(l);
    toast(__t('📸 Grand moment gardé dans ton album (/monalbum)'), '#c9bfff');
  }
  /* la photo est prise juste après que le jeu a dessiné l’image (sinon elle serait noire) */
  {
    const r0 = renderer.render;
    renderer.render = function () {
      const out = r0.apply(this, arguments);
      if (want && !voyage && this.getRenderTarget() === null) { const t = want; want = null; try { shoot(t); } catch (e) { void e; } }
      return out;
    };
  }
  function moment(txt, delay) {
    if (!autoOn() || !running || SPEC_ON) return;
    setTimeout(() => { if (running && !panelOpen) want = txt; }, delay == null ? 700 : delay);
  }
  window.moment199 = moment;
  /* les grands moments */
  HOOK.kill.push(e => { try { if (e && (e.def.boss || e.sboss)) moment('🏆 ' + __tt`Boss vaincu : ${e.def.name}`); } catch (er) { void er; } });
  let lastLvl = null, doneN = null;
  HOOK.tick.push(() => {
    if (!running || !S || (frame % 30)) return;
    const L = S.level || 1;
    if (lastLvl != null && L > lastLvl && Math.floor(L / 10) > Math.floor(lastLvl / 10)) moment('⭐ ' + __tt`Niveau ${Math.floor(L / 10) * 10} atteint !`, 900);
    lastLvl = L;
    const d = Object.keys(QUESTS).filter(id => S.done && S.done[id]);
    if (doneN != null && d.length > doneN.length) { const q = d.find(id => !doneN.includes(id)); if (q) moment('📜 ' + __tt`Quête finie : ${QUESTS[q].name}`, 900); }
    doneN = d;
  });
  HOOK.start.push(() => { lastLvl = null; doneN = null; });

  const AL = {big: null};
  PANELS.album199 = {title: () => __t('📸 Mon album'), html: () => {
    const l = list().slice().reverse(), auto = autoOn();
    let h = `<small>${__t('Le jeu prend tout seul une photo de tes grands moments : boss vaincu, quête spéciale finie, tous les 10 niveaux. Les photos restent sur cet appareil (30 au plus).')}</small>`
      + `<div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0">${btn('album199auto', `${auto ? '✅' : '⬜'} ${__t('Photos automatiques')}`, ` aria-pressed="${auto}"`, auto ? 'green' : 'alt')}${btn('album199now', __t('📷 Prendre une photo maintenant'), '', 'alt')}</div>`;
    if (AL.big != null) {
      const p = l.find(x => x.t === AL.big);
      if (p) return h + `<div class="item" style="gap:6px"><img src="${p.img}" alt="${esc(p.txt)}" style="width:100%;border-radius:10px;border:3px solid var(--ink)"><b>${esc(p.txt)}</b><small>${new Date(p.t).toLocaleString()}${p.w ? ' · ' + esc(p.w) : ''}</small>`
        + `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('album199dl', __t('⬇️ Télécharger'), ` data-t="${p.t}"`, 'green')}${btn('album199del', __t('🗑️ Supprimer'), ` data-t="${p.t}"`, 'red')}${btn('album199back', __t('↩️ Toutes les photos'), '', 'alt')}</div></div>`;
      AL.big = null;
    }
    if (!l.length) return h + `<div class="item"><b>${__t('Pas encore de photo')}</b><small>${__t('Bats un boss ou finis une quête spéciale : la photo arrive toute seule !')}</small></div>`;
    return h + `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px">${l.map(p => `<button class="btn alt" data-act="album199big" data-t="${p.t}" style="padding:4px;display:flex;flex-direction:column;gap:3px;height:auto"><img src="${p.img}" alt="" style="width:100%;border-radius:8px"><small style="font-weight:700;white-space:normal">${esc(p.txt)}</small><small style="opacity:.7">${new Date(p.t).toLocaleDateString()}</small></button>`).join('')}</div>`;
  }};
  ACTS.album199big = b => { AL.big = +b.dataset.t; renderPanel(); };
  ACTS.album199back = () => { AL.big = null; renderPanel(); };
  ACTS.album199auto = () => { lsSet('album199_auto', autoOn() ? '0' : '1'); renderPanel(); };
  ACTS.album199now = () => { closePanel(); setTimeout(() => { want = '📷 ' + (WORLDS[worldId] ? WORLDS[worldId].name : __t('Photo')); }, 400); };
  ACTS.album199del = b => { keep(list().filter(p => p.t !== +b.dataset.t)); AL.big = null; renderPanel(); };
  ACTS.album199dl = b => { const p = list().find(x => x.t === +b.dataset.t); if (!p) return; const a = document.createElement('a'); a.href = p.img; a.download = 'arcane-island-' + p.t + '.jpg'; document.body.appendChild(a); a.click(); a.remove(); };
  CMDS['/monalbum'] = () => { AL.big = null; openPanel('album199'); };
  CMDS['/moments'] = CMDS['/monalbum'];

  /* ======================= ⏱️ course du jour ======================= */
  const R = {on: false, end: 0, n: 0, data: null, busy: false, last: null};
  const hud = () => {
    let el = document.getElementById('run199');
    if (!R.on) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'run199'; el.setAttribute('role', 'status'); el.style.cssText = (IS_TOUCH ? 'left:10px;top:calc(112px + env(safe-area-inset-top));' : 'left:14px;top:258px;') + 'position:fixed;z-index:30;background:#1d2340;color:#fff;border:3px solid #ffd84a;border-radius:14px;padding:4px 14px;font-weight:800;font-size:16px;pointer-events:none'; document.body.appendChild(el); }
    const s = Math.max(0, Math.ceil((R.end - Date.now()) / 1000));
    el.textContent = `⏱️ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · ⚔️ ${R.n} ${__t('monstres')}`;
  };
  const load = () => api('GET', '/course-du-jour').then(r => { R.data = r && r.ok ? r.data : {err: true}; if (panelOpen === 'run199') renderPanel(); }).catch(() => { R.data = {err: true}; });
  /* compte seulement les monstres de ton niveau (10 niveaux de moins au plus) : la course est juste pour tout le monde */
  HOOK.kill.push(e => { if (!R.on || !e || e.tame) return; const lv = e.level || 1; if (lv >= (S.level || 1) - 10) { R.n++; hud(); } });
  setInterval(() => { if (!R.on) return; hud(); if (Date.now() >= R.end) finish(); }, 250);
  async function finish() {
    R.on = false; hud();
    const score = R.n; R.busy = true;
    const r = await api('POST', '/course-du-jour/arrivee', {score}).catch(() => null); R.busy = false;
    if (r && r.ok) {
      R.data = r.data; R.last = {score, record: r.data.record};
      toast(r.data.record ? __tt`⏱️ Nouveau record : ${score} monstres ! Place n° ${r.data.me.rank}` : __tt`⏱️ Fini : ${score} monstres (ton record : ${r.data.me.best})`, '#ffd84a');
      sfx(r.data.record ? 'win' : 'level'); moment('⏱️ ' + __tt`Course du jour : ${score} monstres`, 300);
      openPanel('run199');
    } else toast(r && r.data && r.data.message ? r.data.message : __t('La course n’a pas pu être envoyée'), '#ff9a8b');
  }
  PANELS.run199 = {title: () => __t('⏱️ Course du jour'), html: () => {
    if (!(online && account)) return `<div class="item"><b>${__t('Il faut un compte')}</b><small>${__t('Crée un compte pour être dans le classement.')}</small></div>`;
    if (!R.data) { load(); return `<small>${__t('Chargement…')}</small>`; }
    if (R.data.err) return `<div class="item"><b>${__t('Le classement ne répond pas')}</b>${btn('run199reload', __t('🔄 Réessayer'), '', 'alt')}</div>`;
    const d = R.data;
    let h = `<div class="item" style="gap:4px"><b>${__t('Bats le plus de monstres possible en 3 minutes !')}</b><small>${__t('Seuls les monstres de ton niveau comptent (10 niveaux de moins au plus) : va sur une île de ton niveau. Chaque jour, un nouveau classement.')}</small>`
      + (R.last ? `<small><b>${R.last.record ? '🎉 ' + __t('Nouveau record !') : __t('Dernière course :')} ${fmt(R.last.score)}</b></small>` : '')
      + `<small>${__t('Ton record du jour :')} <b>${fmt(d.me.best)}</b>${d.me.rank ? ' · ' + __tt`place n° ${d.me.rank} sur ${d.players}` : ''} · ${__tt`courses restantes : ${d.runs_left}`}</small>`
      + `<div class="row" style="gap:6px;flex-wrap:wrap">${R.on ? `<b>${__t('Course en cours…')}</b>` : btn('run199go', __t('▶️ Commencer (3 minutes)'), d.runs_left > 0 ? '' : ' disabled', 'green')}</div></div>`;
    h += `<div class="item"><b>🏆 ${__t('Classement du jour')}</b>` + (d.top.length ? d.top.map((r, i) => `<div class="row" style="justify-content:space-between;padding:3px 0;border-top:1px dashed #d8d2f0${r.pseudo === account ? ';background:#efeaff' : ''}"><span>${['🥇', '🥈', '🥉'][i] || (i + 1) + '.'} ${esc(r.pseudo)}</span><b>${fmt(r.best)}</b></div>`).join('') : `<small>${__t('Personne encore aujourd’hui : sois le premier !')}</small>`) + '</div>';
    return h;
  }};
  ACTS.run199reload = () => { R.data = null; renderPanel(); };
  ACTS.run199go = async () => {
    if (R.on || R.busy) return;
    R.busy = true; const r = await api('POST', '/course-du-jour/depart').catch(() => null); R.busy = false;
    if (!r || !r.ok) { toast(r && r.data && r.data.message ? r.data.message : __t('La course n’a pas pu commencer'), '#ff9a8b'); return; }
    R.on = true; R.n = 0; R.end = Date.now() + (r.data.seconds || 180) * 1000; R.last = null;
    closePanel(); hud(); sfx('mgstart'); toast(__t('⏱️ C’est parti : 3 minutes pour battre le plus de monstres !'), '#ffd84a');
  };
  CMDS['/coursedujour'] = () => { R.data = null; openPanel('run199'); };

  if (typeof ACTIVITIES !== 'undefined') ACTIVITIES.push([__t('⏱️ Course du jour'), '/coursedujour'], [__t('📸 Mon album'), '/monalbum']);
  HELP_EXTRA.push(`<div class="item"><b>📸 ${__t('Mon album et ⏱️ Course du jour')}</b><small>${__t('Mon album (/monalbum) : le jeu photographie tout seul tes grands moments (boss vaincu, quête spéciale finie, tous les 10 niveaux). Course du jour (/coursedujour) : bats le plus de monstres de ton niveau en 3 minutes et regarde ta place dans le classement de tous les joueurs. Nouveau classement chaque jour.')}</small></div>`);
  AIDE_EXTRA.push(__t('📸 Mon album (/monalbum) : les photos de tes grands moments'), __t('⏱️ Course du jour (/coursedujour) : le plus de monstres en 3 minutes, avec un classement'));
  ACT_INFO['/monalbum'] = ['collection', __t('📸 Mon album'), __t('Les photos prises toutes seules pendant tes grands moments : boss vaincu, quête finie, tous les 10 niveaux.')];
  ACT_INFO['/coursedujour'] = ['combat', __t('⏱️ Course du jour'), __t('Bats le plus de monstres de ton niveau en 3 minutes. Un classement de tous les joueurs, nouveau chaque jour.')];
  CMD_EXTRA.push([__t('Mon album de photos'), '/monalbum', false], [__t('Course du jour (3 minutes)'), '/coursedujour', false]);
})();
