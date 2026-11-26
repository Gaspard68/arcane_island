// Fenêtre « Donner / Retirer » du tableau des admins : on teste le vrai code du jeu (extrait de index.html).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../../resources/game/index.html', import.meta.url), 'utf8');
const fn = (name) => {
  const i = html.indexOf(`function ${name}(`);
  assert.ok(i >= 0, `${name} introuvable dans le jeu`);
  return html.slice(i, html.indexOf('\n}\n', i) + 2);
};

function load() {
  const env = { toasts: [], renders: 0, inputs: {} };
  const make = new Function('env', `
    const ADM = {}, toast = (t) => env.toasts.push(t), renderPanel = () => { env.renders++; };
    const __t = (s) => s, __tt = (st, ...v) => st.reduce((o, p, i) => o + v[i - 1] + p); // le jeu en français : textes tels quels
    const GIFT_KINDS = {}; // 2.167 : objets des modules (aucun dans ce test)
    const $ = (sel) => env.inputs[sel] || null;
    const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
    ${fn('bkAmount')}
    ${fn('admBkAdd')}
    return { ADM, admBkAdd, bkAmount };`);
  return { env, ...make(env) };
}
const basket = (g, kind, extra = {}) => { g.ADM.bk = { who: 'Bob', take: false, list: [], kind, key: '', lvl: 1, qty: '', msg: '', ...extra }; return g.ADM.bk; };

test('« + Ajouter » met bien chaque sorte de chose dans la liste (30 essais par sorte)', () => {
  const cases = [
    ['gold', { qty: '12,50' }, { kind: 'gold', key: 'gold', qty: 12.5 }],
    ['power', { qty: '2k' }, { kind: 'power', key: 'power', qty: 2000 }],
    ['level', { qty: '3' }, { kind: 'level', key: 'niveau', qty: 3 }],
    ['potion', { qty: '5' }, { kind: 'potion', key: 'potion', qty: 5 }],
    ['mpotion', { qty: '' }, { kind: 'mpotion', key: 'mpotion', qty: 1 }],
    ['weapon', { key: 'epee', lvl: 4, qty: '2' }, { kind: 'weapon', key: 'epee', qty: 2, level: 4 }],
    ['mount', { key: 'dragon', qty: '50' }, { kind: 'mount', key: 'dragon', qty: 20 }],
    ['outfit', { key: 'tout' }, { kind: 'outfit', key: 'tout', qty: 1 }],
    ['ore', { key: 'fer', qty: '7' }, { kind: 'ore', key: 'fer', qty: 7 }],
    ['res', { key: 'bois', qty: '9' }, { kind: 'res', key: 'bois', qty: 9 }],
  ];
  for (const [kind, extra, want] of cases) {
    for (let i = 0; i < 30; i++) {
      const g = load(), B = basket(g, kind, extra);
      g.admBkAdd();
      assert.deepEqual(B.list, [want], `${kind} (essai ${i + 1})`);
      assert.equal(B.qty, '');
      assert.equal(g.env.renders, 1);
    }
  }
});

test('plusieurs choses différentes s’ajoutent les unes après les autres', () => {
  const g = load(), B = basket(g, 'gold');
  for (let i = 1; i <= 30; i++) {
    B.kind = 'ore'; B.key = `minerai${i}`; B.qty = String(i);
    g.admBkAdd();
    assert.equal(B.list.length, i);
  }
  B.kind = 'ore'; B.key = 'minerai31'; g.admBkAdd();
  assert.equal(B.list.length, 30, '30 objets au maximum');
  assert.match(g.env.toasts.at(-1), /30 objets maximum/);
});

test('la même chose deux fois : les quantités s’additionnent, avec un plafond', () => {
  const g = load(), B = basket(g, 'gold');
  for (let i = 0; i < 30; i++) { B.qty = '0,10'; g.admBkAdd(); }
  assert.equal(B.list.length, 1);
  assert.equal(B.list[0].qty, 3);
  B.kind = 'potion';
  for (let i = 0; i < 3; i++) { B.qty = '60'; g.admBkAdd(); }
  assert.equal(B.list.find((x) => x.kind === 'potion').qty, 100);
  assert.match(g.env.toasts.at(-1), /100 au maximum/);
  B.kind = 'outfit'; B.key = 'pirate'; g.admBkAdd(); g.admBkAdd();
  assert.equal(B.list.filter((x) => x.kind === 'outfit').length, 1);
});

test('montant vide ou faux : rien n’est ajouté', () => {
  const g = load(), B = basket(g, 'gold', { qty: 'abc' });
  g.admBkAdd();
  assert.equal(B.list.length, 0);
  assert.match(g.env.toasts[0], /montant/);
  assert.equal(g.env.renders, 0);
});

test('les champs du formulaire sont lus au moment du clic', () => {
  const g = load(), B = basket(g, 'weapon');
  g.env.inputs = { '#bkKey': { value: 'hache' }, '#bkQ': { value: '4' }, '#bkL': { value: '7' } };
  g.admBkAdd();
  assert.deepEqual(B.list, [{ kind: 'weapon', key: 'hache', qty: 4, level: 7 }]);
});
