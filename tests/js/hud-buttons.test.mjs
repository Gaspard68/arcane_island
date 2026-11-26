// Boutons du haut de l'écran : chacun doit avoir une action (un bouton sans onclick ne fait rien quand on clique).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../../resources/game/index.html', import.meta.url), 'utf8');

test('les boutons Multijoueur, Vue et Apparaître ont bien une action', () => {
  for (const id of ['bMp', 'bView', 'bSpawn']) {
    assert.ok(html.includes(`id="${id}"`), `bouton ${id} introuvable`);
    assert.ok(html.includes(`$('#${id}').onclick =`), `le bouton ${id} ne fait rien quand on clique`);
  }
  assert.ok(html.includes("$('#bMp').onclick = () => openMpPanel();"), 'Multijoueur doit ouvrir le panneau multijoueur');
});
