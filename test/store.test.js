import assert from 'node:assert/strict';
import test from 'node:test';
import {
  POINT_OPTIONS,
  STORAGE_KEY,
  createSong,
  deleteSong,
  loadSongs,
  normalizeMissingWordIndexes,
  normalizePoints,
  saveSongs,
  searchSongs,
  updateSong,
} from '../public/js/store.js';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('crée une chanson normalisée', () => {
  const song = createSong(
    { id: 'song-1', title: '  Hello  ', artist: '  Adele  ', lyrics: 'First line\r\nSecond line  ' },
    new Date('2026-01-01T00:00:00.000Z'),
  );

  assert.deepEqual(song, {
    id: 'song-1',
    title: 'Hello',
    artist: 'Adele',
    lyrics: 'First line\nSecond line',
    youtubeUrl: '',
    presenter: '',
    points: 10,
    missingWordIndexes: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
});

test('met à jour une chanson sans changer son identifiant', () => {
  const song = createSong(
    { id: 'song-1', title: 'Hello', lyrics: 'Old lyrics' },
    new Date('2026-01-01T00:00:00.000Z'),
  );
  const updated = updateSong(
    song,
    { title: 'Hello again', artist: 'Adele', lyrics: 'New lyrics' },
    new Date('2026-01-02T00:00:00.000Z'),
  );

  assert.equal(updated.id, 'song-1');
  assert.equal(updated.title, 'Hello again');
  assert.equal(updated.lyrics, 'New lyrics');
  assert.equal(updated.createdAt, '2026-01-01T00:00:00.000Z');
  assert.equal(updated.updatedAt, '2026-01-02T00:00:00.000Z');
});

test('enregistre et normalise le lien YouTube', () => {
  const song = createSong({
    id: 'song-1',
    title: 'Hello',
    youtubeUrl: 'http://www.youtube.com/watch?v=dQw4w9WgXcQ',
  });
  const updated = updateSong(song, {
    title: 'Hello again',
    youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ',
  });

  assert.equal(song.youtubeUrl, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(updated.youtubeUrl, 'https://youtu.be/dQw4w9WgXcQ');
});

test('enregistre et normalise le présentateur', () => {
  const song = createSong({ id: 'song-1', title: 'Hello', presenter: '  Zoé   Martin ' });
  const updated = updateSong(song, { title: 'Hello again', presenter: 'Alice' });

  assert.equal(song.presenter, 'Zoé Martin');
  assert.equal(updated.presenter, 'Alice');
});

test('enregistre et normalise les points de la chanson', () => {
  const song = createSong({ id: 'song-1', title: 'Hello', points: 50 });
  const updated = updateSong(song, { title: 'Hello again', points: 20 });

  assert.deepEqual(POINT_OPTIONS, [10, 20, 30, 40, 50]);
  assert.equal(song.points, 50);
  assert.equal(updated.points, 20);
  assert.equal(normalizePoints('invalid'), 10);
  assert.equal(normalizePoints(0), 10);
  assert.equal(normalizePoints(25), 10);
  assert.equal(normalizePoints(undefined), 10);
});

test('normalise la sélection des mots manquants', () => {
  assert.deepEqual(normalizeMissingWordIndexes([4, 2, 4, -1, 1.5]), [2, 4]);
  assert.deepEqual(normalizeMissingWordIndexes([]), []);
  assert.equal(normalizeMissingWordIndexes(null), null);
});

test('recherche dans le titre, l’artiste et les paroles', () => {
  const songs = [
    createSong({ id: '1', title: 'Hello', artist: 'Adele', lyrics: 'Someone like you' }),
    createSong({ id: '2', title: 'Imagine', artist: 'John Lennon', lyrics: 'Imagine all the people' }),
  ];

  assert.deepEqual(searchSongs(songs, 'adele').map((song) => song.id), ['1']);
  assert.deepEqual(searchSongs(songs, 'people').map((song) => song.id), ['2']);
  assert.equal(searchSongs(songs, '').length, 2);
});

test('supprime une chanson', () => {
  const songs = [createSong({ id: '1', title: 'Hello' }), createSong({ id: '2', title: 'Imagine' })];
  assert.deepEqual(deleteSong(songs, '1').map((song) => song.id), ['2']);
});

test('sauvegarde et recharge les chansons', () => {
  const storage = memoryStorage();
  const songs = [createSong({ id: '1', title: 'Hello' })];
  saveSongs(storage, songs);

  assert.ok(storage.getItem(STORAGE_KEY));
  assert.deepEqual(loadSongs(storage), songs);
});

test('applique les points par défaut aux anciennes chansons', () => {
  const storage = memoryStorage();
  storage.setItem(STORAGE_KEY, JSON.stringify([{ id: 'old', title: 'Old song' }]));

  assert.equal(loadSongs(storage)[0].points, 10);
});

test('retourne une liste vide si le stockage est invalide', () => {
  const storage = memoryStorage();
  storage.setItem(STORAGE_KEY, '{invalid');
  assert.deepEqual(loadSongs(storage), []);
});
