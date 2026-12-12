import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, FINALS, INITIALS, WHOLE_SYLLABLES, combine, noteFor } from './pinyinPlay.js';

test('the chart: 23 initials, 24 finals, 16 whole syllables', () => {
  assert.equal(INITIALS.length, 23);
  assert.equal(FINALS.length, 24);
  assert.equal(WHOLE_SYLLABLES.length, 16);
});

test('every tile has a voice and every whole syllable a card', () => {
  [...INITIALS, ...FINALS].forEach((tile) => assert.match(tile.voice, /^\p{Script=Han}$/u, tile.text));
  WHOLE_SYLLABLES.forEach((syllable) => assert.ok(CARDS[syllable], syllable));
});

test('every card is one character with a meaning', () => {
  Object.values(CARDS).forEach((card) => {
    assert.match(card.hanzi, /^\p{Script=Han}$/u, card.syllable);
    assert.ok(card.meaning, card.syllable);
  });
});

test('combine: initial + final, spelling rules for ü, y and w', () => {
  assert.equal(combine('y', 'i'), 'yi');
  assert.equal(combine('b', 'a'), 'ba');
  assert.equal(combine('w', 'u'), 'wu');
  assert.equal(combine('j', 'ü'), 'ju');
  assert.equal(combine('x', 'üe'), 'xue');
  assert.equal(combine('y', 'ün'), 'yun');
  assert.equal(combine('l', 'ü'), 'lü');
  assert.equal(combine('d', 'ui'), 'dui');
  assert.equal(combine('j', 'u'), null);
  assert.equal(combine('y', 'u'), null);
  assert.equal(combine('b', 'ü'), null);
  assert.equal(combine('f', 'ing'), null);
  assert.equal(combine('', 'a'), null);
});

test('notes climb along a group', () => {
  assert.ok(noteFor(1) > noteFor(0));
  assert.ok(noteFor(5) > noteFor(4));
});
