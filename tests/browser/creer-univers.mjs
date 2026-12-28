/*
 * Créer un univers de zéro depuis le tableau de bord (/admin, /atelier).
 * Ouvre le vrai jeu dans Chrome et vérifie : les boutons du tableau de bord, chaque éditeur (arme, monstre, personnage, minerai, univers)
 * crée vraiment, un univers complet se crée d'un coup, ses îles sont dans la Grande Mer sans en toucher une autre et reliées par des portails,
 * chaque île a ses portails, les vrais modèles 3D sont les mêmes que dans le jeu, copier un univers donne le même, le marchand vend, la quête de chasse se finit, les attaques spéciales marchent, toutes les armes tapent,
 * une arme inconnue reste dans le sac, une arme effacée aussi, un joueur ne voit pas les boutons, et rien ne dépasse sur téléphone.
 * Lancer : node tests/browser/creer-univers.mjs   (CHROME=/chemin/vers/chrome si besoin)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const CDN = (process.env.GAME_CDN_MAP && JSON.parse(fs.readFileSync(process.env.GAME_CDN_MAP, 'utf8'))) || {}; /* pour tester sans internet : adresse du CDN → fichier local */

/* le serveur garde ce qui est créé, comme le vrai */
let crees = [], iles = [], choses = [], numero = 0, tour = 0;
const range = (liste, id, d, plus) => { if (id) return liste.map(x => (x.id === id ? {...x, name: d.name, universe: d.universe, data: d.data} : x)); return [...liste, {id: ++numero, name: d.name, universe: d.universe, kind: d.kind, data: d.data, public: false, gone: false, by: 'Testeur', ...plus(numero)}]; };
const api = (p, d, admin) => {
  let m;
  if ((m = p.match(/^\/admin\/(atelier|iles)(?:\/(\d+))?(?:\/(publier|effacer))?$/))) {
    const id = +m[2] || 0, ici = m[1] === 'iles', l = ici ? iles : crees; tour++;
    const n = m[3] === 'effacer' ? l.filter(x => x.id !== id) : m[3] === 'publier' ? l.map(x => (x.id === id || (!ici && x.data.univ === id) ? {...x, public: d.public !== false} : x)) : range(l, id, d, k => (ici ? {world: 'ile_a' + k} : {}));
    if (ici) iles = n; else crees = n;
    return {id: id || numero, list: n};
  }
  if (p === '/atelier') return {list: admin ? crees : crees.filter(c => c.public)};
  if (p === '/iles') return {list: admin ? iles : iles.filter(c => c.public)};
  if (p === '/admin/choses/lot') { choses.push(...d.things.map(t => ({...t, world: d.world, id: ++numero, by: 'Testeur'}))); return {ids: []}; }
  if (p === '/admin/choses') { choses.push({...d, id: ++numero, by: 'Testeur'}); return {id: numero}; }
  if ((m = p.match(/^\/monde\/([a-z0-9_]+)\/choses$/))) return {things: choses.filter(t => t.world === m[1])};
  if (p === '/serveur') return {now: Date.now(), closed: {}, bonus: {}, rules: {}, gone: [], shows: [], things: `${choses.length}-${numero}`, islands: `${iles.length}-${tour}`, creations: `${crees.length}-${tour}`, mod: admin};
  if (p === '/me') return {pseudo: 'Testeur', admin, owner: admin, root: false, save: null, saved_at: 1, view_only: false};
  if (p === '/save/stamp') return {saved_at: 1};
  return {ok: true, things: [], list: [], items: [], players: [], data: [], rows: [], users: [], messages: [], saves: []};
};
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
      let d = {}; try { d = JSON.parse(corps || '{}'); } catch { /* pas du JSON */ }
      r.writeHead(200, {'Content-Type': 'application/json', Date: new Date().toUTCString()});
      return r.end(JSON.stringify(api(u.pathname.slice(4), d, !/joueur/.test(q.headers.authorization || ''))));
    }
    const f = path.join(ROOT, 'public', decodeURIComponent(u.pathname));
    if (f.startsWith(path.join(ROOT, 'public')) && fs.existsSync(f) && fs.statSync(f).isFile()) { r.writeHead(200); return r.end(fs.readFileSync(f)); }
    r.writeHead(404); r.end();
  });
});
await new Promise(ok => server.listen(0, ok));
const browser = await chromium.launch({executablePath: CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio']});
const out = [], erreurs = [];
const verifie = (ok, texte) => { if (!ok) out.push(texte); };

/* eslint-disable no-undef */
async function ouvrir(options, jeton) {
  const page = await (await browser.newContext(options)).newPage();
  page.on('pageerror', e => erreurs.push(e.message));
  page.on('console', m => { if (m.type() === 'warning' && /ax chose|module|univers|hook/i.test(m.text())) erreurs.push(m.text().slice(0, 300)); });
  await page.addInitScript(t => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: t, pseudo: 'Testeur'})); localStorage.setItem('arcaneIsles.lang', 'fr'); }, jeton);
  await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil: 'load', timeout: 120000});
  await page.waitForFunction(() => { try { return running === true && !!W; } catch { return false; } }, null, {timeout: 60000});
  /* le temps n'avance que quand le test le demande */
  await page.evaluate(() => {
    try { tutoStop(true); } catch (e) { void e; } wxKind = () => 'soleil'; WX.world = null; const rr = renderer.render; renderer.render = function () { if (this !== renderer) return rr.apply(this, arguments); }; requestAnimationFrame = () => 0; closePanel(); mgOpen = false; S.cheats = true; S.level = 300; die = () => { S.hp = maxHp(); };
    window.pause = ms => new Promise(ok => setTimeout(ok, ms)); window.joue = (s, f) => { for (let i = 0; i < s * 30; i++) { update(1 / 30); if (f) f(); } }; window.jusqua = async f => { for (let i = 0; i < 160 && !f(); i++) await pause(50); return !!f(); };
    window.va = async w => { closePanel(); travel(w, 'center', '', () => {}, 'glisse'); await jusqua(() => worldId === w); await AX.poll(); await pause(300); joue(0.2); };
  });
  return page;
}
const verif = (page, nom, f) => page.evaluate(f).then(r => verifie(r === true, `${nom} : ${JSON.stringify(r)}`), e => verifie(false, `${nom} : ${String(e.message).slice(0, 300)}`));

const page = await ouvrir({viewport: {width: 1100, height: 720}}, 't');
await verif(page, 'Il manque un bouton dans le tableau de bord', () => { runCommand('/admin'); const t = document.getElementById('panel').textContent; return ['Un univers', 'Un monde ou une île', 'Une arme', 'Un monstre', 'Un personnage', 'Un minerai', 'Un univers complet', 'Placer une île dans la mer'].filter(q => !t.includes(q)).join() || true; });
await verif(page, 'Un éditeur ne crée rien', async () => {
  const r = []; for (const k of ['univers', 'arme', 'monstre', 'pnj', 'minerai']) for (let i = 0; i < 3; i++) { const n = ATELIER.l.length; ACTS.cr_new({dataset: {k}}); ACTS.cr_de(); AX.v.name = `${k} ${i}`; if (k === 'pnj') AX.v.l0 = 'Bonjour'; await ACTS.cr_ok(document.createElement('button')); if (ATELIER.l.length !== n + 1 || ATELIER.l.at(-1).name !== `${k} ${i}`) r.push(k); } return r.length ? r : true;
});
await verif(page, 'Sans nom, la création part quand même', async () => { const n = ATELIER.l.length; ACTS.cr_new({dataset: {k: 'arme'}}); AX.v.name = ''; await ACTS.cr_ok(document.createElement('button')); return ATELIER.l.length === n; });
await verif(page, 'Changer une arme ne garde pas ses réglages', async () => { const c = ATELIER.de('arme')[0], av = JSON.stringify(c.data); ACTS.cr_mod({dataset: {k: c.id}}); AX.v.name = 'Renommée'; await ACTS.cr_ok(document.createElement('button')); const d = ATELIER.par(c.id); return d.name === 'Renommée' && JSON.stringify(d.data) === av && WEAPONS[ATELIER.cle(d)].name === 'Renommée' || [av, d]; });
await verif(page, 'Un univers complet ne se crée pas', async () => { window.U = await ATELIER.magie('miel', '', 1, () => {}); const f = k => ATELIER.de(k).filter(c => c.data.univ === U.id).length, r = [f('arme'), f('monstre'), f('pnj'), f('minerai'), ATELIER.iles(U.id).length]; return r.join() === '4,4,2,1,3' || r; });
await verif(page, 'Une île créée en touche une autre dans la mer', () => { const r = []; ATELIER.iles(U.id).forEach(i => { const a = MER2.ile(i.world); if (!a) { r.push('pas dans la mer'); return; } MER2.tout().forEach(b => { if (b !== a && Math.hypot(a.X - b.X, a.Z - b.Z) < a.Rr + b.Rr + 80) r.push([a.id, b.id]); }); if (!MER2.libre(i.data.mer.x, i.data.mer.z, ATELIER.rayon(i.data.size, i.data.relief), i.world)) r.push('place refusée'); }); return r.length ? r : true; });
await verif(page, 'L’île principale n’a pas sa place et ses portails', async () => { const i = ATELIER.maison(U), autres = ATELIER.iles(U.id).filter(q => q !== i).map(q => q.world); await va(i.world); await jusqua(() => enemies.length >= 12); return W.hub && autres.every(w => portals.some(q => q.target === w)) && enemies.length === 12 && enemies.every(e => e.def.crea && e.g.children.length) || [worldId, enemies.length, portals.map(q => q.target)]; });
await verif(page, 'Les portails d’un univers créé ne marchent pas', async () => {
  const h = worldId, w = ATELIER.iles(U.id).find(q => q.world !== h).world, passe = async cible => { const q = portals.find(x => x.target === cible); if (!q) return false; player.jy = 0; player.pos.set(q.pos.x, 0, q.pos.z); player.portalLock = 0; joue(0.3); const ok = await jusqua(() => { update(1 / 30); return worldId === cible; }); await AX.poll(); await pause(300); joue(0.2); return ok; };
  if (!await passe(w)) return 'aller'; const c = portals.find(q => q.target === h); if (!c || Math.hypot(c.pos.x, c.pos.z) > 8) return 'pas de portail au centre'; if (!await passe(h)) return 'retour'; await jusqua(() => enemies.length >= 12); return true;
});
await verif(page, 'Un vrai modèle du jeu n’est pas le même une fois créé', () => {
  const vu = o => { const l = []; o.traverse(m => { if (m.isMesh && m.geometry) l.push([m.geometry.type, m.geometry.attributes.position.count, m.material.color ? m.material.color.getHex() : '']); }); return JSON.stringify(l); }, r = [];
  for (const k of ['dragon', 'licorne', 'phenix', 'trex', 'golem', 'loup']) { const e = ENEMIES[k]; if (!e) { r.push('pas de ' + k); continue; } const d = ATELIER.monstreDef({id: 0, kind: 'monstre', name: 'x', data: {shape: e.shape, like: k, color: e.color, color2: ATELIER.accentDe(k), size: 1, parts: []}}); if (vu(makeCreature(e).g) !== vu(makeCreature(d).g)) r.push(k); }
  for (const k of Object.keys(WEAPONS).filter(q => WEAPONS[q].type === 'melee' && !WEAPONS[q].crea).slice(0, 12)) { ATELIER.cache(WEAPONS, 'crea_a99999', ATELIER.armeDef({id: 99999, kind: 'arme', name: 'x', data: {type: WEAPONS[k].type, model: 'epee', like: k, color: WEAPONS[k].color, scale: 1, dmg: 1, range: 3, cd: 0.4}})); if (vu(makeWeaponMesh(k)) !== vu(makeWeaponMesh('crea_a99999'))) r.push(k); }
  delete WEAPONS.crea_a99999; return r.length ? r : true;
});
await verif(page, 'Une couronne est mal posée sur un animal', async () => {
  const r = []; for (const k of ['loup', 'kitsune']) { if (ANIMAL_MODELS[k]) await Promise.race([new Promise(ok => gltfGet(ANIMAL_MODELS[k].f, ok)), pause(8000)]); const h = parts => { const c = makeCreature(ATELIER.monstreDef({id: 0, kind: 'monstre', name: 'x', data: {shape: 'quad', like: k, color: 1, color2: 2, size: 1, parts}})); c.anim(0.4); c.anim(0.45); c.g.updateMatrixWorld(true); return ATELIER.boite(c.g).max.y; }, a = h([]), b = h(['couronne']); if (!(a > 0.3 && a < 6 && b > a && b < a + 1.5)) r.push([k, a, b]); } return r.length ? r : true;
});
await verif(page, 'Un monstre créé ne devient ni monture ni compagnon', () => { const c = ATELIER.de('monstre').at(-1), k = ATELIER.cle(c), n = S.boxes.flat().filter(Boolean).length, m = (S.pets || []).length; ACTS.cr_ami({dataset: {k: c.id, v: 'm'}}); ACTS.cr_ami({dataset: {k: c.id, v: 'c'}}); joue(0.5); return S.boxes.flat().filter(Boolean).length === n + 1 && S.pets.length === m + 1 && MOUNTS[k].name === c.name || [n, m]; });
await verif(page, 'Le marchand ne vend pas', async () => { AX.runFns({id: 1, name: 'Mélisse', g: new THREE.Group()}, {fns: [{k: 'vendre', v: 'tout.' + U.id}]}); await jusqua(() => panelOpen === 'crea_vente'); const x = ATELIER.boutique.l[0], n = ATELIER.boutique.l.length; S.gold = x.prix - 1; ACTS.crea_achat({dataset: {k: '0'}}); if (S.weapons.includes(x.what)) return 'gratuit'; S.gold = x.prix; ACTS.crea_achat({dataset: {k: '0'}}); closePanel(); return n === 4 && S.weapons.includes(x.what) && S.gold === 0 || [n, S.gold]; });
await verif(page, 'La quête de chasse ne se finit pas', () => {
  const b = enemies[0].kind, o = {id: 7, name: 'Garde', g: new THREE.Group()}, d = {fns: [{k: 'quete', v: `${b}:2:or:500`}]}; AX.runFns(o, d); const l = enemies.filter(e => e.kind === b && !e.dead); killEnemy(l[0]); let g = S.gold; AX.runFns(o, d); if (S.gold !== g) return 'payée trop tôt'; killEnemy(l[1]); g = S.gold; AX.runFns(o, d); const p = S.gold - g; AX.runFns(o, d); return p === 500 && S.gold - g === 500 || [p, S.gold - g];
});
await verif(page, 'Une attaque spéciale de monstre ne marche pas', () => {
  const r = [], t = K2.tests.atelier(), e = enemies.find(q => !q.dead), c = e.def.crea.data, av = c.special; enemies.forEach(q => { if (q !== e) { q.dead = true; q.respawn = 1e9; } }); const vrai = hurtPlayer; let coups = 0; hurtPlayer = () => { coups++; };
  for (const s of Object.keys(ATELIER.SPE)) { c.special = s; coups = 0; e.hp = e.maxHp * 0.5; e.crT = 99; player.jy = 0; player.pos.set(e.pos.x + 2, 0, e.pos.z); const pv = e.hp; ATELIER.attaque(e); if (s === 'heal') { if (e.hp <= pv) r.push(s); continue; } if (!t.ronds.length) r.push(s + ' sans avertir'); for (let i = 0; i < 70; i++) { e.crT = 99; e.atkCd = 9; HOOK.tick.forEach(f => f(1 / 30)); } if (t.ronds.length) r.push(s + ' reste par terre'); if (!coups && s !== 'volley') r.push(s + ' ne touche jamais'); }
  c.special = av; hurtPlayer = vrai; return r.length ? r : true;
});
await verif(page, 'Un modèle d’arme plante ou ne tape pas', async () => {
  const r = [], un = ATELIER.de('arme')[0], l0 = ATELIER.l; let id = 90000; ATELIER.set(l0.concat(Object.keys(ATELIER.MODELES).map(m => ({...un, id: ++id, name: m, data: {...un.data, type: ATELIER.MODELES[m][1], model: m, range: ATELIER.MODELES[m][1] === 'melee' ? 3 : 15, mana: 1, special: 'shock', effect: 'burn', glow: true, scale: 1.4}}))));
  const e = enemies.find(q => !q.dead); for (const c of ATELIER.de('arme').filter(q => q.id > 90000)) { const k = ATELIER.cle(c); try { S.weapons = [k]; S.weapon = 0; if ('slot' in S) S.slot = 0; equip(); player.pos.set(0, 0, 0); player.rot = 0; e.pos.set(0, 0, 2); e.maxHp = e.hp = 1e7; S.mana = 999; const b = e.hp; for (let i = 0; i < 4; i++) { player.atkCd = 0; attack(); joue(0.5, () => { S.hp = maxHp(); e.pos.set(0, 0, 2); player.pos.set(0, 0, 0); player.rot = 0; }); } if (e.hp >= b) r.push(c.name); } catch (x) { r.push(c.name + ' ' + x.message); } }
  S.weapons = ['epee']; equip(); ATELIER.set(l0); return r.length ? r : true;
});
await verif(page, 'Une arme inconnue ou effacée disparaît du sac', async () => { ATELIER.reserve('{"weapons":["crea_a777"]}'); const c = ATELIER.de('arme')[0], k = ATELIER.cle(c); S.weapons = ['epee', 'crea_a777', k]; ATELIER.set(ATELIER.l.filter(q => q !== c)); equip(); openPanel('bag'); closePanel(); joue(0.5); return S.weapons.length === 3 && !!WEAPONS.crea_a777 && !!WEAPONS[k] || S.weapons; });
await verif(page, 'On ne va pas de la mer à une île créée', async () => { setGfx('eleve'); const i = ATELIER.iles(U.id)[1], o = MER2.ile(i.world), N = K2.tests.nav286(); await va('k2_mer'); const a = 0.4, d = o.bord(a) + 40; N.mettre(o.X + Math.cos(a) * d, o.Z + Math.sin(a) * d, -Math.PI / 2 - a); for (let n = 0; n < 900 && worldId === 'k2_mer'; n++) { player.pos.x -= Math.cos(a) * 0.1; player.pos.z -= Math.sin(a) * 0.1; update(1 / 30); } return worldId === i.world || worldId; });
await verif(page, 'Enlever une île de la mer ne marche pas', async () => { await va('ile_depart'); const i = ATELIER.iles(U.id)[2]; ACTS.cr_mer({dataset: {k: i.id}}); await ACTS.cr_meroff(document.createElement('button')); if (MER2.ile(i.world)) return 'encore là'; ACTS.cr_merauto(); await ACTS.cr_merok(document.createElement('button')); return !!MER2.ile(i.world); });
await verif(page, 'Copier un univers du jeu ne donne pas le même', async () => {
  AX.isles.l = AX.isles.l.slice(0, 1); /* comme si la liste n'était pas encore à jour : la copie doit la relire avant de choisir ses places */
  const u = await ATELIER.copie('origine', 'Jumeau', () => {}), l = ATELIER.iles(u.id), r = []; if (l.length !== UNIVERSES.origine.portals.length + 1) return ['îles', l.length];
  AX.isles.l.forEach((a, n) => AX.isles.l.slice(n + 1).forEach(b => { if (a.data.mer && b.data.mer && Math.hypot(a.data.mer.x - b.data.mer.x, a.data.mer.z - b.data.mer.z) < a.data.size + b.data.size) r.push(['se touchent', a.name, b.name]); }));
  const photo = () => JSON.stringify([R, oreNodes.length, enemies.map(e => e.kind).sort()]); await va('plaines'); const a = photo(), p = l.find(i => WORLDS[i.world].modele === 'plaines'); await va(p.world); if (photo() !== a) r.push([a.slice(0, 200), photo().slice(0, 200)]); if (!portals.some(q => q.target === ATELIER.maison(u).world)) r.push('pas de retour'); return r.length ? r : true;
});
await page.close();

const tel = await ouvrir({viewport: {width: 390, height: 760}, hasTouch: true, isMobile: true}, 't');
await verif(tel, 'Un écran dépasse sur téléphone', async () => { await ATELIER.load(); AX.isles.load(); await jusqua(() => AX.isles.l.length); const r = [], u = ATELIER.de('univers').at(-1).id, l = [() => runCommand('/admin'), ...['univers', 'arme', 'monstre', 'pnj', 'minerai'].flatMap(k => [() => ACTS.cr_new({dataset: {k}}), () => ACTS.cr_liste({dataset: {k}})]), () => AX.open('cr_univ', {uid: u}), () => AX.open('cr_magie'), () => AX.open('cr_copie'), () => AX.open('cr_mer'), () => ACTS.cr_peuple({dataset: {k: AX.isles.l[0].id}})]; for (let i = 0; i < l.length; i++) { l[i](); await pause(120); const p = document.getElementById('panel'); p.querySelectorAll('button,input,select,canvas').forEach(b => { const q = b.getBoundingClientRect(); if (q.width && (q.right > innerWidth + 1 || q.left < -1)) r.push([i, (b.textContent || b.id).slice(0, 25)]); }); } return r.length ? r.slice(0, 8) : true; });
await tel.close();

crees = crees.map(c => ({...c, public: c.name === 'Univers du Miel'})); iles = iles.map(i => ({...i, public: true}));
const joueur = await ouvrir({viewport: {width: 1100, height: 720}}, 'joueur');
await verif(joueur, 'Un joueur voit les boutons ou ne voit pas l’univers montré', async () => { closePanel(); runCommand('/admin'); runCommand('/creerarme'); await pause(200); if (/^(cr_|ax_)/.test(String(panelOpen || ''))) return panelOpen; await jusqua(() => ATELIER.de('univers').length && AX.isles.l.length); openPanel('k2_univers'); return document.getElementById('panel').textContent.includes('Univers du Miel') || document.getElementById('panel').textContent.slice(0, 200); });
await browser.close();
server.close();
verifie(!erreurs.length, 'Erreurs : ' + [...new Set(erreurs)].slice(0, 5).join(' | '));
if (out.length) { console.error('❌ ' + out.join('\n❌ ')); process.exit(1); }
console.log('✅ Créer un univers : tout marche.');
