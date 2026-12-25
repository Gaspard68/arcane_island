/*
 * La place du village et les maisons.
 * Ouvre le vrai jeu dans Chrome, sur l'île d'un village, et vérifie que :
 * les montures exposées sont devant les maisons (pas au milieu de la place), avec un nom qui n'est pas coupé,
 * la fumée sort des cheminées (pas au-dessus de la fontaine), les murs des maisons sont fermés et plats,
 * et l'île a la taille de ses habitants, sans terrains vides autour.
 * Lancer : node tests/browser/village.mjs   (CHROME=/chemin/vers/chrome si besoin)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const CDN = (process.env.GAME_CDN_MAP && JSON.parse(fs.readFileSync(process.env.GAME_CDN_MAP, 'utf8'))) || {}; /* pour tester sans internet : adresse du CDN → fichier local */

const vit = [{u: 1, t: 'dragon_ancien', g: 1, n: '✨ Dragon Ancien doré « f'}];
const membre = (pseudo, slot) => ({pseudo, slot, house: {fond: 1, murs: 1, toit: 1, porte: 1, vit}});
const VILLAGE = {id: 7, name: 'Test', emblem: '🏘️', color: '#7b6cff', xp: 0, lead: true, members: [membre('Testeur', 0), membre('Voisin', 1)], stalls: [], requests: [], visitors: [], chat: [], guests: []};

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
      const j = p === '/me' ? {pseudo: 'Testeur', admin: false, owner: false, root: false, save: null, saved_at: 1, view_only: false} : p === '/village' ? {village: VILLAGE, invites: [], max: 50, allowed: [], earned: 0} : p === '/save/stamp' ? {saved_at: 1} : {ok: true, things: [], list: [], items: [], players: [], data: [], rows: [], users: [], messages: [], saves: []};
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
const page = await (await browser.newContext()).newPage();
await page.addInitScript(() => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); localStorage.setItem('arcaneIsles.lang', 'fr'); });
await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil: 'load', timeout: 120000});
await page.waitForFunction(() => { try { return running === true && !!W; } catch { return false; } }, null, {timeout: 60000});
for (const neufs of [false, true]) {
  const nom = neufs ? 'nouveaux modèles' : 'anciens modèles';
  const r = await page.evaluate(({village, neufs}) => {
    renderer.render = () => {}; K3D.essai = neufs; vil131.data = {village}; S.house = JSON.parse(JSON.stringify(village.members[1].house)); S.house.vit[0].u = S.uid++;
    const trouve = findMount; findMount = u => (u === S.house.vit[0].u ? {uid: u, type: 'dragon_ancien', gold: 1, nick: 'Foudre'} : trouve(u));
    try { buildWorld('base'); for (let i = 0; i < 20; i++) update(1 / 60); } finally { findMount = trouve; }
    const loin = o => Math.hypot(o.position.x, o.position.z);
    return {
      vitrines: worldGroup.children.filter(o => o.userData.vitrine).map(loin),
      fumee: worldGroup.children.filter(o => o.isMesh && o.material.transparent && o.position.y > 4 && loin(o) < 10).length,
      noms: labels.map(l => l.el.textContent).filter(t => t.includes('Dragon Ancien doré')),
    };
  }, {village: VILLAGE, neufs});
  verifie(r.vitrines.length === 2 && r.vitrines.every(d => d > 50), `${nom} : les vitrines ne sont pas devant les maisons ${JSON.stringify(r.vitrines)}`);
  verifie(r.fumee === 0, `${nom} : ${r.fumee} nuages de fumée au-dessus de la place`);
  verifie(r.noms.some(n => n.includes('« Foudre »')) && r.noms.every(n => !n.includes('«') || n.includes('»')), `${nom} : nom de monture coupé ${JSON.stringify(r.noms)}`);
}
/* la taille de l'île suit les habitants : pas de bande de terrains vides autour, et toutes les maisons sont sur l'île */
for (const [n, max] of [[1, 62], [6, 65], [7, 81], [30, 87], [50, 105]]) {
  const r = await page.evaluate(({village, n}) => {
    const places = [50, 51, 52, 53, 54, 55, ...Array(50).keys()].slice(0, n);
    vil131.data = {village: {...village, members: places.map((slot, i) => ({pseudo: i ? 'Ami' + i : 'Testeur', slot, house: {}}))}};
    S.house = {}; buildWorld('base');
    const loin = t => labels.filter(l => l.el.textContent.includes(t)).map(l => Math.hypot(l.obj.position.x, l.obj.position.z));
    return {R: WORLDS.base.R, libres: loin('Terrain libre'), pris: loin('Terrain de ')};
  }, {village: VILLAGE, n});
  verifie(r.R <= max, `${n} habitants : l'île est trop grande (${r.R} m)`);
  verifie(r.pris.length === n && r.pris.concat(r.libres).every(d => d < r.R - 5), `${n} habitants : une maison ou un terrain dépasse de l'île ${JSON.stringify(r)}`);
  verifie(r.libres.filter(d => d > 60).length <= 2, `${n} habitants : ${r.libres.length} terrains vides autour du village`);
}
/* une boîte : fermée (chaque arête touche deux triangles) et à la bonne taille */
const boite = await page.evaluate(() => {
  const trous = g => { const p = g.attributes.position, k = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e4)).join(), A = new Map(), ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = [0, 1, 2].map(j => k(ix[i + j])); if (new Set(t).size < 3) continue; t.forEach((a, j) => { const e = [a, t[(j + 1) % 3]].sort().join('|'); A.set(e, (A.get(e) || 0) + 1); }); } return [...A.values()].filter(n => n < 2).length; };
  const b = K3D.geoB([2, 1.2, 1.7]); b.computeBoundingBox();
  return {murs: trous(b), taille: b.boundingBox.max.toArray(), carre: trous(K3D.geoS([2, 1.2, 1.7], {e: 0.12}, 11))};
});
verifie(boite.murs === 0 && boite.carre === 0, `il y a une fente dans les murs ${JSON.stringify(boite)}`);
verifie(boite.taille.every((v, i) => Math.abs(v - [2, 1.2, 1.7][i]) < 1e-4), `les murs n'ont pas la bonne taille ${JSON.stringify(boite)}`);
await browser.close();
server.close();
if (out.length) { out.forEach(t => console.log('✗ ' + t)); process.exit(1); }
console.log('✓ La place du village, les vitrines, les cheminées et les murs sont bons.');
