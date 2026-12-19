/* ===== Module 109 : capacités des compagnons — une tous les 10 niveaux
   niv 10 : soin et niv 20 : potions (déjà dans le jeu) · niv 30 : ❄️ Gel · niv 40 : 🛡️ Bouclier · niv 50 : 🔥 Rage ===== */
(() => {
  'use strict';

  const pets = () => { try { return petsCur(); } catch (e) { return []; } };
  const objOf = pt => (PET.objs || []).find(o => o.uid === pt.uid);
  /* la cible : le monstre le plus proche qui se bat contre toi, à 9 mètres au plus */
  function target() {
    let best = null, bd = 9;
    for (const e of enemies) { if (e.dead || e.tame || e.released) continue; const d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z); if (d < bd && (e.aggro || player.combatT > 0)) { bd = d; best = e; } }
    return best;
  }
  const C = {gel: 4, rage: 6};
  HOOK.tick.push(dt => {
    if (!S || !running || player.dying) return;
    const L = pets(); if (!L.length) return;
    const top = Math.max(...L.map(pt => pt.lvl || 1));
    /* ❄️ Gel (niv 30) : toutes les 8 s, un monstre est immobilisé 2 s */
    if (top >= 30) { C.gel -= dt; if (C.gel <= 0) { const e = target(); if (e) { C.gel = 8; e.root = Math.max(e.root || 0, 2); dmgNum(e.pos, '❄️', '#9fdcff', 2.2); sparks(new THREE.Vector3(e.pos.x, e.pos.y + 1, e.pos.z), 0x9fdcff, 10, 0.6); } else C.gel = 1; } }
    /* 🔥 Rage (niv 50) : toutes les 12 s, chaque compagnon niveau 50 frappe 5 fois plus fort */
    if (top >= 50) { C.rage -= dt; if (C.rage <= 0) { const e = target(); if (e) { C.rage = 12;
      L.filter(pt => pt.lvl >= 50).forEach(pt => { const dmg = Math.round((4 + pt.lvl * 2) * (pt.lvl >= 25 ? 1.5 : 1) * (pt.gold ? 1.3 : 1) * 5); e.hp -= dmg; e.flash = 0.15; e.flashOn = true; e.aggro = true; dmgNum(e.pos, `🔥 ${dmg}`, '#ff8a3d', 2.6); const o = objOf(pt); sparks(new THREE.Vector3(e.pos.x, e.pos.y + 1, e.pos.z), 0xff8a3d, 14, 1.2); if (o) sparks(o.g.position.clone().setY(o.g.position.y + 0.6), 0xffc933, 6, 0.6); });
      sfx('heavy', 0.12); } else C.rage = 1; } }
  });
  /* 🛡️ Bouclier (niv 40) : −10 % de dégâts reçus par compagnon niveau 40 qui te suit (−25 % au plus) */
  HOOK.hurt.push(() => { const n = pets().filter(pt => pt.lvl >= 40).length; return n ? Math.max(0.75, 1 - 0.1 * n) : 1; });

  HELP_EXTRA.push('<div class="item"><b>🐾 Capacités des compagnons</b><small>Tes compagnons apprennent une capacité tous les 10 niveaux : niveau 10 ❤️ soin (un peu de vie toutes les 10 s), niveau 20 🧪 ils trouvent des potions, niveau 30 ❄️ Gel (un monstre immobilisé 2 s, toutes les 8 s), niveau 40 🛡️ Bouclier (−10 % de dégâts reçus par compagnon, −25 % au plus), niveau 50 🔥 Rage (une attaque 5 fois plus forte toutes les 12 s). Au niveau 25, ils évoluent aussi.</small></div>');
  AIDE_EXTRA.push('🐾 Compagnons : une capacité tous les 10 niveaux (10 soin, 20 potions, 30 gel, 40 bouclier, 50 rage)');
})();
