/*
 * Liste 6 : chaque fenêtre du jeu doit s'ouvrir sans erreur.
 * Ouvre le vrai jeu (resources/game/index.html) dans Chrome, en joueur puis en roi (pour les fenêtres des admins),
 * ouvre une par une toutes les fenêtres (PANELS) et vérifie qu'aucune ne plante et qu'aucune ne reste vide.
 * Lancer : node tests/browser/toutes-les-fenetres.mjs   (CHROME=/chemin/vers/chrome si besoin)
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
const browser = await chromium.launch({executablePath: CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio']});

/* ouvre le jeu, puis chaque fenêtre l'une après l'autre */
async function allPanels(who) {
  role = who;
  const page = await (await browser.newContext({viewport: {width: 1280, height: 720}})).newPage();
  const boot = new Set();
  page.on('pageerror', e => boot.add(String(e.message)));
  await page.addInitScript(() => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); localStorage.setItem('arcaneIsles.lang', 'fr'); });
  await page.goto(URL_JEU, {waitUntil: 'load', timeout: 120000});
  await page.waitForTimeout(7000);
  const res = await page.evaluate(async () => {
    /* eslint-disable no-undef */
    try { tutoStop(true); } catch (e) { void e; }
    if (S && IS_ADMIN) S.cheats = true;
    /* Le décor 3D n'est pas dessiné pendant ce test : sans carte graphique, chaque image prend de 0,3 à plus d'une seconde
       et le test durait de 10 à 45 minutes. Le jeu tourne toujours et les images 3D des fenêtres sont dessinées ;
       les modèles et le décor ont leur propre test (modeles.mjs). */
    const dessine = renderer.render; renderer.render = function (sc) { return sc === scene ? undefined : dessine.apply(this, arguments); };
    const out = [], wait = ms => new Promise(ok => setTimeout(ok, ms));
    let last = null; const onErr = e => { last = (e.error && e.error.message) || e.message || String(e.reason || e); };
    addEventListener('error', onErr); addEventListener('unhandledrejection', onErr);
    for (const k of Object.keys(PANELS).sort()) {
      last = null; let err = null, empty = false;
      try { openPanel(k); await wait(30); if (panelOpen === k) { renderPanel(); empty = !(document.getElementById('panelBody').textContent || '').trim(); } } catch (e) { err = e.message; }
      await wait(30);
      if (last && !err) err = last;
      try { closePanel(); } catch (e) { void e; }
      if (err || empty) out.push({k, err, empty});
    }
    /* le bouton « ◀ Retour » : trois fenêtres à la suite, puis deux vrais clics doivent ramener à la première */
    try {
      openPanel('quests'); openPanel('bag'); openPanel('account'); await wait(50);
      for (const attendu of ['bag', 'quests']) {
        const b = document.getElementById('back200'); if (b) b.click(); await wait(50);
        if (panelOpen !== attendu) { out.push({k: 'bouton Retour', err: b ? `ouvre « ${panelOpen} » au lieu de « ${attendu} »` : 'absent'}); break; }
      }
      closePanel();
    } catch (e) { out.push({k: 'bouton Retour', err: e.message}); }
    /* la teinture choisie doit colorer l'armure portée */
    try {
      S.armors = {t1: {s: 'plastron', m: 'fer', x: 0}}; S.armor = {plastron: 't1'}; S.teintures = {owned: {rouge: 1}, arme: {}, armure: null}; applyArmor();
      const formes = () => { const L = []; armorAcc.forEach(g => g.traverse(o => { if (o.isMesh && !o.userData.trait) L.push(o); })); return L; }, rouges = () => formes().filter(o => o.material.color.r > o.material.color.b * 1.5).length;
      await wait(200); const avant = rouges(); S.teintures.armure = 'rouge'; await wait(400);
      if (!formes().length || avant || rouges() !== formes().length) out.push({k: 'teinture d’armure', err: `${rouges()} forme(s) teinte(s) sur ${formes().length}`});
    } catch (e) { out.push({k: 'teinture d’armure', err: e.message}); }
    /* la tenue suit l'armure : le haut change avec le plastron, pas le pantalon, et tout redevient normal sans armure */
    try {
      const haut = () => PP.torso.material.color.getHex(), bas = () => PP.legs[0].material.color.getHex();
      S.teintures.armure = null; S.armor = {}; applyArmor(); await wait(200); const h0 = haut(), b0 = bas();
      S.armor = {plastron: 't1'}; applyArmor(); await wait(200); const h1 = haut(), b1 = bas();
      S.teintures.armure = 'rouge'; await wait(300); const h2 = haut();
      S.armor = {}; applyArmor(); await wait(200);
      if (h1 === h0 || b1 !== b0 || h2 === h1 || haut() !== h0) out.push({k: 'tenue accordée à l’armure', err: [h0, h1, h2, haut(), b0, b1].map(c => c.toString(16)).join(' ')});
    } catch (e) { out.push({k: 'tenue accordée à l’armure', err: e.message}); }
    return {n: Object.keys(PANELS).length, out, running: typeof running !== 'undefined' && running};
  }).catch(e => ({n: 0, out: [{k: '(jeu)', err: e.message}], running: false}));
  await page.context().close();
  return res;
}

let failed = 0;
for (const who of ['joueur', 'roi']) {
  const r = await allPanels(who);
  if (!r.running) { console.error(`✗ (${who}) le jeu ne démarre pas`); failed++; continue; }
  const bad = r.out.filter(o => o.err), empty = r.out.filter(o => !o.err && o.empty);
  bad.forEach(o => console.log(`✗ (${who}) ${o.k} : ${o.err}`));
  empty.forEach(o => console.log(`! (${who}) ${o.k} : fenêtre vide`));
  console.log(`${bad.length ? '✗' : '✓'} ${who} : ${r.n} fenêtres ouvertes, ${bad.length} en erreur, ${empty.length} vide(s)`);
  failed += bad.length;
}
await browser.close();
server.close();
if (failed) { console.error(`${failed} fenêtre(s) plantent à l’ouverture`); process.exit(1); }
console.log('Toutes les fenêtres s’ouvrent sans erreur.');
