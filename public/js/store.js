import { normalizePresenter } from './presenter.js';
import { normalizeYouTubeUrl } from './youtube.js';

export const STORAGE_KEY = 'paroles.songs.v1';
export const DEFAULT_POINTS = 10;

export function normalizeLyrics(lyrics) {
  return lyrics.replace(/\r\n/g, '\n').trim();
}

export function normalizePoints(value) {
  if (value === '' || value === null || value === undefined) {
    return DEFAULT_POINTS;
  }
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue) || numericValue < 0) {
    return DEFAULT_POINTS;
  }
  return Math.round(numericValue);
}

export function normalizeMissingWordIndexes(value) {
  if (!Array.isArray(value)) {
    return null;
  }
  return [...new Set(value.filter((index) => Number.isInteger(index) && index >= 0))]
    .sort((first, second) => first - second);
}

export function createSong({ id, title, artist = '', lyrics = '', youtubeUrl = '', presenter = '', points = DEFAULT_POINTS, missingWordIndexes = null }, now = new Date()) {
  const timestamp = now.toISOString();
  return {
    id: id ?? crypto.randomUUID(),
    title: title.trim(),
    artist: artist.trim(),
    lyrics: normalizeLyrics(lyrics),
    youtubeUrl: normalizeYouTubeUrl(youtubeUrl),
    presenter: normalizePresenter(presenter),
    points: normalizePoints(points),
    missingWordIndexes: normalizeMissingWordIndexes(missingWordIndexes),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function updateSong(song, { title, artist = '', lyrics = '', youtubeUrl = song.youtubeUrl ?? '', presenter = song.presenter ?? '', points = song.points ?? DEFAULT_POINTS, missingWordIndexes = song.missingWordIndexes ?? null }, now = new Date()) {
  return {
    ...song,
    title: title.trim(),
    artist: artist.trim(),
    lyrics: normalizeLyrics(lyrics),
    youtubeUrl: normalizeYouTubeUrl(youtubeUrl),
    presenter: normalizePresenter(presenter),
    points: normalizePoints(points),
    missingWordIndexes: normalizeMissingWordIndexes(missingWordIndexes),
    updatedAt: now.toISOString(),
  };
}

export function deleteSong(songs, id) {
  return songs.filter((song) => song.id !== id);
}

export function searchSongs(songs, query) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) {
    return songs;
  }

  return songs.filter((song) =>
    [song.title, song.artist, song.lyrics, song.presenter ?? ''].some((value) =>
      value.toLocaleLowerCase().includes(normalizedQuery),
    ),
  );
}

export function loadSongs(storage) {
  try {
    const storedValue = storage.getItem(STORAGE_KEY);
    if (!storedValue) {
      return [];
    }
    const songs = JSON.parse(storedValue);
    return Array.isArray(songs)
      ? songs
        .filter((song) => song && typeof song === 'object')
        .map((song) => ({
          ...song,
          youtubeUrl: normalizeYouTubeUrl(song.youtubeUrl),
          presenter: normalizePresenter(song.presenter),
          points: normalizePoints(song.points),
          missingWordIndexes: normalizeMissingWordIndexes(song.missingWordIndexes),
        }))
      : [];
  } catch {
    return [];
  }
}

export function saveSongs(storage, songs) {
  storage.setItem(STORAGE_KEY, JSON.stringify(songs));
}
