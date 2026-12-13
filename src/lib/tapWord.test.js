import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_WORD_LENGTH, extendSelection, tapCharacter } from './tapWord.js';

const WORDS = new Set(['我们', '图书馆', '图书', '冰淇淋']);
const lookup = {
  isWord: (text) => WORDS.has(text),
  isPrefix: (text) => [...WORDS].some((word) => word.startsWith(text) && word !== text),
};
const chars = (text) => Array.from(text);

test('a character next to the selection makes it grow, after or before it', () => {
  const one = extendSelection(null, 0, 3);
  assert.deepEqual(one, { sentence: 0, start: 3, end: 3 });
  assert.deepEqual(extendSelection(one, 0, 4), { sentence: 0, start: 3, end: 4 });
  assert.deepEqual(extendSelection(one, 0, 2), { sentence: 0, start: 2, end: 3 });
});

test('a character elsewhere, or in another sentence, starts again', () => {
  const one = extendSelection(null, 0, 3);
  assert.deepEqual(extendSelection(one, 0, 6), { sentence: 0, start: 6, end: 6 });
  assert.deepEqual(extendSelection(one, 1, 4), { sentence: 1, start: 4, end: 4 });
  assert.deepEqual(extendSelection(one, 0, 3), { sentence: 0, start: 3, end: 3 });
});

test('a selection stops growing at the longest word length', () => {
  const full = { sentence: 0, start: 0, end: MAX_WORD_LENGTH - 1 };
  assert.deepEqual(extendSelection(full, 0, MAX_WORD_LENGTH), { sentence: 0, start: MAX_WORD_LENGTH, end: MAX_WORD_LENGTH });
});

test('我 then 们 shows 我们', () => {
  const text = chars('我们是朋友');
  const first = tapCharacter(null, text, 0, 0, lookup);
  assert.equal(first.word, null);
  const second = tapCharacter(first.selection, text, 0, 1, lookup);
  assert.equal(second.word, '我们');
  assert.deepEqual(second.selection, { sentence: 0, start: 0, end: 1 });
});

test('the third character of a word: 图 书 馆 shows 图书 then 图书馆', () => {
  const text = chars('去图书馆');
  let step = tapCharacter(null, text, 0, 1, lookup);
  step = tapCharacter(step.selection, text, 0, 2, lookup);
  assert.equal(step.word, '图书');
  step = tapCharacter(step.selection, text, 0, 3, lookup);
  assert.equal(step.word, '图书馆');
});

test('the start of a word that is not a word yet is kept: 冰 淇 淋', () => {
  const text = chars('冰淇淋');
  let step = tapCharacter(null, text, 0, 0, lookup);
  step = tapCharacter(step.selection, text, 0, 1, lookup);
  assert.equal(step.word, null);
  assert.deepEqual(step.selection, { sentence: 0, start: 0, end: 1 });
  step = tapCharacter(step.selection, text, 0, 2, lookup);
  assert.equal(step.word, '冰淇淋');
});

test('two characters that make no word: the selection starts again on the last one', () => {
  const text = chars('我们是朋友');
  let step = tapCharacter(null, text, 0, 1, lookup);
  step = tapCharacter(step.selection, text, 0, 2, lookup);
  assert.equal(step.word, null);
  assert.deepEqual(step.selection, { sentence: 0, start: 2, end: 2 });
});
