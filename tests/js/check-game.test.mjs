import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// chargé comme si on tapait « node scripts/check-game.mjs » : il vérifie tout de suite le vrai jeu
const SCRIPT = new URL('../../scripts/check-game.mjs', import.meta.url);
const argv = process.argv, log = console.log, seen = [];
process.argv = [argv[0], fileURLToPath(SCRIPT)];
console.log = (m) => seen.push(m);
const { checkHtml, inlineScripts, main } = await import(SCRIPT.href);
process.argv = argv; console.log = log;
const cliExit = process.exitCode;
process.exitCode = undefined;

const quiet = () => { const o = { logs: [], errors: [] }; o.log = (m) => o.logs.push(m); o.error = (m) => o.errors.push(m); return o; };

test('inlineScripts : ignore les scripts externes, donne la ligne', () => {
  const s = inlineScripts('<p>\n<script src="a.js"></script>\n<script type="module">let a = 1;</script><script>b()</script>');
  assert.deepEqual(s, [{ line: 3, code: 'let a = 1;' }, { line: 3, code: 'b()' }]);
});

test('checkHtml : signale une erreur de syntaxe sans exécuter le code', () => {
  assert.deepEqual(checkHtml('<script>throw new Error("jamais exécuté")</script>'), []);
  const errs = checkHtml('<script>let = ;</script>', 'x.html');
  assert.equal(errs.length, 1);
  assert.match(errs[0], /^x\.html \(script ligne 1\) :/);
});

test('checkHtml : les données pour Google (ld+json) sont lues comme du JSON', () => {
  assert.deepEqual(inlineScripts('<script type="application/ld+json">{"a":1}</script>'), [{ line: 1, code: '{"a":1}', json: true }]);
  assert.deepEqual(checkHtml('<script type="application/ld+json">{"@type":"VideoGame"}</script>'), []);
  assert.equal(checkHtml("<script type='application/ld+json'>{a:1}</script>").length, 1);
});

test('main : 0 si tout va bien, 1 sinon, 1 sans script', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cg-'));
  const ok = join(dir, 'ok.html'), bad = join(dir, 'bad.html'), none = join(dir, 'none.html');
  writeFileSync(ok, '<script>const a = 1;</script>');
  writeFileSync(bad, '<script>const = 1;</script>');
  writeFileSync(none, '<p>rien</p>');
  let o = quiet();
  assert.equal(main(ok, o), 0); assert.equal(o.logs.length, 1);
  o = quiet(); assert.equal(main(bad, o), 1); assert.equal(o.errors.length, 1);
  o = quiet(); assert.equal(main(none, o), 1); assert.match(o.errors[0], /aucun script/);
});

test('le vrai jeu se lit sans erreur de syntaxe', () => {
  const o = quiet();
  assert.equal(main('resources/game/index.html', o), 0, o.errors.join('\n'));
});

test('lancé en ligne de commande, il vérifie le jeu', () => {
  assert.equal(cliExit, 0);
  assert.match(seen[0], /syntaxe OK/);
});
