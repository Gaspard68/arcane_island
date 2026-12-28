/*
 * Les monstres et les personnages qu'un admin crée (/creermonstre, /creerpnj) ou fait apparaître (/spawn).
 * Ouvre le vrai jeu dans Chrome et vérifie, sur l'Île de départ, deux îles principales (sans niveau), le commerce et une île de monstres :
 * le monstre a son nom et sa vie, il bouge, il attaque (sans enlever de vie sur l'Île de départ), il revient après sa mort,
 * le personnage parle, et « Enlever » les supprime vraiment (pas de statue qui reste).
 * Vérifie aussi les 10 types (doré, nocturne, ombre, paisible, malin, élites) et leurs mélanges sur une île brouillon.
 * Vérifie enfin que tout se règle (temps de retour, quantités, coups, coffres, cadeaux) et que la barre de construction ne cache pas la vie du monstre.
 * Lancer : node tests/browser/monstres-admin.mjs   (CHROME=/chemin/vers/chrome si besoin)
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
await page.evaluate(() => { die = () => { S.hp = maxHp(); }; }); /* une défaite (météo, monstre de nuit…) changerait d'île au milieu du test */
page.on('pageerror', e => erreurs.push(e.message));
page.on('console', m => { if (m.type() === 'warning' && /ax chose|module/.test(m.text())) erreurs.push(m.text().slice(0, 300)); });
for (const monde of ['ile_depart', 'hub_origine', 'commerce', 'hub_desert', 'plaines']) {
  const r = await page.evaluate(async w => {
    const pause = ms => new Promise(ok => setTimeout(ok, ms)), joue = (s, f) => { for (let i = 0; i < s * 30; i++) { update(1 / 30); if (f) f(); } };
    const jusqua = async f => { for (let i = 0; i < 100 && !f(); i++) await pause(50); return f(); };
    const o = {}, vie = () => { S.hp = maxHp(); player.dying = false; };
    if (worldId !== w) buildWorld(w); player.pos.set(9, 0, 9); enemies.forEach(q => { q.dead = true; q.respawn = 1e9; q.g.visible = false; }); /* les monstres de l'île ne viennent pas gêner */ vie(); joue(1); await AX.poll(); await pause(300);
    const poser = async (fen, act, v) => { AX.open(fen, v); const b = document.createElement('button'); await ACTS[act](b); closePanel(); };
    /* un char « Très grand », comme sur la capture de PE */
    await poser('ax_mons', 'ax_mkmon', {name: 'Char', base: 'tank', size: '2.5', hp: '500', dmg: '10', speed: '1', gold: '0', l0: 'Pan !', f: {parler: ''}, when: 'toucher', color: '', color2: '', loot: ''});
    const trouve = () => enemies.find(q => q.ax && q.ax.data.name === 'Char'); await jusqua(trouve); const e = trouve(); o.cree = !!e; if (!e) return o;
    let dit = 0; const bulle = AX.sayBubble; AX.sayBubble = (...a) => { dit++; return bulle(...a); };
    o.nom = e.nmEl.textContent; o.vie = e.maxHp; let degats = 0; const p0 = e.pos.clone(); player.pos.set(e.pos.x + 8, 0, e.pos.z); vie();
    joue(8, () => { degats += Math.max(0, maxHp() - S.hp); vie(); }); await pause(150);
    o.bouge = p0.distanceTo(e.pos) > 1; o.attaque = e.aggro; o.degats = degats; o.parle = dit > 0;
    enemySilentDeath(e, 12); joue(50, vie); o.revient = !e.dead && e.g.visible;
    AX.v = {}; await ACTS.ax_del({dataset: {k: String(e.ax.id)}}); await jusqua(() => !trouve()); o.monstreEnleve = !trouve() && !e.g.parent;
    /* un monstre calme parle quand on le touche */
    await poser('ax_mons', 'ax_mkmon', {name: 'Doux', base: 'loup', size: '1', hp: '50', dmg: '0', speed: '1', gold: '0', calm: true, l0: 'Bonjour', f: {parler: '', suivre: ''}, when: 'toucher', color: '', color2: '', loot: ''});
    const doux = () => enemies.find(q => q.ax && q.ax.data.name === 'Doux'); await jusqua(doux); const c = doux(); dit = 0; player.pos.copy(c.pos).setY(0); vie(); joue(0.2); await pause(150); o.calmeParle = dit > 0 && !c.aggro;
    { const k = Math.hypot(c.pos.x, c.pos.z) || 1; player.pos.set(c.pos.x - c.pos.x / k * 9, 0, c.pos.z - c.pos.z / k * 9); } /* vers le milieu de l'île, jamais dans la mer */ joue(5); o.calmeSuit = Math.hypot(c.pos.x - player.pos.x, c.pos.z - player.pos.z) < 5; await ACTS.ax_del({dataset: {k: String(c.ax.id)}}); await jusqua(() => !doux());
    /* un personnage */
    player.pos.set(9, 0, 9); await poser('ax_npcs', 'ax_mkpnj', {name: 'Bob', size: '1', skin: '16111003', shirt: '3837439', pants: '2235956', hair: '', hat: '', l0: 'Salut', f: {parler: ''}, when: 'parler'});
    const bob = () => interactables.find(q => q.label === 'Parler à Bob'); await jusqua(bob); dit = 0; if (bob()) bob().action(); o.pnjParle = dit > 0;
    await ACTS.ax_del({dataset: {k: String(AX.near('pnj')[0][0].id)}}); await jusqua(() => !bob()); o.pnjEnleve = !bob(); AX.sayBubble = bulle;
    /* /spawn */
    adminSpawn('m:loup', 1); const m = enemies[enemies.length - 1]; vie(); player.pos.set(m.pos.x + 5, 0, m.pos.z); let d2 = 0; joue(5, () => { d2 += Math.max(0, maxHp() - S.hp); vie(); }); o.spawnAttaque = m.aggro; o.spawnDegats = d2;
    adminDespawn(); o.spawnEnleve = !enemies.includes(m) && !m.g.parent;
    return o;
  }, monde);
  const dit = `${monde} : `, bless = monde !== 'ile_depart';
  verifie(r.cree, dit + 'le monstre créé n’apparaît pas');
  if (!r.cree) continue;
  verifie(/Char/.test(r.nom) && r.vie === 500, `${dit}pas de nom ou de vie (${r.nom}, ${r.vie})`);
  for (const [k, t] of Object.entries({bouge: 'le monstre créé ne bouge pas', attaque: 'le monstre créé n’attaque pas', parle: 'sa fonction ne marche pas quand il touche', revient: 'il ne revient pas après sa mort', monstreEnleve: 'le monstre créé ne s’enlève pas', calmeParle: 'le monstre calme ne réagit pas', calmeSuit: 'le monstre calme ne suit pas', pnjParle: 'le personnage ne parle pas', pnjEnleve: 'le personnage ne s’enlève pas', spawnAttaque: 'le monstre de /spawn n’attaque pas', spawnEnleve: '/despawn ne l’enlève pas'})) verifie(r[k], dit + t);
  verifie(bless ? r.degats > 0 && r.spawnDegats > 0 : r.degats === 0 && r.spawnDegats === 0, `${dit}dégâts ${r.degats} et ${r.spawnDegats}`);
}
/* tout choisir : l'argent offert, l'objet, quand, les couleurs, la taille… et tout retrouver avec « Modifier » */
const regl = await page.evaluate(async () => {
  const pause = ms => new Promise(ok => setTimeout(ok, ms)), jusqua = async f => { for (let i = 0; i < 100 && !f(); i++) await pause(50); return f(); };
  const choisir = (nom, i, v) => { const s = [...document.querySelectorAll(`#panelBody select[aria-label="${nom}"]`)][i]; s.value = v; s.dispatchEvent(new Event('change')); };
  const ecrire = (nom, v) => { const q = [...document.querySelectorAll(`#panelBody input[aria-label="${nom}"]`)].pop(); q.value = v; q.dispatchEvent(new Event('input')); };
  const o = {}; player.pos.set(9, 0, 9);
  AX.open('ax_npcs', {name: 'Riche', l0: 'Tiens', l5: 'Sixième phrase', f: {cadeau: ''}});
  choisir('Combien ?', 0, 'libre'); ecrire('Combien ?', '12345'); choisir('Quand ?', 0, 'toujours'); choisir('Taille', 0, 'libre'); ecrire('Taille', '1.7'); choisir('Haut', 0, 'libre'); ecrire('Haut', '#123456');
  o.v = AX.v.f.cadeau; o.phrases = !!document.querySelector('#ax_l5');
  await ACTS.ax_mkpnj(document.createElement('button')); closePanel(); await jusqua(() => AX.near('pnj').length); const t = AX.near('pnj')[0][0]; o.data = [t.data.size, t.data.look.shirt, t.data.lines.length, t.data.fns[0].v];
  const it = interactables.find(q => q.label === 'Parler à Riche'); let g = S.gold; it.action(); o.argent = S.gold - g; g = S.gold; it.action(); o.encore = S.gold - g;
  ACTS.ax_edit({dataset: {k: String(t.id)}}); o.relu = [document.querySelector('#panelBody input[aria-label="Combien ?"]')?.value, document.querySelector('#panelBody input[aria-label="Taille"]')?.value, document.querySelector('#panelBody input[aria-label="Haut"]')?.value]; closePanel();
  const donne = (id, v) => AX.runFns({id, name: 'X', pos: player.pos, say() {}}, {fns: [{k: 'cadeau', v}]});
  const ore = Object.keys(ORES)[0]; let n = S.ores[ore] || 0; donne('t1', `ore.${ore}:7:une`); donne('t1', `ore.${ore}:7:une`); o.minerai = S.ores[ore] - n; n = S.ores[ore]; donne('t2', `ore.${ore}:3:heure`); donne('t2', `ore.${ore}:3:heure`); o.heure = S.ores[ore] - n;
  g = S.gold; donne('t3', 'or:500'); donne('t3', 'or:500'); o.ancien = S.gold - g; /* les anciens cadeaux restent « une fois par jour » */
  AX.open('ax_mons', {name: 'Rapide', base: 'loup', f: {}, level: '33', delay: '9', speed: '3.3', loot: 'res:bois', pct: '37'}); await ACTS.ax_mkmon(document.createElement('button')); closePanel(); await jusqua(() => enemies.some(q => q.ax && q.ax.data.name === 'Rapide')); const e = enemies.find(q => q.ax && q.ax.data.name === 'Rapide'); o.monstre = [e.level, e.ax.data.delay, e.ax.data.speed, e.ax.data.item.pct];
  ACTS.ax_edit({dataset: {k: String(e.ax.id)}}); o.mrelu = [AX.v.level, AX.v.delay, AX.v.speed, AX.v.pct]; closePanel();
  return o;
});
const attendu = {v: 'or:12345:toujours', phrases: true, data: [1.7, 0x123456, 2, 'or:12345:toujours'], argent: 12345, encore: 12345, relu: ['12345', '1.7', '#123456'], minerai: 7, heure: 3, ancien: 500, monstre: [33, 9, 3.3, 37], mrelu: ['33', '9', '3.3', '37']};
for (const [k, v] of Object.entries(attendu)) verifie(JSON.stringify(regl[k]) === JSON.stringify(v), `réglages, ${k} : ${JSON.stringify(regl[k])} au lieu de ${JSON.stringify(v)}`);
/* les types (doré, nocturne, ombre, malin, élites) posés sur une île brouillon avec « Tout poser » */
const TYPES = ['dore', 'nocturne', 'ombre', 'malin', 'rapide', 'explosif', 'regen', 'invisible', 'blinde', 'paisible', 'dore+paisible', 'dore+invisible', 'dore+rapide', 'ombre+nocturne+dore+blinde', 'ombre+invisible', 'malin+nocturne+paisible'];
const types = await page.evaluate(async liste => {
  const pause = ms => new Promise(ok => setTimeout(ok, ms)), jusqua = async f => { for (let i = 0; i < 100 && !f(); i++) await pause(50); return f(); };
  const joue = s => { for (let i = 0; i < s * 30; i++) { update(1 / 30); S.hp = maxHp(); player.dying = false; } };
  AX.isles.set([{id: 1, world: 'ile_a1', name: 'Essai', universe: 'Test', public: false, by: 'Testeur', data: {kind: 'normal', ground: 8179546, sand: 15916180, sea: 3844326, sky: 10476799, size: 48, lmin: 10, lmax: 10, deco: null, relief: false, music: null, welcome: null}}]);
  buildWorld('ile_a1'); player.pos.set(0, 0, 20); joue(1); await AX.poll(); await pause(300);
  const miens = v => enemies.filter(e => e.ax && (e.ax.data.variants || []).join('+') === v), choisir = v => v.split('+').filter(Boolean).forEach(k => ACTS.ax_type({dataset: {k}})), choisis = () => [...document.querySelectorAll('#panelBody [data-act="ax_type"][aria-pressed="true"]')].map(q => q.dataset.k).sort().join('+');
  const couleurs = (e, f) => { let n = 0, k = 0; e.g.traverse(o => { if (!o.isMesh || !o.material || Array.isArray(o.material) || o.material.isMeshBasicMaterial) return; n++; if (f(o.material)) k++; }); return n > 0 && k === n; };
  const etat = e => ({nom: e.nmEl.textContent, vie: e.maxHp, niveau: e.level, dore: e.gold != null, nuit: !!e.nuit, ombre: !!e.b084 && e.mats.every(m => m.userData.b084), malin: !!e.b005, elite: e.elite || '', paisible: !!e.tame, or: couleurs(e, m => m.emissive && m.emissive.getHex() === 0x7a5600), voile: couleurs(e, m => m.transparent && m.opacity < 0.9), auras: e.g.children.filter(o => o.isSprite).length});
  const pose = async (v, plus) => { AX.open('ax_lib', {k: 'spawner', base: 'loup', count: '2', radius: '4', delay: '3', level: '10', ...plus}); choisir(v); await ACTS.ax_libp(document.createElement('button')); closePanel(); await jusqua(() => miens(v).length === 2); };
  const o = {};
  await pose('', {}); const normal = enemies.find(e => e.ax && e.ax.data.base === 'loup').maxHp; o.normal = normal;
  for (const v of liste) {
    await pose(v, {}); const l = miens(v), r = o[v] = {combien: l.length}; if (!l.length) continue;
    joue(0.3); await pause(v === 'dore' ? 1500 : 100); joue(0.2); r.avant = etat(l[0]); r.info = AX.near('spawner').some(([t]) => (t.data.variants || []).join('+') === v);
    const or = S.gold; l[0].hp = 0; killEnemy(l[0]); r.gagne = S.gold - or; joue(6); r.revient = !l[0].dead; r.apres = etat(l[0]);
    const t = AX.near('spawner').find(([q]) => (q.data.variants || []).join('+') === v)[0]; ACTS.ax_edit({dataset: {k: String(t.id)}}); r.relu = choisis(); closePanel();
    await ACTS.ax_del({dataset: {k: String(t.id)}}); await jusqua(() => !miens(v).length); r.enleve = !miens(v).length && !l[0].g.parent;
  }
  /* la vie écrite par l'admin passe avant celle du type, aussi avec « Monstre sur mesure » */
  AX.open('ax_mons', {name: 'Roi', base: 'loup', f: {}, hp: '777'}); choisir('rapide+dore+invisible'); await ACTS.ax_mkmon(document.createElement('button')); closePanel(); await jusqua(() => miens('dore+invisible').length); const e = miens('dore+invisible')[0]; o.mesure = [e.maxHp, e.gold != null, e.nmEl.textContent];
  ACTS.ax_edit({dataset: {k: String(e.ax.id)}}); o.mesureRelu = choisis(); closePanel();
  /* un monstre posé en 2.277, avec un seul type */
  await api('POST', '/admin/choses', {world: 'ile_a1', kind: 'monstre', x: 5, z: 5, rot: 0, data: {name: 'Ancien', base: 'loup', variant: 'dore'}}); await AX.poll(); const vieux = () => enemies.find(q => q.ax && q.ax.data.name === 'Ancien'); await jusqua(vieux); o.ancien = !!vieux() && vieux().gold != null;
  return o;
}, TYPES);
const FORCE = {ombre: 1.3, nocturne: 2, dore: 2, rapide: 2.5, explosif: 2.5, regen: 2.5, invisible: 2.5, blinde: 2.5}, ELITES = ['rapide', 'explosif', 'regen', 'invisible', 'blinde'];
const NOM = {dore: /doré/, nocturne: /🌙.*nocturne/, ombre: /🌑 Ombre/, malin: /🦊.*malin/, paisible: /paisible/};
for (const v of TYPES) {
  const r = types[v], l = v.split('+'), elite = l.find(k => ELITES.includes(k)) || '', dit = `type ${v} : `; verifie(r.combien === 2, `${dit}${r.combien} monstres au lieu de 2`); if (!r.combien) continue;
  const vie = Object.keys(FORCE).filter(k => l.includes(k)).reduce((n, k) => Math.round(n * FORCE[k]), types.normal);
  for (const [quand, e] of [['', r.avant], ['après son retour, ', r.apres]]) {
    for (const k of l) verifie((NOM[k] || /⭐ Élite/).test(e.nom), `${dit}${quand}son nom est « ${e.nom} »`);
    verifie(e.vie === vie && e.niveau === 10, `${dit}${quand}vie ${e.vie} au lieu de ${vie}, niveau ${e.niveau}`);
    verifie(e.dore === l.includes('dore') && e.nuit === l.includes('nocturne') && e.ombre === l.includes('ombre') && e.malin === l.includes('malin') && e.paisible === l.includes('paisible') && e.elite === elite, `${dit}${quand}mauvais type ${JSON.stringify(e)}`);
    verifie(e.or === l.includes('dore') && e.voile === l.includes('invisible'), `${dit}${quand}mauvais aspect ${JSON.stringify(e)}`);
  }
  verifie(r.avant.auras === r.apres.auras, `${dit}l’aura change au retour (${r.avant.auras}, ${r.apres.auras})`);
  verifie(r.revient, dit + 'il ne revient pas après sa mort'); verifie(r.relu === [...l].sort().join('+'), `${dit}« Modifier » montre « ${r.relu} »`); verifie(r.enleve, dit + 'il ne s’enlève pas');
}
verifie(types.dore.gagne >= 8000, `type dore : seulement ${types.dore.gagne} $`);
verifie(types.ancien, 'un monstre doré posé en 2.277 n’est plus doré');
/* « rapide » puis « invisible » : un seul pouvoir d'élite, le dernier choisi */
verifie(types.mesure[0] === 777 && types.mesure[1] && /Roi invisible doré/.test(types.mesure[2]) && types.mesureRelu === 'dore+invisible', `monstre sur mesure : ${JSON.stringify(types.mesure)} ${types.mesureRelu}`);
/* tout régler : le retour (1 seconde, jamais), ce que donnent les arbres, rochers, minerais et coffres, et les cadeaux des personnages */
const tout = await page.evaluate(async () => {
  const pause = ms => new Promise(ok => setTimeout(ok, ms)), jusqua = async f => { for (let i = 0; i < 100 && !f(); i++) await pause(50); return f(); };
  const joue = s => { for (let i = 0; i < Math.round(s * 30); i++) { update(1 / 30); S.hp = maxHp(); player.dying = false; } };
  const pose = async v => { const n = AX.things().length; AX.open('ax_lib', v); await ACTS.ax_libp(document.createElement('button')); closePanel(); await jusqua(() => AX.things().length > n); return AX.things().reduce((a, b) => (a.id > b.id ? a : b)); };
  const relu = t => { ACTS.ax_edit({dataset: {k: String(t.id)}}); const v = {...AX.v}; closePanel(); return v; }, o = {};
  player.pos.set(0, 0, 14); player.kbv = null;
  const meute = async delay => { const t = await pose({k: 'spawner', base: 'loup', count: '1', delay, speed: '2.5'}); await jusqua(() => enemies.some(e => e.ax && String(e.ax.id).startsWith(t.id + '_'))); return enemies.find(e => e.ax && String(e.ax.id).startsWith(t.id + '_')); };
  const vite = await meute('1'); vite.hp = 0; killEnemy(vite); joue(0.5); o.tombe = vite.dead; joue(1); o.uneSeconde = !vite.dead; o.vitesse = vite.def.speed / ENEMIES.loup.speed;
  const jamais = await meute('0'); jamais.hp = 0; killEnemy(jamais); joue(60); o.jamais = jamais.dead;
  const casse = (h, f) => { let n = 0; while (!(h.respawn > 0) && n < 200) { f(h); n++; } return n; };
  const a = await pose({k: 'arbre', delay: '2', give: '50', hits: '2'}), h = harvest[harvest.length - 1]; let b = S.res.bois || 0; o.coups = casse(h, hitHarvest); o.bois = (S.res.bois || 0) - b >= 50; joue(1.5); o.pasEncore = !h.obj.visible; joue(1); o.repousse = h.obj.visible && h.hp === 2; o.arbreRelu = (v => [v.delay, v.give, v.hits])(relu(a));
  await pose({k: 'rocher', delay: '0'}); const r = harvest[harvest.length - 1]; o.coupsNormal = casse(r, hitHarvest); joue(60); o.rocherJamais = !r.obj.visible;
  const N = await pose({k: 'arbre'}), hn = harvest[harvest.length - 1]; o.normal = [N.data.delay, N.data.give, N.data.hits].every(x => x === undefined); casse(hn, hitHarvest); o.normalRetour = Math.round(hn.respawn);
  const ore = Object.keys(ORES)[0]; await pose({k: 'minerai', ore, delay: '1', give: '10', hits: '1'}); const m = oreNodes[oreNodes.length - 1]; b = S.ores[ore] || 0; o.coupsMinerai = casse(m, mineOre); o.minerai = S.ores[ore] - b >= 10; joue(1.2); o.mineraiRevient = m.g.visible;
  const vrai = Date.now; let plus = 0; Date.now = () => vrai() + plus; S.gold = 0; achCheck(); /* l'argent gagné plus haut dépend du hasard : passer 100 000 $ en ouvrant un coffre donnerait en plus la prime du succès « Fortune » */ const ouvre = () => { const g = S.gold; interactables.filter(q => q.label === 'Ouvrir le coffre').pop().action(); return S.gold - g; };
  const c = await pose({k: 'coffre', gold: '100', delay: '60'}); o.coffre = [ouvre(), ouvre()]; plus = 61000; o.coffre.push(ouvre()); o.coffreRelu = relu(c).delay;
  await pose({k: 'coffre', gold: '100', delay: '0'}); o.coffreUne = [ouvre()]; plus += 1e10; o.coffreUne.push(ouvre());
  await api('POST', '/admin/choses', {world: 'ile_a1', kind: 'coffre', x: 5, z: -5, rot: 0, data: {gold: 100, every: 'heure'}}); await AX.poll(); const vieux = await jusqua(() => AX.things().find(t => t.data.every === 'heure')); o.coffreAncien = [ouvre()]; plus += 3500e3; o.coffreAncien.push(ouvre()); plus += 200e3; o.coffreAncien.push(ouvre()); o.ancienRelu = relu(vieux).delay;
  const don = () => { const g = S.gold; AX.runFns({id: 't60', name: 'X', pos: player.pos, say() {}}, {fns: [{k: 'cadeau', v: 'or:500:60'}]}); return S.gold - g; }; o.cadeau = [don(), don()]; plus += 61000; o.cadeau.push(don()); Date.now = vrai;
  o.duree = [1, 45, 61, 3600, 86400, 200000].map(AX.duree);
  /* « Autre… » après « Jamais » ou « Normal » donne un nombre */
  AX.open('ax_lib', {k: 'arbre'}); AX.freeSel('delay', '0'); AX.freeSel('delay', 'libre'); AX.freeSel('give', 'libre'); o.autre = [AX.v.delay, AX.v.give]; closePanel();
  return o;
});
for (const [k, v] of Object.entries({tombe: true, uneSeconde: true, vitesse: 2.5, jamais: true, coups: 2, bois: true, pasEncore: true, repousse: true, arbreRelu: ['2', '50', '2'], coupsNormal: 3, rocherJamais: true, normal: true, normalRetour: 15, coupsMinerai: 1, minerai: true, mineraiRevient: true, coffre: [100, 0, 100], coffreRelu: '60', coffreUne: [100, 0], coffreAncien: [100, 0, 100], ancienRelu: '3600', cadeau: [500, 0, 500], duree: ['1 seconde', '45 secondes', '2 minutes', '1 heure', '1 jour', '3 jours'], autre: ['1', '1']})) verifie(JSON.stringify(tout[k]) === JSON.stringify(v), `tout régler, ${k} : ${JSON.stringify(tout[k])} au lieu de ${JSON.stringify(v)}`);
/* la barre de construction ne cache ni la vie d'un monstre d'élite ni le bouton d'auto-clic (sur ordinateur et sur téléphone) */
const barre = p => p.evaluate(async () => {
  const pause = ms => new Promise(ok => setTimeout(ok, ms)), jusqua = async f => { for (let i = 0; i < 100 && !f(); i++) await pause(50); return f(); };
  if (worldId !== 'ile_a1') { AX.isles.set([{id: 1, world: 'ile_a1', name: 'Essai', universe: 'Test', public: false, by: 'Testeur', data: {kind: 'normal', ground: 8179546, sand: 15916180, sea: 3844326, sky: 10476799, size: 48, lmin: 10, lmax: 10, deco: null, relief: false, music: null, welcome: null}}]); buildWorld('ile_a1'); }
  S.vip = true; player.pos.set(-8, 0, 8); await api('POST', '/admin/choses', {world: 'ile_a1', kind: 'monstre', x: -8, z: 4, rot: 0, data: {name: 'Onde', base: 'loup', speed: 0, variants: ['dore', 'nocturne', 'ombre', 'rapide']}}); await AX.poll();
  const e = await jusqua(() => enemies.find(q => q.ax && q.ax.data.name === 'Onde')); if (!e) return {nom: ''}; for (let i = 0; i < 60; i++) { update(1 / 30); S.hp = maxHp(); if (i % 15 === 0) await pause(150); }
  const R = id => { const q = document.getElementById(id), r = q && q.getBoundingClientRect(); return r && r.height ? r : null; }, a = R('axbar'), croise = r => !!r && a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom;
  return {barre: !!a, dedans: !!a && a.top > 0 && a.bottom < innerHeight, vie: !!R('bossBar'), cacheVie: !!a && croise(R('bossBar')), cacheClic: !!a && croise(R('b105chip')), nom: document.getElementById('bossName').textContent};
});
const mobile = await ouvrir({viewport: {width: 390, height: 780}, isMobile: true, hasTouch: true}); await page.setViewportSize({width: 1280, height: 720});
for (const [nom, p] of [['ordinateur', page], ['téléphone', mobile]]) { const b = await barre(p); verifie(b.barre && b.dedans && b.vie && !b.cacheVie && !b.cacheClic, `barre de construction, ${nom} : ${JSON.stringify(b)}`); verifie(/doré/.test(b.nom) && (b.nom.match(/Élite/g) || []).length === 1, `nom sur la barre de vie, ${nom} : ${b.nom}`); }
verifie(!erreurs.length, 'erreurs : ' + [...new Set(erreurs)].join(' | '));
await browser.close();
server.close();
if (out.length) { console.error(`Monstres des admins : ${out.length} problème(s)\n- ` + out.join('\n- ')); process.exit(1); }
console.log('Monstres des admins : ils bougent, attaquent, parlent et s’enlèvent, sur 5 îles, leurs réglages sont gardés, et les 10 types, leurs mélanges et tous les temps de retour marchent sur une île brouillon.');
process.exit(0);
