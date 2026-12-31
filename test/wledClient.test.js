import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BLUE_COLOR,
  CORRECT_COLOR,
  WRONG_COLOR,
  normalizeWledConfig,
  runWledFeedback,
} from '../wledClient.js';

function jsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(data),
  };
}

function makeDevice(index = 1) {
  return {
    id: `wled-${index}`,
    name: `WLED ${index}`,
    address: `192.168.1.${50 + index}`,
    enabled: true,
    blueEffect: 'Breathe',
  };
}

function makeFetchMock({ failResult = false } = {}) {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    const path = new URL(url).pathname;
    const body = options.body ? JSON.parse(options.body) : null;
    calls.push({ url, options, body });
    if (options.method === 'GET' && path === '/json/state') {
      return jsonResponse({
        on: true,
        bri: 100,
        transition: 7,
        seg: [{ id: 0, on: true, col: [[1, 2, 3]], fx: 9, sx: 111, ix: 122, pal: 3 }],
      });
    }
    if (options.method === 'GET' && path === '/json/eff') {
      return jsonResponse(['Solid', 'Breathe', 'Colorloop']);
    }
    if (options.method === 'GET' && path === '/json/pal') {
      return jsonResponse(['Default', 'Random Cycle', 'Primary Color', 'Based on Primary', 'Set Colors']);
    }
    if (options.method === 'POST' && path === '/json/state') {
      if (failResult && body.seg[0].fx === 0) {
        return jsonResponse({ error: 'failure' }, 500);
      }
      return jsonResponse({ ok: true });
    }
    throw new Error(`Unexpected request: ${options.method} ${url}`);
  };
  return { calls, fetchImpl };
}

test('normalise la configuration des deux WLED', () => {
  const config = normalizeWledConfig({
    devices: [
      { name: 'Salon', address: '192.168.1.50', enabled: true, blueEffect: 'Breathe' },
      { name: 'Chambre', address: '', enabled: false, blueEffect: '' },
    ],
  });

  assert.equal(config.devices[0].address, '192.168.1.50');
  assert.equal(config.devices[1].address, '');
  assert.equal(config.devices[1].blueEffect, 'Breathe');
  assert.throws(() => normalizeWledConfig({ devices: [{ address: 'http://bad' }, {}] }), /Adresse WLED invalide/);
});

test('joue la séquence bleue puis verte sur les deux WLED et restaure leur état', async () => {
  const { calls, fetchImpl } = makeFetchMock();
  const durations = [];
  const result = await runWledFeedback([makeDevice(1), makeDevice(2)], {
    correct: true,
    fetchImpl,
    sleep: async (duration) => durations.push(duration),
  });

  assert.deepEqual(result, { ok: true, devices: 2 });
  assert.deepEqual(durations, [2000, 3000]);
  const posts = calls.filter((call) => call.options.method === 'POST');
  const bluePosts = posts.filter((call) => call.body.seg[0].fx === 1);
  const correctPosts = posts.filter((call) => call.body.seg[0].fx === 0);
  const restorePosts = posts.filter((call) => call.body.seg[0].fx === 9);
  assert.equal(bluePosts.length, 2);
  assert.equal(correctPosts.length, 2);
  assert.equal(restorePosts.length, 2);
  assert.deepEqual(bluePosts.map((call) => call.body.seg[0].col[0]), [BLUE_COLOR, BLUE_COLOR]);
  assert.deepEqual(correctPosts.map((call) => call.body.seg[0].col[0]), [CORRECT_COLOR, CORRECT_COLOR]);
  assert.ok([...bluePosts, ...correctPosts].every((call) => call.body.transition === 0));
  assert.ok(restorePosts.every((call) => call.body.bri === 100 && call.body.seg[0].col[0][0] === 1));
});

test('utilise le rouge pour une validation incorrecte', async () => {
  const { calls, fetchImpl } = makeFetchMock();
  await runWledFeedback([makeDevice()], {
    correct: false,
    fetchImpl,
    sleep: async () => {},
  });

  const wrongPost = calls.find((call) => call.options.method === 'POST' && call.body.seg[0].fx === 0);
  const feedbackPosts = calls.filter((call) =>
    call.options.method === 'POST' && call.body.seg[0].fx !== 9,
  );
  assert.deepEqual(wrongPost.body.seg[0].col[0], WRONG_COLOR);
  assert.ok(feedbackPosts.every((call) => call.body.transition === 0));
  assert.ok(feedbackPosts.every((call) =>
    JSON.stringify(call.body.seg[0].col[0]) !== JSON.stringify(CORRECT_COLOR),
  ));
});

test('restaure le WLED même si l’étape de couleur échoue', async () => {
  const { calls, fetchImpl } = makeFetchMock({ failResult: true });

  await assert.rejects(
    runWledFeedback([makeDevice()], {
      correct: true,
      fetchImpl,
      sleep: async () => {},
    }),
    /HTTP 500/,
  );
  const restorePosts = calls.filter((call) =>
    call.options.method === 'POST' && call.body.seg[0].fx === 9,
  );
  assert.equal(restorePosts.length, 1);
});
