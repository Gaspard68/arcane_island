/* ===== Module 116 : 🐴 Montures en plus (2.206)
   1. trier l'écurie · 2. surnom (au-dessus de la monture) · 4. recherche dans l'écurie · 5. arbre de famille des bébés
   6. bébé arc-en-ciel 🌈 (1 % à l'élevage) · 10. montures qui nagent 🌊 · 12. album des espèces ===== */
(() => {
  'use strict';
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  const item = (t, s) => `<div class="item"><b>${t}</b><small>${s}</small></div>`;
  let Q = '', famOpen = null;

  /* ---------- 10. montures qui nagent ---------- */
  const SWIM_SHAPES = ['fish', 'jelly', 'octo', 'ray'];
  const swimmer = type => { const d = MOUNTS[type]; if (!d) return false; if (d.swim != null) return d.swim;
    const e = ENEMIES[type], hy = d.hybrid; let s = !!(e && SWIM_SHAPES.includes(e.shape));
    if (!s && !hy) { try { const w = WORLDS[mountHome(type)]; s = !!(w && w.uni === 'abyssal'); } catch (er) { void er; } }
    if (!s && hy) s = swimmer(hy[0]); // un hybride nage si sa forme vient d'un nageur
    d.swim = s; if (s && d.perk && !/🌊/.test(d.perk)) d.perk += ' · 🌊 Nage : rapide dans l’eau profonde'; return s; };
  window.mountSwims = swimmer;
  const ridingSwimmer = () => !!(S && player.riding && mountObj && swimmer(mountObj.type));
  HOOK.speed.push(() => ridingSwimmer() && player.swim ? 1.6 : 1);
  HOOK.start.push(() => { Object.keys(MOUNTS).forEach(swimmer); });

  /* ---------- 6. arc-en-ciel + 2. surnom au-dessus de la monture ---------- */
  let nickL = null, nickFor = null;
  HOOK.tick.push(() => {
    if (!S) return;
    if (ridingSwimmer() && player.swim && !player.soar) { const want = -0.75; if ((player.jy || 0) < want) { player.jy = want; player.vy = Math.max(0, player.vy || 0); } }
    const m = player.riding && mountObj ? findMount(S.selMount) : null;
    if (m && m.rb && mountObj.g) { const g = mountObj.g;
      if (!g.userData.rbMats) { g.userData.rbMats = []; g.traverse(o => { if (o.isMesh && o.material && o.material.color) { o.material = o.material.clone(); g.userData.rbMats.push(o.material); } }); }
      const h = (time * 0.12) % 1; g.userData.rbMats.forEach((mt, i) => mt.color.setHSL((h + i * 0.07) % 1, 0.8, 0.58)); }
    const key = m && m.nick && mountObj ? m.uid + ':' + m.nick + ':' + mountObj.g.uuid : null;
    if (key !== nickFor || (nickL && !labels.includes(nickL))) { if (nickL) { nickL.el.remove(); const i = labels.indexOf(nickL); if (i >= 0) labels.splice(i, 1); nickL = null; } nickFor = key; /* aussi après un changement d'île (les noms sont effacés) */
      if (key) nickL = addLabel(mountObj.g, 2.2, '', 'tame'), nickL.el.textContent = '🐴 ' + m.nick; }
  });

  /* ---------- écurie : trier, chercher, surnom, famille ---------- */
  const typeName = t => (MOUNTS[t] || ENEMIES[t] || {}).name || t;
  function famHtml(f, depth) {
    if (!f) return '';
    const one = (p, k) => p ? `<li>${k} : <b>${esc(typeName(p.type))}</b>${p.nick ? ' « ' + esc(p.nick) + ' »' : ''}${p.gold ? ' ✨' : ''}${p.fam && depth < 2 ? '<ul>' + famHtml(p.fam, depth + 1) + '</ul>' : ''}</li>` : '';
    return one(f.a, depth ? 'Parent 1 du parent' : 'Parent 1') + one(f.b, depth ? 'Parent 2 du parent' : 'Parent 2');
  }
  window.stableExtraHtml = sm => {
    let h = '';
    if (sm) {
      h += `<div class="item"><b>✏️ Surnom</b><small>Il s’affiche à côté de son nom et au-dessus d’elle quand tu la montes.</small><div class="row" style="gap:6px;flex-wrap:wrap"><input id="mNick" maxlength="16" value="${esc(sm.nick || '')}" placeholder="Ex. : Éclair" style="flex:1;min-width:120px">${btn('m116nick', 'Donner ce surnom', ` data-u="${sm.uid}"`, 'green')}${sm.nick ? btn('m116nick', 'Enlever', ` data-u="${sm.uid}" data-clear="1"`, 'alt') : ''}</div></div>`;
      if (sm.fam) h += `<div class="item"><b>🌳 Arbre de famille</b>${famOpen === sm.uid ? `<ul style="margin:4px 0 0 0;padding-left:18px;font-size:13px">${famHtml(sm.fam, 0)}</ul>${btn('m116fam', 'Cacher', ` data-u="${sm.uid}"`, 'alt')}` : btn('m116fam', 'Voir ses parents et grands-parents', ` data-u="${sm.uid}"`, 'alt')}</div>`;
    }
    h += `<div class="item"><b>🔎 Trier et chercher</b><input id="m116q" value="${esc(Q)}" placeholder="Chercher une monture (nom, surnom, doré…)" style="width:100%;box-sizing:border-box"><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${[['niv', 'Par niveau'], ['nom', 'Par nom'], ['monde', 'Par monde'], ['dore', 'Dorées d’abord']].map(([k, t]) => btn('m116sort', t, ` data-k="${k}"`, 'alt')).join('')}${btn('cmd', '📖 Album des espèces', ' data-cmd="/albummontures"', 'violet')}</div></div>`;
    return h;
  };
  const filt = () => { const q = norm(Q || ''); document.querySelectorAll('#panelBody .mslot.full[data-uid]').forEach(s => { const m = findMount(+s.dataset.uid); const txt = m ? norm(mountNm(m) + ' ' + (m.nick || '')) : ''; s.style.opacity = !q || txt.includes(q) ? '' : '.25'; }); };
  document.addEventListener('input', e => { if (e.target && e.target.id === 'm116q') { Q = e.target.value; filt(); } });
  HOOK.tick.push(() => { if (panelOpen === 'stable' && Q) { const s = document.querySelector('#panelBody .mslot.full[data-uid]'); if (s && s.style.opacity === '' && !s.dataset.f116) { s.dataset.f116 = 1; filt(); } } });
  ACTS.m116sort = b => {
    const k = b.dataset.k, n = boxCount(), list = []; for (let i = 0; i < n; i++) list.push(...S.boxes[i]);
    const nm = m => norm(mountNm(m)), w = m => { try { return mountHome(baseType(m.type)); } catch (e) { return ''; } };
    const cmp = {niv: (a, c) => mountNiv(c) - mountNiv(a) || nm(a).localeCompare(nm(c)), nom: (a, c) => nm(a).localeCompare(nm(c)), monde: (a, c) => String(w(a)).localeCompare(String(w(c))) || nm(a).localeCompare(nm(c)), dore: (a, c) => (!!c.gold - !!a.gold) || (!!c.nuit - !!a.nuit) || nm(a).localeCompare(nm(c))}[k];
    if (!cmp) return; list.sort(cmp);
    for (let i = 0; i < n; i++) S.boxes[i] = list.slice(i * 6, i * 6 + 6);
    persist(); toast('📦 Écurie rangée', '#7ee0a1'); renderPanel();
  };
  const baseType = t => { const d = MOUNTS[t]; return d && d.hybrid ? d.hybrid[0] : t; };
  ACTS.m116nick = b => { const m = findMount(+b.dataset.u); if (!m) return; const v = b.dataset.clear ? '' : String(($('#mNick') || {}).value || '').replace(/[<>&"'`]/g, '').trim().slice(0, 16);
    if (v) m.nick = v; else delete m.nick; persist(); toast(v ? `✏️ Elle s’appelle maintenant « ${v} »` : 'Surnom enlevé', '#7ee0a1'); renderPanel(); };
  ACTS.m116fam = b => { const u = +b.dataset.u; famOpen = famOpen === u ? null : u; renderPanel(); };

  /* ---------- 5 et 6 : à la naissance d'un bébé ---------- */
  window.babyFamily = (baby, a, b) => {
    const snap = m => m ? {type: m.type, nick: m.nick || undefined, gold: m.gold ? 1 : undefined, fam: m.fam ? {a: m.fam.a && {type: m.fam.a.type, nick: m.fam.a.nick, gold: m.fam.a.gold}, b: m.fam.b && {type: m.fam.b.type, nick: m.fam.b.nick, gold: m.fam.b.gold}} : undefined} : null;
    baby.fam = {a: snap(a), b: snap(b)};
    if (Math.random() < 0.01) { baby.rb = 1; toast('🌈 INCROYABLE : un bébé arc-en-ciel ! Il change de couleur tout le temps.', '#ffc933'); }
  };

  /* ---------- 12. album des espèces ---------- */
  PANELS.album116 = {
    title: () => '📖 Album des montures',
    html: () => {
      const have = {}; [].concat(...(S.boxes || []), S.sanct || [], S.chestMounts || []).forEach(m => { if (m && m.type) have[m.type] = (have[m.type] || 0) + 1; });
      const all = Object.keys(ENEMIES).filter(k => MOUNTS[k] && !/^hyb_/.test(k));
      const got = all.filter(k => have[k]).length, hyb = Object.keys(have).filter(k => /^hyb_/.test(k));
      let h = item(`${got} / ${all.length} espèces trouvées`, 'Chaque monstre que tu apprivoises remplit une case. Les espèces 🌊 nagent, les ❔ te manquent encore : touche-les pour savoir où les trouver.');
      const byW = {}; all.forEach(k => { let w = 'autre'; try { w = mountHome(k); } catch (e) { void e; } (byW[w] = byW[w] || []).push(k); });
      /* liste 8 : une partie qui s'ouvre par univers (celui où tu es est ouvert), avec la photo de chaque espèce */
      const cell = k => `<${have[k] ? 'span' : /*fr*/'button class="no" data-act="ou226" data-k="mob:' + k + '"'} style="background:${have[k] ? '#d8f5e0' : '#eee'}">${K2.monPic(k)}${have[k] ? '✅ ' : '❔ '}${esc(MOUNTS[k].name)}${have[k] > 1 ? ' ×' + have[k] : ''}${swimmer(k) ? ' 🌊' : ''}</${have[k] ? 'span' : 'button'}>`;
      const byU = {}; Object.keys(byW).forEach(w => { const u = (WORLDS[w] || {}).uni || 'origine'; (byU[u] = byU[u] || []).push(w); });
      const here = byU[W && W.uni] ? W.uni : 'origine';
      Object.entries(byU).sort((a, b) => (b[0] === here) - (a[0] === here)).forEach(([u, ws]) => {
        const ks = [].concat(...ws.map(w => byW[w])), n = ks.filter(k => have[k]).length;
        h += K2.fold('album116:' + u, `${n === ks.length ? '✅ ' : ''}${esc((UNIVERSES[u] || {}).name || u)} · ${n} / ${ks.length}`, ws.map(w => `<small><b>${esc((WORLDS[w] || {}).name || w)}</b></small><div class="mg225" style="margin:4px 0 8px">${byW[w].map(cell).join('')}</div>`).join(''), u === here);
      });
      if (hyb.length) h += item(`🧬 Espèces créées par élevage : ${hyb.length}`, hyb.map(k => esc(typeName(k))).join(' · '));
      return h + btn('cmd', '← Écurie', ' data-cmd="/ecurie"', 'alt');
    }
  };
  CMDS['/albummontures'] = () => openPanel('album116');
  CMDS['/album_montures'] = CMDS['/albummontures'];
})();
