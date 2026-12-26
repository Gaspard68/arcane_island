/*
 * Les portails : on doit toujours pouvoir revenir sur l'île principale.
 * Ouvre le vrai jeu dans Chrome et, dans un monde de chaque univers, pose le joueur dans le portail « Retour » sans le faire bouger :
 * il doit arriver sur l'île principale, en un seul voyage, même s'il n'a pas (ou plus) le niveau demandé par cette île.
 * Vérifie aussi que la carte de la Grande mine montre la caverne.
 * Et que les lieux fermés ou sous terre n'ont pas de mer autour, ni de pluie à l'intérieur, alors que les vraies îles les gardent.
 * Et que le bateau du quai est sur l'eau, sur toutes les îles.
 * Lancer : node tests/browser/portails.mjs   (CHROME=/chemin/vers/chrome si besoin)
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
      const j = p === '/me' ? {pseudo: 'Testeur', admin: false, owner: false, root: false, save: null, saved_at: 1, view_only: false} : p === '/save/stamp' ? {saved_at: 1} : {ok: true, things: [], list: [], items: [], players: [], data: [], rows: [], users: [], messages: [], saves: []};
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
const page = await (await browser.newContext({viewport: {width: 640, height: 360}})).newPage();
await page.addInitScript(() => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); localStorage.setItem('arcaneIsles.lang', 'fr'); });
await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil: 'load', timeout: 120000});
await page.waitForFunction(() => { try { return running === true && !!W; } catch { return false; } }, null, {timeout: 60000}); /* global running, W */

const res = await page.evaluate(async () => {
  /* eslint-disable no-undef */
  try { tutoStop(true); } catch (e) { void e; }
  renderer.render = () => {}; /* rien à regarder : on ne dessine pas, le test va plus vite */
  const wait = ms => new Promise(ok => setTimeout(ok, ms)), out = [];
  let n = 0;
  for (const u of Object.values(UNIVERSES)) {
    const id = (u.portals || []).find(k => WORLDS[k] && WORLDS[k].uni === WORLDS[u.hub].uni);
    if (!id) continue;
    n++; S.level = 1;
    buildWorld(id); S.world = id; closePanel(); mgOpen = false;
    enemies.forEach(e => { e.dead = true; e.respawn = 1e9; });
    const p = portals.find(q => q.target === u.hub);
    if (!p) { out.push(`${id} : pas de portail « Retour »`); continue; }
    const avant = travel.n || 0, t0 = performance.now();
    player.pos.set(p.pos.x, 0, p.pos.z); player.jy = 0; player.vy = 0; player.soar = false; player.portalLock = 0;
    while (worldId === id && performance.now() - t0 < 8000) { S.hp = maxHp(); await wait(30); }
    if (worldId !== u.hub) out.push(`${id} : on reste coincé (${(travel.n || 0) - avant} voyages lancés)`);
    else if ((travel.n || 0) - avant !== 1) out.push(`${id} : ${(travel.n || 0) - avant} voyages lancés au lieu d'un seul`);
    await wait(100);
  }
  /* un portail vers un monde trop fort reste fermé */
  S.level = 1; buildWorld('hub_enfer'); S.world = 'hub_enfer'; closePanel();
  const q = portals.find(o => WORLDS[o.target].req > 1);
  player.pos.set(q.pos.x, 0, q.pos.z); player.jy = 0; player.portalLock = 0; await wait(1500);
  if (worldId !== 'hub_enfer') out.push('un portail trop fort laisse passer un joueur de niveau 1');
  /* la carte de la Grande mine montre la caverne (roche, lac), pas un plan de maison */
  buildWorld('mine_base'); S.world = 'mine_base'; player.pos.set(0, 0, W.R - 9);
  const cv = document.createElement('canvas'); cv.width = cv.height = 150; const cx = cv.getContext('2d'); drawMap(cx, 150, false);
  const k = 69 / (shapeMax() + 6), couleur = (x, z) => '#' + [...cx.getImageData(Math.round(75 + x * k), Math.round(75 + z * k), 1, 1).data].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('');
  if (couleur(20, 20) !== '#5a524c') out.push(`carte de la Grande mine : pas de roche au milieu (${couleur(20, 20)})`);
  if (couleur(MINE_LAKE.x, MINE_LAKE.z) !== '#2f8fc4') out.push('carte de la Grande mine : pas de lac');
  /* pas de mer dans les lieux fermés ou sous terre : ni vagues, ni nage, ni pêche ; les vraies îles la gardent */
  SANS_MER.forEach(id => { if (!WORLDS[id]) out.push(`${id} : dans la liste des lieux sans mer, mais ce monde n'existe pas`); });
  const vagues = () => worldGroup.children.some(o => o.userData.isWaves);
  for (const id of Object.keys(WORLDS).filter(i => sansMer(i) && !WORLDS[i].interior)) {
    buildWorld(id); S.world = id; closePanel();
    if (vagues() || canSwim() || fishWaterAt(R + 90, 0)) out.push(`${id} : il y a la mer dans un lieu fermé`);
    if (sansCiel(id) && wxEnv() !== null) out.push(`${id} : il peut pleuvoir à l'intérieur`);
  }
  for (const id of ['plaines', 'ile_depart', 'base', 'commerce', 'k2_banquise']) {
    buildWorld(id); S.world = id; closePanel();
    if (!vagues() || !canSwim() || !fishWaterAt(R + 90, 0)) out.push(`${id} : une vraie île a perdu sa mer`);
    if (id !== 'k2_banquise' && wxEnv() !== 'air') out.push(`${id} : une vraie île a perdu sa météo`);
  }
  /* le bateau du quai flotte : aucune île n'a de terre sous son bateau (sinon : « ponton: true » dans WORLDS) */
  let bateaux = []; const poser = makeBoat;
  makeBoat = function (z) { const i = worldGroup.children.length; poser.apply(this, arguments); bateaux.push(worldGroup.children[i]); return z; };
  let quais = 0;
  for (const id of Object.keys(WORLDS)) {
    bateaux = []; buildWorld(id); S.world = id; closePanel();
    for (const b of bateaux) {
      quais++; b.updateMatrixWorld(true);
      const c = new THREE.Box3().setFromObject(b); let terre = 0;
      for (let z = c.min.z; z <= c.max.z; z += 0.5) for (let x = -3; x <= 3; x += 0.5) terre = Math.max(terre, edgeAt(x, z) - Math.hypot(x, z));
      if (terre > 0) out.push(`${id} : le bateau est posé sur l'île (${terre.toFixed(1)} m à l'intérieur de la côte)`);
    }
  }
  makeBoat = poser;
  if (quais < 30) out.push(`seulement ${quais} bateaux trouvés`);
  return {n, out};
});
await browser.close();
server.close();
if (!res.n || res.out.length) { console.error(`Portails : ${res.out.length} problème(s) sur ${res.n} univers\n- ` + res.out.join('\n- ')); process.exit(1); }
console.log(`Portails : retour vers l'île principale vérifié dans ${res.n} univers.`);
process.exit(0);
