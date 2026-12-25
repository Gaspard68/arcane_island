/*
 * Liste 7 : un modèle 3D cassé, invisible ou trop lourd bloque la mise en ligne.
 * Ouvre le vrai jeu dans Chrome, construit chaque monstre, chaque arme et chaque objet du décor, le dessine en petit,
 * et vérifie : pas d'erreur, quelque chose se voit à l'image, taille raisonnable, poids raisonnable.
 * Regarde aussi le poids des fichiers de modèles (public/models).
 * Lancer : node tests/browser/modeles.mjs   (CHROME=/chemin/vers/chrome si besoin)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const CDN = (process.env.GAME_CDN_MAP && JSON.parse(fs.readFileSync(process.env.GAME_CDN_MAP, 'utf8'))) || {}; /* pour tester sans internet : adresse du CDN → fichier local */

/* le plus lourd permis : triangles, morceaux à dessiner, puis la plus petite et la plus grande taille (en mètres) */
const LIMITES = {
  monstres: {triangles: 140000, morceaux: 260, min: 0.6, max: 60},
  armes: {triangles: 16000, morceaux: 14, min: 0.3, max: 5},
  decor: {triangles: 65000, morceaux: 24, min: 0.3, max: 40},
};
const FICHIER_MAX = 1024 * 1024; /* un fichier de modèle : 1 Mo au plus */

/* les objets du décor qui ont besoin de réglages pour se construire (ceux du jeu) */
const REGLAGES = {
  temple: {s: 1}, arbregrimper: {h: 9, b: 0x7a5230, b2: 0x5a3a20, f: 0x3f8a3a}, falaise: {h: 9, r: 0x8a8078, g: 0x5aa04a},
  nuage: {s: 1}, but: {s: 1, c: 0xe04848, l: 7}, crayon: {c: 0xffc933, r: 0.5, l: 6},
  sapinneige: {h: 5}, cactus: {h: 4}, fleurlum: {c: 0x7ad8ff},
};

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
    if (f.startsWith(path.join(ROOT, 'public')) && fs.existsSync(f) && fs.statSync(f).isFile()) { r.writeHead(200, {'Content-Type': 'application/octet-stream'}); return r.end(fs.readFileSync(f)); }
    r.writeHead(404); r.end();
  });
});
await new Promise(ok => server.listen(0, ok));
const browser = await chromium.launch({executablePath: CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio']});

/* une page du jeu par famille : elles travaillent en même temps ; anciens : les anciens modèles, que voient encore les joueurs tant que les rois n'ont pas montré les nouveaux */
async function famille(sorte, anciens) {
  const page = await (await browser.newContext({viewport: {width: 320, height: 240}})).newPage();
  await page.addInitScript(() => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); localStorage.setItem('arcaneIsles.lang', 'fr'); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil: 'load', timeout: 120000});
  await page.waitForFunction(() => { try { return typeof running !== 'undefined' && running; } catch (e) { return false; } }, null, {timeout: 60000}); // eslint-disable-line no-undef
  const res = await page.evaluate(({sorte, anciens, reglages}) => {
    /* eslint-disable no-undef */
    window.requestAnimationFrame = () => 0; /* le jeu s'arrête : on ne dessine que les modèles */
    K3D.vieux = anciens; K3D.essai = true;
    let alerte = null; const w0 = console.warn; console.warn = (...a) => { alerte = alerte || a.map(x => (x && x.message) || String(x)).join(' '); w0(...a); };
    const FAIRE = {
      monstres: () => Object.keys(ENEMIES).map(k => [k, () => makeCreature(ENEMIES[k]).g]),
      armes: () => Object.keys(WEAPONS).map(k => [k, () => makeWeaponMesh(k)]),
      decor: () => Object.keys(K3D.D).map(k => [k, () => nd(new THREE.Group(), k, Object.assign({}, reglages[k]))]),
    };
    const N = 48, cible = new THREE.WebGLRenderTarget(N, N), px = new Uint8Array(N * N * 4), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.01, 500);
    sc.background = new THREE.Color(0xff00ff); sc.add(new THREE.HemisphereLight(0xffffff, 0x888888, 1));
    renderer.shadowMap.enabled = false;
    const mesure = g => {
      sc.add(g); g.updateMatrixWorld(true);
      const b = new THREE.Box3(), q = new THREE.Box3(), r = {triangles: 0, morceaux: 0, taille: 0, vu: 0, casse: 0};
      g.traverse(o => {
        if (!o.isMesh || !o.visible || !o.geometry || !o.geometry.attributes.position) return;
        const p = o.geometry.attributes.position; r.morceaux++; r.triangles += Math.round((o.geometry.index ? o.geometry.index.count : p.count) / 3 * (o.isInstancedMesh ? o.count : 1));
        q.setFromBufferAttribute(p); if (![q.min.x, q.min.y, q.min.z, q.max.x, q.max.y, q.max.z].every(isFinite)) { r.casse++; return; } b.union(q.applyMatrix4(o.matrixWorld));
      });
      if (!b.isEmpty()) {
        const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), R = s.length() / 2; r.taille = Math.max(s.x, s.y, s.z);
        cam.position.set(c.x + R * 1.6, c.y + R * 0.9, c.z + R * 2.2); cam.lookAt(c); cam.updateMatrixWorld();
        renderer.setRenderTarget(cible); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(cible, 0, 0, N, N, px); renderer.setRenderTarget(null);
        for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i] - px[0]) + Math.abs(px[i + 1] - px[1]) + Math.abs(px[i + 2] - px[2]) > 24) r.vu++;
      }
      sc.remove(g); return r;
    };
    return FAIRE[sorte]().map(([nom, f]) => { alerte = null; try { const g = f(); return Object.assign({nom}, mesure(g), {alerte}); } catch (e) { return {nom, alerte: e.message}; } });
  }, {sorte, anciens, reglages: REGLAGES});
  await page.context().close();
  return res;
}

function problemes(m, L) {
  const out = [];
  if (m.alerte) out.push(`erreur en le construisant (${m.alerte.slice(0, 160)})`);
  if (m.triangles === undefined) return out;
  if (m.casse) out.push(`${m.casse} morceau(x) cassé(s)`);
  if (m.vu < 12) out.push('invisible');
  else if (m.taille < L.min) out.push(`trop petit (${m.taille.toFixed(2)} m)`);
  if (m.taille > L.max) out.push(`trop grand (${m.taille.toFixed(1)} m)`);
  if (m.triangles > L.triangles) out.push(`trop lourd (${m.triangles} triangles, ${L.triangles} au plus)`);
  if (m.morceaux > L.morceaux) out.push(`trop de morceaux (${m.morceaux}, ${L.morceaux} au plus)`);
  return out;
}

let failed = 0;
const groupes = [['monstres', false], ['armes', false], ['decor', false], ['monstres', true]];
const lances = groupes.map(([s, a]) => famille(s, a).catch(e => [{nom: '(jeu)', alerte: e.message}]));
for (let i = 0; i < groupes.length; i++) {
  const [sorte, anciens] = groupes[i], titre = sorte + (anciens ? ' (anciens modèles)' : ''), L = await lances[i];
  const bad = L.map(m => [m.nom, problemes(m, LIMITES[sorte])]).filter(x => x[1].length);
  bad.forEach(([nom, p]) => console.log(`✗ ${titre} « ${nom} » : ${p.join(', ')}`));
  const lourd = L.slice().sort((a, b) => (b.triangles || 0) - (a.triangles || 0))[0];
  console.log(`${bad.length || !L.length ? '✗' : '✓'} ${titre} : ${L.length} modèles, ${bad.length} en erreur (le plus lourd : ${lourd ? lourd.nom + ', ' + lourd.triangles + ' triangles' : 'aucun'})`);
  failed += bad.length || (L.length ? 0 : 1);
}
await browser.close();
server.close();

const dossier = path.join(ROOT, 'public/models');
for (const f of fs.readdirSync(dossier, {recursive: true})) {
  if (!/\.(glb|gltf|bin)$/.test(f)) continue;
  const n = fs.statSync(path.join(dossier, f)).size;
  if (n > FICHIER_MAX) { console.log(`✗ fichier ${f} : trop lourd (${(n / 1048576).toFixed(1)} Mo, 1 Mo au plus)`); failed++; }
}
if (failed) { console.error(`${failed} modèle(s) à réparer avant la mise en ligne`); process.exit(1); }
console.log('Tous les modèles 3D sont bons.');
