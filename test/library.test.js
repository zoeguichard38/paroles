import assert from 'node:assert/strict';
import test from 'node:test';
import { createLibraryExport, parseLibraryImport } from '../public/js/library.js';

const songs = [
  {
    id: 'song-1',
    title: ' Hello ',
    artist: ' Adele ',
    lyrics: 'One two',
    presenter: ' Zoé ',
    points: 20,
    missingWordIndexes: [2],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

test('crée un export versionné avec le présentateur courant', () => {
  const data = createLibraryExport(songs, ' Zoé ', new Date('2026-01-02T00:00:00.000Z'));

  assert.equal(data.version, 1);
  assert.equal(data.exportedAt, '2026-01-02T00:00:00.000Z');
  assert.equal(data.presenter, 'Zoé');
  assert.equal(data.songs.length, 1);
});

test('importe et normalise une bibliothèque exportée', () => {
  const data = createLibraryExport(songs, 'Zoé');
  const imported = parseLibraryImport(data);

  assert.equal(imported.presenter, 'Zoé');
  assert.equal(imported.songs[0].id, 'song-1');
  assert.equal(imported.songs[0].title, 'Hello');
  assert.equal(imported.songs[0].artist, 'Adele');
  assert.equal(imported.songs[0].presenter, 'Zoé');
  assert.equal(imported.songs[0].points, 20);
  assert.deepEqual(imported.songs[0].missingWordIndexes, [2]);
  assert.equal(imported.songs[0].createdAt, '2026-01-01T00:00:00.000Z');
});

test('accepte un tableau de chansons et ignore les sélections invalides', () => {
  const imported = parseLibraryImport([
    { id: 'song-1', title: 'Test', lyrics: 'One two', missingWordIndexes: [0, 99] },
  ]);

  assert.equal(imported.songs[0].points, 10);
  assert.deepEqual(imported.songs[0].missingWordIndexes, [0]);
});

test('refuse les formats et chansons invalides', () => {
  assert.throws(() => parseLibraryImport({ songs: 'invalid' }), /liste de chansons/);
  assert.throws(() => parseLibraryImport([{ title: '' }]), /invalide/);
  assert.throws(() => parseLibraryImport({ version: 99, songs: [] }), /Version/);
});
