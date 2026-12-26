/*
 * Un tricheur ne doit pas pouvoir faire exécuter son code chez les autres joueurs.
 * Ouvre le vrai jeu, puis lui fait recevoir des messages piégés d'un faux joueur (position, partie de baby-foot, objet forgé…)
 * et vérifie que rien ne s'exécute, qu'il ne peut pas prendre le nom d'un autre, ni devenir invisible.
 * Lancer : node tests/browser/messages-pieges.mjs   (CHROME=/chemin/vers/chrome si besoin)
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
      const j = p === '/me' ? {pseudo: 'Testeur', admin: false, owner: false, root: false, save: null, saved_at: 1, view_only: false} : p === '/save/stamp' ? {saved_at: 1} : {ok: true, me: 50, session: {id: 1}, things: [], list: [], items: [], players: [], data: [], rows: [], users: [], messages: [], saves: []};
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
const page = await (await browser.newContext()).newPage();
await page.addInitScript(() => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); localStorage.setItem('arcaneIsles.lang', 'fr'); });
await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil: 'load', timeout: 120000});
await page.waitForFunction(() => { try { return running === true && !!W; } catch { return false; } }, null, {timeout: 60000});
const r = await page.evaluate(async () => {
  const attend = ms => new Promise(ok => setTimeout(ok, ms)), piege = n => `<img src=x onerror="window.PIEGE=(window.PIEGE||'')+'${n} '">`;
  try { tutoStop(true); } catch (e) { void e; }
  MP.on = true; MP.me = 50; MP.session = {id: 1}; MP.players = [];
  const envoie = d => { RT.wch = {name: 'presence-test', trigger() {}}; RT.wkey = mpWorldKey(); RT.members.set(7, 'Tricheur'); rtStateIn(Object.assign({x: 2, z: 2, rot: 0, o: outfitKey, hp: 5, max: 5, lvl: 3}, d), {user_id: 7}); };
  /* 1. une partie de baby-foot dont le score est du code */
  buildWorld('k2_babyfoot'); MP.builtFor = worldGroup;
  envoie({});
  const at = srvNow() + 1000; NX.rx.go(7, {w: 'k2_babyfoot', at, sd: 4});
  let manche = null, vu = '';
  for (let i = 0; i < 16; i++) {
    envoie({nh: {w: 'k2_babyfoot', a: at, s: {p: [0, 0, 0, 0], g: [piege('score'), 0], w: 0, k: [0, 0, 0, 0, 0, 0, 0, 0], n: 0}, e: [[7, 0, 0, 0, 0], [50, 1, 1, 0, 0]]}});
    await attend(150); manche = NX.races.k2_babyfoot.phase; const h = document.getElementById('k2_babyfootH'); if (h) vu = h.innerHTML;
  }
  /* 2. les autres champs : titre, guilde, nom, monde, invisibilité */
  buildWorld('base'); MP.remotes.clear(); MP.builtFor = worldGroup;
  envoie({ti: piege('titre'), gt: piege('guilde'), pseudo: piege('nom'), id: 50, world: 'ailleurs', iv: 1, sp: 1, w: 'forge_test', wd: {b: 'epee', n: piege('objet'), name: piege('objet')}, g205: piege('groupe'), vb: piege('village')});
  await attend(600);
  const R = MP.remotes.get(7), iv = R && (R.p.iv || R.p.sp || 0);
  /* 3. un admin, lui, peut être invisible */
  rtMember({id: 7, info: {pseudo: 'Tricheur', a: 1}}); envoie({iv: 1}); const admin = MP.remotes.get(7).p.iv;
  const mots = rxClean({s: 'constructor', constructor: 1, l: ['<b>', 2.5, null], ok: 'L’épée d\'or & co'});
  return {admin, mots, manche, vu, piege: window.PIEGE || '', id: R && R.p.id, pseudo: R && R.p.pseudo, monde: R && R.p.world === mpWorldKey(), iv};
});
verifie(r.manche === 'on', `la partie de test n'a pas démarré ${JSON.stringify(r)}`);
verifie(!r.piege && !/<img/i.test(r.vu), `du code envoyé par un joueur s'exécute : ${r.piege} ${r.vu}`);
verifie(r.id === 7 && r.pseudo === 'Tricheur' && r.monde, `un joueur peut se faire passer pour un autre ${JSON.stringify(r)}`);
verifie(!r.iv, 'un joueur normal peut se rendre invisible');
verifie(r.admin === 1, 'un admin ne peut plus se rendre invisible');
verifie(JSON.stringify(r.mots) === JSON.stringify({s: '', l: ['‹b›', 2.5, null], ok: 'L’épée d\'or & co'}), `nettoyage ${JSON.stringify(r.mots)}`);
await browser.close();
server.close();
if (out.length) { out.forEach(t => console.log('✗ ' + t)); process.exit(1); }
console.log('✓ Les messages piégés des autres joueurs ne font rien.');
