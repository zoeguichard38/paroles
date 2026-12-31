import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createParolesServer } from '../server.js';
import { BLUE_COLOR, CORRECT_COLOR } from '../wledClient.js';

function sendJson(response, data) {
  response.writeHead(200, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(data));
}

async function startMockWled() {
  const posts = [];
  const server = createServer(async (request, response) => {
    if (request.method === 'GET' && request.url === '/json/state') {
      sendJson(response, {
        on: true,
        bri: 100,
        transition: 7,
        seg: [{ id: 0, on: true, col: [[1, 2, 3]], fx: 9, sx: 111, ix: 122, pal: 3 }],
      });
      return;
    }
    if (request.method === 'GET' && request.url === '/json/eff') {
      sendJson(response, ['Solid', 'Breathe']);
      return;
    }
    if (request.method === 'GET' && request.url === '/json/pal') {
      sendJson(response, ['Set Colors']);
      return;
    }
    if (request.method === 'POST' && request.url === '/json/state') {
      const chunks = [];
      for await (const chunk of request) {
        chunks.push(chunk);
      }
      posts.push(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      sendJson(response, { ok: true });
      return;
    }
    response.writeHead(404).end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    server,
    posts,
    address: `127.0.0.1:${server.address().port}`,
  };
}

async function closeServer(server) {
  if (!server.listening) {
    return;
  }
  await new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections?.();
  });
}

test('configure deux WLED et exécute leur séquence via l’API', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'paroles-wled-server-'));
  const first = await startMockWled();
  const second = await startMockWled();
  const app = createParolesServer({
    databasePath: join(directory, 'library.json'),
    wledDatabasePath: join(directory, 'wled.json'),
    wledFeedbackOptions: { sleep: async () => {} },
  });

  try {
    await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${app.address().port}`;
    const initialResponse = await fetch(`${baseUrl}/api/wled`);
    const initial = await initialResponse.json();
    assert.equal(initial.devices.length, 2);
    assert.ok(initial.devices.every((device) => !device.enabled));

    const forbiddenResponse = await fetch(`${baseUrl}/api/wled`, {
      headers: { Origin: 'https://example.com' },
    });
    assert.equal(forbiddenResponse.status, 403);

    const noDeviceResponse = await fetch(`${baseUrl}/api/wled/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ correct: true }),
    });
    assert.equal(noDeviceResponse.status, 200);
    assert.deepEqual(await noDeviceResponse.json(), { ok: true, devices: 0 });

    const invalidResponse = await fetch(`${baseUrl}/api/wled`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ devices: [] }),
    });
    assert.equal(invalidResponse.status, 400);

    const putResponse = await fetch(`${baseUrl}/api/wled`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        devices: [first, second].map((device, index) => ({
          name: `WLED ${index + 1}`,
          address: device.address,
          enabled: true,
          blueEffect: 'Breathe',
        })),
      }),
    });
    assert.equal(putResponse.status, 200);

    const feedbackResponse = await fetch(`${baseUrl}/api/wled/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ correct: true }),
    });
    assert.equal(feedbackResponse.status, 200);
    assert.deepEqual(await feedbackResponse.json(), { ok: true, devices: 2 });

    for (const mock of [first, second]) {
      assert.equal(mock.posts.length, 3);
      assert.equal(mock.posts[0].seg[0].fx, 1);
      assert.deepEqual(mock.posts[0].seg[0].col[0], BLUE_COLOR);
      assert.equal(mock.posts[1].seg[0].fx, 0);
      assert.deepEqual(mock.posts[1].seg[0].col[0], CORRECT_COLOR);
      assert.equal(mock.posts[2].seg[0].fx, 9);
      assert.deepEqual(mock.posts[2].seg[0].col[0], [1, 2, 3]);
    }
  } finally {
    await closeServer(app);
    await closeServer(first.server);
    await closeServer(second.server);
    await rm(directory, { recursive: true, force: true });
  }
});
