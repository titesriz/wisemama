import test from 'node:test';
import assert from 'node:assert/strict';
import { isPlayableAudioUrl, primaryAudioUrl } from './audioUrl.js';

test('a parent recording label is not a playable URL', () => {
  assert.equal(isPlayableAudioUrl('indexeddb://parent-model/lesson-1:card-2'), false);
  assert.equal(isPlayableAudioUrl(''), false);
  assert.equal(isPlayableAudioUrl(null), false);
});

test('real addresses are playable', () => {
  assert.equal(isPlayableAudioUrl('https://example.org/a.mp3'), true);
  assert.equal(isPlayableAudioUrl('blob:http://localhost:5183/abc'), true);
  assert.equal(isPlayableAudioUrl('data:audio/webm;base64,AAAA'), true);
  assert.equal(isPlayableAudioUrl('/audio/ni3.mp3'), true);
  assert.equal(isPlayableAudioUrl('./audio/ni3.mp3'), true);
});

test('primaryAudioUrl skips recordings the browser cannot play', () => {
  assert.equal(primaryAudioUrl([{ url: 'indexeddb://parent-model/x', isPrimary: true }]), null);
  assert.equal(
    primaryAudioUrl([
      { url: 'indexeddb://parent-model/x', isPrimary: true },
      { url: '/audio/ni3.mp3' },
    ]),
    '/audio/ni3.mp3',
  );
  assert.equal(
    primaryAudioUrl([{ url: '/a.mp3' }, { url: '/b.mp3', isPrimary: true }]),
    '/b.mp3',
  );
  assert.equal(primaryAudioUrl([]), null);
  assert.equal(primaryAudioUrl(undefined), null);
});
