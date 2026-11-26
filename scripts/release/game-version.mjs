// Plugin semantic-release local : écrit le numéro de la nouvelle release GitHub dans le jeu.
// - const GAME_VERSION = '…'  → le numéro (ex. 2.76.0)
// - une ligne ajoutée à la fin de VERSIONS (l'historique affiché dans le jeu),
//   faite à partir des messages de commit (feat / fix / perf), en français.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const GAME_FILE = 'resources/game/index.html';
const KEEP = ['feat', 'fix', 'perf'];
const HEADER = /^(\w+)(\([^)]*\))?!?:\s*(.+)$/;

/** Les phrases à mettre dans l'historique du jeu, à partir des commits de la release. */
export function describe(commits) {
  const lines = [];
  for (const c of [...(commits || [])].reverse()) { // semantic-release les donne du plus récent au plus ancien
    const m = HEADER.exec(String(c.subject || c.message || '').split('\n')[0].trim());
    if (!m || !KEEP.includes(m[1])) continue;
    const text = m[3].trim();
    const nice = text.charAt(0).toUpperCase() + text.slice(1);
    if (!lines.includes(nice)) lines.push(nice);
  }
  return lines.length ? lines.join(' ; ') : 'Corrections et améliorations';
}

/** Texte sûr entre apostrophes droites dans du JavaScript. */
export function jsString(text) {
  return String(text)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r?\n/g, ' ')
    .replace(/<\/script/gi, '<\\/script');
}

/** Renvoie le HTML du jeu avec la nouvelle version écrite dedans. */
export function applyVersion(html, version, text) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`Numéro de version invalide : ${version}`);
  const gv = /const GAME_VERSION = '[^']*';/;
  if (!gv.test(html)) throw new Error('const GAME_VERSION introuvable dans le jeu');
  const end = '\n];\nconst GAME_VERSION';
  const at = html.indexOf(end);
  if (at < 0) throw new Error('Fin de la liste VERSIONS introuvable dans le jeu');
  if (html.includes(`['${version}', `)) return html.replace(gv, `const GAME_VERSION = '${version}';`);
  const line = `,\n  ['${version}', '${jsString(text)}']`;
  return (html.slice(0, at) + line + html.slice(at)).replace(gv, `const GAME_VERSION = '${version}';`);
}

/** Étape « prepare » de semantic-release. */
export async function prepare(pluginConfig, context) {
  const file = resolve(context.cwd || process.cwd(), (pluginConfig && pluginConfig.file) || GAME_FILE);
  const version = context.nextRelease.version;
  const html = applyVersion(readFileSync(file, 'utf8'), version, describe(context.commits));
  writeFileSync(file, html);
  if (context.logger) context.logger.log('Version %s écrite dans %s', version, file);
}
