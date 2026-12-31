import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getYouTubeEmbedUrl,
  getYouTubeVideoId,
  normalizeYouTubeUrl,
} from '../public/js/youtube.js';

const videoId = 'dQw4w9WgXcQ';

test('normalise les liens YouTube valides', () => {
  assert.equal(
    normalizeYouTubeUrl(`http://www.youtube.com/watch?v=${videoId}`),
    `https://www.youtube.com/watch?v=${videoId}`,
  );
  assert.equal(normalizeYouTubeUrl(`https://youtu.be/${videoId}`), `https://youtu.be/${videoId}`);
});

test('refuse les liens qui ne sont pas YouTube', () => {
  assert.equal(normalizeYouTubeUrl('https://vimeo.com/12345'), '');
  assert.equal(normalizeYouTubeUrl('javascript:alert(1)'), '');
  assert.equal(normalizeYouTubeUrl('not a url'), '');
});

test('extrait l’identifiant et construit l’URL d’intégration', () => {
  assert.equal(getYouTubeVideoId(`https://www.youtube.com/watch?v=${videoId}`), videoId);
  assert.equal(getYouTubeVideoId(`https://youtu.be/${videoId}`), videoId);
  assert.equal(getYouTubeVideoId(`https://www.youtube.com/shorts/${videoId}`), videoId);
  assert.equal(getYouTubeEmbedUrl(`https://www.youtube.com/watch?v=${videoId}`), `https://www.youtube.com/embed/${videoId}`);
});

test('refuse une URL YouTube sans identifiant de vidéo valide', () => {
  assert.equal(getYouTubeVideoId('https://www.youtube.com/watch?v=invalid'), '');
  assert.equal(getYouTubeEmbedUrl('https://www.youtube.com/@artist'), '');
});
