import assert from 'node:assert/strict';
import test from 'node:test';
import { getAdjacentSongIndex } from '../public/js/navigation.js';

const songs = [{ id: '1' }, { id: '2' }, { id: '3' }];

test('navigue vers la chanson suivante et précédente', () => {
  assert.equal(getAdjacentSongIndex(songs, '1', 1), 1);
  assert.equal(getAdjacentSongIndex(songs, '2', -1), 0);
});

test('bloque la navigation hors de la bibliothèque', () => {
  assert.equal(getAdjacentSongIndex(songs, '1', -1), -1);
  assert.equal(getAdjacentSongIndex(songs, '3', 1), -1);
  assert.equal(getAdjacentSongIndex(songs, 'unknown', 1), -1);
});
