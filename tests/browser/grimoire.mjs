/*
 * Le Grimoire du Néant : la même onde que le disque, en 10 fois plus grand.
 * Ouvre le vrai jeu dans Chrome et vérifie qu'un seul coup bat tous les monstres à 125 unités (50 m) à la ronde, devant comme derrière,
 * même un boss avec énormément de vie ; que ceux qui sont plus loin ne sont pas touchés ; et que les filons éloignés restent en place.
 * Lancer : node tests/browser/grimoire.mjs   (CHROME=/chemin/vers/chrome si besoin)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const CDN = (process.env.GAME_CDN_MAP && JSON.parse(fs.readFileSync(process.env.GAME_CDN_MAP, 'utf8'))) || {}; /* pour tester sans internet : adresse du CDN → fichier local */

/* le serveur garde ce qui est posé, comme le vrai */
let choses = [], numero = 0;
const server = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  let corps = '';
  q.on('data', d => { corps += d; });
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
      const enleve = p.match(/^\/admin\/choses\/(\d+)\/enlever$/);
      if (p === '/admin/choses' && q.method === 'POST') choses.push({...JSON.parse(corps), id: ++numero, by: 'Testeur'});
      if (enleve) choses = choses.filter(t => t.id !== +enleve[1]);
      const monde = p.match(/^\/monde\/([a-z0-9_]+)\/choses$/);
      const j = p === '/admin/choses' ? {id: numero} : enleve ? {ok: true} : monde ? {things: choses.filter(t => t.world === monde[1])} : p === '/serveur' ? {now: Date.now(), closed: {}, bonus: {}, rules: {}, gone: [], shows: [], things: `${choses.length}-${numero}`, mod: true} : p === '/me' ? {pseudo: 'Testeur', admin: true, owner: true, root: false, save: null, saved_at: 1, view_only: false} : p === '/save/stamp' ? {saved_at: 1} : {ok: true, things: [], list: [], items: [], players: [], data: [], rows: [], users: [], messages: [], saves: []};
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
  await page.evaluate(() => { try { tutoStop(true); } catch (e) { void e; } wxKind = () => 'soleil'; WX.world = null; /* beau temps tout de suite. Sinon la météo change toutes les 6 minutes : une tempête de sable pousserait le joueur pendant le test */ renderer.render = () => {}; requestAnimationFrame = () => 0; closePanel(); mgOpen = false; enemies.forEach(e => { e.dead = true; e.respawn = 1e9; }); const st = document.createElement('style'); st.textContent = '#tuto{display:none!important}'; document.head.append(st); S.cheats = true;  });
  return page;
}
const page = await ouvrir({viewport: {width: 640, height: 360}});
const erreurs = [];
page.on('pageerror', e => erreurs.push(e.message));
const r = await page.evaluate(() => {
  const o = {}; buildWorld('plaines'); player.pos.set(0, 0, 0);
  const portee = WEAPONS.grimoire.range; o.rapport = portee / WEAPONS.disque.range;
  giveWeapon('grimoire', 1, 1); S.slot = S.weapons.indexOf('grimoire'); o.enMain = curWeaponId();
  const L = enemies.slice(0, 6); o.assez = L.length === 6;
  L.forEach((e, i) => { e.dead = false; e.maxHp = e.hp = 1e12; const a = i * Math.PI / 3, d = i === 5 ? portee + 20 : i === 4 ? 3 : 30 + i * 28; e.pos.set(Math.sin(a) * d, 0, Math.cos(a) * d); });
  L[0].def = Object.assign({}, L[0].def, {boss: true});
  enemies.slice(6).forEach(e => { e.dead = true; e.respawn = 1e9; });
  const loin = oreNodes.find(n => !(n.respawn > 0)); if (loin) { loin.pos.set(60, 0, 0); loin.hits = 0; }
  o.effets = fxs.length;
  releaseAttack('grimoire', WEAPONS.grimoire, 'book');
  o.effets = fxs.length - o.effets; o.morts = L.map(e => e.dead); o.filon = loin ? loin.hits : 0;
  return o;
});
verifie(r.enMain === 'grimoire' && r.assez, 'le test n’a pas pu se préparer : ' + JSON.stringify(r));
verifie(r.rapport === 10, `l’onde du grimoire fait ${r.rapport} fois celle du disque, au lieu de 10`);
verifie(r.morts.slice(0, 5).every(Boolean), 'un monstre à portée a survécu : ' + r.morts);
verifie(!r.morts[5], 'un monstre hors de portée a été touché');
verifie(r.filon === 0, 'un filon éloigné a été touché');
verifie(r.effets > 0, 'l’onde ne se voit pas');
verifie(!erreurs.length, 'erreurs dans la page : ' + erreurs.join(' | '));
await browser.close(); server.close();
if (out.length) { console.error('✗ ' + out.join('\n✗ ')); process.exit(1); }
console.log('✓ Le Grimoire du Néant bat tout à 50 m à la ronde, en un coup');
