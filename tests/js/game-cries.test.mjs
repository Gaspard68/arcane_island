// Chaque vrai cri de monture a son fichier, et chaque fichier a sa licence.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const code = readFileSync('resources/game/mods/z239-animaux.js', 'utf8');
const cries = [...code.match(/VRAIS = \[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]).sort();
const files = readdirSync('public/sfx').filter(f => f.startsWith('cri_')).map(f => f.slice(4, -4)).sort();

test('les cris enregistrés et leurs fichiers vont ensemble', () => {
  assert.ok(cries.length > 0);
  assert.deepEqual(files, cries);
});

test('chaque cri existe dans la liste des cris et a sa licence', () => {
  const licence = readFileSync('public/sfx/LICENSE-cris.txt', 'utf8');
  for (const k of cries) {
    assert.match(code, new RegExp(`\\n    ${k}: \\[`), k);
    assert.match(licence, new RegExp(`^cri_${k} `, 'm'), k);
  }
});
