/*
 * Un personnage qu'un admin fait apparaître sur l'eau (/spawn, /creerpnj) arrive dans une barque.
 * Ouvre le vrai jeu dans Chrome, près d'une île et sur la Grande Mer, et vérifie : la barque est là, le personnage est dessus et pas au fond,
 * plusieurs barques ne se touchent pas, on peut lui parler, il suit avec sa barque, tout s'enlève, et sur la terre rien ne change.
 * Lancer : node tests/browser/pnj-barque.mjs   (CHROME=/chemin/vers/chrome si besoin)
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
page.on('pageerror', e => out.push('erreur de page : ' + e.message));
page.on('console', m => { if (m.type() === 'warning' && /ax chose|module|habitant/.test(m.text())) out.push(m.text().slice(0, 300)); });
for (const monde of ['plaines', 'k2_mer']) {
  const r = await page.evaluate(async w => {
    const o = {}, pause = ms => new Promise(ok => setTimeout(ok, ms)), jusqua = async f => { for (let i = 0; i < 100 && !f(); i++) await pause(50); return f(); };
    const joue = s => { for (let i = 0; i < s * 30; i++) { update(1 / 30); S.hp = maxHp(); player.dying = false; } }, barques = () => K2.tests.barque295().barques(), pnj = () => worldGroup.children.filter(g => g.userData.fixe217 && g.userData.npcName);
    const auLarge = () => { const d = edgeAt(1, 0) + 25; player.pos.set(d, 0, 0); player.jy = player.diveY = SWIM_Y; player.rot = Math.PI / 2; };
    /* sur la barque : au-dessus de l'eau, au milieu du plancher */
    const dessus = () => { const b = barques(); return pnj().length === b.length && pnj().every(g => inSea(g.position.x, g.position.z) && Math.abs(g.position.y - K2.tests.barque295().PONT) < 0.2 && b.some(q => Math.hypot(q.position.x - g.position.x, q.position.z - g.position.z) < 0.1)); };
    if (worldId !== w) buildWorld(w); await AX.poll(); await pause(300); const c0 = colliders.length;
    auLarge(); adminSpawn('pnjm:marchand', 1); joue(4); o.un = barques().length === 1 && dessus();
    { const it = interactables.find(q => /^Commercer avec Marchand/.test(q.label)); o.parler = !!it && Math.hypot(it.pos.x - player.pos.x, it.pos.z - player.pos.z) < it.r + 4; if (it) it.action(); o.boutique = !!panelOpen; closePanel(); }
    adminDespawn(); joue(0.2); o.enleve = !barques().length && !pnj().length && colliders.length === c0;
    for (const quoi of ['pnj:zoro', 'pnjf:sage']) { auLarge(); adminSpawn(quoi, 20); joue(1); const b = barques(); let pres = 99; b.forEach((p, i) => b.slice(i + 1).forEach(q => { pres = Math.min(pres, p.position.distanceTo(q.position)); })); o['vingt ' + quoi] = b.length === 20 && dessus() && pres > 6 || [b.length, dessus(), pres]; adminDespawn(); joue(0.2); }
    /* depuis son bateau : la barque arrive devant la proue, et on peut lui parler sans descendre */
    { const N = K2.tests.nav286(); player.jy = 0; player.diveY = null; N.mettre(edgeAt(1, 0) + 25, 0, Math.PI / 2); adminSpawn('pnj:nami', 1); joue(0.3); const b = barques()[0], it = interactables.find(q => /^Parler à Nami/.test(q.label)); const d = b ? Math.hypot(b.position.x - player.pos.x, b.position.z - player.pos.z) : 0; o.bateau = N.BT.on && d > 11 && !!it && it.r > 9 || [N.BT.on, d, it && it.r]; adminDespawn(); N.descendre(); joue(0.2); }
    /* au bord : la barque ne touche pas la plage */
    { const e = edgeAt(1, 0); player.pos.set(e + 1, 0, 0); player.jy = 0; player.rot = Math.PI / 2; adminSpawn('pnj:zoro', 1); joue(0.2); const b = barques()[0]; o.bord = !!b && Math.hypot(b.position.x, b.position.z) > edgeAt(b.position.x, b.position.z) + 7; adminDespawn(); }
    /* /creerpnj : il suit le joueur avec sa barque, puis il s'enlève */
    const c1 = colliders.length; auLarge(); runCommand('/creerpnj'); o.fenetre = !!panelOpen; AX.open('ax_npcs', {name: 'Moussaillon', size: '1.5', skin: '16111003', shirt: '3837439', pants: '2235956', hair: '', hat: '', l0: 'Ohé !', f: {parler: '', suivre: '60'}, when: 'parler'}); await ACTS.ax_mkpnj(document.createElement('button')); closePanel();
    await jusqua(() => pnj().length); joue(0.5); o.cree = barques().length === 1 && dessus(); const it = interactables.find(q => q.label === 'Parler à Moussaillon'), b = barques()[0]; if (it && b) { const z = b.position.z; it.action(); for (let i = 0; i < 90; i++) { player.pos.z += 0.2; update(1 / 30); } joue(2); o.suit = b.position.z > z + 8 && dessus(); }
    const t = AX.near('pnj')[0]; if (t) await ACTS.ax_del({dataset: {k: String(t[0].id)}}); await jusqua(() => !pnj().length); o.supprime = !barques().length && !pnj().length && colliders.length === c1;
    /* sur la terre : comme avant */
    player.pos.set(w === 'k2_mer' ? 2 : 9, 0, 0); player.jy = 0; player.diveY = null; player.rot = Math.PI; adminSpawn('pnj:zoro', 1); joue(0.2); o.terre = !barques().length; adminDespawn();
    return o;
  }, monde);
  for (const [k, v] of Object.entries(r)) verifie(v === true, `${monde}, ${k} : ${JSON.stringify(v)}`);
}
await browser.close(); server.close();
if (out.length) { console.error('Personnages sur l’eau :\n- ' + out.join('\n- ')); process.exit(1); }
console.log('Personnages sur l’eau : une barque chacun, près d’une île et sur la Grande Mer.');
