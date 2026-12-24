/*
 * 2.255 : une vieille sauvegarde ne doit jamais casser le jeu.
 * Ouvre le vrai jeu (resources/game/index.html) dans Chrome avec des parties abîmées ou très anciennes,
 * et vérifie qu'il démarre et tourne sans nouvelle erreur par rapport à une partie neuve.
 * Lancer : node tests/browser/vieilles-sauvegardes.mjs   (CHROME=/chemin/vers/chrome si besoin)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const CDN = (process.env.GAME_CDN_MAP && JSON.parse(fs.readFileSync(process.env.GAME_CDN_MAP, 'utf8'))) || {}; /* pour tester sans internet : adresse du CDN → fichier local */
const TYPES = {'.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml'};

let current = null; /* la partie que le faux serveur renvoie */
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
    if (u.pathname.startsWith('/_cdn/')) { const f = decodeURIComponent(u.pathname.slice(6)); r.writeHead(200, {'Content-Type': 'application/javascript'}); return r.end(fs.readFileSync(f)); }
    if (u.pathname.startsWith('/api/')) {
      const p = u.pathname.slice(4);
      const j = p === '/me' ? {pseudo: 'Testeur', admin: false, owner: false, root: false, save: current, saved_at: 1, view_only: false} : p === '/save/stamp' ? {saved_at: 1} : {ok: true, things: [], list: [], items: [], players: [], data: [], rows: [], users: [], messages: [], saves: []};
      r.writeHead(200, {'Content-Type': 'application/json', Date: new Date().toUTCString()});
      return r.end(JSON.stringify(j));
    }
    const f = path.join(ROOT, 'public', decodeURIComponent(u.pathname));
    if (f.startsWith(path.join(ROOT, 'public')) && fs.existsSync(f) && fs.statSync(f).isFile()) { r.writeHead(200, {'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream'}); return r.end(fs.readFileSync(f)); }
    r.writeHead(404); r.end();
  });
});
await new Promise(ok => server.listen(0, ok));
const URL_JEU = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({executablePath: CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio']});

/* ouvre le jeu avec cette partie : renvoie les erreurs et l'état du jeu */
async function play(save) {
  current = save;
  const page = await (await browser.newContext({viewport: {width: 1280, height: 720}})).newPage();
  const errors = new Set();
  page.on('pageerror', e => errors.add(String(e.message).replace(/\d+/g, '#')));
  await page.addInitScript(() => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); localStorage.setItem('arcaneIsles.lang', 'fr'); });
  await page.goto(URL_JEU, {waitUntil: 'load', timeout: 120000});
  await page.waitForTimeout(7000);
  const st = await page.evaluate(async () => {
    /* eslint-disable no-undef */
    const t0 = typeof time === 'number' ? time : null;
    await new Promise(ok => setTimeout(ok, 1500));
    let json = null; try { json = JSON.parse(JSON.stringify(S)); } catch (e) { json = null; }
    return {running: typeof running !== 'undefined' && running, ticking: typeof time === 'number' && time !== t0, save: json};
  }).catch(e => ({running: false, ticking: false, save: null, evalError: e.message}));
  await page.context().close();
  return {errors, ...st};
}

const fresh = await play(null);
if (!fresh.running || !fresh.save) { console.error('Le jeu ne démarre pas avec une partie neuve.', fresh); process.exit(1); }
for (const e of (await play(null)).errors) fresh.errors.add(e); /* deux parties neuves : les erreurs « normales » du faux serveur ne comptent pas */
const base = fresh.save;
const keys = Object.keys(base);
const cases = {
  'partie vide': {},
  'toute première version (1.0)': {level: 5, gold: 120, xp: 3, weapons: ['epee'], sel: 0, mounts: [], quests: {}, done: {}},
  'listes à la place des objets': Object.fromEntries(keys.map(k => [k, Array.isArray(base[k]) ? base[k] : (base[k] && typeof base[k] === 'object' ? [] : base[k])])),
  'tout à null': Object.fromEntries(keys.map(k => [k, null])),
  'nombres en texte': Object.fromEntries(keys.map(k => [k, typeof base[k] === 'number' ? String(base[k]) : base[k]])),
  'clés inconnues d’un futur module': {...base, zz_futur: {a: [1, 2, {b: null}]}, _inconnu: 'x'},
  'objets vidés': Object.fromEntries(keys.map(k => [k, base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) ? {} : base[k]])),
};

let failed = 0;
const check = r => ({r, extra: [...r.errors].filter(e => !fresh.errors.has(e))});
for (const [name, save] of Object.entries(cases)) {
  let {r, extra} = check(await play(save));
  if (!(r.running && r.ticking && r.save && !extra.length)) { const again = check(await play(save)); const seen = new Set(again.extra); extra = extra.filter(e => seen.has(e)); r = again.r.running ? again.r : r; } /* une erreur doit revenir deux fois pour compter */
  const ok = r.running && r.ticking && r.save && !extra.length;
  console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : ` — ${!r.running ? 'le jeu ne démarre pas ; ' : ''}${!r.ticking ? 'le jeu est figé ; ' : ''}${extra.slice(0, 5).join(' / ')}`}`);
  if (!ok) failed++;
}
await browser.close();
server.close();
if (failed) { console.error(`${failed} vieille(s) sauvegarde(s) cassent le jeu`); process.exit(1); }
console.log('Toutes les vieilles sauvegardes s’ouvrent sans casser le jeu.');
