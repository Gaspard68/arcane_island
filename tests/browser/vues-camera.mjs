/*
 * Les vues de la caméra : la vue libre (écran tactile) et la vue tournante (PC).
 * Ouvre le vrai jeu dans Chrome, une fois comme un PC et une fois comme un téléphone, et vérifie que :
 * la vue part exactement de la vue de haut, qu'elle tourne (flèches ← → sur PC, doigt sur téléphone) sans changer de distance,
 * que « avancer » suit la caméra, et qu'un jeu qui place lui-même la caméra garde la sienne.
 * Puis, dans les lieux qui ont leur propre caméra (banque, cirque, labyrinthe de maïs…) : la vue part de cette caméra et tourne aussi.
 * Et sous un toit ou contre un mur, la caméra ne se colle pas au joueur.
 * Lancer : node tests/browser/vues-camera.mjs   (CHROME=/chemin/vers/chrome si besoin)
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
const out = [], proche = (a, b, e = 0.02) => Math.abs(a - b) < e;
const verifie = (ok, texte) => { if (!ok) out.push(texte); };

/* eslint-disable no-undef */
async function ouvrir(options) {
  const page = await (await browser.newContext(options)).newPage();
  await page.addInitScript(() => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); localStorage.setItem('arcaneIsles.lang', 'fr'); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil: 'load', timeout: 120000});
  await page.waitForFunction(() => { try { return running === true && !!W; } catch { return false; } }, null, {timeout: 60000});
  await page.evaluate(() => { try { tutoStop(true); } catch (e) { void e; } wxKind = () => 'soleil'; WX.world = null; /* beau temps tout de suite. Sinon la météo change toutes les 6 minutes : une tempête de sable pousserait le joueur pendant le test */ renderer.render = () => {}; closePanel(); mgOpen = false; enemies.forEach(e => { e.dead = true; e.respawn = 1e9; }); colliders.length = 0; worldGroup.children.forEach(o => { o.visible = false; }); /* rien sur le chemin, rien devant la caméra */ const st = document.createElement('style'); st.textContent = '#tuto{display:none!important}'; document.head.append(st); /* le tutoriel d'un nouveau joueur cache l'écran du téléphone */ });
  return page;
}
/* la caméra vue depuis le joueur : distance, angle autour de lui et hauteur (en radians) */
const camera = page => page.evaluate(async () => {
  await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
  camShake = 0; update(0.001); const c = camera.position.clone().sub(P.g.getWorldPosition(new THREE.Vector3())); c.y -= 1.2;
  return {d: c.length(), a: Math.atan2(c.x, c.z), h: Math.asin(c.y / c.length()), orb, fpv, tpv, bouton: document.getElementById('bView').textContent};
});
/* marche « tout droit » pendant 30 images : l'angle entre le déplacement et la direction opposée à la caméra */
const avance = (page, joystick) => page.evaluate(j => {
  closePanel(); player.pos.set(0, 0, 0); const x = player.pos.x, z = player.pos.z;
  if (j) { joy.active = true; joy.x = 0; joy.y = -1; } else keys.z = true;
  for (let i = 0; i < 30; i++) update(1 / 60);
  if (j) { joy.active = false; joy.y = 0; } else keys.z = false;
  const dx = player.pos.x - x, dz = player.pos.z - z, a = Math.atan2(-dx, -dz) - orbYaw;
  return {long: Math.hypot(dx, dz), ecart: Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))};
}, joystick);

async function commun(page, nom, bouton, tourner, joystick) {
  const haut = await camera(page);
  verifie(haut.bouton.startsWith(bouton), `${nom} : le bouton propose « ${haut.bouton} » au lieu de « ${bouton} »`);
  await page.evaluate(() => toggleView());
  const debut = await camera(page);
  verifie(debut.orb && proche(debut.d, haut.d) && proche(debut.a, haut.a) && proche(debut.h, haut.h), `${nom} : la vue ne part pas de la vue de haut ${JSON.stringify({haut, debut})}`);
  await tourner();
  const apres = await camera(page);
  verifie(Math.abs(apres.a - debut.a) > 0.2, `${nom} : la caméra n'a pas tourné`);
  verifie(proche(apres.d, debut.d), `${nom} : la distance a changé en tournant`);
  const m = await avance(page, joystick);
  verifie(m.long > 1 && m.ecart < 0.1, `${nom} : « avancer » ne suit pas la caméra ${JSON.stringify(m)}`);
  /* un grand mur entre la caméra et le joueur : le mur devient transparent (liste 9), ou bien la caméra passe devant, puis tout revient */
  const mur = await page.evaluate(() => {
    const joueur = () => P.g.getWorldPosition(new THREE.Vector3()), dist = () => { const j = joueur(); j.y += 1.2; return camera.position.distanceTo(j); }, joue = () => { for (let i = 0; i < 240; i++) update(1 / 60); }, m = new THREE.Mesh(new THREE.BoxGeometry(12, 40, 12), new THREE.MeshBasicMaterial());
    const j = joueur(); m.position.set(j.x + Math.sin(orbYaw) * 16, 0, j.z + Math.cos(orbYaw) * 16); worldGroup.add(m); joue(); const avec = dist(), voile = m.material.transparent ? m.material.opacity : 1; worldGroup.remove(m); joue(); return {avec, voile, sans: dist()};
  });
  verifie((mur.voile < 0.35 || mur.avec < 17) && mur.avec > 4 && proche(mur.sans, debut.d, 0.1), `${nom} : un mur cache le joueur ${JSON.stringify(mur)}`);
  /* un jeu qui place lui-même la caméra */
  const jeu = await page.evaluate(() => {
    let on = true; NX.cam(() => (on ? [1, 30, 2, 0, 0, 0] : null)); update(0.001); update(0.001);
    const pose = camera.position.toArray(), y0 = orbYaw; keys.arrowleft = true; for (let i = 0; i < 10; i++) update(1 / 60); keys.arrowleft = false;
    const r = {pose, bouge: orbYaw !== y0}; on = false; update(0.001); return r;
  });
  verifie(jeu.pose.join() === '1,30,2' && !jeu.bouge, `${nom} : la vue gêne la caméra des jeux ${JSON.stringify(jeu)}`);
  const ordre = await page.evaluate(() => { const v = () => (fpv ? '1re' : tpv ? 'dragon' : orb ? 'orb' : 'haut'), l = []; for (let i = 0; i < 4; i++) { toggleView(); l.push(v()); } return l.join(); });
  verifie(ordre === '1re,dragon,haut,orb', `${nom} : ordre des vues ${ordre}`);
  return {debut, apres};
}

/* les lieux où on se promène avec une caméra à eux, et les lieux avec un toit : un quart de tour, puis on avance */
const LIEUX = ['k2_banque', 'k2_cirque', 'k2_livre', 'k2_cimes', 'k2_envers', 'k2_gonfle', 'k2_moulins', 'k2_observatoire', 'k2_mais', 'k2_glace', 'ile_double'], TOITS = ['k2_aqua', 'k2_orchestre', 'k2_train', 'k2_oie'];
const lieux = page => page.evaluate(({L, T}) => {
  const out = [], joue = n => { for (let i = 0; i < n; i++) { closePanel(); mgOpen = false; update(1 / 30); } }, rel = () => { const c = camera.position.clone().sub(P.g.getWorldPosition(new THREE.Vector3())); c.y -= 1.2; return c; };
  const va = id => { buildWorld(id); player.portalLock = 1e9; enemies.forEach(e => { e.dead = true; e.respawn = 1e9; }); player.pos.set(0, 0, 2); player.jy = player.vy = 0; fpv = tpv = orb = false; orbYaw = 0; orbPitch = ORB_PITCH; joue(id === 'ile_double' ? 60 : 3); /* sa caméra glisse un peu avant de se poser */ };
  for (const id of [...L, ...T]) {
    va(id); const haut = rel(); orb = true; joue(1); if (rel().distanceTo(haut) > 0.05) out.push(`${id} : la vue ne part pas de la caméra du lieu`);
    orbLook(Math.PI / 2, 0); joue(40); const c = rel(); if (Math.abs(Math.atan2(c.x, c.z) - Math.PI / 2) > 0.1) out.push(`${id} : la caméra ne tourne pas`);
    if (T.includes(id) && c.length() < 8) out.push(`${id} : la caméra se colle au joueur (${c.length().toFixed(1)} m)`);
    const h0 = Math.asin(c.y / c.length()), haute = ORB_WALL.h > 0.05; /* déjà montée au-dessus d'un mur */ orbLook(0, 0.4); joue(20); const c2 = rel(); if (!haute && Math.asin(c2.y / c2.length()) < h0 + 0.2) out.push(`${id} : la caméra ne monte pas`);
    player.pos.set(0, 0, 2); joue(1); const x = player.pos.x, z = player.pos.z; keys.z = true; joue(5); keys.z = false; if (player.pos.x > x - 0.4 || Math.abs(player.pos.z - z) > 0.4) out.push(`${id} : « avancer » ne suit pas la caméra`);
  }
  /* sur la Grande Mer, dans son bateau et dans le sous-marin ; puis la vue vers le large, qu'on tourne et qu'on quitte */
  const tour = nom => { orb = false; orbYaw = 0; orbPitch = ORB_PITCH; joue(3); const h = rel(); orb = true; joue(1); if (rel().distanceTo(h) > 0.3) out.push(`${nom} : la vue ne part pas de la caméra du lieu`); orbLook(Math.PI / 2, 0); joue(30); const c = rel(); if (Math.abs(Math.atan2(c.x, c.z) - Math.PI / 2) > 0.1) out.push(`${nom} : la caméra ne tourne pas`); };
  S.level = 300; setGfx('eleve'); const NAV = K2.tests.nav286(); va('ile_depart'); travel('k2_mer', 'center', '', () => {}, 'glisse'); NAV.mettre(110, 0, 0); tour('bateau');
  MER2.regarde(true); joue(5); const a0 = orbYaw; orbLook(1, 0); joue(5); if (orbYaw === a0 || !orbOn()) out.push('bateau : la vue vers le large ne tourne pas'); MER2.regarde(false); joue(3); NAV.descendre();
  MER2_SM.monter(110, 0, -3); tour('sous-marin'); MER2_SM.descendre();
  /* les échecs gardent leur caméra */
  va('k2_echecs'); orb = true; orbLook(1, 0); joue(3); if (orbYaw !== 0) out.push('k2_echecs : la vue tourne pendant la partie');
  orb = false; return out;
}, {L: LIEUX, T: TOITS});

const pc = async () => {
  const page = await ouvrir({viewport: {width: 640, height: 360}});
  const r = await commun(page, 'Vue tournante (PC)', 'Vue tournante', async () => {
    await page.keyboard.down('ArrowRight'); await page.evaluate(() => { for (let i = 0; i < 30; i++) update(1 / 60); }); await page.keyboard.up('ArrowRight');
  }, false);
  verifie(r.apres.a < r.debut.a && proche(r.apres.h, r.debut.h), 'Vue tournante (PC) : la flèche droite doit tourner sans changer la hauteur');
  (await lieux(page)).forEach(t => out.push(t));
};
const telephone = async () => {
  const page = await ouvrir({viewport: {width: 800, height: 400}, hasTouch: true, isMobile: true});
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => { window.fin = 0; window.addEventListener('touchend', () => fin++); });
  let glisses = 0;
  const glisse = async (dx, dy) => {
    const x = 400, y = 160;
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y}]});
    for (let i = 1; i <= 5; i++) await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: x + dx * i / 5, y: y + dy * i / 5}]});
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
    await page.waitForFunction(n => fin >= n, ++glisses); /* global fin : la page a bien reçu le geste jusqu'au bout */
  };
  await commun(page, 'Vue libre (téléphone)', 'Vue libre', () => glisse(120, 0), true);
  const a = await camera(page); await glisse(0, -80); const b = await camera(page); await glisse(0, 80); await glisse(0, 80); const c = await camera(page);
  verifie(b.h < a.h - 0.2 && c.h > b.h + 0.2, `Vue libre (téléphone) : le doigt ne change pas la hauteur (${a.h}, ${b.h}, ${c.h})`);
  /* le doigt marche aussi dans un lieu qui a sa propre caméra */
  await page.evaluate(() => { buildWorld('k2_cirque'); player.portalLock = 1e9; player.pos.set(0, 0, 2); fpv = tpv = false; orb = true; orbYaw = 0; orbPitch = ORB_PITCH; closePanel(); mgOpen = false; });
  const d = await camera(page); await glisse(120, 0); const e = await camera(page); verifie(Math.abs(e.a - d.a) > 0.2, 'Vue libre (téléphone) : le doigt ne tourne pas la caméra dans le cirque');
  for (let i = 0; i < 6; i++) await glisse(0, -140);
  verifie((await camera(page)).h > 0.2, 'Vue libre (téléphone) : la caméra passe sous le sol');
};
await Promise.all([pc(), telephone()]);
await browser.close();
server.close();
if (out.length) { console.error(`Vues de la caméra : ${out.length} problème(s)\n- ` + out.join('\n- ')); process.exit(1); }
console.log('Vues de la caméra : vue tournante (PC) et vue libre (téléphone) vérifiées.');
process.exit(0);
