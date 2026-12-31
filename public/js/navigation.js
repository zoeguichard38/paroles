export function getAdjacentSongIndex(songs, currentSongId, offset) {
  const currentIndex = songs.findIndex((song) => song.id === currentSongId);
  const adjacentIndex = currentIndex + offset;
  if (currentIndex === -1 || adjacentIndex < 0 || adjacentIndex >= songs.length) {
    return -1;
  }
  return adjacentIndex;
}
