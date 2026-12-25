/*
 * Le jeu sur un iPhone SE (375 × 667), debout et couché, plein écran et dans Safari (avec les barres du navigateur).
 * Ouvre le vrai jeu dans Chrome à cette taille et vérifie que rien n'est caché ni coupé :
 * les boutons ▲ ▼ du vol, la fiche du joueur, la barre du boss, la roue des émotions, les mini-jeux et les champs à remplir.
 * Lancer : node tests/browser/iphone-se.mjs   (CHROME=/chemin/vers/chrome si besoin)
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
const TAILLES = {'debout': [375, 667], 'debout dans Safari': [375, 553], 'couché': [667, 375], 'couché dans Safari': [667, 331]};
const out = [];

/* eslint-disable no-undef */
async function essai(nom, [width, height]) {
  const page = await (await browser.newContext({viewport: {width, height}, hasTouch: true, isMobile: true})).newPage();
  await page.addInitScript(() => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); localStorage.setItem('arcaneIsles.lang', 'fr'); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil: 'load', timeout: 120000});
  await page.waitForFunction(() => { try { return running === true && !!W; } catch { return false; } }, null, {timeout: 60000});
  const pb = await page.evaluate(async () => {
    const pb = [], wait = ms => new Promise(ok => setTimeout(ok, ms)), $id = id => document.getElementById(id), couche = innerWidth > innerHeight;
    try { tutoStop(true); } catch (e) { void e; } closePanel(); renderer.render = () => {}; /* le décor n'est pas dessiné : le test est bien plus rapide */
    const rect = e => { if (!e || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') return null; const r = e.getBoundingClientRect(); return r.width > 3 ? r : null; };
    const dedans = r => r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
    const touche = (a, b, m = 3) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > m && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > m;
    /* tous les boutons de l'écran : dans l'écran, et jamais l'un sur l'autre */
    const boutons = quand => {
      const L = ['bMenu', 'bChat', 'confortWheel', 'mini', 'clock', 'save207', 'stats', 'bossBar'].map(id => [id, rect($id(id))]).concat([...document.querySelectorAll('#mbtns button')].map(b => [b.id, rect(b)])).filter(x => x[1]);
      const j = rect($id('joyBase')); if (j) L.push(['joystick', {left: j.left + 10, right: j.right - 10, top: j.top + 10, bottom: j.bottom - 10}]);
      L.forEach(([a, r], i) => { if (!dedans(r)) pb.push(`${quand} : ${a} sort de l'écran`); L.slice(i + 1).forEach(([b, q]) => { if (touche(r, q) && !(a === 'stats' && b === 'joystick')) pb.push(`${quand} : ${a} et ${b} se chevauchent`); }); });
    };
    await wait(2200); boutons('au départ');
    document.body.classList.add('statsOpen'); touchLayout(); await wait(2200); boutons('fiche ouverte');
    document.body.classList.remove('statsOpen');
    ['bFly', 'bUp', 'bDown', 'bSp'].forEach(id => { $id(id).style.display = 'block'; }); touchLayout(); await wait(2200); boutons('en vol');
    if (!rect($id('bUp')) || !rect($id('bDown'))) pb.push('en vol : ▲ ▼ absents');
    $id('bossName').textContent = 'Seigneur du Néant primordial'; $id('bossBar').style.display = 'block'; touchLayout(); await wait(2200);
    if (!rect($id('bossBar'))) pb.push('boss : barre absente'); boutons('contre un boss');
    ['bFly', 'bUp', 'bDown', 'bSp', 'bossBar'].forEach(id => { $id(id).style.display = 'none'; });
    /* la roue des émotions et ses messages rapides */
    $id('confortWheel').click(); await wait(100);
    const roue = [...document.querySelectorAll('[data-em],[data-qm]')]; if (roue.length < 10) pb.push('roue des émotions absente');
    roue.forEach(b => { if (!dedans(b.getBoundingClientRect())) pb.push(`roue : « ${b.textContent.trim()} » coupé`); });
    document.querySelector('[data-em="stop"]').click();
    /* mini-jeu caché : le bouton Jouer se voit sans faire défiler */
    startMinigame(Object.keys(MINIGAMES)[0]); await wait(100); if (!dedans($id('mgGo').getBoundingClientRect())) pb.push('mini-jeu : bouton Jouer hors de l’écran'); $id('mgLater').click();
    /* jeux dessinés : tout l'écran est utilisé */
    for (const c of ['/bowling', '/golf', '/luge', '/dames']) {
      CMDS[c]('', [c]); await wait(150); const w = $id('mj2Wrap'), r = w && w.querySelector('canvas').getBoundingClientRect();
      if (!r) { pb.push(`${c} ne s'ouvre pas`); continue; }
      if (!dedans(r)) pb.push(`${c} : le jeu sort de l'écran`);
      if (couche && r.height < innerHeight * 0.55) pb.push(`${c} : jeu trop petit (${Math.round(r.width)} × ${Math.round(r.height)})`);
      if (!dedans($id('mj2Quit').getBoundingClientRect())) pb.push(`${c} : bouton Quitter hors de l'écran`);
      $id('mj2Quit').click(); await wait(50);
    }
    /* champs à remplir : assez hauts pour le doigt */
    for (const k of ['stable', 'b093', 'nx_bebe', 'confort_garde']) { openPanel(k); await wait(50); document.querySelectorAll('#panelBody input[type="text"],#panelBody input:not([type]),#panelBody select').forEach(i => { const h = i.getBoundingClientRect().height; if (h && h < 32) pb.push(`fenêtre ${k} : champ de ${Math.round(h)} px de haut`); }); closePanel(); }
    return pb;
  });
  pb.forEach(x => out.push(`${nom} : ${x}`));
  await page.context().close();
}
await Promise.all(Object.entries(TAILLES).map(([n, t]) => essai(n, t)));
await browser.close();
server.close();
if (out.length) { console.error(`iPhone SE : ${out.length} problème(s)\n- ` + out.join('\n- ')); process.exit(1); }
console.log('iPhone SE : debout et couché, rien n’est caché ni coupé.');
process.exit(0);
