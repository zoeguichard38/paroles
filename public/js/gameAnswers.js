export function normalizeAnswer(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[’‘]/g, "'")
    .toLocaleLowerCase('fr');
}

export function isAnswerCorrect(answer, expected) {
  const normalizedAnswer = normalizeAnswer(answer);
  return normalizedAnswer !== '' && normalizedAnswer === normalizeAnswer(expected);
}

export function getAnswerResults(tokens, answers) {
  return tokens.map((token, index) => {
    if (!token.hidden || token.maskable === false) {
      return null;
    }
    const answer = answers?.[index] ?? '';
    return {
      index,
      answer,
      expected: token.value,
      correct: isAnswerCorrect(answer, token.value),
    };
  }).filter(Boolean);
}

export function getLiveAnswerResults(tokens, answers) {
  return getAnswerResults(tokens, answers)
    .filter((result) => normalizeAnswer(result.answer) !== '');
}

export function getLiveAnswerSummary(tokens, answers) {
  const results = getLiveAnswerResults(tokens, answers);
  const correct = results.filter((result) => result.correct).length;
  return {
    filled: results.length,
    correct,
    incorrect: results.length - correct,
  };
}

export function getTypedProgress(tokens, answers) {
  const results = getAnswerResults(tokens, answers);
  const revealed = results.filter((result) => normalizeAnswer(result.answer) !== '').length;
  return {
    total: results.length,
    revealed,
    remaining: results.length - revealed,
  };
}

export function areAllAnswersCorrect(tokens, answers) {
  return getAnswerResults(tokens, answers).every((result) => result.correct);
}
