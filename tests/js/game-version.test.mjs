import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyVersion, describe, jsString, prepare, GAME_FILE } from '../../scripts/release/game-version.mjs';

const HTML = "<script>\nconst VERSIONS = [\n  ['2.75', 'Ancienne']\n];\nconst GAME_VERSION = '2.75'; // note\n</script>";

test('describe : garde feat, fix et perf, sans le préfixe, sans doublon', () => {
  const commits = [
    { subject: 'feat(jeu): nouvelle île' },
    { subject: 'fix: les invités se connectent' },
    { message: 'perf!: plus rapide\n\ncorps' },
    { subject: 'ci: pipeline' },
    { subject: 'pas conventionnel' },
    { subject: 'fix: les invités se connectent' },
    {},
  ];
  assert.equal(describe(commits), 'Les invités se connectent ; Plus rapide ; Nouvelle île');
});

test('describe : texte par défaut sans commit utile', () => {
  assert.equal(describe([{ subject: 'chore: rien' }]), 'Corrections et améliorations');
  assert.equal(describe(undefined), 'Corrections et améliorations');
});

test('jsString : échappe apostrophes, barres, retours à la ligne et </script>', () => {
  assert.equal(jsString("l'île \\ a\nb </SCRIPT>"), "l\\'île \\\\ a b <\\/script>");
});

test('applyVersion : ajoute la ligne et change GAME_VERSION', () => {
  const out = applyVersion(HTML, '2.76.0', "L'arène");
  assert.match(out, /\['2\.75', 'Ancienne'\],\n {2}\['2\.76\.0', 'L\\'arène'\]\n\];/);
  assert.match(out, /const GAME_VERSION = '2\.76\.0'; \/\/ note/);
  // le résultat reste du JavaScript valide, avec la bonne valeur
  const code = out.replace(/<\/?script>/g, '') + '\n;[VERSIONS, GAME_VERSION]';
  const [versions, gv] = new Function(`return eval(${JSON.stringify(code)})`)();
  assert.equal(gv, '2.76.0');
  assert.deepEqual(versions.at(-1), ['2.76.0', "L'arène"]);
});

test('applyVersion : relancée deux fois, pas de doublon', () => {
  const once = applyVersion(HTML, '2.76.0', 'A');
  assert.equal(applyVersion(once, '2.76.0', 'A'), once);
});

test('applyVersion : refuse les fichiers ou numéros inattendus', () => {
  assert.throws(() => applyVersion(HTML, '2.76', 'x'), /invalide/);
  assert.throws(() => applyVersion('const VERSIONS = [\n];\n', '1.0.0', 'x'), /GAME_VERSION introuvable/);
  assert.throws(() => applyVersion("const GAME_VERSION = '1';", '1.0.0', 'x'), /VERSIONS introuvable/);
});

test('prepare : écrit dans le fichier du jeu (chemin par défaut et chemin donné)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'gv-'));
  mkdirSync(join(dir, 'resources/game'), { recursive: true });
  writeFileSync(join(dir, GAME_FILE), HTML);
  const logs = [];
  await prepare({}, { cwd: dir, nextRelease: { version: '3.0.0' }, commits: [{ subject: 'feat!: refonte' }], logger: { log: (...a) => logs.push(a) } });
  assert.match(readFileSync(join(dir, GAME_FILE), 'utf8'), /\['3\.0\.0', 'Refonte'\]/);
  assert.equal(logs.length, 1);

  writeFileSync(join(dir, 'autre.html'), HTML);
  const cwd = process.cwd();
  process.chdir(dir);
  try {
    await prepare({ file: 'autre.html' }, { nextRelease: { version: '2.75.1' }, commits: [] });
  } finally {
    process.chdir(cwd);
  }
  assert.match(readFileSync(join(dir, 'autre.html'), 'utf8'), /const GAME_VERSION = '2\.75\.1';/);
  await prepare(undefined, { cwd: dir, nextRelease: { version: '3.0.1' }, commits: [] });
  assert.match(readFileSync(join(dir, GAME_FILE), 'utf8'), /'3\.0\.1', 'Corrections et améliorations'/);
});
