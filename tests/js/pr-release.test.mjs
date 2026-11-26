import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeCommits, mergedPr } from '../../scripts/release/pr-release.mjs';
import { describe } from '../../scripts/release/game-version.mjs';

test('mergedPr : seulement un vrai numéro de PR', () => {
  assert.equal(mergedPr({ MERGED_PR: '12' }), 12);
  for (const v of [undefined, '', 'abc', '1; rm -rf', '-3', '1.5']) assert.equal(mergedPr({ MERGED_PR: v }), null, String(v));
  assert.equal(mergedPr(), null);
});

test('analyzeCommits : PR fusionnée → au moins un correctif (30 PR différentes)', async () => {
  for (let n = 1; n <= 30; n++) {
    const logs = [];
    assert.equal(await analyzeCommits({}, { env: { MERGED_PR: String(n) }, commits: [{ subject: 'chore: x' }], logger: { log: (...a) => logs.push(a) } }), 'patch');
    assert.equal(logs[0][1], n);
  }
  assert.equal(await analyzeCommits({}, { env: { MERGED_PR: '4' }, commits: [{}] }), 'patch');
  assert.equal(await analyzeCommits({}, { env: { MERGED_PR: '4' }, commits: [] }), null, 'job relancé sans nouveau commit');
  assert.equal(await analyzeCommits({}, { env: { MERGED_PR: '4' } }), null);
});

test('analyzeCommits : push direct sans PR → rien (feat / fix décident seuls)', async () => {
  assert.equal(await analyzeCommits({}, { env: {} }), null);
  const saved = process.env.MERGED_PR;
  delete process.env.MERGED_PR;
  try {
    assert.equal(await analyzeCommits({}, {}), null);
    process.env.MERGED_PR = '9';
    assert.equal(await analyzeCommits({}, { commits: [{}] }), 'patch');
  } finally {
    if (saved === undefined) delete process.env.MERGED_PR; else process.env.MERGED_PR = saved;
  }
});

test('historique du jeu : PR sans feat / fix → son titre', () => {
  const chore = [{ subject: 'chore(deps): bump phpunit from 12 to 13' }];
  assert.equal(describe(chore, { MERGED_PR: '1', MERGED_PR_TITLE: 'chore(deps): bump phpunit from 12 to 13' }), 'Améliorations techniques (PR #1 : bump phpunit from 12 to 13)');
  assert.equal(describe(chore, { MERGED_PR: '2', MERGED_PR_TITLE: 'Nettoyage' }), 'Améliorations techniques (PR #2 : Nettoyage)');
  assert.equal(describe(chore, { MERGED_PR: '3' }), 'Améliorations techniques (PR #3)');
  assert.equal(describe(chore, { MERGED_PR: 'x' }), 'Corrections et améliorations');
  assert.equal(describe([{ subject: 'feat: île de glace' }], { MERGED_PR: '4', MERGED_PR_TITLE: 'feat: île de glace' }), 'Île de glace');
});
