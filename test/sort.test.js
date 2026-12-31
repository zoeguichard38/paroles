import assert from 'node:assert/strict';
import test from 'node:test';
import { sortSongs } from '../public/js/sort.js';

const songs = [
  { id: '1', title: 'beta', artist: 'alice' },
  { id: '2', title: 'Alpha', artist: 'Zoe' },
  { id: '3', title: 'Charlie', artist: '' },
];

test('trier par titre sans tenir compte de la casse', () => {
  assert.deepEqual(sortSongs(songs).map((song) => song.id), ['2', '1', '3']);
});

test('trier par artiste avec les artistes inconnus en dernier', () => {
  assert.deepEqual(sortSongs(songs, 'artist').map((song) => song.id), ['1', '2', '3']);
});

test('ne modifie pas le tableau original', () => {
  const originalOrder = songs.map((song) => song.id);
  sortSongs(songs, 'artist');
  assert.deepEqual(songs.map((song) => song.id), originalOrder);
});
