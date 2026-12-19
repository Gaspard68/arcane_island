// Traduction du jeu (2.163). À lancer après chaque modification des textes : `npm run i18n`.
// 1. Entoure les nouveaux textes français de resources/game/index.html : '…' → __t('…'), `…${x}…` → __tt`…${x}…`
//    (déjà entourés : rien ne change ; le jeu en français reste identique, __t renvoie le texte tel quel).
// 2. Ajoute les textes fixes de la page (boutons, titres) et les messages du serveur.
// 3. Écrit lang/keys.json (tous les textes) et lang/missing.json (ceux qui n'ont pas encore de traduction anglaise).
// 4. Fabrique public/lang/en.js à partir de lang/en.json, et met à jour son numéro (?v=…) dans la page.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scan, isFrench } from './i18n-scan.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = join(ROOT, 'resources/game/index.html');
const ID_CHAR = /[\p{L}\p{N}_$)\]]/u;
const KEYWORDS = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await', 'str', '`str', 'num', 'regex']);

/** Le texte d'une chaîne tel que le jeu le voit (échappements \' \n… résolus). */
const cookStr = lit => Function('"use strict"; return ' + lit)();
const cookTpl = part => Function('"use strict"; return `' + part + '`')();

export function transform(code) {
  const found = scan(code), keys = new Set(), edits = [];
  for (const x of found) {
    if (!isFrench(x.key)) continue;
    const before = code.slice(0, x.start), b = before.replace(/\s+$/, '');
    if (/\/\*fr\*\/\s*$/.test(before)) continue;
    if (/\[\s*'\d+\.\d+(\.\d+)?',\s*$/.test(before)) continue; // l'historique des versions (écrit par la release) : traduit à l'affichage // /*fr*/'texte' : un mot de commande, à ne pas traduire
    let key;
    if (x.kind === 'str') {
      if (/__t\(\s*$/.test(before)) { keys.add(cookStr(code.slice(x.start, x.end))); continue; } // déjà entouré
      const after = code.slice(x.end).replace(/^\s+/, '');
      if (after[0] === ':' && /[{,]$/.test(b)) continue; // clé d'objet { 'texte': … }
      if (b.endsWith('[') && ID_CHAR.test(b.slice(0, -1).replace(/\s+$/, '').slice(-1))) continue; // obj['texte']
      if (/\b(import|from|require)\s*\(?\s*$/.test(b)) continue;
      key = cookStr(code.slice(x.start, x.end)); keys.add(key);
      edits.push({ at: x.start, ins: '__t(' }, { at: x.end, ins: ')' });
    } else {
      if (/__tt\s*$/.test(before)) { keys.add(x.parts.map((p, k) => (k ? '{' + (k - 1) + '}' : '') + cookTpl(p)).join('')); continue; }
      if (/[\p{L}\p{N}_$)\]]$/u.test(b) && !KEYWORDS.has((b.match(/[\p{L}\p{N}_$]+$/u) || [''])[0])) continue; // gabarit déjà « tagué »
      key = x.parts.map((p, k) => (k ? '{' + (k - 1) + '}' : '') + cookTpl(p)).join(''); keys.add(key);
      edits.push({ at: x.start, ins: '__tt' });
    }
  }
  edits.sort((a, b) => b.at - a.at);
  let out = code; for (const e of edits) out = out.slice(0, e.at) + e.ins + out.slice(e.at);
  return { code: out, keys, n: edits.filter(e => e.ins !== ')').length };
}

/** Les textes fixes de la page (en dehors des scripts) : texte entre les balises, title, placeholder, aria-label. */
export function htmlKeys(html) {
  const keys = new Set(), body = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  for (const m of body.matchAll(/>([^<>]+)</g)) { const t = m[1].replace(/\s+/g, ' ').trim(); if (t && /\p{L}{2}/u.test(t)) keys.add(t); }
  for (const m of body.matchAll(/\s(?:title|placeholder|aria-label|alt)="([^"]+)"/g)) { const t = m[1].trim(); if (/\p{L}{2}/u.test(t)) keys.add(t); }
  return keys;
}

/** 2.171 : enlève les commentaires PHP (une apostrophe dans un commentaire faussait la lecture des textes) en gardant les chaînes intactes */
export function stripPhpComments(src) {
  let out = '', i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === "\'" || c === '"') { let j = i + 1; while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1; out += src.slice(i, j + 1); i = j + 1; }
    else if (c === '/' && src[i + 1] === '*') { const j = src.indexOf('*/', i + 2); i = j < 0 ? src.length : j + 2; out += ' '; }
    else if ((c === '/' && src[i + 1] === '/') || c === '#') { const j = src.indexOf('\n', i); i = j < 0 ? src.length : j; }
    else { out += c; i++; }
  }
  return out;
}

/** Les messages en français écrits dans le serveur (app/), pour traduire ce qu'il répond. */
export function phpKeys() {
  const keys = new Set(), walk = d => readdirSync(d).forEach(f => { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.php')) {
    const src = stripPhpComments(readFileSync(p, 'utf8')); for (const m of src.matchAll(/'((?:[^'\\]|\\.)*)'/g)) { const t = m[1].replace(/\\'/g, '\''); if (isFrench(t) && !/^[a-z_.]+$/.test(t) && !/\$|\{/.test(t)) keys.add(t); } } });
  walk(join(ROOT, 'app')); return keys;
}

const LOADER_RE = /<script id="i18n-loader">[\s\S]*?<\/script>/;
export function loader(hash) {
  return `<script id="i18n-loader">/* 2.163 : langue du jeu (français ou anglais) — choisie dans Compte ; l'anglais charge /lang/en.js (fait par npm run i18n) */
var __LANG_CODE = 'fr'; try { __LANG_CODE = localStorage.getItem('arcane_lang') === 'en' ? 'en' : 'fr'; } catch (e) {}
if (__LANG_CODE === 'en') { document.write('<script src="/lang/en.js?v=${hash}"><\\/script>'); document.documentElement.lang = 'en'; }
function __t(s) { var L = window.__LANG; if (!L || typeof s !== 'string') return s; var v = L[s]; return v == null ? s : v; }
function __tt(st) { var L = window.__LANG, k = st[0], i, o; for (i = 1; i < st.length; i++) k += '{' + (i - 1) + '}' + st[i]; var vals = Array.prototype.slice.call(arguments, 1), v = L && L[k];
  if (v == null) { o = st[0]; for (i = 1; i < st.length; i++) o += vals[i - 1] + st[i]; return o; } return v.replace(/\\{(\\d+)\\}/g, function (m, d, at, all) { return __tSuffix(String(vals[+d]), all.slice(0, at)); }); }
/* les petites terminaisons françaises (pluriel s/x, féminin e, « peut/peux », 1er/2e) glissées dans un texte anglais */
function __tSuffix(x, before) { if (!/^(s|x|e|es|t|er|ère|ème|ers)$/.test(x)) return x; var w = (before.match(/[\\p{L}\\d]+$/u) || [''])[0];
  if (/\\d$/.test(w)) { var n = +w.match(/\\d+$/)[0] % 100; return n > 10 && n < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'; }
  if (!w) return ''; if (x === 't' || x === 'e' || /(ed|en|ld|ue|ne|ot)$/i.test(w)) return ''; return 's'; }
function __tDom(root) { if (!window.__LANG) return; var w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT), n, t, v;
  while ((n = w.nextNode())) { if (n.parentNode && /^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) continue; t = n.nodeValue.replace(/\\s+/g, ' ').trim(); if (t && (v = window.__LANG[t]) != null) n.nodeValue = n.nodeValue.replace(n.nodeValue.trim(), v); }
  (root || document.body).querySelectorAll('[title],[placeholder],[aria-label],[alt]').forEach(function (el) { ['title', 'placeholder', 'aria-label', 'alt'].forEach(function (a) { var x = el.getAttribute(a); if (x && (v = window.__LANG[x.trim()]) != null) el.setAttribute(a, v); }); }); }
if (__LANG_CODE === 'en') document.addEventListener('DOMContentLoaded', function () { __tDom(document.body); if (window.__LANG && window.__LANG[document.title]) document.title = window.__LANG[document.title]; });
</script>`;
}

/** 2.166 : les modules (resources/game/mods/*.js) sont recopiés dans la page, chacun dans sa balise <script>, entre <!-- MODS --> et <!-- /MODS --> */
export function inlineMods(html) {
  const dir = join(ROOT, 'resources/game/mods'), files = existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.js')).sort() : [];
  const block = '<!-- MODS -->\n' + files.map(f => `<script id="mod-${f.replace(/\.js$/, '')}">\n${readFileSync(join(dir, f), 'utf8').replace(/<\/script/gi, '<\\/script')}\n</script>\n`).join('') + '<!-- /MODS -->';
  return html.replace(/<!-- MODS -->[\s\S]*?<!-- \/MODS -->/, () => block);
}

export function build() {
  let html = inlineMods(readFileSync(FILE, 'utf8'));
  const all = new Set(); let wrapped = 0;
  const parts = []; let last = 0;
  const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi; let m;
  while ((m = re.exec(html))) {
    if (/\ssrc\s*=|id="i18n-loader"|application\/ld\+json/.test(m[1] || '')) continue; /* ld+json : données pour Google, à laisser telles quelles */
    const codeStart = m.index + m[0].indexOf('>') + 1, code = m[2];
    const r = transform(code); r.keys.forEach(k => all.add(k)); wrapped += r.n;
    parts.push(html.slice(last, codeStart), r.code); last = codeStart + code.length;
  }
  parts.push(html.slice(last)); html = parts.join('');
  htmlKeys(html).forEach(k => all.add(k)); phpKeys().forEach(k => all.add(k));
  for (const m of html.matchAll(/\['\d+\.\d+(?:\.\d+)?', ('(?:[^'\\]|\\.)*')\]/g)) all.add(cookStr(m[1])); // l'historique des versions
  mkdirSync(join(ROOT, 'lang'), { recursive: true }); mkdirSync(join(ROOT, 'public/lang'), { recursive: true });
  const enFile = join(ROOT, 'lang/en.json'), en = existsSync(enFile) ? JSON.parse(readFileSync(enFile, 'utf8')) : {};
  const keys = [...all].sort(), missing = keys.filter(k => en[k] == null);
  writeFileSync(join(ROOT, 'lang/keys.json'), JSON.stringify(keys, null, 1) + '\n');
  writeFileSync(join(ROOT, 'lang/missing.json'), JSON.stringify(missing, null, 1) + '\n');
  const used = {}; keys.forEach(k => { if (en[k] != null && en[k] !== k) used[k] = en[k]; });
  const js = 'window.__LANG=' + JSON.stringify(used) + ';\n', hash = createHash('sha1').update(js).digest('hex').slice(0, 10);
  writeFileSync(join(ROOT, 'public/lang/en.js'), js);
  const L = loader(hash);
  html = LOADER_RE.test(html) ? html.replace(LOADER_RE, () => L) : html.replace(/<head>/i, h => h + '\n' + L);
  writeFileSync(FILE, html);
  return { wrapped, keys: keys.length, missing: missing.length, translated: Object.keys(used).length, hash };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(build());
