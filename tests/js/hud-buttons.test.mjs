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

test('pendant un voyage, l’auto-clic se cache avec les autres boutons (il passait sous l’image du bateau)', () => {
  const regle = html.split('\n').find(l => l.startsWith('body.voyaging #hud'));
  assert.ok(regle, 'règle qui cache les boutons pendant le voyage introuvable');
  assert.ok(regle.includes('body.voyaging #b105chip') && regle.includes('visibility:hidden!important'), 'l’auto-clic doit être caché pendant le voyage');
});
