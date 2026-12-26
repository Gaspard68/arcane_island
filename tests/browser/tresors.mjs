/*
 * Les trésors cachés (à creuser avec une pelle) : seulement sur les îles, et 1 fois sur 3.
 * Ouvre le vrai jeu dans Chrome et vérifie : le tirage tombe bien 1 fois sur 3, il reste le même quand on sort et qu'on revient,
 * toute la session a le même, et les endroits qui ne sont pas des îles (donjon, arènes, maisons…) n'ont jamais de trésor.
 * Lancer : node tests/browser/tresors.mjs   (CHROME=/chemin/vers/chrome si besoin)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ouvrir} from './navigateur.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CDN = (process.env.GAME_CDN_MAP && JSON.parse(fs.readFileSync(process.env.GAME_CDN_MAP, 'utf8'))) || {}; /* pour tester sans internet : adresse du CDN → fichier local */


const server = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/') {
    let h = fs.readFileSync(path.join(ROOT, 'resources/game/index.html'), 'utf8');
    for (const [a, b] of Object.entries(CDN)) h = h.split(a).join('/_cdn/' + encodeURIComponent(b));
    r.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
    return r.end(h);
  }
  if (u.pathname.startsWith('/_cdn/')) { r.writeHead(200, {'Content-Type': 'application/javascript'}); return r.end(fs.readFileSync(decodeURIComponent(u.pathname.slice(6)))); }
  if (u.pathname.startsWith('/api/')) {
    const p = u.pathname.slice(4);
    const j = p === '/me' ? {pseudo: 'Testeur', admin: true, save: null, saved_at: 1, view_only: false} : p === '/save/stamp' ? {saved_at: 1} : {ok: true, things: [], list: [], items: [], players: [], data: [], rows: [], users: [], messages: [], saves: []};
    r.writeHead(200, {'Content-Type': 'application/json', Date: new Date().toUTCString()});
    return r.end(JSON.stringify(j));
  }
  const f = path.join(ROOT, 'public', decodeURIComponent(u.pathname));
  if (f.startsWith(path.join(ROOT, 'public')) && fs.existsSync(f) && fs.statSync(f).isFile()) { r.writeHead(200); return r.end(fs.readFileSync(f)); }
  r.writeHead(404); r.end();
});
await new Promise(ok => server.listen(0, ok));
const browser = await ouvrir();
const page = await (await browser.newContext({viewport: {width: 640, height: 360}})).newPage();
const erreurs = [];
page.on('pageerror', e => erreurs.push(e.message));
await page.addInitScript(() => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); localStorage.setItem('arcaneIsles.lang', 'fr'); });
await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil: 'load', timeout: 120000});
await page.waitForFunction(() => { try { return running === true && !!W; } catch { return false; } }, null, {timeout: 40000});

/* eslint-disable no-undef */
const {out, bilan} = await page.evaluate(() => {
  const out = [], verifie = (ok, t) => { if (!ok) out.push(t); };
  try { tutoStop(true); } catch (e) { void e; }
  renderer.render = () => {}; requestAnimationFrame = () => 0; closePanel(); S.treasures = {};
  const cache = () => TR.live.some(L => L.wg === worldGroup && !L.spawned), va = id => { buildWorld(id); return cache(); };
  /* avance l'horloge de quart d'heure en quart d'heure, jusqu'à un tirage gagné (ou perdu) pour cet endroit */
  const jusqua = (id, gagne) => { for (let i = 0; i < 200; i++) { if (tresorTire(id) === gagne) return true; SRV_OFF += TREASURE_RESPAWN_MS; } return false; };

  /* 1 fois sur 3 */
  const iles = Object.keys(WORLDS).filter(tresorIle), off = SRV_OFF; let n = 0, oui = 0, min = 1, max = 0;
  for (let q = 0; q < 300; q++) { SRV_OFF = off + q * TREASURE_RESPAWN_MS; for (const id of iles) { n++; if (tresorTire(id)) oui++; } }
  for (const id of iles) { let k = 0; for (let q = 0; q < 3000; q++) { SRV_OFF = off + q * TREASURE_RESPAWN_MS; if (tresorTire(id)) k++; } min = Math.min(min, k / 3000); max = Math.max(max, k / 3000); }
  SRV_OFF = off;
  verifie(Math.abs(oui / n - 1 / 3) < 0.02, `le trésor apparaît ${(oui / n * 100).toFixed(1)} % du temps au lieu de 33 %`);
  verifie(min > 0.28 && max < 0.39, `des îles ont plus de chance que d'autres : de ${min} à ${max}`);

  /* sur les vraies îles : là quand le tirage est gagné, absent sinon, et pareil quand on revient */
  for (const id of ['hub_origine', 'plaines', 'ile_boss', 'ileguilde', 'ile_mystere']) {
    verifie(tresorIle(id), `${id} devrait compter comme une île`);
    verifie(jusqua(id, true) && va(id) && va(id), `${id} : pas de trésor alors que le tirage est gagné`);
    verifie(jusqua(id, false) && !va(id) && !va(id), `${id} : un trésor alors que le tirage est perdu`);
  }
  /* jamais ailleurs, même quand le tirage est gagné */
  const PAS = ['donjon_ombres', 'grotte_secrete', 'explo3_grotte', 'arene', 'arene_marbre', 'arene_cristal', 'combat2_arene', 'raid_guilde', 'social2_boss', 'k2_boss233', 'temple_enigmes', 'labyrinthe', 'compa2_obstacles', 'combat3_baie',
    'ville_engloutie', 'explo3_ciel', 'hippodrome', 'tour_epreuves', 'maison_forge', 'chez_moi', 'mine_base', 'mine_or', 'grottes', 'fourmiliere', 'bibliotheque'];
  for (const id of PAS) { verifie(WORLDS[id] && !tresorIle(id), `${id} ne devrait pas compter comme une île`); verifie(jusqua(id, true) && !va(id), `${id} : un trésor caché alors que ce n'est pas une île`); }

  /* en session : le même tirage pour tout le monde, et un trésor trouvé ne revient pas avant 15 min */
  const MPo = MP.on, MPs = MP.session, MPm = MP.me; MP.on = true; MP.session = {id: 42}; TR.sid = 42; TR.map = {};
  const vu = moi => { MP.me = moi; return iles.map(id => tresorTire(id)).join(); }; verifie(vu('Alice') === vu('Bob'), 'deux joueurs de la même session n’ont pas les mêmes trésors');
  jusqua('plaines', true); va('plaines'); trSync({}); verifie(cache(), 'le trésor de la session disparaît à la synchronisation');
  trSync({plaines: {n: 1, until: srvNow() + TREASURE_RESPAWN_MS, by: 'Bob'}}); verifie(!cache(), 'un trésor trouvé par un autre joueur reste affiché');
  jusqua('plaines', false); va('plaines'); trSync({}); verifie(!cache(), 'la synchronisation fait apparaître un trésor alors que le tirage est perdu');
  jusqua('donjon_ombres', true); va('donjon_ombres'); trSync({}); verifie(!cache(), 'la synchronisation fait apparaître un trésor dans le donjon');
  /* un coffre qu'un admin fait apparaître marche partout où il marchait */
  verifie(!!spawnTreasure({key: 'donjon_ombres#1', x: 3, z: 3}), 'le coffre d’un admin n’apparaît plus');
  MP.on = MPo; MP.session = MPs; MP.me = MPm; SRV_OFF = off;
  return {out, bilan: `${iles.length} îles, trésor ${(oui / n * 100).toFixed(1)} % du temps, jamais dans les ${Object.keys(WORLDS).length - iles.length} autres endroits`};
});
/* eslint-enable no-undef */
if (erreurs.length) out.push('erreurs : ' + [...new Set(erreurs)].join(' | '));
await browser.close();
server.close();
if (out.length) { console.error(`Trésors cachés : ${out.length} problème(s)\n- ` + out.join('\n- ')); process.exit(1); }
console.log('Trésors cachés : ' + bilan + '.');
process.exit(0);
