/* ===== Bingo du dimanche (/bingo) : un ticket à 10 $, une grille de 25 monstres, la première ligne gagne la cagnotte ===== */
(() => {
  'use strict';
  const K = window.K2, {item, btn, row} = K, MON = Object.keys(ENEMIES).filter(k => !ENEMIES[k].boss && ENEMIES[k].name).slice(0, 60), B = {d: null, at: 0, o: null, said: 0};
  const nom = n => ENEMIES[MON[n - 1]].name, day = ms => new Date(ms).toLocaleString(__LANG_CODE === 'en' ? 'en-GB' : 'fr-FR', {weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris'});
  const LINES = [[0, 6, 12, 18, 24], [4, 8, 12, 16, 20]]; for (let i = 0; i < 5; i++) { LINES.push([0, 1, 2, 3, 4].map(j => i * 5 + j)); LINES.push([0, 1, 2, 3, 4].map(j => j * 5 + i)); }
  const set = d => { if (d && d.drawn) { B.d = d; B.at = srvNow(); K.refresh('k2_bingo'); draw(); } }, load = async () => { if (!K.online() || B.busy) return; B.busy = 1; try { const r = await api('GET', '/bingo'); if (r.ok) set(r.data); } catch (e) { void e; } finally { B.busy = 0; } };
  const grid = d => { const hit = d.cells.map(c => d.drawn.includes(c)), win = new Set(LINES.filter(l => l.every(i => hit[i])).flat()); return `<div role="grid" aria-label="Ta grille" style="display:grid;grid-template-columns:repeat(5,1fr);gap:5px">${d.cells.map((c, i) => `<div role="gridcell" style="border:2px solid #1d2340;border-radius:10px;min-height:58px;padding:3px;display:grid;place-items:center;text-align:center;font:700 11px/1.15 system-ui,sans-serif;overflow:hidden;overflow-wrap:anywhere;color:#1d2340;background:${win.has(i) ? '#ffc933' : hit[i] ? '#7ee0a1' : '#fff'}">${hit[i] ? '✅ ' : ''}${esc(nom(c))}</div>`).join('')}</div>`; };
  const draw = () => {
    const o = B.o, d = B.d; if (!o || !o.open || !d) return; const last = d.drawn[d.drawn.length - 1], left = d.draw_ms - srvNow();
    o.body.innerHTML = `<div style="text-align:center;margin-bottom:8px">${d.done ? `<b style="font-size:20px">🎉 ${d.winners ? 'BINGO ! ' + d.winners.map(esc).join(', ') : 'Personne n’a joué'}</b><br>${d.winners ? `Cagnotte : ${fmt(d.pot)} $, envoyée par courrier` : ''}` : last ? `<small>Numéro ${d.drawn.length}</small><br><b style="font-size:24px">🎱 ${esc(nom(last))}</b>` : `<b>Le tirage commence dans ${K.mmss(left / 1000)}</b>`}<br><small>${d.count} joueur${d.count > 1 ? 's' : ''} · cagnotte ${fmt(d.pot)} $</small></div>${d.cells ? grid(d) : '<small>Tu n’as pas de ticket cette fois : tu regardes.</small>'}`;
  };
  const live = () => { B.o = K.overlay('k2bingo', '🎱 Bingo du dimanche', '', () => { B.o = null; }); draw(); load(); };
  PANELS.k2_bingo = {title: () => '🎱 Bingo du dimanche', html: () => {
    if (!K.online()) return item('Il faut un compte', 'Le bingo se joue en ligne, avec tous les joueurs.'); const d = B.d; if (!d) { load(); return item('Chargement…', ''); }
    return item(`Cagnotte : ${fmt(d.pot)} $`, `Chaque joueur qui participe ajoute 9 $. ${d.count} ticket${d.count > 1 ? 's' : ''} pour l’instant${d.names.length ? ' : ' + d.names.map(esc).join(', ') : ''}.`) + item(d.open ? `Tirage : ${day(d.draw_ms)}` : '🔴 Le tirage est en cours !', 'Un monstre sort toutes les 6 secondes. La première ligne remplie (en long, en large ou en diagonale) gagne tout. Ta grille se coche toute seule, même si tu n’es pas là.')
      + row((d.cells ? '' : d.open ? btn('nx_binbuy', `🎟️ Acheter un ticket (${d.price} $)`, '', 'green') : '') + (d.open ? '' : btn('nx_binlive', '👀 Voir le tirage', '', 'green')) + (IS_ADMIN && S.cheats && d.open ? btn('nx_binstart', '⚡ Admin : tirage dans 1 minute', '', 'violet') : ''))
      + (d.cells ? item('🎟️ Ta grille', '') + grid(d) : '') + (d.last ? item('Dernier bingo', `🏆 ${d.last.winners.map(esc).join(', ')} · ${fmt(d.last.pot)} $`) : '');
  }};
  ACTS.nx_binbuy = async () => { if (!K.needAccount()) return; if (S.gold < 10) { K.bad('Il faut 10 $ pour un ticket'); return; } S.gold -= 10; refreshHud(true); persist(); const d = await K.call('POST', '/bingo'); if (!d) { S.gold += 10; refreshHud(true); persist(); return; } set(d); sfx('item', 0.2); K.ok('🎟️ Ticket acheté, bonne chance !'); };
  ACTS.nx_binlive = live; ACTS.nx_binstart = async () => { const d = await K.call('POST', '/admin/bingo'); if (d) { set(d); K.ok('🎱 Tirage dans 1 minute'); } };
  /* tout seul : on charge le bingo de temps en temps, et la fenêtre du tirage s'ouvre pour ceux qui ont un ticket */
  let next = 8; HOOK.tick.push(dt => {
    next -= dt; const d = B.d, on = d && srvNow() > d.draw_ms - 5000 && !d.done; if (next <= 0) { next = on ? 3 : panelOpen === 'k2_bingo' ? 10 : d && d.cells ? 40 : 300; load(); } if (d && !on && next > d.draw_ms / 1000 - srvNow() / 1000 && d.draw_ms > srvNow()) next = Math.max(1, (d.draw_ms - srvNow()) / 1000 - 4);
    if (on && d.cells && B.said !== d.draw_ms) { B.said = d.draw_ms; toast('🎱 Le bingo commence ! (/bingo)', '#ffc933'); if (!mgOpen && !panelOpen && !busy() && !String(worldId).startsWith('k2') && !(player.combatT > 0)) live(); }
    if (B.o && d && !d.drawn.length && frame % 30 === 0) draw(); if (d && d.done && B.won !== d.draw_ms) { B.won = d.draw_ms; if (d.winners && account && d.winners.includes(account.pseudo) && window.nxFete) { window.nxFete(); sfx('level', 0.2); } }
  });
  K.add({cmd: '/bingo', panel: 'k2_bingo', cat: 'jeux', title: '🎱 Bingo du dimanche', desc: 'Un ticket à 10 $, une grille de monstres, et la première ligne gagne la cagnotte. Tirage le dimanche à 18 h.'});
  TUTO_EXTRA.push({t: '🎱 Bingo du dimanche', d: 'Tape /bingo et achète un ticket à 10 $ : le tirage est le dimanche à 18 h, et plus il y a de joueurs, plus on gagne !'}); window.nxBingo = B;
})();
