import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createParolesServer } from '../server.js';

test('sert l’application et persiste la bibliothèque via l’API', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'paroles-server-'));
  const server = createParolesServer({ databasePath: join(directory, 'library.json') });

  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    const initialResponse = await fetch(`${baseUrl}/api/library`);
    assert.equal(initialResponse.status, 200);
    assert.deepEqual(await initialResponse.json(), { version: 1, songs: [], presenter: '' });

    const putResponse = await fetch(`${baseUrl}/api/library`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        songs: [{ id: 'song-1', title: 'Test', lyrics: 'One two', presenter: 'Alice' }],
        presenter: 'Alice',
      }),
    });
    assert.equal(putResponse.status, 200);

    const savedResponse = await fetch(`${baseUrl}/api/library`);
    const saved = await savedResponse.json();
    assert.equal(saved.songs[0].title, 'Test');
    assert.equal(saved.presenter, 'Alice');

    const invalidResponse = await fetch(`${baseUrl}/api/library`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid',
    });
    assert.equal(invalidResponse.status, 400);

    const pageResponse = await fetch(`${baseUrl}/`);
    assert.match(await pageResponse.text(), /id="game-session"/);
  } finally {
    if (server.listening) {
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections?.();
      });
    }
    await rm(directory, { recursive: true, force: true });
  }
});
