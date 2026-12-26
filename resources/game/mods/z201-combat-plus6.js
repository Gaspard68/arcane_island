/* ===== Module 201 : résumé après un boss, soins et mana en couleur, danger des îles et monstres qui manquent (liste 6, étape 2) ===== */
(() => {
  'use strict';
  const now = () => performance.now() / 1000;

  /* ---------- 7. Résumé après un boss ---------- */
  SAVE_MAPS.push('boss201');
  const BS = () => { if (!S.boss201 || typeof S.boss201 !== 'object' || Array.isArray(S.boss201)) S.boss201 = {}; return S.boss201; };
  let rec = null, last = [];
  const isBoss = e => !!(e && e.def && (e.def.boss || e.sboss));
  const he0 = hitEnemy;
  hitEnemy = function (e) {
    const hp0 = e ? e.hp : 0;
    const r = he0.apply(this, arguments);
    try {
      if (isBoss(e)) {
        if (!rec || rec.e !== e) rec = {e, k: e.kind, name: e.def.name, t0: now(), dealt: 0, best: 0, taken: 0, pots: 0, hits: 0, world: worldId};
        const d = Math.max(0, hp0 - Math.max(0, e.hp)); rec.dealt += d; rec.hits++; if (d > rec.best) rec.best = d;
      }
    } catch (er) { void er; }
    return r;
  };
  const hp0f = hurtPlayer;
  hurtPlayer = function () { const h = S ? S.hp : 0; const r = hp0f.apply(this, arguments); try { if (rec && S) rec.taken += Math.max(0, h - Math.max(0, S.hp)); } catch (er) { void er; } return r; };
  const up0 = usePotion;
  usePotion = function () { const n = S && S.inv ? S.inv.potion || 0 : 0; const r = up0.apply(this, arguments); try { if (rec && S && (S.inv.potion || 0) < n) rec.pots++; } catch (er) { void er; } return r; };
  HOOK.world.push(() => { rec = null; });
  const secs = s => { s = Math.max(1, Math.round(s)); return s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`; };
  function cardHtml(o, compact) {
    const p = o.prev;
    const cmp = (a, b, lower) => { if (b == null) return ''; const better = lower ? a < b : a > b, same = Math.round(a) === Math.round(b); return same ? '' : ` <span style="color:${better ? '#2f9a5a' : '#c22a3a'}">${better ? '▲' : '▼'}</span>`; };
    let h = `<div class="item" style="background:#fff7d6;border-width:3px"><b>🏆 ${esc(o.name)} ${__t('vaincu !')}</b>`;
    h += `<div style="display:grid;grid-template-columns:repeat(${compact ? 3 : 3},minmax(0,1fr));gap:6px;margin-top:6px">`
      + `<div><small style="display:block">⏱️ ${__t('Durée')}</small><b>${secs(o.time)}${cmp(o.time, p && p.time, true)}</b></div>`
      + `<div><small style="display:block">⚔️ ${__t('Dégâts donnés')}</small><b>${fmt(Math.round(o.dealt))}</b></div>`
      + `<div><small style="display:block">💔 ${__t('Dégâts reçus')}</small><b>${fmt(Math.round(o.taken))}${cmp(o.taken, p && p.taken, true)}</b></div>`
      + `<div><small style="display:block">💥 ${__t('Meilleur coup')}</small><b>${fmt(Math.round(o.best))}${cmp(o.best, p && p.best)}</b></div>`
      + `<div><small style="display:block">🗡️ ${__t('Coups')}</small><b>${fmt(o.hits)}</b></div>`
      + `<div><small style="display:block">🧪 ${__t('Potions bues')}</small><b>${fmt(o.pots)}</b></div></div>`;
    h += p ? `<small>${__tt`La dernière fois : ${secs(p.time)}, ${fmt(Math.round(p.taken))} dégâts reçus.`} ${Math.round(o.time) < Math.round(p.time) ? __t('Plus rapide que la dernière fois !') : ''}</small>` : `<small>${__t('Première victoire contre ce boss : la prochaine fois, tu verras si tu fais mieux.')}</small>`;
    if (o.record) h += `<small style="color:#2f9a5a"><b>${__t('🥇 Nouveau record de vitesse !')}</b></small>`;
    return h + '</div>';
  }
  function showCard(o) {
    let el = document.getElementById('bs201');
    if (!el) { el = document.createElement('div'); el.id = 'bs201'; el.className = 'card'; el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:' + (IS_TOUCH ? '96px' : '122px') + ';z-index:18;width:min(440px,94vw);padding:8px;display:flex;flex-direction:column;gap:6px'; document.body.appendChild(el); }
    el.innerHTML = cardHtml(o, true) + `<div class="row" style="gap:6px;justify-content:flex-end"><button class="btn alt" data-act="cmd" data-cmd="/resumeboss">${__t('Tous mes boss')}</button><button class="btn alt" data-act="bs201x">${__t('Fermer')}</button></div>`;
    el.style.display = 'flex'; clearTimeout(showCard.t); showCard.t = setTimeout(() => { el.style.display = 'none'; }, 16000);
  }
  ACTS.bs201x = () => { const el = document.getElementById('bs201'); if (el) el.style.display = 'none'; };
  HOOK.kill.push(e => {
    if (!rec || rec.e !== e) return;
    const r = rec; rec = null;
    const o = {k: r.k, name: r.name, time: now() - r.t0, dealt: r.dealt, best: r.best, taken: r.taken, pots: r.pots, hits: r.hits, at: Date.now()};
    const m = BS(), p = m[r.k] && typeof m[r.k] === 'object' ? m[r.k] : null;
    o.prev = p && p.last ? p.last : null;
    o.record = !!(p && p.bestTime && Math.round(o.time) < Math.round(p.bestTime));
    m[r.k] = {last: {time: o.time, taken: o.taken, best: o.best, dealt: o.dealt}, bestTime: Math.min(o.time, p && p.bestTime ? p.bestTime : 1e9), wins: ((p && p.wins) || 0) + 1, name: r.name};
    persist(); last.unshift(o); last = last.slice(0, 5);
    setTimeout(() => { try { showCard(o); } catch (er) { void er; } }, 1400);
  });
  PANELS.boss201 = {
    title: () => '🏆 ' + __t('Mes boss'),
    html: () => {
      const m = BS(), ks = Object.keys(m).filter(k => m[k] && m[k].last);
      let h = `<small>${__t('Après chaque boss vaincu, le jeu note ta durée, tes dégâts et tes potions, pour voir si tu progresses.')}</small>`;
      if (last.length) h += last.slice(0, 1).map(o => cardHtml(o)).join('');
      if (!ks.length) return h + `<div class="item"><b>${__t('Aucun boss vaincu pour l’instant')}</b><small>${__t('Les boss sont sur les îles du boss (bateau) et au bout des mondes.')}</small></div>`;
      h += '<div class="grid">' + ks.sort((a, b) => (m[b].wins || 0) - (m[a].wins || 0)).map(k => { const b = m[k]; return `<div class="item"><b>${esc((ENEMIES[k] && ENEMIES[k].name) || b.name || k)}</b><small>${__tt`Victoires : ${fmt(b.wins || 1)} · ton record : ${secs(b.bestTime || b.last.time)}`}</small><small>${__tt`Dernière fois : ${secs(b.last.time)}, ${fmt(Math.round(b.last.taken))} dégâts reçus, meilleur coup ${fmt(Math.round(b.last.best))}`}</small></div>`; }).join('') + '</div>';
      return h;
    }
  };
  CMDS['/resumeboss'] = () => openPanel('boss201');
  CMDS['/mesboss'] = CMDS['/resumeboss'];

  /* ---------- 9. Soins et mana en couleur ---------- */
  const dn0 = dmgNum;
  dmgNum = function (pos, text) { if (text === '+soin' && !colorOff()) return; return dn0.apply(this, arguments); };
  const colorOff = () => { try { return localStorage.getItem('heal201_off') === '1'; } catch (e) { return false; } };
  let lh = null, lm = null, acc = 0;
  HOOK.tick.push(dt => {
    if (!S || !player || colorOff()) { lh = null; return; }
    acc += dt; if (acc < 0.2) return; acc = 0;
    const hp = S.hp, mn = S.mana;
    if (lh != null && hp > lh && !player.dying) { const g = Math.round(hp - lh); if (g >= Math.max(3, maxHp() * 0.03)) dn0(player.pos, '+' + fmt(g) + ' ❤', '#2fcf6a', 2.7, 'heal201'); }
    if (lm != null && mn > lm) { const g = Math.round(mn - lm); if (g >= Math.max(3, maxMana() * 0.06)) dn0(player.pos, '+' + fmt(g) + ' ✦', '#4d8dff', 3.2, 'heal201'); }
    lh = hp; lm = mn;
  });
  HOOK.world.push(() => { lh = null; lm = null; });
  { const st = document.createElement('style'); st.textContent = '.dmg.heal201{font-size:20px;-webkit-text-stroke:1px #10351f}'; document.head.appendChild(st); }
  CMDS['/soinscouleur'] = rest => { const a = norm(rest || ''), off = a === 'non' || a === 'off' ? '1' : a === 'oui' || a === 'on' ? '0' : colorOff() ? '0' : '1'; try { localStorage.setItem('heal201_off', off); } catch (e) { void e; } toast(off === '1' ? __t('Chiffres de soin et de mana cachés') : __t('Soins en vert et mana en bleu au-dessus de toi'), '#7ee0a1'); };

  /* ---------- 10. Danger des îles ---------- */
  /* vert : tu es au-dessus du niveau de l'île · orange : à ta mesure · rouge : trop fort pour toi */
  function danger(id) {
    const w = WORLDS[id]; if (!w || w.depart || w.market || w.baseIsle || w.sanct) return null;
    let a, b;
    if (w.lvl && ((w.enemies || []).length || w.boss || w.rouge)) [a, b] = w.lvl;
    else if (w.uni) { /* île principale : les niveaux de tous les mondes de son univers */
      const ws = Object.values(WORLDS).filter(o => o.uni === w.uni && o.lvl && (o.enemies || []).length && !o.boss);
      if (!ws.length) return null; a = Math.min(...ws.map(o => o.lvl[0])); b = Math.max(...ws.map(o => o.lvl[1]));
    } else return null;
    const L = S.level;
    if (L < a) return ['#e0303f', '🔴', __t('Trop fort pour toi'), a, b];
    if (L <= b) return ['#f08a00', '🟠', __t('À ta mesure'), a, b];
    return ['#2f9a5a', '🟢', __t('Facile pour toi'), a, b];
  }
  window.danger201 = danger;
  function paintDanger() {
    const body = document.getElementById('panelBody'); if (!body || !S) return;
    body.querySelectorAll('[data-act="sail"][data-id]').forEach(btn => {
      const it = btn.closest('.item'); if (!it || it.querySelector('.dg201')) return;
      const d = danger(btn.dataset.id); if (!d) return;
      it.style.borderLeft = `8px solid ${d[0]}`;
      const t = it.querySelector('b'); if (!t) return;
      const sm = document.createElement('small'); sm.className = 'dg201'; sm.style.color = d[0]; sm.style.fontWeight = '800'; sm.textContent = `${d[1]} ${d[2]} · ${__tt`Nv ${d[3]}–${d[4]}`}`; t.insertAdjacentElement('afterend', sm);
    });
  }

  /* ---------- 11. Monstres qui manquent ---------- */
  function missing(id) {
    const w = WORLDS[id]; if (!w) return [];
    const ks = [...new Set([...(w.enemies || []), ...Object.keys(w.extra || {}), ...(w.boss ? [w.boss] : [])])].filter(k => ENEMIES[k]);
    return {all: ks.length, miss: ks.filter(k => !(huntN(k) > 0))};
  }
  window.missing201 = missing;
  function paintMissing() {
    const ban = document.getElementById('banner'); if (!ban || !S || !W) return;
    let el = document.getElementById('miss201');
    const m = missing(worldId), off = (() => { try { return localStorage.getItem('miss201_off') === '1'; } catch (e) { return false; } })();
    if (off || !m.all) { if (el) el.style.display = 'none'; return; }
    if (!el) { el = document.createElement('small'); el.id = 'miss201'; el.setAttribute('role', 'button'); el.tabIndex = 0; el.style.cssText = 'display:block;pointer-events:auto;cursor:pointer;font-weight:800;margin-top:2px'; ban.appendChild(el); el.addEventListener('click', () => { try { BESTI.q = W.name || ''; BESTI.uni = ''; BESTI.sel = null; } catch (e) { void e; } openPanel('bestiaire'); }); }
    el.style.display = 'block';
    const n = m.miss.length;
    el.style.color = n ? '#c06a00' : '#2f9a5a';
    el.textContent = n ? (n > 1 ? __tt`🔎 Il te manque ${n} monstres sur ${m.all} à découvrir ici` : __tt`🔎 Il te manque 1 monstre sur ${m.all} à découvrir ici`) : __tt`✅ Tous les monstres d’ici sont découverts (${m.all})`;
  }
  const ub0 = updateBanner;
  updateBanner = function () { const r = ub0.apply(this, arguments); try { paintMissing(); } catch (e) { void e; } return r; };
  HOOK.kill.push(() => { setTimeout(() => { try { paintMissing(); } catch (e) { void e; } }, 50); });
  HOOK.world.push(() => { setTimeout(() => { try { paintMissing(); } catch (e) { void e; } }, 300); });
  CMDS['/monstresmanquants'] = rest => { const a = norm(rest || ''); try { localStorage.setItem('miss201_off', a === 'non' || a === 'off' ? '1' : '0'); } catch (e) { void e; } paintMissing(); const m = missing(worldId); toast(m.miss.length ? __tt`Il manque ici : ${m.miss.length} monstre(s). Les cartes « ??? » du carnet des monstres disent où les trouver.` : __t('Tous les monstres d’ici sont découverts !'), '#7ee0a1'); };

  const rp0 = window.renderPanel;
  window.renderPanel = function () { const r = rp0.apply(this, arguments); try { paintDanger(); } catch (e) { void e; } return r; };

  HELP_EXTRA.push('<div class="item"><b>🏆 Résumé après un boss (/resumeboss)</b><small>Quand tu bats un boss, une carte montre ta durée, tes dégâts donnés et reçus, ton meilleur coup et tes potions, avec ▲ ▼ par rapport à la dernière fois. /resumeboss garde tes records pour chaque boss.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>💚 Soins et mana en couleur</b><small>Quand tu te soignes, le nombre de points gagnés s’affiche en vert au-dessus de toi, et la mana en bleu. /soinscouleur pour les cacher.</small></div>');
  HELP_EXTRA.push('<div class="item"><b>🟢🟠🔴 Danger des îles</b><small>Dans le bateau, chaque île a une couleur : verte si elle est facile pour toi, orange si elle est à ta mesure, rouge si les monstres sont trop forts. Sous le nom de l’île, « Il te manque 3 monstres » compte ceux pas encore découverts : touche-le pour ouvrir le carnet des monstres.</small></div>');
  AIDE_EXTRA.push('🏆 /resumeboss : tes records contre chaque boss (durée, dégâts, potions)');
  AIDE_EXTRA.push('💚 /soinscouleur : soins en vert et mana en bleu (oui ou non)');
  AIDE_EXTRA.push('🔎 /monstresmanquants : les monstres pas encore découverts sur cette île (oui ou non pour le compteur)');
  ACT_INFO['/resumeboss'] = ['aventure', '🏆 Mes boss', 'Durée, dégâts et potions de chaque victoire contre un boss, avec tes records.'];
  ACTIVITIES.push(['🏆 Mes boss', '/resumeboss']);
  CMD_EXTRA.push(['Mes boss : résumé et records', '/resumeboss', false]);
  CMD_EXTRA.push(['Soins et mana en couleur (oui / non)', '/soinscouleur', false]);
  CMD_EXTRA.push(['Monstres qui manquent sur cette île', '/monstresmanquants', false]);
})();
