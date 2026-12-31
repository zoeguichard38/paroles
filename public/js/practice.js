const wordPattern = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

export function tokenizeLyrics(lyrics) {
  const tokens = [];
  let lastIndex = 0;

  for (const match of lyrics.matchAll(wordPattern)) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: lyrics.slice(lastIndex, match.index) });
    }
    tokens.push({ type: 'word', value: match[0] });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < lyrics.length) {
    tokens.push({ type: 'text', value: lyrics.slice(lastIndex) });
  }

  return tokens;
}

function maskTokens(tokens, hiddenCount, random) {
  const wordIndexes = tokens
    .map((token, index) => (token.type === 'word' ? index : -1))
    .filter((index) => index !== -1);
  const normalizedHiddenCount = Math.min(wordIndexes.length, Math.max(0, hiddenCount));
  const shuffledIndexes = [...wordIndexes];

  for (let index = shuffledIndexes.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(random() * (index + 1));
    [shuffledIndexes[index], shuffledIndexes[randomIndex]] = [
      shuffledIndexes[randomIndex],
      shuffledIndexes[index],
    ];
  }

  const hiddenIndexes = new Set(shuffledIndexes.slice(0, normalizedHiddenCount));
  return tokens.map((token, index) =>
    token.type === 'word' && hiddenIndexes.has(index)
      ? { ...token, hidden: true, revealed: false }
      : token,
  );
}

export function countWords(lyrics) {
  return tokenizeLyrics(lyrics).filter((token) => token.type === 'word').length;
}

export function countWordLetters(value) {
  return (String(value).match(/[\p{L}\p{N}]/gu) ?? []).length;
}

export function getMissingWordCount(points, totalWords) {
  const numericPoints = Number(points);
  const normalizedPoints = Number.isFinite(numericPoints) ? Math.max(0, numericPoints) : 0;
  const requestedCount = normalizedPoints === 0
    ? 0
    : Math.max(1, Math.round(normalizedPoints / 5));
  return Math.min(Math.max(0, totalWords), requestedCount);
}

function maskSelectedTokens(tokens, selectedIndexes) {
  const hiddenIndexes = new Set(
    selectedIndexes.filter((index) => tokens[index]?.type === 'word'),
  );
  return tokens.map((token, index) =>
    hiddenIndexes.has(index) ? { ...token, hidden: true, revealed: false } : token,
  );
}

export function createGame(lyrics, points, random = Math.random, missingWordIndexes = null) {
  const tokens = tokenizeLyrics(lyrics);
  if (Array.isArray(missingWordIndexes)) {
    return maskSelectedTokens(tokens, missingWordIndexes);
  }

  const totalWords = tokens.filter((token) => token.type === 'word').length;
  return maskTokens(tokens, getMissingWordCount(points, totalWords), random);
}

export function createPractice(lyrics, density = 0.3, random = Math.random) {
  const tokens = tokenizeLyrics(lyrics);
  const totalWords = tokens.filter((token) => token.type === 'word').length;
  const normalizedDensity = Math.min(1, Math.max(0, density));
  const hiddenCount = totalWords === 0
    ? 0
    : Math.min(totalWords, Math.max(1, Math.round(totalWords * normalizedDensity)));
  return maskTokens(tokens, hiddenCount, random);
}

export function revealWord(tokens, tokenIndex) {
  return tokens.map((token, index) =>
    index === tokenIndex && token.hidden ? { ...token, revealed: true } : token,
  );
}

export function revealAllWords(tokens) {
  return tokens.map((token) => token.hidden ? { ...token, revealed: true } : token);
}

export function getPracticeProgress(tokens) {
  const hiddenWords = tokens.filter((token) => token.hidden);
  const revealed = hiddenWords.filter((token) => token.revealed).length;
  return {
    total: hiddenWords.length,
    revealed,
    remaining: hiddenWords.length - revealed,
  };
}
