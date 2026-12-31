import assert from 'node:assert/strict';
import test from 'node:test';
import {
  countWordLetters,
  countWords,
  createGame,
  createPractice,
  getMissingWordCount,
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

test('compte les lettres pour dimensionner les tirets masqués', () => {
  assert.equal(countWordLetters('a'), 1);
  assert.equal(countWordLetters('Hello'), 5);
  assert.equal(countWordLetters('l’amour'), 6);
  assert.equal(countWordLetters('abc-123'), 6);
});

test('masque le nombre de mots demandé', () => {
  const tokens = createPractice('One two three four', 0.5, () => 0);

  assert.equal(getPracticeProgress(tokens).total, 2);
  assert.equal(tokens.filter((token) => token.hidden).length, 2);
});

test('convertit les points en nombre de mots masqués', () => {
  assert.equal(countWords('One two three'), 3);
  assert.equal(getMissingWordCount(10, 20), 2);
  assert.equal(getMissingWordCount(50, 20), 10);
  assert.equal(getMissingWordCount(50, 4), 4);
  assert.equal(getMissingWordCount(0, 20), 0);
});

test('crée une partie avec le nombre exact de mots masqués', () => {
  const tokens = createGame('One two three four', 10, () => 0);
  assert.equal(getPracticeProgress(tokens).total, 2);

  const lyrics = Array.from({ length: 20 }, (_, index) => `mot${index}`).join(' ');
  assert.equal(getPracticeProgress(createGame(lyrics, 50, () => 0)).total, 10);
});

test('utilise les mots sélectionnés dans l’édition pour le mode jeu', () => {
  const tokens = tokenizeLyrics('One two three');
  const wordIndexes = tokens
    .map((token, index) => token.type === 'word' ? index : -1)
    .filter((index) => index !== -1);
  const gameTokens = createGame('One two three', 50, () => 0, [wordIndexes[1]]);

  assert.deepEqual(
    gameTokens.filter((token) => token.hidden).map((token) => token.value),
    ['two'],
  );
});

test('conserve une sélection vide sans masquage automatique', () => {
  const gameTokens = createGame('One two', 50, () => 0, []);
  assert.equal(getPracticeProgress(gameTokens).total, 0);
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

test('laisse les passages entre crochets et parenthèses visibles', () => {
  const lyrics = '[Intro] One (chœur) two';
  const tokens = tokenizeLyrics(lyrics);

  assert.equal(tokens.map((token) => token.value).join(''), lyrics);
  assert.equal(countWords(lyrics), 2);
  assert.equal(tokens.find((token) => token.value === 'Intro').maskable, false);
  assert.equal(tokens.find((token) => token.value === 'chœur').maskable, false);

  const gameTokens = createGame(lyrics, 50, () => 0);
  assert.deepEqual(
    gameTokens.filter((token) => token.hidden).map((token) => token.value),
    ['One', 'two'],
  );
});

test('ignore les sélections manuelles dans les passages protégés', () => {
  const lyrics = '[Intro] One';
  const tokens = tokenizeLyrics(lyrics);
  const introIndex = tokens.findIndex((token) => token.value === 'Intro');
  const oneIndex = tokens.findIndex((token) => token.value === 'One');
  const gameTokens = createGame(lyrics, 50, () => 0, [introIndex, oneIndex]);

  assert.deepEqual(
    gameTokens.filter((token) => token.hidden).map((token) => token.value),
    ['One'],
  );
});
