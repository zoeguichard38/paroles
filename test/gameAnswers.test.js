import assert from 'node:assert/strict';
import test from 'node:test';
import {
  areAllAnswersCorrect,
  getAnswerResults,
  getLiveAnswerResults,
  getLiveAnswerSummary,
  getTypedProgress,
  isAnswerCorrect,
  normalizeAnswer,
} from '../public/js/gameAnswers.js';

const tokens = [
  { type: 'text', value: ' ' },
  { type: 'word', value: 'Bonjour', hidden: true, revealed: false },
  { type: 'text', value: ' ' },
  { type: 'word', value: 'l’amour', hidden: true, revealed: false },
];

test('normalise la casse, les espaces et les apostrophes', () => {
  assert.equal(normalizeAnswer('  BONJOUR  '), 'bonjour');
  assert.equal(isAnswerCorrect("L’amour", "l'amour"), true);
  assert.equal(isAnswerCorrect('', 'Bonjour'), false);
});

test('compte les réponses remplies sans juger leur exactitude', () => {
  const answers = { 1: 'bonjour', 3: '' };
  assert.deepEqual(getTypedProgress(tokens, answers), {
    total: 2,
    revealed: 1,
    remaining: 1,
  });
});

test('identifie les bonnes et mauvaises réponses', () => {
  const answers = { 1: 'bonjour', 3: 'love' };
  const results = getAnswerResults(tokens, answers);

  assert.deepEqual(results.map((result) => result.correct), [true, false]);
  assert.equal(areAllAnswersCorrect(tokens, answers), false);
  assert.equal(areAllAnswersCorrect(tokens, { 1: 'BONJOUR', 3: "l'amour" }), true);
});

test('résume les réponses non vides pour l’aperçu du présentateur', () => {
  const answers = { 1: ' BONJOUR ', 3: 'love' };
  const results = getLiveAnswerResults(tokens, answers);

  assert.deepEqual(results.map((result) => ({ index: result.index, correct: result.correct })), [
    { index: 1, correct: true },
    { index: 3, correct: false },
  ]);
  assert.deepEqual(getLiveAnswerSummary(tokens, answers), {
    filled: 2,
    correct: 1,
    incorrect: 1,
  });
  assert.deepEqual(getLiveAnswerSummary(tokens, { 1: ' ', 3: '' }), {
    filled: 0,
    correct: 0,
    incorrect: 0,
  });
});
