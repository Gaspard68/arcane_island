/*
 * La Grande Mer : toutes les îles y sont reliées à leur vraie place.
 * Ouvre le vrai jeu dans Chrome et vérifie que : aucune île n'en touche une autre, on passe de la mer à une île sans
 * chargement et au bon endroit, on n'arrive qu'en touchant le rivage, le bateau, la montgolfière et l'équipage marchent,
 * la Cité de Corail et l'Île Céleste s'ouvrent, une île trop difficile reste fermée et les cinématiques vont au bout.
 * Lancer : node tests/browser/grande-mer.mjs   (CHROME=/chemin/vers/chrome si besoin)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const CDN = (process.env.GAME_CDN_MAP && JSON.parse(fs.readFileSync(process.env.GAME_CDN_MAP, 'utf8'))) || {}; /* pour tester sans internet : adresse du CDN → fichier local */

const server = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  q.resume();
  q.on('end', () => {
    if (u.pathname === '/') {
      let h = fs.readFileSync(path.join(ROOT, 'resources/game/index.html'), 'utf8');
      for (const [a, b] of Object.entries(CDN)) h = h.split(a).join('/_cdn/' + encodeURIComponent(b));
      r.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
      return r.end(h);
    }
    if (u.pathname.startsWith('/_cdn/')) { r.writeHead(200, {'Content-Type': 'application/javascript'}); return r.end(fs.readFileSync(decodeURIComponent(u.pathname.slice(6)))); }
    if (u.pathname.startsWith('/api/')) {
      const p = u.pathname.slice(4);
      const j = p === '/me' ? {pseudo: 'Testeur', admin: true, owner: true, root: false, save: null, saved_at: 1, view_only: false} : p === '/save/stamp' ? {saved_at: 1} : {ok: true, things: [], list: [], items: [], players: [], data: [], rows: [], users: [], messages: [], saves: []};
      r.writeHead(200, {'Content-Type': 'application/json', Date: new Date().toUTCString()});
      return r.end(JSON.stringify(j));
    }
    const f = path.join(ROOT, 'public', decodeURIComponent(u.pathname));
    if (f.startsWith(path.join(ROOT, 'public')) && fs.existsSync(f) && fs.statSync(f).isFile()) { r.writeHead(200); return r.end(fs.readFileSync(f)); }
    r.writeHead(404); r.end();
  });
});
await new Promise(ok => server.listen(0, ok));
const browser = await chromium.launch({executablePath: CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio']});
const out = [];
const verifie = (ok, texte) => { if (!ok) out.push(texte); };

/* eslint-disable no-undef */
async function ouvrir(options) {
  const page = await (await browser.newContext(options)).newPage();
  await page.addInitScript(() => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); localStorage.setItem('arcaneIsles.lang', 'fr'); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil: 'load', timeout: 120000});
  await page.waitForFunction(() => { try { return running === true && !!W; } catch { return false; } }, null, {timeout: 60000});
  /* le temps n'avance que quand le test le demande */
  await page.evaluate(() => { try { tutoStop(true); } catch (e) { void e; } renderer.render = () => {}; requestAnimationFrame = () => 0; closePanel(); mgOpen = false; enemies.forEach(e => { e.dead = true; e.respawn = 1e9; }); const st = document.createElement('style'); st.textContent = '#tuto{display:none!important}'; document.head.append(st); S.cheats = true; runCommand('/traverser'); });
  return page;
}
const verif = (page, nom, f) => page.evaluate(f).then(r => verifie(r === true, `${nom} : ${JSON.stringify(r)}`), e => verifie(false, `${nom} : ${String(e.message).slice(0, 200)}`));
const prepare = page => page.evaluate(() => {
  S.level = 300; setGfx('eleve'); window.N = K2.tests.nav286(); window.up = n => { for (let i = 0; i < n; i++) update(1 / 30); };
  window.mer = () => { if (worldId !== 'k2_mer') travel('k2_mer', 'center', '', () => {}, 'glisse'); }; window.pause = ms => new Promise(ok => setTimeout(ok, ms));
  window.barreVers = h => { player.pos.x += Math.sin(h) * 0.05; player.pos.z += Math.cos(h) * 0.05; };
});

const mer = async () => {
  const page = await ouvrir({viewport: {width: 640, height: 360}}); page.on('pageerror', e => verifie(false, 'erreur de page : ' + e.message)); await prepare(page);
  await verif(page, 'Des îles se touchent sur la carte', () => { const l = MER2.tout(), r = []; l.forEach((a, i) => l.slice(i + 1).forEach(b => { if (Math.hypot(a.X - b.X, a.Z - b.Z) < a.Rr + b.Rr + 80) r.push([a.id, b.id]); })); return l.length > 60 && !r.length || r; });
  await verif(page, 'La carte de toute la mer montre trop de noms, ou aucun', () => {
    mer(); const c = document.createElement('canvas'), x = c.getContext('2d'), noms = []; x.fillText = t => { if (/\p{L}{3}/u.test(t)) noms.push([t, +x.font.match(/([\d.]+)px/)[1]]); };
    const r = [340, 580, 730, 900].map(t => { noms.length = 0; MER2.dessine(c, t); return [t, noms.length, Math.max(...noms.map(n => n[1]))]; }); return r.every(([t, n, p]) => n >= 5 && n <= (t < 480 ? 9 : 13) && p <= 10.5) || r;
  });
  await verif(page, 'La souris sur une île ne montre pas son nom', () => { mer(); openBigMap(); const cv = document.getElementById('bigMapC'), b = cv.getBoundingClientRect(), o = MER2.ile('canyon'), k = b.width / 2 / 1720, ev = t => cv.dispatchEvent(new PointerEvent(t, {pointerType: 'mouse', clientX: b.left + b.width / 2 + o.X * k, clientY: b.top + b.height / 2 + o.Z * k})); ev('pointermove'); const r = MER2.survol; ev('pointerleave'); const s = MER2.survol; closeBigMap(); return r === 'canyon' && !s || [r, s]; });
  await verif(page, 'La taille de la mini-carte ne change rien en mer', () => { mer(); const cv = document.getElementById('mini'), i = MINI_Z.i, r = [0, 1, 2].map(z => { MINI_Z.i = z; drawMini(); return cv.toDataURL(); }); MINI_Z.i = i; return new Set(r).size === 3; });
  await verif(page, 'La mini-carte zoomée a un trou près du rivage', () => { travel('ile_depart', 'center', '', () => {}, 'glisse'); const p = player.pos.clone(), i = MINI_Z.i; player.pos.set(R * 0.75, 0, R * 0.75); const r = [1, 2].map(z => { MINI_Z.i = z; drawMini(); const d = mini.getImageData(0, 0, 150, 150).data; let n = 0; for (let y = 0; y < 150; y++) for (let x = 0; x < 150; x++) if (Math.hypot(x - 75, y - 75) < 73 && d[(y * 150 + x) * 4 + 3] < 250) n++; return n; }); MINI_Z.i = i; player.pos.copy(p); return !r[0] && !r[1] || r; });
  await verif(page, 'Le bateau n’arrive pas sur l’île sans chargement', () => {
    mer(); const o = MER2.ile('hub_pirate'), a = 0.4, d = o.bord(a) + 40; N.mettre(o.X + Math.cos(a) * d, o.Z + Math.sin(a) * d, -Math.PI / 2 - a); let saut = 0;
    for (let i = 0; i < 600 && N.BT.on; i++) { const w = worldId, x = player.pos.x, z = player.pos.z; barreVers(N.BT.h); update(1 / 30); if (worldId !== w) saut = Math.hypot(player.pos.x + o.X - x, player.pos.z + o.Z - z); }
    up(5); return worldId === 'hub_pirate' && !N.BT.on && !MER2.large && saut < 2 || [worldId, N.BT.on, MER2.large, saut];
  });
  await verif(page, 'Il y a deux bateaux sur l’île quand on arrive', () => {
    const vus = () => worldGroup.children.filter(o => o.visible && (o.userData.quai286 || o === N.BT.g)).length, r = [], arrive = a => { mer(); const o = MER2.ile('hub_pirate'), d = o.bord(a) + 40; N.mettre(o.X + Math.cos(a) * d, o.Z + Math.sin(a) * d, -Math.PI / 2 - a); for (let i = 0; i < 600 && N.BT.on; i++) { barreVers(N.BT.h); update(1 / 30); if (worldId === 'hub_pirate') r.push(vus()); } up(5); };
    arrive(Math.PI / 2 - 0.1); const port = [N.BT.on, !!N.BT.park, vus()]; /* au ponton : ton bateau reprend sa place */ arrive(0.4); const plage = [N.BT.on, !!N.BT.park, vus()]; /* sur une plage : il y reste, et le ponton est vide */
    return r.length > 9 && r.every(n => n === 1) && port.join() === 'false,false,1' && plage.join() === 'false,true,1' || [[...new Set(r)], port, plage];
  });
  await verif(page, 'Le bouton « Piloter » de la fenêtre du bateau ne marche pas', () => { travel('hub_pirate', 'dock', '', () => {}, 'glisse'); openPanel('boat'); const b = document.querySelector('#panelBody [data-act="bt286"]'); if (!b) return 'pas de bouton'; b.click(); const r = [N.BT.on, !!panelOpen, worldId]; N.descendre(); return r.join() === 'true,false,hub_pirate' || r; });
  await verif(page, 'On ne repart pas de l’île vers la mer', () => { const d = edgeR(0.4) + 36; player.pos.set(Math.cos(0.4) * d, 0, Math.sin(0.4) * d); up(2); if (worldId !== 'hub_pirate') return worldId; for (let i = 0; i < 60 && worldId !== 'k2_mer'; i++) { player.pos.x += 0.2; player.pos.z += 0.1; update(1 / 30); } const o = MER2.ile('hub_pirate'); return worldId === 'k2_mer' && Math.hypot(player.pos.x - o.X, player.pos.z - o.Z) < 90 || [worldId, player.pos.x - o.X]; });
  await verif(page, 'Une île trop difficile n’est pas fermée', () => { mer(); S.level = 1; const o = MER2.mains().find(q => q.k === 'mer' && !MER2.ok(q.id)); N.mettre(o.X + o.bord(0) + 40, o.Z, -Math.PI / 2); for (let i = 0; i < 200; i++) { barreVers(-Math.PI / 2); update(1 / 30); } const r = [o.id, worldId, N.BT.x - o.X - o.bord(0)]; N.descendre(); S.level = 300; return r[1] === 'k2_mer' && r[2] > 25 || r; });
  await verif(page, 'La Cité de Corail ne s’ouvre pas en plongeant', async () => { mer(); const o = MER2.ile('hub_abysses'); MER2_SM.monter(o.X + 34, o.Z, -12); for (let i = 0; i < 300 && !MER2.part; i++) { player.jy = player.diveY = Math.max(player.jy - 0.2, -19); player.pos.x -= 0.2; update(1 / 30); } await pause(1400); up(5); return worldId === 'hub_abysses' || worldId; });
  await verif(page, 'La montgolfière ne va pas à l’Île Céleste', async () => { travel('ile_depart', 'center', '', () => {}, 'glisse'); ACTS.explo3_balgo(); up(5); if (!enMontgolfiere()) return 'pas de montgolfière'; player.pos.set(0, 0, R + 36); for (let i = 0; i < 60 && worldId === 'ile_depart'; i++) { player.pos.z += 0.3; update(1 / 30); } if (worldId !== 'k2_mer' || !enMontgolfiere()) return ['la montgolfière est perdue', worldId]; const o = MER2.ile('hub_celeste'); player.pos.set(o.X + o.bord(0) + 8, 0, o.Z); keys.shift = true; for (let i = 0; i < 400 && !MER2.part; i++) { if (player.jy > 34) player.pos.x -= 0.1; update(1 / 30); } keys.shift = false; await pause(1400); up(5); return worldId === 'hub_celeste' || worldId; });
};
const amis = async () => {
  const page = await ouvrir({viewport: {width: 640, height: 360}}); page.on('pageerror', e => verifie(false, 'erreur de page : ' + e.message)); await prepare(page);
  await verif(page, 'On ne monte pas sur le bateau d’un ami', () => {
    mer(); player.pos.set(110, 0, 6); RT.members.set(7, 'Ami'); RT.wch = {trigger() {}}; window.etat = o => { RT.wkey = mpWorldKey(); rtStateIn(Object.assign({o: 'base', hp: 1, max: 1, lvl: 5, rot: 1, x: 110, z: 0}, o), {user_id: 7}); };
    etat({bt286: N.code(), bv286: 9}); up(12); N.embarque(7); up(5); if (!N.EQ.on) return 'pas à bord'; etat({x: 130, bt286: N.code(), bv286: 9}); up(40); return Math.abs(player.pos.x - 130) < 2 || player.pos.x;
  });
  await verif(page, 'On ne descend pas quand le bateau s’en va', () => { etat({x: 130}); up(120); return !N.EQ.on; });
  await verif(page, 'Un message piégé casse le bateau', () => { [{bt286: 'zz.<b>.1.1.1.NaN', bv286: 'x'}, {bt286: {a: 1}}, {bt286: '1.2'}, {eq286: 'x', pl286: '__proto__'}, {eq286: 1e99, pl286: -5}].forEach(o => { etat(o); up(3); }); NX.rx.bord286(7, null, '<b>'); NX.rx.cap286(7, null); return true; });
  await verif(page, 'Le bateau fantôme ne fait pas ses 10 trajets l’un après l’autre', () => {
    const {l, L, m} = N.FR, T = L / 10.5, r = {pres: 1e9, ilot: 1e9, vite: 0, lent: 1e9, tourne: 0}, suite = []; let a = N.fanOu(0);
    for (let t = 0.5; t <= T + 1; t += 0.5) { const f = N.fanOu(t), v = Math.hypot(f.x - a.x, f.z - a.z) * 2; r.vite = Math.max(r.vite, v); r.lent = Math.min(r.lent, v); r.tourne = Math.max(r.tourne, Math.abs(Math.atan2(Math.sin(f.h - a.h), Math.cos(f.h - a.h)))); if (f.m !== a.m || !suite.length) suite.push((f.m.vers ? 'vers ' : '') + f.m.i); MER2.tout().forEach(o => { r.pres = Math.min(r.pres, MER2.rive(o, f.x, f.z)); }); r.pres = Math.min(r.pres, Math.hypot(f.x, f.z) - 17); r.ilot = Math.min(r.ilot, ...MER2.ilots.map(q => Math.hypot(q[0] - f.x, q[1] - f.z) - 9)); a = f; }
    /* un trajet en entier (il revient à son départ), puis le passage jusqu'au départ du suivant ; et le dernier mène au premier */
    const ordre = [...Array(10).keys()].flatMap(i => [`${i}`, `vers ${(i + 1) % 10}`]).concat('0').join(), tours = m.filter(q => !q.vers).map(q => [Math.hypot(l[q.de][0] - l[q.a][0], l[q.de][1] - l[q.a][1]), l[q.a][2] - l[q.de][2]]);
    /* il passe au large de tout (on accoste à 38 m du rivage), sans saut ni demi-tour brusque */
    return suite.join() === ordre && tours.every(([e, long]) => e < 90 && long > 1500) && r.pres > 40 && r.ilot > 20 && r.vite < 11 && r.lent > 9 && r.tourne < 0.4 || [r, suite, tours];
  });
  await verif(page, 'Le bateau fantôme ne dit pas qu’il change de trajet', () => { mer(); timeForcedX = 0; S.timeMode = 'night'; const dit = [], t0 = toast, off = SRV_OFF, va = k => { SRV_OFF = 0; const s = N.FR.l[k][2], T = N.FR.L / 10.5, t = srvNow() / 1000, d = ((s / 10.5 - t % T) % T + T) % T; SRV_OFF = d * 1000; N.FAN.force = srvNow() + 3e5; const f = N.fanOu(); player.pos.set(f.x + 5, 0, f.z); up(2); }; toast = t => { dit.push(t); }; try { const [a, b] = [N.FR.m[2], N.FR.m[3]]; va(a.a - 9); va(b.de + 9); va(b.a + 9); } finally { toast = t0; SRV_OFF = off; } return dit.some(t => /fini son trajet.*Le Feu/.test(t)) && dit.some(t => /nouveau trajet : Le Feu/.test(t)) || dit; });
  await verif(page, 'La carte ne montre pas le bateau fantôme', () => { mer(); const voit = () => { const c = document.createElement('canvas'), x = c.getContext('2d'); let n = 0; x.fillText = t => { if (t === '👻') n++; }; MER2.dessine(c, 580); return n; }; timeForcedX = 0; S.timeMode = 'day'; N.FAN.force = 0; const jour = voit(); N.FAN.force = srvNow() + 3e5; const nuit = voit(); return !jour && nuit === 1 || [jour, nuit]; });
  await verif(page, 'Le trésor du bateau fantôme n’arrive pas', () => { travel('k2_mer', 'center', '', () => {}, 'glisse'); timeForcedX = 0; S.timeMode = 'night'; N.FAN.force = srvNow() + 3e5; N.mettre(180, 0, 0); up(3); const or = S.gold; for (let i = 0; i < 1500 && !N.D().ft && N.FAN.g; i++) { const f = N.fanOu(); /* juste derrière lui */ N.BT.x = player.pos.x = f.x - Math.sin(f.h) * 20; N.BT.z = player.pos.z = f.z - Math.cos(f.h) * 20; update(1 / 30); } return N.D().ft === 1 && S.gold > or || [N.D().ft, N.FAN.t]; });
  await verif(page, 'Une cinématique ne va pas au bout', async () => { N.descendre(); travel('ile_depart', 'center', '', () => {}, 'glisse'); const r = []; for (const id of ['hub_pirate', 'hub_celeste', 'hub_abysses', 'ile_depart']) { travel(id, 'dock', '', null, 'voyage'); for (let i = 0; i < 900 && voyage && !voyage.ending; i++) voyTick(1 / 20); await pause(800); if (worldId !== id) r.push([id, worldId]); } return !r.length || r; });
};
const telephone = async () => {
  const page = await ouvrir({viewport: {width: 800, height: 400}, hasTouch: true, isMobile: true}); page.on('pageerror', e => verifie(false, 'erreur de page : ' + e.message)); await prepare(page);
  await verif(page, 'Graphismes normaux : on n’arrive pas sur l’île', async () => { setGfx('normal'); mer(); const o = MER2.ile('hub_pirate'); N.mettre(o.X + o.bord(0) + 20, o.Z, -Math.PI / 2); for (let i = 0; i < 600 && !MER2.part && worldId === 'k2_mer'; i++) { barreVers(-Math.PI / 2); update(1 / 30); } await pause(1500); up(5); return worldId === 'hub_pirate' && !MER2.large || worldId; });
  await verif(page, 'Téléphone : un bouton du bateau sort de l’écran ou en cache un autre', async () => { setGfx('eleve'); mer(); N.mettre(110, 0, 0); up(20); await pause(50); const l = [...document.querySelectorAll('#bar286 .btn')].map(b => b.getBoundingClientRect()), bu = ['bUp', 'bDown', 'joy'].map(i => document.getElementById(i)).filter(b => b && b.offsetParent).map(b => b.getBoundingClientRect()); return l.length === 4 && l.every(r => r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && !bu.some(q => q.left < r.right && r.left < q.right && q.top < r.bottom && r.top < q.bottom)) || l.map(r => [r.left, r.top, r.right, r.bottom]); });
  await verif(page, 'Téléphone : la longue-vue ne montre pas d’île', () => { N.descendre(); travel('ile_depart', 'center', '', () => {}, 'glisse'); up(3); N.longue(0, 3, R); up(20); const t = document.querySelector('#lv286 .nom').textContent; N.ferme(); up(3); return / m$/.test(t) && !document.getElementById('lv286') || t; });
};
await Promise.all([mer(), amis(), telephone()]);
await browser.close();
server.close();
if (out.length) { console.error(`Grande Mer : ${out.length} problème(s)\n- ` + out.join('\n- ')); process.exit(1); }
console.log('Grande Mer : îles, bateau, équipage, montgolfière, plongée et cinématiques vérifiés.');
process.exit(0);
