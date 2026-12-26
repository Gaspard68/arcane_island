/*
 * Le jeu ne doit jamais démarrer avec des morceaux manquants.
 * 1. page lente : « Jouer sans compte » touché avant la fin du chargement attend la fin ; 2. page coupée par la connexion : elle se recharge ;
 * 3. toujours coupée : un message le dit, sans recharger sans fin.
 * Lancer : node tests/browser/chargement-lent.mjs   (CHROME=/chemin/vers/chrome si besoin)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const CDN = (process.env.GAME_CDN_MAP && JSON.parse(fs.readFileSync(process.env.GAME_CDN_MAP, 'utf8'))) || {}; /* pour tester sans internet : adresse du CDN → fichier local */


let mode = 'lente', pages = 0, suite = () => {};
const server = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  q.resume();
  q.on('end', async () => {
    if (u.pathname === '/') {
      let h = fs.readFileSync(path.join(ROOT, 'resources/game/index.html'), 'utf8');
      for (const [a, b] of Object.entries(CDN)) h = h.split(a).join('/_cdn/' + encodeURIComponent(b));
      r.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
      const m = h.indexOf('<script id="mod-z100');
      pages++;
      if (mode === 'coupee' && pages === 1) return r.end(h.slice(0, m)); /* la connexion s'arrête au milieu */
      if (mode === 'toujours') return r.end(h.slice(0, m));
      if (mode === 'lente') { r.write(h.slice(0, m)); await new Promise(ok => { suite = ok; }); return r.end(h.slice(m)); }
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
const ADRESSE = `http://127.0.0.1:${server.address().port}/`;
const nouvelle = async m => { mode = m; pages = 0; const page = await (await browser.newContext()).newPage(); return page; };
const pret = page => page.waitForFunction(() => window.PAGE_FINIE === true && document.readyState === 'complete', null, {timeout: 60000});

let page = await nouvelle('lente');
page.goto(ADRESSE, {waitUntil: 'load', timeout: 120000}).catch(() => {});
await page.waitForFunction(() => { try { return typeof pasPret === 'function' && !!document.getElementById('guestGo').onclick; } catch { return false; } }, null, {timeout: 60000});
await page.evaluate(() => document.getElementById('guestGo').click());
await page.waitForTimeout(800);
const avant = await page.evaluate(() => ({parti: running, texte: document.getElementById('loginErr').textContent}));
verifie(!avant.parti && avant.texte.includes('finit de charger'), `page lente : le jeu démarre trop tôt ${JSON.stringify(avant)}`);
suite();
await page.waitForFunction(() => running === true, null, {timeout: 60000}).catch(() => out.push('page lente : le jeu ne démarre pas après le chargement'));
verifie(await page.evaluate(() => typeof nd === 'function' && !!W && document.getElementById('loginErr').textContent === ''), 'page lente : il manque des morceaux du jeu');
await page.context().close();

page = await nouvelle('coupee');
await page.goto(ADRESSE, {waitUntil: 'load', timeout: 120000});
await pret(page).catch(() => out.push('page coupée : elle ne se recharge pas'));
verifie(pages === 2, `page coupée : ${pages} chargements au lieu de 2`);
await page.context().close();

page = await nouvelle('toujours');
await page.goto(ADRESSE, {waitUntil: 'load', timeout: 120000});
await page.waitForFunction(() => { try { return document.getElementById('loginErr').textContent.includes('recharge la page'); } catch { return false; } }, null, {timeout: 60000}).catch(() => out.push('page toujours coupée : pas de message'));
await page.waitForTimeout(1500);
verifie(pages === 3, `page toujours coupée : ${pages} chargements au lieu de 3`);
await browser.close();
server.close();
if (out.length) { out.forEach(t => console.log('✗ ' + t)); process.exit(1); }
console.log('✓ Page lente ou coupée : le jeu attend, ou se recharge, et ne démarre jamais incomplet.');
