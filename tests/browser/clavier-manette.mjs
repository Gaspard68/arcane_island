/*
 * Le clavier à l'écran de la manette.
 * Ouvre le vrai jeu dans Chrome avec une fausse manette et vérifie que : le bouton central ouvre le clavier, la croix et le joystick changent de touche,
 * A écrit la lettre, Y fait Entrée (tchat, fenêtres, connexion), X efface, B ferme, et que la manette rejoue normalement après.
 * Lancer : node tests/browser/clavier-manette.mjs   (CHROME=/chemin/vers/chrome si besoin)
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
async function ouvrir(connexion, taille = {width: 1000, height: 640}) {
  const page = await (await browser.newContext({viewport: taille})).newPage();
  await page.addInitScript(c => { if (!c) localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); window.PAD = null; navigator.getGamepads = () => [window.PAD]; }, connexion);
  page.on('pageerror', e => out.push('erreur de page : ' + e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil: 'load', timeout: 120000});
  if (!connexion) await page.waitForFunction(() => { try { return running === true && !!W; } catch { return false; } }, null, {timeout: 60000});
  await page.evaluate(c => {
    /* le temps n'avance que quand le test le demande ; chaque « gamepadconnected » fait lire la manette une fois */
    if (!c) { try { tutoStop(true); } catch (e) { void e; } renderer.render = () => {}; closePanel(); mgOpen = false; }
    requestAnimationFrame = () => 0;
    const st = document.createElement('style'); st.textContent = '#tuto{display:none!important}'; document.head.append(st);
    PAD = {id: 'Test', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({length: 18}, () => ({pressed: false, value: 0}))};
    window.lire = () => window.dispatchEvent(new Event('gamepadconnected'));
    window.appui = i => { PAD.buttons[i].pressed = true; lire(); PAD.buttons[i].pressed = false; lire(); };
    /* va jusqu'à une touche avec la croix, comme un joueur */
    window.vers = t => { for (let l = 0; l < 5; l++) { for (let i = 0; i < 12; i++) { if (clav297.touche() === t) return true; appui(15); } appui(13); } throw new Error('touche introuvable à la croix : ' + t); };
    window.ecrire = s => { for (const t of s) { vers(t === ' ' ? 'espace' : t); appui(0); } };
    window.boite = () => !!document.getElementById('clav297');
    window.DIT = []; if (!c) { const rc = runCommand; runCommand = function (v) { DIT.push(v); return /^\//.test(v) ? rc.apply(this, arguments) : undefined; }; }
  }, connexion);
  return page;
}
const verif = (page, nom, f) => page.evaluate(f).then(r => verifie(r === true, `${nom} : ${JSON.stringify(r)}`), e => verifie(false, `${nom} : ${String(e.message).slice(0, 300)}`));
const jeu = async () => {
  const page = await ouvrir();
  await verif(page, 'Le bouton central n’ouvre pas le clavier dans le tchat', () => { appui(16); return clav297.on && boite() && chatOpen && document.activeElement.id === 'chatInput' && getComputedStyle(document.getElementById('clav297')).visibility === 'visible' || [clav297.on, chatOpen]; });
  await verif(page, 'A n’écrit pas la lettre, ou Y n’envoie pas le message', () => { ecrire('salut toi'); const v = document.getElementById('chatInput').value; appui(3); return v === 'salut toi' && DIT.join() === 'salut toi' && !chatOpen && !boite() || [v, DIT, chatOpen]; });
  await verif(page, 'Majuscule, accents, effacer ou curseur', () => { appui(16); const i = document.getElementById('chatInput'); appui(6); ecrire('ab'); const a = i.value; appui(6); appui(6); ecrire('cd'); const b = i.value; appui(6); appui(7); ecrire('é'); appui(7); const c = i.value; appui(2); const d = i.value; appui(4); appui(4); ecrire('z'); appui(5); appui(5); ecrire('/'); const e = i.value; appui(1); const r = [a, b, c, d, e, chatOpen, boite(), i.hasAttribute('inputmode')]; return r.join() === 'Ab,AbCD,AbCDé,AbCD,AbzCD/,false,false,false' || r; });
  await verif(page, 'Le joystick, ou un bouton gardé appuyé', async () => { appui(16); const t0 = clav297.touche(); PAD.axes[0] = 1; lire(); const t1 = clav297.touche(); lire(); const t2 = clav297.touche(); await new Promise(ok => setTimeout(ok, 450)); lire(); const t3 = clav297.touche(); PAD.axes[0] = 0; lire(); await new Promise(ok => setTimeout(ok, 450)); lire(); const t4 = clav297.touche(); appui(1); return t0 !== t1 && t1 === t2 && t2 !== t3 && t3 === t4 && !joy.active || [t0, t1, t2, t3, t4, joy.active]; });
  await verif(page, 'Le personnage bouge ou agit pendant qu’on écrit', () => { let n = 0; curInteract = {label: 'essai', action: () => { n++; }}; appui(16); PAD.axes[1] = -1; lire(); const j = joy.active; PAD.axes[1] = 0; lire(); appui(3); const a = n; curInteract = {label: 'essai', action: () => { n++; }}; appui(3); return !j && a === 0 && n === 1 || [j, a, n]; });
  await verif(page, 'Une commande à la manette', () => { appui(16); ecrire('/manette'); appui(3); const r = panelOpen; closePanel(); return r === 'b110' || r; });
  await verif(page, 'La case d’une fenêtre', () => { runCommand('/chercher'); lire(); const i = [...document.querySelectorAll('#panel input, .k2ov input')].find(clav297.ecrit); if (!i) return 'pas de case dans ' + panelOpen; const id = i.id; i.blur(); appui(16); if (!clav297.on || clav297.etat.id !== id) return ['pas ouvert', clav297.etat.id, id]; ecrire('or'); const v = document.getElementById(id).value; appui(1); const r = [v, boite(), !!panelOpen]; closePanel(); return r.join() === 'or,false,true' || r; });
  await verif(page, 'A sur une case, et Y qui n’ouvre pas le tchat', () => { openPanel('mer286'); const i = document.getElementById('ch291'); if (!i) return 'case absente'; for (const b of [13, 13, 14, 14, 14]) if (!i.classList.contains('padFocus')) appui(b); if (!i.classList.contains('padFocus')) return ['la croix n’atteint pas la case', (document.querySelector('.padFocus') || {}).outerHTML]; appui(0); const a = clav297.on; ecrire('pir'); const v = document.getElementById('ch291').value; appui(3); const r = [a, v, boite(), chatOpen]; closePanel(); return r.join() === 'true,pir,false,false' || r; });
  await verif(page, 'Une case de nombre a son pavé de chiffres', () => { openPanel('b110'); const d = document.createElement('div'); d.innerHTML = '<input id="essaiN" type="number"><textarea id="essaiT" maxlength="4"></textarea>'; document.getElementById('panelBody').prepend(d); let ch = 0; const n = d.firstChild, t = d.lastChild; n.addEventListener('change', () => { ch++; }); n.focus(); appui(16); const p = clav297.etat.page; ecrire('12.5'); appui(2); ecrire('7'); const v = n.value; appui(3); t.focus(); appui(16); ecrire('ab'); appui(3); ecrire('cd'); const w = t.value; appui(1); const r = [p, v, ch, w.replace('\n', '|'), boite(), chatOpen]; closePanel(); return r.join() === 'nombre,12.7,1,ab|c,false,false' || r; });
  await verif(page, 'Une fenêtre sans case, ou une fenêtre qui se ferme', () => { openPanel('b110'); document.activeElement.blur(); appui(16); const a = boite(); const i = document.createElement('input'); i.id = 'essaiF'; document.getElementById('panelBody').prepend(i); i.focus(); appui(16); const b = boite(); closePanel(); i.remove(); lire(); const c = boite(); return !a && b && !c || [a, b, c]; });
  await verif(page, 'Le tutoriel complet n’explique pas le clavier', () => { runCommand('/tutocomplet'); const l = [...document.querySelectorAll('[data-act="b103_go"]')].find(b => /Jouer à la manette/.test(b.textContent)); if (!l) return 'pas de chapitre'; l.click(); const t = document.getElementById('panelBody').textContent; closePanel(); return /Écrire à la manette/.test(t) && /Où écrire à la manette/.test(t) && /Et le sac/.test(t) || t.slice(0, 200); });
  await verif(page, 'La manette débranchée laisse le clavier à l’écran', () => { appui(16); const p = PAD; PAD = null; lire(); const r = boite(); PAD = p; return !r && !chatOpen; });
  await verif(page, 'Un autre bouton choisi dans /manette', () => { m110.BIND()[8] = 'clavier'; m110.BIND()[16] = 'sac'; appui(16); const a = panelOpen; closePanel(); appui(8); const b = boite(); appui(8); const c = boite(); delete m110.BIND()[8]; delete m110.BIND()[16]; appui(17); const d = panelOpen; closePanel(); return a === 'bag' && b && !c && d === 'bag' || [a, b, c, d]; });
  if (process.env.CAPTURE) { await page.evaluate(() => { appui(16); ecrire('bonjour'); }); await page.screenshot({path: process.env.CAPTURE + '-jeu.png'}); }
};
const connexion = async () => {
  const page = await ouvrir(true, {width: 390, height: 700});
  await verif(page, 'La connexion à la manette', () => { let n = 0; document.getElementById('loginGo').onclick = () => { n++; }; appui(16); const a = clav297.etat.id; ecrire('gaspi'); appui(3); const b = clav297.etat.id; ecrire('secret1'); const vue = document.querySelector('#clav297 .vue').textContent, r = document.getElementById('clav297').getBoundingClientRect(); const dedans = r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; appui(3); const f = [a, b, document.getElementById('lu').value, document.getElementById('lp').value, /secret/.test(vue), dedans, n, boite()]; return f.join() === 'lu,lp,gaspi,secret1,false,true,1,false' || f; });
  if (process.env.CAPTURE) { await page.evaluate(() => { appui(16); }); await page.screenshot({path: process.env.CAPTURE + '-connexion.png'}); }
};
await Promise.all([jeu(), connexion()]);
await browser.close(); server.close();
if (out.length) { console.error('Le clavier à l’écran de la manette :\n- ' + out.join('\n- ')); process.exit(1); }
console.log('Le clavier à l’écran de la manette : tchat, fenêtres, nombres et connexion vérifiés.');
process.exit(0);
