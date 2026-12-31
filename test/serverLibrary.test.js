import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { readLibrary, writeLibrary } from '../serverLibrary.js';

test('crée, écrit et relit une bibliothèque JSON locale', async (context) => {
  const directory = await mkdtemp(join(tmpdir(), 'paroles-library-'));
  context.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = join(directory, 'data', 'library.json');

  assert.deepEqual(await readLibrary(filePath), {
    version: 1,
    songs: [],
    presenter: '',
  });

  const library = await writeLibrary(filePath, {
    songs: [{
      id: 'song-1',
      title: 'Chanson test',
      lyrics: 'One two',
      presenter: 'Alice',
      points: 20,
    }],
    presenter: 'Alice',
  });
  const saved = JSON.parse(await readFile(filePath, 'utf8'));

  assert.equal(saved.version, 1);
  assert.equal(saved.presenter, 'Alice');
  assert.equal(saved.songs[0].title, 'Chanson test');
  assert.equal(saved.songs[0].points, 20);
  assert.deepEqual(await readLibrary(filePath), library);
});

test('refuse d’écrire une bibliothèque invalide', async (context) => {
  const directory = await mkdtemp(join(tmpdir(), 'paroles-library-'));
  context.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = join(directory, 'library.json');

  await assert.rejects(
    writeLibrary(filePath, { songs: [{ title: '' }] }),
    /invalide/,
  );
});
