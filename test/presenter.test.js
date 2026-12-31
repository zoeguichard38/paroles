import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PRESENTER_STORAGE_KEY,
  filterSongsByPresenter,
  isSamePresenter,
  loadPresenter,
  normalizePresenter,
  savePresenter,
} from '../public/js/presenter.js';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('normalise et compare les présentateurs sans tenir compte de la casse', () => {
  assert.equal(normalizePresenter('  Zoé   Martin  '), 'Zoé Martin');
  assert.equal(isSamePresenter('Zoé Martin', 'zoé martin'), true);
  assert.equal(isSamePresenter('Zoé Martin', 'Alice'), false);
  assert.equal(isSamePresenter('', ''), false);
});

test('filtre les chansons du présentateur courant', () => {
  const songs = [
    { id: '1', presenter: 'Zoé' },
    { id: '2', presenter: 'Alice' },
    { id: '3', presenter: '' },
  ];

  assert.deepEqual(filterSongsByPresenter(songs, 'zoé').map((song) => song.id), ['1']);
  assert.deepEqual(filterSongsByPresenter(songs, ''), []);
});

test('sauvegarde le présentateur courant', () => {
  const storage = memoryStorage();
  savePresenter(storage, '  Zoé   Martin ');

  assert.equal(storage.getItem(PRESENTER_STORAGE_KEY), 'Zoé Martin');
  assert.equal(loadPresenter(storage), 'Zoé Martin');
});
