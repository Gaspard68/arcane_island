/*
 * Déplacer les fenêtres et choisir leur taille : la bande à tirer, le bouton ⤢, tirer un bord ou le coin, deux fenêtres côte à côte, et la couleur de la bande.
 * Lancer : node tests/browser/taille-fenetres.mjs   (CHROME=/chemin/vers/chrome si besoin ; CAPTURES=dossier pour garder des images)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ecran, ouvrir} from './navigateur.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CDN = (process.env.GAME_CDN_MAP && JSON.parse(fs.readFileSync(process.env.GAME_CDN_MAP, 'utf8'))) || {}; /* pour tester sans internet : adresse du CDN → fichier local */
const TYPES = {'.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml'};

let role = 'joueur'; /* joueur ou roi */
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
      const j = p === '/me' ? {pseudo: 'Testeur', admin: role === 'roi', owner: role === 'roi', root: false, save: null, saved_at: 1, view_only: false} : p === '/save/stamp' ? {saved_at: 1} : {ok: true, things: [], list: [], items: [], players: [], data: [], rows: [], users: [], messages: [], saves: []};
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
const browser = await ouvrir();


const rate = [], verifie = (ok, quoi, vu) => { console.log(`${ok ? '✓' : '✗'} ${quoi}${ok ? '' : ` (${JSON.stringify(vu)})`}`); if (!ok) rate.push(quoi); };
const pres = (a, b, d = 3) => Math.abs(a - b) <= d;
async function jeu(options) {
  const page = await (await browser.newContext(options)).newPage();
  await page.addInitScript(() => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); localStorage.setItem('arcaneIsles.lang', 'fr'); });
  page.on('pageerror', e => verifie(false, 'erreur dans le jeu', e.message));
  await page.goto(URL_JEU, {waitUntil: 'load', timeout: 120000});
  await page.waitForFunction(() => typeof running !== 'undefined' && running && window.tailleFenetre, null, {timeout: 60000});
  /* le décor n'est pas redessiné pendant le test (très lent sans carte graphique) */
  await page.evaluate(() => { try { tutoStop(true); } catch (e) { void e; } renderer.render(scene, camera); const d = renderer.render; renderer.render = function (sc) { return sc === scene ? undefined : d.apply(this, arguments); }; const s = document.createElement('style'); s.textContent = '#panel{animation:none!important}'; document.head.append(s); });
  return page;
}
const boite = (page, id) => page.evaluate(i => { const e = document.getElementById(i); if (!e || !e.offsetWidth) return null; const r = e.getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height, d: r.right, b: r.bottom}; }, id);
const ouvre = (page, k) => page.evaluate(q => openPanel(q), k);
const tire = async (page, x, y, dx, dy) => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y + dy / 2); await page.mouse.move(x + dx, y + dy); await page.mouse.up(); await page.waitForTimeout(100); };
const image = async (page, nom) => { if (process.env.CAPTURES) await page.screenshot({path: path.join(process.env.CAPTURES, nom + '.png')}); };
const taille = async (page, v) => { if (!await page.$('#tai248b')) await page.click('#tai248'); await page.click(`#tai248b [data-v="${v}"]`); };

async function ordinateur() {
  const page = await jeu({viewport: {width: 1440, height: 900}, deviceScaleFactor: process.env.CAPTURES ? 2 : 1});
  await ouvre(page, 'account'); const n = await boite(page, 'panel'); verifie(n.w === 720 && n.h === 640, 'taille normale inchangée', n);
  await taille(page, 'petite'); let r = await boite(page, 'panel'); verifie(r.w === 480 && r.h === 440, 'petite', r); await image(page, 'petite');
  await taille(page, 'grande'); r = await boite(page, 'panel'); verifie(r.w === 1080 && r.h > 850, 'grande', r); await image(page, 'grande');
  await taille(page, 'plein'); r = await boite(page, 'panel'); verifie(r.w > 1420 && r.h > 880, 'tout l’écran', r);
  await taille(page, 'normale'); r = await boite(page, 'panel'); verifie(r.w === n.w && r.h === n.h, 'retour à la taille normale', r); await page.click('#tai248');
  /* le bord reste sous la souris ; lâcher dehors ne ferme pas la fenêtre */
  await tire(page, r.d + 3, 450, 100, 0); let s = await boite(page, 'panel'); verifie(s && pres(s.d, r.d + 100) && pres(s.h, r.h), 'tirer le bord droit', s);
  await tire(page, s.d - 6, s.b - 6, -150, -120); r = await boite(page, 'panel'); verifie(r && pres(r.d, s.d - 150) && pres(r.b, s.b - 120), 'tirer le coin', r);
  await tire(page, r.d + 3, 450, -900, 0); s = await boite(page, 'panel'); verifie(s && s.w === 340, 'jamais trop petite', s);
  await tire(page, s.x - 3, 450, -160, 0); s = await boite(page, 'panel');
  await page.evaluate(() => closePanel()); await ouvre(page, 'bag'); r = await boite(page, 'panel'); verifie(r.w === s.w, 'les autres fenêtres gardent la taille', [r, s]);
  verifie(await page.evaluate(() => JSON.parse(localStorage.getItem('arcaneIsles.fenetres')).seule.w) === s.w, 'la taille est enregistrée');
  await page.mouse.click(10, 450); verifie(!await boite(page, 'panel'), 'un clic à côté ferme toujours la fenêtre');

  /* deux fenêtres : la bande garde sa couleur, chacune a sa taille */
  await ouvre(page, 'bag'); const bande = i => page.evaluate(q => getComputedStyle(document.querySelector(q)).backgroundImage, i), sac = await bande('#panelHead');
  await page.click('#cot232'); verifie(await bande('#cote232 .tete232') === sac, 'la bande de la fenêtre à côté garde la couleur du sac', [await bande('#cote232 .tete232'), sac]);
  await ouvre(page, 'quests'); let g = await boite(page, 'cote232'), d = await boite(page, 'panel'); verifie(g.d < d.x && g.w === d.w, 'deux fenêtres sans chevauchement', [g, d]); await image(page, 'deux');
  await tire(page, g.d + 3, 450, 200, 0); let g2 = await boite(page, 'cote232'), d2 = await boite(page, 'panel'); verifie(pres(g2.d, g.d + 200) && d2.x >= g2.d + 15 && d2.w < d.w, 'agrandir celle de gauche serre celle de droite', [g2, d2]); await image(page, 'deux-tirees');
  await tire(page, d2.x + 6, d2.b - 6, -100, -80); g = await boite(page, 'cote232'); d = await boite(page, 'panel'); verifie(pres(d.x, d2.x - 100) && pres(d.b, d2.b - 80) && g.d <= d.x - 15, 'le coin de celle de droite', [g, d]);
  const quetes = await bande('#panelHead'); await page.click('#cote232 .corps232', {position: {x: 5, y: 5}}); await page.waitForTimeout(100); const g3 = await boite(page, 'panel'), d3 = await boite(page, 'cote232');
  verifie(await page.evaluate(() => panelOpen) === 'bag' && pres(g3.w, g.w) && pres(d3.w, d.w), 'changer de fenêtre active garde les tailles', [g, d, g3, d3]); verifie(await bande('#cote232 .tete232') === quetes && await bande('#panelHead') === sac, 'chaque bande garde sa couleur');
  await page.setViewportSize({width: 1120, height: 700}); let p, c; const tient = () => p.x >= 0 && c.d <= 1120 && p.d < c.x && p.y >= 0 && c.b <= 700; for (let i = 0; i < 25; i++) { await page.waitForTimeout(150); p = await boite(page, 'panel'); c = await boite(page, 'cote232'); if (tient()) break; } /* une machine lente met plus de temps à prévenir la page */ verifie(tient(), 'tout tient dans un écran plus petit', [p, c]);
  await page.evaluate(() => document.documentElement.classList.add('b094_dark')); await page.setViewportSize({width: 1440, height: 900}); await page.waitForTimeout(150); await image(page, 'deux-sombre');
  await page.click('[data-fin232]'); verifie(!await boite(page, 'cote232') && (await boite(page, 'panel')).w === s.w, 'fermer celle d’à côté rend la taille d’avant', await boite(page, 'panel'));
  await page.context().close();
}
async function deplacer() {
  const page = await jeu({viewport: {width: 1440, height: 900}, deviceScaleFactor: process.env.CAPTURES ? 2 : 1});
  await ouvre(page, 'account'); const n = await boite(page, 'panel'), bande = b => [b.x + 200, b.y + 25];
  await tire(page, ...bande(n), -250, 100); let r = await boite(page, 'panel'); verifie(r && pres(r.x, n.x - 250) && pres(r.y, n.y + 100) && r.w === n.w && r.h === n.h, 'déplacer une fenêtre', [n, r]); await image(page, 'deplacee');
  await tire(page, r.d + 3, 500, 80, 0); let s = await boite(page, 'panel'); verifie(pres(s.x, r.x) && pres(s.d, r.d + 80), 'déplacée puis agrandie à droite : la gauche ne bouge pas', [r, s]);
  await tire(page, s.x - 3, 500, -40, 0); r = await boite(page, 'panel'); verifie(pres(r.d, s.d) && pres(r.x, s.x - 40), 'agrandie à gauche : la droite ne bouge pas', [s, r]);
  await tire(page, ...bande(r), 1200, 800); s = await boite(page, 'panel'); verifie(s.d <= 1441 && s.b <= 900, 'jamais hors de l’écran', s);
  await page.evaluate(() => closePanel()); await ouvre(page, 'bag'); r = await boite(page, 'panel'); verifie(pres(r.d, s.d), 'la place est gardée', [s, r]);
  await page.setViewportSize({width: 1150, height: 700}); for (let i = 0; i < 25; i++) { await page.waitForTimeout(150); r = await boite(page, 'panel'); if (r.d <= 1151 && r.b <= 700) break; } /* une machine lente met plus de temps à prévenir la page */ verifie(r.x >= 0 && r.d <= 1151 && r.b <= 700, 'écran plus petit : toujours visible', r); await page.setViewportSize({width: 1440, height: 900});
  await page.click('#tai248'); await page.click('[data-place]'); r = await boite(page, 'panel'); verifie(pres(r.x + r.w / 2, 720), 'remettre à sa place', r); await page.click('#tai248'); await taille(page, 'normale'); await page.click('#tai248');
  /* deux fenêtres : l'active passe devant, un clic sur l'autre l'active sans rien bouger */
  await page.click('#cot232'); await ouvre(page, 'quests'); let g = await boite(page, 'cote232'); const d = await boite(page, 'panel');
  await tire(page, ...bande(g), 300, 60); let g2 = await boite(page, 'cote232'); verifie(pres(g2.x, g.x + 300) && pres(g2.y, g.y + 60) && await page.evaluate(() => panelOpen) === 'quests', 'déplacer la fenêtre d’à côté', [g, g2]);
  const dessus = (x, y) => page.evaluate(([a, b]) => { const e = document.elementFromPoint(a, b).closest('#panel,#cote232'); return e && e.id; }, [x, y]); verifie(await dessus(d.x + 60, d.y + 300) === 'panel', 'la fenêtre active passe devant'); await image(page, 'deux-deplacees');
  await page.mouse.click(g2.x + 100, g2.y + 25); await page.waitForTimeout(100); const a = await boite(page, 'panel'), c = await boite(page, 'cote232'); verifie(await page.evaluate(() => panelOpen) === 'bag' && pres(a.x, g2.x) && pres(a.y, g2.y) && pres(c.x, d.x), 'un clic sur la bande active la fenêtre sans la bouger', [g2, d, a, c]);
  await page.evaluate(() => closePanel()); verifie(await boite(page, 'cote232'), 'fermer l’active laisse l’autre visible'); await page.context().close();
}
async function telephone() {
  const page = await jeu({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: process.env.CAPTURES ? 2 : 1});
  await ouvre(page, 'account'); const n = await boite(page, 'panel'); verifie(!await boite(page, 'tai248'), 'téléphone : pas de bouton en plus dans la bande');
  await page.tap('#tai248_c [data-v="petite"]'); let r = await boite(page, 'panel'); verifie(r.h === 440 && r.w === n.w, 'téléphone : petite', [n, r]); await image(page, 'telephone-petite');
  await page.evaluate(() => CMDS['/taillefenetre']('plein')); r = await boite(page, 'panel'); verifie(r.h > 820 && r.x >= 0 && r.d <= 390, 'téléphone : tout l’écran', r);
  await page.evaluate(() => CMDS['/taillefenetre']('normale')); r = await boite(page, 'panel'); verifie(r.w === n.w && r.h === n.h, 'téléphone : normale', [n, r]);
  await page.context().close();
}
await Promise.all([ordinateur(), deplacer(), telephone()].map(p => p.catch(e => verifie(false, 'test arrêté', e.message))));
await browser.close();
server.close();
if (rate.length) { console.error(`${rate.length} problème(s) de taille de fenêtre`); process.exit(1); }
console.log('Déplacer et changer la taille des fenêtres : tout marche.');
