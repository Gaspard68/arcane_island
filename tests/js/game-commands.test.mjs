// Deux activités ne doivent jamais se partager la même commande : la deuxième remplacerait la première sans prévenir
// (c'est arrivé à /maquette, /duo, /boutons, /dressage et /bataille).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const DIR = 'resources/game/mods/';
const files = readdirSync(DIR).filter(f => f.endsWith('.js')).sort();

/** Commandes déclarées par un module (celles qu'il enveloppe exprès, avec « const x = CMDS['/y'] », sont à part). */
function declared(code) {
  const own = new Set();
  const wrapped = new Set([...code.matchAll(/[=(,] CMDS\['(\/[^']+)'\][,;)]/g)].map(m => m[1]));
  for (const m of code.matchAll(/CMDS\['(\/[^']+)'\] = /g)) if (!wrapped.has(m[1])) own.add(m[1]);
  for (const m of code.matchAll(/\{cmd: '(\/[^']+)'(?:, alias: \[([^\]]*)\])?/g)) {
    own.add(m[1]);
    for (const a of (m[2] || '').matchAll(/'(\/[^']+)'/g)) own.add(a[1]);
  }
  for (const m of code.matchAll(/test: \['(\/[^']+)'/g)) own.add(m[1]);
  return own;
}

test('aucune commande n’est déclarée par deux modules', () => {
  const by = new Map();
  for (const f of files) for (const c of declared(readFileSync(DIR + f, 'utf8'))) by.set(c, [...(by.get(c) || []), f]);
  const twice = [...by].filter(([, l]) => l.length > 1).map(([c, l]) => `${c} : ${l.join(', ')}`);
  assert.ok(by.size > 700, `seulement ${by.size} commandes trouvées`);
  assert.deepEqual(twice, []);
});

test('un double est bien repéré, et une commande enveloppée ne compte pas', () => {
  assert.deepEqual([...declared("CMDS['/a'] = f; K.add({cmd: '/b', alias: ['/c'], panel: 'x', test: ['/bok', 't', f]});")], ['/a', '/b', '/c', '/bok']);
  assert.deepEqual([...declared("const a0 = CMDS['/a']; CMDS['/a'] = () => a0();")], []);
});
