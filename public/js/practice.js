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

export function createPractice(lyrics, density = 0.3, random = Math.random) {
  const tokens = tokenizeLyrics(lyrics);
  const wordIndexes = tokens
    .map((token, index) => (token.type === 'word' ? index : -1))
    .filter((index) => index !== -1);
  const normalizedDensity = Math.min(1, Math.max(0, density));
  const hiddenCount = wordIndexes.length === 0
    ? 0
    : Math.min(wordIndexes.length, Math.max(1, Math.round(wordIndexes.length * normalizedDensity)));
  const shuffledIndexes = [...wordIndexes];

  for (let index = shuffledIndexes.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(random() * (index + 1));
    [shuffledIndexes[index], shuffledIndexes[randomIndex]] = [
      shuffledIndexes[randomIndex],
      shuffledIndexes[index],
    ];
  }

  const hiddenIndexes = new Set(shuffledIndexes.slice(0, hiddenCount));
  return tokens.map((token, index) =>
    token.type === 'word' && hiddenIndexes.has(index)
      ? { ...token, hidden: true, revealed: false }
      : token,
  );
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
