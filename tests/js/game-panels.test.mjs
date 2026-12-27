// Deux modules ne doivent jamais donner le même nom à leur fenêtre : la deuxième remplacerait la première sans prévenir
// (c'est arrivé au mur de graffitis, remplacé par le jeu « Le mur qui avance », et à /fermerile).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const DIR = 'resources/game/mods/';
const files = readdirSync(DIR).filter(f => f.endsWith('.js')).sort();

/** Fenêtres refaites exprès par un module plus récent. */
const REFAITES = ['confort_news', 'saison'];

const declared = code => new Set([...code.matchAll(/(?<![\w.])PANELS\.(\w+) = /g)].map(m => m[1]));

test('aucune fenêtre n’est déclarée par deux modules', () => {
  const by = new Map();
  for (const f of files) for (const p of declared(readFileSync(DIR + f, 'utf8'))) by.set(p, [...(by.get(p) || []), f]);
  const twice = [...by].filter(([p, l]) => l.length > 1 && !REFAITES.includes(p)).map(([p, l]) => `${p} : ${l.join(', ')}`);
  assert.ok(by.size > 300, `seulement ${by.size} fenêtres trouvées`);
  assert.deepEqual(twice, []);
});
