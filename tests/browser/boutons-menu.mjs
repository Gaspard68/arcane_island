/*
 * Les boutons du menu, en haut à droite de l'écran d'un ordinateur.
 * Ouvre le vrai jeu dans Chrome à plusieurs tailles d'écran et de boutons, avec 4 et 6 boutons choisis, et vérifie que :
 * aucun bouton ne touche le bord de l'écran ni n'en cache un autre, les menus tiennent sur une ligne, les listes ouvertes restent entières,
 * et que le menu déplacé (Place des boutons) garde sa hauteur quand les quêtes se replient.
 * Lancer : node tests/browser/boutons-menu.mjs   (CHROME=/chemin/vers/chrome si besoin)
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
      const j = p === '/me' ? {pseudo: 'Testeur', admin: true, owner: false, root: false, save: null, saved_at: 1, view_only: false} : p === '/save/stamp' ? {saved_at: 1} : {ok: true, things: [], list: [], items: [], players: [], data: [], rows: [], users: [], messages: [], saves: []};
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
async function ouvrir(width, height) {
  const page = await (await browser.newContext({viewport: {width, height}})).newPage();
  await page.addInitScript(() => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); localStorage.setItem('arcaneIsles.lang', 'fr'); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil: 'load', timeout: 120000});
  await page.waitForFunction(() => { try { return running === true && !!W && !!document.getElementById('pins177'); } catch { return false; } }, null, {timeout: 60000});
  await page.evaluate(() => { try { tutoStop(true); } catch (e) { void e; } renderer.render = () => {}; requestAnimationFrame = () => 0; closePanel(); });
  return page;
}
/* ce qui ne va pas dans la disposition, en clair (rien si tout va bien) */
const defauts = (page, reglage) => page.evaluate(({pins, zoom, place}) => {
  K2.data('menu', {}).pins = pins.slice(1); ACTS.nx_pin({dataset: {k: pins[0]}}); closePanel();
  document.documentElement.style.setProperty('--bz96', zoom); document.body.classList.toggle('bz96', zoom !== 1);
  S.lay95 = place ? {PC: {topr: place}} : {}; lay95apply();
  const mal = [], nom = e => e.id || e.textContent.trim(), boite = e => e.getBoundingClientRect(), dehors = r => r.left < 8 || r.top < 8 || r.right > innerWidth - 8 || r.bottom > innerHeight - 8;
  const L = [...document.querySelectorAll('#pins177>.btn,.mcat177,#mini')].filter(e => e.offsetParent), tetes = L.filter(e => e.matches('.mcat177'));
  if (L.length !== pins.length + 6) mal.push(`${L.length} boutons au lieu de ${pins.length + 6}`);
  L.forEach((e, i) => { const a = boite(e); if (dehors(a)) mal.push(`${nom(e)} dépasse`); if (e.scrollWidth > e.clientWidth + 1) mal.push(`${nom(e)} : texte coupé`); L.slice(i + 1).forEach(f => { const b = boite(f); if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) mal.push(`${nom(e)} cache ${nom(f)}`); }); });
  if (new Set(tetes.map(e => Math.round(boite(e).top))).size !== 1) mal.push('les menus ne sont pas sur une seule ligne');
  tetes.forEach(e => { e.click(); if (dehors(boite(e.nextElementSibling))) mal.push(`la liste ${nom(e)} dépasse`); e.click(); });
  return mal;
}, reglage);

const SIX = ['bDash177', 'bNotif129', 'bag', 'stable', 'cmds', 'help'], QUATRE = ['bag', 'quests', 'stable', 'bNotif129'];
await Promise.all([[1024, 640], [1280, 720], [1536, 730], [1920, 1080]].map(async ([w, h]) => {
  const page = await ouvrir(w, h);
  for (const pins of [SIX, QUATRE]) for (const zoom of [1, 1.25]) for (const place of [null, {x: 0.95, y: 0.5}, {x: 0.02, y: 0.4, t: 0.1}]) {
    const mal = await defauts(page, {pins, zoom, place});
    verifie(!mal.length, `${w}×${h}, ${pins.length} boutons, taille ${zoom}, place ${JSON.stringify(place)} : ${mal.join(' ; ')}`);
  }
  /* une ancienne place à droite : le menu reprend son coin ; une place choisie : le haut ne bouge pas quand les quêtes se replient */
  const hauts = await page.evaluate(() => {
    document.body.classList.remove('bz96'); const haut = () => Math.round(document.getElementById('topr').getBoundingClientRect().top), q = document.getElementById('quests');
    S.lay95 = {PC: {topr: {x: 0.95, y: 0.5}}}; lay95apply(); const coin = haut();
    document.getElementById('hotbar').style.visibility = 'hidden'; q.style.height = '150px'; /* des quêtes dépliées, toujours de la même hauteur */
    S.lay95 = {PC: {topr: {x: 0.6, y: 0.5, t: 0.15}}}; lay95apply(); const avant = haut(); q.style.display = 'none'; lay95apply(); const apres = haut();
    return {coin, avant, apres, voulu: Math.round(innerHeight * 0.15)};
  });
  verifie(hauts.coin === 12, `${w}×${h} : une ancienne place laisse le menu à ${hauts.coin} px du haut`);
  verifie(hauts.avant === hauts.apres && Math.abs(hauts.avant - hauts.voulu) < 2, `${w}×${h} : le menu bouge quand les quêtes se replient (${hauts.avant} → ${hauts.apres} px)`);
  await page.close();
}));
await browser.close(); server.close();
if (out.length) { console.error('✗ ' + out.join('\n✗ ')); process.exit(1); }
console.log('✓ Boutons du menu : rien ne dépasse, rien ne se chevauche');
