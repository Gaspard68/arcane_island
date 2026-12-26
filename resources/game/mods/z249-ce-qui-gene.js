/* ===== Liste 10 (étape 1) : nom de l'île et astuces bien placés, tenue avant le départ, fenêtres en images (forge, boss secrets, journal, recettes, maîtrise), bijoux et armures à essayer ===== */
(() => {
  'use strict';
  const K = window.K2, {item, btn, row} = K;
  const st = document.createElement('style');
  st.textContent = `.forge249{align-items:center;text-align:center}.arme249{height:84px;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle,#f4f0ff,#c9c2f0);border-radius:10px;width:100%}.arme249 .wtbox{width:80px;height:80px;display:flex;align-items:center;justify-content:center}.arme249 img,.arme249 svg{width:78px;height:78px;object-fit:contain}
.mats249{display:flex;gap:6px;justify-content:center;flex-wrap:wrap}.mats249 span{display:flex;flex-direction:column;align-items:center;font-size:11px;font-weight:700;color:#1f7a4d;line-height:1.1}.mats249 span.non{color:#a8202f}.mats249 svg{width:38px;height:38px}.mats249 .non svg{filter:brightness(0);opacity:.28}
.boss249{display:grid;grid-template-columns:86px 1fr;column-gap:10px;align-items:center}.boss249 .mp225{grid-row:1/5;width:86px;height:86px;background:radial-gradient(circle,#fff,#d9d2f4);border-radius:10px}.boss249.non .mp225{background:none;filter:brightness(0) opacity(.4)}
.pi249{display:flex;gap:6px}.pi249 i{width:16px;height:20px;clip-path:polygon(50% 0,100% 30%,82% 100%,18% 100%,0 30%);background:#b8b4cc}.pi249 i.ok{background:#2f8fe0}
.lieu249{width:100%;aspect-ratio:2/1.2;object-fit:cover;border-radius:8px;border:2px solid var(--ink,#1d2340);display:block}.lieu249.non{filter:grayscale(1) brightness(.6) blur(3px);opacity:.5}
.plat249>svg,.dess249{width:92px;height:70px;display:block;margin:0 auto}.dess249.non{filter:brightness(0);opacity:.22}
.mai249 .btn,.mai249 span.c{position:relative}.mai249 .jauge{display:block;width:100%;height:7px;border-radius:4px;background:#d9d6ea;overflow:hidden;border:1px solid var(--ink,#1d2340)}.mai249 .jauge i{display:block;height:100%;background:#7b6cff}
#tenue249{position:fixed;left:50%;transform:translateX(-50%);z-index:29;max-width:min(430px,92vw);display:flex;align-items:center;gap:10px;padding:8px 12px;box-sizing:border-box;pointer-events:none}#tenue249 .btn{pointer-events:auto;white-space:nowrap}#tenue249 small{display:block}#tstack>#tenue249{position:static;transform:none;width:100%;max-width:none;pointer-events:auto}`;
  document.head.append(st);

  /* ================= n° 2, 3 et 6 : une place libre à l'écran, sans rien cacher ================= */
  const cadres = sauf => {
    const R0 = [], w = innerWidth, h = innerHeight;
    document.querySelectorAll('#hud>*,#topr>*,#menuBtns>*,#mbtns>*,#tstack>*,#joyBase,.nxbar,#k2bar,#tenue249,#tip92,#tutoBox,#envWarn,#voyTop,#voyRoute,#voyIcons,#voySkip,#net196,#save207').forEach(e => {
      if (e === sauf || e.id === 'mobile' || e.id === 'topr' || e.id === 'menuBtns' || e.id === 'mbtns' || e.id === 'tstack' || e.contains(sauf)) return;
      const b = e.getBoundingClientRect(); if (b.width < 4 || b.height < 4 || b.width > w * 0.85 && b.height > h * 0.6) return;
      const c = getComputedStyle(e); if (c.visibility === 'hidden' || c.display === 'none' || c.opacity === '0') return; R0.push(b);
    });
    return R0;
  };
  /* pose el au milieu, en bas de préférence (haut : en haut) ; renvoie faux et le cache s'il n'y a de place nulle part */
  window.placeLibre = (el, haut) => {
    const R0 = cadres(el), w = innerWidth, h = innerHeight; el.style.visibility = ''; el.style.bottom = 'auto'; el.style.transform = 'none'; el.style.width = 'max-content';
    for (const large of [560, 380, 270]) {
      el.style.maxWidth = Math.min(large, w - 16) + 'px'; const lw = el.offsetWidth, lh = el.offsetHeight;
      for (let i = 0; i <= (h - lh - 16) / 8; i++) {
        const y = haut ? 8 + i * 8 : h - lh - 8 - i * 8; if (!haut && y < h * 0.3) break; if (haut && y > h * 0.5) break; /* jamais sur le personnage */
        for (const x of [(w - lw) / 2, 8, w - lw - 8, w * 0.28 - lw / 2, w * 0.72 - lw / 2]) {
          if (x < 6 || x + lw > w - 6) continue; if (y < h * 0.62 && y + lh > h * 0.36 && x < w * 0.6 && x + lw > w * 0.4) continue;
          if (!R0.some(b => x < b.right + 4 && x + lw > b.left - 4 && y < b.bottom + 4 && y + lh > b.top - 4)) { el.style.left = x + 'px'; el.style.top = y + 'px'; return true; }
        }
      }
    }
    el.style.visibility = 'hidden'; return false;
  };
  /* le nom de l'île se range entre ta vie et les boutons ; sans place, il descend juste dessous */
  let bT = 0, sig = '';
  function rangerNom() {
    const b = document.getElementById('banner'); if (!b || document.body.classList.contains('touch') || !b.offsetWidth) return;
    const s0 = document.getElementById('stats').getBoundingClientRect(), L = [...document.querySelectorAll('#topr>*,#menuBtns>*')].filter(e => e.id !== 'menuBtns').map(e => e.getBoundingClientRect()).filter(r => r.width > 4);
    const k = [innerWidth, innerHeight, b.textContent, s0.right, L.length].join(); if (k === sig) return; sig = k;
    const w = b.offsetWidth, h = b.offsetHeight, g = Math.max(8, s0.right + 8), libre = (x, y) => x >= g && x + w <= innerWidth - 6 && !L.some(r => x < r.right + 6 && x + w > r.left - 6 && y < r.bottom + 6 && y + h > r.top - 6);
    const mid = (innerWidth - w) / 2; for (let y = 12; y < innerHeight * 0.4; y += 6) for (const x of [mid, g, (g + innerWidth - w) / 2]) if (libre(x, y)) { b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.transform = 'none'; return; }
    b.style.left = b.style.top = b.style.transform = '';
  }
  addEventListener('resize', () => { sig = ''; });
  HOOK.tick.push(dt => { bT += dt; if (bT > 0.4) { bT = 0; rangerNom(); tenue(); } });

  /* ================= n° 6 : la tenue proposée devant le portail (elle n'empêche jamais de partir) ================= */
  const touch = () => document.body.classList.contains('touch'); let tEl = null; const refus = new Set();
  function tenue() {
    let p = null; if (!panelOpen && !voyage && !player.dying && document.getElementById('envWarn').style.display !== 'flex') p = portals.find(q => WORLDS[q.target] && !q.locked && Math.hypot(q.pos.x - player.pos.x, q.pos.z - player.pos.z) < 6.5 && !outfitOk(WORLDS[q.target]) && !refus.has(outfitFor(WORLDS[q.target])));
    if (!p) { if (tEl) { tEl.remove(); tEl = null; } return; }
    const k = outfitFor(WORLDS[p.target]), prix = outfitPrice(k), riche = S.gold >= prix;
    if (!tEl || tEl.dataset.k !== k + riche + p.target) {
      if (tEl) tEl.remove(); tEl = document.createElement('div'); tEl.id = 'tenue249'; tEl.className = 'card'; tEl.dataset.k = k + riche + p.target; tEl.setAttribute('role', 'status');
      tEl.innerHTML = `<div><b>🧥 ${esc(OUTFITS[k].name)}</b><small>${__tt`Conseillée pour ${esc(WORLDS[p.target].name)} : sans elle, tu perds de la vie là-bas.`}</small></div>${riche ? `<button class="btn green" data-o>${fmt(prix)} $</button>` : `<small><b>${fmt(prix)} $</b></small>`}<button class="btn alt" data-n aria-label="Fermer">✕</button>`;
      tEl.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); e.stopPropagation(); if ('n' in b.dataset) refus.add(k); else buyOutfit(k); tenue(); });
      (touch() ? document.getElementById('tstack') : document.body).append(tEl);
    }
    if (!touch()) window.placeLibre(tEl, true);
  }
  HOOK.travel.push(() => { refus.clear(); if (tEl) { tEl.remove(); tEl = null; } });

  /* ================= n° 7 : les minerais de la forge, en ombre quand il en manque ================= */
  window.materiau249 = (col, nom, a, faut, sorte) => { const d = '#' + new THREE.Color(col).multiplyScalar(0.55).getHexString(), c = '#' + new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.5).getHexString(); return `<span class="${a >= faut ? '' : 'non'}" title="${esc(nom)}"><svg viewBox="0 0 40 40" aria-hidden="true" stroke="${d}" stroke-width="1.6" stroke-linejoin="round">${sorte === 'bois' ? `<rect x="5" y="17" width="28" height="13" rx="6" fill="${col}"/><ellipse cx="32" cy="23.5" rx="4.5" ry="6.5" fill="${c}"/><path d="M10 21h12M9 26h15" fill="none"/>` : `<path d="M7 27L12 11L24 6L34 16L31 32L14 35Z" fill="${col}"/><path d="M12 11L24 6L22 18Z" fill="${c}"/><path d="M22 18L34 16M22 18L14 35M22 18L31 32" fill="none"/>`}</svg>${esc(nom)}<b>${fmt(a)} / ${faut}</b></span>`; };

  /* ================= n° 9 : la photo du jour où tu as trouvé le lieu (gardée sur cet appareil) ================= */
  const CLE = () => 'arcaneIsles.lieux.' + (typeof account !== 'undefined' && account || 'invite'); let PH = null, phC = '';
  const lieux = () => { const c = CLE(); if (PH && phC === c) return PH; phC = c; try { PH = JSON.parse(localStorage.getItem(c)) || {}; } catch (e) { PH = {}; void e; } return PH; };
  window.photoLieu249 = k => { setTimeout(() => { try { const im = new Image(), src = K.photo(320, 192); if (!src) return; im.onload = () => { const c = document.createElement('canvas'); c.width = 240; c.height = 144; c.getContext('2d').drawImage(im, 0, 0, 240, 144); lieux()[k] = c.toDataURL('image/jpeg', 0.6); try { localStorage.setItem(CLE(), JSON.stringify(PH)); } catch (e) { void e; } }; im.src = src; } catch (e) { console.warn('photo du lieu', e); } }, 250); };
  const peint = {}; const peinture = w => { if (!peint[w]) try { peint[w] = K.tests.monde230().peinture(w).image.toDataURL('image/jpeg', 0.75); } catch (e) { peint[w] = 'data:,'; void e; } return peint[w]; };
  window.imgLieu249 = (k, w, ok) => { const p = ok && lieux()[k], s = typeof p === 'string' && p.startsWith('data:image/jpeg') ? p : peinture(w); return `<img class="lieu249${ok ? '' : ' non'}" src="${s}" alt="">`; };

  /* ================= n° 10 : un vrai dessin pour chaque plat ================= */
  const E = (x, y, a, b, f, s) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"${s ? ` stroke="${s}" stroke-width="1.6"` : ''}/>`, P = (d, f, s, w) => `<path d="${d}" fill="${f || 'none'}"${s ? ` stroke="${s}" stroke-width="${w || 1.6}"` : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
  const assiette = E(60, 72, 50, 13, '#ffffff', '#8a86a8') + E(60, 70, 36, 8, '#eceaf6'), bol = (c, dessus) => P('M14 42H106C104 66 88 82 60 82S16 66 14 42Z', '#e8604c', '#8a2f22', 2) + P('M22 56C40 62 80 62 98 56', '', '#ffd9a0', 4) + E(60, 42, 46, 11, c, '#8a2f22') + dessus, vapeur = [44, 60, 76].map((x, i) => P(`M${x} ${26 - i % 2 * 3}c-5-6 5-9 0-16`, '', '#cfcbe4', 3)).join('');
  const carotte = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})">${P('M-16 0C-8-7 8-8 14-5C17-2 17 2 14 5C8 8-8 7-16 0Z', '#ff8a2a', '#b4541a')}${P('M14 0l9-7M14 0h11M14 0l9 7', '', '#3f9a45', 3)}</g>`, fraise = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${P('M0 13C-11 6-13-6-7-9C-3-11 3-11 7-9C13-6 11 6 0 13Z', '#e8344a', '#98182a')}${P('M-7-9l4 3 3-6 3 6 4-3', '#4aa83f', '#2f6a2f', 1.2)}${[[-4, -1], [3, 0], [0, 6]].map(q => E(q[0], q[1], 0.9, 1.4, '#ffe9a8')).join('')}</g>`;
  const poisson = (x, y, c, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${P('M24 0L40-12C37-4 37 4 40 12Z', c, '#4a3a2a')}${P('M-32 0C-18-17 12-17 28 0C12 17-18 17-32 0Z', c, '#4a3a2a', 2)}${P('M-10-10C-6-3-6 3-10 10M2-11C6-3 6 3 2 11M12-8C15-3 15 3 12 8', '', '#4a3a2a', 1.6)}${E(-21, -3, 2.6, 2.6, '#fff')}${E(-21, -3, 1.3, 1.3, '#1d2340')}</g>`, feuille = (x, y, r, c = '#5fbf4a') => `<g transform="translate(${x} ${y}) rotate(${r})">${P('M-14 0C-7-9 7-9 14 0C7 9-7 9-14 0Z', c, '#2f6a2f', 1.4)}${P('M-12 0H12', '', '#2f6a2f', 1)}</g>`;
  const citrouille = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${E(-12, 0, 13, 15, '#f0791a', '#9a4208')}${E(12, 0, 13, 15, '#f0791a', '#9a4208')}${E(0, 0, 11, 16, '#ff9a3a', '#9a4208')}${P('M0-15c0-6 4-7 7-8', '', '#4a7a2a', 4)}</g>`, oeuf = (x, y) => P(`M${x - 17} ${y}c-3-9 8-13 17-10c10-4 20 3 17 11c1 9-12 11-18 8c-8 3-17 0-16-9Z`, '#fffdf4', '#c8c0a0') + E(x, y, 7, 6, '#ffc21a', '#d08a00'), lune = (x, y) => [0, 1, 2, 3, 4].map(i => `<g transform="translate(${x} ${y}) rotate(${i * 72})">${E(0, -8, 4.5, 7.5, '#f2dcff', '#9a6bc0')}</g>`).join('') + E(x, y, 4, 4, '#ffe27a');
  const tranche = (c, garni) => P('M22 66L60 34L104 60L62 78Z', c, '#7a4a1a', 2) + P('M22 66L62 78V88L22 75Z', '#e0a860', '#7a4a1a', 2) + P('M62 78L104 60V69L62 88Z', '#c88a44', '#7a4a1a', 2) + garni;
  const feu = P('M22 80L98 72M22 72L98 80', '', '#6a4426', 8) + P('M60 76C40 76 38 62 48 54C48 60 54 60 54 54C54 46 62 42 62 34C74 44 84 56 78 68C75 74 70 76 60 76Z', '#ff8a2a', '#c4461a') + P('M60 76C51 75 51 66 58 60C62 66 70 66 68 72C66 75 64 76 60 76Z', '#ffe27a');
  const COLP = {c: '#a8b4bc', r: '#5fa8e8', e: '#b48cff', l: '#ffc933'};
  const DP = {
    soupe: () => vapeur + bol('#ffa63d', [[42, 40], [58, 44], [76, 40]].map(q => E(q[0], q[1], 6, 3.5, '#ff7a1a', '#b4541a')).join('') + feuille(62, 37, 10).replace('<g', '<g opacity=".9"')),
    salade: () => bol('#8fd16a', feuille(38, 36, -30) + feuille(82, 36, 28) + feuille(60, 30, 0, '#7ee081') + fraise(48, 38, 0.8) + fraise(72, 38, 0.8) + fraise(60, 42, 0.7)),
    salade_magique: () => bol('#8fd16a', feuille(38, 36, -30, '#9b6bff') + feuille(82, 36, 28, '#b48cff') + feuille(60, 30, 0) + carotte(60, 40, -14)),
    grille: () => assiette + poisson(56, 58, '#d99a5a') + feuille(94, 70, -20) + feuille(20, 72, 30),
    tarte: () => assiette + tranche('#ff9a3a', E(56, 54, 9, 5, '#fff') + E(56, 50, 5, 4, '#fff') + E(56, 47, 2.5, 2.5, '#e8344a')), tarte_fraise: () => assiette + tranche('#ffd0d8', fraise(52, 54, 0.75) + fraise(70, 58, 0.75) + fraise(62, 66, 0.6)),
    sushi: () => P('M12 74H108L102 86H18Z', '#a0713f', '#5b3a1e', 2) + [28, 60, 92].map((x, i) => E(x, 64, 14, 9, '#fff', '#a8a4b8') + (i === 1 ? E(x, 58, 11, 6, '#1f3a2a', '#0f2018') + E(x, 57, 6, 3, '#ff8a5a') : P(`M${x - 15} 60C${x - 10} 48 ${x + 10} 48 ${x + 15} 60C${x + 6} 57 ${x - 6} 57 ${x - 15} 60Z`, i ? '#ff6b5a' : '#ff9a6a', '#b4482a') + P(`M${x - 6} 53l3 5M${x + 3} 52l3 5`, '', '#ffe0d0', 2))).join(''),
    bento: () => P('M10 36H110V84H10Z', '#2a2024', '#0f0c10', 3) + P('M16 42H56V78H16Z', '#fff', '#8a86a8') + P('M62 42H104V58H62Z', '#8fd16a', '#2f6a2f') + P('M62 63H104V78H62Z', '#ffd9a0', '#b48a4a') + E(36, 60, 6, 6, '#e8344a') + carotte(82, 50, 0).replace('scale', 'x') + poisson(82, 71, '#5fa8e8', 0.42),
    festin: () => assiette + poisson(60, 60, '#5fa8e8', 0.9) + lune(28, 52) + lune(94, 48) + E(60, 30, 13, 13, '#fff6c8', '#d8b84a'),
    royal: () => assiette + poisson(60, 60, '#b48cff') + lune(24, 66) + feuille(96, 68, -20) + P('M42 36L38 14L50 24L60 8L70 24L82 14L78 36Z', '#ffc933', '#a8740a', 2) + E(60, 29, 3.5, 3.5, '#e8344a'),
    potion: () => citrouille(60, 58, 1.5) + E(60, 38, 14, 4, '#7ee081', '#2f8a4a') + [[52, 28], [64, 20], [70, 31]].map(q => E(q[0], q[1], 4, 4, '#9ff0b0', '#2f8a4a')).join(''), lune: () => assiette + poisson(66, 62, '#5fa8e8', 0.8) + lune(34, 46) + P('M92 18A15 15 0 1 0 98 42A12 12 0 0 1 92 18Z', '#ffe27a', '#b48a1a'),
    omelette: () => assiette + P('M20 62C30 36 90 36 100 62C80 74 40 74 20 62Z', '#ffd84a', '#b88a10', 2) + P('M34 56C48 48 72 48 86 56', '', '#fff2b0', 3) + feuille(60, 58, 0).replace('<g', '<g opacity=".8"'), crepes: () => assiette + [68, 61, 54, 47].map((y, i) => E(60, y, 38 - i, 9, i % 2 ? '#f0c070' : '#ffd890', '#a8702a')).join('') + P('M46 44C52 38 70 38 76 45C74 58 70 52 68 62C64 58 62 50 56 52C52 54 50 48 46 44Z', '#c4661a', '#7a3a0a', 1.4),
    gateau: () => assiette + P('M26 42V66C26 78 94 78 94 66V42Z', '#fff2dc', '#a8885a', 2) + P('M26 54C40 62 80 62 94 54', '', '#ff9ac0', 6) + E(60, 42, 34, 10, '#fff', '#a8885a') + [40, 60, 80].map(x => fraise(x, 36, 0.7)).join(''),
    brochette: () => assiette + P('M12 74L110 28', '', '#a0713f', 4) + [['#c4663a', 34], ['#ff8a2a', 50], ['#5fbf4a', 65], ['#c4663a', 82]].map(([c, x]) => `<rect x="${x - 8}" y="${72 - (x - 12) * 0.47 - 9}" width="16" height="17" rx="5" fill="${c}" stroke="#5a2a14" stroke-width="1.6"/>`).join(''), smoothie: () => P('M36 26H84L77 86H43Z', '#ff9ab4', '#a83a5a', 2) + P('M38 36H82', '', '#ffd0dc', 5) + P('M66 32L78 4H92', '', '#5fb7ff', 5) + fraise(38, 28, 0.9),
    ragout: () => vapeur + P('M16 44H104V68C104 86 16 86 16 68Z', '#4b4f5c', '#1d2030', 2) + E(60, 44, 44, 10, '#a85a2a', '#1d2030') + E(44, 43, 7, 4, '#ff8a2a') + E(70, 46, 8, 4, '#f0a030') + E(60, 40, 6, 3, '#5fbf4a') + P('M16 54H6M104 54H114', '', '#1d2030', 6), gaufre: () => assiette + P('M24 40L70 28L98 56L48 74Z', '#e8a84a', '#8a5a1a', 2) + P('M36 37L62 69M50 33L76 64M62 30L88 60M31 50L80 38M38 60L90 47', '', '#a8702a', 2.4) + P('M56 40C70 38 78 48 70 54C74 64 62 66 60 56C50 54 48 44 56 40Z', '#ffb81a', '#c47a00', 1.2)
  };
  const ALIAS = {resto_salade: 'salade_magique', resto_tarte: 'tarte_fraise', plat_festin: 'royal'}, LEG = {carotte: () => carotte(48, 44, -20) + carotte(70, 40, 24), fraise: () => fraise(50, 42) + fraise(70, 40, 1.1), herbe: () => feuille(48, 42, -40, '#9b6bff') + feuille(70, 40, 35, '#b48cff'), citrouille: () => citrouille(60, 38, 1.1), lune: () => lune(60, 36)};
  window.dessinPlat = (k, non) => {
    let s = ''; const f = ALIAS[k] || k.replace(/^(resto|plat)_/, '');
    try { s = k.startsWith('feu_') ? feu + poisson(56, 26, COLP[k.slice(4)] || '#a8b4bc', 0.85) + P('M8 26H112', '', '#6a4426', 2.5) : k.startsWith('jar_') ? feu + (LEG[k.slice(4)] || LEG.carotte)() : (DP[f] || DP.soupe)(); } catch (e) { console.warn('plat', k, e); }
    return `<svg class="dess249${non ? ' non' : ''}" viewBox="0 0 120 92" aria-hidden="true">${s}</svg>`;
  };

  /* ================= n° 11 : maîtrise des monstres : portraits, tri et recherche ================= */
  const MM = {q: '', tri: 'proche', n: 48};
  const TRIS = {proche: 'Bientôt finis', nom: 'De A à Z', fait: 'Maîtrisés'};
  window.maitrise249 = (L, fini, combien, but) => {
    const q = norm(MM.q); let l = L.filter(k => !q || norm(ENEMIES[k].name).includes(q)).map(k => ({k, n: combien(k), ok: fini(k)}));
    if (MM.tri === 'fait') l = l.filter(x => x.ok); else if (MM.tri === 'proche') l = l.filter(x => !x.ok).sort((a, b) => b.n - a.n); if (MM.tri !== 'proche') l.sort((a, b) => ENEMIES[a.k].name.localeCompare(ENEMIES[b.k].name));
    let h = row(Object.entries(TRIS).map(([k, n]) => btn('mai249tri', __t(n), ` data-k="${k}" aria-pressed="${MM.tri === k}"`, MM.tri === k ? '' : 'alt')).join('')) + `<div class="row" style="gap:6px;margin:6px 0"><input id="mai249q" type="search" maxlength="30" placeholder="Chercher un monstre" value="${esc(MM.q)}" style="flex:1;min-width:120px;height:40px;border:3px solid var(--ink);border-radius:10px;font:inherit;padding:0 8px">${btn('mai249ok', '🔎 Chercher', '', '')}</div>`;
    h += l.length ? '<div class="mg225 mai249">' + l.slice(0, MM.n).map(x => `<span class="c${x.n || x.ok ? '' : ' no'}">${K.monPic(x.k)}<b>${x.ok ? '⭐ ' : ''}${x.n || x.ok ? esc(ENEMIES[x.k].name) : '???'}</b>${x.ok ? '' : `<span class="jauge" style="padding:0"><i style="width:${Math.min(100, x.n / but * 100)}%"></i></span>${fmt(x.n)} / ${but}`}</span>`).join('') + '</div>' : item('Aucun monstre ici', 'Change de tri ou efface ta recherche.');
    return h + (l.length > MM.n ? row(btn('mai249plus', __tt`Voir ${Math.min(48, l.length - MM.n)} monstres de plus`, '', 'alt')) : '');
  };
  ACTS.mai249tri = b => { MM.tri = TRIS[b.dataset.k] ? b.dataset.k : 'proche'; MM.n = 48; renderPanel(); }; ACTS.mai249ok = () => { MM.q = K.val('mai249q'); MM.n = 48; renderPanel(); }; ACTS.mai249plus = () => { MM.n += 48; const b = document.getElementById('panelBody'), y = b.scrollTop; renderPanel(); b.scrollTop = y; };
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'mai249q') { e.preventDefault(); ACTS.mai249ok(); } });

  /* ================= n° 12 : essayer un bijou ou une armure sur ton personnage ================= */
  const GC = {rubis: 0xe0115f, saphir: 0x2f6fe0, emeraude: 0x1fae5a, topaze: 0xffc21a, amethyste: 0x9b4bd8};
  const bijou = (h, k) => {
    const [t, g] = k.split('_'), or = new THREE.MeshPhongMaterial({color: 0xffd24a, emissive: 0x4a3000, shininess: 110}), gem = new THREE.MeshPhongMaterial({color: GC[g] || 0xffffff, emissive: GC[g] || 0, emissiveIntensity: 0.35, shininess: 140, flatShading: true});
    if (t === 'collier') { const c = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 8, 28), or); c.scale.set(1, 1.05, 1); c.position.set(0, 0.27, 0.27); c.rotation.x = -0.28; h.torso.add(c); [-0.1, 0.1].forEach(x => { const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), gem); o.position.set(x, -0.07, 0.4); h.torso.add(o); }); } else { const c = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 8, 24), or); c.rotation.x = Math.PI / 2; h.handL.add(c); const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), gem); o.position.set(0, 0.03, 0.2); h.handL.add(o); }
  };
  window.essayer249 = true;
  ACTS.essai249 = b => {
    const t = b.dataset.t, k = String(b.dataset.k || ''); let sg = armorShown || '', nom = '';
    if (t === 'armure') { const [sl, m] = k.split(':'); if (!ARMOR_SLOTS[sl] || !FORGE_MATS[m]) return; const o = armorFromSig(sg); o[sl] = {m, x: false}; sg = Object.entries(o).map(([a, v]) => `${a}:${v.m}:${v.x ? 1 : 0}`).join(','); nom = `${ARMOR_SLOTS[sl]} ${FORGE_MATS[m].adj.m}`; } else { const [a, g] = k.split('_'); if (!GC[g]) return; nom = a === 'bague' ? 'Bague' : 'Collier'; }
    const V = K.tests.fen220.V3, h = mpMakeHero(outfitKey || 'base', S.ssj || 0, sg, lookStr(), null), g = new THREE.Group(); g.add(h.g); if (t === 'bijou') bijou(h, k);
    const ov = K.overlay('essai249', '👀 ' + esc(nom), `<div class="vue220" data-v></div><small>${__t('C’est un essai : tu n’as rien acheté. Fais glisser pour tourner autour de ton personnage.')}</small>`, () => { if (V.on) { BESTI.ls.remove(V.on.g); V.on = null; } });
    window.montrer220(ov.wrap.querySelector('[data-v]'), {g, yaw: 0.3, y: t === 'bijou' ? 1.25 : 1.05, rad: t === 'bijou' ? 0.95 : 1.35, anim: s => { walkAnim(h, s * 1.2, 0); if (k.startsWith('bague')) { h.armL.rotation.x = -1.15; h.armL.rotation.z = 0.25; } }});
  };
  K.tests.gene249 = () => ({cadres, rangerNom, tenue, DP, MM, lieux, get tEl() { return tEl; }});
})();
