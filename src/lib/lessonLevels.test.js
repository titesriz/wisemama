import test from 'node:test';
import assert from 'node:assert/strict';
import { allLevelsText, filledLevels, levelOfHanzi, levelOfRef, levelTexts, normalizeExtraLevels } from './lessonLevels.js';

test('levels: extra levels are cleaned and capped at two', () => {
  assert.deepEqual(normalizeExtraLevels(undefined), []);
  assert.deepEqual(normalizeExtraLevels([{ sourceText: '猫' }, { sourceText: ' ' }]), [{ sourceText: '猫' }]);
  assert.deepEqual(normalizeExtraLevels([{}, { sourceText: '狗' }, { sourceText: '鸭' }]), [{ sourceText: '' }, { sourceText: '狗' }]);
});

test('levels: a lesson without extra levels has one level', () => {
  const lesson = { sourceText: '我有猫。' };
  assert.deepEqual(levelTexts(lesson), ['我有猫。']);
  assert.deepEqual(filledLevels(lesson), [{ level: 1, text: '我有猫。' }]);
  assert.deepEqual(filledLevels({}), [{ level: 1, text: '' }]);
});

test('levels: only filled levels are shown, with their own number', () => {
  const lesson = { sourceText: '我有猫。', extraLevels: [{ sourceText: '' }, { sourceText: '猫很好。' }] };
  assert.deepEqual(filledLevels(lesson).map((entry) => entry.level), [1, 3]);
  assert.equal(allLevelsText(lesson), '我有猫。\n猫很好。');
});

test('levels: a word or character belongs to one level', () => {
  assert.equal(levelOfRef({ hanzi: '小猫' }), 1);
  assert.equal(levelOfRef({ hanzi: '小猫', level: 3 }), 3);
  assert.equal(levelOfRef({ hanzi: '小猫', level: 7 }), 1);
  const texts = ['我有猫。', '猫很好。'];
  assert.equal(levelOfHanzi('猫', texts), 1);
  assert.equal(levelOfHanzi('很', texts), 2);
  assert.equal(levelOfHanzi('狗', texts), 1);
});
