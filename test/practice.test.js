import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createPractice,
  getPracticeProgress,
  revealAllWords,
  revealWord,
  tokenizeLyrics,
} from '../public/js/practice.js';

test('tokenise les paroles sans perdre le texte', () => {
  const lyrics = 'Hello,\nworld!';
  const tokens = tokenizeLyrics(lyrics);

  assert.equal(tokens.map((token) => token.value).join(''), lyrics);
  assert.deepEqual(
    tokens.filter((token) => token.type === 'word').map((token) => token.value),
    ['Hello', 'world'],
  );
});

test('masque le nombre de mots demandé', () => {
  const tokens = createPractice('One two three four', 0.5, () => 0);

  assert.equal(getPracticeProgress(tokens).total, 2);
  assert.equal(tokens.filter((token) => token.hidden).length, 2);
});

test('révèle les mots un par un puis tous les mots', () => {
  let tokens = createPractice('One two', 0.5, () => 0);
  const hiddenIndex = tokens.findIndex((token) => token.hidden);
  tokens = revealWord(tokens, hiddenIndex);

  assert.deepEqual(getPracticeProgress(tokens), { total: 1, revealed: 1, remaining: 0 });

  tokens = createPractice('One two three', 0.5, () => 0);
  tokens = revealAllWords(tokens);
  assert.deepEqual(getPracticeProgress(tokens), { total: 2, revealed: 2, remaining: 0 });
});

test('gère des paroles sans mots', () => {
  const tokens = createPractice('...\n---', 0.5, () => 0);
  assert.deepEqual(getPracticeProgress(tokens), { total: 0, revealed: 0, remaining: 0 });
});
