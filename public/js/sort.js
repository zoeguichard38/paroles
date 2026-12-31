const collator = new Intl.Collator('fr', { sensitivity: 'base' });

function compareText(first, second) {
  return collator.compare(String(first ?? ''), String(second ?? ''));
}

export function sortSongs(songs, sortBy = 'title') {
  return [...songs].sort((first, second) => {
    if (sortBy === 'artist') {
      const firstArtist = String(first.artist ?? '').trim();
      const secondArtist = String(second.artist ?? '').trim();
      if (!firstArtist && secondArtist) {
        return 1;
      }
      if (firstArtist && !secondArtist) {
        return -1;
      }
      return compareText(firstArtist, secondArtist) || compareText(first.title, second.title);
    }
    return compareText(first.title, second.title);
  });
}
