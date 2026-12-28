/*
 * Liste 6 : chaque fenêtre du jeu doit s'ouvrir sans erreur.
 * Ouvre le vrai jeu (resources/game/index.html) dans Chrome, en joueur puis en roi (pour les fenêtres des admins),
 * ouvre une par une toutes les fenêtres (PANELS) et vérifie qu'aucune ne plante et qu'aucune ne reste vide.
 * Liste 12 : elle lit aussi chaque texte affiché. « undefined », « NaN », « Invalid Date » ou « la Armure » bloquent la mise en ligne.
 * Lancer : node tests/browser/toutes-les-fenetres.mjs   (CHROME=/chemin/vers/chrome si besoin)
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
/* l'heure du serveur : la vraie pour le joueur, pendant une invasion (heure impaire à Paris, 5 minutes passées) pour le roi, car des textes n'existent qu'à ces moments-là */
const HEURE = 3600000, heureParis = t => Number(new Intl.DateTimeFormat('fr-FR', {hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Paris'}).formatToParts(t).find(x => x.type === 'hour').value);
function pendantInvasion() { const t = Math.floor(Date.now() / HEURE) * HEURE + 5 * 60000; return heureParis(t) % 2 ? t : t + HEURE; }
let decalage = 0;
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
      r.writeHead(200, {'Content-Type': 'application/json', Date: new Date(Date.now() + decalage).toUTCString()});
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

/* ce qui ne doit jamais s'afficher : une valeur cassée, un morceau de code, ou un petit mot qui devrait avoir une apostrophe */
const FAUTES = [
  ['valeur cassée', /\b(?:undefined|NaN|Infinity)\b|\[object \w+\]|Invalid Date/],
  ['morceau de code', /\$\{|__tt?[(`]|<\/?(?:b|small|div|span)>|\b(?:alt|class|src|style)="/],
  ['apostrophe oubliée', /(?<![\p{L}’'-])(?:le|la|de|du|ma|ta|sa|je|que|ne|se|me|te)\s(?!(?:onz|oui|ouistiti|uns?|une|ou|et|à|a|au|en|y|est|il|elle)(?![\p{L}]))(?=[aàâeéèêiîoôuû]\p{L}{2})[\p{L}]+/iu]
].map(([nom, re]) => [nom, re.source, re.flags]);

/* ouvre le jeu, puis chaque fenêtre l'une après l'autre */
async function allPanels(who) {
  role = who; decalage = who === 'roi' ? pendantInvasion() - Date.now() : Number(process.env.DECALAGE_H || 0) * HEURE;
  const page = await (await browser.newContext(ecran())).newPage();
  const boot = new Set();
  page.on('pageerror', e => boot.add(String(e.message)));
  await page.addInitScript(() => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); localStorage.setItem('arcaneIsles.lang', 'fr'); });
  await page.goto(URL_JEU, {waitUntil: 'load', timeout: 120000});
  await page.waitForTimeout(7000);
  const res = await page.evaluate(async fautes => {
    /* eslint-disable no-undef */
    try { tutoStop(true); } catch (e) { void e; }
    if (S && IS_ADMIN) S.cheats = true;
    /* Le décor 3D n'est pas dessiné pendant ce test : sans carte graphique, chaque image prend de 0,3 à plus d'une seconde
       et le test durait de 10 à 45 minutes. Le jeu tourne toujours et les images 3D des fenêtres sont dessinées ;
       les modèles et le décor ont leur propre test (modeles.mjs). */
    const dessine = renderer.render; renderer.render = function (sc) { return sc === scene ? undefined : dessine.apply(this, arguments); };
    const lit = () => {
      const t = [document.getElementById('panelTitle').textContent], marche = document.createTreeWalker(document.getElementById('panelBody'), NodeFilter.SHOW_TEXT);
      /* chaque bloc est lu en entier, pour voir aussi « la <b>Armure</b> » ; deux boutons voisins ne se collent pas */
      let bloc = null, morceau = ''; while (marche.nextNode()) { const n = marche.currentNode, b = n.parentElement.closest('div,p,small,li,td,th,button,label,h3,h4,summary,option,details,style,script'); if (b && /^(STYLE|SCRIPT)$/.test(b.tagName)) continue; if (b !== bloc) { t.push(morceau); morceau = ''; bloc = b; } morceau += n.data; }
      t.push(morceau); document.querySelectorAll('#panelBody [title],#panelBody [placeholder],#panelBody [aria-label]').forEach(e => ['title', 'placeholder', 'aria-label'].forEach(a => t.push(e.getAttribute(a) || ''))); return t;
    };
    const regles = fautes.map(([nom, source, options]) => [nom, new RegExp(source, options)]), textes = [];
    const corrige = k => { for (const t of lit()) for (const [nom, re] of regles) { const m = re.exec(t); if (m) textes.push({k, nom, vu: t.slice(Math.max(0, m.index - 25), m.index + 45).replace(/\s+/g, ' ').trim()}); } };
    const out = [], wait = ms => new Promise(ok => setTimeout(ok, ms));
    let last = null; const onErr = e => { last = (e.error && e.error.message) || e.message || String(e.reason || e); };
    addEventListener('error', onErr); addEventListener('unhandledrejection', onErr);
    for (const k of Object.keys(PANELS).sort()) {
      last = null; let err = null, empty = false;
      try { openPanel(k); await wait(30); if (panelOpen === k) { renderPanel(); empty = !(document.getElementById('panelBody').textContent || '').trim(); corrige(k); } } catch (e) { err = e.message; }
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
    return {n: Object.keys(PANELS).length, out, textes, running: typeof running !== 'undefined' && running};
  }, FAUTES).catch(e => ({n: 0, textes: [], out: [{k: '(jeu)', err: e.message}], running: false}));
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
  r.textes.forEach(o => console.log(`✗ (${who}) ${o.k} : ${o.nom}, « ${o.vu} »`));
  if (!r.textes.length) console.log(`✓ ${who} : aucun texte cassé`);
  failed += bad.length + r.textes.length;
}
await browser.close();
server.close();
if (failed) { console.error(`${failed} problème(s) dans les fenêtres`); process.exit(1); }
console.log('Toutes les fenêtres s’ouvrent sans erreur, et leurs textes sont propres.');
