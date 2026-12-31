import { tokenizeLyrics } from './practice.js';
import { normalizePresenter } from './presenter.js';
import { createSong, normalizeMissingWordIndexes } from './store.js';

export const LIBRARY_FORMAT_VERSION = 1;

export function createLibraryExport(songs, presenter, now = new Date()) {
  return {
    version: LIBRARY_FORMAT_VERSION,
    exportedAt: now.toISOString(),
    presenter: normalizePresenter(presenter),
    songs: songs.map((song) => ({ ...song })),
  };
}

function isTimestamp(value) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function normalizeImportedSong(song, index) {
  if (!song || typeof song !== 'object' || Array.isArray(song) || typeof song.title !== 'string' || !song.title.trim()) {
    throw new Error(`Chanson ${index + 1} invalide.`);
  }

  for (const field of ['artist', 'lyrics', 'youtubeUrl', 'presenter']) {
    if (song[field] !== undefined && song[field] !== null && typeof song[field] !== 'string') {
      throw new Error(`Chanson ${index + 1} invalide.`);
    }
  }

  const id = typeof song.id === 'string' && song.id.trim() ? song.id.trim() : crypto.randomUUID();
  const normalized = createSong({
    ...song,
    id,
    artist: song.artist ?? '',
    lyrics: song.lyrics ?? '',
    youtubeUrl: song.youtubeUrl ?? '',
    presenter: song.presenter ?? '',
  });
  const wordIndexes = new Set(
    tokenizeLyrics(normalized.lyrics)
      .map((token, tokenIndex) => token.type === 'word' && token.maskable !== false ? tokenIndex : -1)
      .filter((tokenIndex) => tokenIndex !== -1),
  );

  return {
    ...normalized,
    missingWordIndexes: Array.isArray(song.missingWordIndexes)
      ? normalizeMissingWordIndexes(song.missingWordIndexes).filter((tokenIndex) => wordIndexes.has(tokenIndex))
      : null,
    createdAt: isTimestamp(song.createdAt) ? song.createdAt : normalized.createdAt,
    updatedAt: isTimestamp(song.updatedAt) ? song.updatedAt : normalized.updatedAt,
  };
}

export function parseLibraryImport(data) {
  if (!Array.isArray(data) && data?.version !== undefined && data.version !== LIBRARY_FORMAT_VERSION) {
    throw new Error('Version de fichier non prise en charge.');
  }

  const rawSongs = Array.isArray(data) ? data : data?.songs;
  if (!Array.isArray(rawSongs)) {
    throw new Error('Le fichier ne contient pas de liste de chansons.');
  }

  const usedIds = new Set();
  const songs = rawSongs.map((song, index) => {
    const normalized = normalizeImportedSong(song, index);
    if (usedIds.has(normalized.id)) {
      normalized.id = crypto.randomUUID();
    }
    usedIds.add(normalized.id);
    return normalized;
  });

  return {
    songs,
    presenter: !Array.isArray(data) && typeof data.presenter === 'string'
      ? normalizePresenter(data.presenter)
      : '',
  };
}
