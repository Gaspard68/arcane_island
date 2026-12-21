/* ===== Brouillon 047 « Panier à la maison » : les compagnons qui ne te suivent pas dorment dans des paniers, dans la chambre de ta maison ===== */
(() => {
  'use strict';

  SAVE_MAPS.push('b047');
  function P() {
    if (!S) return null;
    if (!S.b047 || typeof S.b047 !== 'object' || Array.isArray(S.b047)) S.b047 = {};
    const p = S.b047; p.n = Math.max(0, Math.min(SLOTS.length, +p.n || 0)); if (!p.day || typeof p.day !== 'object' || Array.isArray(p.day)) p.day = {};
    return p;
  }
  const save = () => { try { persist(); } catch (e) { void e; } };
  const adminOk = () => { if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN && S && S.cheats) return true; log('Commande réservée aux admins du jeu.', '#ff9a8b'); return false; };
  const now = () => { try { return srvNow(); } catch (e) { return Date.now(); } };
  const today = () => { const n = now(); let off = 0; try { off = parisOff(n); } catch (e) { void e; } return Math.floor((n + off) / 864e5); };
  const visiting = () => typeof MP !== 'undefined' && !!MP.visit && !window.__visitBuild; /* 2.239 : chez un ami, on dessine quand même ses objets */
  const ROOM = 'chez_moi_chambre';
  /* places libres de la chambre : le long du mur du bas, loin du lit, du bureau et de la porte */
  const SLOTS = [[-4.8, 4.5], [-3.6, 4.5], [-2.4, 4.5], [2.4, 4.6], [3.6, 4.6], [4.8, 4.4]];
  const COLS = [0xc0392b, 0x2f5fa8, 0x3f8a5a, 0xffc933, 0x7b3fbf, 0xff9ac0];
  const price = k => [0, 2000, 5000, 10000, 20000, 40000][k] || 40000;

  function homePets() {
    let on = []; try { on = petOnList(); } catch (e) { void e; }
    return (S.pets || []).filter(pt => !on.includes(pt.uid)).sort((a, b) => (b.lvl || 1) - (a.lvl || 1));
  }
  function buildBaskets() {
    const p = P(); if (!p.n) return;
    const sleepers = homePets().slice(0, p.n);
    for (let i = 0; i < p.n; i++) {
      const [x, z] = SLOTS[i];
      const bk = CYL(0.62, 0.5, 0.28, 0x9b6a3b, 16); bk.position.set(x, 0.14, z); worldGroup.add(bk);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.08, 6, 18), new THREE.MeshLambertMaterial({color: 0x7a5230})); rim.rotation.x = Math.PI / 2; rim.position.set(x, 0.3, z); worldGroup.add(rim);
      const cu = CYL(0.5, 0.5, 0.08, COLS[i % COLS.length], 16); cu.position.set(x, 0.3, z); cu.castShadow = false; worldGroup.add(cu);
      colliders.push({x, z, r: 0.6});
      const pt = sleepers[i]; if (!pt) continue;
      let o = null; try { o = petMake(pt, petEvo(pt), pt.gold); } catch (e) { o = null; } if (!o) continue;
      const g = o.g; g.position.set(x, 0.32, z); g.rotation.y = Math.PI + (i % 2 ? 0.5 : -0.5); g.scale.multiplyScalar(0.9); worldGroup.add(g);
      const base = g.scale.y, ph = i * 1.7;
      animated.push(t => { g.scale.y = base * (1 + Math.sin(t * 1.6 + ph) * 0.04); });
      addLabel(g, 1.1, esc(pt.name) + ' 💤', 'tame');
      const zz = glowSprite(0xc9bfff, 0.6); zz.position.set(x, 1.2, z); worldGroup.add(zz);
      animated.push(t => { const k = ((t * 0.4 + ph) % 1); zz.position.y = 1 + k * 0.8; zz.material.opacity = 0.7 * (1 - k); });
      interactables.push({pos: new THREE.Vector3(x, 0, z - 1.1), r: 1.4, label: `Caresser ${pt.name} qui dort`, action: () => petSleeping(pt, g)});
    }
  }
  function petSleeping(pt, g) {
    const p = P(); sparks(g.position.clone(), 0xff6b8a, 10, 0.5); sfx('tame', 0.3);
    if (p.day[pt.uid] === today()) { toast(`💤 ${pt.name} ronfle doucement… (déjà caressé aujourd’hui)`, '#c9bfff'); return; }
    p.day[pt.uid] = today(); const xp = 20 + (pt.lvl || 1) * 2; pt.xp = (pt.xp || 0) + xp; try { petLevelUp(pt); } catch (e) { void e; }
    toast(`💖 ${pt.name} sourit en dormant : il gagne ${xp} points d’expérience en rêvant`, '#ff9ac0'); save();
  }
  HOOK.world.push(id => { if (id === ROOM && !visiting() && S) { try { buildBaskets(); } catch (e) { console.warn('b047', e); } } });

  function rebuildHere() { if (worldId !== ROOM) return; const pos = player.pos.clone(), rot = player.rot; buildWorld(worldId); player.pos.copy(pos); player.rot = rot; }

  PANELS.b047 = {
    title: () => '🧺 Paniers des compagnons',
    html: () => {
      const p = P(), home = homePets();
      let h = `<div class="item"><b>Dodo à la maison</b><small>Les compagnons qui ne te suivent pas dorment dans des paniers, dans la chambre de ta maison. Caresse-les (touche E) une fois par jour : ils gagnent de l’expérience en rêvant !</small></div>`;
      h += `<div class="item"><b>🧺 ${p.n} / ${SLOTS.length} paniers</b><small>${home.length} compagnon${home.length > 1 ? 's' : ''} à la maison${home.length > p.n ? ` · ${home.length - p.n} n’${home.length - p.n > 1 ? 'ont' : 'a'} pas de panier (les plus forts dorment dans les paniers)` : ''}.</small>`;
      if (p.n < SLOTS.length) { const pr = price(p.n); h += `<button class="btn green" data-act="b047_buy">${pr ? `Acheter un panier (${fmt(pr)} $)` : 'Prendre ton premier panier (gratuit)'}</button>`; }
      h += '</div>';
      const sl = home.slice(0, p.n);
      if (sl.length) h += '<div class="item"><b>Qui dort où</b><small>' + sl.map((pt, i) => `🧺 ${i + 1} : ${esc(pt.name)} (niv. ${pt.lvl || 1})${p.day[pt.uid] === today() ? ' 💖' : ''}`).join('<br>') + '</small></div>';
      if (worldId !== ROOM && isBasePlace(worldId)) h += '<button class="btn" data-act="b047_go">🛏️ Aller dans ta chambre</button>';
      else if (worldId !== ROOM) h += '<div class="item"><small>Rentre dans ta maison puis va dans la chambre pour les voir.</small></div>';
      return h;
    }
  };
  ACTS.b047_buy = () => {
    if (visiting()) { toast('Tu es chez quelqu’un : retourne chez toi', '#ff9a8b'); return; }
    const p = P(); if (p.n >= SLOTS.length) return; const pr = price(p.n);
    if (S.gold < pr) { toast(`Il te faut ${fmt(pr)} $ (tu as ${fmt(Math.floor(S.gold))} $)`, '#ff9a8b'); sfx('error'); return; }
    S.gold -= pr; p.n++; sfx('coin'); try { refreshHud(true); } catch (e) { void e; } save(); toast('🧺 Nouveau panier posé dans ta chambre !', '#7ee0a1'); rebuildHere(); renderPanel();
  };
  ACTS.b047_go = () => { if (visiting() || !WORLDS[ROOM]) return; closePanel(); travel(ROOM, 'center', 'Ta maison · Chambre', () => { player.pos.set(0, 0, 3.6); player.rot = Math.PI; }, 'door'); };

  CMDS['/paniers'] = () => openPanel('b047');
  CMDS['/paniersok'] = () => { if (!adminOk()) return; const p = P(); p.n = SLOTS.length; p.day = {}; save(); rebuildHere(); log('🧺 6 paniers posés, câlins du jour remis à zéro (test).', '#7ee0a1'); };
  HELP_EXTRA.push('<div class="item"><b>🧺 Paniers des compagnons</b><small>Tape /paniers : pose jusqu’à 6 paniers dans la chambre de ta maison. Les compagnons qui ne te suivent pas y dorment. Caresse-les une fois par jour pour leur donner de l’expérience.</small></div>');
  AIDE_EXTRA.push('🧺 Paniers (/paniers) : tes compagnons rangés dorment dans des paniers dans ta chambre');
  ACT_INFO['/paniers'] = ['collection', '🧺 Paniers des compagnons', 'Les compagnons qui ne te suivent pas dorment dans des paniers dans ta chambre. Caresse-les chaque jour pour qu’ils gagnent de l’expérience.'];
  ACTIVITIES.push(['🧺 Paniers des compagnons', '/paniers']);
  CMD_EXTRA.push(['Paniers des compagnons', '/paniers', false]);
  CMD_EXTRA.push(['Paniers : tout débloquer (test)', '/paniersok', true]);
})();
