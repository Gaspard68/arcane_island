/*
 * /traverser (les rois et les admins) : on vole à travers les murs, et on peut toujours redescendre.
 * Ouvre le vrai jeu dans Chrome, comme un PC puis comme un téléphone, et vérifie que :
 * Alt et le bouton ▼ descendent jusqu'au sol, F atterrit et on y reste, on redécolle avec Maj ou ▲,
 * et une touche Maj « oubliée » quand on quitte la fenêtre ne bloque pas la descente.
 * Lancer : node tests/browser/descendre.mjs   (CHROME=/chemin/vers/chrome si besoin)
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
/* laisse passer des secondes de jeu, puis donne la hauteur au-dessus du sol */
const attend = (page, s) => page.evaluate(n => { for (let i = 0; i < n * 60; i++) update(1 / 60); return {h: (player.jy || 0) - groundAt(player.pos.x, player.pos.z), vole: !!player.soar, traverse: AX.ghost}; }, s);
const auSol = (e, texte) => verifie(e.h < 0.05 && !e.vole && e.traverse, `${texte} ${JSON.stringify(e)}`);
const enVol = (e, texte) => verifie(e.h > 5 && e.vole && e.traverse, `${texte} ${JSON.stringify(e)}`);

const pc = async () => {
  const page = await ouvrir({viewport: {width: 640, height: 360}}), k = page.keyboard;
  enVol(await attend(page, 3), 'PC : /traverser ne fait pas voler');
  await k.down('Alt'); auSol(await attend(page, 3), 'PC : Alt ne descend pas jusqu’au sol'); await k.up('Alt');
  auSol(await attend(page, 3), 'PC : on redécolle tout seul après Alt');
  await k.down('Shift'); enVol(await attend(page, 2), 'PC : Maj ne fait pas redécoller'); await k.up('Shift');
  await k.press('f'); auSol(await attend(page, 9), 'PC : F ne fait pas atterrir');
  await k.press('f'); enVol(await attend(page, 3), 'PC : F ne fait pas redécoller');
  await k.down('Shift'); await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await k.down('Alt'); auSol(await attend(page, 6), 'PC : Maj reste bloquée quand on quitte la fenêtre'); await k.up('Alt'); await k.up('Shift');
  const pied = await page.evaluate(() => { const c = {x: player.pos.x, z: player.pos.z, r: 2, top: 6}; colliders.push(c); for (let i = 0; i < 60; i++) update(1 / 60); colliders.splice(colliders.indexOf(c), 1); return player.jy; });
  verifie(pied < 0.6, `PC : on monte sur l'obstacle au lieu de le traverser (${pied})`);
};
const telephone = async () => {
  const page = await ouvrir({viewport: {width: 800, height: 400}, hasTouch: true, isMobile: true});
  const doigt = (id, type) => page.evaluate(([i, t]) => { const b = document.getElementById(i); if (getComputedStyle(b).display === 'none') return; b.dispatchEvent(new Event(t, {cancelable: true})); }, [id, type]);
  enVol(await attend(page, 3), 'Téléphone : /traverser ne fait pas voler');
  await doigt('bDown', 'touchstart'); auSol(await attend(page, 3), 'Téléphone : ▼ ne descend pas jusqu’au sol'); await doigt('bDown', 'touchend');
  await doigt('bUp', 'touchstart'); enVol(await attend(page, 2), 'Téléphone : ▲ ne fait pas redécoller'); await doigt('bUp', 'touchcancel');
  await doigt('bDown', 'touchstart'); auSol(await attend(page, 5), 'Téléphone : ▲ reste bloqué quand le téléphone interrompt le doigt'); await doigt('bDown', 'touchend');
};
await Promise.all([pc(), telephone()]);
await browser.close();
server.close();
if (out.length) { console.error(`Descendre : ${out.length} problème(s)\n- ` + out.join('\n- ')); process.exit(1); }
console.log('Descendre : /traverser vérifié sur PC et sur téléphone.');
process.exit(0);
