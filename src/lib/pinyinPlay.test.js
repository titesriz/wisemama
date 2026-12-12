import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, FINALS, INITIALS, combine, noteFor } from './pinyinPlay.js';

test('the chart: 23 initials, 24 finals', () => {
  assert.equal(INITIALS.length, 23);
  assert.equal(FINALS.length, 24);
});

test('every tile has a voice', () => {
  [...INITIALS, ...FINALS].forEach((tile) => assert.match(tile.voice, /^\p{Script=Han}$/u, tile.text));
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

test('the whole dictionary: cards by sound, commonest first, own card first', async () => {
  const { soundCards, cardsFor, soundOf, combine } = await import('./pinyinPlay.js');
  assert.equal(soundOf('nu:3'), 'nü');
  assert.equal(soundOf('lu:e4'), 'lüe');
  const entries = [
    { simplified: '亦', pinyin: 'yi4', senses: ['aussi'], rank: 30 },
    { simplified: '一', pinyin: 'yi1', senses: ['1 (nombre)', 'un'], rank: 900 },
    { simplified: '〡', pinyin: 'yi1', senses: ['1 dans la numération Suzhou'], rank: 0 },
    { simplified: '义', pinyin: 'yi4', senses: ['justice'], rank: 200 },
    { simplified: '义', pinyin: 'yi2', senses: ['variante de 仪'], rank: 200 },
    { simplified: '伊', pinyin: 'yi1', senses: ['Yi (nom de famille)'], rank: 50, proper: true },
    { simplified: '一样', pinyin: 'yi1 yang4', senses: ['pareil'], rank: 90 },
    { simplified: '女', pinyin: 'nu:3', senses: ['femme'], rank: 500 },
    { simplified: '顿', pinyin: 'dun4', senses: ['pause'], rank: 40 },
  ];
  const bySound = soundCards(entries);
  assert.deepEqual(bySound.get('yi').map((card) => card.hanzi), ['一', '义', '亦']);
  assert.equal(bySound.get('nü')[0].hanzi, '女');
  // The chart's card (一 un) leads, without being repeated.
  assert.deepEqual(cardsFor('yi', bySound).map((card) => card.hanzi), ['一', '义', '亦']);
  assert.equal(cardsFor('yi', bySound)[0].pinyin, 'yi1'); // its tone, from the dictionary
  assert.equal(cardsFor('ba', bySound)[0].pinyin, null); // not loaded: the chart's card alone
  // A syllable only the dictionary has (d + un = dun) combines once it is loaded.
  assert.equal(combine('d', 'un'), null);
  assert.equal(combine('d', 'un', new Set(bySound.keys())), 'dun');
});
