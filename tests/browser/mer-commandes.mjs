/*
 * La Grande Mer à la manette et au clavier.
 * Ouvre le vrai jeu dans Chrome avec une fausse manette et vérifie que : au ponton et en bateau, Y parle à celui qui est tout près,
 * la croix choisit un bouton du bas et B l'oublie, la carte de la mer se choisit et se zoome à la manette,
 * les actions du bateau se mettent sur un bouton, et les touches 8, 9, ; et : marchent et se changent dans /touches.
 * Lancer : node tests/browser/mer-commandes.mjs   (CHROME=/chemin/vers/chrome si besoin)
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
async function ouvrir() {
  const page = await (await browser.newContext({viewport: {width: 1000, height: 640}})).newPage();
  await page.addInitScript(() => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); localStorage.setItem('arcaneIsles.lang', 'fr'); window.PAD = null; navigator.getGamepads = () => [window.PAD]; });
  page.on('pageerror', e => out.push('erreur de page : ' + e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil: 'load', timeout: 120000});
  await page.waitForFunction(() => { try { return running === true && !!W; } catch { return false; } }, null, {timeout: 60000});
  await page.evaluate(() => {
    /* le temps n'avance que quand le test le demande ; chaque « gamepadconnected » fait lire la manette une fois */
    try { tutoStop(true); } catch (e) { void e; } renderer.render = () => {}; requestAnimationFrame = () => 0; closePanel(); mgOpen = false; enemies.forEach(e => { e.dead = true; e.respawn = 1e9; });
    const st = document.createElement('style'); st.textContent = '#tuto{display:none!important}'; document.head.append(st); S.cheats = true; S.level = 300;
    window.N = K2.tests.nav286(); window.up = n => { for (let i = 0; i < n; i++) update(1 / 30); };
    PAD = {id: 'Test', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false, value: 0}))};
    window.lire = () => window.dispatchEvent(new Event('gamepadconnected'));
    window.appui = i => { PAD.buttons[i].pressed = true; lire(); PAD.buttons[i].pressed = false; lire(); };
    window.touche = key => { document.body.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true})); document.body.dispatchEvent(new KeyboardEvent('keyup', {key, bubbles: true})); };
    window.mer = () => { closePanel(); if (N.BT.on) N.descendre(); if (worldId !== 'k2_mer') travel('k2_mer', 'center', '', () => {}, 'glisse'); MER2.vise(null); N.mettre(110, 0, 0); up(3); };
  });
  return page;
}
const verif = (page, nom, f) => page.evaluate(f).then(r => verifie(r === true, `${nom} : ${JSON.stringify(r)}`), e => verifie(false, `${nom} : ${String(e.message).slice(0, 300)}`));
const manette = async () => {
  const page = await ouvrir();
  await verif(page, 'Au ponton, Y ne prend pas la barre', () => { travel('ile_depart', 'dock', '', () => {}, 'glisse'); const it = interactables.find(q => /barre|bateau/i.test(q.label) && q.pos && inSea(q.pos.x, q.pos.z + 12) ); up(5); let n = 0; curInteract = {label: 'essai', action: () => { n++; }}; if (!document.getElementById('vue285')) return 'pas de bouton au bord de l’eau'; appui(3); return n === 1 && !MER2.vue || [n, MER2.vue, !!it]; });
  await verif(page, 'En bateau, Y ne parle pas au personnage tout près', () => { mer(); let n = 0; curInteract = {label: 'essai', action: () => { n++; }}; appui(3); return n === 1 && N.BT.on || n; });
  await verif(page, 'En bateau, la croix ne choisit pas un bouton, ou B ne l’oublie pas', () => { mer(); let n = 0; curInteract = {label: 'essai', action: () => { n++; }}; const choisi = () => { const e = document.querySelector('#bar286 .padFocus'); return e ? e.dataset.b : ''; }; appui(13); const a = choisi(); appui(1); const b = choisi(); appui(3); return a !== '' && b === '' && n === 1 || [a, b, n]; });
  await verif(page, 'En bateau, sans personne, Y n’appuie plus sur le bouton choisi', () => { mer(); curInteract = null; for (let i = 0; i < 6; i++) { appui(15); const e = document.querySelector('#bar286 .padFocus'); if (e && e.dataset.b === 'ca') break; } appui(3); const r = panelOpen; closePanel(); return r === 'mer286' || r; });
  await verif(page, 'La carte de la mer ne se choisit pas à la manette', async () => {
    mer(); m110.BIND()[8] = 'cartemer'; appui(8); if (panelOpen !== 'mer286') return ['pas ouverte', panelOpen]; await new Promise(ok => setTimeout(ok, 200)); const cv = document.getElementById('cv286'); ACTS.z291({dataset: {k: 'tout'}});
    for (let i = 0; i < 12 && !cv.classList.contains('padFocus'); i++) appui(13); if (!cv.classList.contains('padFocus')) return 'la croix n’atteint pas la carte';
    /* le carré part du milieu ; on va jusqu'à une île, comptée en carreaux */
    const o = MER2.ile('commerce'), pas = 1720 * 2 / 25, x = Math.round(o.X / pas), y = Math.round(o.Z / pas); for (let i = 0; i < Math.abs(x); i++) appui(x < 0 ? 14 : 15); for (let i = 0; i < Math.abs(y); i++) appui(y < 0 ? 12 : 13); const nom = MER2.survol === 'commerce';
    if (getComputedStyle(document.getElementById('padCell')).visibility !== 'visible') return 'le carré jaune est caché';
    const k = MER2.zoom.k; appui(7); const plus = MER2.zoom.k > k; appui(6); const moins = Math.abs(MER2.zoom.k - k) < 1e-6; appui(0); const r = [nom, plus, moins, MER2.cap === 'commerce', MER2.autoOn()]; closePanel(); delete m110.BIND()[8]; return r.every(Boolean) || [r, MER2.survol, MER2.cap];
  });
  await verif(page, 'En mer, le bouton « Grande carte » n’ouvre pas la carte de la mer', () => { mer(); m110.BIND()[8] = 'carte'; appui(8); const r = panelOpen; closePanel(); delete m110.BIND()[8]; return r === 'mer286' || r; });
  await verif(page, 'Rendre la barre et descendre à la manette', () => { mer(); m110.BIND()[8] = 'cap'; MER2.vise('hub_pirate'); const a = MER2.autoOn(); appui(8); const b = MER2.autoOn(); appui(8); const c = MER2.autoOn(); m110.BIND()[8] = 'bateau'; appui(8); const d = N.BT.on; appui(8); const e = N.BT.on; delete m110.BIND()[8]; MER2.vise(null); return [a, b, c, d, e].join() === 'true,false,true,false,true' || [a, b, c, d, e]; });
};
const clavier = async () => {
  const page = await ouvrir();
  await verif(page, 'Les touches 8, 9, ; et : ne marchent pas', () => { mer(); touche('8'); const a = N.BT.on; touche('_'); const b = N.BT.on; touche('9'); const c = panelOpen; closePanel(); touche('ç'); const d = panelOpen; closePanel(); MER2.vise('hub_pirate'); touche(';'); const e = MER2.autoOn(); touche(';'); const f = MER2.autoOn(), i = MINI_Z.i; touche(':'); const g = MINI_Z.i !== i; MER2.vise(null); const r = [a, b, c, d, e, f, g]; return r.join() === 'false,true,mer286,mer286,false,true,true' || r; });
  await verif(page, 'Rendre la barre sans cap ou sans bateau fait une erreur', () => { mer(); touche(';'); const a = MER2.autoOn(); runCommand('/suivrecap'); N.descendre(); touche(';'); return !a && !MER2.autoOn(); });
  await verif(page, 'La touche du bateau ne se change pas dans /touches', () => { mer(); openPanel('confort_touches'); const b = document.querySelector('[data-act="confort_bind"][data-k="bateau"]'); if (!b) return 'absente de la fenêtre'; b.click(); touche('9'); const refus = confortKeyOf('bateau') === '8'; document.querySelector('[data-act="confort_bind"][data-k="bateau"]').click(); touche('='); closePanel(); touche('8'); const a = N.BT.on; touche('_'); const c = N.BT.on; touche('='); const d = N.BT.on; ACTS.confort_bindreset(); closePanel(); return refus && [a, c, d].join() === 'true,true,false' || [refus, a, c, d]; });
  await verif(page, 'Une touche déjà choisie par le joueur est prise par le bateau', () => { mer(); openPanel('confort_touches'); ACTS.confort_bindreset(); document.querySelector('[data-act="confort_bind"][data-k="bateau"]').click(); touche('='); document.querySelector('[data-act="confort_bind"][data-k="sac"]').click(); touche('8'); closePanel(); touche('8'); const r = [panelOpen, N.BT.on]; closePanel(); ACTS.confort_bindreset(); closePanel(); return r.join() === 'bag,true' || r; });
  await verif(page, 'Le tutoriel complet n’a pas son chapitre de la mer', () => { runCommand('/tutocomplet'); const l = [...document.querySelectorAll('[data-act="b103_go"]')].find(b => /Ton bateau et la Grande Mer/.test(b.textContent)); if (!l) return 'pas de chapitre'; l.click(); const b = [...document.querySelectorAll('#panelBody [data-act="cmd"]')].map(q => q.dataset.cmd); closePanel(); const m = b.filter(c => !CMDS[c]); return b.length === 4 && !m.length || [b, m]; });
};
await Promise.all([manette(), clavier()]);
await browser.close(); server.close();
if (out.length) { console.error('La Grande Mer à la manette et au clavier :\n- ' + out.join('\n- ')); process.exit(1); }
console.log('La Grande Mer à la manette et au clavier : bateau, carte, cap et touches vérifiés.');
process.exit(0);
