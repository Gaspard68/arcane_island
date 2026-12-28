/*
 * Tous les mini-jeux à la manette.
 * Ouvre chaque mini-jeu dans Chrome avec une fausse manette et y joue comme un joueur : joystick (pointeur), croix, A, X, Y, LB / RB et B pour quitter.
 * Lancer : node tests/browser/jeux-manette.mjs   (CHROME=/chemin/vers/chrome si besoin, SEUL=mot pour n’essayer que certains jeux)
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
  const page = await (await browser.newContext({viewport: {width: 1000, height: 700}})).newPage();
  await page.addInitScript(() => { localStorage.setItem('arcaneIsles.session.v1', JSON.stringify({token: 't', pseudo: 'Testeur'})); window.PAD = null; navigator.getGamepads = () => [window.PAD]; });
  page.on('pageerror', e => out.push('erreur de page : ' + e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil: 'load', timeout: 120000});
  await page.waitForFunction(() => { try { return running === true && !!W; } catch { return false; } }, null, {timeout: 60000});
  await page.evaluate(() => {
    try { tutoStop(true); } catch (e) { void e; }
    renderer.render = () => {}; closePanel(); mgOpen = false; S.gold = 1e6; S.level = 100;
    const st = document.createElement('style'); st.textContent = '#tuto,#matin292{display:none!important}'; document.head.append(st);
    PAD = {id: 'Test', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({length: 18}, () => ({pressed: false, value: 0}))};
    dispatchEvent(new Event('gamepadconnected'));
    /* deux images : la manette est lue une fois par image */
    window.image = async (n = 2) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); };
    window.pause = ms => new Promise(ok => setTimeout(ok, ms));
    window.tient = async i => { PAD.buttons[i].pressed = true; await image(); };
    window.lache = async i => { PAD.buttons[i].pressed = false; await image(); };
    window.appui = async i => { await tient(i); await lache(i); };
    window.attend = async (f, ms = 4000) => { const t = performance.now(); while (performance.now() - t < ms) { const r = f(); if (r) return r; await image(1); } return null; };
    window.q = s => [...document.querySelectorAll(s)].find(e => e.getClientRects().length) || null;
    /* pousse le joystick jusqu’à ce que le pointeur soit au bon endroit, comme un joueur */
    window.pointe = async (x, y, pres = 5) => {
      for (let i = 0; i < 400; i++) { const [a, b] = jeux298.ou(), dx = x - a, dy = y - b, d = Math.hypot(dx, dy); if (d < pres && jeux298.mode === 'pointeur') { PAD.axes[0] = PAD.axes[1] = 0; await image(); return true; } const f = Math.min(1, 0.3 + d / 260); PAD.axes[0] = dx / (d || 1) * f; PAD.axes[1] = dy / (d || 1) * f; await image(1); }
      PAD.axes[0] = PAD.axes[1] = 0; throw new Error(`le pointeur n’arrive pas en ${Math.round(x)}, ${Math.round(y)} : ${jeux298.ou().map(Math.round)} (${jeux298.mode})`);
    };
    window.centre = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    /* un point du dessin, en parts de sa largeur et de sa hauteur */
    window.dans = (e, x, y) => { const r = e.getBoundingClientRect(); return [r.left + r.width * x, r.top + r.height * y]; };
    /* note ce que le jeu reçoit */
    window.RECU = []; for (const n of ['pointerdown', 'pointermove', 'pointerup', 'click', 'keydown', 'keyup', 'contextmenu']) addEventListener(n, e => { RECU.push(n + ':' + (e.key || e.target.tagName + '#' + (e.target.id || ''))); if (RECU.length > 4000) RECU.shift(); }, true);
    window.recu = re => RECU.filter(x => re.test(x)).length;
    /* glisse d’un point du dessin à un autre, A gardé appuyé */
    window.glisse = async (a, b) => { const c = q('.k2ov canvas'); await pointe(...dans(c, ...a)); await tient(0); await pointe(...dans(c, ...b)); await lache(0); };
    /* le bouton choisi */
    window.choisi = () => { const f = document.querySelector('.padFocus'); return f ? f.id || f.textContent.trim() : null; };
  });
  return page;
}
/* chaque jeu : [nom, comment l’ouvrir, ce qu’on y fait (true si tout va bien)] ; ensuite B doit le quitter */
const JEUX = [];
const jeu = (nom, ouvre, joue, sans) => JEUX.push({nom, ouvre, joue, sans});
/* les 20 mini-jeux cachés (et les 3 premiers) : on appuie sur « Jouer », on attend le décompte, puis on joue */
const cache = (type, joue) => jeu('caché ' + type, `(async () => { MINIGAMES.essai = {name: 'Essai', type: ${JSON.stringify(type)}}; startMinigame('essai'); await image(3); if (choisi() !== 'mgGo') throw new Error('Jouer n’est pas choisi : ' + choisi()); await appui(0); if (!await attend(() => jeux298.zone, 5000)) throw new Error('la partie ne commence pas'); await image(3); })()`, joue);
cache('fireflies', async () => { const [x, y] = dans(q('#mgArea'), 0.7, 0.3); await pointe(x, y); await appui(0); return recu(/^pointerdown:CANVAS/) === 1 || RECU.slice(-9); });
cache('dots', async () => { const [x, y] = dans(q('#mgArea'), 0.2, 0.8); await pointe(x, y); await appui(0); return recu(/^pointerdown:CANVAS/) === 1 || RECU.slice(-9); });
for (const t of ['race', 'icepuzzle', 'rhythm']) cache(t, async () => { await appui(14); await appui(15); PAD.axes[0] = 1; await image(3); PAD.axes[0] = 0; await image(); const f = document.getElementById('mgS'); return recu(/^keydown:ArrowLeft/) === 1 && recu(/^keydown:ArrowRight/) === 2 && recu(/^keyup:ArrowRight/) === 2 && !!f || RECU.slice(-9); });
for (const t of ['flappy', 'billiard', 'claw', 'vines', 'reflex']) cache(t, async () => { await appui(0); return recu(/^keydown: /) === 1 && recu(/^keyup: /) === 1 || RECU.slice(-9); });
for (const t of ['shooter', 'catcher']) cache(t, async () => { const [x, y] = dans(q('#mgArea'), 0.15, 0.6); await pointe(x, y, 12); await tient(15); await image(4); await lache(15); return recu(/^pointermove:CANVAS/) > 2 && recu(/^keydown:ArrowRight/) >= 1 && recu(/^keyup:ArrowRight/) === 1 || RECU.slice(-9); });
cache('pairs', async () => { const n = () => [...document.querySelectorAll('.mgtile')].filter(b => b.style.background.includes('246')).length; const a = document.querySelector('.padFocus.mgtile'); await appui(0); const u = n(); await appui(15); await appui(0); const b = document.querySelector('.padFocus.mgtile'); return !!a && u === 1 && b !== a && recu(/^click/) === 3 || [!!a, u, b === a, RECU.slice(-9)]; });
cache('dig', async () => { await appui(0); await appui(13); await appui(0); return /^2 /.test((document.getElementById('mgS') || {textContent: '2 gagné'}).textContent) || document.getElementById('mgS').textContent; });
for (const t of ['lavapath', 'rotate', 'whack', 'shell', 'gears', 'oddone', 'binary', 'memory']) cache(t, async () => { const a = document.querySelector('.padFocus'); if (!a || a.id === 'mgQuit') return ['bouton de départ', choisi()]; const n = RECU.length; await appui(15); await appui(0); const e = RECU.slice(n); return e.filter(x => /^pointerdown/.test(x)).length === 1 && e.filter(x => /^click/.test(x)).length === 1 && !!q('#mgQuit') || e; });
cache('catch', async () => { for (let k = 0; k < 4; k++) { const o = await attend(() => q('.orb')); if (!o) break; await pointe(...centre(o), 25).catch(() => 0); await appui(0); if (parseInt(document.getElementById('mgS').textContent) > 0) return true; } return document.getElementById('mgS').textContent; });
jeu('caché : rejouer', async () => { MINIGAMES.essai = {name: 'Essai', type: 'dots'}; startMinigame('essai'); await image(3); await appui(0); }, async () => { await attend(() => jeux298.zone, 5000); const b = await attend(() => q('#mgAgain'), 24000); if (!b) return 'pas de fin'; await image(3); const c = choisi(); await appui(0); return c === 'mgAgain' && !!q('.mgcount') || [c]; });

jeu('billard', () => openBillard(), async () => {
  const c = q('#bilCv'); await pointe(...dans(c, 170 / 640, 0.5)); await tient(0); await pointe(...dans(c, 0.05, 0.5)); await lache(0); await image(8); const t = document.getElementById('bilInfo').textContent;
  return /Coups : 1/.test(t) || t;
});
const salle = (id, joue) => jeu('salle ' + id, `ACTS.minijeux2_go({dataset: {k: '${id}'}})`, joue);
salle('golf', async () => { const c = q('#mj2Cv'); const i0 = document.getElementById('mj2Info').textContent; await pointe(...dans(c, 0.5, 0.6)); await tient(0); await pointe(...dans(c, 0.5, 0.85)); await lache(0); await image(5); const i1 = document.getElementById('mj2Info').textContent; return i0 !== i1 || recu(/^pointermove:CANVAS#mj2Cv/) > 3 && recu(/^pointerup:CANVAS#mj2Cv/) === 1 || [i0, i1, RECU.slice(-6)]; });
salle('bowling', async () => { const i0 = document.getElementById('mj2Info').textContent; await appui(0); await image(3); await appui(0); await image(3); await appui(0); await pause(300); return i0 !== document.getElementById('mj2Info').textContent || recu(/^keydown: /) === 3 || i0; });
for (const t of ['cristaux', 'memory', 'dames']) salle(t, async () => { const c = q('#mj2Cv'); await pointe(...dans(c, 0.3, 0.7)); await appui(0); return recu(/^pointerdown:CANVAS#mj2Cv/) === 1 && recu(/^pointerup:CANVAS#mj2Cv/) === 1 || RECU.slice(-9); });
salle('tirarc', async () => { const c = q('#mj2Cv'), i0 = document.getElementById('mj2Info').textContent; await pointe(...dans(c, 0.4, 0.5)); await tient(0); await pointe(...dans(c, 0.1, 0.6)); await lache(0); await pause(400); return i0 !== document.getElementById('mj2Info').textContent || recu(/^pointerup:CANVAS#mj2Cv/) === 1 || i0; });
salle('rythme', async () => { for (const b of [14, 13, 12, 15]) await appui(b); return ['d', 'f', 'j', 'k'].every(k => RECU.includes('keydown:' + k)) || RECU.slice(-9); });
salle('luge', async () => { await appui(0); await appui(12); return recu(/^keydown: /) === 1 && recu(/^keydown:ArrowUp/) === 1 || RECU.slice(-9); });
jeu('mini-golf rigolo', () => ACTS.b054_go(), async () => { const c = q('#b054_wrap canvas'), i = () => q('#b054_wrap [data-r="info"]').textContent, i0 = i(); await pointe(...dans(c, 0.5, 0.5)); await tient(0); await pointe(...dans(c, 0.5, 0.8)); await lache(0); await pause(300); return i0 !== i() || [i0, RECU.slice(-6)]; });
jeu('memory des boss', () => CMDS['/memoire'](), async () => { const a = document.querySelector('.padFocus'); await appui(13); await appui(13); await appui(0); return !!a && recu(/^click/) === 1 || [choisi(), RECU.slice(-6)]; });
for (const [nom, ou] of [['descente en luge', () => ACTS.b056_go()], ['taquin', () => ACTS.b057_go({dataset: {k: '3'}})], ['piste de danse', () => ACTS.b058_go({dataset: {k: '0'}})]]) { jeu(nom, ou, async () => { await tient(14); await lache(14); PAD.axes[1] = 1; await image(3); PAD.axes[1] = 0; await image(); return recu(/^keydown:ArrowLeft/) === 1 && recu(/^keyup:ArrowLeft/) === 1 && recu(/^keydown:ArrowDown/) >= 1 && recu(/^keyup:ArrowDown/) === 1 || RECU.slice(-9); }); }
jeu('morpion', () => ACTS.b059_go(), async () => { const c = q('#b059_wrap canvas'); await pointe(...dans(c, 0.5, 0.5)); await appui(0); return recu(/^pointerdown:CANVAS/) === 1 || RECU.slice(-6); });
jeu('puissance 4', () => ACTS.b060_go({dataset: {k: '0'}}), async () => { await appui(15); await appui(0); await pause(300); const a = recu(/^keydown: /); PAD.axes[0] = -1; await image(3); PAD.axes[0] = 0; await image(); await appui(5); const b = choisi(); return a === 1 && !!b || [a, b]; });

jeu('fléchettes', () => ACTS.nx_fl({dataset: {k: '1'}}), async () => { const c = q('.k2ov canvas'); await pointe(...dans(c, 0.55, 0.45)); const [x0, y0] = [nxDarts.F.aim.x, nxDarts.F.aim.y]; await tient(15); await pause(150); await lache(15); const x1 = nxDarts.F.aim.x; await appui(0); return x1 !== x0 && !!nxDarts.F.fly || [x0, y0, x1, nxDarts.F.fly]; });
jeu('casse-briques', () => ACTS.arc234({dataset: {k: 'casse'}}), async () => { const c = q('.k2ov canvas'); await pointe(...dans(c, 0.2, 0.8)); await tient(15); await lache(15); await appui(0); return recu(/^pointermove:CANVAS/) > 1 && q('.k2ov') && recu(/^keydown/) === 0 || RECU.slice(-8); });
jeu('serpent', () => ACTS.arc234({dataset: {k: 'serpent'}}), async () => { await appui(12); PAD.axes[0] = -1; await image(3); PAD.axes[0] = 0; await image(); return recu(/^keydown:ArrowLeft/) >= 1 && recu(/^keydown:ArrowUp/) === 0 || RECU.slice(-8); });
jeu('blocs qui tombent', () => ACTS.arc234({dataset: {k: 'blocs'}}), async () => { await appui(14); await appui(0); await appui(2); return recu(/^keydown/) === 0 && !!q('.k2ov') || RECU.slice(-8); });

/* les jeux dans une fenêtre à part : bras de fer, flipper, dessin, arcade, école, ateliers, puzzles */
const glisser = (nom, ouvre, a, b, puis) => jeu(nom, ouvre, `(async () => { await glisse(${JSON.stringify(a)}, ${JSON.stringify(b)}); const r = recu(/^pointerdown/) === 1 && recu(/^pointerup/) === 1 && recu(/^pointermove/) > 3; if (!r) return RECU.slice(-8); ${puis || ''} return true; })()`);
jeu('bras de fer', () => ACTS.nx_br({dataset: {k: '0'}}), async () => { await attend(() => q('.k2ov')); const n = RECU.length; await appui(0); await appui(0); return !!q('.k2ov') && RECU.length >= n; });
glisser('dessine et devine', () => ACTS.nx_dds(), [0.3, 0.3], [0.6, 0.6]);
jeu('rune magique', () => ACTS.nx_eclearn({dataset: {k: 'lumiere'}}), async () => { await tient(14); await pause(100); await lache(14); return recu(/^keyup:ArrowLeft/) === 1 && jeux298.mode === 'touches' || RECU.slice(-6); });
jeu('champ de mines', () => ACTS.min234({dataset: {k: 'petit'}}), async () => { const c = q('.k2ov canvas'); await pointe(...dans(c, 0.4, 0.5)); await appui(3); await appui(0); return recu(/^contextmenu:CANVAS/) === 1 && recu(/^pointerdown:CANVAS/) === 2 || RECU.slice(-6); });
glisser('mots mêlés', () => K2.tests.arcade234().meles(), [0.2, 0.2], [0.6, 0.2]);
jeu('souffler le verre', () => { S.res.pierre = 500; ACTS.ver241(); }, async () => { const b = [...document.querySelectorAll('.k2ov button')].find(x => /Chauffer/.test(x.textContent)); if (!b) return 'pas de bouton'; await pointe(...centre(b)); await tient(0); await pause(500); await lache(0); return recu(/^pointerdown:BUTTON/) === 1 && recu(/^pointerup:BUTTON/) === 1 || RECU.slice(-6); });
jeu('vitrail', () => ACTS.vit241n(), async () => { await appui(15); await appui(13); await appui(0); return recu(/^pointerdown/) >= 1 || [RECU.slice(-6), choisi(), jeux298.mode]; });
glisser('jardin zen', () => ACTS.zen241(), [0.3, 0.3], [0.7, 0.6]);
jeu('billes en couleur', () => ACTS.bu252(), async () => { await tient(14); await pause(500); await lache(14); const n = recu(/^keydown:ArrowLeft/); await appui(0); return n > 2 && recu(/^keydown: /) === 1 || [n, RECU.slice(-4)]; });
jeu('circuit de billes', () => ACTS.bi252({dataset: {k: '1'}}), async () => { await pointe(...dans(q('.k2ov canvas'), 0.5, 0.5)); await appui(0); await appui(5); const b = choisi(); return recu(/^pointerdown:CANVAS/) === 1 && !!b || [b, RECU.slice(-4)]; });
jeu('sept différences', () => ACTS.di252(), async () => { await pointe(...dans(q('.k2ov canvas'), 0.5, 0.5)); await appui(0); return recu(/^pointerdown:CANVAS|^click:CANVAS/) >= 1 || RECU.slice(-4); });
jeu('coloriage', () => ACTS.co252({dataset: {k: 'slime'}}), async () => { const c = await attend(() => q('.k2ov canvas')); await pointe(...dans(c, 0.5, 0.5)); await appui(0); return recu(/^pointerdown:CANVAS|^click:CANVAS/) >= 1 || RECU.slice(-4); });
jeu('qui est-ce', () => ACTS.qe252(), async () => { await appui(13); await appui(0); return recu(/^click/) >= 1 || [choisi(), RECU.slice(-4)]; });
jeu('télescope', () => ACTS.obs255t(), async () => { await pause(100); const f = q('.k2ov input[type="range"]'), v = +f.value; await appui(5); PAD.axes[0] = 1; await image(3); PAD.axes[0] = 0; await image(); await appui(0); await appui(7); return +f.value > v && recu(/^keydown:ArrowRight/) >= 1 && recu(/^click/) === 2 || [v, +f.value, RECU.slice(-6)]; });
jeu('chocolatier', () => ACTS.cho258go(), async () => { const b = q('.k2ov [data-w="t"]'); await pointe(...centre(b)); await tient(0); await pause(200); await lache(0); return recu(/^pointerdown:BUTTON/) === 1 && recu(/^pointerup:BUTTON/) === 1 || RECU.slice(-6); });
glisser('horloger', () => ACTS.horlo258({dataset: {k: '0'}}), [0.15, 0.87], [0.4, 0.4]);
jeu('savonnier', () => ACTS.savon258({dataset: {k: '0'}}), async () => { await appui(5); await appui(0); return recu(/^click/) === 1 && !!q('.k2ov') || [choisi(), RECU.slice(-4)]; });
jeu('crêpes de fête', () => ACTS.crepes263(), async () => { await appui(15); await tient(0); await pause(150); await lache(0); return recu(/^keydown:ArrowRight/) === 1 && recu(/^keydown: /) >= 1 && recu(/^keyup: /) === 1 || RECU.slice(-6); });
jeu('mots croisés', () => ACTS.p270({dataset: {k: 'mots'}}), async () => { for (let k = 0; k < 60 && !(document.querySelector('.padFocus') || {dataset: {}}).dataset.l; k++) await appui(13); const c = choisi(); if (!/^[A-Z]$/.test(c || '')) return ['lettre', c]; await appui(0); const d = choisi(); await appui(0); return recu(/^click/) === 2 && c === d || [c, d, RECU.slice(-6)]; });
jeu('port embouteillé', () => ACTS.p270({dataset: {k: 'port'}}), async () => { const b = q('.k2ov [data-v]'); if (!b) return 'pas de bateau'; await appui(13); await appui(0); return recu(/^pointerdown/) >= 1 || [choisi(), jeux298.mode]; });
jeu('solitaire', () => ACTS.p270({dataset: {k: 'solitaire'}}), async () => { await appui(13); await appui(13); await appui(0); return recu(/^click/) >= 1 || [choisi(), jeux298.mode]; });
jeu('tangram', () => ACTS.p270({dataset: {k: 'tangram', i: '0'}}), async () => { const s = [...document.querySelectorAll('.k2ov svg polygon, .k2ov svg path')].pop(); if (!s) return 'pas de pièce'; await pointe(...centre(s)); await tient(0); const [x, y] = jeux298.ou(); await pointe(x + 60, y - 60); await lache(0); await appui(15); return recu(/^pointerdown/) === 1 && recu(/^pointerup/) === 1 && recu(/^keydown:ArrowRight/) === 1 || RECU.slice(-6); });
jeu('architecte', () => { openPanel('archi276p'); ACTS.arc276({dataset: {k: 'p'}}); }, async () => { await image(3); if (jeux298.mode === 'pointeur') { await pointe(...dans(q('.k2ov canvas'), 0.5, 0.5)); } await appui(0); return recu(/^pointerdown/) >= 1 || [jeux298.mode, choisi()]; });
glisser('coiffeur', () => ACTS.coi276({dataset: {k: 'l'}}), [0.4, 0.4], [0.6, 0.5]);
jeu('fleuriste', () => ACTS.fle276({dataset: {k: 'l'}}), async () => { await pointe(...dans(q('.k2ov canvas'), 0.5, 0.4)); await appui(0); return recu(/^pointerdown:CANVAS/) === 1 || RECU.slice(-5); });
jeu('citrouille géante', () => ACTS.cit277(), async () => { await pointe(...dans(q('.k2ov canvas'), 0.5, 0.5)); await appui(0); return recu(/^pointerdown:CANVAS/) === 1 || RECU.slice(-5); });
jeu('boules de neige', () => ACTS.bon282({dataset: {k: 'r'}}), async () => { await appui(15); await pointe(...dans(q('.k2ov canvas'), 0.6, 0.6)); await tient(0); await lache(0); return recu(/^keydown:ArrowRight/) === 1 && recu(/^pointerdown:CANVAS/) === 1 || RECU.slice(-5); });
jeu('chamboule-tout des voisins', () => ACTS.voi283({dataset: {k: 'b'}}), async () => { await appui(12); await appui(0); return recu(/^keydown:ArrowUp/) === 1 && recu(/^keydown: /) === 1 || RECU.slice(-5); });
jeu('tondre un mouton', () => { S.ferme = S.ferme || {}; S.ferme.an = Object.assign(S.ferme.an || {}, {mouton: 2}); S.ferme.stock = S.ferme.stock || {}; K2.data('mouton239', {m: []}).m = []; ACTS.mou239({dataset: {i: '0'}}); }, async () => { const c = q('.k2ov canvas'); await pointe(...dans(c, 0.3, 0.5)); await tient(0); await pointe(...dans(c, 0.6, 0.5)); await lache(0); return recu(/^pointermove:CANVAS/) > 4 && recu(/^pointerup:CANVAS/) === 1 || RECU.slice(-5); });
jeu('dés de la taverne', () => ACTS.nx_des(), async () => { await appui(13); await appui(0); return recu(/^click/) >= 1 || [choisi(), RECU.slice(-4)]; });

glisser('pinceau des fouilles', () => K2.tests.lieux237().pinceau(0), [0.3, 0.4], [0.7, 0.6]);
glisser('décorer une photo', async () => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; await K2.tests.deco244().decore(c.toDataURL(), () => {}); }, [0.4, 0.4], [0.6, 0.6]);
jeu('roulotte à crêpes', () => K2.tests.metiers240().service(), async () => { const b = q('.k2ov [data-s],.k2ov [data-ga],.k2ov [data-pl]'); if (!b) return 'pas de crêpière'; await pointe(...centre(b)); await appui(0); return recu(/^pointerdown/) === 1 && recu(/^pointerup/) === 1 || RECU.slice(-6); });

/* musique, ciel, fête foraine */
jeu('instruments', () => { S.fete = S.fete || {}; ACTS.fete_instr({dataset: {k: 'piano'}}); ACTS.fete_jouer({dataset: {k: 'piano'}}); }, async () => { const b = q('#fete_instr [data-n]'); if (!b) return 'pas de touches'; for (let i = 0; i < 12 && !(document.querySelector('.padFocus') || {dataset: {}}).dataset.n; i++) await appui(13); await appui(15); await appui(0); return (document.querySelector('.padFocus') || {dataset: {}}).dataset.n > 0 && recu(/^pointerdown:BUTTON/) === 1 || [choisi(), RECU.slice(-4)]; });
jeu('tir de la foire', () => { S.cheats = true; buildWorld('commerce'); runCommand('/foireici'); return attend(() => interactables.find(i => /tir à la carabine/.test(i.label || '')), 8000).then(i => i.action()); }, async () => { const n = S.gold; await image(3); const c0 = choisi(); await appui(0); await image(3); await pointe(...dans(q('#fete_gCv'), 0.3, 0.4)); await appui(0); return c0 === 'fete_gPlay' && S.gold < n && recu(/^pointerdown:CANVAS#fete_gCv/) === 1 || [c0, RECU.slice(-5)]; });

/* en plein jeu : mode photo et notes de l’orchestre */
jeu('mode photo', () => runCommand('/photo'), async () => { PAD.axes[0] = 1; await image(3); PAD.axes[0] = 0; await image(); const a = recu(/^keyup:ArrowRight/) || recu(/^keydown:ArrowRight/), j = joy.active; await appui(1); return a >= 0 && !j && !document.body.classList.contains('mj-photo') || [a, j]; }, true);
jeu('orchestre', () => { const e = document.createElement('div'); e.id = 'orch242'; document.body.append(e); }, async () => { for (const b of [14, 13, 1]) await appui(b); document.getElementById('orch242').remove(); return ['ArrowLeft', 'ArrowDown', 'ArrowRight'].every(k => RECU.includes('keydown:' + k)) || RECU.slice(-6); }, true);
const choix = JEUX.filter(j => !process.env.SEUL || new RegExp(process.env.SEUL).test(j.nom)), NB = choix.length, PAGES = Math.min(3, choix.length);
await Promise.all(Array.from({length: PAGES}, async () => {
  const page = await ouvrir();
  while (choix.length) {
    const j = choix.shift(), t0 = Date.now();
    try {
      await page.evaluate(() => { document.querySelectorAll('.k2ov [data-x]').forEach(b => b.click()); closePanel(); mgOpen = false; RECU.length = 0; PAD.axes = [0, 0, 0, 0]; PAD.buttons.forEach(b => { b.pressed = false; }); return image(); });
      await page.evaluate(j.ouvre);
      const la = await page.evaluate(() => attend(() => m110.racine() && m110.racine().id !== 'panel' && jeux298.mode || document.querySelector('#b034Scope,.mj-photo,#orch242'), 3000).then(Boolean));
      if (!la) { out.push(`${j.nom} : ne s’ouvre pas`); continue; }
      const r = await page.evaluate(j.joue); verifie(r === true, `${j.nom} : ${JSON.stringify(r)}`);
      if (process.env.CAPTURE) await page.screenshot({path: `${process.env.CAPTURE}-${j.nom.replace(/\W+/g, '-')}.png`});
      if (!j.sans) { const f = await page.evaluate(async () => { for (let i = 0; i < 2 && mgOpen; i++) await appui(1); return !mgOpen && !document.getElementById('padPointeur') || [mgOpen, (m110.racine() || {}).id]; }); verifie(f === true, `${j.nom} : B ne quitte pas ${JSON.stringify(f)}`); }
    } catch (e) { out.push(`${j.nom} : ${String(e.message).slice(0, 260)}`); await page.evaluate(() => { PAD.axes = [0, 0, 0, 0]; }).catch(() => {}); }
    if (process.env.TEMPS) console.log(j.nom, Date.now() - t0);
  }
}));
await browser.close(); server.close();
if (out.length) { console.error('✗ ' + out.join('\n✗ ')); process.exit(1); }
console.log(`✓ ${NB} mini-jeux se jouent à la manette`);
