// Vérifie que le JavaScript du jeu (les balises <script> sans src) se lit sans erreur de syntaxe
// (et que les données pour Google, en JSON, sont valides),
// sans l'exécuter. Utilisé par la CI : `node scripts/check-game.mjs`.
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';

/** Liste les scripts écrits dans la page (avec leur ligne de départ). */
export function inlineScripts(html) {
  const out = [];
  const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    if (/\ssrc\s*=/.test(m[1] || '')) continue;
    const s = { line: html.slice(0, m.index).split('\n').length, code: m[2] };
    /* données pour Google (type="application/ld+json") : du JSON, pas du JavaScript */
    if (/\stype\s*=\s*["']?application\/ld\+json/i.test(m[1] || '')) s.json = true;
    out.push(s);
  }
  return out;
}

/** Renvoie la liste des erreurs de syntaxe (vide si tout va bien). */
export function checkHtml(html, name = 'index.html') {
  const errors = [];
  for (const s of inlineScripts(html)) {
    try {
      if (s.json) JSON.parse(s.code);
      else new Script(s.code, { filename: `${name}:${s.line}` });
    } catch (e) {
      errors.push(`${name} (script ligne ${s.line}) : ${e.message}`);
    }
  }
  return errors;
}

export function main(file = 'resources/game/index.html', out = console) {
  const html = readFileSync(file, 'utf8');
  const n = inlineScripts(html).length;
  const errors = checkHtml(html, file);
  if (n === 0) errors.push(`${file} : aucun script trouvé`);
  for (const e of errors) out.error(e);
  if (!errors.length) out.log(`${file} : ${n} script(s), syntaxe OK`);
  return errors.length ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv[2]);
}
